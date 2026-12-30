"""Opt-in, idempotent example. All execution evidence comes from the regular runner."""

from contextlib import closing
import sqlite3


DEMO = "testpilot-shop-v1"
NAME = "云朵商城 · 演示"


def _step(label, action, target, value=""):
    return dict(label=label, action=action, target=target, value=value, strategy="CSS")


def _cases():
    yield (
        "商品搜索", "按商品名称筛选并重置",
        "搜索「耳机」时只展示云朵蓝牙耳机，重置后恢复全部两件商品。",
        [
            _step("输入部分商品名", "fill", "#query", "耳机"),
            _step("点击搜索", "click", "button[type=submit]"),
            _step("匹配到一件商品", "text", "#matches", "共 1 件商品"),
            _step("商品名称为云朵蓝牙耳机", "text", ".product:not([hidden]) b", "云朵蓝牙耳机"),
            _step("重置筛选", "click", "#reset"),
            _step("恢复全部两件商品", "count", ".product:not([hidden])", "2"),
        ],
    )
    yield (
        "商品搜索", "无匹配结果时展示空状态",
        "搜索不存在的商品「雨伞」时不展示商品，并明确提示没有匹配的商品。",
        [
            _step("输入不存在的商品名", "fill", "#query", "雨伞"),
            _step("点击搜索", "click", "button[type=submit]"),
            _step("没有商品卡片", "count", ".product:not([hidden])", "0"),
            _step("空状态可见", "visible", "#empty"),
            _step("提示没有匹配的商品", "text", "#empty", "没有匹配的商品"),
        ],
    )
    cart = [
        _step("将蓝牙耳机加入购物车", "click", "#add"),
        _step("增加一件", "click", "#plus"),
        _step("数量显示为 2", "text", "#quantity", "2"),
        _step("达到限购数量后加号不可用", "disabled", "#plus"),
        _step("两件商品合计 258 元", "text", "#total", "¥258.00"),
    ]
    yield (
        "购物车", "限购两件并计算合计",
        "耳机单价 129 元，加入两件后无法继续增加，合计显示 ¥258.00。", cart,
    )
    yield (
        "故障演练", "故障演练 · 识别购物车少计金额",
        "模拟合计只计算一件的错误时，应识别实际 ¥129.00 与预期 ¥258.00 的差异。",
        [_step("启用少计金额故障模拟", "click", "#simulate"), *cart],
    )


def create_demo(wb):
    """Seed once, preserving any subsequent edits and execution history."""
    folder = wb.DB.parent / "demo"
    folder.mkdir(mode=0o700, exist_ok=True)
    target = folder / "shop.html"
    with closing(sqlite3.connect(wb.DB, timeout=12)) as db, db:
        db.execute("begin immediate")
        if not target.exists():
            prototype = (wb.ROOT / "demo" / "shop.html").read_bytes()
            with target.open("xb") as out:
                out.write(prototype)
        wb.validate_url(str(target))
        db.execute("create table if not exists testpilot_demos (demo text primary key, ws text)")
        previous = db.execute(
            "select ws from testpilot_demos d join dsh_spaces s on d.ws=s.id where demo=?", (DEMO,)
        ).fetchone()
        if previous:
            return {"ws": previous[0]}

        ws = wb.key()
        db.execute("insert into dsh_spaces values(?,?)", (ws, NAME))
        db.execute("insert or replace into testpilot_demos values(?,?)", (DEMO, ws))
        cases = list(_cases())
        text = "# 云朵商城验收说明\n\n「商城冒烟」覆盖搜索、空状态与购物车，全部使用虚构数据。\n\n"
        text += "\n\n".join("## " + title + "\n\n" + rule for _, title, rule, _ in cases)
        text += "\n\n故障演练是独立用例，运行后应显示「有问题」。刷新即恢复，可执行正常购物车用例作对照。"
        doc = wb.put(db, ws, "doc", dict(name="云朵商城验收说明", text=text, status="已校对原文", demo=DEMO))
        env = wb.put(db, ws, "env", dict(name="云朵商城 · 本地原型", url=str(target), variables=[], demo=DEMO))
        normal = []
        for module, title, rule, operations in cases:
            req = wb.put(db, ws, "req", dict(
                name=title, text=rule, module=module, doc=doc["id"], docRev=doc["rev"],
                verifiedQuote=True, basis=rule, review="已采纳", location="验收说明 / " + title,
            ))
            point = wb.put(db, ws, "point", dict(
                name=title, text=rule, module=module, scenario=title, platform="Web",
                req=req["id"], reqRev=req["rev"], doc=doc["id"], docRev=doc["rev"],
                review="已采纳", state="可验证", priority="P0" if module != "故障演练" else "P2",
                intent=title, expect=rule, basis=rule, precondition="打开云朵商城本地原型，购物车为空。",
            ))
            steps, expectations = [], []
            for action in operations:
                step = action.copy()
                if step["action"] in wb.planner.ASSERTIONS:
                    eid = wb.key()
                    expectations.append(dict(id=eid, text=step["label"], point=point["id"]))
                    step["expectationId"] = eid
                steps.append(step)
            script = dict(
                name=title, module=module, env=env["id"], envRev=env["rev"], login="",
                point=point["id"], pointRevs={point["id"]: point["rev"]},
                origin="手动编写", draft=False, steps=steps, expectations=expectations,
                text=rule, expect=rule,
            )
            wb.validate(script)
            saved = wb.put(db, ws, "script", script)
            if module != "故障演练":
                normal.append(saved["id"])
        wb.put(db, ws, "suite", dict(
            name="商城冒烟", env=env["id"], envRev=env["rev"], login="", ids=normal,
            versions=dict.fromkeys(normal, 1), demo=DEMO,
        ))
        return {"ws": ws}
