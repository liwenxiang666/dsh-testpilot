"""Isolated autonomous browser contract tests. Real Chrome, deterministic planner, no user data."""

import sys
import unittest
import tempfile
import time
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import workbench as wb
import autonomous as auto


def plan(action="text", value="已发布", target="列表标题"):
    return {
        "action": action,
        "value": value,
        "target": target,
        "attribute": "",
        "label": target + "应为" + value,
    }


def decide(prompt, data, fields):
    if prompt == auto.CONTRACT:
        value = "查找" if "查找" in data["expect"] else "已发布"
        return [plan(value=value)]

    def find(tag):
        return next(x for x in data["controls"] if x[1].startswith(tag))

    if len(data["history"]) == 0:
        return [
            dict(
                action="click",
                target=find("button")[0],
                label="切换",
                check="",
                value="",
            )
        ]
    # The model's attempted override must not change the sealed literal.
    return [
        dict(
            action="check", target=find("h2")[0], label="标题", check="1", value="已发布"
        )
    ]


class WebAutonomy(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name)
        self.html = path / "isolated.html"
        self.sample_number = "13" + "0" * 9
        self.html.write_text(f"""<!doctype html><html lang="zh"><meta charset="utf-8">
            <h2 id="filter">草稿</h2><button id="turn" onclick="document.querySelector('h2').textContent='已发布'">切换</button>
            <input type="password" placeholder="密码" value="never-send">
            <span>{self.sample_number}</span><input placeholder="请输入验证码">
            </html>""")
        self.directory = path

        def validate(url):
            wb.check(url == str(self.html), "仅限隔离站点")

        config = patch.multiple(
            wb,
            DB=path / "qa.db",
            FILES=path / "artifacts",
            schedule=lambda: None,
            validate_url=validate,
            analyse=decide,
        )
        config.start()
        self.addCleanup(config.stop)
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.env = wb.store(self.ws, "env", dict(name="隔离演示", url=str(self.html)))[
            "id"
        ]

    def call(self, op="autonomous", **args):
        return wb.dispatch(dict(op=op, ws=self.ws, **args))

    def finish(self, token):
        end = time.monotonic() + 45
        while token in wb.active and time.monotonic() < end:
            time.sleep(0.1)
        self.assertNotIn(token, wb.active)
        return next(x for x in wb.allrows(self.ws) if x.get("token") == token)

    def test_inflight_is_persisted_before_planning(self):
        observations = []
        def inspect(prompt, data, fields):
            if prompt == auto.CONTRACT:
                row = next(x for x in wb.allrows(self.ws) if x["kind"] == "run")
                current = self.call("autonomousDetail", id=row["id"])
                observations.append(([x["status"] for x in current["results"]],
                                     current["done"], current["skipped"]))
            return decide(prompt, data, fields)

        ids = [wb.store(self.ws, "point", dict(name=x, expect=x, state="可验证",
                                               review="已采纳"))["id"]
               for x in ("切换后已发布", "切换后查找")]
        with patch.object(wb, "analyse", inspect):
            self.finish(self.call(env=self.env, ids=ids)["token"])
        self.assertEqual(observations, [(["执行中", "未执行"], 0, 1),
                                        (["通过", "执行中"], 1, 0)])

    def test_stopped_planner_counts_time_but_not_queued_checks(self):
        def stop(*args, **kwargs):
            time.sleep(0.08)
            raise auto.Stop()

        ids = [wb.store(self.ws, "point", dict(name=x, expect=x, state="可验证",
                                               review="已采纳"))["id"]
               for x in ("切换后已发布", "切换后查找")]
        with patch.object(wb, "analyse", stop):
            report = self.finish(self.call(env=self.env, ids=ids)["token"])
        attempted, queued = report["results"]
        self.assertEqual([attempted["status"], queued["status"]], [auto.BLOCK, auto.SKIP])
        self.assertEqual((report["passed"], report["skipped"], queued["ms"]), (0, 1, 0))
        self.assertGreaterEqual(report["ms"], attempted["ms"])
        self.assertGreaterEqual(attempted["ms"], 80)

    def test_browser_evidence_and_retry(self):
        pts = [
            wb.store(
                self.ws,
                "point",
                dict(name=x, expect=x, state="可验证", review="已采纳"),
            )
            for x in ("切换后已发布", "切换后查找")
        ]
        first = self.finish(
            self.call(env=self.env, ids=[p["id"] for p in pts])["token"]
        )
        self.assertEqual(
            (first["passed"], first["failed"], first["blocked"]),
            (1, 1, 0),
            first["results"],
        )
        self.assertEqual(first["status"], auto.FAIL)
        self.assertEqual(first["network"][0]["status"], 200)
        r = first["results"][1]
        self.assertEqual(r["steps"][-1]["expected"], "查找")
        self.assertIn("已发布", r["actual"])
        self.assertIn("dsh-test-plugin", r["steps"][-1]["engine"])
        self.assertTrue((wb.FILES / r["screenshot"].split("dsh-file/")[1]).is_file())
        self.assertNotIn("never-send", str(first))
        self.assertNotIn(self.sample_number, str(first))
        draft = self.call("autonomousDraft", id=first["id"], result=r["id"])
        self.assertTrue(draft["draft"])
        self.assertEqual(draft["steps"][-1]["value"], "查找")
        self.assertEqual(
            draft["id"],
            self.call("autonomousDraft", id=first["id"], result=r["id"])["id"],
        )
        with self.assertRaises(ValueError):
            self.call(retry=first["id"], range=["outside"])
        second = self.finish(self.call(retry=first["id"], range=[r["id"]])["token"])
        self.assertEqual((second["total"], second["failed"]), (1, 1))
        self.assertEqual(second["results"][0]["previous"], r["id"])
        self.assertEqual(second["results"][0]["criteria"], r["criteria"])
        self.assertEqual(
            self.call("autonomousDetail", id=first["id"])["rev"], first["rev"]
        )

    def test_partial_check_is_not_a_pass(self):
        def partial(prompt, data, fields):
            if prompt == auto.CONTRACT:
                return [plan(), plan(action="disabled", target="按钮", value="")]
            if len(data["checks"]) == 1:
                return [dict(action="blocked", label="还缺一项")]
            return decide(prompt, data, fields)

        with patch.object(wb, "analyse", partial):
            r = self.finish(
                self.call(env=self.env, goal="切换后标题已发布且按钮禁用")["token"]
            )
        self.assertEqual((r["status"], r["passed"], r["checks"]), (auto.BLOCK, 0, 1))
        self.assertFalse(r["results"][0]["draftable"])

    def test_rejects_invented_literal_before_opening_browser(self):
        r = self.finish(self.call(env=self.env, goal="文字为查询")["token"])
        self.assertEqual(r["status"], auto.BLOCK)
        self.assertEqual(r["network"], [])
        self.assertIn("预期值", r["results"][0]["note"])

    def test_isolation(self):
        p = wb.store(
            self.ws, "point", dict(name="未审核", expect="已发布", review="待审批")
        )
        with self.assertRaises(ValueError):
            self.call(env=self.env, ids=[p["id"]])
        with self.assertRaises(ValueError):
            self.call(env=self.env, goal="已发布", logins=["a"])
        with self.assertRaises(ValueError):
            self.call(env=self.env, goal="token:12345")
        with self.assertRaises(ValueError):
            self.call(env=self.env, goal="已发布", flow=p["id"])
        self.assertNotIn(self.ws, wb.active.values())

    def test_expired_during_step_restarts_from_entry_with_same_contract(self):
        events = []
        interrupted = False

        def ask(action, **kwargs):
            nonlocal interrupted
            events.append(action)
            if action in ("start", "reset", "observe"):
                return {"controls": [["1", "button", "切换"], ["2", "h2", "已发布"]]}
            if not interrupted:
                interrupted = True
                return {
                    "challenge": "登录已过期",
                    "step": {"status": "无法执行"},
                    "network": [{"status": 401, "blocked": False}],
                }
            s = kwargs["step"]
            return {
                "step": dict(s, status="通过", after="/ok.jpg", actual="已发布"),
                "replay": s,
            }

        r = dict(name="已发布", expect="已发布", steps=[], replay=[])
        run = dict(role="测试", goal="已发布", network=[])
        with (
            patch.object(
                auto,
                "takeover",
                return_value={
                    "controls": [],
                    "network": [{"status": 200, "blocked": False}],
                },
            ),
            patch.object(auto, "checkpoint"),
        ):
            auto.execute(wb, self.ws, "demo", run, r, ask, {}, None, lambda *args: None)
        self.assertEqual(events, ["start", "step", "reset", "step", "observe", "step"])
        self.assertEqual([x["status"] for x in run["network"]], [401, 200])
        self.assertEqual(r["status"], auto.PASS)
        self.assertEqual(len(r["interruptedSteps"]), 1)
        self.assertEqual(len(r["replay"]), 2)

    def test_legacy_scope(self):
        imported = dict(
            id="a",
            kind="script",
            rev=1,
            origin="模块测试点",
            manual="未测试",
            expect="已发布",
            point="p",
        )
        self.assertEqual(auto.derived([imported])["p"]["expect"], "已发布")
        self.assertFalse(
            auto.derived([imported, dict(imported, id="b", expect="草稿")])
        )
        self.assertFalse(auto.derived([dict(imported, rev=2)]))


if __name__ == "__main__":
    unittest.main()
