"""Exercise the four CASE 008 stages in Chromium using fictional classroom work."""
import argparse
import io
import json
import os
import tempfile
from pathlib import Path
import zipfile

from playwright.sync_api import sync_playwright

from browser_courses import StudentView
from support import Server


def choose_answers(page, phase, questions, correct_one=False):
    blocks = page.locator(f'.l8-quiz[data-phase="{phase}"]')
    count = 0
    changed = False
    for block in blocks.all():
        items = block.locator('fieldset[data-q]').all()
        for item in items:
            qid = item.get_attribute("data-q")
            answer = questions[qid]
            radios = item.locator('input[type="radio"]')
            choice = (answer + 1) % radios.count() if correct_one and not changed and item == items[0] else answer
            radios.nth(choice).check()
            count += 1
        if correct_one and not changed and items:
            block.locator('.l8-check-answers').click()
            first = items[0]
            assert '核对证据' in first.locator('.l8-feedback').inner_text()
            first.locator('input').nth(questions[first.get_attribute('data-q')]).check()
            assert '订正后判断正确' in first.locator('.l8-feedback').inner_text()
            changed = True
    assert count and (changed or not correct_one)
    return count


def mark(page, label, x, y):
    page.locator('#l8-marker-tools').get_by_role('button', name=label, exact=True).click()
    layer = page.locator('#l8-final-map .l8-maplayer')
    layer.scroll_into_view_if_needed()
    box = layer.bounding_box()
    page.mouse.click(box["x"] + x * box["width"], box["y"] + y * box["height"])


def exercise(view):
    p = view.page
    content = view.api('/assets/lesson8-r70/content.json')
    answers = {q['id']: q['answer'] for q in content['questions']}
    phases = {}
    view.enter(8, 7)
    view.click('.l8-home-start')
    p.locator('#def-l2-step1').wait_for()
    p.wait_for_function("!document.querySelector('[data-l8=narrow]').disabled")
    tabs = p.locator('#def-l2-step1 .l8-atlas-tabs button').all()
    assert len(tabs) == 3
    for tab in tabs:
        tab.click()
        image = p.locator('#def-l2-step1 .l8-maplayer img:visible').first
        image.scroll_into_view_if_needed()
        image.evaluate("img => img.decode()")
    p.locator('#def-l2-step1 [data-map=in]:visible').first.click()
    p.locator('#def-l2-step1 [data-map=fit]:visible').first.click()
    p.locator('[data-l8=narrow]').fill("演示初判：比较海峡连接的海域以及民用航线。")
    view.click('[data-submit=framework]')
    assert not p.locator('#def-l2-step2').is_visible()
    phases['pre'] = choose_answers(p, 'pre', answers)
    view.click('[data-submit=framework]')
    p.locator('#def-l2-step2').wait_for()
    view.click('[data-strait=miyako]')
    p.wait_for_function("document.querySelector('#l8-room-status').textContent.includes('/4')")
    for field in p.locator('#l8-criteria textarea').all():
        field.fill("虚构课堂记录，比较通航条件和港口的货运联系。")
    p.locator('[data-l8=keyNode]').fill("演示诊断：结合图例与民用航运联系，说明资料如何支持判断。")
    p.locator('#l8-evidence input').nth(1).check()
    phases['diagnosis'] = choose_answers(p, 'diagnosis', answers, correct_one=True)
    attempts = []
    def fail_first_message(route):
        if route.request.method == 'POST':
            attempts.append(route.request.post_data_json)
            if len(attempts) == 1:
                route.abort()
                return
        route.continue_()

    p.route('**/api/lesson8/room', fail_first_message)
    view.click('#l8-send')
    assert '请先填写' in p.locator('#l8-notice').inner_text()
    p.locator('#l8-message').fill('这是发送失败后需要修改的草稿。')
    view.click('#l8-send')
    p.wait_for_function("!document.querySelector('#l8-send').disabled")
    assert '草稿' in p.locator('#l8-message').input_value()
    p.locator('#l8-message').fill("演示讨论：这张图的比例尺与局部图有什么差别？")
    view.click('#l8-send')
    p.locator('#l8-messages').get_by_text('演示讨论', exact=False).first.wait_for()
    p.unroute('**/api/lesson8/room', fail_first_message)
    assert len(attempts) == 2 and attempts[0]['operation'] != attempts[1]['operation']
    assert '草稿' not in p.locator('#l8-messages').inner_text()
    view.click('#l8-card-send')
    p.locator('#l8-messages').get_by_text('演示诊断', exact=False).first.wait_for()
    view.click('[data-submit=diagnosis]')
    p.locator('#def-l2-step3').wait_for()
    # A single-visitor demonstration may have no other group's submitted diagnosis.
    # Use the classroom-display transcription option provided in the original course.
    p.locator('#def-l2-step3 details summary').filter(has_text='教师展示').click()
    p.locator('[data-l8=manualPeerStrait]').select_option(label='吕宋海峡')
    p.locator('[data-l8=manualPeerClaim]').fill("演示课堂展示：对照图例，说明民用航线之间的联系。")
    view.click('#l8-manual-peer')
    assert '演示课堂展示' in p.locator('#l8-peer-card').inner_text()
    fields = dict(peerEvidence="演示：比例尺有助于比较两处海峡。", peerQuestion="图中的路线是否采用相同尺度？",
                  methodNote="核对图例、比例尺与航程。", routeSuez="马六甲海峡、曼德海峡、直布罗陀海峡",
                  routeCape="好望角", routeCountNormal="5", routeCountCape="2", routeReason="比较商业航运里程。")
    for key, value in fields.items():
        p.locator(f'[data-l8="{key}"]').fill(value)
    view.click('#l8-check-route')
    assert '路线与数量核对正确' in p.locator('#l8-route-feedback').inner_text()
    phases['post'] = choose_answers(p, 'post', answers)
    view.click('[data-submit=comparison]')
    p.locator('#def-l2-step4').wait_for()
    phases['final'] = choose_answers(p, 'final', answers)
    view.loaded('#l8-final-map .l8-maplayer img')
    # Fractions on the course's 1600 × 1000 East Asia basemap: Miyako, Luzon, Shanghai.
    for tag, x, y in [('研究海峡', .414, .464), ('替代方向', .322, .620), ('关联港口', .322, .300)]:
        mark(p, tag, x, y)
    assert p.locator('#l8-final-map .l8-point').count() == 3
    view.click('#l8-undo')
    assert p.locator('#l8-final-map .l8-point').count() == 2
    mark(p, '关联港口', .327, .299)
    p.locator('#l8-final-map').scroll_into_view_if_needed()
    view.photo('case008-markers')
    p.locator('[data-l8=final]').fill('虚构作答：从民用航线联系、运输距离和港口分布比较海峡。')
    p.locator('[data-l8=finalEvidence]').fill('对比同尺度地图与标注位置。')
    view.click('[data-submit=final]')
    p.locator('#l8-finale[open]').wait_for()
    assert '虚构作答' in p.locator('#l8-certificate').inner_text()
    view.photo('case008-signed')
    files = {}
    for ext in ('json','png'):
        with p.expect_download() as ready:
            view.click('#l8-export-'+ext)
        files[ext] = ready.value.path().read_bytes()
    result = json.loads(files['json'])
    lesson = result['lesson']
    assert lesson['completed'] == ['framework', 'diagnosis', 'comparison', 'final']
    assert {m['type'] for m in lesson['maps']['l2FinalMarks']} == {'strait', 'alternative', 'node'}
    assert len(lesson['quizHistory']) >= 4 and any(change['afterFeedback'] for change in lesson['quizChanges'])
    assert files['png'].startswith(b'\x89PNG') and len(files['png']) > 2000
    p.reload(wait_until='domcontentloaded')
    assert view.api('/api/lesson8/state')['value']['case']['report'] == result['case']['report']
    # A new tab shares the sandbox cookie and opens the role selection screen.
    teacher = view.ctx.new_page()
    teacher.goto(view.base, wait_until='domcontentloaded')
    teacher.locator('button[data-demo-role=teacher]').click()
    teacher.locator('#teacherCourseFilter').select_option(value='专题四·第二课时')
    for _ in range(3):
        with teacher.expect_download() as ready:
            teacher.locator('#course-export77-download').click()
        exported_file = ready.value
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / 'download.zip'
            exported_file.save_as(destination)
            packed = destination.read_bytes()
        assert zipfile.is_zipfile(io.BytesIO(packed)), (exported_file.suggested_filename, len(packed), packed[:4].hex())
        with zipfile.ZipFile(io.BytesIO(packed)) as archive:
            assert archive.testzip() is None
            assert '虚构作答' in archive.read('all-data.json').decode()
            csvs = sum(name.endswith('.csv') for name in archive.namelist())
            assert csvs
            exported = json.loads(archive.read('export-result77.json'))
            assert exported['pngCreated'] > 0 and exported['pngUnrendered'] == 0
            assert any(name.endswith('.png') for name in archive.namelist())
    assert not view.errors, view.errors
    return dict(stages=lesson['completed'], questions=phases, peer_source='课堂展示转录',
                png_bytes=len(files['png']), student_json_bytes=len(files['json']),
                teacher_exports=3, teacher_zip_csv=csvs, teacher_zip_png=exported['pngCreated'], map_markers=3, page_errors=len(view.errors))


def cross_group(browser, server):
    """Prepare two existing stage-2 records, then interact as two distinct students."""
    from support import new_id
    server.open_courses(server.teacher())
    content = server.client.call('/assets/lesson8-r70/content.json')
    password = new_id()
    clients = {}
    for username, strait in [('sample_harbor', 'miyako'), ('sample_tide', 'miyako'), ('sample_route', 'luzon')]:
        client = server.student(username, password)
        clients[username] = client
        state = client.call('/api/lesson8/state')
        for stage, plan in zip(('framework','diagnosis'), content['quizPlan'][:2], strict=True):
            value = state['value']
            lesson = value['lesson']
            lesson.setdefault('completed', []).append(stage)
            lesson.setdefault('quiz', {})[plan['phase']] = {q: 0 for q in plan['ids']}
            lesson.setdefault('fields', {})['strait'] = strait
            if stage == 'diagnosis':
                lesson['card'] = dict(strait=strait, keyNode='虚构资料：不同海域间的民用航线。',
                                      evidence=['三海峡同尺度图'])
            state = client.post('/api/lesson8/state', {'baseRevision':state['revision'], 'operation':new_id(), 'value':value})
    contexts, pages = [], []
    try:
        for username in ('sample_harbor','sample_tide'):
            ctx = browser.new_context(viewport={'width':1366,'height':768}, reduced_motion='reduce')
            contexts.append(ctx)
            page = ctx.new_page()
            page.set_default_timeout(10000)
            page.goto(server.base, wait_until='domcontentloaded')
            page.locator('#username').fill(username)
            page.locator('#password').fill(password)
            page.locator('#loginScreen button:visible').filter(has_text='调取我的案卷').first.click()
            page.locator('#ui29CatalogRail button').nth(7).click()
            page.locator('[data-case45-enter="7"]:visible').first.click()
            page.locator('.l8-home-start:visible').click()
            page.wait_for_function("!document.querySelector('[data-l8=narrow]').disabled")
            page.locator('#defL2Stepbar button').nth(1).click()
            page.locator('#l8-join').click()
            page.wait_for_function("document.querySelector('#l8-room-status').textContent.includes('/4')")
            pages.append(page)
        primary, partner = pages
        partner.locator('#l8-message').fill('虚构同组发言：请核对图例。')
        partner.locator('#l8-send').click()
        primary.locator('#l8-messages').get_by_text('虚构同组发言', exact=False).first.wait_for(timeout=12000)
        assert '2/4' in primary.locator('#l8-room-status').inner_text()
        room = clients['sample_harbor'].call('/api/lesson8/room')
        assert len(set(room['members'])) == 2 and not any('sample_' in name for name in room['members'])
        primary.locator('#defL2Stepbar button').nth(2).click()
        primary.locator('#l8-peers-refresh').click()
        primary.locator('#l8-peer-select option').nth(1).wait_for(state='attached')
        primary.locator('#l8-peer-select').select_option(index=1)
        shown = primary.locator('#l8-peer-card').inner_text()
        assert '吕宋海峡' in shown and '虚构资料' in shown and 'sample_route' not in shown
        return {'same_room_members':2, 'cross_context_message':True, 'other_strait_peer_card':True}
    finally:
        for ctx in contexts:
            ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    with Server() as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,
                                     args=['--no-sandbox','--enable-unsafe-swiftshader'])
        try:
            view = StudentView(browser, server, 1366, 768, args.screenshots)
            result = exercise(view)
            view.ctx.close()
            result["classroom"] = cross_group(browser, server)
            print(json.dumps(result, ensure_ascii=False, indent=2))
        finally:
            browser.close()


if __name__ == '__main__':
    main()
