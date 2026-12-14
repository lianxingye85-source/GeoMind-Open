"""Lesson-scoped reads and transactional four-person vector discussion rooms."""
import hashlib,json,secrets,sqlite3,math
from flask import g,jsonify,request
from .course_archive import course_archives
from .export_io import export_response
COURSE='专题二·第二课时'
COURSES=['专题一·第一课时','专题一·第二课时','专题二·第一课时',COURSE,'专题三·第一课时','专题三·第二课时','专题四·第一课时','专题四·第二课时']
def packed(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def install(app,connection,load,student,teacher):
 if app.config.get('LESSON4_R54'):return
 app.config['LESSON4_R54']=True
 with connection() as c:
  c.executescript('''
  CREATE TABLE IF NOT EXISTS lesson4_rooms54(id TEXT PRIMARY KEY,class_session TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS lesson4_members54(class_session TEXT NOT NULL,username TEXT NOT NULL,epoch TEXT NOT NULL,room_id TEXT NOT NULL REFERENCES lesson4_rooms54(id),PRIMARY KEY(class_session,username,epoch));
  CREATE INDEX IF NOT EXISTS lesson4_member_room54 ON lesson4_members54(room_id);
  CREATE TABLE IF NOT EXISTS lesson4_messages54(id INTEGER PRIMARY KEY AUTOINCREMENT,room_id TEXT NOT NULL REFERENCES lesson4_rooms54(id),username TEXT NOT NULL,epoch TEXT NOT NULL,operation_id TEXT NOT NULL,kind TEXT NOT NULL,text TEXT NOT NULL,vector_json TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(username,epoch,operation_id));
  CREATE INDEX IF NOT EXISTS lesson4_message_room54 ON lesson4_messages54(room_id,id);
  CREATE TABLE IF NOT EXISTS lesson4_visits56(username TEXT NOT NULL,epoch TEXT NOT NULL,room_id TEXT NOT NULL,class_session TEXT NOT NULL,left_at TEXT,PRIMARY KEY(username,epoch,room_id));
  INSERT OR IGNORE INTO lesson4_visits56(username,epoch,room_id,class_session) SELECT username,epoch,room_id,class_session FROM lesson4_members54;
  ''')
 def setting(c,key,default):
  r=c.execute('SELECT value_json FROM settings WHERE key=?',(key,)).fetchone()
  return json.loads(r[0]) if r else default
 def room_view(c,room,after=0):
  members=[r[0] for r in c.execute('SELECT username FROM lesson4_members54 WHERE room_id=? ORDER BY rowid',(room,))]
  rows=c.execute('SELECT * FROM lesson4_messages54 WHERE room_id=? AND id>? ORDER BY id DESC LIMIT 100',(room,after)).fetchall()
  messages=[dict(id=r['id'],username=r['username'],operation_id=r['operation_id'],kind=r['kind'],text=r['text'],vector=json.loads(r['vector_json']) if r['vector_json'] else None,created_at=r['created_at']) for r in reversed(rows)]
  return dict(room=room,members=members,messages=messages,cursor=max([after]+[m['id'] for m in messages]))
 @app.get('/api/lesson4/health59')
 @app.get('/api/lesson4/health58')
 @app.get('/api/lesson4/health57')
 @app.get('/api/lesson4/health56')
 @app.get('/api/lesson4/health55')
 @app.get('/api/lesson4/health54')
 def health54():return jsonify(ok=True,version=59,drawings='vectors',groups=4)
 @app.route('/api/lesson4/room',methods=['GET','POST'])
 @student
 def room54():
  u,e=g.lesson4_user53,g.lesson4_epoch53
  body=request.get_json(silent=True) or {} if request.method=='POST' else {}
  if not isinstance(body,dict):return jsonify(error='消息格式错误'),400
  action=body.get('action','join')
  with connection() as c:
   if request.method=='POST':c.execute('BEGIN IMMEDIATE')
   sid=setting(c,'classroom_session','default')
   membership=c.execute('SELECT room_id FROM lesson4_members54 WHERE class_session=? AND username=? AND epoch=?',(sid,u,e)).fetchone()
   if request.method=='POST':
    if action=='leave':
     if body.get('room') and membership and membership[0]!=body['room']:return jsonify(error='小组已变化，请刷新后再退出'),409
     if membership:
      c.execute('UPDATE lesson4_visits56 SET left_at=CURRENT_TIMESTAMP WHERE username=? AND epoch=? AND room_id=?',(u,e,membership[0]))
      c.execute('DELETE FROM lesson4_members54 WHERE class_session=? AND username=? AND epoch=?',(sid,u,e))
     c.commit()
     return jsonify(room=None,members=[],messages=[],cursor=0)
    if body.get('room') and (not membership or membership[0]!=body['room']):return jsonify(error='小组已变化，请重新发送'),409
    gates=setting(c,'gates',{}).get(COURSE,[True,False,False,False])
    if len(gates)<3 or not gates[2]:return jsonify(error='教师尚未开放第三部分；已保存的作业不受影响'),403
    if not membership:
     if action!='join':return jsonify(error='请先加入讨论室'),409
     available=c.execute('''SELECT r.id FROM lesson4_rooms54 r LEFT JOIN lesson4_members54 m ON m.room_id=r.id WHERE r.class_session=? AND NOT EXISTS(SELECT 1 FROM lesson4_visits56 v WHERE v.username=? AND v.epoch=? AND v.room_id=r.id) GROUP BY r.id HAVING count(m.username)<4 ORDER BY random() LIMIT 1''',(sid,u,e)).fetchone()
     room=available[0] if available else secrets.token_hex(8)
     if not available:c.execute('INSERT INTO lesson4_rooms54(id,class_session) VALUES(?,?)',(room,sid))
     c.execute('INSERT INTO lesson4_members54 VALUES(?,?,?,?)',(sid,u,e,room))
     c.execute('INSERT OR IGNORE INTO lesson4_visits56(username,epoch,room_id,class_session) VALUES(?,?,?,?)',(u,e,room,sid))
    else:room=membership[0]
    if action in ('text','share'):
     op=body.get('operation_id','');text=body.get('text','')
     if not isinstance(op,str) or not 8<=len(op)<=100 or not isinstance(text,str) or len(text)>2000:return jsonify(error='消息过长或编号无效'),400
     if action=='text' and not text.strip():return jsonify(error='请填写讨论内容'),400
     old=c.execute('SELECT room_id FROM lesson4_messages54 WHERE username=? AND epoch=? AND operation_id=?',(u,e,op)).fetchone()
     if old and old[0]!=room:return jsonify(error='消息编号已用于其他讨论室'),409
     if not old:
      vector=None
      if action=='share':
       if 'marks' in body:marks=body['marks'];rev=None
       else:
        p,rev,_=load(c,u,e);marks=p.get('agricultureLesson2',{}).get('fields',{}).get('stage2Marks') or {}
       if not isinstance(marks,dict):return jsonify(error='四线图格式错误'),400
       if not all(isinstance(marks.get(k),list) and marks[k] for k in 'ABCD'):return jsonify(error='请先完成四条分界线'),409
       cleaned={}
       for k in 'ABCD':
        line=marks[k][0]
        if not isinstance(line,dict):return jsonify(error='笔画格式错误'),400
        points=line.get('points',[line])
        if not isinstance(points,list) or not 1<=len(points)<=10000:return jsonify(error='笔画点数无效'),400
        for point in points:
         if not isinstance(point,dict) or any(type(point.get(axis)) not in (int,float) or not math.isfinite(point[axis]) or not 0<=point[axis]<=1 for axis in ('x','y')):return jsonify(error='笔画坐标无效'),400
        cleaned[k]=[dict(type='line',points=[dict(x=p['x'],y=p['y']) for p in points],dashed=bool(line.get('dashed',False)))]
       marks=cleaned
       vector=dict(format='GeoMind-lines-54',base='/assets/1bd047f4297f71fba5b0.jpg',width=2048,height=1637,revision=rev,marks={k:marks[k][:1] for k in 'ABCD'})
      c.execute('INSERT INTO lesson4_messages54(room_id,username,epoch,operation_id,kind,text,vector_json) VALUES(?,?,?,?,?,?,?)',(room,u,e,op,action,text.strip(),packed(vector) if vector else None))
    elif action!='join':return jsonify(error='未知操作'),400
    c.commit()
   elif membership:room=membership[0]
   else:return jsonify(room=None,members=[],messages=[],cursor=0)
   try:after=max(0,int(request.args.get('after','0')))
   except ValueError:return jsonify(error='消息游标错误'),400
   return jsonify(**room_view(c,room,after))
 @app.get('/api/lesson4/teacher/discussion/<username>')
 @teacher
 def discussion54(username):
  with connection() as c:
   # Include historical rooms, tied to this account incarnation, for final export.
   rooms=c.execute('''SELECT DISTINCT m.room_id FROM lesson4_visits56 m JOIN users u ON u.username=m.username AND u.account_epoch33=m.epoch WHERE m.username=?''',(username,)).fetchall()
   result=[]
   for r in rooms:
    v=room_view(c,r[0]);v['messages']=[]
    for row in c.execute('SELECT * FROM lesson4_messages54 WHERE room_id=? ORDER BY id',(r[0],)):
     v['messages'].append(dict(id=row['id'],username=row['username'],kind=row['kind'],text=row['text'],vector=json.loads(row['vector_json']) if row['vector_json'] else None,created_at=row['created_at']))
    result.append(v)
   return jsonify(rooms=result)
 def overview59(c,name,epoch):
  paths=['$.agricultureLesson2.drawings','$.agricultureLesson2.fields.stage2Marks','$.agricultureLesson2.fields.lineVersions54','$.agricultureLesson2.fields.revisionDraft54','$.agricultureLesson2.fields.previousExtraLines54','$.agricultureLesson2.groupEvidence.A.marks','$.agricultureLesson2.groupEvidence.B.marks','$.agricultureLesson2.groupEvidence.C.marks','$.agricultureLesson2.groupEvidence.D.marks','$.agricultureLesson2.groupDrafts.A.marks','$.agricultureLesson2.groupDrafts.B.marks','$.agricultureLesson2.groupDrafts.C.marks','$.agricultureLesson2.groupDrafts.D.marks','$.case004.report.firstMap58','$.case004.report.finalMap57','$.lessonAI.history']
  placeholders=','.join('?' for _ in paths)
  r=c.execute('SELECT json_remove(payload_json,'+placeholders+'),revision,updated_at FROM lesson4_records53 WHERE username=? AND epoch=?',(*paths,name,epoch)).fetchone()
  if r:return json.loads(r[0]),r[1],r[2]
  r=c.execute("SELECT json_object('agricultureLesson2',json_extract(state_json,'$.agricultureLesson2'),'case004',json_extract(state_json,'$.investigationCasesV43.\"004\"'),'lessonAI',json_extract(state_json,'$.lessonAI.\"专题二·第二课时\"')),updated_at FROM student_states WHERE username=?",(name,)).fetchone()
  raw=r[0] if r else '{}'
  value=json.loads(c.execute('SELECT json_remove(?, '+placeholders+')',(raw,*paths)).fetchone()[0])
  return {k:value.get(k) or {} for k in ['agricultureLesson2','case004','lessonAI']},0,r[1] if r else ''
 @app.post('/api/teacher/course-students54')
 @teacher
 def course_students54():
  body=request.get_json(silent=True)
  if not isinstance(body,dict) or body.get('course') not in COURSES or not isinstance(body.get('known',{}),dict):return jsonify(error='请选择一个课时'),400
  course=body['course'];known=body.get('known',{})
  if len(known)>10000:return jsonify(error='名单过长'),400
  idx=COURSES.index(course);rootkeys={0:[],1:['topic1Lesson2'],2:['agriculture'],3:[],4:['huaihe'],5:['huaiheLesson2'],6:['defense'],7:['defense']}[idx]
  with connection() as c:
   c.execute('BEGIN')
   rows=c.execute('''SELECT u.username,u.account_epoch33,s.updated_at,u.created_at,s.revision AS legacy_revision,r.revision AS lesson_revision FROM users u JOIN student_states s USING(username) LEFT JOIN lesson4_records53 r ON r.username=u.username AND r.epoch=u.account_epoch33 WHERE u.disabled=0 ORDER BY u.username''').fetchall()
   students=[];tokens={}
   exporting = body.get('export') is True
   archives = course_archives(c, idx+1, course, rows) if exporting else {}
   # SQLite projects just the requested course; Python never loads all course snapshots.
   for row in rows:
    name=row['username'];token=hashlib.sha256(packed([59,course,bool(body.get('overview59')),row['account_epoch33'],row['legacy_revision'],row['updated_at'],row['lesson_revision'] if idx==3 else None]).encode()).hexdigest();tokens[name]=token
    if not exporting and known.get(name)==token:continue
    d=dict(name=name,createdAt=row['created_at'],updatedAt=row['updated_at'])
    if idx==3:
     if body.get('overview59'):d['lesson4Overview59']=True
     p,revision,when=overview59(c,name,row['account_epoch33']) if body.get('overview59') else load(c,name,row['account_epoch33']);d.update(agricultureLesson2=p['agricultureLesson2'],investigationCasesV43={'004':p['case004']},lessonAI={course:p['lessonAI']});d['updatedAt']=when
    else:
     keys=rootkeys+['lessonAI','investigationCasesV43']
     for key in keys:
      path='$.'+key
      if key=='defense':path+='.'+('l1' if idx==6 else 'l2')
      if key=='lessonAI':path+='."'+course+'"'
      if key=='investigationCasesV43':path+='."'+str(idx+1).zfill(3)+'"'
      raw=c.execute('SELECT json_extract(state_json,?) FROM student_states WHERE username=?',(path,name)).fetchone()[0]
      v=json.loads(raw) if isinstance(raw,str) and raw[:1] in '[{' else raw
      if key=='defense' and v is not None:v={('l1' if idx==6 else 'l2'):v}
      if v is not None:d[key]={course:v} if key=='lessonAI' else {str(idx+1).zfill(3):v} if key=='investigationCasesV43' else v
     if idx==0:
      for key in ['fields','completed','aiHistory','chatCount','groupMessages','logs']:
       raw=c.execute('SELECT json_extract(state_json,?) FROM student_states WHERE username=?',('$.'+key,name)).fetchone()[0]
       if raw is not None:d[key]=json.loads(raw) if isinstance(raw,str) and raw[:1] in '[{' else raw
    if exporting:d['courseArchive']=archives[name]
    students.append(dict(username=name,data=d))
  payload=dict(students=students,roster=list(tokens),tokens=tokens,course=course,version=59)
  response=export_response(payload) if exporting else jsonify(payload)
  response.headers['Cache-Control']='no-store'
  return response
 # Published classroom examples are immutable snapshots, separate from student work.
 with connection() as c:
  c.execute('''CREATE TABLE IF NOT EXISTS lesson4_showcase59(class_session TEXT PRIMARY KEY,version INTEGER NOT NULL,items_json TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)''')
  c.commit()
 def artwork59(c,username,kind):
  user=c.execute('SELECT account_epoch33 FROM users WHERE username=? AND disabled=0',(username,)).fetchone()
  if not user:raise ValueError('学生不存在：'+username)
  p,rev,when=load(c,username,user[0]);a=p.get('agricultureLesson2') or {};f=a.get('fields') or {};done=a.get('completed') or []
  if kind=='lines':
   marks=((f.get('lineVersions54') or {}).get('original') or {}).get('marks') or f.get('stage2Marks') or {}
   if 'stage2' not in done or not all(isinstance(marks.get(k),list) and marks[k] for k in 'ABCD'):raise ValueError(username+' 尚未提交完整四线初稿')
   art=dict(kind=kind,marks={k:marks[k][:1] for k in 'ABCD'},base='/assets/1bd047f4297f71fba5b0.jpg',width=2048,height=1637)
  else:
   actions=(a.get('drawings') or {}).get('chinaInitial') or []
   if 'stage1' not in done or not isinstance(actions,list) or not actions:raise ValueError(username+' 尚未提交初划图')
   art=dict(kind=kind,actions=actions,base='/assets/f13999ec115a11d881d7.jpg')
  return dict(username=username,kind=kind,revision=rev,saved_at=when,art=art)
 def showcase_read59():
  with connection() as c:
   sid=setting(c,'classroom_session','default');r=c.execute('SELECT version FROM lesson4_showcase59 WHERE class_session=?',(sid,)).fetchone();version=r[0] if r else 0
   if request.args.get('session')==str(sid) and request.args.get('version')==str(version):return jsonify(session=sid,version=version,unchanged=True)
   r=c.execute('SELECT items_json FROM lesson4_showcase59 WHERE class_session=?',(sid,)).fetchone()
   items=json.loads(r[0]) if r else []
   # Account resets or deletions must not display old incarnations to a new class.
   active={u['username']:u['account_epoch33'] for u in c.execute('SELECT username,account_epoch33 FROM users WHERE disabled=0')}
   items=[{k:v for k,v in item.items() if k!='epoch'} for item in items if active.get(item['username'])==item.get('epoch')]
  response=jsonify(session=sid,version=version,items=items);response.headers['Cache-Control']='no-store';return response
 @app.get('/api/lesson4/showcase')
 @student
 def showcase_student59():return showcase_read59()
 @app.get('/api/lesson4/teacher/showcase')
 @teacher
 def showcase_teacher59():return showcase_read59()
 @app.get('/api/lesson4/teacher/artwork/<username>')
 @teacher
 def preview59(username):
  kind=request.args.get('kind','lines')
  if kind not in ('lines','initial'):return jsonify(error='请选择作图类型'),400
  try:
   with connection() as c:return jsonify(item=artwork59(c,username,kind))
  except ValueError as e:return jsonify(error=str(e)),409
 @app.put('/api/lesson4/teacher/showcase')
 @teacher
 def publish59():
  body=request.get_json(silent=True)
  if not isinstance(body,dict) or not isinstance(body.get('selections'),list) or len(body['selections'])>12 or type(body.get('version')) is not int:return jsonify(error='一次请选择不超过12张作品'),400
  picks=body['selections'];seen=set()
  for item in picks:
   if not isinstance(item,dict) or not isinstance(item.get('username'),str) or len(item['username'])>200 or item.get('kind') not in ('initial','lines'):return jsonify(error='作品选择格式错误'),400
   key=(item['username'],item['kind'])
   if key in seen:return jsonify(error='请勿重复选择同一作品'),400
   seen.add(key)
  try:
   with connection() as c:
    c.execute('BEGIN IMMEDIATE');sid=setting(c,'classroom_session','default');r=c.execute('SELECT version FROM lesson4_showcase59 WHERE class_session=?',(sid,)).fetchone();version=r[0] if r else 0
    if body.get('session')!=sid or body['version']!=version:return jsonify(error='展示内容已变化，请刷新后重新选择'),409
    items=[]
    for pick in picks:
     item=artwork59(c,pick['username'],pick['kind']);item['epoch']=c.execute('SELECT account_epoch33 FROM users WHERE username=?',(pick['username'],)).fetchone()[0];items.append(item)
    raw=packed(items)
    if len(raw.encode())>6*1024*1024:return jsonify(error='所选作品过大，请减少张数'),413
    c.execute('INSERT INTO lesson4_showcase59(class_session,version,items_json) VALUES(?,?,?) ON CONFLICT(class_session) DO UPDATE SET version=excluded.version,items_json=excluded.items_json,updated_at=CURRENT_TIMESTAMP',(sid,version+1,raw));c.commit()
   return jsonify(ok=True,session=sid,version=version+1,items=[{k:v for k,v in x.items() if k!='epoch'} for x in items])
  except ValueError as e:return jsonify(error=str(e)),409
