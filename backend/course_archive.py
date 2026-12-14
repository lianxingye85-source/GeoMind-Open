"""Read supplementary teacher export records within the same course snapshot."""
import json


def feedback(connection, course, username):
    rows = connection.execute(
        'SELECT message,created_at,updated_at FROM lesson_feedback32 WHERE course=? AND username=?',
        (course, username),
    )
    return [dict(row) for row in rows]


def course_archives(connection, course_number, course_key, roster):
    """Do not send discussion history or game details on dashboard refreshes."""
    students = {row['username']: row['account_epoch33'] for row in roster}
    archives = {name: dict(memberships=[], messages=[], pk=[], feedback=[]) for name in students}
    for row in connection.execute(
        'SELECT username,message,created_at,updated_at FROM lesson_feedback32 WHERE course=?', (course_key,)
    ):
        if row['username'] in students:
            archives[row['username']]['feedback'].append(dict(row))
    if course_number not in (1, 2, 3):
        return archives

    course = f'CASE{course_number:03d}'
    # Explicit columns omit the private identity token used to enter discussion rooms.
    for row in connection.execute(
        'SELECT username,epoch,round,group_code,join_order FROM course_members73 WHERE course=? ORDER BY rowid',
        (course,),
    ):
        if students.get(row['username']) == row['epoch']:
            archives[row['username']]['memberships'].append(dict(row))
    for row in connection.execute(
        'SELECT * FROM course_messages73 WHERE course=? ORDER BY id', (course,)
    ):
        if students.get(row['username']) == row['epoch']:
            message = dict(row)
            try:
                message['content'] = json.loads(message['content'])
            except ValueError:
                message['warning'] = '历史消息格式异常，保留原文'
            archives[row['username']]['messages'].append(message)

    if course_number == 2:
        for row in connection.execute('SELECT * FROM lesson2_messages35 ORDER BY id'):
            if row['username'] in students:
                archives[row['username']]['messages'].append(dict(row, source='lesson2_messages35'))
        add_pk_records(connection, archives)
    return archives


def add_pk_records(connection, archives):
    # Historical matches predate account epochs. Never attribute a room created
    # before registration to a later account with the same username.
    created = {r[0]: r[1] for r in connection.execute(
        "SELECT username,unixepoch(created_at) FROM users WHERE disabled=0"
    )}
    for row in connection.execute('SELECT state_json,updated_at FROM lesson2_pk36 ORDER BY updated_at,code'):
        room = json.loads(row['state_json'])
        for player in room['players']:
            name = player['name']
            if name not in archives or created.get(name) is None or room['created'] < created[name]:
                continue
            record = {key: room.get(key) for key in (
                'code', 'session', 'pack', 'bank', 'status', 'created', 'start', 'reason', 'questions'
            )}
            answers = player['answers']
            record.update(updatedAt=row['updated_at'], answers=answers, correct=sum(a['correct'] for a in answers),
                          elapsedMs=sum(a['ms'] for a in answers), answered=len(answers))
            archives[name]['pk'].append(record)
