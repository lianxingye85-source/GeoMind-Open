"""An explicit registry opt-in adds a four-stage course without editing legacy lessons."""
import json
from flask import abort, jsonify, request, send_file, session
from .policy import ROOT


def install(app, db, registry, student_required, teacher_required):
    rows = {r["code"]: r for r in registry if r.get("extension") is True}
    with db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS extension_work(
          course TEXT NOT NULL, username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          value TEXT NOT NULL, revision INTEGER NOT NULL, PRIMARY KEY(course,username))""")

    def registered(code):
        if code not in rows:
            abort(404)
        return rows[code]

    @app.get("/extensions/<code>")
    def extension_page(code):
        registered(code)
        if not session.get("role"):
            abort(401)
        return send_file(ROOT / "course-template/student.html", max_age=0)

    @app.route("/api/extensions/<code>/state", methods=["GET", "PUT"])
    @student_required
    def extension_state(code):
        course = registered(code)
        user = session["username"]
        with db() as conn:
            if request.method == "PUT":
                conn.execute("BEGIN IMMEDIATE")
            def setting(key):
                row = conn.execute("SELECT value_json FROM settings WHERE key=?", (key,)).fetchone()
                return json.loads(row[0]).get(course["key"])
            if not setting("courses"):
                return jsonify(error="课时尚未开放"), 403
            gates = setting("gates") or [False] * 4
            row = conn.execute("SELECT value,revision FROM extension_work WHERE course=? AND username=?",
                               (code,user)).fetchone()
            current = json.loads(row["value"]) if row else {}
            revision = row["revision"] if row else 0
            if request.method == "GET":
                return jsonify(value=current, revision=revision, gates=gates)
            body = request.get_json(silent=True)
            if not isinstance(body, dict) or not isinstance(body.get("value"), dict):
                return jsonify(error="课时作品须为 JSON 对象"), 400
            stage = body.get("stage")
            if type(stage) is not int or not 1 <= stage <= 4:
                return jsonify(error="请选择课时环节"), 400
            if not gates[stage-1]:
                return jsonify(error="教师尚未开放本环节"), 403
            value = body["value"]
            answers = value.get("answers")
            if set(value) != {"answers"} or not isinstance(answers,dict) or any(
                    key not in ("1","2","3","4") or not isinstance(text,str) or len(text)>5000
                    for key,text in answers.items()):
                return jsonify(error="请按四个环节分别提交答案，每项最多5000字"),400
            stage_key = str(stage)
            if not answers.get(stage_key,"").strip():
                return jsonify(error="请先完成本环节的答案"),400
            others = lambda entries: {k:v for k,v in entries.items() if k != stage_key}
            if others(answers) != others(current.get("answers",{})):
                return jsonify(error="本次提交仅能更新当前环节，请重新读取其他环节的版本"),409
            raw = json.dumps(value, ensure_ascii=False, allow_nan=False)
            if len(raw.encode()) > 256*1024:
                return jsonify(error="请按环节拆分作品"), 413
            if current == value:
                return jsonify(ok=True, revision=revision)
            if type(body.get("expected_revision")) is not int or body["expected_revision"] != revision:
                return jsonify(error="作品版本已变化", revision=revision), 409
            conn.execute("INSERT INTO extension_work VALUES(?,?,?,?) ON CONFLICT(course,username) DO UPDATE SET value=excluded.value,revision=excluded.revision",
                         (code,user,raw,revision+1))
        return jsonify(ok=True,revision=revision+1)

    @app.get("/api/extensions/<code>/export")
    @teacher_required
    def extension_export(code):
        registered(code)
        with db() as conn:
            items = conn.execute("SELECT username,value,revision FROM extension_work WHERE course=? ORDER BY username", (code,)).fetchall()
        return jsonify(course=code, students=[dict(username=i["username"],value=json.loads(i["value"]),revision=i["revision"]) for i in items])
