import * as THREE from './three.module.js';
import { plasterTex, terrazzoTex, mailboxTex, std, box, cyl } from './util.js';

// ── ФОНОВАЯ СЦЕНА МЕНЮ: зелёный коридор с лифтом, ящиками и лестницей (как на фотках) ──
export function buildMenuScene(TEX){
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0x131a0e);
  sc.fog = new THREE.Fog(0x131a0e, 9, 30);
  const g = new THREE.Group(); sc.add(g);
  const lime = new THREE.MeshStandardMaterial({map:plasterTex('#b9f26e','#8fbf45'),roughness:0.95});
  const lime2 = new THREE.MeshStandardMaterial({map:plasterTex('#c2f578','#9ccc4f'),roughness:0.95});
  const flT = terrazzoTex(); flT.wrapS=flT.wrapT=THREE.RepeatWrapping; flT.repeat.set(3,6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.6,18), new THREE.MeshStandardMaterial({map:flT,roughness:0.5}));
  floor.rotation.x=-Math.PI/2; floor.position.set(0,0,-1); floor.receiveShadow=true; g.add(floor);
  const skirt = std(0x5c6660,{roughness:0.8});
  // стены
  box(0.2,3.2,18,lime,-2.3,1.6,-1,g); box(0.2,3.2,18,lime2,2.3,1.6,-1,g);
  box(0.24,0.22,18,skirt,-2.28,0.11,-1,g,false); box(0.24,0.22,18,skirt,2.28,0.11,-1,g,false);
  box(4.8,0.15,18,std(0xe9ead9),0,3.2,-1,g,false);
  box(4.8,3.3,0.2,lime,0,1.65,-9.8,g); // дальняя стена с ящиками
  // потолочные балки + светильники
  [-6,-1,4].forEach(z=>{ box(4.8,0.35,0.4,std(0xdfe5d2),0,2.95,z,g,false);
    const lamp=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.2,0.1,14),new THREE.MeshBasicMaterial({color:0xfff3cf}));
    lamp.position.set(0,3.05,z-2.4); g.add(lamp);
    const L=new THREE.PointLight(0xeaffe0,20,13,1.5); L.position.set(0,2.9,z-2.4); g.add(L); });
  // лифт слева (как на первом фото)
  const lift=new THREE.Group(); lift.position.set(-2.15,0,-3.2); g.add(lift);
  box(0.25,2.5,1.5,std(0xb9bdc0,{roughness:0.4,metalness:0.6}),0,1.25,0,lift);
  box(0.08,2.2,0.62,std(0x9aa0a4,{roughness:0.35,metalness:0.7}),0.14,1.1,-0.33,lift,false);
  box(0.08,2.2,0.62,std(0x9aa0a4,{roughness:0.35,metalness:0.7}),0.14,1.1,0.33,lift,false);
  box(0.3,0.22,0.5,std(0x8d9296),0,2.45,0,lift,false);
  const ind=new THREE.Mesh(new THREE.PlaneGeometry(0.18,0.12),new THREE.MeshBasicMaterial({color:0xffb03a}));
  ind.position.set(0.16,2.45,0); ind.rotation.y=Math.PI/2; lift.add(ind);
  // экран домофона слева у лифта
  const mon=box(0.06,0.62,0.95,std(0x111417),-2.16,1.75,0.6,g,false); mon.rotation.y=0.0;
  const mscr=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.5),new THREE.MeshBasicMaterial({color:0x0a1410}));
  mscr.position.set(-2.12,1.75,0.6); mscr.rotation.y=Math.PI/2; g.add(mscr);
  const scrPanel=box(0.05,0.2,0.14,std(0x2a2e33),-2.16,1.5,1.15,g,false);
  // почтовые ящики на дальней стене (73–105 как на фото!)
  const mb=new THREE.Group(); mb.position.set(0.4,1.35,-9.62); g.add(mb);
  box(4.4,1.5,0.25,std(0x9aa0a4,{roughness:0.5,metalness:0.5}),0,0,0,mb);
  const mbf=new THREE.Mesh(new THREE.PlaneGeometry(4.25,1.35),new THREE.MeshStandardMaterial({map:mailboxTex(),roughness:0.5,metalness:0.35}));
  mbf.position.z=0.14; mb.add(mbf);
  // лестница справа уходит вверх к дальней стене (как на фото лестницы) + перила
  const stairMat=std(0x8a7355,{roughness:0.9}); const riserMat=std(0x84898e,{roughness:0.85});
  for(let i=0;i<10;i++){
    const z=2.6-i*0.62, y=i*0.24;
    box(1.15,0.12,0.66,riserMat,1.68,y+0.18,z,g);
    box(1.15,0.05,0.62,stairMat,1.68,y+0.26,z,g,false);
    if(i===0) box(1.15,0.1,0.66,riserMat,1.68,0.05,z,g);
  }
  // перила лестницы
  const railM=std(0xaeb6ba,{roughness:0.35,metalness:0.8});
  for(let i=0;i<7;i++){ const t=i/6; cyl(0.028,0.028,0.95,railM,1.12,0.45+t*2.16,2.8-t*5.3,g,8); }
  const rail=cyl(0.035,0.035,6.4,railM,1.12,1.55,0.15,g,8);
  rail.rotation.x=Math.atan2(5.3,2.16)-0; rail.rotation.x=1.19;
  // доска объявлений справа (фото подъезда)
  const board=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.5),new THREE.MeshStandardMaterial({map:TEX.corridor,roughness:0.7}));
  board.position.set(2.18,1.8,-4.6); board.rotation.y=-Math.PI/2; g.add(board);
  box(0.05,1.65,1.3,std(0x6b4a26),2.24,1.8,-4.6,g,false);
  // ящик под лестницей (серый, как на фото с дверью 49)
  box(1.0,1.25,1.9,std(0x9aa0a4,{roughness:0.6,metalness:0.4}),1.7,0.62,-3.4,g);
  // дверь квартиры справа как 49-я (чёрная)
  const d49=new THREE.Group(); d49.position.set(2.2,0,0.9); g.add(d49);
  box(0.1,2.2,1.1,std(0x14161a,{roughness:0.55}),0,1.1,0,d49);
  [[-0.28,1.72],[0.28,1.72],[-0.28,0.55],[0.28,0.55]].forEach(p=>box(0.05,0.55,0.36,std(0x1e222a),-0.06,p[0],p[1]-1.1+1.1,d49,false));
  const num49=new THREE.Mesh(new THREE.PlaneGeometry(0.3,0.16),new THREE.MeshBasicMaterial({color:0xffd95e}));
  num49.position.set(-0.06,1.95,0); num49.rotation.y=-Math.PI/2; d49.add(num49);
  // пыль в воздухе
  const dustGeo=new THREE.BufferGeometry(); const dp=[];
  for(let i=0;i<220;i++) dp.push((Math.random()-0.5)*4,Math.random()*3,(Math.random()-0.5)*16-1);
  dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dp,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xeaffc8,size:0.035,transparent:true,opacity:0.55}));
  g.add(dust);
  // якорь Сёмы для меню: стоит на лестнице, наклонившись, будто бежит
  const semaAnchor=new THREE.Object3D(); semaAnchor.position.set(1.45,1.05,-0.9); semaAnchor.rotation.y=-0.72; g.add(semaAnchor);
  const rim=new THREE.SpotLight(0xb6ff7a,50,20,0.7,0.6,1.2); rim.position.set(-1.5,3.1,2.5); rim.target=semaAnchor; g.add(rim); g.add(rim.target);
  const amb=new THREE.HemisphereLight(0xd8ffd0,0x1c2415,0.75); g.add(amb);
  return {scene:sc, group:g, semaAnchor, dust};
}

// ── ЧЁРНАЯ КОМНАТА СО СТУЛОМ (экран «Готов?») ──
export function buildChairScene(){
  const sc=new THREE.Scene();
  sc.background=new THREE.Color(0x000000); sc.fog=new THREE.Fog(0x000000,4,16);
  const g=new THREE.Group(); sc.add(g);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,16),std(0x0b0b0d,{roughness:0.32,metalness:0.25}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; g.add(floor);
  const walls=new THREE.Mesh(new THREE.BoxGeometry(16,9,16),new THREE.MeshStandardMaterial({color:0x080808,roughness:1,side:THREE.BackSide}));
  walls.position.y=4.5; g.add(walls);
  // стул в центре
  const chair=new THREE.Group(); chair.position.set(0,0,0); chair.rotation.y=0.5; g.add(chair);
  const wm=std(0x4a3018,{roughness:0.8});
  box(0.58,0.06,0.52,wm,0,0.48,0,chair);
  [[-0.24,-0.2],[0.24,-0.2],[-0.24,0.2],[0.24,0.2]].forEach(p=>cyl(0.025,0.02,0.48,wm,p[0],0.24,p[1],chair,8));
  cyl(0.025,0.025,0.62,wm,-0.24,0.82,-0.24,chair,8); cyl(0.025,0.025,0.62,wm,0.24,0.82,-0.24,chair,8);
  [0,0.18,0.36].forEach(dy=>box(0.52,0.09,0.03,wm,0,0.78+dy,-0.24,chair,false));
  // верёвка на спинке (жутко… но стул просто стул)
  const rope=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.025,8,18),std(0x8a7a5c,{roughness:1}));
  rope.position.set(0,1.0,-0.26); rope.rotation.x=0.2; chair.add(rope);
  // свет сверху: конус + спот
  const spot=new THREE.SpotLight(0xfff0d0,220,20,0.34,0.55,1.4);
  spot.position.set(0,6.5,0.4); spot.target=chair; spot.castShadow=true; spot.shadow.mapSize.set(1024,1024); g.add(spot); g.add(spot.target);
  const coneMat=new THREE.MeshBasicMaterial({color:0xfff2cc,transparent:true,opacity:0.055,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
  const cone=new THREE.Mesh(new THREE.CylinderGeometry(0.22,2.1,6.4,24,1,true),coneMat); cone.position.set(0,3.3,0.2); g.add(cone);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.09,12,10),new THREE.MeshBasicMaterial({color:0xfff6da})); bulb.position.set(0,6.45,0.4); g.add(bulb);
  cyl(0.015,0.015,1.6,std(0x111111),0,7.3,0.4,g,6);
  // лёгкий красноватый контровой
  const rim=new THREE.PointLight(0xff2a1a,5,12,1.8); rim.position.set(2.5,1.2,-3); g.add(rim);
  // пыль в луче
  const dg=new THREE.BufferGeometry(); const dp=[];
  for(let i=0;i<260;i++){ const y=Math.random()*5.5, r=(6-y)*0.09*Math.random(); const a=Math.random()*6.28;
    dp.push(Math.cos(a)*r,0.4+y,0.2+Math.sin(a)*r); }
  dg.setAttribute('position',new THREE.Float32BufferAttribute(dp,3));
  const dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xffeec4,size:0.03,transparent:true,opacity:0.8}));
  g.add(dust);
  return {scene:sc, group:g, chair, dust, spot};
}
