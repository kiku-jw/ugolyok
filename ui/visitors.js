// Interactions for today's free service, the nine regulars and the counter display.
let calendarKey=-1, shopGuest=null, visitingFrom=false;
const faceStyle=i=>'--gx:'+(i%3)*50+'%;--gy:'+Math.floor(i/3)*50+'%';
const face=i=>'<i class="face" aria-hidden="true" style="'+faceStyle(i)+'"></i>';
const gift=i=>'<i class="souvenir g'+i+'" aria-hidden="true" style="'+faceStyle(i)+'"></i>';
const portrait=(el,i)=>el.style.cssText=faceStyle(i);
const tomorrow=v=>Guestbook.guests[Guestbook.who(v.d+1)];
const today=()=>Guestbook.plan(player.book);
function dayLine(v){
    return v.old?'Сувениры на месте!':v.tier?'Завтра зайдёт '+tomorrow(v).name+'!':v.guest.name+' ждёт заказ!';
}
function hubGuest(){
    const v=today(),b=player.book;
    calendarKey=v.d;
    const won=v.tier>0||v.old;
    portrait($('todayFace'),v.id);
    $('daily').classList.toggle('fresh',!won);
    setText($('dailyTitle'),won?'Гости':'Гость дня');
    $('daily').setAttribute('aria-label','Гость дня · '+v.guest.name+(won?' · Альбом':' · Новый заказ'));
    const item=$('keepsake');
    item.hidden=b.display<0;
    item.classList.toggle('gilded',b.display>=0&&b.gold[b.display]>0);
    if(item.dataset.show!==String(b.display)){
        item.dataset.show=b.display;
        item.innerHTML=b.display<0?'':gift(b.display);
        if(b.display>=0)item.setAttribute('aria-label',Guestbook.guests[b.display].gift+' · Сменить сувенир');
    }
}
function refreshDate(){
    if(document.hidden||state!=='menu')return;
    const current=Guestbook.day();
    if(calendarKey===current)return;
    updateHub();
    if(screen==='guest')openGuest();
    if(screen==='album')openAlbum();
}
function shieldReady(){return happy(player.pet);}
function openGuest(){
    age(player);visitingFrom=false;
    const b=player.book,v=shopGuest=today(),g=v.guest,n=Guestbook.count(b);
    const met=b.visits[v.id];
    const served=v.old||v.tier>0;
    const where=venues[v.venue].name;
    const speech=v.old?'Сегодня тренируемся. Альбом и награды сохранены.':v.tier?(met>1?'Спасибо, как всегда вкусно!':g.thanks):v.line;
    const reward=served?'Сувенир в альбоме':met?'За встречу':'В подарок';
    const ready=shieldReady(),pet=player.pet.name;
    const req='Подай '+v.serve+' из '+v.rounds*3+(v.rounds>1?', включая обе ★':', включая ★');
    const best=v.best?'Рекорд '+fmt(v.best):'Попытки бесплатны';
    const button=served?'Ещё раз':'Жарить';
    const faceTier=v.tier===2?'Золотой заказ':served?'Заказ готов':'Гость дня';
    openPanel('guest',faceTier+'   /   '+where,g.name,
      '<div class="visitCard">'+
      '<div class="visitPhoto">'+face(v.id)+'<b>'+g.job+'</b></div>'+
      '<div class="visitNotes"><p class="quotation">«'+speech+'»</p>'+
      '<div class="giftLine">'+gift(v.id)+'<div><small>'+reward+'</small><b>'+g.gift+'</b></div>'+
      (served?'':currency(45))+'</div></div></div>'+
      '<div class="visitGoals"><div class="ruleLine"><i>★</i><div><b>'+req+'</b><small>Шампур со звездой жарится быстрее'+(v.rounds>1?'. В каждой партии он свой.':'.')+'</small></div></div>'+
      '<div class="ruleLine">'+product(2)+'<b>'+v.target+'</b><em>'+(v.tier===2?'Бонус получен':v.old?'Тренировка':'+15 монет')+'</em></div>'+
      '<button class="ruleLine helpPet" data-act="guestCare">'+product(8)+'<span>'+pet+(ready?' даёт один щит':' поможет, если позаботиться')+'</span><strong>'+(ready?'✓':'Уход →')+'</strong></button></div>'+
      '<div class="visitBar"><button class="toAlbum" data-act="album">'+product(1)+'<span>Альбом <b>'+n+'/9</b></span></button>'+
      '<button class="primary" id="visitStart" data-act="visitStart"><span data-icon="play"></span><span>'+button+'</span></button></div>'+
      '<div class="minorRow guestFoot"><span>'+best+'</span><span>Завтра · '+tomorrow(v).name+'</span></div>');
}
function openAlbum(focus=-1){
    const b=player.book,current=today();
    let id=Number.isInteger(focus)&&focus>=0&&focus<9?focus:b.display<0?current.id:b.display;
    const chosen=Guestbook.guests[id],seen=b.visits[id]>0,marked=b.display===id;
    const n=Guestbook.count(b),all=Guestbook.total(b);
    const sub=seen?b.visits[id]===1?chosen.thanks:chosen.lines[Math.min(2,b.visits[id]-1)]:
        id===current.id?'Загляни сегодня. Гость ждёт свой заказ.':'Угости этого гостя, чтобы получить сувенир.';
    const next=Array.from({length:9},(_,i)=>i).find(i=>Guestbook.who(current.d+i)===id);
    const date=new Date();date.setDate(date.getDate()+next);
    const time=next===0?'Сегодня':next===1?'Завтра':date.toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
    const choose=seen?plain('placeGift',marked?'Убрать с прилавка':'На прилавок',marked?'outline':'outline selected'):
        id===current.id?plain('guest','К заказу →','outline selected'):'<span class="guestDate">'+time+'</span>';
    const cards=Guestbook.guests.map(g=>{
        const meets=b.visits[g.i],here=g.i===id;
        return '<button data-act="inspect" data-index="'+g.i+'" class="polaroid'+(here?' inspect':'')+(meets?' met':'')+
         '" aria-label="'+g.name+(meets?' · Встреч '+meets:' · Ждёт знакомства')+'" aria-pressed="'+here+'">'+face(g.i)+
         '<span>'+g.name+'</span>'+(meets?'<i class="meetingCount">'+(b.gold[g.i]?'★ ':'')+Math.min(3,meets)+'/3</i>':'')+'</button>';
    }).join('');
    openPanel('album','Сувениры   /   '+n+' из 9','Наши гости',
        '<div class="albumBody"><div class="contactGrid">'+cards+'</div>'+
        '<div class="souvenirSpot'+(seen?' obtained':'')+'"><div class="giftArt">'+gift(id)+'</div>'+
        '<div class="giftWords"><h3>'+chosen.gift+'</h3><small>'+chosen.name+' · '+(seen?'Встреч '+b.visits[id]+' · ★ '+b.gold[id]:chosen.job)+'</small><p>'+sub+'</p></div>'+
        choose+'</div></div>'+
        '<div class="minorRow"><span>Встречи · '+all+'   /   У каждого гостя три истории</span>'+((seen||id!==current.id)?plain('guest','Гость дня →','minor'):'')+'</div>',true);
    inside().dataset.selected=id;
    if(focus>=0)inside().querySelector('.inspect').focus({preventScroll:true});
}
function placeGift(){
    const id=Number(inside().dataset.selected),b=player.book;
    if(screen!=='album'||!b.visits[id])return;
    b.display=b.display===id?-1:id;
    commit();closePanel(false);updateHub();
    if(b.display>=0){
        animatePal('Отличный выбор!');
        $('keepsake').animate?.([{transform:'translateY(-40%) scale(.92)'},{transform:'translateY(2%)'},{transform:'translateY(0)'}],{duration:320});
    }
}
function startVisit(){
    if(state!=='menu'||screen!=='guest'||openDialog!=='sheet')return;
    if(!shopGuest||shopGuest.d!==Guestbook.day()){openGuest();inform('Новый день, новый гость');return;}
    age(player);
    const v=shopGuest;
    active={visit:v,o:v,priorMode:mode,shield:+shieldReady(),sauce:0,loyalty:0};
    mode=0;
    closePanel(false);
    if(zoneArt!==v.venue){
        zoneArt=v.venue;
        renderer().scene?.(photos[venues[zoneArt].art]);
    }
    launchOrder();
}
function nextOrder(){
    const guest=active?.visit;
    home();
    if(guest)openGuest();
    else openPrep();
}
function visitSignal(name,i){
    if(name==='guest')openGuest();
    else if(name==='album')openAlbum();
    else if(name==='inspect')openAlbum(i);
    else if(name==='placeGift')placeGift();
    else if(name==='visitStart')startVisit();
    else if(name==='guestCare'){visitingFrom=true;openPet();}
    else return false;
    return true;
}
function visitGoal(v){
    const score=v.test==='ideal'?view[6]:v.test==='hot'?view[20]:view[4];
    const label={ideal:'В центр',hot:'В жаре',chain:'Серия'}[v.test];
    return 'Подать '+Math.min(view[5],v.serve)+'/'+v.serve+'   ·   '+label+' '+Math.min(score,v.value)+'/'+v.value;
}
function visitResults(v,r){
    r.special=view[38];r.chain=view[4];
    const x=Guestbook.finish(player,v,r);
    afterOrder=x;commit();
    const g=v.guest,lost=r.special<v.rounds;
    let title=!x.passed?'Ещё чуть-чуть':x.gold?'Золотой заказ':x.found?'Новый сувенир!':'Заказ готов!';
    setText($('resultTitle'),title);
    setText($('resultTag'),'Гость дня   /   '+g.name);
    setText($('paid'),'+'+x.coins);
    setText($('total'),r.served+' / '+v.rounds*3);
    setText($('precision'),r.ideal);setText($('optimal'),r.hot);
    setText($('finalPoints'),fmt(r.points));setText($('highTag'),x.best?'Рекорд':'Очки');
    $('stars').innerHTML=face(v.id);
    setText($('verdict'),!x.passed?(lost?'Нужен шампур со звездой в каждой партии.':'Подай минимум '+v.serve+' из '+v.rounds*3+'.'):
        x.fresh?'«'+(x.found?g.thanks:'С каждым разом всё вкуснее!')+'»':
        x.starPaid?'Ещё 15 монет за мастерство!':x.eligible?'Лучший счёт за сегодня  ·  '+fmt(player.book.best):'Тренировка завершена');
    const info=$('todayResult');
    $('visitReward').hidden=!x.passed;
    info.innerHTML=gift(v.id)+'<span><b>'+g.gift+'</b><small>'+(x.found?'<i class="placed">На прилавке · </i>':'')+'Альбом '+Guestbook.count(player.book)+'/9 →</small></span>';
    info.onclick=()=>{home();openAlbum(v.id);};
    const current=Guestbook.day(),changed=current>v.d;
    const next=Guestbook.guests[Guestbook.who(changed?current:v.d+1)];
    const teaser=$('nextGuest');
    teaser.hidden=!x.eligible;
    teaser.innerHTML=face(next.i)+'<span><small>'+(changed?'Уже здесь':'Завтра')+'</small><b>'+next.name+'</b></span>';
    teaser.onclick=()=>{
        home();
        if(today().id===next.i)openGuest();
        else openAlbum(next.i);
    };
    setText($('moreLabel'),x.passed&&player.book.tier===2?'К гостям':'Ещё раз');
    setText($('speak'),title+'. Монеты '+x.coins);
    return x;
}
