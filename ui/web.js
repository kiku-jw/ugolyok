// Only the hosted release needs the app installer or the packed media loader.
let offlineReady=false,installerFailed=!( 'serviceWorker' in navigator);
async function fetchGame(){
    const res=await fetch('./game.bin?v=__DATA__');
    if(!res.ok)throw Error('Game download: '+res.status);
    const buffer=await res.arrayBuffer(), size=new DataView(buffer).getUint32(0,true);
    const list=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
    let at=4+size;
    for(const [key,length] of list){
        const chunk=new Uint8Array(buffer,at,length);
        EMBED[key]=key==='audio'?JSON.parse(new TextDecoder().decode(chunk)):chunk;
        at+=length;
    }
    if(at!==buffer.byteLength)throw Error('Incomplete game resources');
}
function offlineStatus(){
    if($('offlineHealth'))setText($('offlineHealth'),offlineReady?'Игра сохранена для запуска без сети.':installerFailed?'Этот браузер не смог сохранить игру для запуска без сети.':'Для запуска без сети дождись сохранения игры.');
}
async function installGame(){
    if(!('serviceWorker' in navigator))return;
    try{
        await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
        await navigator.serviceWorker.ready;
        offlineReady=true;
        offlineStatus();
    } catch(e){installerFailed=true;offlineStatus();console.warn('Offline mode unavailable',e);}
}
