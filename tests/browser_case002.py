"""Open prerequisite dossiers with synthetic records. Exercise the maps and PK in Chromium."""
import os
import secrets

from playwright.sync_api import sync_playwright
from support import Server


def click_visible(page, selector):
    page.locator(selector + ":visible").first.click(timeout=6500)


def open_case(server, browser, name, errors):
    password = secrets.token_urlsafe(14)
    client = server.student(name, password)
    state = client.call("/api/state")
    state["data"]["topic1Lesson2"] = {
        "fields": {},
        "completed": ["intro", "fourq"],
        "fix35": {
            "version": "demo", "fields": {}, "aiRuns": [], "aiDecisions": [], "events": [],
            "snapshots": [
                {"stage": "evidence", "time": "fixture", "national": "演示证据",
                 "internal": "演示观察", "reason": "同口径人口图", "confidence": "一般", "card": {"cited": [1], "t1l2Judgment": "虚构观察，需核查统计范围"}},
                {"stage": "preDiscussion", "time": "fixture", "reason": "演示核验"},
            ],
        },
    }
    if name.endswith("_a"):
        state["data"]["topic1Lesson2"]["fix35"]["snapshots"].pop()
    client.call("/api/state", "PUT", {"data": state["data"], "expected_revision": state["revision"]})
    context = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(server.base)
    page.locator("#username").fill(name)
    page.locator("#password").fill(password)
    click_visible(page, '[onclick="studentLogin()"]')
    page.locator("#ui29CatalogRail button").nth(1).click()
    click_visible(page, '[data-case45-enter="4"]')
    page.locator('[data-tsb2-dossier="2"]:visible').first.wait_for()
    return page


def check_years(page):
    click_visible(page, '[data-tsb2-dossier="2"]')
    for year in (1990, 2000, 2010, 2020):
        selector = f'[data-tsb2-year="{year}"]'
        click_visible(page, selector)
        assert "active" in page.locator(selector).first.get_attribute("class").split()
    for period in ("1990—2000", "2000—2010", "2010—2020"):
        click_visible(page, f'[data-f35=choice][data-key=period][data-value="{period}"]')
        page.wait_for_function("""Array.from(document.querySelectorAll('#f35Pair img'))
            .filter(img => img.complete && img.naturalWidth > 0).length === 2""")
        assert [im.get_attribute("data-year") for im in page.locator("#f35Pair img").all()] == period.split("—")


def play_round(pages):
    for index, page in enumerate(pages):
        click_visible(page, '[data-tsb2-dossier="3"]')
        if index == 0:
            click_visible(page, '[data-f35=tab][data-tab=ai]')
            click_visible(page, '[data-f35=import]')
            with page.expect_response(lambda r: r.url.endswith('/api/ai') and r.request.method=='POST') as denied:
                click_visible(page, '[data-f35=ai]')
            assert denied.value.status == 403
            page.locator('#f41LocalNote').fill('核对全国尺度的图例和年份，局部增长还需要同口径的人口资料。')
            click_visible(page, '[data-f35=local-review]')
            page.wait_for_function("""async () => {
                const s=(await (await fetch('/api/state')).json()).data.topic1Lesson2.fix35;
                return s.snapshots.some(x=>x.stage==='preDiscussion'&&x.reviewMode==='local'&&x.localReview)
                    && !s.aiRuns.length;
            }""", polling=350)
        click_visible(page, '[data-f35=tab][data-tab=group]')
        click_visible(page, '[data-f36=game]')
        click_visible(page, '[data-f36=pk-match]')
    for page in pages:
        page.locator("[data-f36=pk-ready]:visible").click(timeout=15000)
    for question in range(8):
        for choice, page in enumerate(pages):
            selector = f'[data-f36=pk-answer][data-index="{question}"][data-choice="{choice}"]:visible'
            page.locator(selector).first.click(timeout=14000)
    for page in pages:
        page.get_by_text("逐题解析", exact=True).first.wait_for(timeout=14000)


def main():
    chromium = os.getenv("CHROMIUM_PATH")
    if not chromium:
        raise SystemExit("Set CHROMIUM_PATH to a Chromium executable.")
    with Server() as server, sync_playwright() as playwright:
        teacher = server.teacher()
        server.open_courses(teacher)
        teacher.post("/api/classroom/ai", {"course":2, "stages":[True, True, False, True]})
        browser = playwright.chromium.launch(executable_path=chromium, args=["--no-sandbox"])
        errors = []
        pages = [open_case(server, browser, name, errors) for name in ("fiction_map_a", "fiction_map_b")]
        check_years(pages[0])
        play_round(pages)
        report = teacher.call("/api/lesson2-fix38/pk-report")
        assert report["overall"]["total"] == 16 and len(report["byStudent"]) == 2
        for student in report["byStudent"]:
            assert 0 <= student["accuracy"] <= 100 and student["seconds"] >= 0 and student["rounds"] == 1
        assert all(len(player["answers"]) == 8 for player in report["matches"][0]["players"])
        assert not errors, errors
        browser.close()
    print("PASS: 4 years, 3 map pairs, teacher-disabled AI and a local evidence note, two confirmations, 16 UI answers and the teacher report.")


if __name__ == "__main__":
    main()
