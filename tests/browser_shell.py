"""Browser checks for teacher navigation, failure feedback and cross-course saves."""
import os
from playwright.sync_api import expect, sync_playwright
from browser_courses import StudentView
from browser_case03_07 import show_first_page
from support import COURSES, Server


def teacher_navigation(browser, server):
    page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page.set_default_timeout(7500)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(server.base, wait_until="domcontentloaded")
    student = page.locator("[data-demo-role=student]")
    teacher = page.locator("[data-demo-role=teacher]")
    def fail(route):
        route.fulfill(status=503, json={"error": "体验课堂连接失败，请重试"})
    page.route("**/api/demo/start", fail, times=1)
    teacher.click()
    expect(page.locator("#loginError")).to_have_text("体验课堂连接失败，请重试")
    expect(teacher).to_be_enabled()
    expect(student).to_be_enabled()
    teacher.click()
    page.locator("#course-export77-download").wait_for()
    page.locator("#case45CatalogHeader").wait_for(state="attached")
    for width, number, target in [(1366, 6, "#huaihe-teacher73"), (1000, 8, "#l8-teacher-panel"),
                                   (760, 1, ".teacher-answers-v11")]:
        page.set_viewport_size({"width": width, "height": 768})
        page.locator("#teacherCourseFilter").select_option(value=COURSES[number-1])
        expect(page.locator("#course-export77 strong")).to_contain_text("一二三四五六七八"[number-1]+"课时")
        for key, section in [("records", target), ("exports", "#course-export77"), ("dispatch", ".teacher-v11-hero")]:
            button = page.locator(f'[data-tsb41-route="{key}"]')
            button.click()
            expect(button).to_have_attribute("aria-current", "page")
            expect(page.locator(section).first).to_be_in_viewport()
            page.wait_for_function("sel => document.activeElement.matches(sel)", arg=section)
        assert page.evaluate("document.querySelector('#course-export77-download').getBoundingClientRect().right <= innerWidth")
    with page.expect_response("**/api/teacher/course-students54") as refresh:
        page.locator("#refreshRoster").click()
    assert refresh.value.ok
    expect(page.locator("#refreshRoster")).to_be_enabled()
    page.locator('[data-tsb41-route="courses"]').click()
    expect(page.locator('#case45BackTeacher')).to_be_visible()
    expect(page.locator('#case45Password')).to_be_hidden()
    page.locator('#case45BackTeacher').click()
    expect(page.locator("#course-export77-download")).to_be_visible()
    assert not errors, errors
    print("PASS demo error recovery, 1366/1000/760 teacher routes, roster request and catalog return")
    page.context.close()


def cross_save(browser, server):
    view = StudentView(browser, server, 1366, 768, None)
    page = view.page
    calls = []
    page.on("response", lambda r: calls.append(r.status)
            if r.url.endswith("/api/state") and r.request.method=="PUT" else None)
    view.enter(4,8)
    view.click('[data-case43-action="accept"][data-case43-mode="8"]')
    view.field("ag2Observation", "第四课演示观察")
    page.wait_for_timeout(1600)
    view.click('[data-case43-action="hub"]')
    show_first_page(page, 2)
    page.wait_for_timeout(1500)
    # Model a second writer adding a different namespace between GET and PUT.
    # The user's input still goes through the real form, save queue and server.
    page.evaluate("""async () => {
        const api = window.GeoMindServerBridge.api;
        const old=await api('/api/state');
        old.data.fields ||= {};
        old.data.fields.testOtherLesson='独立作答';
        await api('/api/state',{method:'PUT',body:JSON.stringify({data:old.data,expected_revision:old.revision})});
    }""")
    calls.clear()
    rows = page.locator("#agriObservationRows input")
    rows.first.wait_for()
    for i in range(rows.count()):
        rows.nth(i).fill("第三课观察"+str(i))
    page.get_by_role("button", name="保存观察表", exact=True).click()
    for _ in range(40):
        page.wait_for_timeout(250)
        if 409 in calls and calls[-1] == 200:
            break
    saved=page.evaluate("""async () => {
      const s=await window.GeoMindServerBridge.api('/api/state');
      return s.data.fields?.testOtherLesson==='独立作答' && JSON.stringify(s.data).includes('第三课观察0');
    }""")
    assert saved, (calls,page.locator("#geomindSaveStatusV22").text_content())
    assert 409 in calls and calls[-1] == 200, calls
    expect(page.locator("#geomindSaveStatusV22")).to_contain_text("服务器已保存")
    assert not view.errors,view.errors
    print("PASS CASE004 to CASE003, preserved independent writes after HTTP 409", calls)
    view.ctx.close()


if __name__ == "__main__":
    with Server() as server, sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None, args=["--no-sandbox"])
        try:
            teacher_navigation(browser, server)
            cross_save(browser, server)
        finally:
            browser.close()
