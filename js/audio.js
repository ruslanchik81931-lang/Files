// ── АУДИО: музыка, 3D-звуки (позиционные), сердцебиение, скримеры ──
export const AU = {
  ctx:null, master:null, musicGain:null, musicFilter:null, sfxGain:null, heartGain:null,
  buffers:{}, els:{}, heartSrc:null, started:false,
  settings:{music:0.8, sfx:0.9, heart:1.0},
};
const FILES = {
  scream1:'audio/scream1.ogg', scream2:'audio/scream2.ogg', scream3:'audio/scream3.mp3', screamBonus:'audio/scream_bonus.ogg',
  breathScream:'audio/breath_scream.ogg', heart:'audio/heart.mp3', air:'audio/air.mp3',
};
function el(src, loop=true){ const a=new Audio(src); a.loop=loop; a.preload='auto'; return a; }

export async function initAudio(){
  if(AU.started) return; AU.started=true;
  const AC = window.AudioContext||window.webkitAudioContext;
  AU.ctx = new AC();
  AU.master = AU.ctx.createGain(); AU.master.gain.value=1; AU.master.connect(AU.ctx.destination);
  AU.musicFilter = AU.ctx.createBiquadFilter(); AU.musicFilter.type='lowpass'; AU.musicFilter.frequency.value=20000;
  AU.musicGain = AU.ctx.createGain(); AU.musicGain.gain.value=AU.settings.music;
  AU.musicGain.connect(AU.musicFilter); AU.musicFilter.connect(AU.master);
  AU.sfxGain = AU.ctx.createGain(); AU.sfxGain.gain.value=AU.settings.sfx; AU.sfxGain.connect(AU.master);
  AU.heartGain = AU.ctx.createGain(); AU.heartGain.gain.value=0; AU.heartGain.connect(AU.master);
  // музыка через элементы (mp3/m4a)
  AU.els.menu = el('audio/menu_music.m4a'); AU.els.doors = el('audio/doors_music.mp3');
  AU.els.halloween = el('audio/halloween.mp3'); AU.els.madness = el('audio/madness.mp3'); AU.els.mayhem = el('audio/mayhem.mp3');
  for(const k of ['menu','doors','halloween','madness','mayhem']){
    try{ const s=AU.ctx.createMediaElementSource(AU.els[k]); const g=AU.ctx.createGain();
      if(k==='halloween'||k==='madness'||k==='mayhem'){ g.gain.value=0; g.connect(AU.master); AU.els[k]._gain=g; }
      else { g.gain.value=1; g.connect(AU.musicGain); }
      s.connect(g); }catch(e){ AU.els[k].volume = (k==='halloween'||k==='madness'||k==='mayhem')?0:AU.settings.music; }
  }
  // декодим SFX
  for(const [k,url] of Object.entries(FILES)){
    try{ const r=await fetch(url); const b=await r.arrayBuffer(); AU.buffers[k]=await AU.ctx.decodeAudioData(b); }
    catch(e){ console.warn('не загрузился звук',k,e); }
  }
  // воздух для заставки (элемент, чтобы играл сразу)
  AU.els.air = el('audio/air.mp3', false);
}
export function resumeAudio(){ if(AU.ctx && AU.ctx.state==='suspended') AU.ctx.resume(); }

// музыка: menu / doors — общий musicGain. duck = приглушение в настройках
export function setMusicDuck(on){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  AU.musicFilter.frequency.cancelScheduledValues(t);
  AU.musicFilter.frequency.linearRampToValueAtTime(on?650:20000, t+0.35);
  AU.musicGain.gain.cancelScheduledValues(t);
  AU.musicGain.gain.linearRampToValueAtTime(AU.settings.music*(on?0.35:1), t+0.35);
}
export function fadeMusicTo(vol, dur=1.2){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  AU.musicGain.gain.cancelScheduledValues(t);
  AU.musicGain.gain.setValueAtTime(AU.musicGain.gain.value,t);
  AU.musicGain.gain.linearRampToValueAtTime(vol, t+dur);
}
export function playMusicEl(name){ const e=AU.els[name]; if(e){ e.currentTime=0; e.play().catch(()=>{}); } }
export function stopMusicEl(name){ const e=AU.els[name]; if(e){ try{e.pause();}catch(_){} } }
export function setAmbient(name){
  for(const k of ['halloween','madness','mayhem']){
    const e=AU.els[k]; if(!e) continue;
    if(k===name){ e.play().catch(()=>{}); const t=AU.ctx?AU.ctx.currentTime:0;
      if(e._gain&&AU.ctx){ e._gain.gain.cancelScheduledValues(t); e._gain.gain.linearRampToValueAtTime(0.32,t+1.5);} else e.volume=0.32; }
    else { try{e.pause();}catch(_){} if(e._gain&&AU.ctx) e._gain.gain.value=0; else e.volume=0; }
  }
}
export function fadeAmbientOut(dur=1.0){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  for(const k of ['halloween','madness','mayhem']){ const e=AU.els[k]; if(e&&e._gain){ e._gain.gain.cancelScheduledValues(t); e._gain.gain.linearRampToValueAtTime(0,t+dur);} }
  setTimeout(()=>{ for(const k of ['halloween','madness','mayhem']){ const e=AU.els[k]; if(e) try{e.pause();}catch(_){} } }, dur*1000+100);
}
export function playAir(){ const e=AU.els.air; if(e){ e.volume=0.9; e.currentTime=0; e.play().catch(()=>{}); } }

// ── позиционный 3D звук ──
export function playAt(bufferName, pos, vol=1, rate=1, loop=false){
  if(!AU.ctx || !AU.buffers[bufferName]) return null;
  const src=AU.ctx.createBufferSource(); src.buffer=AU.buffers[bufferName]; src.loop=loop; src.playbackRate.value=rate;
  const g=AU.ctx.createGain(); g.gain.value=vol;
  const p=AU.ctx.createPanner ? AU.ctx.createPanner() : AU.ctx.createStereoPanner();
  if(p.positionX){ p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=2.2; p.maxDistance=45; p.rolloffFactor=1.4;
    p.positionX.value=pos.x; p.positionY.value=pos.y||1; p.positionZ.value=pos.z; }
  src.connect(g); if(p.connect){ g.connect(p); p.connect(AU.sfxGain); } else g.connect(AU.sfxGain);
  src.start(); return {src,g,p};
}
export function stopNode(n){ try{ n.src.stop(); }catch(e){} }

// ── синтезированные звуки ──
function noiseBuf(dur=0.3){ const b=AU.ctx.createBuffer(1, AU.ctx.sampleRate*dur, AU.ctx.sampleRate); const d=b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return b; }
export function synthStep(pos, vol=0.5, run=false){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const s=AU.ctx.createBufferSource(); s.buffer=noiseBuf(0.09);
  const f=AU.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=run?520:380; f.Q.value=1.1;
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.09);
  let out=g;
  if(pos){ const p=AU.ctx.createPanner(); p.panningModel='equalpower'; p.refDistance=2; p.maxDistance=40; p.rolloffFactor=1.2;
    p.positionX.value=pos.x; p.positionY.value=pos.y||0.4; p.positionZ.value=pos.z; g.connect(p); p.connect(AU.sfxGain); out=null; }
  s.connect(f); f.connect(g); if(out) g.connect(AU.sfxGain); s.start();
}
export function synthKnock(pos){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  for(let i=0;i<3;i++){ const tt=t+i*0.55;
    const o=AU.ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(140,tt); o.frequency.exponentialRampToValueAtTime(55,tt+0.12);
    const g=AU.ctx.createGain(); g.gain.setValueAtTime(0.9,tt); g.gain.exponentialRampToValueAtTime(0.001,tt+0.16);
    let dest=AU.sfxGain;
    if(pos){ const p=AU.ctx.createPanner(); p.panningModel='equalpower'; p.refDistance=1.5; p.maxDistance=30; p.rolloffFactor=1.3;
      p.positionX.value=pos.x; p.positionY.value=1.4; p.positionZ.value=pos.z; p.connect(AU.sfxGain); dest=p; }
    o.connect(g); g.connect(dest); o.start(tt); o.stop(tt+0.2);
  }
}
export function synthDoorBreak(pos){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const s=AU.ctx.createBufferSource(); s.buffer=noiseBuf(0.7);
  const f=AU.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.setValueAtTime(3200,t); f.frequency.exponentialRampToValueAtTime(300,t+0.6);
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(1.2,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.7);
  let dest=AU.sfxGain;
  if(pos){ const p=AU.ctx.createPanner(); p.panningModel='equalpower'; p.refDistance=1.5; p.maxDistance=35; p.rolloffFactor=1.2;
    p.positionX.value=pos.x; p.positionY.value=1.5; p.positionZ.value=pos.z; p.connect(AU.sfxGain); dest=p; }
  s.connect(f); f.connect(g); g.connect(dest); s.start();
  synthKnockThud(pos, t+0.05);
}
function synthKnockThud(pos,t){
  const o=AU.ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(40,t+0.3);
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(1.1,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.35);
  let dest=AU.sfxGain;
  if(pos){ const p=AU.ctx.createPanner(); p.panningModel='equalpower'; p.refDistance=1.5; p.maxDistance=35; p.rolloffFactor=1.2;
    p.positionX.value=pos.x; p.positionY.value=1.2; p.positionZ.value=pos.z; p.connect(AU.sfxGain); dest=p; }
  o.connect(g); g.connect(dest); o.start(t); o.stop(t+0.4);
}
export function synthDrink(){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  for(let i=0;i<3;i++){ const tt=t+0.25+i*0.33;
    const o=AU.ctx.createOscillator(); o.type='sine';
    o.frequency.setValueAtTime(300+i*40,tt); o.frequency.exponentialRampToValueAtTime(620+i*60,tt+0.16);
    const g=AU.ctx.createGain(); g.gain.setValueAtTime(0.0001,tt); g.gain.exponentialRampToValueAtTime(0.22,tt+0.05); g.gain.exponentialRampToValueAtTime(0.001,tt+0.2);
    o.connect(g); g.connect(AU.sfxGain); o.start(tt); o.stop(tt+0.22); }
  const tt=t+1.25; const o=AU.ctx.createOscillator(); o.type='triangle';
  o.frequency.setValueAtTime(500,tt); o.frequency.exponentialRampToValueAtTime(900,tt+0.2);
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(0.12,tt); g.gain.exponentialRampToValueAtTime(0.001,tt+0.25);
  o.connect(g); g.connect(AU.sfxGain); o.start(tt); o.stop(tt+0.3);
}
export function synthPickup(){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const o=AU.ctx.createOscillator(); o.type='square'; o.frequency.setValueAtTime(660,t); o.frequency.setValueAtTime(990,t+0.07);
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(0.08,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.16);
  o.connect(g); g.connect(AU.sfxGain); o.start(t); o.stop(t+0.18);
}
export function synthExplosion(pos){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const s=AU.ctx.createBufferSource(); s.buffer=noiseBuf(1.4);
  const f=AU.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.setValueAtTime(2400,t); f.frequency.exponentialRampToValueAtTime(120,t+1.3);
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(1.4,t); g.gain.exponentialRampToValueAtTime(0.001,t+1.4);
  let dest=AU.sfxGain;
  if(pos){ const p=AU.ctx.createPanner(); p.panningModel='equalpower'; p.refDistance=4; p.maxDistance=140; p.rolloffFactor=0.7;
    p.positionX.value=pos.x; p.positionY.value=pos.y||2; p.positionZ.value=pos.z; p.connect(AU.sfxGain); dest=p; }
  s.connect(f); f.connect(g); g.connect(dest); s.start();
}
export function synthRoar(){
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const o=AU.ctx.createOscillator(); o.type='sawtooth';
  o.frequency.setValueAtTime(70,t); o.frequency.linearRampToValueAtTime(45,t+1.8);
  const f=AU.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=380;
  const g=AU.ctx.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.9,t+0.25); g.gain.exponentialRampToValueAtTime(0.001,t+2);
  o.connect(f); f.connect(g); g.connect(AU.sfxGain); o.start(t); o.stop(t+2.1);
  const s=AU.ctx.createBufferSource(); s.buffer=noiseBuf(1.8);
  const g2=AU.ctx.createGain(); g2.gain.setValueAtTime(0.4,t); g2.gain.exponentialRampToValueAtTime(0.001,t+1.8);
  s.connect(f); f.connect(g2); g2.connect(AU.sfxGain); s.start(t);
}

// ── сердцебиение (луп, громкость/скорость от опасности) ──
export function heartStart(){
  if(!AU.ctx || !AU.buffers.heart || AU.heartSrc) return;
  const s=AU.ctx.createBufferSource(); s.buffer=AU.buffers.heart; s.loop=true; s.playbackRate.value=0.8;
  s.connect(AU.heartGain); s.start(); AU.heartSrc=s;
}
export function heartSet(level){ // 0..1
  if(!AU.ctx) return; const t=AU.ctx.currentTime;
  const v = level<=0.01 ? 0 : (0.12+level*0.85)*AU.settings.heart;
  AU.heartGain.gain.setTargetAtTime(Math.min(1,v), t, 0.15);
  if(AU.heartSrc) AU.heartSrc.playbackRate.setTargetAtTime(0.75+level*0.9, t, 0.2);
}
export function heartStop(){ if(AU.heartSrc){ try{AU.heartSrc.stop();}catch(e){} AU.heartSrc=null; } if(AU.ctx) AU.heartGain.gain.value=0; }

// слушатель: позиция+направление камеры каждый кадр (для 3D-звука)
export function updateListener(pos, fwd, up){
  if(!AU.ctx || !AU.ctx.listener) return; const L=AU.ctx.listener, t=AU.ctx.currentTime;
  if(L.positionX){ L.positionX.setValueAtTime(pos.x,t); L.positionY.setValueAtTime(pos.y,t); L.positionZ.setValueAtTime(pos.z,t);
    L.forwardX.setValueAtTime(fwd.x,t); L.forwardY.setValueAtTime(fwd.y,t); L.forwardZ.setValueAtTime(fwd.z,t);
    L.upX.setValueAtTime(up.x,t); L.upY.setValueAtTime(up.y,t); L.upZ.setValueAtTime(up.z,t); }
  else { L.setPosition(pos.x,pos.y,pos.z); L.setOrientation(fwd.x,fwd.y,fwd.z,up.x,up.y,up.z); }
}
