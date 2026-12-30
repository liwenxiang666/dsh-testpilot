"""Isolated project discovery, review and release tests. No network or business writes."""

import unittest
from unittest.mock import patch
import test_p0 as base
import p1_analysis as ai
import source_core as sc

wb = base.wb


class Analysis(unittest.TestCase):
    setUp = base.ProjectTest.setUp
    stop_remaining = base.ProjectTest.stop_remaining
    wait_status = base.ProjectTest.wait_status
    save = base.ProjectTest.save
    call = base.ProjectTest.call
    doc = base.ProjectTest.doc
    review = base.ProjectTest.review

    def model_response(self, prompt, data, fields):
        if "refs" in fields:
            return [dict(name="目录", text="查询", refs="E1,E2")]
        if "from" in fields:
            return [
                dict(type=t, name=t, text="结论")
                for t in ["概述", "完整性", "准确性", "关联性"]
            ] + [
                {
                    "name": "目录",
                    "type": "关系",
                    "text": "作者可查",
                    "from": "目录",
                    "to": "作者",
                    "ref": "E1",
                    "basis": "作者筛选应显示",
                },
                {
                    "name": "目录",
                    "type": "关系",
                    "text": "推测",
                    "from": "目录",
                    "to": "提现",
                    "ref": "E1",
                    "basis": "虚构分支",
                },
            ]
        e = data["entries"][0]
        return [
            dict(
                ref=e["ref"],
                basis="作者筛选应显示" if e["kind"] == "doc" else "fetch",
                state="已明确",
                name="切换" + e["ref"],
                text="规则",
                module="目录",
            )
        ]

    def start(self, doc, **args):
        return self.call("analyze", ids=[doc["id"]], project=True, **args)["token"]

    def test_linked_report_snapshot_and_moved_quote(self):
        doc = self.doc()
        self.model.side_effect = self.model_response
        job = self.wait_status(self.start(doc), "已结束")
        self.assertEqual(
            [s for s in ai.PHASES if any(e["stage"] == s for e in job["events"])],
            list(ai.PHASES),
        )
        self.assertEqual(job["report"]["relations"], 1)
        self.assertNotIn("_batches", job)
        version = self.call("publish", name="归档")
        self.assertEqual(
            wb.core.snapshot_tasks(wb.DB, self.ws, version["number"]), [job]
        )
        self.assertFalse(wb.core.snapshot_tasks(wb.DB, self.other, version["number"]))
        req = next(x for x in wb.allrows(self.ws) if x["kind"] == "req")
        self.assertTrue(req["verifiedQuote"])
        req = self.review(req)
        moved = self.call("save", item=dict(doc, text="更新\n" + doc["text"]))
        req = self.review(req, "已复核")
        self.assertEqual(req["line"], 2)
        self.call("save", item=dict(moved, text="取消筛选"))
        req = self.review(req, "已复核")
        self.assertFalse(req["verifiedQuote"])
        self.assertEqual(req["review"], "待审批")
        with self.assertRaises(ValueError):
            self.review(req)
        req = self.call("save", item=dict(req, basis="取消筛选"))
        self.assertEqual(self.review(req)["line"], 1)

    def test_interruption_and_cross_check_retry(self):
        doc = self.doc()

        def fail(prompt, data, fields):
            return [] if "from" in fields else self.model_response(prompt, data, fields)

        self.model.side_effect = fail
        token = self.start(doc)
        self.wait_status(token, "执行异常")
        self.assertFalse(any(a["kind"] == "req" for a in wb.allrows(self.ws)))
        self.model.reset_mock()
        self.model.side_effect = self.model_response
        self.call("tasks", token=token, action="resume")
        j = self.wait_status(token, "已结束")
        self.assertEqual(j["count"], 1)
        self.assertEqual(self.model.call_count, 1)

    def test_source_quote_and_isolation(self):
        doc = self.doc()
        folder = self.root / "test-source"
        folder.mkdir()
        (folder / "api.js").write_text("// query\nfetch('/catalog')\n")
        with patch.object(sc, "ROOTS", (self.root,)):
            snap = self.call(
                "sourceSave", name="前端", sourceType="directory", path=str(folder)
            )
            with self.assertRaises(ValueError):
                self.call("analyze", self.other, project=True, ids=[snap["id"]])
            self.model.side_effect = self.model_response
            t = self.call(
                "analyze", ids=[doc["id"], snap["id"]], scope="catalog", project=True
            )["token"]
            j = self.wait_status(t, "已结束")
            self.assertEqual(j["batches"], 2)
            self.assertEqual(j["count"], 2)
            found = next(
                x for x in wb.allrows(self.ws) if x["kind"] == "req" and x.get("source")
            )
            self.assertEqual(found["line"], 2)
            self.assertEqual(found["sourceRev"], snap["rev"])

    def test_reject_changed_inputs(self):
        doc = self.doc()
        self.call("save", item=dict(doc, text="new"))
        with self.assertRaises(ValueError):
            ai.sources(wb, self.ws, [(doc["id"], doc["rev"])])
        bad = ai.facts(
            [
                dict(
                    name="错误", ref="E1", basis="无关原文", text="规则", state="已明确"
                )
            ],
            [dict(path="x", ref="E1", line=1, body="实际原文")],
        )
        self.assertEqual(bad[0]["state"], "待澄清")
        self.assertEqual(bad[0]["basis"], "")


if __name__ == "__main__":
    unittest.main()
