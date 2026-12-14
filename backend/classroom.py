import json
import os
import re
import secrets
import sqlite3
from contextlib import closing, contextmanager
from datetime import timedelta
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, request, send_file, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash


APP_ROOT = Path(__file__).resolve().parents[1]
from . import ai, extensions
from .policy import validate_state, validate_selection
from .sandbox import seed_demonstration


def create_classroom(directory, signing_key, registry, demo=False):
    """Bind every historical module to this classroom's database and signing key."""
    directory.mkdir(parents=True, mode=0o700, exist_ok=True)
    DB_PATH = directory / "geomind.sqlite3"
    app = Flask(__name__, static_folder=None)
    app.config["DEMO_CLASSROOM"] = demo
    app.secret_key = signing_key
    if len(app.secret_key) < 32:
        raise RuntimeError("SESSION_SECRET 未配置或长度不足")
    app.config.update(
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_REFRESH_EACH_REQUEST=False,
        SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE", "false").lower() == "true",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
        MAX_CONTENT_LENGTH=16 * 1024 * 1024,
    )


    @app.get("/")
    def index_page():
        """Nginx is the normal entry point; this is a safe fallback and test route."""
        return send_file(APP_ROOT / "frontend" / "index.html", max_age=0)


    @app.get("/assets/<path:name>")
    def static_asset(name):
        """Serve the shared terrain map at both historical course URLs."""
        if name == "lesson6-r75/jiangsu-hd.jpg":
            name = "lesson5-r63/jiangsu-hd.jpg"
        return send_from_directory(APP_ROOT / "frontend" / "assets", name, max_age=0)

    USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{4,20}$")
    COURSES = [item["key"] for item in registry]
    DEFAULT_GATES = {key: [True, False, False, False] for key in COURSES}
    DEFAULT_COURSES = {key: True for key in COURSES}
    @contextmanager
    def db():
        conn = sqlite3.connect(DB_PATH, timeout=8)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=8000")
        with closing(conn), conn:
            yield conn


    def init_db():
        with db() as conn:
            conn.executescript("""
            PRAGMA journal_mode=WAL;
            PRAGMA synchronous=NORMAL;
            CREATE TABLE IF NOT EXISTS users (
              username TEXT PRIMARY KEY, password_hash TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, disabled INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS student_states (
              username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
              state_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
              updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS classroom_members (
              session_id TEXT NOT NULL, username TEXT NOT NULL, nickname TEXT NOT NULL,
              group_code TEXT NOT NULL, join_order INTEGER NOT NULL, token TEXT NOT NULL UNIQUE,
              joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY(session_id, username)
            );
            CREATE TABLE IF NOT EXISTS classroom_messages (
              id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL, group_code TEXT NOT NULL,
              username TEXT NOT NULL, nickname TEXT NOT NULL, message TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """)
            defaults = {
                "classroom_session": secrets.token_hex(8),
                "gates": DEFAULT_GATES,
                "courses": DEFAULT_COURSES,
            }
            for key, value in defaults.items():
                conn.execute("INSERT OR IGNORE INTO settings(key,value_json) VALUES (?,?)", (key, json.dumps(value, ensure_ascii=False)))
            for name, definition in (("courses", DEFAULT_COURSES), ("gates", DEFAULT_GATES)):
                previous = setting(conn,name,{})
                effective = {key: previous.get(key,value) for key,value in definition.items()}
                if effective != previous:
                    set_setting(conn,name,effective)



    def setting(conn, key, fallback):
        row = conn.execute("SELECT value_json FROM settings WHERE key=?", (key,)).fetchone()
        if not row:
            return fallback
        try:
            return json.loads(row[0])
        except Exception:
            return fallback


    def set_setting(conn, key, value):
        conn.execute("INSERT INTO settings(key,value_json) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json", (key, json.dumps(value, ensure_ascii=False)))


    def student_required(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            if session.get("role") != "student" or not session.get("username"):
                return jsonify(error="请先登录学生账号"), 401
            return fn(*args, **kwargs)
        return wrapped


    def teacher_required(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            if session.get("role") != "teacher":
                return jsonify(error="请先登录教师后台"), 403
            return fn(*args, **kwargs)
        return wrapped


    def json_body():
        value = request.get_json(silent=True)
        return value if isinstance(value, dict) else {}


    @app.after_request
    def secure_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response


    @app.get("/api/health")
    def health():
        ok = False
        try:
            with db() as conn:
                ok = conn.execute("SELECT 1").fetchone()[0] == 1
        except Exception:
            pass
        return jsonify(
            status="ok" if ok else "error", database=ok, version="GeoMind-1.0",
            ai_provider="mock" if demo else os.getenv("AI_PROVIDER", "mock"),
            map_provider="local",
            ai_concurrency_per_worker=ai.CONCURRENCY,
        ), (200 if ok else 503)


    @app.post("/api/auth/register")
    def register():
        if os.environ.get("REGISTRATION_OPEN", "false").lower() != "true":
            return jsonify(error="注册已关闭，请联系教师"), 403
        body = json_body()
        username = str(body.get("username", "")).strip()
        password = str(body.get("password", ""))
        if not USERNAME_RE.fullmatch(username):
            return jsonify(error="账号须为4—20位字母、数字或下划线"), 400
        if not 6 <= len(password) <= 128:
            return jsonify(error="密码须为6—128位"), 400
        required_code = os.environ.get("STUDENT_JOIN_CODE", "").strip()
        if not required_code or not secrets.compare_digest(str(body.get("join_code", "")).encode(), required_code.encode()):
            return jsonify(error="课堂邀请码不正确", join_code_required=True), 403
        state = body.get("initial_state")
        if not isinstance(state, dict):
            state = {"name": username, "fields": {}, "completed": [], "logs": [], "aiHistory": [], "xp": 0, "chatCount": 0}
        validate_state(state, registry)
        state["name"] = username
        raw = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
        if len(raw.encode()) > 7*1024*1024:
            return jsonify(error="初始档案超过容量限制"),413
        try:
            with db() as conn:
                conn.execute("INSERT INTO users(username,password_hash,auth_version,account_epoch33) VALUES (?,?,?,?)", (username, generate_password_hash(password), secrets.randbits(52)+1, secrets.token_hex(16)))
                conn.execute("INSERT INTO student_states(username,state_json) VALUES (?,?)", (username, raw))
        except sqlite3.IntegrityError:
            return jsonify(error="该账号已注册，请直接登录"), 409
        return jsonify(ok=True), 201


    @app.post("/api/auth/student-login")
    def student_login():
        body = json_body(); username = str(body.get("username", "")).strip(); password = str(body.get("password", ""))
        with db() as conn:
            row = conn.execute("SELECT password_hash,disabled,auth_version,account_epoch33 FROM users WHERE username=?", (username,)).fetchone()
            if not row or row["disabled"] or not check_password_hash(row["password_hash"], password):
                return jsonify(error="账号不存在或密码错误"), 401
            state = conn.execute("SELECT state_json,revision FROM student_states WHERE username=?", (username,)).fetchone()
        session.clear(); session.permanent = True; session.update(role="student", username=username, auth_version=row["auth_version"], account_epoch33=row["account_epoch33"])
        return jsonify(ok=True, username=username, account_epoch33=row["account_epoch33"], data=json.loads(state["state_json"]), revision=state["revision"])


    @app.post("/api/auth/teacher-login")
    def teacher_login():
        password = str(json_body().get("password", ""))
        expected = os.environ.get("TEACHER_PASSWORD", "")
        if not expected or not secrets.compare_digest(password.encode(), expected.encode()):
            return jsonify(error="后台密码错误"), 401
        session.clear(); session.permanent = True; session["role"] = "teacher"
        return jsonify(ok=True)


    @app.post("/api/auth/logout")
    def logout():
        with db() as conn:
            conn.execute("DELETE FROM signed_sessions WHERE id=?", (session.get("sid", ""),))
            if session.get("role") == "student":
                conn.execute("UPDATE users SET auth_version=auth_version+1 WHERE username=? AND auth_version=?",
                             (session.get("username"), session.get("auth_version")))
        session.clear()
        return jsonify(ok=True)


    @app.get("/api/auth/session")
    def auth_session():
        return jsonify(demo=demo, role=session.get("role", ""), username=session.get("username", ""), account_epoch33=session.get("account_epoch33", ""))


    @app.get("/api/state")
    @student_required
    def get_state():
        with db() as conn:
            row = conn.execute("SELECT state_json,revision,updated_at FROM student_states WHERE username=?", (session["username"],)).fetchone()
        if not row:
            return jsonify(error="没有找到学生记录"), 404
        return jsonify(data=json.loads(row["state_json"]), revision=row["revision"], updated_at=row["updated_at"])


    @app.put("/api/state")
    @student_required
    def put_state():
        body = json_body()
        state = body.get("data")
        if not isinstance(state, dict):
            return jsonify(error="学习记录格式不正确"), 400
        username = session["username"]
        validate_state(state, registry)
        state["name"] = username
        raw = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
        if len(raw.encode("utf-8")) > 7 * 1024 * 1024:
            return jsonify(error="个人记录超过7MB，请联系教师导出并清理异常数据"), 413
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            prior = conn.execute("SELECT state_json,revision FROM student_states WHERE username=?", (username,)).fetchone()
            if prior:
                old_lesson = json.loads(prior["state_json"]).get("topic1Lesson2", {})
                old_signed = old_lesson.get("signedReviewReport") or {}
                stamp = str(old_signed.get("signedAt", ""))
                fresh = state.setdefault("topic1Lesson2", {})
                fresh_stamp = str((fresh.get("signedReviewReport") or {}).get("signedAt", ""))
                if stamp and fresh_stamp < stamp and str(state.get("updatedAt", "")) <= stamp:
                    fresh.update(reviewReport=old_signed, signedReviewReport=old_signed,
                                 archiveCompleted=True, archivedAt=stamp)
                    fresh.setdefault("fields", {})["t1l2SubmittedAt"] = stamp
                    completed = fresh.setdefault("completed", [])
                    if "conclusion" not in completed: completed.append("conclusion")
                    state["updatedAt"] = stamp
                    raw = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
            if prior is None:
                return jsonify(error="档案不存在"), 404
            if prior["state_json"] == raw or json.loads(prior["state_json"]) == state:
                return jsonify(ok=True, revision=prior["revision"], duplicate=True)
            expected = body.get("expected_revision")
            if expected is not None and (type(expected) is not int or expected != prior["revision"]):
                return jsonify(error="档案版本已更新，请先重新读取；本机草稿可导出",
                               code="revision_conflict", revision=prior["revision"]), 409
            conn.execute("UPDATE student_states SET state_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE username=?", (raw, username))
            revision = conn.execute("SELECT revision FROM student_states WHERE username=?", (username,)).fetchone()[0]
        return jsonify(ok=True, revision=revision)


    @app.post("/api/state-beacon")
    @student_required
    def state_beacon():
        return put_state()


    @app.get("/api/teacher/students")
    @teacher_required
    def teacher_students():
        with db() as conn:
            rows = conn.execute("SELECT u.username,s.state_json,s.revision,s.updated_at FROM users u JOIN student_states s USING(username) WHERE u.disabled=0 ORDER BY s.updated_at DESC").fetchall()
        return jsonify(students=[{"username": r["username"], "data": json.loads(r["state_json"]), "revision": r["revision"], "updated_at": r["updated_at"]} for r in rows])


    def public_status():
        with db() as conn:
            return {
                "mode": "classroom", "session": setting(conn, "classroom_session", ""), "groupSize": 4,
                "canManage": session.get("role") == "teacher", "gates": setting(conn, "gates", DEFAULT_GATES),
                "courses": setting(conn, "courses", DEFAULT_COURSES),
            }


    @app.get("/api/classroom/status")
    def classroom_status():
        return jsonify(public_status())


    @app.post("/api/classroom/join")
    @student_required
    def classroom_join():
        body = json_body(); active = public_status()["session"]; username = session["username"]
        if body.get("session") and body["session"] != active:
            return jsonify(error="课堂轮次已更新，请刷新后重新加入"), 409
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            old = conn.execute("SELECT * FROM classroom_members WHERE session_id=? AND username=?", (active, username)).fetchone()
            if not old:
                count = conn.execute("SELECT COUNT(*) FROM classroom_members WHERE session_id=?", (active,)).fetchone()[0]
                order = count + 1; code = str((order - 1) // 4 + 1).zfill(2); token = secrets.token_urlsafe(24)
                conn.execute("INSERT INTO classroom_members(session_id,username,nickname,group_code,join_order,token) VALUES (?,?,?,?,?,?)", (active, username, username, code, order, token))
                old = conn.execute("SELECT * FROM classroom_members WHERE session_id=? AND username=?", (active, username)).fetchone()
            return jsonify(**room_payload(conn, old))


    def member_by_token(conn, token):
        return conn.execute("SELECT * FROM classroom_members WHERE token=?", (token,)).fetchone()


    def room_payload(conn, member):
        members = conn.execute("SELECT username,nickname,join_order FROM classroom_members WHERE session_id=? AND group_code=? ORDER BY join_order", (member["session_id"], member["group_code"])).fetchall()
        messages = conn.execute("SELECT username,nickname,message,created_at FROM classroom_messages WHERE session_id=? AND group_code=? ORDER BY id DESC LIMIT 150", (member["session_id"], member["group_code"])).fetchall()[::-1]
        return {
            "user": member["username"], "nickname": member["nickname"], "code": member["group_code"],
            "order": member["join_order"], "session": member["session_id"], "token": member["token"],
            "members": [{"user": x["username"], "name": x["nickname"], "order": x["join_order"]} for x in members],
            "messages": [{"user": x["username"], "name": x["nickname"], "text": x["message"], "time": x["created_at"] + "Z"} for x in messages],
        }


    @app.get("/api/classroom/room")
    @student_required
    def classroom_room():
        with db() as conn:
            member = member_by_token(conn, request.args.get("token", ""))
            if not member or member["username"] != session["username"] or member["session_id"] != setting(conn, "classroom_session", ""):
                return jsonify(error="小组身份已失效，请重新加入"), 403
            return jsonify(**room_payload(conn, member))


    @app.post("/api/classroom/message")
    @student_required
    def classroom_message():
        body = json_body(); text = str(body.get("text", "")).strip()
        if not 2 <= len(text) <= 2000:
            return jsonify(error="发言须为2—2000字"), 400
        with db() as conn:
            member = member_by_token(conn, str(body.get("token", "")))
            if not member or member["username"] != session["username"] or member["session_id"] != setting(conn, "classroom_session", ""):
                return jsonify(error="小组身份已失效，请重新加入"), 403
            conn.execute("INSERT INTO classroom_messages(session_id,group_code,username,nickname,message) VALUES (?,?,?,?,?)", (member["session_id"], member["group_code"], member["username"], member["nickname"], text))
            return jsonify(**room_payload(conn, member))


    @app.post("/api/classroom/gates")
    @teacher_required
    def classroom_gates():
        body = json_body(); gates = body.get("gates")
        if not isinstance(gates, dict): return jsonify(error="案卷状态格式错误"), 400
        validate_selection(gates, COURSES, stages=True)
        clean = {k: [bool(x) for x in v[:4]] for k, v in gates.items() if k in COURSES and isinstance(v, list)}
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if body.get("session") and body["session"] != setting(conn, "classroom_session", ""): return jsonify(error="课堂轮次已更新"), 409
            merged = setting(conn, "gates", DEFAULT_GATES); merged.update(clean); set_setting(conn, "gates", merged)
        return jsonify(**public_status())


    @app.post("/api/classroom/courses")
    @teacher_required
    def classroom_courses():
        changes = json_body().get("courses")
        if not isinstance(changes, dict): return jsonify(error="课程状态格式错误"), 400
        validate_selection(changes, COURSES, stages=False)
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            merged = setting(conn, "courses", DEFAULT_COURSES); merged.update({k: bool(v) for k, v in changes.items() if k in COURSES}); set_setting(conn, "courses", merged)
        return jsonify(**public_status())


    @app.post("/api/classroom/new-session")
    @teacher_required
    def classroom_new_session():
        with db() as conn:
            set_setting(conn, "classroom_session", secrets.token_hex(8)); set_setting(conn, "gates", DEFAULT_GATES)
        return jsonify(**public_status())


    init_db()
    from .upgrade32 import install as install_upgrade32
    from .lesson2_auth44 import install as install_student_tab44
    issue_student_tab44 = install_student_tab44(app, db)
    install_upgrade32(app, db, student_required, teacher_required)
    from .lesson2_fix35 import install as install_lesson2_fix35
    install_lesson2_fix35(app, db, student_required)
    from .lesson2_fix36 import install as install_lesson2_fix36
    install_lesson2_fix36(app, db, student_required, teacher_required)
    from .teacher_perf49 import install as install_teacher_perf49
    install_teacher_perf49(app, db, teacher_required)
    from .lesson4_sync53 import install as install_lesson4_sync53
    install_lesson4_sync53(app, db, DB_PATH)
    from .lesson5_r60 import install as install_lesson5_r60
    install_lesson5_r60(app, db, DB_PATH)
    from .lesson8_r67 import install as install_lesson8_r67
    install_lesson8_r67(app, db, DB_PATH)
    from .course_groups73 import install as install_course_groups73
    install_course_groups73(app, db, student_required, teacher_required)
    from .lesson6_r73 import install as install_lesson6_r73
    install_lesson6_r73(app, db, DB_PATH)
    from .lesson8_export75 import install as install_lesson8_export75
    install_lesson8_export75(app, db, DB_PATH)
    from .course_export76 import install as install_course_export76
    install_course_export76(app, db, DB_PATH)
    from .course_export77 import install as install_course_export77
    install_course_export77(app, db, DB_PATH)

    from .web import install_browser_api
    install_browser_api(app, registry, db, setting, set_setting, student_required, teacher_required,
                        issue_student_tab44, demo)
    ai.install(app, db, setting, registry, student_required, teacher_required, demo)
    extensions.install(app, db, registry, student_required, teacher_required)
    if demo:
        seed_demonstration(db, COURSES)
    return app
