"""Lesson five: bounded vector records, optimistic concurrency and four-person rooms.

No changes to legacy state, account, lesson-four or AI-provider configuration.
Each request opens/closes its own connection. Writes finish before acknowledgement.
"""
import hashlib
import json
import math
import secrets
import sqlite3
from contextlib import contextmanager
from functools import wraps
from urllib.parse import urlsplit

from flask import Blueprint, g, jsonify, request, session

from .course_archive import feedback
from .export_io import export_response

COURSE = '专题三·第一课时'
BASEMAP = 'jiangsu-terrain-r60-2048x921'
SLOTS = ('observation', 'old', 'new', 'river', 'revision', 'reflection', 'ai', 'legacy', 'initial', 'rough', 'terrain', 'finalmap')
STAGE = dict(observation=0, old=1, new=1, river=1, revision=2, reflection=3, ai=0, initial=0, rough=1, terrain=1, finalmap=3)
LIMIT = 240 * 1024
LEGACY_LIMIT = 2 * 1024 * 1024


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def valid_drawing(value):
    if not isinstance(value, dict) or set(value) != {'base', 'strokes'} or value['base'] != BASEMAP:
        raise ValueError('底图版本不一致，请保留作业后刷新页面')
    strokes = value['strokes']
    if not isinstance(strokes, list) or len(strokes) > 160:
        raise ValueError('笔画数量超限，请简化图示')
    total = 0
    for s in strokes:
        if not isinstance(s, dict) or set(s) - {'kind', 'color', 'points', 'width'} or not {'kind','color','points'}<=set(s):
            raise ValueError('笔画格式错误')
        if s['kind'] not in ('solid', 'dashed', 'point') or s['color'] not in ('#c52b30', '#176d9b', '#106847'):
            raise ValueError('笔画样式错误')
        if 'width' in s and (type(s['width']) not in (int,float) or not math.isfinite(s['width']) or not 1<=s['width']<=18):raise ValueError('画笔粗细超出范围')
        p = s['points']
        if not isinstance(p, list) or not p or (s['kind'] == 'point' and len(p) != 1):
            raise ValueError('点位格式错误')
        total += len(p)
        if total > 10000:
            raise ValueError('笔画过密，请分段简化后重试')
        for xy in p:
            if not isinstance(xy, list) or len(xy) != 2 or any(type(v) not in (int, float) or not math.isfinite(v) or not 0 <= v <= 1 for v in xy):
                raise ValueError('点位超出底图范围')


def validate_terrain(value, submitted):
    if not isinstance(value, dict) or set(value)-{'model','edits','route','text','view','routeWidth'} or not {'model','edits','route','text','view'}<=set(value) or value.get('model') != 'huaihe-map62-v1':
        raise ValueError('三维模型版本或记录格式不一致')
    if not isinstance(value['text'], str) or len(value['text']) > 3000:
        raise ValueError('三维说明过长')
    def point(p):
        return isinstance(p,list) and len(p)==2 and all(type(v) in (int,float) and math.isfinite(v) and 0<=v<=1 for v in p)
    if 'routeWidth' in value and (type(value['routeWidth']) not in (int,float) or not math.isfinite(value['routeWidth']) or not 1<=value['routeWidth']<=12):raise ValueError('路线粗细超出范围')
    edits=value['edits']; route=value['route']
    if not isinstance(edits,list) or len(edits)>80 or not isinstance(route,list) or len(route)>600 or not all(point(p) for p in route):
        raise ValueError('三维路线或操作数量超限')
    for e in edits:
        if not isinstance(e,dict) or set(e)!={'tool','depth','radius','points'} or e['tool'] not in ('dig','raise'):
            raise ValueError('地形操作格式错误')
        if any(type(e[k]) not in (int,float) or not math.isfinite(e[k]) for k in ('depth','radius')) or not .5<=e['depth']<=5 or not .004<=e['radius']<=.028:
            raise ValueError('地形改造幅度超限')
        if not isinstance(e['points'],list) or not 1<=len(e['points'])<=240 or not all(point(p) for p in e['points']):
            raise ValueError('地形改造点位格式错误')
    view=value['view']
    if not isinstance(view,dict) or set(view)!={'yaw','pitch','zoom','pan','style','exag'} or view['style'] not in ('color','map'):
        raise ValueError('三维视角格式错误')
    for k,lo,hi in [('yaw',-10000,10000),('pitch',.18,1.56),('zoom',5,45),('exag',1,4)]:
        if type(view[k]) not in (int,float) or not math.isfinite(view[k]) or not lo<=view[k]<=hi:raise ValueError('三维视角范围错误')
    if not isinstance(view['pan'],list) or len(view['pan'])!=2 or any(type(x) not in (int,float) or not math.isfinite(x) or abs(x)>10 for x in view['pan']):raise ValueError('三维平移范围错误')
    if submitted and (len(route)<2 or not any(e['tool']=='dig' for e in edits)):
        raise ValueError('请先开挖并绘制定版路线')


def validate(slot, value, submitted):
    if slot=='terrain':
        validate_terrain(value,submitted)
        if len(packed(value).encode())>768*1024:raise ValueError('三维操作记录过大')
        return
    if slot=='initial':
        if not isinstance(value,dict) or set(value)!={'choice','text','readPages','phase'} or value.get('choice') not in ('','old','new','river') or not isinstance(value.get('text'),str) or len(value['text'])>3000 or not isinstance(value.get('readPages'),list) or len(value['readPages'])>2 or any(type(x) is not int or x not in (1,2) for x in value['readPages']) or value.get('phase') not in ('intro','choose','sources','observe'):
            raise ValueError('初步选择格式错误')
        if submitted and not value['choice']:raise ValueError('请先选择一个方向')
        return
    if slot == 'legacy':
        if not isinstance(value, dict) or set(value) != {'huaihe'} or not isinstance(value.get('huaihe'), dict) or len(packed(value).encode()) > LEGACY_LIMIT:
            raise ValueError('原有任务记录格式不正确或过大，请先导出作业联系教师')
        h = value['huaihe']
        if not isinstance(h.get('fields', {}), dict) or not isinstance(h.get('completed', []), list):
            raise ValueError('原有任务记录格式错误')
        return
    if not isinstance(value, dict) or len(packed(value).encode()) > LIMIT:
        raise ValueError('单项作业过大或格式不正确')
    if slot == 'ai':
        if set(value) != {'messages'} or not isinstance(value['messages'], list) or len(value['messages']) > 80:
            raise ValueError('对话格式错误')
        for m in value['messages']:
            if not isinstance(m, dict) or set(m) != {'role', 'content'} or m['role'] not in ('user', 'assistant') or not isinstance(m['content'], str) or len(m['content']) > 8000:
                raise ValueError('对话格式错误')
        return
    allowed = {'text', 'drawing', 'choice'}
    if set(value) - allowed or not isinstance(value.get('text', ''), str) or len(value.get('text', '')) > 12000:
        raise ValueError('作业文字格式错误')
    if 'drawing' in value:
        valid_drawing(value['drawing'])
    if 'choice' in value and value['choice'] not in ('', 'old', 'new', 'river'):
        raise ValueError('请选择一种排水方向')
    if submitted:
        if slot not in ('rough','finalmap') and not value.get('text', '').strip():
            raise ValueError('请先写下你的地理判断和依据')
        if slot in ('observation', 'new', 'revision', 'rough', 'finalmap') and not value.get('drawing', {}).get('strokes'):
            raise ValueError('请先在地势图上留下你的标记或路线')
        if slot in ('new', 'revision', 'finalmap') and not any(s['kind'] != 'point' and len(s['points']) >= 2 for s in value['drawing']['strokes']):
            raise ValueError('请画出至少一条路线，不能只标点')
        if slot in ('revision', 'reflection') and value.get('choice') not in ('old', 'new', 'river'):
            raise ValueError('请选择你目前支持的排水方向')


def install(app, legacy_db, db_path):
    if app.config.get('LESSON5_R60'):
        return
    app.config['LESSON5_R60'] = True
    bp = Blueprint('lesson5_r60', __name__, url_prefix='/api/lesson5')

    @contextmanager
    def connection():
        c = sqlite3.connect(db_path, timeout=5)
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA foreign_keys=ON')
        c.execute('PRAGMA busy_timeout=5000')
        try:
            yield c
        finally:
            c.close()

    with connection() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS lesson5_records60(
          username TEXT NOT NULL, epoch TEXT NOT NULL, slot TEXT NOT NULL,
          revision INTEGER NOT NULL, payload TEXT NOT NULL, submitted INTEGER NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY(username,epoch,slot));
        CREATE TABLE IF NOT EXISTS lesson5_receipts60(
          username TEXT NOT NULL, epoch TEXT NOT NULL, operation TEXT NOT NULL,
          digest TEXT NOT NULL, revision INTEGER NOT NULL,
          PRIMARY KEY(username,epoch,operation));
        CREATE TABLE IF NOT EXISTS lesson5_history60(
          username TEXT NOT NULL, epoch TEXT NOT NULL, slot TEXT NOT NULL,
          revision INTEGER NOT NULL, payload TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY(username,epoch,slot,revision));
        CREATE TABLE IF NOT EXISTS lesson5_rooms60(
          id TEXT PRIMARY KEY,class_session TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS lesson5_members60(
          username TEXT NOT NULL,epoch TEXT NOT NULL,class_session TEXT NOT NULL,room TEXT NOT NULL,
          PRIMARY KEY(username,epoch,class_session));
        CREATE INDEX IF NOT EXISTS lesson5_room_members60 ON lesson5_members60(room);
        CREATE TABLE IF NOT EXISTS lesson5_visits60(
          username TEXT NOT NULL,epoch TEXT NOT NULL,room TEXT NOT NULL,
          PRIMARY KEY(username,epoch,room));
        CREATE TABLE IF NOT EXISTS lesson5_messages60(
          id INTEGER PRIMARY KEY AUTOINCREMENT,room TEXT NOT NULL,
          username TEXT NOT NULL,epoch TEXT NOT NULL,operation TEXT NOT NULL,
          text TEXT NOT NULL,drawing TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(username,epoch,operation));
        CREATE INDEX IF NOT EXISTS lesson5_room_messages60 ON lesson5_messages60(room,id);
        ''')

    def setting(c, key, default):
        r = c.execute('SELECT value_json FROM settings WHERE key=?', (key,)).fetchone()
        return json.loads(r[0]) if r else default

    def gates(c):
        return setting(c, 'gates', {}).get(COURSE, [True, False, False, False])[:4]

    def auth(teacher=False):
        def deco(fn):
            @wraps(fn)
            def wrapped(*args, **kwargs):
                origin = request.headers.get('Origin')
                if request.method != 'GET' and (request.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and urlsplit(origin).netloc != request.host)):
                    return jsonify(error='请在本站操作'), 403
                if teacher:
                    if session.get('role') != 'teacher':
                        return jsonify(error='请登录教师账号'), 403
                else:
                    if session.get('role') != 'student' or not session.get('username'):
                        return jsonify(error='请重新登录；未上传内容保留在本机'), 401
                    with connection() as c:
                        r = c.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (session['username'],)).fetchone()
                    if not r or r['disabled'] or r['auth_version'] != session.get('auth_version'):
                        return jsonify(error='账号已变化，请重新登录'), 401
                    g.l5_user, g.l5_epoch = session['username'], r['account_epoch33']
                return fn(*args, **kwargs)
            return wrapped
        return deco

    @bp.after_request
    def headers(response):
        response.headers['Cache-Control'] = 'no-store'
        return response

    @bp.errorhandler(ValueError)
    def invalid(e):
        return jsonify(error=str(e)), 400

    @bp.errorhandler(sqlite3.OperationalError)
    def busy(e):
        app.logger.warning('lesson5 database operation failed: %s', type(e).__name__)
        return jsonify(error='服务器正在处理作业，请稍后重试；本机草稿仍保留'), 503

    def body(limit=LIMIT):
        if request.content_length and request.content_length > limit + 16384:
            raise ValueError('单次上传超过作业大小上限')
        b = request.get_json(silent=True)
        if not isinstance(b, dict):
            raise ValueError('请求格式不正确')
        return b

    def records(c, u, e):
        result = {r['slot']: dict(value=json.loads(r['payload']), revision=r['revision'], submitted=bool(r['submitted']), updated_at=r['updated_at']) for r in c.execute('SELECT * FROM lesson5_records60 WHERE username=? AND epoch=?', (u, e))}
        if 'legacy' not in result:
            old = c.execute("SELECT json_extract(state_json,'$.huaihe') FROM student_states WHERE username=?", (u,)).fetchone()
            if old and old[0]:
                h = json.loads(old[0])
                if isinstance(h, dict):
                    result['legacy'] = dict(value={'huaihe':h}, revision=0, submitted=False, updated_at=None, source='legacy')
        return result

    def completed(rs):
        ok = lambda s: bool(rs.get(s, {}).get('submitted'))
        legacy = rs.get('legacy', {})
        done = legacy.get('completed_legacy', legacy.get('value', {}).get('huaihe', {}).get('completed', []))
        return [ok('observation') or 'problem' in done, all(ok(s) for s in ('old', 'new', 'river')) or 'terrain' in done, ok('revision') or 'plan' in done, ok('reflection') or 'zhiHuaiReflection' in done]

    @bp.get('/health63')
    @bp.get('/health62')
    @bp.get('/health61')
    @bp.get('/health60')
    def health():
        return jsonify(ok=True, version=63, basemap=BASEMAP)

    @bp.get('/state')
    @auth()
    def state():
        with connection() as c:
            rs = records(c, g.l5_user, g.l5_epoch)
            return jsonify(epoch=g.l5_epoch, slots=rs, completed=completed(rs), gates=gates(c))

    @bp.get('/gates')
    @auth()
    def get_gates():
        with connection() as c:
            return jsonify(gates=gates(c))

    @bp.put('/record/<slot>')
    @auth()
    def save(slot):
        if slot not in SLOTS:
            raise ValueError('未知作业项目')
        b = body(LEGACY_LIMIT if slot == 'legacy' else 768*1024 if slot=='terrain' else LIMIT)
        if b.get('epoch') != g.l5_epoch:
            return jsonify(error='账号版本变化，已保留本机作业，请先导出并联系教师', code='epoch'), 409
        op, rev, submitted, value = b.get('operation'), b.get('revision'), b.get('submitted'), b.get('value')
        if not isinstance(op, str) or not 12 <= len(op) <= 100 or type(rev) is not int or rev < 0 or type(submitted) is not bool:
            raise ValueError('作业版本格式错误')
        validate(slot, value, submitted)
        raw = packed(value)
        digest = hashlib.sha256(packed([slot, rev, submitted, value]).encode()).hexdigest()
        with connection() as c:
            c.execute('BEGIN IMMEDIATE')
            # Recheck account inside the write transaction (reset/save race).
            now_user = c.execute('SELECT disabled,auth_version,account_epoch33 FROM users WHERE username=?', (g.l5_user,)).fetchone()
            if not now_user or now_user['disabled'] or now_user['auth_version'] != session.get('auth_version') or now_user['account_epoch33'] != g.l5_epoch:
                return jsonify(error='账号状态已变化', code='epoch'), 409
            receipt = c.execute('SELECT digest,revision FROM lesson5_receipts60 WHERE username=? AND epoch=? AND operation=?', (g.l5_user, g.l5_epoch, op)).fetchone()
            if receipt:
                if receipt['digest'] != digest:
                    return jsonify(error='提交编号已被另一份内容使用'), 409
                return jsonify(ok=True, revision=receipt['revision'], operation=op, replay=True)
            prior = c.execute('SELECT * FROM lesson5_records60 WHERE username=? AND epoch=? AND slot=?', (g.l5_user, g.l5_epoch, slot)).fetchone()
            current = prior['revision'] if prior else 0
            if current != rev:
                return jsonify(error='另一台设备已更新本项作业，请先选择保留哪一份', code='conflict', revision=current, value=json.loads(prior['payload']), submitted=bool(prior['submitted'])), 409
            # Drafts always save, including after a teacher closes a stage.
            if submitted and slot not in ('ai', 'legacy') and not gates(c)[STAGE[slot]]:
                return jsonify(error='教师尚未开放本环节；草稿已保留，请开放后重新提交', code='gate'), 423
            if submitted and slot == 'reflection' and not completed(records(c, g.l5_user, g.l5_epoch))[:3] == [True, True, True]:
                return jsonify(error='请先提交地势初判、三种方案和会商修订'), 400
            if submitted and slot == 'reflection' and not records(c, g.l5_user, g.l5_epoch).get('terrain', {}).get('submitted'):
                return jsonify(error='请先提交三维路线定版'), 400
            if submitted and slot == 'reflection' and not records(c,g.l5_user,g.l5_epoch).get('finalmap',{}).get('submitted'):
                return jsonify(error='请先提交最终治淮路线图'),400
            c.execute('INSERT INTO lesson5_records60(username,epoch,slot,revision,payload,submitted) VALUES(?,?,?,?,?,?) ON CONFLICT(username,epoch,slot) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,submitted=excluded.submitted,updated_at=CURRENT_TIMESTAMP', (g.l5_user, g.l5_epoch, slot, rev + 1, raw, int(submitted)))
            c.execute('INSERT INTO lesson5_receipts60 VALUES(?,?,?,?,?)', (g.l5_user, g.l5_epoch, op, digest, rev + 1))
            if submitted:
                c.execute('INSERT INTO lesson5_history60(username,epoch,slot,revision,payload) VALUES(?,?,?,?,?)', (g.l5_user, g.l5_epoch, slot, rev + 1, raw))
            c.commit()
        return jsonify(ok=True, revision=rev + 1, operation=op)

    def room_view(c, room, after=0):
        members = [r[0] for r in c.execute('SELECT m.username FROM lesson5_members60 m JOIN users u ON u.username=m.username AND u.account_epoch33=m.epoch WHERE m.room=? AND u.disabled=0 ORDER BY m.rowid', (room,))]
        rows = c.execute('SELECT * FROM lesson5_messages60 WHERE room=? AND id>? ORDER BY id LIMIT 80', (room, after)).fetchall()
        messages = [dict(id=r['id'], username=r['username'], operation=r['operation'], text=r['text'], drawing=json.loads(r['drawing']) if r['drawing'] else None, created_at=r['created_at']) for r in rows]
        return dict(room=room, members=members, messages=messages, cursor=messages[-1]['id'] if messages else after)

    @bp.route('/room', methods=['GET', 'POST'])
    @auth()
    def room():
        b = body() if request.method == 'POST' else {}
        after = request.args.get('after', '0')
        if not after.isdigit() or len(after) > 15:
            raise ValueError('消息游标错误')
        after = int(after)
        action = b.get('action')
        if request.method == 'POST' and action not in ('join', 'leave', 'send'):
            raise ValueError('未知小组操作')
        with connection() as c:
            if request.method == 'POST':
                c.execute('BEGIN IMMEDIATE')
            sid = str(setting(c, 'classroom_session', 'default'))
            u, e = g.l5_user, g.l5_epoch
            member = c.execute('SELECT room FROM lesson5_members60 WHERE username=? AND epoch=? AND class_session=?', (u, e, sid)).fetchone()
            rid = member['room'] if member else None
            if action == 'leave':
                c.execute('DELETE FROM lesson5_members60 WHERE username=? AND epoch=? AND class_session=?', (u, e, sid)); c.commit()
                return jsonify(room=None, members=[], messages=[], cursor=0)
            if action == 'join' and not rid:
                c.execute('DELETE FROM lesson5_members60 WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username=lesson5_members60.username AND u.account_epoch33=lesson5_members60.epoch AND u.disabled=0)')
                available = c.execute('SELECT r.id FROM lesson5_rooms60 r LEFT JOIN lesson5_members60 m ON m.room=r.id WHERE r.class_session=? AND NOT EXISTS(SELECT 1 FROM lesson5_visits60 v WHERE v.room=r.id AND v.username=? AND v.epoch=?) GROUP BY r.id HAVING count(m.username)<4 ORDER BY random() LIMIT 1', (sid, u, e)).fetchone()
                rid = available[0] if available else secrets.token_hex(8)
                if not available:
                    c.execute('INSERT INTO lesson5_rooms60 VALUES(?,?)', (rid, sid))
                c.execute('INSERT INTO lesson5_members60 VALUES(?,?,?,?)', (u, e, sid, rid))
                c.execute('INSERT OR IGNORE INTO lesson5_visits60 VALUES(?,?,?)', (u, e, rid))
            if action == 'send':
                if not rid or b.get('room') != rid:
                    return jsonify(error='小组已变化，请重新进入讨论室'), 409
                op, text, drawing = b.get('operation'), b.get('text', ''), b.get('drawing')
                if not isinstance(op, str) or not 12 <= len(op) <= 100 or not isinstance(text, str) or len(text) > 3000 or not (text.strip() or drawing):
                    raise ValueError('请填写消息或选择一张作图')
                if drawing is not None:
                    valid_drawing(drawing)
                prior = c.execute('SELECT * FROM lesson5_messages60 WHERE username=? AND epoch=? AND operation=?', (u, e, op)).fetchone()
                raw_drawing = packed(drawing) if drawing is not None else None
                if prior and (prior['room'] != rid or prior['text'] != text.strip() or prior['drawing'] != raw_drawing):
                    return jsonify(error='消息编号冲突，请重新发送'), 409
                if not prior:
                    c.execute('INSERT INTO lesson5_messages60(room,username,epoch,operation,text,drawing) VALUES(?,?,?,?,?,?)', (rid, u, e, op, text.strip(), raw_drawing))
            if request.method == 'POST':
                c.commit()
            return jsonify(**room_view(c, rid, after)) if rid else jsonify(room=None, members=[], messages=[], cursor=0)

    @bp.route('/teacher/gates', methods=['GET', 'POST'])
    @auth(True)
    def teacher_gates():
        with connection() as c:
            if request.method == 'POST':
                v = body().get('gates')
                if not isinstance(v, list) or len(v) != 4 or any(type(x) is not bool for x in v):
                    raise ValueError('请设置四个环节的开放状态')
                c.execute('BEGIN IMMEDIATE')
                old = setting(c, 'gates', {}); old[COURSE] = v
                c.execute('INSERT INTO settings(key,value_json) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json', ('gates', packed(old))); c.commit()
            return jsonify(gates=gates(c))

    @bp.get('/teacher/summary')
    @auth(True)
    def summary():
        with connection() as c:
            rows = c.execute("SELECT u.username,r.slot,r.submitted,r.revision,r.updated_at,CASE WHEN r.slot='legacy' THEN json_extract(r.payload,'$.huaihe.completed') ELSE NULL END AS completed_legacy FROM users u LEFT JOIN lesson5_records60 r ON u.username=r.username AND u.account_epoch33=r.epoch WHERE u.disabled=0 ORDER BY u.username").fetchall()
            students = {}
            for r in rows:
                s = students.setdefault(r['username'], dict(username=r['username'], slots={}))
                if r['slot']:
                    s['slots'][r['slot']] = dict(submitted=bool(r['submitted']), revision=r['revision'], updated_at=r['updated_at'])
                    if r['slot'] == 'legacy':
                        s['slots'][r['slot']]['completed_legacy'] = json.loads(r['completed_legacy'] or '[]')
            for s in students.values():
                s['completed'] = completed(s['slots'])
            return jsonify(students=list(students.values()), gates=gates(c))

    @bp.get('/teacher/student/<username>')
    @auth(True)
    def student_detail(username):
        with connection() as c:
            c.execute('BEGIN')
            u = c.execute('SELECT account_epoch33 FROM users WHERE username=? AND disabled=0', (username,)).fetchone()
            if not u:
                return jsonify(error='学生账号不存在'), 404
            e = u[0]
            rs = records(c, username, e)
            history = [dict(slot=r['slot'], revision=r['revision'], value=json.loads(r['payload']), created_at=r['created_at']) for r in c.execute('SELECT * FROM lesson5_history60 WHERE username=? AND epoch=? ORDER BY created_at,revision', (username, e))]
            # Retain the student's own sent snapshots across previous rooms.
            messages = [dict(id=r['id'], room=r['room'], text=r['text'], drawing=json.loads(r['drawing']) if r['drawing'] else None, created_at=r['created_at']) for r in c.execute('SELECT * FROM lesson5_messages60 WHERE username=? AND epoch=? ORDER BY id', (username, e))]
            result = dict(username=username, epoch=e, basemap=BASEMAP, slots=rs, history=history,
                          messages=messages, completed=completed(rs), feedback=feedback(c, COURSE, username))
        return export_response(result)

    from .lesson5_play63 import install_play
    install_play(bp,auth,body,db_path)
    app.register_blueprint(bp)
