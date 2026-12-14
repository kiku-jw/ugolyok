#include "bridge.hpp"

// Build a true rotating volume directly from a photographed silhouette.
// The skewer axis is local X. Two orthogonal projections share the same meat and onion boundaries.
// Subtle changes in the third radius preserve the uneven profile on edge.
namespace geo {
constexpr float pi=3.14159265358979f;
constexpr int width=1536, height=1024, segments=288, rings=40;
// Keep the shared buffers trivially initialized. The freestanding module has
// no startup function and a constructor must never clear data between exports.
struct Vertex { float x,y,z,u,v,kind,across,edge; };
static_assert(sizeof(Vertex)==8*sizeof(float));
struct Section { float mid, radius; };
alignas(16) unsigned char pixels[width*height*4];
alignas(16) Vertex vertices[20000];
alignas(16) unsigned short faces[120000];
int count, emitted;
float sine(float a) {
    while(a>pi) a-=2*pi;
    while(a<-pi) a+=2*pi;
    if(a>pi*.5f) a=pi-a;
    if(a<-pi*.5f) a=-pi-a;
    const float t=a*a;
    return a*(1+t*(-.166666662f+t*(.008333311f+t*(-.000198409f+t*.0000027526f))));
}
float cosine(float a) {return sine(a+pi*.5f);}
float squircle(float v) {
    float f=v<0?-v:v;
    return (v<0?-1.f:1.f)*__builtin_sqrtf(f*__builtin_sqrtf(f));
}
void quad(int a, int b, int c, int d) {
    faces[emitted++]=a;faces[emitted++]=b;faces[emitted++]=d;
    faces[emitted++]=b;faces[emitted++]=c;faces[emitted++]=d;
}
void ring(int j, Vertex vertex, int n=rings) {
    int k=count;
    vertices[count++]=vertex;
    if(j>=n && j%n!=0) quad(k-n-1,k-n,k,k-1);
}
int opacity(int x,int y) {return pixels[4*(x+y*width)+3];}

void cutout(int row) {
    Section profile[segments+1];
    constexpr int top[3]={15,350,682};
    constexpr int bottom[3]={335,666,1015};
    constexpr float axis[3]={171,513,854};
    const int lo=top[row], hi=bottom[row];
    constexpr float start=.036f, range=.925f;
    constexpr float extent=.878f, unit=extent/width;
    for(int i=0;i<=segments;i++) {
        float u=start+range*i/segments;
        int x=int(u*width);
        int first=lo,last=hi;
        while(first<hi && (opacity(x,first)<140 || opacity(x,first+1)<145)) ++first;
        while(last>lo && (opacity(x,last)<140 || opacity(x,last-1)<145)) --last;
        if(last-first<3) {first=int(axis[row])-8;last=int(axis[row])+8;}
        profile[i]={.5f*(first+last),.5f*(last-first)};
    }
    for(int i=0;i<=segments;i++) {
        float u=start+range*i/segments;
        float x=.50f+(u-.5f)*extent;
        auto section=profile[i];
        auto prev=profile[i==0?i:i-1], next=profile[i==segments?i:i+1];
        const float h=(section.radius*4+prev.radius+next.radius)/6.f;
        const float offset=(section.mid*4+prev.mid+next.mid)/6.f-axis[row];
        const float thick=(.90f+.081f*sine(26.f*x+row)+.053f*cosine(41.f*x-row));
        for(int j=0;j<rings;j++) {
            const float a=2*pi*j/rings, sn=squircle(sine(a)), cs=squircle(cosine(a));
            const float surface=.016f*cosine(6*a+39*x)*sine(3*a+17*x)+.014f*cosine(a+83*x);
            float y=offset+h*sn;
            float z=h*thick*cs*(1+surface);
            float v=(section.mid+sn*(section.radius-1.45f))/height;
            // U and V use texel centers so metal and fat keep their clean edges.
            // Near the silhouette, the face projection collapses to a single
            // texel. Reproject across depth on both flanks of the same chunk.
            const float across=(section.mid+(sn>0 ? -cs : cs)*.90f*(section.radius-1.8f))/height;
            ring(i*rings+j,{x,y*unit,z*unit,u,v,0,across,sn<0 ? -sn : sn});
        }
        int k=count-1;
        if(i) quad(k-rings,k-2*rings+1,k-rings+1,k);
    }
}
// Polished flat steel, a short twisted shank, brass collar and turned hardwood.
void steel() {
    constexpr int sides=16;
    for(int i=0;i<=140;++i) {
        const float x=-.044f+1.10f*i/140;
        float twist=x<.933f?0.f:(x-.933f)*pi*21;
        float taper=x<-.011f?(x+.0443f)/.0333f:1.f;
        for(int j=0;j<sides;j++) {
            float t=2*pi*j/sides;
            float y=squircle(squircle(sine(t)))*.0086f*taper;
            float z=squircle(squircle(cosine(t)))*.0025f;
            float yy=y*cosine(twist)+z*sine(twist);
            float zz=z*cosine(twist)-y*sine(twist);
            ring(i*sides+j,{x,yy,zz,x,t,1,0,0},sides);
        }
        int k=count-1;if(i) quad(k-sides,k-2*sides+1,k-sides+1,k);
    }
    struct Grip { float x,r,kind; };
    constexpr Grip handle[]={
       {1.015f,0,2},{1.015f,.011f,2},{1.018f,.0136f,2},{1.030f,.0136f,2},
       {1.031f,.012f,2},{1.033f,.0148f,2},{1.036f,.0148f,2},{1.0362f,.0148f,3},
       {1.038f,.019f,3},{1.041f,.0214f,3},{1.046f,.0217f,3},{1.048f,.0184f,3},
       {1.050f,.0204f,3},{1.060f,.0183f,3},{1.075f,.0175f,3},{1.112f,.0214f,3},
       {1.119f,.0214f,3},{1.121f,.0188f,3},{1.123f,.0216f,3},{1.127f,.0216f,3},
       {1.134f,.0194f,3},{1.138f,.0157f,3},{1.140f,.0110f,3},{1.141f,.004f,3},
       {1.141f,0,3}};
    int i=0;
    for(auto &p:handle) {
        for(int j=0;j<rings;j++) {
            const float t=2*pi*j/rings;
            ring(i*rings+j,{p.x,p.r*sine(t),p.r*cosine(t),p.x,t,p.kind,0,0});
        }
        int k=count-1;if(i) quad(k-rings,k-2*rings+1,k-rings+1,k);
        ++i;
    }
}
} // namespace geo

API(pixels) unsigned char* pixelsAddress() { return geo::pixels; }
API(vertices) float* buildVolume(int row) {
    using namespace geo;
    if(row<0 || row>2) return nullptr;
    count=emitted=0;
    cutout(row);
    steel();
    return &vertices[0].x;
}
API(faces) unsigned short* facesPtr() {return geo::faces;}
API(vertexCount) int verticesCount() {return geo::count;}
API(faceCount) int indicesCount() {return geo::emitted;}
