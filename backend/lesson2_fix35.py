"""CASE002 only: additive discussion storage. Existing lessons/routes are untouched."""
import json
from urllib.parse import urlsplit
from flask import jsonify, request, session

VERSION = '35.0.0'

def install(app, db, student_required):
    with db() as conn:
        conn.executescript('''
            CREATE TABLE IF NOT EXISTS lesson2_messages35 (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              session_id TEXT NOT NULL, group_code TEXT NOT NULL,
              username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
              kind TEXT NOT NULL CHECK(kind IN ('message','result','personal')),
              content TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE INDEX IF NOT EXISTS lesson2_messages35_room
              ON lesson2_messages35(session_id, group_code, id);
        ''')

    def member(conn, token):
        row = conn.execute('SELECT * FROM classroom_members WHERE token=? AND username=?',
                           (token, session.get('username'))).fetchone()
        active = conn.execute("SELECT value_json FROM settings WHERE key='classroom_session'").fetchone()
        if not row or not active or row['session_id'] != json.loads(active['value_json']):
            return None
        return row

    def room(conn, m):
        members = conn.execute('''SELECT c.username,c.join_order FROM classroom_members c
            JOIN users u ON u.username=c.username WHERE c.session_id=? AND c.group_code=?
            AND u.disabled=0 ORDER BY c.join_order''', (m['session_id'], m['group_code'])).fetchall()
        seats = {x['username']: i+1 for i, x in enumerate(members)}
        messages = conn.execute('''SELECT * FROM lesson2_messages35 WHERE session_id=?
            AND group_code=? ORDER BY id DESC LIMIT 150''', (m['session_id'], m['group_code'])).fetchall()[::-1]
        return dict(course='CASE002', session=m['session_id'], group=m['group_code'],
                    members=[dict(seat=i+1, mine=x['username']==session['username']) for i,x in enumerate(members)],
                    messages=[dict(id=x['id'], seat=seats.get(x['username'], '?'),
                                   mine=x['username']==session['username'], kind=x['kind'],
                                   content=json.loads(x['content']), time=x['created_at']+'Z') for x in messages])

    @app.get('/api/lesson2-fix35/health')
    def lesson2_health35():
        with db() as conn:
            conn.execute('SELECT id FROM lesson2_messages35 LIMIT 1').fetchall()
        return jsonify(ok=True, version=VERSION, course='CASE002')

    @app.get('/api/lesson2-fix35/room')
    @student_required
    def lesson2_room35():
        with db() as conn:
            m=member(conn, request.args.get('token',''))
            if m is None: return jsonify(error='小组身份或课堂轮次已变化，请重新加入。'),403
            return jsonify(**room(conn,m))

    @app.post('/api/lesson2-fix35/message')
    @student_required
    def lesson2_message35():
        origin=request.headers.get('Origin')
        if request.headers.get('Sec-Fetch-Site')=='cross-site' or (origin and urlsplit(origin).netloc!=request.host):
            return jsonify(error='请在本站页面提交。'),403
        b=request.get_json(silent=True)
        if not request.is_json or not isinstance(b,dict): return jsonify(error='提交格式错误。'),400
        kind=b.get('kind'); content=b.get('content')
        if kind=='message':
            if not isinstance(content,str) or not 2<=len(content.strip())<=1200:
                return jsonify(error='发言须为2—1200字。'),400
            content=content.strip()
        elif kind=='result':
            if not isinstance(content,dict): return jsonify(error='请填写小组成果。'),400
            if content.get('schema')==37:
                if content.get('national') not in ['格局延续','明显改变','证据不足'] or content.get('internal') not in ['出现变化','变化不明显','证据不足']:
                    return jsonify(error='请完成两项小组意见选择。'),400
                if not isinstance(content.get('process'),str) or not 6<=len(content['process'].strip())<=1200:
                    return jsonify(error='讨论过程须为6—1200字。'),400
                content=dict(schema=37,national=content['national'],internal=content['internal'],process=content['process'].strip())
            else:
                keys=['claim','evidence','question','boundary']
                if any(not isinstance(content.get(k),str) or not 2<=len(content[k].strip())<=400 for k in keys):
                    return jsonify(error='旧版成果的结论、证据、疑问和范围各须2—400字。'),400
                content={k:content[k].strip() for k in keys}
        elif kind=='personal':
            if not isinstance(content,dict) or any(not isinstance(content.get(k),str) or not 1<=len(content[k])<=500
                                                for k in ['national','internal','reason']):
                return jsonify(error='个人判断格式错误。'),400
            content={k:content[k] for k in ['national','internal','reason']}
        else: return jsonify(error='不支持的第二课记录类型。'),400
        with db() as conn:
            m=member(conn,str(b.get('token','')))
            if m is None: return jsonify(error='小组身份或课堂轮次已变化，请重新加入。'),403
            conn.execute('INSERT INTO lesson2_messages35(session_id,group_code,username,kind,content) VALUES(?,?,?,?,?)',
                         (m['session_id'],m['group_code'],session['username'],kind,json.dumps(content,ensure_ascii=False)))
            conn.commit()
            return jsonify(ok=True, **room(conn,m))
