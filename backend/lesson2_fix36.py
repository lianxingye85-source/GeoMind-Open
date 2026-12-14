"""Second-lesson pace, teacher discussion archive and fair casual PK; additive tables only."""
import json, math, secrets, time
from functools import wraps
from urllib.parse import urlsplit
from flask import request, session, jsonify
from .lesson2_pk37 import make_questions, PACKS, BANK_VERSION

VERSION='43.0.0'

def install(app, db, student_required, teacher_required):
    with db() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS lesson2_pk_presence40(
          username TEXT NOT NULL, token TEXT NOT NULL, expires REAL NOT NULL,
          PRIMARY KEY(username,token));
        CREATE TABLE IF NOT EXISTS lesson2_pace36(session_id TEXT PRIMARY KEY, state_json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS lesson2_pk36(code TEXT PRIMARY KEY, session_id TEXT NOT NULL,
          state_json TEXT NOT NULL, updated_at REAL NOT NULL);
        CREATE INDEX IF NOT EXISTS lesson2_pk36_session ON lesson2_pk36(session_id,updated_at);
        ''')

    def active(c):
        x=c.execute("SELECT value_json FROM settings WHERE key='classroom_session'").fetchone()
        return json.loads(x[0]) if x else ''
    def pace(c):
        # Compatibility endpoint: no second set of stage or PK switches.
        return dict(session=active(c),maxStage=4,hold=False,until=0,pkEnabled=True)
    def auth(fn):
        @wraps(fn)
        def wrap(*a,**kw):
            if session.get('role')=='teacher':return fn(*a,**kw)
            if session.get('role')!='student' or not session.get('username'):return jsonify(error='请先登录。'),401
            with db() as c:
                u=c.execute('SELECT disabled FROM users WHERE username=?',(session['username'],)).fetchone()
            if not u or u['disabled']:return jsonify(error='账号不可用。'),403
            return fn(*a,**kw)
        return wrap
    def body():
        origin=request.headers.get('Origin')
        if request.headers.get('Sec-Fetch-Site')=='cross-site' or (origin and urlsplit(origin).netloc!=request.host):
            raise ValueError('请在本站页面提交。')
        b=request.get_json(silent=True)
        if not request.is_json or not isinstance(b,dict):raise ValueError('提交格式错误。')
        return b
    def write_room(c,r):
        c.execute('INSERT INTO lesson2_pk36 VALUES(?,?,?,?) ON CONFLICT(code) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at',
                  (r['code'],r['session'],json.dumps(r,ensure_ascii=False),time.time()))
    def update_room(r,p):
        now=time.time()
        if r['status'] in ['done','cancelled']:return
        if r['session']!=p['session']:
            r['status']='cancelled';r['reason']='课堂轮次已更新，本局结束。';return
        if r['status'] in ['waiting','ready']:
            if now-r.get('pairedAt',r['created'])>300:r['status']='cancelled';r['reason']='匹配或确认等待超过5分钟，请重新参加。'
            return
        if now<r['start']:return
        for player in r['players']:
            while player['index']<8 and now>=player['issued']+15:
                player['answers'].append(dict(choice=None,correct=False,ms=15000));player['index']+=1;player['issued']+=15
        if all(x['index']==8 for x in r['players']):r['status']='done'
    def view(r):
        me=next(x for x in r['players'] if x['name']==session['username']);done=r['status']=='done';now=time.time()
        players=[dict(seat=i+1,mine=x is me,answered=x['index'],ready=bool(x.get('ready')),
                      **(dict(correct=sum(a['correct'] for a in x['answers']),seconds=math.floor(sum(a['ms'] for a in x['answers'])/1000+.5)) if done else {})) for i,x in enumerate(r['players'])]
        result=None
        if done:
            scores=[(x['correct'],-x['seconds']) for x in players]
            result='单人练习完成' if len(scores)==1 else '平局' if scores[0]==scores[1] else f'席位{scores.index(max(scores))+1}胜出'
        q=None
        if r['status']=='running' and now>=r['start'] and me['index']<8:
            item=r['questions'][me['index']];q=dict(index=me['index'],text=item['text'],options=item['options'],deadline=me['issued']+15)
        review=[dict(text=q['text'],options=q['options'],correct=q['correct'],explanation=q['explanation'],chosen=a['choice']) for q,a in zip(r['questions'],me['answers'])] if done else []
        return dict(code=r['code'],pack=r['pack'],status=r['status'],reason=r.get('reason',''),start=r.get('start',0),serverNow=now,players=players,question=q,result=result,review=review)

    @app.get('/api/lesson2-fix43/health')
    @app.get('/api/lesson2-fix39/health')
    @app.get('/api/lesson2-fix38/health')
    @app.get('/api/lesson2-fix37/health')
    @app.get('/api/lesson2-fix36/health')
    def health36():
        with db() as c:c.execute('SELECT session_id FROM lesson2_pace36 LIMIT 1')
        return jsonify(ok=True,version=VERSION,bank=BANK_VERSION)

    @app.get('/api/lesson2-fix36/pace')
    @auth
    def pace36():
        with db() as c:p=pace(c)
        return jsonify(ok=True,**p,serverNow=time.time())

    @app.post('/api/lesson2-fix36/control')
    @teacher_required
    def control36():
        return jsonify(error='第二课已使用总署调度台的案卷控制；小游戏无需教师开放。请刷新页面。'),410

    @app.post('/api/lesson2-fix36/pk-presence')
    @student_required
    @auth
    def pk_presence40():
        try:
            b=body();token=b.get('token')
            if not isinstance(token,str) or not 16<=len(token)<=80 or type(b.get('open')) is not bool:
                raise ValueError('游戏状态格式错误。')
            with db() as c:
                c.execute('DELETE FROM lesson2_pk_presence40 WHERE expires<?',(time.time(),))
                if b['open']:
                    c.execute('INSERT INTO lesson2_pk_presence40 VALUES(?,?,?) ON CONFLICT(username,token) DO UPDATE SET expires=excluded.expires',
                              (session['username'],token,time.time()+45))
                else:c.execute('DELETE FROM lesson2_pk_presence40 WHERE username=? AND token=?',(session['username'],token))
            return jsonify(ok=True)
        except ValueError as e:return jsonify(error=str(e)),400

    @app.before_request
    def no_ai_during_pk38():
        if request.path!='/api/ai' or session.get('role')!='student':return None
        with db() as c:
            if c.execute('SELECT 1 FROM lesson2_pk_presence40 WHERE username=? AND expires>?',(session['username'],time.time())).fetchone():
                return jsonify(error={'message':'PK游戏界面中AI助手暂时停用；退出游戏后恢复。'}),409
            p=pace(c)
            for row in c.execute('SELECT state_json FROM lesson2_pk36 WHERE session_id=?',(p['session'],)).fetchall():
                r=json.loads(row[0]);update_room(r,p)
                if r['status'] in ['waiting','ready','running'] and any(x['name']==session.get('username') for x in r['players']):
                    return jsonify(error={'message':'匹配或PK进行中，AI助手暂时停用；结束本局后恢复。'}),409
        return None

    @app.get('/api/lesson2-fix36/discussions')
    @teacher_required
    def discussions36():
        # Keyset pagination: no hidden 150-message ceiling in teacher archive.
        try:after=max(0,int(request.args.get('after','0')))
        except ValueError:return jsonify(error='页码无效。'),400
        with db() as c:
            sessions=[x[0] for x in c.execute('SELECT DISTINCT session_id FROM lesson2_messages35 ORDER BY session_id')]
            sid=request.args.get('session') or active(c);group=request.args.get('group','')
            groups=[x[0] for x in c.execute('SELECT DISTINCT group_code FROM lesson2_messages35 WHERE session_id=? ORDER BY group_code',(sid,))]
            sql='SELECT * FROM lesson2_messages35 WHERE session_id=? AND id>?';args=[sid,after]
            if group:sql+=' AND group_code=?';args.append(group)
            rows=c.execute(sql+' ORDER BY id LIMIT 201',args).fetchall();more=len(rows)>200;rows=rows[:200]
            messages=[dict(id=x['id'],group=x['group_code'],username=x['username'],kind=x['kind'],content=json.loads(x['content']),time=x['created_at']+'Z') for x in rows]
        return jsonify(ok=True,session=sid,sessions=list(dict.fromkeys([sid,*sessions])),groups=groups,messages=messages,hasMore=more,nextAfter=rows[-1]['id'] if rows else after)

    @app.get('/api/lesson2-fix38/pk-report')
    @teacher_required
    def pk_report38():
        try:offset=max(0,int(request.args.get('offset','0')))
        except ValueError:return jsonify(error='页码无效。'),400
        with db() as c:
            c.execute('BEGIN IMMEDIATE')
            p=pace(c);sid=request.args.get('session') or p['session'];who=request.args.get('student','')
            sessions=[x[0] for x in c.execute('SELECT DISTINCT session_id FROM lesson2_pk36 ORDER BY session_id')]
            rows=c.execute('SELECT state_json FROM lesson2_pk36 WHERE session_id=? ORDER BY updated_at DESC,code',(sid,)).fetchall()
            rooms=[];names=set();students={};questions={}
            for row in rows:
                r=json.loads(row[0])
                before=json.dumps(r,ensure_ascii=False)
                update_room(r,p)
                if json.dumps(r,ensure_ascii=False)!=before:write_room(c,r)
                for player in r['players']:names.add(player['name'])
                selected=[x for x in r['players'] if not who or x['name']==who]
                if not selected:continue
                detail=[]
                for player in selected:
                    answers=[]
                    for i,(q,a) in enumerate(zip(r['questions'],player['answers'])):
                        answers.append(dict(index=i+1,id=q.get('id',q['text']),text=q['text'],choice='超时未答' if a['choice'] is None else q['options'][a['choice']],answer=q['options'][q['correct']],correct=a['correct'],seconds=round(a['ms']/1000,3)))
                        if r['status']=='done':
                            key=q.get('id',q['text']);z=questions.setdefault(key,dict(id=key,text=q['text'],total=0,correct=0,ms=0))
                            z['total']+=1;z['correct']+=int(a['correct']);z['ms']+=a['ms']
                    total=len(answers);correct=sum(a['correct'] for a in answers);ms=sum(a['ms'] for a in player['answers'])
                    detail.append(dict(username=player['name'],answered=total,total=8,correct=correct,accuracy=round(correct/8*100,2) if r['status']=='done' else None,seconds=round(ms/1000,3),answers=answers))
                    if r['status']=='done':
                        z=students.setdefault(player['name'],dict(username=player['name'],rounds=0,total=0,correct=0,ms=0))
                        z['rounds']+=1;z['total']+=8;z['correct']+=correct;z['ms']+=ms
                rooms.append(dict(code=r['code'],pack=r['pack'],status=r['status'],created=r['created'],players=detail))
            def summary(z):
                return {k:v for k,v in z.items() if k!='ms'}|dict(accuracy=round(z['correct']/z['total']*100,2) if z['total'] else 0,seconds=round(z['ms']/1000,3))
            overall=dict(total=sum(x['total'] for x in students.values()),correct=sum(x['correct'] for x in students.values()),ms=sum(x['ms'] for x in students.values()))
        return jsonify(ok=True,session=sid,sessions=list(dict.fromkeys([sid,*sessions])),students=sorted(names),overall=summary(overall),byStudent=[summary(x) for x in students.values()],byQuestion=[summary(x) for x in questions.values()],matches=rooms[offset:offset+50],hasMore=offset+50<len(rooms),nextOffset=offset+50,count=len(rooms))

    @app.post('/api/lesson2-fix36/pk')
    @student_required
    @auth
    def pk36():
        try:
            b=body();name=session['username'];action=b.get('action')
            with db() as c:
                c.execute('BEGIN IMMEDIATE');p=pace(c)
                if b.get('session')!=p['session']:return jsonify(error='课堂轮次已变化，请刷新。'),409
                if action in ['create','match']:
                    if b.get('pack') not in PACKS or (action=='create' and b.get('mode') not in ['solo','duel']):raise ValueError('请选择题包与模式。')
                    rows=c.execute('SELECT state_json FROM lesson2_pk36 WHERE session_id=? ORDER BY updated_at,code',(p['session'],)).fetchall()
                    for row in rows:
                        old=json.loads(row[0]);update_room(old,p)
                        if old['status'] not in ['done','cancelled'] and any(x['name']==name for x in old['players']):
                            write_room(c,old);return jsonify(ok=True,**view(old))
                    if action=='match':
                        # Transaction holds the pairing lock; concurrent requests cannot create a third seat.
                        for row in rows:
                            old=json.loads(row[0]);update_room(old,p)
                            if old.get('autoMatch') and old.get('bank')==BANK_VERSION and old.get('protocol')==38 and old['pack']==b['pack'] and old['status']=='waiting' and len(old['players'])==1:
                                old['players'].append(dict(name=name,index=0,issued=0,answers=[]))
                                old.update(status='ready',pairedAt=time.time())
                                write_room(c,old);return jsonify(ok=True,**view(old))
                    code=secrets.token_hex(3).upper()
                    while c.execute('SELECT code FROM lesson2_pk36 WHERE code=?',(code,)).fetchone():code=secrets.token_hex(3).upper()
                    r=dict(protocol=38,code=code,session=p['session'],pack=b['pack'],bank=BANK_VERSION,autoMatch=action=='match',status='waiting',created=time.time(),questions=make_questions(secrets.randbits(64),b['pack']),players=[dict(name=name,index=0,issued=0,answers=[])])
                    if action=='create' and b.get('mode')=='solo':r.update(status='running',start=time.time()+4);r['players'][0]['issued']=r['start']
                else:
                    code=str(b.get('code','')).upper();row=c.execute('SELECT state_json FROM lesson2_pk36 WHERE code=? AND session_id=?',(code,p['session'])).fetchone()
                    if not row:return jsonify(error='房间不存在或已换课堂。'),404
                    r=json.loads(row[0]);update_room(r,p);me=next((x for x in r['players'] if x['name']==name),None)
                    if action=='join':
                        if not me:
                            if r['status']!='waiting' or len(r['players'])!=1:return jsonify(error='房间已满或已结束。'),409
                            for other in c.execute('SELECT state_json FROM lesson2_pk36 WHERE session_id=? AND code<>?',(p['session'],code)).fetchall():
                                existing=json.loads(other[0]);update_room(existing,p)
                                if existing['status'] not in ['done','cancelled'] and any(x['name']==name for x in existing['players']):
                                    return jsonify(error='请先结束或退出你当前的比赛。'),409
                            r['players'].append(dict(name=name,index=0,issued=0,answers=[]));r.update(status='ready',pairedAt=time.time())
                        me=next(x for x in r['players'] if x['name']==name)
                    elif not me:return jsonify(error='你不是本局参与者。'),403
                    if action=='ready':
                        if r['status']=='waiting':return jsonify(error='另一位同学尚未加入，请稍候。'),409
                        if r['status']=='ready':
                            me['ready']=True
                            if len(r['players'])==2 and all(x.get('ready') for x in r['players']):
                                r.update(status='running',start=time.time()+3)
                                for x in r['players']:x['issued']=r['start']
                    elif action=='finish':
                        if r['status'] not in ['done','cancelled']:return jsonify(error='本局尚未结束，请先退出本局。'),409
                        me['finished']=True
                    elif action=='answer':
                        if type(b.get('index')) is not int or type(b.get('choice')) is not int or b['choice'] not in range(4):raise ValueError('答案格式错误。')
                        if r['status']=='running' and time.time()>=r['start'] and b['index']==me['index'] and me['index']<8:
                            if b['choice']>=len(r['questions'][me['index']]['options']):raise ValueError('选项无效。')
                            q=r['questions'][me['index']];ms=max(0,min(15000,round((time.time()-me['issued'])*1000)))
                            me['answers'].append(dict(choice=b['choice'],correct=b['choice']==q['correct'],ms=ms));me['index']+=1;me['issued']=time.time()
                        # Duplicate/stale submissions never count twice.
                    elif action=='leave':
                        if r['status'] not in ['done','cancelled']:r.update(status='cancelled',reason='一方退出，本局取消，不判胜负。')
                    elif action not in ['join','poll']:raise ValueError('不支持的操作。')
                update_room(r,p);write_room(c,r)
                return jsonify(ok=True,**view(r))
        except ValueError as e:return jsonify(error=str(e)),400
