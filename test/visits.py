"""Exercise guest visits and local saves through taps with a controlled day and frame clock.
Pass a local HTML or a running HTTP(S) site. Never touches an existing browser profile.
"""
import os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=sys.argv[1] if len(sys.argv)>1 else str(root/'build/index.html')
server=None
if src=='--serve':
    # Shutting down the HTTP origin also works on WebKit ports that stop
    # navigations before consulting their service worker in simulated offline mode.
    from functools import partial
    from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
    from threading import Thread
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root/'docs'))
    Thread(target=server.serve_forever,daemon=True).start()
    src='http://127.0.0.1:%d/'%server.server_port
hosted=src.startswith(('https://','http://'))
url=src if hosted else Path(src).resolve().as_uri()
wk=os.environ.get('WEBKIT')=='1'
desktop=os.environ.get('DESKTOP')=='1'
tag='desk' if desktop else ('wk' if wk else 'mobile')
out=Path(os.environ.get('PROOF',root/'build/check'))
out.mkdir(parents=True,exist_ok=True)
def run(browser):
    ctx=browser.new_context(viewport=dict(width=1344,height=756) if desktop else dict(width=390,height=844),
             is_mobile=not desktop,has_touch=not desktop,device_scale_factor=1,locale='ru-RU',
             timezone_id='Europe/Kyiv',offline=not (hosted or wk))
    p=ctx.new_page()
    ev=p.evaluate
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:200]))
    p.on('console',lambda m:print(m.type,m.text[:110]) if m.type=='error' else None)
    p.on('request',lambda r:errors.append('external request') if r.url.startswith('http') and urlsplit(r.url).netloc!=urlsplit(url).netloc else None)
    p.set_default_timeout(24000)
    p.add_init_script(path=root/'test/clock.js')
    p.add_init_script("""
        window.setDay=i=>{const time=new Date(2026,11,14+i,12,10).getTime();Date.now=()=>time;};
        setDay(0);
    """)
    def boot():
        p.goto(url,wait_until='load',timeout=90000)
        p.wait_for_function("typeof window.realLoop==='function'",polling=110)
        ev("document.fonts.ready");ev('picture()')
        print('boot',ev('[state,surface.dataset.backend,player.money,today().name,player.book.display]'))
        assert ev("storeOK && state==='menu'")
    def photo(s):
        ev('picture()')
        p.wait_for_timeout(110)
        p.screenshot(path=str(out/f'{tag}-{s}.jpg'),type='jpeg',quality=93,animations='disabled')
    def click(sel):
        btn=p.locator(sel)
        btn.tap() if not desktop else btn.click()
    def check():
        assert ev('inside().scrollWidth<=inside().clientWidth+1')
        return ev('[inside().clientHeight,inside().scrollHeight]')
    def complete():
        for _ in range(19):
            next_lane=ev('target()')
            if next_lane==-2:break
            assert next_lane>=0,(next_lane,errors,ev('[state,screen,view[9]]'))
            click('#lane'+str(next_lane))
        print('service',ev('[state,player.money,view[38],player.book.tier,player.book.display,Guestbook.count(player.book)]'))
        assert ev("state==='result' && afterOrder.passed && player.book.tier===2 && player.cleared===0"),errors
    def choose():
        click('#visitStart')
        ev("drive(1.93)")
        assert ev("state==='grill' && app.querySelectorAll('.lane.special').length===1 && $('master').hidden"),errors
    try:
        boot()
        assert ev("today().name==='Рита'")
        stock=ev('player.stock')
        photo('welcome')
        click('#daily')
        print('guest box',check())
        photo('guest')
        click('[data-act=guestCare]');click('#closeSheet')
        assert ev("screen==='guest'")
        click('[data-act=album]')
        print('album',check());photo('empty')
        click('[data-act=guest]')
        choose();photo('grill')
        click('#pause')
        assert ev("$('stockPause').hidden")
        click('#continue')
        p.keyboard.press('e');assert ev("!view[18]")
        complete()
        assert ev('player.money===145 && Guestbook.count(player.book)===1')
        assert ev("document.querySelector('#nextGuest b').textContent==='Мартин'")
        photo('gift')
        if not desktop:
            for w,h in [(320,568),(568,320),(844,390)]:
                p.set_viewport_size(dict(width=w,height=h))
                ev('geometryChanged()')
                photo(f'{w}-reward')
                assert ev("""['visitReward','todayResult','nextGuest','again','return'].every(id=>{
                    const r=$(id).getBoundingClientRect();
                    return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1;
                })"""),(w,h)
            p.set_viewport_size(dict(width=390,height=844))
        click('#todayResult');photo('album')
        click('[data-act=placeGift]')
        assert ev("player.book.display===-1 && $('keepsake').hidden")
        click('#daily');click('[data-act=album]')
        click('[data-act=placeGift]')
        photo('counter')
        click('#keepsake')
        click('[data-act=guest]')
        choose();complete()
        assert ev('player.money===145 && player.book.visits[0]===1')
        click('#nextGuest')
        assert ev("screen==='album' && inside().dataset.selected==='3'")
        click('#closeSheet')
        if hosted and ev("'serviceWorker' in navigator"):
            p.wait_for_function('offlineReady && navigator.serviceWorker.controller!==null',polling=200)
            assert ev("""async()=>{const active=await navigator.serviceWorker.ready;
                const urls=await Promise.all((await caches.keys()).filter(x=>x.startsWith('ugolyok:'+active.scope+':'))
                    .map(async k=> (await (await caches.open(k)).keys()).map(q=>q.url)));
                return urls.some(a=>a.some(s=>s.includes('game.bin?'))&&a.some(s=>s.endsWith('/index.html')));
            }""")
            if server:
                server.shutdown();server.server_close()
                print('HTTP server stopped')
            else:ctx.set_offline(True)
            boot()
            assert ev('player.money===145 && player.book.display===0')
            print('Offline reload with service worker passed')
        elif hosted:
            print('No service worker API in this browser build')
        click('#daily')
        ev('setDay(1); refreshDate()')
        assert ev("shopGuest.id===3 && player.book.tier===2 && today().tier===0")
        choose();ev('setDay(2)');complete()
        assert ev('player.money===205 && player.book.display===3 && Guestbook.count(player.book)===2')
        assert ev("$('nextGuest').textContent.includes('Уже здесь')")
        click('#nextGuest')
        assert ev("screen==='guest'")
        assert ev('today().id===8 && today().tier===0')
        ev('setDay(9);refreshDate()')
        assert ev('shopGuest.id===0 && shopGuest.rounds===2')
        photo('again');choose();complete()
        assert ev('player.money===265 && player.book.visits[0]===2 && view[38]===2')
        assert stock==ev('player.stock')
        click('#again')
        assert ev("screen==='album'")
        click('[data-act=inspect][data-index="0"]')
        click('[data-act=placeGift]')
        assert ev('player.book.display===0')
        if not desktop:
            for w,h in [(320,568),(844,390),(375,667),(568,320)]:
                p.set_viewport_size(dict(width=w,height=h))
                ev('geometryChanged()')
                click('#daily')
                print((w,h),'guest, album',check(),end=' ')
                photo(f'{w}-guest');click('[data-act=album]')
                print(check());photo(f'{w}-album');click('#closeSheet')
        assert not errors,errors
        print('PASS gift, golden service, controls, album, duplicate reward, midnight, new guest, return.')
    except Exception:
        print('failure:',errors,ev('document.body.innerText.slice(0,300)'))
        raise
    finally:
        ctx.close()
with sync_playwright() as api:
    args=['--disable-background-networking']
    if sys.platform=='darwin':args+=['--use-gl=angle','--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist']
    if os.environ.get('CPU_ONLY')=='1':args=['--disable-webgl','--disable-gpu']
    b=api.webkit.launch(headless=True,timeout=110000) if wk else api.chromium.launch(executable_path=os.environ.get('BROWSER'),headless=True,args=args,timeout=110000)
    try:run(b)
    finally:b.close()
