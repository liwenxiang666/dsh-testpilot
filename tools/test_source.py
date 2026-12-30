"""Isolated source review tests. The fixture contains no live project data."""

import base64
import io
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import source_core as source
import workbench as wb


class TestSource(TestCase):
    def setUp(self):
        temp = self.enterContext(TemporaryDirectory())
        self.root = Path(temp)
        self.folder = self.root / "repo"
        self.folder.mkdir()
        self.file = self.folder / "api.js"
        self.file.write_text(
            "const oldPrice = 1;\nfetch('/api/old');\nconst token='do-not-include';"
        )
        self.enterContext(patch.object(source, "ROOTS", (self.root,)))
        self.enterContext(
            patch.multiple(
                wb,
                DB=self.root / "test.db",
                FILES=self.root / "files",
                ROOT=self.root / "qa",
                schedule=lambda: None,
            )
        )
        wb.init()
        self.w = wb.spaces()[0]["id"]

    def runop(self, op, **kwargs):
        return wb.dispatch(dict(op=op, ws=self.w, **kwargs))

    def save(self, name, typ="directory", **kwargs):
        return self.runop(
            "sourceSave", sourceType=typ, name=name, path=str(self.folder), **kwargs
        )

    def test_snapshot(self):
        (self.folder / "config.js").write_text("skip")
        (self.folder / "sym.js").symlink_to(self.file)
        a = self.save("V1")
        self.file.write_text("const newPrice=2;")
        b = self.save("V2")
        self.assertEqual(list(a["files"]), ["api.js"])
        self.assertNotIn("do-not-include", source.excerpt(a, "api.js"))
        self.assertEqual(source.entries(a, "old")[0]["route"], "/api/old")
        self.assertIn(
            "oldPrice",
            self.runop("sourceDiff", base=a["id"], target=b["id"], path="api.js")[
                "lines"
            ][0]["a"],
        )
        with self.assertRaises(ValueError):
            source.read_text(a, "../api.js")
        with self.assertRaises(ValueError):
            self.runop("sourceInspect", path=str(self.root))
        with self.assertRaises(ValueError):
            source.diff(a, b, "other.html")
        with self.assertRaises(ValueError):
            source.changes(a, a)

    def test_impact(self):
        a = self.save("V1")
        self.file.write_text("const newPrice=2;")
        b = self.save("V2")
        link = dict(base=a["id"], target=b["id"])
        report = self.runop("sourceAnalyze", **link)
        self.assertTrue(report["report"][0]["pending"])
        reference = dict(id=report["id"], rev=report["rev"])
        report = self.runop("sourceUpdate", **reference, check="api.js")
        with self.assertRaises(ValueError):
            self.runop("sourceUpdate", **reference, check="api.js")
        report = self.runop(
            "sourceUpdate",
            id=report["id"],
            rev=report["rev"],
            fields=dict(name="验收金额舍入", priority="高"),
        )
        with patch.object(
            wb,
            "analyse",
            return_value=[
                dict(name="价格", path="api.js", point="missing", text="检查价格")
            ],
        ):
            report = self.runop(
                "sourceAnalyze",
                **link,
                ai=True,
                replace=report["id"],
                rev=report["rev"],
            )
        self.assertEqual(report["report"][0]["point"], "")
        self.assertEqual(report["report"][1]["name"], "验收金额舍入")
        self.assertEqual(report["checked"], ["api.js"])

    def test_git(self):
        def git(*args):
            subprocess.run(
                ["git", "-C", str(self.folder), *args], check=True, capture_output=True
            )

        git("init", "-b", "main")
        git("add", "api.js")
        git(
            "-c",
            "user.name=QA",
            "-c",
            "user.email=qa@example.test",
            "commit",
            "-m",
            "original",
        )
        self.file.write_text("modified worktree")
        row = self.save("V1", "git", branch="HEAD")
        self.assertIn("oldPrice", source.read_text(row, "api.js"))
        self.assertEqual(self.file.read_text(), "modified worktree")
        self.assertEqual(
            row["commit"], self.runop("sourceCheck", ids=[row["id"]])[row["id"]]
        )
        with self.assertRaises(ValueError):
            self.save("bad", "git", branch="--invalid")

    def test_zip(self):
        buf = io.BytesIO()
        with ZipFile(buf, "w") as zip_file:
            zip_file.writestr("../outside.js", "skip")
            zip_file.writestr("app/index.html", "<title>测试首页</title>")
            zip_file.writestr("config.js", "skip")
            zip_file.writestr(".env", "skip")
        row = self.save(
            "V1", "zip", repo="demo", content=base64.b64encode(buf.getvalue()).decode()
        )
        self.assertEqual(list(row["files"]), ["app/index.html"])
        self.assertEqual(source.entries(row)[0]["name"], "测试首页")


if __name__ == "__main__":
    main()
