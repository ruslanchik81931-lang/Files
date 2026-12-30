import * as THREE from './three.module.js';
import { canvasTex, plasterTex, terrazzoTex, tileTex, woodTex, posterTex, canLabelTex, mailboxTex, facadeTex, tkkTex, pcScreenTex, std, box, cyl, clamp, lerp } from './util.js';

export const APT_Y = 33; // 12-й этаж

export function buildWorld(TEX){
  const W = { colliders:[], energies:[], hiding:[], heightZones:[], events:[], nodes:[], edges:[],
              crowd:[], tcc:[], tearing:false, tearT:0, breakT:-1, onBoom:null, tvTex:null };
  const g = new THREE.Group(); W.group=g;

  const limeTex = plasterTex('#b9f26e','#8fbf45'); limeTex.wrapS=limeTex.wrapT=THREE.RepeatWrapping; limeTex.repeat.set(3,1.4);
  const limeMat = new THREE.MeshStandardMaterial({map:limeTex, roughness:0.96});
  const limeMat2 = new THREE.MeshStandardMaterial({map:plasterTex('#c6f87e','#9ccc4f'), roughness:0.96});
  const ceilMat = std(0xe9ead9,{roughness:1});
  const skirtMat = std(0x5c6660,{roughness:0.8});
  const woodMat = new THREE.MeshStandardMaterial({map:woodTex('#8a5a2c'), roughness:0.85});
  const woodDark = std(0x5d3d1e,{roughness:0.9});
  const metalMat = std(0x9aa0a4,{roughness:0.45, metalness:0.75});
  const greyMat = std(0x8d9296,{roughness:0.6, metalness:0.4});
  const whiteMat = std(0xf1efe8,{roughness:0.85});
  const darkMat = std(0x24262a,{roughness:0.9});
  const glassMat = new THREE.MeshStandardMaterial({color:0xbfd9e2, transparent:true, opacity:0.32, roughness:0.1, metalness:0.2, side:THREE.DoubleSide});
  const mirrorMat = std(0xcfe4ee,{roughness:0.05, metalness:0.9});

  function collider(x1,z1,x2,z2,y1=APT_Y,y2=APT_Y+3){ const c={x1:Math.min(x1,x2),x2:Math.max(x1,x2),z1:Math.min(z1,z2),z2:Math.max(z1,z2),y1,y2}; W.colliders.push(c); return c; }
  // стена вдоль X на фиксированном z
  function wallX(z,x1,x2,yBot=APT_Y,yTop=APT_Y+3,mat=limeMat){
    const len=x2-x1, h=yTop-yBot; if(len<=0||h<=0) return;
    box(len,h,0.18,mat,(x1+x2)/2,(yBot+yTop)/2,z,g);
    box(len,0.22,0.22,skirtMat,(x1+x2)/2,yBot+0.11,z,g,false);
    collider(x1,z,x2,z,yBot,yTop);
  }
  function wallZ(x,z1,z2,yBot=APT_Y,yTop=APT_Y+3,mat=limeMat){
    const len=z2-z1, h=yTop-yBot; if(len<=0||h<=0) return;
    box(0.18,h,len,mat,x,(yBot+yTop)/2,(z1+z2)/2,g);
    box(0.22,0.22,len,skirtMat,x,yBot+0.11,(z1+z2)/2,g,false);
    collider(x,z1,x,z2,yBot,yTop);
  }
  function windowX(z,x1,x2,y1,y2){ // окно в стене вдоль X (юг/север)
    wallX(z,x1,x1+0.001); // noop guard
    const yB=APT_Y+y1, yT=APT_Y+y2;
    box(x2-x1,y1,0.2,limeMat,(x1+x2)/2,APT_Y+y1/2,z,g); collider(x1,z,x2,z,APT_Y,APT_Y+y1);
    box(x2-x1,3-y2,0.2,limeMat,(x1+x2)/2,(yT+APT_Y+3)/2,z,g); collider(x1,z,x2,z,yT,APT_Y+3);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1,y2-y1),glassMat); gl.position.set((x1+x2)/2,(yB+yT)/2,z); gl.rotation.y=Math.PI/2; gl.rotation.z=0; gl.rotation.set(0,0,0); gl.position.z=z; gl.rotation.y=0; g.add(gl);
    box(x2-x1,0.07,0.24,whiteMat,(x1+x2)/2,yB,z,g,false); box(x2-x1,0.07,0.24,whiteMat,(x1+x2)/2,yT,z,g,false);
    box(0.06,y2-y1,0.1,whiteMat,(x1+x2)/2,(yB+yT)/2,z,g,false);
  }
  function windowZ(x,z1,z2,y1,y2){
    const yB=APT_Y+y1, yT=APT_Y+y2;
    box(0.2,y1,z2-z1,limeMat,x,APT_Y+y1/2,(z1+z2)/2,g); collider(x,z1,x,z2,APT_Y,APT_Y+y1);
    box(0.2,3-y2,z2-z1,limeMat,x,(yT+APT_Y+3)/2,(z1+z2)/2,g); collider(x,z1,x,z2,yT,APT_Y+3);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(z2-z1,y2-y1),glassMat); gl.position.set(x,(yB+yT)/2,(z1+z2)/2); gl.rotation.y=Math.PI/2; g.add(gl);
    box(0.24,0.07,z2-z1,whiteMat,x,yB,(z1+z2)/2,g,false); box(0.24,0.07,z2-z1,whiteMat,x,yT,(z1+z2)/2,g,false);
  }

  // ───────────── КВАРТИРА ─────────────
  const flTex = terrazzoTex(); flTex.wrapS=flTex.wrapT=THREE.RepeatWrapping; flTex.repeat.set(10,7);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22.4,14.4), new THREE.MeshStandardMaterial({map:flTex,roughness:0.55}));
  floor.rotation.x=-Math.PI/2; floor.position.set(0,APT_Y+0.01,0); floor.receiveShadow=true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22.4,14.4), ceilMat);
  ceil.rotation.x=Math.PI/2; ceil.position.set(0,APT_Y+3,0); ceil.castShadow=true; g.add(ceil);
  W.heightZones.push({x1:-11.3,x2:11.3,z1:-7.3,z2:7.3,y:()=>APT_Y});

  // наружные стены с окнами
  // юг z=7
  wallX(7,-11,-8); windowX(7,-8,-6.2,0,2.5); // балконная дверь (стекло во весь рост, заперта)
  wallX(7,-6.2,-4.8,0,1.05); wallX(7,-6.2,-4.8,2.45,3); // окно спальни1 (низ+верх), стекло ниже
  { const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.4),glassMat); gl.position.set(-5.5,APT_Y+1.75,7); g.add(gl);
    box(1.4,0.06,0.24,whiteMat,-5.5,APT_Y+1.05,7,g,false); box(1.4,0.06,0.24,whiteMat,-5.5,APT_Y+2.45,7,g,false); collider(-6.2,7,-4.8,7,APT_Y,APT_Y+3); }
  wallX(7,-4.8,-4.8); windowX(7,-4.6,-2.6,1.2,2.3); wallX(7,-2.6,-0.4); windowX(7,-0.4,1.2,1.1,2.3);
  wallX(7,1.2,2.2); windowX(7,2.2,5.2,1.25,2.45); wallX(7,5.2,7); windowX(7,7,10.2,0.55,2.6); wallX(7,10.2,11);
  // север z=-7
  wallX(-7,-11,-9); windowX(-7,-9,-6,0.9,2.5); wallX(-7,-6,-1); windowX(-7,-1,2,1.1,2.3); wallX(-7,2,7); windowX(-7,7,10.2,0.55,2.6); wallX(-7,10.2,11);
  // запад x=-11 (вход) + восток окно гостиной
  wallZ(-11,-7,-0.62); wallZ(-11,0.62,7);
  wallX(-7,10.2,11); wallZ(11,-7,-4.5); windowZ(11,-4.5,-1,0.8,2.6); wallZ(11,-1,7);
  // входная дверь ( pivot ) + упавшая дверь
  const doorFrameMat=std(0xb9bcbe,{roughness:0.5,metalness:0.5});
  const doorPivot=new THREE.Group(); doorPivot.position.set(-11,APT_Y,-0.62); g.add(doorPivot);
  const entryPanel=box(0.07,2.08,1.24,std(0x6b4a26,{roughness:0.8}),0,1.04,0.62,doorPivot);
  box(0.1,0.1,0.06,metalMat,-0.02,1.02,1.08,doorPivot,false);
  const fallenDoor=box(0.08,1.24,2.08,woodDark,-9.75,APT_Y+0.06,0.15,g); fallenDoor.rotation.y=0.16; fallenDoor.visible=false;
  box(0.24,2.2,0.16,doorFrameMat,-11,APT_Y+1.1,-0.7,g,false); box(0.24,2.2,0.16,doorFrameMat,-11,APT_Y+1.1,0.7,g,false);
  box(0.24,0.14,1.56,doorFrameMat,-11,APT_Y+2.16,0,g,false);
  W.entranceDoor={pivot:doorPivot,panel:entryPanel,fallen:fallenDoor};
  W.entranceCollider=collider(-11.2,-0.62,-10.8,0.62,APT_Y,APT_Y+2.2);
  W.entranceOpen=false;
  // балкон (закрыт!): плита, перила, вид во двор
  box(3.2,0.14,1.7,std(0x9aa0a4,{roughness:0.9}),-7.1,APT_Y-0.05,7.85,g);
  box(3.2,0.06,0.06,metalMat,-7.1,APT_Y+1.05,8.66,g,false);
  for(let i=0;i<9;i++) box(0.04,1.05,0.04,metalMat,-8.6+i*0.38,APT_Y+0.52,8.66,g,false);
  box(0.06,0.06,1.7,metalMat,-8.68,APT_Y+1.05,7.85,g,false);
  const balconyGlass=new THREE.Mesh(new THREE.PlaneGeometry(1.8,2.5),glassMat); balconyGlass.position.set(-7.1,APT_Y+1.25,7.03); g.add(balconyGlass);
  collider(-8,6.85,-6.2,7.15,APT_Y,APT_Y+2.6); // балконная дверь ЗАПЕРТА — на балкон нельзя
  box(0.08,0.08,0.05,metalMat,-6.35,APT_Y+1.05,6.9,g,false);
  W.balconyDoorPos=new THREE.Vector3(-7.1,APT_Y+1.4,6.7);

  // внутренние перегородки
  // z=2 (южные комнаты): спальня1 дверь x[-6.9,-5.9]; дальше x[-5.9,-3]; холл ванны x[-3,0.5] открыт; кухня дверь x[4.8,5.8]
  wallX(2,-11,-6.9); wallX(2,-5.9,-3); wallX(2,0.5,4.8); wallX(2,5.8,6);
  // z=-2 (северные): спальня2 дверь [-6.9,-5.9]; кладовая дверь [-0.2,0.8]
  wallX(-2,-11,-6.9); wallX(-2,-5.9,-0.2); wallX(-2,0.8,6);
  // x=-3, x=0.5, x=6
  wallZ(-3,2,7,limeMat2); wallZ(-3,-7,-2,limeMat2);
  wallZ(0.5,2,7,limeMat2);
  wallZ(6,-7,-0.55,limeMat2); wallZ(6,0.55,7,limeMat2);
  // ванна: передняя z=3.2 дверь [-1.8,-0.9]; туалет z=5.2 дверь [-2.2,-1.5], x=-1.4
  wallX(3.2,-3,-1.8,APT_Y,APT_Y+3,std(0xdfe9e4,{roughness:0.5})); wallX(3.2,-0.9,0.5,APT_Y,APT_Y+3,std(0xdfe9e4,{roughness:0.5}));
  wallZ(-1.4,5.2,7,limeMat2);
  { const tm=new THREE.MeshStandardMaterial({map:tileTex('#7fb3a8','#cfe5de'),roughness:0.35});
    const tw=box(1.5,1.3,0.04,tm,-2.2,APT_Y+0.65,5.18,g,false); tw.rotation.y=0; box(1.5,1.3,0.04,tm,-2.2,APT_Y+0.65,6.98,g,false); }

  // ковры
  function rug(x,z,w,d,color){ const r=new THREE.Mesh(new THREE.PlaneGeometry(w,d),std(color,{roughness:1})); r.rotation.x=-Math.PI/2; r.position.set(x,APT_Y+0.03,z); r.receiveShadow=true; g.add(r); return r; }
  rug(-1.5,0,16,1.9,0x8a1f24); rug(8.5,-3.4,5,3.6,0x27355e); rug(-8,4.6,3.4,2.6,0x5e2735);

  // ───────────── МЕБЕЛЬ ─────────────
  const blanket1=std(0x7450a0,{roughness:1}), blanket2=std(0x2a6b8a,{roughness:1});
  function bed(x,z,rotY,blanket){
    const b=new THREE.Group(); b.position.set(x,APT_Y,z); b.rotation.y=rotY; g.add(b);
    box(1.6,0.34,2.3,woodDark,0,0.36,0,b); // рама высоко — под ней прячемся
    box(1.7,0.18,2.35,std(0xe8e2d2,{roughness:1}),0,0.62,0,b);
    box(1.62,0.1,1.7,blanket,0,0.74,0.28,b);
    const pil=box(1.1,0.16,0.55,whiteMat,0,0.76,-0.85,b); pil.rotation.x=0.18;
    box(1.6,0.85,0.1,woodDark,0,0.7,-1.18,b);
    [[-0.9,-1.1],[0.9,-1.1],[-0.9,1.1],[0.9,1.1]].forEach(p=>box(0.12,0.36,0.12,woodDark,p[0],0.18,p[1],b,false));
    // тёмная тень под кроватью
    const sh=new THREE.Mesh(new THREE.PlaneGeometry(1.5,2.2),new THREE.MeshBasicMaterial({color:0x050505,transparent:true,opacity:0.75}));
    sh.rotation.x=-Math.PI/2; sh.position.set(0,0.04,0); b.add(sh);
    collider(x-0.85,z-1.2,x+0.85,z+1.2,APT_Y,APT_Y+0.55);
    return b;
  }
  bed(-9.4,4.7,Math.PI/2,blanket1); // спальня1: изголовье к западу (rotY разворачивает)
  bed(-9.6,-4.7,Math.PI/2,blanket2);
  function wardrobe(x,z,rotY,id,label){
    const w=new THREE.Group(); w.position.set(x,APT_Y,z); w.rotation.y=rotY; g.add(w);
    box(1.5,2.25,0.62,woodMat,0,1.12,0,w);
    box(0.68,2.0,0.05,woodDark,-0.37,1.1,0.34,w,false); box(0.68,2.0,0.05,woodDark,0.37,1.1,0.34,w,false);
    box(0.05,0.3,0.06,metalMat,-0.06,1.1,0.38,w,false); box(0.05,0.3,0.06,metalMat,0.06,1.1,0.38,w,false);
    // коллайдер по миры
    const c=Math.abs(Math.sin(rotY))>0.5;
    if(c) collider(x-0.35,z-0.8,x+0.35,z+0.8); else collider(x-0.8,z-0.35,x+0.8,z+0.35);
    const spot={id,type:'wardrobe',label,pos:new THREE.Vector3(x,APT_Y,z),rotY,room:''};
    W.hiding.push(spot); return w;
  }
  wardrobe(-10.55,2.7,Math.PI/2,'ward1','ШКАФ');       // спальня1 (двери на восток)
  wardrobe(5.3,-6.45,0,'ward3','ШКАФ в кладовой');     // кладовая (двери на юг)
  wardrobe(10.55,-5.6,-Math.PI/2,'ward2','ШКАФ в зале'); // зал (двери на запад)
  W.hiding.push({id:'bed1',type:'underbed',label:'ПОД КРОВАТЬЮ',pos:new THREE.Vector3(-9.4,APT_Y,4.7),rotY:Math.PI/2});
  W.hiding.push({id:'bed2',type:'underbed',label:'ПОД КРОВАТЬЮ',pos:new THREE.Vector3(-9.6,APT_Y,-4.7),rotY:Math.PI/2});
  // стол+ПК спальня1
  { const d=new THREE.Group(); d.position.set(-4.4,APT_Y,6.35); g.add(d);
    box(1.9,0.07,0.8,woodMat,0,0.74,0,d); [[-0.85,-0.3],[0.85,-0.3],[-0.85,0.3],[0.85,0.3]].forEach(p=>box(0.07,0.74,0.07,darkMat,p[0],0.37,p[1],d,false));
    const mon=box(1.25,0.78,0.05,darkMat,0,1.28,-0.18,d); mon.rotation.x=-0.06;
    const scrTex=pcScreenTex();
    const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.12,0.66),new THREE.MeshStandardMaterial({map:scrTex,emissive:0xffffff,emissiveMap:pcScreenTex(),emissiveIntensity:0.85}));
    scr.position.set(0,1.28,-0.21); scr.rotation.y=Math.PI; scr.rotation.x=0.06; d.add(scr);
    box(0.5,0.03,0.18,darkMat,0,0.8,0.12,d,false); // клава
    cyl(0.05,0.04,0.11,std(0xff5348),0.55,0.83,0.1,d,10); // кружка
    collider(-5.35,5.95,-3.45,6.75,APT_Y,APT_Y+1.0);
    const ch=new THREE.Group(); ch.position.set(-4.4,APT_Y,5.5); ch.rotation.y=Math.PI; g.add(ch);
    box(0.5,0.06,0.48,darkMat,0,0.48,0,ch); box(0.5,0.62,0.06,darkMat,0,0.85,0.24,ch);
  }
  // плакаты и постеры-пасхалки
  function poster(tex,x,y,z,ry,w=1.0,h=1.3){
    const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,roughness:0.9}));
    p.position.set(x,y,z); p.rotation.y=ry; g.add(p); return p;
  }
  poster(posterTex([{t:'НЕ ВЕРЬ',size:40},{t:'СЁМЕ',size:44},{t:'он стучит',size:26},{t:'в 3 часа ночи',size:26}],'#2b0505','#ff6b60'),-9.35,APT_Y+1.9,2.12,0,1.1,1.45);
  poster(posterTex([{t:'SЁMA',size:46},{t:'ENERGY⚡',size:36},{t:'БЕГИ БЫСТРЕЕ',size:24}],'#06303d','#6fe8ff'),-3.1,APT_Y+1.8,4.5,-Math.PI/2,1.1,1.45);
  poster(TEX.corridor,-5.5,APT_Y+1.8,2.12,0,1.5,1.1);
  poster(posterTex([{t:'КВАРТИРА 49',size:34},{t:'там ремонт',size:26},{t:'уже 11 лет',size:26}],'#1c1c1c','#ffd95e'),-9.35,APT_Y+1.9,-2.12,Math.PI,1.1,1.45);
  poster(TEX.stairs49,-7,APT_Y+1.8,-2.12,Math.PI,1.5,1.1);
  poster(posterTex([{t:'FNAF',size:52},{t:'5 ночей',size:30},{t:'с ФЛОППОЙ',size:26}],'#0d1f0d','#9dff57'),-4.5,APT_Y+1.8,-2.12,Math.PI,1.1,1.45);
  poster(posterTex([{t:'ТИХО!',size:48},{t:'Сёма спит…',size:28},{t:'наверное',size:28}],'#241a05','#ffd95e'),5.9,APT_Y+1.8,-3.5,-Math.PI/2,1.0,1.3);
  // полка спальня1
  { box(1.6,0.06,0.35,woodMat,-4.2,APT_Y+1.7,2.25,g,false); box(1.6,0.06,0.35,woodMat,-4.2,APT_Y+1.32,2.25,g,false);
    for(let i=0;i<6;i++) box(0.16,0.34,0.24,std([0x8a3b2e,0x2e5e8a,0x7a8a2e,0x8a2e6b,0x555555,0xb8860b][i]),-4.75+i*0.22,APT_Y+1.5,2.25,g,false); }
  // ванная: ванна (прятаться), унитаз, раковина
  { const tub=new THREE.Group(); tub.position.set(-0.05,APT_Y,6.15); g.add(tub);
    box(0.78,0.58,1.72,whiteMat,0,0.32,0,tub);
    const inner=box(0.6,0.1,1.5,std(0x9fc8d4,{roughness:0.2}),0,0.58,0,tub,false);
    box(0.84,0.06,1.78,std(0xd8dde0,{roughness:0.4}),0,0.62,0,tub,false);
    cyl(0.035,0.035,0.22,metalMat,-0.3,0.78,0.75,tub,8);
    collider(-0.45,5.25,0.35,7.05,APT_Y,APT_Y+0.65);
    W.hiding.push({id:'tub',type:'tub',label:'В ВАННУ',pos:new THREE.Vector3(-0.05,APT_Y,6.15),rotY:0});
    const wc=new THREE.Group(); wc.position.set(-2.35,APT_Y,6.45); g.add(wc);
    box(0.5,0.55,0.18,whiteMat,0,0.55,-0.28,wc); cyl(0.21,0.15,0.4,whiteMat,0,0.26,0.05,wc,12);
    const sink=new THREE.Group(); sink.position.set(0.15,APT_Y,3.9); g.add(sink);
    cyl(0.09,0.13,0.75,whiteMat,0,0.38,0,sink,10); cyl(0.3,0.22,0.14,whiteMat,0,0.8,0,sink,14);
    const mir=new THREE.Mesh(new THREE.PlaneGeometry(0.55,0.8),mirrorMat); mir.position.set(0.42,APT_Y+1.65,3.9); mir.rotation.y=-Math.PI/2; g.add(mir);
    collider(-0.3,3.6,0.45,4.2,APT_Y,APT_Y+1);
  }
  // кухня
  { const counterMat=std(0xb9a888,{roughness:0.6});
    box(4.4,0.92,0.62,counterMat,3.2,APT_Y+0.46,6.6,g); collider(1.0,6.28,5.4,6.92,APT_Y,APT_Y+1.0);
    box(4.4,0.7,0.4,std(0x8a7a5c,{roughness:0.7}),3.2,APT_Y+2.1,6.72,g,false);
    box(0.62,0.06,0.55,darkMat,2.2,APT_Y+0.95,6.6,g,false); // плита
    const fridge=box(0.85,1.95,0.7,std(0xc9ced2,{roughness:0.35,metalness:0.5}),5.55,APT_Y+0.98,2.7,g); collider(5.1,2.32,6.0,3.08,APT_Y,APT_Y+2);
    box(0.05,0.5,0.05,metalMat,5.2,APT_Y+1.3,2.33,g,false);
    const tbl=new THREE.Group(); tbl.position.set(3.1,APT_Y,4.4); g.add(tbl);
    box(1.5,0.06,0.95,woodMat,0,0.76,0,tbl); [[-0.65,-0.38],[0.65,-0.38],[-0.65,0.38],[0.65,0.38]].forEach(p=>box(0.07,0.76,0.07,woodDark,p[0],0.38,p[1],tbl,false));
    [[-0.45,-0.85],[0.45,0.85]].forEach(p=>{ box(0.42,0.05,0.42,woodMat,p[0],0.45,p[1],tbl,false); box(0.05,0.45,0.05,woodDark,p[0]-0.15,0.22,p[1]-0.15,tbl,false); box(0.05,0.45,0.05,woodDark,p[0]+0.15,0.22,p[1]+0.15,tbl,false); });
    collider(2.3,3.9,3.9,4.9,APT_Y,APT_Y+0.5);
    // лампа
    cyl(0.02,0.02,0.8,darkMat,3.1,APT_Y+2.6,4.4,g,6); cyl(0.28,0.18,0.18,std(0xf0d9a0),3.1,APT_Y+2.2,4.4,g,14);
  }
  // кладовая: стиралка, полки, коробки
  { const wm=box(0.65,0.9,0.6,whiteMat,-2.2,APT_Y+0.45,-6.5,g); collider(-2.55,-6.85,-1.85,-6.15,APT_Y,APT_Y+1);
    const drum=cyl(0.24,0.24,0.06,darkMat,-2.2,APT_Y+0.5,-6.17,g,18); drum.rotation.x=Math.PI/2;
    for(let i=0;i<3;i++) box(2.2,0.05,0.4,woodMat,2.5,APT_Y+0.7+i*0.55,-6.7,g,false);
    [[3.4,-5.6],[4.1,-5.6],[3.7,-4.9]].forEach(p=>box(0.55,0.45,0.55,std(0xa8845c,{roughness:1}),p[0],APT_Y+0.23,p[1],g));
    collider(3.05,-5.9,4.45,-5.25,APT_Y,APT_Y+0.5);
  }
  // гостиная (зал): диван, ТВ, столик, растение, тумба
  let tvMat=null;
  { const sofaMat=std(0x5d4a7a,{roughness:1});
    const s=new THREE.Group(); s.position.set(8.6,APT_Y,-3.2); s.rotation.y=Math.PI; g.add(s);
    box(2.4,0.55,1.0,sofaMat,0,0.45,0,s); box(2.4,0.75,0.28,sofaMat,0,0.85,0.42,s);
    box(0.3,0.65,1.0,sofaMat,-1.15,0.62,0,s); box(0.3,0.65,1.0,sofaMat,1.15,0.62,0,s);
    box(1.0,0.42,1.15,woodMat,0,0.28,1.35,s);
    collider(7.2,-3.9,10.0,-2.4,APT_Y,APT_Y+0.9);
    // ТВ на северной стене
    const tvCanvas=document.createElement('canvas'); tvCanvas.width=256; tvCanvas.height=160;
    W.tvCanvas=tvCanvas; W.tvCtx=tvCanvas.getContext('2d');
    W.tvTex=new THREE.CanvasTexture(tvCanvas); W.tvTex.colorSpace=THREE.SRGBColorSpace;
    tvMat=new THREE.MeshStandardMaterial({map:W.tvTex,emissive:0xffffff,emissiveMap:W.tvTex,emissiveIntensity:0.7});
    const tv=new THREE.Mesh(new THREE.PlaneGeometry(2.0,1.25),tvMat); tv.position.set(8.6,APT_Y+1.75,-6.88); g.add(tv);
    box(2.15,1.4,0.07,darkMat,8.6,APT_Y+1.75,-6.94,g,false);
    box(2.2,0.5,0.45,woodDark,8.6,APT_Y+0.25,-6.65,g); collider(7.5,-6.9,9.7,-6.4,APT_Y,APT_Y+0.55);
    // растение в углу
    cyl(0.22,0.16,0.35,std(0x9a5a3a),10.4,APT_Y+0.18,2.8,g,10);
    const leafM=std(0x3d7a2e,{roughness:1});
    for(let i=0;i<5;i++){ const lf=new THREE.Mesh(new THREE.SphereGeometry(0.32,8,6),leafM); lf.position.set(10.4+(Math.random()-0.5)*0.5,APT_Y+0.8+Math.random()*0.5,2.8+(Math.random()-0.5)*0.5); lf.scale.y=1.4; lf.castShadow=true; g.add(lf); }
    // полка с книгами у восточной стены
    box(0.35,1.9,1.8,woodMat,10.7,APT_Y+0.95,0.5,g); collider(10.5,-0.45,10.9,1.45,APT_Y,APT_Y+1.9);
    for(let i=0;i<8;i++) box(0.24,0.32,0.16,std([0x8a3b2e,0x2e5e8a,0x7a8a2e,0xb8860b][i%4]),10.62,APT_Y+0.75,-0.2+i*0.19,g,false);
  }
  // коридор: обувь, тумба, доска с фото, зеркало
  { box(1.6,0.5,0.4,woodDark,-8.5,APT_Y+0.25,-1.72,g); collider(-9.3,-1.95,-7.7,-1.5,APT_Y,APT_Y+0.6);
    [[-8.9,-1.7],[-8.3,-1.7]].forEach(p=>{ box(0.28,0.11,0.12,std(0x333333),p[0],APT_Y+0.06,p[1],g,false); });
    const board=box(1.7,1.15,0.06,woodMat,1.5,APT_Y+1.8,-1.9,g,false);
    const bp=new THREE.Mesh(new THREE.PlaneGeometry(1.55,1.0),new THREE.MeshStandardMaterial({map:TEX.corridor,roughness:0.7}));
    bp.position.set(1.5,APT_Y+1.8,-1.86); g.add(bp);
    const mir2=new THREE.Mesh(new THREE.PlaneGeometry(0.7,1.6),mirrorMat); mir2.position.set(-5,APT_Y+1.55,1.9); mir2.rotation.y=Math.PI; g.add(mir2);
  }
  // спальня2 стол
  { box(1.4,0.07,0.7,woodMat,-10.3,APT_Y+0.74,-2.6,g); box(0.07,0.74,0.07,darkMat,-10.9,APT_Y+0.37,-2.9,g,false); box(0.07,0.74,0.07,darkMat,-9.7,APT_Y+0.37,-2.3,g,false);
    collider(-11,-2.95,-9.6,-2.25,APT_Y,APT_Y+0.8); }

  // свет квартиры
  const hemi=new THREE.HemisphereLight(0xd8ffd0,0x2a3320,0.55); g.add(hemi);
  function roomLight(x,z,color=0xffe9c4,inten=14,dist=9){
    const L=new THREE.PointLight(color,inten,dist,1.6); L.position.set(x,APT_Y+2.6,z); g.add(L);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),new THREE.MeshBasicMaterial({color:0xfff2cf})); bulb.position.copy(L.position); g.add(bulb);
    cyl(0.02,0.02,0.35,darkMat,x,APT_Y+2.85,z,g,6);
    return L;
  }
  W.lights={ corr1:roomLight(-8,0,0xeaffe0,16,11), corr2:roomLight(-1,0,0xeaffe0,16,11), corr3:roomLight(5,0,0xeaffe0,14,10),
    bed1:roomLight(-7,4.5), bed2:roomLight(-7,-4.5), bath:roomLight(-1,5.2,0xdff4ff,12,8), kitchen:roomLight(3,4.4,0xffe2b0,16,10),
    living:roomLight(8.5,-1,0xffe9c4,20,13), storage:roomLight(1,-4.5,0xcfe8ff,10,9) };

  // ───────────── ЭНЕРГЕТИКИ «SЁMA ENERGY» ─────────────
  const canTex=canLabelTex();
  const canMatSide=new THREE.MeshStandardMaterial({map:canTex,roughness:0.35,metalness:0.4,emissive:0x0a3d4d,emissiveIntensity:0.7});
  const canTopMat=std(0xd6dade,{roughness:0.25,metalness:0.85});
  function energy(x,y,z){
    const c=new THREE.Group(); c.position.set(x,y,z); g.add(c);
    const body=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.17,16),canMatSide); body.castShadow=true; c.add(body);
    const top=cyl(0.045,0.045,0.015,canTopMat,0,0.09,0,c,16);
    const glow=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),new THREE.MeshBasicMaterial({color:0x39d8ff,transparent:true,opacity:0.28}));
    c.add(glow);
    const rec={mesh:c,pos:new THREE.Vector3(x,y,z),taken:false,phase:Math.random()*6};
    W.energies.push(rec); return rec;
  }
  energy(-4.0,APT_Y+0.87,6.3);      // на столе у ПК
  energy(4.3,APT_Y+1.02,6.55);      // кухонная стойка
  energy(3.1,APT_Y+0.89,4.4);       // кухонный стол
  energy(-1.6,APT_Y+1.15,-6.55);    // кладовая полка
  energy(0.05,APT_Y+1.0,3.9);       // раковина
  energy(-10.3,APT_Y+0.88,-2.6);    // стол спальня2
  energy(-8.5,APT_Y+0.62,-1.72);    // тумба в коридоре
  energy(8.6,APT_Y+0.62,-4.55);     // столик в зале (перед ТВ полкой) — на ТВ-тумбе
  energy(10.6,APT_Y+1.75,0.9);      // полка в зале

  // ───────────── ПОДЪЕЗД (12 этажей вниз) ─────────────
  const shaftTex=plasterTex('#b9f26e','#93c24a'); shaftTex.wrapS=shaftTex.wrapT=THREE.RepeatWrapping; shaftTex.repeat.set(4,2);
  const shaftMat=new THREE.MeshStandardMaterial({map:shaftTex,roughness:0.95});
  const stepTopMat=std(0x8a7355,{roughness:0.9}); const stepMat=std(0x7d8287,{roughness:0.85});
  const FLOORS=11; // лестница с 12-го (y33) до 1-го (y0) = 11 пролётов
  // наружные стены шахты
  function shaftWallX(z,x1,x2){
    const m=box(x2-x1,36,0.25,shaftMat,(x1+x2)/2,18,z,g); m.receiveShadow=true;
    collider(x1,z,x2,z,0,36);
  }
  function shaftWallZ(x,z1,z2,y1=0,y2=36){
    box(0.25,y2-y1,z2-z1,shaftMat,x,(y1+y2)/2,(z1+z2)/2,g);
    collider(x,z1,x,z2,y1,y2);
  }
  shaftWallZ(-17,-5,5);
  // восточная стена шахты (x=-11.12): сегменты + проход только на 12 этаже
  shaftWallZ(-11.12,-5,-0.62); shaftWallZ(-11.12,0.62,5); shaftWallZ(-11.12,-0.62,0.62,0,APT_Y);
  { const shCeil=new THREE.Mesh(new THREE.PlaneGeometry(6.2,10.2),std(0x9aa08e,{roughness:1}));
    shCeil.rotation.x=Math.PI/2; shCeil.position.set(-14,36.05,0); shCeil.castShadow=true; g.add(shCeil); }
  shaftWallX(-5,-17,-11); // северная глухая
  // южная стена z=5 с проходом в вестибюль на 1 этаже (x -13.5..-11.5) — коллайдеры по выс этажам
  box(5.5,36,0.25,shaftMat,-14.25,18,5,g); collider(-17,5,-13.5,5,0,36);
  box(0.5,36,0.25,shaftMat,-11.25,18,5,g); collider(-11.5,5,-11,5,0,36);
  box(2,33,0.25,shaftMat,-12.5,19.5,5,g); // над проходом вестибюля (выше 1 этажа)
  // квартира со стороны шахты на 12 этаже закрыта стеной выше; на остальных этажах — глухая стена x=-11 не нужна (башня)
  // пролёты: каждый этаж — площадка у одного торца + марш к другому
  const railMat=std(0xaeb6ba,{roughness:0.35,metalness:0.8});
  function railing(x1,z1,x2,z2,y1,y2){
    const len=Math.hypot(x2-x1,z2-z1), n=Math.max(2,Math.round(len/0.9));
    for(let i=0;i<=n;i++){ const t=i/n; cyl(0.03,0.03,0.95,railMat,lerp(x1,x2,t),lerp(y1,y2,t)+0.48,lerp(z1,z2,t),g,8); }
    const bar=cyl(0.035,0.035,len+0.1,railMat,(x1+x2)/2,(y1+y2)/2+0.95,(z1+z2)/2,g,8);
    bar.position.y=(y1+y2)/2+0.95;
    bar.lookAt(x2,(y2+y1)/2+0.95,z2); bar.rotateX(0); // цилиндр вдоль Y — повернём через quaternion ниже
    const dir=new THREE.Vector3(x2-x1,y2-y1,z2-z1); const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    bar.quaternion.copy(q);
    const mid=cyl(0.025,0.025,len,railMat,(x1+x2)/2,(y1+y2)/2+0.5,(z1+z2)/2,g,8); mid.quaternion.copy(q);
  }
  const doorNumTex=(n)=>canvasTex(128,128,(gg,w,h)=>{ gg.fillStyle='#20242a'; gg.fillRect(0,0,w,h); gg.fillStyle='#ffd95e'; gg.font='900 62px Arial Black'; gg.textAlign='center'; gg.fillText(n,w/2,84); });
  const mailboxFrameMat=std(0x9aa0a4,{roughness:0.5,metalness:0.6});
  // восточная полоска-площадка у входной двери квартиры (12 этаж): дверь открывается на неё, дальше — к верху марша
  { const plat=box(1.7,0.25,5.2,stepMat,-11.85,APT_Y-0.13,0,g); plat.receiveShadow=true;
    W.heightZones.push({x1:-12.7,x2:-11,z1:-2.6,z2:2.6,y:()=>APT_Y});
    railing(-12.6,0.4,-12.6,2.6,APT_Y,APT_Y); }
  for(let f=12;f>=1;f--){
    const yTop=(f-1)*3, yBot=yTop-3;
    const southLanding = (f%2===1); // нечётные этажи — площадка на юге; 12-й этаж — северная, 1-й — южная (выход в вестибюль)
    const lz1 = southLanding? 2.6 : -5, lz2 = southLanding? 5 : -2.6;
    // площадка
    const land=new THREE.Mesh(new THREE.BoxGeometry(6,0.25,2.4),new THREE.MeshStandardMaterial({map:flTex,roughness:0.6}));
    land.position.set(-14,yTop-0.12,(lz1+lz2)/2); land.receiveShadow=true; g.add(land);
    W.heightZones.push({x1:-17,x2:-11,z1:lz1,z2:lz2,y:()=>yTop});
    if(f>=2){
      // марш от площадки вниз к следующей: от zEdge к противоположному торцу
      const zStart = southLanding? 2.6 : -2.6;
      const zEnd = southLanding? -2.6 : 2.6;
      const steps=12;
      for(let i=0;i<steps;i++){
        const t=i/(steps-1);
        const z=lerp(zStart,zEnd,t), y=lerp(yTop,yBot,t);
        const st=box(5.8,0.22,0.52,stepMat,-14,y-0.11,z,g); st.receiveShadow=true;
        box(5.8,0.05,0.5,stepTopMat,-14,y+0.02,z,g,false);
      }
      // косоуры
      const flightLen=Math.hypot(5.2,3);
      const beam=box(0.18,0.5,flightLen,stepMat,-16.8,(yTop+yBot)/2-0.3,(zStart+zEnd)/2,g);
      beam.rotation.x=Math.atan2(3,5.2)*(southLanding?-1:1);
      const beam2=box(0.18,0.5,flightLen,stepMat,-11.2,(yTop+yBot)/2-0.3,(zStart+zEnd)/2,g);
      beam2.rotation.x=beam.rotation.x;
      W.heightZones.push({x1:-17,x2:-11,z1:Math.min(zStart,zEnd)-0.3,z2:Math.max(zStart,zEnd)+0.3,
        y:(x,z)=>{ const t=clamp((z-zStart)/(zEnd-zStart),0,1); return lerp(yTop,yBot,t); }});
      // перила вдоль марша (у средней линии — ограждение колодца-визуала нет, перила у стен)
      railing(-16.7,zStart,-16.7,zEnd,yTop,yBot); railing(-11.3,zStart,-11.3,zEnd,yTop,yBot);
    }
    // (перила площадки не ставим поперёк прохода с марша)
    // почтовые ящики на стене шахты у площадки (как на фото)
    const mbz = (lz1+lz2)/2;
    const mb=new THREE.Group(); mb.position.set(-16.75,yTop+1.35,mbz); g.add(mb);
    box(0.28,1.05,3.6,mailboxFrameMat,0,0,0,mb);
    const mbf=new THREE.Mesh(new THREE.PlaneGeometry(3.4,0.9),new THREE.MeshStandardMaterial({map:mailboxTex(),roughness:0.5,metalness:0.4}));
    mbf.position.set(0.15,0,0); mbf.rotation.y=Math.PI/2; mb.add(mbf);
    // двери квартир на площадке (декоративные, x=-11 стена)
    const dn = 49+(12-f)*2+((f%2)?1:0);
    const dnum = f===5? '49' : f===12? '50–51' : String(dn);
    const doorM=box(0.1,2.1,1.05, f===5? std(0x14161a,{roughness:0.6}) : std(0x27313d,{roughness:0.7}), -11.05, yTop+1.05, mbz-Math.sign(mbz||1)*0.0 - (southLanding? 1.1 : -1.1), g);
    const numPlane=new THREE.Mesh(new THREE.PlaneGeometry(0.34,0.34),new THREE.MeshStandardMaterial({map:doorNumTex(dnum),roughness:0.7}));
    numPlane.position.set(-11.16,yTop+1.78,doorM.position.z); numPlane.rotation.y=-Math.PI/2; g.add(numPlane);
    // лифтовая шахта-выступ
    const lift=box(0.5,2.3,1.5,greyMat,-11.1,yTop+1.15,mbz+(southLanding?-1.4:1.4),g);
    box(0.56,0.18,1.56,metalMat,-11.1,yTop+2.35,lift.position.z,g,false);
    // свет подъезда на этажах
    if(f%2===0||f===12||f===1){
      const L=new THREE.PointLight(0xe8ffd8,10,11,1.7); L.position.set(-14,yTop+2.6,(lz1+lz2)/2); g.add(L);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.09,8,6),new THREE.MeshBasicMaterial({color:0xf4ffd9})); bulb.position.copy(L.position); g.add(bulb);
    }
  }
  // потолочные перекрытия шахты (между этажами — визуально плиты над площадками не перекрывают марши: только края)
  // события подъезда: бабка, ремонт, военкомат, переезд, крики
  function simpleFigure(jacketColor,pantsColor,skinTone=0xf2c9a4,hatColor=null,hatKind='cap'){
    const f=new THREE.Group();
    const jm=std(jacketColor,{roughness:1}), pm=std(pantsColor,{roughness:1}), sm=std(skinTone,{roughness:0.65});
    box(0.44,0.62,0.26,jm,0,1.08,0,f);
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,16,12),sm); head.scale.set(0.88,1.2,0.95); head.position.y=1.62; head.castShadow=true; f.add(head);
    if(hatKind==='cap'){ const cap=cyl(0.17,0.18,0.09,std(hatColor||0x222222),0,1.76,0,f,14); box(0.2,0.03,0.16,std(hatColor||0x222222),0,1.72,0.18,f,false); }
    if(hatKind==='scarf'){ const sc=new THREE.Mesh(new THREE.ConeGeometry(0.2,0.3,12),std(hatColor||0x8a2e4a)); sc.position.y=1.72; f.add(sc); }
    if(hatKind==='helmet'){ const hm=new THREE.Mesh(new THREE.SphereGeometry(0.185,14,10,0,Math.PI*2,0,Math.PI/2),std(0x3d5a26,{roughness:0.5})); hm.position.y=1.66; f.add(hm); }
    const armL=new THREE.Group(); armL.position.set(-0.28,1.32,0); f.add(armL); cyl(0.055,0.045,0.55,jm,0,-0.28,0,armL,10);
    const armR=new THREE.Group(); armR.position.set(0.28,1.32,0); f.add(armR); cyl(0.055,0.045,0.55,jm,0,-0.28,0,armR,10);
    box(0.15,0.75,0.17,pm,-0.12,0.4,0,f); box(0.15,0.75,0.17,pm,0.12,0.4,0,f);
    return {group:f,armL,armR,head};
  }
  W.simpleFigure=simpleFigure;
  // этаж 10 — бабка у открытой двери
  { const y=27, fig=simpleFigure(0x7a3b5e,0x4a4450,0xf0c8b0,0xb84a6e,'scarf'); fig.group.position.set(-12.3,y,-3.6); fig.group.rotation.y=Math.PI*0.15; fig.group.scale.setScalar(0.92);
    fig.group.rotation.x=0.12; g.add(fig.group); W.events.push({pos:new THREE.Vector3(-12.3,28.5,-3.6), text:'👵 БАБКА ВАЛЯ: «Ой, внучок, беги-беги! Он сверху уже! У меня ремонт, не до Сёмы!»', shown:false});
    const dr=box(0.08,2.05,1.0,std(0x6b4a26),-11.35,y+1.02,-4.35,g); dr.rotation.y=-0.9;
    box(0.5,0.35,0.35,std(0xb8860b),-11.6,y+0.18,-4.6,g,false); // краска
  }
  // этаж 8 — ремонт: лестница, мужик с дрелью, мешки
  { const y=21, fig=simpleFigure(0x3c4654,0x2e3440); fig.group.position.set(-15.6,y,-3.8); fig.group.rotation.y=0.4; g.add(fig.group);
    fig.armR.rotation.x=-1.2; box(0.3,0.1,0.1,std(0xd8b13a),0,-0.55,0.1,fig.armR,false);
    W.events.push({pos:new THREE.Vector3(-15.6,22.5,-3.8), text:'🔨 СОСЕД: «Мы ТУТ РЕМОНТ ДЕЛАЕМ! Сёма? Какой Сёма? Не мешай перфоратором работать!»', shown:false});
    const lad=new THREE.Group(); lad.position.set(-15.9,y,-4.4); lad.rotation.x=-0.25; g.add(lad);
    box(0.06,2.2,0.04,metalMat,-0.25,1.1,0,lad,false); box(0.06,2.2,0.04,metalMat,0.25,1.1,0,lad,false);
    for(let i=0;i<5;i++) box(0.56,0.04,0.05,metalMat,0,0.3+i*0.42,0,lad,false);
    [[-14.6,-4.3],[-14.1,-4.0]].forEach(p=>{ const bag=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,8),std(0xbfb49a,{roughness:1})); bag.scale.y=0.75; bag.position.set(p[0],y+0.24,p[1]); bag.castShadow=true; g.add(bag); });
  }
  // этаж 6 — военкомат пришёл к соседу: двое ТЦК у двери
  { const y=15;
    const s1=simpleFigure(0x3d5a26,0x33491c,0xf2c9a4,0x3d5a26,'helmet'); s1.group.position.set(-12.2,y,-3.4); s1.group.rotation.y=Math.PI*0.15; g.add(s1.group); W.tcc.push({fig:s1,base:0});
    const s2=simpleFigure(0x46543a,0x33491c,0xe8b98f,0x3d5a26,'helmet'); s2.group.position.set(-13.1,y,-4.1); s2.group.rotation.y=Math.PI*0.35; g.add(s2.group); W.tcc.push({fig:s2,base:0});
    s1.armR.rotation.x=-1.5; // стучит
    W.events.push({pos:new THREE.Vector3(-12.5,16.5,-3.7), text:'🪖 ТЦК: «ОТКРЫВАЙ! ПОВЕСТКА! КВАРТИРА 49 — ВЫХОДИТЬ!»', shown:false});
    const banTex=canvasTex(512,128,(gg,w,h)=>{ gg.fillStyle='#3d5a26'; gg.fillRect(0,0,w,h); gg.fillStyle='#fff'; gg.font='900 58px Arial Black,Arial'; gg.textAlign='center'; gg.fillText('ТЦК • ПОВЕСТКА',w/2,84); });
    const ban=new THREE.Mesh(new THREE.PlaneGeometry(1.9,0.45),new THREE.MeshBasicMaterial({map:banTex}));
    ban.position.set(-11.02,y+2.35,-3.75); ban.rotation.y=-Math.PI/2; g.add(ban);
  }
  // этаж 4 — переезд: коробки и мужик с коробкой
  { const y=9, fig=simpleFigure(0x8a5a2e,0x4a3b2a); fig.group.position.set(-15.2,y,-3.6); fig.group.rotation.y=-0.7; g.add(fig.group);
    fig.armL.rotation.x=-1.3; fig.armR.rotation.x=-1.3; box(0.45,0.4,0.45,std(0xa8845c),0,1.25,0.32,fig.group,false);
    W.events.push({pos:new THREE.Vector3(-15.2,10.5,-3.6), text:'📦 ПЕРЕЕЗД: «Не беги так, парень! Сёма? Мы от него как раз переезжаем!»', shown:false});
    [[-16.2,-2.8],[-16.2,-3.5],[-16.2,-3.15],[-15.4,-2.9]].forEach((p,i)=>box(0.6,0.55,0.6,std(0xa8845c,{roughness:1}),p[0],y+0.28+(i===2?0.55:0),p[1],g));
  }
  // этаж 2 — орущий сосед из-за двери + детский велосипед
  { W.events.push({pos:new THREE.Vector3(-14,4.2,-4), text:'😡 ЗА ДВЕРЬЮ: «ТИШИНА!!! ПОСЛЕ 23:00 НЕ БЕГАТЬ!!!»', shown:false}); }

  // ───────────── ВЕСТИБЮЛЬ 1 ЭТАЖА (как на фотках) ─────────────
  const lobbyTile=new THREE.MeshStandardMaterial({map:tileTex('#9c3f28','#dcbd9c'),roughness:0.5});
  lobbyTile.map.wrapS=lobbyTile.map.wrapT=THREE.RepeatWrapping; lobbyTile.map.repeat.set(6,4);
  const lobbyFloor=new THREE.Mesh(new THREE.PlaneGeometry(10.5,7.5),lobbyTile); lobbyFloor.rotation.x=-Math.PI/2; lobbyFloor.position.set(-13,0.02,8.6); lobbyFloor.receiveShadow=true; g.add(lobbyFloor);
  { const lc=new THREE.Mesh(new THREE.PlaneGeometry(10.6,7.6),std(0xd8dcd2,{roughness:1})); lc.rotation.x=Math.PI/2; lc.position.set(-13,3.12,8.6); lc.castShadow=true; g.add(lc);
    const lL=new THREE.PointLight(0xfff2d8,16,12,1.6); lL.position.set(-13,2.7,8.6); g.add(lL); }
  W.heightZones.push({x1:-18.2,x2:-7.8,z1:5,z2:12.3,y:()=>0});
  const whiteTileMat=new THREE.MeshStandardMaterial({map:tileTex('#dfe4e6','#c3ccd0'),roughness:0.4});
  function lobbyWall(x,z,len,alongZ,y1=0,y2=3.1,mat=whiteTileMat){
    let m; if(alongZ) m=box(0.25,y2-y1,len,mat,x,(y1+y2)/2,z,g); else m=box(len,y2-y1,0.25,mat,(x), (y1+y2)/2,z,g);
    if(alongZ) collider(x,z-len/2,z+len/2,y1,y2); // для alongZ z — центр; ниже скорректируем вызовы
    return m;
  }
  // западная стена вестибюля x=-18
  { const m=box(0.25,3.1,7.5,whiteTileMat,-18,1.55,8.6,g); collider(-18,4.9,-18,12.3,0,3.1); 
    const m2=box(0.25,3.1,7.5,shaftMat,-18,1.55,8.6+0.0,g,false); m2.visible=false; }
  // восточная стена x=-8 (с окнами в двор)
  box(0.25,1.0,7.5,whiteTileMat,-8,0.5,8.6,g); collider(-8,4.9,-8,12.3,0,1.0);
  box(0.25,0.7,7.5,whiteTileMat,-8,2.75,8.6,g); collider(-8,4.9,-8,12.3,2.4,3.1);
  { const gl=new THREE.Mesh(new THREE.PlaneGeometry(7.5,1.4),glassMat); gl.position.set(-8,1.7,8.6); gl.rotation.y=Math.PI/2; g.add(gl);
    for(let i=0;i<4;i++) box(0.1,1.4,0.08,darkMat,-8,1.7,5.6+i*1.9,g,false); }
  // южная стена с дверями z=12: проём x[-10.6,-8.6]
  box(7.4,3.1,0.25,whiteTileMat,-14.3,1.55,12.2,g); collider(-18,12.2,-10.6,12.2,0,3.1);
  box(0.6,3.1,0.25,whiteTileMat,-8.3,1.55,12.2,g); collider(-8.6,12.2,-8,12.2,0,3.1);
  box(2.2,0.6,0.25,whiteTileMat,-9.6,2.85,12.2,g); collider(-10.6,12.2,-8.6,12.2,2.55,3.1);
  // деревянные входные двери (открываются в кат-сцене)
  const exitPivotL=new THREE.Group(); exitPivotL.position.set(-10.6,0,12.1); g.add(exitPivotL);
  const exitDoorL=box(0.08,2.5,1.0,new THREE.MeshStandardMaterial({map:woodTex('#a06a34'),roughness:0.8}),0,1.25,0.5,exitPivotL);
  exitDoorL.position.set(0.5,1.25,0); exitDoorL.geometry=new THREE.BoxGeometry(1.0,2.5,0.08);
  // pivots закрыты при rotation.y=0; в финале: L.rotation.y->-2.05, R.rotation.y->+2.05
  const exitPivotR=new THREE.Group(); exitPivotR.position.set(-8.6,0,12.1); g.add(exitPivotR);
  const exitDoorR=box(1.0,2.5,0.08,new THREE.MeshStandardMaterial({map:woodTex('#a06a34'),roughness:0.8}),-0.5,1.25,0,exitPivotR);
  box(0.3,0.06,0.06,metalMat,-10.75,1.15,11.95,g,false); box(0.3,0.06,0.06,metalMat,-8.45,1.15,11.95,g,false);
  W.exitDoors={L:exitPivotL,R:exitPivotR};
  W.exitCollider=collider(-10.6,11.9,-8.6,12.35,0,2.6);
  // красная ковровая дорожка (как на фото!) + подъёмник для колясок
  { const carpetTex=canvasTex(256,256,(gg,w,h)=>{ gg.fillStyle='#7a1f1f'; gg.fillRect(0,0,w,h); gg.strokeStyle='#d8b25e'; gg.lineWidth=8; gg.strokeRect(12,12,w-24,h-24);
      gg.fillStyle='#a83a2e'; for(let i=0;i<300;i++) gg.fillRect(Math.random()*w,Math.random()*h,4,4);
      gg.fillStyle='#e8c877'; gg.font='900 44px Georgia'; gg.textAlign='center'; gg.fillText('✿',w/2,h/2+14); });
    carpetTex.wrapS=carpetTex.wrapT=THREE.RepeatWrapping; carpetTex.repeat.set(1,3);
    const cp=new THREE.Mesh(new THREE.PlaneGeometry(2.6,6.4),new THREE.MeshStandardMaterial({map:carpetTex,roughness:1}));
    cp.rotation.x=-Math.PI/2; cp.position.set(-9.6,0.045,9.0); cp.receiveShadow=true; g.add(cp); }
  { // лестница с подъёмником (фото lift.jpg) у восточной стены вестибюля к площадке y0 (декоративно, у входа с улицы выше?)
    const plat=box(0.9,0.12,2.2,greyMat,-9.2,0.9,6.4,g); plat.rotation.x=-0.5;
    box(0.12,1.1,0.12,metalMat,-9.6,0.55,5.9,g,false); box(0.12,1.1,0.12,metalMat,-8.8,1.35,6.9,g,false);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(0.4,0.4),new THREE.MeshBasicMaterial({map:canvasTex(128,128,(gg,w,h)=>{ gg.fillStyle='#fff'; gg.fillRect(0,0,w,h); gg.fillStyle='#1450a0'; gg.font='900 74px Arial'; gg.textAlign='center'; gg.fillText('♿',w/2,92); })}));
    sign.position.set(-9.2,1.5,5.6); sign.rotation.y=Math.PI; sign.rotation.x=0.4; g.add(sign);
    const cab=box(0.7,1.1,0.9,greyMat,-17.4,0.6,6.2,g); collider(-17.8,5.75,-17.0,6.65,0,1.2);
  }
  // доска объявлений с фото подъезда
  { const bp=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.05),new THREE.MeshStandardMaterial({map:TEX.lobby,roughness:0.7}));
    bp.position.set(-17.85,1.8,9.5); bp.rotation.y=Math.PI/2; g.add(bp);
    box(0.06,1.2,1.75,woodDark,-17.9,1.8,9.5,g,false); }
  W.heightZones.push({x1:-30,x2:30,z1:12.3,z2:120,y:()=>0}); // двор
  W.heightZones.push({x1:-60,x2:-18.2,z1:-8,z2:12.3,y:()=>0});
  W.heightZones.push({x1:-8,z1:-8,x2:20,z2:5,y:()=>0}); // под башней сбоку (обычно не используется)

  // ───────────── ЭКСТЕРЬЕР БАШНИ (2 половинки — для финала!) ─────────────
  const facade=facadeTex();
  const facadeMat=new THREE.MeshStandardMaterial({map:facade,roughness:0.9});
  function towerHalf(cx,w){
    const grp=new THREE.Group(); grp.position.set(cx,0,0); g.add(grp);
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,36,15),facadeMat); m.position.set(0,18,0); m.castShadow=true; m.receiveShadow=true; grp.add(m);
    const roof=box(w+0.3,0.5,15.3,std(0x3a4046,{roughness:0.9}),0,36.2,0,grp);
    return grp;
  }
  W.towerL=towerHalf(-10.25,14.5); // x -17.5..-3
  W.towerR=towerHalf(4.25,14.5);   // x -3..11.5
  // жёлтый входной блок с семёркой поверх вестибюля
  { const yb=new THREE.Mesh(new THREE.BoxGeometry(10.6,3.4,7.7),new THREE.MeshStandardMaterial({map:facadeTex(),roughness:0.9}));
    yb.position.set(-13,1.7,8.6); yb.castShadow=true; g.add(yb); W.entranceBlock=yb; }
  // обломки для разрыва дома
  W.debris=[];
  for(let i=0;i<16;i++){
    const d=box(0.5+Math.random()*1.4,0.4+Math.random()*1.0,0.5+Math.random()*1.2,i%3?std(0xd8d4c8,{roughness:1}):std(0xe8c33c,{roughness:1}),
      -3+(Math.random()-0.5)*3, 6+Math.random()*26, (Math.random()-0.5)*13, g);
    d.visible=false; d.userData={vy:0,vr:(Math.random()-0.5)*3,delay:Math.random()*0.7};
    W.debris.push(d);
  }

  // ───────────── ДВОР: земля, снег, деревья, машины, город ─────────────
  const yardTex=canvasTex(512,512,(gg,w,h)=>{
    gg.fillStyle='#6d7a4e'; gg.fillRect(0,0,w,h);
    for(let i=0;i<260;i++){ gg.fillStyle=Math.random()<0.6?'#e8ecec':'#8a7a5c'; gg.globalAlpha=0.25+Math.random()*0.5;
      gg.beginPath(); gg.ellipse(Math.random()*w,Math.random()*h,8+Math.random()*40,5+Math.random()*20,Math.random()*3,0,7); gg.fill(); }
    gg.globalAlpha=1;
  });
  yardTex.wrapS=yardTex.wrapT=THREE.RepeatWrapping; yardTex.repeat.set(14,14);
  const yard=new THREE.Mesh(new THREE.PlaneGeometry(220,220),new THREE.MeshStandardMaterial({map:yardTex,roughness:1}));
  yard.rotation.x=-Math.PI/2; yard.position.set(0,-0.03,40); yard.receiveShadow=true; g.add(yard);
  const road=box(10,0.04,80,std(0x3c4044,{roughness:0.95}),-24,0.01,32,g,false); road.receiveShadow=true;
  const path=box(4,0.04,26,std(0x555a5e,{roughness:0.95}),-9.6,0.01,19,g,false);
  // грязные снежные кучи (как на фото зима→весна)
  const snowMat=std(0xe3ddd2,{roughness:1});
  const snowSpots=[[-16,14],[-5,16],[3,14],[-14,-2],[14,12],[-20,20],[8,22],[-3,26],[16,18],[-11,30]];
  snowSpots.forEach(p=>{ const s=new THREE.Mesh(new THREE.ConeGeometry(1.6+Math.random()*1.8,0.7+Math.random()*0.7,10),snowMat); s.position.set(p[0],0.4,p[1]); s.castShadow=true; s.receiveShadow=true; g.add(s); });
  // голые деревья
  function tree(x,z,s=1){
    const t=new THREE.Group(); t.position.set(x,0,z); t.scale.setScalar(s); g.add(t);
    const bm=std(0x3a2e24,{roughness:1});
    cyl(0.09,0.16,2.6,bm,0,1.3,0,t,8);
    for(let i=0;i<6;i++){ const br=cyl(0.02,0.05,1.5,bm,0,2.4,0,t,6); br.rotation.z=0.6+Math.random()*0.5; br.rotation.y=i*1.05; br.position.y=2.5+Math.random()*0.5;
      br.geometry.translate(0,0.6,0); }
    const bush=new THREE.Mesh(new THREE.SphereGeometry(0.7,8,6),std(0x4a3b28,{roughness:1})); bush.position.set(0.8,0.5,0.3); bush.scale.y=0.7; bush.castShadow=true; t.add(bush);
    return t;
  }
  tree(-6,17); tree(5,15); tree(12,20,1.2); tree(-15,24); tree(18,30,1.3); tree(-19,10);
  // припаркованные машины
  function car(x,z,ry,color,burnt=false){
    const c=new THREE.Group(); c.position.set(x,0,z); c.rotation.y=ry; g.add(c);
    const cm=std(burnt?0x1c1c1c:color,{roughness:0.35,metalness:0.5});
    box(1.75,0.55,4.2,cm,0,0.5,0,c);
    box(1.6,0.5,2.1,burnt?std(0x141414):std(0x1a222c,{roughness:0.15,metalness:0.6}),0,1.0,-0.2,c);
    [[-0.8,1.35],[0.8,1.35],[-0.8,-1.35],[0.8,-1.35]].forEach(p=>{ const w=cyl(0.32,0.32,0.18,darkMat,p[0],0.32,p[1],c,14); w.rotation.z=Math.PI/2; });
    if(burnt) c.rotation.z=0.06;
    return c;
  }
  car(-19.5,18,0.05,0xd8d8d8); car(-19.8,24,-0.03,0x8a4a3a); car(-20,31,0.02,0x3a5a8a); car(14,16,1.2,0xc9c9c9);
  W.burntCar=car(9,27,0.7,0x000000,true);
  // детская площадка (апокалипсис: пацаны против пацанов)
  { const pg=new THREE.Group(); pg.position.set(2,0,24); g.add(pg);
    const slide=box(0.5,0.08,3.2,std(0xc23b2e),0,1.0,0,pg); slide.rotation.x=0.6; box(0.5,1.9,0.5,std(0x3a6bc2),0,0.95,-1.8,pg);
    cyl(0.05,0.05,2.2,metalMat,-1.6,1.1,0.6,pg,8); cyl(0.05,0.05,2.2,metalMat,1.6,1.1,0.6,pg,8);
    const topbar=cyl(0.04,0.04,3.4,metalMat,0,2.2,0.6,pg,8); topbar.rotation.z=Math.PI/2;
    box(0.5,0.06,0.4,std(0x222222),-1.6,1.5,0.6,pg,false); box(0.5,0.06,0.4,std(0x222222),1.6,1.5,0.6,pg,false); // качели (сиденья)
    box(2.2,0.35,2.2,std(0xa8845c),-3,0.18,-1,pg); // песочница
  }
  // толпа пацанов на площадке (дерутся)
  const crowdCols=[[0x222831,0x11131a],[0x5e2129,0x1c1c22],[0x274435,0x223],[0x6b5a2e,0x2a2a2a],[0x3c2a55,0x191921],[0x7a3b1e,0x232323]];
  for(let i=0;i<12;i++){
    const cc=crowdCols[i%crowdCols.length];
    const fig=simpleFigure(cc[0],cc[1],0xf2c9a4,0x1a1a1a,'cap');
    const a=(i/12)*Math.PI*2;
    fig.group.position.set(2+Math.cos(a)*(2.5+Math.random()*2.5),0,24+Math.sin(a)*(2+Math.random()*2));
    fig.group.rotation.y=-a+Math.PI/2+(Math.random()-0.5);
    fig.group.userData.phase=Math.random()*6; fig.group.userData.baseY=0;
    g.add(fig.group); W.crowd.push(fig);
  }
  // дальний город — чтобы не было пустоты за двором
  const cityCols=[0x9aa4ac,0xb8bcc0,0xc9b458,0x8a94a4,0xa8a29a,0x7d8aa0];
  for(let i=0;i<34;i++){
    const ang=(i/34)*Math.PI*2 + Math.random()*0.12;
    const rad=62+Math.random()*55;
    const bx=Math.cos(ang)*rad, bz=26+Math.sin(ang)*rad;
    if(bz<6 && Math.abs(bx)<26) continue; // не на башню
    const bw=10+Math.random()*14, bh=9+Math.random()*26;
    const b=box(bw,bh,bw,std(cityCols[i%cityCols.length],{roughness:1}),bx,bh/2,bz,g,false);
    b.rotation.y=ang;
  }
  // фонари
  [[-12,16],[6,20],[-16,26]].forEach(p=>{ cyl(0.05,0.07,4.4,darkMat,p[0],2.2,p[1],g,8); box(0.5,0.1,0.1,darkMat,p[0]+0.3,4.4,p[1],g,false);
    const L=new THREE.PointLight(0xffd9a0,6,14,1.8); L.position.set(p[0]+0.5,4.3,p[1]); g.add(L); });

  // взрывы/смок: вспышки и дым
  W.flames=[];
  const flashTex=canvasTex(128,128,(gg,w,h)=>{ const gr=gg.createRadialGradient(64,64,4,64,64,62); gr.addColorStop(0,'rgba(255,230,160,1)'); gr.addColorStop(0.4,'rgba(255,140,40,.85)'); gr.addColorStop(1,'rgba(255,60,0,0)'); gg.fillStyle=gr; gg.fillRect(0,0,w,h); });
  W.boomLight=new THREE.PointLight(0xff8a3a,0,60,1.2); W.boomLight.position.set(4,4,26); g.add(W.boomLight);
  W.boomPos=new THREE.Vector3(4,2,26);
  for(let i=0;i<3;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    sp.position.set([0,7,-4][i],2.2,[24,28,22][i]); sp.scale.setScalar(0.01); g.add(sp); W.flames.push({sp,t:-1-i*2.3,next:2+i*3});
  }
  W.smokes=[];
  const smokeTex=canvasTex(128,128,(gg,w,h)=>{ const gr=gg.createRadialGradient(64,64,6,64,64,60); gr.addColorStop(0,'rgba(90,88,84,.55)'); gr.addColorStop(1,'rgba(90,88,84,0)'); gg.fillStyle=gr; gg.fillRect(0,0,w,h); });
  for(let i=0;i<10;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,opacity:0.5,depthWrite:false}));
    sp.position.set(9+(Math.random()-0.5)*3,1+Math.random()*4,27+(Math.random()-0.5)*3); sp.scale.setScalar(3+Math.random()*3); g.add(sp);
    W.smokes.push({sp,ph:Math.random()*6});
  }
  // огонь на сгоревшей машине
  W.carFlames=[];
  for(let i=0;i<3;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
    sp.position.set(9+(i-1)*0.7,1.25,27+(i%2)*0.5); sp.scale.set(1.1,1.6,1); g.add(sp); W.carFlames.push(sp); }

  // ───────────── БУХАНКА ТЦК ─────────────
  const van=new THREE.Group(); van.position.set(3.5,0,16.5); van.rotation.y=1.25; g.add(van);
  { const sideMat=new THREE.MeshStandardMaterial({map:tkkTex(),roughness:0.7});
    const greenMat=std(0x3d5a26,{roughness:0.7});
    const bodyMats=[greenMat,greenMat,std(0x35491f,{roughness:0.8}),greenMat,sideMat,sideMat];
    const body=new THREE.Mesh(new THREE.BoxGeometry(4.8,2.0,2.0),bodyMats); body.position.y=1.35; body.castShadow=true; van.add(body);
    const cab=box(1.3,1.15,1.9,greenMat,2.95,0.95,0,van); // кабина спереди (+x)
    const shield=box(0.06,0.7,1.7,std(0x10161e,{roughness:0.1,metalness:0.6}),3.62,1.35,0,van,false);
    [[-1.8,0.95],[1.8,0.95],[-1.8,-0.95],[1.8,-0.95],[3.2,0.85],[3.2,-0.85]].forEach(p=>{ const w=cyl(0.38,0.38,0.22,darkMat,p[0],0.38,p[1],van,16); w.rotation.x=Math.PI/2; });
    // задние двери на петлях
    const dl=new THREE.Group(); dl.position.set(-2.4,1.35,-0.98); van.add(dl);
    box(0.06,1.9,0.98,sideMat,0,0,0.49,dl);
    const winL=box(0.03,0.55,0.6,std(0x0d1319),-0.04,0.35,0.49,dl,false);
    const dr=new THREE.Group(); dr.position.set(-2.4,1.35,0.98); van.add(dr);
    box(0.06,1.9,0.98,sideMat,0,0,-0.49,dr);
    // окно в задней двери (куда смотреть из буханки наружу)
    const winHole=box(0.03,0.5,0.55,std(0x0d1319),-0.04,0.35,-0.49,dr,false);
    // внутри: скамейка + темно
    box(1.6,0.12,0.5,std(0x6b4a26),-1.4,0.75,-0.6,van,false);
    W.van={group:van,doorL:dl,doorR:dr,rearLocal:new THREE.Vector3(-2.55,1.7,0)};
  }
  W.vanStartPos=van.position.clone(); W.vanStartRot=1.25;

  // далёкие дома для ГИГАНТА (ломает вдалеке из окна буханки)
  W.farHouses=[];
  [[-38,-30],[44,-26],[-52,-8],[58,4],[-30,-48],[30,-52]].forEach((p,i)=>{
    const h=new THREE.Group(); h.position.set(p[0],0,p[1]); g.add(h);
    const hh=6+ (i%3)*2.5;
    box(7,hh,6,std(i%2?0xb8bcc0:0xc9b458,{roughness:1}),0,hh/2,0,h);
    box(7.4,0.8,6.4,std(0x4a4f55),0,hh+0.3,0,h,false);
    h.userData={broken:false,fall:0}; W.farHouses.push(h);
  });

  // ───────────── НАВИГАЦИЯ СЁМЫ ПО КВАРТИРЕ ─────────────
  const N=(x,z)=>({x,z,y:APT_Y});
  W.nodes=[N(-10.3,0),N(-7.5,0),N(-6.4,1.0),N(-6.4,3.2),N(-10,4.5),N(-4,0),N(-6.4,-1.0),N(-6.4,-3.2),N(-10,-4.5),
    N(-1,0),N(-1.4,2.6),N(-1.4,3.9),N(0,5.2),N(2.5,0),N(5.3,1.1),N(5.3,3.4),N(2,4.6),N(0.3,-1.1),N(0.3,-3.4),
    N(4.5,-5.5),N(5.3,0),N(6.9,0),N(8.5,-1),N(8.5,-5),N(8.5,4.5),N(-9.6,2.9),N(-2.2,6.3),N(10,-6),N(7,6.3)];
  W.edges=[[0,1],[1,2],[2,3],[3,4],[4,25],[1,5],[2,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[12,26],[9,13],[9,17],[17,18],[18,19],[19,27],[13,14],[14,15],[15,16],[20,21],[13,20],[21,22],[22,23],[22,24],[24,28],[23,19],[21,28]];
  // комнаты у точек (для поиска/слуха)
  W.roomOf=(x,z)=>{
    if(x<-3 && z>2) return 'bed1'; if(x<-3 && z<-2) return 'bed2';
    if(x>=-3&&x<=0.5&&z>=3.2) return 'bath'; if(x>=0.5&&x<6&&z>2) return 'kitchen';
    if(x>=-3&&x<6&&z<-2) return 'storage'; if(x>=6) return 'living';
    return 'corridor';
  };
  W.nearestNode=(x,z)=>{ let bi=0,bd=1e9; W.nodes.forEach((n,i)=>{ const d=(n.x-x)**2+(n.z-z)**2; if(d<bd){bd=d;bi=i;} }); return bi; };
  W.findPath=(ax,az,bx,bz)=>{
    const s=W.nearestNode(ax,az), t=W.nearestNode(bx,bz);
    if(s===t) return [new THREE.Vector3(bx,APT_Y,bz)];
    const adj=W.nodes.map(()=>[]); W.edges.forEach(e=>{ adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    const prev=new Array(W.nodes.length).fill(-1); prev[s]=s; const q=[s];
    while(q.length){ const cur=q.shift(); if(cur===t) break; for(const nb of adj[cur]) if(prev[nb]===-1){ prev[nb]=cur; q.push(nb); } }
    if(prev[t]===-1) return [new THREE.Vector3(bx,APT_Y,bz)];
    const path=[]; let cur=t; while(cur!==s){ path.unshift(W.nodes[cur]); cur=prev[cur]; }
    path.push(new THREE.Vector3(bx,W.nodes[t].y,bz));
    return path.map(p=>new THREE.Vector3(p.x,p.y,p.z));
  };

  // высота пола в точке (лестницы/площадки/двор)
  W.groundHeight=(x,z,hintY)=>{
    let best=null,bd=1e9;
    for(const zn of W.heightZones){
      if(x>=zn.x1&&x<=zn.x2&&z>=zn.z1&&z<=zn.z2){ const y=zn.y(x,z); const d=Math.abs(y-hintY); if(d<bd){bd=d;best=y;} }
    }
    return best;
  };

  // ───────────── АНИМАЦИИ МИРА ─────────────
  W.alightFlicker=0;
  W.update=(dt,t)=>{
    // энергетики: парение и вращение
    for(const e of W.energies){ if(e.taken) continue;
      e.mesh.position.y=e.pos.y+Math.sin(t*2.4+e.phase)*0.035;
      e.mesh.rotation.y+=dt*1.8; }
    // ТВ: редкие помехи
    if(W.tvCtx && Math.random()<0.06){
      const gg=W.tvCtx; gg.fillStyle=Math.random()<0.5?'#101418':'#26313a'; gg.fillRect(0,0,256,160);
      gg.fillStyle='#9dff57'; gg.font='700 17px Courier New'; gg.textAlign='center';
      gg.fillText(Math.random()<0.5?'НОВОСТИ: СЁМА НА СВОБОДЕ':'• • • СИГНАЛ • • •',128,84);
      gg.fillStyle='rgba(255,255,255,.25)'; for(let i=0;i<8;i++) gg.fillRect(Math.random()*256,Math.random()*160,20,2);
      W.tvTex.needsUpdate=true;
    }
    // выбитая дверь: анимация
    if(W.breakT>=0 && W.breakT<1){
      W.breakT+=dt*2.4; const k=clamp(W.breakT,0,1);
      doorPivot.rotation.y = Math.sin(k*Math.PI*0.5)*1.85 + Math.sin(k*22)*(1-k)*0.06;
      if(k>=0.55 && W.entranceDoor.fallen.visible===false){
        doorPivot.visible=false; W.entranceDoor.fallen.visible=true; W.entranceOpen=true;
      }
    }
    // толпа дерётся
    for(const f of W.crowd){
      const ph=f.group.userData.phase;
      f.armL.rotation.x=-1.3+Math.sin(t*7+ph)*0.8; f.armR.rotation.x=-1.3+Math.sin(t*8+ph+2)*0.8;
      f.armL.rotation.z=Math.sin(t*5+ph)*0.4; f.armR.rotation.z=Math.cos(t*6+ph)*0.4;
      f.group.position.y=Math.abs(Math.sin(t*6+ph))*0.08;
      f.group.rotation.y+=Math.sin(t*0.9+ph)*dt*0.5;
    }
    // взрывы
    let boomI=0;
    for(const fl of W.flames){
      fl.next-=dt; fl.t+=dt;
      if(fl.next<=0){ fl.t=0; fl.next=3+Math.random()*5; if(W.onBoom) W.onBoom(fl.sp.position); }
      if(fl.t>=0&&fl.t<0.55){ const k=fl.t/0.55; fl.sp.material.opacity=1-k; fl.sp.scale.setScalar(2+k*11); if(k>0.8)boomI=1; }
      else fl.sp.material.opacity=0;
    }
    W.boomLight.intensity=boomI? 260 : W.boomLight.intensity*0.80;
    for(const sm of W.smokes){ sm.sp.position.y+=dt*0.55; sm.sp.position.x+=dt*0.3;
      if(sm.sp.position.y>9){ sm.sp.position.y=1; sm.sp.position.x=9+(Math.random()-0.5)*3; } }
    W.carFlames.forEach((sp,i)=>{ sp.material.opacity=0.55+Math.sin(t*13+i*2)*0.3; const s=1+Math.sin(t*17+i)*0.18; sp.scale.set(1.1*s,1.7*s,1); });
    // разрыв дома в финале
    if(W.tearing && W.tearT<1){
      W.tearT=clamp(W.tearT+dt*0.38,0,1); const k=W.tearT, e=1-Math.pow(1-k,3);
      W.towerL.rotation.z = e*0.30; W.towerL.position.x=-10.25-e*2.6; W.towerL.position.y=-e*1.2;
      W.towerR.rotation.z = -e*0.34; W.towerR.position.x=4.25+e*3.0; W.towerR.position.y=-e*1.6;
      if(W.entranceBlock) W.entranceBlock.position.x=-13-e*2.4;
      for(const d of W.debris){ if(k<d.userData.delay*0.5) continue; d.visible=true;
        d.userData.vy+=dt*16; d.position.y-=d.userData.vy*dt; d.rotation.x+=d.userData.vr*dt; d.rotation.z+=d.userData.vr*0.7*dt;
        if(d.position.y<0.4){ d.position.y=0.4; d.userData.vy*=-0.25; } }
      W.apartmentGroup&&(W.apartmentGroup.visible=false);
    }
    // мерцание коридорного света
    if(W.lights && W.lights.corr2){ W.lights.corr2.intensity=16+(Math.random()<0.04?-7:0)+Math.sin(t*40)*0.4; }
  };
  return W;
}
