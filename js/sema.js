import * as THREE from './three.module.js';
import { canvasTex, std, box, cyl } from './util.js';

function camoTex(){
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#454a4d'; g.fillRect(0,0,w,h);
    const cols=['#2c2f33','#6d7276','#878d91','#222528','#565d61'];
    for(let i=0;i<170;i++){ g.fillStyle=cols[(Math.random()*cols.length)|0]; g.globalAlpha=0.75;
      g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h,6+Math.random()*24,4+Math.random()*12,Math.random()*3,0,7); g.fill(); }
    g.globalAlpha=1;
  });
}
function beanieTex(){
  return canvasTex(128,64,(g,w,h)=>{
    g.fillStyle='#5f88bd'; g.fillRect(0,0,w,h);
    g.fillStyle='rgba(30,50,80,.5)';
    for(let x=0;x<w;x+=6) g.fillRect(x,0,2,h);
  });
}

// ── Моделька Сёмы: голова-овал (тянется вверх, уже по бокам), лицо с фотки, шапка и одежда как на фото ──
export function buildSema(face){
  const skin = std(0xf2c9a4,{roughness:0.65});
  const jacket = new THREE.MeshStandardMaterial({map:camoTex(), roughness:0.95});
  const pants = std(0x272b33,{roughness:0.95});
  const shoeM = std(0x16181c,{roughness:0.7});
  const beanieM = new THREE.MeshStandardMaterial({map:beanieTex(), roughness:1});
  const faceMat = new THREE.MeshStandardMaterial({map:face.tex, roughness:0.55, emissive:0x331a08, emissiveIntensity:0.35});

  const root = new THREE.Group(); // origin на полу
  const body = new THREE.Group(); body.position.y=0.98; root.add(body);

  // торс (куртка как на фото — камуфляж)
  const torso = box(0.54,0.68,0.32,jacket,0,0.34,0,body);
  torso.geometry.translate(0,0,0);
  box(0.56,0.12,0.34,jacket,0,0.05,0,body); // пояс куртки
  const zipper = box(0.05,0.62,0.02,std(0x222222),0,0.36,0.17,body,false);
  // воротник
  cyl(0.17,0.20,0.12,jacket,0,0.70,0,body);

  // ── голова: овал!Sphere растянута вверх, сжата по бокам — как фан-модельки ──
  const headPivot = new THREE.Group(); headPivot.position.set(0,0.74,0); body.add(headPivot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21,24,20), skin);
  head.scale.set(0.84,1.32,0.96); head.position.y=0.24; head.castShadow=true; headPivot.add(head);
  // лицо — плоскость с фоткой Сёмы спереди
  const faceGeo = new THREE.PlaneGeometry(0.30,0.37,8,1);
  { const p=faceGeo.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i); p.setZ(i,-x*x*1.4);} faceGeo.computeVertexNormals(); }
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0,0.22,0.175); faceMesh.rotation.x=-0.06; headPivot.add(faceMesh);
  // уши
  const earL=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),skin); earL.position.set(-0.185,0.24,0); headPivot.add(earL);
  const earR=earL.clone(); earR.position.x=0.185; headPivot.add(earR);
  // синяя шапка + оранжевый патч "wang"
  const beanie = cyl(0.205,0.225,0.17,beanieM,0,0.44,0,headPivot,20);
  beanie.scale.set(0.9,1,1.02); beanie.rotation.x=0.10;
  const brim = cyl(0.228,0.232,0.055,beanieM,0,0.365,0.008,headPivot,20); brim.scale.set(0.9,1,1.02);
  const patchTex = canvasTex(128,80,(g,w,h)=>{ g.fillStyle='#15181c'; g.fillRect(0,0,w,h); g.fillStyle='#ff5a1e'; g.font='900 34px Arial Black'; g.textAlign='center'; g.fillText('wa',w/2,34); g.fillText('ng',w/2,68); });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.13,0.085), new THREE.MeshStandardMaterial({map:patchTex,roughness:0.8}));
  patch.position.set(0,0.43,0.205); patch.rotation.x=0.10; headPivot.add(patch);

  function arm(side){
    const sh=new THREE.Group(); sh.position.set(0.31*side,0.60,0); body.add(sh);
    cyl(0.075,0.065,0.36,jacket,0,-0.18,0,sh);
    const el=new THREE.Group(); el.position.y=-0.36; sh.add(el);
    cyl(0.06,0.05,0.32,jacket,0,-0.16,0,el);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(0.075,12,10),skin);
    hand.position.set(0,-0.36,0); hand.scale.set(1,1.15,1); hand.castShadow=true; el.add(hand);
    return {sh,el,hand};
  }
  function leg(side){
    const hip=new THREE.Group(); hip.position.set(0.14*side,0.98,0); root.add(hip);
    cyl(0.095,0.08,0.48,pants,0,-0.24,0,hip);
    const knee=new THREE.Group(); knee.position.y=-0.48; hip.add(knee);
    cyl(0.075,0.06,0.42,pants,0,-0.21,0,knee);
    const shoe=box(0.11,0.07,0.26,shoeM,0,-0.44,0.05,knee);
    return {hip,knee,shoe};
  }
  const armL=arm(-1), armR=arm(1), legL=leg(-1), legR=leg(1);

  return { root, body, headPivot, head, faceMesh, faceMat, armL, armR, legL, legR, beanie };
}

// ── процедурные анимации ──
// mode: idle | walk | run | chase | search | creepy | grab | menu | tear | crouch
export function poseSema(P, mode, ph, t){
  const run = mode==='run'||mode==='chase';
  const move = run ? 1 : (mode==='walk'||mode==='search' ? 0.45 : 0);
  const s = Math.sin(ph), c = Math.cos(ph);
  // ноги
  P.legL.hip.rotation.x = s*(run?1.05:move*1.1);
  P.legR.hip.rotation.x = -s*(run?1.05:move*1.1);
  P.legL.knee.rotation.x = Math.max(0,-c)*(run?1.5:move*1.2)+0.06;
  P.legR.knee.rotation.x = Math.max(0,c)*(run?1.5:move*1.2)+0.06;
  // руки в противофазе, локти согнуты
  P.armL.sh.rotation.x = -s*(run?1.0:move*0.9) + (mode==='grab'?-1.35:0) + (mode==='tear'?-2.6:0);
  P.armR.sh.rotation.x = s*(run?1.0:move*0.9) + (mode==='grab'?-1.35:0) + (mode==='tear'?-2.2:0);
  P.armL.sh.rotation.z = 0.14 + (mode==='grab'?-0.25:0);
  P.armR.sh.rotation.z = -0.14 + (mode==='grab'?0.25:0);
  P.armL.el.rotation.x = -0.5 - (run?0.55:0.15) + (mode==='grab'?-0.25:0);
  P.armR.el.rotation.x = -0.5 - (run?0.55:0.15) + (mode==='grab'?-0.25:0);
  // корпус: наклон вперёд при беге (Сёма бежит наклонившись!)
  const lean = run?0.42 : mode==='walk'?0.16 : mode==='search'?0.30 : mode==='grab'?0.5 : mode==='menu'?0.38 : mode==='tear'?-0.15 : 0.05;
  P.body.rotation.x = lean + (run? Math.abs(c)*0.05 : Math.sin(t*1.4)*0.012);
  P.body.position.y = 0.98 - (run?0.06:0) + (move>0? Math.abs(s)*0.045 : Math.sin(t*1.7)*0.008);
  P.body.rotation.z = run? Math.sin(ph)*0.05 : 0;
  // голова: ищет по сторонам, при погоне смотрит вперёд, creepy — медленный наклон
  if(mode==='search') P.headPivot.rotation.y = Math.sin(t*0.9)*0.85;
  else if(mode==='creepy'){ P.headPivot.rotation.y = Math.sin(t*0.35)*0.3; P.headPivot.rotation.z = Math.sin(t*0.5)*0.22; }
  else if(run) P.headPivot.rotation.y = Math.sin(ph*0.5)*0.08;
  else P.headPivot.rotation.y = Math.sin(t*0.55)*0.22;
  if(mode!=='creepy') P.headPivot.rotation.z = run? Math.sin(ph)*0.06 : Math.sin(t*0.8)*0.03;
  P.headPivot.rotation.x = run? -0.22 : 0.02; // голова поднята, тело наклонено — смотрит на жертву
  if(mode==='menu'){
    // застывшая поза бега с лёгким покачиванием, как в меню Redmatch
    P.legL.hip.rotation.x = 0.75; P.legR.hip.rotation.x = -0.65;
    P.legL.knee.rotation.x = 1.25; P.legR.knee.rotation.x = 0.35;
    P.armL.sh.rotation.x = 0.55; P.armR.sh.rotation.x = -0.85;
    P.armL.el.rotation.x = -1.15; P.armR.el.rotation.x = -0.8;
    P.body.position.y = 0.94 + Math.sin(t*2.2)*0.018;
  }
}
export function resetPose(P){
  poseSema(P,'idle',0,0);
}
