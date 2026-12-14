import json
import hashlib
import secrets
import time
from urllib.parse import urlsplit
from flask import jsonify, request, session


def install_browser_api(app, registry, db, setting, set_setting, student, teacher, issue_token, demo):
    with db() as conn:
        conn.executescript("""
          CREATE TABLE IF NOT EXISTS signed_sessions(id TEXT PRIMARY KEY, ends INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS login_failures(ip TEXT, stamp INTEGER NOT NULL);
          CREATE INDEX IF NOT EXISTS login_failures_time ON login_failures(stamp);
        """)

    def start_session():
        session.permanent = True
        session["sid"] = secrets.token_urlsafe(24)
        now = int(time.time())
        with db() as conn:
            conn.execute("DELETE FROM signed_sessions WHERE ends<?", (now,))
            conn.execute("INSERT INTO signed_sessions VALUES (?,?)", (session["sid"], now + 12*3600))

    logins = {"/api/auth/student-login", "/api/auth/teacher-login"}

    def guard():
        if not request.path.startswith("/api/"):
            return None
        origin = request.headers.get("Origin")
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            if request.headers.get("Sec-Fetch-Site") == "cross-site" or (origin and urlsplit(origin).netloc != request.host):
                return jsonify(error="请在本站提交"), 403
        if demo and request.path in {"/api/auth/register", "/api/teacher/delete-account33",
                                     "/api/teacher/reset-password", "/api/auth/change-password"}:
            return jsonify(error="演示角色仅管理本次模拟教学"), 403
        if request.path in logins:
            with db() as conn:
                failures = conn.execute("SELECT count(*) FROM login_failures WHERE ip=? AND stamp>?",
                                        (request.remote_addr, time.time()-60)).fetchone()[0]
            if failures >= 12:
                return jsonify(error="登录尝试较多，请稍后再试"), 429
        if (session.get("role") and request.path not in logins | {"/api/demo/start", "/api/auth/logout"}
                and not request.headers.get("X-GeoMind-Student-Token")):
            with db() as conn:
                valid = conn.execute("SELECT 1 FROM signed_sessions WHERE id=? AND ends>?",
                                     (session.get("sid",""), int(time.time()))).fetchone()
            if not valid:
                session.clear()
                return jsonify(error="登录已过期，请重新登录"), 401
        if session.get("role") == "student":
            selected = None
            segments = request.path.split("/")
            if len(segments) >= 3:
                prefix = segments[2]
                selected = {"lesson4":4, "lesson5":5, "lesson6r73":6, "lesson8":8,
                            "case002":2}.get(prefix)
                if prefix.startswith("lesson2-fix"):
                    selected = 2
                if prefix == "course-groups73" and len(segments) > 3:
                    selected = {"CASE001":1, "CASE002":2, "CASE003":3}.get(segments[3])
            if selected is not None:
                key = next(r["key"] for r in registry if r["id"] == selected)
                with db() as conn:
                    if not setting(conn, "courses", {}).get(key, False):
                        return jsonify(error="教师尚未开放本课时"), 403
        if request.path == "/api/lesson4/showcase" and not session.get("role"):
            return jsonify(error="请先登录"), 401
        return None

    app.before_request_funcs.setdefault(None, []).insert(1, guard)

    scope_id = hashlib.sha256(("cache/"+app.secret_key).encode()).hexdigest()[:24]

    @app.after_request
    def finish(response):
        if request.path in logins:
            if response.status_code == 200:
                start_session()
            elif response.status_code == 401:
                now = int(time.time())
                with db() as conn:
                    conn.execute("DELETE FROM login_failures WHERE stamp<?", (now-60,))
                    conn.execute("INSERT INTO login_failures VALUES(?,?)", (request.remote_addr, now))
        if request.path in logins | {"/api/demo/start","/api/auth/session"} and response.status_code == 200:
            payload = response.get_json(silent=True)
            if isinstance(payload, dict):
                payload.update(cache_scope=scope_id, demo=demo)
                if request.path == "/api/auth/session" and session.get("role") == "student":
                    payload["student_token"] = issue_token(session["username"],session["auth_version"])
                response.set_data(json.dumps(payload,ensure_ascii=False))
        if demo:
            response.headers["X-GeoMind-Data"] = "fictional-demo"
            attachment = response.headers.get("Content-Disposition", "")
            if "attachment;" in attachment:
                response.headers["Content-Disposition"] = attachment.replace('filename="', 'filename="DEMO-')
        return response

    @app.get("/api/courses")
    def catalogue():
        return jsonify(courses=registry)

    @app.get("/course-registry.js")
    def catalogue_script():
        return app.response_class("window.GeoMindCourseRegistry=Object.freeze(" + json.dumps(registry) + ");",
                                  mimetype="application/javascript", headers={"Cache-Control": "no-cache"})

    @app.post("/api/demo/start")
    def enter_demo():
        if not demo:
            return jsonify(error="演示入口未启用"), 403
        body = request.get_json(silent=True)
        role = body.get("role") if isinstance(body, dict) else ""
        if role not in ("student", "teacher"):
            return jsonify(error="请选择学生或教师体验"), 400
        session.clear()
        session["role"] = role
        start_session()
        if role == "teacher":
            return jsonify(ok=True, role=role, username="", demo=True)
        username = "demo_explorer"
        with db() as conn:
            row = conn.execute("SELECT auth_version,account_epoch33,state_json,revision FROM users JOIN student_states USING(username) WHERE username=?", (username,)).fetchone()
        session.update(username=username, auth_version=row["auth_version"], account_epoch33=row["account_epoch33"])
        return jsonify(ok=True, role=role, username=username, demo=True, revision=row["revision"],
                       account_epoch33=row["account_epoch33"], data=json.loads(row["state_json"]),
                       student_token=issue_token(username, row["auth_version"]))

    @app.errorhandler(ValueError)
    def invalid_request(error):
        return jsonify(error=str(error)), 400

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify(error="本次上传超过服务大小限制，请先保存本机作品"), 413
