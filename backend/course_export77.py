"""R77 lesson-six exports: isolate legacy errors, preserve original records.
Read-only SQLite snapshot; no migrations and no writes to student data.
"""
import base64
import csv
import hashlib
import io
import json
import math
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from .spreadsheet import literal_text
from .export_io import export_response

from flask import Blueprint, jsonify, request, session

COURSE = '专题三·第二课时'
TABLES = ('lesson6_records73','lesson6_history73','lesson6_judgments73','lesson6_group_rounds73',
          'lesson6_members73','lesson6_messages73','lesson6_ai73','lesson6_records71',
          'lesson6_history71','lesson6_judgments71','lesson6_members71','lesson6_messages71','lesson6_ai71')
JSON_FIELDS = ('payload','snapshot','context_json','payload_json','snapshot_json')
BASEMAP = '/assets/lesson6-r75/jiangsu-hd.jpg'
OLD_MAP = '/assets/23741e7206399ec84a94.jpg'
FIELDS = {'initial':'初答理由','final':'讨论后判断理由','evidence':'材料与证据分析','capacity':'行洪能力',
          'route':'排水路线','tradeoff':'受益与代价','construction':'施工方式','future':'未来治理',
          'studentMessage':'学生留言（选填）','aiResponse':'交流后的调整','phasing':'分阶段建设',
          'ratio':'计算结果','dataChoice':'数据判断','futurePriority':'未来优先事项','futureCheck':'未来建议依据'}
CHOICES = {'natural':'自然条件','human':'人文条件','both':'两类条件共同作用','unsure':'暂时无法判断'}


def serial(value):
    """Keep SQLite binary/nonfinite values explicit, never silently null them."""
    if isinstance(value, bytes): return {'__sqlite_blob_base64__':base64.b64encode(value).decode('ascii')}
    if isinstance(value,float) and not math.isfinite(value): return {'__nonfinite_number__':repr(value)}
    if isinstance(value,dict): return {str(k):serial(v) for k,v in value.items()}
    if isinstance(value,(list,tuple)): return [serial(v) for v in value]
    return value


def dumps(value, pretty=False):
    options = dict(ensure_ascii=False, allow_nan=False)
    if pretty:
        options['indent'] = 2
    else:
        options['separators'] = (',', ':')
    # Ordinary payloads contain only JSON values. Rebuilding every coordinate
    # dict for every occurrence used to multiply peak memory on large classes.
    try:
        return json.dumps(value, **options)
    except (TypeError, ValueError):
        return json.dumps(serial(value), **options)


def mapping(value): return value if isinstance(value,dict) else {}
def safe(value): return re.sub(r'[\\/:*?"<>|\x00-\x1f\x7f]','_',str(value)).strip(' .')[:36] or '未命名'
def identity_name(u,e): return safe(u)+'_'+safe(e)+'_'+hashlib.sha256(dumps([u,e],False).encode()).hexdigest()[:12]


def warn(warnings, source, message, username='', epoch='', **extra):
    warnings.append({'username':str(username),'epoch':str(epoch),'source':source,'message':message,**extra})


def parse(value, warnings, source, username='', epoch=''):
    if not isinstance(value,(str,bytes)): return value
    if value in ('',b''): return value
    try: return json.loads(value,parse_constant=lambda s: {'__nonfinite_number__':s})
    except (ValueError,TypeError,UnicodeError):
        warn(warnings,source,'旧字段不是有效JSON，已按原文保留。',username,epoch)
        return serial(value)


def rows(c,table):
    # ORDER BY rowid breaks WITHOUT ROWID historical tables. Columns give stable order.
    columns=[r['name'] for r in c.execute('PRAGMA table_info("'+table+'")')]
    order=','.join('"'+x.replace('"','""')+'"' for x in columns if x in ('username','epoch','revision','id','created_at'))
    return [dict(r) for r in c.execute('SELECT * FROM "'+table+'"'+(' ORDER BY '+order if order else ''))]


def snapshot6(db_path):
    warnings=[]
    with closing(sqlite3.connect(Path(db_path).resolve().as_uri()+'?mode=ro',uri=True,timeout=10)) as c:
        c.row_factory=sqlite3.Row;c.execute('PRAGMA query_only=ON');c.execute('BEGIN')
        known={r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        users={str(r['username']):r for r in rows(c,'users')} if 'users' in known else {}
        raw_tables={t:rows(c,t) for t in TABLES if t in known}
        tables={}
        for table,items in raw_tables.items():
            tables[table]=[]
            for index,raw in enumerate(items):
                row=dict(raw)
                for key in JSON_FIELDS:
                    if key in row: row[key]=parse(row[key],warnings,f'{table}/{index}/{key}',row.get('username',''),row.get('epoch',''))
                tables[table].append(row)
        for table in TABLES[:7]:
            if table not in known: warn(warnings,table,'此版本未建立该表，已导出仍可读取的本课记录。')
        legacy=[]
        if 'student_states' in known:
            for db_row in c.execute('SELECT * FROM student_states ORDER BY username'):
                row = dict(db_row)
                u=str(row.get('username','未标识账号'));e=str(users.get(u,{}).get('account_epoch33','legacy-unknown'))
                raw=row.get('state_json');state=parse(raw,warnings,'student_states/'+u,u,e)
                if not isinstance(state,dict):
                    warn(warnings,'student_states/'+u,'全局旧存档无法按课时拆分；为避免混入其他课，未收入本课导出。原数据库未修改。',u,e,unclassified=True)
                    continue
                value={k:state[k] for k in ('huaiheLesson2','huaiheLesson2R71','huaiheLesson2R73') if k in state and state[k] is not None}
                case=mapping(state.get('investigationCasesV43'));ai=mapping(state.get('lessonAI'))
                if '006' in case:value['case006']=case['006']
                if COURSE in ai:value['lessonAI']=ai[COURSE]
                if value:legacy.append({'username':u,'epoch':e,'revision':row.get('revision'),'updatedAt':row.get('updated_at'),'value':value})
        feedback=[]
        if 'lesson_feedback32' in known:
            feedback=[r for r in rows(c,'lesson_feedback32') if r.get('course')==COURSE]
        c.rollback()
    grouped={}
    def student(username,epoch):
        u,e=str(username),str(epoch);key=(u,e)
        if key not in grouped:
            user=users.get(u)
            status='账号已移除' if user is None else ('历史账号版本' if str(user.get('account_epoch33','legacy-unknown'))!=e else ('已停用' if user.get('disabled') else '当前账号'))
            grouped[key]={'username':u,'epoch':e,'accountStatus':status,'payload':None,'revision':None,'updatedAt':None,
                          'judgments':{},'history':[],'ai':[],'messages':[],'groups':[],'legacy':[],'legacy71':{}}
        return grouped[key]
    destinations={'lesson6_history73':'history','lesson6_ai73':'ai','lesson6_messages73':'messages','lesson6_members73':'groups'}
    for table,items in tables.items():
        for r in items:
            if 'username' not in r:continue
            u=str(r['username']);e=r.get('epoch',users.get(u,{}).get('account_epoch33','legacy-unknown'));s=student(u,e)
            if table=='lesson6_records73':s.update(payload=r.get('payload',r.get('payload_json')),revision=r.get('revision'),updatedAt=r.get('updated_at'))
            elif table=='lesson6_judgments73':s['judgments'][str(r.get('stage','未标注阶段'))]=r
            elif table in destinations:s[destinations[table]].append(r)
            else:s['legacy71'].setdefault(table,[]).append(r)
    for r in legacy:student(r['username'],r['epoch'])['legacy'].append(r)
    for r in feedback:
        u=str(r.get('username','未标识账号'));student(u,users.get(u,{}).get('account_epoch33','legacy-unknown'))
    students=sorted(grouped.values(),key=lambda s:(s['username'],s['epoch']))
    return {'schemaVersion':'lesson6-export77','course':COURSE,'exportedAt':datetime.now(timezone.utc).isoformat(),
            'students':students,'tables':tables,'rawTables':raw_tables,'legacy':legacy,'feedback':feedback,'warnings':warnings,
            'scope':'全部已保存的第六课记录；原始表字段完整保留在rawTables，未修改数据库。',
            'counts':{'students':len({s['username'] for s in students}),'accountRecords':len(students),
                      'currentRecords':len(tables.get('lesson6_records73',[])),'historyRevisions':len(tables.get('lesson6_history73',[])),
                      'messages':len(tables.get('lesson6_messages73',[]))+len(tables.get('lesson6_messages71',[])),
                      'legacySnapshots':len(legacy),'feedback':len(feedback)}}


def csv_entry(name,headers,data):
    out=io.StringIO(newline='');writer=csv.writer(out);writer.writerow(headers)
    for row in data:
        result=[]
        for item in row:
            text='' if item is None else (dumps(item,False) if isinstance(item,(dict,list,bytes,tuple)) else str(item))
            result.append(literal_text(text))
        writer.writerow(result)
    return {'name':name,'text':'\ufeff'+out.getvalue()}


def leaves(value,path=''):
    if isinstance(value,dict) and value:
        for k,v in value.items():yield from leaves(v,path+'/'+str(k).replace('~','~0').replace('/','~1'))
    elif isinstance(value,list) and value:
        for i,v in enumerate(value):yield from leaves(v,path+'/'+str(i))
    else:yield path,value


def number(value):
    try:
        if isinstance(value,bool) or value is None:return None
        n=float(value);return n if math.isfinite(n) else None
    except (TypeError,ValueError,OverflowError):return None


def entries6(data):
    out=[];students=data['students']
    out.append(csv_entry('students.csv',['学生账号','账号版本','账号状态','当前记录版本','更新时间','已提交阶段'],
        ([s['username'],s['epoch'],s['accountStatus'],s['revision'],s['updatedAt'],mapping(s['payload']).get('completed',[])] for s in students)))
    answers=[]
    for s in students:
        a=mapping(s['payload']).get('answers',s['payload'])
        if not isinstance(a,dict):a={'原始记录':a}
        for k,v in a.items():answers.append([s['username'],s['epoch'],s['accountStatus'],k,FIELDS.get(k,k),v])
    out.append(csv_entry('answers.csv',['学生账号','账号版本','账号状态','字段名','题目含义','内容'],answers))
    comparisons=[]
    for s in students:
        a,b=mapping(s['judgments'].get('initial')),mapping(s['judgments'].get('final'))
        first,last=number(a.get('confidence')),number(b.get('confidence'))
        if a and b and (first is None or last is None):warn(data['warnings'],'comparison','把握程度不是数值，原值保留，差值留空。',s['username'],s['epoch'])
        comparisons.append([s['username'],s['epoch'],s['accountStatus'],CHOICES.get(str(a.get('choice')),a.get('choice')),a.get('confidence'),a.get('reason'),
             CHOICES.get(str(b.get('choice')),b.get('choice')),b.get('confidence'),b.get('reason'),bool(a and b),a.get('choice')!=b.get('choice') if a and b else None,
             last-first if a and b and first is not None and last is not None else None])
    out.append(csv_entry('comparison.csv',['学生账号','账号版本','账号状态','初答选择','初答把握','初答理由','终答选择','终答把握','终答理由','已配对','选择改变','把握变化'],comparisons))
    for table,items in data['tables'].items():
        headers=list(dict.fromkeys(k for row in items for k in row)) or ['无记录']
        out.append(csv_entry('tables/'+table+'.csv',headers,([row.get(h) for h in headers] for row in items)))
    out.append(csv_entry('feedback.csv',['学生账号','课时','留言','创建时间','更新时间'],
        ([r.get(k) for k in ('username','course','message','created_at','updated_at')] for r in data['feedback'])))
    out.append(csv_entry('legacy.csv',['学生账号','账号版本','版本','更新时间','完整旧版记录JSON'],
        ([r.get(k) for k in ('username','epoch','revision','updatedAt','value')] for r in data['legacy'])))
    return out


class Drawings:
    def __init__(self):self.drawings=[];self.index=[];self.warnings=[];self.seen={};self.unrendered=0
    def bad(self,s,source,message,raw):
        self.unrendered+=1
        warn(self.warnings,source,message+'；原记录完整保留在JSON。',s['username'],s['epoch'],unrendered=True,raw=raw)
        self.index.append([s['username'],s['epoch'],source,'','未还原',message])
    def add(self,s,source,base,lines=None,marks=None,note=''):
        lines,marks=lines or [],marks or []
        if not lines and not marks:return
        geom={'basemap':base,'lines':lines,'marks':marks};digest=hashlib.sha256(dumps(geom,False).encode()).hexdigest()
        key=(s['username'],s['epoch'],digest)
        if key not in self.seen:
            name='drawings/'+identity_name(s['username'],s['epoch'])+'/'+str(len(self.drawings)+1).zfill(4)+'_'+digest[:12]+'.png'
            self.seen[key]=name;self.drawings.append({'name':name,'username':s['username'],'epoch':s['epoch'],'label':source,'basemap':base,'lines':lines,'marks':marks,'note':note})
        self.index.append([s['username'],s['epoch'],source,self.seen[key],'可还原',note])
    def point(self,p):
        if not isinstance(p,dict):return None
        x,y=number(p.get('x')),number(p.get('y'))
        return {'x':x,'y':y} if x is not None and y is not None and 0<=x<=1 and 0<=y<=1 else None
    def collect(self,s,value,source):
        if not isinstance(value,dict):return
        if value.get('lines'):
            raw=value['lines'];valid=[]
            if not isinstance(raw,list):self.bad(s,source+'/lines','画线字段不是列表',raw)
            else:
                for i,l in enumerate(raw):
                    points=l.get('points') if isinstance(l,dict) else None
                    converted=[self.point(p) for p in points] if isinstance(points,list) else []
                    if not converted or any(p is None for p in converted):self.bad(s,source+'/lines/'+str(i),'画线坐标不完整或超出底图',l);continue
                    kind=l.get('type');item={'type':kind if kind in ('sea','river','split') else 'unknown','points':converted}
                    if item['type']=='unknown':item['label']='未分类画线：'+str(kind or '无类型')
                    valid.append(item)
                self.add(s,source+'/lines',BASEMAP,lines=valid)
        if value.get('terrainAuditPoints'):
            raw=value['terrainAuditPoints'];valid=[]
            if not isinstance(raw,list):self.bad(s,source+'/terrainAuditPoints','旧点位字段不是列表',raw)
            else:
                for i,p in enumerate(raw):
                    x,y=number(mapping(p).get('x')),number(mapping(p).get('y'))
                    point=self.point({'x':x/1080,'y':y/738}) if x is not None and y is not None else None
                    if point is None:self.bad(s,source+'/terrainAuditPoints/'+str(i),'旧点位坐标不完整或超出底图',p);continue
                    kind=p.get('type',p.get('kind'));point['type']=kind if kind in ('storage','east','south','barrier','observe') else 'unknown'
                    if point['type']=='unknown':point['label']='未分类标记：'+str(kind or '无类型')
                    valid.append(point)
                self.add(s,source+'/terrainAuditPoints',OLD_MAP,marks=valid)
        for key,item in value.items():
            if key in ('answers','fields','lessonAI','lines','terrainAuditPoints'):continue
            if isinstance(item,dict):self.collect(s,item,source+'/'+key)
            elif isinstance(item,list):
                for i,v in enumerate(item):
                    if isinstance(v,dict):self.collect(s,v,source+'/'+key+'/'+str(i))


def manifest6(db_path, demo=False):
    data = snapshot6(db_path)
    if demo:
        data['data_kind'] = '演示数据（虚构）'
    entries = entries6(data)
    collector = Drawings()
    for s in data['students']:
        collector.collect(s,s['payload'],'当前记录/修订'+str(s['revision']))
        for h in s['history']:collector.collect(s,h.get('payload',h.get('payload_json')),'历史/'+str(h.get('revision'))+'/'+str(h.get('kind','')))
        for stage,j in s['judgments'].items():collector.collect(s,j.get('snapshot',j.get('snapshot_json')),'冻结判断/'+stage)
        for i,r in enumerate(s['legacy']):collector.collect(s,r['value'],'旧版/'+str(i))
        for table,items in s['legacy71'].items():
            for i,row in enumerate(items):collector.collect(s,row,table+'/'+str(i))
        for a in s['ai']:collector.collect(s,a.get('context_json'),'AI上下文/'+str(a.get('id')))
        entries.append({'name':'students/'+identity_name(s['username'],s['epoch'])+'.txt','text':dumps(s)})
    data['warnings'].extend(collector.warnings)
    counts={**data['counts'],'drawings':len(collector.drawings),'drawingReferences':len(collector.index),'unrenderedDrawings':collector.unrendered}
    data['counts']=counts
    entries.insert(0,{'name':'all-data.json','text':dumps(data)})
    entries.append({'name':'drawings-data.json','text':dumps(collector.drawings)})
    entries.append(csv_entry('drawings-index.csv',['学生账号','账号版本','来源及修订','PNG文件','状态','提示'],collector.index))
    entries.append(csv_entry('export-issues.csv',['学生账号','账号版本','来源','提示','未还原绘图','原始异常值'],
        ([w.get(k) for k in ('username','epoch','source','message','unrendered','raw')] for w in data['warnings'])))
    entries.append({'name':'EXPORT_README.txt','text':'第六课时数据导出 R77\n\nall-data.json保留完整已保存的本课记录，rawTables保留SQLite原字段；CSV可用Excel打开。\nanswers.csv：当前作答；comparison.csv：前后判断；tables：历史、讨论、AI等表；legacy.csv：旧版课时记录；students：逐人文本。\ndrawings-data.json保存可还原的图形；drawings-index.csv对应学生及提交版本。主按钮由浏览器生成PNG。\n若选择“文字与原始数据”，本包不含PNG，可之后从主按钮生成。\nexport-issues.csv列出旧数据解析提示和未还原的绘图。异常记录不阻断其他学生；异常原值保留，不把缺图说成完整。\n同一学生的重复绘图只存一张，全部版本引用保留。未知类型按灰色未分类图形显示；不推断其意义。\n已删除和从未上传的草稿不在服务器内；无法按课时拆分的损坏全局存档仅列提示，不混入其他课内容。\n\n统计：\n'+dumps(counts)+'\n\n提示：\n'+dumps(data['warnings'])})
    return {'schemaVersion':'course-export77','course':6,'courseName':COURSE,'exportedAt':data['exportedAt'],'counts':counts,'entries':entries,'drawings':collector.drawings,'warnings':data['warnings']}


def text_entries(data):
    for entry in data['entries']:
        yield entry['name'], entry['text']
    yield 'TEXT_EXPORT_NOTICE.txt', '文字与原始数据导出：此ZIP不含PNG。绘图坐标与底图对应关系保存在drawings-data.json；异常原值见all-data.json与export-issues.csv。'


def install(app,legacy_db,db_path):
    if app.config.get('COURSE_EXPORT77'):return
    app.config['COURSE_EXPORT77']=True
    bp=Blueprint('course_export77',__name__,url_prefix='/api/course-export77')
    @bp.get('/<int:course>')
    def export(course):
        if request.headers.get('X-GeoMind-Student-Token') or session.get('role')=='student':return jsonify(error='仅教师可导出本课数据'),403
        if session.get('role')!='teacher':return jsonify(error='请先登录教师账号'),401
        if course!=6:return jsonify(error='此修复接口仅用于第六课时'),404
        fmt=request.args.get('format','json')
        if fmt not in ('json','zip'):return jsonify(error='不支持的导出格式'),400
        try:
            data=manifest6(db_path, demo=app.config.get("DEMO_CLASSROOM"))
            if app.config.get("DEMO_CLASSROOM"):
                data["data_kind"] = "演示数据（虚构）"
            if fmt == 'zip':
                response = export_response(data, filename='Lesson6_R77_Text_Raw.zip', entries=text_entries(data))
            else:
                response = export_response(data)
            response.headers['X-GeoMind-Export-Version']='R77'
            return response
        except (sqlite3.Error,ValueError,TypeError,KeyError,OSError,AttributeError,RecursionError) as error:
            app.logger.warning('Lesson 6 export failed: %s', type(error).__name__)
            return jsonify(error='第六课导出未完成，请联系教师检查部署日志。'),503
    @bp.after_request
    def private(response):
        response.headers['Cache-Control']='no-store, private';response.headers['X-Content-Type-Options']='nosniff';return response
    app.register_blueprint(bp)


def manifest(course,db_path,curriculum_path=None):
    """Compatibility entry for installation diagnostics; this patch is lesson 6 only."""
    if course!=6:raise ValueError('此修复接口仅用于第六课时')
    return manifest6(db_path)
