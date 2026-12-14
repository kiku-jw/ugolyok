const $=id=>document.getElementById(id);
const fmt=n=>Math.floor(n).toLocaleString('ru-RU');
const gold='#ffbf52', white='#fff2d7';
function icon(el,kind) {
    if(el._current===kind)return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=112;
    canvas.setAttribute('aria-hidden','true');
    const c=canvas.getContext('2d');c.scale(112/24,112/24);
    el.replaceChildren(canvas);el._current=kind;
    const accent=kind==='mark'?'#ff632b':kind==='trophy'?'#ffc457':
       kind==='play'||kind==='reload'&&el.closest('.primary')?'#201006':
       kind==='check'||kind==='dish'&&el.closest('.lane')?'#ffcd67':
       kind==='burn'?'#fc7750':'#fff2dd';
    c.strokeStyle=c.fillStyle=accent;c.lineWidth=1.85;c.lineCap='round';c.lineJoin='round';
    const line=(...v)=>{c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.stroke();};
    const arc=(x,y,r,a=0,b=TAU)=>{c.beginPath();c.arc(x,y,r,a,b);c.stroke();};
    const path=(name,solid=false)=>{const p=new Path2D(name);solid?c.fill(p):c.stroke(p);};
    switch(kind) {
        case 'trophy':
            path('M6 3H18V8C18 12 15.5 15 12 15C8.5 15 6 12 6 8Z');
            path('M6 5H2V7C2 9.8 4.6 11.8 6.8 11.8 M18 5H22V7C22 9.8 19.4 11.8 17.2 11.8');
            line(12,15,12,18);path('M7 21H17L16 19H8Z',true);line(7,21,17,21);
            break;
        case 'mark':case 'burn':
            path('M13 .65C16 5 15.5 7.2 14.9 9.5C17.2 8.7 18.1 6.6 18 5C21.3 8.8 22.25 11.6 21.1 16C20.2 19.2 17.4 22.15 13.7 22.85C16.7 19.9 16.7 16.63 13.84 13.2C13.92 15.34 12.88 16.41 12.09 16.8C12.5 13.35 11.24 11.53 10.77 11.03C10.83 14.52 5.15 17.05 10.1 22.87C5.91 22.05 2.73 18.58 2.73 14.16C2.73 11.98 3.5 9.12 6.34 6.31C6.09 8.54 6.55 9.34 7.51 10.2C8.2 6.72 12.82 5.53 13 .65Z',true);break;
        case 'loud':case 'mute':
            path('M3 9H6.5L11 5V19L6.5 15H3Z');
            if(kind==='loud'){arc(11,12,6,-.72,.72);arc(11,12,10,-.74,.74);}
            else{line(16,9,22,15);line(16,15,22,9);}
            break;
        case 'expand':
            line(3.3,9,3.3,3.3,9,3.3); line(15,3.3,20.7,3.3,20.7,9);
            line(3.3,15,3.3,20.7,9,20.7);line(20.7,15,20.7,20.7,15,20.7);break;
        case 'reduce':
            line(3,8.5,8.5,8.5,8.5,3);line(15.5,3,15.5,8.5,21,8.5);
            line(8.5,21,8.5,15.5,3,15.5);line(21,15.5,15.5,15.5,15.5,21);break;
        case 'pause':c.fillRect(5.1,4,4.65,16);c.fillRect(14.25,4,4.65,16);break;
        case 'play':path('M5.2 3.7Q5.2 1 7.8 2.5L21 10.6Q23.3 12 21 13.4L7.8 21.5Q5.2 23 5.2 20.3Z',true);break;
        case 'left':line(15,5,8,12,15,19);break;
        case 'right':line(9,5,16,12,9,19);break;
        case 'help':arc(12,12,9.75);path('M9.4 9A2.75 2.75 0 1 1 14.6 10.3C14 11.3 12 11.6 12 13.7');c.beginPath();c.arc(12,17,1.11,0,TAU);c.fill();break;
        case 'close':line(5,5,19,19);line(5,19,19,5);break;
        case 'dish':path('M3 15A9 9 0 1 1 21 15Z');line(1,18.5,23,18.5);line(12,3.5,12,6);line(10.7,3.5,13.3,3.5);path('M6.66 12A5.35 5.35 0 0 1 9 9.83');break;
        case 'flip':path('M3 11C3 6.2 8.45 3.8 13.92 4.8Q21.18 6.1 21.18 11.4M21.18 14C18.39 20.21 9.36 20.89 4.75 16.58');line(3.1,6.3,3.1,11.5,7.9,10.25);line(16.2,14.3,21.4,13.2,21.4,18);break;
        case 'slow':arc(12.8,13.8,7.85,-2.55,2.65);line(10,2,15.6,2);line(12.8,2,12.8,5.7);line(12.8,13.8,16,10);line(20.6,5.35,19.3,6.9);line(1.7,11,7,11);line(2.9,15,6,15);break;
        case 'reload':c.lineWidth=2.5;arc(12,12,8,-2.7,2.5);line(4.1,2,3.9,9,10.05,8.48);break;
        case 'check':line(3.6,12,9.65,18.2,20.7,6.1);break;
        case 'home':path('M2.2 11.5L12 3L21.8 11.5 M5 10V21H10V15H14V21H19V10');break;
    }
}

// Letterpress title drawn at print resolution. The fixed seed keeps the ink pattern stable.
async function titleArt() {
    await Promise.all([document.fonts.load('900 450px Pit','ДЕРЖИ ЖАР'),document.fonts.load('700 18px Golos','Как играть 123')]);
    const cv=$('signature'),c=cv.getContext('2d');
    const r=pick(1,72631);
    c.save();
    c.translate(38,95);c.rotate(-.0607);
    function word(s,x,y,w,h,a,b){
        c.save();c.font='900 580px Pit';c.textBaseline='alphabetic';
        if('letterSpacing'in c)c.letterSpacing='0px';
        const measure=c.measureText(s);
        const L=measure.actualBoundingBoxLeft||0,R=measure.actualBoundingBoxRight||measure.width;
        const A=measure.actualBoundingBoxAscent||390,D=measure.actualBoundingBoxDescent||0;
        c.translate(x,y);c.scale(w/(L+R),h/(A+D));
        const gradient=c.createLinearGradient(0,0,0,A+D);gradient.addColorStop(0,a);gradient.addColorStop(1,b);
        c.fillStyle=gradient;c.fillText(s,L,A);
        c.restore();
    }
    word('ДЕРЖИ',41,11,1094,318,'#fff8e8','#f3e4c8');
    word('ЖАР',-8,356,1100,484,'#ff6b2a','#fb3b14');
    // A dry, tapered swipe anchors the poster.
    c.fillStyle='#ff5120';
    for(let j=0;j<60;j++){
        const v=r();
        c.globalAlpha=.2+.75*r();
        c.beginPath();c.moveTo(10+v*82,905+v*28);
        c.quadraticCurveTo(325,855+v*50,908+r()*234,858+v*12);
        c.quadraticCurveTo(293,866+v*50,15+v*82,912+v*27);
        c.fill();
    }
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<34600;++i) {
        const x=r()*1160,y=r()*962,stain=r();
        const k=(.35+3.9*Math.pow(stain,8))*(.74+.6*Math.sin(x*y+.8));
        c.globalAlpha=.10+.78*r();
        c.fillRect(x,y,k*(r()+.5),k);
    }
    for(let i=0;i<285;i++) {
        const x=r()*1200,y=r()*960;
        c.globalAlpha=.07+.29*r();c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*70,y-1.5);c.lineTo(x+4,y+.85+r()*2);c.fill();
    }
    c.restore();
}

class GameAudio {
    constructor() {
        this.enabled=saved('sound','1')!=='0';
        this.want=false;
        this.pending=null;
        this.context=null;
        this.playback=null;
        this.paused=false;
        this.mix=EMBED.audio;
        this.reflect();
    }
    reflect(){
        icon($('sound'),this.enabled?'loud':'mute');
        $('sound').setAttribute('aria-pressed',String(this.enabled));
        $('sound').setAttribute('aria-label',this.enabled?'Выключить звук':'Включить звук');
    }
    async unlock() {
        if(!this.enabled)return;
        try {
            if(!this.context){
                const A=window.AudioContext||window.webkitAudioContext;
                if(!A)return;
                const ctx=this.context=new A({latencyHint:'interactive'});
                const master=this.master=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
                master.gain.value=.87;limiter.threshold.value=-7;limiter.knee.value=6;
                limiter.ratio.value=5;limiter.attack.value=.003;limiter.release.value=.15;
                master.connect(limiter).connect(ctx.destination);
                this.pending=ctx.decodeAudioData(bytes('audio.mp3').slice().buffer).then(b=>{this.buffer=b;return b;});
            }
            if(this.context.state!=='running')await this.context.resume();
            if(!this.buffer)await this.pending;
            if(this.want&&!this.playback)this.loop();
        } catch (error){this.enabled=false;this.reflect();console.warn('Audio unavailable',error);}
    }
    toggle() {
        this.enabled=!this.enabled;
        save('sound',this.enabled?'1':'0');
        this.reflect();
        if(this.enabled) {
            this.unlock().then(()=>{
                if(!this.master)return;
                this.master.gain.setTargetAtTime(.87,this.context.currentTime,.017);
                this.play('tick',.48);
            });
        } else if(this.master)this.master.gain.setTargetAtTime(0,this.context.currentTime,.012);
    }
    play(key,volume=.6,rate=1,pan=0) {
        if(!this.enabled||!this.buffer||this.paused)return;
        const ctx=this.context;
        const [at,duration]=this.mix[key],node=ctx.createBufferSource(),gain=ctx.createGain();
        node.buffer=this.buffer;node.playbackRate.value=rate;
        gain.gain.value=volume;
        node.connect(gain);
        if(pan && ctx.createStereoPanner) {
            const p=ctx.createStereoPanner();p.pan.value=pan;gain.connect(p).connect(this.master);
        }else gain.connect(this.master);
        node.start(0,at,duration);
    }
    note(semitone,volume=.14,delay=0) {
        if(!this.enabled||!this.context||this.paused)return;
        const ctx=this.context,at=ctx.currentTime+delay;
        const note=293.6648*2**(semitone/12);
        for(const [pitch,strength] of [[1,1],[2.02,.19],[3.96,.035]]){
            const osc=ctx.createOscillator(),amp=ctx.createGain();
            osc.frequency.value=note*pitch;
            amp.gain.setValueAtTime(.0001,at);
            amp.gain.exponentialRampToValueAtTime(volume*strength,at+.004);
            amp.gain.exponentialRampToValueAtTime(.0001,at+.265/pitch**.35);
            osc.connect(amp).connect(this.master);osc.start(at);osc.stop(at+.31);
        }
    }
    loop() {
        this.want=true;
        if(!this.buffer||this.playback||!this.enabled)return;
        const ctx=this.context;
        const [offset,duration]=this.mix.groove;
        const node=ctx.createBufferSource(),vol=ctx.createGain(),tone=ctx.createBiquadFilter();
        tone.type='lowpass';tone.frequency.value=19100;tone.Q.value=.2;
        vol.gain.value=0;vol.gain.setTargetAtTime(.85,ctx.currentTime,.096);
        node.buffer=this.buffer;node.loop=true;node.loopStart=offset;node.loopEnd=offset+duration;
        node.connect(tone).connect(vol).connect(this.master);
        node.start(0,offset);
        this.playback={node,vol,tone};
    }
    mixSettings(live,slow) {
        const p=this.playback;if(!p)return;
        const value=this.paused?0:live?.82:.40;
        const t=this.context.currentTime;
        p.vol.gain.setTargetAtTime(value,t,.064);
        p.node.playbackRate.setTargetAtTime(slow?.80:1,t,.103);
        p.tone.frequency.setTargetAtTime(slow?1200:live?18500:2900,t,.053);
    }
    stop() {
        this.want=false;
        if(!this.playback)return;
        const ctx=this.context;
        this.playback.vol.gain.setTargetAtTime(0,ctx.currentTime,.092);
        this.playback.node.stop(ctx.currentTime+.66);
        this.playback=null;
    }
}
