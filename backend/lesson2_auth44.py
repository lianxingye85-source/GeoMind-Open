"""Small tab scoped student credential and atomic CASE002 signature."""
import json
from functools import wraps

from flask import g, jsonify, request, session
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer


def install(app, db):
    signer = URLSafeTimedSerializer(app.secret_key, salt='geomind-student-tab-v44')

    @app.before_request
    def tab_identity():
        token = request.headers.get('X-GeoMind-Student-Token', '')
        if not token:
            return None
        try:
            username, version = signer.loads(token, max_age=12 * 3600)
            with db() as conn:
                row = conn.execute('SELECT disabled,auth_version FROM users WHERE username=?', (username,)).fetchone()
            if not row or row['disabled'] or row['auth_version'] != version:
                raise BadSignature('account changed')
        except (ValueError, TypeError, BadSignature, SignatureExpired):
            return jsonify(error='学生登录已过期，请重新登录；本页内容不会被清除'), 401
        # The existing student routes and CASE002 modules read flask.session.
        # Resolve the signed tab credential before any of their before_request hooks.
        if session.get('role') != 'student' or session.get('username') != username:
            session.clear()
            session.permanent = True
            session.update(role='student', username=username, auth_version=version)
        g.student_tab_username = username

    @app.after_request
    def tab_header(response):
        if request.path == '/api/auth/student-login' and response.status_code == 200:
            body = response.get_json(silent=True)
            username = body.get('username') if isinstance(body, dict) else None
            if username:
                with db() as conn:
                    row = conn.execute('SELECT disabled,auth_version FROM users WHERE username=?', (username,)).fetchone()
                if row and not row['disabled']:
                    body['student_token'] = signer.dumps([username, row['auth_version']])
                    response.set_data(json.dumps(body, ensure_ascii=False, separators=(',', ':')))
        if request.headers.get('X-GeoMind-Student-Token'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    @app.post('/api/case002/sign')
    def sign_case002():
        if session.get('role') != 'student' or not session.get('username'):
            return jsonify(error='请先登录学生账号'), 401
        body = request.get_json(silent=True)
        report = body.get('report') if isinstance(body, dict) else None
        if not isinstance(report, dict) or len(json.dumps(report, ensure_ascii=False).encode()) > 65536:
            return jsonify(error='复核意见格式错误或过长'), 400
        if report.get('caseId') != 'CASE 002' or any(len(str(report.get(k, '')).strip()) < 6 for k in ('national', 'internal')):
            return jsonify(error='请补全全国格局和两侧内部变化'), 400
        username = session['username']
        with db() as conn:
            conn.execute('BEGIN IMMEDIATE')
            row = conn.execute('SELECT state_json FROM student_states WHERE username=?', (username,)).fetchone()
            if not row:
                return jsonify(error='未找到学生档案'), 404
            state = json.loads(row['state_json'])
            lesson = state.setdefault('topic1Lesson2', {})
            stamp = report.get('signedAt')
            if not isinstance(stamp, str) or len(stamp) > 40:
                return jsonify(error='签发时间无效'), 400
            old = lesson.get('signedReviewReport') or {}
            if old != report and (not old or str(old.get('signedAt', '')) <= stamp):
                lesson.update(reviewReport=report, signedReviewReport=report, archiveCompleted=True, archivedAt=stamp)
                lesson.setdefault('fields', {})['t1l2SubmittedAt'] = stamp
                completed = lesson.setdefault('completed', [])
                if 'conclusion' not in completed:
                    completed.append('conclusion')
                state['updatedAt'] = stamp
                raw = json.dumps(state, ensure_ascii=False, separators=(',', ':'))
                if len(raw.encode()) > 7 * 1024 * 1024:
                    return jsonify(error='服务器档案已超过容量上限，请联系教师'), 413
                conn.execute('UPDATE student_states SET state_json=?, revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE username=?', (raw, username))
        return jsonify(ok=True, signedAt=stamp)

    return lambda username, version: signer.dumps([username, version])
