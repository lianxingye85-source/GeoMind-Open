"""Read-only, complete lesson-eight export from one SQLite snapshot.
Preserves historical account epochs, disabled accounts, and legacy-only records.
"""
import csv
import io
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from .spreadsheet import literal_text
from .export_io import export_response

from flask import Blueprint, jsonify, request, session

COURSE = '专题四·第二课时'
TABLES = ('lesson8_records67', 'lesson8_history67', 'lesson8_rooms67',
          'lesson8_members67', 'lesson8_visits67', 'lesson8_messages67')


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def parsed(raw):
    return json.loads(raw) if raw else None


def lesson_only(state):
    if not isinstance(state, dict):
        raise ValueError('学生旧版记录格式错误')
    defense, cases = state.get('defense'), state.get('investigationCasesV43')
    if defense is not None and not isinstance(defense, dict):
        raise ValueError('旧版海洋课时结构错误')
    if cases is not None and not isinstance(cases, dict):
        raise ValueError('旧版案卷结构错误')
    value = {'lesson': (defense or {}).get('l2', {}), 'case': (cases or {}).get('008', {})}
    if any(not isinstance(value[k], dict) for k in ('lesson', 'case')):
        raise ValueError('旧版第八课时结构错误')
    return value


def mapping(value):
    return value if isinstance(value, dict) else {}


def account_status(username, epoch, users):
    user = users.get(username)
    if not user:
        return '账号已移除'
    if str(user['account_epoch33']) != str(epoch):
        return '历史账号版本'
    return '已停用' if user['disabled'] else '当前账号'


def snapshot(db_path, curriculum_path):
    warnings = []

    def read_json(row, key, source):
        try:
            return parsed(row[key])
        except (ValueError, TypeError, RecursionError):
            warnings.append(dict(username=row['username'], epoch=str(row['epoch']), field=source,
                                 message='该条历史字段无法解析，已保留原文，请核对。'))
            return row[key]

    with closing(sqlite3.connect(Path(db_path).resolve().as_uri() + '?mode=ro', uri=True, timeout=10)) as c:
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA query_only=ON')
        c.execute('PRAGMA busy_timeout=10000')
        c.execute('BEGIN')
        known = {r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        missing = set(TABLES) - known
        if missing:
            raise ValueError('第八课时数据表未安装完整')
        users = {r['username']: dict(r) for r in c.execute('SELECT username,account_epoch33,disabled FROM users')}
        grouped = {}

        def student(u, e):
            key = (u, str(e))
            if key not in grouped:
                grouped[key] = {'username': u, 'epoch': str(e), 'accountStatus': account_status(u, e, users),
                                'value': None, 'revision': None, 'classSession': None, 'updatedAt': None,
                                'history': [], 'legacy': None, 'lessonAI': None}
            return grouped[key]

        for row in c.execute('SELECT * FROM lesson8_records67 ORDER BY username,epoch'):
            s = student(row['username'], row['epoch'])
            s.update(value=read_json(row, 'payload', 'current'), revision=row['revision'],
                     classSession=row['class_session'], updatedAt=row['updated_at'], source='lesson8_records67')
        for row in c.execute('SELECT * FROM lesson8_history67 ORDER BY username,epoch,revision'):
            s = student(row['username'], row['epoch'])
            s['history'].append({'revision': row['revision'], 'value': read_json(row, 'payload', 'history/' + str(row['revision'])),
                                 'classSession': row['class_session'], 'time': row['created_at']})
        for row in c.execute('SELECT username,state_json,revision,updated_at FROM student_states ORDER BY username'):
            try:
                state = parsed(row['state_json'])
            except (ValueError, TypeError, RecursionError):
                state = None
            if not isinstance(state, dict):
                # A damaged multi-lesson state must never leak into a single-lesson file.
                warnings.append(dict(username=row['username'], field='student_states',
                                     message='旧档案无法按课时拆分，本次不含该旧档案。'))
                continue
            try:
                value = lesson_only(state)
            except ValueError:
                value = {'lesson': mapping(state.get('defense')).get('l2', {}),
                         'case': mapping(state.get('investigationCasesV43')).get('008', {})}
                warnings.append(dict(username=row['username'], field='legacy',
                                     message='旧版课时格式异常，仅保留能识别为第八课的字段。'))
            ai = state.get('lessonAI') or {}
            if not isinstance(ai, dict):
                warnings.append(dict(username=row['username'], field='lessonAI',
                                     message='旧版AI记录缺少可识别的课时标记，未导出。'))
            course_ai = mapping(ai).get(COURSE)
            if not value['lesson'] and not value['case'] and course_ai is None:
                continue
            epoch = str(users.get(row['username'], {}).get('account_epoch33', 'legacy-unknown'))
            s = student(row['username'], epoch)
            s['lessonAI'] = course_ai
            s['legacy'] = {'value': value, 'revision': row['revision'], 'updatedAt': row['updated_at']}
            if s['value'] is None:
                s.update(value=value, revision=row['revision'], updatedAt=row['updated_at'], source='student_states_legacy')

        rooms = [dict(r) for r in c.execute('SELECT * FROM lesson8_rooms67 ORDER BY class_session,id')]
        messages = []
        for row in c.execute('SELECT * FROM lesson8_messages67 ORDER BY id'):
            m = dict(row)
            m['card'] = read_json(row, 'card', 'messages/' + str(row['id']))
            m['accountStatus'] = account_status(m['username'], m['epoch'], users)
            messages.append(m)
            student(m['username'], m['epoch'])
        members = [dict(r) for r in c.execute('SELECT * FROM lesson8_members67 ORDER BY username,epoch,class_session')]
        visits = [dict(r) for r in c.execute('SELECT * FROM lesson8_visits67 ORDER BY username,epoch,room')]
        for row in members + visits:
            student(row['username'], row['epoch'])
        feedback = []
        if 'lesson_feedback32' in known:
            feedback = [dict(r) for r in c.execute('SELECT username,course,message,created_at,updated_at FROM lesson_feedback32 WHERE course=? ORDER BY username', (COURSE,))]
            for row in feedback:
                student(row['username'], str(users.get(row['username'], {}).get('account_epoch33', 'legacy-unknown')))
        c.rollback()
    curriculum = json.loads(Path(curriculum_path).read_text(encoding='utf-8'))
    students = sorted(grouped.values(), key=lambda s: (s['username'], s['epoch']))
    counts = {'students': len({s['username'] for s in students}), 'accountRecords': len(students),
              'currentRecords': sum(s['source'] == 'lesson8_records67' for s in students if 'source' in s),
              'historyRevisions': sum(len(s['history']) for s in students), 'messages': len(messages),
              'legacySnapshots': sum(s['legacy'] is not None for s in students), 'feedback': len(feedback)}
    for s in students:
        lesson = mapping(mapping(s.get('value')).get('lesson'))
        for field in ('quiz', 'firstAnswers', 'feedbackViews'):
            if lesson.get(field) is not None and not isinstance(lesson[field], dict):
                warnings.append({'username': s['username'], 'epoch': s['epoch'], 'field': field,
                                 'message': '历史结构未转换为选择题列，原值完整保留在all-data.json与answers.csv'})
    return {'schemaVersion': 'lesson8-export75', 'course': COURSE,
            'exportedAt': datetime.now(timezone.utc).isoformat(),
            'scope': '数据库中全部第八课记录，包含当前与历史账号版本、停用账号及旧版记录；不按当前班次或页面筛选',
            'counts': counts, 'warnings': warnings, 'students': students, 'rooms': rooms, 'memberships': members,
            'visits': visits, 'messages': messages, 'feedback': feedback,
            'curriculum': curriculum,
            'notes': ['value为本课当前保存记录；history保留每次服务器确认的修订，legacy为旧版快照，未覆盖当前记录。',
                      '选择题、首答、订正、查看解析、地图坐标、诊断与已保存AI交互均保留在原始课时结构中。',
                      '仅导出已保存至服务器的数据；未上传的本机草稿不在数据库中。',
                      '已物理删除的数据无法恢复。旧版留言表不含账号版本，以原表username保存。',
                      'lessonAI仅提取明确标记为本课的AI记录；无课时标记的全局旧聊天不混入本课。']}


def cell(value):
    if isinstance(value, (dict, list)):
        value = packed(value)
    return literal_text(value)


def csv_bytes(headers, rows):
    out = io.StringIO(newline='')
    writer = csv.writer(out)
    writer.writerow(headers)
    for row in rows:
        writer.writerow([cell(v) for v in row])
    return ('\ufeff' + out.getvalue()).encode('utf-8')


def leaves(value, path=''):
    if isinstance(value, dict) and value:
        for key, item in value.items():
            yield from leaves(item, path + '/' + str(key).replace('~', '~0').replace('/', '~1'))
    elif isinstance(value, list) and value:
        for i, item in enumerate(value):
            yield from leaves(item, path + '/' + str(i))
    else:
        yield path, value


def archive_entries(data):
    """Common uncompressed entries for direct ZIP and browser PNG preparation."""
    yield 'all-data.json', packed(data)
    yield 'students.csv', csv_bytes(['学生账号', '账号版本', '账号状态', '来源', '记录版本', '班次', '更新时间', '已完成阶段'],
        ([s['username'], s['epoch'], s['accountStatus'], s.get('source'), s['revision'], s['classSession'], s['updatedAt'], mapping(mapping(s.get('value')).get('lesson')).get('completed', [])] for s in data['students']))
    yield 'answers.csv', csv_bytes(['学生账号', '账号版本', '账号状态', '字段路径', '内容'],
        ([s['username'], s['epoch'], s['accountStatus'], path, val] for s in data['students'] for path, val in leaves(s['value'])))
    yield 'history.csv', csv_bytes(['学生账号', '账号版本', '记录版本', '班次', '保存时间', '完整历史快照JSON'],
        ([s['username'], s['epoch'], h['revision'], h['classSession'], h['time'], h['value']] for s in data['students'] for h in s['history']))
    yield 'legacy.csv', csv_bytes(['学生账号', '账号版本', '旧版状态版本', '更新时间', '完整旧版课时JSON'],
        ([s['username'], s['epoch'], s['legacy']['revision'], s['legacy']['updatedAt'], s['legacy']['value']] for s in data['students'] if s['legacy']))
    yield 'messages.csv', csv_bytes(['消息编号', '学生账号', '账号版本', '账号状态', '小组房间', '匿名称呼', '内容', '共享诊断卡', '时间'],
        ([m['id'], m['username'], m['epoch'], m['accountStatus'], m['room'], m['alias'], m['text'], m['card'], m['created_at']] for m in data['messages']))
    yield 'feedback.csv', csv_bytes(['学生账号', '课时', '留言', '创建时间', '更新时间'],
        ([m['username'], m['course'], m['message'], m['created_at'], m['updated_at']] for m in data['feedback']))
    yield 'ai.csv', csv_bytes(['学生账号', '账号版本', '保存位置', '字段路径', '内容'],
        ([s['username'], s['epoch'], source, path, val] for s in data['students']
         for source, raw in [('lessonAI/专题四·第二课时', s.get('lessonAI')),
                             ('当前课时/aiHistory', mapping(mapping(s.get('value')).get('lesson')).get('aiHistory')),
                             ('旧版快照/aiHistory', mapping(mapping(mapping(s.get('legacy')).get('value')).get('lesson')).get('aiHistory'))]
         if raw is not None for path, val in leaves(raw)))
    questions = {q['id']: q for q in data['curriculum'].get('questions', [])}
    quiz_rows = []
    for s in data['students']:
        lesson = mapping(mapping(s.get('value')).get('lesson'))
        for phase, answers in mapping(lesson.get('quiz')).items():
            if not isinstance(answers, dict): continue
            for qid, answer in answers.items():
                q = questions.get(qid, {})
                first = mapping(mapping(lesson.get('firstAnswers')).get(phase)).get(qid, {})
                if not isinstance(first, dict): first = {'choice': first}
                quiz_rows.append([s['username'], s['epoch'], phase, qid, q.get('question') or q.get('stem'), q.get('concept') or q.get('dimension'), q.get('options'), answer, first.get('choice'), q.get('answer'), first.get('time'), mapping(mapping(lesson.get('feedbackViews')).get(phase)).get(qid)])
    yield 'quizzes.csv', csv_bytes(['学生账号', '账号版本', '阶段', '题号', '题干', '维度', '选项列表', '当前选项编号（从0开始）', '首次选项编号（从0开始）', '标准选项编号（从0开始）', '首次作答时间', '查看解析记录'], quiz_rows)
    yield 'README.txt', '第八课时全部学生数据\n\nall-data.json：完整数据，包括所有修订、讨论、地图坐标、诊断、选择题与课程题库。\nanswers.csv：当前完整课时逐字段明细；字段路径采用JSON Pointer格式，数组下标从0开始。\nquizzes.csv：选择题分析表，选项编号从0开始。所有首答/修改/提交历史在all-data.json中保留。\nstudents.csv：学生与账号版本索引。\nhistory.csv：每次保存的历史快照。legacy.csv：旧版课时快照。\nmessages.csv：全部讨论消息。feedback.csv：本课原平台留言。ai.csv：明确归属本课的AI记录，含课时助手与新旧课时内交互。无课时标记的全局旧聊天不混入。\n\nCSV使用UTF-8 BOM，可用Excel打开；长文本及嵌套数据以all-data.json为完整原始记录。CSV中公式开头的文本加单引号防止执行，JSON保留原文。\n\n导出范围：全部已存服务器数据，含历史账号版本和停用账号，不受当前班次、列表分页或是否完成签发影响。未上传的本机草稿不在数据库中。\n\n统计：\n' + json.dumps(data['counts'], ensure_ascii=False, indent=2) + '\n\n历史结构提示：\n' + json.dumps(data['warnings'], ensure_ascii=False, indent=2)


def install(app, legacy_db, db_path):
    if app.config.get('LESSON8_EXPORT75'):
        return
    app.config['LESSON8_EXPORT75'] = True
    bp = Blueprint('lesson8_export75', __name__, url_prefix='/api/lesson8')
    curriculum_path = Path(__file__).resolve().parent.parent / 'frontend/assets/lesson8-r70/content.json'

    @bp.get('/export75')
    def export():
        if request.headers.get('X-GeoMind-Student-Token') or session.get('role') == 'student':
            return jsonify(error='仅教师可导出本课数据'), 403
        if session.get('role') != 'teacher':
            return jsonify(error='请登录教师账号'), 401
        fmt = request.args.get('format', 'zip')
        if fmt not in ('zip', 'json'):
            return jsonify(error='导出格式须为zip或json'), 400
        try:
            data = snapshot(db_path, curriculum_path)
            if app.config.get("DEMO_CLASSROOM"):
                data["data_kind"] = "演示数据（虚构）"
            filename = 'lesson8-all-' + datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S') + '.' + fmt
            entries = archive_entries(data) if fmt == 'zip' else None
            response = export_response(data, filename=filename, entries=entries)
        except (sqlite3.Error, OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError) as error:
            app.logger.warning('Lesson 8 export failed: %s', type(error).__name__)
            return jsonify(error='本课数据未能完整读取，未生成导出文件。请重试并检查服务器日志。'), 503
        response.headers['X-GeoMind-Student-Count'] = str(data['counts']['students'])
        response.headers['X-GeoMind-Record-Count'] = str(data['counts']['accountRecords'])
        return response

    @bp.after_request
    def no_cache(response):
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        return response
    app.register_blueprint(bp)
