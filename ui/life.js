// Local save and campaign rules. No dependencies on the DOM, browser timers or currencies.
const bookRules=typeof module!=='undefined'&&module.exports?require('./regulars.js'):Guestbook;
const diner=typeof module!=='undefined'&&module.exports?require('./restaurant.js'):Restaurant;
const venues=[
    {name:'Ночной рынок',art:'night',note:'Ровный жар. После переворота сок капает на угли.'},
    {name:'На пирсе',art:'pier',note:'Ветер раздувает угли. Сбивай жар, если он ушёл в красную зону.'},
    {name:'Горный приют',art:'alps',note:'На морозе угли остывают быстрее. Поддувай почаще.'}
];
const levels=[
    ['Первый гость',1,2,0,0],['Вечерний столик',1,3,1,0],
    ['После работы',2,4,2,0],['Полная посадка',2,5,3,2],
    ['Свежий бриз',2,4,3,2],['У причала',2,5,3,3],
    ['Регата',2,6,4,3],['Золотой закат',3,7,5,4],
    ['Первый снег',2,5,4,2],['После склона',3,7,5,4],
    ['Снежный пик',3,8,6,5],['Пир на вершине',3,9,7,6]
].map(([name,rounds,serve,perfect,hot],i)=>({i,name,rounds,serve,perfect,hot,venue:Math.floor(i/4),prize:30+5*i}));
const endless={name:'На вылет',i:12,rounds:0,serve:0,hot:0,perfect:0,venue:0,prize:0};
const goods=[
    {key:'wood',name:'Вишнёвые дрова',art:7,price:12,desc:'Любимое лакомство. Сытость +55, бодрость +20 и дружба +5.'},
    {key:'ruby',name:'Гранат',art:5,price:22,desc:'За каждый поданный шампур на этом заказе получишь ещё 9 монет.'},
    {key:'gold',name:'Мёд',art:6,price:18,desc:'Золотая зона на 28% шире на протяжении всего заказа.'},
    {key:'ice',name:'Замедление',art:10,price:14,desc:'Ещё 3 секунды в замедлении, когда бесплатный заряд уже потрачен.'},
    {key:'shield',name:'Щит',art:8,price:21,desc:'Спасёт одну сторону от огня. Заряд уйдёт только при спасении.'},
    {key:'chef',name:'Автоповар',art:9,price:44,desc:'4,5 секунды Уголёк сам переворачивает и подаёт мясо точно в цель.'},
    {key:'steel',name:'Стальные шампуры',art:13,price:175,bit:1,desc:'Золотая зона шире на 13%. Работает вместе с мёдом.'},
    {key:'fan',name:'Опахало',art:12,price:235,bit:2,desc:'Угли остывают на 47% медленнее. Пригодится в горах.'},
    {key:'tips',name:'Копилка чаевых',art:14,price:325,bit:4,desc:'Плюс 20% к выручке за шампуры и точность на всех уровнях.'}
];
const pantry=Object.fromEntries(goods.map(g=>[g.key,g]));
const sauces=[{name:'Лук и соль',art:4,key:'',desc:'Классика. Всегда есть в запасе.'},
    {name:'Гранат',art:5,key:'ruby',desc:'За каждый шампур +9 монет.'},
    {name:'Мёд',art:6,key:'gold',desc:'Золотая зона на 28% шире.'}];
const SAVE_KEY='coal.sim.2';
const OLD_SAVE_KEY='coal.sim.1';
const stockLimit=99;
const napTime=30000;
const cut=(n,a,b)=>Math.max(a,Math.min(b,n));
const cleanName=(s)=>typeof s==='string'?Array.from(s.trim().replace(/[^\p{L}\p{N} -]/gu,'').replace(/\s+/g,' ')).slice(0,12).join('').trim()||'Уголёк':'Уголёк';
function newProfile(now=Date.now()){
    return {v:2,book:bookRules.empty(),house:diner.empty(),money:85,stars:levels.map(()=>0),records:Array(13).fill(0),at:0,cleared:0,
        served:0,plays:0,trained:false,gear:0,
        stock:{wood:2,ruby:1,gold:1,ice:1,shield:2,chef:1},
        pet:{name:'Уголёк',food:72,rest:86,clean:80,bond:0,last:now,nap:0}};
}
function readProfile(data,now=Date.now()){
    if(!data||![1,2].includes(data.v)||(data.v===2&&!data.house)||!data.pet||!data.stock||!Array.isArray(data.stars)||!Array.isArray(data.records))throw Error('Файл другой версии');
    let u=newProfile(now);
    const num=(v,lo=0,hi=1e8)=>{if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Неверное значение');return Math.floor(v);};
    for(const key of ['money','served','plays'])u[key]=num(data[key]);
    u.book=bookRules.restore(data.book);
    u.trained=data.trained===true;
    u.gear=num(data.gear,0,7);
    for(const key of Object.keys(u.stock))u.stock[key]=num(data.stock[key],0,stockLimit);
    u.stars=u.stars.map((_,i)=>num(data.stars[i],0,3));
    const first=u.stars.indexOf(0);
    u.cleared=first<0?levels.length:first;
    if(u.stars.slice(u.cleared).some(Boolean))throw Error('Нарушен порядок уровней');
    u.at=Math.min(num(data.at,0,11),u.cleared);
    u.house=diner.restore(data.house,u.cleared);
    u.records=u.records.map((_,i)=>num(data.records[i]));
    u.pet.name=cleanName(data.pet.name);
    for(const k of ['food','rest','clean'])u.pet[k]=num(data.pet[k],0,100)+(data.pet[k]%1);
    u.pet.bond=num(data.pet.bond,0,9999);
    u.pet.last=Math.min(now,num(data.pet.last,0,9e15));
    u.pet.nap=num(data.pet.nap,0,9e15);
    if(u.pet.nap>u.pet.last+napTime)u.pet.nap=u.pet.last+napTime;
    age(u,now);
    return u;
}
function age(u,now=Date.now()){
    const b=u.pet,prev=b.last;
    if(now<=prev)return;
    // Wall time accumulates once. Sleep earns partial rest even if interrupted.
    const asleep=Math.max(0,Math.min(now,b.nap)-prev);
    const hours=Math.min(120,(now-prev)/3600000);
    b.food=cut(b.food-hours*3,0,100);
    b.clean=cut(b.clean-hours*1.5,0,100);
    b.rest=cut(b.rest+asleep*100/napTime-(hours-asleep/3600000)*1.35,0,100);
    if(b.nap && b.nap<=now){ b.nap=0;b.bond=Math.min(9999,b.bond+2); }
    b.last=now;
}
function happy(b){return !b.nap&&Math.min(b.food,b.rest,b.clean)>=50;}
function petRank(b){return b.bond<20?0:b.bond<55?1:b.bond<115?2:3;}
const friendship=['Знакомые','Друзья','Напарники','Неразлучны'];
const heartBonus=[15,20,25,30];
const bonus=u=>happy(u.pet)?heartBonus[petRank(u.pet)]:0;
function care(u,what,now=Date.now()){
    const {note,affection}=careResult(u,what,now);
    return affection ? note+'  +'+affection+' к дружбе' : note;
}
function careResult(u,what,now=Date.now()){
    age(u,now);
    const b=u.pet;
    let affection=0;
    if(what==='nap'){
        if(b.nap){b.nap=0;return {note:'Доброе утро!'};}
        if(b.rest>=99.5)return {note:'Уже выспался!'};
        b.nap=now+napTime;return {note:'Тихо, я сплю…'};
    }
    if(b.nap)return {note:'Сначала разбуди меня'};
    if(what==='wood'){
        if(!u.stock.wood)return {note:'Дрова есть в магазине'};
        if(b.food>=99.5&&b.rest>=99.5)return {note:'Я сыт и полон сил!'};
        u.stock.wood--;b.food=Math.min(100,b.food+55);b.rest=Math.min(100,b.rest+20);affection=5;
    } else if(what==='eat'){
        if(b.food>=99.5)return {note:'Я уже сыт!'};
        b.food=Math.min(100,b.food+30);affection=2;
    } else if(what==='wash'){
        if(b.clean>=99.5)return {note:'Я уже чистый!'};
        b.clean=100;affection=3;
    }
    b.bond=Math.min(9999,b.bond+affection);
    return {note:what==='wash'?'Снова чистый!':what==='wood'?'Обожаю вишню!':'Вкусно!',affection};
}
function buy(u,key,n=1){
    const it=Object.hasOwn(pantry,key)?pantry[key]:null;
    if(!it||![1,3].includes(n))return false;
    if(it.bit?(u.gear&it.bit||n!==1):u.stock[key]+n>stockLimit)return false;
    if(it.price*n>u.money)return false;
    u.money-=it.price*n;
    if(it.bit)u.gear|=it.bit;else u.stock[key]+=n;
    return true;
}
function objectives(o){
    if(o.i===12)return 'Готовь до первого сгоревшего шампура';
    const a=['Подай '+o.serve+' из '+(o.rounds*3)];
    if(o.perfect)a.push('в центр ×'+o.perfect);
    if(o.hot)a.push('при 165–215° ×'+o.hot);
    return a.join('  •  ');
}
function settle(u,o,r,flavor,loyalty,dish=u.house.dish){
    const feast=!!o.courses;
    const records=feast?u.house.best:u.records;
    const stars=feast?u.house.medals:u.stars;
    const key=feast?o.index:o.i;
    if(feast?!diner.openFeast(u.house,key):!diner.unlocked(u.house,dish))throw Error('Заказ ещё закрыт');
    const survival=o.i===12,passed=!survival&&r.served>=o.serve&&r.ideal>=o.perfect&&r.hot>=o.hot;
    const full=r.served===o.rounds*3;
    const star=passed?1+(full?1:0)+(full&&r.ideal>=Math.ceil(o.rounds*3.5)&&r.hot>=Math.ceil(o.rounds*1.5)?1:0):0;
    const fresh=passed&&stars[key]===0;
    const improved=passed?Math.max(0,star-stars[key]):0;
    const payout=r.served*(11+(flavor===1?9:0))+r.ideal*2+r.hot*4;
    const extra=Math.floor(payout*(loyalty+((u.gear&4)?20:0))/100);
    const prize=(fresh?o.prize:0)+improved*5;
    const kitchen=diner.earn(u.house,r,o.courses||[dish],passed);
    const coins=payout+extra+prize+kitchen.tips+kitchen.food;
    const best=r.points>records[key];
    if(best)records[key]=r.points;
    u.plays++;u.served+=r.served;
    u.money=Math.min(99999999,u.money+coins);
    if(passed)stars[key]=Math.max(star,stars[key]);
    if(passed&&!feast){
        u.cleared=Math.max(u.cleared,o.i+1);
        u.at=Math.min(o.i+1,11);
    }
    const b=u.pet;
    const spent=Math.min(3,r.rounds);
    b.food=Math.max(0,b.food-7*spent);
    b.rest=Math.max(0,b.rest-6*spent);
    b.clean=Math.max(0,b.clean-5*spent-2*r.burnt);
    b.bond=Math.min(9999,b.bond+Math.min(5,r.served)+(fresh?3:0));
    // A staff dinner after the final banquet is a one-time treat.
    if(feast&&fresh&&key===diner.feasts.length-1)b.food=b.clean=b.rest=100;
    return {passed,coins,star,extra,prize,best,survival,fresh,kitchen};
}
if(typeof module!=='undefined' && module.exports)module.exports={newProfile,readProfile,age,care,buy,happy,petRank,bonus,settle,levels,goods,napTime,endless};
