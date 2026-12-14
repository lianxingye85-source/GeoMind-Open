"""Verify inline paper paging, no implicit paper downloads and compatibility with plain HTTP."""
from playwright.sync_api import expect,sync_playwright
from support import Server
import os
from urllib.parse import urlsplit
with Server() as srv,sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1366,'height':768})
    page.set_default_timeout(20000)
    files,errors=[],[]
    page.on('download',lambda d:files.append(d.suggested_filename))
    page.on('pageerror',lambda e:errors.append(str(e)[:160]))
    page.goto(srv.base)
    page.locator('button[data-demo-role=student]').click()
    page.locator('#ui29CatalogRail button').nth(1).click()
    page.locator('[data-case45-enter="4"]').click()
    page.wait_for_timeout(1300)
    assert page.evaluate('()=>["originalPaperFrame","termPaperFrame","conclusionPaperFrame"].every(id=>!document.getElementById(id)?.getAttribute("src"))')
    refs=page.evaluate('()=>T1L2_FIGURES.map(f=>[f.pdf,f.page])')
    assert len(refs)==12
    for key,num in refs:
        page.evaluate('p=>openT1L2Pdf(p[0],p[1])',[key,num])
        expect(page.frame_locator('#t1l2PdfFrame').locator('canvas[data-page="%s"]'%num)).to_be_attached(timeout=30000)
        page.evaluate('()=>closeT1L2Pdf()')
    assert not files and not errors,(files,errors[:2])
    print('PASS no implicit downloads, twelve PDF jumps rendered in the original reading modal',flush=True)
    p=browser.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    p.on('console',lambda m:print('PDF warning:',m.text[:100],flush=True) if m.type=='warning' and '阅读器' in m.text else None)
    # Present an insecure HTTP origin to the browser. Route every request to the isolated server.
    origin='http://geomind.test'
    def local(route):
        if not route.request.url.startswith(origin+'/'):route.abort();return
        resp=route.fetch(url=srv.base+route.request.url[len(origin):])
        route.fulfill(response=resp)
    p.route('**/*',local)
    p.goto(origin+'/assets/reading-room/index.html?course=1&id=94')
    assert not p.evaluate('window.isSecureContext')
    expect(p.locator('#stage canvas[data-page="1"]')).to_be_visible(timeout=30000)
    p.locator('#next').click()
    expect(p.locator('#stage canvas[data-page="2"]')).to_be_visible(timeout=20000)
    assert not errors,errors[:3]
    print('PASS plain HTTP origin: local PDF.js rendering and next page')
    browser.close()
