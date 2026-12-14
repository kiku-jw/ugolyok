'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {newProfile,readProfile}=require('../ui/life.js');
const G=require('../ui/regulars.js');
const e=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('build/fire.wasm'))).exports;
const s=new Float32Array(e.memory.buffer,e.snapshot(),72);

function play(v,coach=false,fps=60){
    e.visit(v.seed,+coach,v.i,v.rounds,v.mark);
    const marked=new Set();
    let checked=false;
    for(let t=0;t<55*fps;t++){
        e.step(1/fps);e.snapshot();
        if(s[0]===3)break;
        if(s[0]!==2)continue;
        if(!checked){
            assert(!e.power(2));assert(!e.power(0));checked=true;
        }
        const star=G.marked(v,s[1]);
        marked.add(star);
        if(s[17]<176)e.air(1);
        if(s[17]>209)e.air(-1);
        for(let i=0;i<3;i++){
            const k=24+16*i;
            assert.equal(!!s[k+13],star===i);
            if((s[k]===0||s[k]===2)&&(s[k+1]>=s[k+2]||s[9]&&!i)&&(!s[9]||!i)){
                assert.equal(e.press(i),3,[v.id,i,s[k+1],s[k+2],fps]);
                e.snapshot();
            }
        }
        while(e.pop()){}
    }
    assert.equal(s[0],3);
    assert.equal(marked.size,v.rounds);
    assert.equal(s[38],v.rounds);
    assert.equal(s[5],v.rounds*3);
    assert.equal(s[6],2*s[5]);
    return {special:s[38],served:s[5],points:s[2],hot:s[20],ideal:s[6],chain:s[4]};
}

process.env.TZ='Europe/Kyiv';
for(const [month,day] of [[2,29],[9,25],[11,31]]){
    const m=new Date(2026,month,day,0,0).valueOf();
    const n=new Date(2026,month,day+1,0,0).valueOf();
    assert.equal(G.day(n),G.day(m)+1);
    assert.equal(G.day(n-1),G.day(m));
}
const start=G.day(new Date(2026,11,14,18));
const v1=newProfile();delete v1.book;
assert.deepEqual(readProfile(v1).book,G.empty());
assert.throws(()=>G.restore({...G.empty(),display:8}));
assert.throws(()=>G.restore({...G.empty(),gold:[1]}));
assert.throws(()=>G.restore({...G.empty(),tier:2}));
let rounds=0;
for(const fps of [24,30,60,120]){
    let u=readProfile(v1);
    const stock=JSON.stringify(u.stock);
    const lines=new Set(),goals=new Set();
    for(let d=start;d<start+27;d++){
        const v=G.plan(u.book,d),n=G.total(u.book),wallet=u.money;
        assert.equal(v.met,Math.floor((d-start)/9));
        assert.equal(v.rounds,d-start<9?1:2);
        lines.add(v.line);goals.add(v.test);
        const r=play(v,d===start,fps);
        assert(r[v.test]>=v.value,JSON.stringify({v,r}));
        assert(!G.finish(u,v,{...r,special:r.special-1}).passed);
        assert(!G.finish(u,v,{...r,served:v.serve-1}).passed);
        assert.equal(u.money,wallet);
        assert.equal(G.total(u.book),n);
        const low=G.finish(u,v,{...r,[v.test]:v.value-1});
        assert(low.passed&&low.fresh&&!low.gold&&low.coins===45);
        assert.equal(low.found,v.met===0);
        if(low.found)assert.equal(u.book.display,v.id);
        const another=G.plan(u.book,d);
        for(const key of ['name','seed','mark','serve','value','line','rounds','test'])assert.equal(another[key],v[key]);
        const gold=G.finish(u,another,r);
        assert(gold.starPaid&&gold.coins===15&&!gold.fresh);
        assert.equal(G.finish(u,another,r).coins,0);
        assert.equal(G.total(u.book),n+1);
        assert.equal(u.money,wallet+60);
        assert.equal(u.book.gold[v.id],u.book.visits[v.id]);
        const backup=JSON.parse(JSON.stringify(u));
        u=readProfile(backup);
        assert.deepEqual(u.book,backup.book);
        assert.equal(JSON.stringify(u.stock),stock);
        assert.equal(u.cleared,0);
        rounds++;
    }
    assert.equal(lines.size,27);assert.equal(goals.size,3);
    assert.equal(G.count(u.book),9);
    const old=G.plan(u.book,start);
    assert(old.old);
    assert.equal(G.finish(u,old,play(old)).coins,0);
    const later=G.plan(u.book,start+68);
    assert.equal(G.finish(u,later,play(later)).coins,60);
    assert.equal(G.count(u.book),9);
    assert.equal(G.total(u.book),28);
}
console.log('PASS',rounds,'guest orders, 27 stories, all 9 gifts, rotating stars, no duplicate rewards, skipped days, DST, v1 saves.');
