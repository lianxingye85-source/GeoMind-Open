"""GeoMind v1.0. Isolated HTTP/Chromium checks for original classroom media."""
import argparse
import csv
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright
from support import Server, ROOT


def run(dest):
    with (ROOT / "docs/audit/material-register.csv").open(encoding="utf-8-sig", newline="") as file:
        data = list(csv.reader(file))[1:]
    if dest:
        dest.mkdir(exist_ok=True, parents=True)
    with Server() as server, sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1536, "height": 864}, reduced_motion="reduce", locale="zh-CN")
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda r: errors.append(urlsplit(r.url).path) if r.status >= 400 else None)
        page.goto(server.base, wait_until="networkidle")

        def shot(name):
            if dest:
                page.mouse.move(3,3)
                page.wait_for_timeout(230)
                page.screenshot(path=dest/(name+".jpg"), quality=96, full_page=name=="phone")

        assert page.evaluate("getComputedStyle(document.querySelector('.login-hero-v46')).backgroundImage.includes('study-2cb1ded1dfcc.webp')")
        assert not any(text in page.locator("#loginScreen").inner_text()
                       for text in ("进入演示课堂", "免注册体验", "同一浏览器切换身份"))
        assert page.locator(".competition-entry button").count()==3
        expect(page.locator("#homeQuoteText")).to_contain_text("所谓人文地理学者")
        shot('homepage')
        quotes = page.evaluate("V46_QUOTES")
        assert len(quotes)==8
        assert hashlib.sha256(json.dumps(quotes,ensure_ascii=False,separators=(',',':')).encode()).hexdigest() == '6030b3af8f9cded2fc2a207c3f1546d4500b5df819b8147a977a93b1e33c4647'
        for i, entry in enumerate(quotes):
            page.evaluate("(i) => showV46Quote(i)", i)
            page.wait_for_function("q=>document.querySelector('#homeQuoteText').textContent===q.text && !document.querySelector('#homeQuoteText').classList.contains('changing')",arg=entry)
            expect(page.locator("#homeQuoteSource")).to_have_text(entry['source'])
        page.evaluate("clearTimeout(v46QuoteTimer)")
        dims=[(1920,1080),(1536,864),(1440,900),(1366,768),(1280,720),(1280,600),(1024,768),(820,720),(390,844),(375,667)]
        for w,h in dims:
            page.set_viewport_size(dict(width=w,height=h))
            page.wait_for_timeout(140)
            expect(page.locator("#homeQuoteText")).to_be_visible()
            ok = page.evaluate("""qs => {
              const r=sel=>document.querySelector(sel).getBoundingClientRect();
              return qs.every(q=>{
                document.querySelector('#homeQuoteText').textContent=q.text;
                document.querySelector('#homeQuoteSource').textContent=q.source;
                const t=r('.ink-subtitle-note-v181'),a=r('.quote-carousel'),card=r('.login-card-v46');
                return a.left>=0 && a.right<=innerWidth+1 &&
                   (innerWidth<=780 ? a.top>=card.bottom-1 : t.bottom<=a.top+1 && a.bottom<=innerHeight+1 && a.right<=card.left);
              });
            }""",quotes)
            assert ok, (w,h)
            if w==390:
                shot("phone")
        print('PASS eight historical quotations, sources, controls and ten viewport sizes',flush=True)
        page.set_viewport_size(dict(width=1536,height=864))
        page.locator("[data-project-info]").click()
        expect(page.locator("#competitionInfo")).to_be_visible()
        page.keyboard.press('Escape')
        page.locator('[data-demo-role=student]').click()
        rail=page.locator('#ui29CatalogRail button')
        expect(rail).to_have_count(8)
        urls=[]
        for num in range(8):
            rail.nth(num).click()
            item=page.locator('#case45Catalog .case45-course').nth(num)
            expect(item).to_have_class(re.compile(r'\bui29-current\b'))
            img=item.locator('.case45-cover')
            img.evaluate('e=>e.decode()')
            url=urlsplit(img.get_attribute('src')).path
            assert img.evaluate('e=>e.naturalWidth>0') and url.lstrip('/').startswith('assets/')
            urls.append(url)
            shot(f"case{num+1}")
        assert len(set(urls))==8 and urls[0].endswith('6eed0c33ca54cd76514b.jpg')
        print('PASS eight distinct catalog covers and navigation',flush=True)
        for rel,_,_,_,digest in data:
            body=server.client.call('/assets/'+rel,binary=True)
            assert hashlib.sha256(body).hexdigest()==digest,rel
        assert server.client.call('/assets/lesson6-r75/jiangsu-hd.jpg',binary=True)==server.client.call('/assets/lesson5-r63/jiangsu-hd.jpg',binary=True)
        print(f'PASS {len(data)} HTTP hashes, CASE005/006 shared map alias',flush=True)
        images=['/assets/'+r[0] for r in data if r[0].endswith(('.jpg','.jpeg','.png','.gif','.webp','.svg'))]
        for i in range(0,len(images),4):
            result=page.evaluate("""async urls=>Promise.all(urls.map(async url=>{
                const el=new Image(); el.src=url;
                try { await el.decode(); return el.naturalWidth>0 && el.naturalHeight>0 }
                catch(e) { return false }
            }))""",images[i:i+4])
            assert all(result),images[i:i+4]
        print(f'PASS {len(images)} images decoded in Chromium {browser.version}',flush=True)
        rail.nth(1).click()
        page.locator('[data-case45-enter="4"]:visible').first.click()
        page.locator('[data-tsb2-dossier="2"]:visible').first.wait_for()
        results=page.evaluate("""()=>T1L2_FIGURES.map(f=>{
          openT1L2Pdf(f.pdf,f.page);
          const p=document.querySelector('#t1l2PdfPage').value, src=document.querySelector('#t1l2PdfFrame').src;
          closeT1L2Pdf();
          return Number(p)===f.page && src.includes(T1L2_PDFS[f.pdf].b64+'#page='+f.page+'&');
        })""")
        assert len(results)==12 and all(results),results
        assert not errors,errors[:6]
        print('PASS 12 figure-to-PDF page targets and zero page exceptions',flush=True)
        browser.close()


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--screenshots',type=Path)
    run(parser.parse_args().screenshots)
