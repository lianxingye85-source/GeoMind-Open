"""Exercise visible teacher downloads for all eight lessons in an isolated demo room."""
import io
import json
import os
import zipfile
import xml.etree.ElementTree as ET

from playwright.sync_api import expect, sync_playwright

from support import COURSES, Server, new_id


def seed(request, base):
    def call(path, method="GET", data=None):
        response = request.fetch(base + path, method=method, data=data)
        assert response.ok, (path, response.status, response.text()[:300])
        return response.json()

    call("/api/demo/start", "POST", {"role": "student"})
    rec = call("/api/state")
    state = rec["data"]
    line = [{"x": .2, "y": .3}, {"x": .5, "y": .6}]
    state["fields"].update(tsbInitialReason="=演示 < 5 & 7", tsbMapDrawing=[{"tool": "arrow", "pts": line}],
                           tsbMapDrawingMeta54={"width": 1000, "height": 640})
    state["topic1Lesson2"] = {"fields": {"t1l2InitialReason": "虚构的第二课判断"}}
    state["agriculture"] = {"drawings": {"jiangsuCurrent": [{"type": "stroke", "points": line}]},
                            "fields": {"agriJiangsuBasis":"虚构的农业依据", "jiangsuBasemapVersionV45": "pdf-20260927-v46"}}
    state["defense"] = {"l1": {"maps": {"l1OpenMarks": [
        {"x": .3, "y": .4, "asset": "/assets/lesson7-r64/image1.png"}]}}}
    call("/api/state", "PUT", {"data": state, "expected_revision": rec["revision"]})
    rec = call("/api/lesson4/state")
    rec["payload"]["agricultureLesson2"]["fields"] = {"initialReason": "演示初划理由"}
    call("/api/lesson4/state", "PUT", {"base_revision":rec["revision"], "epoch":rec["epoch"],
         "operation_id":new_id(), "payload":rec["payload"]})
    state = call("/api/lesson5/state")
    drawing = {"base": call("/api/lesson5/health63")["basemap"],
               "strokes": [{"kind": "solid", "color": "#106847", "points": [[.1, .3], [.25, .35]]}]}
    call("/api/lesson5/record/observation", "PUT",
         {"value": {"text": "第五课演示", "drawing": drawing}, "operation": new_id(),
          "revision": 0, "epoch": state["epoch"], "submitted": True})
    state = call("/api/lesson6r73/state")
    state["payload"]["lines"] = [{"id": "demo-line", "type": "river", "points": line}]
    call("/api/lesson6r73/state", "POST", {"operation": new_id(), "revision": state["revision"],
                                           "payload": state["payload"]})
    state = call("/api/lesson8/state")
    state["value"]["lesson"]["maps"] = {"l2FinalMarks": [
        {"x": .25, "y": .4, "type": "node", "base": "lesson8-r67"}]}
    call("/api/lesson8/state", "POST", {"operation": new_id(), "baseRevision": state["revision"],
                                         "value": state["value"]})


def download(page, selector):
    try:
        with page.expect_download(timeout=15000) as ready:
            page.locator(selector).click()
    except Exception:
        print(page.locator('#course-export77').inner_text(), flush=True)
        raise
    event = ready.value
    assert event.suggested_filename.startswith("演示数据_")
    raw = event.path().read_bytes()
    assert len(raw) > 80
    return raw


def run(page, server):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    seed(page.request, server.base)
    page.goto(server.base, wait_until="domcontentloaded")
    page.locator("button[data-demo-role=teacher]").click()
    chooser = page.locator("#teacherCourseFilter")
    main = "#course-export77-download"
    for lesson, course in enumerate(COURSES, 1):
        chooser.select_option(value=course)
        expect(page.locator("#course-export77 strong")).to_have_text(
            f"第{'一二三四五六七八'[lesson - 1]}课时 · 作业导出")
        raw = download(page, main)
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            names = archive.namelist()
            assert archive.testzip() is None and len(names) == len(set(names))
            pngs = [n for n in names if n.endswith(".png")]
            if lesson != 2:
                assert pngs, (lesson, names)
            for name in pngs:
                assert archive.read(name).startswith(b"\x89PNG\r\n\x1a\n")
            if lesson in (6, 8):
                assert "demo_explorer" in archive.read("all-data.json").decode()
                assert json.loads(archive.read("export-result77.json"))["pngUnrendered"] == 0
            else:
                report = json.loads(archive.read("导出核对清单.json"))
                assert report["course"] == course and not report["failures"], report
                assert report["totalPNG"] == len(pngs)
                record = next(n for n in names if "demo_explorer/作业数据.json" in n)
                data = json.loads(archive.read(record))
                if lesson in (1, 2, 3, 7):
                    assert "courseArchive" in data["data"]
                if lesson == 2:
                    assert "虚构的第二课判断" in str(data)
        expect(page.locator("#course-export77")).to_have_attribute("data-state", "done")
        print(f"CASE {lesson:03}: {len(raw)} bytes, {len(names)} entries, {len(pngs)} PNG", flush=True)
        if lesson == 1:
            # A stale teacher roster cannot substitute for the latest answers.
            endpoint = "**/api/teacher/course-students54"
            page.route(endpoint, lambda route: route.fulfill(status=503, json={"error": "暂时无法刷新"}))
            page.locator('button[onclick="exportTeacherExcel()"]').click()
            expect(page.locator("#course-export77")).to_contain_text("导出未完成")
            expect(page.locator(main)).to_be_enabled()
            page.unroute(endpoint)
        if lesson not in (6, 8):
            for kind, member in (("Excel", "xl/worksheets/sheet1.xml"), ("Word", "word/document.xml")):
                raw = download(page, f'button[onclick="exportTeacher{kind}()"]')
                with zipfile.ZipFile(io.BytesIO(raw)) as archive:
                    assert archive.testzip() is None
                    doc = ET.fromstring(archive.read(member))
                    contents = "".join(doc.itertext())
                    assert "demo_explorer" in contents
                    if lesson == 1:
                        assert "=演示 < 5 & 7" in contents
                        assert doc.find(".//{*}f") is None
                    if lesson == 5:
                        assert "第五课演示" in contents
        if lesson in (6, 8):
            with zipfile.ZipFile(io.BytesIO(download(page, "#course-export77-text"))) as archive:
                assert archive.testzip() is None and "all-data.json" in archive.namelist()
    assert "demo_explorer" in str(json.loads(download(page, "#course-export77-json")))
    # Broken basemap: raw data must survive and a retry must restore the PNG.
    endpoint = "**/assets/lesson8-r70/maps/east-asia.svg"
    page.route(endpoint, lambda route: route.abort())
    with zipfile.ZipFile(io.BytesIO(download(page, main))) as archive:
        assert "all-data.json" in archive.namelist()
        assert json.loads(archive.read("export-result77.json"))["pngUnrendered"] > 0
    expect(page.locator("#course-export77")).to_have_attribute("data-state", "warning")
    page.unroute(endpoint)
    with zipfile.ZipFile(io.BytesIO(download(page, main))) as archive:
        assert json.loads(archive.read("export-result77.json"))["pngCreated"] > 0
    # A slow response should disable both duplicate clicks and stale downloads.
    manifest = "**/api/course-export76/8"
    pending = []
    page.route(manifest, lambda route: pending.append(route))
    with page.expect_request(manifest):
        page.locator(main).click()
    expect(page.locator(main)).to_be_disabled()
    page.locator(main).evaluate("button => button.click()")
    page.locator("#course-export77-cancel").click()
    expect(page.locator("#course-export77")).to_contain_text("已取消")
    assert len(pending) == 1
    pending.pop().abort()
    expect(page.locator(main)).to_be_enabled()
    with page.expect_request(manifest):
        page.locator(main).click()
    chooser.select_option(value=COURSES[5])
    expect(page.locator("#course-export77")).to_contain_text("第六课时")
    expect(page.locator(main)).to_be_enabled()
    pending.pop().abort()
    page.unroute(manifest)
    endpoint = "**/api/course-export77/6"
    page.route(endpoint, lambda route: route.fulfill(status=503, json={"error":"模拟服务暂不可用"}))
    page.locator(main).click()
    expect(page.locator("#course-export77")).to_contain_text("模拟服务暂不可用")
    expect(page.locator(main)).to_be_enabled()
    page.unroute(endpoint)
    with zipfile.ZipFile(io.BytesIO(download(page, main))) as archive:
        assert archive.testzip() is None
    print("Fallback ZIP/JSON, image failure, retry, cancellation, duplicate click, course switch and HTTP 503 passed.")
    assert not errors, errors


if __name__ == "__main__":
    with Server() as server, sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None,
                                         args=["--no-sandbox", "--disable-dev-shm-usage"])
        try:
            run(browser.new_page(accept_downloads=True), server)
        finally:
            browser.close()
