"""R76: one read-only snapshot, complete text and reproducible drawing manifests.
The browser paints the supplied normalized vectors onto their original basemap.
No data table, account, group, or student record is changed by this module.
"""
import hashlib
import json
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from flask import Blueprint, jsonify, request, session
from . import lesson8_export75 as l8
from .export_io import export_response

COURSE6 = '专题三·第二课时'
L6_TABLES = ('lesson6_records73', 'lesson6_history73', 'lesson6_judgments73',
             'lesson6_group_rounds73', 'lesson6_members73', 'lesson6_messages73', 'lesson6_ai73')
OLD6_TABLES = ('lesson6_records71', 'lesson6_history71', 'lesson6_judgments71',
              'lesson6_members71', 'lesson6_messages71', 'lesson6_ai71')
BASE6 = '/assets/lesson6-r75/jiangsu-hd.jpg'
BASE6_OLD = '/assets/23741e7206399ec84a94.jpg'
BASE8 = '/assets/lesson8-r70/maps/east-asia.svg'
BASE8_OLD = '/assets/2359e9fdbe520909fea4.png'
BASE8_ORIGINAL = '/assets/08844fb9c048abfcc47b.png'
FIELDS6 = {'studentMessage':'学生留言（选填）', 'initial':'初答理由', 'evidence':'材料与证据分析',
           'capacity':'行洪能力', 'route':'河渠与排水路线', 'tradeoff':'受益与代价',
           'construction':'施工方式与工程组织', 'final':'讨论后判断理由', 'future':'未来治理',
           'aiResponse':'交流后的调整', 'phasing':'一次建成还是分阶段建设',
           'futureCheck':'未来建议效果的判断依据', 'ratio':'计算结果（%）',
           'dataChoice':'数据判断选择', 'futurePriority':'未来优先事项'}
CHOICES6 = {'natural':'自然条件', 'human':'人文条件', 'both':'两类条件共同作用', 'unsure':'暂时无法判断'}


def dumps(value):
    return l8.packed(value)


def safe(value):
    # A readable prefix plus identity digest prevents collisions and traversal.
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f\x7f]', '_', str(value)).strip(' .')[:36]
    return s or '未命名'


def identity_name(username, epoch):
    digest = hashlib.sha256(l8.packed([username, str(epoch)]).encode()).hexdigest()[:12]
    return safe(username) + '_' + safe(epoch) + '_' + digest


def read_rows(c, table):
    return [dict(r) for r in c.execute('SELECT * FROM "' + table + '" ORDER BY rowid')]


def snapshot6(db_path):
    with closing(sqlite3.connect(Path(db_path).resolve().as_uri() + '?mode=ro', uri=True, timeout=10)) as c:
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA query_only=ON')
        c.execute('PRAGMA busy_timeout=10000')
        c.execute('BEGIN')
        known = {r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if set(L6_TABLES) - known:
            raise ValueError('第六课时数据表未安装完整')
        users = {r['username']: dict(r) for r in c.execute('SELECT username,account_epoch33,disabled FROM users')}
        tables = {t: read_rows(c, t) for t in L6_TABLES + OLD6_TABLES if t in known}
        for rows in tables.values():
            for row in rows:
                for key in ('payload', 'snapshot', 'context_json'):
                    if key in row:
                        row[key] = json.loads(row[key]) if row[key] else None
        legacy, feedback = [], []
        if 'student_states' in known:
            for row in c.execute('SELECT * FROM student_states ORDER BY username'):
                state = json.loads(row['state_json'])
                if not isinstance(state, dict):
                    raise ValueError('学生旧版记录结构错误')
                cases, ai = state.get('investigationCasesV43') or {}, state.get('lessonAI') or {}
                if not isinstance(cases, dict) or not isinstance(ai, dict):
                    raise ValueError('旧版课时结构错误')
                value = {key: state[key] for key in ('huaiheLesson2', 'huaiheLesson2R71', 'huaiheLesson2R73') if state.get(key)}
                if cases.get('006'): value['case006'] = cases['006']
                if ai.get(COURSE6): value['lessonAI'] = ai[COURSE6]
                if value:
                    legacy.append({'username': row['username'], 'epoch': str(users.get(row['username'], {}).get('account_epoch33', 'legacy-unknown')),
                                   'revision': row['revision'] if 'revision' in row.keys() else None,
                                   'updatedAt': row['updated_at'] if 'updated_at' in row.keys() else None, 'value': value})
        if 'lesson_feedback32' in known:
            feedback = [dict(r) for r in c.execute('SELECT username,course,message,created_at,updated_at FROM lesson_feedback32 WHERE course=? ORDER BY username', (COURSE6,))]
        c.rollback()
    grouped = {}
    def student(u, e):
        key = (u, str(e))
        if key not in grouped:
            grouped[key] = {'username': u, 'epoch': str(e), 'accountStatus': l8.account_status(u, e, users),
                            'payload': None, 'revision': None, 'updatedAt': None, 'judgments': {},
                            'history': [], 'ai': [], 'messages': [], 'groups': [], 'legacy': [], 'legacy71': {}}
        return grouped[key]
    destinations = {'lesson6_history73':'history', 'lesson6_ai73':'ai', 'lesson6_messages73':'messages', 'lesson6_members73':'groups'}
    for table, rows in tables.items():
        for r in rows:
            if 'username' not in r: continue
            s = student(r['username'], r.get('epoch', 'legacy-unknown'))
            if table == 'lesson6_records73': s.update(payload=r['payload'], revision=r['revision'], updatedAt=r['updated_at'])
            elif table == 'lesson6_judgments73': s['judgments'][r['stage']] = r
            elif table in destinations: s[destinations[table]].append(r)
            else: s['legacy71'].setdefault(table, []).append(r)
    for r in legacy: student(r['username'], r['epoch'])['legacy'].append(r)
    for r in feedback: student(r['username'], str(users.get(r['username'], {}).get('account_epoch33', 'legacy-unknown')))
    students = sorted(grouped.values(), key=lambda s: (s['username'], s['epoch']))
    return {'schemaVersion': 'lesson6-export76', 'course': COURSE6,
            'exportedAt': datetime.now(timezone.utc).isoformat(), 'students': students, 'tables': tables,
            'legacy': legacy, 'feedback': feedback,
            'scope': '服务器全部第六课时记录，包括历史账号、停用账号、旧版记录和全部讨论轮次；不按当前列表筛选',
            'counts': {'students': len({s['username'] for s in students}), 'accountRecords': len(students),
                       'currentRecords': len(tables['lesson6_records73']), 'historyRevisions': len(tables['lesson6_history73']),
                       'messages': len(tables['lesson6_messages73']) + len(tables.get('lesson6_messages71', [])),
                       'legacySnapshots': len(legacy), 'feedback': len(feedback)}}


def csv_entry(name, headers, rows):
    return {'name': name, 'text': l8.csv_bytes(headers, rows).decode('utf-8')}


def entries6(data):
    out = [{'name': 'all-data.json', 'text': dumps(data)}]
    students = data['students']
    out.append(csv_entry('students.csv', ['学生账号','账号版本','账号状态','当前记录版本','更新时间','已提交阶段'],
        ([s['username'],s['epoch'],s['accountStatus'],s['revision'],s['updatedAt'],(s['payload'] or {}).get('completed',[])] for s in students)))
    out.append(csv_entry('answers.csv', ['学生账号','账号版本','账号状态','字段名','题目含义','内容'],
        ([s['username'],s['epoch'],s['accountStatus'],k,FIELDS6.get(k,k),v]
         for s in students for k,v in (s['payload'] or {}).get('answers',{}).items())))
    comparisons=[]
    for s in students:
        a,b=s['judgments'].get('initial'),s['judgments'].get('final')
        comparisons.append([s['username'],s['epoch'],s['accountStatus'],
            CHOICES6.get((a or {}).get('choice'),(a or {}).get('choice')), (a or {}).get('confidence'),(a or {}).get('reason'),
            CHOICES6.get((b or {}).get('choice'),(b or {}).get('choice')), (b or {}).get('confidence'),(b or {}).get('reason'),
            bool(a and b), a['choice']!=b['choice'] if a and b else None,
            b['confidence']-a['confidence'] if a and b else None])
    out.append(csv_entry('comparison.csv',['学生账号','账号版本','账号状态','初答选择','初答把握','初答理由','终答选择','终答把握','终答理由','已配对','选择改变','把握变化'],comparisons))
    for table,rows in data['tables'].items():
        headers=list(rows[0]) if rows else ['无记录']
        out.append(csv_entry('tables/'+table+'.csv', headers, ([r.get(h) for h in headers] for r in rows)))
    out.append(csv_entry('feedback.csv',['学生账号','课时','留言','创建时间','更新时间'],
        ([r['username'],r['course'],r['message'],r['created_at'],r['updated_at']] for r in data['feedback'])))
    out.append(csv_entry('legacy.csv',['学生账号','账号版本','版本','更新时间','完整旧版记录JSON'],
        ([r['username'],r['epoch'],r['revision'],r['updatedAt'],r['value']] for r in data['legacy'])))
    return out


class DrawingCollector:
    def __init__(self):
        self.drawings, self.rows, self.warnings, self.seen = [], [], [], {}

    @staticmethod
    def point(p):
        return isinstance(p,dict) and all(type(p.get(k)) in (int,float) and 0<=p[k]<=1 for k in ('x','y'))

    def add(self, s, source, base, lines=None, marks=None, note='', viewport=None):
        lines,marks=lines or [],marks or []
        if not lines and not marks: return
        if not isinstance(lines,list) or not isinstance(marks,list): raise ValueError('绘图结构错误：'+s['username']+' '+source)
        for line in lines:
            if not isinstance(line,dict) or line.get('type') not in ('sea','river','split') or not isinstance(line.get('points'),list) or not line['points'] or any(not self.point(p) for p in line['points']):
                raise ValueError('画线坐标无效：'+s['username']+' '+source)
        if any(not self.point(p) for p in marks): raise ValueError('地图标记坐标无效：'+s['username']+' '+source)
        geometry={'basemap':base,'viewport':viewport,'lines':[{'type':l['type'],'points':l['points']} for l in lines],
                  'marks':[{k:p[k] for k in ('x','y','type') if k in p} for p in marks]}
        digest=hashlib.sha256(l8.packed(geometry).encode()).hexdigest()
        key=(s['username'],s['epoch'],digest)
        if key not in self.seen:
            name='drawings/'+identity_name(s['username'],s['epoch'])+'/'+str(len(self.drawings)+1).zfill(4)+'_'+digest[:12]+'.png'
            self.seen[key]=name
            self.drawings.append({'name':name,'username':s['username'],'epoch':s['epoch'],'label':source,
                                  'basemap':base,'lines':lines,'marks':marks,'note':note,**({'viewport':viewport} if viewport else {})})
        self.rows.append([s['username'],s['epoch'],s.get('accountStatus',''),source,self.seen[key],base,len(lines),len(marks)])

    def six(self,s,value,source):
        if not isinstance(value,dict): return
        if value.get('lines'): self.add(s,source+'/lines',BASE6,lines=value['lines'])
        if value.get('terrainAuditPoints'):
            pts=value['terrainAuditPoints']
            if not isinstance(pts,list): raise ValueError('旧版地势标注结构错误')
            converted=[]
            for p in pts:
                if not isinstance(p,dict) or any(type(p.get(k)) not in (int,float) for k in ('x','y')): raise ValueError('旧版地势标注坐标错误')
                converted.append({**p,'x':p['x']/1080,'y':p['y']/738})
            self.add(s,source+'/terrainAuditPoints',BASE6_OLD,marks=converted)
        for k,v in value.items():
            if k in ('answers','fields','lessonAI'): continue
            if isinstance(v,dict): self.six(s,v,source+'/'+k)
            elif isinstance(v,list) and k not in ('lines','terrainAuditPoints'):
                for i,item in enumerate(v):
                    if isinstance(item,dict): self.six(s,item,source+'/'+k+'/'+str(i))

    def skip(self, student, source, message):
        self.warnings.append({'username': student['username'], 'epoch': student['epoch'],
                              'source': source, 'message': message + '，原始字段保留在 all-data.json。',
                              'unrendered': True})

    def eight_marks(self, s, marks, source):
        if not marks:
            return
        if not isinstance(marks, list):
            self.skip(s, source, '地图标记结构错误')
            return
        groups = {}
        for i, mark in enumerate(marks):
            path = f'{source}/{i}'
            if not self.point(mark):
                self.skip(s, path, '标记坐标无效')
                continue
            base_id, fig = mark.get('base'), mark.get('fig')
            if base_id in (None, 'lesson8-r67') and fig in (None, 'east-asia.svg') and (base_id or fig):
                base = BASE8
            elif base_id in (None, 'legacy-l8-13') and fig in (None, '2359e9fdbe520909fea4.png') and (base_id or fig):
                base = BASE8_OLD
            elif base_id is None and fig in (None, 0, '08844fb9c048abfcc47b.png'):
                base = BASE8_ORIGINAL
            else:
                self.skip(s, path, '底图未识别或标识冲突')
                continue
            if mark.get('type') not in ('strait', 'alternative', 'node', 'unknown'):
                mark = {**mark, 'type': 'unknown', 'label': '未分类标记'}
                self.warnings.append(dict(username=s['username'], epoch=s['epoch'], source=path,
                                          message='未知类型用灰色标记，类型原值可查 all-data.json。'))
            groups.setdefault(base, []).append(mark)
        for base, points in groups.items():
            original = base == BASE8_ORIGINAL
            note = '旧版标准视口重建；原浏览器视口尺寸未保存，位置仅供复核。' if original else ''
            self.add(s, source, base, marks=points, note=note,
                     viewport={'width': 1000, 'height': 640, 'fit': 'contain'} if original else None)
            if note:
                self.warnings.append(dict(username=s['username'], epoch=s['epoch'], source=source, message=note))
        if len(groups) > 1:
            self.warnings.append(dict(username=s['username'], epoch=s['epoch'], source=source,
                                      message='同份记录含不同底图标记，已按各自底图分别生成PNG'))

    def eight(self,s,value,source):
        if not isinstance(value,dict):return
        lesson=value.get('lesson') or {}
        if isinstance(lesson,dict):
            maps=lesson.get('maps') or {}
            if not isinstance(maps, dict):
                self.skip(s, source + '/lesson/maps', '地图结构异常')
                maps = {}
            for key, content in maps.items():
                if key != 'l2FinalMarks' and content:
                    self.skip(s, source + '/lesson/maps/' + key, '未识别的绘图字段')
            self.eight_marks(s,maps.get('l2FinalMarks'),source+'/lesson/maps/l2FinalMarks')
            history = lesson.get('finalHistory') or []
            if not isinstance(history, list):
                self.skip(s, source + '/lesson/finalHistory', '绘图历史结构异常')
                history = []
            for i,h in enumerate(history):
                if isinstance(h,dict):self.eight_marks(s,h.get('marks'),source+'/lesson/finalHistory/'+str(i))
        case=value.get('case') or {}
        if isinstance(case,dict):
            report=case.get('report') or {}
            if isinstance(report,dict):self.eight_marks(s,report.get('map'),source+'/case/report/map')


def manifest(course,db_path,curriculum_path,demo=False):
    data=snapshot6(db_path) if course==6 else l8.snapshot(db_path,curriculum_path)
    if demo:
        data['data_kind'] = '演示数据（虚构）'
    if course==6:entries=entries6(data)
    else:
        entries = [{'name': name, 'text': value.decode('utf-8') if isinstance(value, bytes) else value}
                   for name, value in l8.archive_entries(data)]
    collector=DrawingCollector()
    for s in data['students']:
        identity=identity_name(s['username'],s['epoch'])
        entries.append({'name':'students/'+identity+'.txt','text':'学生账号：'+s['username']+'\n账号版本：'+s['epoch']+'\n账号状态：'+s['accountStatus']+'\n\n'+dumps(s)})
        if course==6:
            collector.six(s,s.get('payload'),'当前记录/修订'+str(s['revision']))
            for h in s['history']:collector.six(s,h.get('payload'),'历史/'+str(h['revision'])+'/'+h['kind'])
            for stage,j in s['judgments'].items():collector.six(s,j.get('snapshot'),'冻结判断/'+stage+'/修订'+str(j['revision']))
            for i,r in enumerate(s['legacy']):collector.six(s,r['value'],'旧版/'+str(i))
            for table,rows in s['legacy71'].items():
                for i,r in enumerate(rows):collector.six(s,r,table+'/'+str(i))
            for a in s['ai']:collector.six(s,a.get('context_json'),'AI上下文/'+str(a['id']))
        else:
            collector.eight(s,s.get('value'),'当前记录/修订'+str(s['revision']))
            for h in s['history']:collector.eight(s,h['value'],'历史/修订'+str(h['revision']))
            if s.get('legacy'):collector.eight(s,s['legacy']['value'],'旧版/修订'+str(s['legacy']['revision']))
    entries.append(csv_entry('drawings-index.csv',['学生账号','账号版本','账号状态','来源及修订','PNG文件','底图','画线数','标记数'],collector.rows))
    counts={**data['counts'],'drawings':len(collector.drawings),'drawingReferences':len(collector.rows)}
    warnings=data.get('warnings',[])+collector.warnings
    counts['unrenderedDrawings'] = sum(bool(w.get('unrendered')) for w in collector.warnings)
    if collector.warnings:
        entries.append(csv_entry('export-issues.csv', ['学生账号', '账号版本', '来源', '提示'],
                                 ([w['username'], w['epoch'], w['source'], w['message']] for w in collector.warnings)))
    entries.append({'name':'EXPORT_README.txt','text':
        '第'+str(course)+'课时 · 全部作业与PNG\n\n'
        'all-data.json 保留完整服务器数据。CSV可用Excel打开；students目录按学生保留完整文本记录。\n'
        'drawings目录为叠加原底图的PNG，drawings-index.csv将每次记录、冻结判断和历史版本对应至图片。\n'
        '同一学生同一底图上的相同绘图只生成一张PNG；所有版本引用仍保留在索引中。无绘图记录不生成空白图片。\n'
        '第六课新画线使用高清江苏图；旧版1080×738点位按原底图归一化。第八课新旧标记分别使用各自底图。\n'
        '范围为已保存到服务器的全部本课记录，含未完成、历史账号和停用账号，不受教师当前列表或班次筛选。\n'
        '本机未上传草稿和已物理删除记录无法从服务器导出。文本与绘图原始坐标均留在JSON。\n'
        'CSV使用UTF-8 BOM；公式开头文本加单引号，JSON保留原文。\n\n统计：\n'+dumps(counts)+'\n\n提示：\n'+dumps(warnings)})
    return {'schemaVersion':'course-export76','course':course,'courseName':data['course'],
            'exportedAt':data['exportedAt'],'counts':counts,'entries':entries,'drawings':collector.drawings,'warnings':warnings}


def install(app, legacy_db, db_path):
    if app.config.get('COURSE_EXPORT76'):return
    app.config['COURSE_EXPORT76']=True
    bp=Blueprint('course_export76',__name__,url_prefix='/api/course-export76')
    curriculum_path=Path(__file__).resolve().parent.parent/'frontend/assets/lesson8-r70/content.json'

    @bp.get('/<int:course>')
    def export(course):
        if request.headers.get('X-GeoMind-Student-Token') or session.get('role')=='student':
            return jsonify(error='仅教师可导出本课数据'),403
        if session.get('role')!='teacher':return jsonify(error='请先登录教师账号'),401
        if course not in (6,8):return jsonify(error='请选择第六或第八课时'),404
        try:
            result = manifest(course,db_path,curriculum_path, demo=app.config.get('DEMO_CLASSROOM'))
            if app.config.get("DEMO_CLASSROOM"):
                result["data_kind"] = "演示数据（虚构）"
            return export_response(result)
        except (sqlite3.Error,ValueError,TypeError,KeyError,OSError,AttributeError,RecursionError) as error:
            app.logger.warning('Course export76 failed: %s', type(error).__name__)
            return jsonify(error='未生成导出，请联系教师检查数据或部署。'),503

    @bp.after_request
    def private(response):
        response.headers['Cache-Control']='no-store, private'
        response.headers['X-Content-Type-Options']='nosniff'
        return response
    app.register_blueprint(bp)
