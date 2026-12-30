"""Private TestPilot worker. Only the authenticated DSH route is public."""
import fcntl
import hmac
import json
import os
import shutil
import sqlite3
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import workbench as wb

STATIC = {"/": ("index.html", "text/html; charset=utf-8"),
          "/site.css": ("site.css", "text/css"),
          "/site.js": ("site.js", "text/javascript")}
POLICY = ("default-src 'self'; frame-ancestors 'self'; object-src 'none'; "
          "base-uri 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
          "media-src 'self' blob:; frame-src 'self' blob:; worker-src 'self' blob:")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # No URLs, workstation paths or session identifiers in the host log.

    def headers_for(self, code, kind, length):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", POLICY)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()

    def respond(self, obj, code=200):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.headers_for(code, "application/json; charset=utf-8", len(data))
        self.wfile.write(data)

    def route(self):
        if (self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}" or
                not hmac.compare_digest(self.headers.get("X-TestPilot-Key", ""), self.server.key)):
            return self.send_error(403)
        path = urlsplit(self.path).path
        if path == "/api/dsh" or (self.command == "GET" and path.startswith("/api/dsh-file/")):
            return wb.handle(self)
        if self.command == "GET" and path in STATIC:
            filename, mime = STATIC[path]
            file = wb.ROOT / "dist" / filename
            with file.open("rb") as stream:
                self.headers_for(200, mime, file.stat().st_size)
                shutil.copyfileobj(stream, self.wfile)
            return
        self.send_error(404)

    do_GET = do_POST = route


def prepare():
    folder = wb.DB.parent
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    lock = (folder / ".lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    version = json.loads((wb.ROOT / "package.json").read_text())["version"]
    marker = folder / ".version"
    if wb.DB.exists() and (not marker.exists() or marker.read_text() != version):
        backups = folder / "backups"
        backups.mkdir(exist_ok=True)
        target = backups / ("before-" + version + "-" + wb.key()[:8] + ".db")
        with sqlite3.connect(wb.DB) as source, sqlite3.connect(target) as dest:
            source.backup(dest)
    wb.init()
    marker.write_text(version)
    return lock


if __name__ == "__main__":
    if sys.argv[1:2] == ["--pdf-worker"]:
        import doc_media
        doc_media.pdf_worker()
        sys.exit(0)
    os.umask(0o077)
    if getattr(sys, "frozen", False):
        # Host executables must use system libraries instead of the Python bundle.
        original = os.environ.pop("LD_LIBRARY_PATH_ORIG", None)
        os.environ.pop("LD_LIBRARY_PATH", None)
        if original:
            os.environ["LD_LIBRARY_PATH"] = original
    key = os.environ.pop("TESTPILOT_KEY")
    lock = prepare()
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        server.key = key

        def parent_watch():
            while sys.stdin.buffer.read(1):
                pass
            server.shutdown()

        threading.Thread(target=parent_watch, daemon=True).start()
        print(json.dumps({"port": server.server_port}), flush=True)
        server.serve_forever()
