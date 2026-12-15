const bytes=name=>{
    if(EMBED[name] instanceof Uint8Array)return EMBED[name];
    const raw=atob(EMBED[name]),arr=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
    return arr;
};
const url=(key,mime)=>URL.createObjectURL(new Blob([bytes(key)],{type:mime}));
const saved=(k,fallback)=>{try{return localStorage.getItem('coal.sim.settings.'+k)??fallback;}catch{return fallback;}};
function save(k,x){try{localStorage.setItem('coal.sim.settings.'+k,String(x));}catch{}}
function setText(el,value){value=String(value);if(el.textContent!==value)el.textContent=value;}
function pos(el,x,y,w,h){
    el.style.left=x+'px';el.style.top=y+'px';
    if(w!==undefined)el.style.width=w+'px';
    if(h!==undefined)el.style.height=h+'px';
}
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const app=$('app'),menus=$('menu'),livePage=$('board'),result=$('result'),clip=$('clip');
let surface=$('surface'),engine,renderer,view,air,audio,layout;
let mode=0;
let state='loading',frameTime=0,drawTime=0,openDialog='',lastFrame=0;
let stageVersion=0,runningSlow=false,renderScale=1,slowFrames=0;
let lastHint='',lastFocus=null;
const nodes=[],media={},photos={},cutNames=['ignite','flare','season'];
const areaPrefersTouch=matchMedia('(pointer:coarse)');
function attachLanes() {
    for(let i=0;i<3;i++) {
        const lane=document.createElement('button'),spit=document.createElement('button'),toast=document.createElement('div');
        lane.className='lane';lane.id='lane'+i;lane.setAttribute('aria-keyshortcuts',String(i+1));
        lane.innerHTML='<div class="laneHead"><span class="laneTag">'+(i+1)+'</span><span class="laneText">Перевернуть</span><span data-icon="flip"></span></div><div class="meter"><div class="rail"><div class="yellow"><i></i></div><div class="needle"></div></div></div>';
        spit.className='spit';spit.tabIndex=-1;spit.setAttribute('aria-hidden','true');
        toast.className='toast';toast.hidden=true;
        $('lanes').append(spit,lane,toast);
        nodes.push({lane,spit,toast, rail:lane.querySelector('.rail'),label:lane.querySelector('.laneText'),tag:lane.querySelector('.laneTag'),icon:lane.querySelector('[data-icon]')});
        for(const b of [spit,lane]){
            b.addEventListener('pointerdown',event=>{
                if(event.button!==0||state!=='grill'||openDialog)return;
                event.preventDefault();
                hit(i);
            });
            b.addEventListener('click',event=>{ if(event.detail===0) hit(i); });
        }
    }
}
function place() {
    const w=app.clientWidth,h=app.clientHeight,vertical=w<=h;
    const area=w*h;
    const density=Math.max(.55,Math.min(devicePixelRatio||1,1.7,Math.sqrt(2110000/area)));
    for(const cv of [surface,$('air')]){
        const scale=cv===surface?density*renderScale:Math.min(density,1.2);
        const W=Math.max(1,Math.round(w*scale)),H=Math.max(1,Math.round(h*scale));
        if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    }
    const hud=$('hud').getBoundingClientRect(),foot=$('foot').getBoundingClientRect();
    let box={x:0,y:0,w,h};
    if(!livePage.hidden){
        const top=Math.max(1,hud.bottom)+(vertical?Math.max(20,h*.034):h*.027);
        const bottom=foot.top-Math.max(9,h*.025);
        const height=Math.max(1,bottom-top);
        if(vertical) {
            const laneH=limit(height*.18,h<670?66:85,128);
            const long=Math.max(1,Math.min((height-laneH-7)/1.16,w*1.61));
            const short=Math.min(long/.91,w*.956);
            const y=top+(height-laneH-long*1.16)*.5;
            box={x:(w-short)/2,y,w:short,h:long};
            const band=Math.min(w*.952,Math.max(short*1.036,Math.min(w*.952,464)));
            const laneW=band/3,space=Math.min(8,w*.021);
            for(let i=0;i<3;i++){
                const {spit,lane,toast}=nodes[i];
                pos(lane,(w-band)/2+i*laneW+space*.5,y+long*1.16,laneW-space,laneH);
                pos(spit,box.x+short*(i===0?0:rowPos(i)-.1405),y,short*(i===1?.281:.3595),long*1.15);
                pos(toast,box.x+rowPos(i)*short,y+long*.50);
            }
        }else{
            const available=w-2*Math.max(hud.left,12);
            const laneW=Math.max(128,Math.min(available*.254,Math.max(210,h*.395)));
            const long=Math.min((available-laneW)/1.18,height*1.65);
            const short=Math.min(height,long/1.32);
            box={x:(w-long*1.18-laneW)/2,y:top+(height-short)/2,w:long,h:short};
            const laneH=Math.min(Math.max(50,short*.229),h*.162);
            for(let i=0;i<3;i++){
                const {spit,lane,toast}=nodes[i];
                const cy=box.y+short*rowPos(i);
                pos(lane,box.x+long*1.18,cy-laneH*.5,laneW,laneH);
                pos(spit,box.x-long*.055,cy-short*.139,long*1.219,short*.278);
                pos(toast,box.x+long*.505,cy);
            }
        }
    }
    layout={w,h,vertical,box};
}
function setScene(page) {
    state=page;app.dataset.state=page;redraw=true;
    menus.hidden=page!=='menu';
    livePage.hidden=page!=='grill';
    result.hidden=page!=='result';
    $('how').hidden=page!=='menu';
    if(page!=='grill')$('pilot').hidden=true;
    $('pause').hidden=!(page==='grill'||page==='cut');
    $('batchTitle').hidden=page!=='cut';
    $('tools').hidden=false;$('boot').hidden=true;
    $('coverShade').hidden=page!=='menu';
    for(const n of nodes) {n.toast.hidden=true;clearTimeout(n.toastTimer);}
    place();
}
function modal(name) {
    openDialog=name;
    const open=!!name;
    if(open && !lastFocus)lastFocus=document.activeElement;
    $('veil').hidden=!open;
    $('sheet').hidden=name!=='sheet';
    $('paused').hidden=name!=='paused';
    for(const key of ['board','result','menu','tools'])$(key).inert=open;
    if(open && !clip.paused)clip.pause();
    if(!open && state==='cut' && $('coursePhoto').hidden && !reduced.matches)clip.play().catch(()=>{});
    audio.paused=name==='paused'||state==='grill'&&open;
    audio.mixSettings(state==='grill',runningSlow);
    if(open)$(name==='paused'?'continue':'closeSheet').focus({preventScroll:true});
    else if(lastFocus&&lastFocus.isConnected&&lastFocus!==document.body)lastFocus.focus({preventScroll:true});
    if(!open){lastFrame=performance.now();lastFocus=null;}
    redraw=true;
}
function togglePause() {
    if(openDialog==='paused') { modal('');return; }
    if(state!=='grill'&&state!=='cut')return;
    $('stockPause').hidden=state!=='grill'||!!active.visit;
    setText($('pauseGoal'),mode?'На вылет':active.o.name);
    setText($('pauseStatus'),'Партия '+view[1]+'   ·   Подано '+view[5]+'   ·   '+fmt(view[2])+' очк'+pointSuffix(view[2]));
    modal('paused');
}
function pointSuffix(n) {return n%10===1 && n%100!==11?'о':n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?'а':'ов';}
// Reuse a single decoder. Give WebKit the time between cuts to open the next blob.
function cueMovie(name) {
    if(reduced.matches)return;
    const file=media[name];
    if(clip.src===file.src && !clip.error){
        if(clip.currentTime>0)clip.currentTime=0;
        return;
    }
    clip.muted=true;clip.playsInline=true;clip.preload='auto';
    clip.poster=file.still;clip.src=file.src;
}
function nextFilm(round) {
    if(round===1)return 'ignite';
    if(!mode&&round>active.o.rounds)return 'plate';
    return cutNames[1+(round-2)%2];
}
function movie(name,last=false){
    const frame=$('film');
    frame.classList.toggle('ending',last);
    frame.style.backgroundImage='url("'+media[name].still+'")';
    clip.classList.remove('playing');
    clip.onended=null;
    clip.pause();
    const version=++stageVersion;
    const id=view[39];
    const plate=id>0&&name!=='ignite';
    $('coursePhoto').hidden=!plate;
    if(plate){
        $('coursePhoto').style.cssText=faceStyle(id-1);
    }else if(!reduced.matches) {
        cueMovie(name);
        clip.onplaying=()=>{if(version===stageVersion)clip.classList.add('playing');};
        if(last)clip.onended=()=>{if(version===stageVersion)clip.classList.remove('playing');};
        clip.onerror=()=>{if(version===stageVersion)clip.classList.remove('playing');};
        const p=clip.play();
        if(p!==undefined)p.catch(()=>{if(version===stageVersion)clip.classList.remove('playing');});
    }
    frame.classList.add('live');
}
function clearMovie(upcoming='ignite') {
    const version=++stageVersion;
    $('film').classList.remove('live');
    clip.pause();clip.onplaying=clip.onended=clip.onerror=null;
    setTimeout(()=>{
        if(version!==stageVersion)return;
        clip.classList.remove('playing');
        cueMovie(upcoming);
    },260);
}
function home(){
    if(active?.visit||active?.o.courses)mode=active.priorMode;
    active=null;
    audio.stop();modal('');clearMovie();runningSlow=false;
    setScene('menu');updateHub();
    $('play').blur();
    lastFrame=performance.now();
}
function start(){
    if(screen!=='prep'||openDialog!=='sheet'||!attempt())return;
    launchOrder();
}
function launchOrder(){
    const v=active.visit;
    $('specialCount').hidden=!v;$('master').hidden=!!v;
    $('visitReward').hidden=$('growth').hidden=true;
    if(v)portrait($('specialCount').querySelector('i'),v.id);
    audio.stop();lastHint='';runningSlow=false;
    const needsCoach=mode===0 && !player.trained;
    audio.unlock().then(()=>{if(state==='cut'||state==='grill')audio.loop();});
    if(v)engine.visit(v.seed,needsCoach?1:0,v.i,v.rounds,v.mark);
    else engine.dine(crypto.getRandomValues(new Uint32Array(1))[0],needsCoach?1:0,mode,mode?player.at:active.o.i,
        active.o.rounds,active.sauce,player.gear,Restaurant.courses(active.o.courses||[active.dish]));
    engine.snapshot();
    lastFrame=performance.now();
    drain();
}
function endShift() {
    audio.stop();runningSlow=false;
    const outcome=settleOrder();
    movie(view[5]?'plate':'ignite',true);
    setScene('result');
    audio.play(view[5]?'finish':'char',.84);
    if(outcome.passed || outcome.best) {
        [0,3,7,12].forEach((x,k)=>audio.note(x,.13,.22+.114*k));
        engine.burst(.29,.5,66,.85);
    }
}
function flashText(index,message,badge,kind) {
    const n=nodes[index],el=n.toast;
    clearTimeout(n.toastTimer);
    el.hidden=true;el.className='toast '+kind;
    const span=document.createElement('span');span.textContent=message;
    if(badge){const b=document.createElement('b');b.textContent=' +'+badge;span.append(b);}
    el.replaceChildren(span);void el.offsetWidth;el.hidden=false;
    n.toastTimer=setTimeout(()=>el.hidden=true,910);
}
function particleHit(index,n,factor) {
    const {box:b,vertical,w,h}=layout;
    const at=.31+Math.random()*.38;
    const x=b.x+b.w*(vertical?rowPos(index):at),y=b.y+b.h*(vertical?at:rowPos(index));
    engine.burst(x/w,y/h,n,factor);
}
function drain(){
    for(let event; (event=engine.pop())!==0; ) {
        const type=event&255,i=(event>>>8)&15,grade=(event>>>12)&15,points=event>>>16;
        const pan=(i-1)*.29;
        if(type===1) {
            runningSlow=false;
            const first=view[1]===1;
            const name=nextFilm(view[1]);
            renderer().menu?.(view[39]);
            movie(name);setScene('cut');
            setText($('batchTop'),(active.visit?'Гость дня':active.o.courses?'Банкет '+(active.o.index+1):mode?'На вылет':'Уровень '+(active.o.i+1))+'  /  Партия '+view[1]);
            setText($('ofNine'),mode?'':' / '+active.o.rounds*3);
            setText($('ofThree'),mode?'':' / '+active.o.rounds);
            $('batchTitle').classList.toggle('hasCourse',!!view[39]);
            setText($('batchName'),view[39]?Restaurant.dishes[view[39]].name:active.visit?'★  Шампур '+(1+Guestbook.marked(active.visit,view[1])):first?(mode?'На вылет':'К мангалу!'):view[1]===active.o.rounds&&!mode?'Финальный жар':name==='season'?'Ещё быстрее':'Жар сильнее');
            audio.loop();audio.mixSettings(false,false);
            const tag=stageVersion;
            audio.unlock().then(()=>{if(stageVersion===tag)audio.play(name==='season'?'salt':'fire',.83);});
        } else if(type===7) {
            clearMovie(nextFilm(view[1]+1));setScene('grill');
            updateHUD(true);place();audio.mixSettings(true,false);
            engine.burst(.5,.77,22,.46);
        } else if(type===2||type===3) {
            const good=grade>=2;
            if(type===3&&!i&&!mode&&!player.trained){player.trained=true;commit();}
            const notice=grade===3?'Идеально!':grade===2?(type===2?'Точно!':'Подано!'):'Поздно';
            flashText(i,notice,points,grade===3?'perfect':good?'':'bad');
            particleHit(i,grade===3?38:16,grade===3?.89:.54);
            audio.play(type===2?'turn':'serve',.78,1+.045*i,pan);
            if(good)audio.note([0,3,7][i]+(grade===3?12:0),.114,.066);
            if(grade===3)audio.note([7,10,14][i],.076,.165);
            setText($('speak'),(i+1)+'. '+notice+'. '+points+' очк'+pointSuffix(points));
        } else if(type===4) {
            flashText(i,'Сгорело',0,'bad');particleHit(i,57,1.04);
            audio.play('char',.81,.95,pan);setText($('speak'),'Шампур '+(i+1)+' сгорел');
        } else if(type===5){
            flashText(i,'Рано!',0,'bad');audio.play('close',.57,.86,pan);
        } else if(type===6) {
            audio.play('cool',.70,.92);
            runningSlow=true;audio.mixSettings(true,true);
        } else if(type===8)endShift();
        else if(type===9) {
            audio.play('tick',.31,.82+i*.107,pan);audio.note([0,3,7][i],.056);
        } else if(type===10) audio.play('close',.35,1.39,pan);
        else extraSignal(type,i);
    }
}
function hit(i){
    if(state!=='grill'||openDialog)return;
    advanceFrame(performance.now());
    if(state!=='grill')return;
    if(view[9]&&i!==0) {
        flashText(i,'Сначала 1',0,'');
        return;
    }
    engine.press(i);engine.snapshot();drain();updateHUD();
}
function cool(){ability(0);}
function updateHUD(force=false){
    if(state!=='grill')return;
    setText($('batch'),view[1]);setText($('count'),view[5]);setText($('score'),fmt(view[2]));
    $('combo').hidden=view[3]<2;
    if(view[3]>=2)setText($('combo'),'Серия '+view[3]);
    let instruction='';
    const guided=!!view[8], held=!!view[9];
    if(held)instruction=view[8]===1?'Сейчас! <b>Переверни</b> первый шампур.':'Теперь <b>сними первый</b> с огня.';
    else if(guided&&view[8]===1)instruction='Дождись, когда белая метка войдёт в <b>золотую зону</b>.';
    else if(guided)instruction='У первого жарится вторая сторона. Следи за <b>всеми тремя</b>.';
    else if(mode && view[1]===1 && view[12]<2.33)instruction='Если хотя бы один шампур <b>сгорит</b>, игра закончится.';
    else if(view[16]>=0)instruction=view[1]===active.o.rounds&&!mode?'Время подавать!':'Готовим следующую партию…';
    else if(view[10]>0)instruction='<b>Жар замедлен.</b> Прицелься в середину золотой зоны.';
    else if(view[18]>0)instruction='<b>Автоповар</b> ловит центр. Следи за жаром.';
    else if(view[17]<165)instruction='Поддай воздуха кнопкой <b>+</b>. Цель 165–215°.';
    else if(view[17]>215)instruction='Сбавь жар кнопкой <b>−</b>. Цель 165–215°.';
    else if(active.visit)instruction='Подай шампур со <b>звездой</b>. Он жарится быстрее.';
    else if(view[39])instruction='<b>'+Restaurant.dishes[view[39]].name+'</b> · '+Restaurant.dishes[view[39]].note;
    else if(areaPrefersTouch.matches)instruction='Нажимай на шампур, когда метка <b>в золотой зоне</b>.';
    else instruction='<b>1, 2, 3</b> или клик по шампуру, когда метка <b>в золотой зоне</b>.';
    let relayout=force;
    if(lastHint!==instruction || force){
        lastHint=instruction;$('hint').innerHTML=instruction;
        $('hint').classList.toggle('coach',held);
        if(held)setText($('speak'),$('hint').textContent);relayout=true;
    }
    if(runningSlow&&view[10]<=0){runningSlow=false;audio.mixSettings(true,false);}
    powerHUD();
    if(relayout)place();
    for(let i=0;i<3;i++){
        const n=nodes[i],a=24+16*i,s=view[a],heat=view[a+1],target=view[a+2],span=view[a+3];
        const on=(s===0||s===2)&&heat>=target-span&&heat<=target+span;
        const late=(s===0||s===2)&&heat>target+span;
        const done=s>=3;
        const text=['Перевернуть','Поворот…','Снять','Подано','Сгорело','Подано','Сгорело'][s];
        const im=s===0||s===1?'flip':s===2?'dish':s===3||s===5?'check':'burn';
        const special=!!view[a+13];
        const id=s+'-'+on+'-'+late+'-'+held+'-'+special;
        if(n.id!==id||force){
            n.id=id;
            n.lane.className='lane'+(on?' on':'')+(late?' danger':'')+(done?' done':'')+
                (s===4||s===6?' miss':'')+(special?' special':'')+(held?(i===0?' caught':' rest'):'');
            n.lane.disabled=done||s===1;
            setText(n.label,text);icon(n.icon,im);
            n.lane.setAttribute('aria-label',(i+1)+'. '+(special?'Со звездой. ':'')+text+(on?'. Сейчас!':late?'. Скоро сгорит!':''));
            n.rail.style.setProperty('--low',((target-span)*100)+'%');
            n.rail.style.setProperty('--high',((target+span)*100)+'%');
        }
        if(!done)n.rail.style.setProperty('--heat',((s===1?heat*(1-view[a+8]):heat)*100).toFixed(3)+'%');
    }
}

function advanceFrame(now) {
    let dt=limit((now-lastFrame)*.001,0,.19);
    if(now>=lastFrame)lastFrame=now;
    if(openDialog||document.hidden)dt=0;
    if(dt>0) {
        const speed=state==='grill'&&view[10]>0?.42:1;
        drawTime+=dt*speed;
        if(state==='grill'||state==='cut') {
            engine.step(dt);engine.snapshot();drain();updateHUD();
        }
        if(!reduced.matches)air.draw(layout.w,layout.h,dt*speed,drawTime,state!=='grill',false);
    }
}
let redraw=true;
function loop(now){
    const previous=state;
    const gap=now-lastFrame;
    if(!openDialog && !document.hidden && state==='grill' && !view[9] && gap>0) {
        slowFrames=gap>93 ? slowFrames+1 : Math.max(0,slowFrames-1);
        if(slowFrames>=6) {
            slowFrames=0;
            if(renderScale>.66){renderScale*=.79;geometryChanged();}
            else if(renderer().gl)renderer.useCanvas();
        }
    }
    if(!openDialog)advanceFrame(now);
    else lastFrame=now;
    const active=state==='grill';
    const moving=active && [0,1,2].some(i=>[1,3,4].includes(view[24+i*16]));
    // Only spins and exits need every frame. Cull the stage behind video.
    const interval=active?(view[9]?84:moving?0:30):48;
    const animate=!openDialog && now-frameTime>=interval && (active||!reduced.matches);
    if(!document.hidden && (active||state==='menu') && (redraw||state!==previous||animate)){
        renderer().draw(layout,view,drawTime,!active,reduced.matches);
        redraw=false;frameTime=now;
    }
    requestAnimationFrame(loop);
}

function fullscreenAvailable(){
    return !!(document.fullscreenEnabled&&app.requestFullscreen || document.webkitFullscreenEnabled&&app.webkitRequestFullscreen);
}
async function full(){
    if(!fullscreenAvailable())return;
    try {
        if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
        else await (app.requestFullscreen||app.webkitRequestFullscreen).call(app);
    }catch{}
}
function geometryChanged() {place();redraw=true;}
function bind(){
    $('return').onclick=home;
    $('back').onclick=home;
    $('sound').onclick=()=>audio.toggle();
    $('wide').onclick=full;
    $('wide').hidden=!fullscreenAvailable();
    $('pause').onclick=togglePause;
    $('continue').onclick=()=>modal('');
    $('veil').onclick=e=>{if(e.target===$('veil'))openDialog==='sheet'?closePanel():modal('');};
    $('cool').onclick=cool;
    document.addEventListener('keydown',e=>{
        if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
        if(handleSheetKey(e))return;
        if(openDialog==='sheet' && e.target.tagName==='INPUT' && e.code!=='Tab')return;
        if(e.code==='Escape'||e.code==='KeyP'&&openDialog!=='sheet'){
            e.preventDefault();
            if(openDialog)modal('');
            else if(state==='result')home();
            else togglePause();
            return;
        }
        if(openDialog){
            if(e.code==='Tab'){
                const btn=[...$(openDialog).querySelectorAll('button:not([disabled]),input:not([hidden])')];
                if(e.shiftKey&&document.activeElement===btn[0]){e.preventDefault();btn.at(-1).focus();}
                else if(!e.shiftKey&&document.activeElement===btn.at(-1)){e.preventDefault();btn[0].focus();}
            }
            return;
        }
        if(e.code==='KeyF'){e.preventDefault();full();return;}
        if(e.code==='KeyM'){e.preventDefault();audio.toggle();return;}
        if(state==='grill'){
            if(/^(Digit|Numpad)[123]$/.test(e.code)) {e.preventDefault();hit(Number(e.code.at(-1))-1);return;}
            if(e.code==='Space'){e.preventDefault();cool();return;}
            if(e.code==='KeyE'||e.code==='KeyR'){e.preventDefault();ability(e.code==='KeyE'?2:1);return;}
            if(['ArrowUp','ArrowDown','Minus','Equal','NumpadAdd','NumpadSubtract'].includes(e.code)){
                e.preventDefault();tend(['ArrowUp','Equal','NumpadAdd'].includes(e.code)?1:-1);return;
            }
        }
        if((e.code==='Enter'||e.code==='Space')&&(state==='menu'||state==='result')&&document.activeElement.tagName!=='BUTTON'){
            e.preventDefault();if(state==='result')home();openMainOrder();return;
        }
    });
    const stopPlay=()=>{if(!openDialog&&(state==='grill'||state==='cut'))togglePause();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stopPlay();if(audio.context)audio.context.suspend().catch(()=>{});}
        else{if(audio.context&&audio.enabled)audio.context.resume().catch(()=>{});lastFrame=performance.now();redraw=true;}});
    window.addEventListener('pagehide',stopPlay);
    window.addEventListener('blur',()=>{if(!document.fullscreenElement&&!document.webkitFullscreenElement)stopPlay();});
    window.addEventListener('resize',geometryChanged);
    const fs=()=>{
        const on=!!(document.fullscreenElement||document.webkitFullscreenElement);
        icon($('wide'),on?'reduce':'expand');
        $('wide').setAttribute('aria-label',on?'Выйти из полноэкранного режима':'На весь экран');
        geometryChanged();
    };
    document.addEventListener('fullscreenchange',fs);document.addEventListener('webkitfullscreenchange',fs);
    if(window.visualViewport)visualViewport.addEventListener('resize',geometryChanged);
    if(typeof ResizeObserver==='function')new ResizeObserver(geometryChanged).observe(app);
    reduced.addEventListener?.('change',()=>{redraw=true;air.draw(layout.w,layout.h,0,drawTime,false,true);});
}
async function bootstrap(){
    attachLanes();
    for(const el of document.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon);
    const fonts=titleArt();
    if(typeof fetchGame==='function')await fetchGame();
    const module=WebAssembly.instantiate(bytes('fire.wasm'),{});
    const images=['night','pier','alps','pal','goods','coals','grill','guests','gifts','plates',
        'skewersA','skewersB','skewersC',...Restaurant.uniforms.slice(1).map(f=>f.art),...Restaurant.places.map(p=>p.art)].map(async k=>{
        const im=new Image();im.src=url(k+'.webp','image/webp');await im.decode();photos[k]=im;
        app.style.setProperty('--'+k,'url("'+im.src+'")');
    });
    for(const key of cutNames.concat(['plate'])) media[key]={still:url(key+'.webp','image/webp'),src:url(key+'.mp4','video/mp4')};
    app.style.setProperty('--classic','url("'+media.plate.still+'")');
    cueMovie('ignite');
    engine=(await module).instance.exports;
    view=new Float32Array(engine.memory.buffer,engine.snapshot(),81);
    await Promise.all([...images,fonts]);
    photos.hero=photos.yard0;
    audio=new GameAudio();
    renderer=chooseRenderer(surface,photos,engine,cv=>{surface=cv;redraw=true;if(layout)geometryChanged();});
    air=new Air($('air'),engine);
    bind();attachYard();setScene('menu');
    if(typeof installGame==='function')installGame();
    lastFrame=performance.now();
    requestAnimationFrame(loop);
}
bootstrap().catch(error=>{
    console.error(error);
    if($('loadMeter'))$('loadMeter').hidden=true;
    if($('reloadGame')){
        $('reloadGame').hidden=false;
        $('reloadGame').onclick=()=>location.reload();
    }
    setText($('loadingText'),typeof fetchGame==='function'?'Не удалось загрузить игру. Проверь интернет и обнови страницу.':'Не удалось запустить игру. Открой этот HTML в Safari, Chrome или Firefox.');
});
