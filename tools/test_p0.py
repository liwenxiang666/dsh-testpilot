"""P0 project and queue regression. Run python3 tools/test_p0.py from the repository root.

Uses only disposable workspaces, local SQLite and an event-controlled model double.
"""

from contextlib import closing
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import workbench as wb


class ProjectTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.enterContext(
            patch.multiple(
                wb,
                DB=self.root / "test.db",
                FILES=self.root / "files",
                ROOT=self.root / "qa",
                schedule=lambda: None,
                active={},
            )
        )
        self.model = self.enterContext(patch.object(wb, "analyse", autospec=True))
        self.model.side_effect = AssertionError("unexpected model invocation")
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.other = self.call("space", name="项目乙")["id"]
        self.release = threading.Event()
        self.addCleanup(self.stop_remaining)

    def call(self, op, ws=None, **params):
        return wb.dispatch(dict(op=op, ws=self.ws if ws is None else ws, **params))

    def save(self, kind, name, **params):
        return self.call("save", item=dict(kind=kind, name=name, **params))

    def doc(self, name="目录"):
        return self.save("doc", name, text="切换至已发布文章，作者筛选应显示")

    def derive(self, src, title):
        row = dict(name=title, text=src["text"])
        return self.call("derive", source=src["id"], rev=src["rev"], items=[row])[0]

    def review(self, x, action="已采纳"):
        self.call("review", action=action, refs={x["id"]: x["rev"]})
        return wb.asset(self.ws, x["id"])

    def test_context_bind_switch(self):
        parent = self.root / "项目"
        child = parent / "子项目"
        child.mkdir(parents=True)
        self.call("bind", path=str(parent))
        self.call("bind", self.other, path=str(child))
        self.assertEqual(self.call("context", "", cwd=str(parent))["ws"], self.ws)
        self.assertEqual(
            self.call("context", "", cwd=str(child / "src"))["ws"], self.other
        )
        self.assertEqual(self.call("context", self.ws, cwd=str(child))["ws"], self.ws)
        self.assertFalse(self.call("context", "", cwd=str(self.root))["ws"])
        for path in (str(parent), ".", "/", str(self.root / "不存在")):
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.call("bind", self.other, path=path)
        self.assertEqual(self.call("context", self.other)["path"], str(child))

    def test_snapshot_pins_revisions_and_omits_session_assets(self):
        doc = self.doc()
        wb.store(self.ws, "factor", {"name": "模拟因子"})
        first = self.call("publish", name="评审版")
        self.assertEqual(first["count"], 1)
        revised = self.call("save", item=dict(doc, text="调整说明"))
        second = self.call("publish", name="修订版")
        self.call("save", item=dict(revised, deleted=True))
        with closing(sqlite3.connect(wb.DB)) as db:
            self.assertEqual(wb.core.archived(db, self.ws, first["number"]), [doc])
            self.assertEqual(wb.core.archived(db, self.ws, second["number"]), [revised])
            self.assertEqual(
                [r["number"] for r in wb.core.versions(db, self.ws)], [2, 1]
            )
            with self.assertRaises(ValueError):
                wb.core.archived(db, self.other, first["number"])
        self.assertEqual(self.call("catalog", kind="doc")["total"], 0)
        self.assertEqual(
            self.call("catalog", kind="doc", snapshot=1)["items"][0]["rev"], 1
        )
        self.assertEqual(
            self.call("catalog", kind="doc", snapshot=2)["items"][0]["rev"], 2
        )
        self.assertEqual(
            self.call("catalog", kind="doc", snapshot=2, offset=1)["items"], []
        )

    def test_stale_draft_requires_review(self):
        doc = self.doc()
        req = self.derive(doc, "目录筛选")
        self.call("save", item=dict(doc, text="更新了业务规则"))
        with self.assertRaisesRegex(ValueError, "请先复核"):
            self.review(req)
        self.review(req, "已复核")
        self.review(wb.asset(self.ws, req["id"]))

    def test_cross_project_rejected(self):
        doc = self.doc()
        req = self.derive(doc, "作者筛选")
        self.assertEqual(self.call("catalog", self.other)["items"], [])
        for op, args in [
            ("save", dict(item=dict(name="跨项目关联", kind="req", doc=doc["id"]))),
            ("derive", dict(source=doc["id"], rev=1, items=[])),
            ("review", dict(action="已采纳", refs={req["id"]: 1})),
            ("analyze", dict(ids=[doc["id"]])),
        ]:
            with self.subTest(op=op), self.assertRaises(ValueError):
                self.call(op, self.other, **args)
        self.assertEqual(wb.allrows(self.other), [])
        self.assertEqual(wb.asset(self.ws, req["id"]), req)

    def test_approval_is_atomic_and_revision_drift_propagates(self):
        doc = self.doc()
        draft = self.derive(doc, "作者筛选")
        other = self.derive(doc, "商品筛选")
        self.assertEqual(draft["review"], "待审批")
        with self.assertRaises(ValueError):
            self.call("review", action="已采纳", refs={draft["id"]: 1, other["id"]: 99})
        self.assertEqual(wb.asset(self.ws, draft["id"]), draft)
        discarded = self.review(self.review(other, "退回"), "丢弃")
        self.assertTrue(discarded["deleted"])
        req = self.review(draft)
        point = self.review(self.derive(req, "已发布作者筛选可见"))
        script = self.save(
            "script",
            "切换已发布",
            point=point["id"],
            steps=[dict(action="visible", target="#shop")],
        )

        def state():
            rows = self.call("catalog")["items"]
            return (
                {x["id"] for x in rows if x["stale"]},
                next(x["coverage"] for x in rows if x["id"] == point["id"]),
            )

        self.assertEqual(state(), (set(), "待验证"))
        self.call("save", item=dict(doc, text="已发布时展示作者多选框"))
        self.assertEqual(state(), ({req["id"], point["id"], script["id"]}, "待复核"))
        self.review(req, "已复核")
        self.assertEqual(state()[0], {point["id"], script["id"]})
        self.review(point, "已复核")
        self.assertEqual(state()[0], {script["id"]})
        self.review(script, "已复核")
        self.assertEqual(state(), (set(), "待验证"))

    def stop_remaining(self):
        for token, ws in wb.active.copy().items():
            try:
                self.call("tasks", ws, action="stop", token=token)
            except ValueError:
                pass  # A finishing worker may already have committed its terminal state.
        self.release.set()
        deadline = time.monotonic() + 5
        while wb.active and time.monotonic() < deadline:
            time.sleep(0.01)
        self.assertFalse(wb.active)

    def wait_status(self, token, status):
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            job = next(j for j in self.call("tasks")["tasks"] if j["token"] == token)
            if job["status"] == status and (
                status in wb.jobs.live or token not in wb.active
            ):
                return job
            time.sleep(0.01)
        self.fail(f"expected {status}, got {job}")

    def paused(self):
        entered = threading.Event()

        def model(prompt, data, fields):
            entered.set()
            if not self.release.wait(8):
                raise ValueError("模型等待超时")
            return [dict(name=data["source"]["name"], text="检查可见性")]

        self.model.side_effect = model
        ids = [self.doc(n)["id"] for n in ["已发布", "草稿"]]
        token = self.call("analyze", ids=ids)["token"]
        self.assertTrue(entered.wait(5))
        with self.assertRaises(ValueError):
            self.call("tasks", self.other, action="stop", token=token)
        with self.assertRaises(ValueError):
            self.call("analyze", ids=ids)
        self.call("tasks", action="pause", token=token)
        self.wait_status(token, "暂停中")
        self.release.set()
        self.assertEqual(self.wait_status(token, "已暂停")["done"], 0)
        self.assertFalse(self.call("catalog", kind="req")["items"])
        return token

    def test_pause_resume(self):
        token = self.paused()
        self.call("tasks", action="resume", token=token)
        job = self.wait_status(token, "已结束")
        self.assertEqual((job["done"], job["count"], self.model.call_count), (2, 2, 2))
        rows = self.call("catalog", kind="req")["items"]
        self.assertEqual([x["review"] for x in rows], ["待审批", "待审批"])

    def test_stop_while_paused_does_not_commit(self):
        token = self.paused()
        self.call("tasks", action="stop", token=token)
        self.wait_status(token, "已停止")
        self.assertFalse(self.call("catalog", kind="req")["items"])
        self.assertEqual(self.model.call_count, 1)
        with self.assertRaises(ValueError):
            self.call("tasks", action="resume", token=token)

    def test_retry_resumes_at_unsaved_source(self):
        ids = [self.doc(n)["id"] for n in ["已发布", "草稿"]]
        self.model.side_effect = [
            [dict(name="一", text="检查已发布")],
            ValueError("模拟中断"),
            [dict(name="二", text="检查草稿")],
        ]
        token = self.call("analyze", ids=ids)["token"]
        self.assertEqual(self.wait_status(token, "执行异常")["done"], 1)
        self.call("tasks", action="resume", token=token)
        self.assertEqual(self.wait_status(token, "已结束")["count"], 2)
        self.assertEqual(
            [c.args[1]["source"]["id"] for c in self.model.call_args_list],
            [ids[0], ids[1], ids[1]],
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
