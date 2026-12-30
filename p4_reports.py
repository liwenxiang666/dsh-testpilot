"""Trace each replay without modifying the earlier report or the referenced case."""
import sqlite3
from contextlib import closing


def is_playback(row):
    return row.get("kind") == "run" and bool(row.get("script")) and (
        row.get("op") in ("run", None, "") and not row.get("caseRecord")
    )


def data_key(row):
    return (row.get("script"), row.get("datasetName") or row.get("datasetIndex"))


def bind_retries(wb, w, b, cases):
    # The resolver runs *after* dataset expansion. A suite may have several
    # rows for a single script. Match the same dataset, never zip by position.
    ids = b.get("retryIds", [])
    wb.check(isinstance(ids, list) and len(ids) <= 200, "复测记录无效")
    if not ids:
        return
    lookup = {}
    for ident in ids:
        wb.check(isinstance(ident, str) and ident, "复测记录编号无效")
        previous = wb.asset(w, ident)
        wb.check(is_playback(previous) and previous.get("status") not in ("执行中", "未执行")
                 and not previous.get("deleted"), "请选择已结束的回放记录")
        key = data_key(previous)
        wb.check(key not in lookup, "请为每组数据选择一条历史记录")
        lookup[key] = ident
    for case in cases:
        index = case.get("_dataIndex")
        name = case["datasets"][index]["name"] if index is not None else None
        case["_p4Retry"] = lookup.get((case["id"], name or index))
    if b.get("suite"):
        # A retry of a failed batch must not rerun its passing data rows.
        matched = [c for c in cases if c.get("_p4Retry")]
        wb.check(len(matched) == len(lookup), "原数据组已变化，请重新选择复测记录")
        cases[:] = matched


def summarize(row):
    """List requests only need the scenario outcome and first failed step."""
    if row.get("op") == "autonomous":
        row["scenarioStates"] = [
            {k: item.get(k, "") for k in ("id", "previous", "point", "status", "name")}
            for item in row.get("results") or []
        ]
    if is_playback(row) and row.get("status") in ("失败", "有问题", "无法执行", "受阻"):
        step = next((x for x in row.get("details", []) if x.get("status") in
                     ("failed", "blocked", "失败", "有问题", "受阻")), {})
        row["failedStep"] = str(step.get("step") or row.get("diagnosis") or
                                row.get("note") or "未定位步骤")[:200]
        row["failedAction"] = step.get("action", "")
        row["failedPhase"] = step.get("phase", "")


def record_note(wb, w, body):
    title = str(body.get("name") or "").strip()
    text = str(body.get("text") or "").strip()
    category = body.get("category")
    wb.check(0 < len(title) <= 160 and 0 < len(text) <= 8000, "请填写标题和复核说明")
    wb.check(category in ("测试实践", "问题处理"), "请选择知识分类")
    result_id = body.get("resultId", "")
    with closing(sqlite3.connect(wb.DB, timeout=10)) as db, db:
        db.execute("begin immediate")
        run = wb.asset(w, body["runId"])
        wb.check((is_playback(run) or run.get("op") == "autonomous") and
                 not run.get("deleted") and run["status"] != "执行中", "报告已移除或尚未完成")
        item = run
        if run.get("op") == "autonomous":
            item = next((x for x in run["results"] if x["id"] == result_id), None)
            wb.check(item, "请选择本报告中的场景")
        else:
            wb.check(not result_id, "用例与场景不匹配")
        previous = next((x for x in wb.allrows(w) if x["kind"] == "knowledge" and
                         x.get("reportId") == run["id"] and x.get("resultId") == result_id
                         and x.get("category") == category), None)
        if previous:
            return dict(id=previous["id"], duplicate=True)
        value = dict(name=title, text=text, category=category, reportId=run["id"],
                     resultId=result_id, reportRev=run["rev"], outcome=item.get("status"),
                     origin="自主测试" if result_id else "用例执行", archived=False)
        result = wb.put(db, w, "knowledge", value)
        return dict(id=result["id"], duplicate=False)
