"""Session life-cycle regression checks, no browser, network or real user state."""
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import workbench as w
import session_assets as sessions


def rejected(operation, fragment):
    try:
        operation()
    except ValueError as error:
        assert fragment in str(error), str(error)
        return
    raise AssertionError("unexpected success")


def exercise(root):
    w.DB = root / "qa.db"
    w.FILES = root / "files"
    w.init()
    ws = w.spaces()[0]["id"]

    def send(op, obj):
        return w.dispatch(dict(op=op, ws=ws, item=obj, id=obj.get("id")))

    def save(kind, name, **kw):
        return send("save", dict(kind=kind, name=name, **kw))

    def config():
        return w.asset(ws, login_id)

    def seed(seconds):
        key = w.key()
        state = w.FILES / (key + ".state")
        state.write_text("{}")
        row = dict(config(), state=key, health="检查通过",
                   expires=int((time.time() + seconds) * 1000))
        w.store(ws, "login", row)
        return state

    env = save("env", "后台测试", url="https://shop.example.invalid/")
    other = save("env", "另一个环境", url=env["url"])
    factor = dict(name="验证码", type="图形验证码", env=env["id"], enabled=True)
    f = send("factorSave", dict(factor, password="ignored", secret="ignored"))
    assert "password" not in f and "secret" not in f
    rejected(lambda: send("factorSave", factor), "同名")
    row = dict(name="登录配置", account="测试别名", env=env["id"], factors=[f["id"]])
    rejected(lambda: send("loginSave", dict(row, env=other["id"])), "跨环境")
    rejected(lambda: send("loginSave", dict(row, minutes=0)), "复用时长")
    login_id = send("loginSave", row)["id"]
    rejected(lambda: send("factorSave", dict(f, enabled=False)), "使用中")
    rejected(lambda: send("archive", f), "引用")
    rejected(lambda: send("sessionStart", config()), "重新录制")
    rejected(lambda: sessions.reuse(w, ws, other, login_id), "当前环境")
    print("因子去重、字段限制、关联保护、环境隔离、空会话拦截通过")

    state = seed(600)
    sessions.reserve(w, ws, "job", env, login_id)
    rejected(lambda: sessions.reserve(w, ws, "again", env, login_id), "使用中")
    public = [config()]
    sessions.describe(w, ws, public)
    assert public[0]["occupied"] and "state" not in public[0]
    sessions.release("job")
    assert not sessions.locks
    stale = config()
    send("loginSave", dict(stale, role="运营"))
    rejected(lambda: send("sessionClear", stale), "刷新")
    assert config()["state"] and state.exists()
    send("sessionClear", config())
    assert not state.exists() and not config()["state"] and config()["account"] == "测试别名"
    expired = seed(-1)
    sessions.maintain(w)
    assert not expired.exists() and sessions.availability(w, config()) == "已过期"
    rejected(lambda: sessions.reuse(w, ws, env, login_id), "重新录制")
    print("占用锁、元数据隔离、并发更新、清除与过期拦截通过")

    state = seed(600)
    send("loginSave", dict(config(), factors=[]))
    assert not state.exists() and not config()["state"]
    send("archive", f)
    flow = save("flow", "不可用于登录校验", steps=[dict(action="click")])
    rejected(lambda: send("loginSave", dict(config(), loginFlow=flow["id"])), "只读断言")
    script = save("script", "复用会话", env=env["id"], login=login_id,
                  steps=[dict(action="visible", target="nav")])
    rejected(lambda: send("archive", config()), "引用")
    send("archive", script)
    send("archive", config())
    print("更换认证条件、只读流程限制、用例关联与删除通过")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="dsh-session-test-") as tmp:
        exercise(Path(tmp))
