#include <metal_stdlib>
using namespace metal;

// The entire grill is in portrait coordinates, with the skewer axis pointing
// down the display. The C++ mesh is shared with the browser renderer.
struct Surface {
    float4 position [[position]];
    float2 uv;
};
struct Hearth {
    float4 timeHeat;    // time, normalized heat, viewport h/w, slow-mo
    float4 shadow;      // three occluders, shield
    float4 flame;       // turn / flare intensities, auto-chef
};
struct LaneUniform {
    float4 move;        // lane, scale, translation along the spit, side offset
    float4 angle;       // rotation, h/w, variation, time
    float4 color;       // amount cooked, char, flash, visibility
    float4 recipe;      // sauce, dish, hot spot, slow-mo
};
struct Cut {
    packed_float3 local;
    packed_float2 uv;
    float material;
    packed_float2 flank;
};
struct Varying {
    float4 position [[position]];
    float3 world;
    float2 uv;
    float2 flank;
    float material;
    float at;
    float underside;
};
constexpr sampler photos(coord::normalized, address::clamp_to_edge, filter::linear);
constexpr sampler repeatNoise(coord::normalized, address::repeat, filter::linear);
constant float2 places = float2(0.060, 0.805);
constant float laneSpace = 0.287;
inline float nearBand(float v, float range) {
    return 1.0 - smoothstep(0.0, range, abs(v));
}
inline float clouds(texture2d<float> grain, float2 p) {
    float2 q = p*0.126;
    float a = grain.sample(repeatNoise,q).r;
    float b = grain.sample(repeatNoise,q*2.38+0.11).r;
    float c = grain.sample(repeatNoise,q*4.82-0.42).r;
    return 0.59*a + 0.27*b + 0.14*c;
}
vertex Surface fullScreen(uint vid [[vertex_id]]) {
    float2 p = float2((vid << 1) & 2, vid & 2);
    return {float4(2*p.x-1, 1-2*p.y, 0.98, 1.0), p};
}
fragment float4 charcoal(Surface v [[stage_in]], constant Hearth &frame [[buffer(0)]],
                         texture2d<float> atlas [[texture(0)]], texture2d<float> grain [[texture(1)]]) {
    float t = frame.timeHeat.x;
    float2 p = v.uv;
    float2 g = float2((p.y-places.x)/places.y, (p.x-0.5)*0.99+0.5);
    float2 edge = min(g, 1-g);
    float2 q = float2(p.x,p.y*frame.timeHeat.z);
    float grit = grain.sample(repeatNoise,q*float2(3.5,8.3)).r;
    float3 c = float3(0.075,0.051,0.043) + (grit-0.4)*float3(0.043,0.032,0.026);
    float wave = clouds(grain,g*float2(0.91,0.61)+float2(0.028,0.10)*t);
    float3 photo = atlas.sample(photos,g).rgb;
    float active = saturate((photo.r-photo.g-0.042)*1.44);
    float pulse = sin(t*2.6+11.82*g.y+7*g.x)+0.36*sin(5.1*t-20*g.x-8*g.y);
    photo *= float3(0.835,0.797,0.76) + float3(0.18,0.081,0.044)*(wave-0.25);
    photo += active*float3(1.0,0.44,0.09)*(0.23+0.34*frame.timeHeat.y+0.128*pulse+0.44*(wave-0.48));
    float shade=0, glow=0;
    for (int i=0; i<3; ++i) {
        float h = p.x-0.5-laneSpace*float(i-1);
        shade += frame.shadow[i]*(0.57*nearBand(h-0.042,0.16)+0.19*nearBand(h-0.01,0.083));
        glow += frame.flame[i]*nearBand(h,0.207);
    }
    float inside = smoothstep(0.035,0.082,edge.x)*smoothstep(0.07,0.12,edge.y);
    photo *= 1-shade*(1-smoothstep(0.36,0.47,abs(g.x-0.51)))*(1-0.39*active);
    photo += float3(0.41,0.136,0.012)*glow*(0.49+0.68*wave)*inside;
    photo *= 1-0.20*dot(g-0.5,g-0.5);
    c = mix(c,photo,smoothstep(0.0,0.025,edge.x)*smoothstep(0.0,0.05,edge.y));
    float fog = clouds(grain,q*float2(0.57,0.32)+float2(0.012,0.076)*t+wave*0.08);
    c += float3(0.11,0.095,0.082)*smoothstep(0.60,0.92,fog)*inside;
    float2 rim = abs(g-0.5)-float2(0.452,0.439);
    float line = length(max(rim,float2(0)))+min(max(rim.x,rim.y),0.0)-0.012;
    float3 power = float3(0.09,0.34,0.92)*frame.shadow.w + float3(0.93,0.41,0.04)*frame.flame.w
                   + float3(0.19,0.68,0.85)*frame.timeHeat.w;
    c += power*(0.48*exp(-abs(line)*34)+0.45*exp(-abs(line)*163));
    return float4(c,1);
}
vertex Varying skewer(uint vid [[vertex_id]], const device Cut *vertices [[buffer(0)]],
                      constant LaneUniform &f [[buffer(1)]]) {
    Cut raw = vertices[vid];
    float3 m = raw.local;
    float a = f.angle.x, co = cos(a), si = sin(a);
    float3 v = float3(m.x,m.y*co-m.z*si,m.y*si+m.z*co);
    if (raw.material < 0.5) {
        if (f.angle.z == 1.0) v.x = 1-v.x;
        if (f.angle.z == 2.0) v.yz = -v.yz;
        v.yz *= 1+0.038*f.angle.z*sin(19*v.x+f.angle.z);
    }
    v.xy = float2(0.5,0)+(v.xy-float2(0.5,0))*f.move.y;
    float2 p = float2(0.5+(f.move.x-1)*laneSpace+(v.y+f.move.w)*places.y*f.angle.y,
                      places.x+(v.x+f.move.z)*places.y);
    return {float4(p.x*2-1,1-p.y*2,0.5-1.5*v.z,1),v,raw.uv,raw.flank,raw.material,m.x,m.z};
}
fragment float4 finishFood(Varying v [[stage_in]], constant LaneUniform &f [[buffer(0)]],
                           texture2d<float> atlas [[texture(0)]], texture2d<float> grain [[texture(1)]]) {
    float3 n = normalize(cross(dfdx(v.world),dfdy(v.world)));
    if(n.z<0) n = -n;
    float3 light = normalize(float3(-0.57,-0.32,0.73));
    float diff = saturate(dot(n,light));
    float spec = saturate(dot(n,normalize(light+float3(0.15,0,1))));
    float scatter = grain.sample(repeatNoise,v.uv*float2(4,3)).r;
    float glint = sin(v.at*24+f.angle.w*2.5);
    float3 rgb;
    if (v.material < 0.5) {
        float4 face = atlas.sample(photos,v.uv);
        float4 side = atlas.sample(photos,float2(v.uv.x,v.flank.x));
        float blend = smoothstep(0.56,0.922,v.flank.y)*smoothstep(0.08,0.78,abs(sin(f.angle.x)));
        float4 pic = mix(face,side,blend);
        if(pic.a<0.38) discard_fragment();
        pic.rgb /= pic.a;
        float l = dot(pic.rgb,float3(0.299,0.585,0.116));
        float white = 1-smoothstep(0.054,0.27,pic.r-pic.b);
        float3 marinade = float3(l*1.20+0.096,l*0.727+0.049,l*0.594+0.059);
        float3 brown = pic.rgb*float3(1.02,0.918,0.889);
        float3 pink = mix(marinade,pic.rgb,0.27+white*0.64);
        float cooked = saturate(f.color.x*1.13+0.065*(scatter-0.5));
        if (f.recipe.y>0.5) {
            pink = mix(float3(l),pic.rgb,0.88)*float3(1.09,1.045,1.0)+0.03;
            brown = pic.rgb*float3(1.035,0.957,0.895);
        }
        rgb = mix(pink,brown,cooked);
        if(f.recipe.x>1.5) rgb *= mix(float3(1.13,1.05,0.72),float3(1),white*0.86);
        else if(f.recipe.x>0.5) rgb *= mix(float3(1.073,0.823,0.907),float3(1),white*0.72);
        float bark=smoothstep(0.48,0.95,cooked)*(1-smoothstep(0.14,0.49,l));
        rgb *= 1-bark*0.36;
        float burned = smoothstep(0.07,0.99,f.color.y+scatter*0.17);
        rgb = mix(rgb,float3(0.024,0.015,0.013)+rgb*float3(0.19,0.14,0.13),burned);
        float wet = smoothstep(0.395,0.80,l)*(0.55+0.43*scatter);
        float edge = 1-saturate(n.z);
        rgb *= 0.766+0.273*diff+0.028*glint;
        rgb += float3(1,0.89,0.68)*(pow(spec,20.0f)*0.118*scatter+0.144*wet*(0.77+0.23*glint))*(1-burned*0.7);
        rgb += float3(1,0.282,0.042)*(edge*edge*0.18+saturate(n.y*0.84+0.079)*0.123)*(0.78+0.21*glint+f.recipe.z);
        rgb += float3(0.068,0.025,0.01)*smoothstep(-0.015,0.015,-v.underside)*cooked;
        rgb += float3(1,0.53,0.15)*(0.058*f.recipe.z+0.112*f.color.z)*(0.47+scatter);
    } else {
        float band=saturate(n.y*0.5+0.5);
        float3 steel=mix(float3(0.16,0.122,0.107),float3(0.92,0.85,0.74),
                         0.14+0.77*pow(abs(sin(band*8+0.29)),3.0f)+0.07*scatter);
        steel += float3(0.17,0.23,0.29)*diff+float3(0.34,0.115,0.014)*saturate(n.y)*(0.61+0.3*glint);
        float across=saturate(v.world.y*54+0.5);
        float shine=0.54+0.24*cos(32*v.at+0.4)+0.095*scatter;
        float spine=smoothstep(0.40,0.47,across)*(1-smoothstep(0.485,0.57,across));
        float3 reflection=mix(float3(0.192,0.16,0.161),float3(0.62,0.65,0.68),0.24+0.69*abs(0.48-across)*1.86);
        reflection += float3(0.44,0.37,0.28)*spine+float3(0.34,0.101,0.021)*smoothstep(0.55,0.87,across);
        reflection += float3(0.14,0.135,0.128)*(1-smoothstep(0.08,0.21,across));
        rgb = mix(steel*(0.42+0.48*shine),reflection*(0.68+0.68*shine),0.86);
        if(v.at>0.939) rgb=steel*(0.48+0.32*shine)+float3(0.052,0.033,0.015);
        if(v.material >= 1.5 && v.material<2.5) rgb=steel*float3(0.98,0.641,0.32);
        if(v.material>=2.5) {
            float wood=grain.sample(repeatNoise,v.uv*float2(1.16,0.25)).r;
            rgb=mix(float3(0.128,0.049,0.021),float3(0.382,0.154,0.061),wood)*(0.38+diff);
            rgb+=float3(0.445,0.286,0.15)*pow(spec,19.0f)*(0.4+scatter);
        }
        rgb+=float3(0.85,0.88,0.89)*pow(spec,65.0f)*0.29;
    }
    return float4(mix(rgb,rgb*float3(0.91,0.981,1.04),f.recipe.w),f.color.w);
}
struct Glimmer {
    float4 position [[position]];
    float size [[point_size]];
    float alpha;
};
vertex Glimmer ember(uint vid [[vertex_id]], const device float4 *particles [[buffer(0)]]) {
    float4 xy = particles[2*vid], heat = particles[2*vid+1];
    float visibility = saturate(heat.x/max(0.01f,heat.y));
    return {float4(xy.x*2-1,1-xy.y*2,0,1),max(1.0f,heat.z*6),heat.w*visibility};
}
fragment float4 afterglow(Glimmer v [[stage_in]], float2 xy [[point_coord]]) {
    float r = length((xy-0.5)*float2(2.6,1.9));
    float bright = nearBand(r,0.85);
    return float4(1,0.23+0.58*bright,0.023,bright*v.alpha);
}
