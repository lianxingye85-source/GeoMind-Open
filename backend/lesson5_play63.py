"""Ephemeral four-student terrain relay. Not included in academic records or exports."""
import hashlib,json,math,secrets,sqlite3,time
from pathlib import Path
from contextlib import contextmanager
from flask import g,jsonify,request
N=129*129

def install_play(bp,auth,body,db_path):
    path=Path(db_path).parent/'lesson5-play63.sqlite3'
    @contextmanager
    def con():
        c=sqlite3.connect(path,timeout=5);c.row_factory=sqlite3.Row
        c.execute('PRAGMA busy_timeout=5000')
        try:yield c
        finally:c.close()
    with con() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.executescript('''CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,grid TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 0,updated REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS members(username TEXT,epoch TEXT,room TEXT,seen REAL,PRIMARY KEY(username,epoch));
        CREATE TABLE IF NOT EXISTS ops(room TEXT,rev INTEGER,operation TEXT,user TEXT,cells TEXT,PRIMARY KEY(room,rev));
        CREATE TABLE IF NOT EXISTS receipts(room TEXT,operation TEXT,digest TEXT,rev INTEGER,PRIMARY KEY(room,operation));
        CREATE INDEX IF NOT EXISTS members_room ON members(room);
        ''');c.commit()
    def clean(c,now):
        c.execute('DELETE FROM members WHERE seen<?',(now-120,))
        stale=[r[0] for r in c.execute('SELECT code FROM rooms WHERE updated<? OR code NOT IN (SELECT room FROM members)',(now-3600,))]
        for code in stale:
            c.execute('DELETE FROM members WHERE room=?',(code,));c.execute('DELETE FROM ops WHERE room=?',(code,));c.execute('DELETE FROM receipts WHERE room=?',(code,));c.execute('DELETE FROM rooms WHERE code=?',(code,))
    def view(c,code,after=None):
        r=c.execute('SELECT * FROM rooms WHERE code=?',(code,)).fetchone()
        if not r:return {'room':None}
        users=[x[0] for x in c.execute('SELECT username FROM members WHERE room=? ORDER BY username',(code,))]
        out={'room':code,'members':users,'revision':r['rev'],'size':129}
        minimum=c.execute('SELECT min(rev) FROM ops WHERE room=?',(code,)).fetchone()[0]
        if after is None or after<0 or after>r['rev'] or (minimum is not None and after<minimum-1):out['grid']=json.loads(r['grid']);out['acknowledged']=[x[0] for x in c.execute('SELECT operation FROM receipts WHERE room=?',(code,))]
        else:out['operations']=[dict(revision=x['rev'],operation=x['operation'],username=x['user'],cells=json.loads(x['cells'])) for x in c.execute('SELECT * FROM ops WHERE room=? AND rev>? ORDER BY rev',(code,after))]
        return out
    @bp.route('/play',methods=['GET','POST'])
    @auth()
    def play():
        b=body(400*1024) if request.method=='POST' else {}
        action=b.get('action','poll');now=time.time();u,e=g.l5_user,g.l5_epoch
        with con() as c:
            c.execute('BEGIN IMMEDIATE');clean(c,now)
            m=c.execute('SELECT room FROM members WHERE username=? AND epoch=?',(u,e)).fetchone()
            if action=='join':
                requested=b.get('room')
                if requested is not None and (not isinstance(requested,str) or len(requested)!=6 or not requested.isalnum()):return jsonify(error='请输入六位沙盘房间号'),400
                if m and (not requested or requested==m['room']):code=m['room']
                else:
                    if requested:
                        row=c.execute('SELECT code FROM rooms WHERE code=?',(requested,)).fetchone()
                        if not row:return jsonify(error='这个沙盘已结束，请重新加入'),404
                        code=row['code']
                        if c.execute('SELECT count(*) FROM members WHERE room=?',(code,)).fetchone()[0]>=4:return jsonify(error='这个沙盘已有四人'),409
                    else:
                        row=c.execute('SELECT code FROM rooms WHERE (SELECT count(*) FROM members WHERE room=code)<4 ORDER BY updated DESC LIMIT 1').fetchone()
                        if row:code=row['code']
                        else:
                            if c.execute('SELECT count(*) FROM rooms').fetchone()[0]>=40:return jsonify(error='沙盘暂时满员，请稍后加入'),503
                            code=secrets.token_hex(3).upper();c.execute('INSERT INTO rooms VALUES(?,?,0,?)',(code,json.dumps([10000]*N,separators=(',',':')),now))
                    c.execute('DELETE FROM members WHERE username=? AND epoch=?',(u,e))
                    c.execute('INSERT INTO members VALUES(?,?,?,?)',(u,e,code,now))
                c.execute('UPDATE members SET seen=? WHERE username=? AND epoch=?',(now,u,e));c.execute('UPDATE rooms SET updated=? WHERE code=?',(now,code));out=view(c,code);c.commit();return jsonify(out)
            if action=='leave':
                if m and b.get('room')==m['room']:c.execute('DELETE FROM members WHERE username=? AND epoch=?',(u,e));clean(c,now)
                c.commit();return jsonify(room=None)
            code=b.get('room') if action=='edit' else request.args.get('room')
            if not m or code!=m['room']:c.commit();return jsonify(error='沙盘连接已结束，请重新加入',code='play_expired'),409
            c.execute('UPDATE members SET seen=? WHERE username=? AND epoch=?',(now,u,e));c.execute('UPDATE rooms SET updated=? WHERE code=?',(now,code))
            if action=='edit':
                operation=b.get('operation');cells=b.get('cells')
                if not isinstance(operation,str) or not 12<=len(operation)<=100 or not isinstance(cells,list) or not 1<=len(cells)<=N:raise ValueError('地形修改格式不正确')
                seen=set()
                for v in cells:
                    if not isinstance(v,list) or len(v)!=2 or any(type(x) is not int for x in v) or not 0<=v[0]<N or not 0<abs(v[1])<=2000000 or v[0] in seen:raise ValueError('地形修改超出范围')
                    seen.add(v[0])
                digest=hashlib.sha256(json.dumps([u,e,cells],separators=(',',':')).encode()).hexdigest()
                prior=c.execute('SELECT * FROM receipts WHERE room=? AND operation=?',(code,operation)).fetchone()
                if prior:
                    if prior['digest']!=digest:return jsonify(error='操作编号冲突'),409
                    out=dict(ok=True,revision=prior['rev'],operation=operation,replay=True);c.commit();return jsonify(out)
                r=c.execute('SELECT grid,rev FROM rooms WHERE code=?',(code,)).fetchone();grid=json.loads(r['grid'])
                if r['rev']>=4000:return jsonify(error='本轮操作已满，请退出后创建新沙盘'),400
                for i,d in cells:
                    if abs(grid[i]+d)>1000000:return jsonify(error='高程已超出沙盘范围，请减小改造幅度'),400
                    grid[i]+=d
                rev=r['rev']+1;raw=json.dumps(cells,separators=(',',':'))
                c.execute('UPDATE rooms SET grid=?,rev=?,updated=? WHERE code=?',(json.dumps(grid,separators=(',',':')),rev,now,code));c.execute('INSERT INTO ops VALUES(?,?,?,?,?)',(code,rev,operation,u,raw));c.execute('INSERT INTO receipts VALUES(?,?,?,?)',(code,operation,digest,rev));c.execute('DELETE FROM ops WHERE room=? AND rev<=?',(code,rev-16));c.commit()
                return jsonify(ok=True,revision=rev,operation=operation)
            if action!='poll':raise ValueError('未知沙盘操作')
            try:after=int(request.args.get('after','-1'))
            except ValueError:raise ValueError('沙盘版本错误')
            out=view(c,code,after);c.commit();return jsonify(out)
