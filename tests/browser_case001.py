"""Drive CASE 001 through its student UI and verify its two drawings and signed reply."""
import argparse
import json
import os
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from support import Server


def exercise(page, base, screenshots, offline=False):
    def visible(selector):
        return page.locator(selector).filter(visible=True).first

    def click(selector):
        visible(selector).click()

    def fill(selector, value):
        visible(selector).fill(value)

    def draw(selector):
        canvas = visible(selector)
        canvas.scroll_into_view_if_needed()
        box = canvas.bounding_box()
        x, y, w, h = [box[k] for k in ("x", "y", "width", "height")]
        page.mouse.move(x + .57*w, y + .26*h)
        page.mouse.down()
        page.mouse.move(x + .33*w, y + .73*h, steps=12)
        page.mouse.up()

    page.goto(base)
    click('[data-demo-role="student"]')
    if offline:
        page.locator('#ui29CatalogRail button').first.wait_for()
        teacher = page.context.browser.new_context()
        room = [cookie for cookie in page.context.cookies() if cookie['name'] == 'geomind_room']
        assert len(room) == 1
        teacher.add_cookies(room)
        assert teacher.request.post(base+'/api/demo/start', data={'role':'teacher'}).ok
        assert teacher.request.post(base+'/api/classroom/ai', data={'course':1, 'stages':[True,True,False,True]}).ok
        teacher.close()
    click('[data-case45-enter="1"]')
    click('[data-tsb-role="male"]')
    click('[data-tsb-action="confirm-role"]')
    click('[data-cine-enter]')
    click('[data-cine-voice="6"]')
    click('[data-tsb-choice="西南地区"]')
    fill('#tsbInitialReason', '演示判断。盆地可以提供粮食，交通条件仍须比较。')
    click('[data-tsb-action="finish-stage1"]')

    page.wait_for_function("document.querySelector('#tsbBaseMap')?.naturalWidth > 0")
    fill('#tsbPopulationObservation', '东部人口密集')
    fill('#tsbPopulationDenseArea', '东南部平原')
    fill('#tsbPopulationSparseArea', '西北部高原')
    fill('#tsbPopulationBoundaryReason', '平原和盆地人口较密，沿疏密变化处画线。')
    fill('#tsbPopulationLimitation', '人口密度可提示居住条件，仍须核对交通。')
    draw('#tsbMapCanvas')
    click('[data-tsb-action="save-map"]')
    page.get_by_text('还缺条件', exact=True).filter(visible=True).first.click()
    fill('#tsbLineReflection', '两条线在局部地区存在差异，画线尺度会影响比较。')
    fill('#case44ComparisonSupport', '人口图支持比较聚集程度，迁移条件还需交通图。')
    click('[data-tsb-action="finish-stage2"]')

    fill('#researchNeeds32', '希望比较人口分布、通往盆地的交通条件和沿线地势。')
    click('[data-u32="unlock-maps"]')
    notes = {
        'population':'盆地内部人口聚集，可以进一步调查粮食供给。',
        'transport':'道路沿谷地延伸，进山路段运输成本需要核对。',
        'terrain':'盆地周围地势高，车辆通过的山口需要考察。',
        'rainfall':'盆地和西北内陆降水条件不同，应调查供水量。',
    }
    for material, note in notes.items():
        click(f'[data-tsb-evidence="{material}"]')
        fill('#tsbEvidenceObservation', note)
        click('[data-tsb-action="record-evidence"]')
    fill('#researchSummary32', '人口和交通分布均有差异，盆地内外须分别评价。')
    click('[data-cine-worktab="decision"]')
    for key in ('population', 'transport'):
        click(f'[data-fun26-choice="{key}"]')
        fill(f'[data-fun26-note="{key}"]', notes[key])
    page.locator('#fun26Relation').select_option(index=2)
    click('[data-fun26-action="seal"]')
    click('[data-tsb-direction="西南地区"]')
    fill('#tsbMigrationReason', '盆地内人口与粮食生产较集中，需要补查进山交通容量。')
    click('#case44SaveProposal')
    click('[data-u32="review-next"]')
    click('[data-tsb42-action="compose-ai"]')
    with page.expect_response(lambda r: r.url == base+'/api/ai' and r.request.method == 'POST') as ai:
        click('#tsb42AISend')
    if offline:
        assert ai.value.status == 403
        click('[data-tsb42-action="local-hint"]')
        expect(page.locator('#tsb42AIAnswer')).to_contain_text('教师线索卡')
        expect(page.locator('#case44GroupSection')).not_to_be_visible()
    else:
        assert ai.value.ok
        expect(page.locator('#tsb42AIStatus')).to_contain_text('请阅读意见')
    fill('#case44AIAction', '还须查运输能力和本地粮食余量，比较两条路线的代价。')
    click('#case44Join')
    fill('#groupInput', '演示小组记录。比较盆地供给与山区交通成本。')
    click('button[onclick="sendGroup()"]')
    page.locator('#tsbGroupDirection').select_option(label='西南地区')
    fill('#tsbGroupDirectionReason', '小组认为盆地供给条件值得考虑，同时需要进一步核对通道容量。')
    click('#tsbSubmitGroupReason')
    click('[data-tsb-action="finish-stage3"]')

    click('[data-tsb-final="西南地区"]')
    fill('#tsbFinalRecommendation', '建议调查西南盆地，以道路和人口供给资料评估迁移条件，并分段核对运输。')
    fill('#tsbRevisionReason', '初判只考虑粮食，对比交通和地形后，需要调查入盆地道路的通行能力。')
    draw('#tsbFinalMapCanvas')
    click('[data-tsb-action="save-final-map"]')
    click('[data-tsb-action="archive"]')
    click('[data-finale="confirm"]')
    expect(page.locator('#tsb37Readable')).to_contain_text('建议调查西南盆地')
    for _ in range(60):
        state = page.request.get(base+'/api/state').json()['data']
        if sorted(state['completed']) == [1, 2, 3, 4] and state['fields'].get('tsbFinalReport'):
            break
        time.sleep(.2)
    else:
        raise AssertionError('签发页已呈现，服务器未保存四阶段及签发原文')
    if offline:
        record = json.loads(state['fields']['tsbLesson1V42'])
        assert record['aiMode'] == 'local' and record['localHint'] and not record.get('aiAnswer')
        assert record['aiAction44'] and record['aiReviewSignature']
    for field in ('tsbMapDrawing', 'tsbFinalMap'):
        assert any(len(stroke['pts']) >= 2 for stroke in json.loads(state['fields'][field]))
    if screenshots:
        screenshots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(screenshots/'case001-signed.png'))
    page.reload()
    saved_again = page.request.get(base+'/api/state').json()['data']
    assert saved_again['fields']['tsbFinalReport'] == state['fields']['tsbFinalReport']
    route = 'teacher disabled AI, used clue card' if offline else 'mock AI accepted'
    print(f'PASS CASE001: four stages, two drawings, four map observations, {route}, discussion, signed server record and reload')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screenshots', type=Path)
    parser.add_argument('--offline', action='store_true', help='Have a separate authorized teacher close AI for stage 3.')
    args = parser.parse_args()
    with Server() as server, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None)
        page = browser.new_page(viewport={'width':1366,'height':768}, reduced_motion='reduce')
        page.set_default_timeout(11000)
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(server.base+'/') else r.abort())
        try:
            exercise(page, server.base, args.screenshots, args.offline)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
