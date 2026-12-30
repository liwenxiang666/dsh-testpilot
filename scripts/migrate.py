#!/usr/bin/env python3
"""Copy trusted local DSH test data into a new private TestPilot directory.

Run while the old runner is idle. The destination must not exist. By default, login states stay
behind and scheduled execution pauses. Logs and unrelated tables stay behind. The destination contains
private project data and must never be added to a package or public repository.
"""
import argparse
from collections import Counter
from contextlib import closing
import json
from pathlib import Path
import re
import shutil
import sqlite3
import tempfile

OLD_IMAGE = re.compile(r"/api/acceptance/browser-evidence/([0-9a-f]{32}/[0-9]{1,5}-[0-9]{1,4}\.(?:png|jpg))")
ASSET = re.compile(r"/api/dsh-file/((?:history/[0-9a-f]{32}/[0-9]{1,5}-[0-9]{1,4}\.(?:png|jpg))|(?:[0-9a-f]{32}/\d+/(?:\d+\.jpg|record\.webm))|(?:[0-9a-f]{32}\.(?:md|txt|sql|pdf|docx|png|jpg|jpeg|gif|webp)))")
LEGACY_FILE = re.compile(r"[0-9a-f]{32}/[0-9]{1,5}-[0-9]{1,4}\.(?:png|jpg)")


def copy_files(src, dest, totals, include_sessions):
    rules = [
        ("dsh-files", "dsh-files", lambda path: ASSET.fullmatch("/api/dsh-file/" + path)
         or (include_sessions and re.fullmatch(r"[0-9a-f]{32}\.state", path))),
        ("dsh-source-cache", "dsh-source-cache", lambda path: re.fullmatch(r"[a-zA-Z0-9_.-]+\.sqlite", path)),
        ("qa-browser-evidence", "dsh-files/history", LEGACY_FILE.fullmatch),
    ]
    for name, folder, allowed in rules:
        root = src / name
        if root.is_symlink():
            raise ValueError("Refusing symlinked asset directory")
        for old in root.rglob("*"):
            rel = old.relative_to(root).as_posix()
            if not allowed(rel) or old.is_symlink() or not old.is_file():
                continue
            if not old.resolve().is_relative_to(root):
                raise ValueError("Asset outside source")
            target = dest / folder / rel
            target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            if target.exists():
                raise ValueError("Duplicate history file")
            shutil.copyfile(old, target)
            if target.suffix == '.state':
                totals['sessionFiles'] += 1
            target.chmod(0o600)
            totals[folder] += 1


def copy_rows(source, db, name, refs, totals, include_sessions, preserve_schedules):
    if not re.fullmatch(r"dsh_[a-zA-Z0-9_]+", name):
        raise ValueError("Unexpected table name")
    cursor = source.execute(f'SELECT * FROM "{name}" ORDER BY rowid')
    columns = [c[0] for c in cursor.description]
    marks = ",".join("?" for _ in columns)
    for row in cursor:
        values = list(row)
        if name == "dsh_assets":
            kind = row[columns.index("kind")]
            idx = columns.index("data")
            if (kind == "login" and not include_sessions) or (kind == "plan" and not preserve_schedules):
                data = json.loads(values[idx])
                if kind == "login":
                    # Keep the recording definition, never carry a session forward.
                    for key in ("state", "expires", "checkedAt", "health", "note"):
                        data.pop(key, None)
                    data["renew"] = False
                elif data.get("enabled"):
                    data["enabled"] = False
                    totals["pausedSchedules"] += 1
                values[idx] = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        for idx, value in enumerate(values):
            if isinstance(value, str) and "/api/" in value:
                text, count = OLD_IMAGE.subn(r"/api/dsh-file/history/\1", value)
                totals["rewritten"] += count
                refs.update(ASSET.findall(text))
                values[idx] = text
        db.execute(f'INSERT INTO "{name}" VALUES ({marks})', values)
    for con in (source, db):
        yield con.execute(f'SELECT count(*) FROM "{name}"').fetchone()[0]


def migrate(source, target, *, include_sessions=False, preserve_schedules=False):
    source = source.expanduser().resolve(strict=True)
    path = source / "qa.db"
    target = target.expanduser().resolve()
    if not path.is_file() or path.is_symlink():
        raise ValueError("Expected a local qa.db")
    if target.exists() or target.is_relative_to(source):
        raise ValueError("Use a new destination outside the source")
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    refs, totals, counts = set(), Counter(), {}
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".migrate-") as folder:
        dest = Path(folder)
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as src, \
             closing(sqlite3.connect(dest / "qa.db")) as out, out:
            for db in (src, out):
                db.execute("PRAGMA trusted_schema=OFF")
            src.execute("PRAGMA query_only=ON")
            src.execute("BEGIN")
            schema = src.execute(
                "SELECT name, type, sql FROM sqlite_schema "
                "WHERE tbl_name GLOB 'dsh_*' AND type IN ('table','index') "
                "AND sql IS NOT NULL ORDER BY type DESC, name"
            ).fetchall()
            if not {"dsh_spaces", "dsh_assets"}.issubset(row[0] for row in schema):
                raise ValueError("Missing DSH data tables")
            out.execute("BEGIN")
            for name, kind, sql in schema:
                if not re.match(r"CREATE (?:UNIQUE )?(?:TABLE|INDEX) ", sql, re.I):
                    raise ValueError("Unexpected schema")
                out.execute(sql)
                if kind == "table":
                    before, after = copy_rows(src, out, name, refs, totals, include_sessions, preserve_schedules)
                    counts[name] = [before, after]
                    if before != after:
                        raise ValueError("Incomplete migration")
            indices = "SELECT name FROM sqlite_schema WHERE type='index' AND tbl_name GLOB 'dsh_*' ORDER BY name"
            if src.execute(indices).fetchall() != out.execute(indices).fetchall():
                raise ValueError("Index mismatch")
            totals["indexes"] = len(out.execute(indices).fetchall())
            if out.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Invalid migrated database")
            copy_files(source, dest, totals, include_sessions)
        (dest / "qa.db").chmod(0o600)
        totals["referencedFiles"] = len(refs)
        totals["missing"] = sum(not (dest / "dsh-files" / path).is_file() for path in refs)
        if target.exists():
            raise FileExistsError("Destination in use")
        dest.rename(target)
    return {"rowsBeforeAfter": counts, "summary": dict(totals)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Existing DSH test data directory")
    parser.add_argument("target", type=Path, help="New, non-existent private data directory")
    parser.add_argument("--include-sessions", action="store_true", help="Keep login states on this trusted machine")
    parser.add_argument("--preserve-schedules", action="store_true", help="Keep scheduled plans enabled. Stop the old scheduler first.")
    args = parser.parse_args()
    print(json.dumps(migrate(**vars(args)), indent=2))
