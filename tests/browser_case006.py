"""Drive the original sixth lesson with Chromium and verify the teacher's JSON export."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser_courses import StudentView, wait_for_value
from support import Server


def run(browser, server, screenshots):
    student = StudentView(browser,server,1366,768,screenshots)
    page = student.page
    api = "/api/lesson6r73"
    student.enter(6,5)
    start = page.locator('[data-h73-open="1"]:visible')
    if start.count():
        start.first.click()
    page.locator('[name="h73-initial-choice"]').first.wait_for()
    def fill(key,text):
        page.locator('[data-h73-field="'+key+'"]').fill(text)
    def select(name, value):
        page.locator('[name="h73-'+name+'"][value="'+value+'"]').check()
    select("initial-choice","natural")
    fill("initial","演示初判：洪泽湖排水受地势约束。")
    student.click('[data-h73-judge="initial"]')
    expect(page.locator('[data-h73-field="initial"]')).to_be_disabled()
    fill("construction","演示资料：优先解决当时有限条件下的排水和灌溉。")
    student.click('[data-h73-submit="inquiry"]')
    page.locator("#h73-map button[data-type=sea]").click()
    student.draw("#h73-map canvas")
    page.locator("#h73-map button[data-type=river]").click()
    student.draw("#h73-map canvas",variation=24)
    fill("route","演示绘线：比较向东入海和向南入江的可能路径。")
    fill("ratio","5.5")
    student.click('[data-h73-check="ratio"]')
    expect(page.locator("#h73-ratio-feedback")).to_contain_text("约5.5%")
    fill("capacity","总渠承担部分排水任务，仍需考虑其他河道及湖泊调蓄。")
    fill("evidence","演示证据：800与14500的比值不能用来代替全流域排水能力。")
    fill("tradeoff","分期建设能兼顾工程能力、灌溉与长期防洪。")
    select("data-choice","network")
    student.click('[data-h73-submit="evidence"]')
    student.click('[data-h73-group="join"]')
    page.locator("#h73-group-input").fill("虚构讨论：比较两条线路所承担的任务。")
    student.click('[data-h73-group="send"]')
    expect(page.locator("#h73-group-messages")).to_contain_text("虚构讨论")
    student.click('[data-h73-ai="review"]')
    page.locator("#h73-ai-send").click()
    expect(page.locator("#h73-ai-status")).to_contain_text("对话已保存",timeout=15000)
    student.click("[data-h73-ai-close]")
    fill("aiResponse","演示回应：可补充在不同年份观察到的防洪与供水需求。")
    select("final-choice","both")
    fill("final","演示复判：自然地势和工程建设条件共同制约排水。")
    student.click('[data-h73-judge="final"]')
    expect(page.locator('[data-h73-field="final"]')).to_be_disabled()
    student.click('[data-h73-submit="discussion"]')
    fill("phasing","分期建设时，应结合资金、地形和当时的主要需求。")
    select("future-priority","balance")
    fill("future","演示建议：保留调蓄空间，同时跟踪各通道的排水能力。")
    fill("futureCheck","比较洪水期间的湖泊水位和入海流量。")
    fill("studentMessage","演示留言：希望对照多次洪水记录。")
    student.click('[data-h73-submit="future"]')
    record = wait_for_value(lambda:student.api(api+"/state"),
        lambda r:bool(r["payload"].get("signedAt")), "第六课结案")
    assert record["payload"]["completed"] == ["inquiry","evidence","discussion","future"]
    assert [line["type"] for line in record["payload"]["lines"]] == ["sea","river"]
    assert record["judgments"]["initial"]["choice"] == "natural"
    assert record["judgments"]["final"]["choice"] == "both"
    student.photo("case006-signed")
    student.ctx.request.post(server.base+"/api/auth/logout", data={})
    page.goto(server.base)
    student.click('[data-demo-role="teacher"]')
    page.locator("#teacherCourseFilter").select_option("专题三·第二课时")
    desk=page.locator("#huaihe-teacher73")
    row=desk.locator("tr").filter(has_text="demo_explorer")
    expect(row).to_contain_text("演示复判")
    row.get_by_role("button",name="回答 / 留言 / 绘线 / 讨论").click()
    expect(desk.locator(".ht73-detail")).to_contain_text("演示留言")
    with page.expect_download() as event:
        desk.get_by_role("button",name="导出完整 JSON",exact=True).click()
    exported=json.loads(Path(event.value.path()).read_text())
    person=next(r for r in exported["students"] if r["username"]=="demo_explorer")
    assert person["payload"]["lines"] == record["payload"]["lines"]
    assert len(person["ai"]) == len(person["messages"]) == 1
    assert person["payload"]["completed"] == record["payload"]["completed"]
    assert exported["data_kind"].startswith("演示数据")
    assert not student.errors,student.errors
    print(json.dumps(dict(stages=4,lines=len(person["payload"]["lines"]),initial="natural",
        final="both",ratio=person["payload"]["answers"]["ratio"],messages=1,ai=1,
        export="teacher_ui_json",page_errors=student.errors),ensure_ascii=False))
    student.ctx.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    with Server() as server,sync_playwright() as driver:
        browser=driver.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM_BIN") or None,
                                       args=["--no-sandbox","--disable-dev-shm-usage"])
        try:
            run(browser,server,args.screenshots)
        finally:
            browser.close()
