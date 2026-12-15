#version 300 es
precision highp float;
in vec3 surface;
in vec2 uv;
in float material;
in float side;
in float place;
in vec2 edge;
out vec4 color;
uniform sampler2D image;
uniform sampler2D cloud;
uniform float angle;
uniform float seasoning;
uniform float dish;
uniform float cook;
uniform float charred;
uniform float flash;
uniform float moment;
uniform float fade;
uniform float stageTime;
uniform float flared;
uniform float speed;
uniform float vertical;
float sat(float x){return clamp(x,0.,1.);}
void main(){
    vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
    if(n.z<0.) n=-n;
    vec3 key=normalize(vec3(-.32,-.57,.73));
    vec3 light=normalize(mix(key,key.yxz,vertical));
    float diff=sat(dot(n,light));
    vec3 halfVec=normalize(light+vec3(.15,.0,1.));
    float spec=sat(dot(n,halfVec));
    float scatter=texture(cloud,uv*vec2(8.,5.)).r;
    float glint=sin(place*24.+stageTime*2.5);
    vec3 c;
    if(material<.5){
        vec4 face=texture(image,uv);
        vec4 flank=texture(image,vec2(uv.x,edge.x));
        float mixSide=smoothstep(.56,.922,edge.y)*smoothstep(.08,.78,abs(sin(angle)));
        vec4 pic=mix(face,flank,mixSide);
        if(pic.a<.38)discard;
        float l=dot(pic.rgb,vec3(.299,.585,.116));
        float white=1.-smoothstep(.054,.27,pic.r-pic.b);
        // Light from below remains warm even before the first turn.
        vec3 marinade=vec3(l*1.20+.096,l*.727+.049,l*.594+.059);
        vec3 brown=pic.rgb*vec3(1.02,.918,.889);
        vec3 pink=mix(marinade,pic.rgb,.27+white*.64);
        float cooked=sat(cook*1.13+.065*(scatter-.5));
        if(dish>.5){
            // Keep the fresh greens, pink fish and citrus distinct through the whole turn.
            pink=mix(vec3(l),pic.rgb,.88)*vec3(1.09,1.045,1.)+.03;
            brown=pic.rgb*vec3(1.035,.957,.895);
        }
        c=mix(pink,brown,cooked);
        if(seasoning>1.5)c*=mix(vec3(1.13,1.05,.72),vec3(1.),white*.86);
        else if(seasoning>.5)c*=mix(vec3(1.073,.823,.907),vec3(1.),white*.72);
        float bark=smoothstep(.48,.95,cooked)*(1.-smoothstep(.14,.49,l));
        c*=1.-bark*.36;
        float burned=smoothstep(.07,.99,charred+scatter*.17);
        c=mix(c,vec3(.024,.015,.013)+c*vec3(.19,.14,.13),burned);
        float wet=smoothstep(.395,.80,l)*(.55+.43*scatter);
        float edge=1.-sat(n.z);
        c*=.766+.273*diff+.028*glint;
        c+=vec3(1.,.89,.68)*(pow(spec,20.)*.118*scatter+.144*wet*(.77+.23*glint))*(1.-burned*.7);
        c+=vec3(1.,.282,.042)*(edge*edge*.18+sat(n.y*.84+.079)*.123)*(.78+.21*glint+flared);
        c+=vec3(.068,.025,.01)*smoothstep(-.015,.015,-side)*cooked;
        c+=vec3(1.,.53,.15)*(.052*moment+.112*flash)*(.47+scatter);
    }else{
        float band=sat(n.y*.5+.5);
        vec3 steel=mix(vec3(.16,.122,.107),vec3(.92,.85,.74),.14+.77*pow(abs(sin(band*8.+.29)),3.)+.07*scatter);
        steel+=vec3(.17,.23,.29)*diff+vec3(.34,.115,.014)*sat(n.y)*(.61+.3*glint);
        float across=sat(surface.y*54.+.50);
        float shine=.54+.24*cos(32.*place+.4)+.095*scatter;
        float spine=smoothstep(.40,.47,across)*(1.-smoothstep(.485,.57,across));
        vec3 reflection=mix(vec3(.192,.16,.161),vec3(.62,.65,.68),
                            .24+.69*abs(.48-across)*1.86);
        reflection+=vec3(.44,.37,.28)*spine+vec3(.34,.101,.021)*smoothstep(.55,.87,across);
        reflection+=vec3(.14,.135,.128)*(1.-smoothstep(.08,.21,across));
        c=mix(steel*(.42+.48*shine),reflection*(.68+.68*shine),.86);
        c+=vec3(.12,.06,.035)*pow(abs(n.y),6.);
        if(place>.939)c=steel*(.48+.32*shine)+vec3(.052,.033,.015);
        if(material>=1.5 && material<2.5) c=steel*vec3(.98,.641,.32);
        if(material>=2.5) {
            float wood=texture(cloud,uv*vec2(1.16,.25)).r;
            c=mix(vec3(.128,.049,.021),vec3(.382,.154,.061),wood)*(.38+diff);
            c+=vec3(.445,.286,.15)*pow(spec,19.)*(.4+scatter);
        }
        c+=vec3(.85,.88,.89)*pow(spec,65.)*.29;
    }
    c=mix(c,c*vec3(.91,.981,1.04),speed);
    color=vec4(c,fade);
}
