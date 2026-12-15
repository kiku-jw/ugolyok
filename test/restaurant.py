"""Play from the empty brazier through all five banquets using only the public controls.
Pass a URL to exercise a hosted release, WEBKIT=1 for touch, CPU_ONLY=1 for Canvas.
"""
import os, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
url=sys.argv[1] if len(sys.argv)>1 else (root/'build/index.html').as_uri()
wk=os.getenv('WEBKIT')=='1'
flat=os.getenv('CPU_ONLY')=='1'
touch=wk or flat
tag='ios' if wk else 'low' if flat else 'chef'
out=Path(os.environ.get('PROOF',root/'build/check'))
out.mkdir(exist_ok=True,parents=True)

def run(browser):
    ctx=browser.new_context(viewport=({'width':390,'height':844} if touch else {'width':1320,'height':820}),
        has_touch=touch,is_mobile=touch,device_scale_factor=1,locale='ru-RU',reduced_motion='reduce')
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:180]))
    p.on('request',lambda r:errors.append('unexpected external request') if r.url.startswith('http') and urlsplit(r.url).netloc!=urlsplit(url).netloc else None)
    p.on('console',lambda m:print(m.type,m.text[:120]) if m.type in ('error','warning') else None)
    p.add_init_script(path=root/'test/clock.js')
    p.set_default_timeout(18000)
    ev=p.evaluate
    def click(selector):
        node=p.locator(selector)
        if touch:node.tap()
        else:node.click()
    def act(k,i=None):
        click('[data-act="'+k+'"]'+('' if i is None else f'[data-index="{i}"]'))
    def boot():
        p.goto(url,wait_until='load',timeout=100000)
        p.wait_for_function("typeof realLoop==='function'",polling=120,timeout=60000)
        ev('document.fonts.ready');ev('picture()')
        print('boot',ev('[surface.dataset.backend,player.house.tier,player.money,player.cleared]'))
        assert ev('storeOK && !badSave && state==="menu"')
        if flat:assert ev('surface.dataset.backend==="Canvas 2D"')
    def photo(s):
        ev('picture()')
        p.wait_for_timeout(75)
        p.screenshot(path=str(out/f'{tag}-{s}.jpg'),type='jpeg',quality=93,animations='disabled')
        if ev('openDialog==="sheet"'):
            size=ev('[inside().clientWidth,inside().scrollWidth,inside().clientHeight,inside().scrollHeight]')
            print(s,size)
            assert size[1]<=size[0]+1
    def finish(order):
        seen=[]
        for _ in range(29):
            i=ev('target()')
            if i==-2:break
            assert i>=0,(i,ev('[state,view[1],view[5],view[39]]'),errors)
            step,dish=ev('[view[1],view[39]]')
            if len(seen)<step:
                seen.append(dish)
                if dish in [1,2,3,5,6,7,8,9] and step==1:photo('dish'+str(dish))
            if touch:click('#lane'+str(i))
            else:p.keyboard.press(str(i+1))
        print(order,seen,ev('[state,view[5],view[6],view[20],player.money,afterOrder?.passed]'))
        assert ev('state==="result" && afterOrder.passed && !badSave'),errors
        return seen
    try:
        boot();photo('lake')
        click('#house');act('style');photo('outfits')
        assert p.locator('#crest [disabled]').count()==4
        p.locator('#brandName').fill('Три уголька')
        click('#crest [type=submit]')
        assert ev('player.house.title')=='Три уголька'
        click('#house');photo('plan')
        act('preview',4);photo('dream')
        assert not p.locator('[data-act="expand"]').count()
        act('building');act('menu');photo('menu')
        assert p.locator('[data-act="chooseDish"]:disabled').count()==8
        act('back');assert ev('screen==="house"')
        click('#closeSheet')
        for level,dish in enumerate([0,1,2,3,4,5,3,5,6,7,4,6],1):
            click('#play')
            if level==1:photo('prep')
            act('menu')
            if level==6:photo('middle')
            act('chooseDish',dish)
            assert ev('screen==="prep" && player.house.dish')==dish
            if level==6:photo('prep6')
            click('#grillStart')
            seen=finish('level '+str(level))
            assert set(seen)=={dish} and ev('player.cleared')==level
            if level in (1,4,8,12):
                i=[1,4,8,12].index(level)
                photo('promote'+str(i));click('#growth')
                assert ev('screen==="house" && Restaurant.ready(player)')
                photo('shop'+str(i))
                money=ev('player.money')
                act('expand',i+1)
                assert ev('player.house.tier')==i+1
                assert money-ev('player.money')==[135,365,670,1080][i]
                boot();photo('venue'+str(i+1))
            else:click('#return')
        assert ev('player.house.tier===4 && Restaurant.mastered(player.house)===8')
        click('#house');act('menu');photo('fullmenu');act('back');act('dinners')
        for index,courses in enumerate([[1,3,4],[3,5,7],[8,6,1],[6,4,9],[7,8,9]]):
            photo('table'+str(index))
            assert p.locator('.evenings button:disabled').count()==4-index
            act('serveTable',index)
            assert finish('dinner '+str(index+1))==courses
            assert ev('Restaurant.dinners(player.house)')==index+1
            assert ev('player.cleared===12 && player.at===11')
            photo('feast'+str(index));click('#again')
        photo('final')
        act('style');photo('wardrobe')
        assert p.locator('#crest [disabled]').count()==0
        assert p.locator('#brandName').input_value()=='Три уголька'
        act('suit',4);click('#crest [type=submit]')
        boot();photo('champion')
        assert ev('player.house.suit===4 && nextFeast().index===4')
        click('#play');assert ev('screen==="feasts"');click('#closeSheet')
        assert ev('Restaurant.mastered(player.house)===10 && Restaurant.dinners(player.house)===5')
        assert ev('player.stars.reduce((a,b)=>a+b)===36 && player.house.medals.reduce((a,b)=>a+b)===15')
        assert not errors,errors
        print('PASS 5 places • 12 levels • 10 dishes • 5 banquets • 51 stars. Save survived all relaunches.')
    except Exception:
        print('failure',errors,ev('document.body.innerText.slice(0,400)'))
        p.screenshot(path=str(out/f'{tag}-error.jpg'),type='jpeg',quality=92)
        raise
    finally:ctx.close()

with sync_playwright() as api:
    flags=['--disable-background-networking','--mute-audio']
    if flat:flags+=['--disable-webgl','--disable-gpu']
    elif sys.platform=='darwin':flags+=['--use-gl=angle','--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist']
    b=api.webkit.launch(headless=True,timeout=120000) if wk else api.chromium.launch(
        headless=True,timeout=120000,args=flags,executable_path=os.environ.get('BROWSER'))
    try:run(b)
    finally:b.close()
