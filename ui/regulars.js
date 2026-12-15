// A day runs from local midnight to local midnight, even on a 23/25-hour day.
// The guests themselves have an independent memory. Missing a date costs nothing.
const Guestbook=(()=>{
    const guests=[
        ['Рита','Курьер','Мотороллер',
         'Уф, всё развезла! Один шампур мне, второй — напарнику.',
         'Помнишь тот заказ? Сегодня нас на смене уже трое.',
         'Я теперь вожу обеды на весь рынок. Твой мангал — первая остановка.',
         'Теперь и у твоего прилавка есть свой транспорт.'],
        ['Булочка','Пекарь','Корзинка хлеба',
         'Лаваш только из печи. Подай мясо, пока он тёплый!',
         'Сегодня пробую лаваш с травами. Оставила и тебе.',
         'Соседи из пекарни тоже распробовали твой шашлык.',
         'Хлеб ещё тёплый. Корзинку оставь себе!'],
        ['Джаз','Гитарист','Гитара',
         'У меня перерыв между песнями. Успеем перекусить?',
         'Я сочинил мелодию под треск твоих углей. Слышишь ритм?',
         'После концерта вся группа идёт сюда. Лови наш заказ!',
         'Моя первая гитара как раз твоего размера.'],
        ['Мартин','Капитан','Парусник',
         'Сегодня выходим в море до рассвета. Накормишь команду?',
         'С волнами справились! А твой мангал видно с воды.',
         'На этот раз я привёл и команду с соседней лодки.',
         'Это точная копия моей лодки. Попутного ветра!'],
        ['Мира','Спасательница','Лимонад',
         'Пляж закрыт, последняя вахта сдана. Теперь можно и поесть.',
         'Я принесла лимонад. Давай устроим ужин на пирсе?',
         'К нам приехали ребята с дальнего пляжа. Угостим?',
         'К домашнему лимонаду полагается зонтик.'],
        ['Фокус','Фотограф','Фотоаппарат',
         'Поймаю, как сок капает на угли. Поверни шампур точно вовремя!',
         'Помнишь снимок с искрами? Висит у меня в студии.',
         'Сегодня снимаю всю команду. Уголёк, смотри в объектив!',
         'Дарю свою первую камеру. Лови момент!'],
        ['Лада','Лыжница','Миниатюрные лыжи',
         'С утра на склоне. Можно мне с самой хрустящей корочкой?',
         'Твой шашлык стал нашей традицией после спуска.',
         'Сегодня финишировали все. Отпразднуем у тебя!',
         'Смотри, точь-в-точь мои лыжи, только маленькие!'],
        ['Потап','Проводник','Фонарь',
         'Спустились с перевала. Угли ещё горячие?',
         'В этот раз шли до темноты. Нас выручил твой огонёк.',
         'Собрал всю группу на ужин. Готовь ещё партию!',
         'Этот фонарь помогает найти дорогу домой.'],
        ['Лёля','Фигуристка','Коньки',
         'На катке уже все разошлись. Оставишь порцию для тренера?',
         'Сегодня получился двойной прыжок. Устроим маленький праздник?',
         'Вечером показательное выступление. Накормишь нашу команду?',
         'На этих коньках я впервые выехала на лёд.']
    ].map(([name,job,gift,first,again,friend,thanks],i)=>({name,job,gift,lines:[first,again,friend],thanks,i,venue:Math.floor(i/3)}));
    // Each nine-day trip visits every guest once and alternates the three climates.
    const trip=[7,4,0,3,8,2,6,1,5];
    function day(now=Date.now()){
        const t=new Date(now);
        return Math.floor(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/86400000);
    }
    const who=d=>trip[((d%9)+9)%9];
    const empty=()=>({day:-1,best:0,tier:0,display:-1,visits:Array(9).fill(0),gold:Array(9).fill(0)});
    const count=b=>b.visits.filter(Boolean).length;
    const total=b=>b.visits.reduce((v,x)=>v+x,0);
    function restore(data){
        if(data===undefined)return empty();
        const valid=(v,max=1e7,min=0)=>{
            if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('Повреждён альбом');
            return v;
        };
        const b=empty();
        b.day=valid(data.day,1e7,-1); b.best=valid(data.best); b.tier=valid(data.tier,2);
        b.display=valid(data.display,8,-1);
        if(!Array.isArray(data.visits)||!Array.isArray(data.gold)||data.visits.length!==9||data.gold.length!==9)throw Error('Неполный альбом');
        b.visits=data.visits.map(x=>valid(x));
        b.gold=data.gold.map((x,i)=>valid(x,b.visits[i]));
        if((b.display>=0&&!b.visits[b.display]) || (b.day===-1&&(total(b)||b.tier||b.best)) ||
           (b.tier>0&&!b.visits[who(b.day)]) || (b.tier===2&&!b.gold[who(b.day)]))throw Error('Неверный сувенир');
        return b;
    }
    function plan(book,d=day()){
        const guest=guests[who(d)], id=guest.i;
        const today=book.day===d;
        const met=book.visits[id]-(today&&book.tier?1:0);
        const tier=today?book.tier:0;
        // Stable seed and goal even after the first success. First-time guests
        // order one round, regulars two. The marked lane changes each round.
        const seed=(Math.imul(d+31079,0x9e3779b1)^(id+1)*15299)>>>0;
        const rounds=met===0?1:2,serve=(met===0?(id%3===2?3:2):(4+(met%2)));
        const style=(id+met+Math.floor(d/9))%3;
        const test=['ideal','hot','chain'][style];
        const value=[rounds*3+1,rounds*2+1,rounds*4+1][style];
        const mark=(Math.abs(d)+id+Math.floor(d/9))%3;
        const target=['В центр','Подай при 165–215°','Серия'][style]+' ×'+value;
        return {guest,id,d,met,seed,rounds,serve,test,value,mark,target,tier,old:d<book.day,
            best:today?book.best:0,
            line:guest.lines[Math.min(met,2)],
            venue:guest.venue,i:guest.venue*4+Math.min(3,met),
            name:guest.name,perfect:0,hot:0};
    }
    function marked(v,batch){return (v.mark+batch-1)%3;}
    function finish(u,v,r){
        const b=u.book,passed=r.served>=v.serve&&r.special>=v.rounds;
        const gold=passed&&r[v.test]>=v.value;
        const tier=gold?2:passed?1:0;
        const eligible=b.day<=v.d;
        if(b.day<v.d)Object.assign(b,{day:v.d,tier:0,best:0});
        const fresh=eligible&&tier>0&&b.tier===0;
        const star=eligible&&tier===2&&b.tier<2;
        const best=eligible&&r.points>b.best;
        const coins=(fresh?45:0)+(star?15:0);
        const found=fresh&&!b.visits[v.id];
        if(fresh){
            b.visits[v.id]++;
            if(found)b.display=v.id;
            u.pet.bond=Math.min(9999,u.pet.bond+4);
            u.pet.food=Math.max(0,u.pet.food-6);
            u.pet.clean=Math.max(0,u.pet.clean-4);
            u.pet.rest=Math.max(0,u.pet.rest-4);
        }
        if(star)b.gold[v.id]++;
        if(eligible)b.tier=Math.max(b.tier,tier);
        if(best)b.best=r.points;
        u.money=Math.min(99999999,u.money+coins);
        u.plays++;u.served+=r.served;
        return {passed,coins,found,fresh,gold,star:+passed+Number(gold),starPaid:star,best,eligible};
    }
    return {guests,day,who,empty,restore,plan,finish,marked,count,total};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Guestbook;
