"""R53: isolated lesson-four records, revision checks and authenticated map images.

Legacy student_states is never replaced or deleted. Dedicated records are the
authority once created; legacy reads are projected from them. All new SQLite
connections are explicitly closed, and acknowledgements follow COMMIT.
"""
import hashlib
import json
import sqlite3
import struct
import time
import copy
import zlib
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import wraps
from urllib.parse import urlsplit

from flask import Response, g, jsonify, request, session
from .course_archive import feedback
from .export_io import export_response
from itsdangerous import BadSignature, URLSafeTimedSerializer

COURSE = '专题二·第二课时'
MAX_RECORD = 6 * 1024 * 1024
MAX_IMAGE = 12 * 1024 * 1024
SLOTS = ('initial', 'lines')

def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), sort_keys=True, allow_nan=False)

def stamp():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')

def extract(state):
    return dict(agricultureLesson2=state.get('agricultureLesson2') or {},
                case004=(state.get('investigationCasesV43') or {}).get('004') or {},
                lessonAI=(state.get('lessonAI') or {}).get(COURSE) or {})

def project(state, payload):
    state['agricultureLesson2'] = payload['agricultureLesson2']
    state.setdefault('investigationCasesV43', {})['004'] = payload['case004']
    state.setdefault('lessonAI', {})[COURSE] = payload['lessonAI']

def drawings(payload):
    lesson = payload.get('agricultureLesson2') or {}
    return {'initial': (lesson.get('drawings') or {}).get('chinaInitial') or [],
            'lines': (lesson.get('fields') or {}).get('stage2Marks') or {}}

def hashes(payload):
    return {key: hashlib.sha256(dump(value).encode()).hexdigest() for key, value in drawings(payload).items()}

def install(app, legacy_db, db_path):
    if app.config.get('LESSON4_R53'):
        return
    app.config['LESSON4_R53'] = True

    @contextmanager
    def connection():
        conn = sqlite3.connect(str(db_path), timeout=3)
        conn.row_factory = sqlite3.Row
        conn.execute('PRAGMA foreign_keys=ON')
        conn.execute('PRAGMA busy_timeout=3000')
        try:
            yield conn
        finally:
            conn.close()

    with connection() as conn:
        conn.executescript('''
        CREATE TABLE IF NOT EXISTS lesson4_records53 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, payload_json TEXT NOT NULL, revision INTEGER NOT NULL,
          updated_at TEXT NOT NULL, summary_json TEXT NOT NULL,
          initial_hash TEXT NOT NULL, lines_hash TEXT NOT NULL, PRIMARY KEY(username,epoch));
        CREATE TABLE IF NOT EXISTS lesson4_receipts53 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, operation_id TEXT NOT NULL, digest TEXT NOT NULL,
          revision INTEGER NOT NULL, updated_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,operation_id));
        CREATE TABLE IF NOT EXISTS lesson4_history53 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, revision INTEGER NOT NULL, payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL, PRIMARY KEY(username,epoch,revision));
        CREATE TABLE IF NOT EXISTS lesson4_images53 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, slot TEXT NOT NULL, drawing_hash TEXT NOT NULL,
          revision INTEGER NOT NULL, image BLOB NOT NULL, updated_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,slot));
        ''')

    signer = URLSafeTimedSerializer(app.secret_key, salt='geomind-student-tab-v44')

    # The old tab_identity mutates the shared cookie. Use a request-local identity
    # for compatibility with old decorators, and suppress Set-Cookie on token calls.
    def scoped_identity53():
        if request.path in ('/api/demo/start', '/api/auth/teacher-login', '/api/auth/student-login'):
            return None
        token = request.headers.get('X-GeoMind-Student-Token', '')
        if not token:
            return None
        try:
            username, version = signer.loads(token, max_age=12 * 3600)
            with connection() as conn:
                row = conn.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (username,)).fetchone()
            if not row or row['disabled'] or row['auth_version'] != version:
                raise BadSignature('invalid account')
        except (BadSignature, ValueError, TypeError):
            return jsonify(error='登录已过期，请重新登录同一账号；本机待上传作业仍保留'), 401
        g.lesson4_token53 = True
        session.clear()
        session.update(role='student', username=username, auth_version=version,
                       account_epoch33=row['account_epoch33'])
        g.student_tab_username = username

    hooks = app.before_request_funcs.setdefault(None, [])
    hooks[:] = [scoped_identity53] + [fn for fn in hooks if fn.__name__ != 'tab_identity']
    original_save_session = app.session_interface.save_session

    def save_session53(application, value, response):
        if not getattr(g, 'lesson4_token53', False):
            original_save_session(application, value, response)
    app.session_interface.save_session = save_session53

    def student(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            origin = request.headers.get('Origin')
            if request.method != 'GET' and (request.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and urlsplit(origin).netloc != request.host)):
                return jsonify(error='请在本站页面提交作业'), 403
            if session.get('role') != 'student' or not session.get('username'):
                return jsonify(error='请登录学生账号；未上传作业保留在本机'), 401
            with connection() as conn:
                row = conn.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (session['username'],)).fetchone()
            if not row or row['disabled'] or row['auth_version'] != session.get('auth_version'):
                return jsonify(error='账号状态已变化，请重新登录'), 401
            g.lesson4_user53 = session['username']
            g.lesson4_epoch53 = row['account_epoch33']
            return fn(*args, **kwargs)
        return wrapped

    def teacher(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            if session.get('role') != 'teacher':
                return jsonify(error='请登录教师账号'), 403
            return fn(*args, **kwargs)
        return wrapped

    def load(conn, username, epoch):
        row = conn.execute('SELECT * FROM lesson4_records53 WHERE username=? AND epoch=?', (username, epoch)).fetchone()
        if row:
            return json.loads(row['payload_json']), row['revision'], row['updated_at']
        old = conn.execute('SELECT state_json,updated_at FROM student_states WHERE username=?', (username,)).fetchone()
        return (extract(json.loads(old['state_json'])), 0, old['updated_at']) if old else (extract({}), 0, '')

    def image_metadata(conn, username, epoch, payload=None, expected=None):
        expected = expected or hashes(payload)
        return {row['slot']: {'revision': row['revision'], 'drawing_hash': row['drawing_hash'],
                             'current': row['drawing_hash'] == expected.get(row['slot']), 'updated_at': row['updated_at']}
                for row in conn.execute('SELECT slot,revision,drawing_hash,updated_at FROM lesson4_images53 WHERE username=? AND epoch=?', (username, epoch))}

    def response_record(conn, username, epoch):
        payload, revision, when = load(conn, username, epoch)
        return dict(payload=payload, revision=revision, updated_at=when, epoch=epoch,
                    delta57=True, gzip57=True, drawing_hashes=hashes(payload), images=image_metadata(conn, username, epoch, payload))

    @app.get('/api/lesson4/health')
    def lesson4_health53():
        return jsonify(ok=True, version=53)

    @app.route('/api/lesson4/state', methods=['GET', 'PUT', 'PATCH'])
    @student
    def lesson4_state53():
        started = time.perf_counter()
        username, epoch = g.lesson4_user53, g.lesson4_epoch53
        if request.method == 'GET':
            with connection() as conn:
                return jsonify(**response_record(conn, username, epoch))
        if request.headers.get('Content-Encoding','').lower() == 'gzip':
            try:
                decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)
                decoded = decoder.decompress(request.get_data(), MAX_RECORD + 1024*1024 + 1)
                if len(decoded) > MAX_RECORD + 1024*1024 or decoder.unconsumed_tail:
                    return jsonify(error='本课记录过大，请先导出本机作业',code='record_too_large'), 413
                if not decoder.eof or decoder.unused_data:
                    return jsonify(error='压缩记录不完整，请重试'), 400
                body = json.loads(decoded)
            except (zlib.error, ValueError, UnicodeDecodeError):
                return jsonify(error='压缩记录格式错误，请重试'), 400
        else:
            body = request.get_json(silent=True)
        if not isinstance(body, dict):
            return jsonify(error='第四课时记录格式错误'), 400
        if body.get('epoch') != epoch:
            return jsonify(error='账号版本已变化，已保留本机记录，请导出后联系教师', code='epoch_changed'), 409
        operation, expected = body.get('operation_id'), body.get('base_revision')
        if not isinstance(operation, str) or not 8 <= len(operation) <= 100 or type(expected) is not int or expected < 0:
            return jsonify(error='保存版本信息缺失，请刷新补丁页面'), 400
        is_delta = request.method == 'PATCH'
        changes = body.get('changes')
        if is_delta and (not isinstance(changes, list) or len(changes) > 2000):
            return jsonify(error='增量保存格式错误'), 400
        try:
            # Digest the immutable delta envelope, not a later reconstructed record.
            delta_digest = 'd57:' + hashlib.sha256(dump(dict(changes=changes,base_revision=expected)).encode()).hexdigest() if is_delta else None
            with connection() as conn:
                conn.execute('BEGIN IMMEDIATE')
                receipt = conn.execute('SELECT * FROM lesson4_receipts53 WHERE username=? AND epoch=? AND operation_id=?', (username, epoch, operation)).fetchone()
                if is_delta and receipt:
                    if receipt['digest'] != delta_digest:
                        return jsonify(error='保存编号重复但内容不同', code='operation_mismatch'), 409
                    return jsonify(ok=True, revision=receipt['revision'], updated_at=receipt['updated_at'], operation_id=operation, duplicate=True, server_ms57=round((time.perf_counter()-started)*1000))
                prior, revision, _ = load(conn, username, epoch)
                if is_delta:
                    if expected != revision:
                        return jsonify(error='服务器有另一份更新，请先处理版本差异；两份内容均保留', code='revision_conflict', **response_record(conn, username, epoch)), 409
                    payload = copy.deepcopy(prior)
                    for change in changes:
                        if not isinstance(change, dict):
                            return jsonify(error='增量字段格式错误'), 400
                        path = change.get('path')
                        if not isinstance(path, list) or not 1 <= len(path) <= 24 or any(not isinstance(k, str) or k in ('__proto__','constructor','prototype') for k in path):
                            return jsonify(error='增量路径格式错误'), 400
                        if path[0] not in ('agricultureLesson2','case004','lessonAI'):
                            return jsonify(error='只能保存本课时数据'), 400
                        target = payload
                        for key in path[:-1]:
                            if not isinstance(target.get(key), dict):
                                return jsonify(error='增量路径与记录不匹配，请保留本机记录'), 400
                            target = target[key]
                        if change.get('remove') is True:
                            target.pop(path[-1], None)
                        elif 'value' in change:
                            target[path[-1]] = change['value']
                        else:
                            return jsonify(error='增量内容缺失'), 400
                else:
                    payload = body.get('payload')
                if not isinstance(payload, dict) or set(payload) != {'agricultureLesson2','case004','lessonAI'} or any(not isinstance(v, dict) for v in payload.values()):
                    return jsonify(error='第四课时记录字段格式错误'), 400
                lesson = payload['agricultureLesson2']
                if any(not isinstance(lesson.get(k, {}), dict) for k in ('fields','drawings','drafts','groupEvidence','groupDrafts')) or not isinstance(lesson.get('completed', []), list):
                    return jsonify(error='第四课时字段或绘图格式错误'), 400
                marks = drawings(payload)
                if not isinstance(marks['initial'], list) or not isinstance(marks['lines'], dict) or any(not isinstance(v, list) for v in marks['lines'].values()):
                    return jsonify(error='绘图坐标格式错误'), 400
                if not isinstance((lesson.get('fields') or {}).get('previousExtraLines54', {}), dict):
                    return jsonify(error='历史绘线格式错误'), 400
                for key, values in marks['lines'].items():
                    if len(values) > 1:
                        lesson['fields'].setdefault('previousExtraLines54', {})[key] = values
                        marks['lines'][key] = values[:1]
                for evidence in (lesson.get('groupEvidence') or {}).values():
                    if isinstance(evidence, dict) and isinstance(evidence.get('marks'), list):
                        evidence['marks'] = evidence['marks'][:1]
                raw = dump(payload)
                if len(raw.encode()) > MAX_RECORD:
                    return jsonify(error='本课记录超过6 MiB，请先导出本机作业并联系教师', code='record_too_large'), 413
                drawing_hashes = hashes(payload)
                digest = delta_digest if is_delta else hashlib.sha256(raw.encode()).hexdigest()
                if receipt:
                    if receipt['digest'] != digest:
                        return jsonify(error='保存编号重复但内容不同', code='operation_mismatch'), 409
                    return jsonify(ok=True, revision=receipt['revision'], updated_at=receipt['updated_at'], operation_id=operation, drawing_hashes=drawing_hashes, duplicate=True)
                if expected != revision:
                    return jsonify(error='服务器有另一份更新，请先处理版本差异；两份内容均保留', code='revision_conflict', **response_record(conn, username, epoch)), 409
                revision += 1
                when = stamp()
                summary = dict(completed=lesson.get('completed') or [], has_draft=bool((lesson.get('drafts') or {}).get('values')),
                               initial_items=len(marks['initial']), line_groups=sum(bool(x) for x in marks['lines'].values()))
                conn.execute('INSERT OR REPLACE INTO lesson4_records53 VALUES(?,?,?,?,?,?,?,?)',
                             (username, epoch, raw, revision, when, dump(summary), drawing_hashes['initial'], drawing_hashes['lines']))
                conn.execute('INSERT INTO lesson4_history53 VALUES(?,?,?,?,?)', (username, epoch, revision, raw, when))
                conn.execute('DELETE FROM lesson4_history53 WHERE username=? AND epoch=? AND revision<?', (username, epoch, revision-9))
                conn.execute('INSERT INTO lesson4_receipts53 VALUES(?,?,?,?,?,?)', (username, epoch, operation, digest, revision, when))
                conn.execute('UPDATE student_states SET revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE username=?', (username,))
                conn.commit()
            return jsonify(ok=True, revision=revision, operation_id=operation, updated_at=when, drawing_hashes=drawing_hashes, server_ms57=round((time.perf_counter()-started)*1000))
        except (ValueError, TypeError, AttributeError):
            return jsonify(error='作业内容格式错误，请保留本机作业'), 400
        except sqlite3.OperationalError:
            return jsonify(error='服务器正在处理其他保存，请稍后重试；本机内容保留'), 503

    @app.put('/api/lesson4/images/<slot>')
    @student
    def lesson4_image_upload53(slot):
        if slot not in SLOTS:
            return jsonify(error='未知图件'), 400
        raw = request.get_data(cache=False)
        if len(raw) > MAX_IMAGE:
            return jsonify(error='图片超过12 MiB，请下载作品图后重试'), 413
        if request.mimetype != 'image/png' or len(raw) < 33 or raw[:8] != b'\x89PNG\r\n\x1a\n' or raw[12:16] != b'IHDR':
            return jsonify(error='需要PNG作品图'), 400
        width, height = struct.unpack('>II', raw[16:24])
        if not (1 <= width <= 4096 and 1 <= height <= 4096):
            return jsonify(error='作品图尺寸无效'), 400
        from .uploads import complete_png
        if not complete_png(raw):
            return jsonify(error='PNG 文件不完整或校验失败，请重新导出作品图'), 400
        username, epoch = g.lesson4_user53, g.lesson4_epoch53
        try:
            with connection() as conn:
                conn.execute('BEGIN IMMEDIATE')
                payload, revision, _ = load(conn, username, epoch)
                expected = hashes(payload)[slot]
                if not revision or request.headers.get('X-Drawing-Hash') != expected or request.headers.get('X-Account-Epoch') != epoch:
                    return jsonify(error='笔画版本已变化，需按最新笔画重新生成图片', code='image_stale'), 409
                when = stamp()
                conn.execute('INSERT OR REPLACE INTO lesson4_images53 VALUES(?,?,?,?,?,?,?)', (username, epoch, slot, expected, revision, raw, when))
                conn.commit()
            return jsonify(ok=True, revision=revision, drawing_hash=expected, updated_at=when)
        except sqlite3.OperationalError:
            return jsonify(error='图片暂未上传，请重试；笔画不受影响'), 503

    @app.get('/api/lesson4/teacher/summary')
    @teacher
    def lesson4_summary53():
        with connection() as conn:
            rows = conn.execute('''SELECT u.username,u.account_epoch33,r.revision,r.updated_at,r.summary_json,r.initial_hash,r.lines_hash
                FROM users u LEFT JOIN lesson4_records53 r ON r.username=u.username AND r.epoch=u.account_epoch33
                WHERE u.disabled=0 ORDER BY u.username''').fetchall()
            output = []
            for row in rows:
                summary = json.loads(row['summary_json']) if row['summary_json'] else dict(completed=[],has_draft=False,initial_items=0,line_groups=0)
                if not row['revision']:
                    legacy = conn.execute("SELECT json_extract(state_json,'$.agricultureLesson2.completed'),json_array_length(state_json,'$.agricultureLesson2.drawings.chinaInitial'),json_extract(state_json,'$.agricultureLesson2.fields.stage2Marks') FROM student_states WHERE username=?",(row['username'],)).fetchone()
                    if legacy:
                        marks=json.loads(legacy[2] or '{}')
                        summary.update(completed=json.loads(legacy[0] or '[]'),initial_items=legacy[1] or 0,line_groups=sum(bool(marks.get(k)) for k in 'ABCD'))
                output.append(dict(username=row['username'], revision=row['revision'] or 0, updated_at=row['updated_at'] or '',
                    **summary, images={} if request.args.get('light')=='1' else image_metadata(conn, row['username'], row['account_epoch33'],
                         expected={'initial':row['initial_hash'],'lines':row['lines_hash']}) if row['revision'] else {}))
        return jsonify(students=output)

    @app.get('/api/lesson4/teacher/student/<username>')
    @teacher
    def lesson4_teacher_student53(username):
        with connection() as conn:
            conn.execute('BEGIN')
            row = conn.execute('SELECT account_epoch33 FROM users WHERE username=? AND disabled=0', (username,)).fetchone()
            if not row:
                return jsonify(error='学生不存在'), 404
            result = response_record(conn, username, row['account_epoch33'])
            result.update(username=username, feedback=feedback(conn, COURSE, username))
            if request.args.get('export') == '1':
                revisions = conn.execute(
                    'SELECT revision,payload_json,updated_at FROM lesson4_history53 '
                    'WHERE username=? AND epoch=? ORDER BY revision', (username, row['account_epoch33']))
                result['history'] = [dict(revision=r['revision'], payload=json.loads(r['payload_json']),
                                          updated_at=r['updated_at']) for r in revisions]
        return export_response(result) if 'history' in result else jsonify(result)

    @app.get('/api/lesson4/teacher/image/<username>/<slot>')
    @teacher
    def lesson4_teacher_image53(username, slot):
        with connection() as conn:
            row = conn.execute('''SELECT i.image FROM lesson4_images53 i JOIN users u
                ON i.username=u.username AND i.epoch=u.account_epoch33
                WHERE i.username=? AND i.slot=? AND u.disabled=0''', (username, slot)).fetchone()
        if not row:
            return jsonify(error='作品图片尚未上传，可先查看可编辑笔画'), 404
        response = Response(bytes(row['image']), mimetype='image/png')
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Content-Disposition'] = 'inline; filename="lesson4-' + slot + '.png"'
        return response

    @app.after_request
    def project_legacy53(response):
        # Old clients may still write their full account snapshot, but cannot
        # overwrite dedicated L4 records. Project canonical records into old reads.
        targets = {'/api/state', '/api/auth/student-login', '/api/teacher/students', '/api/teacher/students-delta'}
        if request.path not in targets or response.status_code != 200 or request.method == 'PUT':
            return response
        body = response.get_json(silent=True)
        if not isinstance(body, dict):
            return response
        pairs = []
        if request.path in {'/api/state', '/api/auth/student-login'} and isinstance(body.get('data'), dict):
            pairs.append((body.get('username') or session.get('username'), body['data']))
        else:
            for item in body.get('students', []):
                if isinstance(item, dict):
                    state = item.get('data', item)
                    if isinstance(state, dict):
                        pairs.append((item.get('username') or state.get('name'), state))
        with connection() as conn:
            for username, state in pairs:
                row = conn.execute('''SELECT r.payload_json FROM lesson4_records53 r JOIN users u
                    ON r.username=u.username AND r.epoch=u.account_epoch33 WHERE r.username=?''', (username,)).fetchone()
                if row:
                    project(state, json.loads(row['payload_json']))
                if request.path == '/api/auth/student-login':
                    epoch = body.get('account_epoch33', '')
                    if epoch:
                        body['lesson4_state55'] = response_record(conn, username, epoch)
        response.set_data(json.dumps(body, ensure_ascii=False, separators=(',', ':')))
        return response

    # Short SQLite congestion must be retryable, not a generic HTML error.
    @app.errorhandler(sqlite3.OperationalError)
    def busy53(error):
        app.logger.warning('SQLite request failure: %s', type(error).__name__)
        return jsonify(error='数据库暂时繁忙，请重试；未上传内容保留在本机'), 503

    from .lesson4_class54 import install as install54
    install54(app, connection, load, student, teacher)
