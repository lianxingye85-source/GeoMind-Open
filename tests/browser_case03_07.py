"""Playwright regression for two original lessons, using a disposable local demo."""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from support import Server


def show_first_page(page, mode):
    page.locator("#ui29CatalogRail button").nth({2: 2, 6: 6}[mode]).click()
    page.locator(f'[data-case45-enter="{mode}"]:visible').first.click()
    page.locator(f'[data-case43-action="accept"][data-case43-mode="{mode}"]:visible').first.click()


def third_lesson(page):
    show_first_page(page, 2)
    rows = page.locator("#agriObservationRows input")
    for i in range(rows.count()):
        rows.nth(i).fill(("演示观察：沿江较集中", "演示观察：北部较少", "与另一作物有重合")[i % 3])
    page.get_by_role("button", name="保存观察表", exact=True).click()
    canvas = page.locator("#agriJiangsuCanvas")
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    # Work within the visible part of the map even on a small display.
    points = [(box["x"] + box["width"] * x, box["y"] + box["height"] * y)
              for x, y in ((.36, .45), (.47, .49), (.55, .55))]
    page.mouse.move(*points[0])
    page.mouse.down()
    for point in points[1:]:
        page.mouse.move(*point, steps=6)
    page.mouse.up()
    page.get_by_role("button", name="保存第一次区划", exact=True).click()
    record = None
    for _ in range(40):
        record = page.request.get(page.url.split('#')[0].rstrip('/') + '/api/state').json()['data']
        if record.get('agriculture', {}).get('drawings', {}).get('jiangsuInitial'):
            break
        page.wait_for_timeout(350)
    drawing = record['agriculture']['drawings']['jiangsuInitial']
    assert any(item.get('type') == 'stroke' and len(item['points']) > 1 for item in drawing)
    return drawing


def teacher_export(page, base, drawing, screenshots):
    # Keep the same visitor cookie when switching the role in the isolated classroom.
    page.goto(base)
    session = page.request.get(base + "/api/auth/session").json()
    assert session["role"] == "student"
    page.request.post(base + "/api/auth/logout", data={})
    page.goto(base)
    page.locator('[data-demo-role="teacher"]:visible').click()
    page.locator("#teacherCourseFilter").select_option("专题二·第一课时")
    page.locator("#l3Open65").click()
    page.locator("#l3List65 button").filter(has_text="demo_explorer").click()
    download_json = page.get_by_role("button", name="下载该学生绘图 JSON")
    with page.expect_download() as event:
        download_json.click()
    saved = json.loads(Path(event.value.path()).read_text())
    assert saved["agriculture"]["drawings"]["jiangsuInitial"] == drawing
    card = page.locator("#l3Preview65 section").filter(has_text="江苏初划 · 提交版").first
    with page.expect_download() as event:
        card.get_by_role("button", name="下载 PNG").click()
    data = Path(event.value.path()).read_bytes()
    assert data.startswith(b"\x89PNG\r\n\x1a\n") and data[-8:-4] == b"IEND"
    if screenshots:
        card.scroll_into_view_if_needed()
        page.screenshot(path=str(screenshots / "case003-teacher-drawing.png"))
    return len(data)


def seventh_lesson(page, base, screenshots):
    show_first_page(page, 6)
    page.locator('[data-l7-tab="1"]:visible').click()
    page.locator('[data-l7-map="mark"]:visible').click()
    page.wait_for_function("document.getElementById('l7MapImage').naturalWidth > 0")
    page.locator("#l7Viewport").click()
    page.locator("#defL1MarkReason").fill("演示观察：海峡附近的航线集中。")
    page.locator("#defL1RawQuestion").fill("为何这里的通航会影响相距很远的港口？")
    page.get_by_role("button", name="提交第一观察", exact=True).click()
    expect(page.locator("#defL1Focus")).to_be_visible()
    for i, answer in enumerate((0, 1, 1, 1)):
        page.locator(f'input[name="l7q{i}"][value="{answer}"]').check()
    page.locator("#defL1Focus").fill("演示调查对象：马六甲及附近港口。")
    page.locator("#defL1Actions").fill("比较通航条件、联系的港口与可绕行的路线。")
    page.get_by_role("button", name="提交调查计划", exact=True).click()
    section = page.locator("#l7q66-island")
    summary = section.locator("xpath=ancestor::details/summary").first
    if not section.is_visible() and summary.count():
        summary.click()
    first = section.locator('input[name="l7q66-island_position"][value="0"]')
    second = section.locator('input[name="l7q66-island_rights"][value="1"]')
    first.check()
    second.check()
    submit = section.locator('[data-l7q66-submit="island"]')
    submit.click()
    expect(section.locator("#l7q66-feedback-island_position")).to_contain_text("这次判断需要调整")
    section.locator('input[name="l7q66-island_position"][value="2"]').check()
    submit.click()
    expect(section.locator("#l7q66-feedback-island_position")).to_contain_text("判断正确")
    if screenshots:
        section.locator("#l7q66-feedback-island_position").scroll_into_view_if_needed()
        page.screenshot(path=str(screenshots / "case007-correction.png"))
    for key, stem in (("network", "Network"), ("flow", "Flow")):
        page.locator(f"#defEv{stem}See").fill("演示观察：图上的交通节点连接多条航线。")
        page.locator(f"#defEv{stem}Support").fill("比较不同路线的距离和联系港口，可以判断替代代价。")
        page.locator(f'[data-evidence="{key}"]').get_by_role("button", name="保存这组证据").click()
    page.get_by_role("button", name="提交研究，进入调查简报").click()
    conclusion = "演示判断：要结合通航条件和替代路线判断交通价值。"
    page.locator("#defL1BriefConclusion").fill(conclusion)
    page.get_by_role("button", name="提交简报，完成本课").click()
    expect(page.locator("#l7Finished")).to_contain_text("调查完成")
    # Verify the server record independently of the in-browser editing object.
    for _ in range(50):
        saved = page.request.get(base + "/api/state").json()["data"]
        report = saved.get("investigationCasesV43", {}).get("007", {}).get("report") or {}
        if report.get("conclusion") == conclusion:
            break
        page.wait_for_timeout(350)
    assert report.get("conclusion") == conclusion and report.get("signedAt")
    lesson = saved["defense"]["l1"]
    answer = lesson["hubQuiz66"]["answers"]["island_position"]
    assert answer["submissions"] == 2 and answer["firstChoice"] == 0 and answer["choice"] == 2
    assert len(lesson["maps"]["l1OpenMarks"]) >= 1 and len(lesson["marine64"]["quizHistory"]) == 4
    assert len(lesson["evidence"]) >= 2 and "brief" in lesson["completed"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=os.getenv("CHROMIUM_PATH"))
    parser.add_argument("--course", type=int, choices=(3, 7))
    parser.add_argument("--screenshots", type=Path, help="Optional output directory for fictional classroom screenshots")
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with Server() as server, sync_playwright() as engine:
        browser = engine.chromium.launch(executable_path=args.chromium)
        for mode in ([args.course] if args.course else (3, 7)):
            context = browser.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True)
            page = context.new_page()
            page.set_default_timeout(12000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(server.base+"/") else route.abort())
            try:
                page.goto(server.base)
                page.locator('[data-demo-role="student"]:visible').click()
                if mode == 3:
                    drawing = third_lesson(page)
                    size = teacher_export(page, server.base, drawing, args.screenshots)
                    print(f"CASE003: {len(drawing)} saved stroke(s), teacher JSON and PNG ({size} bytes) verified", flush=True)
                else:
                    seventh_lesson(page, server.base, args.screenshots)
                    print("CASE007: map mark, four marine questions, first/corrected hub answers, two evidence groups and signed brief verified", flush=True)
                assert not errors, errors
            except Exception:
                print(page.locator("body").inner_text()[-1700:],flush=True)
                raise
            finally:
                context.close()
        browser.close()


if __name__ == "__main__":
    main()
