"""Native chat bridge contract and actual local browser replay. No real workspace."""
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import time
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import workbench as wb


def route(url):
    target = urlsplit(url)
    assert not target.netloc and not target.scheme
    assert target.path == "/testpilot/" and target.query == "space=web"
    return {k: v[0] for k, v in parse_qs(target.fragment.split("?")[1]).items()}


class Bridge(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="qa-bridge-")
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        page = root/"form.html"
        page.write_text("""<!doctype html><meta charset="utf-8">
            <button onclick="document.querySelector('span').textContent='已完成'">提交</button>
            <span>未提交</span><em hidden>隐藏对照</em>""")
        for attr, value in dict(DB=root/"qa.db", FILES=root/"files", schedule=lambda: None,
                                validate_url=lambda u: self.assertEqual(u, str(page))).items():
            obj = patch.object(wb, attr, value)
            obj.start()
            self.addCleanup(obj.stop)
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.env = self.save("env", "离线样例", url=str(page))
        self.doc = self.save("doc", "表单规则", text="表单提交后显示已完成")
        self.req = self.save("req", "提交状态", doc=self.doc["id"], review="已采纳")
        self.point = self.save("point", "提交结果", req=self.req["id"], module="提交")
        self.case = self.script("提交表单", "已完成")

    def call(self, op, **args):
        return wb.dispatch(dict(op=op, ws=self.ws, **args))

    def save(self, kind, name, **args):
        return self.call("save", item=dict(kind=kind, name=name, **args))

    def script(self, name, expected):
        return self.save("script", name, env=self.env["id"], point=self.point["id"],
                         steps=[dict(action="click", target="button"),
                                dict(action="text", target="span", value=expected, timeout=300)])

    def play(self, asset):
        task = self.call("chatReplay", id=asset["id"], rev=asset["rev"])
        end = time.monotonic() + 60
        while task["token"] in wb.active:
            self.assertLess(time.monotonic(), end)
            time.sleep(.1)
        return task

    def test_real_headless_replay_report_links_and_partial_filters(self):
        bad = self.script("故意写错断言", "预期不匹配")
        suite = self.save("suite", "离线回放", ids=[self.case["id"], bad["id"]], env=self.env["id"])
        task = self.play(suite)
        token = task["token"]
        self.assertEqual(task["planned"], 2)
        self.assertEqual(route(task["url"]), dict(page="测试套件", ws=self.ws, tab="batch", token=token))
        all_runs = self.call("chatReport", token=token)
        self.assertEqual(all_runs["total"], 2)
        self.assertEqual(all_runs["outcomes"], {"通过": 1, "失败": 1, "未执行": 0}, all_runs)
        filtered = self.call("chatReport", env=self.env["id"], status="失败")
        self.assertEqual(filtered["outcomes"], all_runs["outcomes"])
        self.assertEqual(filtered["total"], 1)
        run = filtered["items"][0]
        self.assertEqual(run["script"], bad["id"])
        self.assertEqual(run["firstFailure"]["action"], "text")
        self.assertNotIn("actual", run["firstFailure"])
        self.assertNotIn("expected", run["firstFailure"])
        self.assertEqual(run["batchId"], token)
        self.assertEqual(route(run["report"]), dict(page="自动化用例", ws=self.ws, tab="replay", key=run["id"]))
        self.assertEqual(route(run["batch"])["key"], run["id"])
        for report in all_runs["items"]:
            subject = wb.asset(self.ws, report["id"])
            self.assertFalse(subject["visible"])
            self.assertEqual(subject["version"], 1)
            self.assertEqual(subject["details"][0]["status"], "passed")
            for field in ("before", "after"):
                image = subject["details"][-1][field]
                self.assertGreater((wb.FILES / image.removeprefix("/api/dsh-file/")).stat().st_size, 500)
        result = self.call("chatCoverage", module="提交", outcome="失败")
        self.assertEqual(result["summary"]["outcomes"], {"失败": 1})
        self.assertEqual(result["items"][0]["evidence"][-1]["report"], run["report"])
        if (ROOT / "dist/site.js").is_file():
            self.verify_links([task["url"], filtered["url"], run["report"], result["url"]])
        self.call("save", item=dict(bad, name="断言已更新"))
        trace = self.call("chatTrace", id=run["id"])
        self.assertEqual({x["kind"] for x in trace["items"]}, {"doc", "req", "point", "script", "run"})
        self.assertEqual(trace["items"][0]["changes"][0]["currentRev"], 2)
        self.assertEqual(trace["items"][1]["name"], bad["name"])
        self.assertFalse(trace["items"][1]["current"])
        single = self.play(self.case)
        self.assertEqual(route(single["url"]), dict(page="测试报告", ws=self.ws, env=self.env["id"]))
        self.assertEqual(self.call("chatReport", token=single["token"])["outcomes"]["通过"], 1)

    def test_boolean_failure_and_distinct_batches(self):
        invisible = self.save("script", "检查隐藏元素", env=self.env["id"], point=self.point["id"],
                              steps=[dict(action="visible", target="em", timeout=300)])
        suite = self.save("suite", "重复回放", ids=[self.case["id"], invisible["id"]], env=self.env["id"])
        first, second = self.play(suite), self.play(suite)
        failures = self.call("chatReport", status="失败")["items"]
        self.assertEqual(len(failures), 2)
        self.assertEqual({x["batchId"] for x in failures}, {first["token"], second["token"]})
        for report in failures:
            failure = report["firstFailure"]
            self.assertEqual(failure["action"], "visible")
            self.assertIs(failure["expected"], True)
            self.assertIs(failure["actual"], False)
            batch = self.call("chatReport", token=report["batchId"])
            self.assertEqual(batch["outcomes"], {"通过": 1, "失败": 1, "未执行": 0})
            self.assertEqual({x["batchId"] for x in batch["items"]}, {report["batchId"]})

    def test_boolean_observations_do_not_expose_arbitrary_values_or_foreign_batches(self):
        foreign = wb.key()
        with sqlite3.connect(wb.DB) as db:
            wb.jobs.save(db, dict(ws="other", token=foreign, op="run", status="已完成"))
        for action, expected, actual, mismatch, allowed in [
            ("hidden", True, False, True, True), ("enabled", "true", "false", True, True),
            ("disabled", "true", False, True, True), ("text", "true", "false", True, False),
            ("visible", True, "PRIVATE_CANARY", True, False),
            ("visible", "PRIVATE_CANARY", False, True, False),
            ("visible", True, 0, True, False), ("visible", True, None, True, False),
            ("visible", True, False, False, False),
        ]:
            with self.subTest(action=action, expected=expected, actual=actual):
                run = wb.store(self.ws, "run", dict(op="run", name="对照", status="有问题",
                    script=self.case["id"], token=foreign, version=1, details=[
                        dict(status="failed", action=action, expected=expected, actual=actual, mismatch=mismatch)]))
                report = self.call("chatReport", id=run["id"])["items"][0]
                self.assertNotIn("batchId", report)
                self.assertNotIn("PRIVATE_CANARY", json.dumps(report))
                self.assertEqual("expected" in report["firstFailure"], allowed)
                self.assertEqual("actual" in report["firstFailure"], allowed)

    def verify_links(self, links):
        # If the web app was built, also open the exact routes on a private
        # ephemeral port. Never consult a running DSH server or a user's DB.
        import qa_server
        with qa_server.ThreadingHTTPServer(
                ("127.0.0.1", 0), qa_server.Handler) as server:
            server.key = wb.key()
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                subprocess.run(["node", "tests/verify-links.mjs", str(server.server_port)],
                               input=json.dumps(dict(links=links, key=server.key)), text=True, cwd=ROOT, timeout=50, check=True)
            finally:
                server.shutdown()
                thread.join()

    def test_trace_revision_changes_and_snapshot_isolation(self):
        snap = self.call("publish", name="冻结")["number"]
        self.call("save", item=dict(self.doc, text="提交后需二次确认"))
        first = self.call("chatTrace", id=self.case["id"])
        rows = {x["kind"]: x for x in first["items"]}
        self.assertEqual(rows["doc"]["rev"], 1)
        self.assertEqual(rows["doc"]["currentRev"], 2)
        self.assertEqual(rows["req"]["changes"][0], dict(id=self.doc["id"], boundRev=1,
                         currentRev=2, reason="修订已变化"))
        self.assertEqual(rows["script"]["outcome"], "待复核")
        down = self.call("chatTrace", id=self.doc["id"])
        self.assertEqual([x["kind"] for x in down["items"]], ["doc", "req", "point", "script"])
        self.assertEqual(self.call("chatCoverage")["summary"]["covered"], 0)
        history = self.call("chatTrace", id=self.point["id"], snapshot=snap)
        self.assertTrue(all(x["current"] and not x["stale"] for x in history["items"]))
        self.assertFalse(any("outcome" in x or "changes" in x for x in history["items"]))
        for op in ("chatReport", "chatCoverage", "chatReplay"):
            with self.assertRaises(ValueError):
                self.call(op, id=self.case["id"], rev=1, snapshot=snap)

    def test_redaction_scope_and_pending_counts(self):
        secret = "PRIVATE_CANARY"
        run = wb.store(self.ws, "run", dict(op="run", name="password="+secret,
                       script=self.case["id"], env=self.env["id"], version=1, token="task1",
                       environment="https://example.invalid/"+secret, status="无法执行", planned=4,
                       details=[dict(status="blocked", actual=secret, step="验证码："+secret)],
                       loginName=secret, note=secret, raw=secret))
        wb.store(self.ws, "run", dict(op="autonomous", name="录制", caseRecord=True, status="通过"))
        second = wb.store(self.ws, "run", dict(op="autonomous", name="自主验证", status="有问题",
                    env="other", results=[dict(status="有问题", point=self.point["id"],
                                      name="https://example.invalid/"+secret, actual=secret)]))
        report = self.call("chatReport", token="task1")
        self.assertEqual(report["outcomes"], {"受阻": 1, "未执行": 3})
        self.assertEqual(report["pending"], dict(count=3, reason="暂无执行记录"))
        self.assertEqual(self.call("chatReport")["total"], 2)
        self.assertEqual(self.call("chatReport", env=self.env["id"])["total"], 1)
        result = self.call("chatReport", id=second["id"])["items"][0]
        self.assertEqual(route(result["report"])["page"], "探索测试")
        self.assertEqual(result["scenarios"], {"失败": 1})
        self.assertNotIn(secret, json.dumps([self.call("chatReport"),
                          self.call("chatTrace", id=self.point["id"])]))
        other = self.call("space", name="独立项目")["id"]
        for op, selector in (("chatReport", dict(id=run["id"])), ("chatReport", dict(token="task1")),
                            ("chatTrace", dict(id=run["id"])), ("chatReplay", dict(id=self.case["id"], rev=1))):
            with self.assertRaises(ValueError):
                wb.dispatch(dict(op=op, ws=other, **selector))

    def test_local_date_filters_and_pagination(self):
        for index in range(22):
            wb.store(self.ws, "run", dict(op="run", name="检查结果", status="无法执行",
                     script=self.case["id"], token="batch", version=1, note="HTTP 403",
                     date=f"2025-02-12T{index:02}:00:00+00:00"))
        first = self.call("chatReport")
        self.assertEqual((first["total"], first["nextOffset"]), (22, 20))
        self.assertIn("拒绝访问", first["items"][0]["reason"])
        second = self.call("chatReport", offset=first["nextOffset"])
        self.assertEqual(len(second["items"]), 2)
        self.assertIsNone(second["nextOffset"])
        local = self.call("chatReport", token="batch", day="2025-02-13")
        self.assertEqual(local["outcomes"], {"受阻": 6, "未执行": 0})
        self.assertEqual(route(local["url"])["day"], "2025/02/13")
        self.assertEqual(self.call("chatReport", day="2025/02/12")["total"], 16)
        for invalid in (dict(day="2025-02-31"), dict(offset=-1), dict(range="未来 7 天")):
            with self.assertRaises(ValueError):
                self.call("chatReport", **invalid)

    def test_replay_scope_guard(self):
        remote = wb.store(self.ws, "env", dict(name="站点", url="https://example.invalid/"))
        for variant in (dict(env=remote["id"]), dict(login="private"), dict(draft=True)):
            item = dict(self.case, **variant)
            item.pop("id")
            unsafe = wb.store(self.ws, "script", item)
            with self.assertRaises(ValueError):
                self.call("chatReplay", id=unsafe["id"], rev=1)
        for extra in (dict(rev=2), dict(rev=True), dict(rev=1, visible=True), dict(rev=1, params={})):
            with self.assertRaises(ValueError):
                self.call("chatReplay", id=self.case["id"], **extra)
        self.assertEqual(self.call("chatReport")["total"], 0)
        self.assertFalse(wb.active)


if __name__ == "__main__":
    unittest.main(verbosity=2)
