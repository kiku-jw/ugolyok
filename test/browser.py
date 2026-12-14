"""Play through the offline file using actual browser input and a controlled frame clock.
Set BROWSER to a compatible Chromium executable. Add CPU_ONLY=1 for a small touch screen,
or run WEBKIT=1 with a matching WebKit installation. No score, money or level writes.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json,re
from urllib.parse import urlsplit
here=Path(__file__).resolve().parents[1]
source=sys.argv[1] if len(sys.argv)>1 else str(here/'build/index.html')
hosted=source.startswith(('http://','https://'))
url=source if hosted else Path(source).resolve().as_uri()
out=Path(os.environ.get('PROOF',here/'build/check'))
out.mkdir(exist_ok=True,parents=True)
flat=os.environ.get('CPU_ONLY')=='1'
wk=os.environ.get('WEBKIT')=='1'
touch=flat or wk
tag='webkit' if wk else 'flat' if flat else 'metal'
def log(*a):print(*a,flush=True)
def run(browser):
    flags=dict(is_mobile=touch,has_touch=touch,device_scale_factor=1,viewport=({'width':390,'height':844} if touch else {'width':1280,'height':788}))
    ctx=browser.new_context(offline=not (hosted or wk),**flags)
    if wk and not hosted:ctx.route(re.compile('^https?://'),lambda route:route.abort())
    p=ctx.new_page()
    p.set_default_timeout(60000)
    ev=p.evaluate
    errors=[];network=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)[:300]))
    p.on('request',lambda r:network.append(r.url[:100]) if r.url.startswith('http') and urlsplit(r.url).netloc!=urlsplit(url).netloc else None)
    p.on('console',lambda m:log(m.type,m.text[:140]) if m.type in ('error','warning') else None)
    p.add_init_script(path=here/'test/clock.js')
    def boot():
        p.goto(url,wait_until='load',timeout=105000)
        p.wait_for_function("typeof realLoop==='function'",polling=170)
        ev("document.fonts.ready");ev('picture()')
        log('boot',ev('[state,surface.dataset.backend,storeOK,player.plays,player.money]'))
        assert ev("storeOK")
        if flat:assert ev('surface.dataset.backend')=='Canvas 2D'
    def photo(tag2):
        ev("picture()")
        p.wait_for_timeout(85)
        p.screenshot(path=str(out/f'{tag}-{tag2}.jpg'),type='jpeg',quality=93,animations='disabled')
    def click(sel):
        button=p.locator(sel)
        button.tap() if touch else button.click()
    def tapMoving(sel):
        area=p.locator(sel).bounding_box()
        # The bubbles intentionally bob continuously. Tap their visible centers.
        x,y=area['x']+area['width']/2,area['y']+area['height']/2
        if touch:p.touchscreen.tap(x,y)
        else:p.mouse.click(x,y)
    def action(key):click('[data-act="'+key+'"]')
    def close():click('#closeSheet')
    def step(t):ev(f'drive({t})')
    def shoot(i):
        if touch:click('#lane'+str(i))
        else:p.keyboard.press(str(i+1))
    boot()
    photo('home')
    click('#shop')
    assert ev("screen==='shop' && player.money===85")
    click('[data-key="wood"][data-n="3"]')
    assert ev("player.stock.wood===5 && player.money===49")
    action('tab1');click('[data-key="ice"][data-n="1"]')
    assert ev('player.money===35 && player.stock.ice===2')
    action('tab2');assert p.locator('[data-key="steel"]').is_disabled()
    close()
    click('#buddy')
    action('eat');assert ev('player.pet.food>=99')
    action('wash')
    for i in range(4):tapMoving('.b'+str(i))
    assert ev('!washLeft && player.pet.clean>=99')
    action('wood');assert ev('player.stock.wood===4')
    log("care and stock OK")
    action('rename');p.locator('#petName').fill('Бублик')
    click('#naming button');assert ev("screen==='pet'&&player.pet.name==='Бублик'")
    close()
    click('#how')
    with p.expect_download(timeout=22000) as pending:action('export')
    backup=out/f'{tag}-backup.json';pending.value.save_as(str(backup))
    assert json.loads(backup.read_text())['pet']['name']=='Бублик'
    close()
    click('#levelTop');assert p.locator('[data-index="1"]').is_disabled();close()
    click('#play');action('foodShop')
    click('[data-key="ruby"][data-n="1"]')
    assert ev("player.stock.ruby===2&&player.money===13")
    action('back');assert ev("screen==='prep'")
    click('[data-act="recipe"][data-index="1"]')
    assert ev('chosen===1')
    log('transfer check and preparation OK')
    click('#grillStart')
    assert ev("state==='cut'&&player.stock.ruby===1")
    step(6)
    assert ev('view[9]===1')
    first=ev('view[25]')
    click('#pause');step(3);assert ev('openDialog')=='paused' and ev('view[25]')==first
    click('#continue');step(1);assert ev('view[25]')==first
    click('.spit >> nth=0');step(.19);photo('turn')
    assert ev('view[24]===1')
    click('#moreHeat');assert ev('view[17]>210')
    step(.44);click('#lessHeat')
    click('#cool');assert ev("view[10]===3&&player.stock.ice===2")
    click('#protect');assert ev("view[19]===1&&player.stock.shield===2")
    photo('power')
    step(3.1);click('#master');assert ev('player.stock.chef===0&&view[18]===4.5')
    step(.72);photo('chef')
    click('#pause');at=ev('view[12]');cash=ev('player.money')
    click('#stockPause');step(2)
    assert ev("screen==='shop' && view[12]")==at
    assert p.locator('.switches').count()==0
    action('back');assert ev("openDialog==='paused'");click('#continue')
    assert ev('player.money')==cash
    def finish(idx):
        for n in range(45):
            i=ev('target()')
            if i==-2:break
            assert i>=0,(idx,ev('[state,view[5],view[9],view[12]]'))
            shoot(i)
        log('level',idx+1,ev('[state,view[5],view[6],view[20],player.money,player.cleared,player.stars.reduce((a,b)=>a+b),afterOrder?.passed]'))
        assert ev("state==='result' && afterOrder.passed")
        assert ev("player.cleared")==idx+1
        if idx in (0,11):photo('result'+str(idx+1))
    finish(0)
    click('#return')
    click('#look');action('nap')
    assert ev('player.pet.nap>0')
    close()
    boot();assert ev("player.cleared===1 && player.pet.name==='Бублик' && player.stock.chef===0")
    click('#look')
    if ev('player.pet.nap>0'):action('nap')
    close()
    for idx in range(1,12 if not touch else 3):
        if idx in [4,8]:photo('world'+str(idx//4))
        if idx==3:
            click('#shop');action('tab2');click('[data-key="steel"]')
            assert ev("player.gear&1");close()
        click('#play')
        assert ev("player.at")==idx
        if idx==2:click('[data-act="recipe"][data-index="2"]')
        assert ev("inside().scrollWidth<=inside().clientWidth+1")
        click('#grillStart');step(1.7)
        if idx==1:
            assert ev('player.stock.chef')==0
            click('#master')
            at=ev('view[12]');cash=ev('player.money')
            assert ev("screen==='shop'")
            click('[data-key="chef"][data-n="1"]')
            step(8);assert ev("view[12]")==at
            assert ev('player.money')==cash-44 and ev('player.stock.chef')==1
            action('back');click('#continue');step(.03)
        finish(idx);click('#return')
    if not touch:
        assert ev('player.stars.reduce((a,b)=>a+b)===36')
        boot()
        assert ev('player.cleared===12&&player.gear===1')
    click('#route');photo('levels');action('infinite')
    click('#grillStart');step(19)
    assert ev("state==='result'&&view[7]===1")
    click('#return');click('#how')
    old=ev('player.money')
    p.locator('#loadSave').set_input_files(str(backup))
    p.wait_for_function("screen==='import'",polling=200)
    assert ev('player.money')==old
    action('confirm');assert ev('player.money===35&&player.cleared===0')
    boot();assert ev("player.cleared===0&&player.stock.ice===2")
    assert not errors and not network,(errors,network)
    log('PASS shop, care, soap, transfer, sleep, powers, level gates, progression, reloading, elimination')
    ctx.close()
with sync_playwright() as api:
    flags=['--disable-background-networking','--disable-dev-shm-usage']
    if flat:flags+=['--disable-webgl','--disable-gpu']
    elif sys.platform=='darwin':flags+=['--use-gl=angle','--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist']
    b=api.webkit.launch(headless=True,timeout=135000) if wk else api.chromium.launch(headless=True,timeout=130000,args=flags,executable_path=os.environ.get('BROWSER'))
    try:run(b)
    finally:b.close()
