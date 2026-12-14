"""Lesson 8: small versioned records, anonymous rooms, legacy read projection.
No old state JSON is rewritten; every acknowledged revision is in history.
"""
import hashlib
import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path
from urllib.parse import urlsplit

from flask import Blueprint, g, jsonify, request, session
from itsdangerous import BadSignature, URLSafeTimedSerializer

COURSE = '专题四·第二课时'
STEPS = ('framework', 'diagnosis', 'comparison', 'final')
STRAITS = ('taiwan', 'miyako', 'luzon')
MAX_BODY = 256 * 1024


def packed(v):
    return json.dumps(v, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


def now():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def extract(state):
    return {'lesson': (state.get('defense') or {}).get('l2') or {},
            'case': (state.get('investigationCasesV43') or {}).get('008') or {}}


def project(state, value):
    if not isinstance(state.get('defense'), dict):
        state['defense'] = {}
    if not isinstance(state.get('investigationCasesV43'), dict):
        state['investigationCasesV43'] = {}
    state['defense']['l2'] = value['lesson']
    state['investigationCasesV43']['008'] = value['case']


def card_value(value):
    if not isinstance(value, dict) or value.get('strait') not in STRAITS:
        raise ValueError('请选择海峡并填写诊断卡')
    out = {'strait': value['strait']}
    for k in ('connect', 'nature', 'detour', 'network', 'keyNode'):
        v = value.get(k, '')
        if not isinstance(v, str) or len(v) > 4000:
            raise ValueError('诊断卡内容格式错误')
        out[k] = v.strip()
    ev = value.get('evidence', [])
    if not isinstance(ev, list) or len(ev) > 40 or any(not isinstance(x, str) or len(x) > 2000 for x in ev):
        raise ValueError('证据列表格式错误')
    out['evidence'] = [x.strip() for x in ev if x.strip()]
    return out


def install(app, legacy_db, db_path):
    if app.config.get('LESSON8_R67'):
        return
    app.config['LESSON8_R67'] = True
    bp = Blueprint('lesson8_r67', __name__, url_prefix='/api/lesson8')
    signer = URLSafeTimedSerializer(app.secret_key, salt='geomind-student-tab-v44')
    # Load the same published assessment plan used by the browser. No answer
    # history or first-response fields are discarded on an R67 -> R68 upgrade.
    content_path = Path(__file__).resolve().parent.parent / 'frontend/assets/lesson8-r70/content.json'
    curriculum = json.loads(content_path.read_text(encoding='utf-8'))
    questions = {q['id']: q for q in curriculum['questions']}
    quiz_plan = curriculum.get('quizPlan') or [
        {'stage': 1, 'phase': 'pre', 'ids': ['q1', 'q3', 'q5', 'q8']},
        {'stage': 3, 'phase': 'post', 'ids': list(questions)},
    ]
    plans = {STEPS[item['stage'] - 1]: item for item in quiz_plan}
    for item in quiz_plan:
        if item['phase'] not in ('pre', 'diagnosis', 'post', 'final') or any(qid not in questions for qid in item['ids']):
            raise RuntimeError('第八课时选择题配置不完整')


    @contextmanager
    def connection():
        c = sqlite3.connect(str(db_path), timeout=5)
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA foreign_keys=ON')
        c.execute('PRAGMA busy_timeout=5000')
        try:
            yield c
        finally:
            c.close()

    with connection() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS lesson8_records67 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, revision INTEGER NOT NULL, payload TEXT NOT NULL,
          class_session TEXT NOT NULL, updated_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch));
        CREATE TABLE IF NOT EXISTS lesson8_receipts67 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, operation TEXT NOT NULL, digest TEXT NOT NULL,
          revision INTEGER NOT NULL, PRIMARY KEY(username,epoch,operation));
        CREATE TABLE IF NOT EXISTS lesson8_history67 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL, revision INTEGER NOT NULL, payload TEXT NOT NULL,
          class_session TEXT NOT NULL, created_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,revision));
        CREATE TABLE IF NOT EXISTS lesson8_rooms67 (
          id TEXT PRIMARY KEY,class_session TEXT NOT NULL,strait TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS lesson8_members67 (
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          epoch TEXT NOT NULL,class_session TEXT NOT NULL,room TEXT NOT NULL,
          alias TEXT NOT NULL,PRIMARY KEY(username,epoch,class_session));
        CREATE TABLE IF NOT EXISTS lesson8_visits67 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,room TEXT NOT NULL,
          alias TEXT NOT NULL,PRIMARY KEY(username,epoch,room));
        CREATE TABLE IF NOT EXISTS lesson8_messages67 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,room TEXT NOT NULL,username TEXT NOT NULL,
          epoch TEXT NOT NULL,operation TEXT NOT NULL,text TEXT NOT NULL,
          card TEXT,alias TEXT NOT NULL,created_at TEXT NOT NULL,
          UNIQUE(username,epoch,operation));
        CREATE INDEX IF NOT EXISTS lesson8_room_members67 ON lesson8_members67(room);
        CREATE INDEX IF NOT EXISTS lesson8_room_messages67 ON lesson8_messages67(room,id);
        CREATE INDEX IF NOT EXISTS lesson8_session_records67 ON lesson8_records67(class_session,updated_at);
        ''')

    def setting(c, key, default):
        row = c.execute('SELECT value_json FROM settings WHERE key=?', (key,)).fetchone()
        return json.loads(row[0]) if row else default

    def classroom(c):
        return str(setting(c, 'classroom_session', 'default'))

    def gates(c):
        v = setting(c, 'gates', {}).get(COURSE, [True, False, False, False])
        return [bool(v[i]) if i < len(v) else False for i in range(4)] if isinstance(v, list) else [True, False, False, False]

    def identity():
        token = request.headers.get('X-GeoMind-Student-Token')
        if token:
            try:
                u, version = signer.loads(token, max_age=12 * 3600)
            except (BadSignature, ValueError, TypeError):
                return None
        elif session.get('role') == 'student':
            u, version = session.get('username'), session.get('auth_version')
        else:
            return None
        if not isinstance(u, str):
            return None
        with connection() as c:
            row = c.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (u,)).fetchone()
        if not row or row['disabled'] or row['auth_version'] != version:
            return None
        return u, str(row['account_epoch33'])

    def auth(teacher=False):
        def decorator(fn):
            @wraps(fn)
            def wrapped(*args, **kwargs):
                origin = request.headers.get('Origin')
                if request.method != 'GET' and (request.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and urlsplit(origin).netloc != request.host)):
                    return jsonify(error='请在本站页面提交'), 403
                if teacher:
                    if request.headers.get('X-GeoMind-Student-Token') or session.get('role') != 'teacher':
                        return jsonify(error='请登录教师账号'), 403
                else:
                    who = identity()
                    if not who:
                        return jsonify(error='请重新登录学生账号，本机草稿仍保留'), 401
                    g.l8_user, g.l8_epoch = who
                return fn(*args, **kwargs)
            return wrapped
        return decorator

    def body():
        if request.content_length and request.content_length > MAX_BODY:
            raise ValueError('本次数据超过256KB，请只上传文字、点位和笔画数据')
        raw = request.get_data(cache=True)
        if len(raw) > MAX_BODY:
            raise ValueError('本次数据超过256KB')
        b = request.get_json(silent=True)
        if not isinstance(b, dict):
            raise ValueError('提交内容须为JSON对象')
        return b

    def operation(b):
        op = b.get('operation')
        if not isinstance(op, str) or not op.strip() or len(op) > 128:
            raise ValueError('缺少有效操作编号，请重试')
        return op

    def load(c, u, e):
        r = c.execute('SELECT * FROM lesson8_records67 WHERE username=? AND epoch=?', (u, e)).fetchone()
        if r:
            return json.loads(r['payload']), r['revision'], r['updated_at']
        r = c.execute('SELECT state_json,updated_at FROM student_states WHERE username=?', (u,)).fetchone()
        return (extract(json.loads(r['state_json'])), 0, r['updated_at']) if r else ({'lesson': {}, 'case': {}}, 0, '')

    def record(c, u, e):
        value, rev, updated = load(c, u, e)
        return dict(epoch=e, revision=rev, value=value, gates=gates(c), session=classroom(c), updated_at=updated)

    def done(v):
        flags = v['lesson'].get('completed', [])
        if not isinstance(flags, list) or any(not isinstance(x, str) for x in flags):
            raise ValueError('完成状态格式错误')
        return flags

    @bp.get('/status')
    @auth()
    def status():
        with connection() as c:
            return jsonify(epoch=g.l8_epoch, gates=gates(c), session=classroom(c))

    @bp.route('/state', methods=['GET', 'POST'])
    @auth()
    def state():
        u, e = g.l8_user, g.l8_epoch
        if request.method == 'GET':
            with connection() as c:
                return jsonify(record(c, u, e))
        b = body()
        op = operation(b)
        value, base = b.get('value'), b.get('baseRevision')
        if type(base) is not int or base < 0 or not isinstance(value, dict) or set(value) != {'lesson', 'case'} or any(not isinstance(value[k], dict) for k in ('lesson', 'case')):
            raise ValueError('版本或课时数据格式错误')
        raw = packed(value)
        if 'data:image/' in raw or len(raw.encode()) > MAX_BODY:
            raise ValueError('请上传点位和笔画，不要上传整张地图图片')
        flags = done(value)
        digest = hashlib.sha256(packed({'baseRevision': base, 'value': value}).encode()).hexdigest()
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            receipt = c.execute('SELECT digest,revision FROM lesson8_receipts67 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
            if receipt:
                if receipt['digest'] != digest:
                    return jsonify(error='操作编号已用于其他内容', record=record(c, u, e)), 409
                return jsonify(**record(c, u, e), acknowledgedRevision=receipt['revision'], duplicate=True)
            current = record(c, u, e)
            if current['revision'] != base:
                return jsonify(error='已有较新数据，请合并后重试', record=current), 409
            old_flags = done(current['value'])
            if not set(old_flags).issubset(flags):
                return jsonify(error='已提交的步骤须保留，可继续修改步骤内容', record=current), 409
            for i, step in enumerate(STEPS):
                if step in flags and step not in old_flags:
                    if not current['gates'][i]:
                        return jsonify(error='教师尚未开放本步骤，草稿可继续保存', record=current), 403
                    if any(p not in flags for p in STEPS[:i]):
                        return jsonify(error='请先提交前面的步骤', record=current), 422
                    plan = plans.get(step)
                    if plan:
                        quiz = value['lesson'].get('quiz', {})
                        answers = quiz.get(plan['phase'], {}) if isinstance(quiz, dict) else {}
                        if not isinstance(answers, dict):
                            answers = {}
                        missing = [qid for qid in plan['ids'] if type(answers.get(qid)) is not int or not 0 <= answers[qid] < len(questions[qid]['options'])]
                        if missing:
                            return jsonify(error='请完成本阶段的选择题，再提交。', missing_questions=missing, record=current), 422
            rev, stamp = base + 1, now()
            sid = classroom(c)
            c.execute('INSERT INTO lesson8_records67 VALUES(?,?,?,?,?,?) ON CONFLICT(username,epoch) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,class_session=excluded.class_session,updated_at=excluded.updated_at', (u, e, rev, raw, sid, stamp))
            c.execute('INSERT INTO lesson8_history67 VALUES(?,?,?,?,?,?)', (u, e, rev, raw, sid, stamp))
            c.execute('INSERT INTO lesson8_receipts67 VALUES(?,?,?,?,?)', (u, e, op, digest, rev))
            # Wake old delta readers without replacing their account snapshot.
            c.execute('UPDATE student_states SET revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE username=?', (u,))
            c.commit()
            return jsonify(record(c, u, e))

    def room_view(c, rid, after=0):
        if not rid:
            return dict(room=None, alias='', members=[], messages=[], cursor=0, strait=None)
        room = c.execute('SELECT strait FROM lesson8_rooms67 WHERE id=?', (rid,)).fetchone()
        members = c.execute('SELECT m.username,m.epoch,m.alias FROM lesson8_members67 m JOIN users u ON u.username=m.username AND CAST(u.account_epoch33 AS TEXT)=m.epoch WHERE m.room=? AND u.disabled=0 ORDER BY m.rowid', (rid,)).fetchall()
        own = next((r['alias'] for r in members if r['username'] == g.l8_user and r['epoch'] == g.l8_epoch), '')
        rows = c.execute('SELECT m.* FROM lesson8_messages67 m JOIN users u ON u.username=m.username AND CAST(u.account_epoch33 AS TEXT)=m.epoch WHERE m.room=? AND m.id>? AND u.disabled=0 ORDER BY m.id LIMIT 200', (rid, after)).fetchall()
        messages = [dict(id=r['id'], alias=r['alias'], mine=r['username'] == g.l8_user and r['epoch'] == g.l8_epoch, text=r['text'], card=json.loads(r['card']) if r['card'] else None, time=r['created_at']) for r in rows]
        return dict(room=rid, alias=own, members=[r['alias'] for r in members], messages=messages, cursor=messages[-1]['id'] if messages else after, strait=room['strait'])

    @bp.route('/room', methods=['GET', 'POST'])
    @auth()
    def room():
        b = body() if request.method == 'POST' else {}
        action = b.get('action')
        if request.method == 'POST' and action not in ('join', 'leave', 'send'):
            raise ValueError('未知小组操作')
        after = request.args.get('after', '0')
        if not after.isdigit() or len(after) > 16:
            raise ValueError('消息游标错误')
        u, e = g.l8_user, g.l8_epoch
        with connection() as c:
            if request.method == 'POST':
                c.execute('BEGIN IMMEDIATE')
            sid = classroom(c)
            m = c.execute('SELECT m.*,r.strait FROM lesson8_members67 m JOIN lesson8_rooms67 r ON r.id=m.room WHERE username=? AND epoch=? AND m.class_session=?', (u, e, sid)).fetchone()
            rid = m['room'] if m else None
            if action == 'leave':
                c.execute('DELETE FROM lesson8_members67 WHERE username=? AND epoch=? AND class_session=?', (u, e, sid))
                c.commit()
                return jsonify(room_view(c, None))
            if action == 'join':
                strait = b.get('strait')
                if strait not in STRAITS:
                    raise ValueError('请选择本组研究的海峡')
                if m and m['strait'] != strait:
                    return jsonify(error='请先退出当前小组，再更换研究对象'), 409
                if not rid:
                    c.execute('DELETE FROM lesson8_members67 WHERE NOT EXISTS(SELECT 1 FROM users u WHERE u.username=lesson8_members67.username AND CAST(u.account_epoch33 AS TEXT)=lesson8_members67.epoch AND u.disabled=0)')
                    available = c.execute('SELECT r.id FROM lesson8_rooms67 r LEFT JOIN lesson8_members67 m ON m.room=r.id WHERE r.class_session=? AND r.strait=? AND NOT EXISTS(SELECT 1 FROM lesson8_visits67 v WHERE v.room=r.id AND v.username=? AND v.epoch=?) GROUP BY r.id HAVING count(m.username)<4 ORDER BY random() LIMIT 1', (sid, strait, u, e)).fetchone()
                    rid = available[0] if available else secrets.token_hex(12)
                    if not available:
                        c.execute('INSERT INTO lesson8_rooms67 VALUES(?,?,?)', (rid, sid, strait))
                    alias = '调查员' + secrets.token_hex(3).upper()
                    c.execute('INSERT INTO lesson8_members67 VALUES(?,?,?,?,?)', (u, e, sid, rid, alias))
                    c.execute('INSERT INTO lesson8_visits67 VALUES(?,?,?,?)', (u, e, rid, alias))
            if action == 'send':
                if not rid:
                    return jsonify(error='请先加入讨论小组'), 409
                if b.get('strait') and b['strait'] != m['strait']:
                    return jsonify(error='研究对象已变化，请刷新讨论室'), 409
                op = operation(b)
                text = b.get('text', '')
                if not isinstance(text, str) or len(text) > 5000:
                    raise ValueError('消息格式错误或超过5000字')
                text = text.strip()
                card = card_value(b['card']) if b.get('card') is not None else None
                if card and card['strait'] != m['strait']:
                    raise ValueError('请分享本组研究对象的诊断卡')
                if not text and not card:
                    raise ValueError('请输入消息或选择诊断卡')
                raw = packed(card) if card else None
                prior = c.execute('SELECT * FROM lesson8_messages67 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
                if prior and (prior['room'] != rid or prior['text'] != text or prior['card'] != raw):
                    return jsonify(error='消息编号冲突，请重试'), 409
                if not prior:
                    c.execute('INSERT INTO lesson8_messages67(room,username,epoch,operation,text,card,alias,created_at) VALUES(?,?,?,?,?,?,?,?)', (rid, u, e, op, text, raw, m['alias'], now()))
            if request.method == 'POST':
                c.commit()
            return jsonify(room_view(c, rid, int(after)))

    @bp.get('/peers')
    @auth()
    def peers():
        strait = request.args.get('strait')
        if strait is not None and strait not in STRAITS:
            raise ValueError('请选择要比较的海峡')
        cards = []
        with connection() as c:
            rows = c.execute('SELECT r.* FROM lesson8_records67 r JOIN users u ON u.username=r.username AND CAST(u.account_epoch33 AS TEXT)=r.epoch WHERE u.disabled=0 AND r.class_session=? AND r.username<>? ORDER BY r.updated_at DESC', (classroom(c), g.l8_user)).fetchall()
            for r in rows:
                lesson = json.loads(r['payload'])['lesson']
                if 'diagnosis' not in lesson.get('completed', []):
                    continue
                fields = lesson.get('fields') if isinstance(lesson.get('fields'), dict) else {}
                candidate = lesson.get('card') or lesson.get('diagnosisCard') or fields.get('diagnosisCard')
                if not isinstance(candidate, dict) or (strait is not None and candidate.get('strait') != strait):
                    continue
                try:
                    card = card_value(candidate)
                except ValueError:
                    continue
                opaque = hashlib.sha256((classroom(c) + r['username'] + r['epoch']).encode()).hexdigest()[:12]
                cards.append(dict(id=opaque, alias='调查员' + opaque[:6].upper(), card=card, time=r['updated_at']))
        return jsonify(cards=cards)

    @bp.get('/teacher')
    @auth(True)
    def teacher():
        u = request.args.get('username')
        with connection() as c:
            if not u:
                rows = c.execute('SELECT r.username,r.epoch,r.revision,r.updated_at,r.payload FROM lesson8_records67 r JOIN users u ON u.username=r.username AND CAST(u.account_epoch33 AS TEXT)=r.epoch WHERE u.disabled=0 ORDER BY r.updated_at DESC').fetchall()
                students = [dict(username=r['username'], epoch=r['epoch'], revision=r['revision'], updated_at=r['updated_at'], completed=json.loads(r['payload'])['lesson'].get('completed', [])) for r in rows]
                return jsonify(students=students, gates=gates(c), session=classroom(c))
            user = c.execute('SELECT account_epoch33 FROM users WHERE username=? AND disabled=0', (u,)).fetchone()
            if not user:
                return jsonify(error='学生不存在'), 404
            e = str(user[0])
            result = record(c, u, e)
            history = [dict(revision=r['revision'], value=json.loads(r['payload']), session=r['class_session'], time=r['created_at']) for r in c.execute('SELECT * FROM lesson8_history67 WHERE username=? AND epoch=? ORDER BY revision', (u, e))]
            rows = c.execute('SELECT m.*,r.strait,r.class_session FROM lesson8_messages67 m JOIN lesson8_rooms67 r ON r.id=m.room JOIN lesson8_visits67 v ON v.room=m.room WHERE v.username=? AND v.epoch=? ORDER BY m.id', (u, e)).fetchall()
            messages = [dict(id=r['id'], room=r['room'], session=r['class_session'], strait=r['strait'], alias=r['alias'], mine=r['username'] == u and r['epoch'] == e, text=r['text'], card=json.loads(r['card']) if r['card'] else None, time=r['created_at']) for r in rows]
            return jsonify(username=u, **result, history=history, messages=messages)

    @bp.after_request
    def no_cache(response):
        response.headers['Cache-Control'] = 'no-store'
        return response

    @bp.errorhandler(ValueError)
    def invalid(error):
        return jsonify(error=str(error)), 400

    @bp.errorhandler(sqlite3.OperationalError)
    def busy(error):
        app.logger.warning('Lesson 8 SQLite failure: %s', error)
        return jsonify(error='数据库暂时繁忙，请重试；本机草稿仍保留'), 503

    @app.after_request
    def project_legacy67(response):
        targets = {'/api/state', '/api/auth/student-login', '/api/teacher/students', '/api/teacher/students-delta'}
        if request.path not in targets or response.status_code != 200 or request.method == 'PUT':
            return response
        b = response.get_json(silent=True)
        if not isinstance(b, dict):
            return response
        pairs = []
        if request.path in {'/api/state', '/api/auth/student-login'} and isinstance(b.get('data'), dict):
            who = identity()
            pairs.append((who[0] if who else b.get('username') or session.get('username'), b['data']))
        else:
            for item in b.get('students', []):
                if isinstance(item, dict):
                    s = item.get('data', item)
                    if isinstance(s, dict):
                        pairs.append((item.get('username') or s.get('name'), s))
        with connection() as c:
            for u, s in pairs:
                row = c.execute('SELECT r.payload FROM lesson8_records67 r JOIN users u ON u.username=r.username AND CAST(u.account_epoch33 AS TEXT)=r.epoch WHERE r.username=? AND u.disabled=0', (u,)).fetchone()
                if row:
                    project(s, json.loads(row[0]))
        response.set_data(json.dumps(b, ensure_ascii=False, separators=(',', ':')))
        return response

    app.register_blueprint(bp)
