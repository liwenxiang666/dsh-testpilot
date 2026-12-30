"""Regression checks for replay comparisons and opt-in report notes, in a temporary database."""
from pathlib import Path
from unittest.mock import patch
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import workbench as wb
import p4_reports as reports


class ReportTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        for key, path in (('DB', root / 'db'), ('FILES', root / 'files')):
            change = patch.object(wb, key, path)
            change.start()
            self.addCleanup(change.stop)
        wb.init()
        self.ws = wb.spaces()[0]["id"]

    def test_targeted_suite_matches_failed_dataset_only(self):
        old = wb.store(self.ws, "run", dict(name="界值", script='s', op="run",
                       datasetName="上限", datasetIndex=1, status="有问题"))
        rows = [dict(id="s", datasets=[dict(name="上限"), dict(name="下限")], _dataIndex=i)
                for i in (1, 0)]
        retry = dict(suite="回归", retryIds=[old["id"]])
        reports.bind_retries(wb, self.ws, retry, rows)
        self.assertEqual([c['_dataIndex'] for c in rows], [0])
        self.assertEqual(rows[0]['_p4Retry'], old["id"])
        self.assertNotIn("_p4Retry", wb.asset(self.ws, old["id"]))
        with self.assertRaises(ValueError):
            reports.bind_retries(wb, self.ws, retry, [dict(id='another')])

    def test_summarize_failed_step_and_dont_copy_evidence(self):
        case = dict(kind="run", script="one", status="有问题",
                    details=[dict(status="passed"), dict(status="failed", step="最大长度",
                             action="text", actual="A", after="shot")])
        reports.summarize(case)
        self.assertEqual(case["failedStep"], "最大长度")
        scene = dict(op="autonomous", results=[dict(id='a', status='通过', screenshot='image')])
        reports.summarize(scene)
        self.assertEqual(scene["scenarioStates"][0]["status"], '通过')
        self.assertNotIn("screenshot", scene["scenarioStates"][0])

    def test_knowledge_bound_to_scenario_and_workspace(self):
        run = wb.store(self.ws, "run", dict(op="autonomous", name="查询", status="通过",
                       results=[dict(id='a', status="通过"), dict(id='b', status="有问题")]))
        args = dict(op="reportKnowledge", ws=self.ws, runId=run["id"],
                    category="问题处理", name="校验", text="核实作者筛选开关", resultId='b')
        result = wb.dispatch(args)
        self.assertEqual(wb.dispatch(dict(args, text="不要覆盖")), dict(result, duplicate=True))
        item = wb.asset(self.ws, result["id"])
        self.assertEqual([item["text"], item["outcome"]], [args["text"], '有问题'])
        with self.assertRaises(ValueError):
            wb.dispatch(dict(args, resultId="nonexistent"))
        with self.assertRaises(ValueError):
            wb.dispatch(dict(args, ws=wb.dispatch(dict(op="space", name="其他"))["id"]))


if __name__ == "__main__":
    unittest.main()
