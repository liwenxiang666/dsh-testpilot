"""Resolve immutable Playwright runs, dataset rows and local-only schedules."""
import json
import math
import re
import subprocess
import time
from pathlib import Path
from urllib.parse import urlsplit

MAX_BATCH = 200
SENSITIVE = re.compile(r"password|secret|token|authorization|cookie|密码|验证码|密钥|口令", re.I)
STRATEGIES = {"CSS", "文本", "测试 ID", "标签", "占位符", "标题", "角色", "角色与名称", "XPath"}
PLACEHOLDER = re.compile(r"\$\{(?:input\.)?([^}]+)\}")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def fixed(wb, ws, ident, kind, rev=None):
    current = wb.asset(ws, ident)
    require(current["kind"] == kind and not current.get("deleted"), "引用已移除，请检查环境、用例和套件")
    if rev is None:
        return current
    require(type(rev) is int and rev > 0, "版本号必须是正整数")
    return current if current["rev"] == rev else wb.asset(ws, ident, rev)


def values(params):
    require(isinstance(params, dict) and len(params) <= 100, "请检查参数对象")
    for k, v in params.items():
        require(isinstance(k, str) and k.strip() and k == k.strip() and
                not SENSITIVE.search(k) and k not in ("__proto__", "constructor", "prototype"),
                "请输入普通测试参数，不能使用密码、令牌或验证码")
        require(isinstance(v, (str, int, float, bool)) and len(str(v)) <= 4000
                and (not isinstance(v, float) or math.isfinite(v)), "参数值仅支持文本、数字和布尔值")
    return params


def variables(asset):
    rows = asset.get("variables") or []
    require(isinstance(rows, list) and all(isinstance(v, dict) for v in rows), "变量格式有误")
    params = values({v.get("key"): v.get("value") for v in rows})
    require(len(rows) == len(params), "变量名称重复")
    return params


def validate_script(wb, x):
    """A declared expectation needs at least one explicit assertion in the test body."""
    refs = x.get("expectations") or []
    require(isinstance(refs, list) and all(isinstance(v, dict) and
            isinstance(v.get("id"), str) and v["id"].strip() and str(v.get("text") or "").strip()
            for v in refs), "业务预期不能为空")
    ids = {v["id"] for v in refs}
    require(len(ids) == len(refs), "业务预期编号重复")
    bound = set()
    for field in ("steps", "cleanup"):
        seq = x.get(field) or []
        require(isinstance(seq, list) and len(seq) <= 300, "每组步骤最多 300 步")
        for i, step in enumerate(seq, 1):
            title = ("清理" if field == "cleanup" else "执行") + f"第 {i} 步"
            a = step.get("action")
            require(a in wb.planner.ACTIONS, title + "动作类型不支持")
            if a != "reload":
                strategy = step.get("strategy") or "CSS"
                require(strategy in STRATEGIES and str(step.get("target") or "").strip(), title + "请检查定位器")
                if strategy == "角色":
                    require(str(step.get("role") or "").strip(), title + "缺少角色")
            value = str(step.get("value", ""))
            if a in ("press", "contains"):
                require(value.strip(), title + "缺少有效参数或预期")
            if a == "count":
                require(value.isdecimal() or PLACEHOLDER.fullmatch(value), title + "数量应为非负整数")
            if a == "attribute":
                require(str(step.get("attribute") or "").strip(), title + "需要属性名")
            links = step.get("expectIds") or ([step["expectationId"]] if step.get("expectationId") else [])
            if links:
                require(field == "steps" and a in wb.planner.ASSERTIONS and
                        isinstance(links, list) and all(v in ids for v in links), title + "预期绑定无效")
                bound.update(links)
    require(ids == bound, "每项业务预期至少绑定一条执行断言，清理步骤不计入")
    variables(x)
    data = x.get("datasets") or []
    require(isinstance(data, list) and len(data) <= MAX_BATCH, "每条用例最多 200 组数据")
    for row in data:
        require(isinstance(row, dict) and str(row.get("name") or "").strip(), "请填写数据集名称")
        values(row.get("params"))
    require(len({r["name"].strip() for r in data}) == len(data), "数据集名称不能重复")


def _fixed_context(cases, env):
    require(all(c.get("env") for c in cases),
            "用例尚未绑定测试环境，请在用例的运行配置中选择环境并保存")
    require(all(c.get("env") == env["id"] for c in cases),
            "用例版本与测试环境不一致，请按环境分开执行")
    logins = {c.get("login") or "" for c in cases}
    require(len(logins) == 1, "用例绑定的登录状态不一致，请分开执行")
    return logins.pop()


def freeze(wb, ws, suite):
    ids = suite.get("ids")
    require(isinstance(ids, list) and 0 < len(ids) <= MAX_BATCH and len(set(ids)) == len(ids),
            "请按顺序选择 1 至 200 条不同用例")
    env = fixed(wb, ws, suite["env"], "env")
    require(suite.get("envRev", env["rev"]) == env["rev"], "环境版本已更新，请刷新后确认并保存套件")
    suite["envRev"] = env["rev"]
    pins = {}
    cases = []
    for ident in ids:
        case = fixed(wb, ws, ident, "script", (suite.get("versions") or {}).get(ident))
        require(not case.get("draft"), "请先将草稿转为正式用例")
        wb.validate(case)
        cases.append(case)
        pins[ident] = case["rev"]
    login = _fixed_context(cases, env)
    # Regression prefill is based on current point coverage. A revision may
    # have changed between opening the editor and submitting the new suite.
    if suite.get("fromImpact") and not suite.get("id"):
        rows = wb.allrows(ws)
        stale, _ = wb.core.relations(rows, wb.planner.ASSERTIONS)
        revisions = {r["id"]: r["rev"] for r in rows if r["kind"] == "script"}
        require(all(revisions.get(i) == rev and i not in stale for i, rev in pins.items()),
                "回归用例已变化或需要复核，请返回回归清单重新选择")
    if login:
        require(fixed(wb, ws, login, "login").get("env") == env["id"],
                "登录状态不属于套件环境")
    suite["login"] = login
    suite["versions"] = pins


def pick(wb, ws, b, env):
    ids = b.get("ids") or []
    versions = b.get("versions") or {}
    require(b.get("envRev", env["rev"]) == env["rev"], "环境版本已更新，请刷新后确认再执行")
    if b.get("suiteId"):
        suite = fixed(wb, ws, b["suiteId"], "suite", b.get("suiteRev"))
        require(suite.get("env") == env["id"], "套件与执行环境不一致")
        require(suite.get("envRev", env["rev"]) == env["rev"], "测试环境已变化，请重新保存套件")
        require(all(i in suite["ids"] for i in ids), "用例不属于指定的套件版本")
        if not ids:
            ids = suite["ids"]
        else:
            require(len(ids) == len(set(ids)), "用例不可重复")
            ids = [i for i in suite["ids"] if i in ids]
        versions = suite.get("versions") or versions
        b.update(suite=suite["name"], suiteRev=suite["rev"])
    require(isinstance(ids, list) and 0 < len(ids) <= MAX_BATCH, "请选择 1 至 200 条用例")
    cases = [fixed(wb, ws, i, "script", versions.get(i)) for i in ids]
    login = _fixed_context(cases, env)
    require(not login or b.get("login") == login, "请选择用例绑定的登录状态")
    return cases


def matrix(cases, b):
    """Keep copies small. The temporary runtime overlays are never stored on the script."""
    values(b.get("params", {}))
    result = []
    idx = b.get("datasetIndex")
    if idx is not None:
        require(len(cases) == 1 and type(idx) is int and idx >= 0, "请先选择单条用例和对应数据集")
    for case in cases:
        data = case.get("datasets") or []
        if not data:
            require(idx is None, "用例没有可用数据集")
            result.append(case)
        else:
            require(idx is None or idx < len(data), "数据集不存在，请重新选择")
            for i, row in enumerate(data):
                if idx is None or i == idx:
                    result.append(dict(case, _dataIndex=i))
                    if b["op"] == "debug":
                        break
        require(len(result) <= MAX_BATCH, "按数据集展开后超过 200 项，请分批执行")
    return result


def inputs(case, env, b, steps, cleanup):
    idx = case.get("_dataIndex")
    data = case["datasets"][idx]["params"] if idx is not None else {}
    args = {**variables(env), **variables(case), **values(data), **values(b.get("params", {}))}
    used = {name for step in [*steps, *cleanup] for field in ("value", "target", "elementName")
            for name in PLACEHOLDER.findall(str(step.get(field, "")))}
    missing = used.difference(args)
    require(not missing, "缺少变量 " + "、".join(sorted(missing)))
    # Only materialize referenced inputs, especially for standalone exports.
    return {k: args[k] for k in sorted(used)}


def flow_for(wb, w, c, b, env):
    ident = b.get("flow") or c.get("flow")
    if not ident:
        return None
    rev = b.get("flowRev") if b.get("flow") else c.get("flowRev")
    flow = fixed(wb, w, ident, "flow", rev)
    require((not flow.get("env") or flow["env"] == env["id"]) and flow.get("steps")
            and not flow.get("draft"), "公共流程不属于当前环境或缺少正式步骤")
    require(not flow.get("login") or flow["login"] == b.get("login"),
            "公共流程与回放登录状态不一致")
    return flow


def metadata(c, b, env, pos):
    result = dict(ordinal=pos + 1, address=Path(env["url"]).name if
                  not urlsplit(env["url"]).scheme else "://".join(urlsplit(env["url"])[:2]),
                  caseRecord=bool(b.get("caseRecord")), suiteRev=b.get("suiteRev"),
                  planId=b.get("planId"), login=b.get("login", ""))
    if "_dataIndex" in c:
        idx = c["_dataIndex"]
        result.update(datasetIndex=idx, datasetName=c["datasets"][idx]["name"],
                      datasetCount=len(c["datasets"]))
    if b.get("params"):
        result["parameterNames"] = sorted(b["params"])
    return result


def diagnosis(row):
    if row["status"] in ("通过", "已录制"):
        return ""
    reason = row.get("note", "")
    failed = next((s for s in row.get("details", []) if s["status"] == "failed"), {})
    if failed.get("phase") == "cleanup":
        return "清理步骤失败，请检查复位条件后再运行。"
    if "登录" in reason or "会话" in reason or "401" in reason:
        return "登录检查未通过，请重新验证测试身份。"
    if "403" in reason:
        return "测试站拒绝访问，请核对环境和角色权限。"
    if "变量" in reason:
        return "输入参数不完整，请检查数据集及运行参数。"
    if "断言" in reason:
        return "断言未通过，请对照预期、实际值和操作截图确认差异。"
    if failed.get("action") == "goto":
        return "测试入口不可用，请核对环境地址和网络。"
    if "定位" in reason or "timeout" in reason.lower() or "locator" in reason:
        return "页面控件未能定位或操作超时，请在逐步调试中检查定位值和上一步。"
    return reason or "未完成执行，请检查步骤证据。"


def export(wb, w, b):
    c = fixed(wb, w, b["id"], "script", b.get("rev"))
    require(not c.get("draft"), "请先转为正式用例")
    wb.validate(c)
    env = fixed(wb, w, c.get("env"), "env")
    require(not urlsplit(env["url"]).scheme and not c.get("login"), "独立脚本仅支持本地原型，禁止导出登录态")
    wb.validate_url(env["url"])
    flow = flow_for(wb, w, c, {}, env)
    steps = [*(flow["steps"] if flow else []), *c["steps"]]
    cleanup = c.get("cleanup", [])
    runs = []
    for case in matrix([c], dict(op="run")):
        idx = case.get("_dataIndex")
        name = c["datasets"][idx]["name"] if idx is not None else c["name"]
        runs.append(dict(name=name, vars=inputs(case, env, {}, steps, cleanup)))
    payload = dict(name=c["name"], version=c["rev"], url=env["url"], runs=runs,
                   steps=steps, cleanup=cleanup, flowCount=len(steps) - len(c["steps"]))
    r = subprocess.run(["node", "tools/p3-export.mjs"], cwd=wb.ROOT, text=True,
                       input=json.dumps(payload, ensure_ascii=False), capture_output=True, timeout=20)
    require(r.returncode == 0 and r.stdout, "脚本打包失败，请检查 Playwright 和 esbuild")
    name = re.sub(r"[^\w.-]+", "-", c["name"])[:70] + f'-v{c["rev"]}.mjs'
    return dict(name=name, source=r.stdout)


def plan(wb, w, x):
    if x.get("id") and not x.get("enabled"):
        return
    suite = fixed(wb, w, x["suite"], "suite", x.get("suiteRev"))
    env = fixed(wb, w, suite["env"], "env")
    require(not urlsplit(env["url"]).scheme, "仅允许本地套件定时执行")
    require(5 <= int(x.get("interval", 0)) <= 525600, "计划最短周期为 5 分钟")
    require(suite.get("envRev", env["rev"]) == env["rev"], "测试环境已变化，请重新保存套件")
    x.update(suiteRev=suite["rev"], envRev=env["rev"], versions=suite.get("versions") or
             {i: fixed(wb, w, i, "script")["rev"] for i in suite["ids"]},
             next=time.time() + int(x["interval"]) * 60, error="")


def tick(wb, now=None):
    now = time.time() if now is None else now
    for ws in wb.spaces():
        w = ws["id"]
        for p in wb.allrows(w):
            if p["kind"] != "plan" or not p.get("enabled") or p.get("next", 0) > now or w in wb.active.values():
                continue
            try:
                s = fixed(wb, w, p["suite"], "suite", p.get("suiteRev"))
                e = fixed(wb, w, s["env"], "env")
                require(not urlsplit(e["url"]).scheme, "计划仅支持本地套件")
                require(e["rev"] == p.get("envRev", e["rev"]), "环境版本已更新，请确认后重新启用计划")
                latest = fixed(wb, w, p["id"], "plan")
                if latest["rev"] != p["rev"]:
                    continue
                task = wb.launch(w, dict(op="run", ids=s["ids"], env=s["env"], suiteId=s["id"],
                                         suiteRev=s["rev"], versions=p.get("versions", {}),
                                         planId=p["id"], failFast=s.get("failFast", False)))
                wb.store(w, "plan", dict(p, next=now+int(p["interval"])*60,
                                         lastToken=task["token"], lastAt=now, error=""))
            except Exception as ex:
                if w in wb.active.values():
                    continue
                try:
                    wb.store(w, "plan", dict(p, enabled=False, error=str(ex)[:120]))
                except ValueError:
                    pass  # Another user has just edited this plan.
