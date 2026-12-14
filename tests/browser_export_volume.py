"""Download heavy lesson-six / mixed legacy lesson-eight ZIPs in a fresh local demo.

Requires Playwright and Chromium. Load synthetic saved revisions into a disposable
demo database, then use the teacher UI. No external URL or production path is read.
"""
from contextlib import closing
import json
import os
from random import Random
import sqlite3
import time
import zipfile

from playwright.sync_api import sync_playwright

from support import COURSES, Server


def add_revisions(db):
    random = Random(3)
    expected = {}
    for student in range(30):
        name = f'demo{student}'
        points = [{'x': round(random.random(), 5), 'y': round(random.random(), 5)} for _ in range(700)]
        lines = [{'type': 'river', 'points': points}]
        expected[name] = lines
        for revision in range(15):
            value = {'answers': {'evidence': f'虚构样例 {student}-{revision}'}, 'lines': lines, 'completed': []}
            raw = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
            db.execute('INSERT INTO lesson6_history73 (username,epoch,revision,kind,payload,created_at) VALUES (?,?,?,?,?,?)',
                       (name, 'v', revision, 'test', raw, 'time'))
        db.execute('INSERT INTO lesson6_records73 VALUES (?,?,?,?,?)', (name, 'v', revision, raw, 'time'))

    for student in range(4):
        markers = [dict(x=.2 + student * .15, y=.4, base='lesson8-r67', type='node')]
        if student == 1:
            markers.append(dict(x=.4, y=.3, base='unknown-example', type='node'))
        raw = json.dumps({'lesson': {'maps': {'l2FinalMarks': markers}}, 'case': {}})
        db.execute('INSERT INTO lesson8_history67 VALUES (?,?,?,?,?,?)',
                   (f'legacy{student}', 'v', 1, raw, 'demo', 'time'))
    return expected


def verify(archive, course, expected, with_images):
    assert archive.testzip() is None
    data = json.loads(archive.read('all-data.json'))
    assert data['data_kind'].startswith('演示数据')
    if course == 6:
        history = data['rawTables']['lesson6_history73']
        assert len(history) == 450
        assert data['counts']['drawingReferences'] == 480
        assert not data['warnings']
        for row in history:
            student = row['username'].removeprefix('demo')
            original = json.loads(row['payload'])
            assert original['answers']['evidence'] == f"虚构样例 {student}-{row['revision']}"
            assert original['lines'] == expected[row['username']]
    else:
        assert 'unknown-example' in str(data['students'])
    images = [path for path in archive.namelist() if path.endswith('.png')]
    if with_images:
        report = json.loads(archive.read('export-result77.json'))
        assert len(images) == report['pngCreated'] == (30 if course == 6 else 4)
        assert report['pngUnrendered'] == (0 if course == 6 else 1)
        assert all(archive.read(name).startswith(b'\x89PNG\r\n\x1a\n') for name in images)
    else:
        assert not images


def main():
    with Server() as server, sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
        try:
            page = browser.new_page(accept_downloads=True)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(server.base, wait_until='domcontentloaded')
            page.locator('button[data-demo-role=teacher]').click()
            selector = page.locator('#teacherCourseFilter')
            selector.wait_for()
            path = next((server.data / 'rooms').glob('*/geomind.sqlite3'))
            with closing(sqlite3.connect(path)) as db, db:
                expected = add_revisions(db)
            for course in (6, 8):
                selector.select_option(value=COURSES[course-1])
                for mode in ('download', 'text'):
                    start = time.monotonic()
                    with page.expect_download(timeout=120000) as ready:
                        page.locator('#course-export77-' + mode).click()
                    path = ready.value.path()
                    elapsed = time.monotonic() - start
                    with zipfile.ZipFile(path) as archive:
                        verify(archive, course, expected, with_images=mode == 'download')
                    print(f'Lesson {course} {mode}: {path.stat().st_size} bytes, {elapsed:.2f}s, CRC OK')
            assert not errors, errors
        finally:
            browser.close()


if __name__ == '__main__':
    main()
