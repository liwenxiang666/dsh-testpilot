"""Isolated P2 session/flow regression. Only serves synthetic content on loopback."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import tempfile
from threading import Thread
import time
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import workbench as wb
from test_sessions import rejected


class LocalStation(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == "/upms/user/info":
            content = '{"data":{"sysUser":{"id":1}}}'
            mime = "application/json"
        elif self.path == "/":
            content = """<meta charset="utf-8"><main class="avue-main"><h1>工作台</h1>
                <h2>运营中心</h2></main><script>
                fetch('/upms/user/info');
                for (const url of ['/sync', '/deleteItem', '/task?action=save', '/record/confirm']) fetch(url).catch(()=>{});
                fetch('/save',{method:'POST'}).catch(()=>{});</script>"""
            mime = "text/html"
        else:
            if self.path != "/favicon.ico":
                self.server.unexpected.append(self.path)
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.end_headers()
        self.wfile.write(content.encode())

    def do_POST(self):
        self.server.unexpected.append(self.path)
        self.send_error(405)


def verify(root, origin):
    wb.DB = root / "qa.db"
    wb.FILES = root / "files"
    wb.init()
    ws = wb.spaces()[0]["id"]

    def save(kind, **kw):
        return wb.dispatch(dict(op="save", item=dict(kind=kind, **kw), ws=ws))

    def configure(item):
        result = wb.dispatch(dict(op="loginSave", item=item, ws=ws))
        return wb.asset(ws, result["id"])

    env = save("env", name="隔离站", url=origin)
    other = save("env", name="其他站", url=origin)
    action = dict(action="visible", strategy="文本", target="工作台")
    flow = save("flow", name="检查入口", env=env["id"], steps=[action])
    cfg = configure(
        dict(
            name="测试角色",
            account="运营示例",
            role="运营",
            env=env["id"],
            loginFlow=flow["id"],
        )
    )
    assert cfg["loginFlowRev"] == 1
    wb.store(ws, "flow", dict(flow, steps=[dict(action, target="运营中心")]))
    assert wb.sessions.related(wb, ws, cfg)[1] == [action]
    rejected(lambda: configure(dict(cfg, loginFlowRev=5)), "版本")
    rejected(
        lambda: configure(
            dict(name="隔离检查", env=other["id"], account="示例", loginFlow=flow["id"])
        ),
        "当前环境",
    )

    def seed(row):
        token = wb.key()
        path = wb.FILES / (token + ".state")
        path.write_text(
            json.dumps(
                dict(origin=origin, session=[], state=dict(cookies=[], origins=[]))
            )
        )
        return wb.store(
            ws,
            "login",
            dict(
                row,
                state=token,
                health="检查通过",
                expires=int(time.time() * 1000) + 180000,
            ),
        ), path

    cfg, first = seed(cfg)
    cfg = configure(dict(cfg, loginFlowRev=2))
    assert not cfg["state"] and not first.exists()
    cfg, second = seed(cfg)
    cfg = configure(dict(cfg, role="管理员"))
    assert not cfg["state"] and not second.exists()
    cfg, state = seed(cfg)
    print("固定流程版本、跨环境保护及角色变更后失效通过")

    def run(body):
        res = wb.dispatch(dict(ws=ws, login=cfg["id"], env=env["id"], **body))
        deadline = time.monotonic() + 25
        while res["token"] in wb.active:
            if time.monotonic() > deadline:
                raise TimeoutError("浏览器执行超时")
            time.sleep(0.1)
        assert not wb.sessions.locks
        return next(x for x in wb.allrows(ws) if x.get("token") == res["token"])

    def scan(label):
        with patch.object(wb, "analyse", return_value=[dict(label=label)]):
            return run(
                dict(op="generate", asFlow=True, name="菜单检查", goal="可见" + label)
            )

    rejected(lambda: wb.sessions.record_targets(wb, ws, "", "不应显示「管理」"), "可见")
    with patch.object(wb, "analyse", return_value=[dict(label="工作台")]):
        rejected(
            lambda: wb.sessions.record_targets(wb, ws, "", "可见「管理」和「工作台」"),
            "未识别",
        )
    positive = scan("工作台")
    assert positive["status"] == "已录制", positive
    stored = wb.asset(ws, positive["savedFlow"])
    assert stored["login"] == cfg["id"] and stored["steps"][0]["target"] == "工作台"
    result = run(dict(op="verifyFlow", ids=[stored["id"]]))
    assert result["status"] == "通过" and result["loginName"] == cfg["name"], result
    negative = scan("无此标题")
    assert negative["status"] == "无法执行" and not negative.get("savedFlow"), negative
    assert len([r for r in wb.allrows(ws) if r["kind"] == "flow"]) == 2
    assert state.exists()
    account = configure(
        dict(name="第二角色", account=cfg["account"], role="编辑", env=env["id"])
    )
    account, _ = seed(account)
    wb.sessions.reserve(wb, ws, "role-a", env, cfg["id"])
    rejected(
        lambda: wb.sessions.reserve(wb, ws, "role-b", env, account["id"]), "使用中"
    )
    wb.sessions.release("role-a")
    task = save(
        "exploration",
        name="多角色检查",
        env=env["id"],
        logins=[cfg["id"], account["id"]],
    )
    historical = wb.store(
        ws, "run", dict(name="已完成的检查", login=account["id"], status="通过")
    )
    rejected(lambda: wb.dispatch(dict(op="archive", id=account["id"], ws=ws)), "引用")
    wb.dispatch(dict(op="archive", id=task["id"], ws=ws))
    wb.dispatch(dict(op="archive", id=account["id"], ws=ws))
    assert wb.asset(ws, historical["id"])["status"] == "通过"
    print("账号并发保护、多角色引用、移除配置保留历史通过")
    print("合成站点登录复用、只读录制与重放、错误预期不保存流程通过")


if __name__ == "__main__":
    with (
        tempfile.TemporaryDirectory(prefix="p2-session-") as tmp,
        ThreadingHTTPServer(("127.0.0.1", 0), LocalStation) as server,
    ):
        server.unexpected = []
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = "http://127.0.0.1:" + str(server.server_port)
        try:
            with (
                patch.object(wb, "schedule", return_value=None),
                patch.object(
                    wb,
                    "validate_url",
                    lambda address: wb.check(address == origin, "只允许模拟站点"),
                ),
            ):
                verify(Path(tmp), origin)
            assert not server.unexpected, server.unexpected
            print("GET 修改命令和 POST 写入均未到达服务")
        finally:
            server.shutdown()
