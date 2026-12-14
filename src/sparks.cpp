#include "bridge.hpp"

// Spark trajectories are in viewport-height lengths per second and integrate
// gravity, buoyancy and a changing horizontal updraft with linear drag.
namespace sparks {
struct Spark {float x,y,dx,dy,life,span,size,glow;};
constexpr int limit=320;
Spark live[limit]{};
unsigned seed=160317403u;
unsigned cursor=0;
float budget=0;
float rng() {
    seed^=seed<<13; seed^=seed>>17; seed^=seed<<5;
    return (seed>>9) * (1.f/8388608.f);
}
void make(float x,float y,float force) {
    auto &p=live[cursor++%limit];
    float spread=(rng()-.5f);
    p.x=x; p.y=y; p.dx=spread*(.12f+force*.64f); p.dy=-(.035f+rng()*.15f+force*(.18f+.42f*rng()));
    p.span=force>0.f?.26f+.82f*rng():1.6f+rng()*3.9f;
    p.life=p.span; p.size=.58f+1.65f*rng()*rng(); p.glow=.27f+.67f*rng();
}
}
API(burst) void sparksBurst(float x,float y,int n,float force) {
    using namespace sparks;
    for(int j=0;j<n && j<limit;j++)
        make(x+(rng()-.5f)*.116f,y+(rng()-.5f)*.055f,force);
}
API(drift) sparks::Spark* sparksStep(float dt,float aspect,float wind,int menu) {
    using namespace sparks;
    budget+=dt*(menu?22.f:14.f);
    while(budget>=1) {
        budget-=1;
        make(menu?.12f+.93f*rng():.05f+.84f*rng(),menu?.68f+.4f*rng():.36f+.53f*rng(),0);
    }
    for(auto &p:live) {
        if(p.life<=0) continue;
        p.life-=dt;
        float fast=p.span<1.5f?1:0;
        p.dx+=(wind-.7f*p.dx+.39f*(rng()-.5f))*dt;
        p.dy+=(fast*.36f-.066f-.51f*p.dy)*dt;
        p.x+=dt*p.dx/aspect; p.y+=dt*p.dy;
    }
    return live;
}
