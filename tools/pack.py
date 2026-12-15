"""Assemble one offline HTML document. No HTTP server or JavaScript toolchain required."""
import argparse
import base64
import json
from hashlib import sha256
import struct
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
UI = ROOT / 'ui'
WEB = ROOT / 'docs'
DEST = ROOT / 'build'

def b64(p):
    return base64.b64encode(p.read_bytes()).decode('ascii')

def font(name, rel, weight):
    out=[]
    for subset, chars in [('latin','U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'),('cyrillic','U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')]:
        binary=b64(ASSETS/'fonts'/f'{rel}-{subset}.woff2')
        out.append(f'@font-face{{font-family:{name};font-weight:{weight};font-display:swap;unicode-range:{chars};src:url(data:font/woff2;base64,{binary}) format("woff2")}}')
    return '\n'.join(out)

def unpack(path):
    # Keep the short cutaways and the original SFX mix in the game distribution.
    if not path.exists():
        return {}
    src=path.read_bytes()
    pos=4+struct.unpack_from('<I',src)[0]
    data={}
    for key,size in json.loads(src[4:pos]):
        chunk=src[pos:pos+size]
        data[key]=json.loads(chunk) if key=='audio' else base64.b64encode(chunk).decode('ascii')
        pos+=size
    if pos!=len(src):
        raise ValueError('Damaged game bundle')
    return data

def bundle(data):
    resources=[(k,json.dumps(v,separators=(',',':')).encode() if k=='audio'
                else base64.b64decode(v)) for k,v in sorted(data.items())]
    header=json.dumps([(k,len(v)) for k,v in resources],separators=(',',':')).encode()
    return struct.pack('<I',len(header))+header+b''.join(v for k,v in resources)

def publish(html,data):
    src=bundle(data)
    version=sha256(src).hexdigest()[:16]
    html=html.replace('/* ASSETS */','{}')
    html=html.replace('<!-- INSTALL -->',(UI/'install.html').read_text())
    html=html.replace('<!-- BOOT -->','<img src="./icon-180.png" alt=""><progress id="loadMeter" aria-label="Загрузка игры"></progress><button hidden id="reloadGame">Повторить</button>')
    html=html.replace('/* WEB */',(UI/'web.js').read_text().replace('__DATA__',version).replace('__SIZE__',str(len(src))))
    sw=(UI/'sw.js').read_text().replace('__DATA__',version)
    sw=sw.replace('__HTML__',sha256(html.encode()).hexdigest()[:16])
    fingerprint=sha256((html+sw).encode())
    for name in ['manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']:
        fingerprint.update((WEB/name).read_bytes())
    tag=fingerprint.hexdigest()[:16]
    (WEB/'game.bin').write_bytes(src)
    (WEB/'index.html').write_text(html)
    (WEB/'sw.js').write_text(sw.replace('__BUILD__',tag))
    print(f'Web {tag}: {len(src):,} bytes of media, {len(html.encode()):,} bytes of HTML')

def main():
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--output',type=Path,default=DEST/'index.html')
    arg.add_argument('--skip-compile',action='store_true')
    arg.add_argument('--pages',action='store_true',help='Also update the installable version in docs/')
    opts=arg.parse_args()
    if not opts.skip_compile:subprocess.run(['bash','tools/wasm.sh'],cwd=ROOT,check=True)
    # A portable checkout keeps the licensed audio and cutaways inside the
    # bundled game. Reuse them in memory when no new edit is supplied.
    data=unpack(WEB/'game.bin')
    if (DEST/'fire.wasm').is_file():
        data['fire.wasm']=b64(DEST/'fire.wasm')
    if (ASSETS/'audio.json').is_file():
        data['audio']=json.loads((ASSETS/'audio.json').read_text())
    if not {'audio','fire.wasm'}<=data.keys():
        raise FileNotFoundError('Build the Wasm and prepare the game sound mix, or restore docs/game.bin')
    for name in ['pal.webp','night.webp','pier.webp','alps.webp','goods.webp','coals.webp','grill.webp','guests.webp','gifts.webp',
                 'apron.webp','host.webp','chef.webp','golden.webp',
                 'yard0.webp','yard1.webp','yard2.webp','yard3.webp','yard4.webp',
                 'skewersA.webp','skewersB.webp','skewersC.webp','plates.webp','audio.mp3']+[k+suffix for k in ('ignite','flare','season','plate') for suffix in ('.mp4','.webp')]:
        if (ASSETS/name).is_file():
            data[name]=b64(ASSETS/name)
        elif name not in data:
            raise FileNotFoundError(name)
    shaders={p.name:p.read_text() for p in sorted(UI.iterdir()) if p.suffix in {'.frag','.vert'}}
    text=(UI/'page.html').read_text()
    text=text.replace('/* FONTS */',font('Golos','golostext','400 900')+'\n'+font('Pit','alumnisans','900'))
    text=text.replace('/* STYLES */',(UI/'style.css').read_text()+'\n'+(UI/'yard.css').read_text()+'\n'+(UI/'visitors.css').read_text()+'\n'+(UI/'restaurant.css').read_text())
    text=text.replace('/* GLSL */',json.dumps(shaders,ensure_ascii=False))
    text=text.replace('/* SCRIPTS */','/* WEB */\n'+'\n'.join((UI/f'{part}.js').read_text() for part in ('renderer','art','regulars','restaurant','life','yard','visitors','counter','main')))
    licenses='\n'.join((ASSETS/'fonts'/f'{name}-OFL.txt').read_text() for name in ['alumnisans','golostext'])
    text=text.replace('<!-- NOTICE -->','<script type="text/plain" id="credits">Держи жар · Уголёк · C++ / WebAssembly / WebGL 2\nКадры из «Шашлык · Live» на основе материалов Pexels. Звуковое оформление использует эффекты Mixkit. Трек из видеоролика не включён.\nhttps://www.pexels.com/legal-pages/license/\nhttps://mixkit.co/license/modal/sfxFree/\nИллюстрации для игры созданы в OpenAI ImageGen.\nGolos Text & Alumni Sans\n'+licenses+'</script>')
    if opts.pages:publish(text,data)
    text=text.replace('/* ASSETS */',json.dumps(data,separators=(',',':')))
    text=text.replace('<!-- INSTALL -->','<link rel="icon" href="data:,">')
    text=text.replace('<!-- BOOT -->','').replace('/* WEB */','')
    assert not re.search(r'/(?:Users|home)/[^/\s]+/', text) and not re.search(r'(?:src|href)="https?://',text)
    opts.output.parent.mkdir(exist_ok=True,parents=True)
    out=opts.output.with_suffix('.part')
    out.write_text(text)
    out.replace(opts.output)
    print(f'{opts.output.name}: {opts.output.stat().st_size:,} bytes, {len(shaders)} GLSL shaders, {len(data)} built-in assets')

if __name__=='__main__':main()
