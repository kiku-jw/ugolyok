'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {levels,newProfile,readProfile,settle,bonus}=require('../ui/life.js');
const R=require('../ui/restaurant.js');
const e=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('build/fire.wasm'))).exports;
const s=new Float32Array(e.memory.buffer,e.snapshot(),81);
const now=1797174000000;
function cook(o,dish,hz,sauce=0){
    const ids=o.courses||[dish];
    e.dine(89643+o.i,0,0,o.i,o.rounds,sauce,0,R.courses(ids));
    for(let tick=0;tick<hz*100;tick++){
        e.step(1/hz);e.snapshot();
        assert.equal(s[39],ids[(s[1]-1)%ids.length]);
        if(s[0]===3)break;
        if(s[0]!==2)continue;
        if(s[17]<178)e.air(1);
        if(s[17]>207)e.air(-1);
        for(let i=0;i<3;i++){
            const k=24+16*i;
            if((s[k]===0||s[k]===2)&&s[k+1]>=s[k+2]){
                assert(e.press(i)>=2);
                e.snapshot();
            }
        }
        while(e.pop()){}
    }
    assert.equal(s[0],3);assert.equal(s[5],o.rounds*3);
    const parts=[0,1,2].map(i=>({served:s[72+3*i],ideal:s[73+3*i],hot:s[74+3*i]}));
    const r={points:s[2],rounds:s[1],served:s[5],ideal:s[6],hot:s[20],burnt:s[7],parts};
    for(const k of ['served','ideal','hot'])assert.equal(parts.reduce((a,p)=>a+p[k],0),r[k]);
    return r;
}
const legacy=newProfile(now);
delete legacy.house;legacy.v=1;legacy.gear=5;legacy.money=392;legacy.pet.name='Гоша';
legacy.stars.fill(3);legacy.cleared=12;legacy.at=11;legacy.plays=12;
const migrated=readProfile(legacy,now);
assert.equal(migrated.v,2);assert.equal(migrated.house.wins[0],12);
for(const k of ['book','gear','money','pet','stars','at','stock'])assert.deepEqual(migrated[k],legacy[k]);
assert.equal(R.title(' <b>Тесто</b> "  > '),'bТестоb');
const original=newProfile(now);
for(const patch of [{suit:1},{suit:null},{tier:5},{tier:-1},{tier:1},{dish:3},{medals:[3,0,0,0,0]},
                    {wins:[1,2]},{best:null},{wins:[0,0,1,0,0,0,0,0,0,0]},{dish:'0'}]){
    assert.throws(()=>readProfile({...original,house:{...original.house,...patch}},now));
}
assert(!R.expand(original,1));assert(!R.pickDish(original.house,5));
assert.throws(()=>settle(original,R.feasts[0],{},0,0));
const guide=[0,1,2,3,4,5,3,5,6,7,4,6];
let count=0;
for(const fps of [24,30,60,120]){
    let u=newProfile(now);
    for(const [index,o] of levels.entries()){
        const id=guide[index];
        assert(R.pickDish(u.house,id));
        const ret=settle(u,o,cook(o,id,fps),0,bonus(u));
        assert(ret.passed);assert(ret.star===3);
        if([1,4,8,12].includes(u.cleared)){
            const step=u.house.tier+1,cash=u.money;
            assert(R.ready(u));
            assert(!R.expand(u,step+1));
            assert(!R.expand({...u,money:R.places[step].cost-1},step));
            assert(!R.expand({...u,cleared:u.cleared-1},step));
            if(step>1)assert(!R.expand({...u,house:{...u.house,wins:guide.map(()=>0)}},step));
            assert(R.expand(u,step));assert(!R.expand(u,step));
            assert.equal(u.money,cash-R.places[step].cost);
        }
        u=readProfile(JSON.parse(JSON.stringify(u)),now);
        count++;
    }
    assert.equal(u.house.tier,4);
    const oldStars=u.stars.slice(),records=u.records.slice();
    for(const f of R.feasts){
        assert(R.openFeast(u.house,f.index));assert(!R.openFeast(u.house,f.index+1));
        const r=cook(f,0,fps);
        const x=settle(u,f,r,0,0);
        assert(x.passed&&x.fresh&&x.star===3);assert.equal(x.prize,f.prize+15);
        assert.equal(x.kitchen.tips,45);
        if(f.index===4)assert.equal(u.pet.food,100);
        const repeat=settle(u,f,r,0,0);
        assert.equal(repeat.prize,0);assert(!repeat.fresh);
        assert.deepEqual(u.stars,oldStars);assert.deepEqual(u.records,records);
        u=readProfile(JSON.parse(JSON.stringify(u)),now);
        count++;
    }
    assert.equal(R.mastered(u.house),10);assert.equal(R.dinners(u.house),5);
    assert.equal(R.uniform(u.house).art,'golden');
    assert.throws(()=>readProfile({...u,house:{...u.house,medals:[3,0,3,0,0]}},now));
    for(const d of R.dishes)for(const o of levels)for(const sauce of [0,1,2]){
        const r=cook(o,d.i,fps,sauce);
        assert.equal(r.served,3*o.rounds);
        const x=settle(u,o,r,sauce,0,d.i);
        assert(x.passed,JSON.stringify([d.i,o.i,r]));
        count++;
    }
}
const mastery=R.empty(),receipt={served:3,ideal:5,hot:2};
for(let i=0;i<3;i++)assert.equal(R.earn(mastery,receipt,[0],true).food,0);
assert.equal(R.earn(mastery,receipt,[0],false).food,6);
assert.equal(mastery.wins[0],3);
console.log('PASS',count,'orders, new and legacy profiles, costs, mastery, 10 dish profiles, 5 course menus and repeat rewards.');
