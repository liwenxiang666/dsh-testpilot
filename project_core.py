"""Project boundaries, immutable published snapshots and evidence-aware coverage."""

from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
import json
import sqlite3
import re

DESIGN = (
    "doc",
    "req",
    "point",
    "knowledge",
    "entry",
    "relation",
    "source",
    "impact",
    "script",
    "suite",
    "flow",
)
PARENTS = {"req": "doc", "point": "req"}


def install(db, home):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS dsh_roots(ws TEXT PRIMARY KEY, path TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS dsh_snapshots(ws TEXT, number INTEGER, name TEXT, created TEXT,
            refs TEXT NOT NULL, PRIMARY KEY(ws, number));
        CREATE TABLE IF NOT EXISTS dsh_snapshot_tasks(ws TEXT, number INTEGER, jobs TEXT NOT NULL, PRIMARY KEY(ws, number));
        CREATE TABLE IF NOT EXISTS dsh_jobs(token TEXT PRIMARY KEY, ws TEXT, data TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS job_workspace ON dsh_jobs(ws);
    """)
    # Only infer the unambiguous, existing DSH workspace at initial migration.
    for w, name in db.execute(
        "SELECT id,name FROM dsh_spaces GROUP BY name HAVING COUNT(*)=1"
    ):
        if name and Path(name).name == name and name not in (".", ".."):
            root = home / name
            if root.is_dir() and not root.is_symlink():
                db.execute(
                    "INSERT OR IGNORE INTO dsh_roots VALUES (?,?)",
                    (w, str(root.resolve())),
                )


def bind(db, ws, path):
    path = Path(path).expanduser()
    if not path.is_absolute() or not path.is_dir() or path.resolve() == Path("/"):
        raise ValueError("请选择已存在的工作区绝对目录")
    try:
        db.execute(
            "INSERT INTO dsh_roots VALUES (?,?) ON CONFLICT(ws) DO UPDATE SET path=excluded.path",
            (ws, str(path.resolve())),
        )
    except sqlite3.IntegrityError as e:
        raise ValueError("目录已关联其他工作区") from e


def context(spaces, ws, cwd):
    if ws:
        hit = next((s for s in spaces if s["id"] == ws), None)
        if not hit:
            raise ValueError("工作区不存在")
    else:
        path = Path(cwd).resolve() if cwd and Path(cwd).is_absolute() else None
        hit = max(
            (
                s
                for s in spaces
                if path and s["path"] and path.is_relative_to(s["path"])
            ),
            key=lambda s: len(s["path"]),
            default=None,
        )
    return dict(
        spaces=spaces,
        ws=hit["id"] if hit else "",
        name=hit["name"] if hit else "",
        path=hit["path"] if hit else "",
    )


def catalog(wb, w, b):
    kinds = (*DESIGN, "run", "env", "exploration")
    kind = b.get("kind")
    wb.check(not kind or kind in kinds, "不可读取此类资产")
    query = (b.get("query") or "").strip().casefold()
    public = "kind name id rev module scenario state status updated text expect platform review doc docRev req reqRev point points script environment version source sourceRev basis location role intent precondition priority entryKind route from to".split()
    selected = int(b.get("snapshot") or 0)
    with closing(sqlite3.connect(wb.DB)) as db:
        rows = archived(db, w, selected) if selected else wb.allrows(w)
    stale, coverage = relations(rows, wb.planner.ASSERTIONS)
    states = {x["id"]: x["state"] for x in coverage}
    items = []
    for row in rows:
        if (
            row["kind"] not in kinds
            or kind
            and row["kind"] != kind
            or b.get("id")
            and b["id"] != row["id"]
        ):
            continue
        if (
            query
            and query
            not in " ".join(
                str(row.get(k, ""))
                for k in ("id", "name", "text", "module", "scenario")
            ).casefold()
        ):
            continue
        x = {k: row[k] for k in public if k in row}
        if "text" in x:
            x["text"] = str(x["text"] or "")[: 12000 if b.get("id") else 360]
        x["stale"] = row["id"] in stale
        if x["id"] in states:
            x["coverage"] = states[x["id"]]
        items.append(x)
    offset = max(0, int(b.get("offset", 0)))
    return dict(
        ws=w,
        snapshot=selected,
        name=context(wb.spaces(), w, None)["name"],
        items=items[offset : offset + 100],
        total=len(items),
        active=None
        if selected
        else next((t for t, v in wb.active.copy().items() if v == w), None),
    )


def snapshot(wb, w, name):
    wb.check(name.strip() and len(name.strip()) <= 100, "请填写项目版本名称")
    with closing(sqlite3.connect(wb.DB)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        refs = {r["id"]: r["rev"] for r in wb.allrows(w) if r["kind"] in DESIGN}
        n = db.execute(
            "SELECT coalesce(max(number),0)+1 FROM dsh_snapshots WHERE ws=?", (w,)
        ).fetchone()[0]
        db.execute(
            "INSERT INTO dsh_snapshots VALUES(?,?,?,?,?)",
            (w, n, name.strip(), wb.now(), json.dumps(refs)),
        )
        reports = [
            job
            for job in wb.jobs.listing(wb.DB, w)
            if job["op"] == "analyze"
            and job["status"] == "已结束"
            and all(x["id"] in refs for x in job.get("sources", []))
        ]
        db.execute(
            "INSERT INTO dsh_snapshot_tasks VALUES(?,?,?)",
            (w, n, json.dumps(reports, ensure_ascii=False)),
        )
        return dict(number=n, name=name.strip(), count=len(refs))


def snapshot_tasks(path, w, number):
    with closing(sqlite3.connect(path)) as db:
        row = db.execute(
            "SELECT jobs FROM dsh_snapshot_tasks WHERE ws=? AND number=?", (w, number)
        ).fetchone()
        return json.loads(row[0]) if row else []


def versions(db, w):
    return [
        dict(number=n, name=name, created=date, count=count)
        for n, name, date, count in db.execute(
            "SELECT number,name,created,(SELECT count(*) FROM json_each(refs)) FROM dsh_snapshots WHERE ws=? ORDER BY number DESC",
            (w,),
        )
    ]


def archived(db, w, number):
    if not db.execute(
        "SELECT 1 FROM dsh_snapshots WHERE ws=? AND number=?", (w, number)
    ).fetchone():
        raise ValueError("找不到该项目版本")
    return [
        json.loads(d)
        for (d,) in db.execute(
            """
        SELECT a.data FROM dsh_snapshots AS p,json_each(p.refs) AS e
        JOIN dsh_assets AS a ON a.ws=p.ws AND a.id=e.key AND a.rev=e.value
        WHERE p.ws=? AND p.number=? ORDER BY a.rowid""",
            (w, number),
        )
    ]


def points(x):
    return list(
        dict.fromkeys(p for p in [x.get("point"), *(x.get("points") or [])] if p)
    )


def locate_quote(x, doc):
    if "verifiedQuote" not in x:
        return
    quote = x.get("basis", "").strip()
    text = doc.get("text", "")
    pos = text.find(quote) if quote else -1
    if pos < 0:
        x.update(
            verifiedQuote=False, state="待澄清", location="", line=None, review="待审批"
        )
    else:
        line = text[:pos].count("\n") + 1
        x.update(verifiedQuote=True, location=doc["name"] + ":" + str(line), line=line)


def link(wb, w, x, old):
    kind = x["kind"]
    parent = PARENTS.get(kind)
    if parent:
        ref = x.get(parent)
        if not ref:
            x.pop(parent + "Rev", None)
        elif (
            not old
            or ref != old.get(parent)
            or x.get("review") == "已采纳"
            and old.get("review") != "已采纳"
        ):
            source = wb.asset(w, ref)
            wb.check(
                source["kind"] == parent and not source.get("deleted"),
                "来源已移除或类型不匹配",
            )
            x[parent + "Rev"] = source["rev"]
        elif old.get(parent + "Rev"):
            x[parent + "Rev"] = old[parent + "Rev"]
    elif kind == "script":
        x["pointRevs"] = {}
        for p in points(x):
            if old and p in points(old):
                x["pointRevs"][p] = old.get("pointRevs", {}).get(p, 1)
                continue
            a = wb.asset(w, p)
            wb.check(a["kind"] == "point" and not a.get("deleted"), "关联测试点不存在")
            x["pointRevs"][p] = a["rev"]


def _run_date(run):
    # Offline CI files can arrive in a different order from execution.
    try:
        stamp = datetime.fromisoformat(run.get("date") or "")
        return stamp if stamp.tzinfo else stamp.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        return datetime.min.replace(tzinfo=timezone.utc)


def _case_evidence(latest, point, case):
    data = case.get("datasets") or []
    for index, row in enumerate(data or [{}]):
        run = latest.get((point, case["id"], index if data else None), {})
        status = {"有问题": "失败", "无法执行": "受阻", "已停止": "受阻",
                  "通过": "通过", "执行中": "执行中"}.get(run.get("status"), "未执行")
        yield dict(script=case["id"], dataset=row.get("name", ""),
                   run=run.get("id", ""), status=status)


def _outcome(evidence, review_needed):
    statuses = {a["status"] for a in evidence}
    if review_needed:
        return "待复核"
    if not evidence:
        return "未覆盖"
    if statuses == {"通过"}:
        return "通过"
    if statuses == {"未执行"}:
        return "未执行"
    return next((v for v in ("失败", "受阻", "执行中") if v in statuses), "部分执行")


def relations(rows, assertions, script_results=None):
    by_id = {x["id"]: x for x in rows}
    stale = set()
    links = {}
    skipped = {}
    latest = {}
    for x in rows:
        if x["kind"] in ("req", "relation"):
            for field in ("source", "doc"):
                r = x.get(field)
                if r and (
                    r not in by_id
                    or by_id[r]["rev"] != x.get(field + "Rev", 1)
                    or by_id[r].get("archived")
                ):
                    stale.add(x["id"])
    for kind, parent in PARENTS.items():
        for x in rows:
            ref = x.get(parent)
            if x["kind"] != kind or not ref:
                continue
            if (
                ref in stale
                or ref not in by_id
                or x.get(parent + "Rev", 1) != by_id[ref]["rev"]
            ):
                stale.add(x["id"])
    # Formal script coverage and execution evidence are separate. Merely
    # opening a page, drafting a script or running an AI task proves neither.
    for s in rows:
        if s["kind"] == "script":
            ids = points(s)
            checks = [step for step in s.get("steps", [])
                      if step.get("action") in assertions
                      and str(step.get("target") or "").strip()]
            expects = s.get("expectations") or []
            bound = {key for step in checks for key in
                     (step.get("expectIds") or [step.get("expectationId")]) if key}
            for p in ids:
                if (p in stale or p not in by_id
                        or s.get("pointRevs", {}).get(p, 1) != by_id[p]["rev"]):
                    stale.add(s["id"])
                expected = {e["id"] for e in expects
                            if e.get("id") and (e.get("point") == p or
                                               (len(ids) == 1 and not e.get("point")))}
                # Single-point legacy cases predate explicit bindings.
                reason = ""
                if s.get("draft"):
                    reason = "草稿尚未转为正式用例"
                elif not checks:
                    reason = "执行步骤中缺少有效断言"
                elif (expects or len(ids) > 1) and not (expected and expected <= bound):
                    reason = "请为该测试点的业务预期绑定断言"
                elif any(s.get(k) and s[k] not in by_id for k in ("env","flow","login")):
                    reason = "关联的环境、登录状态或公共流程已移除"
                if reason:
                    skipped.setdefault(p, []).append(dict(script=s["id"], reason=reason))
                else:
                    links.setdefault(p, []).append(s)
        elif (s["kind"] == "run" and s.get("op") == "run" and not s.get("legacy")
              and not s.get("parameterNames") and s.get("mode") in ("脚本回放", "CI 回传")):
            case = by_id.get(s.get("script"))
            env = by_id.get(s.get("env"))
            if (not case or not env or s.get("version") != case["rev"]
                    or s.get("env") != case.get("env") or s.get("envRev") != env["rev"]
                    or (s.get("flowId") or "") != (case.get("flow") or "")
                    or case.get("login") and case["login"] != s.get("login")):
                continue
            flow = by_id.get(case.get("flow"), {})
            if case.get("flow") and s.get("flowVersion") != (case.get("flowRev") or flow.get("rev")):
                continue
            # An older pinned suite or an earlier source revision cannot
            # replace the outcome of the current script and dataset.
            valid = {p for p, rev in (s.get("sourceRevs") or {}).items()
                     if p in by_id and by_id[p]["rev"] == rev}
            # None is the script-level result. A script needs current evidence
            # for every linked point; scripts without points are also runnable.
            if script_results is not None and set(points(case)) <= valid:
                valid.add(None)
            for pid in valid:
                slot = pid, case["id"], s.get("datasetIndex")
                if slot not in latest or _run_date(s) >= _run_date(latest[slot]):
                    latest[slot] = s

    if script_results is not None:
        for case in rows:
            if case["kind"] != "script" or case.get("draft"):
                continue
            evidence = list(_case_evidence(latest, None, case))
            missing = any(case.get(k) and case[k] not in by_id for k in ("env", "login", "flow"))
            outcome = _outcome(evidence, missing or case["id"] in stale)
            # Link the verdict to its evidence, not to a later successful sibling.
            runs = (by_id[a["run"]] for a in evidence if a["run"]
                    and (a["status"] == outcome or outcome == "部分执行"))
            selected = max(runs, key=_run_date, default={})
            script_results[case["id"]] = dict(
                status=outcome, run=selected.get("id", ""), date=selected.get("date", ""),
                evidence=evidence)

    result = []
    for x in rows:
        p = x["id"]
        if x["kind"] != "point" or x.get("review", "已采纳") != "已采纳":
            continue
        scripts = links.get(p, [])
        review_needed = p in stale or any(s["id"] in stale for s in scripts)
        evidence = [a for case in scripts for a in _case_evidence(latest, p, case)]
        outcome = _outcome(evidence, review_needed)
        # Preserve the four catalog states consumed by the project plugin.
        state = outcome if outcome in ("通过", "未覆盖", "待复核") else "待验证"
        result.append(dict(id=p, module=x.get("module", ""),
                           scripts=[s["id"] for s in scripts], state=state,
                           outcome=outcome, evidence=evidence, skipped=skipped.get(p, [])))
    return sorted(stale), result


def review(wb, w, b):
    action = b["action"]
    wb.check(
        action in ["已采纳", "退回", "丢弃", "已复核"] and b["refs"],
        "请指定审核操作和条目",
    )
    with closing(sqlite3.connect(wb.DB)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        rows = {x["id"]: x for x in wb.allrows(w)}
        stale, _ = relations(list(rows.values()), wb.planner.ASSERTIONS)
        for i, rev in b["refs"].items():
            x = rows.get(i)
            wb.check(
                x
                and x["rev"] == rev
                and x["kind"] in ("req", "point", "script", "relation"),
                "条目已更新，请刷新后重试",
            )
            if action == "已采纳":
                wb.check(i not in stale, "来源已变化，请先复核依据")
                wb.check(
                    x.get("verifiedQuote") is not False,
                    "未匹配原文，请先编辑需求依据并核对原文",
                )
            if action == "已复核":
                if x["kind"] in ("req", "relation"):
                    for key in ("doc", "source"):
                        if x.get(key):
                            origin = rows.get(x[key])
                            wb.check(
                                origin and not origin.get("archived"),
                                "请先重新关联有效来源",
                            )
                            x[key + "Rev"] = origin["rev"]
                            if key == "doc":
                                locate_quote(x, origin)
                    wb.put(db, w, x["kind"], x)
                    continue
                parents = (
                    points(x) if x["kind"] == "script" else [x.get(PARENTS[x["kind"]])]
                )
                wb.check(not any(p in stale for p in parents), "请先复核上游依据")
                if x["kind"] == "script":
                    x["pointRevs"] = {p: rows[p]["rev"] for p in points(x) if p in rows}
                    wb.check(
                        len(x["pointRevs"]) == len(points(x)),
                        "请先修正已移除的测试点关联",
                    )
                else:
                    parent = PARENTS[x["kind"]]
                    source = rows.get(x.get(parent))
                    wb.check(source, "请先重新关联来源")
                    x[parent + "Rev"] = source["rev"]
            else:
                wb.check(
                    x["kind"] != "script" and x.get("review") in ("待审批", "退回"),
                    "仅支持审核待处理草稿",
                )
                x["review"] = action
                if action == "丢弃":
                    x["deleted"] = True
            wb.put(db, w, x["kind"], x)
    return dict(count=len(b["refs"]))


def import_zip(wb, w, raw):
    from io import BytesIO
    from zipfile import ZipFile

    with ZipFile(BytesIO(raw)) as z:
        files = [
            f
            for f in z.infolist()
            if not f.is_dir()
            and not f.filename.startswith("__MACOSX/")
            and Path(f.filename).suffix.lower()
            in (".pdf", ".md", ".txt", ".sql", ".docx", ".jpg", ".png", ".jpeg")
        ]
        wb.check(
            0 < len(files) <= 60
            and sum(f.file_size for f in files) <= 20 * 1024 * 1024,
            "压缩包内需有 1 至 60 份资料，解压后不超过 20 MB",
        )
        with wb.doc_media.staged(wb.FILES) as prepare:
            prepared = []
            for f in files:
                name = Path(f.filename).name
                data = prepare(z.read(f), name)
                prepared.append(dict(data, name=name, status="待核对"))
            with closing(sqlite3.connect(wb.DB)) as db, db:
                for x in prepared:
                    wb.put(db, w, "doc", x)
    return dict(count=len(prepared))


def reparse(wb, w, refs):
    values = []
    with wb.doc_media.staged(wb.FILES) as prepare:
        for i, rev in refs.items():
            x = wb.asset(w, i)
            wb.check(
                x["kind"] == "doc"
                and not x.get("deleted")
                and not x.get("archived")
                and x["rev"] == rev,
                "文档已更新，请刷新",
            )
            f = x.get("file", "")
            wb.check(
                re.fullmatch(r"[0-9a-f]{32}\.(?:pdf|docx|md|sql|txt|png|jpg|jpeg)", f)
                and (wb.FILES / f).is_file(),
                "找不到上传的原件",
            )
            data = prepare((wb.FILES / f).read_bytes(), f, x)
            if any(x.get(k) != v for k, v in data.items()):
                values.append(dict(x, **data, status="待核对"))
        with closing(sqlite3.connect(wb.DB)) as db, db:
            for x in values:
                wb.put(db, w, "doc", x)
    return dict(count=len(refs), changed=len(values))
