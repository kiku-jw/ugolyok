"""Run against a previous docs/ checkout to test genuine save and offline-worker upgrades."""
import os, sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
legacy=Path(sys.argv[1]).resolve()
release=root/'docs'
assert legacy.is_dir() and legacy!=release
active=legacy

class Site(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Chromium preconnects before changing versions. Resolve the release on request.
        self.directory=str(active)
        return super().do_GET()
    def log_message(self,*args):pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

server=ThreadingHTTPServer(('127.0.0.1',0),Site)
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
with sync_playwright() as api:
    b=api.chromium.launch(executable_path=os.environ.get('BROWSER'),headless=True,
        args=['--disable-webgl','--disable-gpu','--mute-audio'])
    try:
        ctx=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        p=ctx.new_page();ev=p.evaluate
        p.add_init_script(path=root/'test/clock.js')
        p.set_default_timeout(30000)
        def boot():
            p.goto(url,wait_until='load')
            p.wait_for_function("typeof realLoop==='function' && offlineReady",polling=100)
            ev("document.fonts.ready");ev("picture()")
            assert ev("storeOK && !badSave")
        def click(k):p.locator(k).tap()
        boot()
        assert ev("SAVE_KEY==='coal.sim.1' && player.v===1")
        click('#shop');click('[data-key=wood][data-n="3"]');click('#closeSheet')
        click('#buddy');click('[data-act=rename]');p.locator('#petName').fill('Жарик')
        click('#naming button');click('#closeSheet')
        click('#play');click('#grillStart')
        for _ in range(8):
            i=ev('target()')
            if i==-2:break
            assert i>=0
            click('#lane'+str(i))
        assert ev('player.cleared===1')
        click('#return')
        old=ev('player')
        active=release
        ev("""async()=>{
            const reg=await navigator.serviceWorker.ready;
            window.swapped=false;
            navigator.serviceWorker.addEventListener('controllerchange',()=>window.swapped=true);
            await reg.update();
        }""")
        p.wait_for_function('window.swapped',polling=120)
        assert ev("player.v===1 && state==='menu'")
        boot()
        assert ev("player.v===2 && player.house.wins[0]===1 && !badSave")
        new=ev("player")
        for k in ['money','stock','gear','book','stars','records','cleared','plays','served','at','trained']:
            assert old[k]==new[k],k
        assert new['pet']['name']=='Жарик'
        assert ev("JSON.parse(localStorage.getItem('coal.sim.1')).v===1")
        click('#house');click('[data-act=expand]')
        assert ev('player.house.tier===1')
        ctx.set_offline(True);server.shutdown()
        boot()
        assert ev("player.house.tier===1 && player.pet.name==='Жарик' && player.stock.wood===5")
        assert ev("player.money")==old['money']-135
        print('PASS v1 -> v2, real level, shop, pet, balance, name, stats, original backup and offline restart')
    finally:
        b.close();server.shutdown();server.server_close()
