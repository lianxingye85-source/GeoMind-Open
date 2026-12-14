"""Test student and teacher material entry points and the local viewer on an isolated site."""
import os,json,sys,argparse
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from support import Server,ROOT
from browser_courses import StudentView

def run(dest):
    if dest:dest.mkdir(parents=True,exist_ok=True)
    catalog=json.loads((ROOT/'frontend/assets/reading-room/catalog.json').read_text())
    with Server() as srv, sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
        errors=[]
        def monitor(p):
            p.set_default_timeout(15000)
            p.on('pageerror',lambda err:errors.append(str(err)[:110]))
            p.on('console',lambda m: print('Warning:',m.text[:160],flush=True) if m.type=='warning' and any(s in m.text for s in ['文献渲染','本地阅读器','教学资料目录']) else None)
            p.on('request',lambda r:errors.append('outside: '+urlsplit(r.url).netloc) if r.url.startswith(('http:','https:')) and not r.url.startswith(srv.base+'/') else None)
            p.on('response',lambda r:errors.append(str(r.status)+' '+urlsplit(r.url).path) if r.status>=400 else None)
        def shot(p,name):
            if dest:p.screenshot(path=dest/(name+'.jpg'),quality=90)
        v=StudentView(b,srv,1366,768,dest);p=v.page;monitor(p)
        room=p.frame_locator('#gmLibrary iframe')
        p.locator('#case45CatalogHeader [data-gm-library]:visible').first.click()
        expect(room.locator('.card')).to_have_count(238,timeout=12000)
        expect(room.locator('.card[data-id="0"]')).to_have_count(0)
        room.locator('#query').fill('中国人口之分布')
        expect(room.locator('.card[data-id="94"]')).to_be_visible()
        room.locator('#query').fill('')
        print('catalog OK',flush=True)
        room.locator('[data-course="1"]').click()
        room.locator('.card[data-id="136"] img').evaluate('e=>e.decode()')
        shot(p,'room')
        room.locator('.card[data-id="136"]').click()
        img=room.locator('#stage img');expect(img).to_be_visible()
        w=img.bounding_box()['width']
        room.locator('#more').click()
        assert img.bounding_box()['width']>w
        room.locator('#back').click()
        room.locator('.card[data-id="288"]').click()
        sub=room.frame_locator('#stage iframe')
        expect(sub.locator('h1')).to_contain_text('研究路径')
        sub.locator('.ref').first.click()
        expect(room.locator('canvas[data-page="1"]')).to_be_visible(timeout=30000)
        room.locator('#back').click()
        expect(sub.locator('h1')).to_be_visible()
        room.locator('#back').click()
        room.locator('[data-course="0"]').click()
        room.locator('[data-type="pdf"]').click()
        expect(room.locator('.card')).to_have_count(20)
        for x in catalog['items']:
            if x['kind']!='pdf':continue
            room.locator('.card[data-id="%s"]'%x['id']).click()
            expect(room.locator('canvas[data-page="1"]')).to_be_visible(timeout=40000)
            assert room.locator('canvas').evaluate('e=>e.width>150 && e.height>100')
            expect(room.locator('#finder')).to_have_count(0)
            if x['id']==94:shot(p,'article')
            page=room.locator('#page')
            page.fill(str(x['pages']));page.press('Enter')
            expect(room.locator('canvas[data-page="%s"]'%x['pages'])).to_be_visible(timeout=30000)
            room.locator('#back').click()
            print('PDF',x['id'],x['pages'],flush=True)
        room.locator('[data-type="html"]').click()
        expect(room.locator('.card')).to_have_count(17)
        for x in catalog['items']:
            if x['kind']!='html':continue
            room.locator('.card[data-id="%s"]'%x['id']).click()
            frame=room.frame_locator('#stage iframe')
            frame.locator('body').wait_for()
            assert frame.locator('body').evaluate('e=>e.textContent.trim().length>100')
            if x['id']==303:
                p.wait_for_function("()=>!!document.querySelector('#gmLibrary iframe')?.contentDocument.querySelector('#stage iframe')?.contentWindow.L63Sandbox",timeout=30000)
                assert frame.locator("body").evaluate("()=>typeof THREE==='object' && window.L63Sandbox.getGrid().length===129*129")
            if x['file'].startswith('reading-room/'):
                assert frame.locator('script,form,input').count()==0
                frame.locator('img').evaluate_all('''async list=>{for(const i of list){i.loading="eager";await i.decode();if(!i.naturalWidth)throw Error(i.src)}}''')
            print('HTML',x['id'],flush=True)
            room.locator('#back').click()
        room.locator('[data-type="image"]').click()
        expect(room.locator('.card')).to_have_count(201)
        p.set_viewport_size({'width':390,'height':844})
        p.wait_for_timeout(300)
        assert room.locator('main').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        shot(p,'room-phone')
        p.locator('#gmLibrary button').click()
        assert not v.errors,v.errors
        v.ctx.close()
        for c in catalog['courses']:
            n,m=c['id'],c['mode']
            v=StudentView(b,srv,1366,768,dest)
            p=v.page;monitor(p)
            v.enter(n,m)
            if n==1:
                v.click('[data-tsb-role="male"]');v.click('[data-tsb-action="confirm-role"]')
            p.wait_for_timeout(1350)
            original=p.evaluate('()=>[location.pathname, currentLesson,document.querySelector(".page:not(.hidden)")?.id]')
            key='#u32Nav [data-gm-library]' if n<3 else '#case43Bar [data-gm-library]'
            shot(p,'lesson'+str(n))
            p.locator(key).click()
            room=p.frame_locator('#gmLibrary iframe')
            expect(room.locator('.card')).to_have_count(len(c['items']),timeout=13000)
            expect(room.locator('#name')).to_have_text(c['title'])
            room.locator('.card[data-kind=image]').first.click()
            expect(room.locator('#stage img')).to_be_visible()
            p.locator('#gmLibrary button').click()
            assert p.evaluate('()=>[location.pathname, currentLesson,document.querySelector(".page:not(.hidden)")?.id]')==original
            assert not v.errors,v.errors
            v.ctx.close()
            print('course',n,'OK',len(c['items']),flush=True)
        p=b.new_page(viewport={'width':1366,'height':768});monitor(p)
        p.goto(srv.base)
        p.locator('[data-demo-role=teacher]').click()
        p.locator('.competition-toolbar [data-gm-library]:visible').first.click()
        expect(p.frame_locator('#gmLibrary iframe').locator('.card')).to_have_count(238,timeout=13000)
        print('teacher OK',flush=True)
        assert not errors,errors[:10]
        b.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--screenshots',type=Path)
    run(ap.parse_args().screenshots)
