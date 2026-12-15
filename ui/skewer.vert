#version 300 es
precision highp float;
layout(location=0) in vec3 local;
layout(location=1) in vec2 tc;
layout(location=2) in float kind;
layout(location=3) in vec2 flank;
uniform vec4 board;
uniform float portrait;
uniform float ratio;
uniform float angle;
uniform float variation;
uniform vec4 placement;
out vec3 surface;
out vec2 uv;
out float material;
out float side;
out float place;
out vec2 edge;
void main(){
    float c=cos(angle),s=sin(angle);
    vec3 v=vec3(local.x,local.y*c-local.z*s,local.y*s+local.z*c);
    if(kind<.5){
        if(variation==1.)v.x=1.-v.x;
        if(variation==2.)v.yz=-v.yz;
        v.yz*=1.+.038*variation*sin(19.*v.x+variation);
    }
    v.xy=vec2(.5,0.)+(v.xy-vec2(.5,0.))*placement.y;
    surface=v;
    vec2 p=vec2(v.x+placement.z,placement.x+(v.y+placement.w)*ratio);
    vec2 screen=board.xy+mix(p,p.yx,portrait)*board.zw;
    gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,-.72*v.z,1.);
    uv=tc; material=kind; side=local.z; place=local.x; edge=flank;
}
