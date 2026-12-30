"""Durable project tasks. Pause cooperatively at model, save and case boundaries."""

import json
import sqlite3
import threading
from contextlib import closing
from datetime import datetime, timezone

live = ("执行中", "暂停中", "已暂停", "停止中")
mutex = threading.RLock()
signals = threading.Condition(mutex)


def save(db, task):
    task["updated"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if task["op"] == "analyze":
        events = task.setdefault("events", [])
        event = {
            k: task.get(k)
            for k in (
                "status",
                "stage",
                "current",
                "done",
                "count",
                "processed",
                "batch",
            )
        }
        if not events or any(events[-1].get(k) != v for k, v in event.items()):
            events.append({**event, "at": task["updated"]})
    db.execute(
        "INSERT INTO dsh_jobs VALUES (?,?,?) ON CONFLICT(token) DO UPDATE SET data=excluded.data",
        (task["token"], task["ws"], json.dumps(task, ensure_ascii=False)),
    )


def get(db, w, t):
    row = db.execute(
        "SELECT data FROM dsh_jobs WHERE ws=? AND token=?", (w, t)
    ).fetchone()
    if not row:
        raise ValueError("工作区内未找到任务")
    return json.loads(row[0])


def recover(path):
    with closing(sqlite3.connect(path)) as db, db:
        for (s,) in db.execute("SELECT data FROM dsh_jobs").fetchall():
            j = json.loads(s)
            if j["status"] in live:
                j.update(
                    status="已中断" if j["status"] != "停止中" else "已停止",
                    note="服务已重启",
                )
                save(db, j)


def listing(path, w):
    with closing(sqlite3.connect(path)) as db:
        rows = db.execute(
            "SELECT data FROM dsh_jobs WHERE ws=? ORDER BY rowid DESC LIMIT 80", (w,)
        )
        return [
            {
                k: v
                for k, v in json.loads(a).items()
                if k != "refs" and not k.startswith("_")
            }
            for (a,) in rows
        ]


def new(wb, w, token, op, cases, name, **settings):
    task = dict(
        token=token,
        ws=w,
        op=op,
        name=name,
        done=0,
        total=len(cases),
        status="执行中",
        refs=[[x["id"], x.get("rev")] for x in cases],
        sources=[
            dict(
                id=x["id"],
                name=x["name"],
                rev=x["rev"],
                kind=x["kind"],
                module=x.get("module", ""),
            )
            for x in cases
        ]
        if op == "analyze"
        else [],
        created=wb.now(),
        count=0,
        **settings,
    )
    with closing(sqlite3.connect(wb.DB)) as db, db:
        save(db, task)


def checkpoint(wb, w, t, **fields):
    with signals:
        while True:
            with closing(sqlite3.connect(wb.DB)) as db, db:
                j = get(db, w, t)
                if j["status"] == "停止中":
                    return False
                if j["status"] == "暂停中":
                    j["status"] = "已暂停"
                if fields or j["status"] == "已暂停":
                    j.update(fields)
                    save(db, j)
                if j["status"] != "已暂停":
                    return True
            signals.wait()


def finish(wb, w, t, error=None):
    with signals, closing(sqlite3.connect(wb.DB)) as db, db:
        j = get(db, w, t)
        status = (
            "已停止" if j["status"] == "停止中" else "执行异常" if error else "已结束"
        )
        if not error and j["done"] < j["total"] and status == "已结束":
            status = "提前结束"
        j.update(status=status, note=error or "", stage="")
        save(db, j)


def control(wb, w, b):
    action = b.get("action", "list")
    if action != "list":
        t = b["token"]
        with signals, closing(sqlite3.connect(wb.DB)) as db, db:
            j = get(db, w, t)
            state = j["status"]
            if (
                action == "resume"
                and j["op"] == "analyze"
                and state in ("已中断", "执行异常")
            ):
                with wb.guard:
                    wb.check(w not in wb.active.values(), "当前项目有任务运行中")
                    wb.active[t] = w
                j.update(status="执行中", note="")
                save(db, j)
                db.commit()
                threading.Thread(target=wb.p1_model.bound(worker), args=(wb, w, t), daemon=True).start()
            else:
                table = {
                    "pause": (("执行中",), "暂停中"),
                    "resume": (("暂停中", "已暂停"), "执行中"),
                    "stop": (("暂停中", "已暂停", "执行中"), "停止中"),
                }
                wb.check(
                    action in table and state in table[action][0],
                    "任务状态已变化，请刷新",
                )
                j["status"] = table[action][1]
                if action == "stop" and j["op"] != "analyze":
                    (wb.FILES / t / "stop").touch()
                save(db, j)
            signals.notify_all()
    return dict(tasks=listing(wb.DB, w))


def analysis(wb, w, b):
    ids = b["ids"]
    wb.check(isinstance(ids, list) and 0 < len(ids) <= 100, "请选择 1 至 100 条资料")
    cases = [wb.asset(w, i) for i in dict.fromkeys(ids)]
    full = bool(b.get("project") or any(x["kind"] == "source" for x in cases))
    if full:
        wb.check(
            all(
                x["kind"] in ("doc", "source") and not x.get("archived") for x in cases
            ),
            "请选择文档和源码快照",
        )
    wb.check(
        all(
            not x.get("deleted")
            and (
                (x["kind"] in ("doc", "req") and x.get("text"))
                or x["kind"] == "source"
                and x.get("files")
            )
            for x in cases
        ),
        "请选择已有正文的文档或需求",
    )
    t = wb.key()
    with wb.guard:
        wb.check(w not in wb.active.values(), "当前项目有任务运行中")
        new(
            wb,
            w,
            t,
            "analyze",
            cases,
            cases[0]["name"]
            if len(cases) == 1
            else cases[0]["name"] + " 等 " + str(len(cases)) + " 份材料",
            project=full,
            scope=str(b.get("scope", ""))[:300],
        )
        wb.active[t] = w
    threading.Thread(target=wb.p1_model.bound(worker), args=(wb, w, t), daemon=True).start()
    return dict(token=t)


def worker(wb, w, t):
    import p1_model

    p1_model.current.job = (wb.DB, w, t)
    err = None
    try:
        with closing(sqlite3.connect(wb.DB)) as db:
            j = get(db, w, t)
        if j.get("project"):
            import p1_analysis

            return p1_analysis.run(wb, w, t, j)
        count = j["count"]
        for n in range(j["done"], j["total"]):
            i, rev = j["refs"][n]
            a = wb.asset(w, i)
            wb.check(a["rev"] == rev and not a.get("deleted"), "来源已变化，请重新分析")
            requirement = a["kind"] == "req"
            stage = "提炼测试点" if requirement else "提取需求"
            if not checkpoint(wb, w, t, stage=stage, current=a["name"]):
                return
            fields = ["name", "module", "text", "state"]
            data = {
                "source": {
                    k: a.get(k)
                    for k in [
                        "id",
                        "rev",
                        "name",
                        "text",
                        "module",
                        "basis",
                        "intent",
                        "expect",
                        "scenario",
                        "precondition",
                        "role",
                        "platform",
                    ]
                }
            }
            prompt = "逐项提炼可追溯的功能需求，name 为功能名，module 为业务模块，text 包含来源章节、角色、操作、规则和预期。state 取已明确或待澄清。"
            if requirement:
                fields.extend(
                    [
                        "scenario",
                        "priority",
                        "precondition",
                        "intent",
                        "platform",
                        "expect",
                        "basis",
                    ]
                )
                prompt = "仅针对 source 中的单条规则，按风险优先生成 3 至 8 个可执行的场景、边界与异常测试点。相同规则仅变更测试数据时合并为参数化样例。不要扩展到其他需求。每条只检查一个结果。name 为场景，text 为操作和可观察的预期，module 为模块，scenario 为分组。state 选可验证、探索线索或待澄清。已有场景去重。priority 为 P0/P1/P2，precondition 写具体前置数据，intent 具体点击动作，platform 从 Web、后台、小程序、H5、接口选择，expect 只写可观察的预期，basis 逐字引用所选需求中的依据。"
                rows = wb.allrows(w)
                data["doc"] = a.get("basis", "")
                data["existing"] = [x["name"] for x in rows if x.get("req") == i]
                data["knowledge"] = [
                    x.get("text")
                    for x in rows
                    if x["kind"] == "knowledge"
                    and (not x.get("module") or x["module"] == a.get("module"))
                ][:12]
            results = wb.analyse(prompt, data, fields)
            if not checkpoint(wb, w, t, stage="保存草稿"):
                return
            created = wb.dispatch(
                dict(
                    op="derive", ws=w, source=i, rev=rev, items=results, analysisToken=t
                )
            )
            count += len(created)
            if not checkpoint(wb, w, t, done=n + 1, count=count):
                return
    except Exception as e:
        err = (
            str(e)[:180]
            if isinstance(e, ValueError)
            else "分析未完成，请检查本机模型状态后恢复"
        )
    finally:
        p1_model.current.job = None
        try:
            finish(wb, w, t, err)
        finally:
            with wb.guard:
                wb.active.pop(t, None)
