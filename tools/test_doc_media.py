"""Standalone local import, versioning and extraction checks with no network or AI calls."""

from io import BytesIO
from pathlib import Path
import base64
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import workbench as wb


def pdf():
    stream = (
        b"BT /F 12 Tf 14 250 Td (Product report) Tj ET q 64 0 0 64 30 50 cm /Icon Do Q"
    )
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Resources << /XObject << /Icon 4 0 R >> /Font << /F 6 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length 12 >>\nstream\n"
        + b"\0\xee\x88" * 4
        + b"\nendstream",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    data, offsets = b"%PDF-1.5\n", []
    for i, entry in enumerate(objects, 1):
        offsets.append(len(data))
        data += b"%d 0 obj\n" % i + entry + b"\nendobj\n"
    end = len(data)
    data += b"xref\n0 7\n0000000000 65535 f \n"
    data += b"".join(b"%010d 00000 n \n" % x for x in offsets)
    return data + b"trailer\n<< /Root 1 0 R /Size 7 >>\nstartxref\n%d\n%%%%EOF\n" % end


def book(files):
    result = BytesIO()
    with ZipFile(result, "w") as z:
        for name, content in files.items():
            z.writestr(name, content)
    return result.getvalue()


def docx():
    from PIL import Image
    picture = BytesIO()
    Image.new("RGB", (2, 2), "red").save(picture, "PNG")
    return book(
        {
            "word/document.xml": '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:t>演示商城的规则说明和示例配置图</w:t><w:drawing><a:blip r:embed="fig"/></w:drawing></w:r></w:p></w:body></w:document>',
            "word/_rels/document.xml.rels": '<Relationships><Relationship Type="image" Target="media/a.png" Id="fig"/></Relationships>',
            "word/media/a.png": picture.getvalue(),
        }
    )


class Docs(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(
            patch.multiple(
                wb,
                DB=root / "qa.db",
                FILES=root / "assets",
                ROOT=root / "qa",
                schedule=lambda: None,
                active={},
            )
        )
        wb.init()
        self.ws = wb.spaces()[0]["id"]

    def upload(self, name, content, **kw):
        return wb.dispatch(
            dict(
                ws=self.ws,
                op="import",
                name=name,
                content=base64.b64encode(content).decode(),
                **kw,
            )
        )

    def test_new_revision_and_stale_write(self):
        a = self.upload("原件.pdf", pdf())
        self.assertEqual(a["pages"], 1)
        self.assertIn("Product report", a["text"])
        self.assertEqual(a["media"][0]["page"], 1)
        page = wb.doc_media.preview_page(wb.FILES / a["file"], 1)
        self.assertTrue(page.startswith(b"\x89PNG"))
        b = self.upload(
            "改版.md", b"changed", id=a["id"], rev=a["rev"], note="修订说明"
        )
        self.assertEqual((a["id"], 2, []), (b["id"], b["rev"], b["media"]))
        self.assertEqual(a, wb.asset(self.ws, a["id"], 1))
        self.assertTrue((wb.FILES / a["media"][0]["file"]).exists())
        with self.assertRaises(ValueError):
            self.upload("冲突.md", b"conflict", id=a["id"], rev=1)

    def test_docx_zip_reparse(self):
        out = self.upload("资料.zip", book({"资料/正文.docx": docx(), "图.pdf": pdf()}))
        self.assertEqual(out["count"], 2)
        docs = wb.allrows(self.ws)
        for doc in docs:
            self.assertEqual(len(doc["media"]), 1)
            self.assertTrue((wb.FILES / doc["media"][0]["file"]).is_file())
        self.assertIn("演示商城", docs[0]["text"])
        self.assertIn("plugin-media://" + docs[0]["media"][0]["sha256"], docs[0]["text"])
        result = wb.dispatch(
            dict(op="reparse", ws=self.ws, refs={d["id"]: 1 for d in docs})
        )
        self.assertEqual(result["changed"], 0)

    def test_docx_table_and_external_link(self):
        raw = book({
            "word/document.xml":
                '<document><body><p><r><t>标题</t></r></p><tbl><tr><tc><p><r><t>字段</t>'
                '<tab/><t>示例</t></r><blip embed="remote"/></p></tc></tr></tbl></body></document>',
            "word/_rels/document.xml.rels":
                '<Relationships><Relationship Type="image" TargetMode="External" '
                'Target="https://example.invalid/icon.png" Id="remote"/></Relationships>',
        })
        text, media, _ = wb.doc_media.parse(raw, "资料.docx")
        self.assertEqual(text, "标题\n字段\t示例")
        self.assertFalse(media)
        with self.assertRaises(ValueError):
            wb.doc_media.parse(book({"word/document.xml": "<wrong>"}), "资料.docx")

    def test_rollback(self):
        with self.assertRaises(ValueError):
            self.upload("资料.zip", book({"图.pdf": pdf(), "错.pdf": b"broken"}))
        self.assertFalse(list(wb.FILES.iterdir()))
        self.assertEqual(wb.allrows(self.ws), [])


if __name__ == "__main__":
    unittest.main()
