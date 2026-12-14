"""Exercise the optional extension in a separate classroom without editing the formal registry."""
import json
import os
import secrets
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

def run():
    with tempfile.TemporaryDirectory(prefix='geomind-template-') as tmp:
        os.environ.update(SESSION_SECRET=secrets.token_hex(32), TEACHER_PASSWORD=secrets.token_urlsafe(20))
        from backend.classroom import create_classroom
        from backend.policy import load_registry
        example = json.loads((ROOT / 'course-template/manifest.json').read_text())
        formal = load_registry()
        assert len(formal) == 8 and all(c['code'] != example['code'] for c in formal)
        path = Path(tmp)
        app = create_classroom(path, secrets.token_hex(32), formal + [example], True)
        client = app.test_client()
        assert client.post('/api/demo/start', json={'role':'student'}).status_code == 200
        code = example['code']
        page = client.get('/extensions/' + code)
        assert page.status_code == 200 and '课程开发示例' in page.get_data(as_text=True)
        resource = '/api/extensions/' + code
        state = client.get(resource + '/state').get_json()
        assert state['revision'] == 0
        values = {}
        for stage in range(1,5):
            values[str(stage)] = f'虚构观察{stage}'
            result = client.put(resource+'/state', json={'expected_revision':stage-1, 'stage':stage, 'value':{'answers':dict(values)}})
            assert result.status_code == 200, result.get_json()
            assert result.get_json()['revision'] == stage
        assert client.get(resource+'/export').status_code == 403
        assert client.post('/api/demo/start',json={'role':'teacher'}).status_code == 200
        latest = client.get(resource+'/export').get_json()['students']
        assert any(row['value']['answers'] == values for row in latest)
        assert client.get('/extensions/CASE_UNREGISTERED').status_code == 404
        assert load_registry() == formal
        print('PASS: eight formal courses; private opt-in; four confirmed saves; teacher export; student permission; unregistered course blocked.')
if __name__ == '__main__':
    run()
