"""Real Playwright and local-only scheduler tests, isolated DB, no real business writes."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import workbench as wb
import p3_runner


class Regressions(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="dsh-web-runner-")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.page = self.root / "form.html"
        self.page.write_text("""<!doctype html><meta charset="utf-8">
          <label>姓名<input maxlength="50" placeholder="请输入"></label>
          <button title="提交" onclick="document.querySelector('span').textContent=document.querySelector('input').value">发送</button>
          <span>未发送</span>
          <button onclick="document.querySelector('input').value=''">重置</button>""")
        def local(address):
            self.assertEqual(address, str(self.page))

        for attr, val in dict(DB=self.root/"qa.db", FILES=self.root/"files", validate_url=local).items():
            obj = patch.object(wb, attr, val)
            obj.start()
            self.addCleanup(obj.stop)
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.env = self.save("env", "表单", url=str(self.page))
        self.point = self.save("point", "最多50字符")
        self.flow = self.save("flow", "预检查", env=self.env["id"],
                              steps=[dict(action="visible", strategy="标题", target="提交")])
        self.data = [dict(name="上限", params=dict(text="a"*50, match="a"*50)),
                     dict(name="超长", params=dict(text="b"*51, match="b"*51))]
        self.case = self.save("script", "字符校验", env=self.env["id"],
               flow=self.flow["id"], point=self.point["id"], datasets=self.data,
               expectations=[dict(id="a", text="长度限制", point=self.point["id"])],
               steps=[dict(action="fill", strategy="标签", target="姓名", value="${input.text}"),
                      dict(action="click", strategy="角色", role="button", target="发送"),
                      dict(action="text", target="//span", strategy="XPath",
                           value="${input.match}", expectationId="a", timeout=300)],
               cleanup=[dict(action="click", strategy="文本", target="重置"),
                        dict(action="value", strategy="占位符", target="请输入", value="")])

    def call(self, op, **args):
        return wb.dispatch(dict(op=op, ws=self.ws, **args))

    def save(self, kind, name, **args):
        return self.call("save", item=dict(kind=kind, name=name, **args))

    def results(self, task):
        token = task["token"]
        end = time.monotonic()+80
        while token in wb.active:
            self.assertLess(time.monotonic(), end)
            time.sleep(.1)
        return [r for r in wb.allrows(self.ws) if r.get("token")==token]

    def test_old_visible_request_runs_without_a_desktop(self):
        # Bypass the server on purpose to test the Node runner's own guard.
        self.page.write_text("""<!doctype html><meta charset="utf-8">
          <button onclick="if(event.isTrusted) document.querySelector('output').textContent='clicked'">Go</button>
          <input value="local sample"><output>waiting</output>""")
        env = {k: v for k, v in os.environ.items() if k not in ("DISPLAY", "WAYLAND_DISPLAY")}
        for pointer in (True, False):
            folder = self.root / str(pointer)
            folder.mkdir()
            spec = dict(url=str(self.page), folder=str(folder), op="run", visible=True,
                        pointer=pointer, steps=[dict(action="click", target="button"),
                            dict(action="text", target="output", value="clicked")])
            result = subprocess.run(["node", "tools/play.mjs"], cwd=ROOT, env=env,
                                    input=json.dumps(spec), capture_output=True,
                                    text=True, check=True, timeout=60)
            run = json.loads(result.stdout)
            self.assertEqual(run["status"], "通过", run.get("note"))
            self.assertEqual(run["details"][-1]["actual"], "clicked")
            self.assertGreater((folder / run["video"]).stat().st_size, 0)
            self.assertTrue(all((folder / step["after"]).is_file() for step in run["details"]))

    def test_bindings_and_coverage(self):
        def state():
            return wb.core.relations(wb.allrows(self.ws), wb.planner.ASSERTIONS)[1][0]["state"]
        self.assertEqual(state(), "待验证")
        run = dict(env=self.env["id"], ids=[self.case["id"]])
        # A tab opened before the background-only change may still send this.
        rows = self.results(self.call("run", **run, visible=True))
        self.assertEqual([r["visible"] for r in rows], [False, False])
        self.assertEqual([r["status"] for r in rows], ["通过", "有问题"], [r.get("note") for r in rows])
        self.assertEqual(state(), "待验证")
        self.assertEqual(rows[1]["details"][-3]["expectIds"], ["a"])
        self.assertEqual(rows[1]["details"][-3]["actual"], "***（50 字符）")
        self.assertEqual(rows[1]["details"][-1]["status"], "passed")
        self.assertEqual(rows[1]["details"][-1]["phase"], "cleanup")
        self.assertIn("断言", rows[1]["diagnosis"])
        self.assertEqual(rows[1]["details"][1]["phase"], "flow")
        for key in ("before","after"):
            ref = rows[1]["details"][-3][key]
            self.assertGreater((wb.FILES/ref.removeprefix("/api/dsh-file/")).stat().st_size, 500)
        retried = self.results(self.call("run", **run, datasetIndex=1, params={"match":"b"*50}))
        self.assertEqual(len(retried),1)
        self.assertEqual(retried[0]["status"], "通过")
        self.assertEqual(retried[0]["datasetName"], "超长")
        # A temporary parameter override must not validate the stored dataset.
        self.assertEqual(state(), "待验证")
        results = {}
        wb.core.relations(wb.allrows(self.ws), wb.planner.ASSERTIONS, results)
        verdict = results[self.case["id"]]
        self.assertEqual((verdict["status"], verdict["run"]), ("失败", rows[1]["id"]))
        self.assertEqual([a["status"] for a in verdict["evidence"]], ["通过", "失败"])
        with self.assertRaises(ValueError):
            self.call("run", **run, params={"password":"test"})
        with self.assertRaises(ValueError):
            self.call("run", **run, datasetIndex=-1)
        with self.assertRaises(ValueError):
            self.call("save", item=dict(self.case, expectations=[dict(id="other",text="未绑定")]))
        with self.assertRaises(ValueError):
            self.call("save", item=dict(self.case, cleanup=[dict(action="fill",target="")]))

    def test_suite_and_plan_use_versions(self):
        env = self.env["id"]
        first = self.save("script", "旧版本", env=env,steps=[dict(action="visible",target="span")])
        other = self.save("script", "第二条", env=env,steps=[dict(action="visible",target="label")])
        suite = self.save("suite","回归",env=env,ids=[first["id"],other["id"]])
        plan = self.save("plan","定时",suite=suite["id"],enabled=True,interval=5)
        self.call("save",item=dict(first,steps=[dict(action="hidden", target="span",timeout=200)]))
        self.call("save",item=dict(suite,ids=[other["id"]]))
        p3_runner.tick(wb,plan["next"]+1)
        updated = wb.asset(self.ws,plan["id"])
        self.assertTrue(updated.get("lastToken"),updated)
        rows=self.results({"token":updated["lastToken"]})
        self.assertEqual([r["script"] for r in rows],suite["ids"])
        self.assertEqual([r["ordinal"] for r in rows],[1,2])
        self.assertTrue(all(r["suiteRev"]==r["version"]==1 and r["status"]=="通过" for r in rows))
        with self.assertRaises(ValueError):
            self.call("run",env=env,suiteId=suite["id"],ids=[first["id"]])
        retry = self.results(self.call("run",env=env,suiteId=suite["id"],suiteRev=1,ids=[first["id"]]))
        self.assertEqual([r["status"] for r in retry],["通过"])
        self.call("save",item=dict(self.env,name="环境已变化"))
        with self.assertRaisesRegex(ValueError, "环境已变化"):
            self.call("run",env=env,suiteId=suite["id"],suiteRev=1)
        with self.assertRaisesRegex(ValueError, "环境版本已更新"):
            self.call("save",item=dict(wb.asset(self.ws, suite["id"]), name="旧页面提交"))
        p3_runner.tick(wb,updated["next"]+1)
        self.assertFalse(wb.asset(self.ws,plan["id"])["enabled"])

    def test_environment_and_identity_pins(self):
        env = self.env["id"]
        other = self.save("env", "第二环境", url=str(self.page))["id"]
        steps = [dict(action="visible", target="span")]
        old = self.save("script", "待迁移", env=env, steps=steps)
        ids = [old["id"]]
        suite = self.save("suite", "固定旧版", env=env, ids=ids)
        self.call("save", item=dict(old, env=other))
        with self.assertRaisesRegex(ValueError, "回归用例已变化"):
            self.save("suite", "过期回归", env=env, ids=ids, fromImpact="report", versions={old["id"]: 1})
        with self.assertRaisesRegex(ValueError, "用例版本与测试环境不一致"):
            self.save("suite", "错配", env=env, ids=ids)
        with self.assertRaisesRegex(ValueError, "套件与执行环境不一致"):
            self.call("run", env=other, suiteId=suite["id"])
        with self.assertRaisesRegex(ValueError, "测试环境不一致"):
            self.call("debug", env=env, ids=ids, until=1)
        with self.assertRaisesRegex(ValueError, "环境版本已更新"):
            self.call("run", env=other, ids=ids, envRev=999)
        with self.assertRaisesRegex(ValueError, "登录状态不一致"):
            p3_runner._fixed_context([old, dict(old, login="a")], self.env)
        with patch.object(p3_runner, "fixed", return_value=dict(old, login="a")):
            with self.assertRaisesRegex(ValueError, "绑定的登录状态"):
                p3_runner.pick(wb, self.ws, dict(ids=ids, login="b"), self.env)
        self.assertFalse(wb.active)
        original, = p3_runner.pick(wb, self.ws, dict(suiteId=suite["id"]), self.env)
        self.assertEqual(original["rev"], old["rev"])

    def test_case_verdict_by_execution_time_and_dataset(self):
        script = self.case["id"]
        base = dict(kind="run", op="run", mode="脚本回放", script=script, version=1,
                    env=self.env["id"], envRev=1, flowId=self.flow["id"], flowVersion=1,
                    sourceRevs={self.point["id"]: 1}, datasetIndex=0, status="通过",
                    date="2026-01-02T09:00:00+08:00")
        runs = [dict(base, id="actual", status="有问题"),
                dict(base, id="late", mode="CI 回传", date="2026-01-02T00:59:00Z"),
                dict(base, id="olderEnv", envRev=0), dict(base, id="olderFlow", flowVersion=0),
                dict(base, id="olderSource", sourceRevs={}), dict(base, id="debug", op="debug"),
                dict(base, id="custom", parameterNames=["text"])]
        def verdict():
            rows = wb.allrows(self.ws) + runs
            before = json.dumps(rows)
            catalog = {}
            _, coverage = wb.core.relations(rows, wb.planner.ASSERTIONS, catalog)
            self.assertEqual(json.dumps(rows), before)
            self.assertEqual(coverage[0]["outcome"], catalog[script]["status"])
            return catalog[script]
        self.assertEqual(verdict()["run"], "actual")
        runs.append(dict(base, id="rerun", mode="CI 回传", date="2026-01-02T02:00:00Z"))
        self.assertEqual(verdict()["status"], "部分执行")
        runs.append(dict(base, id="other", datasetIndex=1))
        self.assertEqual(verdict()["status"], "通过")
        self.call("save", item=dict(self.point, name="新的预期"))
        self.assertEqual(verdict()["status"], "待复核")

    def test_recorded_assertion_and_recycle_bin(self):
        import case_catalog
        run = dict(id="example", name="检查按钮", env=self.env["id"], login="", caseRecord=True)
        result = dict(id="negative", name="文案", point=self.point["id"], module="表单",
                      draftable=True, expect="发送", actual="发布", steps=[],
                      replay=[dict(action="text", target="button", value="发送")])
        def create():
            return case_catalog.from_result(wb, self.ws, run, result)
        case = create()
        self.assertEqual(create()["id"], case["id"])
        self.assertEqual(case["steps"][0]["value"], "发送")
        self.assertEqual(case["steps"][0]["expectationId"], case["expectations"][0]["id"])
        self.call("archive", id=case["id"])
        deleted, = self.call("caseBin")["items"]
        with self.assertRaises(ValueError):
            create()
        with self.assertRaises(ValueError):
            self.call("caseRestore", id=case["id"], rev=case["rev"])
        recovered = self.call("caseRestore", id=case["id"], rev=deleted["rev"])
        self.assertTrue(recovered["draft"])
        self.assertEqual(recovered["steps"], case["steps"])
        self.assertEqual(self.call("caseBin")["items"], [])
        self.assertEqual(create()["rev"], recovered["rev"])

    def test_exported_script(self):
        out = self.call("exportPlaywright", id=self.case["id"], rev=1)
        file=self.root/out["name"]
        file.write_text(out["source"])
        result=subprocess.run(["node",str(file)],cwd=self.root,text=True,capture_output=True,timeout=60,
                              env=dict(os.environ, TESTPILOT_ROOT=str(ROOT)))
        self.assertEqual(result.returncode,1,result.stderr)
        folders=list(self.root.glob('playwright-results-*'))
        self.assertTrue(folders,result.stderr)
        report=json.loads((folders[0]/"report.json").read_text())
        self.assertEqual([r["status"] for r in report["results"]],["通过","有问题"])
        self.assertEqual(report["results"][1]["details"][-1]["status"],"passed")


if __name__ == "__main__":
    unittest.main(verbosity=2)
