"""WSGI entry point; a signed visitor cookie selects an isolated classroom."""
from collections import OrderedDict
from contextlib import closing
import fcntl
import hashlib
import io
import json
import sqlite3
import hmac
import os
import re
import secrets
import threading
import time
from werkzeug.http import dump_cookie
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.wrappers import Request, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer
from .classroom import create_classroom
from .policy import ROOT, load_registry


def build_server():
    secret = os.getenv("SESSION_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("请设置至少32字符的随机 SESSION_SECRET")
    root = (ROOT / os.getenv("DATA_DIR", "runtime/data")).resolve()
    rooms = root / "rooms"
    rooms.mkdir(parents=True, mode=0o700, exist_ok=True)
    registry = load_registry()
    signer = URLSafeTimedSerializer(secret, salt="geomind-visitor-room")
    active = OrderedDict()
    lock = threading.Lock()
    secure = os.getenv("COOKIE_SECURE", "false").lower() == "true"
    limit = max(1, int(os.getenv("MAX_DEMO_ROOMS", "100")))
    ttl = 12*3600

    def classroom(name, folder, demo):
        key = hmac.new(secret.encode(), ("classroom/"+name).encode(), hashlib.sha256).hexdigest()
        return create_classroom(folder, key, registry, demo)

    main = classroom("classroom", root / "classroom", False)
    main_handler = main.wsgi_app

    def demo_app(name):
        with lock:
            if name not in active:
                active[name] = classroom(name, rooms/name, True)
            active.move_to_end(name)
            if len(active) > 12:
                active.popitem(last=False)
            return active[name]

    def choose_room(cookie):
        if not cookie:
            return None
        try:
            name = signer.loads(cookie,max_age=ttl)
            if isinstance(name,str) and re.fullmatch(r"[a-f0-9]{32}",name) and (rooms/name).is_dir():
                return name
        except BadSignature:
            pass
        return None

    def new_room(address):
        # Serialize admission across workers. No provisioning uses an incoming path.
        with (rooms/".admission.lock").open("a") as guard:
            fcntl.flock(guard, fcntl.LOCK_EX)
            key = hmac.new(secret.encode(), (address or "loopback").encode(), hashlib.sha256).digest()
            with closing(sqlite3.connect(rooms/".admission.sqlite3")) as quota, quota:
                quota.execute("CREATE TABLE IF NOT EXISTS admissions(owner BLOB, stamp INTEGER)")
                quota.execute("DELETE FROM admissions WHERE stamp<?", (int(time.time())-3600,))
                count = quota.execute("SELECT count(*) FROM admissions WHERE owner=?", (key,)).fetchone()[0]
                if count >= max(1,int(os.getenv("DEMO_ROOMS_PER_HOUR","36"))):
                    return None
                quota.execute("INSERT INTO admissions VALUES (?,?)", (key,int(time.time())))
            if sum(1 for room in rooms.iterdir() if room.is_dir()) >= limit:
                return None
            name = secrets.token_hex(16)
            (rooms/name).mkdir(mode=0o700)
            return name

    def deny(environ, start_response, message, status):
        return Response(json.dumps({"error":message},ensure_ascii=False), status=status,
                        content_type="application/json; charset=utf-8",
                        headers={"Cache-Control":"no-store"})(environ,start_response)

    def dispatch(environ, start_response):
        req = Request(environ)
        scope_cookie = req.cookies.get("geomind_room")
        name = choose_room(scope_cookie)
        enter = req.path == "/api/demo/start" and req.method == "POST"
        ordinary_login = req.path in ("/api/auth/student-login", "/api/auth/teacher-login", "/api/auth/register")
        if enter:
            from urllib.parse import urlsplit
            if not req.is_json or req.headers.get("Sec-Fetch-Site") == "cross-site" or (
                    req.headers.get("Origin") and urlsplit(req.headers["Origin"]).netloc != req.host):
                return deny(environ, start_response, "请从本站体验入口进入",403)
            if os.getenv("PUBLIC_DEMO","true").lower() != "true":
                return deny(environ, start_response, "演示入口已关闭",403)
            if not req.content_length or req.content_length > 1024:
                return deny(environ,start_response,"体验请求大小无效",400)
            raw = req.get_data()
            try:
                body = json.loads(raw)
            except (UnicodeError,ValueError):
                body = None
            if not isinstance(body, dict) or body.get("role") not in ("student","teacher"):
                return deny(environ,start_response,"请选择学生或教师体验",400)
            environ["wsgi.input"] = io.BytesIO(raw)
            if not name:
                name = new_room(req.remote_addr)
            if not name:
                return deny(environ,start_response,"本次体验名额已满，请稍后再试或联系管理员清理过期体验",503)
        elif ordinary_login:
            name = None
        elif scope_cookie and not name and req.path.startswith("/api/") and req.path not in (
                "/api/auth/session","/api/auth/logout","/api/health","/api/courses","/api/classroom/status"):
            return deny(environ,start_response,"演示课堂已过期，请重新进入体验",401)
        def respond(status, headers, exc_info=None):
            if enter and status.startswith("2"):
                headers.append(("Set-Cookie",dump_cookie("geomind_room",signer.dumps(name),
                                max_age=ttl,secure=secure,httponly=True,samesite="Lax")))
            elif ordinary_login and scope_cookie and status.startswith("2"):
                headers.append(("Set-Cookie",dump_cookie("geomind_room","",max_age=0,
                                secure=secure,httponly=True,samesite="Lax")))
            return start_response(status,headers,exc_info)
        if not name:
            return main_handler(environ,respond)
        if req.method not in ("GET","HEAD","OPTIONS") and req.path not in (
                "/api/demo/start","/api/auth/logout","/api/ai","/api/teacher/course-students54","/api/teacher/students-delta"):
            used = 0
            for file in (rooms/name).glob("*.sqlite3*"):
                try:
                    used += file.stat().st_size
                except FileNotFoundError:
                    pass  # A completed SQLite checkpoint can release its WAL during a request.
            if used > int(os.getenv("DEMO_QUOTA_MIB","96")) * 1024 * 1024:
                return deny(environ,start_response,"该体验教室的作品存储额度已满，请先导出作品",507)
        return demo_app(name).wsgi_app(environ,respond)
    if os.getenv("TRUST_LOCAL_PROXY","false").lower() == "true":
        proxied = ProxyFix(dispatch, x_for=1, x_proto=1, x_host=0, x_port=0, x_prefix=0)
        def local_proxy(environ, start_response):
            if environ.get("REMOTE_ADDR") in ("127.0.0.1","::1"):
                return proxied(environ,start_response)
            return dispatch(environ,start_response)
        main.wsgi_app = local_proxy
    else:
        main.wsgi_app = dispatch
    return main


app = build_server()
