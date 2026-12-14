"""Exercise real, isolated teacher endpoints with invented work and old records."""
import gzip
import io
import json
import sqlite3
import unittest
import zipfile

from support import COURSES, Client, Server, l4_update, new_id


class CourseExports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = Server()
        cls.server.__enter__()
        cls.addClassCleanup(cls.server.__exit__, None, None, None)
        cls.teacher = cls.server.teacher()
        cls.server.open_courses(cls.teacher)
        cls.student = cls.server.student('sample_geography')
        cls.db = cls.server.data / 'classroom' / 'geomind.sqlite3'

    def setUp(self):
        # Only the disposable fixture's history is shared by these two tests.
        if self._testMethodName.startswith('test_six_'):
            with sqlite3.connect(self.db) as db:
                db.execute('DELETE FROM lesson6_history73')

    def test_course_only_discussion_and_pk(self):
        route = '/api/teacher/course-students54'
        request = {'course': COURSES[1], 'export': True}
        for client in (self.student, Client(self.server.base)):
            client.post(route, request, expect=(401, 403))
        room = self.student.post('/api/course-groups73/CASE002/join', {})
        self.student.post('/api/course-groups73/CASE002/message',
                          {'token': room['token'], 'text': '虚构分组发言'})
        sid = self.student.call('/api/lesson2-fix36/pace')['session']
        pk = self.student.post('/api/lesson2-fix36/pk',
                               {'session': sid, 'action': 'create', 'mode': 'solo', 'pack': 'mixed'})
        normal = self.teacher.post(route, {'course': COURSES[1]})
        self.assertNotIn('courseArchive', normal['students'][0]['data'])
        data = self.teacher.post(route, {**request, 'known': normal['tokens']})
        archive = data['students'][0]['data']['courseArchive']
        self.assertEqual(archive['pk'][0]['code'], pk['code'])
        self.assertEqual(len(archive['pk'][0]['questions']), 8)
        self.assertEqual(archive['messages'][0]['content'], '虚构分组发言')
        self.assertNotIn(room['token'], json.dumps(data))
        for course in (COURSES[0], COURSES[2], COURSES[6]):
            other = self.teacher.post(route, {'course': course, 'export': True})
            self.assertNotIn('虚构分组发言', str(other))
            self.assertNotIn(pk['code'], str(other))

    def test_history_and_feedback(self):
        _, _, ack = l4_update(self.student, 'sample_geography')
        with sqlite3.connect(self.db) as db:
            for i in (4, 5):
                db.execute('INSERT INTO lesson_feedback32(username,course,message) VALUES(?,?,?)',
                           ('sample_geography', COURSES[i-1], f'演示反馈{i}'))
        for i in (4, 5):
            url = f'/api/lesson{i}/teacher/student/sample_geography?export=1'
            student = self.teacher.call(url)
            self.assertEqual(student['feedback'][0]['message'], f'演示反馈{i}')
            if i == 4:
                self.assertEqual(student['history'][-1]['revision'], ack['revision'])

    def test_six_spooled_history_duplicates_and_zip(self):
        url = '/api/course-export77/6'
        points = [{'x': i/1000, 'y': (1000-i)/1000} for i in range(1000)]
        with sqlite3.connect(self.db) as db:
            for i in range(20):
                payload = {'lines': [dict(type='river', points=points)], 'answers': {'route': f'记录{i}'}}
                db.execute('INSERT INTO lesson6_history73 VALUES(?,?,?,?,?,?)',
                           ('sample_geography', 'example', i, 'history', json.dumps(payload), 'example'))
        manifest = self.teacher.call(url)
        self.assertGreater(len(json.dumps(manifest)), 2 * 1024 * 1024)
        self.assertEqual(manifest['counts']['drawingReferences'], 20)
        self.assertEqual(len(manifest['drawings']), 1)
        compressed = self.teacher.call(url, headers={'Accept-Encoding': 'gzip'}, binary=True)
        self.assertEqual(json.loads(gzip.decompress(compressed))['drawings'], manifest['drawings'])
        archive = self.teacher.call(url + '?format=zip', binary=True)
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            self.assertIsNone(z.testzip())
            raw = json.loads(z.read('all-data.json'))['rawTables']['lesson6_history73']
            self.assertEqual(len(raw), 20)
            self.assertEqual(json.loads(raw[-1]['payload']), payload)
            self.assertEqual(json.loads(z.read('drawings-data.json')), manifest['drawings'])

    def test_six_distinct_revisions_keep_both_drawings(self):
        marks = [[dict(x=0.2,y=0.4), dict(x=end,y=0.5)] for end in (0.6,0.65,0.6)]
        with sqlite3.connect(self.db) as db:
            for i, points in enumerate(marks):
                revision = {'lines': [dict(type='river',points=points)],'answers':{'route': str(i)}}
                db.execute('INSERT INTO lesson6_history73 VALUES(?,?,?,?,?,?)',
                           ('demo_revision', 'test', i, 'history', json.dumps(revision), 'example'))
        manifest = self.teacher.call('/api/course-export77/6')
        self.assertEqual(manifest['counts']['drawingReferences'],3)
        self.assertEqual(len(manifest['drawings']),2)
        archive = self.teacher.call('/api/course-export77/6?format=zip',binary=True)
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            history = json.loads(z.read('all-data.json'))['rawTables']['lesson6_history73']
        values = sorted(history, key=lambda item: item['revision'])
        self.assertEqual([json.loads(item['payload'])['lines'][0]['points'] for item in values],marks)

    def test_eight_bad_marker_isolation(self):
        state = self.student.call('/api/lesson8/state')
        marks = [dict(type='node', x=0.3, y=0.4, base='lesson8-r67'),
                 dict(type='node', x=0.1, y=0.5, base='unknown-example')]
        state['value']['lesson']['maps'] = {'l2FinalMarks': marks}
        self.student.post('/api/lesson8/state', {'baseRevision': state['revision'], 'operation': new_id(),
                                                 'value': state['value']})
        url = '/api/course-export76/8'
        self.student.call(url, expect=(401, 403))
        compressed = self.teacher.call(url, headers={'Accept-Encoding': 'gzip'}, binary=True)
        manifest = json.loads(gzip.decompress(compressed))
        self.assertEqual(manifest['drawings'][0]['marks'], marks[:1])
        self.assertGreater(manifest['counts']['unrenderedDrawings'], 0)
        entries = {e['name']: e['text'] for e in manifest['entries']}
        self.assertIn('export-issues.csv', entries)
        student = json.loads(entries['all-data.json'])['students'][0]
        self.assertEqual(student['value']['lesson']['maps']['l2FinalMarks'], marks)
        data = self.teacher.call('/api/lesson8/export75?format=zip', binary=True)
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertIn('unknown-example', archive.read('all-data.json').decode())
            self.assertEqual(archive.read('history.csv').decode(), entries['history.csv'])


if __name__ == '__main__':
    unittest.main()
