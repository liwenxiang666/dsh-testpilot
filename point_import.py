"""Bounded local import of case sheets and XMind topic trees. Preview is read only."""

import base64
import csv
from contextlib import closing
import io
import json
from pathlib import Path
import re
import sqlite3
from xml.etree import ElementTree as ET
from zipfile import ZipFile, BadZipFile, ZIP_DEFLATED

FIELDS = {
    "name": "测试点 测试点标题 测试点名称 名称 标题 用例名称 用例标题 测试用例 测试用例名称 title name",
    "module": "模块 模块名称 所属模块 功能模块 module",
    "scenario": "场景 场景分支 分组 场景分组 scenario",
    "precondition": "前置条件 前提条件 precondition",
    "intent": "操作意图 操作 测试步骤 操作步骤 步骤 intent steps",
    "expect": "业务预期 预期结果 期望结果 预期 expect expected",
    "priority": "优先级 priority",
    "platform": "适用端 验证端 平台 platform",
    "basis": "需求依据 测试依据 依据 basis",
    "ref": "需求 需求名称 关联需求 需求id 需求编号 req",
    "sourceCase": "用例编号 用例id 原始用例id 测试点编号",
    "data": "测试数据",
    "entry": "入口 页面入口",
}
COLS = {term: k for k, names in FIELDS.items() for term in names.split()}
MAX_ROWS = 1500


def xml(raw):
    if re.search(rb"<!\s*(?:DOCTYPE|ENTITY)", raw.replace(b"\x00", b"").upper()):
        raise ValueError("请移除 XML 外部声明后再导入")
    return ET.fromstring(raw)


def sheet(rows, tab):
    headers = None
    by_step = {}
    for n, values in enumerate(rows, 1):
        if n > MAX_ROWS * 4:
            raise ValueError("表格超过 6000 行，请分批导入")
        if not headers:
            keys = [re.sub(r"\s+", "", str(x)).casefold() for x in values]
            if "名称" not in keys and "测试点" in keys and "关联用例id" in keys:
                return
            matched = [COLS.get(k) for k in keys]
            if "name" not in matched:
                continue
            headers = matched
            split = "步骤" in keys and "操作" in keys
            continue
        row = {k: v.strip() for k, v in zip(headers, values) if k and v.strip()}
        if not row:
            continue
        if not row.get("name"):
            raise ValueError(f"{tab} 第 {n} 行缺少测试点标题")
        row["location"] = f"{tab} 第 {n} 行"
        if split and row.get("sourceCase"):
            key = row["sourceCase"], row["name"]
            if key in by_step:
                prev = by_step[key]
                for k in ("intent", "expect"):
                    prev[k] = "\n".join(filter(None, (prev.get(k), row.get(k))))
                continue
            by_step[key] = row
        yield row


def workbook(z):
    def texts(node):
        return "".join(e.text or "" for e in node.iterfind(".//{*}t"))

    strings = (
        [texts(v) for v in xml(z.read("xl/sharedStrings.xml"))]
        if "xl/sharedStrings.xml" in z.namelist()
        else []
    )
    labels = {}
    if (
        "xl/_rels/workbook.xml.rels" in z.namelist()
        and "xl/workbook.xml" in z.namelist()
    ):
        ids = {
            x.get("Id"): x.get("Target", "").split("/")[-1]
            for x in xml(z.read("xl/_rels/workbook.xml.rels"))
        }
        for sh in xml(z.read("xl/workbook.xml")).iterfind(".//{*}sheet"):
            for key, value in sh.attrib.items():
                if key.endswith("}id"):
                    labels[ids.get(value)] = sh.get("name", "")

    def records(node):
        for row in node.iterfind(".//{*}sheetData/{*}row"):
            line = []
            for cell in row.iterfind("{*}c"):
                ref = cell.get("r", "")
                m = re.match(r"[A-Z]+", ref)
                col = 0
                if m:
                    for letter in m[0][:4]:
                        col = col * 26 + ord(letter) - 64
                else:
                    col = len(line) + 1
                if col > 256:
                    continue
                value = cell.findtext("{*}v", "")
                if cell.get("t") == "s":
                    value = strings[int(value)]
                if cell.get("t") == "inlineStr":
                    value = texts(cell)
                line.extend([""] * (col - len(line)))
                line[col - 1] = value or ""
            yield line

    for path in z.namelist():
        if re.fullmatch(r"xl/worksheets/[^/]+\.xml", path):
            key = path.split("/")[-1]
            yield from sheet(records(xml(z.read(path))), labels.get(key, key))


def mind(z):
    def walk(t, levels):
        if len(levels) > 30:
            raise ValueError("XMind 层级过深")
        if isinstance(t, dict):
            title = t.get("title", "").strip()
            children = t.get("children", {}).get("attached", [])
            note = t.get("notes", {}).get("plain", {}).get("content", "")
        else:
            title = t.findtext("{*}title", "").strip()
            children = t.findall("{*}children/{*}topics/{*}topic")
            note = t.findtext("{*}notes/{*}plain", "")
        path = levels + [title]
        if children:
            for child in children:
                yield from walk(child, path)
        elif title:
            row = {
                "name": title,
                "module": path[1] if len(path) > 2 else path[0],
                "scenario": " / ".join(path[2:-1]),
                "location": " / ".join(path),
            }
            if note.startswith("DSH-P1\n"):
                extra = json.loads(note.split("\n", 1)[1])
                row.update(
                    {
                        k: v
                        for k, v in extra.items()
                        if k in FIELDS and k != "name" and isinstance(v, str)
                    }
                )
            elif note:
                row["basis"] = note
            yield row

    if "content.json" in z.namelist():
        for s in json.loads(z.read("content.json")):
            yield from walk(s["rootTopic"], [])
    else:
        for top in xml(z.read("content.xml")).findall("{*}sheet/{*}topic"):
            yield from walk(top, [])


def parse(name, raw):
    if not 0 < len(raw) <= 10 * 1024 * 1024:
        raise ValueError("文件为空或超过 10 MB")
    suffix = Path(name).suffix.lower()
    if suffix == ".csv":
        try:
            s = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            s = raw.decode("gb18030")
        yield from sheet(
            csv.reader(
                io.StringIO(s), delimiter="\t" if "\t" in s.splitlines()[0] else ","
            ),
            "CSV",
        )
    elif suffix in (".xmind", ".xlsx"):
        with ZipFile(io.BytesIO(raw)) as z:
            if (
                len(z.infolist()) > 1000
                or sum(x.file_size for x in z.infolist()) > 25 * 1024 * 1024
            ):
                raise ValueError("解压数据超过限制，请分批导入")
            yield from (mind(z) if suffix == ".xmind" else workbook(z))
    else:
        raise ValueError("请使用 .xlsx、.csv 或 .xmind 文件")


def export(wb, w, b):
    def topic(title):
        return {
            "id": wb.key(),
            "class": "topic",
            "title": title,
            "children": {"attached": []},
        }

    def group(t, name):
        rows = t["children"]["attached"]
        if not rows or rows[-1]["title"] != name:
            rows.append(topic(name))
        return rows[-1]

    root = topic("测试点")
    ids = set(b.get("ids", []))
    rows = [x for x in wb.allrows(w) if x["kind"] == "point" and x["id"] in ids]
    wb.check(rows and len(rows) == len(ids), "测试点已变化，请刷新后再导出")
    for x in sorted(
        rows, key=lambda x: (x.get("module") or "", x.get("scenario") or "")
    ):
        parent = group(root, x.get("module") or "未分配模块")
        if x.get("scenario"):
            parent = group(parent, x["scenario"])
        point = topic(x["name"])
        data = {k: x[k] for k in FIELDS if x.get(k)}
        data["expect"] = x.get("expect") or x.get("text", "")
        data["ref"] = x.get("req") or x.get("ref", "")
        point["notes"] = {
            "plain": {"content": "DSH-P1\n" + json.dumps(data, ensure_ascii=False)}
        }
        parent["children"]["attached"].append(point)
    out = io.BytesIO()
    with ZipFile(out, "w", ZIP_DEFLATED) as z:
        sheets = [
            dict(id=wb.key(), title="测试点", rootTopic=root, **{"class": "sheet"})
        ]
        z.writestr("content.json", json.dumps(sheets, ensure_ascii=False))
        z.writestr(
            "metadata.json",
            json.dumps(
                {
                    "creator": {"name": "DSH", "version": "1.1"},
                    "activeSheetId": sheets[0]["id"],
                }
            ),
        )
        z.writestr(
            "manifest.json",
            json.dumps({"file-entries": {"content.json": {}, "metadata.json": {}}}),
        )
    return dict(content=base64.b64encode(out.getvalue()).decode())


def batch(wb, w, b):
    patch, refs = b.get("patch"), b.get("refs")
    wb.check(
        isinstance(patch, dict) and patch and set(patch) <= {"priority", "platform"},
        "请选择需要修改的测试点字段",
    )
    if "priority" in patch:
        wb.check(patch["priority"] in ("P0", "P1", "P2", "P3"), "不支持的优先级")
    if "platform" in patch:
        wb.check(patch["platform"] in ("Web", "小程序", "H5", "接口"), "不支持的适用端")
    wb.check(isinstance(refs, dict) and refs, "请先选择测试点")
    with closing(sqlite3.connect(wb.DB, timeout=10)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        rows = {x["id"]: x for x in wb.allrows(w) if x["kind"] == "point"}
        for key, rev in refs.items():
            x = rows.get(key)
            wb.check(x and x["rev"] == rev, "测试点版本已变更，请刷新后重新选择")
            x.update(patch, review="待审批", diffType="修改")
            wb.put(db, w, "point", x)
    return dict(count=len(refs))


def run(wb, w, b):
    if b.get("mode") == "batch":
        return batch(wb, w, b)
    if b.get("mode") == "export":
        return export(wb, w, b)
    name = Path(b["name"]).name
    parsed = []
    try:
        for row in parse(name, base64.b64decode(b["content"], validate=True)):
            if len(parsed) >= MAX_ROWS:
                raise ValueError("一次最多导入 1500 条测试点")
            if any(len(x) > 32768 for x in row.values()):
                raise ValueError("单元格内容过长")
            parsed.append(row)
    except (
        BadZipFile,
        KeyError,
        AttributeError,
        IndexError,
        TypeError,
        UnicodeError,
        csv.Error,
        ET.ParseError,
        RuntimeError,
    ) as e:
        raise ValueError("无法读取文件，请核对格式和内容") from e
    wb.check(parsed, "找不到测试点，请检查表头是否包含“用例标题”或“测试点”")

    def key(x):
        return tuple(
            str(v or "").strip().casefold()
            for v in [
                x.get("module"),
                x["name"],
                x.get("scenario"),
                x.get("intent"),
                x.get("expect") or x.get("text"),
                x.get("platform") or "Web",
            ]
        )

    with closing(sqlite3.connect(wb.DB, timeout=10)) as db, db:
        if b.get("confirm"):
            db.execute("BEGIN IMMEDIATE")
        current = wb.allrows(w)
        keys = {key(x) for x in current if x["kind"] == "point"}
        reqs = {
            x["id"]: x
            for x in current
            if x["kind"] == "req" and x.get("review", "已采纳") == "已采纳"
        }
        if b.get("req"):
            wb.check(b["req"] in reqs, "关联需求已变化，请重选")
        items = []
        for i, x in enumerate(parsed):
            ref = x.get("ref", "")
            src = reqs.get(b.get("req") or ref)
            if not src and ref:
                matches = [
                    r for r in reqs.values() if r.get("code") == ref or r["name"] == ref
                ]
                if len(matches) == 1:
                    src = matches[0]
            if src:
                x.update(req=src["id"], reqRev=src["rev"])
            x.update(
                sourceFile=name,
                review="待审批",
                state="可验证" if x.get("expect") else "待澄清",
                text=x.get("expect", ""),
                module=x.get("module")
                or b.get("module")
                or (src or {}).get("module")
                or "未分配模块",
                diffType="新增",
            )
            duplicate = key(x) in keys
            items.append(dict(x, index=i, duplicate=duplicate))
            keys.add(key(x))
        if not b.get("confirm"):
            return dict(items=items)
        selected = set(b["selected"])
        wb.check(
            selected
            and all(isinstance(i, int) and 0 <= i < len(items) for i in selected),
            "请选择预览中的测试点",
        )
        wb.check(
            not any(items[i]["duplicate"] for i in selected),
            "所选条目含重复测试点，请重新预览",
        )
        for i in sorted(selected):
            wb.put(db, w, "point", parsed[i])
        return dict(count=len(selected))
