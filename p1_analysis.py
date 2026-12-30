"""Five-stage, evidence-linked project review, isolated by project and input revision."""

import itertools
import re
import sqlite3
from contextlib import closing

import task_control as queue

PHASES = ("识别入口", "规划模块", "分批分析", "跨模块复核", "生成报告")
FIELDS = [
    "name",
    "module",
    "text",
    "role",
    "scenario",
    "platform",
    "priority",
    "basis",
    "ref",
    "state",
    "intent",
    "expect",
    "precondition",
]
REVIEW = ["type", "name", "text", "from", "to", "ref", "basis"]
MAX_BYTES = 200000


def sources(wb, w, refs):
    items = [wb.asset(w, i) for i, _ in refs]
    wb.check(
        all(
            not a.get("deleted") and not a.get("archived") and a["rev"] == rev
            for a, (_, rev) in zip(items, refs)
        ),
        "分析材料版本已改变，请按新版本重新分析",
    )
    return items


def suggest_scope(wb, items):
    import source_core

    docs = [
        dict(name=x["name"], text=x["text"][:1800]) for x in items if x["kind"] == "doc"
    ]
    if not docs or not any(
        x["kind"] == "source" and len(source_core.entries(x, limit=301)) > 300
        for x in items
    ):
        return ""
    result = wb.analyse(
        "根据需求文档提取 3 到 8 个能在源码路径、接口地址或函数名中检索的业务关键词。每个 keyword 分别给出一个最能定位本需求的关键词。优先实际路径片段、中文模块名、英语领域词和 camelCase 组合词，不要单独提取通用词。",
        docs,
        ["keyword"],
    )
    terms = [
        x["keyword"].strip()
        for x in result
        if 2 <= len(x.get("keyword", "").strip()) <= 60
    ]
    wb.check(terms, "无法推断仓库范围，请指定源码关键词")
    return ",".join(dict.fromkeys(terms[:8]))


def identify(wb, items, scope):
    import source_core

    terms = [v.casefold() for v in re.split(r"[,，;；\s]+", scope) if v]
    lines = []
    excluded = []
    counts = {}
    for x in items:
        name = x["name"]
        if x["kind"] == "doc":
            body = x.get("text", "")
            # Preserve physical line numbers when the source is split for review.
            line = 1
            for block in re.findall(r".{1,5500}(?:\n|$)|.{1,5500}", body, re.S):
                if block.strip():
                    titles = re.findall(r"^#{1,4} +([^\n]{2,80})", block, re.M)
                    lines.append(
                        dict(
                            name=titles[0] if titles else name,
                            path=name,
                            line=line,
                            platform="需求文档",
                            kind="doc",
                            doc=x["id"],
                            docRev=x["rev"],
                            body=block,
                        )
                    )
                line += block.count("\n")
            continue
        entries = source_core.entries(x, limit=50000)
        matched = [
            e
            for e in entries
            if not terms
            or any(
                t
                in " ".join(
                    str(e.get(k, "")) for k in ("name", "path", "route", "symbol")
                ).casefold()
                for t in terms
            )
        ]
        counts[x["id"]] = dict(total=len(entries), matched=len(matched), name=name)
        if not matched:
            excluded.append(name + " 没有匹配入口，请核对范围或源码版本。")
        wb.check(
            len(matched) <= 300,
            "匹配的源码入口超过 300 个，请在筛选范围填写模块名或路径后重试。",
        )
        for a in matched:
            pos = int(a.get("line") or 1)
            text = source_core.excerpt(x, a["path"], pos, 8)
            if not text:
                excluded.append(a["path"] + " 无可核对的源码片段")
                continue
            lines.append(
                dict(
                    a,
                    line=pos,
                    startLine=max(1, pos - 8),
                    source=x["id"],
                    sourceRev=x["rev"],
                    platform=x.get("side") or "源码",
                    body=str(text)[:2200],
                )
            )
    wb.check(lines, "没有可分析的正文或源码入口。请检查解析结果及模块范围。")
    wb.check(
        sum(len(e["body"]) for e in lines) < MAX_BYTES,
        "所选资料过大，请按目录缩小范围或分批分析。",
    )
    for i, e in enumerate(lines):
        e.update(ref="E" + str(i + 1), location=e["path"] + ":" + str(e["line"]))
    return lines, excluded, counts


def packs(lines):
    buf = []
    weight = 0
    for e in lines:
        if buf and (
            weight + len(e["body"]) > 24000
            or (e["kind"] == "doc") != (buf[-1]["kind"] == "doc")
        ):
            yield buf
            buf = []
            weight = 0
        buf.append(e)
        weight += len(e["body"])
    if buf:
        yield buf


def projection(e):
    return {k: v for k, v in e.items() if k != "body"}


def evidence(e, item):
    needle = str(item.get("basis", "")).strip()
    body = e["body"]
    actual = bool(needle and needle in body)
    line = (
        (e.get("startLine", e["line"]) + body[: body.find(needle)].count("\n"))
        if actual
        else e["line"]
    )
    return dict(
        {k: e[k] for k in ("doc", "source", "docRev", "sourceRev") if k in e},
        basis=needle if actual else "",
        line=line,
        location=e["path"] + ":" + str(line),
        verifiedQuote=actual,
    )


def facts(rows, entries):
    index = {e["ref"]: e for e in entries}
    found = []
    for row in rows:
        e = index.get(row.get("ref", "").strip())
        if not e or not row.get("name", "").strip() or not row.get("text", "").strip():
            continue
        x = {k: str(row.get(k, "") or "").strip()[:3000] for k in FIELDS}
        x.update(evidence(e, x))
        x["module"] = x["module"] or "待确定模块"
        x["priority"] = (
            x["priority"] if x["priority"] in ("P0", "P1", "P2", "P3") else "P1"
        )
        x["state"] = (
            "已明确" if x["verifiedQuote"] and x["state"] == "已明确" else "待澄清"
        )
        x["review"] = "待审批"
        found.append(x)
    return found


def commit(wb, w, t, j, lines, records, checks):
    index = {e["ref"]: e for e in lines}
    with closing(sqlite3.connect(wb.DB, timeout=15)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        task = queue.get(db, w, t)
        if task.get("committed") or task["status"] == "停止中":
            return
        sources(wb, w, j["refs"])

        def signature(x):
            return tuple(
                x.get(k)
                for k in (
                    "kind",
                    "name",
                    "text",
                    "doc",
                    "docRev",
                    "source",
                    "sourceRev",
                    "from",
                    "to",
                    "path",
                    "line",
                    "module",
                )
            )

        seen = {signature(r): r["id"] for r in wb.allrows(w)}
        linked = []
        created = 0

        def put(k, row):
            nonlocal created
            item = dict(row, kind=k, analysisToken=t)
            sig = signature(item)
            if sig not in seen:
                seen[sig] = wb.put(db, w, k, item)["id"]
                created += int(k == "req")
            linked.append(seen[sig])

        for a in records:
            put("req", a)
        for e in lines:
            if e["kind"] == "doc":
                continue
            v = projection(e)
            v.update(
                name=e.get("route") or e.get("symbol") or e["name"] or e["path"],
                entryKind=e["kind"],
                text=e["location"],
                module=next(
                    (r["module"] for r in records if r["ref"] == e["ref"]),
                    e.get("module", "未分类"),
                ),
            )
            put("entry", v)
        relations = []
        for r in checks:
            if (
                r.get("type") != "关系"
                or not r.get("from")
                or not r.get("to")
                or r["from"] == r["to"]
            ):
                continue
            e = index.get(r["ref"])
            if not e:
                continue
            bound = evidence(e, r)
            if not bound["verifiedQuote"]:
                continue
            put(
                "relation",
                r | bound | dict(name=r["from"] + " → " + r["to"], review="待审批"),
            )
            relations.append(r)
        task.update(
            done=task["total"],
            count=created,
            links=list(dict.fromkeys(linked)),
            committed=True,
            report=dict(
                items=[x for x in checks if x.get("type") != "关系"],
                relations=len(relations),
                unverified=sum(not r["verifiedQuote"] for r in records),
                requirements=len(records),
            ),
        )
        queue.save(db, task)


def run(wb, w, t, j):
    if j.get("committed"):
        return

    def checkpoint(n, **kw):
        return queue.checkpoint(wb, w, t, stage=PHASES[n], phase=n, **kw)

    if not checkpoint(0, current=j["name"]):
        return
    items = sources(wb, w, j["refs"])
    scope = j.get("scope") or j.get("autoScope")
    if not scope:
        scope = suggest_scope(wb, items)
        if scope and not checkpoint(0, autoScope=scope, current="自动筛选 " + scope):
            return
    lines, excluded, counts = identify(wb, items, scope)
    if counts and not any(e["kind"] != "doc" for e in lines):
        excluded.append("源码入口未命中，报告仅包含文档规则。")
    elif any(e["kind"] == "client" for e in lines) and not any(
        e["kind"] == "api" for e in lines
    ):
        excluded.append(
            "仅定位到客户端请求，未定位到相应服务端实现，不能判定前后端一致。"
        )
    batches = list(packs(lines))
    if not checkpoint(
        1,
        entries=[projection(e) for e in lines],
        excluded=excluded,
        sourceCounts=counts,
        batches=len(batches),
    ):
        return
    modules = j.get("modules")
    if not modules:
        modules = wb.analyse(
            "识别下列文档、前后端代码入口的业务模块。按业务功能归并。每项 name 是模块名，text 概括职责，refs 填写该模块对应的入口 ref（英文逗号分隔）。入口可复用，勿虚构未提供的路由。最多 20 项。",
            dict(entries=[dict(projection(e), summary=e["body"][:350]) for e in lines]),
            ["name", "text", "refs"],
        )
        wb.check(modules, "未识别出业务模块，检查输入后重试")
    for e in lines:
        e["module"] = next(
            (
                m["name"]
                for m in modules
                if e["ref"] in re.findall(r"E\d+", m.get("refs", ""))
            ),
            "待归类",
        )
    saved = j.get("_batches", [])
    for i, group in enumerate(batches):
        if i < len(saved):
            continue
        if not checkpoint(
            2,
            modules=modules,
            entries=[projection(e) for e in lines],
            batch=i + 1,
            current=f"第 {i + 1} / {len(batches)} 批",
        ):
            return
        analysis = wb.analyse(
            "按模块提取关键功能、业务规则和可点测场景，单批最多 12 项。需求说明作为预期，源码只作实现证据，不要把缺少材料当缺陷。"
            "每项 ref 必须为本批入口的单个 E 编号。basis 从该入口 body 逐字截取一段 8 到 70 字的连续原文，不加引号或省略号。"
            "name 功能标题，module 模块，text 明确的业务规则，role 角色，scenario 场景，platform 适用端，priority P0 到 P3，state 已明确或待澄清，precondition 前置条件，intent 操作意图，expect 可观察的预期。证据不足必须标记待澄清。",
            dict(modules=modules, entries=group),
            FIELDS,
        )
        result = facts(analysis, group)
        wb.check(result, "本批没有可定位来源的结果，请检查材料后恢复")
        saved.append(result)
        if not checkpoint(2, _batches=saved, processed=sum(map(len, batches[: i + 1]))):
            return
    records = list(itertools.chain.from_iterable(saved))
    if not checkpoint(3, current="核对完整性、准确性、关联性"):
        return
    review = j.get("_review")
    if not review:
        review = wb.analyse(
            "对照每条业务规则和对应证据跨模块复核，输出 type 分别为 概述、完整性、准确性、关联性 的四项中文结论，另输出必要的 疑问 和 关系。"
            "不得把跨端推测当事实，代码未提供的要作为疑问。只有确凿的上下游关系才给出 from 上游模块、to 下游模块、ref 原始 E 编号、basis 逐字引用该编号的原文。name 为简短标题，text 为结论和依据，不适用字段给空字符串。最多 12 项。",
            dict(
                inputs=[
                    {
                        k: r[k]
                        for k in (
                            "module",
                            "name",
                            "basis",
                            "ref",
                            "location",
                            "text",
                            "state",
                        )
                    }
                    for r in records
                ],
                excluded=excluded,
            ),
            REVIEW,
        )
        wb.check(
            all(
                any(c.get("type") == k and c.get("text") for c in review)
                for k in ["完整性", "准确性", "关联性"]
            ),
            "复核未返回完整的三项结论，请恢复任务重试",
        )
    if not checkpoint(4, current="保存结果与来源", _review=review):
        return
    review = [
        *review,
        *(dict(type="疑问", name="材料覆盖范围", text=note) for note in excluded),
    ]
    commit(wb, w, t, j, lines, records, review)
