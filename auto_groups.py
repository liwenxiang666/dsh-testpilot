"""Finite, unattended batches of approved autonomous tasks in one workspace."""

import time
from urllib.parse import urlsplit


OPS = {"autoGroupSave", "autoGroupToggle", "autoGroupRun", "autoGroupDelete"}
KIND = "autoGroup"


def _current(wb, ws, key, kind):
    row = wb.asset(ws, key)
    wb.check(row["kind"] == kind and not row.get("deleted"), "任务组引用的数据已移除")
    return row


def _scope(wb, ws, ids, approved):
    wb.check(
        isinstance(ids, list)
        and 1 <= len(ids) <= 20
        and all(isinstance(i, str) and i for i in ids)
        and len(set(ids)) == len(ids),
        "请选择 1 至 20 个不重复的任务",
    )
    rows = [_current(wb, ws, i, "exploration") for i in ids]
    envs = {x["env"] for x in rows}
    wb.check(len(envs) == 1, "同一任务组只能选择相同环境")
    env = _current(wb, ws, rows[0]["env"], "env")
    wb.validate_url(env["url"])
    remote = bool(urlsplit(env["url"]).scheme)
    wb.check(not remote or approved is True, "请确认已授权在该测试环境中执行只读验证")
    # A task may be unchanged while a linked expectation or role has changed.
    # Keep revision numbers only. Never duplicate a state file or test credentials.
    refs = {}
    for row in rows:
        refs.update({i: "point" for i in row.get("ids", [])})
        logins = row.get("logins") or [row.get("login")]
        refs.update({i: "login" for i in logins if i})
        if row.get("flow"):
            refs[row["flow"]] = "flow"
    versions = {r["id"]: r["rev"] for r in [env, *rows]}
    if refs:
        for x in wb.allrows(ws):
            if x["id"] not in refs:
                continue
            wb.check(x["kind"] == refs.pop(x["id"]), "任务关联类型错误")
            if x["kind"] != "point":
                wb.check(x["env"] == env["id"], "任务关联环境不匹配")
            versions[x["id"]] = x["rev"]
        wb.check(not refs, "任务组引用的测试点、登录状态或公共流程已移除")
    return dict(
        env=env["id"],
        approved=remote,
        versions=versions,
    )


def _launch(wb, ws, group, scheduled):
    current = _scope(wb, ws, group["ids"], group["approved"])
    wb.check(
        current["versions"] == group["versions"],
        "任务或关联资料已变化，请编辑任务组并重新确认",
    )
    return wb.dispatch(
        dict(
            op="autonomous",
            ws=ws,
            exploreIds=group["ids"],
            scheduled=scheduled,
            group=group["id"],
        )
    )


def dispatch(wb, ws, b):
    op = b["op"]
    group = _current(wb, ws, b["id"], KIND) if b.get("id") else {}
    if group:
        wb.check(group["rev"] == b.get("rev"), "任务组已更新，请刷新后重试")
    else:
        wb.check(op == "autoGroupSave", "请选择任务组")
    if op == "autoGroupDelete":
        return wb.store(ws, KIND, dict(group, deleted=True, enabled=False))
    if op == "autoGroupRun":
        return _launch(wb, ws, group, False)
    if op == "autoGroupToggle":
        enabled = not group["enabled"]
        if enabled:
            wb.check(group["remaining"] > 0, "本期次数已用完，请重新设置计划")
            scope = _scope(wb, ws, group["ids"], group["approved"])
            wb.check(
                scope["versions"] == group["versions"],
                "任务或关联资料已变化，请重新确认",
            )
        return wb.store(
            ws,
            KIND,
            dict(
                group,
                enabled=enabled,
                error="",
                next=time.time() + group["interval"] * 60 if enabled else 0,
            ),
        )
    wb.check(op == "autoGroupSave", "任务组操作无效")
    name = str(b.get("name") or "").strip()
    wb.check(0 < len(name) <= 90, "请输入不超过 90 字的任务组名称")
    interval, limit = b.get("interval"), b.get("limit")
    wb.check(
        type(interval) is int and 5 <= interval <= 10080, "执行间隔应为 5 至 10080 分钟"
    )
    wb.check(type(limit) is int and 1 <= limit <= 30, "执行次数应为 1 至 30 次")
    scope = _scope(wb, ws, b.get("ids"), b.get("approved"))
    enabled = b.get("enabled") is True
    return wb.store(
        ws,
        KIND,
        dict(
            group,
            **scope,
            modelProvider=getattr(wb.p1_model.current, "provider", "dsh"),
            name=name,
            ids=b["ids"],
            enabled=enabled,
            limit=limit,
            remaining=limit,
            interval=interval,
            error="",
            next=time.time() + interval * 60 if enabled else 0,
        ),
    )


def _tick_one(wb, ws, group, now):
    if ws in wb.active.copy().values():
        return
    left = group["remaining"] - 1
    # Reserve this occurrence with store's optimistic revision check before launch.
    # A second scheduler, restart or missed interval never replays this occurrence.
    claimed = wb.store(
        ws,
        KIND,
        dict(
            group,
            enabled=left > 0,
            remaining=left,
            next=now + group["interval"] * 60 if left > 0 else 0,
            error="",
            last=now,
            lastToken="",
        ),
    )
    try:
        # Timers have no live conversation. Use only the explicitly saved
        # provider, and never persist a session ID or inherit another request.
        with wb.p1_model.selection(provider=claimed.get("modelProvider", "dsh")):
            outcome = _launch(wb, ws, claimed, True)
        changes = dict(lastToken=outcome["token"])
    except Exception as exc:
        # Never retry failed checks or automatically open a login window.
        changes = dict(enabled=False, next=0, remaining=left + 1, error=str(exc)[:180])
    wb.store(ws, KIND, dict(claimed, **changes))


def tick(wb):
    now = time.time()
    for space in wb.spaces():
        ws = space["id"]
        for group in wb.allrows(ws):
            if group["kind"] != KIND or not group.get("enabled"):
                continue
            if group["next"] > now or group["remaining"] <= 0:
                continue
            try:
                _tick_one(wb, ws, group, now)
            except ValueError:
                # An edit, deletion or another tick won the revision race.
                continue
