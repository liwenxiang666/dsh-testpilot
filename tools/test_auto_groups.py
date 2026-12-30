"""Exercise the group scheduler with real versioned assets and a no-browser dispatch stub."""

from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import auto_groups
import workbench as wb


class AutoGroupsTest(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(
            patch.multiple(
                wb,
                DB=folder / "test.db",
                FILES=folder / "files",
                ROOT=folder / "qa",
                schedule=lambda: None,
                active={},
            )
        )
        wb.init()
        self.ws = wb.spaces()[0]["id"]
        self.mock = self.enterContext(
            patch.object(wb, "dispatch", return_value={"token": "run-1"})
        )
        self.clock = self.enterContext(
            patch("auto_groups.time.time", return_value=1000)
        )
        # No browser process, access to a site or login state is needed.
        self.env = wb.store(
            self.ws, "env", dict(name="测试站", url="https://shop.example.invalid")
        )
        self.task = wb.store(
            self.ws, "exploration", dict(name="查询", env=self.env["id"])
        )
        self.config = dict(
            op="autoGroupSave",
            name="只读验收",
            interval=5,
            limit=2,
            ids=[self.task["id"]],
            approved=True,
            enabled=True,
        )

    def save(self, **args):
        return auto_groups.dispatch(wb, self.ws, {**self.config, **args})

    def call(self, action, group):
        return auto_groups.dispatch(
            wb, self.ws, dict(op="autoGroup" + action, id=group["id"], rev=group["rev"])
        )

    def test_validations(self):
        for bad in (
            dict(limit=0),
            dict(limit=31),
            dict(interval=4),
            dict(approved=False),
            dict(interval=True),
            dict(ids=[]),
            dict(ids=self.config["ids"] * 2),
            dict(ids=[self.env["id"]]),
        ):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.save(**bad)
        env = wb.store(self.ws, "env", dict(name="其他", url="https://example.invalid/?q=forbidden"))
        task = wb.store(self.ws, "exploration", dict(name="其他", env=env["id"]))
        with self.assertRaisesRegex(ValueError, "相同环境"):
            self.save(ids=[task["id"], self.task["id"]])
        with self.assertRaises(ValueError):
            self.save(ids=[task["id"]])
        self.mock.assert_not_called()

    def test_schedule_once_per_interval(self):
        group = self.save()
        read = lambda: wb.asset(self.ws, group["id"])
        auto_groups.tick(wb)
        self.clock.return_value = 1301
        wb.active["busy"] = self.ws
        auto_groups.tick(wb)
        self.mock.assert_not_called()
        self.assertEqual(read()["remaining"], 2)
        wb.active.clear()
        auto_groups.tick(wb)
        auto_groups.tick(wb)
        self.mock.assert_called_once_with(
            dict(
                ws=self.ws,
                op="autonomous",
                exploreIds=group["ids"],
                group=group["id"],
                scheduled=True,
            )
        )
        self.assertEqual(read()["remaining"], 1)
        self.assertEqual(read()["lastToken"], "run-1")
        with self.assertRaises(ValueError):
            auto_groups._tick_one(wb, self.ws, group, 1301)
        self.clock.return_value = 6400
        auto_groups.tick(wb)
        self.clock.return_value = 9000
        auto_groups.tick(wb)
        self.assertEqual(self.mock.call_count, 2)
        self.assertFalse(read()["enabled"])
        self.assertEqual(read()["remaining"], 0)
        with self.assertRaisesRegex(ValueError, "次数已用完"):
            self.call("Toggle", read())

    def test_scheduled_provider_is_isolated_from_live_conversations(self):
        seen = []
        def invoke(_):
            route = wb.p1_model.current
            seen.append((route.session, route.provider))
            return {"token": "test"}
        self.mock.side_effect = invoke
        with wb.p1_model.selection("original", "codex"):
            group = self.save()
        self.assertEqual(group["modelProvider"], "codex")
        self.assertNotIn("original", str(group))
        self.clock.return_value = 1301
        with wb.p1_model.selection("unrelated", "dsh"):
            auto_groups.tick(wb)
            self.call("Run", wb.asset(self.ws, group["id"]))
        self.assertEqual(seen, [("", "codex"), ("unrelated", "dsh")])

    def test_stale_pauses(self):
        group = self.save()
        wb.store(self.ws, "exploration", dict(self.task, name="改动目标"))
        self.clock.return_value = 1600
        auto_groups.tick(wb)
        stale = wb.asset(self.ws, group["id"])
        self.mock.assert_not_called()
        self.assertFalse(stale["enabled"])
        self.assertIn("已变化", stale["error"])
        self.assertEqual(stale["remaining"], 2)
        with self.assertRaises(ValueError):
            self.call("Toggle", stale)
        with self.assertRaises(ValueError):
            self.call("Run", stale)

    def test_changed_point_requires_confirmation(self):
        point = wb.store(self.ws, "point", dict(name="原测试点", expect="原预期"))
        wb.store(self.ws, "exploration", dict(self.task, ids=[point["id"]]))
        group = self.save()
        wb.store(self.ws, "point", dict(point, expect="新预期"))
        self.clock.return_value = 1300
        auto_groups.tick(wb)
        self.mock.assert_not_called()
        stale = wb.asset(self.ws, group["id"])
        self.assertFalse(stale["enabled"])
        self.assertIn("已变化", stale["error"])

    def test_pause_manual_and_delete(self):
        group = self.save(enabled=False)
        self.call("Run", group)
        self.assertFalse(self.mock.call_args.args[0]["scheduled"])
        active = self.call("Toggle", group)
        paused = self.call("Toggle", active)
        self.assertFalse(paused["enabled"])
        with self.assertRaisesRegex(ValueError, "已更新"):
            self.call("Delete", group)
        self.call("Delete", paused)
        self.assertFalse(any(x["id"] == group["id"] for x in wb.allrows(self.ws)))
        self.assertEqual(wb.asset(self.ws, self.task["id"]), self.task)
        self.clock.return_value = 5000
        auto_groups.tick(wb)
        self.mock.assert_called_once()


if __name__ == "__main__":
    unittest.main()
