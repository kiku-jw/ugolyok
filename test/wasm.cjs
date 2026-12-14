// Exercise the actual freestanding Wasm, including physical mesh bounds and state transitions.
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const moduleData=new WebAssembly.Module(fs.readFileSync('build/fire.wasm'));
assert.deepEqual(WebAssembly.Module.imports(moduleData),[]);
const e=new WebAssembly.Instance(moduleData).exports;
const state=new Float32Array(e.memory.buffer,e.snapshot(),72);
const next=dt=>{e.step(dt);e.snapshot()};
function test(seed,frameRate,training,smoke) {
    e.begin(seed,training,0);
    let hits=0,count=0,slots=0;
    for(let n=0;n<frameRate*100;n++){
        next(1/frameRate);
        if(state[0]===3)break;
        if(state[0]!==2)continue;
        if(smoke&&state[11]&&!state[9]&&state[12]>1.5){
            assert.equal(e.focus(),1);
            assert.equal(e.focus(),0);slots++;
        }
        for(let i=0;i<3;i++){
            const p=24+16*i;
            if((state[p]===0||state[p]===2) && state[p+1]>=state[p+2] && (!state[9]||!i)){
                assert.equal(e.press(i),3);
                hits++;
            }
        }
        for(let ev; (ev=e.pop())!==0; ) {
            assert((ev&255)>=1&&(ev&255)<=10);
            count+=(ev&255)===3;
        }
    }
    assert.equal(state[0],3);assert.equal(state[2],4275);assert.equal(state[4],18);
    assert.equal(count,9);assert.equal(state[5],9);assert.equal(hits,18);
    if(smoke)assert.equal(slots,3);
}
let n=0;
for(const fps of [24,30,60,90,120,144])for(let k=1;k<=10;k++) {
    test((1<<21)+k,fps,k%2,k%3===2);n++;
}
console.log(n,'perfect shifts at 24, 30, 60, 90, 120 and 144 Hz.');
const pixels=new Uint8Array(e.memory.buffer, e.pixels(), 1536*1024*4);
for(let y=0;y<1024;y++){
    if(Math.abs(y-169)>118&&Math.abs(y-512)>121&&Math.abs(y-853)>137)continue;
    for(let x=16;x<1520;x++)pixels[4*(y*1536+x)+3]=255;
}
for(let k=0;k<3;k++){
    const v=new Float32Array(e.memory.buffer,e.vertices(k),e.vertexCount()*8);
    const indices=new Uint16Array(e.memory.buffer,e.faces(),e.faceCount());
    assert.equal(indices.length%3,0);
    assert(indices.length>20000);assert(v.every(Number.isFinite));
    assert(indices.every(x=>x<v.length/8));
    assert(v.every((x,i)=>i%8>2 || (x>-.5 && x<1.2)));
    const side=8*(40*120+10);
    assert(v[side+7]>.95 && v[side+6]>.09, 'Missing edge projection on the side of the volume');
    assert(Math.abs(v[side+6]-v[side+4])>.055, 'Flank projection collapsed onto the front texture');
    const radius=Array.from(v).filter((x,i)=>i%8===2);
    assert(Math.min(...radius)<-.04&&Math.max(...radius)>.04);
}
e.burst(.5,.5,60,1);
for(let frame=0;frame<60;frame++) {
    const p=new Float32Array(e.memory.buffer,e.drift(1/60,1.6,.02,1),320*8);
    assert(p.every(Number.isFinite));
}
console.log('All mesh indices, volumes, scores, timing, particle trajectories and Wasm imports verified.');
