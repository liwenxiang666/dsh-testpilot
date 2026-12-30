"""Narrow DSH chat projections. Read the same versioned assets as the workbench.

Never forward execution payloads, login material, file paths, page contents or
screenshots to the model. Evidence links point to the local report viewer.
"""
from collections import Counter
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlencode, urlsplit

import p3_runner
import p4_reports
from p3_runner import require

OPS = {"chatCoverage", "chatTrace", "chatReport", "chatReplay"}
PAGE = 20
LOCAL = timezone(timedelta(hours=8))
RANGES = {"近 7 天": 7, "近 14 天": 14, "近 30 天": 30, "全部时间": 0}
IDENT = re.compile(r"[A-Za-z0-9_-]{1,100}")
RUN_BATCH = re.compile(r"[a-f0-9]{12}4[a-f0-9]{3}[89ab][a-f0-9]{15}")
BOOLEAN_ASSERTIONS = ("visible", "hidden", "enabled", "disabled")
PERSONAL = re.compile(
    r"https?://\S+|/(?:[^/\s]+/)+\S*|[\w.+-]+@[\w.-]+|(?:\d[ -]?){7,}\d|"
    r"bearer\s+\S+|(?:密码|口令|密钥|验证码|password|token|cookie|secret|authorization|api[_-]?key)"
    r"\s*[:=：]\s*.*|[A-Za-z0-9_=-]{24,}", re.I,
)


def label(s):
    return PERSONAL.sub("***", " ".join(str(s or "")[:500].split()))[:120]


def ref(r):
    return dict(id=r["id"], kind=r["kind"], rev=r["rev"], name=label(r["name"]))


def link(ws, page, **params):
    query = urlencode(dict(ws=ws, page=page, **params))
    return "/testpilot/?space=web#/acceptance?" + query


def portion(rows, offset):
    require(type(offset) is int and 0 <= offset <= 10_000_000, "偏移量无效")
    return dict(total=len(rows), offset=offset, items=rows[offset:offset + PAGE],
                nextOffset=offset + PAGE if offset + PAGE < len(rows) else None)


def reportable(r):
    return (r["kind"] == "run" and not r.get("caseRecord")
            and (r.get("op") == "autonomous" or p4_reports.is_playback(r)))


def report_url(w, run):
    if run.get("op") == "autonomous":
        return link(w, "探索测试", tab="history", key=run["id"], report=1)
    return link(w, "自动化用例", tab="replay", key=run["id"])


def coverage(wb, w, rows, body):
    by_id = {x["id"]: x for x in rows}
    _, points = wb.core.relations(rows, wb.planner.ASSERTIONS)
    module, outcome = body.get("module", ""), body.get("outcome", "")
    require(isinstance(module, str) and len(module) <= 160, "无效的模块名称")
    require(outcome in ("", "已覆盖", "未覆盖", "待复核", "未执行", "执行中", "待验证",
                        "部分执行", "失败", "受阻", "通过"), "未识别的覆盖状态")
    modules, covered_modules, totals = set(), set(), Counter()
    items, covered = [], 0
    for p in points:
        name = (p.get("module") or "").strip() or "未分组"
        if module and module != name:
            continue
        modules.add(name)
        totals[p["outcome"]] += 1
        valid = p["state"] in ("通过", "待验证")
        if valid:
            covered_modules.add(name)
            covered += 1
        if outcome and outcome not in (p["state"], p["outcome"], "已覆盖" if valid else "未覆盖"):
            continue
        evidence = []
        for e in p["evidence"][:8]:
            row = dict(script=e["script"], dataset=label(e.get("dataset")), status=e["status"])
            r = by_id.get(e.get("run"))
            if r and reportable(r):
                row.update(run=r["id"], report=report_url(w, r))
            evidence.append(row)
        items.append(dict(**ref(by_id[p["id"]]), module=label(name), state=p["state"],
                          outcome=p["outcome"], scripts=p["scripts"][:10],
                          evidence=evidence, evidenceTotal=len(p["evidence"]),
                          reasons=list(dict.fromkeys(e["reason"] for e in p["skipped"]))[:5]))
    total = sum(totals.values())
    summary = dict(points=total, covered=covered, uncovered=total-covered, modules=len(modules),
                   coveredModules=len(covered_modules), outcomes=dict(totals))
    return dict(ws=w, summary=summary, url=link(w, "覆盖率分析", module=label(module), status=outcome),
                **portion(items, body.get("offset", 0)))


def status(s):
    return {"有问题": "失败", "无法执行": "受阻", "已停止": "受阻"}.get(s, s) \
        if s in ("有问题", "无法执行", "已停止", "通过", "失败", "受阻", "执行中") else "未执行"


def boolean_observation(value):
    # The browser runner serializes literal booleans as lowercase strings.
    # Explicitly reject numbers, page text and missing readings.
    if type(value) is bool:
        return value
    if value in ("true", "false"):
        return value == "true"
    return None


def detail(w, r, batches=()):
    auto = r.get("op") == "autonomous"
    row = dict(**ref(r), status=status(r.get("status")), date=r.get("date"), report=report_url(w, r),
               mode="自主测试" if auto else label(r.get("mode")), env=r.get("env"),
               environment=label(r.get("environment")))
    if auto:
        scenes = r.get("results", [])
        row["scenarios"] = dict(Counter(status(x.get("status")) for x in scenes))
        row["issues"] = [dict(name=label(x.get("name")), status=status(x.get("status")),
                              point=x.get("point")) for x in scenes if status(x.get("status")) != "通过"][:8]
    else:
        row.update(script=r["script"], version=r.get("version"), dataset=label(r.get("datasetName")),
                   retryOf=r.get("retryOf"), overridden=bool(r.get("parameterNames")))
        if isinstance(r.get("token"), str) and r["token"] in batches:
            row["batchId"] = r["token"]
        if row["status"] in ("受阻", "失败", "未执行"):
            # P3 falls back to the original note if it cannot classify the
            # problem. That note can contain page content, so never forward it.
            reason = p3_runner.diagnosis(dict(status=row["status"], note=r.get("note") or "",
                       details=[x for x in r.get("details", []) if x.get("status") == "failed"]))
            row["reason"] = reason if reason != r.get("note") else "具体原因请查看本机报告。"
        failed = next(((i, x) for i, x in enumerate(r.get("details", []), 1)
                       if x.get("status") in ("failed", "blocked", "失败", "有问题", "受阻")), None)
        if failed:
            i, step = failed
            row["firstFailure"] = dict(number=i, phase=label(step.get("phase")),
                                       action=label(step.get("action")), step=label(step.get("step")),
                                       mismatch=bool(step.get("mismatch")))
            if step.get("action") in BOOLEAN_ASSERTIONS and step.get("mismatch") is True:
                expected = boolean_observation(step.get("expected"))
                actual = boolean_observation(step.get("actual"))
                if expected is not None and actual is not None:
                    row["firstFailure"].update(expected=expected, actual=actual)
        if r.get("suite"):
            row.update(suite=label(r["suite"]), suiteRev=r.get("suiteRev"),
                       batch=link(w, "测试套件", tab="batch", key=r["id"]))
    return row


def report(wb, w, rows, body):
    ident, token = body.get("id"), body.get("token")
    env, state = body.get("env"), body.get("status")
    period, day = body.get("range", "全部时间"), body.get("day")
    require(isinstance(period, str) and period in RANGES, "请检查报告时间范围")
    if day is not None:
        require(isinstance(day, str) and re.fullmatch(r"\d{4}[-/]\d{2}[-/]\d{2}", day),
                "请选择有效日期")
        try:
            day = date.fromisoformat(day.replace("/", "-"))
        except ValueError:
            raise ValueError("请选择有效日期") from None
    require(state in (None, "通过", "失败", "受阻", "执行中", "未执行"), "请检查报告状态")
    require(not (ident and token), "请选执行 ID 或批次编号之一")
    matches = [r for r in rows if reportable(r)
               and (not ident or r["id"] == ident) and (not token or r.get("token") == token)]
    if env:
        require(any(x["kind"] == "env" and x["id"] == env for x in rows)
                or any(x.get("env") == env for x in matches), "该项目未找到对应的执行环境")
        matches = [x for x in matches if x.get("env") == env]
        require(not (ident or token) or matches, "所选环境中没有对应报告")
    planned = len(matches)
    job = {}
    if token:
        planned = max([planned] + [x.get("planned") or 0 for x in matches])
        with closing(sqlite3.connect(wb.DB)) as db:
            if db.execute("SELECT 1 FROM dsh_jobs WHERE ws=? AND token=?", (w, token)).fetchone():
                job = wb.jobs.get(db, w, token)
                require(job["op"] in ("run", "autonomous"), "该批次不属于测试执行")
                if job["op"] == "run":
                    planned = max(planned, job["total"])
            else:
                require(matches, "该项目未找到对应的执行批次")
    elif ident:
        require(matches, "该项目未找到对应的执行报告")
    if day or RANGES[period]:
        today = datetime.now(LOCAL).date()
        def in_scope(x):
            stamp = wb.core._run_date(x).astimezone(LOCAL).date()
            return (not day or day == stamp) and (
                not RANGES[period] or 0 <= (today-stamp).days < RANGES[period])
        matches = [x for x in matches if in_scope(x)]
        # Missing rows carry no execution date. Do not attribute them to a
        # selected day or relabel executions outside the filter as skipped.
        planned = len(matches)
    if not token:
        matches.sort(key=wb.core._run_date, reverse=True)
    counts = Counter(status(x.get("status")) for x in matches)
    missing = max(0, planned-len(matches))
    counts["未执行"] += missing
    if state:
        matches = [r for r in matches if status(r.get("status")) == state]
    page = portion(matches, body.get("offset", 0))
    # Expose only locally generated execution IDs confirmed by this workspace's
    # job ledger. Never forward an arbitrary imported token or an auth value.
    candidates = {r["token"] for r in page["items"]
                  if isinstance(r.get("token"), str) and RUN_BATCH.fullmatch(r["token"])}
    batches = set()
    if candidates:
        with closing(sqlite3.connect(wb.DB)) as db:
            marks = ",".join("?" for _ in candidates)
            batches = {key for (key,) in db.execute(
                f"SELECT token FROM dsh_jobs WHERE ws=? AND token IN ({marks}) "
                "AND json_extract(data, '$.op')='run'", (w, *candidates))}
    page["items"] = [detail(w, r, batches) for r in page["items"]]
    page["url"] = link(w, "测试报告", range=period, env=env or "", status=state or "",
                       day=day.strftime("%Y/%m/%d") if day else "")
    if job:
        page["taskStatus"] = job["status"]
    if missing:
        why = {"已停止": "批次已停止", "执行异常": "批次执行异常", "已中断": "任务中断",
               "提前结束": "批次提前结束", "执行中": "正在排队", "已暂停": "等待恢复"}
        page["pending"] = dict(count=missing, reason=why.get(job.get("status"), "暂无执行记录"))
    return dict(ws=w, planned=planned, outcomes=dict(counts), **page)


def trace(wb, w, rows, body, snapshot):
    """Walk upstream and downstream independently, never across peer branches."""
    by_id = {r["id"]: r for r in rows}
    start = by_id.get(body.get("id"))
    require(start and (start["kind"] in ("req", "point", "script", "doc", "suite", "source") or
                       reportable(start)), "该工作区或版本中找不到指定需求、测试点、用例、套件或报告")
    script_results = {}
    stale, _ = wb.core.relations(rows, wb.planner.ASSERTIONS, script_results)
    related = {}

    def add(r, direction):
        ident = r["id"]
        k = (ident, r["rev"])
        if k in related:
            return
        current = by_id.get(ident, {}).get("rev")
        item = dict(**ref(r), direction=direction, stale=ident in stale,
                    current=current == r["rev"], currentRev=current)
        pins = {}
        if r["kind"] in ("point", "req"):
            for field in ("req", "doc", "source"):
                if r.get(field):
                    pins[r[field]] = r.get(field + "Rev", 1)
        elif r["kind"] == "script":
            pins = {p: r.get("pointRevs", {}).get(p, 1) for p in wb.core.points(r)}
            if current == r["rev"] and ident in script_results and not snapshot:
                item["outcome"] = script_results[ident]["status"]
        elif r["kind"] == "suite":
            pins = r.get("versions") or {}
        elif r["kind"] == "run":
            pins = dict(r.get("sourceRevs") or {})
            if r.get("script"):
                pins[r["script"]] = r.get("version")
        changes = []
        for pin, expected in pins.items():
            now = by_id.get(pin, {})
            if not now or now.get("archived") or expected and now["rev"] != expected:
                changes.append(dict(id=pin, boundRev=expected, currentRev=now.get("rev"),
                                    reason="来源缺失" if not now else
                                    "已归档" if now.get("archived") else "修订已变化"))
        if changes:
            item.update(changes=changes[:10], changeCount=len(changes))
        if r["kind"] == "run":
            item.update(status=status(r.get("status")), report=report_url(w, r), version=r.get("version"))
        if r["kind"] == "script":
            item.update(draft=bool(r.get("draft")), points=wb.core.points(r)[:20])
        if r["kind"] in ("point", "req"):
            item.update(module=label(r.get("module")), review=label(r.get("review")))
        related[k] = item

    def parent(ident, kind, rev=None):
        x = by_id.get(ident)
        if not x or x["kind"] != kind:
            return
        if rev and rev != x["rev"]:
            if snapshot:
                return
            try:
                x = wb.asset(w, ident, rev)
            except ValueError:
                return
        if (ident, x["rev"]) not in related:
            add(x, "上游")
            parents(x)

    def parents(x):
        kind = x["kind"]
        if kind == "run":
            parent(x.get("script"), "script", x.get("version"))
            for pid, rev in (x.get("sourceRevs") or {}).items():
                parent(pid, "point", rev)
            for scene in x.get("results", []):
                parent(scene.get("point"), "point", scene.get("pointRev"))
        elif kind == "suite":
            for ident in x.get("ids", []):
                parent(ident, "script", x.get("versions", {}).get(ident))
        elif kind == "script":
            for ident in wb.core.points(x):
                parent(ident, "point", x.get("pointRevs", {}).get(ident, 1))
        elif kind in ("req", "point"):
            k = wb.core.PARENTS[kind]
            parent(x.get(k), k, x.get(k+"Rev", 1))
            if kind == "req":
                parent(x.get("source"), "source", x.get("sourceRev"))

    add(start, "当前")
    parents(start)
    children = {start["id"]}
    for kind in ("req", "point", "script", "suite", "run"):
        for x in reversed(rows):
            if x["kind"] != kind:
                continue
            if kind == "run":
                if not reportable(x):
                    continue
                refs = [x.get("script"), x.get("suiteId"), *x.get("sourceRevs", {}),
                        *(scene.get("point") for scene in x.get("results", []))]
            elif kind == "suite":
                refs = x.get("ids", [])
            elif kind == "script":
                refs = wb.core.points(x)
            else:
                refs = [x.get(wb.core.PARENTS[kind])]
                if kind == "req":
                    refs.append(x.get("source"))
            if children.intersection(refs):
                # A sibling script in a suite is not part of the selected branch.
                if kind != "suite":
                    children.add(x["id"])
                add(x, "下游")
    return dict(ws=w, snapshot=snapshot, **portion(list(related.values()), body.get("offset", 0)))


def replay(wb, w, body):
    """User-typed command only. No arbitrary URLs, arguments or login/session data."""
    require(set(body) <= {"op", "ws", "id", "rev"}, "回放仅接受用例或套件编号和修订号")
    ident, rev = body.get("id"), body.get("rev")
    require(ident and type(rev) is int and rev >= 1, "请选择正式用例或套件及修订号")
    target = wb.asset(w, ident)
    require(target["kind"] in ("script", "suite") and not target.get("deleted")
            and not target.get("draft") and target["rev"] == rev, "请核实目标及当前修订号")
    env = p3_runner.fixed(wb, w, target.get("env"), "env")
    url = env["url"]
    require(not urlsplit(url).scheme and Path(url).is_absolute()
            and Path(url).suffix.lower() in (".html", ".htm"), "对话回放仅支持本地 HTML")
    wb.validate_url(url)
    require(not target.get("login") and target.get("envRev", env["rev"]) == env["rev"],
            "环境版本变化或需要登录，请使用工作台核对")
    args = dict(op="run", ws=w, env=env["id"], envRev=env["rev"], visible=False, mode="脚本回放")
    if target["kind"] == "suite":
        require(set(target["ids"]) == set(target.get("versions") or {}), "请先保存套件的用例版本")
        args.update(suiteId=ident, suiteRev=rev)
    else:
        args.update(ids=[ident], versions={ident: rev})
    cases = p3_runner.pick(wb, w, args, env)
    for case in cases:
        require(case.get("env") == env["id"] and not case.get("draft") and not case.get("login")
                and not case.get("deleted"), "只允许同一环境的免登录正式用例")
        flow = p3_runner.flow_for(wb, w, case, args, env)
        require(not flow or not flow.get("login"), "含登录状态的流程请在工作台执行")
    planned = len(p3_runner.matrix(cases, args))
    result = wb.dispatch(args)
    url = (link(w, "测试套件", tab="batch", token=result["token"])
           if target["kind"] == "suite" else link(w, "测试报告", env=env["id"]))
    return dict(ws=w, token=result["token"], planned=planned, id=ident, rev=rev, url=url)


def dispatch(wb, w, body):
    op = body["op"]
    require(op in OPS, "未知对话操作")
    for key in ("id", "token", "env"):
        if key in body:
            require(isinstance(body[key], str) and IDENT.fullmatch(body[key]), "条目或批次编号无效")
    if op == "chatReplay":
        return replay(wb, w, body)
    snapshot = body.get("snapshot", 0)
    require(type(snapshot) is int and snapshot >= 0, "项目快照编号无效")
    if snapshot:
        require(op == "chatTrace", "历史快照不含运行状态，请在当前工作版查询")
        with closing(sqlite3.connect(wb.DB)) as db:
            rows = wb.core.archived(db, w, snapshot)
    else:
        rows = wb.allrows(w)
    if op == "chatCoverage":
        return coverage(wb, w, rows, body)
    if op == "chatReport":
        return report(wb, w, rows, body)
    return trace(wb, w, rows, body, snapshot)
