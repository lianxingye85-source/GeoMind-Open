"""Check December classroom revisions on the student-facing site with fictional records."""
import argparse
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser_courses import StudentView
from support import Server


def check(browser, server, width, shots):
    view = StudentView(browser, server, width, 830, shots)
    page = view.page
    view.enter(3, 2)
    view.click('[data-case43-action="accept"][data-case43-mode="2"]')
    canvas = page.locator("#agriJiangsuCanvas")
    tools = canvas.locator("xpath=ancestor::div[contains(@class,'agri-draw-layout')][1]").locator(".agri-tools")
    page.wait_for_function("document.getElementById('agriJiangsuCanvas').onpointerdown && data.agriculture.fields.anhuiBasemapMigrationV46===1")
    # Use a single uncertain-boundary mark for this undo/redo check.
    # The course regression independently exercises continuous freehand drawing.
    tools.get_by_role("button",name="标记不确定边界").click()
    canvas.click()
    count = lambda: page.evaluate("AGRI_CANVASES.agriJiangsuCanvas.actions.length")
    before = count()
    assert before > 0
    tools.get_by_role("button",name="撤销上一步操作").click()
    assert count() == before - 1
    tools.get_by_role("button",name="恢复上一步操作").click()
    assert count() == before
    colors = tools.locator("button").evaluate_all("(buttons)=>buttons.map(b=>getComputedStyle(b).backgroundColor)")
    assert len(set(colors)) >= 4, colors
    assert page.locator("#agriJiangsuRevCanvas").count() == 1
    expect(page.locator(".case-anhui-transition")).to_have_count(1)
    view.click('[data-case43-action="ai"]')
    expect(page.locator("#case45FloatingAI")).to_be_visible()
    assert page.locator("#chatInput").input_value() == ""
    assert not page.locator("#case45FloatingAIBody .bubble").all_text_contents()
    page.keyboard.press("Escape")
    view.click('[data-case43-action="hub"]')

    view.enter(4, 8)
    view.click('[data-case43-action="accept"][data-case43-mode="8"]')
    view.click("#ag2AIOpen51")
    input_box = page.locator("#ag2AIInput51")
    assert input_box.get_attribute("placeholder").startswith("示例：")
    assert input_box.input_value() == ""
    requests=[]
    page.on("request",lambda req: requests.append(req.url) if '/api/ai' in req.url and req.method=='POST' else None)
    page.locator("#ag2AISend51").click()
    page.wait_for_timeout(200)
    assert not requests
    input_box.fill("演示草稿，准备比较界线两侧的作物。")
    view.click("#ag2AIClose51")
    view.click("#ag2AIOpen51")
    expect(input_box).to_have_value("演示草稿，准备比较界线两侧的作物。")
    view.click("#ag2AIClose51")
    assert len(page.locator('#agri2-stage3 .case43-brief li').all_text_contents())==3
    if shots: page.screenshot(path=str(shots/f"case004-tasks-{width}.png"))
    view.click('[data-case43-action="hub"]')

    view.enter(7, 6)
    view.click('[data-case43-action="accept"][data-case43-mode="6"]')
    page.locator("#defL1RawQuestion").fill("演示记录：这里的航线通向哪些港口？")
    y = page.evaluate("window.scrollY")
    view.click('[data-case43-action="sources"]')
    desk=page.locator("#case7ReadingDrawer")
    expect(desk).to_be_visible()
    assert desk.locator("summary").count()==2
    desk.locator("summary").nth(1).click()
    link=desk.locator('details[open] a[href^="/assets/"]')
    assert desk.locator('details[open] a[href^="https://"]').count()==1
    assert page.request.get(server.base+link.get_attribute("href")).body()[:5]==b'%PDF-'
    expect(page.locator("#defL1RawQuestion")).to_be_visible()
    assert abs(page.evaluate("window.scrollY")-y) < 5
    if shots: page.screenshot(path=str(shots/f"case007-reading-{width}.png"))
    page.keyboard.press("Escape")
    view.click('[data-case43-action="ai"]')
    ai=page.locator("#case45FloatingAI")
    expect(ai).to_be_visible()
    assert ai.bounding_box()["width"] < width * .80
    expect(page.locator("#defL1RawQuestion")).to_have_value("演示记录：这里的航线通向哪些港口？")
    page.locator("#chatInput").fill("演示草稿：比较两张图时，应先看哪些图例？")
    view.click("#case45CloseAI")
    view.click('[data-case43-action="ai"]')
    expect(page.locator("#chatInput")).to_have_value("演示草稿：比较两张图时，应先看哪些图例？")
    view.click("#mainSendBtn")
    page.wait_for_function("data.lessonAI['专题四·第一课时'].history.some(m=>m.role==='assistant')")
    expect(ai).to_be_visible()
    assert not page.locator('#aiReliabilityDockV16:visible').count()
    view.click("#case45CloseAI")
    view.click('[data-case43-action="hub"]')

    view.enter(8,7)
    view.click('.l8-home-start')
    expect(page.locator("#l8-status")).to_be_visible()
    assert page.locator('#defL2Stepbar button').count()==4
    assert page.locator('#l8-opening-maps .l8-atlas-tabs button').count()==3
    assert page.locator('#l8-help,#l8-help-open,#l8-build-info,.l8-mission-strip').count()==0
    page.wait_for_function("getComputedStyle(document.querySelector('#defL2Stepbar button.active')).backgroundColor === 'rgb(234, 220, 181)'")
    if shots: page.screenshot(path=str(shots/f"case008-stage-{width}.png"))
    assert not view.errors,view.errors
    view.ctx.close()
    print(f"PASS {width}px: drawing history, four-stage prompts, blank chat, placeholder, retained draft, two readings, sidebar and map tabs",flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    if args.screenshots: args.screenshots.mkdir(parents=True,exist_ok=True)
    with Server() as server,sync_playwright() as engine:
        browser=engine.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,args=['--no-sandbox'])
        for width in (1366,1000): check(browser,server,width,args.screenshots)
        browser.close()
