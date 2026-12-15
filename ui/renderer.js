const limit = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const ease = x => (x=limit(x),x*x*(3-2*x));
const TAU=Math.PI*2;
const rowPos=i=>.219+.281*i;
function pick(input, seed) {
    let r=seed>>>0;
    return function(){ r^=r<<13;r^=r>>>17;r^=r<<5;return (r>>>0)/4294967296*input; };
}

function drawingParams(s,i,time,still) {
    const a=24+i*16, state=s[a], age=s[a+4], p=s[a+1],f=s[a+8];
    const lifted=state===1?Math.sin(f*Math.PI):0;
    const progress=state===3 || state===4 ? s[a+9] : 0;
    const ready=state===0||state===2;
    const active=ready && p>=s[a+2]-s[a+3] && p<=s[a+2]+s[a+3];
    const warm=state===0 ? .12+.58*p : state===1 ? .12+.58*p+(.94-.12-.58*p)*f : .94;
    const late=ready ? Math.max(0,p-s[a+2]-s[a+3])/(1-s[a+2]-s[a+3]) : 0;
    const cooked=state===4?1:Math.max(.0,late*.77);
    const pulse=(active?.53+.29*Math.sin(time*7):0);
    const flash=state===1 ? Math.exp(-age*5.5) : state===3 ? Math.exp(-age*4) : 0;
    const into=still ? 0 : 1-ease((s[12]+.04-i*.043)/.37);
    const scale=1+(still?0:lifted*.050+(state===3?.11:.017)*progress+into*.027);
    const slip=still?0:((state===3?.89:state===4?.08:0)*progress*progress+.38*into);
    const off=still?0:-lifted*.0235-.016*into-.04*progress;
    const activeAngle=still ? Math.PI*(f>.5?1:0) : Math.PI*f+lifted*.18+progress*.2;
    return {state,visible:state<5, tex:s[a+5]|0, angle:activeAngle, flame:pulse*.50+late*.82+flash*.87,
       lifted, scale, slip, off, pulse, flash, cook:warm, charred:cooked, fade:(1-ease((progress-.24)/.68))*(1-.87*into)};
}

const atlasKey=dish=>dish?['skewersA','skewersB','skewersC'][Math.floor((dish-1)/3)]:'grill';
const foodRow=(dish,lane)=>dish?(dish-1)%3:lane;
class Hardware {
    constructor(canvas,gl,art,engine) {
        this.gl=gl;this.canvas=canvas;
        this.stage = this.program(SHADERS['stage.vert'], SHADERS['stage.frag']);
        this.grill = this.program(SHADERS['skewer.vert'], SHADERS['skewer.frag']);
        this.flat=gl.createVertexArray();
        this.hero=this.photo(art.hero);this.coals=this.photo(art.coals);this.art=art;this.engine=engine;
        this.cloud=this.noise();
        this.volumes=[];
        this.menu(0);
        gl.clearColor(.03,.025,.018,1);
    }
    // Only keep the active atlas on the GPU. Rebuild the three silhouettes during the cut.
    menu(id){
        const key=atlasKey(id);
        if(this.atlas===key)return;
        const gl=this.gl,im=this.art[key],engine=this.engine;
        this.atlas=key;
        gl.activeTexture(gl.TEXTURE0);
        if(this.food)gl.deleteTexture(this.food);
        this.food=this.photo(im);
        const sheet=document.createElement('canvas'); sheet.width=im.width;sheet.height=im.height;
        if(sheet.width!==1536||sheet.height!==1024) throw Error('Atlas size');
        const c=sheet.getContext('2d',{willReadFrequently:true});
        c.drawImage(im,0,0);
        new Uint8Array(engine.memory.buffer,engine.pixels(),sheet.width*sheet.height*4).set(c.getImageData(0,0,sheet.width,sheet.height).data);
        for(let i=0;i<3;i++) {
            const base=engine.vertices(i),n=engine.vertexCount(),nidx=engine.faceCount();
            const v=new Float32Array(engine.memory.buffer,base,8*n);
            const idx=new Uint16Array(engine.memory.buffer,engine.faces(),nidx);
            const mesh=this.volumes[i]??{vao:gl.createVertexArray(),vertices:gl.createBuffer(),faces:gl.createBuffer(),nidx};
            gl.bindVertexArray(mesh.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vertices);
            gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.faces);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
            for(const [attribute,size,offset] of [[0,3,0],[1,2,12],[2,1,20],[3,2,24]]) {
                gl.enableVertexAttribArray(attribute);
                gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,32,offset);
            }
            this.volumes[i]=mesh;
        }
        sheet.width=sheet.height=0;
        gl.bindVertexArray(null);
    }
    scene(im){
        if(im===this.bg)return;
        this.gl.deleteTexture(this.hero);this.hero=this.photo(im);this.bg=im;
    }
    program(v,f) {
        const gl=this.gl,p=gl.createProgram();
        for(const [kind,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) {
            const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
            if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
            gl.attachShader(p,shader);gl.deleteShader(shader);
        }
        gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        const u={};
        for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++) {
            const name=gl.getActiveUniform(p,i).name;
            u[name]=gl.getUniformLocation(p,name);
        }
        gl.useProgram(p);gl.uniform1i(u.image,0);gl.uniform1i(u.cloud,1);
        return {p,u};
    }
    photo(im) {
        const gl=this.gl,t=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        return t;
    }
    noise() {
        const gl=this.gl,t=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,t);
        const rand=pick(256,116353);
        const data=Uint8Array.from({length:256*256},()=>rand()|0);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,data);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        return t;
    }
    draw(layout,s,t,poster,still) {
        const gl=this.gl,b=layout.box;
        const {w,h,vertical}=layout;
        const size=[b.x/w,b.y/h,b.w/w,b.h/h];
        const lanes=[0,1,2].map(i=>drawingParams(s,i,t,still));
        gl.viewport(0,0,this.canvas.width,this.canvas.height);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.cloud);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,poster?this.hero:this.coals);
        gl.useProgram(this.stage.p);gl.bindVertexArray(this.flat);
        let u=this.stage.u;
        gl.uniform1i(u.scene,poster?0:1);gl.uniform1f(u.time,t);
        gl.uniform1f(u.motion,still?0:1);
        gl.uniform1f(u.aspect,w/h);gl.uniform4fv(u.board,size);
        gl.uniform1f(u.portrait,+vertical);gl.uniform1f(u.slow,limit(s[10]*2));
        gl.uniform1f(u.temp,(s[17]-190)/86);gl.uniform2f(u.powers,s[19],Math.min(1,s[18]*2));gl.uniform3fv(u.shadows,lanes.map(x=>x.visible?x.fade:0));
        gl.uniform3fv(u.hot,lanes.map(x=>x.visible?x.flame:0));
        gl.drawArrays(gl.TRIANGLES,0,3);
        if(poster)return;
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.useProgram(this.grill.p);u=this.grill.u;
        this.menu(s[39]);
        gl.bindTexture(gl.TEXTURE_2D,this.food);
        gl.uniform1f(u.ratio,vertical?b.h/b.w:b.w/b.h);
        gl.uniform4fv(u.board,size);gl.uniform1f(u.portrait,+vertical);
        gl.uniform1f(u.vertical,+vertical);gl.uniform1f(u.stageTime,still?0:t);
        gl.uniform1f(u.dish,s[39]);gl.uniform1f(u.seasoning,s[22]);gl.uniform1f(u.speed,limit(s[10]*1.6));
        for(let i=0;i<3;i++) {
            const l=lanes[i];
            if(!l.visible||l.fade<.018) continue;
            const obj=this.volumes[foodRow(s[39],l.tex)];
            gl.uniform1f(u.variation,s[39]?l.tex:0);
            if(l.fade<.996){
                gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
            }else gl.disable(gl.BLEND);
            gl.bindVertexArray(obj.vao);
            gl.uniform4f(u.placement,rowPos(i),l.scale,l.slip,l.off);
            gl.uniform1f(u.angle,l.angle);
            gl.uniform1f(u.cook,l.cook);gl.uniform1f(u.charred,l.charred);
            gl.uniform1f(u.flash,l.flash);gl.uniform1f(u.moment,l.pulse);
            gl.uniform1f(u.flared,l.flame);gl.uniform1f(u.fade,l.fade);
            gl.drawElements(gl.TRIANGLES,obj.nidx,gl.UNSIGNED_SHORT,0);
        }
        gl.disable(gl.BLEND);gl.bindVertexArray(null);
    }
}

class Software {
    scene(im){this.art.hero=im;}
    constructor(canvas,art) { this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.art=art;this.coalCache=document.createElement('canvas');this.coalCache.width=1024;this.coalCache.height=683;this.coalCache.getContext('2d').drawImage(art.coals,0,0,1024,683); }
    draw(layout,s,t,poster,still) {
        const {w,h,box:b,vertical}=layout;
        const c=this.c;
        c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
        c.fillStyle='#100e0b';c.fillRect(0,0,w,h);
        if(poster) {
            let cw=this.art.hero.width, ch=this.art.hero.height;
            const scale=Math.max(w/cw,h/ch);
            c.drawImage(this.art.hero,(w-cw*scale)*(vertical?.59:.44),(h-ch*scale)*.5,cw*scale,ch*scale);
            return;
        }
        c.save();
        if(vertical)c.transform(0,1,1,0,b.x,b.y); else c.translate(b.x,b.y);
        const W=vertical?b.h:b.w,H=vertical?b.w:b.h;
        c.globalAlpha=.80+.04*Math.sin(t*3.1);
        c.drawImage(this.coalCache,0,0,W,H);
        for(let i=0;i<3;i++){
            const l=drawingParams(s,i,t,still);
            if(!l.visible||l.fade<.02)continue;
            c.save();c.globalAlpha=l.fade;
            c.translate(W*(.5+l.slip),H*rowPos(i)+W*l.off);
            c.scale(l.scale,l.scale);
            const steel=c.createLinearGradient(0,-W*.007,0,W*.007);
            steel.addColorStop(0,'#493934');steel.addColorStop(.38,'#cec2b7');steel.addColorStop(.5,'#75665f');steel.addColorStop(1,'#432a24');
            c.fillStyle=steel;
            c.beginPath();
            c.moveTo(-W*.54,0);c.lineTo(-W*.507,-W*.008);c.lineTo(W*.536,-W*.008);
            c.lineTo(W*.536,W*.008);c.lineTo(-W*.507,W*.008);c.closePath();c.fill();
            for(let j=0;j<4;j++) {
                c.fillStyle=j%2?'#5d4636':'#c1a28b';
                c.beginPath();c.ellipse((.475+j*.010)*W,0,.009*W,.003*W,j%2?.81:-.81,0,TAU);c.fill();
            }
            const wood=c.createLinearGradient(0,-W*.021,0,W*.021);
            for(const [at,col] of [[0,'#36170d'],[.18,'#733819'],[.33,'#bc7242'],[.49,'#743815'],[.73,'#542009'],[1,'#1e0e08']])wood.addColorStop(at,col);
            c.fillStyle=wood;
            c.beginPath();
            c.moveTo(W*.523,-.019*W);
            c.quadraticCurveTo(W*.561,-W*.013,W*.606,-W*.020);
            c.bezierCurveTo(W*.65,-W*.028,W*.65,.026*W,W*.606,.020*W);
            c.quadraticCurveTo(W*.561,W*.013,W*.523,.019*W);c.closePath();c.fill();
            for(let j of [.525,.537,.611,.619]){
                c.fillStyle='#381708ab';c.fillRect(W*j,-W*.018,W*.003,W*.036);
            }
            const copper=c.createLinearGradient(0,-W*.014,0,W*.014);
            copper.addColorStop(0,'#906034');copper.addColorStop(.35,'#ebbf74');copper.addColorStop(1,'#593822');
            c.fillStyle=copper;c.fillRect(.509*W,-W*.014,W*.019,W*.028);
            const hh=W*.195*(1-.15*l.lifted);
            c.shadowOffsetY=W*.025;c.shadowBlur=W*.027;c.shadowColor='rgba(0,0,0,.94)';
            if(l.angle>Math.PI/2)c.scale(1,-1);
            if('filter'in c)c.filter=(s[22]===1?'hue-rotate(-11deg) saturate(1.38) ':s[22]===2?'sepia(.19) saturate(1.25) ':'')+'saturate('+(.71+l.cook*.32)+') brightness('+(1.1-l.cook*.16-l.charred*.62)+')';
            if(s[39]&&l.tex)c.scale(l.tex===1?-1:1,l.tex===2?-1:1);
            c.drawImage(this.art[atlasKey(s[39])],0,1024/3*foodRow(s[39],l.tex),1536,1024/3,-W*.437,-hh*.5,W*.874,hh);
            c.restore();
        }
        c.restore();
    }
}

function chooseRenderer(canvas,images,wasm,changed) {
    let renderer;
    const current=()=>renderer;
    const fallback=()=>{
        if(renderer instanceof Software)return;
        const copy=canvas.cloneNode(false);
        canvas.replaceWith(copy); canvas=copy;
        const lost=renderer?.gl?.getExtension('WEBGL_lose_context');
        renderer=new Software(canvas,images);if(images[zoneArt])renderer.scene(images[zoneArt]);
        lost?.loseContext();
        canvas.dataset.backend='Canvas 2D';changed(canvas);
    };
    current.useCanvas=fallback;
    try {
        const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,failIfMajorPerformanceCaveat:true,depth:true,stencil:false});
        if(!gl) { fallback();return current; }
        renderer=new Hardware(canvas,gl,images,wasm);
        canvas.dataset.backend='WebGL 2';
        canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();},{once:true});
    } catch(e) { console.warn('Graphics fallback',e); fallback(); }
    return current;
}

class Air {
    constructor(canvas,engine) {
        this.canvas=canvas;
        this.c=canvas.getContext('2d');
        this.engine=engine;
        this.values=new Float32Array(engine.memory.buffer,engine.drift(0,1,0,1),320*8);
        for(let i=0;i<134;i++) engine.drift(1/30,1.6,-.03,1);
    }
    draw(w,h,dt,t,menu,still) {
        const c=this.c;
        c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
        c.clearRect(0,0,w,h);
        if(still)return;
        this.engine.drift(dt,w/h,.045*Math.sin(t*.91)-.021,menu?1:0);
        const v=this.values,m=limit(h/768,.74,1.8);
        c.globalCompositeOperation='lighter';c.lineCap='round';
        for(let n=0;n<v.length;n+=8) {
            if(v[n+4]<=0)continue;
            const x=v[n]*w,y=v[n+1]*h;
            if(x<-20 || x>w+20 || y<-20 || y>h+20)continue;
            const f=v[n+4]/v[n+5];
            const a=v[n+7]*limit(f*3)*limit((1-f)*11)*(.82+.18*Math.sin(t*10+n*3));
            const r=m*v[n+6], trail=(v[n+5]<1.5?.027:.014)*h;
            c.globalAlpha=limit(a);c.strokeStyle=n%3?'#ff5c18':'#ffb04c';c.lineWidth=r;
            c.beginPath();c.moveTo(x,y);c.lineTo(x-v[n+2]*trail,y-v[n+3]*trail);c.stroke();
            c.globalAlpha=limit(a*.17);c.lineWidth=r*3.9;c.strokeStyle='#ff4008';c.stroke();
        }
        c.lineCap='butt';c.globalCompositeOperation='source-over';c.globalAlpha=1;
    }
}
