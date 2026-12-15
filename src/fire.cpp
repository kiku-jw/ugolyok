// Gameplay is authoritative here. No network, platform timers, or heap allocation.
#include "bridge.hpp"

namespace fire {
constexpr int lanes = 3;
constexpr float tick = 1.f / 120.f, turnSeconds = .43f, exitSeconds = .72f;
enum Phase { Home, Cinematic, Grill, Results };
enum Action { First, Turning, Second, Serving, Burning, Served, Missed };
enum Signal { Cut = 1, Flip, Plate, Burn, Early, Focus, Ready, End, InZone, Hurry, Rescued, Chef, Blast };

float clamp(float n, float a = 0, float b = 1) { return n < a ? a : (n > b ? b : n); }
float absf(float x) { return x < 0 ? -x : x; }
float ease(float x) { x=clamp(x); return x*x*(3-2*x); }
int smaller(int a, int b) { return a < b ? a : b; }
struct Skewer {
    int state, row, firstGrade;
    float time, target, half, rate, elapsed, debounce, prevHeat, shift;
    float goalTime[2], centers[2];
    bool inZone, hurry;
};
// Time is measured relative to the classic skewer. A smaller factor cooks faster.
struct Cooking { float first, second, width, flare; };
constexpr Cooking dishes[]={
    {1.f,1.f,1.f,1.f},       // classic
    {1.12f,1.12f,1.1f,1.f},  // lemon chicken
    {1/1.12f,1/1.12f,1,1},   // chili beef
    {1,1,1,.18f},             // vegetables
    {1,1.22f,1,1},            // lamb
    {1,.77f,1,1},             // teriyaki
    {1,1,.86f,1},             // salmon
    {1,1,1,1.8f},             // duck
    {1/1.22f,1/1.22f,1,1},   // prawns
    {1,1,.8f,1}               // steak
};
struct Course { int plated, accurate, hot; };
struct State {
    unsigned menu;
    int dish;
    Course stats[3];
    Skewer spits[lanes];
    int phase, round, score, chain, longest, plated, accurate, spoiled, coach, mode;
    unsigned seed;
    bool held, available, lost;
    float phaseClock, cool, settle, gameClock;
    int stop, batches, recipe, upgrades, onFire, visitMark, specials;
    float temp, autoChef, airLock;
    bool shield, campaign;
};
State g{};
unsigned queue[64]{};
unsigned writePos=0, readPos=0;
double remainder=0;

void send(int event, int id=0, int grade=0, int gain=0) {
    if (writePos-readPos >= 64) ++readPos;
    queue[writePos++ & 63u]=(unsigned)event | ((unsigned)id << 8) |
                            ((unsigned)grade << 12) | ((unsigned)gain << 16);
}
float random01() {
    auto r=g.seed;
    r^=r<<13; r^=r>>17; r^=r<<5;
    g.seed=r;
    return float(r>>8)*(1.f/16777216.f);
}
void side(Skewer &s, int n) {
    s.state=n ? Second : First;
    s.time=s.elapsed=0;
    s.target=s.centers[n];
    s.rate=s.target/s.goalTime[n];
    s.inZone=s.hurry=false;
}
void loadRound() {
    ++g.round;
    unsigned id=(g.menu>>(((g.round-1)%3)*4))&15u;
    g.dish=id<sizeof(dishes)/sizeof(dishes[0])?int(id):0;
    const auto &food=dishes[g.dish];
    g.phase=Cinematic;
    g.phaseClock=0;
    g.available=true;
    g.held=false;
    g.settle=-1.f;
    g.cool=0;
    g.temp=192.f;
    g.autoChef=0;
    g.airLock=0;
    const int level=smaller(g.round-1, 7);
    const float speed=1.f/(1.f+.132f*level+.040f*g.stop);
    const float width=clamp(.143f-level*.018f-g.stop*.0046f,.069f,.143f)
        *(1.f+((g.upgrades&1)?.13f:0.f)+(g.recipe==2?.28f:0.f));
    const int permutation[6][3]={{0,1,2},{1,2,0},{2,0,1},{2,1,0},{0,2,1},{1,0,2}};
    const int order=g.round==1 ? 0 : int(random01()*6);
    for (int i=0;i<lanes;i++) {
        Skewer &s=g.spits[i];
        int j=permutation[order][i];
        s.row=(i+g.round-1)%3;
        s.firstGrade=0;
        s.debounce=s.prevHeat=0;
        s.shift=random01()-.5f;
        s.goalTime[0]=(3.08f+1.47f*j+.21f*random01())*speed;
        s.goalTime[1]=(3.75f+.46f*j+.52f*random01())*speed;
        s.centers[0]=.635f+.122f*random01();
        s.centers[1]=.636f+.125f*random01();
        s.goalTime[0]*=food.first;
        s.goalTime[1]*=food.second;
        s.half=width*food.width;
        side(s,0);
    }
    send(Cut,(g.round-1)%3);
}
void finish() {
    g.phase=Results;
    g.phaseClock=0;
    g.held=false;
    g.cool=0;
    send(End);
}
int turn(int index);
bool special(int i){return g.visitMark && (g.visitMark+g.round-2)%3==i;}
bool inBand() { return g.temp>=165.f && g.temp<=215.f; }
static bool canAct() {
    if (g.phase!=Grill || g.held || g.lost || g.settle>=0.f) return false;
    for (auto &s:g.spits)
        if (s.state==First || s.state==Turning || s.state==Second) return true;
    return false;
}
void advance() {
    g.phaseClock+=tick;
    if (g.phase==Cinematic) {
        const float cutLength=g.round==1 ? 1.03f : 1.58f;
        if (g.phaseClock>=cutLength) {
            g.phase=Grill;
            g.phaseClock=0;
            send(Ready);
        }
        return;
    }
    if (g.phase!=Grill || g.held) return;
    if (g.phaseClock<.27f) return;
    g.gameClock+=tick;
    const float elapsed=tick*(g.cool>0 ? (g.campaign?.30f:.34f) : 1.f);
    if(g.campaign) {
        // Hot fat feeds the fire on each flip. Wind at the pier arrives in gusts.
        const int town=g.stop/4;
        const float wind=town==1 && int(g.phaseClock*1.5f)%7==0 ? 15.f : 0.f;
        const float cooling=(town==0?2.9f:town==1?4.9f:6.9f)*((g.upgrades&2)?.53f:1.f);
        g.temp=clamp(g.temp+(wind-cooling)*elapsed,100.f,286.f);
    }
    const float dt=elapsed*clamp(.98f+(g.temp-188.f)*.005f,.56f,1.53f);
    g.airLock=clamp(g.airLock-tick);
    g.autoChef=clamp(g.autoChef-tick,0,6);
    g.cool=clamp(g.cool-tick,0,6);
    bool settled=true;
    for (int i=0;i<lanes;i++) {
        Skewer &s=g.spits[i];
        s.debounce=clamp(s.debounce-tick);
        if (s.state>=Served) continue;
        settled=false;
        s.elapsed+=tick;
        if (s.state==Turning) {
            if (s.elapsed>=turnSeconds) side(s,1);
            continue;
        }
        if (s.state==Serving || s.state==Burning) {
            if (s.elapsed>=exitSeconds) {
                if (s.state==Burning && g.mode) { finish(); return; }
                s.state=s.state==Serving ? Served : Missed;
                s.elapsed=0;
            }
            continue;
        }
        if (g.lost) continue;
        // The guest's skewer sits over the hot spot. In later batches it moves one place.
        s.time+=dt*s.rate*(special(i)?1.125f:1.f);
        if (!s.inZone && s.time>=s.target-s.half) {
            s.inZone=true;
            send(InZone,i);
        }
        if (i==0 && g.coach && g.autoChef<=0 && s.time>=s.target &&
            ((g.coach==1 && s.state==First) || (g.coach==2 && s.state==Second))) {
            s.time=s.target;
            g.held=true; // First visit only. Stop all three lanes for the contextual tutorial.
        }
        if(g.autoChef>0 && s.time>=s.target && !g.held) {
            s.time=s.target;
            s.debounce=0;
            turn(i);
            continue;
        }
        if (!s.hurry && s.time>s.target+s.half) {
            s.hurry=true;
            send(Hurry,i);
        }
        if(s.time>=1.f && g.shield) {
            // The shield rescues a side just before it burns. It doesn't award a bullseye.
            g.shield=false;
            s.time=s.target+s.half*.73f;
            s.debounce=0;
            send(Rescued,i);
            turn(i);
            continue;
        }
        if (s.time>=1) {
            s.time=1; s.elapsed=0; s.state=Burning;
            ++g.spoiled; g.chain=0; g.lost=g.mode!=0;
            send(Burn,i);
        }
    }
    if (settled) {
        if (g.settle<0) g.settle=0;
        g.settle+=tick;
        if (g.settle>.59f) {
            if (!g.mode && g.round>=g.batches) finish();
            else loadRound();
        }
    }
}
} // namespace fire

API(dine) void startMenu(unsigned seed,int guided,int endless,int level,int count,int sauce,int gear,unsigned menu) {
    using namespace fire;
    g=State{};
    g.menu=menu;
    g.seed=seed ? seed : 161803u;
    g.mode=endless!=0;
    g.campaign=level>=0;
    g.stop=level>=0 && level<12 ? level : 0;
    g.batches=count>=1 && count<=4 ? count : 3;
    g.recipe=sauce==1||sauce==2 ? sauce : 0;
    g.upgrades=gear&7;
    g.coach=guided && !endless ? 1 : 0;
    readPos=writePos=0; remainder=0;
    loadRound();
}
API(order) void newOrder(unsigned seed,int guided,int endless,int level,int count,int sauce,int gear) {
    startMenu(seed,guided,endless,level,count,sauce,gear,0);
}
API(visit) void guestOrder(unsigned seed,int guided,int level,int count,int lane) {
    newOrder(seed,guided,0,level,count,0,0);
    fire::g.visitMark=(lane>=0 && lane<3 ? lane+1 : 1);
}
API(begin) void startGame(unsigned seed,int guided,int endless) {
    newOrder(seed,guided,endless,-1,3,0,0);
}
API(step) void advanceTime(double dt) {
    using namespace fire;
    if (!(dt>0) || g.phase==Home || g.phase==Results) return;
    remainder+=dt>.25 ? .25 : dt;
    while (remainder+1.e-12>=1./120.) {
        remainder-=1./120.;
        advance();
    }
}
int fire::turn(int index) {
    using namespace fire;
    if (index<0 || index>=lanes || g.phase!=Grill || g.lost || (g.held && index!=0)) return 0;
    auto &s=g.spits[index];
    if ((s.state!=First && s.state!=Second) || s.debounce>0) return 0;
    if (s.time<s.target-s.half) {
        g.chain=0; s.debounce=.245f;
        send(Early,index); return -1;
    }
    const float err=absf(s.time-s.target)/s.half;
    const int grade=err<=.35f ? 3 : err<=1.f ? 2 : 1;
    auto &course=g.stats[(g.round-1)%3];
    if (grade==3){++g.accurate;++course.accurate;}
    if (grade==1) g.chain=0;
    else if (++g.chain>g.longest) g.longest=g.chain;
    int gain=(grade==3 ? 150 : grade==2 ? 100 : 35)+smaller(g.chain,10)*5;
    if (s.state==Second) gain+=s.firstGrade>=2 && grade>=2 ? 100 : 40;
    g.score+=gain;
    if (index==0 && g.coach) {
        g.held=false; g.coach=(s.state==First ? 2 : 0);
    }
    s.elapsed=0;
    if (s.state==First) {
        if(g.campaign)g.temp=clamp(g.temp+dishes[g.dish].flare*(g.stop>3?15.f:9.f),100.f,286.f);
        s.firstGrade=grade;
        s.prevHeat=s.time;
        s.state=Turning;
        send(Flip,index,grade,gain);
    } else {
        ++course.plated;
        if(inBand()){++g.onFire;++course.hot;}
        if(special(index))++g.specials;
        ++g.plated;
        s.state=Serving;
        send(Plate,index,grade,gain);
    }
    return grade;
}
API(press) int touchSpit(int index) {return fire::turn(index);}
API(focus) int slowHeat() {
    using namespace fire;
    if(!canAct() || !g.available || g.cool>0) return 0;
    g.cool=3.f;g.available=false;
    send(Focus);
    return 1;
}
// A spare hourglass can only be used once the free one is spent.
API(power) int usePower(int id) {
    using namespace fire;
    if(!canAct() || (g.visitMark && id!=1))return 0;
    if(id==0 && !g.available && g.cool<=0) {g.cool=3.f;send(Focus);return 1;}
    if(id==1 && !g.shield) {g.shield=true;return 1;}
    if(id==2 && g.autoChef<=0) {g.autoChef=4.5f;send(Chef);return 1;}
    return 0;
}
API(air) int airflow(int delta) {
    using namespace fire;
    if(!canAct() || g.airLock>0 || (delta!=1 && delta!=-1))return 0;
    float adjusted=clamp(g.temp+delta*28.f,100.f,286.f);
    if(adjusted==g.temp)return 0;
    g.temp=adjusted;g.airLock=.31f;
    send(Blast,delta>0?1:0);
    return 1;
}
API(pop) unsigned readEvent() {
    using namespace fire;
    return readPos!=writePos ? queue[readPos++ & 63u] : 0;
}

// The browser reads a compact, fixed-layout snapshot; it never edits C++ game state.
alignas(16) float summary[24+3*16+3*3];
API(snapshot) float* snapshotGame() {
    using namespace fire;
    float* a=summary;
    a[0]=g.phase; a[1]=g.round; a[2]=g.score; a[3]=g.chain;
    a[4]=g.longest; a[5]=g.plated; a[6]=g.accurate; a[7]=g.spoiled;
    a[8]=g.coach; a[9]=g.held; a[10]=g.cool; a[11]=g.available;
    a[12]=g.phaseClock; a[13]=g.mode; a[14]=g.gameClock; a[15]=g.lost;
    a[16]=g.settle;
    a[17]=g.temp; a[18]=g.autoChef; a[19]=g.shield; a[20]=g.onFire;
    a[21]=g.batches; a[22]=g.recipe; a[23]=g.airLock;
    for (int i=0;i<3;++i) {
        const auto &s=g.spits[i];
        float* p=a+24+16*i;
        p[0]=s.state; p[1]=s.time; p[2]=s.target; p[3]=s.half;
        p[4]=s.elapsed; p[5]=s.row; p[6]=s.prevHeat; p[7]=s.shift;
        p[8]=s.state==Turning ? ease(s.elapsed/turnSeconds) : (s.state==First || !s.firstGrade ? 0.f : 1.f);
        p[9]=s.state>=Served ? 1.f : (s.state==Serving || s.state==Burning ? ease(s.elapsed/exitSeconds) : 0.f);
        p[10]=s.firstGrade; p[11]=s.debounce; p[12]=s.rate;
        p[13]=special(i); p[14]=g.specials; p[15]=g.dish;
        const auto &part=g.stats[i];
        a[72+i*3]=part.plated; a[73+i*3]=part.accurate; a[74+i*3]=part.hot;
    }
    return summary;
}

#if defined(__wasm__)
// Clang may lower fixed-size zero initialization to a builtin in freestanding mode.
extern "C" void* memset(void* dst, int c, __SIZE_TYPE__ n) {
    auto p=static_cast<unsigned char*>(dst);
    for (__SIZE_TYPE__ i=0; i<n; ++i) p[i]=(unsigned char)c;
    return dst;
}
#endif
