"""Tests local sheet and XMind import. No HTTP, credential or global database access."""

import base64
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import point_import as pi, workbench as wb


def book(**files):
    f = io.BytesIO()
    with ZipFile(f, "w") as z:
        for path, raw in files.items():
            z.writestr(path, raw)
    return f.getvalue()


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(
            patch.multiple(
                wb,
                DB=self.root / "qa.db",
                FILES=self.root / "files",
                ROOT=self.root,
                schedule=lambda: None,
            )
        )
        wb.init()
        self.w = wb.spaces()[0]["id"]

    def load(self, body, ext="csv", **args):
        return pi.run(
            wb,
            self.w,
            dict(name="用例." + ext, content=base64.b64encode(body).decode(), **args),
        )

    def test_batch_rollback(self):
        p = wb.store(self.w, "point", dict(name="查询", priority="P1"))
        opts = dict(mode="batch", patch={"priority": "P0"}, refs={p["id"]: p["rev"]})
        with self.assertRaises(ValueError):
            pi.run(wb, self.w, dict(opts, refs={**opts["refs"], "missing": 3}))
        self.assertEqual(wb.asset(self.w, p["id"])["priority"], "P1")
        pi.run(wb, self.w, opts)
        self.assertEqual(wb.asset(self.w, p["id"])["review"], "待审批")
        self.assertEqual(wb.asset(self.w, p["id"])["priority"], "P0")
        with self.assertRaises(ValueError):
            pi.run(wb, self.w, opts)

    def test_csv_drafts(self):
        src = "用例标题,场景,操作步骤,预期结果,前置条件,验证端,需求ID\r\n切换,列表,点击,作者显示,商品,Web,REQ\r\n切换,列表,点击,作者显示,商品,Web,REQ".encode(
            "gb18030"
        )
        req = wb.store(self.w, "req", dict(name="切换展示作者", code="REQ"))
        rows = self.load(src)["items"]
        self.assertEqual([r["duplicate"] for r in rows], [False, True])
        self.assertEqual(rows[0]["req"], req["id"])
        self.assertEqual(rows[0]["reqRev"], 1)
        self.assertEqual(len(wb.allrows(self.w)), 1)
        with self.assertRaises(ValueError):
            self.load(src, confirm=True, selected=[0, 1])
        self.assertEqual(self.load(src, confirm=True, selected=[0])["count"], 1)
        self.assertEqual(wb.allrows(self.w)[1]["review"], "待审批")
        with self.assertRaises(ValueError):
            self.load(src, confirm=True, selected=[0])

    def test_multistep_excel(self):
        # Construct a regular, split-by-step sheet with inline strings.
        cells = [
            ("用例编号", "用例标题", "步骤", "操作", "预期结果"),
            ("C01", "筛选", "1", "点已发布", "显示"),
            ("C01", "筛选", "2", "点草稿", "隐藏"),
        ]
        xml = "".join("<row>" + "".join(
            f'<c t="inlineStr"><is><t>{value}</t></is></c>' for value in row
        ) + "</row>" for row in cells)
        xlsx = book(**{"xl/worksheets/sheet1.xml":
                       f"<worksheet><sheetData>{xml}</sheetData></worksheet>"})
        rows = self.load(xlsx, "xlsx")["items"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["intent"], "点已发布\n点草稿")
        self.assertEqual(rows[0]["expect"], "显示\n隐藏")

    def test_xlsx_strings(self):
        xlsx = book(
            **{
                "xl/sharedStrings.xml": "<sst><si><t>测试点</t></si><si><t>查询</t></si></sst>",
                "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row><c t="s"><v>0</v></c></row><row><c t="s"><v>1</v></c></row></sheetData></worksheet>',
            }
        )
        self.assertEqual(self.load(xlsx, "xlsx")["items"][0]["state"], "待澄清")

    def test_xmind_json_and_round_trip(self):
        xmind = book(
            **{
                "content.json": '[{"rootTopic":{"title":"目录","children":{"attached":[{"title":"编辑比例","notes":{"plain":{"content":"已登录"}}}]}}}]'
            }
        )
        self.load(xmind, "xmind", confirm=True, selected=[0])
        data = wb.allrows(self.w)[0]
        self.assertEqual(data["basis"], "已登录")
        exported = pi.run(wb, self.w, dict(mode="export", ids=[data["id"]]))
        self.assertTrue(
            self.load(base64.b64decode(exported["content"]), "xmind")["items"][0][
                "duplicate"
            ]
        )

    def test_xmind_xml(self):
        xml = "<xmap-content><sheet><topic><title>目录</title><children><topics><topic><title>筛选</title></topic></topics></children></topic></sheet></xmap-content>"
        self.assertEqual(
            self.load(book(**{"content.xml": xml}), "xmind")["items"][0]["name"], "筛选"
        )

    def test_invalid_files_write_nothing(self):
        for data, ext in [
            (b"bad", "xlsx"),
            (b"bad", "csv"),
            (book(**{"content.xml": "<!DOCTYPE doc>"}), "xmind"),
        ]:
            with self.assertRaises(ValueError):
                self.load(data, ext, confirm=True, selected=[0])
        self.assertEqual(wb.allrows(self.w), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
