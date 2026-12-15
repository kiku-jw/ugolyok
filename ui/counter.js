// House, recipe selection and restaurant service use the same preparation and grill screens.
function nextFeast(){
    return !mode&&player.house.tier===4?Restaurant.feasts[Math.min(4,Restaurant.dinners(player.house))]:null;
}
function openMainOrder(){
    if(nextFeast())openFeasts();
    else openPrep();
}
function dishPhoto(id){
    return '<i aria-hidden="true" class="dishPhoto'+(id?'':' classic')+'" style="'+faceStyle(Math.max(id-1,0))+'"></i>';
}
function prepDish(){
    const b=player.house,d=Restaurant.dishes[b.dish];
    const extras=[d.reward,b.wins[d.i]>=3?'+2 за фирменное':''].filter(Boolean);
    return '<button class="prepDish" data-act="menu" aria-label="Сменить блюдо. '+d.name+'">'+dishPhoto(d.i)+
        '<span><b>'+d.name+'</b><small>'+d.note+'</small>'+(extras.length?'<em>'+extras.join(' · ')+'</em>':'')+'</span>'+
        '<strong>Меню →</strong></button>';
}
function openCookbook(){
    const b=player.house,list=Restaurant.dishes;
    let body='<p class="bookHelp">Выбери блюдо и выполни заказ. После трёх побед оно станет фирменным и принесёт ещё 2 монеты за шампур.</p><div class="dishGrid">';
    for(const d of list){
        const own=Restaurant.unlocked(b,d.i),n=b.wins[d.i],name=Restaurant.places[d.tier].short;
        const stamp=!own?'<i class="lock"></i> '+name:n>=3?'★ Фирменное':(n?'✓ Освоено · '+n+'/3':'Новый рецепт');
        body+='<button data-act="chooseDish" data-index="'+d.i+'" class="dishCard" aria-pressed="'+(d.i===b.dish)+'" '+(own?'':'disabled')+'>'+
            dishPhoto(d.i)+'<span><strong>'+d.name+'</strong><small>'+d.note+'</small>'+
            (d.reward?'<em>'+d.reward+'</em>':'')+'<b>'+stamp+'</b></span></button>';
    }
    body+='</div><div class="minorRow">'+plain('back','← Назад','minor')+
        (b.tier<4?plain('building','Как открыть ещё →','minor'):'<span>Все рецепты открыты</span>')+'</div>';
    openPanel('menuBook','Освоено '+Restaurant.mastered(b)+' из 10','Книга рецептов',body);
}
function progressLine(label,n,goal){
    const ok=n>=goal;
    return '<div class="goalBar'+(ok?' met':'')+'"><div><span>'+label+'</span><b>'+(ok?'✓ ':'')+
        fmt(Math.min(n,goal))+' / '+fmt(goal)+'</b></div><div class="track"><span style="width:'+Math.min(100,n*100/goal)+'%"></span></div></div>';
}
function openHouse(i=Math.min(4,player.house.tier+1)){
    const b=player.house,current=Restaurant.places[b.tier],p=Restaurant.places[i];
    if(!p)return;
    previousPanel='';
    const next=i===b.tier+1,owned=i<=b.tier,ready=Restaurant.ready(player,i);
    const status=i===b.tier?'Твоё заведение':owned?'Уже открыто':next?'Следующий этап':'Этап '+(i+1)+' из 5';
    const treats=Restaurant.dishes.filter(d=>d.tier===i);
    const title=b.tier===4&&Restaurant.dinners(b)===5?'Ресторан года':current.name;
    let html='<div class="journey">'+Restaurant.places.map(z=>
        '<button data-act="preview" data-index="'+z.i+'" aria-pressed="'+(z.i===i)+'" class="'+(z.i<=b.tier?'built':'')+'">'+
        '<i>'+(z.i<b.tier?'✓':z.i+1)+'</i><span>'+z.short+'</span></button>').join('')+'</div>'+
        '<div class="destination" style="--place:var(--'+p.art+')"><span>'+status+'</span><strong>'+p.name+'</strong><small>'+p.story+'</small></div>'+
        '<div class="benefits"><div class="pair">'+treats.map(d=>dishPhoto(d.i)).join('')+'</div><div><b>'+treats.map(d=>d.name).join(' · ')+'</b>'+
        '<small>'+(p.tips?'Чаевые за шампур +'+p.tips+' мон.':'Два рецепта на старте')+(i===4&&!owned?' · Откроются банкеты':'')+'</small></div></div>';
    if(!owned){
        html+='<div class="requirements">'+progressLine('Уровни',player.cleared,p.level)+
            (p.menu?progressLine('Рецепты',Restaurant.mastered(b),p.menu):'')+progressLine('Монеты',player.money,p.cost)+'</div>';
    }else if(i===4){
        html+='<div class="requirements">'+progressLine('Банкеты',Restaurant.dinners(b),5)+progressLine('Рецепты',Restaurant.mastered(b),10)+'</div>';
    }
    const primary=(act,label,id)=>'<button class="primary" data-act="'+act+'" data-index="'+id+'">'+label+'</button>';
    const action=ready?primary('expand','Открыть за '+fmt(p.cost),i):
        !next&&!owned?primary('building','К цели',b.tier+1):
        i===4&&owned?primary('dinners','Банкеты',0):
        owned&&b.tier<4?primary('building','К цели',b.tier+1):
        next&&Restaurant.mastered(b)<p.menu?primary('menu','Выбрать блюдо',0):
        primary('goCook','К заказу',0);
    const left=next&&Restaurant.mastered(b)<p.menu?plain('goCook','К заказу','outline'):plain('menu','Рецепты '+Restaurant.mastered(b)+'/10','outline');
    html+='<div class="houseActions">'+left+action+'</div>'+
        '<button class="styleLink" data-act="style"><i class="uniformThumb"></i><span>'+(b.title?'«'+b.title+'»':'Название и форма')+'</span><b>Настроить →</b></button>';
    openPanel('house','Моё дело  /  '+(b.tier+1)+' из 5',title,html);
}
function grow(i){
    if(screen!=='house'||!Restaurant.expand(player,i))return;
    commit();closePanel(false);
    const p=Restaurant.places[i];
    if(!reduced.matches){
        surface.animate?.([{opacity:.27,transform:'scale(1.12)'},{opacity:1,transform:'scale(1)'}],{duration:740,easing:'ease-out'});
        engine.burst(.5,.72,83,1.23);
    }
    animatePal(['','Наша тележка!','Места хватит всем!','Какой вид!','Мы открылись!'][i]);
    ding([0,4,7,12,16,19]);inform(p.name+'  ·  Ещё два рецепта!');
}
function openFeasts(i=Math.min(4,Restaurant.dinners(player.house))){
    const b=player.house,f=Restaurant.feasts[i];
    if(!Restaurant.openFeast(b,i))return;
    previousPanel='';
    let html='<div class="evenings">'+Restaurant.feasts.map((o,j)=>
        '<button data-act="evening" data-index="'+j+'" aria-label="'+o.name+'" aria-pressed="'+(j===i)+'" '+
        (Restaurant.openFeast(b,j)?'':'disabled')+'><strong>'+(j+1)+'</strong>'+(j>Restaurant.dinners(b)?'<i class="lock"></i>':stars(b.medals[j]))+'</button>').join('')+'</div>';
    html+='<div class="ticket" style="--place:var(--yard4)"><b>'+objectives(f)+'</b><span>Три подачи. '+['Угли остывают медленно.','Сквозняк раздувает огонь. Следи за жаром.','Угли быстро остывают. Поддувай почаще.'][f.venue]+'</span></div>';
    html+='<div class="courses">'+f.courses.map((id,k)=>'<div>'+dishPhoto(id)+'<span><small>Подача '+(k+1)+'</small><b>'+Restaurant.dishes[id].name+'</b></span></div>').join('')+'</div>'+
        '<div class="prizeLine">'+(b.medals[i]?'Лучший счёт  '+fmt(b.best[i]):'Премия за первый успех '+currency(f.prize))+'</div>'+
        '<div class="houseActions">'+plain('building','← В ресторан','outline')+'<button class="primary" data-act="serveTable" data-index="'+i+'">Начать банкет</button></div>';
    openPanel('feasts','Ресторан   /   Банкет '+(i+1)+' из 5',f.name,html);
}
function startFeast(i){
    if(state!=='menu'||screen!=='feasts'||!Restaurant.openFeast(player.house,i))return;
    age(player);active={o:Restaurant.feasts[i],priorMode:mode,loyalty:bonus(player),sauce:0};
    mode=0;closePanel(false);launchOrder();
}
function houseSignal(action,i){
    if(action==='style')openStudio();
    else if(action==='suit')trySuit(i);
    else if(action==='preview')openHouse(i);
    else if(action==='building')openHouse();
    else if(action==='goCook'){
        mode=0;player.at=Math.min(player.cleared,11);commit();updateHub();openPrep();
    }else if(action==='menu'){
        previousPanel=screen;openCookbook();
    }else if(action==='chooseDish'){
        if(!Restaurant.pickDish(player.house,i))return true;
        const keep=previousPanel==='prep';
        if(!keep){mode=0;updateHub();}
        previousPanel='';commit();openPrep(keep);
    }else if(action==='expand')grow(i);
    else if(action==='dinners')openFeasts();
    else if(action==='evening')openFeasts(i);
    else if(action==='serveTable')startFeast(i);
    else return false;
    return true;
}
function resultGrowth(o,x){
    const el=$('growth'),b=player.house,ready=Restaurant.ready(player),k=x.kitchen;
    const next=Restaurant.places[b.tier+1],id=o.courses?o.courses[2]:active.dish;
    if(o.courses){
        const done=o.index===4&&x.passed;
        setText($('resultTag'),'Банкет '+(o.index+1)+'   /   '+o.name);
        setText($('resultTitle'),done?'Ресторан года':x.passed?'Банкет удался!':'Ещё чуть-чуть');
        setText($('moreLabel'),done?'В зал':x.passed?'Дальше':'Ещё раз');
        setText($('verdict'),!x.passed?objectives(o):done?(b.medals.every(n=>n===3)?'Пять банкетов и все 15 звёзд! Открыт костюм «Золотой шеф».':'Пять банкетов! Открыт костюм «Золотой шеф».'): 'Дальше  ·  '+Restaurant.feasts[o.index+1].name);
    }
    const line=o.courses&&o.index===4&&x.passed?'Примерить костюм':ready?'Можно открыть · '+next.short:k.signature.length?'Новое фирменное блюдо!':
        k.first.length?'Освоено блюд · '+Restaurant.mastered(b)+'/10':o.courses?'Банкеты · '+Restaurant.dinners(b)+'/5':
        next?'Дальше · '+next.short:'Твой ресторан';
    const sum=k.tips+k.food,sub=o.courses&&o.index===4&&x.fresh?'Уголёк поужинал и отдохнул':sum?'В том числе за блюда и чаевые +'+sum:
        next?'Моё дело · '+fmt(Math.min(player.money,next.cost))+' / '+fmt(next.cost)+' мон.':'Открыть зал';
    el.hidden=false;el.classList.toggle('ripe',ready);
    el.innerHTML=(ready?product(0):dishPhoto(id))+'<span><b>'+line+'</b><small>'+sub+'</small></span><strong>→</strong>';
    el.onclick=()=>{home();if(o.courses&&o.index===4&&x.passed)openStudio();else openHouse();};
}

function trySuit(i){
    if(screen!=='style'||(i!==-1&&!Restaurant.canWear(player.house,i)))return;
    const form=$('crest');
    form.dataset.suit=String(i);
    for(const btn of form.querySelectorAll('[data-act=suit]'))btn.setAttribute('aria-pressed',String(+btn.dataset.index===i));
}
function openStudio(){
    const b=player.house;
    previousPanel='house';
    let body='<form id="crest"><label for="brandName">Название шашлычной</label>'+
        '<input id="brandName" maxlength="18" placeholder="'+Restaurant.places[b.tier].name+'" autocomplete="off">'+
        '<div class="subhead"><h3>Форма для напарника</h3><button type="button" class="autoSuit" data-act="suit" data-index="-1">Лучшая из открытых</button></div>'+
        '<div class="garments">'+Restaurant.uniforms.map(f=>{
            const available=Restaurant.canWear(b,f.i),lock=f.tier===5?'5 банкетов':Restaurant.places[f.tier].short;
            return '<button type="button" data-act="suit" data-index="'+f.i+'" '+(available?'':'disabled')+'>'+
                '<i class="uniformThumb" style="--uniform:var(--'+f.art+')"></i><b>'+f.name+'</b>'+
                (available?'':'<small><i class="lock"></i>'+lock+'</small>')+'</button>';
        }).join('')+'</div><button type="submit" class="primary">Сохранить</button></form>';
    openPanel('style','Моё дело','Моя шашлычная',body);
    $('brandName').value=b.title;trySuit(b.suit);
    $('crest').onsubmit=e=>{
        e.preventDefault();
        const suit=Number(e.target.dataset.suit),name=Restaurant.title($('brandName').value);
        if(suit!==-1&&!Restaurant.canWear(b,suit))return;
        if(!name&&$('brandName').value.trim()){inform('Используй буквы или цифры');return;}
        b.title=name;b.suit=suit;
        commit();closePanel(false);animatePal('Как я выгляжу?');
    };
}
