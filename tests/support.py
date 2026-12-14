"""Start an isolated local server for reproducible tests. No production URL is accepted."""
import http.cookiejar
import json
import os
from pathlib import Path
import secrets
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zlib

ROOT = Path(__file__).resolve().parents[1]
COURSES = [
    f"专题{topic}·第{stage}课时"
    for topic in ("一", "二", "三", "四")
    for stage in ("一", "二")
]


class Client:
    def __init__(self, base):
        self.base = base
        self.cookies = http.cookiejar.CookieJar()
        self.http = urllib.request.build_opener(
            urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(self.cookies)
        )

    def call(self, path, method="GET", body=None, expect=200, headers=None, *, binary=False):
        headers = dict(headers or {})
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
            headers.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(self.base + path, body, headers, method=method)
        try:
            response = self.http.open(req, timeout=60)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            status, content = response.status, response.read()
        wanted = (expect,) if isinstance(expect, int) else expect
        if status not in wanted:
            error = content.decode(errors="replace")[:280] if status >= 400 else "unexpected success"
            raise AssertionError(f"{method} {path.split('?')[0]} returned {status}, expected {wanted}: {error}")
        if binary:
            return content
        try:
            return json.loads(content)
        except ValueError:
            return content.decode(errors="replace")

    def post(self, path, body, **kwargs):
        return self.call(path, "POST", body, **kwargs)


class Server:
    def __init__(self, **settings):
        self.settings = settings
        self.teacher_password = secrets.token_urlsafe(24)
        self.join_code = secrets.token_hex(8)
        self.temp = tempfile.TemporaryDirectory(prefix="geomind-test-")
        self.data = Path(self.temp.name) / "data"
        self.data.mkdir()

    def __enter__(self):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        self.base = f"http://127.0.0.1:{port}"
        safe_env = {k: v for k, v in os.environ.items()
                    if k in {"PATH", "HOME", "LANG", "LC_ALL", "LD_LIBRARY_PATH", "PYTHONPATH"}}
        self.env = {
            **safe_env, "DATA_DIR": str(self.data), "SESSION_SECRET": secrets.token_hex(32),
            "TEACHER_PASSWORD": self.teacher_password, "REGISTRATION_OPEN": "true",
            "STUDENT_JOIN_CODE": self.join_code, "AI_PROVIDER": "mock", "COOKIE_SECURE": "false",
            "PYTHONDONTWRITEBYTECODE": "1", **self.settings,
        }
        python = os.environ.get("GEOMIND_TEST_PYTHON", sys.executable)
        self.log = (Path(self.temp.name) / "server.log").open("w+b")
        self.process = subprocess.Popen(
            [python, "-m", "gunicorn", "--bind", f"127.0.0.1:{port}", "--workers", "1",
             "--threads", "8", "--timeout", "90", "backend.app:app"],
            cwd=ROOT, env=self.env, stdout=self.log, stderr=self.log,
        )
        self.client = Client(self.base)
        for _ in range(360):
            if self.process.poll() is not None:
                self.log.flush()
                self.log.seek(0)
                error = self.log.read().decode(errors="replace").splitlines()[-12:]
                self.__exit__(None, None, None)
                raise RuntimeError("Local server startup failed: " + "\n".join(error))
            try:
                self.client.call("/api/health")
                return self
            except (OSError, AssertionError):
                time.sleep(.1)
        self.__exit__(None, None, None)
        raise RuntimeError("Local test server did not become ready")

    def __exit__(self, typ, value, tb):
        self.process.terminate()
        try:
            self.process.wait(timeout=12)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.log.close()
        self.temp.cleanup()

    def teacher(self):
        teacher = Client(self.base)
        teacher.post("/api/auth/teacher-login", {"password": self.teacher_password})
        return teacher

    def student(self, username, password=None):
        password = password or secrets.token_urlsafe(16)
        client = Client(self.base)
        client.post("/api/auth/register", {"username": username, "password": password,
                    "join_code": self.join_code}, expect=(200, 201))
        client.post("/api/auth/student-login", {"username": username, "password": password})
        return client

    def open_courses(self, teacher):
        teacher.post("/api/classroom/courses", {"courses": {k: True for k in COURSES}})
        teacher.post("/api/classroom/gates", {"gates": {k: [True] * 4 for k in COURSES}})


def drawing_png(width=900, height=950):
    """A fresh synthetic RGB raster with valid PNG chunks, no metadata or identifying content."""
    def chunk(kind, data):
        return (struct.pack(">I", len(data)) + kind + data
                + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff))
    pixels = b"".join(b"\0" + os.urandom(width * 3) for _ in range(height))
    meta = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", meta) + chunk(b"IDAT", zlib.compress(pixels, 1)) + chunk(b"IEND", b"")


def new_id():
    return secrets.token_hex(12)


def l4_update(client, username):
    record = client.call("/api/lesson4/state")
    payload = record["payload"]
    payload["agricultureLesson2"].update({
        "fields": {"note": f"虚构演示作答 {username}", "stage2Marks": {}},
        "drawings": {"chinaInitial": [{"type": "line", "points": [[.1, .2], [.6, .8]]}]},
    })
    body = {"epoch": record["epoch"], "base_revision": record["revision"],
            "operation_id": new_id(), "payload": payload}
    ack = client.call("/api/lesson4/state", "PUT", body)
    return record, body, ack
