import * as THREE from './three.module.js';

export function canvasTex(w,h,draw){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4;
  return t;
}
export function plasterTex(base='#b9f26e', dirty='#8fbf45'){
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle=base; g.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){ g.fillStyle=Math.random()<0.5?dirty:'#d2ff8a'; g.globalAlpha=Math.random()*0.16;
      g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    g.globalAlpha=0.12; g.fillStyle='#5d7d2e';
    for(let i=0;i<14;i++){ g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h,14+Math.random()*40,6+Math.random()*18,0,0,7); g.fill(); }
    g.globalAlpha=1;
  });
}
export function terrazzoTex(){
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#9a8a5f'; g.fillRect(0,0,w,h);
    const cols=['#c9b183','#6f6250','#e3d3a8','#4c463c','#b09a6d'];
    for(let i=0;i<2400;i++){ g.fillStyle=cols[(Math.random()*cols.length)|0]; g.globalAlpha=0.5+Math.random()*0.5;
      const s=1+Math.random()*3.2; g.fillRect(Math.random()*w,Math.random()*h,s,s); }
    g.globalAlpha=1;
  });
}
export function tileTex(c1='#a33f2a',c2='#d8b294'){
  return canvasTex(256,256,(g,w,h)=>{
    const s=32;
    for(let y=0;y<h;y+=s) for(let x=0;x<w;x+=s){ g.fillStyle=((x+y)/s)%2?c1:c2; g.fillRect(x,y,s,s); }
    g.strokeStyle='rgba(0,0,0,.25)'; for(let i=0;i<=w;i+=s){ g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke(); g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke(); }
    for(let i=0;i<500;i++){ g.fillStyle='rgba(60,40,20,.18)'; g.fillRect(Math.random()*w,Math.random()*h,3,3); }
  });
}
export function woodTex(base='#9a6a35'){
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle=base; g.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){ g.strokeStyle=`rgba(${60+Math.random()*40|0},${35+Math.random()*25|0},10,${0.15+Math.random()*0.25})`; g.lineWidth=1+Math.random()*2;
      g.beginPath(); const y=Math.random()*h; g.moveTo(0,y); g.bezierCurveTo(w*0.3,y+4,w*0.7,y-4,w,y); g.stroke(); }
  });
}
export function posterTex(lines,bg='#111',fg='#9dff57',big=1){
  return canvasTex(256,340,(g,w,h)=>{
    g.fillStyle=bg; g.fillRect(0,0,w,h);
    g.strokeStyle=fg; g.lineWidth=6; g.strokeRect(10,10,w-20,h-20);
    g.fillStyle=fg; g.textAlign='center';
    lines.forEach((L,i)=>{ g.font=`900 ${L.size*big||30}px Arial Black,Arial`; g.fillText(L.t, w/2, 90+i*58); });
    for(let i=0;i<300;i++){ g.fillStyle='rgba(255,255,255,.05)'; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
  });
}
export function faceTextures(){
  const img=new Image(); img.src='img/sema_face.jpg';
  function drawInto(canvas, redTint){
    const g=canvas.getContext('2d');
    g.fillStyle='#e8b98f'; g.fillRect(0,0,canvas.width,canvas.height);
    if(img.naturalWidth) g.drawImage(img, img.width*0.14, img.height*0.16, img.width*0.72, img.height*0.74, 0,0,canvas.width,canvas.height);
    if(redTint){ g.fillStyle='rgba(255,10,0,0.5)'; g.fillRect(0,0,canvas.width,canvas.height);
      g.globalCompositeOperation='multiply'; g.fillStyle='rgba(255,70,50,0.95)'; g.fillRect(0,0,canvas.width,canvas.height); g.globalCompositeOperation='source-over';
      g.fillStyle='rgba(120,0,0,0.5)'; g.fillRect(0,190,canvas.width,110); }
  }
  const c1=document.createElement('canvas'); c1.width=256; c1.height=300;
  const c2=document.createElement('canvas'); c2.width=256; c2.height=300;
  drawInto(c1,false); drawInto(c2,true);
  const tex=new THREE.CanvasTexture(c1); tex.colorSpace=THREE.SRGBColorSpace;
  const red=new THREE.CanvasTexture(c2); red.colorSpace=THREE.SRGBColorSpace;
  const redraw=()=>{ drawInto(c1,false); drawInto(c2,true); tex.needsUpdate=true; red.needsUpdate=true; };
  if(img.complete && img.naturalWidth) redraw(); else img.onload=redraw;
  return {tex,red,img};
}
export function canLabelTex(){
  return canvasTex(256,128,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#27d8ff'); gr.addColorStop(1,'#0b3d91');
    g.fillStyle=gr; g.fillRect(0,0,w,h);
    g.fillStyle='#fff'; g.font='900 34px Arial Black,Arial'; g.textAlign='center';
    g.fillText('SЁMA', w/2, 52); g.fillText('ENERGY⚡', w/2, 92);
    g.font='700 13px Arial'; g.fillStyle='#bffcff'; g.fillText('БЕГИ БЫСТРЕЕ СЁМЫ', w/2, 114);
    g.fillStyle='#ffd95e'; g.beginPath(); g.moveTo(28,20); g.lineTo(48,20); g.lineTo(38,58); g.lineTo(56,58); g.lineTo(24,108); g.lineTo(32,66); g.lineTo(16,66); g.closePath(); g.fill();
  });
}
export function mailboxTex(){
  return canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#b9bcbe'; g.fillRect(0,0,w,h);
    const cols=6, rows=5, cw=w/cols, chh=h/rows; let n=73;
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
      g.fillStyle='#c9ccce'; g.fillRect(c*cw+3,r*chh+3,cw-6,chh-6);
      g.fillStyle='#5a5e60'; g.font='700 15px Arial'; g.textAlign='center'; g.fillText(String(n++), c*cw+cw/2, r*chh+24);
      g.fillStyle='#7d8285'; g.fillRect(c*cw+cw/2-10, r*chh+chh-14, 20, 5);
      g.fillStyle='#3c4042'; g.beginPath(); g.arc(c*cw+cw/2, r*chh+chh/2+6, 3,0,7); g.fill();
    }
    g.strokeStyle='#6d7275'; g.lineWidth=4; g.strokeRect(0,0,w,h);
  });
}
export function facadeTex(){
  return canvasTex(1024,1024,(g,w,h)=>{
    g.fillStyle='#e8e6df'; g.fillRect(0,0,w,h);
    const cols=14, rows=16, cw=w/cols, chh=h/rows;
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
      if(c>=4&&c<=7){ g.fillStyle='#e8c33c'; g.fillRect(c*cw,r*chh,cw,chh); }
      const lit=Math.random()<0.22;
      g.fillStyle=lit?'#ffd95e':'#9fb4c0'; g.fillRect(c*cw+cw*0.22, r*chh+chh*0.18, cw*0.56, chh*0.6);
      g.strokeStyle='#777'; g.strokeRect(c*cw+cw*0.22, r*chh+chh*0.18, cw*0.56, chh*0.6);
      g.fillStyle='rgba(255,255,255,.75)'; g.fillRect(c*cw+cw*0.22, r*chh+chh*0.18, cw*0.56, 4);
    }
    g.fillStyle='#e8c33c'; g.fillRect(0,h*0.86,w*0.2,h*0.14);
    g.fillStyle='#14181c'; g.font='900 120px Arial Black,Arial'; g.textAlign='center'; g.fillText('7', w*0.1, h*0.97);
    g.font='700 20px Arial'; g.fillText('265–332', w*0.1, h*0.99);
  });
}
export function tkkTex(){
  return canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#3d5a26'; g.fillRect(0,0,w,h);
    g.fillStyle='#2c4420'; for(let i=0;i<40;i++) g.fillRect(Math.random()*w,Math.random()*h,30,8);
    g.fillStyle='#fff'; g.font='900 92px Arial Black,Arial'; g.textAlign='center';
    g.fillText('ТЦК', w/2, 118);
    g.font='700 26px Arial'; g.fillStyle='#cfe8b8'; g.fillText('ВСЕ ВСТАТЬ! • МОБИЛИЗАЦИЯ', w/2, 165);
    g.fillRect(30,190,w-60,4);
  });
}
export function pcScreenTex(){
  return canvasTex(512,300,(g,w,h)=>{
    g.fillStyle='#0a1626'; g.fillRect(0,0,w,h);
    g.fillStyle='#123a5e'; g.fillRect(0,0,w,34);
    g.fillStyle='#9dff57'; g.font='900 19px Arial'; g.textAlign='left'; g.fillText('FORUM: как убежать от Сёмы??',14,24);
    g.font='15px Courier New'; g.fillStyle='#bfe0ff';
    const lines=['> anon228: он стучит в дверь...','> pro100: прячься в шкаф и ДЫШИ В ТАКТ','> xX_snake_Xx: купи SЁMA ENERGY ⚡','> babushka_valya: у меня ремонт, заходи','> СЁМА (под ником tovarish): 👀','> anon228: брат... он УЖЕ в коридоре'];
    lines.forEach((L,i)=>g.fillText(L,14,70+i*34));
    g.fillStyle='#ff3b30'; g.font='900 16px Arial'; g.fillText('● REC', w-64, 24);
  });
}

export function std(color, opt={}){ return new THREE.MeshStandardMaterial(Object.assign({color, roughness:0.9, metalness:0},opt)); }
export function box(w,h,d,mat,x=0,y=0,z=0,parent=null,shadow=true){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  m.position.set(x,y,z); if(shadow){ m.castShadow=true; m.receiveShadow=true; }
  if(parent) parent.add(m); return m;
}
export function cyl(rt,rb,h,mat,x=0,y=0,z=0,parent=null,seg=14){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; if(parent) parent.add(m); return m;
}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const dist2d=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
