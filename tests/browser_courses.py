"""Chromium UI checks. Runs a new private test server. Requires Playwright and Chromium."""
import argparse
import json
import os
from pathlib import Path
import tempfile
import time
from playwright.sync_api import sync_playwright

from support import Server


def wait_for_value(get, condition, label, timeout=12):
    deadline=time.monotonic()+timeout
    while time.monotonic()<deadline:
        value=get()
        if condition(value):
            return value
        time.sleep(.18)
    raise AssertionError("Timed out: "+label)


class StudentView:
    def __init__(self,browser,server,width,height,output):
        self.ctx=browser.new_context(viewport={"width":width,"height":height},reduced_motion="reduce",
                                     accept_downloads=True)
        self.page=self.ctx.new_page()
        self.page.set_default_timeout(6500)
        self.page.on("dialog",lambda d:d.accept())
        self.errors=[]
        self.page.on("pageerror",lambda error:self.errors.append(str(error)))
        self.base=server.base
        self.output=output
        self.page.goto(self.base,wait_until="domcontentloaded")
        self.click("button[data-demo-role=student]")
        self.page.locator("#ui29CatalogRail button").first.wait_for()
        assert self.page.locator("#ui29CatalogRail button").count()==8

    def click(self,selector):
        self.page.locator(selector+":visible").first.click()

    def field(self,id,text):
        self.page.locator("#"+id).fill(text)

    def enter(self,number,mode):
        self.page.locator("#ui29CatalogRail button").nth(number-1).click()
        self.click(f'[data-case45-enter="{mode}"]')

    def draw(self,selector,variation=0):
        canvas=self.page.locator(selector).first
        canvas.scroll_into_view_if_needed()
        box=canvas.bounding_box()
        assert box and box["width"]>100 and box["height"]>100
        # Choose points in the visible part if the diagram exceeds the viewport.
        h=self.page.viewport_size["height"]
        top=max(65,box["y"])+max(12,variation)
        bottom=min(h-65,box["y"]+box["height"])
        y=top+(bottom-top)*.45
        x=box["x"]+box["width"]*.28
        self.page.mouse.move(x,y)
        self.page.mouse.down()
        self.page.mouse.move(x+min(140,box["width"]*.2),y+18,steps=12)
        self.page.mouse.up()

    def api(self,path):
        res=self.ctx.request.get(self.base+path)
        assert res.ok,(path,res.status)
        return res.json()

    def photo(self,name):
        if self.output:
            self.output.mkdir(exist_ok=True,parents=True)
            self.page.screenshot(path=self.output/(name+".png"),animations="disabled")

    def loaded(self,selector):
        self.page.locator(selector).first.scroll_into_view_if_needed()
        self.page.wait_for_function("q=>{const i=document.querySelector(q);return i?.complete && i.naturalWidth>0}",arg=selector)


def agriculture(view):
    v=view;p=v.page
    v.enter(4,8)
    full = '[data-case43-action=fullscreen]'
    v.click(full)
    p.wait_for_function("()=>!!document.fullscreenElement")
    v.click(full)
    p.wait_for_function("()=>!document.fullscreenElement")
    v.click('[data-case43-action=accept]')
    v.loaded("#ag2-map-initial img")
    v.click("[data-tool=line]")
    v.draw("#ag2-map-initial canvas")
    for field in ("ag2Observation","ag2InitialReason","ag2UncertainBoundary"):
        v.field(field,"演示作答，比较作物的集中区和交错区。")
    v.click('[onclick="ag2SubmitStage1()"]')
    v.loaded("#ag2-stage2-map img")
    for n,group in enumerate("ABCD"):
        v.click("[data-group="+group+"]")
        v.click("[onclick*=ag2ViewerMode49][onclick*=draw]")
        v.draw("#ag2-stage2-map .ag2-viewer-vp",variation=n*10)
        for field in ("ag2GroupPhenomenon","ag2GroupFactor","ag2GroupConclusion"):
            v.field(field,"虚构练习，对照等高线和作物分布资料。")
        for field in ("ag2GroupNatural","ag2GroupOverlap"):
            p.locator("#"+field).select_option(index=1)
        p.locator("#ag2EvidenceTypes input").first.check()
        v.click('[onclick="ag2SubmitStage2()"]')
    v.click("#l4Join54")
    v.field("l4MessageInput54","演示发言，为什么同一条界线在山地会转折？")
    v.click("#l4Send54")
    p.locator("#l4Messages54").get_by_text("演示发言",exact=False).first.wait_for()
    v.click("[data-l4-phase=revise]")
    v.loaded("#l4RevisionTransform54 img")
    p.wait_for_function("document.querySelector('#l4RevisionUndo58').disabled")
    v.click('#l4RevisionFullscreen58')
    p.wait_for_function("document.fullscreenElement?.id==='l4Phase-revise'")
    v.click('#l4RevisionFullscreen58')
    p.wait_for_function("!document.fullscreenElement")
    v.click('#l4RevisionPan54')
    for n,group in enumerate("ABCD"):
        v.click("[data-revision-group54="+group+"]")
        v.draw("#l4RevisionCanvas54",variation=n*14+8)
        assert not p.locator('#l4RevisionClear54').is_disabled()
    v.click('#l4RevisionUndo58')
    assert p.locator('#l4RevisionClear54').is_disabled()
    v.click('#l4RevisionRedo54')
    assert not p.locator('#l4RevisionClear54').is_disabled()
    v.field("l4RevisionNote54","虚构修订，对照讨论资料后调整。")
    v.click("#l4RevisionDone54")
    v.loaded("#ag2-stage3-map .ag2-viewer-transform img")
    slider=p.locator("#ag2LineOpacity52")
    slider.fill("58")
    assert slider.input_value()=="58"
    p.locator("#ag2-stage3-map").scroll_into_view_if_needed()
    v.photo("case004-overlay")
    v.ctx.set_offline(True)
    for n in range(2,6):
        v.field("ag2S3Q"+str(n),"断网草稿，比较两次划线与地形。")
    p.wait_for_timeout(850)
    v.ctx.set_offline(False)
    v.click('[onclick="ag2SubmitStage3()"]')
    for field in ("ag2PopulationRelation52","ag2PopulationCause52","case43-004-reflection"):
        v.field(field,"虚构复核，人口密度与农业生产都受水热条件影响。")
    v.click('[onclick="ag2SubmitStage5()"]')
    v.click("[data-case43-action=sign]")
    p.locator("[data-map57]").wait_for()
    record=wait_for_value(lambda:v.api("/api/lesson4/state"),
                          lambda r:bool(r["payload"]["case004"].get("report")),"signed record")
    lesson=record["payload"]["agricultureLesson2"]
    assert set(lesson["completed"])=={"stage1","stage2","stage3","stage5"}
    assert lesson["drawings"]["chinaInitial"]
    for key in ("original","revised"):
        assert all(lesson["fields"]["lineVersions54"][key]["marks"].get(g) for g in "ABCD")
    assert "断网草稿" in lesson["fields"]["overlayQ2"]
    with p.expect_download() as downloading:
        v.click("[data-map57]")
    content=downloading.value.path().read_bytes()
    assert content.startswith(b"\x89PNG") and len(content)>2000
    p.reload(wait_until="domcontentloaded")
    again=v.api("/api/lesson4/state")
    assert again["payload"]["case004"]["report"]==record["payload"]["case004"]["report"]
    return {"stages":4,"original_lines":4,"revised_lines":4,"export_png_bytes":len(content),
            "after_refresh":True,"offline_draft":True,"fullscreen_toggle":True}


def hydrology(v):
    p=v.page
    v.enter(5,3)
    v.click('button.case43-button[data-l5-go="1"]')
    v.loaded("#l62-pdf-image")
    v.click('#l5-ai-trigger')
    v.click('#l5-ai-send')
    assert '输入问题' in p.locator('#l5-ai-status').inner_text()
    v.field('l5-ai-question','演示提问，为什么要比较河道坡降？')
    v.click('#l5-ai-send')
    p.locator('#l5-ai-messages').get_by_text('模拟回答',exact=False).first.wait_for()
    v.click('#l5-ai-close')
    v.click("[data-pdf=next]")
    assert "2 / 2" in p.locator("#l62-pdf-count").inner_text()
    v.click("[data-phase=choose]")
    v.click("[data-initial=new]")
    v.field("l62-initial-reason","演示，先比较湖区与三个出口的相对高程。")
    v.click("#l62-initial-submit")
    v.click("[data-book=next]")
    v.click("[data-phase=observe]")
    def record():
        return v.api("/api/lesson5/state")
    def submitted(slot):
        return wait_for_value(record,lambda r:r["slots"].get(slot,{}).get("submitted"),slot)
    def save_map(slot,host=None):
        board="#l5-map-"+(host or slot)
        v.loaded(board+" img")
        v.click(board+" [data-tool=solid]")
        v.draw(board+" .l5-map-layer svg")
        field=p.locator('[data-l5-slot="'+slot+'"]')
        if field.count():
            field.fill("演示，从图上比较河湖位置和地势，再检查下游的排水条件。")
        v.click("#l5-submit-"+slot)
        submitted(slot)

    save_map("observation")
    v.click('[data-l5-go="2"]')
    for choice in ("old","new","river"):
        v.click("[data-l5-option="+choice+"]")
        save_map(choice)
    v.click("[data-a=top]")
    cv=p.locator("#l62-terrain-host canvas.l62-gl")
    for tool in ("dig","route"):
        v.click("[data-t="+tool+"]")
        cv.scroll_into_view_if_needed()
        box=cv.bounding_box()
        x,y=box["x"]+box["width"]*.5,box["y"]+box["height"]*.5
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x+45,y+15,steps=14);p.mouse.up()
    v.field("l62-terrain-reason","虚构路线，根据地形对比选择开挖位置。")
    v.click("#l62-submit-terrain")
    terrain=submitted("terrain")["slots"]["terrain"]["value"]
    assert len(terrain["route"])>=2 and any(x["tool"]=="dig" for x in terrain["edits"])
    v.click("[data-a=before]");v.click("[data-a=before]")
    cv.scroll_into_view_if_needed()
    v.photo("case005-terrain")
    v.click('[data-l5-go="3"]')
    v.click('[data-l5-room=join]')
    v.field("l5-chat-text","演示发言，比较替代路线的出口条件。")
    v.click("[data-l5-room=send]")
    p.locator('[data-l5-choice=revision]').select_option("new")
    save_map("revision")
    v.click('[data-l5-go="4"]')
    save_map("finalmap","final")
    p.locator('[data-l5-choice=reflection]').select_option("new")
    p.locator('[data-l5-slot=reflection]').fill("演示，考虑地势坡降、蓄洪空间与河湖连接，复查开挖路线。")
    v.click("#l5-submit-reflection")
    try:
        final=submitted("reflection")
    except AssertionError as error:
        info=record()
        flags={k:v.get("submitted") for k,v in info["slots"].items()}
        raise AssertionError(f"reflection: {flags}, class notice: {p.locator('#l5-notice').inner_text()}") from error
    assert final["completed"]==[True]*4
    p.locator("dialog.l62-finale[open]").wait_for()
    p.wait_for_function("""()=>{
        const images=[...document.querySelectorAll(".l62-finale-grid img")];
        return images.length===2 && images.every(i=>i.complete && i.naturalWidth>0);
    }""",timeout=20000)
    lengths=[]
    for button in p.locator(".l62-finale-grid button").all():
        with p.expect_download() as download:
            button.click()
        png=download.value.path().read_bytes()
        assert len(png)>2000 and png.startswith(b"\x89PNG")
        lengths.append(len(png))
    assert len(lengths)==2
    return {"stages":4,"final_png_bytes":lengths,"three_options":3,"terrain_edits":len(terrain["edits"]),
            "terrain_route_points":len(terrain["route"]),"final_strokes":len(final["slots"]["finalmap"]["value"]["drawing"]["strokes"])}


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--screenshots",type=Path)
    ap.add_argument("--only",choices=["4","5","all"],default="all")
    args=ap.parse_args()
    executable=os.getenv("CHROMIUM_BIN")
    with Server() as srv,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable or None,args=["--no-sandbox","--enable-unsafe-swiftshader"])
        result={"browser":browser.version}
        for number,(width,height),flow in (("4",(1366,768),agriculture),("5",(1920,1080),hydrology)):
            if args.only not in ("all",number):
                continue
            view=StudentView(browser,srv,width,height,args.screenshots)
            try:
                result["case00"+number]=flow(view)
                result["case00"+number+"_errors"]=view.errors
                assert not view.errors, view.errors
            finally:
                view.ctx.close()
        browser.close()
    print(json.dumps(result,ensure_ascii=False,indent=2))


if __name__=="__main__":
    main()
