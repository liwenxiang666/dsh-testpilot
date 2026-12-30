"""Isolated CI round trip with real Playwright. No user DB or network calls."""
import base64
import io
import os
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import workbench as wb
import p4_ci


class PortableCI(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix="dsh-ci-check-")
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.page = self.root/"test.html"
        self.page.write_text("""<!doctype html><meta charset="utf-8">
            <label>名称<input maxlength="50"></label>
            <button onclick="document.querySelector('span').textContent=document.querySelector('input').value">保存</button>
            <span>还未保存</span>""")
        for key, value in dict(DB=self.root/"qa.db", FILES=self.root/"files",
                               validate_url=lambda url: self.assertEqual(url, str(self.page))).items():
            p = patch.object(wb, key, value)
            p.start()
            self.addCleanup(p.stop)
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.env = self.save("env", "表单", url=str(self.page),
                             variables=[dict(key="unused", value="NEVER_EXPORT_THIS")])
        self.point = self.save("point", "最多50字符")
        self.flow = self.save("flow", "预检查", env=self.env["id"],
                              steps=[dict(action="visible", target="label")])
        self.case = self.save(
            "script", "字符校验", env=self.env["id"], point=self.point["id"], flow=self.flow["id"],
            datasets=[dict(name="上限", params=dict(value="a"*50)),
                      dict(name="超长", params=dict(value="b"*51))],
            expectations=[dict(id="length", text="长度限制", point=self.point["id"])],
            steps=[dict(action="fill", strategy="标签", target="名称", value="${input.value}"),
                   dict(action="click", strategy="文本", target="保存"),
                   dict(action="text", target="span", value="${input.value}",
                        expectationId="length", timeout=250)],
            cleanup=[dict(action="reload"), dict(action="text", target="span", value="还未保存")])
        self.block = self.save("script", "找不到控件", env=self.env["id"],
                               steps=[dict(action="click", target="#missing", timeout=250),
                                      dict(action="visible", target="label")])
        self.suite = self.save("suite", "表单回归", env=self.env["id"],
                               ids=[self.case["id"], self.block["id"]])
        self.out = self.root/"unpacked"
        self.out.mkdir()

    def call(self, op, **attrs):
        return wb.dispatch(dict(op=op, ws=self.ws, **attrs))

    def save(self, kind, name, **attrs):
        return self.call("save", item=dict(kind=kind, name=name, **attrs))

    def export(self, item):
        data = self.call('ciExport', id=item['id'], rev=item['rev'])
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(data["base64"]))) as z:
            self.assertIn('.gitlab-ci.yml.example', z.namelist())
            self.assertIn('dsh-test-plugin/LICENSE', z.namelist())
            self.assertNotIn(str(self.page), z.read('cases.json').decode())
            self.assertNotIn('NEVER_EXPORT_THIS', z.read('cases.json').decode())
            self.assertNotIn('test.html', z.namelist())
            z.extractall(self.out)
        return data["count"]

    def launch(self):
        return subprocess.run(['node', 'run.mjs', self.page], cwd=self.out, text=True,
                              env=dict(os.environ, TESTPILOT_ROOT=str(wb.ROOT)),
                              capture_output=True, timeout=60)

    def test_catalog_decimals(self):
        step = dict(action='text', value="${input.rate}")
        for rate, expected in ((0.00001, '0.00001'), (-0.0, '0'), (1e-7, '1e-7'), (1.5, '1.5')):
            self.assertEqual(p4_ci.safe_expected(step, dict(rate=rate)), expected)

    def test_locked_suite_roundtrip(self):
        self.call("save", item=dict(self.case, name="变更后的用例"))
        self.assertEqual(self.export(self.suite), 3)
        result = self.launch()
        self.assertEqual(result.returncode, 1, result.stderr)
        data = (self.out/"dsh-results.zip").read_bytes()
        payload = base64.b64encode(data).decode()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            files = {entry: z.read(entry) for entry in z.namelist()}
        # A bad tail must not import preceding cases or leave stray screenshots.
        report = json.loads(files['report.json'])
        report['results'][-1]['status'] = '通过'
        corrupted = io.BytesIO()
        with zipfile.ZipFile(corrupted, 'w') as z:
            for name, source in files.items():
                z.writestr(name, json.dumps(report) if name == 'report.json' else source)
        with self.assertRaises(ValueError):
            self.call("ciImport", base64=base64.b64encode(corrupted.getvalue()).decode())
        self.assertFalse([x for x in wb.allrows(self.ws) if x["kind"] == "run"])
        self.assertFalse(list(wb.FILES.glob('*/*.jpg')) or list(wb.FILES.glob('*/*/*.jpg')))
        foreign = wb.dispatch(dict(op="space", name="第二个工作区"))
        with self.assertRaises(ValueError):
            wb.dispatch(dict(op="ciImport", ws=foreign["id"], base64=payload))
        self.call("save", item=dict(self.point, name="已变更的测试点"))
        receipt = self.call("ciImport", base64=payload)
        self.assertEqual([receipt[k] for k in ('passed', 'failed', 'blocked')], [1, 1, 1])
        self.assertEqual(self.call("ciImport", base64=payload), dict(receipt, duplicate=True))
        runs = [x for x in wb.allrows(self.ws) if x["kind"] == "run"]
        self.assertEqual([r['id'] for r in runs], receipt['ids'])
        self.assertEqual([r['status'] for r in runs], ['通过', '有问题', '无法执行'])
        self.assertEqual([r['datasetIndex'] for r in runs[:2]], [0, 1])
        self.assertLess(runs[0]['date'], runs[-1]['date'])
        self.assertEqual(runs[1]['details'][-1]['phase'], 'cleanup')
        self.assertEqual(runs[1]['details'][-1]['status'], 'passed')
        for row in runs:
            self.assertEqual(row['mode'], 'CI 回传')
            self.assertEqual([row[k] for k in ('version','suiteRev','envRev')], [1,1,1])
            for step in row['details']:
                self.assertTrue((wb.FILES / step['after'].removeprefix('/api/dsh-file/')).is_file())
        self.assertEqual(runs[0]['sourceRevs'], {self.point['id']: 1})
        self.assertEqual(runs[0]['flowId'], self.flow['id'])
        self.assertEqual(runs[0]['flowVersion'], self.flow['rev'])

    def test_entry_identity_and_single_case(self):
        self.assertEqual(self.export(self.case), 2)
        self.page.write_text('原型已更换')
        (self.out/'dsh-results.zip').write_bytes(b'old')
        self.assertIn("入口与导出时的版本不同", self.launch().stderr)
        self.assertFalse((self.out/'dsh-results.zip').exists())

    def test_reject_private_data_or_broken_upload(self):
        secret = self.save("script", "敏感控件", env=self.env["id"],
                           steps=[dict(action="visible", target="#password")])
        with self.assertRaises(ValueError):
            self.export(secret)
        with self.assertRaises(ValueError):
            self.call("ciImport", base64="invalid")
        with self.assertRaises(ValueError):
            self.call("ciImport", base64="a"*27_000_000)


if __name__ == '__main__':
    unittest.main(verbosity=2)
