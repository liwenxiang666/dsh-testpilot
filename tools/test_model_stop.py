"""Model subprocess regressions. Uses an isolated SQLite queue and a fake local CLI."""

import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import p1_model
import task_control as queue


class ModelStopTest(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.cli = self.temp / ".local/bin/codex"
        self.cli.parent.mkdir(parents=True)
        self.ready = self.temp / "started"
        self.wb = SimpleNamespace(
            DB=self.temp / "qa.db",
            FILES=self.temp / "files",
            now=lambda: "now",
            check=self.assertTrue,
        )
        (self.wb.FILES / "t").mkdir(parents=True)
        with closing(sqlite3.connect(self.wb.DB)) as db, db:
            db.execute(
                "CREATE TABLE dsh_jobs(token TEXT PRIMARY KEY,ws TEXT,data TEXT)"
            )
        self.job = (self.wb.DB, "w", "t")
        queue.new(self.wb, "w", "t", "autonomous", [], "测试")
        self.enterContext(patch.object(Path, "home", return_value=self.temp))

    def script(self, body):
        self.cli.write_text(
            f"#!{sys.executable}\n"
            "import subprocess, signal, os, sys, json, time\n"
            "from pathlib import Path\n"
            f"ready=Path({str(self.ready)!r})\n" + body
        )
        self.cli.chmod(0o700)

    def run_model(self, data=None):
        p1_model.bind(provider="codex")
        p1_model.current.job = self.job
        try:
            return p1_model.run("示例", {}, data or {})
        finally:
            p1_model.current.job = None
            p1_model.bind()

    def stop(self):
        queue.control(self.wb, "w", dict(action="stop", token="t"))

    def status(self):
        with closing(sqlite3.connect(self.wb.DB)) as db:
            return queue.get(db, "w", "t")

    def test_stop_while_cli_waits_with_child(self):
        self.script("""
child = subprocess.Popen([sys.executable, '-c', 'import time;time.sleep(8)'])
signal.signal(signal.SIGTERM, signal.SIG_IGN)
ready.write_text(json.dumps([os.getpid(), child.pid]))
child.wait()
time.sleep(8)
""")
        with ThreadPoolExecutor(max_workers=1) as pool:
            reply = pool.submit(self.run_model, {"input": "x" * 250000})
            limit = time.monotonic() + 3
            while not self.ready.is_file() and time.monotonic() < limit:
                time.sleep(0.01)
            self.assertTrue(self.ready.exists())
            started = time.monotonic()
            self.stop()
            with self.assertRaisesRegex(ValueError, "用户已停止任务"):
                reply.result(timeout=2)
            self.assertLess(time.monotonic() - started, 1.5)
        for pid in json.loads(self.ready.read_text()):
            with self.assertRaises(ProcessLookupError):
                os.kill(pid, 0)
        self.assertEqual(self.status()["status"], "停止中")
        self.assertNotIn("usage", self.status())

    def test_stopped_before_launch(self):
        self.script("ready.touch()")
        self.stop()
        with self.assertRaisesRegex(ValueError, "用户已停止任务"):
            self.run_model()
        self.assertFalse(self.ready.exists())

    def test_timeout_reaps_cli(self):
        self.script("ready.write_text(str(os.getpid()))\ntime.sleep(8)")
        with self.assertRaises(subprocess.TimeoutExpired):
            p1_model._execute(
                [str(self.cli)], self.temp, "input", self.job, timeout=0.5
            )
        with self.assertRaises(ProcessLookupError):
            os.kill(int(self.ready.read_text()), 0)

    def test_slow_large_input_and_usage(self):
        self.script("""
time.sleep(0.35)
data = sys.stdin.read()
assert len(data) > 300000
print(json.dumps(dict(type="turn.completed",usage=dict(input_tokens=12,output_tokens=8))))
Path(sys.argv[sys.argv.index("--output-last-message")+1]).write_text('{"rows":[]}')
""")
        self.assertEqual(self.run_model({"input": "测" * 300000}), {"rows": []})
        usage = self.status()["usage"][0]
        self.assertEqual(usage["input_tokens"], 12)
        self.assertEqual(usage["output_tokens"], 8)
        self.assertTrue(usage["success"])

    def test_analysis_also_runs_in_a_cancellable_process(self):
        queue.new(self.wb, "w", "t", "analyze", [], "分析")
        self.script("""
Path(sys.argv[sys.argv.index("--output-last-message")+1]).write_text('{"rows":[]}')
""")
        with patch.object(subprocess, "Popen", wraps=subprocess.Popen) as runner:
            self.assertEqual(self.run_model(), {"rows": []})
            runner.assert_called_once()
            self.assertTrue(runner.call_args.kwargs["start_new_session"])


if __name__ == "__main__":
    unittest.main()
