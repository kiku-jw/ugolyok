#version 300 es
precision highp float;
out vec2 view;
void main(){
    vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    view=vec2(p.x,1.-p.y);
    gl_Position=vec4(p*2.-1.,0.,1.);
}
