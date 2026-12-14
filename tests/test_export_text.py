"""Defensive regression tests using invented geographic labels and learner accounts."""
import csv
import io
import json
import secrets
import shutil
import subprocess
import sys
import unittest

from support import Client, ROOT, Server

sys.path.insert(0, str(ROOT))
from backend.course_export77 import csv_entry
from backend.lesson8_export75 import csv_bytes
from backend.policy import validate_state
from backend.spreadsheet import literal_text


SAMPLES = {
    '温度,海拔': '温度,海拔',
    '别名“低地”与"平原"': '别名“低地”与"平原"',
    '坡度 < 5°': '坡度 < 5°',
    '高地\n低地': '高地\n低地',
    ' =温差': "' =温差",
    '\ufeff＋海拔': "'\ufeff＋海拔",
    '\t＠班组': "'\t＠班组",
    '-气温': "'-气温",
}


class ExportText(unittest.TestCase):
    def test_server_csv_fields(self):
        self.assertEqual([literal_text(x) for x in SAMPLES], list(SAMPLES.values()))
        rows = [[label] for label in SAMPLES]
        for data in (csv_bytes(['标签'], rows).decode('utf-8-sig'),
                     csv_entry('records.csv', ['标签'], rows)['text'].lstrip('\ufeff')):
            self.assertEqual(list(csv.reader(io.StringIO(data))), [['标签']] + [[v] for v in SAMPLES.values()])

    @unittest.skipUnless(shutil.which('node'), 'requires Node.js for the browser-side formatter')
    def test_browser_csv_fields(self):
        source = ROOT / 'frontend/assets/competition/spreadsheet.js'
        run = subprocess.run(['node', '-e', """
            const fs = require('fs');
            global.window = {};
            require(process.argv[1]);
            const labels = JSON.parse(fs.readFileSync(0, 'utf8'));
            process.stdout.write(JSON.stringify(labels.map(s => [
              window.GeoMindSpreadsheet.text(s), window.GeoMindSpreadsheet.csvCell(s)
            ])));
        """, str(source)], input=json.dumps(list(SAMPLES)), text=True, capture_output=True, check=True)
        for (plain, encoded), expected in zip(json.loads(run.stdout), SAMPLES.values(), strict=True):
            self.assertEqual(plain, expected)
            self.assertEqual(next(csv.reader(io.StringIO(encoded))), [expected])

    def test_teacher_dashboard_containers(self):
        row = {'id': 1, 'key': '方法课'}
        validate_state({'fields': {'备注': '演示'}, 'aiHistory': [], 'completed': [1], 'logs': []}, [row])
        for key in ('completed', 'aiHistory', 'logs', 'fields'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_state({key: '待核对'}, [row])

    def test_student_identity_follows_session(self):
        with Server() as server:
            client = Client(server.base)
            name, password = 'example_a', secrets.token_hex(12)
            client.post('/api/auth/register', {'username': name, 'password': password,
                        'join_code': server.join_code, 'initial_state': {'name': '界面备注'}}, expect=201)
            logged = client.post('/api/auth/student-login', {'username': name, 'password': password})
            self.assertEqual(logged['data']['name'], name)
            read = client.call('/api/state')
            state = {**read['data'], 'name': '新界面备注'}
            client.call('/api/state', 'PUT', {'data': state, 'expected_revision': read['revision']})
            self.assertEqual(client.call('/api/state')['data']['name'], name)


if __name__ == '__main__':
    unittest.main()
