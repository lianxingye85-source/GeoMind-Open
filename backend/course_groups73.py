"""R73 course-local discussion rounds. Never rotates classroom_session or writes old tables."""
import json
import secrets
from urllib.parse import urlsplit
from flask import jsonify, request, session

COURSES = ('CASE001', 'CASE002', 'CASE003')

def install(app, db, student_required, teacher_required):
    with db() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS course_rounds73(course TEXT PRIMARY KEY,round TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS course_members73(
          course TEXT NOT NULL,round TEXT NOT NULL,username TEXT NOT NULL,epoch TEXT NOT NULL,
          group_code TEXT NOT NULL,join_order INTEGER NOT NULL,token TEXT UNIQUE NOT NULL,
          PRIMARY KEY(course,round,username,epoch));
        CREATE TABLE IF NOT EXISTS course_messages73(
          id INTEGER PRIMARY KEY AUTOINCREMENT,course TEXT NOT NULL,round TEXT NOT NULL,
          group_code TEXT NOT NULL,username TEXT NOT NULL,epoch TEXT NOT NULL,
          kind TEXT NOT NULL,content TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE INDEX IF NOT EXISTS course_messages73_room ON course_messages73(course,round,group_code,id);
        ''')
        for key in COURSES:
            c.execute('INSERT OR IGNORE INTO course_rounds73 VALUES(?,?)',(key,secrets.token_hex(16)))

    def active(c, course):
        row=c.execute('SELECT round FROM course_rounds73 WHERE course=?',(course,)).fetchone()
        return row[0] if row else None
    def setting(c, key, default):
        row=c.execute('SELECT value_json FROM settings WHERE key=?',(key,)).fetchone()
        return json.loads(row[0]) if row else default
    def status(c, course):
        return dict(course=course,mode='classroom',session=active(c,course),groupSize=4,
                    classroomSession=setting(c,'classroom_session',''),
                    canManage=session.get('role')=='teacher',gates=setting(c,'gates',{}),courses=setting(c,'courses',{}))
    def body():
        origin=request.headers.get('Origin')
        if request.headers.get('Sec-Fetch-Site')=='cross-site' or (origin and urlsplit(origin).netloc!=request.host):
            raise ValueError('请在本站页面提交。')
        b=request.get_json(silent=True)
        if not request.is_json or not isinstance(b,dict):raise ValueError('提交格式错误。')
        return b
    def account(c):
        r=c.execute('SELECT disabled,account_epoch33 FROM users WHERE username=?',(session.get('username'),)).fetchone()
        return r['account_epoch33'] if r and not r['disabled'] else None
    def member(c, course, token):
        epoch=account(c)
        if epoch is None:return None
        return c.execute('SELECT * FROM course_members73 WHERE course=? AND round=? AND username=? AND epoch=? AND token=?',
                         (course,active(c,course),session.get('username'),epoch,token)).fetchone()
    def room(c,m):
        people=c.execute('SELECT * FROM course_members73 m JOIN users u ON u.username=m.username AND u.account_epoch33=m.epoch WHERE m.course=? AND m.round=? AND m.group_code=? AND u.disabled=0 ORDER BY m.join_order',
                         (m['course'],m['round'],m['group_code'])).fetchall()
        seats={(p['username'],p['epoch']):i+1 for i,p in enumerate(people)}
        rows=c.execute('SELECT * FROM course_messages73 WHERE course=? AND round=? AND group_code=? ORDER BY id DESC LIMIT 150',
                       (m['course'],m['round'],m['group_code'])).fetchall()[::-1]
        messages=[]
        for x in rows:
            val=json.loads(x['content']);mine=x['username']==m['username'] and x['epoch']==m['epoch']
            messages.append(dict(id=x['id'],course=m['course'],user=x['username'],name=x['username'],
                text=val if isinstance(val,str) else json.dumps(val,ensure_ascii=False),content=val,kind=x['kind'],
                seat=seats.get((x['username'],x['epoch']),'?'),mine=mine,time=x['created_at']+'Z'))
        return dict(course=m['course'],user=m['username'],nickname=m['username'],code=m['group_code'],group=m['group_code'],
                    order=m['join_order'],session=m['round'],token=m['token'],
                    members=[dict(user=p['username'],name=p['username'],order=p['join_order'],seat=i+1,mine=p['username']==m['username'] and p['epoch']==m['epoch']) for i,p in enumerate(people)],messages=messages)

    @app.before_request
    def disable_global_reset73():
        if request.path=='/api/classroom/new-session' and request.method=='POST':
            return jsonify(error='全平台重分组已停用。请使用所选课时的重新分组；其他课时和课堂开放状态保持原样。'),409

    @app.get('/api/course-groups73/<course>/status')
    def course_status73(course):
        if course not in COURSES:return jsonify(error='该课时使用独立讨论服务。'),404
        with db() as c:return jsonify(**status(c,course))

    @app.post('/api/course-groups73/<course>/join')
    @student_required
    def course_join73(course):
        if course not in COURSES:return jsonify(error='不支持的课时。'),404
        try:b=body()
        except ValueError as e:return jsonify(error=str(e)),400
        with db() as c:
            c.execute('BEGIN IMMEDIATE');sid=active(c,course);epoch=account(c)
            if epoch is None:return jsonify(error='学生账号已失效。'),401
            if b.get('session') and b['session']!=sid:return jsonify(error='本课时已重新分组，请重新加入。'),409
            who=session['username'];m=c.execute('SELECT * FROM course_members73 WHERE course=? AND round=? AND username=? AND epoch=?',(course,sid,who,epoch)).fetchone()
            if not m:
                order=c.execute('SELECT COALESCE(MAX(join_order),0)+1 FROM course_members73 WHERE course=? AND round=?',(course,sid)).fetchone()[0]
                c.execute('INSERT INTO course_members73 VALUES(?,?,?,?,?,?,?)',(course,sid,who,epoch,str((order-1)//4+1).zfill(2),order,secrets.token_urlsafe(32)))
                m=c.execute('SELECT * FROM course_members73 WHERE course=? AND round=? AND username=? AND epoch=?',(course,sid,who,epoch)).fetchone()
            return jsonify(**room(c,m))

    @app.get('/api/course-groups73/<course>/room')
    @student_required
    def course_room73(course):
        with db() as c:
            m=member(c,course,request.args.get('token',''))
            if not m:return jsonify(error='本课时小组身份已变化，请重新加入。'),403
            return jsonify(**room(c,m))

    @app.post('/api/course-groups73/<course>/message')
    @student_required
    def course_message73(course):
        try:
            b=body();kind=b.get('kind','message');value=b.get('content',b.get('text'))
            if kind=='message':
                if not isinstance(value,str) or not 1<=len(value.strip())<=2000:raise ValueError('请填写发言，最多2000字。')
                value=value.strip()
            elif course=='CASE002' and kind in ('result','personal'):
                if not isinstance(value,dict) or len(json.dumps(value,ensure_ascii=False))>5000:raise ValueError('小组成果格式错误或过长。')
                if kind=='personal' and any(not isinstance(value.get(k),str) or len(value[k])>500 for k in ('national','internal','reason')):raise ValueError('个人判断格式错误。')
                if kind=='result':
                    keys=('national','internal','process') if value.get('schema')==37 else ('claim','evidence','question','boundary')
                    if any(not isinstance(value.get(k),str) or not value[k].strip() or len(value[k])>1200 for k in keys):raise ValueError('请完整填写小组成果。')
            else:raise ValueError('不支持的讨论类型。')
        except ValueError as e:return jsonify(error=str(e)),400
        with db() as c:
            c.execute('BEGIN IMMEDIATE');m=member(c,course,str(b.get('token','')))
            if not m:return jsonify(error='本课时小组身份已变化，请重新加入。'),403
            c.execute('INSERT INTO course_messages73(course,round,group_code,username,epoch,kind,content) VALUES(?,?,?,?,?,?,?)',
                      (course,m['round'],m['group_code'],m['username'],m['epoch'],kind,json.dumps(value,ensure_ascii=False)))
            return jsonify(ok=True,**room(c,m))

    @app.post('/api/course-groups73/<course>/reset')
    @teacher_required
    def course_reset73(course):
        if course not in COURSES:return jsonify(error='请使用该课时的专用分组操作。'),404
        try:b=body()
        except ValueError as e:return jsonify(error=str(e)),400
        with db() as c:
            c.execute('BEGIN IMMEDIATE')
            if not b.get('session') or b['session']!=active(c,course):return jsonify(error='分组轮次已变化，请刷新后重试。'),409
            c.execute('UPDATE course_rounds73 SET round=? WHERE course=?',(secrets.token_hex(16),course))
            return jsonify(ok=True,**status(c,course))

    @app.get('/api/course-groups73/<course>/discussions')
    @teacher_required
    def course_archive73(course):
        if course not in COURSES:return jsonify(error='不支持的课时。'),404
        try:after=max(0,int(request.args.get('after','0')))
        except ValueError:return jsonify(error='分页参数错误。'),400
        with db() as c:
            sid=request.args.get('session') or active(c,course);group=request.args.get('group','')
            sessions=[x[0] for x in c.execute('SELECT DISTINCT round FROM course_messages73 WHERE course=? ORDER BY id DESC',(course,))]
            # Old CASE002 archives remain queryable through the original endpoint, without copying any rows.
            if course=='CASE002' and sid not in [active(c,course),*sessions]:
                from flask import redirect
                return redirect('/api/lesson2-fix36/discussions?'+request.query_string.decode(),code=307)
            if course=='CASE002':
                sessions.extend(x[0] for x in c.execute('SELECT DISTINCT session_id FROM lesson2_messages35 ORDER BY session_id'))
            groups=[x[0] for x in c.execute('SELECT DISTINCT group_code FROM course_messages73 WHERE course=? AND round=? ORDER BY group_code',(course,sid))]
            sql='SELECT * FROM course_messages73 WHERE course=? AND round=? AND id>?';args=[course,sid,after]
            if group:sql+=' AND group_code=?';args.append(group)
            rows=c.execute(sql+' ORDER BY id LIMIT 201',args).fetchall();more=len(rows)>200;rows=rows[:200]
            return jsonify(ok=True,course=course,session=sid,sessions=list(dict.fromkeys([active(c,course),*sessions])),groups=groups,
                messages=[dict(id=x['id'],group=x['group_code'],username=x['username'],kind=x['kind'],content=json.loads(x['content']),time=x['created_at']+'Z') for x in rows],hasMore=more,nextAfter=rows[-1]['id'] if rows else after)
