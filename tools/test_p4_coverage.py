"""P4 coverage is based on current versions and all linked datasets, not just the last run."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from project_core import relations


class Coverage(unittest.TestCase):
    def setUp(self):
        self.project = [
            dict(kind="doc", rev=1, id="doc"),
            dict(kind="req", rev=1, id="req", doc="doc"),
            dict(kind="point", rev=1, id="p", module="优惠券", req="req"),
            dict(kind="point", rev=1, id="pending", review="待审批"),
            dict(kind="point", rev=1, id="rejected", review="退回"),
            dict(kind="env", rev=1, id="env"),
        ]
        self.case = dict(kind="script", id="s", rev=2, point="p", env="env",
                         steps=[dict(action="visible", target="#card")])
        self.run = dict(kind="run", id="r", rev=1, script="s", version=2,
                        op="run", mode="脚本回放", env="env", envRev=1,
                        sourceRevs={"p": 1}, status="通过", date="2026-12-01T12:02:00+08:00")

    def point(self, *rows):
        stale, report = relations([*self.project, self.case, *rows], ["visible"])
        self.assertEqual(len(report), 1)
        return report[0]

    def test_parameter_overrides_do_not_certify_the_original_dataset(self):
        standard = dict(self.run, status="有问题")
        override = dict(self.run, id="temporary", parameterNames=["amount"],
                        date="2026-12-01T12:05:00+08:00")
        self.assertEqual(self.point(override)["outcome"], "未执行")
        self.assertEqual(self.point(standard, override)["outcome"], "失败")

    def test_only_bound_formal_steps(self):
        self.assertEqual(self.point()["outcome"], "未执行")
        self.case["draft"] = True
        self.assertEqual(self.point()["state"], "未覆盖")
        self.case["draft"] = False
        self.case["steps"][0]["target"] = " "
        self.case["cleanup"] = [dict(action="visible", target="#card")]
        self.assertEqual(self.point()["state"], "未覆盖")
        self.case["steps"][0]["target"] = "#card"
        self.case["points"] = ["pending"]
        self.assertEqual(self.point()["state"], "未覆盖")
        self.case["expectations"] = [dict(id="rule", point="p")]
        self.assertEqual(self.point()["state"], "未覆盖")
        self.case["steps"][0]["expectIds"] = ["rule"]
        self.assertEqual(self.point()["state"], "待验证")

    def test_current_environment_version_and_evidence(self):
        for patch in (dict(envRev=0), dict(version=1), dict(mode="自主测试"),
                      dict(op="debug"), dict(legacy=True), dict(sourceRevs={"p": 2}),
                      dict(flowId="other"), dict(env="elsewhere")):
            with self.subTest(patch=patch):
                self.assertEqual(self.point(dict(self.run, **patch))["outcome"], "未执行")
        self.assertEqual(self.point(self.run)["state"], "通过")
        self.assertEqual(self.point(self.run, dict(self.run, version=1, status="有问题"))["state"], "通过")
        self.project[0]["rev"] += 1
        self.assertEqual(self.point(self.run)["state"], "待复核")

    def test_all_rows_required_and_only_latest_counts(self):
        self.case["datasets"] = [dict(name="已登录"), dict(name="游客")]
        a, b = [dict(self.run, id=str(i), datasetIndex=i) for i in range(2)]
        self.assertEqual(self.point(a)["outcome"], "部分执行")
        self.assertEqual(self.point(a,b)["outcome"], "通过")
        self.assertEqual(self.point(a,b,dict(a, status="有问题"))["outcome"], "失败")
        self.assertEqual(self.point(a,b,dict(b, status="无法执行"))["outcome"], "受阻")
        self.assertEqual(self.point(a,b,dict(b, status="无法执行"), b)["state"], "通过")

    def test_ci_arrival_does_not_overwrite_later_execution(self):
        ci = dict(self.run, id="ci", mode="CI 回传", date="2026-12-01T04:01:30.122Z")
        self.assertEqual(self.point(ci)["outcome"], "通过")
        failure = dict(self.run, id="newer",status="有问题")
        result = self.point(failure, ci)
        self.assertEqual(result["outcome"], "失败")
        self.assertEqual(result["evidence"][0]["run"], "newer")
        later = dict(ci, date="2026-12-01T04:03:00.125+00:00")
        self.assertEqual(self.point(failure, later)["outcome"], "通过")

    def test_flow_and_bound_identity(self):
        self.case.update(login="user", flow="flow",flowRev=4)
        self.project.extend([dict(kind="flow", id="flow",rev=5), dict(kind="login", id="user",rev=1)])
        valid=dict(self.run, login="user",flowId="flow", flowVersion=4)
        self.assertEqual(self.point(valid)["state"], "通过")
        self.assertEqual(self.point(dict(valid, flowVersion=5))["outcome"], "未执行")
        self.assertEqual(self.point(dict(valid, login="another"))["outcome"], "未执行")


if __name__ == "__main__":
    unittest.main(verbosity=2)
