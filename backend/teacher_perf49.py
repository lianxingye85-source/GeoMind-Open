"""R49: read-only, teacher-authenticated incremental student synchronisation."""
import json
from flask import request, jsonify

def install(app, db, teacher_required):
    @app.post('/api/teacher/students-delta')
    @teacher_required
    def teacher_students_delta49():
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or not isinstance(body.get('known', {}), dict):
            return jsonify(error='known must be an object'), 400
        known = body.get('known', {})
        if len(known) > 10000:
            return jsonify(error='too many revisions'), 400
        # Read metadata and changed states in one SQLite snapshot.
        with db() as conn:
            conn.execute('BEGIN')
            columns = {r[1] for r in conn.execute('PRAGMA table_info(users)')}
            epoch = 'u.account_epoch33' if 'account_epoch33' in columns else 'u.created_at'
            rows = conn.execute('SELECT u.username,s.revision,s.updated_at,'+epoch+' AS epoch FROM users u JOIN student_states s USING(username) WHERE u.disabled=0 ORDER BY s.updated_at DESC,u.username').fetchall()
            tokens = {r['username']: json.dumps([r['revision'],r['updated_at'],r['epoch']],separators=(',',':')) for r in rows}
            changed = [r['username'] for r in rows if known.get(r['username']) != tokens[r['username']]]
            students = []
            for offset in range(0, len(changed), 400):
                names = changed[offset:offset+400]
                query = 'SELECT username,state_json,revision,updated_at FROM student_states WHERE username IN ('+','.join('?' for _ in names)+')'
                for r in conn.execute(query,names):
                    state = json.loads(r['state_json'])
                    if isinstance(state, dict):
                        state['name'] = r['username']
                        students.append(dict(username=r['username'],data=state,revision=r['revision'],updated_at=r['updated_at']))
        response = jsonify(students=students,roster=list(tokens),tokens=tokens,version=49)
        response.headers['Cache-Control'] = 'no-store'
        return response
