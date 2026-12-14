"""Account assistance and post-case feedback. Existing answer storage is untouched."""
import json
import secrets
from urllib.parse import urlsplit
from flask import jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

COURSES = [f'专题{n}·第{k}课时' for n in '一二三四' for k in '一二']

def closed(state, course):
    i = COURSES.index(course)
    if i == 0:
        return 4 in state.get('completed', []) and bool(state.get('fields', {}).get('tsbFinalReport'))
    if i == 1:
        d = state.get('topic1Lesson2', {})
        return bool(d.get('archiveCompleted') and (d.get('signedReviewReport') or d.get('reviewReport')))
    return bool(state.get('investigationCasesV43', {}).get(f'{i+1:03}', {}).get('report'))

def install(app, db, student_required, teacher_required):
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        if 'auth_version' not in [r['name'] for r in conn.execute('PRAGMA table_info(users)')]:
            conn.execute('ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0')
        if 'account_epoch33' not in [r['name'] for r in conn.execute('PRAGMA table_info(users)')]:
            conn.execute("ALTER TABLE users ADD COLUMN account_epoch33 TEXT NOT NULL DEFAULT ''")
        conn.commit()
        conn.executescript('''
            CREATE TABLE IF NOT EXISTS lesson_feedback32 (
              username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
              course TEXT NOT NULL, message TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY(username,course));
            CREATE TABLE IF NOT EXISTS password_audit32 (
              id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL,
              action TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        ''')

    @app.before_request
    def account_version32():
        if request.path in ('/api/demo/start', '/api/auth/teacher-login', '/api/auth/student-login', '/api/auth/logout'):
            return None
        if request.path.startswith('/api/') and session.get('role') == 'student':
            with db() as conn:
                row = conn.execute('SELECT disabled,auth_version FROM users WHERE username=?', (session.get('username'),)).fetchone()
            if not row or row['disabled'] or row['auth_version'] != session.get('auth_version', 0):
                session.clear()
                return jsonify(error='密码或账号状态已更新，请使用新密码重新登录。'), 401

    def body():
        # New write endpoints accept same-origin JSON only; the existing site uses cookie sessions.
        origin = request.headers.get('Origin')
        if request.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and urlsplit(origin).netloc != request.host):
            return None, (jsonify(error='请在本站页面操作。'), 403)
        value = request.get_json(silent=True)
        if not request.is_json or not isinstance(value, dict):
            return None, (jsonify(error='提交格式不正确，请刷新页面后重试。'), 400)
        return value, None

    def valid_password(value):
        return isinstance(value, str) and 6 <= len(value) <= 128

    @app.post('/api/auth/change-password')
    @student_required
    def change_password32():
        b, error = body()
        if error: return error
        username = session['username']
        if b.get('username') != username:
            return jsonify(error='请输入当前登录的学生账号。'), 403
        old, new = b.get('old_password'), b.get('new_password')
        if not isinstance(old, str) or not 1 <= len(old) <= 128 or not valid_password(new):
            return jsonify(error='请填写原密码；新密码须为6至128个字符。'), 400
        if old == new:
            return jsonify(error='新密码不能与原密码相同。'), 400
        with db() as conn:
            row = conn.execute('SELECT password_hash,auth_version FROM users WHERE username=?', (username,)).fetchone()
            if not row or not check_password_hash(row['password_hash'], old):
                return jsonify(error='账号或原密码不正确。'), 400
            changed = conn.execute('UPDATE users SET password_hash=?,auth_version=auth_version+1 WHERE username=? AND auth_version=?',
                                   (generate_password_hash(new), username, row['auth_version'])).rowcount
            if changed != 1:
                return jsonify(error='密码刚刚发生变化，请重新登录后操作。'), 409
            conn.execute('INSERT INTO password_audit32(username,action) VALUES (?,?)', (username, '学生自主修改'))
        session['auth_version'] = row['auth_version'] + 1
        return jsonify(ok=True, message='密码已修改，其他设备需使用新密码登录。')

    @app.post('/api/teacher/reset-password')
    @teacher_required
    def reset_password32():
        b, error = body()
        if error: return error
        username, new = b.get('username'), b.get('new_password')
        if not isinstance(username, str) or not valid_password(new):
            return jsonify(error='请选择学生账号；新密码须为6至128个字符。'), 400
        with db() as conn:
            changed = conn.execute('UPDATE users SET password_hash=?,auth_version=auth_version+1 WHERE username=? AND disabled=0',
                                   (generate_password_hash(new), username)).rowcount
            if changed != 1:
                return jsonify(error='未找到可用的学生账号。'), 404
            conn.execute('INSERT INTO password_audit32(username,action) VALUES (?,?)', (username, '教师协助重置'))
        return jsonify(ok=True, message='密码已重置，请将新密码告知学生。学生须重新登录。')

    @app.get('/api/lesson-feedback')
    @student_required
    def feedback_get32():
        course = request.args.get('course')
        if course not in COURSES: return jsonify(error='请选择有效课时。'), 400
        with db() as conn:
            row = conn.execute('SELECT message,updated_at FROM lesson_feedback32 WHERE username=? AND course=?', (session['username'], course)).fetchone()
        return jsonify(feedback=dict(row) if row else None)

    @app.post('/api/lesson-feedback')
    @student_required
    def feedback_save32():
        b, error = body()
        if error: return error
        course, message = b.get('course'), b.get('message')
        if course not in COURSES or not isinstance(message, str) or not 2 <= len(message.strip()) <= 2000:
            return jsonify(error='请选择有效课时，留言请写2至2000个字。'), 400
        username = session['username']
        with db() as conn:
            row = conn.execute('SELECT state_json FROM student_states WHERE username=?', (username,)).fetchone()
            if not row or not closed(json.loads(row['state_json']), course):
                return jsonify(error='结案记录尚未同步，请先签发本课案卷，稍候再提交留言。'), 409
            conn.execute('''INSERT INTO lesson_feedback32(username,course,message) VALUES (?,?,?)
                ON CONFLICT(username,course) DO UPDATE SET message=excluded.message,updated_at=CURRENT_TIMESTAMP''', (username, course, message.strip()))
        return jsonify(ok=True, message='已送达教师。谢谢你帮助我们把下一次调查做得更好。')

    @app.get('/api/teacher/lesson-feedback')
    @teacher_required
    def feedback_teacher32():
        course = request.args.get('course')
        if course not in COURSES: return jsonify(error='请选择有效课时。'), 400
        try: page = max(0, min(int(request.args.get('page', 0)), 100000))
        except ValueError: return jsonify(error='页码不正确。'), 400
        with db() as conn:
            rows = conn.execute('SELECT username,course,message,created_at,updated_at FROM lesson_feedback32 WHERE course=? ORDER BY updated_at DESC,username LIMIT 100 OFFSET ?', (course, page * 100)).fetchall()
            total = conn.execute('SELECT count(*) FROM lesson_feedback32 WHERE course=?', (course,)).fetchone()[0]
        return jsonify(feedback=[dict(r) for r in rows], total=total, page=page)

    @app.get('/api/upgrade32/health')
    def health32():
        return jsonify(ok=True, version='32.0.0')

    @app.get('/api/fix33/health')
    def health33():
        with db() as conn:
            conn.execute('SELECT account_epoch33 FROM users LIMIT 1').fetchone()
        return jsonify(ok=True, version='33.0.0')

    @app.get('/api/teacher/accounts33')
    @teacher_required
    def accounts33():
        with db() as conn:
            rows = conn.execute('SELECT username,created_at,disabled,account_epoch33 FROM users ORDER BY username').fetchall()
        return jsonify(accounts=[dict(r) for r in rows])

    @app.post('/api/teacher/delete-account33')
    @teacher_required
    def delete_account33():
        b, error = body()
        if error: return error
        username = b.get('username')
        if not isinstance(username, str) or not username or b.get('confirm_username') != username:
            return jsonify(error='请再次输入要删除的完整学生账号。'), 400
        with db() as conn:
            conn.execute('BEGIN IMMEDIATE')
            row = conn.execute('SELECT account_epoch33 FROM users WHERE username=?', (username,)).fetchone()
            if not row: return jsonify(error='该账号已不存在，请刷新列表。'), 404
            if not isinstance(b.get('account_epoch33'), str) or b['account_epoch33'] != row['account_epoch33']:
                return jsonify(error='账号已重新注册，请刷新列表后重新确认。'), 409
            # Group tables have no foreign keys; remove only the selected student's rows.
            conn.execute('DELETE FROM classroom_messages WHERE username=?', (username,))
            conn.execute('DELETE FROM classroom_members WHERE username=?', (username,))
            conn.execute('DELETE FROM lesson_feedback32 WHERE username=?', (username,))
            conn.execute('DELETE FROM student_states WHERE username=?', (username,))
            conn.execute('DELETE FROM users WHERE username=?', (username,))
            conn.execute('INSERT INTO password_audit32(username,action) VALUES (?,?)', (username, '教师删除学生账号'))
        return jsonify(ok=True, message='账号及通用档案已删除，原登录已失效。专题独立归档仍按课时保留。')
