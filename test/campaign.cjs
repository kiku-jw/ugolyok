'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const rules=require('../ui/life.js');
const {age,readProfile,newProfile,care,settle,levels,buy,goods,bonus,endless}=rules;
const wasm=new WebAssembly.Module(fs.readFileSync('build/fire.wasm'));
const e=new WebAssembly.Instance(wasm).exports;
const s=new Float32Array(e.memory.buffer,e.snapshot(),72);
const snap=()=>e.snapshot();
const wait=t=>{while(t>1e-8){const dt=Math.min(t,.1);e.step(dt);t-=dt}snap()};
const at=1700000000000;
function shift(level,seed,gear,sauce,fps,training=false,jitter=0,useHeat=true){
    e.order(seed,training,0,level.i,level.rounds,sauce,gear);snap();
    let times=0,minHeat=500,maxHeat=0;
    while(s[0]!==3 && ++times<100*fps){
        e.step(1/fps);snap();
        if(s[0]!==2)continue;
        minHeat=Math.min(minHeat,s[17]);maxHeat=Math.max(maxHeat,s[17]);
        if(useHeat){
            if(s[17]<176)e.air(1);
            if(s[17]>209)e.air(-1);
        }
        for(let i=0;i<3;i++){
            const k=24+16*i;
            const error=jitter*Math.sin(.655*i+3.133*times/fps+seed);
            if((s[k]===0||s[k]===2)&&(s[k+1]>=(s[k+2]+error*s[k+12])||!i&&s[9])&&(!s[9]||!i)){
                const grade=e.press(i);snap();
                if(!jitter)assert.equal(grade,3);
            }
        }
        while(e.pop()){}
    }
    assert.equal(s[0],3);
    assert.equal(s[1],level.rounds);assert(s[17]>=100&&s[17]<=286);
    return {points:s[2],served:s[5],ideal:s[6],burnt:s[7],hot:s[20],rounds:s[1],minHeat,maxHeat};
}
let cycles=0;
for(const fps of [24,30,60,90,120,144])for(const gear of [0,7]){
    let u=newProfile(at);
    for(const [idx,level] of levels.entries()){
        for(let reps=0;reps<12;reps++){
            const r=shift(level,0x03000001+7223*idx+reps*93029,gear,gear?reps%3:0,fps,idx===0&&!reps);
            assert.equal(r.served,level.rounds*3);
            assert.equal(r.ideal,r.served*2);
            assert(r.hot>=level.hot,JSON.stringify({idx,r,fps,gear}));
            const done=settle(u,level,r,0,bonus(u));
            assert(done.passed&&done.star===3);
            if(reps)assert.equal(done.prize,0);
            assert.equal(u.cleared,idx+1);
            u=readProfile(JSON.parse(JSON.stringify(u)),at);
            cycles++;
        }
    }
    assert.equal(u.stars.reduce((x,y)=>x+y),36);
}
console.log(cycles,'full orders at 6 frame rates. All 36 stars obtainable without upgrades or extra ingredients.');
for(const [idx,o] of levels.entries()){
 let pass=0;
 for(let k=1;k<=30;k++){
  const r=shift(o,7558292*k,0,0,60,false,.173,true);
  if(settle(newProfile(at),o,r,0,0).passed)pass++;
 }
 console.log('stage',idx+1,'±173ms scripted variation',pass,'/ 30');
}
const u=newProfile(at);
assert.equal(bonus(u),15);
assert.equal(buy(u,'wood',-3),false);assert.equal(buy(u,'steel'),false);
assert(buy(u,'ice',3));assert.equal(u.stock.ice,4);assert.equal(u.money,43);
assert(!buy(u,'chef'));assert(!buy(u,'__proto__'));
u.money=9000;for(const x of goods.filter(x=>x.bit)){
 assert(buy(u,x.key));const cost=u.money;assert(!buy(u,x.key));assert.equal(cost,u.money);
}
assert.equal(u.gear,7);u.stock.wood=98;assert(!buy(u,'wood',3));
age(u,at+36e5*64);assert.equal(u.pet.rest,0);assert.equal(bonus(u),0);
const n=u.pet.last;care(u,'eat',n);care(u,'eat',n);care(u,'wash',n);
care(u,'nap',n);age(u,n+15000);assert(Math.abs(u.pet.rest-50)<.002);
const shared=readProfile(u,n+31000);assert(shared.pet.rest>=99.9);assert(!shared.pet.nap);
assert(bonus(shared)>0);
assert.throws(()=>readProfile({...shared,money:-9}));
assert.throws(()=>readProfile({...shared,stars:[1,0,1,0,0,0,0,0,0,0,0,0]}));
assert.throws(()=>readProfile({...shared,stock:{}}));
e.order(13,0,0,5,1,0,0);wait(1.55);assert.equal(e.power(1),1);assert.equal(e.power(1),0);
wait(4.87);assert(!s[19]);assert.equal(s[7],0);
let protectedEvent=false;
for(let z; (z=e.pop());)if((z&255)===11)protectedEvent=true;
assert(protectedEvent);
e.order(15,0,0,0,1,1,0);wait(1.72);assert(!e.power(0));assert(e.focus());assert(!e.power(0));wait(3.2);assert(e.power(0));
e.order(17,1,0,0,1,0,0);wait(3.3);assert(e.power(2));assert(!e.power(2));wait(4.42);assert(s[6]>=2);assert(!s[9]);
e.order(18,0,0,2,1,0,0);wait(2.01);let base=s[17];
assert(e.air(1));assert(!e.air(-1));snap();assert.equal(s[17],base+28);wait(.33);assert(e.air(-1));
const normal=s[27];e.order(18,0,0,2,1,2,1);snap();assert(s[27]>normal*1.399);
e.order(28,0,1,8,0,0,0);wait(22);assert.equal(s[0],3);assert(s[7]===1);
const res=settle(shared,endless,{served:0,ideal:0,burnt:1,hot:0,rounds:1,points:0},0,0);
assert.equal(res.coins,0);
console.log('Passed stock limits, prices, load checks, sleep, starvation recovery, rescue, powers, grill controls and sudden death.');
