"""Verify all gallery thumbnail requests and the offline materials album."""
from pathlib import Path
import json,os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from support import ROOT,Server
with Server() as server,sync_playwright() as driver:
    b=driver.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or None,args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1366,'height':768})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.on('response',lambda r:errors.append(urlsplit(r.url).path) if r.status>=400 else None)
    p.goto(server.base+'/assets/reading-room/index.html')
    p.locator('.card').first.wait_for()
    for tab,num in [(0,238),(-1,56)]:
        p.locator('[data-course="%s"]'%tab).click()
        cards=p.locator('.card img')
        assert cards.count()==num
        cards.evaluate_all('''async imgs=>{
            for(let i=0;i<imgs.length;i+=6){
              await Promise.all(imgs.slice(i,i+6).map(async x=>{
                x.loading="eager";await x.decode(); if(!x.naturalWidth)throw Error(x.src)
              }))
            }
        }''')
    p.goto((ROOT/'docs/原图索引.html').resolve().as_uri())
    assert p.locator('.card').count()==294
    p.locator('#query').fill('胡焕庸')
    assert 0<p.locator('.card:visible').count()<294
    p.locator('#query').fill('')
    p.locator('#topic').select_option('5')
    assert p.locator('.card:visible').count()==51
    assert not errors,errors[:4]
    print('PASS 294 remote previews, offline album with name and course filters')
    b.close()
