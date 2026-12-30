import os
"""Workspace-scoped session metadata. Browser state is never an API asset."""

import json
import http.client
import shutil
import re
import subprocess
import threading
import time

from urllib.parse import unquote, urlsplit

FACTOR_TYPES = ("账号密码", "图形验证码", "短信验证码", "动态口令", "扫码确认")
OPS = {"sessionPrepare", "factorSave", "loginSave", "sessionStart", "sessionClear"}
locks = {}
jobs = {}


def require(ok, why):
    if not ok:
        raise ValueError(why)


def field(obj, name, limit=60):
    v = obj.get(name, "")
    require(isinstance(v, str) and len(v.strip()) <= limit, "请检查字段长度")
    return v.strip()


def state_path(wb, cfg):
    key = cfg.get("state") or ""
    require(re.fullmatch("[0-9a-f]{32}", key), "请先录制登录状态")
    return wb.FILES / (key + ".state")


def lock_id(cfg):
    return (cfg["env"], cfg.get("account", "").strip().casefold() or cfg["id"])


def availability(wb, obj):
    if obj.get("state") and time.time() * 1000 >= obj.get("expires", 0):
        return "已过期"
    if not obj.get("state") or not state_path(wb, obj).is_file():
        return "检查失败" if obj.get("health") == "检查失败" else "未录制"
    return obj.get("health", "待检查")


def current(wb, ws, ident, kind):
    row = wb.asset(ws, ident)
    require(row["kind"] == kind and not row.get("deleted"), "配置不存在或已移除")
    return row


def describe(wb, ws, rows):
    with wb.guard:
        for obj in rows:
            if obj["kind"] == "login":
                obj["health"] = availability(wb, obj)
                obj["occupied"] = lock_id(obj) in locks
                obj.pop("state", None)
        return next((v.copy() for v in jobs.values() if v["ws"] == ws), None)


def refs(wb, ws, ident):
    # Run history is immutable evidence. Only active, reusable assets are blockers.
    return [
        r
        for r in wb.allrows(ws)
        if r["kind"] in ("login", "script", "flow", "exploration", "suite")
        and (
            ident in (r.get("factors") or [])
            or ident in (r.get("logins") or [])
            or r.get("login") == ident
            or r.get("loginFlow") == ident
            or r.get("flow") == ident
        )
    ]


def check_removal(wb, ws, a):
    if a["kind"] == "env":
        require(
            not any(
                r.get("env") == a["id"] and r["kind"] == "flow" for r in wb.allrows(ws)
            ),
            "该环境仍被公共流程引用，请先解除引用",
        )
    if a["kind"] in ("login", "factor", "flow"):
        require(ws not in wb.active.values(), "当前有任务运行，请稍后再操作")
        require(not refs(wb, ws, a["id"]), "配置已被引用，请先解除引用")


def invalidate(wb, ws, cfg, **patch):
    updated = wb.store(
        ws,
        "login",
        dict(cfg, state="", expires=0, checkedAt="", health="未录制", note="", **patch),
    )
    if cfg.get("state"):
        state_path(wb, cfg).unlink(missing_ok=True)
    return updated


def login_flow(wb, ws, cfg):
    """Resolve pinned versions for new configs. Legacy configs still follow their existing flow."""
    latest = current(wb, ws, cfg["loginFlow"], "flow")
    rev = cfg.get("loginFlowRev")
    require(
        rev is None or (type(rev) is int and 0 < rev <= latest["rev"]),
        "公共流程版本无效",
    )
    row = (
        latest
        if rev is None or rev == latest["rev"]
        else wb.asset(ws, latest["id"], rev)
    )
    require(row["kind"] == "flow" and not row.get("deleted"), "公共流程版本已移除")
    require(not row.get("env") or row["env"] == cfg["env"], "公共流程不属于当前环境")
    require(
        not row.get("login") and not row.get("flow"),
        "登录校验不能引用依赖其他登录或流程的步骤",
    )
    return row


def related(wb, ws, cfg):
    factors = [current(wb, ws, i, "factor") for i in cfg.get("factors", [])]
    require(
        all(f["env"] == cfg["env"] and f["enabled"] for f in factors),
        "认证因子停用或跨环境，请修改登录配置",
    )
    flow = cfg.get("loginFlow")
    seq = login_flow(wb, ws, cfg).get("steps", []) if flow else []
    if flow:
        require(
            seq
            and all(
                s.get("action")
                in (
                    "visible",
                    "hidden",
                    "enabled",
                    "disabled",
                    "count",
                    "text",
                    "contains",
                )
                for s in seq
            ),
            "登录校验只允许使用包含只读断言的公共流程",
        )
    return [f["type"] for f in factors], seq


def reuse(wb, ws, env, ident):
    cfg = current(wb, ws, ident, "login")
    require(env["id"] == cfg["env"], "登录状态不属于当前环境")
    require(availability(wb, cfg) == "检查通过", "请先检查或重新录制登录状态")
    related(wb, ws, cfg)
    return cfg


def reserve(wb, ws, token, env, ident):
    cfg = reuse(wb, ws, env, ident)
    key = lock_id(cfg)
    require(key not in locks, "同一账号正在使用中")
    locks[key] = token


def release(token):
    jobs.pop(token, None)
    for k, v in list(locks.items()):
        if v == token:
            locks.pop(k, None)


def prepare(wb, ws, x):
    env = current(wb, ws, x["env"], "env")
    wb.validate_url(env["url"])
    url = urlsplit(env["url"])
    require(url.scheme in ("http", "https"), "请选择指定后台测试站")
    related(wb, ws, x)
    require(
        shutil.which("node") and (os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium")),
        "请检查本机 Chrome 和 Node",
    )
    client = (
        http.client.HTTPSConnection
        if url.scheme == "https"
        else http.client.HTTPConnection
    )
    require(
        not re.search(
            r"/(?:save|delete|export|sync|confirm|remove|update|submit|create|logout|revoke|refund|pay)",
            unquote(url.path),
            re.I,
        ),
        "请使用后台登录入口或站点根地址",
    )
    conn = client(url.hostname, url.port, timeout=5)
    try:
        conn.request("GET", url.path or "/")
        response = conn.getresponse()
        require(response.status == 200, "测试站未就绪，请检查地址或网络")
    except (OSError, http.client.HTTPException) as err:
        raise ValueError("测试站无法访问，请检查内网连接") from err
    finally:
        conn.close()
    return {"message": "浏览器、测试站及认证配置已就绪"}


def dispatch(wb, ws, b):
    op = b["op"]
    x = b.get("item", {})
    if op == "sessionPrepare":
        return prepare(wb, ws, x)
    with wb.guard:
        require(ws not in wb.active.values(), "该工作区有任务正在执行")
        kind = "factor" if op == "factorSave" else "login"
        old = current(wb, ws, x["id"], kind) if x.get("id") else {}
        if old:
            require(old["rev"] == x.get("rev"), "记录已更新，请刷新后重试")
        if op == "sessionClear":
            require(old, "请选择登录配置")
            invalidate(wb, ws, old)
            return {"id": old["id"]}
        if op == "sessionStart" and not b.get("record"):
            require(old, "请先创建登录配置")
            return start(wb, ws, old, b)
        env = current(wb, ws, x["env"], "env")
        wb.validate_url(env["url"])
        require(
            urlsplit(env["url"]).scheme in ("http", "https"), "请选择指定后台测试站"
        )
        data = dict(old, name=field(x, "name"), env=env["id"])
        require(data["name"], "请填写名称")
        require(
            not any(
                r["kind"] == kind
                and r["id"] != old.get("id")
                and r.get("env") == data["env"]
                and r["name"] == data["name"]
                for r in wb.allrows(ws)
            ),
            "当前环境已有同名配置",
        )
        if kind == "factor":
            require(x.get("type") in FACTOR_TYPES, "请选择认证类型")
            if old and refs(wb, ws, old["id"]):
                require(
                    x["type"] == old["type"]
                    and data["env"] == old["env"]
                    and x.get("enabled", True),
                    "因子使用中，解除引用后可修改类型、环境或停用",
                )
            return wb.store(
                ws,
                kind,
                dict(data, type=x["type"], enabled=bool(x.get("enabled", True))),
            )
        ids = x.get("factors", [])
        require(
            isinstance(ids, list)
            and all(isinstance(i, str) for i in ids)
            and len(ids) <= 8
            and len(ids) == len(set(ids)),
            "因子选择无效",
        )
        minutes = x.get("minutes", 60)
        require(
            type(minutes) is int and 5 <= minutes <= 480, "复用时长应为 5 到 480 分钟"
        )
        marker = field(x, "marker", 32)
        require(
            not re.search(r"\d{4}|@|密码|验证码", marker), "请使用非敏感的固定菜单文字"
        )
        data.update(
            account=field(x, "account"),
            role=field(x, "role"),
            factors=ids,
            loginFlow=field(x, "loginFlow"),
            minutes=minutes,
            marker=marker,
            renew=bool(x.get("renew", False)),
        )
        require(data["account"], "请填写账号标识，不要输入密码")
        require(not old or data["env"] == old["env"], "已创建的登录配置不能更换环境")
        if data["loginFlow"]:
            # Explicitly pin the selected revision. A missing field on an old client
            # must never silently move an existing pin to a different revision.
            previous_rev = (
                old.get("loginFlowRev")
                if old.get("loginFlow") == data["loginFlow"]
                else None
            )
            data["loginFlowRev"] = x.get("loginFlowRev", previous_rev)
            data["loginFlowRev"] = login_flow(wb, ws, data)["rev"]
        else:
            data.pop("loginFlowRev", None)
        related(wb, ws, data)
        if data != old:
            data["configVersion"] = old.get("configVersion", 1 if old else 0) + 1
        changed = old and any(
            data.get(k) != old.get(k)
            for k in ("account", "factors", "loginFlow", "marker", "minutes")
        )
        # Filling a missing label on a legacy account is metadata only. Reassigning
        # a named role or changing a verification version requires a fresh recording.
        if (old.get("role") and data["role"] != old["role"]) or (
            old.get("loginFlowRev") and data.get("loginFlowRev") != old["loginFlowRev"]
        ):
            changed = True
        if op == "sessionStart" and old and old.get("state"):
            # Commit changes only after recording and validating the replacement.
            return start(wb, ws, data, b, previous=old)
        if changed and old.get("state"):
            cfg = invalidate(wb, ws, data)
        else:
            cfg = wb.store(ws, "login", data) if data != old else old
        if op == "sessionStart":
            return start(wb, ws, cfg, b)
        return {"id": cfg["id"]}


def start(wb, ws, cfg, b, previous=None):
    env = current(wb, ws, cfg["env"], "env")
    wb.validate_url(env["url"])
    require(urlsplit(env["url"]).scheme, "请在指定的后台测试站录制")
    factors, seq = related(wb, ws, cfg)
    record = bool(b.get("record"))
    if not record:
        require(
            cfg.get("state") and availability(wb, cfg) not in ("未录制", "已过期"),
            "请重新录制登录状态",
        )
    key = lock_id(cfg)
    require(key not in locks and ws not in wb.active.values(), "该账号或工作区正在执行")
    token = wb.key()
    folder = wb.FILES / token
    folder.mkdir(mode=0o700)
    action = (
        "录制登录状态"
        if record
        else ("回放登录并验证" if b.get("replay") else "检查状态")
    )
    opts = dict(
        url=env["url"],
        folder=str(folder),
        record=record,
        assist=bool(b.get("assist")),
        ttl=max(1, min(15, int(b.get("ttl") or 8))),
        marker=cfg.get("marker", ""),
        factors=factors,
        checks=seq if record or b.get("replay") else [],
        storage=None if record else str(state_path(wb, cfg)),
        saveState=str(wb.FILES / (token + ".state")),
    )
    locks[key] = token
    wb.active[token] = ws
    jobs[token] = dict(ws=ws, id=cfg["id"], action=action, name=cfg["name"])
    try:
        threading.Thread(
            target=perform,
            args=(wb, ws, token, cfg, opts, action, previous),
            daemon=True,
        ).start()
    except Exception:
        wb.active.pop(token, None)
        release(token)
        raise
    return {"token": token, "id": cfg["id"]}


def perform(wb, ws, token, cfg, opts, action, previous):
    began = wb.now()
    out = {"ok": False, "note": "未能启动浏览器，请检查本机服务"}
    saved = False
    try:
        try:
            process = subprocess.run(
                ["node", "tools/session.mjs"],
                cwd=wb.ROOT,
                input=json.dumps(opts),
                capture_output=True,
                text=True,
                timeout=opts["ttl"] * 60 + 100,
            )
            if process.returncode == 0:
                out = json.loads(process.stdout)
        except (OSError, subprocess.SubprocessError, ValueError):
            pass
        finish = wb.now()
        success = bool(out.get("ok")) and (wb.FILES / (token + ".state")).is_file()
        note = out.get("note", "会话核验未完成")
        if success:
            expiry = int(time.time() * 1000) + int(cfg.get("minutes", 60)) * 60000
            if not opts["record"] and not cfg.get("renew"):
                expiry = min(expiry, cfg["expires"])
            updates = dict(
                state=token,
                health="检查通过",
                checkedAt=finish,
                note=note,
                expires=expiry,
            )
            if opts["record"]:
                updates.update(
                    method="AI 辅助录制" if opts["assist"] else "手动录制",
                    recordedAt=finish,
                    marker=out.get("marker", ""),
                )
            wb.store(ws, "login", dict(cfg, **updates))
            saved = True
            if cfg.get("state"):
                state_path(wb, cfg).unlink(missing_ok=True)
        elif opts["record"] and cfg.get("state"):
            wb.store(ws, "login", dict(previous or cfg, note=note + "，上次会话未替换"))
        else:
            wb.store(
                ws, "login", dict(cfg, health="检查失败", checkedAt=finish, note=note)
            )
        wb.store(
            ws,
            "run",
            dict(
                name=action + " / " + cfg["name"],
                date=began,
                status="通过" if success else "无法执行",
                op="capture",
                mode=action,
                visible=opts["record"],
                script="",
                env=cfg["env"],
                loginName=cfg["name"],
                role=cfg.get("role", ""),
                loginVersion=cfg.get("configVersion", 1),
                flowId=cfg.get("loginFlow") if opts["checks"] else None,
                flowVersion=cfg.get("loginFlowRev") if opts["checks"] else None,
                environment=current(wb, ws, cfg["env"], "env")["name"],
                token=token,
                note=note,
                ms=out.get("ms"),
                details=out.get("details", []),
            ),
        )
    finally:
        if not saved:
            (wb.FILES / (token + ".state")).unlink(missing_ok=True)
        with wb.guard:
            release(token)
            wb.active.pop(token, None)


def maintain(wb):
    # Only opted-in, previously verified sessions are rechecked. No credentials or form submissions.
    for space in wb.spaces():
        ws = space["id"]
        for cfg in wb.allrows(ws):
            if cfg["kind"] != "login" or not cfg.get("state"):
                continue
            if availability(wb, cfg) == "已过期" and ws not in wb.active.values():
                state_path(wb, cfg).unlink(missing_ok=True)
                continue
            if not cfg.get("renew"):
                continue
            if (
                availability(wb, cfg) == "检查通过"
                and cfg["expires"] - time.time() * 1000 < 90000
            ):
                try:
                    dispatch(wb, ws, dict(op="sessionStart", item=cfg, replay=True))
                except ValueError:
                    pass
                break


def record_targets(wb, ws, token, goal):
    """Only the user's expectation goes to the model. Site contents stay local."""
    require(
        isinstance(goal, str) and 0 < len(goal.strip()) <= 600,
        "请填写 600 字以内的验证目标",
    )
    require(
        not re.search(r"密码|验证码|token|secret|@|\d{6}", goal, re.I),
        "仅填写可见的固定菜单或标题，不要填写敏感内容",
    )
    require(
        not re.search(
            r"不(?:应|可|再)?(?:出现|显示|可见)|隐藏|不可见|看不到|不包含", goal
        ),
        "站点录制仅支持检查可见内容，请单独配置否定断言",
    )
    ctx = wb.p1_model.current
    ctx.job = wb.DB, ws, token
    try:
        rows = wb.analyse(
            "从用户的只读检查目标中按顺序提取所有应当可见的固定菜单或标题原文，逐条返回 label。"
            "不要补词。如目标还包含其他操作、否定断言、数据值检查或歧义，只返回空数组。",
            {"目标": goal},
            ["label"],
        )
    finally:
        del ctx.job
    labels = list(dict.fromkeys(field(row, "label", 32) for row in rows))
    quoted = re.findall(r'[「“"]([^」”"]+)[」”"]', goal)
    require(
        all(expected in labels for expected in quoted),
        "录制目标中有未识别的菜单或标题，请核对",
    )
    require(
        0 < len(labels) <= 12 and all(name and name in goal for name in labels),
        "目标需明确列出 1 至 12 个当前页应显示的菜单或标题",
    )
    return labels
