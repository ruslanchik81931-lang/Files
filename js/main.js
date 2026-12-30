import * as THREE from './three.module.js';
import { faceTextures, canLabelTex, clamp, lerp, dist2d } from './util.js';
import * as AUmod from './audio.js';
import { buildWorld, APT_Y } from './world.js';
import { buildMenuScene, buildChairScene } from './scenes.js';
import { buildSema, poseSema } from './sema.js';

const $ = id => document.getElementById(id);
const AU = AUmod.AU;
const settings = { sens:1, fov:78, shake:0.7, subs:true, quality:'med' };
let shakeAmt = 0;

// ── загрузка текстур ──
const TL = new THREE.TextureLoader();
function photo(name){ const t=TL.load('img/'+name); t.colorSpace=THREE.SRGBColorSpace; return t; }
const TEX = {
  corridor:photo('corridor.jpg'), stairs49:photo('stairs49.jpg'), door5051:photo('door5051.jpg'),
  lobby:photo('lobby.jpg'), lift:photo('lift.jpg'), doors:photo('doors.jpg'), building:photo('building.jpg'),
  snow:photo('snow.jpg'), building2:photo('building2.jpg'), building3:photo('building3.jpg'), wide:photo('wide.jpg'),
};
const faceImgReady = new Promise(res=>{ const im=new Image(); im.onload=()=>res(); im.onerror=()=>res(); im.src='img/sema_face.jpg'; });

// ── рендер ──
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth/innerHeight, 0.05, 500);
camera.position.set(0,1.6,6);

addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });

const clock = new THREE.Clock();
let G = 0; // глобальное время анимаций

// ── игровое состояние ──
let state = 'boot'; // boot intro menu chair wake play jumpscare dead finale ending
let paused = false;
let overlay = null; // settings/howto поверх меню
const player = {
  pos:new THREE.Vector3(-9.4, APT_Y, 4.7), vy:0, yaw:-Math.PI/2, pitch:0,
  stamina:100, stamDelay:0, bobPhase:0, stepAcc:0, grounded:true,
  hidden:false, spot:null, boostT:0, drinks:0, groundedY:APT_Y,
};
const sema = { parts:null, pos:new THREE.Vector3(-14,APT_Y,0), yaw:0, phase:0, mode:'dormant', path:[], wp:0,
  detect:0, lastSeen:null, lastSeenT:-99, loseT:0, lookT:0, waitT:0, sawHide:null, heardGasp:null, active:false, stride:0, repathT:0 };
let timerRun = 0, timerStarted = false, knockDone = false, doorBroke = false, escaped = false;
let wakeT = 0, jumpT = 0, finaleT = 0, finaleDone = false;
let lastScream = '';
let menuMouse = {x:0,y:0};
let ambientPick = 'halloween';
let encounter = { floor:12 };

let W, menuSceneRef, chairSceneRef, semaMenu, semaGame, giant, finaleSoldiers=[], chaseCars=[], canProp;
let gameScene;

async function init(){
  await faceImgReady;
  const face = faceTextures(); faceImgReady.face = face; AUmod._face=face; AUmod._faceNormal=face.tex;
  // сцена меню
  menuSceneRef = buildMenuScene(TEX);
  semaMenu = buildSema(face);
  menuSceneRef.semaAnchor.add(semaMenu.root);
  // чёрная комната
  chairSceneRef = buildChairScene();
  // игровая сцена
  gameScene = new THREE.Scene();
  gameScene.background = new THREE.Color(0xaeb6ba);
  gameScene.fog = new THREE.Fog(0xaeb6ba, 30, 130);
  const sun = new THREE.DirectionalLight(0xdfe8ee, 2.4);
  sun.position.set(45,80,35); sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-55; sun.shadow.camera.right=55; sun.shadow.camera.top=70; sun.shadow.camera.bottom=-30;
  sun.shadow.camera.far=220; sun.shadow.bias=-0.0006;
  gameScene.add(sun); gameScene.add(sun.target); sun.target.position.set(-5,10,15);
  W = buildWorld(TEX);
  gameScene.add(W.group); gameScene.add(camera);
  semaGame = buildSema(face);
  W.group.add(semaGame.root);
  sema.parts = semaGame;
  // гигант для финала
  giant = buildSema(face);
  giant.root.scale.setScalar(17);
  giant.root.position.set(-26,0,-4);
  giant.root.rotation.y = Math.PI/2;
  W.group.add(giant.root);
  poseSema(giant,'idle',0,0);
  // солдаты ТЦК для финальной кат-сцены
  for(let i=0;i<2;i++){
    const fig = W.simpleFigure(0x3d5a26,0x2e4419,0xf2c9a4,0x3d5a26,'helmet');
    fig.group.visible=false; W.group.add(fig.group); finaleSoldiers.push(fig);
  }
  // машины конвоя за буханкой
  for(let i=0;i<3;i++){
    const c=new THREE.Group();
    const m=new THREE.MeshStandardMaterial({color:[0x74553a,0x4a4f55,0x6b2e2e][i],roughness:0.5,metalness:0.4});
    const b=new THREE.Mesh(new THREE.BoxGeometry(4.4,1.5,1.9),m); b.position.y=0.85; c.add(b);
    const cab=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.9,1.7),new THREE.MeshStandardMaterial({color:0x141a20,roughness:0.2})); cab.position.set(-0.2,1.85,0); c.add(cab);
    [[-1.5,0.9],[1.5,0.9],[-1.5,-0.9],[1.5,-0.9]].forEach(p=>{ const w=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.36,0.2,12),new THREE.MeshStandardMaterial({color:0x111111})); w.rotation.x=Math.PI/2; w.position.set(p[0],0.36,p[1]); c.add(w); });
    c.visible=false; W.group.add(c); chaseCars.push(c);
  }
  // банка в руке камеры (анимация питья)
  canProp = new THREE.Group();
  const canMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,0.16,16), new THREE.MeshStandardMaterial({map:canLabelTex(),roughness:0.3,metalness:0.4,emissive:0x0a3d4d,emissiveIntensity:0.6}));
  canProp.add(canMesh);
  canProp.position.set(0.34,-0.42,-0.55); canProp.rotation.z=0.25; canProp.visible=false;
  camera.add(canProp);
  W.onBoom = (pos)=>{ AUmod.synthExplosion(pos); };

  $('loading').style.display='none';
  $('black-start').style.display='block';
  state='boot';
  requestAnimationFrame(loop);
}
init().catch(e=>{ $('loading').textContent='ошибка загрузки: '+e.message; console.error(e); });

// ───────────────────────────────────────────── UI HELPERS ─────────────
let subTimer=null;
function showSubtitle(text, dur=4.5){
  if(!settings.subs) return;
  const el=$('subtitle'); el.textContent=text; el.classList.remove('hidden');
  clearTimeout(subTimer); subTimer=setTimeout(()=>el.classList.add('hidden'), dur*1000);
}
function setObjective(t){ $('objective').textContent=t; }
function fmtTime(s){
  const m=Math.floor(s/60), sec=Math.floor(s%60), ms=Math.floor((s%1)*1000);
  return String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0')+'.'+String(ms).padStart(3,'0');
}
function lockPointer(){
  const tryLock=()=>{ try{ const p=canvas.requestPointerLock({unadjustedMovement:true}); if(p&&p.catch) return p.catch(()=>{ try{ return canvas.requestPointerLock(); }catch(e){} }); }catch(e){ try{ canvas.requestPointerLock(); }catch(_){} } return null; };
  const r=tryLock();
  if(r&&r.catch) r.catch(()=>setTimeout(()=>{ if((state==='play'||state==='wake')&&!document.pointerLockElement) tryLock(); },1350));
}
function unlockPointer(){ if(document.pointerLockElement) document.exitPointerLock(); }

// ───────────────────────────────────────────── ВВОД ─────────────
const keys=new Set();
let breathState=null;
addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if(state==='play'||state==='wake'){
    if(e.code==='KeyE'){
      if(player.hidden) exitHide();
      else interact();
    }
    if(player.hidden && breathState) breathKey(e.code);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('mousemove',e=>{
  menuMouse.x=(e.clientX/innerWidth)*2-1; menuMouse.y=(e.clientY/innerHeight)*2-1;
  if(document.pointerLockElement===canvas && (state==='play') && !player.hidden && !paused){
    player.yaw -= e.movementX*0.0021*settings.sens;
    player.pitch = clamp(player.pitch - e.movementY*0.0021*settings.sens, -1.45, 1.45);
  }
});
canvas.addEventListener('click',()=>{ if((state==='play'||state==='wake')&&!document.pointerLockElement&&!paused) lockPointer(); });
document.addEventListener('pointerlockchange',()=>{
  const locked = document.pointerLockElement===canvas;
  if(!locked && (state==='play'||state==='wake') && !paused && !player._noPause){
    paused=true; $('pause').classList.remove('hidden');
    AUmod.setMusicDuck(true);
  }
  if(locked){ paused=false; $('pause').classList.add('hidden'); AUmod.setMusicDuck(state!=='menu'?false:overlay==='settings'); }
});

// ───────────────────────────────────────────── ЗАСТАВКА / МЕНЮ ─────────────
$('black-start').addEventListener('click', async ()=>{
  if(state!=='boot') return;
  state='intro';
  $('black-start').classList.add('hidden');
  await AUmod.initAudio(); AUmod.resumeAudio();
  AUmod.playAir();
  const wrap=$('intro'); wrap.classList.remove('hidden');
  const txt=$('helium-text'); txt.innerHTML='';
  const word='HELIUM STUDIOS';
  [...word].forEach(ch=>{ const s=document.createElement('span'); s.textContent=ch===' '?'\u00A0':ch; txt.appendChild(s); });
  const spans=txt.querySelectorAll('span');
  spans.forEach((s,i)=>setTimeout(()=>s.classList.add('on'), 500+i*130));
  setTimeout(()=>$('helium-sub').classList.add('on'), 500+word.length*130);
  setTimeout(()=>{ spans.forEach((s,i)=>setTimeout(()=>s.classList.add('fly'), i*70));
    setTimeout(()=>$('helium-sub').classList.add('on'),0); }, 5200);
  setTimeout(()=>{ wrap.classList.add('hidden'); startMenu(); }, 7600);
  wrap.addEventListener('click',()=>{ if(state==='intro'){ state='menu-skip'; wrap.classList.add('hidden'); startMenu(); } },{once:true});
});
function startMenu(){
  state='menu';
  $('menu').classList.remove('hidden');
  AUmod.playMusicEl('menu'); AUmod.fadeMusicTo(AU.settings.music,1.5);
  buildPolaroids();
}
function buildPolaroids(){
  const host=$('menu-photos'); host.innerHTML='';
  const items=[
    ['corridor.jpg','подъезд • 12 этаж','6%','62%','-4deg'],
    ['stairs49.jpg','тут ремонт…','82%','10%','5deg'],
    ['lobby.jpg','вестибюль','86%','66%','-6deg'],
    ['wide.jpg','дом №7','4%','8%','3deg'],
    ['sema_face.jpg','СЁМА (беги!)','78%','40%','2deg'],
  ];
  for(const [f,cap,x,y,r] of items){
    const fig=document.createElement('figure'); fig.className='polaroid';
    fig.style.left=x; fig.style.top=y; fig.style.setProperty('--r',r);
    fig.innerHTML=`<img src="img/${f}" alt=""><figcaption>${cap}</figcaption>`;
    host.appendChild(fig);
  }
}

// ───────────────────────────────────────────── НАСТРОЙКИ ─────────────
function bindSetting(id, vid, fmt, apply){
  const el=$(id);
  const upd=()=>{ const v=parseFloat(el.value); if(vid) $(vid).textContent=fmt(v); apply(v); };
  el.addEventListener('input',upd); upd();
}
bindSetting('set-music','set-music-v',v=>Math.round(v)+'%',v=>{ AU.settings.music=v/100; if(AU.ctx&&!overlayPausedDuck()) AU.musicGain.gain.setTargetAtTime(v/100,AU.ctx.currentTime,0.1); $('pause-music').value=v; });
bindSetting('set-sfx','set-sfx-v',v=>Math.round(v)+'%',v=>{ AU.settings.sfx=v/100; if(AU.ctx) AU.sfxGain.gain.setTargetAtTime(v/100,AU.ctx.currentTime,0.1); });
bindSetting('set-heart','set-heart-v',v=>Math.round(v)+'%',v=>{ AU.settings.heart=v/100; });
bindSetting('set-sens','set-sens-v',v=>(v/100).toFixed(1)+'×',v=>{ settings.sens=v/100; });
bindSetting('set-fov','set-fov-v',v=>Math.round(v)+'°',v=>{ settings.fov=v; camera.fov=v; camera.updateProjectionMatrix(); });
bindSetting('set-shake','set-shake-v',v=>Math.round(v)+'%',v=>{ settings.shake=v/100; });
$('set-quality').addEventListener('change',e=>applyQuality(e.target.value));
$('set-subs').addEventListener('change',e=>{ settings.subs=e.target.value==='on'; });
function overlayPausedDuck(){ return overlay==='settings'||paused; }
function applyQuality(q){
  settings.quality=q;
  const pr = q==='high'? Math.min(devicePixelRatio,2) : q==='med'? Math.min(devicePixelRatio,1.5) : 1;
  renderer.setPixelRatio(pr);
  const sh = q!=='low';
  renderer.shadowMap.enabled=sh;
  [gameScene,menuSceneRef?.scene,chairSceneRef?.scene].forEach(sc=>{ if(sc) sc.traverse(o=>{ if(o.material) o.material.needsUpdate=true; }); });
}
$('pause-music').addEventListener('input',e=>{ $('set-music').value=e.target.value; $('set-music').dispatchEvent(new Event('input')); });

$('btn-settings').addEventListener('click',()=>{ overlay='settings'; $('settings-panel').classList.remove('hidden'); AUmod.setMusicDuck(true); });
$('btn-settings-close').addEventListener('click',()=>{ overlay=null; $('settings-panel').classList.add('hidden'); AUmod.setMusicDuck(false); });
$('btn-howto').addEventListener('click',()=>{ overlay='howto'; $('howto-panel').classList.remove('hidden'); AUmod.setMusicDuck(true); });
$('btn-howto-close').addEventListener('click',()=>{ overlay=null; $('howto-panel').classList.add('hidden'); AUmod.setMusicDuck(false); });
$('btn-pause-menu')?.addEventListener('click',()=>toMenu());
$('btn-resume').addEventListener('click',()=>lockPointer());

// ───────────────────────────────────────────── СТУЛ / СТАРТ ─────────────
document.querySelectorAll('.amb-btn').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.amb-btn').forEach(x=>x.classList.remove('active'));
  b.classList.add('active'); ambientPick=b.dataset.amb; AUmod.setAmbient(ambientPick);
}));
$('btn-play').addEventListener('click',()=>{
  state='chair';
  $('menu').classList.add('hidden');
  $('chair-screen').classList.remove('hidden');
  AUmod.fadeMusicTo(0,1.6);
  setTimeout(()=>AUmod.stopMusicEl('menu'),1800);
  AUmod.setAmbient(ambientPick);
});
$('btn-ready').addEventListener('click',()=>{
  AUmod.fadeAmbientOut(1.1);
  $('chair-screen').classList.add('hidden');
  startRun();
});
function startRun(){
  resetRun();
  $('hud').classList.remove('hidden');
  state='wake'; wakeT=0;
  lockPointer();
  $('fade-black').style.opacity=1;
  setTimeout(()=>{ $('fade-black').style.opacity=0; },80);
}
function resetRun(){
  timerRun=0; timerStarted=false; knockDone=false; doorBroke=false; escaped=false;
  player.pos.set(-9.4,APT_Y+0.85,4.7); player.vy=0; player.yaw=-Math.PI/2; player.pitch=0;
  player.stamina=100; player.hidden=false; player.spot=null; player.boostT=0; player.drinks=0; player._noPause=false;
  $('energy-count').textContent='0';
  for(const e of W.energies){ e.taken=false; e.mesh.visible=true; }
  // Сёма спит за дверью на площадке 12 этажа
  semaGame.root.visible=true;
  sema.pos.set(-14,APT_Y,-3.8); sema.yaw=0; sema.mode='dormant'; sema.active=false;
  semaGame.faceMat.map=AUmod._faceNormal||semaGame.faceMat.map; semaGame.faceMat.needsUpdate=true;
  sema.detect=0; sema.sawHide=null; sema.heardGasp=null; sema.lastSeen=null;
  // дверь цела
  W.breakT=-1; W.entranceOpen=false; W.entranceDoor.pivot.visible=true; W.entranceDoor.pivot.rotation.y=0; W.entranceDoor.fallen.visible=false;
  // финал сброс
  W.tearing=false; W.tearT=0; W.towerL.rotation.set(0,0,0); W.towerL.position.set(-10.25,0,0);
  W.towerR.rotation.set(0,0,0); W.towerR.position.set(4.25,0,0);
  if(W.entranceBlock) W.entranceBlock.position.x=-13;
  W.debris.forEach(d=>d.visible=false);
  W.exitDoors.L.rotation.y=0; W.exitDoors.R.rotation.y=0;
  const van=W.van.group; van.position.copy(W.vanStartPos); van.rotation.set(0,W.vanStartRot,0);
  W.van.doorL.rotation.y=0; W.van.doorR.rotation.y=0;
  W.farHouses.forEach(h=>{ h.rotation.set(0,0,0); h.userData.fall=0; h.userData.broken=false; });
  giant.root.position.set(-26,0,-4); giant.root.rotation.set(0,Math.PI/2,0); giant.root.scale.setScalar(17);
  finaleSoldiers.forEach(f=>f.group.visible=false);
  chaseCars.forEach(c=>c.visible=false);
  W.events.forEach(ev=>ev.shown=false);
  if(breathState) endBreath();
  AUmod.heartStop();
  canProp.visible=false;
  setObjective('☀ проснись… встань с кровати');
  $('boost-hud').classList.add('hidden');
  $('danger-eye').classList.add('hidden');
}

// ───────────────────────────────────────────── ВЗАИМОДЕЙСТВИЕ ─────────────
function hiddenSpotFront(spot){
  const p=spot.pos.clone();
  const fy=spot.rotY||0;
  if(spot.type==='wardrobe') p.x+=Math.sin(fy)*0.95, p.z+=Math.cos(fy)*0.95;
  if(spot.type==='underbed'){ p.z+=1.35; }
  if(spot.type==='tub'){ p.x-=1.1; }
  return p;
}
function nearestInteract(){
  if(player.hidden) return null;
  let best=null,bd=1.95;
  for(const s of W.hiding){
    const d=dist2d(player.pos.x,player.pos.z,s.pos.x,s.pos.z);
    if(d<bd){ bd=d; best={kind:'hide',spot:s}; }
  }
  if(best) return best;
  for(const e of W.energies){
    if(e.taken) continue;
    const d=dist2d(player.pos.x,player.pos.z,e.pos.x,e.pos.z);
    if(d<1.7) return {kind:'energy',e};
  }
  if(dist2d(player.pos.x,player.pos.z,W.balconyDoorPos.x,W.balconyDoorPos.z)<2.1) return {kind:'balcony'};
  return null;
}
function interact(){
  const it=nearestInteract(); if(!it) return;
  if(it.kind==='hide') enterHide(it.spot);
  else if(it.kind==='energy') drinkEnergy(it.e);
  else if(it.kind==='balcony'){ showSubtitle('🔒 Балкон закрыт. Заперто наглухо. Даже Сёма отсюда не выйдет.'); }
}
function drinkEnergy(e){
  e.taken=true; e.mesh.visible=false; player.drinks++;
  $('energy-count').textContent=String(player.drinks);
  player.boostT=6; player.stamina=100;
  AUmod.synthDrink();
  $('boost-hud').classList.remove('hidden');
  player._drinkT=0; canProp.visible=true;
  showSubtitle('⚡ SЁMA ENERGY! БЕГИ! СЁМА НЕ УСПЕЕТ!',2.2);
}
function enterHide(spot){
  // заметил ли Сёма, как ты прячешься?
  const d=sema.pos.distanceTo(player.pos);
  if(sema.active && d<9 && sema.mode!=='chase'){
    const toP=Math.atan2(player.pos.x-sema.pos.x, player.pos.z-sema.pos.z);
    let da=Math.abs(((toP-sema.yaw+Math.PI*3)%(Math.PI*2))-Math.PI);
    if(da<1.3 && losClear(sema.pos,player.pos)) sema.sawHide=spot.id;
  }
  player.hidden=true; player.spot=spot;
  player.pos.copy(spot.pos); player.pos.y=APT_Y;
  // куда смотрим из укрытия
  if(spot.type==='wardrobe') player.yaw=spot.rotY+Math.PI/2*0; // двери смотрят по rotY группы
  if(spot.type==='wardrobe') player.yaw = -spot.rotY; // подправим ниже явной таблицей
  const yawMap={ward1:Math.PI/2, ward2:-Math.PI/2, ward3:0};
  if(spot.type==='wardrobe') player.yaw=yawMap[spot.id]??0;
  if(spot.type==='underbed') player.yaw=Math.PI; // на юг из-под кровати (к стене)… развернём к комнате ниже
  if(spot.type==='underbed') player.yaw=0;
  if(spot.type==='tub') player.yaw=-Math.PI/2;
  player.pitch= spot.type==='tub'? -0.35 : spot.type==='underbed'? -0.08 : 0;
  // затемнение
  $('fade-black').style.opacity = spot.type==='underbed'?0.62 : spot.type==='wardrobe'?0.45 : 0.25;
  AUmod.heartStart();
  startBreath();
  $('prompt').classList.add('hidden');
  showSubtitle(`🙈 Ты в укрытии (${spot.label}). [E] — вылезти. Дыши… в такт…`,3);
}
function exitHide(){
  if(!player.spot) return;
  const front=hiddenSpotFront(player.spot);
  player.hidden=false; const sp=player.spot; player.spot=null;
  player.pos.set(front.x,APT_Y,front.z);
  player.yaw={ward1:Math.PI/2,ward2:-Math.PI/2,ward3:0}[sp.id]??player.yaw;
  if(sp.type==='underbed') player.yaw=0;
  if(sp.type==='tub') player.yaw=-Math.PI/2;
  $('fade-black').style.opacity=0;
  endBreath();
  AUmod.heartStop();
  showSubtitle('👀 Вылез… только тихо…');
}

// ───────────────────────────────────────────── МИНИ-ИГРА ДЫХАНИЯ ─────────────
const BREATH_KEYS=[{code:'ArrowUp',label:'↑'},{code:'ArrowDown',label:'↓'},{code:'ArrowLeft',label:'←'},{code:'ArrowRight',label:'→'}];
function startBreath(){
  breathState={idx:0,seq:[],timer:0,failLock:0,phase:Math.random(),zones:[]};
  newBreathSeq();
  $('breath-ui').classList.remove('hidden');
}
function endBreath(){
  breathState=null; $('breath-ui').classList.add('hidden');
}
function newBreathSeq(){
  const pool=[...BREATH_KEYS]; const seq=[];
  let last=null;
  for(let i=0;i<4;i++){ let k; do{ k=pool[(Math.random()*4)|0]; }while(k===last); last=k; seq.push(k); }
  breathState.seq=seq; breathState.idx=0; breathState.timer=0;
  breathState.zones=[[0.08,0.2],[0.42,0.54],[0.74,0.86]];
  const track=$('breath-track');
  track.style.background=`linear-gradient(90deg,#2a0000 0%,#2a0000 8%,#f5f5f5 8%,#f5f5f5 20%,#5c0d0d 20%,#5c0d0d 42%,#f5f5f5 42%,#f5f5f5 54%,#2a0000 54%,#2a0000 74%,#f5f5f5 74%,#f5f5f5 86%,#2a0000 86%)`;
  renderBreathKeys();
}
function renderBreathKeys(){
  const host=$('breath-keys'); host.innerHTML='';
  breathState.seq.forEach((k,i)=>{
    const d=document.createElement('div'); d.className='bkey'+(i===breathState.idx?' next':i<breathState.idx?' done':'');
    d.textContent=k.label; d.id='bkey-'+i; host.appendChild(d);
  });
}
function breathMarkerPos(){ // пинг-понг 0..1
  const p=breathState.phase%2; return p<1?p:2-p;
}
function breathKey(code){
  if(!breathState || breathState.failLock>0) return;
  const need=breathState.seq[breathState.idx]; if(!need) return;
  if(code===need.code){
    breathState.idx++;
    const el=$('bkey-'+(breathState.idx-1)); if(el){ el.classList.remove('next'); el.classList.add('done'); }
    if(breathState.idx>=4){
      // идеальное дыхание: Сёма успокаивается
      if(sema.mode==='investigate'){ sema.mode='patrol'; sema.path=[]; }
      newBreathSeq();
    } else {
      const nx=$('bkey-'+breathState.idx); if(nx) nx.classList.add('next');
    }
  } else {
    // ОШИБКА — громкий вздох!
    breathState.failLock=1.1;
    const el=$('bkey-'+breathState.idx); if(el){ el.classList.add('bad'); setTimeout(()=>el.classList.remove('bad'),450); }
    AUmod.playAt('breathScream', player.pos.clone().setY(APT_Y+1.2), 1, 1);
    showSubtitle('😱 ТЫ ГРОМКО ВЗДОХНУЛ! СЁМА УСЛЫШАЛ!',3);
    emitNoise(player.pos,13,true);
    shakeAmt=Math.max(shakeAmt,0.5);
    setTimeout(()=>{ if(breathState) newBreathSeq(); },900);
  }
}
function updateBreath(dt, semaDist){
  if(!breathState) return;
  const near = sema.active && semaDist<9.5;
  $('breath-ui').classList.toggle('hidden', !near && !player.hidden);
  if(!near){ return; }
  const lvl=clamp(1-semaDist/11,0.15,1);
  breathState.phase += dt*(0.55+lvl*0.85);
  const pos=breathMarkerPos()*100;
  $('breath-heart').style.left=pos+'%';
  $('breath-heart').style.transform=`translate(-50%,-52%) scale(${1+((breathState.phase%1)<0.12?0.45:0)})`;
  breathState.failLock=Math.max(0,breathState.failLock-dt);
  // клавиши меняются постоянно, пока Сёма рядом
  const hard = semaDist<5.5 || W.roomOf(sema.pos.x,sema.pos.z)===W.roomOf(player.pos.x,player.pos.z);
  breathState.timer+=dt;
  if(breathState.timer>(hard?4.2:6.5)){ newBreathSeq(); }
}

// ───────────────────────────────────────────── СЛУХ / ШУМ ─────────────
function emitNoise(pos, radius, hard=false){
  if(!sema.active) return;
  const d=dist2d(sema.pos.x,sema.pos.z,pos.x,pos.z);
  if(d>radius) return;
  if(sema.mode==='chase') return;
  if(hard && player.hidden && player.spot) sema.heardGasp=player.spot.id;
  sema.mode='investigate'; sema.waitT=0;
  sema.path=W.findPath(sema.pos.x,sema.pos.z,pos.x,pos.z); sema.wp=0;
}

// ───────────────────────────────────────────── КОЛЛИЗИИ / ЗРЕНИЕ ─────────────
function collide(pos, radius, feetY){
  for(const c of W.colliders){
    if(W.entranceOpen && c===W.entranceCollider) continue;
    if(state==='finale' && c===W.exitCollider) continue;
    if(feetY+1.65<=c.y1+0.02 || feetY>=c.y2-0.02) continue;
    const nx=clamp(pos.x,c.x1,c.x2), nz=clamp(pos.z,c.z1,c.z2);
    const dx=pos.x-nx, dz=pos.z-nz, d2=dx*dx+dz*dz;
    if(d2<radius*radius){
      if(d2>1e-6){ const d=Math.sqrt(d2); pos.x=nx+dx/d*radius; pos.z=nz+dz/d*radius; }
      else { pos.x=c.x2+radius; }
    }
  }
}
function segAABB(ax,az,bx,bz,c){
  const dx=bx-ax, dz=bz-az; let t0=0,t1=1;
  if(Math.abs(dx)<1e-9){ if(ax<c.x1||ax>c.x2) return false; }
  else { let ta=(c.x1-ax)/dx, tb=(c.x2-ax)/dx; if(ta>tb)[ta,tb]=[tb,ta]; t0=Math.max(t0,ta); t1=Math.min(t1,tb); if(t0>t1) return false; }
  if(Math.abs(dz)<1e-9){ if(az<c.z1||az>c.z2) return false; }
  else { let ta=(c.z1-az)/dz, tb=(c.z2-az)/dz; if(ta>tb)[ta,tb]=[tb,ta]; t0=Math.max(t0,ta); t1=Math.min(t1,tb); if(t0>t1) return false; }
  return true;
}
function losClear(a,b){
  for(const c of W.colliders){
    if(c.y2<APT_Y+0.4) continue; // только стены квартиры по высоте глаз
    if(c.y1>APT_Y+2.4) continue;
    if(W.entranceOpen && c===W.entranceCollider) continue;
    if(segAABB(a.x,a.z,b.x,b.z,c)) return false;
  }
  return true;
}

// ───────────────────────────────────────────── ИИ СЁМЫ ─────────────
const PATROL_CENTERS=[[-7.5,4.5],[-7.5,-4.5],[3,4.5],[8.5,-1],[-1,5],[0.3,-4],[-8,0],[5.3,0],[8.5,4.5]];
function semaSetPathTo(x,z){ sema.path=W.findPath(sema.pos.x,sema.pos.z,x,z); sema.wp=0; }
function updateSema(dt){
  const P=sema.parts;
  semaGame.root.position.copy(sema.pos);
  semaGame.root.rotation.y=sema.yaw; // модель смотрит локально +z, yaw у нас тоже от +z
  if(sema.mode==='dormant'){ poseSema(P,'creepy',0,G); return; }
  if(!sema.active) return;
  const inAptPlayer = player.pos.x>-11.4 && player.pos.x<11.4 && player.pos.z>-7.4 && player.pos.z<7.4 && player.pos.y>32;
  const dP = sema.pos.distanceTo(player.pos);
  // ── восприятие ──
  let visible=false;
  if(!escaped || inAptPlayer){
    const hideR = player.hidden? ({wardrobe:2.1,underbed:1.35,tub:2.3}[player.spot?.type]||2) : 10.5;
    if(dP<hideR){
      const toP=Math.atan2(player.pos.x-sema.pos.x, player.pos.z-sema.pos.z);
      let da=Math.abs(((toP-sema.yaw+Math.PI*3)%(Math.PI*2))-Math.PI);
      const facingMax = player.hidden? 2.6 : 1.35;
      if(da<facingMax && (player.hidden || losClear(sema.pos,player.pos))) visible=true;
      if(player.hidden && dP<0.9 && da<2.8) visible=true;
    }
  }
  if(visible){
    sema.lastSeen=player.pos.clone(); sema.lastSeenT=timerRun; sema.loseT=0;
    const rate = player.hidden? 0.55 : dP<3? 3.2 : dP<6? 1.7 : 1.0;
    sema.detect=Math.min(1.4, sema.detect+dt*rate);
  } else {
    sema.detect=Math.max(0, sema.detect-dt*0.55);
  }
  const eyeEl=$('danger-eye');
  if(sema.detect>0.25 && !player.hidden){ eyeEl.classList.remove('hidden'); eyeEl.textContent = sema.mode==='chase'? '👁 СЁМА ВИДИТ ТЕБЯ — БЕГИ!!!' : '👁 СЁМА ЧТО-ТО ПОДОЗРЕВАЕТ…'; }
  else if(player.hidden && dP<6) { eyeEl.classList.remove('hidden'); eyeEl.textContent='👁 СЁМА РЯДОМ… НЕ ДЫШИ…'; }
  else eyeEl.classList.add('hidden');

  if(sema.detect>=1 && sema.mode!=='chase'){
    sema.mode='chase';
    showSubtitle('😱 СЁМА УВИДЕЛ ТЕБЯ!!! БЕГИ!!! [Shift] + [E] энергетики!',3.5);
    AUmod.synthRoar();
    shakeAmt=Math.max(shakeAmt,0.7);
    if(player.hidden){ // вытаскивает из укрытия
      sema.heardGasp=player.spot.id; sema.mode='checkhide';
    }
  }
  // ── выбор цели по состоянию ──
  let speed=0, targetPos=null, arriveDist=0.45;
  const inShaftSema = sema.pos.x<-11;
  if(escaped && sema.pos.x>=-11.2){ // Сёма выбегает в подъезд следом за тобой
    sema.pos.set(-14, 33, clamp(player.pos.z,-3,3));
    sema.pos.y = W.groundHeight(-14, sema.pos.z, 33) ?? 33;
  }
  if(sema.mode==='chase'){
    if(timerRun-sema.lastSeenT>3.5 && dP>4){ sema.mode='search'; sema.waitT=0; semaSetPathTo(sema.lastSeen?.x||player.pos.x, sema.lastSeen?.z||player.pos.z); }
    else {
      speed = inShaftSema? 6.1 : 5.15;
      targetPos = escaped? player.pos : (sema.lastSeen||player.pos);
      if(!escaped){ sema.repathT-=dt; if(sema.repathT<=0){ sema.repathT=0.45; semaSetPathTo(targetPos.x,targetPos.z); } }
    }
  }
  if(sema.mode==='search'){
    speed=3.1;
    if(!sema.path.length || sema.wp>=sema.path.length){ sema.waitT+=dt; if(sema.waitT>2.2){ sema.mode='patrol'; sema.waitT=0; sema.path=[]; } }
  }
  if(sema.mode==='investigate'){
    speed=3.4;
    if(!sema.path.length || sema.wp>=sema.path.length){ sema.waitT+=dt; if(sema.waitT>2.6){ sema.mode='patrol'; sema.waitT=0; sema.path=[]; } }
  }
  if(sema.mode==='patrol'){
    if(!sema.path.length || sema.wp>=sema.path.length){
      // проверить, не слышал ли он вздох / не видел ли укрытие
      const chk = sema.heardGasp || sema.sawHide;
      if(chk && player.hidden && player.spot && player.spot.id===chk){ sema.mode='checkhide'; }
      else { const c=PATROL_CENTERS[(Math.random()*PATROL_CENTERS.length)|0]; semaSetPathTo(c[0],c[1]); }
    }
    speed = sema.detect>0.4? 3.6 : 2.35;
  }
  if(sema.mode==='checkhide'){
    speed=4.3;
    const spotId=sema.heardGasp||sema.sawHide;
    const spot=W.hiding.find(s=>s.id===spotId);
    if(!spot || !player.hidden || player.spot.id!==spotId){ sema.mode='patrol'; sema.heardGasp=null; sema.path=[]; }
    else {
      const front=hiddenSpotFront(spot);
      if(sema.path.length===0) semaSetPathTo(front.x,front.z);
      const dd=dist2d(sema.pos.x,sema.pos.z,front.x,front.z);
      if(dd<0.75){
        sema.waitT+=dt;
        // смотрит в укрытие — если ты всё ещё там, конец
        sema.yawTarget=Math.atan2(spot.pos.x-sema.pos.x, spot.pos.z-sema.pos.z);
        if(sema.waitT>0.55){ startJumpscare(); return; }
      }
    }
  }
  // движение по пути
  let moving=false;
  if(speed>0){
    let wp=sema.path[sema.wp];
    if(escaped || inShaftSema){ wp=targetPos||player.pos; }
    if(wp){
      const dx=wp.x-sema.pos.x, dz=wp.z-sema.pos.z;
      const dd=Math.hypot(dx,dz);
      if(dd<arriveDist && !escaped && !inShaftSema) sema.wp++;
      else if(dd>0.05){
        moving=true;
        const ty=Math.atan2(dx,dz);
        let dy=((ty-sema.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
        sema.yaw+=clamp(dy,-dt*5,dt*5);
        sema.pos.x+=Math.sin(sema.yaw)*speed*dt;
        sema.pos.z+=Math.cos(sema.yaw)*speed*dt;
        sema.phase+=dt*speed*2.1;
        sema.stride+=dt*speed;
        if(sema.stride> (sema.mode==='chase'?2.1:1.55)){ sema.stride=0; AUmod.synthStep(sema.pos, sema.mode==='chase'?0.95:0.55, sema.mode==='chase'); }
      }
    }
  }
  // высота: квартира всегда APT_Y, в шахте — по лестницам
  if(sema.pos.x<-11){
    const gy=W.groundHeight(sema.pos.x,sema.pos.z,sema.pos.y);
    if(gy!==null && gy!==undefined) sema.pos.y=gy;
  } else sema.pos.y=APT_Y;
  collide(sema.pos,0.42,sema.pos.y);
  // поза
  const pose = sema.mode==='chase'? 'chase' : sema.mode==='search'||sema.mode==='investigate'? 'search' : speed>0.5? 'walk' : 'creepy';
  if(sema.waitT>0.1 && (sema.mode==='search'||sema.mode==='investigate')) poseSema(P,'search',sema.phase,G);
  else poseSema(P,pose,sema.phase,G);
  // поймал!
  if(state==='play' && !player.hidden && dP<1.0 && (sema.mode==='chase'||sema.detect>0.7)) startJumpscare();
  if(state==='play' && player.hidden && sema.mode==='checkhide' && dP<1.3 && sema.waitT>0.3) startJumpscare();
}

// ───────────────────────────────────────────── СКРИМЕР ─────────────
function startJumpscare(){
  if(state==='jumpscare'||state==='dead') return;
  state='jumpscare'; jumpT=0;
  document.exitPointerLock&&document.pointerLockElement&&document.exitPointerLock();
  // красное лицо
  const face=AUmod._face; 
  if(face){ semaGame.faceMat.map=face.red; semaGame.faceMat.needsUpdate=true; }
  // ставим Сёму прямо перед игроком
  const fwd=new THREE.Vector3(Math.sin(player.yaw),0,Math.cos(player.yaw));
  sema.pos.copy(player.pos).addScaledVector(fwd,0.95); sema.pos.y=player.pos.y;
  sema.yaw=player.yaw+Math.PI;
  semaGame.root.position.copy(sema.pos); semaGame.root.rotation.y=sema.yaw;
  // рандомный звук Эннарда (всегда один, каждый раз разный)
  const scr=['scream1','scream2','scream3']; let pick;
  do{ pick=scr[(Math.random()*scr.length)|0]; }while(pick===lastScream);
  lastScream=pick;
  AUmod.playAt(pick, sema.pos.clone().setY(sema.pos.y+1.5), 1.5, 1.05);
  $('red-flash').style.opacity=0.85;
  shakeAmt=2.2;
  $('breath-ui').classList.add('hidden');
  AUmod.heartStop();
}
function updateJumpscare(dt){
  jumpT+=dt;
  const k=clamp(jumpT/1.15,0,1);
  const fwd=new THREE.Vector3(Math.sin(player.yaw),0,Math.cos(player.yaw));
  const dist=lerp(1.0,0.42,k);
  sema.pos.copy(player.pos).addScaledVector(fwd,dist); sema.pos.y=player.pos.y;
  semaGame.root.position.copy(sema.pos);
  semaGame.root.rotation.y=player.yaw+Math.PI;
  poseSema(semaGame,'grab',G*3,G);
  // трясущаяся голова
  semaGame.headPivot.rotation.z=(Math.random()-0.5)*1.1;
  semaGame.headPivot.rotation.y=(Math.random()-0.5)*0.9;
  semaGame.headPivot.rotation.x=(Math.random()-0.5)*0.5-0.2;
  semaGame.body.rotation.x=0.55+Math.sin(G*30)*0.05;
  // камера: лицо Сёмы прямо в объектив
  const eye=player.pos.clone(); eye.y+=1.58;
  camera.position.copy(eye);
  camera.lookAt(sema.pos.x, sema.pos.y+1.45, sema.pos.z);
  camera.fov=lerp(settings.fov,102,k); camera.updateProjectionMatrix();
  $('red-flash').style.opacity=0.45+Math.sin(G*40)*0.3;
  if(jumpT>1.2){ showDeath(); }
}
const staticCtxHolder={};
function showDeath(){
  state='dead';
  camera.fov=settings.fov; camera.updateProjectionMatrix();
  $('red-flash').style.opacity=0;
  $('hud').classList.add('hidden');
  $('death-screen').classList.remove('hidden');
  $('death-time').textContent='ВРЕМЯ: '+fmtTime(timerRun);
  const floor=clamp(Math.round(player.pos.y/3)+1,1,12);
  $('death-stats').textContent=`⏱ продержался: ${fmtTime(timerRun)} • ⚡ энергоса: ${player.drinks} • 🏢 этаж смерти: ${floor}`;
  startStatic();
}
function startStatic(){
  const cv=$('static-canvas'); cv.width=220; cv.height=124;
  const ctx=cv.getContext('2d');
  const img=ctx.createImageData(220,124);
  let barY=0;
  cancelAnimationFrame(staticCtxHolder.raf);
  const draw=()=>{
    if(state!=='dead') return;
    const d=img.data;
    for(let i=0;i<d.length;i+=4){ const v=(Math.random()*190)|0; d[i]=v*0.75; d[i+1]=v; d[i+2]=v*0.75; d[i+3]=255; }
    ctx.putImageData(img,0,0);
    barY=(barY+3)%150; ctx.fillStyle='rgba(255,255,255,.85)'; ctx.fillRect(0,barY,220,3);
    ctx.fillStyle='rgba(0,0,0,.5)';
    for(let i=0;i<6;i++) ctx.fillRect(0,Math.random()*124,220,1);
    staticCtxHolder.raf=requestAnimationFrame(draw);
  };
  draw();
}
function toMenu(){
  state='menu'; paused=false;
  $('pause').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('death-screen').classList.add('hidden');
  $('ending-screen').classList.add('hidden');
  $('chair-screen').classList.add('hidden');
  $('menu').classList.remove('hidden');
  AUmod.fadeAmbientOut(0.5);
  AUmod.stopMusicEl('doors');
  AUmod.heartStop();
  AUmod.fadeMusicTo(AU.settings.music,1.2);
  AUmod.playMusicEl('menu');
  AUmod.setMusicDuck(overlay==='settings');
  // вернём лицо Сёмы нормальное
  if(AUmod._face){ semaGame.faceMat.map=AUmod._face.tex; semaGame.faceMat.needsUpdate=true; }
}
$('btn-retry').addEventListener('click',()=>{ $('death-screen').classList.add('hidden'); if(AUmod._face){semaGame.faceMat.map=AUmod._face.tex;semaGame.faceMat.needsUpdate=true;} startRun(); });
$('btn-death-menu').addEventListener('click',toMenu);
$('btn-ending-retry').addEventListener('click',()=>{ $('ending-screen').classList.add('hidden'); startRun(); });
$('btn-ending-menu').addEventListener('click',toMenu);

// ───────────────────────────────────────────── ФИНАЛ (ТЦК + ГИГАНТ) ─────────────
const _v1=new THREE.Vector3(), _v2=new THREE.Vector3();
function startFinale(){
  state='finale'; finaleT=0; finaleDone=false;
  player._noPause=true;
  unlockPointer();
  $('finale-skip-wrap').classList.remove('hidden');
  $('prompt').classList.add('hidden');
  $('breath-ui').classList.add('hidden');
  AUmod.fadeMusicTo(0,1.4); setTimeout(()=>AUmod.stopMusicEl('doors'),1500);
  AUmod.heartStop();
  setObjective('🏃 ВЫХОД! БЕГИ!');
  // гигант встаёт за башней
  giant.root.position.set(-25,0,-3); giant.root.rotation.y=Math.PI/2; giant.root.scale.setScalar(17);
  poseSema(giant,'creepy',0,0);
}
$('btn-skip-finale').addEventListener('click',()=>{ if(state==='finale') finishFinale(true); });
function finaleCamPos(t){
  // возвращает {pos, look} по времени кат-сцены
  const P=(x,y,z)=>new THREE.Vector3(x,y,z);
  const doorC=P(-9.6,1.6,11.4);
  if(t<1.1){ const k=t/1.1; return {pos:P(lerp(player.pos.x,-9.6,k),1.6,lerp(player.pos.z,10.9,k)), look:doorC}; }
  if(t<3.2){ const k=(t-1.1)/2.1, e=k*k*(3-2*k); return {pos:P(-9.6,lerp(1.6,1.75,e),lerp(10.9,14.6,e)), look:P(-9.6,1.5,20)}; }
  if(t<5.2){ const k=(t-3.2)/2, e=k*k*(3-2*k); return {pos:P(-9.6,1.9,15.2), look:P(lerp(-9.6,-16,e),lerp(1.5,24,e),lerp(20,-2,e))}; }
  if(t<8.2){ const k=(t-5.2)/3, e=k*k*(3-2*k); return {pos:P(-9.6,2.1,15.6), look:P(lerp(-16,3,e),lerp(24,1.2,e),lerp(-2,24,e))}; }
  if(t<11){ const k=(t-8.2)/2.8; const shx=(Math.random()-0.5)*0.06*(k>0.55?3.4:1); return {pos:P(-9.6+shx,1.7,15.6), look:P(3,1.3,19)}; }
  if(t<13){ const k=(t-11)/2, e=k*k; _v1.set(-2.9,1.55,0); W.van.group.localToWorld(_v1);
    return {pos:P(lerp(-9.6,_v1.x,e),lerp(1.7,1.55,e),lerp(15.6,_v1.z,e)), look:_v1.clone()}; }
  // внутри буханки: смотрим назад в окно
  _v1.set(-1.5,1.5,0); W.van.group.localToWorld(_v1);
  _v2.set(-9,1.45,0); W.van.group.localToWorld(_v2);
  return {pos:_v1.clone(), look:_v2.clone()};
}
function updateFinale(dt){
  finaleT+=dt; const t=finaleT;
  // двери распахиваются
  const dk=clamp(t/0.9,0,1), de=dk*dk;
  W.exitDoors.L.rotation.y=-2.05*de; W.exitDoors.R.rotation.y=2.05*de;
  if(t>1.0&&t<1.2&&!finaleDone){ /* скрип */ }
  // гигант рвёт дом
  if(t>3.4&&!W.tearing){ W.tearing=true; AUmod.synthRoar();
    setTimeout(()=>AUmod.synthExplosion(new THREE.Vector3(-3,14,8)),350);
    showSubtitle('😱 ГИГАНТ-СЁМА РАЗРЫВАЕТ ТВОЙ ДОМ ПОПОЛАМ!!',4.5);
    shakeAmt=2.4;
  }
  if(W.tearing) poseSema(giant,'tear',G*1.5,G);
  if(t>6.5&&t<6.7) showSubtitle('💥 АПОКАЛИПСИС НА УЛИЦЕ: взрывы, ТЦК, пацаны против пацанов…',4);
  // солдаты хватают
  if(t>8.2){
    finaleSoldiers.forEach((f,i)=>{
      f.group.visible=true;
      const side=i===0?-1:1;
      const tx=-9.6+side*0.85, tz=16.3;
      const k=clamp((t-8.2)/1.4,0,1), e=1-Math.pow(1-k,2);
      f.group.position.set(lerp(-16*side,tx,e),0,lerp(13,tz,e));
      f.group.rotation.y=Math.atan2(-9.6-f.group.position.x,15.8-f.group.position.z);
      f.armL.rotation.x=-1.4; f.armR.rotation.x=-1.4;
      f.group.userData.phase=(f.group.userData.phase||0)+dt*9;
      f.group.position.y=Math.abs(Math.sin(f.group.userData.phase))*0.06;
    });
    if(t>9.6&&t<9.8){ showSubtitle('🪖 ТЦК: «НЕ ДЁРГАЙСЯ! БУСИК! ЖИВО!»',3.5); shakeAmt=1.8; }
  }
  // буханка: двери открыты, потом едем
  if(t>10.6){ const k=clamp((t-10.6)/0.8,0,1); W.van.doorL.rotation.y=-1.9*k; W.van.doorR.rotation.y=1.9*k; }
  if(t>13.2){
    const van=W.van.group;
    if(t<14.2){ /* заходим внутрь */ }
    else {
      const k=clamp((t-14.2)/9,0,1);
      van.rotation.y=lerp(1.25,Math.PI,clamp((t-14.2)/1.6,0,1));
      const dist=k*k*95;
      van.position.set(lerp(W.vanStartPos.x,-70,clamp(dist/95,0,1)),0,lerp(W.vanStartPos.z,22,clamp(dist/95,0,1)));
      van.position.y=Math.abs(Math.sin(G*11))*0.03;
      // конвой за нами
      chaseCars.forEach((c,i)=>{
        c.visible=true;
        _v1.set(-13-i*8.5,0,(i-1)*4+Math.sin(G*2+i)*0.5); van.localToWorld(_v1);
        c.position.copy(_v1); c.rotation.y=van.rotation.y;
        c.position.y=Math.abs(Math.sin(G*12+i*2))*0.04;
      });
      // гигант вдалеке ломает дома
      giant.root.position.set(-42,0,-30); giant.root.scale.setScalar(13); giant.root.rotation.y=2.4;
      poseSema(giant,'walk',G*1.1,G);
      const fallAt=[17.5,20,22.5];
      W.farHouses.forEach((h,i)=>{
        if(t>fallAt[i]&&!h.userData.broken){ h.userData.broken=true; }
        if(h.userData.broken&&h.userData.fall<1){ h.userData.fall=clamp(h.userData.fall+dt*0.7,0,1); const e=h.userData.fall; h.rotation.z=e*e*1.35; h.position.y=-e*1.2; }
      });
      if(t>14.6&&t<14.9) showSubtitle('🚌 Ты в буханке ТЦК. За сзади — конвой, а вдалеке… ОН идёт ломать дома…',5);
    }
  }
  // камера
  const cp=finaleCamPos(t);
  const shake=(t>3.4&&t<6.5)?1.4:(t>9.4&&t<11)?1.6:0.25;
  camera.position.copy(cp.pos);
  camera.position.x+=(Math.random()-0.5)*0.05*shake*settings.shake*2;
  camera.position.y+=(Math.random()-0.5)*0.05*shake*settings.shake*2;
  camera.lookAt(cp.look);
  const targetFov = t>13? 62 : settings.fov;
  if(Math.abs(camera.fov-targetFov)>0.1){ camera.fov=lerp(camera.fov,targetFov,dt*3); camera.updateProjectionMatrix(); }
  timerRun+=dt; // таймер спидрана идёт до конца кат-сцены
  if(t>24) finishFinale(false);
}
function finishFinale(skipped){
  if(finaleDone) return; finaleDone=true;
  state='ending';
  $('finale-skip-wrap').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('fade-black').style.opacity=1;
  setTimeout(()=>{ $('fade-black').style.opacity=0; },120);
  $('ending-stats').innerHTML=`⏱ ТВОЁ ВРЕМЯ ПОБЕГА: <b>${fmtTime(timerRun)}</b><br>⚡ Энергетиков «Сёма Energy» выпито: ${player.drinks}<br>🏁 Одна попытка • Хардкор • Сёма не поймал тебя (почти)`;
  $('ending-screen').classList.remove('hidden');
  AUmod.fadeMusicTo(AU.settings.music*0.8,2);
  AUmod.playMusicEl('menu');
}

// ───────────────────────────────────────────── ГЛАВНЫЙ ЦИКЛ ─────────────
const _fwd=new THREE.Vector3(), _up=new THREE.Vector3(0,1,0);
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),0.05);
  if(!paused) G+=dt;
  const t=G;

  if(state==='menu'||(state==='boot')||state==='intro'){
    // камера меню с параллаксом за курсором (как Redmatch 2)
    if(state==='menu'){
      const tx=menuMouse.x*0.85, ty=-menuMouse.y*0.38;
      camera.position.x=lerp(camera.position.x,tx,dt*4);
      camera.position.y=lerp(camera.position.y,1.62+ty,dt*4);
      camera.position.z=lerp(camera.position.z,6.4,dt*4);
      _v1.set(menuMouse.x*1.5,1.25-menuMouse.y*0.5,-5);
      camera.lookAt(_v1);
      poseSema(semaMenu,'menu',0,t);
      semaMenu.root.position.y=Math.sin(t*2.3)*0.02;
      menuSceneRef.dust.rotation.y=t*0.012;
      renderer.render(menuSceneRef.scene,camera);
    }
    return;
  }
  if(state==='chair'){
    const base=t*0.11;
    const a=Math.sin(base)*0.85;
    camera.position.set(Math.sin(a)*3.4,1.55+Math.sin(t*0.23)*0.18,Math.cos(a)*3.4);
    camera.lookAt(0,0.85,0);
    chairSceneRef.spot.intensity=210+Math.sin(t*47)*9+(Math.random()<0.01?-70:0);
    chairSceneRef.dust.rotation.y=t*0.03;
    renderer.render(chairSceneRef.scene,camera);
    return;
  }
  if(state==='dead'){ return; } // статичный шум рисует свой rAF

  // ── игровые состояния ──
  if(!paused){
    W.update(dt,t);
    if(state==='wake') updateWake(dt);
    else if(state==='play') updatePlay(dt);
    else if(state==='jumpscare') updateJumpscare(dt);
    else if(state==='finale') updateFinale(dt);
    // анимации Сёмы на месте
    if(state==='play') updateSema(dt);
    // гигант в простое — дышит/качается вдалеке
    if(state==='play'&&!W.tearing) poseSema(giant,'creepy',G*0.6,G);
  }
  // слушатель в позиции камеры
  camera.getWorldDirection(_fwd);
  AUmod.updateListener(camera.position,_fwd,_up);
  renderer.render(gameScene,camera);
}

function updateWake(dt){
  wakeT+=dt/2.9;
  const k=clamp(wakeT,0,1), e=k*k*(3-2*k);
  // встаём с кровати: камера от потолка к стойке у кровати
  const lyingPos=new THREE.Vector3(-9.7,APT_Y+1.02,4.7);
  const sitPos=new THREE.Vector3(-9.0,APT_Y+1.35,4.7);
  const standPos=new THREE.Vector3(-8.0,APT_Y+1.62,4.7);
  let pos;
  if(k<0.45) pos=lyingPos.clone().lerp(sitPos,k/0.45);
  else pos=sitPos.clone().lerp(standPos,(k-0.45)/0.55);
  camera.position.copy(pos);
  // взгляд: с потолка → в комнату (на восток, к ПК)
  const lookLying=new THREE.Vector3(-9.7,APT_Y+3,4.2);
  const lookStand=new THREE.Vector3(-3.5,APT_Y+1.35,5.6);
  const look=lookLying.lerp(lookStand,e);
  camera.lookAt(look);
  if(k<0.12) setObjective('☀ проснись… встань с кровати');
  if(wakeT>=1){
    state='play'; timerStarted=true;
    player.pos.set(-8.0,APT_Y,4.7); player.yaw=-Math.PI/2; player.pitch=0;
    // yaw: -π/2 = взгляд на +x? у нас forward=(sin yaw,0,cos yaw): yaw=-π/2 → (-1,0,0) запад. Хотим восток (+x): yaw=π/2
    player.yaw=Math.PI/2;
    setObjective('☀ Живи тихо… через минуту что-то стучит в дверь…');
    showSubtitle('🥱 Ох… Что за ночь… Кофе бы… Сёма Energy на столе, кстати.',4);
    player.vy=0;
  }
}

function updatePlay(dt){
  // таймер
  if(timerStarted) timerRun+=dt;
  $('timer').textContent=fmtTime(timerRun);
  encounter.floor=clamp(Math.round(player.pos.y/3)+1,1,12);

  const hidden=player.hidden;
  // ── движение ──
  if(!hidden){
    const runKey=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
    const r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
    const moving=(f!==0||r!==0);
    let speed=4.4;
    const boosting=player.boostT>0;
    if(runKey && player.stamina>1 && moving){ speed=7.3; player.stamina=Math.max(0,player.stamina-dt*(boosting?2:15)); player.stamDelay=0.7; }
    else { player.stamDelay-=dt; if(player.stamDelay<=0) player.stamina=Math.min(100,player.stamina+dt*(boosting?26:12)); }
    if(boosting) speed*=1.42;
    if(player.boostT>0){ player.boostT-=dt; if(player.boostT<=0) $('boost-hud').classList.add('hidden'); }
    const sinY=Math.sin(player.yaw), cosY=Math.cos(player.yaw);
    let mx=0,mz=0;
    if(moving){
      const inv=1/Math.hypot(f,r);
      const ff=f*inv, rr=r*inv;
      // forward=(sin,cos), right=(cos,-sin)? right = forward × up → (cos? ) проверим: yaw=π/2 forward=(1,0,0) восток; right должен быть юг (+z) при взгляде на восток? В three: right = (cos yaw, 0, -sin yaw) = (0,0,-1) север. При взгляде на восток правая рука — юг (+z). Значит right=(-cos? ) Берём right = ( -cos(yaw)? ) Просто: right = new Vector3().crossVectors(forward, up) даёт left в трёхмерной системе? forward×up = (fz*0? ) (sin,0,cos)×(0,1,0) = (0*0-cos*1, cos*0-sin*0, sin*1-0*0)=(-cos,0,sin). При yaw=π/2: (0,0,1) юг ✓.
      mx=(sinY*ff + (-cosY)*rr)*speed*dt;
      mz=(cosY*ff + (sinY)*rr)*speed*dt;
      player.pos.x+=mx; player.pos.z+=mz;
      collide(player.pos,0.34,player.pos.y);
      // шаги игрока: звук + шум для Сёмы
      if(player.grounded){
        player.bobPhase+=dt*speed*1.55;
        player.stepAcc+=dt*speed;
        const strideLen=speed>6?3.1:2.2;
        if(player.stepAcc>strideLen){
          player.stepAcc=0;
          AUmod.synthStep(player.pos, speed>6?0.5:0.28, speed>6);
          if(sema.active){
            if(speed>6) emitNoise(player.pos,9.5);
            else if(speed>4.8) emitNoise(player.pos,3.5);
          }
        }
      }
    } else player.stepAcc=0;
    // гравитация / высота пола (лестницы)
    const gy=W.groundHeight(player.pos.x,player.pos.z,player.pos.y);
    if(gy!==null&&gy!==undefined){
      player.vy-=26*dt; player.pos.y+=player.vy*dt;
      if(player.pos.y<=gy){ if(player.vy<-14) shakeAmt=Math.max(shakeAmt,0.5); player.pos.y=gy; player.vy=0; player.grounded=true; }
      else player.grounded=false;
      // плавный подъём по ступенькам маршей
      if(player.pos.y<gy){ player.pos.y=gy; player.vy=0; player.grounded=true; }
    }
    // границы мира (страховка)
    player.pos.x=clamp(player.pos.x,-40,40); player.pos.z=clamp(player.pos.z,-10,60);
    // выход из квартиры → побег по лестнице
    if(!escaped && player.pos.x<-11.3 && player.pos.y>30){
      escaped=true;
      AUmod.playMusicEl('doors'); AUmod.fadeMusicTo(AU.settings.music,1.2);
      setObjective('🏃 БЕГИ ВНИЗ С 12 ЭТАЖА! НЕ ОГЛЯДЫВАЙСЯ!');
      showSubtitle('🚪 ТЫ ВЫБЕЖАЛ В ПОДЪЕЗД! Снизу — выход! Сзади — СЁМА!',4.5);
      sema.mode='chase'; sema.detect=1; sema.lastSeen.copy(player.pos);
    }
    // выход на улицу → финал
    if(!escaped && player.pos.z>11.4 && player.pos.x>-10.7 && player.pos.x<-8.5 && player.pos.y<1.5 && timerRun>1){
      // вышел только если дверь открыта финальной кат-сценой? Дверь закрыта коллайдером — сюда можно попасть лишь при открытом проходе; оставляем триггер для страховки
    }
    if(player.pos.z>11.55 && player.pos.x>-10.7 && player.pos.x<-8.5 && player.pos.y<1.5){
      startFinale(); return;
    }
    // подсказка взаимодействия
    const it=nearestInteract();
    const pr=$('prompt');
    if(it&&!paused){
      pr.classList.remove('hidden');
      if(it.kind==='hide') pr.innerHTML=`<b>[E]</b> спрятаться — ${it.spot.label}`;
      else if(it.kind==='energy') pr.innerHTML=`<b>[E]</b> ВЫПИТЬ «SЁMA ENERGY» ⚡`;
      else pr.innerHTML=`🔒 Балкон закрыт — не выйти`;
    } else if(!player.hidden) pr.classList.add('hidden');
  }

  // питьё энергетика (банка у камеры)
  if(player._drinkT!==undefined && player._drinkT<1.5){
    player._drinkT+=dt;
    const k=player._drinkT/1.5;
    const raise=Math.sin(clamp(k,0,1)*Math.PI);
    canProp.position.set(0.34-raise*0.16,-0.42+raise*0.3,-0.55+raise*0.22);
    canProp.rotation.z=0.25-raise*0.9;
    if(k>=1) canProp.visible=false;
  }
  if(player.boostT>0 && canProp.visible===false && player._drinkT>1.5) $('boost-hud').classList.remove('hidden');

  // ── события по таймеру ──
  if(!knockDone && timerRun>=58){
    knockDone=true;
    AUmod.synthKnock(new THREE.Vector3(-11,APT_Y+1.4,0));
    showSubtitle('…ТУК. ТУК. ТУК… Это ещё кто в такую рань?!',4);
    setObjective('🚪 Стучат в дверь… НЕ ОТКРЫВАЙ…');
  }
  if(!doorBroke && timerRun>=60.5){
    doorBroke=true;
    AUmod.synthDoorBreak(new THREE.Vector3(-11,APT_Y+1.4,0));
    W.breakT=0;
    shakeAmt=Math.max(shakeAmt,1.5);
    showSubtitle('💥💥 СЁМА ВЫБИЛ ТВОЮ ДВЕРЬ!!! ПРЯЧЬСЯ В ШКАФЫ И ПОД КРОВАТИ!!!',5);
    setObjective('🙈 СЁМА В КВАРТИРЕ! Прячься! Дыши в такт! [E] энергетики!');
    sema.active=true; sema.mode='patrol';
    sema.pos.set(-10.6,APT_Y,0); sema.yaw=Math.PI/2;
    semaSetPathTo(-4,0);
    setTimeout(()=>{ if(state==='play') showSubtitle('👂 Сёма ищет тебя… шаги слышно. Бег = смерть. Тихо.',4.5); },5200);
  }
  // события подъезда
  if(escaped){
    for(const ev of W.events){
      if(ev.shown) continue;
      if(Math.abs(player.pos.y+1.5-ev.pos.y)<2.4 && dist2d(player.pos.x,player.pos.z,ev.pos.x,ev.pos.z)<3.0){
        ev.shown=true; showSubtitle(ev.text,5);
      }
    }
  }
  // ── камера от первого лица ──
  let eyeY=player.pos.y+1.62;
  if(player.grounded && (keys.has('KeyW')||keys.has('KeyA')||keys.has('KeyS')||keys.has('KeyD')) && !hidden)
    eyeY+=Math.sin(player.bobPhase*2)*0.035;
  if(hidden){
    eyeY=player.pos.y + (player.spot.type==='underbed'?0.34 : player.spot.type==='tub'?0.82 : 1.32);
  }
  camera.position.set(player.pos.x,eyeY,player.pos.z);
  // тряска
  shakeAmt=Math.max(0,shakeAmt-dt*2.2);
  const sh=shakeAmt*settings.shake*0.09;
  camera.position.x+=(Math.random()-0.5)*sh; camera.position.y+=(Math.random()-0.5)*sh;
  camera.rotation.order='YXZ';
  camera.rotation.y=player.yaw+Math.PI; // three смотрит -z; наш yaw от +z → добавляем π
  camera.rotation.x=player.pitch;
  camera.rotation.z=(Math.random()-0.5)*sh*0.6 + (player.grounded?Math.sin(player.bobPhase)*0.004:0);
  // FOV: бег+энергетик расширяет
  const boostingNow=player.boostT>0;
  const wantFov=settings.fov + (boostingNow?7:0) + ((keys.has('ShiftLeft')||keys.has('ShiftRight'))&&player.stamina>1?3:0);
  if(Math.abs(camera.fov-wantFov)>0.15){ camera.fov=lerp(camera.fov,wantFov,dt*7); camera.updateProjectionMatrix(); }
  // стамина UI
  const sb=$('stamina-bar'); sb.style.width=player.stamina+'%';
  $('stamina-wrap').classList.toggle('low',player.stamina<25);
  // сердцебиение по расстоянию до Сёмы
  const dS=sema.pos.distanceTo(player.pos);
  if(sema.active && dS<11){
    AUmod.heartStart();
    AUmod.heartSet(clamp(1-dS/11.5,0.08,1)*(sema.mode==='chase'?1:0.85));
  } else AUmod.heartSet(0);
  // мини-игра дыхания
  if(player.hidden) updateBreath(dt,dS);
  else if(breathState) endBreath();
  // подсказка для скрытого
  if(player.hidden){ const pr=$('prompt'); pr.classList.remove('hidden'); pr.innerHTML=`🙈 ${player.spot.label} • <b>[E]</b> вылезти`; }
}
