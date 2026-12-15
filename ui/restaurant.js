// The counter grows independently of the campaign map. IDs also index the art and C++ heat profiles.
const Restaurant=(()=>{
    const places=[
        ['Маленький мангал','Мангал',0,0,0,0,'Первые гости у озера.'],
        ['Уличная тележка','Тележка',135,1,0,1,'Своя крыша и первые чаевые.'],
        ['Свой дворик','Дворик',365,4,2,2,'Кирпичный гриль и столики под гирляндами.'],
        ['Кафе с верандой','Веранда',670,8,4,3,'Открытая кухня с видом на озеро.'],
        ['Ресторан','Ресторан',1080,12,6,5,'Полный зал и пять особых банкетов.']
    ].map(([name,short,cost,level,menu,tips,story],i)=>({i,name,short,cost,level,menu,tips,story,art:'yard'+i}));
    const dishes=[
        ['Классический шашлык','Ровный темп. С него удобно начать.','',0],
        ['Курица с лимоном','Готовится медленнее. Зона на 10% шире.','',0],
        ['Говядина с чили','На 12% быстрее.','served',3],
        ['Овощи с грибами','Перевороты почти не нагревают угли.','hot',4],
        ['Баранина с травами','Вторая сторона жарится дольше.','ideal',2],
        ['Курица терияки','После поворота метка ускоряется.','hot',6],
        ['Лосось с лаймом','Зона на 14% уже.','ideal',4],
        ['Утка со сливой','При повороте жар резко растёт.','hot',8],
        ['Креветки с ананасом','На 22% быстрее.','served',7],
        ['Стейк в гранате','Зона на 20% уже.','ideal',6]
    ].map(([name,note,kind,pay],i)=>({
        i,name,note,kind,pay,tier:Math.floor(i/2),
        reward:pay?'+'+pay+' '+({served:'за шампур',hot:'за подачу в жаре',ideal:'за центр'})[kind]:''
    }));
    const feasts=[
        ['Открытие зала',[1,3,4],6,5,4,3],
        ['День рождения',[3,5,7],7,7,4,5],
        ['Ужин у озера',[8,6,1],8,8,6,7],
        ['Свадьба',[6,4,9],9,10,6,9],
        ['Визит критика',[7,8,9],9,12,7,11]
    ].map(([name,courses,serve,perfect,hot,i],index)=>({
        name,courses,serve,perfect,hot,i,index,rounds:3,prize:100+index*50,venue:Math.floor(i/4)
    }));
    const uniforms=[
        ['pal','Косынка',0],['apron','У мангала',1],['host','Метрдотель',2],['chef','Шеф-повар',4],['golden','Золотой шеф',5]
    ].map(([art,name,tier],i)=>({i,art,name,tier}));
    const canWear=(b,i)=>Number.isInteger(i)&&!!uniforms[i]&&
        (i===4?dinners(b)===feasts.length:uniforms[i].tier<=b.tier);
    const uniform=b=>b.suit<0?uniforms.filter(f=>canWear(b,f.i)).at(-1):uniforms[b.suit];
    const title=s=>typeof s==='string'?Array.from(s.normalize().replace(/[^\p{L}\p{N} -]/gu,'').replace(/\s+/g,' ').trim()).slice(0,18).join('').trim():'';
    function empty(){
        return {tier:0,dish:0,title:'',suit:-1,wins:dishes.map(()=>0),medals:feasts.map(()=>0),best:feasts.map(()=>0)};
    }
    const mastered=b=>b.wins.filter(n=>n>0).length;
    const dinners=b=>b.medals.filter(Boolean).length;
    const unlocked=(b,i)=>Number.isInteger(i)&&dishes[i]?.tier<=b.tier;
    const openFeast=(b,i)=>b.tier===4&&!!feasts[i]&&i<=dinners(b);
    function restore(saved,cleared){
        const b=empty();
        // Version one only had classic skewers. Credit the orders proved by the campaign.
        if(saved===undefined){b.wins[0]=cleared;return b;}
        const check=ok=>{if(!ok)throw Error('Неверное сохранение шашлычной');};
        const number=(v,limit)=>Number.isInteger(v)&&v>=0&&v<=limit;
        check(saved&&number(saved.tier,4)&&places[saved.tier].level<=cleared);
        b.tier=saved.tier;
        check(unlocked(b,saved.dish));b.dish=saved.dish;
        for(const key of ['wins','medals','best']){
            const vals=saved[key];
            check(Array.isArray(vals)&&vals.length===b[key].length);
            b[key]=b[key].map((_,i)=>{
                check(number(vals[i],key==='medals'?3:1e8));
                check(!vals[i]||(key==='wins'?unlocked(b,i):b.tier===4));
                return vals[i];
            });
        }
        check(b.medals.slice(dinners(b)).every(n=>!n));
        check(b.best.slice(dinners(b)+1).every(n=>!n));
        check(mastered(b)>=places[b.tier].menu);
        check(saved.suit===-1||canWear(b,saved.suit));
        b.suit=saved.suit;b.title=title(saved.title);
        return b;
    }
    function ready(u,i=u.house.tier+1){
        const p=places[i];
        return !!p&&i===u.house.tier+1&&u.cleared>=p.level&&u.money>=p.cost&&mastered(u.house)>=p.menu;
    }
    function expand(u,index){
        if(!ready(u,index))return false;
        u.money-=places[index].cost;
        u.house.tier=index;
        return true;
    }
    function pickDish(b,index){
        if(!unlocked(b,index))return false;
        b.dish=index;return true;
    }
    // The engine reads one four-bit dish ID for each course. Endless repeats the same menu.
    function courses(ids){
        return [0,1,2].reduce((packed,i)=>packed|((ids[i]??ids[0])<<(4*i)),0);
    }
    function earn(b,r,ids,passed){
        const tips=r.served*places[b.tier].tips;
        let food=0;
        const first=[],signature=[];
        for(const [i,id] of ids.entries()){
            const d=dishes[id],part=ids.length===1?r:r.parts[i];
            if(d.pay)food+=part[d.kind]*d.pay;
            if(b.wins[id]>=3)food+=part.served*2;
            if(passed&&part.served>0){
                if(!b.wins[id])first.push(id);
                b.wins[id]=Math.min(1e8,b.wins[id]+1);
                if(b.wins[id]===3)signature.push(id);
            }
        }
        return {tips,food,first,signature};
    }
    return {places,dishes,feasts,uniforms,canWear,uniform,title,empty,restore,unlocked,mastered,dinners,ready,expand,pickDish,openFeast,courses,earn};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Restaurant;
