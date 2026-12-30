"""Driven by model.test.mjs with a loopback-only synthetic provider."""
import os
from pathlib import Path
import sys
import time
from tempfile import TemporaryDirectory
from threading import Timer
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import p1_model as model
import acceptance_browser_ai as planner
import workbench as wb


class ModelBridge(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(model, "_codex", side_effect=AssertionError("unexpected CLI")))
        self.assertNotIn("TESTPILOT_MODEL_SECRET", os.environ)
        self.assertNotIn("TESTPILOT_MODEL_PORT", os.environ)
        self.addCleanup(model.bind)
        model.bind()

    def test_session_queue(self):
        root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.multiple(wb, DB=root / "test.db", FILES=root / "files",
                                         active={}, schedule=lambda: None))
        wb.init()
        ws = wb.spaces()[0]["id"]

        def ask(op, **kw):
            return wb.dispatch(dict(ws=ws, op=op, **kw))

        def derive(item):
            model.bind("active")
            token = ask("analyze", ids=[item["id"]])["token"]
            # Changing route in the initiating tab must never redirect a running task.
            model.bind("unrelated", "codex")
            end = time.monotonic() + 4
            while token in wb.active and time.monotonic() < end:
                time.sleep(0.02)
            job = next(j for j in wb.jobs.listing(wb.DB, ws) if j["token"] == token)
            self.assertEqual(job["status"], "已结束", job.get("note"))
            usage, = job["usage"]
            self.assertEqual((usage["provider"], usage["model"]), ("synthetic", "selected"))
            self.assertEqual((usage["input_tokens"], usage["output_tokens"]), (15, 6))
            self.assertEqual(usage["skill"], "testpilot-qa")
            self.assertTrue(usage["success"])
            self.assertIn("boundary", usage["rules"])
            self.assertIn("money", usage["rules"])
            self.assertIn("state", usage["rules"])
            self.assertIn("idempotency", usage["rules"])
            child, = [r for r in wb.allrows(ws) if r.get(item["kind"]) == item["id"]
                      and r["kind"] in ("req", "point")]
            self.assertEqual(child["review"], "待审批")
            self.assertEqual(child[item["kind"] + "Rev"], item["rev"])
            return child

        doc = ask("save", item=dict(kind="doc", name="合成资料", text="重复提交比例超过 100% 时状态不变"))
        req = derive(doc)
        point = derive(req)
        self.assertEqual(point["expect"], "禁用提交")
        self.assertEqual(point["req"], req["id"])
        model.bind()
        review = ask("ai", task="评审测试点", fields=["risk"], input={"example":"review"})
        self.assertEqual(review, [{"risk":"待确认"}])

    def test_browser_steps(self):
        model.bind("existing")
        steps = planner.compile_cases("查询按钮与结果区", [{"index":3, "case":{"title":"查询"}}])
        self.assertEqual([s["action"] for s in steps[3]["steps"]], ["click", "text"])

    def test_reject_invalid_responses(self):
        for source, message in [("invalid", "结构"), ("truncated", "不完整"),
                                ("quota", "额度"), ("blank", "模型")]:
            with self.subTest(source=source), self.assertRaisesRegex(ValueError, message):
                wb.analyse("评审", {"example":source}, ["risk"])
        model.bind("closed")
        with self.assertRaisesRegex(ValueError, "未找到当前 DSH 会话"):
            wb.analyse("评审", {}, ["risk"])

    def test_no_implicit_fallback(self):
        with patch.object(model, "_PORT", ""):
            with self.assertRaisesRegex(ValueError, "DSH"):
                wb.analyse("评审", {}, ["risk"])
        with self.assertRaisesRegex(ValueError, "不支持"):
            model.bind(provider="auto")
        with self.assertRaisesRegex(ValueError, "无效"):
            model.bind("a\nb")

    def test_stop_host_task(self):
        root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.multiple(wb, DB=root / "test.db", FILES=root / "files",
                                         active={}, schedule=lambda: None))
        wb.init()
        ws = wb.spaces()[0]["id"]
        wb.jobs.new(wb, ws, "a", "analyze", [], "test")
        model.current.job = wb.DB, ws, "a"
        timer = Timer(0.35, lambda: wb.jobs.control(wb, ws, dict(action="stop", token="a")))
        timer.start()
        started = time.monotonic()
        try:
            with self.assertRaisesRegex(ValueError, "用户已停止任务"):
                model.structured_analysis("评审", {}, {"example":"hang"}, timeout=5)
            self.assertLess(time.monotonic()-started, 3)
            self.assertNotIn("usage", wb.jobs.listing(wb.DB, ws)[0])
        finally:
            timer.join()
            del model.current.job

    def test_timeout(self):
        with self.assertRaisesRegex(ValueError, "超时"):
            model.structured_analysis("评审", {}, {"example":"hang"}, timeout=0.35)


if __name__ == "__main__":
    unittest.main()
