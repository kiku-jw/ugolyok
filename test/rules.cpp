#include <cassert>
#include <cstdio>
#include "../src/fire.cpp"
using namespace fire;

static void runFor(float seconds) {
    for (int i=0; i<int(seconds*120); i++) advanceTime(1./120.);
}
static void roundTrip(int num, bool guide, bool endless) {
    startGame(733u+num,guide,endless);
    int n=0;
    while(g.phase!=Results && n++<120*120) {
        advanceTime(1./120.);
        if (g.phase==Grill) for (int i=0;i<3;i++) {
            auto &s=g.spits[i];
            if ((s.state==First || s.state==Second) && s.time>=s.target && (!g.held || !i)) {
                int grade=touchSpit(i);
                assert(grade==3);
                assert(touchSpit(i)==0);
            }
        }
        if (endless && g.round>=5) break;
    }
    if (!endless) {
        assert(g.phase==Results && g.plated==9 && g.spoiled==0 && g.round==3);
        assert(g.accurate==18 && g.score==4275 && g.longest==18);
    } else assert(g.round==5 && g.plated==12 && g.longest==24 && !g.spoiled);
}
int main() {
    for (int i=0;i<100;i++) roundTrip(i, i&1, i%4==1);
    startGame(2813,1,0);
    assert(!touchSpit(-1)&&!touchSpit(3)&&!slowHeat());
    runFor(8);
    assert(g.held && g.coach==1 && !g.spoiled);
    float second=g.spits[1].time;
    runFor(10);
    assert(g.spits[1].time==second && !touchSpit(1));
    assert(touchSpit(0)==3 && !g.held && g.coach==2);
    runFor(12);
    assert(g.held && g.spits[0].state==Second);
    assert(touchSpit(0)==3 && !g.held && !g.coach);
    startGame(912,0,0);runFor(1.8);
    assert(touchSpit(0)==-1 && touchSpit(0)==0);
    assert(slowHeat() && !slowHeat());
    auto &s=g.spits[0];
    float t=s.time;
    runFor(1);assert(absf((s.time-t)/s.rate-.34f)<.001);
    runFor(65);assert(g.phase==Results && g.spoiled==9 && !g.plated && !g.score);
    startGame(4313,0,1);runFor(12);
    assert(g.phase==Results && g.spoiled==1 && g.round==1);
    startGame(2,0,0);runFor(2);
    for(int lane=0;lane<3;lane++) {
        auto &item=g.spits[lane];
        item.time=item.target+item.half*(lane==0?1.5f:lane==1?.8f:0);
        assert(touchSpit(lane)==lane+1);
    }
    assert(snapshotGame()[2]==300 && g.chain==2);
    puts("100 deterministic shifts passed, with tutorial, boundaries, slowdown, burns and endless mode.");
}
