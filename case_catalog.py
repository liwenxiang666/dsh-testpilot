"""Recycle bin and conversion of frozen observations into editable Web cases."""
from contextlib import closing
import sqlite3
import json


def dispatch(wb, w, b):
    with closing(sqlite3.connect(wb.DB, timeout=12)) as db, db:
        if b["op"] == "caseBin":
            items = db.execute(
                """select a.data from dsh_assets a join
                   (select id,max(rev) rev from dsh_assets where ws=? and kind='script' group by id) v
                   using(id,rev) where a.ws=? and json_extract(a.data,'$.deleted')
                   order by a.rowid desc""", (w, w))
            return {"items": [{k: x.get(k) for k in ("id","rev","name","module","origin","draft","updated")}
                               for x in (json.loads(r[0]) for r in items)]}
        db.execute("begin immediate")
        x = wb.asset(w, b["id"])
        wb.check(x["kind"] == "script" and x.get("deleted") and x["rev"] == b["rev"],
                 "回收站已更新，请刷新后重试")
        x.pop("deleted")
        # Never make a case runnable with missing dependencies.
        rows = {a["id"]:a for a in wb.allrows(w)}
        unavailable = [k for k in (x.get("env"), x.get("login"), x.get("flow"), *wb.core.points(x))
                       if k and k not in rows]
        if unavailable:
            x["draft"] = True
            x["restoreNote"] = "原有引用已移除，请重新配置环境、身份及关联测试点"
            for k in ("env","login","flow","point"):
                if x.get(k) in unavailable:
                    x[k] = ""
            x["points"] = [i for i in x.get("points",[]) if i not in unavailable]
            for item in x.get("expectations", []):
                if item.get("point") in unavailable:
                    item.pop("point")
        return wb.put(db, w, "script", x)


def from_result(wb, w, run, result):
    """Preserve the original assertion, never infer its target value from a failed run."""
    wb.check(result and result.get("draftable"), "仅可转入带有完整断言的测试步骤")
    with closing(sqlite3.connect(wb.DB, timeout=12)) as db, db:
        db.execute("begin immediate")
        existing = db.execute(
            """select id from dsh_assets where ws=? and kind='script'
               and json_extract(data,'$.originResult')=? limit 1""", (w,result["id"])).fetchone()
        if existing:
            item = wb.asset(w,existing[0])
            wb.check(not item.get("deleted"), "对应的用例已移入回收站，请先恢复")
            return item
        env = wb.asset(w,run["env"])
        wb.check(env["kind"]=="env" and not env.get("deleted"),"原测试环境已被移除")
        steps = [dict(s) for s in result["replay"]]
        expectations = []
        criteria = result.get("criteria") or {}
        # A takeover can leave interrupted evidence before the final replay.
        checks = [s for s in steps if s["action"] in wb.planner.ASSERTIONS]
        observations = [s for s in result["steps"] if s.get("criterion")][-len(checks):]
        for i, step in enumerate(checks):
            spec = criteria.get(observations[i]["criterion"],{}) if i < len(observations) else {}
            label = spec.get("label") or step.get("label") or result["expect"]
            step["expectationId"] = wb.key()
            expectations.append(dict(id=step["expectationId"], text=label, point=result["point"]))
        auto = run.get("caseRecord")
        draft = dict(
            name=run["name"] if auto else result["name"],
            env=run["env"], point=result["point"], module=result["module"],
            origin="AI 录制" if auto else "自主测试",
            originRun=run["id"], originResult=result["id"], draft=True,
            text=result["expect"], expect=result["expect"], expectations=expectations,
            steps=steps, login=run["login"], flow=run.get("flowId",""), flowRev=run.get("flowVersion"),
        )
        if result.get("point"):
            draft["pointRevs"] = {result["point"]: result.get("pointRev",1)}
        wb.validate(draft)
        return wb.put(db, w, "script", draft)
