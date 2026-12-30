"""Local document readers. Each revision owns its original and immutable images."""

from contextlib import closing, contextmanager
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile
import base64
import json
import re
import subprocess
import sys
import threading
import uuid
import zlib

MB = 1024 * 1024
MAX_IMAGES = 60
MAX_MEDIA = 16 * MB
MAX_PIXELS = 48_000_000
PDF_WORKERS = threading.BoundedSemaphore(2)
RASTER = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
}


def _read_xml(book, path):
    member = book.getinfo(path)
    if member.file_size > 8 * MB:
        raise ValueError("Word 正文过大，请分段导入。")
    raw = book.read(member)
    if b"<!DOCTYPE" in raw.replace(b"\x00", b"").upper():
        raise ValueError("不支持含文档类型声明的 Word XML。")
    return ElementTree.fromstring(raw)


def _local(tag):
    return tag.rsplit("}", 1)[-1]


def _word_media(book, root):
    from PIL import Image

    media, warnings = [], []
    refs, inline = {}, {}
    rels = "word/_rels/document.xml.rels"
    if rels in book.namelist():
        for r in _read_xml(book, rels):
            if r.get("TargetMode") == "External" or not r.get("Type", "").endswith("image"):
                continue
            name = r.get("Target", "").removeprefix("/word/")
            if re.fullmatch(r"media/[^/\\]+", name):
                refs[r.get("Id")] = "word/" + name
    seen, used, pixels = set(), 0, 0
    for node in root.iter():
        if _local(node.tag) not in ("blip", "imagedata"):
            continue
        key = next((v for k, v in node.attrib.items() if _local(k) in ("embed", "id")), "")
        name = refs.get(key)
        if not name:
            continue
        if name in seen:
            if name in inline:
                inline[node] = inline[name]
            continue
        if len(seen) >= MAX_IMAGES:
            warnings.append("附图超过 60 张，剩余图片请在原件中查看。")
            break
        seen.add(name)
        if name not in book.namelist() or book.getinfo(name).file_size > 4 * MB:
            warnings.append("部分附图缺失或超过 4 MB，请在原件中查看。")
            continue
        raw = book.read(name)
        if used + len(raw) > MAX_MEDIA:
            warnings.append("附图超过 16 MB，剩余图片请在原件中查看。")
            break
        try:
            with Image.open(BytesIO(raw), formats=("PNG", "JPEG", "WEBP", "GIF")) as image:
                mime = Image.MIME[image.format]
                pixels += image.width * image.height
                if pixels > MAX_PIXELS:
                    warnings.append("附图总像素过大，剩余图片请在原件中查看。")
                    break
                image.verify()
        except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
            warnings.append("部分附图无法解码，请在原件中查看。")
            continue
        used += len(raw)
        digest = sha256(raw).hexdigest()
        inline[node] = inline[name] = f"\n\n![附图](plugin-media://{digest})\n\n"
        media.append(dict(filename=Path(name).name, mime=mime, bytes=raw, sha256=digest))
    return media, warnings, inline


def word_data(raw):
    try:
        with ZipFile(BytesIO(raw)) as book:
            if len(book.infolist()) > 4000 or sum(f.file_size for f in book.infolist()) > 80 * MB:
                raise ValueError("Word 文件解压后过大，请拆分导入。")
            root = _read_xml(book, "word/document.xml")
            # Paragraphs appear in reading order, including table cells.
            media, warnings, inline = _word_media(book, root)
            text = []
            for node in root.iter():
                tag = _local(node.tag)
                if tag in ("p", "br", "cr"):
                    text.append("\n")
                elif tag == "tab":
                    text.append("\t")
                elif tag == "t" and node.text:
                    text.append(node.text)
                elif node in inline:
                    text.append(inline[node])
            return "".join(text).strip(), media, dict(mediaWarnings=warnings)
    except (BadZipFile, KeyError, RuntimeError, OSError, zlib.error, ElementTree.ParseError) as exc:
        raise ValueError("无法读取 Word 文档，请核对文件格式和加密状态。") from exc


def _png(bitmap):
    with closing(bitmap), bitmap.to_pil() as image:
        stream = BytesIO()
        image.save(stream, format="PNG")
        return stream.getvalue()


def _pdf_read(doc):
    import pypdfium2 as pdf

    text, media, warnings, seen = [], [], [], set()
    used = pixels = images = chars = 0
    limited = False
    for i in range(len(doc)):
        with closing(doc[i]) as page:
            with closing(page.get_textpage()) as view:
                chars += view.count_chars()
                if chars > 4_000_000:
                    raise ValueError("PDF 正文过长，请拆分导入。")
                text.append(view.get_text_bounded().replace("\r\n", "\n"))
            if limited:
                continue
            for obj in page.get_objects(filter=[pdf.raw.FPDF_PAGEOBJ_IMAGE]):
                images += 1
                try:
                    width, height = obj.get_px_size()
                    pixels += width * height
                    if pixels > MAX_PIXELS or images > MAX_IMAGES:
                        limited = True
                        break
                    data = _png(obj.get_bitmap())
                    if len(data) > 4 * MB:
                        warnings.append(f"第 {i+1} 页附图超过 4 MB，请查看原件。")
                        continue
                    digest = sha256(data).hexdigest()
                    if digest in seen:
                        continue
                    used += len(data)
                    if used > MAX_MEDIA:
                        limited = True
                        break
                    seen.add(digest)
                    media.append(dict(filename=f"fig-{images:03d}.png", mime="image/png",
                                      page=i+1, bytes=base64.b64encode(data).decode("ascii"), sha256=digest))
                except (pdf.PdfiumError, OSError, ValueError):
                    warnings.append(f"第 {i+1} 页有附图无法提取，请查看原件。")
    if limited:
        warnings.append("附图数量、像素或体积超过限制，剩余图片请在原件中查看。")
    return "\f".join(text), media, dict(pages=len(doc), mediaWarnings=warnings)


def pdf_worker():
    """Keep native parsing outside the concurrent server, with finite resources."""
    import resource
    import pypdfium2 as pdf

    for ident, cap in ((resource.RLIMIT_AS, 1024 * MB), (resource.RLIMIT_CPU, 18)):
        _, hard = resource.getrlimit(ident)
        resource.setrlimit(ident, (cap if hard < 0 else min(cap, hard), hard))
    page_no = int(sys.argv[2])
    data = sys.stdin.buffer.read(20 * MB + 1)
    if not 0 < len(data) <= 20 * MB:
        raise ValueError("PDF 文件大小无效")
    with pdf.PdfDocument(data) as doc:
        if not 0 < len(doc) <= 500:
            raise ValueError("PDF 页数需在 1 至 500 页之间。")
        if not page_no:
            result = json.dumps(_pdf_read(doc), ensure_ascii=False).encode()
        else:
            with closing(doc[page_no-1]) as page:
                result = _png(page.render(scale=1960 / max(page.get_size())))
    sys.stdout.buffer.write(result)


def _run_pdf(raw, page_no=0):
    command = [sys.executable]
    if not getattr(sys, "frozen", False):
        command.append(str(Path(__file__).resolve()))
    try:
        with PDF_WORKERS:
            return subprocess.run(
                [*command, "--pdf-worker", str(page_no)], input=raw,
                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=22, check=True
            ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise ValueError("PDF 处理失败，请核对文件、加密状态和页数（最多 500 页）。") from exc


def preview_page(file, page):
    if not file.is_file() or not 1 <= page <= 500 or file.stat().st_size > 20 * MB:
        raise ValueError("无法查看该页")
    data = _run_pdf(file.read_bytes(), page)
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("无法查看该页")
    return data


def pdf_data(raw):
    text, media, info = json.loads(_run_pdf(raw))
    for image in media:
        image["bytes"] = base64.b64decode(image["bytes"])
    return text, media, info


def parse(raw, name):
    if len(raw) > 20 * MB:
        raise ValueError("单个文件不能超过 20 MB")
    ext = Path(name).suffix.lower()
    if ext == ".docx":
        return word_data(raw)
    if ext == ".pdf":
        return pdf_data(raw)
    if ext in {".txt", ".sql", ".md"}:
        return raw.decode("utf-8-sig"), [], {}
    if ext in {".png", ".jpg", ".jpeg"}:
        return "", [], {}
    raise ValueError("不支持该格式")


@contextmanager
def staged(directory):
    """Remove new files on parse errors, stale revisions or transaction rollback."""
    written, size = [], 0

    def write(raw, ext):
        nonlocal size
        size += len(raw)
        if size > 80 * MB:
            raise ValueError("本批次原件和附图合计超过 80 MB，请拆分上传")
        path = directory / (uuid.uuid4().hex + ext)
        with path.open("xb") as stream:
            written.append(path)
            stream.write(raw)
        return path.name

    def prepare(raw, name, old=None):
        text, media, extra = parse(raw, name)
        ext = Path(name).suffix.lower()
        original = old["file"] if old else write(raw, ext)
        previous = {m["sha256"]: m for m in (old or {}).get("media", [])}
        images = []
        for image in media:
            mime, sha = image["mime"], image["sha256"]
            if mime not in RASTER:
                continue
            file = previous.get(sha, {}).get("file", "")
            if (
                not re.fullmatch(r"[0-9a-f]{32}\.(?:png|jpg|gif|webp)", file)
                or not (directory / file).is_file()
            ):
                file = write(image["bytes"], "." + RASTER[mime])
            images.append(
                dict(
                    file=file,
                    name=image["filename"],
                    sha256=sha,
                    page=image.get("page"),
                    size=len(image["bytes"]),
                )
            )
        return dict(file=original, format=ext[1:], text=text, media=images, **extra)

    try:
        yield prepare
    except BaseException:
        for path in written:
            path.unlink(missing_ok=True)
        raise


if __name__ == "__main__" and sys.argv[1:2] == ["--pdf-worker"]:
    pdf_worker()
