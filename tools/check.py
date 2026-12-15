"""Rebuild the game and run the native, browser-rules and packaging checks."""
from pathlib import Path
import os,sys,re,subprocess,json
from hashlib import sha256

root=Path(__file__).resolve().parents[1]
def run(*command):
    subprocess.run(command,check=True,cwd=root)

def main():
    run(sys.executable,'tools/pack.py','--pages')
    run(os.getenv('CXX','c++'),'-std=c++17','-O2','-Wall','-Wextra','-Werror','test/rules.cpp','-o','build/rules')
    run('build/rules')
    for f in sorted((root/'ui').glob('*.js')):
        run('node','--check',str(f))
    for f in ['wasm','campaign','guests','restaurant']:
        run('node',f'test/{f}.cjs')
    run('node','test/iphone.js')
    run('node','test/languages.cjs')
    web=root/'docs'
    text=(web/'index.html').read_text()
    portable=(root/'build/index.html').read_text()
    sw=(web/'sw.js').read_text()
    digest=sha256((web/'game.bin').read_bytes()).hexdigest()[:16]
    assert all('game.bin?v='+digest in s for s in [text,sw])
    assert 'function fetchGame(' not in portable
    assert all('/* SCRIPTS */' not in s and '/* ASSETS */' not in s for s in [text,portable])
    manifest=json.loads((web/'manifest.webmanifest').read_text())
    assert manifest['scope']==manifest['start_url']==manifest['id']=='./'
    assert manifest['display']=='standalone'
    for i in manifest['icons']:
        assert (web/i['src']).is_file()
    assert (web/'cover.jpg').is_file() and (web/'.nojekyll').is_file()
    assert not re.search(r'(?:src|href)="https?://',text)
    assert not list(web.glob('*.mp[34]'))
    assert not re.search(r'/(?:Users|home)/[^/\s]+/',text)
    print('PASS installable and self-contained game, manifest, SW and bundled media',digest)
if __name__=='__main__':main()
