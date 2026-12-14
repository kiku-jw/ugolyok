#version 300 es
precision highp float;
in vec2 view;
out vec4 color;
uniform sampler2D image;
uniform sampler2D cloud;
uniform float time;
uniform vec4 board;
uniform float portrait;
uniform vec3 shadows;
uniform vec3 hot;
uniform float slow;
uniform float temp;
uniform vec2 powers;
uniform float aspect;
uniform int scene;
uniform float motion;
float saturate(float n){return clamp(n,0.,1.);}
float noise(vec2 p){return texture(cloud,p).r;}
float mist(vec2 p){
    vec2 q=p*.073;
    float a=noise(q);
    q=mat2(1.63,1.3,-1.3,1.63)*q; a+=.46*noise(q);
    q=mat2(1.63,1.3,-1.3,1.63)*q; a+=.225*noise(q);
    return a*.583;
}
float lit(float d, float r){return 1.-smoothstep(0.,r,abs(d));}
void main(){
    vec2 centered=(view-.5)*vec2(aspect,1.);
    float t=time*motion;
    if(scene==0){
        vec2 scale=vec2(min(1.,aspect/1.777),min(1.,1.777/aspect));
        vec2 anchor=vec2(mix(.59,.445,smoothstep(.47,1.45,aspect)),.50);
        vec2 coord=(view-.5)*scale*(.992-.004*sin(t*.51))+.5+(anchor-.5)*(1.-scale);
        vec3 pic=texture(image,coord).rgb;
        float spark=clamp((pic.r-pic.g)*1.27,0.,1.)*smoothstep(.6,1.,view.y);
        pic+=vec3(1.,.35,.06)*spark*(.042*sin(13.*coord.x+3.2*t)+.027*sin(23.*coord.y-5.*t));
        float air=mist(centered*vec2(.54,.37)+vec2(-.014*t,.070*t));
        pic+=vec3(.12,.108,.104)*.13*smoothstep(.35,.71,air);
        float shade=1.-.33*(1.-smoothstep(.03,.54,view.x));
        if(aspect<.89) shade*=.99-.20*smoothstep(.59,.90,view.y);
        color=vec4(pic*shade,1.);
        return;
    }
    vec2 b=(view-board.xy)/board.zw;
    vec2 g=mix(b,b.yx,portrait);
    float roll=1.-saturate(length(centered)*.63);
    vec2 q=vec2(view.x*aspect,view.y);
    float grit=noise(q*vec2(18.1,25.8));
    float stone=noise(q*vec2(2.8,1.8))+.33*noise(q*.4)+.52*grit;
    vec3 bg=vec3(.041,.039,.038)+vec3(.033,.027,.023)*(stone-.31);
    float dist=length(max(vec2(0.),abs(g-.5)-vec2(.418,.398)));
    bg+=vec3(.093,.029,.007)*exp(-4.8*dist);
    bg*=.57+.5*roll;
    vec3 c=bg;
    if(all(greaterThanEqual(g,vec2(0.))) && all(lessThanEqual(g,vec2(1.)))) {
        vec2 uv=g;
        float inside=smoothstep(.048,.088,g.x)*(1.-smoothstep(.91,.95,g.x))*smoothstep(.074,.11,g.y)*(1.-smoothstep(.89,.925,g.y));
        float wave=mist(g*vec2(.93,.47)+vec2(.043*t,.156*t));
        vec3 photo=texture(image,uv).rgb;
        float coals=clamp((photo.r-photo.g-.035)*1.32,0.,1.);
        float pulse=sin(t*2.6+11.82*g.y+7.*g.x)+.36*sin(5.1*t-20.*g.x-8.*g.y);
        photo*=vec3(.79,.755,.715)+vec3(.175,.079,.04)*(wave-.25);
        photo+=coals*vec3(1.,.44,.09)*(.23+.32*temp+.135*pulse+.40*(wave-.48));
        float shade=0.,amber=0.;
        for(int i=0;i<3;i++) {
            float h=g.y-.219-.281*float(i);
            shade+=shadows[i]*(.57*lit(h-.048,.166)+.2*lit(h-.016,.092));
            amber+=hot[i]*lit(h,.226);
        }
        float dc=abs(g.x-.51);
        photo*=1.-shade*(1.-smoothstep(.37,.46,dc))*(1.-.39*coals);
        photo+=vec3(.37,.113,.009)*amber*(.45+.72*wave)*inside;
        photo=mix(photo,photo*vec3(.8,.91,1.03),.5*slow);
        photo*=1.-.10*dot((g-.5)*1.42,(g-.5)*1.42);
        float edge=smoothstep(0.,.015,min(g.x,1.-g.x))*smoothstep(0.,.036,min(g.y,1.-g.y));
        c=mix(bg,photo,edge);
    }
    // Cooler smoke is most visible where it crosses the dark outside rim.
    float smoke=mist(q*vec2(.63,.41)+vec2(.064*t,.109*t));
    float curls=mist(q*vec2(.32,.22)+vec2(.008*t,.062*t)+.097*smoke);
    float veil=smoothstep(.54,.95,.21*smoke+.79*curls)*exp(-4.75*dist);
    c=mix(c,vec3(.55,.529,.50),veil*.172);
    c+=vec3(.11,.245,.33)*slow*pow(saturate(length(centered)*1.1),3.);
    // Power-ups change the light at the steel edge without hiding a timing marker.
    if(powers.x+powers.y+slow>0.){
        vec2 rail=abs(g-.5)-vec2(.437,.412);
        float sdf=length(max(rail,vec2(0)))+min(max(rail.x,rail.y),0.)-.021;
        float focus=exp(-abs(sdf)*38.)*.85+exp(-abs(sdf)*196.)*.92;
        float pulse=.84+.16*sin(4.2*t+3.*g.y);
        vec3 energy=vec3(.09,.31,.76)*powers.x+vec3(.95,.46,.04)*powers.y+vec3(.18,.64,.81)*slow;
        c+=focus*energy*(.18+.26*pulse);
        float z=mist(q*vec2(.96,.83)+vec2(t*.06,.04));
        c+=energy*smoothstep(.44,.81,z)*smoothstep(.19,.99,length(centered))*.21;
    }
    color=vec4(c,1.);
}
