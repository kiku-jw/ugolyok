// The plaza, food stall, counter, route and pet all operate on the same save.
let player,storeOK=true,badSave=false,screen='',shopTab=0,chosen=0,zoneArt=-1;
let washLeft=0,petJoy=0,petMessage='',noteTimer=0,importCandidate=null,previousPanel='';
let afterOrder=null,active=null;
const orderInfo=()=>mode?endless:levels[player.at];
const inside=()=>$('inside');
const product=i=>'<i class="item" data-art="'+i+'" aria-hidden="true"></i>';
const currency=n=>'<span class="coins">'+product(2)+'<b>'+fmt(n)+'</b></span>';
const slash=()=>'<span class="slashes"></span>';
const plain=(name,label,css='')=>'<button data-act="'+name+'" class="'+css+'">'+label+'</button>';
const needBars=()=>{
    const labels=['Сытость','Бодрость','Чистота'];
    return ['food','rest','clean'].map((k,i)=>'<div class="need m'+i+'"><div><b>'+labels[i]+'</b><strong id="val-'+k+'"></strong></div><div class="track"><span id="bar-'+k+'"></span></div></div>').join('');
};
function stars(n){
    return '<span class="starSet" aria-label="'+n+' из 3 звёзд">'+Array.from({length:3},(_,i)=>'<i class="star '+(n>i?'shine':'')+'"></i>').join('')+'</span>';
}
function paintItems(el=document){
    for(const tile of el.querySelectorAll('[data-art]')){
        const k=Number(tile.dataset.art);
        tile.style.backgroundPosition=(k%4)*100/3+'% '+Math.floor(k/4)*100/3+'%';
    }
}
function inform(line){
    clearTimeout(noteTimer);
    const n=$('notice');setText(n,line);
    n.hidden=true;void n.offsetWidth;n.hidden=false;
    noteTimer=setTimeout(()=>n.hidden=true,2050);
}
function ding(notes,volume=.086){
    if(!audio)return;
    audio.unlock().then(()=>notes.forEach((n,i)=>audio.note(n,volume,i*.074)));
}
function loadLife(){
    player=newProfile();
    try{
        const data=localStorage.getItem(SAVE_KEY)??localStorage.getItem(OLD_SAVE_KEY);
        if(data){
            try{player=readProfile(JSON.parse(data));}
            catch{badSave=true;storeOK=false;}
        }
    }catch{storeOK=false;}
    if(!badSave)commit();
}
function commit(){
    age(player);
    if(!badSave){
        try{localStorage.setItem(SAVE_KEY,JSON.stringify(player));storeOK=true;}catch{storeOK=false;}
    }
    $('nosave').hidden=storeOK;
    if(badSave)setText($('nosave'),'Нужна копия прогресса · Открыть');
}
function exportSave(){
    age(player);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(player,null,2)],{type:'application/json'}));
    link.download='Ugolyok-'+new Date().toISOString().slice(0,10)+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
function speakPet(){
    const b=player.pet;
    if(b.nap)return 'Тс-с… Я сплю';
    if(petJoy>Date.now())return petMessage;
    if(Restaurant.ready(player))return ['Откроем тележку?','Пора во дворик!','Построим веранду?','Нас ждёт ресторан!'][player.house.tier];
    if(b.food<50)return 'Угости угольком!';
    if(b.clean<50)return 'Смоем золу?';
    if(b.rest<50)return 'Я бы вздремнул…';
    if(!player.plays&&b.bond===0)return 'Я '+b.name+'. Зажжём?';
    if(player.book.day===Guestbook.day()&&player.book.tier)return dayLine(today());
    if(player.cleared>=12||player.plays%2===1)return dayLine(today());
    if(player.cleared===4)return 'Чувствуешь бриз?';
    if(player.cleared===8)return 'Тут холодно. Поддувай!';
    return ['Вместе вкуснее!', 'Я помогу с жаром!', 'Разжигаем угли?', 'Время шашлыка!'][player.plays%4];
}
function refreshPal(){
    const b=player.pet;
    const pose=b.nap?'sleep':petJoy>Date.now()?'joy':!happy(b)?'low':'ready';
    for(const pic of document.querySelectorAll('.pal')){
        if(pic.dataset.pose!==pose)pic.dataset.pose=pose;
    }
    setText($('say'),speakPet());setText($('nick'),b.name);
    setText($('mood'),bonus(player)?'+'+bonus(player)+'%':b.nap?'Спит':'Уход');
    $('mood').classList.toggle('tired',!bonus(player));
    if(openDialog!=='sheet'||screen!=='pet')return;
    for(const k of ['food','rest','clean']){
        const val=Math.round(b[k]);setText($('val-'+k),val+'%');$('bar-'+k).style.width=val+'%';
    }
    const t=petRank(b);
    setText($('bond'),friendship[t]+'  ·  '+b.bond+(t===3?'':' / '+[20,55,115][t]));
    setText($('bonusLine'),bonus(player)?'С заказов +'+bonus(player)+'% монет':'Доведи все шкалы до 50% и разбуди питомца для бонуса');
    setText($('petLine'),washLeft?'Лопни пузырьки  ·  '+washLeft:speakPet());
    setText($('sleepLabel'),b.nap?'Разбудить · '+Math.ceil((b.nap-Date.now())/1000)+' c':'Спать · 30 c');
    inside().querySelector('[data-act=nap]').disabled=washLeft>0;
    setText($('woodQty'),'×'+player.stock.wood);
    for(const el of inside().querySelectorAll('[data-care]'))el.disabled=!!b.nap || washLeft>0;
}
function updateHub(){
    age(player);
    const o=orderInfo(),place=mode?Math.floor(player.at/4):o.venue;
    const homePlace=Restaurant.places[player.house.tier];
    if(zoneArt!==homePlace.art){
        zoneArt=homePlace.art;
        app.style.setProperty('--counter','var(--'+zoneArt+')');
        if(renderer)renderer().scene?.(photos[zoneArt]);
        redraw=true;
    }
    const canGrow=Restaurant.ready(player);
    $('house').classList.toggle('ripe',canGrow);
    setText($('houseRank'),canGrow?'↑':(player.house.tier+1)+'/5');
    $('house').setAttribute('aria-label','Моё дело. '+homePlace.name+(canGrow?'. Можно расширить':''));
    app.dataset.tier=player.house.tier;
    app.style.setProperty('--uniform','var(--'+Restaurant.uniform(player.house).art+')');
    const f=nextFeast(),label=player.house.title?'«'+player.house.title+'»':homePlace.name;
    setText($('lvl'),f?f.index+1:mode?'∞':player.at+1);
    setText($('venue'),f?'Банкет в зале':venues[place].name);
    setText($('stageName'),f?f.name:o.name);
    setText($('play').lastElementChild,f?'К банкету':'К мангалу');
    setText($('shortGoal'),mode?'До первой ошибки':label+'   ·   '+(f?'Банкеты '+Restaurant.dinners(player.house)+' из 5':'Уровень '+(o.i+1)+' из 12'));
    setText($('money'),fmt(player.money));setText($('balance'),fmt(player.money));
    setText($('progress'),player.cleared+' / 12');
    $('wallet').setAttribute('aria-label','Магазин. Монеты '+player.money);
    hubGuest();refreshPal();
}
function animatePal(message){
    petJoy=Date.now()+2100;petMessage=message;
    const target=$('petCard')||$('buddy');
    const spark=document.createElement('span');spark.className='popHearts';
    spark.innerHTML=product(3)+product(3)+product(3);paintItems(spark);
    target.append(spark);setTimeout(()=>spark.remove(),1300);
    refreshPal();ding([7,12,16]);
}
function takeCare(what){
    const b=player.pet;
    if(what==='wash'&&!washLeft&&b.clean<99.5&&!b.nap){
        washLeft=4;
        $('foam').innerHTML=[0,1,2,3].map(n=>'<button class="bubble b'+n+'" data-act="pop" aria-label="Лопнуть пузырёк"></button>').join('');
        ding([5,9]);refreshPal();return;
    }
    if(what==='wood'&&!player.stock.wood){previousPanel='pet';openShop(0);return;}
    const start=b.bond,wasNap=b.nap,reply=care(player,what);
    if(b.bond>start||wasNap&&!b.nap)animatePal(reply);
    else if(!b.nap)inform(reply);
    else ding([9,5,0]);
    commit();refreshPal();
}
function washPop(btn){
    if(!washLeft||!btn.isConnected)return;
    btn.remove();ding([14+(4-washLeft)*2],.115);
    washLeft--;
    if(!washLeft){
        const message=care(player,'wash');commit();animatePal(message);
    }else refreshPal();
}
function openPanel(page,tag,name,body,keep=false){
    const same=screen===page&&openDialog==='sheet';
    const scroll=keep&&same?inside().scrollTop:0;
    screen=page;
    $('sheet').dataset.page=page;
    setText($('sheetName'),name);setText($('sheetTag'),tag);
    $('funds').hidden=!['shop','prep','house','feasts'].includes(page);
    setText($('balance'),fmt(player.money));
    inside().innerHTML=body; paintItems(inside());
    for(const n of inside().querySelectorAll('[data-icon]'))icon(n,n.dataset.icon);
    if(openDialog!=='sheet')modal('sheet');
    inside().scrollTop=scroll;
    if(!same)$('closeSheet').focus({preventScroll:true});
}
function closePanel(back=true){
    const go=back?previousPanel:'';
    const guestBack=back&&visitingFrom&&screen==='pet'&&!go;
    if(!back||guestBack)visitingFrom=false;
    washLeft=0;screen='';previousPanel='';importCandidate=null;
    $('notice').hidden=true;
    if(guestBack){openGuest();return;}
    if(go==='pause'){modal('paused');inside().replaceChildren();powerHUD();return;}
    if(go==='prep'){openPrep(true);return;}
    if(go==='house'){openHouse();return;}
    if(go==='pet'){openPet();return;}
    if(go==='help'){openHelp();return;}
    modal('');inside().replaceChildren();
    if(state==='menu')updateHub();
}
function openPet(){
    age(player);washLeft=0;
    const b=player.pet;
    openPanel('pet','Твой напарник',b.name,
      '<div class="petGrid"><div id="petCard"><span class="coalFoot"></span><button class="pal" id="caress" data-act="cuddle" aria-label="Погладить"></button><div id="foam"></div><span id="petLine"></span></div>'+
      '<div class="stats"><div class="bondLine">'+product(3)+'<strong id="bond"></strong></div>'+needBars()+
      '<div id="bonusLine"></div></div></div>'+
      '<div class="careRow">'+
      '<button data-act="eat" data-care>'+product(7)+'<b>Покормить</b><small>+30 · бесплатно</small></button>'+
      '<button data-act="wash" data-care>'+product(15)+'<b>Помыть</b><small>Лопни пузырьки</small></button>'+
      '<button data-act="nap"><span class="moon"></span><b id="sleepLabel"></b><small>Для бодрости</small></button>'+
      '<button data-act="wood" data-care>'+product(7)+'<b>Лакомство</b><small>Вишня <span id="woodQty"></span></small></button>'+
      '</div><div class="minorRow">'+plain('rename','Изменить имя','minor')+plain('snacks','За лакомством →','minor')+'</div>');
    refreshPal();
}
function renamePal(){
    previousPanel='pet';
    openPanel('name','Твой напарник','Как его зовут?',
        '<form id="naming"><label for="petName">До 12 букв или цифр</label><input id="petName" autocomplete="off" maxlength="12" required><button type="submit" class="primary">Сохранить</button></form>');
    const input=$('petName');input.value=player.pet.name;
    $('naming').onsubmit=e=>{
        e.preventDefault();
        if(!input.value.trim())return;
        player.pet.name=cleanName(input.value);commit();petJoy=0;closePanel();ding([0,7,12]);
    };
    input.focus();input.select();
}
function openShop(tab=0,keep=false){
    shopTab=tab;
    const midway=state==='grill';
    const groups=['Запасы','Суперсилы','Улучшения'];
    let html=midway?'': '<div class="switches">'+groups.map((n,i)=>plain('tab'+i,n,tab===i?'selected':'')).join('')+'</div>';
    html+='<div class="wares">'+goods.slice(tab*3,tab*3+3).map(it=>{
        const n=player.stock[it.key],own=it.bit&&(player.gear&it.bit);
        const buyBtn=qty=>'<button class="buy" data-act="buy" data-key="'+it.key+'" data-n="'+qty+'" aria-label="Купить '+it.name+' ×'+qty+' за '+qty*it.price+'" '+
         ((qty*it.price>player.money||(!it.bit&&n+qty>stockLimit))?'disabled':'')+'>'+
         (it.bit?'Купить':('+'+qty))+' '+currency(it.price*qty)+'</button>';
        return '<article class="ware"><div class="artWell">'+product(it.art)+'</div><div class="wareText">'+
          '<h3>'+it.name+'</h3><small>'+(it.bit?'Навсегда':'В запасе <b>'+n+'</b>')+'</small><p>'+it.desc+'</p></div>'+
          '<div class="purchase">'+(own?'<strong class="purchased">✓ Куплено</strong>':buyBtn(1)+(it.bit?'':buyBtn(3)))+'</div></article>';
    }).join('')+'</div>';
    html+=midway?'<div class="minorRow"><span>Время остановлено</span>'+plain('back','К паузе →','minor')+'</div>':'<div class="minorRow"><span>Монеты за заказы</span>'+plain(previousPanel?'back':'toPrep',previousPanel?'Вернуться':'К заказу →','minor')+'</div>';
    openPanel('shop',midway?'Пауза':'Лавка у мангала',midway?'Суперсилы':'Магазин',html,keep);
}
function spend(button){
    const key=button.dataset.key,n=Number(button.dataset.n),i=pantry[key];
    if(!buy(player,key,n)){inform('Проверь монеты и запас');return;}
    commit();if(state==='menu')updateHub();openShop(shopTab,true);
    const item=inside().querySelector('[data-key="'+key+'"]')?.closest('article');
    if(item)item.classList.add('bought');
    if(!i.bit)inside().querySelector('[data-key="'+key+'"][data-n="'+n+'"]')?.focus({preventScroll:true});
    ding([7,12,19],.1);inform(i.name+'  '+(i.bit?'✓':'+'+n)+'   ·   −'+i.price*n+' мон.');
    $('funds').animate?.([{transform:'scale(1.15)'},{transform:'scale(1)'}],{duration:345});
}
function openMap(){
    let html='<div class="regions">';
    for(const [idx,zone] of venues.entries()){
        html+='<div class="region" style="--place:var(--'+zone.art+')"><h3>'+zone.name+'</h3><div class="stepsMap">';
        for(const o of levels.slice(idx*4,idx*4+4)){
            const lock=o.i>player.cleared;
            html+='<button class="milestone '+(!mode&&o.i===player.at?'current':'')+'" data-act="level" data-index="'+o.i+'" aria-label="Уровень '+(o.i+1)+' '+o.name+'" '+(lock?'disabled':'')+'>'+
                   '<b>'+(o.i+1)+'</b>'+(lock?'<span class="lock"></span>':stars(player.stars[o.i]))+'</button>';
        }
        html+='</div></div>';
    }
    html+='</div><div class="minorRow"><span>Звёзды  '+player.stars.reduce((a,b)=>a+b,0)+' / 36</span>'+plain('infinite','∞  На вылет →','minor')+'</div>';
    openPanel('levels','Пройдено '+player.cleared+' из 12','Уровни',html);
}
function pickLevel(i){
    if(i!==12&&(!levels[i]||i>player.cleared))return;
    mode=+(i===12);
    if(!mode)player.at=i;
    commit();updateHub();openPrep();
}


function openPrep(keep=false){
    const o=orderInfo(),zone=venues[mode?Math.floor(player.at/4):o.venue];
    if(!keep)chosen=0;
    age(player);
    let headline=mode?'Рекорд '+fmt(player.records[12]):'Уровень '+(o.i+1)+'  /  '+zone.name;
    let html='<div class="ticket" style="--place:var(--'+zone.art+')"><b>'+objectives(o)+'</b><span>'+zone.note+'</span></div>'+prepDish()+
        '<div class="subhead"><h3>Маринад</h3>'+plain('foodShop','Докупить →','minor')+'</div><div class="sauces">';
    for(let i=0;i<3;i++){
        const s=sauces[i],empty=i&&!player.stock[s.key];
        html+='<button class="sauce '+(chosen===i?'checked':'')+'" data-act="recipe" data-index="'+i+'" aria-pressed="'+(chosen===i)+'">'+product(s.art)+
                '<span class="shelf">'+(i?(empty?'Купить':'×'+player.stock[s.key]):'∞')+'</span><b>'+s.name+'</b><small>'+s.desc+'</small></button>';
    }
    html+='</div><div class="prepNote">'+product(11)+
        '<span>Держи <b>165–215°</b> кнопками «−» и «+». Получишь 4 монеты за каждую подачу в этом диапазоне.</span></div>'+
        '<div class="orderFoot">'+plain('armShop',product(10)+'<b>1+'+player.stock.ice+'</b>'+product(8)+'<b>'+player.stock.shield+'</b>'+product(9)+'<b>'+player.stock.chef+'</b>','stockNums')+
        '<button class="primary" id="grillStart" data-act="start"><span data-icon="play"></span><span>Жарить</span></button></div>';
    openPanel('prep',headline,o.name,html,keep);
    inside().querySelector('.stockNums').setAttribute('aria-label','Докупить суперсилы');
}
function openHelp(){
    openPanel('help','Держи жар','Как играть',
      '<div class="howGrid"><div class="howRow">'+product(13)+
      '<div><h3>Два нажатия на шампур</h3><p>Когда метка в золотой зоне, нажми на шампур или клавишу 1, 2, 3. Так ты его перевернёшь. Поймай зону второй раз, чтобы подать. Белая середина даёт идеальное попадание.</p>'+
      '<div class="rail demo"><div class="yellow"><i></i></div><div class="needle"></div></div></div></div>'+
      '<div class="howRow">'+product(11)+'<div><h3>Следи за температурой</h3><p>«+» или ↑ раздувает угли, «−» или ↓ приглушает. При 165–215° каждая подача даёт дополнительные монеты. Чем жарче, тем быстрее движутся метки.</p></div></div>'+
      '<div class="howRow">'+product(0)+'<div><h3>Открой ресторан</h3><p>Выбери блюдо перед сменой и выполни заказ, чтобы освоить рецепт. После трёх удачных заказов блюдо станет фирменным и принесёт по 2 монеты за каждый шампур. В разделе «Моё дело» открывай новые места с чаевыми и рецептами. В ресторане сможешь принимать банкеты.</p></div></div>'+
      '<div class="howRow">'+product(9)+'<div><h3>Применяй суперсилы</h3><p>Пробел замедляет жар. Первый заряд в каждой партии бесплатный. R включает щит от одного подгорания. E включает автоповара на 4,5 секунды. Esc ставит игру на паузу.</p></div></div>'+
      '<div class="howRow">'+product(3)+'<div><h3>Ухаживай за напарником</h3><p>Сытый, чистый и бодрый питомец даёт от 15 до 30% к выручке. Больше дружбы — выше бонус. Еда, мыло и сон всегда доступны бесплатно.</p></div></div>'+
      '<div class="howRow">'+face(Guestbook.who(Guestbook.day()))+'<div><h3>Встречай гостя дня</h3><p>В каждой партии подай шампур со звездой. За первое выполнение получишь 45 монет и сувенир нового гостя. За дополнительную цель — ещё 15 монет один раз в день. Попытки не тратят запасы. Сытый, бодрый и чистый питомец даёт щит. Новый гость приходит в местную полночь. Пропуск дня ничего не отнимает.</p></div></div>'+
      '<div class="howRow">'+product(1)+'<div><h3>Заработай три звезды</h3><p>Выполни заказ, подай все шампуры и попади в центр хотя бы 4, 7 или 11 раз за одну, две или три партии. Подай минимум половину шампуров в нужном жаре.</p></div></div></div>'+
      (typeof installGame==='function'?'<div class="howRow">'+product(0)+'<div><h3>Установи на телефон</h3><p>На iPhone в Safari нажми «Поделиться» → «На экран Домой». Если спросят, включи «Открыть как веб-приложение». В Chrome на Android выбери «Установить приложение». Первый раз открой игру с домашнего экрана с интернетом.</p><small id="offlineHealth"></small></div></div>':'')+
      '<div class="subhead"><h3>Твой прогресс</h3><span>'+fmt(player.served)+' подано</span></div><p class="saveInfo">'+
      (storeOK?'Сохраняется в этом браузере. Скачай копию для переноса на другое устройство.':'Хранилище недоступно. Скачай копию перед закрытием игры.')+
      '</p><div class="saveButtons">'+plain('export','Скачать копию','outline')+plain('import','Загрузить копию','outline')+'</div>');
    if(typeof offlineStatus==='function')offlineStatus();
}
async function loadBackup(){
    const f=$('loadSave').files?.[0];$('loadSave').value='';
    if(!f)return;
    try{
        if(f.size>64000)throw Error('Слишком большой файл');
        const data=readProfile(JSON.parse(await f.text()));
        if(state!=='menu'||screen!=='help'||openDialog!=='sheet')return;
        importCandidate=data;previousPanel='help';
        openPanel('import','Перенос сохранения','Загрузить копию?',
          '<p class="saveInfo">Текущий прогресс в этом браузере будет заменён. В копии питомец '+data.pet.name+', пройдено '+data.cleared+' из 12, монет '+data.money+'. Заведение — '+Restaurant.places[data.house.tier].name.toLowerCase()+', освоено блюд '+Restaurant.mastered(data.house)+' из 10.</p><div class="saveButtons">'+
          plain('back','Отмена','outline')+plain('confirm','Загрузить','outline selected')+'</div>');
    }catch{inform('Это не сохранение «Держи жар»');}
}
function sheetClick(e){
    const btn=e.target.closest('button[data-act]');
    if(!btn||btn.disabled||!inside().contains(btn))return;
    const action=btn.dataset.act,idx=Number(btn.dataset.index);
    if(action==='start'){start();return;}
    if(action==='buy'){spend(btn);return;}
    if(action==='pop'){washPop(btn);return;}
    if(action==='cuddle'){if(!player.pet.nap)animatePal('Мне щекотно!');return;}
    if(['eat','wash','wood','nap'].includes(action)){takeCare(action);return;}
    ding([7],.048);
    if(visitSignal(action,idx)||houseSignal(action,idx))return;
    switch(action){
        case 'tab0':case 'tab1':case 'tab2':openShop(+action.slice(-1));break;
        case 'foodShop':case 'armShop':previousPanel='prep';openShop(action==='foodShop'?0:1);break;
        case 'snacks':previousPanel='pet';openShop(0);break;
        case 'toPrep':openPrep();break;
        case 'level':pickLevel(idx);break;
        case 'infinite':pickLevel(12);break;
        case 'recipe':
            if(idx>0 && player.stock[sauces[idx].key]<1){previousPanel='prep';openShop(0);return;}
            chosen=idx;
            for(const r of inside().querySelectorAll('.sauce')){
                const selected=+r.dataset.index===chosen;
                r.classList.toggle('checked',selected);r.setAttribute('aria-pressed',String(selected));
            }
            break;
        case 'rename':renamePal();break;
        case 'back':closePanel();break;
        case 'export':exportSave();break;
        case 'import':$('loadSave').click();break;
        case 'confirm':
            if(importCandidate){
                player=importCandidate;badSave=false;mode=0;petJoy=0;commit();closePanel(false);
                inform('Прогресс восстановлен');ding([0,7,12]);
            }
            break;
    }
}
function attachYard(){
    loadLife();paintItems();
    for(const [id,fn] of Object.entries({
        house:()=>openHouse(),levelTop:()=>nextFeast()?openFeasts():openMap(),route:openMap,shop:()=>openShop(0),wallet:()=>openShop(0),
        look:openPet,buddy:openPet,daily:openGuest,keepsake:()=>openAlbum(),play:openMainOrder,how:openHelp,nosave:openHelp
    }))$(id).onclick=()=>{
        if(state!=='menu'||openDialog)return;
        previousPanel='';ding([0,7],.066);fn();
    };
    $('loadSave').onchange=loadBackup;
    $('closeSheet').onclick=()=>closePanel();
    inside().addEventListener('click',sheetClick);
    $('again').onclick=()=>{
        if(active?.o.courses){
            const i=active.o.index+(afterOrder.passed?1:0);
            home();if(i>=Restaurant.feasts.length)openHouse(4);else openFeasts(i);return;
        }
        if(active?.visit&&afterOrder.passed&&player.book.tier===2){home();openAlbum();return;}
        nextOrder();
    };
    $('restart').onclick=nextOrder;
    document.addEventListener('visibilitychange',refreshDate);
    $('stockPause').onclick=restock;
    $('moreHeat').onclick=()=>tend(1);
    $('lessHeat').onclick=()=>tend(-1);
    $('protect').onclick=()=>ability(1);
    $('master').onclick=()=>ability(2);
    window.addEventListener('pagehide',commit);
    let previousPose='';
    setInterval(()=>{
        if(document.hidden||state!=='menu')return;
        refreshDate();
        const was=player.pet.nap;age(player);
        if(was&&!player.pet.nap){commit();animatePal('Я выспался!');}
        const pose=player.pet.nap||screen==='pet'||petJoy>Date.now()?'live':speakPet()+'-'+bonus(player);
        if(pose!==previousPose||pose==='live'){refreshPal();previousPose=pose;}
    },390);
    updateHub();
}
function handleSheetKey(e){
    if(openDialog!=='sheet')return false;
    if(e.code==='Escape'){e.preventDefault();closePanel();return true;}
    if(e.code==='Enter' && screen==='prep' && (document.activeElement===$('closeSheet')||document.activeElement===document.body)){
        e.preventDefault();start();return true;
    }
    return false;
}
function attempt(){
    const o=orderInfo(),sauce=sauces[chosen];
    age(player);
    if(!sauce||chosen&&!player.stock[sauce.key]){
        chosen=0;openPrep();inform('Выбери доступный маринад');return false;
    }
    if(chosen)player.stock[sauce.key]--;
    active={o,loyalty:bonus(player),sauce:chosen,dish:player.house.dish};
    commit();
    closePanel(false);
    return true;
}
function tend(direction){
    if(state!=='grill'||openDialog)return;
    engine.air(direction);engine.snapshot();drain();updateHUD();
}
function restock(){
    if(state!=='grill'||active.visit)return;
    previousPanel='pause';openShop(1);
}
function ability(index){
    if(state!=='grill'||openDialog)return;
    const key=['ice','shield','chef'][index];
    const free=index===0 && view[11]===1;
    if(view[9]||view[15]||view[16]>=0||(index===0&&view[10])||(index===1&&view[19])||(index===2&&view[18]))return;
    if(active.visit){
        if(!free&&(index!==1||!active.shield))return;
    }else if(!free&&!player.stock[key]){restock();return;}
    const success=free?engine.focus():engine.power(index);
    if(!success)return;
    if(!free&&index!==1&&!active.visit){player.stock[key]--;commit();}
    if(index===1){ding([0,7,14]);inform('Щит спасёт от одного подгорания');}
    engine.snapshot();drain();updateHUD();
}
function extraSignal(type,i){
    if(type===11){
        if(active.visit)active.shield=0;
        else {player.stock.shield=Math.max(0,player.stock.shield-1);commit();}
        inform('Щит спас шампур '+(i+1));audio.play('cool',.66);particleHit(i,23,.6);
    }else if(type===12){
        ding([0,4,7,12,16]);inform(player.pet.name+' у мангала на 4,5 с');
        engine.burst(.5,.8,54,.89);
    }else if(type===13){
        audio.play(i?'fire':'cool',.40,i?1.58:1.76);
        if(i)engine.burst(.41,.72,26,.70);
    }
}
function powerHUD(){
    const held=!!view[9]||view[15]||view[16]>=0;
    const hot=view[17],inRange=hot>=165&&hot<=215;
    setText($('temp'),(inRange?Math.round(hot):hot<165?Math.floor(hot):Math.ceil(hot))+'°');
    $('degrees').style.setProperty('--temp',100*(hot-100)/186+'%');
    $('degrees').dataset.type=inRange?'ok':hot<165?'cold':'hot';
    $('moreHeat').disabled=held||hot>=286;$('lessHeat').disabled=held||hot<=100;
    const remain=t=>t.toFixed(1).replace('.',',')+' c';
    const o=active.o;
    $('pilot').hidden=!view[18]||view[16]>=0;
    setText($('pilotWord'),player.pet.name+' готовит');
    let line=[];
    if(!mode)line.push('Цель '+o.serve+' из '+o.rounds*3);
    if(!mode&&o.perfect)line.push(view[6]>=o.perfect?'В центр ✓':'В центр '+view[6]+'/'+o.perfect);
    if(!mode&&o.hot)line.push(view[20]>=o.hot?'Жар ✓':'Жар '+view[20]+'/'+o.hot);
    if(!o.hot&&!o.perfect)line.push('Жар 165–215°');
    if(active.visit){
        setText($('specialCount').querySelector('b'),'★ '+view[38]+'/'+active.o.rounds);
        setText($('goals'),visitGoal(active.visit));
    }else setText($('goals'),line.join('  ·  '));
    const slots=[
        ['cool','coolLabel','coolNum',view[10]>0?remain(view[10]):'Замедлить',view[10]>0,(active.visit?0:player.stock.ice)+view[11]],
        ['protect','guardLabel','guardNum',view[19]?'Защита':'Щит',!!view[19],active.visit?active.shield:player.stock.shield],
        ['master','chefLabel','chefNum',view[18]>0?remain(view[18]):'Автоповар',view[18]>0,player.stock.chef]
    ];
    for(const [key,label,count,name,on,amount] of slots){
        const b=$(key);
        b.classList.toggle('engaged',on);b.classList.toggle('empty',!amount&&!on);
        b.disabled=held||on||!!(active.visit&&!amount);
        setText($(label),name);setText($(count),amount);
        b.setAttribute('aria-label',name+' · '+amount);
    }
}
function settleOrder(){
    const {o,sauce,loyalty}=active;
    const r={points:view[2],served:view[5],ideal:view[6],burnt:view[7],hot:view[20],rounds:view[1]};
    age(player);
    if(active.visit)return visitResults(active.visit,r);
    if(o.courses)r.parts=o.courses.map((_,i)=>({served:view[72+3*i],ideal:view[73+3*i],hot:view[74+3*i]}));
    const x=settle(player,o,r,sauce,loyalty,active.dish);
    afterOrder=x;
    commit();
    const complete=x.passed&&o.i===11&&!o.courses;
    const headline=mode?(r.served>6?'Хорошая серия':'Огонь победил'):complete?'Мастер мангала':x.star===3?'Идеальный жар':x.passed?'Заказ готов!':r.served?'Ещё чуть-чуть':'Всё сгорело';
    setText($('resultTitle'),headline);
    setText($('resultTag'),mode?'На вылет   /   Партия '+view[1]:'Уровень '+(o.i+1)+'   /   '+o.name);
    setText($('paid'),'+'+fmt(x.coins));
    setText($('total'),mode?r.served:r.served+' / '+o.rounds*3);
    setText($('precision'),r.ideal);setText($('optimal'),r.hot);
    setText($('finalPoints'),fmt(r.points));setText($('highTag'),x.best?'Рекорд':'Очки');
    $('stars').innerHTML=mode?'':stars(x.star);paintItems($('stars'));
    const paid=x.prize?'Премия +'+x.prize+' уже в кассе. ':'';
    const message=o.courses?'':mode?'Лучшая серия  ·  '+view[4]+'   /   Рекорд  '+fmt(player.records[12]):
        !x.passed?'Цель  ·  '+objectives(o):complete?(player.house.tier<4?'Все 12 уровней пройдены! Доведи своё дело до ресторана.':'Все 12 уровней пройдены! В зале ждут гости.'):
        paid+'Дальше  ·  '+levels[o.i+1].name;
    setText($('verdict'),message);
    setText($('moreLabel'),x.passed&&!complete?'Дальше':'Ещё раз');
    resultGrowth(o,x);
    setText($('speak'),$('resultTitle').textContent+'. Монеты '+x.coins);
    return x;
}
