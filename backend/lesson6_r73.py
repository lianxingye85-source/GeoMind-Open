"""R73 lesson-six inquiry. Independent records and independently resettable groups.
No existing student state, classroom session, course gates, or historical table is modified.
"""
import csv
import hashlib
import io
import json
import math
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import wraps
from urllib.parse import urlsplit

from .spreadsheet import literal_text
from .export_io import export_response

from flask import Blueprint, Response, g, jsonify, request, session
from itsdangerous import BadSignature, URLSafeTimedSerializer

COURSE = '专题三·第二课时'
STAGES = ('inquiry', 'evidence', 'discussion', 'future')
CHOICES = ('natural', 'human', 'both', 'unsure')
MAX_BODY = 1024 * 1024


def packed(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


def now():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def empty_payload():
    return {'schemaVersion': 'R73', 'answers': {}, 'lines': [], 'completed': []}


def install(app, legacy_db, db_path):
    if app.config.get('LESSON6_R73'):
        return
    app.config['LESSON6_R73'] = True
    bp = Blueprint('lesson6_r73', __name__, url_prefix='/api/lesson6r73')
    signer = URLSafeTimedSerializer(app.secret_key, salt='geomind-student-tab-v44')

    @contextmanager
    def connection():
        c = sqlite3.connect(str(db_path), timeout=5)
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA busy_timeout=5000')
        try:
            yield c
        finally:
            c.close()

    with connection() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS lesson6_records73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,revision INTEGER NOT NULL,
          payload TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(username,epoch));
        CREATE TABLE IF NOT EXISTS lesson6_history73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,revision INTEGER NOT NULL,
          kind TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,revision));
        CREATE TABLE IF NOT EXISTS lesson6_receipts73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,operation TEXT NOT NULL,
          kind TEXT NOT NULL,digest TEXT NOT NULL,revision INTEGER NOT NULL,
          PRIMARY KEY(username,epoch,operation));
        CREATE TABLE IF NOT EXISTS lesson6_judgments73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,stage TEXT NOT NULL,
          choice TEXT NOT NULL,confidence INTEGER NOT NULL,reason TEXT NOT NULL,
          revision INTEGER NOT NULL,snapshot TEXT NOT NULL,created_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,stage));
        CREATE TABLE IF NOT EXISTS lesson6_group_rounds73 (
          round TEXT PRIMARY KEY,active INTEGER NOT NULL,created_at TEXT NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS lesson6_one_active_round73 ON lesson6_group_rounds73(active) WHERE active=1;
        CREATE TABLE IF NOT EXISTS lesson6_members73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,round TEXT NOT NULL,
          group_no INTEGER NOT NULL,alias TEXT NOT NULL,created_at TEXT NOT NULL,
          PRIMARY KEY(username,epoch,round),UNIQUE(round,alias));
        CREATE TABLE IF NOT EXISTS lesson6_messages73 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,username TEXT NOT NULL,epoch TEXT NOT NULL,
          round TEXT NOT NULL,group_no INTEGER NOT NULL,alias TEXT NOT NULL,
          operation TEXT NOT NULL,text TEXT NOT NULL,created_at TEXT NOT NULL,
          UNIQUE(username,epoch,operation));
        CREATE TABLE IF NOT EXISTS lesson6_group_receipts73 (
          username TEXT NOT NULL,epoch TEXT NOT NULL,operation TEXT NOT NULL,
          kind TEXT NOT NULL,digest TEXT NOT NULL,round TEXT NOT NULL,
          PRIMARY KEY(username,epoch,operation));
        CREATE TABLE IF NOT EXISTS lesson6_reset_receipts73 (
          operation TEXT PRIMARY KEY,digest TEXT NOT NULL,round TEXT NOT NULL,
          previous_round TEXT NOT NULL,created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS lesson6_ai73 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,username TEXT NOT NULL,epoch TEXT NOT NULL,
          operation TEXT NOT NULL,digest TEXT NOT NULL,question TEXT NOT NULL,answer TEXT NOT NULL,
          context_revision INTEGER NOT NULL,context_json TEXT NOT NULL,source TEXT NOT NULL,created_at TEXT NOT NULL,
          UNIQUE(username,epoch,operation));
        CREATE INDEX IF NOT EXISTS lesson6_room_messages73 ON lesson6_messages73(round,group_no,id);
        CREATE INDEX IF NOT EXISTS lesson6_user_messages73 ON lesson6_messages73(username,epoch,id);
        CREATE INDEX IF NOT EXISTS lesson6_group_members73 ON lesson6_members73(round,group_no);
        CREATE INDEX IF NOT EXISTS lesson6_user_ai73 ON lesson6_ai73(username,epoch,id);
        ''')
        c.execute('BEGIN IMMEDIATE')
        if not c.execute('SELECT 1 FROM lesson6_group_rounds73 WHERE active=1').fetchone():
            c.execute('INSERT INTO lesson6_group_rounds73 VALUES(?,1,?)', ('l6r73-' + secrets.token_hex(10), now()))
        c.commit()

    def current_round(c):
        return c.execute('SELECT round FROM lesson6_group_rounds73 WHERE active=1').fetchone()[0]

    def gates(c):
        row = c.execute('SELECT value_json FROM settings WHERE key=?', ('gates',)).fetchone()
        value = json.loads(row[0]) if row else {}
        values = value.get(COURSE, [True, False, False, False]) if isinstance(value, dict) else []
        return [bool(values[i]) if isinstance(values, list) and i < len(values) else i == 0 for i in range(4)]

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
        if not isinstance(u, str) or type(version) is not int:
            return None
        with connection() as c:
            row = c.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (u,)).fetchone()
        if not row or row['disabled'] or row['auth_version'] != version:
            return None
        return u, str(row['account_epoch33'])

    def auth(teacher=False):
        def decorate(fn):
            @wraps(fn)
            def wrapped(*args, **kwargs):
                if request.method != 'GET':
                    origin = request.headers.get('Origin')
                    if request.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and (urlsplit(origin).scheme not in ('http', 'https') or urlsplit(origin).netloc != request.host)):
                        return jsonify(error='请在本站页面提交'), 403
                    if not request.is_json:
                        return jsonify(error='提交内容须使用application/json'), 400
                if teacher:
                    if request.headers.get('X-GeoMind-Student-Token') or session.get('role') != 'teacher':
                        return jsonify(error='请登录教师账号'), 403
                else:
                    who = identity()
                    if not who:
                        return jsonify(error='请重新登录学生账号，本机草稿仍保留'), 401
                    g.l6r73_user, g.l6r73_epoch = who
                return fn(*args, **kwargs)
            return wrapped
        return decorate

    def body():
        if (request.content_length or 0) > MAX_BODY or len(request.get_data(cache=True)) > MAX_BODY:
            raise ValueError('单次记录超过1MiB，请减少冗余操作；不要上传整张图片')
        value = request.get_json(silent=True)
        if not isinstance(value, dict):
            raise ValueError('提交内容须为JSON对象')
        if set(value) & {'username', 'epoch', 'student'}:
            raise ValueError('账户身份由登录取得，不能在请求中指定')
        return value

    def operation(value):
        op = value.get('operation')
        if not isinstance(op, str) or not op.strip() or len(op) > 128:
            raise ValueError('需要有效操作编号')
        return op

    def text(value, label, limit=16000):
        if not isinstance(value, str) or not value.strip() or len(value) > limit:
            raise ValueError(label + '不能为空，且需为有效文本')
        return value.strip()

    def checksum(value):
        try:
            return hashlib.sha256(packed(value).encode()).hexdigest()
        except (ValueError, TypeError):
            raise ValueError('记录包含无效数值或数据')

    def load(c, u, e):
        row = c.execute('SELECT * FROM lesson6_records73 WHERE username=? AND epoch=?', (u, e)).fetchone()
        return (json.loads(row['payload']), row['revision'], row['updated_at']) if row else (empty_payload(), 0, '')

    def judgments(c, u, e):
        out = {'initial': None, 'final': None}
        for r in c.execute('SELECT * FROM lesson6_judgments73 WHERE username=? AND epoch=?', (u, e)):
            out[r['stage']] = dict(stage=r['stage'], choice=r['choice'], confidence=r['confidence'], reason=r['reason'], revision=r['revision'], time=r['created_at'], snapshot=json.loads(r['snapshot']))
        return out

    def record(c, u, e):
        value, rev, stamp = load(c, u, e)
        return dict(epoch=e, course=COURSE, revision=rev, payload=value, judgments=judgments(c, u, e), gates=gates(c), groupRound=current_round(c), updatedAt=stamp)

    def prepare(c, u, e, b, kind):
        op, digest = operation(b), checksum(b)
        previous = c.execute('SELECT * FROM lesson6_receipts73 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
        if previous:
            if previous['digest'] != digest or previous['kind'] != kind:
                return None, (jsonify(error='操作编号已用于其他内容', record=record(c, u, e)), 409)
            return None, jsonify(**record(c, u, e), duplicate=True, acknowledgedRevision=previous['revision'])
        revision = b.get('revision')
        if type(revision) is not int or revision < 0:
            raise ValueError('需要有效revision')
        current = load(c, u, e)
        if revision != current[1]:
            return None, (jsonify(error='已有较新记录，请先读取并合并', record=record(c, u, e)), 409)
        return (op, digest, current), None

    def save(c, u, e, prepared, kind, value):
        op, digest, current = prepared
        rev, stamp = current[1] + 1, now()
        raw = packed(value)
        c.execute('INSERT INTO lesson6_records73 VALUES(?,?,?,?,?) ON CONFLICT(username,epoch) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,updated_at=excluded.updated_at', (u, e, rev, raw, stamp))
        c.execute('INSERT INTO lesson6_history73 VALUES(?,?,?,?,?,?)', (u, e, rev, kind, raw, stamp))
        c.execute('INSERT INTO lesson6_receipts73 VALUES(?,?,?,?,?,?)', (u, e, op, kind, digest, rev))
        return rev, stamp

    def clean_payload(raw, previous, frozen):
        if not isinstance(raw, dict) or set(raw) - {'schemaVersion', 'answers', 'lines', 'completed', 'signedAt'}:
            raise ValueError('草稿字段格式错误')
        answers, lines = raw.get('answers', {}), raw.get('lines', [])
        if not isinstance(answers, dict) or len(answers) > 64:
            raise ValueError('回答需为最多64字段的对象')
        for key, answer in answers.items():
            if not isinstance(key, str) or not key or len(key) > 80 or key in ('__proto__', 'prototype', 'constructor') or not isinstance(answer, str) or len(answer) > 16000:
                raise ValueError('回答须为安全字段名和纯文本')
        if not isinstance(lines, list) or len(lines) > 100:
            raise ValueError('画线最多100条')
        ids = set()
        for line in lines:
            if not isinstance(line, dict) or set(line) != {'id', 'type', 'points'} or line.get('type') not in ('sea', 'river', 'split'):
                raise ValueError('画线类型或结构错误')
            if not isinstance(line['id'], str) or not line['id'] or len(line['id']) > 128 or line['id'] in ids:
                raise ValueError('画线编号无效或重复')
            ids.add(line['id'])
            points = line['points']
            if not isinstance(points, list) or not 1 <= len(points) <= 1200:
                raise ValueError('每条画线须有1至1200个点')
            for point in points:
                if not isinstance(point, dict) or set(point) != {'x', 'y'} or any(type(point[k]) not in (int, float) or not math.isfinite(point[k]) or not 0 <= point[k] <= 1 for k in ('x', 'y')):
                    raise ValueError('画线坐标须为0至1之间的有限数值')
        value = {'schemaVersion': 'R73', 'answers': dict(answers), 'lines': lines, 'completed': previous.get('completed', [])}
        if previous.get('signedAt'):
            value['signedAt'] = previous['signedAt']
        for stage in ('initial', 'final'):
            if frozen[stage]:
                value['answers'][stage] = frozen[stage]['reason']
        if 'data:image/' in packed(value):
            raise ValueError('请保存笔画坐标，不要保存图片数据')
        return value

    def check_stage(c, value, stage):
        idx = STAGES.index(stage)
        if not gates(c)[idx]:
            return jsonify(error='教师尚未开放本阶段，草稿仍可保存'), 403
        if any(x not in value.get('completed', []) for x in STAGES[:idx]):
            return jsonify(error='请先提交前面的阶段'), 422
        return None

    @bp.route('/state', methods=['GET', 'POST'])
    @auth()
    def state():
        u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            if request.method == 'POST':
                b = body();c.execute('BEGIN IMMEDIATE')
                prepared, reply = prepare(c, u, e, b, 'draft')
                if reply is not None:
                    return reply
                value = clean_payload(b.get('payload'), prepared[2][0], judgments(c, u, e))
                save(c, u, e, prepared, 'draft', value)
                c.commit()
            return jsonify(record(c, u, e))

    @bp.post('/judgment')
    @auth()
    def judgment():
        b = body();stage = b.get('stage')
        if stage not in ('initial', 'final') or b.get('choice') not in CHOICES or type(b.get('confidence')) is not int or not 1 <= b['confidence'] <= 5:
            raise ValueError('判断阶段、选项或信心值无效')
        reason = text(b.get('reason'), '判断理由')
        u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            prepared, reply = prepare(c, u, e, b, 'judgment')
            if reply is not None:return reply
            if judgments(c, u, e)[stage]:
                return jsonify(error='本次判断已冻结，原始记录不能覆盖', record=record(c, u, e)), 409
            value = prepared[2][0]
            denied = check_stage(c, value, 'inquiry' if stage == 'initial' else 'discussion')
            if denied:return denied
            if stage == 'final' and not judgments(c, u, e)['initial']:
                return jsonify(error='请先留下初次判断'), 422
            value['answers'][stage] = reason
            rev, stamp = save(c, u, e, prepared, 'judgment:' + stage, value)
            # Receipt kind must match the endpoint kind on a retry.
            c.execute('UPDATE lesson6_receipts73 SET kind=? WHERE username=? AND epoch=? AND operation=?', ('judgment', u, e, prepared[0]))
            c.execute('INSERT INTO lesson6_judgments73 VALUES(?,?,?,?,?,?,?,?,?)', (u, e, stage, b['choice'], b['confidence'], reason, rev, packed(value), stamp))
            c.commit()
            return jsonify(record(c, u, e))

    @bp.post('/submit')
    @auth()
    def submit():
        b = body();stage = b.get('stage')
        if stage not in STAGES:raise ValueError('阶段名称错误')
        u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            prepared, reply = prepare(c, u, e, b, 'submit')
            if reply is not None:return reply
            value = prepared[2][0]
            denied = check_stage(c, value, stage)
            if denied:return denied
            frozen = judgments(c, u, e)
            if stage == 'inquiry' and not frozen['initial']:
                return jsonify(error='请先冻结初次判断'), 422
            if stage == 'discussion' and not frozen['final']:
                return jsonify(error='请先提交讨论后的原因判断'), 422
            if stage in ('evidence', 'future') and not value['answers'].get(stage, '').strip():
                return jsonify(error='请完成本阶段的核心回答', field=stage), 422
            if stage == 'evidence' and (not value.get('lines') or not value['answers'].get('route', '').strip()):
                return jsonify(error='请保存地图画线及画线理由', field='route'), 422
            value['completed'] = [s for s in STAGES if s in set(value.get('completed', [])) | {stage}]
            if stage == 'future':value.setdefault('signedAt', now())
            save(c, u, e, prepared, 'submit', value);c.commit()
            return jsonify(record(c, u, e))

    def membership(c, u, e, round_id):
        return c.execute('SELECT * FROM lesson6_members73 WHERE username=? AND epoch=? AND round=?', (u, e, round_id)).fetchone()

    def group_view(c, u, e, after=0):
        round_id = current_round(c);member = membership(c, u, e, round_id)
        if not member:return dict(round=round_id, room=None, alias='', members=[], messages=[], cursor=0)
        group_no = member['group_no']
        people = [r[0] for r in c.execute('SELECT m.alias FROM lesson6_members73 m JOIN users u ON u.username=m.username AND CAST(u.account_epoch33 AS TEXT)=m.epoch WHERE m.round=? AND m.group_no=? AND u.disabled=0 ORDER BY m.rowid', (round_id, group_no))]
        rows = c.execute('SELECT * FROM lesson6_messages73 WHERE round=? AND group_no=? AND id>? ORDER BY id LIMIT 200', (round_id, group_no, after)).fetchall()
        messages = [dict(id=r['id'], alias=r['alias'], text=r['text'], mine=(r['username'], r['epoch']) == (u, e), time=r['created_at']) for r in rows]
        opaque = hashlib.sha256((round_id + ':' + str(group_no)).encode()).hexdigest()[:24]
        return dict(round=round_id, room=opaque, groupNumber=group_no, alias=member['alias'], members=people, messages=messages, cursor=rows[-1]['id'] if rows else after)

    def group_request(c, u, e, b, kind):
        round_id = current_round(c)
        if b.get('round') != round_id:return None, (jsonify(error='本课讨论已重新分组，请刷新后再发送', round=round_id), 409)
        op, digest = operation(b), checksum(b)
        old = c.execute('SELECT * FROM lesson6_group_receipts73 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
        if old:
            if (old['kind'], old['digest']) != (kind, digest):return None, (jsonify(error='讨论操作编号已用于其他内容'), 409)
            return None, jsonify(**group_view(c, u, e), duplicate=True)
        return (round_id, op, digest), None

    @bp.get('/group')
    @auth()
    def group():
        after = request.args.get('after', '0')
        if not after.isdigit() or len(after) > 16:raise ValueError('消息游标错误')
        with connection() as c:return jsonify(group_view(c, g.l6r73_user, g.l6r73_epoch, int(after)))

    @bp.post('/group/join')
    @auth()
    def join_group():
        b = body();u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            c.execute('BEGIN IMMEDIATE');prepared, reply = group_request(c, u, e, b, 'join')
            if reply is not None:return reply
            round_id, op, digest = prepared
            if not membership(c, u, e, round_id):
                counts = {r['group_no']: r['n'] for r in c.execute('SELECT m.group_no,count(*) AS n FROM lesson6_members73 m JOIN users u ON u.username=m.username AND CAST(u.account_epoch33 AS TEXT)=m.epoch WHERE m.round=? AND u.disabled=0 GROUP BY m.group_no', (round_id,))}
                group_no = next((n for n in range(1, max(counts, default=0) + 2) if counts.get(n, 0) < 4))
                used_aliases = {r[0] for r in c.execute('SELECT alias FROM lesson6_members73 WHERE round=?', (round_id,))}
                alias = next('调查员' + str(n) for n in range(1, len(used_aliases)+2) if '调查员' + str(n) not in used_aliases)
                c.execute('INSERT INTO lesson6_members73 VALUES(?,?,?,?,?,?)', (u, e, round_id, group_no, alias, now()))
            c.execute('INSERT INTO lesson6_group_receipts73 VALUES(?,?,?,?,?,?)', (u, e, op, 'join', digest, round_id));c.commit()
            return jsonify(**group_view(c, u, e), duplicate=False)

    @bp.post('/group/message')
    @auth()
    def group_message():
        b = body();message = text(b.get('text'), '讨论消息', 5000);u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            c.execute('BEGIN IMMEDIATE');prepared, reply = group_request(c, u, e, b, 'message')
            if reply is not None:return reply
            round_id, op, digest = prepared;member = membership(c, u, e, round_id)
            if not member:return jsonify(error='请先加入本课讨论组'), 422
            c.execute('INSERT INTO lesson6_messages73(username,epoch,round,group_no,alias,operation,text,created_at) VALUES(?,?,?,?,?,?,?,?)', (u, e, round_id, member['group_no'], member['alias'], op, message, now()))
            c.execute('INSERT INTO lesson6_group_receipts73 VALUES(?,?,?,?,?,?)', (u, e, op, 'message', digest, round_id));c.commit()
            return jsonify(**group_view(c, u, e), duplicate=False)

    @bp.post('/group/reset')
    @auth(True)
    def reset_groups():
        b = body();op, digest = operation(b), checksum(b)
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            old = c.execute('SELECT * FROM lesson6_reset_receipts73 WHERE operation=?', (op,)).fetchone()
            if old:
                if old['digest'] != digest:return jsonify(error='重置编号已用于其他内容'), 409
                return jsonify(round=old['round'], previousRound=old['previous_round'], currentRound=current_round(c), duplicate=True)
            previous, new = current_round(c), 'l6r73-' + secrets.token_hex(10)
            c.execute('UPDATE lesson6_group_rounds73 SET active=0 WHERE active=1')
            c.execute('INSERT INTO lesson6_group_rounds73 VALUES(?,1,?)', (new, now()))
            c.execute('INSERT INTO lesson6_reset_receipts73 VALUES(?,?,?,?,?)', (op, digest, new, previous, now()));c.commit()
            return jsonify(round=new, previousRound=previous, currentRound=new, duplicate=False)

    def context_at(c, u, e, revision):
        value, current, _ = load(c, u, e)
        if type(revision) is not int or revision < 0 or revision > current:raise ValueError('AI上下文版本不存在')
        if revision == 0:value = empty_payload()
        elif revision != current:
            old = c.execute('SELECT payload FROM lesson6_history73 WHERE username=? AND epoch=? AND revision=?', (u, e, revision)).fetchone()
            if not old:raise ValueError('AI上下文版本不存在')
            value = json.loads(old[0])
        frozen = {k: v for k, v in judgments(c, u, e).items() if v and v['revision'] <= revision}
        return {'course': COURSE, 'payload': value, 'judgments': frozen}

    @bp.get('/ai-context')
    @auth()
    def ai_context():
        u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            if not judgments(c, u, e)['initial']:return jsonify(error='请先留下并冻结自己的初次判断'), 403
            _, revision, _ = load(c, u, e)
            return jsonify(contextRevision=revision, context=context_at(c, u, e, revision))

    @bp.post('/ai-record')
    @auth()
    def ai_record():
        b = body();op, digest = operation(b), checksum(b)
        question, answer = text(b.get('question'), '学生问题'), text(b.get('answer'), 'AI回复', 32000)
        u, e = g.l6r73_user, g.l6r73_epoch
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            if not judgments(c, u, e)['initial']:return jsonify(error='请先冻结初次判断'), 403
            old = c.execute('SELECT * FROM lesson6_ai73 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
            if old:
                if old['digest'] != digest:return jsonify(error='AI记录编号已用于其他内容'), 409
                return jsonify(id=old['id'], duplicate=True, source='client_observed')
            revision = b.get('contextRevision');context = context_at(c, u, e, revision)
            cursor = c.execute('INSERT INTO lesson6_ai73(username,epoch,operation,digest,question,answer,context_revision,context_json,source,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)', (u, e, op, digest, question, answer, revision, packed(context), 'client_observed', now()))
            c.commit();return jsonify(id=cursor.lastrowid, duplicate=False, source='client_observed')

    @bp.get('/ai-history')
    @auth()
    def ai_history():
        with connection() as c:
            rows = c.execute('SELECT id,question,answer,context_revision,source,created_at FROM lesson6_ai73 WHERE username=? AND epoch=? ORDER BY id', (g.l6r73_user, g.l6r73_epoch))
            return jsonify([dict(id=r['id'], question=r['question'], answer=r['answer'], contextRevision=r['context_revision'], source=r['source'], time=r['created_at']) for r in rows])

    def comparison(frozen):
        initial, final = frozen['initial'], frozen['final']
        paired = bool(initial and final)
        return dict(paired=paired, changed=initial['choice'] != final['choice'] if paired else None, initialChoice=initial['choice'] if initial else None, finalChoice=final['choice'] if final else None, confidenceDelta=final['confidence'] - initial['confidence'] if paired else None)

    def student_detail(c, u, e, full=False):
        item = dict(username=u, **record(c, u, e))
        item.pop('gates');item.pop('groupRound')
        item['comparison'] = comparison(item['judgments'])
        item['counts'] = {key: c.execute('SELECT count(*) FROM ' + table + ' WHERE username=? AND epoch=?', (u, e)).fetchone()[0] for key, table in [('messages', 'lesson6_messages73'), ('ai', 'lesson6_ai73'), ('history', 'lesson6_history73')]}
        user = c.execute('SELECT account_epoch33,disabled FROM users WHERE username=?', (u,)).fetchone()
        item['archivedAccount'] = not user or str(user['account_epoch33']) != e or bool(user['disabled'])
        if full:
            item['history'] = [dict(revision=r['revision'], kind=r['kind'], payload=json.loads(r['payload']), time=r['created_at']) for r in c.execute('SELECT * FROM lesson6_history73 WHERE username=? AND epoch=? ORDER BY revision', (u, e))]
            item['ai'] = [dict(id=r['id'], question=r['question'], answer=r['answer'], contextRevision=r['context_revision'], source=r['source'], context=json.loads(r['context_json']), time=r['created_at']) for r in c.execute('SELECT * FROM lesson6_ai73 WHERE username=? AND epoch=? ORDER BY id', (u, e))]
            item['messages'] = [dict(id=r['id'], round=r['round'], group=r['group_no'], alias=r['alias'], text=r['text'], time=r['created_at']) for r in c.execute('SELECT * FROM lesson6_messages73 WHERE username=? AND epoch=? ORDER BY id', (u, e))]
            item['groups'] = [dict(round=r['round'], group=r['group_no'], alias=r['alias']) for r in c.execute('SELECT * FROM lesson6_members73 WHERE username=? AND epoch=? ORDER BY created_at,round', (u, e))]
        return item

    def teacher_data(c, full=False):
        username, epoch = request.args.get('username'), request.args.get('epoch')
        if epoch and not username:raise ValueError('按账户代次筛选时须提供学生账号')
        if username and not epoch:
            user = c.execute('SELECT account_epoch33 FROM users WHERE username=?', (username,)).fetchone()
            if user:epoch = str(user[0])
        keys = c.execute('SELECT username,epoch FROM lesson6_records73 UNION SELECT username,epoch FROM lesson6_members73 UNION SELECT username,epoch FROM lesson6_ai73 ORDER BY username,epoch').fetchall()
        students = [student_detail(c, r['username'], r['epoch'], full) for r in keys if (not username or r['username'] == username) and (not epoch or r['epoch'] == epoch)]
        distribution = {stage: {choice: 0 for choice in CHOICES} for stage in ('initial', 'final')}
        for s in students:
            for stage, value in s['judgments'].items():
                if value:distribution[stage][value['choice']] += 1
        rounds = [dict(round=r['round'], createdAt=r['created_at'], active=bool(r['active'])) for r in c.execute('SELECT * FROM lesson6_group_rounds73 ORDER BY created_at,round')]
        return dict(course=COURSE, groupRound=current_round(c), rounds=rounds, students=students, stats=dict(students=len(students), paired=sum(s['comparison']['paired'] for s in students), changed=sum(s['comparison']['changed'] is True for s in students), completed=sum('future' in s['payload']['completed'] for s in students), distribution=distribution))

    @bp.get('/teacher')
    @auth(True)
    def teacher():
        with connection() as c:
            data = teacher_data(c, bool(request.args.get('username')))
            if request.args.get('username'):
                if not data['students']:return jsonify(error='没有该账户的R73记录'), 404
                return jsonify(**data['students'][0], rounds=data['rounds'], groupRound=data['groupRound'])
            return jsonify(data)

    @bp.get('/teacher/groups')
    @auth(True)
    def teacher_groups():
        with connection() as c:
            round_id = request.args.get('round') or current_round(c)
            if not c.execute('SELECT 1 FROM lesson6_group_rounds73 WHERE round=?', (round_id,)).fetchone():
                return jsonify(error='讨论轮次不存在'), 404
            groups = {}
            for r in c.execute('SELECT * FROM lesson6_members73 WHERE round=? ORDER BY group_no,rowid', (round_id,)):
                item = groups.setdefault(r['group_no'], dict(group=r['group_no'], members=[], messages=[]))
                item['members'].append(dict(username=r['username'], epoch=r['epoch'], alias=r['alias']))
            for r in c.execute('SELECT * FROM lesson6_messages73 WHERE round=? ORDER BY id', (round_id,)):
                item = groups.setdefault(r['group_no'], dict(group=r['group_no'], members=[], messages=[]))
                item['messages'].append(dict(id=r['id'], username=r['username'], epoch=r['epoch'], alias=r['alias'], text=r['text'], time=r['created_at']))
            return jsonify(round=round_id, groups=list(groups.values()))

    @bp.get('/export')
    @auth(True)
    def export():
        fmt = request.args.get('format', 'json')
        if fmt not in ('json', 'csv'):raise ValueError('导出格式须为json或csv')
        with connection() as c:
            c.execute('BEGIN')
            data = teacher_data(c, True)
        if app.config.get("DEMO_CLASSROOM"):
            data["data_kind"] = "演示数据（虚构）"
        if fmt == 'json':
            return export_response(data, filename='lesson6-r73.json')
        else:
            output = io.StringIO(newline='');writer = csv.writer(output)
            writer.writerow(['course', 'username', 'epoch', 'type', 'key', 'value', 'confidence', 'reason', 'revision', 'time', 'source'])
            for s in data['students']:
                def row(kind, key='', value='', confidence='', reason='', revision='', stamp='', source='student'):
                    writer.writerow([literal_text(x) for x in [(COURSE+'（演示数据）') if app.config.get('DEMO_CLASSROOM') else COURSE, s['username'], s['epoch'], kind, key, value, confidence, reason, revision, stamp, source]])
                row('comparison', 'initial_to_final', packed(s['comparison']), source='descriptive_not_score')
                for stage, j in s['judgments'].items():
                    if j:
                        row('judgment', stage, j['choice'], j['confidence'], j['reason'], j['revision'], j['time'], 'immutable_student_snapshot')
                        row('judgment_snapshot', stage, packed(j['snapshot']), revision=j['revision'], stamp=j['time'], source='server_snapshot')
                for key, answer in s['payload']['answers'].items():row('answer', key, answer, revision=s['revision'], stamp=s['updatedAt'])
                row('lines', 'all', packed(s['payload']['lines']), revision=s['revision'], stamp=s['updatedAt'])
                for h in s['history']:row('history', h['kind'], packed(h['payload']), revision=h['revision'], stamp=h['time'], source='server_snapshot')
                for a in s['ai']:row('ai', a['id'], a['question'], reason=a['answer'], revision=a['contextRevision'], stamp=a['time'], source=a['source'])
                for a in s['ai']:row('ai_context', a['id'], packed(a['context']), revision=a['contextRevision'], stamp=a['time'], source='server_record_of_client_context_revision')
                for m in s['messages']:row('group_message', m['round'] + ':' + str(m['group']), m['text'], reason=m['alias'], stamp=m['time'])
                for m in s['groups']:row('group_membership', m['round'], m['group'], reason=m['alias'])
            payload, mime = '\ufeff' + output.getvalue(), 'text/csv; charset=utf-8'
        return Response(payload, content_type=mime, headers={'Content-Disposition': 'attachment; filename="lesson6-r73.' + fmt + '"'})

    @bp.after_request
    def no_cache(response):
        response.headers['Cache-Control'] = 'no-store'
        return response

    @bp.errorhandler(ValueError)
    def invalid(error):
        return jsonify(error=str(error)), 400

    @bp.errorhandler(sqlite3.OperationalError)
    def busy(error):
        app.logger.warning('Lesson 6 R73 database error: %s', error)
        return jsonify(error='数据库暂时繁忙，请使用原操作编号重试'), 503

    app.register_blueprint(bp)
