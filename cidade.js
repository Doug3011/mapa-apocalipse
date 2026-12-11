/* Mapa da cidade — cenário e motor do mapa (arquivo público).
   Aqui só existe forma e cor: nenhuma construção tem nome ou descrição.
   Os locais (ícones, nomes, descrições) chegam de fora por Mapa.setLocais(). */
(function(){
"use strict";
const W=30000,H=18000,KM=750,F=1.5;
const NS="http://www.w3.org/2000/svg";
const svg=document.getElementById("map");
function el(tag,a,p){const e=document.createElementNS(NS,tag);if(a)for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
let seed=777013;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function rr(a,b){return a+rnd()*(b-a);}
function pick(a){return a[Math.floor(rnd()*a.length)];}
const R=Math.round;

// ---------- acumuladores de path (poucos elementos = mapa leve) ----------
const P={};
function push(c,d){(P[c]=P[c]||[]).push(d);}
function addR(c,x,y,w,h){push(c,"M"+R(x)+" "+R(y)+"h"+R(w)+"v"+R(h)+"h"+(-R(w))+"z");}
function addC(c,x,y,r){x=R(x);y=R(y);r=Math.max(1,R(r));push(c,"M"+(x-r)+" "+y+"a"+r+" "+r+" 0 1 0 "+(2*r)+" 0a"+r+" "+r+" 0 1 0 "+(-2*r)+" 0");}
function addL(c,x1,y1,x2,y2){push(c,"M"+R(x1)+" "+R(y1)+"L"+R(x2)+" "+R(y2));}
function addP(c,pts){let d="M"+R(pts[0][0])+" "+R(pts[0][1]);for(let i=1;i<pts.length;i++)d+="L"+R(pts[i][0])+" "+R(pts[i][1]);push(c,d+"z");}
function flush(c,attrs,parent){if(!P[c])return null;const e=el("path",Object.assign({d:P[c].join("")},attrs),parent);delete P[c];return e;}

// ---------- estrutura do svg ----------
const defs=el("defs",null,svg);
defs.innerHTML='<pattern id="ondas" width="330" height="180" patternUnits="userSpaceOnUse"><path d="M15 60 q38 -27 75 0 t75 0" fill="none" stroke="#2c3f78" stroke-width="9" stroke-linecap="round" opacity=".5"/><path d="M180 150 q38 -27 75 0 t75 0" fill="none" stroke="#2c3f78" stroke-width="9" stroke-linecap="round" opacity=".35"/></pattern>'+
 '<radialGradient id="luz"><stop offset="0" stop-color="#ffd38a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd38a" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="luzFria"><stop offset="0" stop-color="#d9e4ff" stop-opacity=".6"/><stop offset="1" stop-color="#d9e4ff" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="fogo"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".75"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/></radialGradient>';
const world=el("g",{id:"world"},svg);
const overlay=el("g",{id:"overlay"},svg);
const gGround=el("g",null,world),gBlocks=el("g",null,world),gWater=el("g",null,world),gRoads=el("g",null,world),
      gScene=el("g",null,world),gB2=el("g",null,world),gB3=el("g",{display:"none"},world),
      gDestr=el("g",{class:"camada-destruicao"},world),gLights=el("g",null,world),gTint=el("g",{"pointer-events":"none"},world),
      gText=el("g",null,world),gFrame=el("g",null,world);

// ---------- geografia (mesma cidade do mapa antigo, ampliada 1,5x) ----------
const S=450,INS=40;
const RIVER=[[13600,-200],[13900,1500],[13400,3000],[13800,4500],[14300,6000],[14000,7500],[14800,8800],[16200,9600],[17600,10100],[19200,10350],[20400,10400]].map(p=>[p[0]*F,p[1]*F]);
const RIVER_W=340;
function distSeg(px,py,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];let t=((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy);t=Math.max(0,Math.min(1,t));return Math.hypot(px-(a[0]+t*dx),py-(a[1]+t*dy));}
function distPoly(px,py,pts){let m=1e9;for(let i=0;i<pts.length-1;i++)m=Math.min(m,distSeg(px,py,pts[i],pts[i+1]));return m;}
function coastX(y){const o=y/F;return F*(18800+160*Math.sin(o/650)+90*Math.sin(o/230+1));}
const ROAD=[[-100,8650],[650,8800],[1400,8450],[2350,7680],[3330,7440],[4800,6960],[6000,6620],[7200,6300]].map(p=>[p[0]*F,p[1]*F]);
const CENTER=[15975,8325];
const PRACAS=[[14625,6075],[19125,9225],[15525,9975],[12375,7425]];
function inPark(x,y){return x>17100&&x<18450&&y>3600&&y<4950;}
// áreas reservadas para construções especiais (desenhadas à parte)
const RES=[{x:15750,y:9450,w:1800,h:1800},{x:7300,y:3900,w:2500,h:2100},{x:25300,y:10050,w:1950,h:1400},{x:26000,y:5950,w:800,h:800}];
function hitsRes(x,y,w,h,m){m=m||0;return RES.some(r=>x<r.x+r.w+m&&x+w>r.x-m&&y<r.y+r.h+m&&y+h>r.y-m);}
function smooth(pts){let d="M"+pts[0][0]+" "+pts[0][1];for(let i=1;i<pts.length-1;i++){const mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;d+="Q"+pts[i][0]+" "+pts[i][1]+" "+mx+" "+my;}const l=pts[pts.length-1];return d+"L"+l[0]+" "+l[1];}

// ---------- paleta noturna (vermelho / roxo) ----------
function shade(hex,f){const n=parseInt(hex.slice(1),16);const r=(n>>16)&255,g=(n>>8)&255,b=n&255;const h=v=>Math.max(0,Math.min(255,R(v*f))).toString(16).padStart(2,"0");return "#"+h(r)+h(g)+h(b);}
const PAL={t1:"#4b3a6b",t2:"#3e355c",t3:"#5a3a5e",t4:"#38446a",m1:"#4a3c5c",m2:"#423650",m3:"#56404f",
  h1:"#7a4a62",h2:"#4f6a86",h3:"#86684e",s1:"#6b4a3a",s2:"#5a5560",s3:"#7a5a2e",
  w1:"#6e4a3c",w2:"#5a4a44",w3:"#4a5258",c1:"#9a3a2e",c2:"#2e5f94",c3:"#9a7c2e",c4:"#357a52",
  k1:"#55505f",k2:"#6a6070",k3:"#4a4458",k4:"#7a6a58",j1:"#5a3f34",j2:"#4a3a3e"};

// ---------- construções (lista usada no 2D e no 3D) ----------
// st: 0 inteira, 1 rachada, 2 parcialmente desabada, 3 escombros
const B=[];
function bld(x,y,w,h,cls,hgt,st){if(st===undefined)st=0;const b={x,y,w,h,cls,hgt,st};
  if(st===2){b.cw=w*rr(.35,.6);b.ch=h*rr(.35,.6);b.cc=Math.floor(rnd()*4);}
  if(st===1){b.k=[rnd(),rnd(),rnd()];}
  if(st===3){b.rb=[];for(let i=0;i<7;i++)b.rb.push([x+w*rr(0,1),y+h*rr(0,1)]);}
  B.push(b);return b;}
function dmg(p){const r=rnd();return r<p*.45?1:r<p*.8?2:r<p?3:0;}

// ---------- terreno ----------
el("rect",{x:0,y:0,width:W,height:H,fill:"#16111d"},gGround);
for(let i=0;i<120;i++){const x=rr(6900,10900),y=rr(7200,15750);if(x>8100&&x<9900&&y>11200&&y<12800)continue;if(x>7300&&y>10700&&y<14300)continue;addR("field",x,y,rr(380,900),rr(300,750));}
for(let i=0;i<90;i++){const x=rr(300,3150),y=rr(2250,9600);addR("field",x,y,rr(380,900),rr(300,750));}
flush("field",{fill:"#1b2118",opacity:".8"},gGround);
for(let i=0;i<900;i++){let x,y;const z=rnd();if(z<.45){x=rr(150,3300);y=rr(11400,17700);}else if(z<.7){x=rr(6900,10800);y=rr(14000,17700);}else{x=rr(150,10200);y=rr(600,8400);}
  if(hitsRes(x-90,y-90,180,180,120))continue;addC("tree",x,y,rr(50,115));}
flush("tree",{fill:"#1d2f22"},gGround);
for(let i=0;i<220;i++){addC("tree2",rr(150,3300),rr(11400,17700),rr(30,65));}
flush("tree2",{fill:"#26402a"},gGround);
for(let i=0;i<160;i++){const x=rr(150,10200),y=rr(600,8400);if(hitsRes(x-60,y-60,120,120,100))continue;addC("deadtree",x,y,rr(25,50));}
flush("deadtree",{fill:"#2c2420"},gGround);

// ---------- quarteirões ----------
const streetSet=new Set();
function edge(c,x1,y1,x2,y2){const k=c+x1+","+y1+","+x2+","+y2;if(streetSet.has(k))return;streetSet.add(k);addL(c,x1,y1,x2,y2);}
function blockEdges(c,x,y,s){edge(c,x,y,x+s,y);edge(c,x,y+s,x+s,y+s);edge(c,x,y,x,y+s);edge(c,x+s,y,x+s,y+s);}
const streets=[]; // segmentos de rua para carros/barricadas
const shopFronts=[];

for(let gx=10800;gx<23700;gx+=S){for(let gy=2700;gy<15300;gy+=S){
  const cx=gx+S/2,cy=gy+S/2;
  const nx=(cx-17250)/7500,ny=(cy-9000)/7000;
  if(nx*nx+ny*ny+(rnd()-.5)*.18>1)continue;
  if(distPoly(cx,cy,RIVER)<RIVER_W/2+240)continue;
  if(cx>coastX(cy)-300)continue;
  if(hitsRes(gx,gy,S,S))continue;
  blockEdges("street",gx,gy,S);
  streets.push([gx,gy,1],[gx,gy,0]);
  const ins=INS;
  if(inPark(cx,cy)){addR("park",gx+ins,gy+ins,S-2*ins,S-2*ins);for(let t=0;t<9;t++)addC("ptree",gx+rr(70,S-70),gy+rr(70,S-70),rr(26,50));continue;}
  if(PRACAS.some(p=>Math.abs(p[0]-cx)<S/2&&Math.abs(p[1]-cy)<S/2)){addR("park",gx+ins,gy+ins,S-2*ins,S-2*ins);addC("fount",cx,cy,60);for(let t=0;t<7;t++)addC("ptree",gx+rr(70,S-70),gy+rr(70,S-70),rr(20,36));continue;}
  addR("block",gx+ins,gy+ins,S-2*ins,S-2*ins);
  const d=Math.hypot(cx-CENTER[0],cy-CENTER[1]);
  const jardim=cy<5100&&cx<16200;
  const inner=S-2*ins-36, ox=gx+ins+18, oy=gy+ins+18;
  if(d<2900){ // centro: prédios altos
    const n=1+Math.floor(rnd()*4);
    const cells=n===1?[[0,0,1,1]]:n===2?[[0,0,.5,1],[.5,0,.5,1]]:n===3?[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,1,.5]]:[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5]];
    for(const c of cells){const bx=ox+c[0]*inner,by=oy+c[1]*inner,bw=c[2]*inner-14,bh=c[3]*inner-14;
      bld(bx,by,bw,bh,pick(["t1","t2","t3","t4"]),rr(110,300)*(1-d/6000),dmg(.42));}
    if(rnd()<.5)shopFronts.push([gx+ins,gy+ins,S-2*ins]);
  } else if(jardim){ // bairro de casas com quintal
    for(let i=0;i<4;i++){const bx=ox+(i%2)*(inner/2),by=oy+Math.floor(i/2)*(inner/2);
      bld(bx+12,by+12,rr(85,130),rr(80,115),pick(["h1","h2","h3"]),rr(28,45),dmg(.25));addC("ptree",bx+rr(130,160),by+rr(120,150),rr(18,30));}
  } else { // bairros comuns: prédios médios e lojas
    const n=3+Math.floor(rnd()*3);
    const cols=n<=4?2:3, rows=2, cw=inner/cols, ch=inner/rows;
    for(let i=0;i<n;i++){const ci=i%cols,ri=Math.floor(i/cols)%rows;const bw=cw*rr(.7,.92),bh=ch*rr(.7,.92);
      bld(ox+ci*cw+rr(0,cw-bw),oy+ri*ch+rr(0,ch-bh),bw,bh,pick(["m1","m2","m3"]),rr(35,100),dmg(.3));}
    if(rnd()<.25)shopFronts.push([gx+ins,gy+ins,S-2*ins]);
  }
}}
// vila pobre (oeste) e subúrbio ao sul da rodovia
function vila(x0,x1,y0,y1,inside){const S2=360;
  for(let gx=x0;gx<x1;gx+=S2){for(let gy=y0;gy<y1;gy+=S2){const cx=gx+S2/2,cy=gy+S2/2;
    if(!inside(cx,cy))continue;if(distPoly(cx,cy,ROAD)<170)continue;if(hitsRes(gx,gy,S2,S2))continue;
    if(cx>8100&&cx<9900&&cy>11250&&cy<12750)continue; // área verde
    blockEdges("dirt",gx,gy,S2);streets.push([gx,gy,1,S2],[gx,gy,0,S2]);
    if(rnd()<.14){addR("lot",gx+27,gy+27,S2-54,S2-54);continue;}
    addR("vblock",gx+27,gy+27,S2-54,S2-54);
    const n=4+Math.floor(rnd()*4);
    for(let i=0;i<n;i++){const bw=rr(60,100),bh=rr(52,90);bld(gx+27+rr(6,S2-54-bw-6),gy+27+rr(6,S2-54-bh-6),bw,bh,pick(["s1","s2","s3"]),rr(14,26),dmg(.3));}
  }}}
vila(3300,7400,9450,13200,(x,y)=>{const nx=(x-5100)/2350,ny=(y-11250)/1950;return nx*nx+ny*ny+(rnd()-.5)*.4<1;});
vila(7400,10800,10600,14400,(x,y)=>{const nx=(x-9100)/1900,ny=(y-12500)/1900;return nx*nx+ny*ny+(rnd()-.5)*.4<1;});

// zona portuária
for(let gx=23850;gx<28350;gx+=750){for(let gy=2100;gy<14850;gy+=750){
  const cx=gx+375,cy=gy+375;if(cx>coastX(cy)-180)continue;if(distPoly(cx,cy,RIVER)<RIVER_W/2+300)continue;
  if(hitsRes(gx,gy,750,750))continue;
  if(cx<24450&&rnd()<.3)continue;
  blockEdges("pstreet",gx,gy,750);streets.push([gx,gy,1,750],[gx,gy,0,750]);
  addR("pground",gx+45,gy+45,660,660);
  const r=rnd();
  if(r<.55){bld(gx+82,gy+90,570,255,pick(["w1","w2","w3"]),rr(45,75),dmg(.3));
    if(rnd()<.6)bld(gx+82,gy+420,rr(240,570),225,pick(["w1","w2","w3"]),rr(40,60),dmg(.3));
  } else if(r<.8){for(let k=0;k<10;k++){const x=gx+90+(k%5)*114,y=gy+120+Math.floor(k/5)*180+rr(0,60);bld(x,y,96,39,pick(["c1","c2","c3","c4"]),rnd()<.4?40:20,0);}}
  else {for(let k=0;k<6;k++)addR("junk",gx+rr(90,600),gy+rr(90,600),rr(45,120),rr(30,90));}
}}
// cemitério
addR("cem",8325,11400,1425,1200);for(let i=0;i<70;i++){const x=8430+(i%10)*132,y=11520+Math.floor(i/10)*150;addR("grave",x,y,33,60);addR("grave",x-12,y+15,57,12);}
for(let i=0;i<14;i++)addC("ptree",rr(8370,9720),rr(11445,12570),rr(24,42));

flush("dirt",{fill:"none",stroke:"#30272a","stroke-width":46,"stroke-linecap":"round"},gBlocks);
flush("street",{fill:"none",stroke:"#2c2540","stroke-width":2*INS,"stroke-linecap":"square"},gBlocks);
flush("pstreet",{fill:"none",stroke:"#28232a","stroke-width":90},gBlocks);
flush("lot",{fill:"#28211f"},gBlocks);flush("vblock",{fill:"#231c29"},gBlocks);
flush("block",{fill:"#221b2d"},gBlocks);flush("park",{fill:"#1f3a26"},gBlocks);
flush("cem",{fill:"#1f2a1f",stroke:"#3a3446","stroke-width":24},gBlocks);flush("grave",{fill:"#6a6474"},gBlocks);
flush("pground",{fill:"#231f1e"},gBlocks);flush("junk",{fill:"#352d2b"},gBlocks);
flush("ptree",{fill:"#2a5232"},gBlocks);flush("fount",{fill:"#24427a",stroke:"#5a78b0","stroke-width":12},gBlocks);

// ---------- água ----------
let sea="M"+R(coastX(-150))+" -150";for(let y=-150;y<=H+150;y+=150)sea+="L"+R(coastX(y))+" "+y;sea+="L"+(W+150)+" "+(H+150)+"L"+(W+150)+" -150Z";
el("path",{d:sea,fill:"#0e1731"},gWater);el("path",{d:sea,fill:"url(#ondas)"},gWater);
el("path",{d:sea,fill:"none",stroke:"#3d5a9a","stroke-width":36,opacity:".4"},gWater);
const rd=smooth(RIVER);
el("path",{d:rd,fill:"none",stroke:"#3d5a9a","stroke-width":RIVER_W+60,"stroke-linecap":"round",opacity:".3"},gWater);
el("path",{d:rd,fill:"none",stroke:"#13254a","stroke-width":RIVER_W,"stroke-linecap":"round"},gWater);
el("path",{d:rd,fill:"none",stroke:"#2c3f78","stroke-width":20,"stroke-dasharray":"90 210",opacity:".6"},gWater);
for(let y=2550;y<14400;y+=780){const x=coastX(y)-60;const len=rr(570,930);if(rnd()<.2)continue;addR("pier",x,y,len,105);if(rnd()<.45)addR("pierGap",x+len*.6,y-6,75,117);for(let k=0;k<4;k++)addC("bollard",x+60+k*len/4,y+52,13);}
flush("pier",{fill:"#4a3a32",stroke:"#20160f","stroke-width":12},gWater);flush("pierGap",{fill:"#0e1731"},gWater);flush("bollard",{fill:"#1a1a1a"},gWater);
el("path",{d:"M29025 5400 l780 0 l-90 225 l-600 0 z",fill:"#5a2f24",stroke:"#200c08","stroke-width":15,transform:"rotate(-8 29250 5475)"},gWater);
el("rect",{x:29220,y:5280,width:225,height:135,fill:"#3e3030",transform:"rotate(-8 29250 5475)"},gWater);
// barco virado no rio
el("path",{d:"M21150 15030 l300 -40 l40 70 l-300 40 z",fill:"#3a2a24",stroke:"#120a08","stroke-width":10},gWater);

// ---------- avenidas, pontes, rodovia ----------
const AVX=[],AVY=[];
for(let k=0,x=10800;x<23850;x+=S,k++)if(k%4===3)AVX.push(x);
for(let j=0,y=2700;y<15300;y+=S,j++)if(j%4===3)AVY.push(y);
const MAIN_Y=[5850,7650]; // as duas avenidas horizontais principais
function avInside(x,y){const nx=(x-17250)/7700,ny=(y-9000)/7250;return nx*nx+ny*ny<1;}
const avSegs=[];
for(const x of AVX){let y0=null;for(let y=2250;y<=15750;y+=75){const ok=avInside(x,y)&&distPoly(x,y,RIVER)>RIVER_W/2+120&&!(y>RES[0].y+20&&y<RES[0].y+RES[0].h-20&&x>RES[0].x+20&&x<RES[0].x+RES[0].w-20);if(ok&&y0===null)y0=y;if((!ok||y===15750)&&y0!==null){addL("avenue",x,y0,x,y);addL("aveDash",x,y0,x,y);avSegs.push([x,y0,x,y]);y0=null;}}}
for(const y of AVY){if(y===9450)continue;let x0=null;const c=MAIN_Y.includes(y)?"avMain":"avenue";for(let x=10200;x<=24300;x+=75){const ok=avInside(x,y);if(ok&&x0===null)x0=x;if((!ok||x===24300)&&x0!==null){addL(c,x0,y,x,y);addL("aveDash",x0,y,x,y);avSegs.push([x0,y,x,y]);x0=null;}}}
addL("avenue",10800,9450,coastX(9450)-90,9450);addL("aveDash",10800,9450,coastX(9450)-90,9450);avSegs.push([10800,9450,coastX(9450)-90,9450]);
function riverX(y){let best=null,bd=1e9;for(let x=19200;x<25500;x+=15){const d=distPoly(x,y,RIVER);if(d<bd){bd=d;best=x;}}return bd<90?best:null;}
for(const y of AVY.concat([9450])){const rx=riverX(y);if(rx){addR("bridge",rx-RIVER_W/2-90,y-93,RIVER_W+180,186);addL("rail",rx-RIVER_W/2-90,y-80,rx+RIVER_W/2+90,y-80);addL("rail",rx-RIVER_W/2-90,y+80,rx+RIVER_W/2+90,y+80);}}
flush("bridge",{fill:"#3a3150",stroke:"#120d1a","stroke-width":20},gRoads);flush("rail",{stroke:"#6a5a88","stroke-width":8,opacity:".7"},gRoads);
flush("avenue",{fill:"none",stroke:"#382f52","stroke-width":120,"stroke-linecap":"round"},gRoads);
flush("avMain",{fill:"none",stroke:"#433863","stroke-width":160,"stroke-linecap":"round"},gRoads);
flush("aveDash",{fill:"none",stroke:"#c9963a","stroke-width":9,"stroke-dasharray":"75 90",opacity:".45"},gRoads);
let rdD="M"+ROAD[0][0]+" "+ROAD[0][1];for(let i=1;i<ROAD.length;i++)rdD+="L"+ROAD[i][0]+" "+ROAD[i][1];
el("path",{d:rdD,fill:"none",stroke:"#0a080e","stroke-width":240,"stroke-linejoin":"round","stroke-linecap":"round"},gRoads);
el("path",{d:rdD,fill:"none",stroke:"#4e2c3c","stroke-width":180,"stroke-linejoin":"round","stroke-linecap":"round"},gRoads);
el("path",{d:rdD,fill:"none",stroke:"#e0c060","stroke-width":11,"stroke-dasharray":"105 105",opacity:".55","stroke-linejoin":"round"},gRoads);
// estradas de terra
el("path",{d:"M3525 11520 Q3000 7800 1800 3900",fill:"none",stroke:"#30272a","stroke-width":75,"stroke-linecap":"round"},gRoads);
el("path",{d:"M2700 7300 Q5400 6400 8550 6000",fill:"none",stroke:"#30272a","stroke-width":90,"stroke-linecap":"round"},gRoads);
el("path",{d:"M8550 6000 Q8700 8200 8650 9900",fill:"none",stroke:"#3a3036","stroke-width":110,"stroke-linecap":"round"},gRoads);

// ---------- construções especiais (só forma, sem nome) ----------
const lights=[]; // [x,y,raio,tipo]
function lamp(x,y,r,t){lights.push([x,y,r||110,t||"luz"]);}
// complexo A — grande centro comercial entre avenidas, com estacionamento e barricadas
(function(){const r=RES[0],x0=r.x+60,y0=r.y+60,x1=r.x+r.w-60,y1=r.y+r.h-60;
  addR("kLot",x0,y0,x1-x0,y1-y0);
  for(let x=x0+80;x<x1-80;x+=70){addL("kLine",x,y0+60,x,y0+260);addL("kLine",x,y1-260,x,y1-60);}
  bld(16050,9830,1200,820,"k1",115,0);bld(15900,10000,170,480,"k2",85,0);bld(17230,10000,170,480,"k2",85,0);bld(16350,10640,600,180,"k3",70,0);
  addC("kDome",16650,10240,165);addC("kDome2",16650,10240,95);
  for(let i=0;i<46;i++){const top=i%2===0;bld(x0+90+rr(0,x1-x0-200),top?y0+rr(70,230):y1-rr(70,230)-26,52,26,pick(["c1","c2","c3","c4","s2"]),12,0);}
  // cerca e barricadas
  push("kFence","M"+(x0+20)+" "+(y0+20)+"H"+(x1-20)+"V"+(y1-20)+"H"+(x0+20)+"Z");
  for(const [bx,by,bw,bh] of [[16550,y0-10,200,40],[16550,y1-30,200,40],[x0-10,10250,40,200],[x1-30,10250,40,200]])addR("kBarr",bx,by,bw,bh);
  for(const [lx,ly] of [[x0+30,y0+30],[x1-30,y0+30],[x0+30,y1-30],[x1-30,y1-30],[16650,y0+30],[16650,y1-30],[x0+30,10350],[x1-30,10350]])lamp(lx,ly,230,"luzFria");
  lamp(16650,10240,300,"luz");
  for(let i=0;i<9;i++)addP("rubK",[[x0+rr(0,1500),y1-rr(300,600)],[x0+rr(0,1500)+60,y1-rr(300,600)],[x0+rr(0,1500)+20,y1-rr(300,600)+50]]);
})();
// complexo B — conjunto murado afastado, com torres e pátio
(function(){const x0=7400,y0=4000,x1=9700,y1=5900,t=50;
  addR("kGround",x0,y0,x1-x0,y1-y0);addR("kYard",7700,4750,1100,850);
  for(let i=0;i<4;i++){addL("kCourt",7750,4800+i*200,8750,4800+i*200);}
  push("kFence2","M"+(x0-120)+" "+(y0-120)+"H"+(x1+120)+"V"+(y1+120)+"H"+(x0-120)+"Z");
  bld(x0,y0,x1-x0,t,"k3",60,0);bld(x0,y1-t,1060,t,"k3",60,0);bld(8640,y1-t,x1-8640,t,"k3",60,0);bld(x0,y0+t,t,y1-y0-2*t,"k3",60,0);bld(x1-t,y0+t,t,y1-y0-2*t,"k3",60,0);
  bld(8460,y1-70,180,90,"k4",50,0); // portão
  for(const [tx,ty] of [[x0-30,y0-30],[x1-90,y0-30],[x0-30,y1-90],[x1-90,y1-90],[8500,y0-30],[x0-30,4900],[x1-90,4900]]){bld(tx,ty,120,120,"k2",115,0);lamp(tx+60,ty+60,260,"luzFria");}
  bld(7600,4200,1900,260,"k1",75,0);bld(9000,4600,500,1100,"k1",75,0);bld(7650,4520,700,170,"k2",55,0);bld(8000,5650,450,170,"k4",45,1);
  for(let i=0;i<6;i++)bld(8700+i*85,5480,60,30,pick(["s2","c3","w3"]),12,0);
  addR("kBarr",8420,5960,260,40);addR("kBarr",8360,6080,380,40);
  lamp(8250,5175,240,"luz");
})();
// complexo C — fortaleza de contêineres na zona portuária
(function(){const x0=25300,y0=10050,x1=27250,y1=11450;
  addR("kDirt",x0,y0,x1-x0,y1-y0);
  const cols=["c1","c2","c3","c4"];
  for(let x=x0;x<x1;x+=125){bld(x,y0,120,48,pick(cols),rnd()<.5?55:30,0);bld(x,y1-48,120,48,pick(cols),rnd()<.5?55:30,0);}
  for(let y=y0+50;y<y1-50;y+=125){if(y>10600&&y<10850)continue;bld(x0,y,48,120,pick(cols),rnd()<.5?55:30,0);bld(x1-48,y,48,120,pick(cols),rnd()<.5?55:30,0);}
  bld(x0-40,10610,70,40,"s2",14,0);bld(x0-40,10800,70,40,"c1",14,0); // carros no portão
  // ringue
  addR("kRing",26050,10550,320,320);push("kRope","M26070 10570H26350V10850H26070Z M26090 10590H26330V10830H26090Z");
  for(const [px,py] of [[26070,10570],[26350,10570],[26070,10850],[26350,10850]])addC("kPost",px,py,12);
  lamp(26210,10710,260,"luz");
  // carcaças de carros e motos
  for(let i=0;i<34;i++)bld(rr(25420,25950),rr(10150,11330),rr(40,80),rr(20,40),pick(["j1","j2","s2","w1"]),rr(10,30),pick([0,2,3]));
  for(let i=0;i<22;i++)addR("kMoto",rr(25450,25950),rr(10620,10840),32,12);
  // área da bebida: barris e mesas
  for(let i=0;i<16;i++)addC("kBarrel",26700+(i%4)*60,10200+Math.floor(i/4)*60,22);
  for(let i=0;i<5;i++)addR("kTable",26600+i*90,10520,60,40);
  bld(26900,10600,250,180,"w2",45,1);
  // jaulas
  for(let i=0;i<4;i++){const cx=26700+i*110,cy=11150;addR("kCage",cx,cy,80,80);push("kCageBar","M"+(cx+20)+" "+cy+"v80m20 -80v80m20 -80v80");}
  for(const [fx,fy] of [[25600,10300],[26500,10400],[26500,11000],[25700,11200],[27000,10950]]){addC("fire",fx,fy,16);lamp(fx,fy,170,"fogo");}
  for(let x=x0+60;x<x1;x+=240){lamp(x,y0+24,90,"luz");lamp(x,y1-24,90,"luz");}
})();
// tenda velha perto das docas
(function(){const cx=26400,cy=6375;addC("tent",cx,cy,170);for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/12;addP("tentS",[[cx,cy],[cx+170*Math.cos(a),cy+170*Math.sin(a)],[cx+170*Math.cos(b),cy+170*Math.sin(b)]]);}
  addC("tentTop",cx,cy,26);})();
// barracos e fogueiras perto das docas
for(let i=0;i<22;i++){const x=rr(24600,27300),y=rr(6600,9300);if(hitsRes(x,y,100,80))continue;addR("tarp",x,y,rr(60,105),rr(45,75));if(i%3===0){addC("fire",x+130,y+30,16);lamp(x+130,y+30,150,"fogo");}}
// complexo hospitalar na estrada de saída
(function(){const hx=975,hy=13650;addR("kGround",hx-570,hy-180,1080,900);push("kFence2","M"+(hx-570)+" "+(hy-180)+"h1080v900h-1080z");
  bld(hx-450,hy+30,840,390,"k2",70,1);bld(hx-90,hy-90,180,510,"k1",110,2);
  for(let i=0;i<5;i++)addC("deadtree",hx-480+i*225,hy+630,rr(36,60));lamp(hx+300,hy+520,150,"luz");})();
// garagem precária na ponta da saída
(function(){const x=3525,y=11250;bld(x-120,y-60,240,165,"s1",30,1);addR("lot",x-200,y-120,400,300);
  for(let i=0;i<5;i++)addP("rubK",[[x+rr(-200,200),y+rr(120,200)],[x+rr(-200,200)+40,y+rr(120,200)],[x+rr(-200,200)+15,y+rr(120,200)+35]]);lamp(x,y-90,110,"luz");})();
flush("kLot",{fill:"#26212c"},gScene);flush("kLine",{stroke:"#4a4458","stroke-width":6},gScene);
flush("kGround",{fill:"#2a2528"},gScene);flush("kYard",{fill:"#3a3330"},gScene);flush("kCourt",{stroke:"#5a5048","stroke-width":8},gScene);
flush("kDirt",{fill:"#2c2420"},gScene);flush("kRing",{fill:"#5a4a3a"},gScene);
flush("kFence",{fill:"none",stroke:"#7a6a80","stroke-width":14,"stroke-dasharray":"40 22"},gScene);
flush("kFence2",{fill:"none",stroke:"#5a5262","stroke-width":12,"stroke-dasharray":"30 30"},gScene);
flush("kMoto",{fill:"#2a2a30",stroke:"#8a8a90","stroke-width":3},gScene);
flush("kBarrel",{fill:"#6a4426",stroke:"#2a1a0e","stroke-width":6},gScene);flush("kTable",{fill:"#5a4030"},gScene);
flush("kCage",{fill:"#1a1418",stroke:"#8a8090","stroke-width":6},gScene);flush("kCageBar",{stroke:"#8a8090","stroke-width":4},gScene);
flush("tent",{fill:"#5a2a3a",opacity:".75"},gScene);flush("tentS",{fill:"#8a7a6a",opacity:".35"},gScene);flush("tentTop",{fill:"#3a1a22"},gScene);
flush("tarp",{fill:"#2e3a56",opacity:".9"},gScene);flush("deadtree",{fill:"#2c2420"},gScene);
flush("rubK",{fill:"#4a4246"},gScene);

// ---------- aeroporto (sul da cidade) — parte acrescentada depois ----------
// Usa um sorteio PRÓPRIO (aseed) para não mudar nada do resto da cidade, que depende de rnd().
// Fica abaixo do fim da Av. do Mercado (x 17550), ligado a ela por uma via de acesso.
const AERO={x0:15300,y0:16000,x1:20700,y1:17450},AERO_LUZES=[];
(function(){const A=AERO;let aseed=4417021;
  const ar=()=>{aseed=(aseed*1664525+1013904223)>>>0;return aseed/4294967296;},arr=(a,b)=>a+ar()*(b-a),apick=v=>v[Math.floor(ar()*v.length)];
  // construção do aeroporto (mesma estrutura de bld(), mas com o sorteio próprio)
  function abld(x,y,w,h,cls,hgt,st){const b={x,y,w,h,cls,hgt,st:st||0,aero:true};
    if(b.st===2){b.cw=w*arr(.35,.6);b.ch=h*arr(.35,.6);b.cc=Math.floor(ar()*4);}
    if(b.st===1){b.k=[ar(),ar(),ar()];}
    if(b.st===3){b.rb=[];for(let i=0;i<7;i++)b.rb.push([x+w*arr(0,1),y+h*arr(0,1)]);}
    B.push(b);return b;}
  const g=el("g",{id:"aeroporto"},gScene);
  // terreno gramado dentro da cerca
  addR("aGrama",A.x0,A.y0,A.x1-A.x0,A.y1-A.y0);
  // via de acesso: continua a Av. do Mercado (termina em y 15750) até o portão e o estacionamento
  addL("aVia",17550,15750,17550,16450);
  // estacionamento com vagas
  addR("aLot",16850,16080,1400,340);
  for(let x=16900;x<18200;x+=70){if(Math.abs(x-17550)<90)continue;addL("aVaga",x,16100,x,16220);addL("aVaga",x,16280,x,16400);}
  // pátio das aeronaves, pista de taxiamento e ligações até a pista
  addR("aPatio",16300,16700,4320,200);addR("aPatio",19260,16540,1380,160); // pátio também na frente dos hangares
  addR("aTaxi",15900,16990,4500,80);
  for(const x of [16450,18050,19650])addR("aTaxi",x-45,16880,90,290);
  // pista de pouso e decolagem
  const PX0=16000,PX1=20000,PY0=17150,PY1=17330;
  addR("aPista",PX0,PY0,PX1-PX0,PY1-PY0);
  addL("aBorda",PX0+20,PY0+18,PX1-20,PY0+18);addL("aBorda",PX0+20,PY1-18,PX1-20,PY1-18);
  addL("aEixo",PX0+420,(PY0+PY1)/2,PX1-420,(PY0+PY1)/2);
  for(const x0 of [PX0+40,PX1-40-260])for(let i=0;i<6;i++)addR("aFaixa",x0,PY0+30+i*21,260,11);
  // destruição da pista: rachaduras, buracos e entulho
  for(let i=0;i<9;i++){const x=arr(PX0+300,PX1-300);let d="M"+R(x)+" "+PY0;let cx=x;for(let y=PY0+30;y<=PY1;y+=30){cx+=arr(-28,28);d+="L"+R(cx)+" "+y;}push("aRacha",d);}
  for(let i=0;i<5;i++){const x=arr(PX0+500,PX1-500),y=arr(PY0+40,PY1-40),r=arr(28,55);addC("aBuraco",x,y,r);addC("aBuracoIn",x+r*.12,y+r*.12,r*.55);}
  for(let i=0;i<40;i++){const x=arr(16300,20000),y=apick([arr(16700,16900),arr(PY0,PY1)]),s=arr(10,24);addP("aEntulho",[[x,y],[x+s,y+arr(-5,5)],[x+s*.5,y-s*.7]]);}
  // cerca em volta, com trechos derrubados (aberturas) e o portão na via de acesso
  // cada lado: [horizontal?, coordenada fixa, início, fim, aberturas [de, até]]
  const lados=[[true,A.y0,A.x0,A.x1,[[17470,17630]]],            // cima: portão da via de acesso
               [true,A.y1,A.x0,A.x1,[[15900,16150],[19300,19480]]],// baixo: cerca derrubada
               [false,A.x0,A.y0,A.y1,[[16900,17050]]],             // esquerda
               [false,A.x1,A.y0,A.y1,[[16480,16620]]]];            // direita
  for(const [horiz,fixo,ini,fim,abre] of lados){let a=ini;
    for(const [p,q] of abre.concat([[fim,fim]])){if(p>a){if(horiz)addL("aCerca",a,fixo,p,fixo);else addL("aCerca",fixo,a,fixo,p);}a=q;}}
  // pedaços de cerca caídos perto das aberturas
  for(const [x,y,ang] of [[15960,17500,.5],[19330,17510,-.4],[20760,16520,1.2],[15240,16950,1.9]]){addL("aCercaCaida",x,y,x+150*Math.cos(ang),y+150*Math.sin(ang));}
  // portão (guarita) ao lado da entrada
  abld(17660,15930,90,70,"k4",28,1);
  // terminal de passageiros com as passarelas para o pátio
  abld(16500,16480,1420,220,"k1",55,0);abld(17940,16480,660,220,"k1",55,2); // bloco inteiro + ala parcialmente desabada
  for(const x of [16800,17350,17900,18350])abld(x,16700,60,90,"k2",22,0);
  // torre de controle
  abld(19000,16470,110,110,"k2",160,0);
  // hangares (um parcialmente desabado e um em escombros)
  abld(19300,16220,380,320,"w3",70,0);
  abld(19780,16220,380,320,"w3",70,2);
  abld(20260,16220,360,320,"w2",65,3);
  // carros parados no estacionamento (alguns queimados) e na via de acesso
  for(let i=0;i<38;i++){const top=ar()<.5;const x=16880+arr(0,1300);if(Math.abs(x+26-17550)<100)continue;
    abld(x,top?16110+arr(0,80):16290+arr(0,80),52,26,apick(["c1","c2","c3","c4","s2","j1","j2"]),12,ar()<.2?3:0);}
  for(const y of [15840,16010])abld(17500+arr(-20,20),y,26,52,apick(["s2","j1","c2"]),12,0);
  // entulho em volta do terminal e do hangar caído
  for(let i=0;i<24;i++){const [bx,by,bw,bh]=apick([[16500,16420,2100,60],[19780,16540,380,120],[20260,16540,360,120]]);const x=bx+arr(0,bw),y=by+arr(0,bh),s=arr(10,26);addP("aEntulho",[[x,y],[x+s,y+arr(-6,6)],[x+s*.4,y-s*.8]]);}
  // poucas luzes (desenhadas junto com as outras, no fim)
  AERO_LUZES.push([17550,16020,110,"luz"],[19055,16525,160,"luzFria"],[17550,16600,130,"luz"]);
  flush("aGrama",{fill:"#1b2118",opacity:".8"},g);
  flush("aVia",{fill:"none",stroke:"#382f52","stroke-width":120,"stroke-linecap":"round"},g);
  addL("aViaDash",17550,15750,17550,16080);flush("aViaDash",{fill:"none",stroke:"#c9963a","stroke-width":9,"stroke-dasharray":"75 90",opacity:".45"},g);
  flush("aLot",{fill:"#26212c"},g);flush("aVaga",{stroke:"#4a4458","stroke-width":6},g);
  flush("aPatio",{fill:"#2a2533"},g);flush("aTaxi",{fill:"#2c2738"},g);
  flush("aPista",{fill:"#2e2a38",stroke:"#120d1a","stroke-width":14},g);
  flush("aBorda",{stroke:"#d8d0c0","stroke-width":8,opacity:".45"},g);
  flush("aEixo",{stroke:"#d8d0c0","stroke-width":10,"stroke-dasharray":"110 90",opacity:".5"},g);
  flush("aFaixa",{fill:"#d8d0c0",opacity:".5"},g);
  for(const [x,rot] of [[PX0+380,90],[PX1-380,-90]])el("text",{x,y:(PY0+PY1)/2+30,"font-size":90,"text-anchor":"middle","font-weight":"900",fill:"#d8d0c0",opacity:".45",transform:"rotate("+rot+" "+x+" "+(PY0+PY1)/2+")"},g).textContent=rot>0?"09":"27";
  flush("aRacha",{fill:"none",stroke:"#0a0610","stroke-width":7,"stroke-linejoin":"bevel"},g);
  flush("aBuraco",{fill:"#141016",stroke:"#4a4048","stroke-width":12},g);flush("aBuracoIn",{fill:"#0a080c"},g);
  flush("aCerca",{fill:"none",stroke:"#5a5262","stroke-width":12,"stroke-dasharray":"30 30"},g);
  flush("aCercaCaida",{fill:"none",stroke:"#5a5262","stroke-width":10,"stroke-dasharray":"20 16",opacity:".8"},g);
  flush("aEntulho",{fill:"#4a4246"},g);
})();

// ---------- desenhar construções em 2D ----------
function roofPts(b,x,y){const {w,h}=b;if(b.st!==2)return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const cw=b.cw,ch=b.ch;switch(b.cc){
    case 0:return [[x+cw,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y+ch],[x+cw,y+ch]];
    case 1:return [[x,y],[x+w-cw,y],[x+w-cw,y+ch],[x+w,y+ch],[x+w,y+h],[x,y+h]];
    case 2:return [[x,y],[x+w,y],[x+w,y+h-ch],[x+w-cw,y+h-ch],[x+w-cw,y+h],[x,y+h]];
    default:return [[x,y],[x+w,y],[x+w,y+h],[x+cw,y+h],[x+cw,y+h-ch],[x,y+h-ch]];}}
function rubbleAt(c,x,y,w,h,n){for(let i=0;i<n;i++){const px=x+rr(0,w),py=y+rr(0,h),s=rr(8,26);addP(c,[[px,py],[px+s,py+rr(-6,6)],[px+s*.4,py-s*.8]]);}}
function crackD(b,x,y){const k=b.k;return "M"+R(x+b.w*k[0])+" "+R(y)+"L"+R(x+b.w*(.2+k[1]*.6))+" "+R(y+b.h*.4)+"L"+R(x+b.w*k[2])+" "+R(y+b.h*.65)+"L"+R(x+b.w*(.3+k[0]*.4))+" "+R(y+b.h);}
function corner(b,x,y){const cw=b.cw,ch=b.ch;return b.cc===0?[x,y,cw,ch]:b.cc===1?[x+b.w-cw,y,cw,ch]:b.cc===2?[x+b.w-cw,y+b.h-ch,cw,ch]:[x,y+b.h-ch,cw,ch];}
let seedAero=null; // o entulho do aeroporto não pode gastar o sorteio do resto da cidade
for(const b of B){
  if(b.aero&&seedAero===null)seedAero=seed;
  if(b.st===3){addP("rub",b.rb.map(p=>p));rubbleAt("rub2",b.x,b.y,b.w,b.h,4);continue;}
  const off=Math.min(8+b.hgt*.14,48);
  addP("sh",roofPts(b,b.x+off,b.y+off));
  addP("R"+b.cls,roofPts(b,b.x,b.y));
  if(b.hgt>90&&b.st===0)addR("roofT",b.x+b.w*.2,b.y+b.h*.2,b.w*.6,b.h*.6);
  if(b.st===1)push("crack",crackD(b,b.x,b.y));
  if(b.st===2){const c=corner(b,b.x,b.y);rubbleAt("rub2",c[0],c[1],c[2],c[3],5);}
}
if(seedAero!==null)seed=seedAero;
flush("sh",{fill:"#07050b",opacity:".6"},gB2);
for(const c in PAL)flush("R"+c,{fill:PAL[c]},gB2);
flush("roofT",{fill:"none",stroke:"#8a78b0","stroke-width":6,opacity:".35"},gB2);
flush("rub",{fill:"#3a3238"},gB2);flush("rub2",{fill:"#5a5058"},gB2);
flush("crack",{fill:"none",stroke:"#0a0610","stroke-width":7,"stroke-linejoin":"bevel"},gB2);
// domo central do complexo A (por cima do telhado)
(function(){addC("kDomeTop",16650,10240,165);flush("kDomeTop",{fill:"#2a2050",stroke:"#9a8ad0","stroke-width":10},gB2);addC("kDomeIn",16650,10240,95);flush("kDomeIn",{fill:"#5a48a0",opacity:".8"},gB2);})();
// aeroporto: nervuras do telhado do hangar inteiro e cabine da torre (por cima do telhado)
(function(){const g=el("g",{id:"aeroporto-topo"},gB2);for(let x=19340;x<19680;x+=48)addL("aNerv",x,16230,x,16530);
  addR("aClaraboia",16600,16540,1220,40);for(let x=16640;x<17800;x+=120)addL("aTelhado",x,16500,x,16680);
  flush("aNerv",{stroke:"#3a4046","stroke-width":8,opacity:".8"},g);
  flush("aTelhado",{stroke:"#3a3050","stroke-width":6,opacity:".7"},g);flush("aClaraboia",{fill:"#3a4a6a",stroke:"#1a1428","stroke-width":6,opacity:".8"},g);
  addC("aCabine",19055,16525,62);flush("aCabine",{fill:"#2a3a4a",stroke:"#9ab0d0","stroke-width":8},g);})();

// ---------- 3D (gerado só quando ligar a vista inclinada) ----------
const TILT=0.62;
let built3D=false;
function build3D(){if(built3D)return;built3D=true;
  const list=B.slice().sort((a,b)=>(a.y+a.h)-(b.y+b.h));
  const BAND=180;let i=0;
  while(i<list.length){const bandEnd=list[i].y+list[i].h+BAND;const g=el("g",null,gB3);const used=new Set();
    for(;i<list.length&&list[i].y+list[i].h<bandEnd;i++){const b=list[i];
      if(b.st===3){addP("rub3",b.rb);continue;}
      const hh=(b.st===2?b.hgt*.55:b.hgt)/TILT*1.5, dx=Math.min(b.hgt*.38,120);
      const x=b.x,y=b.y,w=b.w,h=b.h;
      // lateral direita e frente
      addP("S"+b.cls,[[x+w,y+h],[x+w,y],[x+w+dx,y-hh],[x+w+dx,y+h-hh]]);
      addP("F"+b.cls,[[x,y+h],[x+w,y+h],[x+w+dx,y+h-hh],[x+dx,y+h-hh]]);
      used.add(b.cls);
      if(b.hgt>60&&b.st!==3){const nw=Math.floor(rnd()*(b.hgt>150?7:3));for(let j=0;j<nw;j++){const fu=rr(.1,.85),fv=rr(.15,.85);addR("win",x+fu*w+dx*fv,y+h-hh*fv,Math.max(8,w*.06),14);}}
      if(b.st===2){const c=corner(b,x,y);rubbleAt("rub3b",c[0],c[1]+c[3]*.5,c[2],c[3]*.5,4);}
      addP("T"+b.cls,roofPts(b,x+dx,y-hh));
      if(b.st===1)push("crack3",crackD(b,x+dx,y-hh));
    }
    flush("rub3",{fill:"#3a3238"},g);flush("rub3b",{fill:"#5a5058"},g);
    for(const c of used){flush("S"+c,{fill:shade(PAL[c],.3)},g);}
    for(const c of used){flush("F"+c,{fill:shade(PAL[c],.5),stroke:"#0c0812","stroke-width":3},g);}
    flush("win",{fill:"#ffcf7a",opacity:".85"},g);
    for(const c of used){flush("T"+c,{fill:shade(PAL[c],1.18),stroke:"#0c0812","stroke-width":4},g);}
    flush("crack3",{fill:"none",stroke:"#0a0610","stroke-width":7},g);
  }
  const dome=el("g",null,gB3);addC("d3",16650+40,10240-115/TILT*1.5,165);flush("d3",{fill:"#2a2050",stroke:"#9a8ad0","stroke-width":10},dome);
  addC("d3b",16650+40,10240-115/TILT*1.5,95);flush("d3b",{fill:"#5a48a0",opacity:".8"},dome);
}

// ---------- camada de destruição (carros, entulho, crateras, barricadas) ----------
const CARC=["#5a2a2a","#2a3a5a","#4a4a4a","#5a5a3a","#3a2a4a","#6a6a70"];
function car(x,y,horiz){const burnt=rnd()<.22;const c=burnt?"carB":"car"+Math.floor(rnd()*CARC.length);
  if(horiz){addR(c,x,y,62,28);if(!burnt)addR("carW",x+38,y+4,12,20);}else{addR(c,x,y,28,62);if(!burnt)addR("carW",x+4,y+38,20,12);}}
for(const s of streets){if(rnd()>.42)continue;const len=s[3]||S;const n=1+Math.floor(rnd()*2);
  for(let i=0;i<n;i++){const t=rr(.1,.85);if(s[2])car(s[0]+t*len,s[1]+rr(-30,4),true);else car(s[0]+rr(-30,4),s[1]+t*len,false);}}
for(const sg of avSegs){const L=Math.hypot(sg[2]-sg[0],sg[3]-sg[1]);const horiz=sg[1]===sg[3];for(let d=0;d<L;d+=rr(180,700)){const t=d/L;const x=sg[0]+(sg[2]-sg[0])*t,y=sg[1]+(sg[3]-sg[1])*t;car(horiz?x:x+rr(-50,20),horiz?y+rr(-50,20):y,horiz);}}
// engarrafamento abandonado na rodovia de saída
for(let i=0;i<ROAD.length-1;i++){const a=ROAD[i],b=ROAD[i+1];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let d=0;d<L;d+=rr(70,160)){const t=d/L;const x=a[0]+(b[0]-a[0])*t+rr(-60,60),y=a[1]+(b[1]-a[1])*t+rr(-60,60);car(x-30,y-14,true);}}
for(let i=0;i<CARC.length;i++)flush("car"+i,{fill:CARC[i]},gDestr);
flush("carB",{fill:"#141010",stroke:"#3a1a10","stroke-width":4},gDestr);flush("carW",{fill:"#9ab0d0",opacity:".35"},gDestr);
// entulho espalhado
for(let i=0;i<1400;i++){const s=pick(streets);const len=s[3]||S;const t=rnd();const x=s[2]?s[0]+t*len:s[0]+rr(-35,35),y=s[2]?s[1]+rr(-35,35):s[1]+t*len;const z=rr(8,24);addP("deb",[[x,y],[x+z,y+rr(-5,5)],[x+z*.5,y-z*.7]]);}
flush("deb",{fill:"#5a5058"},gDestr);
// vitrines quebradas (cacos)
for(const f of shopFronts){for(let i=0;i<10;i++)addC("glass",f[0]+rr(0,f[2]),f[1]+rr(-20,12),rr(3,7));}
flush("glass",{fill:"#a0c4ff",opacity:".5"},gDestr);
// crateras
for(let i=0;i<70;i++){let x,y;if(rnd()<.75){const s=pick(streets);x=s[0]+rr(0,S);y=s[1]+rr(-20,20);}else{x=rr(11500,23500);y=rr(3200,14800);}if(hitsRes(x-200,y-200,400,400))continue;const r=rr(30,90);addC("crater",x,y,r);addC("craterIn",x+r*.12,y+r*.12,r*.55);}
flush("crater",{fill:"#141016",stroke:"#4a4048","stroke-width":14},gDestr);flush("craterIn",{fill:"#0a080c"},gDestr);
// ruas bloqueadas (barricadas)
for(let i=0;i<34;i++){const s=pick(streets);const len=s[3]||S;if(s[2]){const x=s[0]+len*.5;for(let k=0;k<4;k++)addR(k%2?"barrA":"barrB",x-8,s[1]-INS+k*20,16,20);}else{const y=s[1]+len*.5;for(let k=0;k<4;k++)addR(k%2?"barrA":"barrB",s[0]-INS+k*20,y-8,20,16);}}
flush("barrA",{fill:"#c0502a"},gDestr);flush("barrB",{fill:"#e8d8c0"},gDestr);
flush("fire",{fill:"#ff8a2a"},gScene);

// ---------- luzes (postes, vitrines, bases) ----------
for(const sg of avSegs){const L=Math.hypot(sg[2]-sg[0],sg[3]-sg[1]);for(let d=200;d<L;d+=600){if(rnd()<.35)continue;const t=d/L;const x=sg[0]+(sg[2]-sg[0])*t,y=sg[1]+(sg[3]-sg[1])*t;const horiz=sg[1]===sg[3];lamp(horiz?x:x+70,horiz?y+70:y,90,"luz");}}
for(const f of shopFronts){if(rnd()<.5)lamp(f[0]+rr(40,f[2]-40),f[1]+20,70,"luz");}
for(const l of AERO_LUZES)lights.push(l); // luzes do aeroporto (no fim, para não mudar a ordem das outras)
const LG={luz:[],luzFria:[],fogo:[]};
for(const l of lights)(LG[l[3]]||LG.luz).push(l);
for(const t in LG){const g=el("g",{class:"luzes"},gLights);for(const l of LG[t]){el("circle",{cx:R(l[0]),cy:R(l[1]),r:R(l[2]),fill:"url(#"+t+")"},g);addC("dot"+t,l[0],l[1],t==="fogo"?10:7);}
  flush("dot"+t,{fill:t==="luzFria"?"#eef2ff":t==="fogo"?"#ffb050":"#ffe0a0"},gLights);}

// ---------- tom de cada região (sutil) ----------
const TINTS=[[17500,9600,3600,"#7a4cff",.10],[25500,10200,4200,"#ff2a3a",.11],[3200,12300,3600,"#3a7a5a",.08],[13200,4300,3000,"#ffb347",.06],[21600,5300,2800,"#b03aff",.08]];
TINTS.forEach((t,i)=>{const id="tint"+i;const gr=el("radialGradient",{id},defs);el("stop",{offset:"0","stop-color":t[3],"stop-opacity":t[4]},gr);el("stop",{offset:"1","stop-color":t[3],"stop-opacity":0},gr);
  el("circle",{cx:t[0],cy:t[1],r:t[2],fill:"url(#"+id+")"},gTint);});
el("rect",{x:0,y:0,width:W,height:H,fill:"#5a0a3a",opacity:".07"},gTint);

// ---------- nomes de ruas e bairros (gerais, sem locais) ----------
const DISTRICTS=[["VILA ESPERANÇA",4800,9375,450],["ESTRADA DE SAÍDA",1350,14700,330],["CENTRO",15975,7425,630],["JARDIM DAS ACÁCIAS",13650,3075,390],["ZONA PORTUÁRIA",26025,3150,450],["RIO TURVO",21825,9900,300,75],["OCEANO",29175,9000,390,90]];
for(const d of DISTRICTS){el("text",{x:d[1],y:d[2],"font-size":d[3],"text-anchor":"middle","font-weight":"900","letter-spacing":d[3]*.25,fill:"#ffffff",opacity:".12",transform:d[4]?"rotate("+d[4]+" "+d[1]+" "+d[2]+")":"",class:"dist"},gText).textContent=d[0];}
const AVNAMES={x:{12150:"Av. dos Bandeirantes",13950:"Av. São Jorge",15750:"Av. Prestes Maia",17550:"Av. do Mercado",19350:"Av. Independência",21150:"Av. Ponte Nova",22950:"Av. Leste"},
  y:{4050:"Av. das Acácias",5850:"Av. Vale Verde",7650:"Av. Central",9450:"Avenida do Porto",11250:"Av. Sul",13050:"Av. das Palmeiras",14850:"Av. Recanto"}};
for(const sg of avSegs){const horiz=sg[1]===sg[3];const name=horiz?AVNAMES.y[sg[1]]:AVNAMES.x[sg[0]];if(!name)continue;const L=Math.hypot(sg[2]-sg[0],sg[3]-sg[1]);
  for(let d=900;d<L-500;d+=3200){const t=d/L;const x=sg[0]+(sg[2]-sg[0])*t,y=sg[1]+(sg[3]-sg[1])*t;
    el("text",{x:R(x),y:R(y+26),"font-size":76,"text-anchor":"middle","font-weight":"700",fill:"#efe2ff",transform:horiz?"":"rotate(-90 "+R(x)+" "+R(y)+")",class:"lbl rua"},gText).textContent=name;}}
const RUAS=["R. das Flores","R. Sete de Setembro","R. do Comércio","R. Augusta","R. Tiradentes","R. da Paz","R. XV de Novembro","R. Barão do Rio Branco","R. dos Andradas","R. Marechal Deodoro","R. Bela Cintra","R. Santa Rita","R. do Carmo","R. Dom Pedro II","R. das Palmeiras","R. Voluntários da Pátria","R. Boa Vista","R. São Bento","R. Direita","R. Aurora","R. Treze de Maio","R. Duque de Caxias","R. Rui Barbosa","R. José Bonifácio","R. Visconde de Mauá","R. da Matriz","R. do Rosário","R. Riachuelo","R. Floriano Peixoto","R. Benjamin Constant"];
for(let i=0;i<140;i++){const s=pick(streets);if(s[3])continue;const x=s[2]?s[0]+S/2:s[0],y=s[2]?s[1]:s[1]+S/2;
  el("text",{x:R(x),y:R(y+12),"font-size":34,"text-anchor":"middle",fill:"#cbbde6",transform:s[2]?"":"rotate(-90 "+R(x)+" "+R(y)+")",class:"lbl2 rua"},gText).textContent=pick(RUAS);}
el("text",{x:6300,y:9880,"font-size":90,"text-anchor":"middle","font-weight":"700",fill:"#ffe0b0",transform:"rotate(-17 6300 9880)",class:"lbl rua"},gText).textContent="Rodovia da Saída";
el("text",{x:1950,y:12600,"font-size":90,"text-anchor":"middle","font-weight":"700",fill:"#ffe0b0",transform:"rotate(-36 1950 12600)",class:"lbl rua"},gText).textContent="Rodovia da Saída";

// ---------- moldura ----------
el("rect",{x:90,y:90,width:W-180,height:H-180,fill:"none",stroke:"#4a1240","stroke-width":180,opacity:".85"},gFrame);
el("rect",{x:225,y:225,width:W-450,height:H-450,fill:"none",stroke:"#c0283a","stroke-width":18,opacity:".55"},gFrame);

// =====================================================================
// ---------- marcadores dos locais ----------
const gMk=el("g",null,overlay);
let locais=[],mkEls=[];
const tip=document.getElementById("tip");
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
let onLocal=null,onMapa=null;
function setLocais(arr){locais=arr.slice();gMk.textContent="";mkEls=[];
  for(const L of locais){const g=el("g",{class:"mk"+(L.oculto?" oculto":"")+(L.id===selId?" sel":"")},gMk);
    const col=L.c||"#8a8296";
    el("circle",{r:22,fill:"rgba(0,0,0,.45)",cy:3},g);
    el("circle",{r:19,fill:col,stroke:L.oculto?"#ffffff":"#fff","stroke-width":L.oculto?2.5:3,"stroke-dasharray":L.oculto?"5 4":""},g);
    if(L.e){const t=el("text",{y:7,"text-anchor":"middle","font-size":19},g);t.textContent=L.e;}
    if(L.oculto){const t=el("text",{x:15,y:-12,"text-anchor":"middle","font-size":13},g);t.textContent="🔒";}
    if(L.n){const t=el("text",{y:40,"text-anchor":"middle","font-size":13,fill:"#fff","stroke-width":4,class:"mlbl"},g);t.textContent=L.n;}
    g.addEventListener("mouseenter",e=>{tip.innerHTML=(L.oculto?'<div class="k">oculto para os jogadores</div>':"")+"<b>"+esc(L.n)+"</b>"+esc(L.d||"");tip.style.display="block";placeTip(e);});
    g.addEventListener("mousemove",placeTip);
    g.addEventListener("mouseleave",()=>{tip.style.display="none";});
    g.addEventListener("pointerdown",e=>e.stopPropagation());
    g.addEventListener("click",e=>{e.stopPropagation();selecionar(L.id);if(onLocal)onLocal(L);});
    mkEls.push({g,L});}
  apply();}
let selId=null;
function selecionar(id){selId=id;for(const m of mkEls)m.g.classList.toggle("sel",m.L.id===id);mostrarCard(locais.find(l=>l.id===id));}
const card=document.getElementById("card");
function mostrarCard(L){if(!card)return;if(!L){card.hidden=true;return;}
  card.innerHTML='<button class="x" aria-label="Fechar">✕</button><div class="ci" style="background:'+esc(L.c||"#8a8296")+'">'+esc(L.e||"")+'</div><div><b>'+esc(L.n)+'</b>'+(L.cat?'<span class="cat">'+esc(L.cat)+'</span>':"")+(L.oculto?'<span class="cat oc">🔒 oculto para os jogadores</span>':"")+'<p>'+esc(L.d||"")+'</p></div>';
  card.hidden=false;card.querySelector(".x").onclick=()=>{card.hidden=true;selId=null;for(const m of mkEls)m.g.classList.remove("sel");};}
function placeTip(e){const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+16,y=e.clientY+16;if(x+w>innerWidth-8)x=e.clientX-w-16;if(y+h>innerHeight-8)y=e.clientY-h-16;tip.style.left=x+"px";tip.style.top=y+"px";}

// ---------- câmera ----------
let k=1,tx=0,ty=0,tilt=1,kMin=0.02,kMax=1.6;
function fitK(){return Math.min(innerWidth/W,innerHeight/(H*tilt));}
function apply(){
  world.setAttribute("transform","translate("+tx+" "+ty+") scale("+k+" "+(k*tilt)+")");
  const ms=Math.max(0.6,Math.min(1,k/0.12));
  for(const m of mkEls)m.g.setAttribute("transform","translate("+R(tx+m.L.x*k)+" "+R(ty+m.L.y*k*tilt)+") scale("+ms+")");
  svg.classList.toggle("z1",k>0.075);svg.classList.toggle("z2",k>0.2);svg.classList.toggle("z3",k>0.24);svg.classList.toggle("zm",k>0.15);svg.classList.toggle("longe",k<0.045);
  updateScale();}
function fit(){kMin=fitK()*0.7;k=fitK()*0.98;tx=(innerWidth-W*k)/2;ty=(innerHeight-H*k*tilt)/2;apply();}
function zoomAt(f,cx,cy){const nk=Math.max(kMin,Math.min(kMax,k*f));const wx=(cx-tx)/k,wy=(cy-ty)/(k*tilt);k=nk;tx=cx-wx*k;ty=cy-wy*k*tilt;apply();}
function toWorld(cx,cy){return [(cx-tx)/k,(cy-ty)/(k*tilt)];}
function focar(id,zoom){const L=locais.find(l=>l.id===id);if(!L)return;k=Math.max(k,zoom||0.18);tx=innerWidth/2-L.x*k;ty=innerHeight/2-L.y*k*tilt;apply();selecionar(id);}
function updateScale(){const steps=[0.1,0.2,0.5,1,2,5,10];let km=steps[0];for(const s of steps){if(s*KM*k<=170)km=s;}const px=km*KM*k;
  const bar=document.getElementById("scaleBar"),txt=document.getElementById("scaleTxt");if(bar)bar.style.width=px+"px";if(txt)txt.textContent=km<1?(km*1000)+" m":km+" km";}
function set3D(on){const c=[innerWidth/2,innerHeight/2],w=toWorld(c[0],c[1]);if(on)build3D();tilt=on?TILT:1;
  gB2.setAttribute("display",on?"none":"inline");gB3.setAttribute("display",on?"inline":"none");
  ty=c[1]-w[1]*k*tilt;apply();document.body.classList.toggle("vista3d",on);}
function setCamada(nome,on){if(nome==="destruicao")gDestr.setAttribute("display",on?"inline":"none");
  if(nome==="ruas")gText.setAttribute("display",on?"inline":"none");if(nome==="luzes")gLights.setAttribute("display",on?"inline":"none");}

// ---------- ponteiro ----------
let drag=null,moved=false;const pts=new Map();let pinch=null;
svg.addEventListener("contextmenu",e=>e.preventDefault());
svg.addEventListener("pointerdown",e=>{svg.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);moved=false;
  if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])};drag=null;return;}
  drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};document.body.classList.add("panning");});
svg.addEventListener("pointermove",e=>{if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pinch&&pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(d/pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch.d=d;moved=true;return;}
  if(!drag)return;if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>4)moved=true;tx+=e.clientX-drag.x;ty+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;apply();});
function up(e){pts.delete(e.pointerId);if(pts.size<2)pinch=null;
  if(drag&&!moved&&e.type==="pointerup"&&onMapa){const w=toWorld(e.clientX,e.clientY);onMapa(R(w[0]),R(w[1]));}
  drag=null;document.body.classList.remove("panning");}
svg.addEventListener("pointerup",up);svg.addEventListener("pointercancel",up);
svg.addEventListener("wheel",e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*0.0015),e.clientX,e.clientY);},{passive:false});
addEventListener("resize",()=>{kMin=fitK()*0.7;apply();});

// ---------- controles comuns ----------
function bind(id,fn){const b=document.getElementById(id);if(b)b.addEventListener("click",fn);return b;}
bind("zin",()=>zoomAt(1.4,innerWidth/2,innerHeight/2));
bind("zout",()=>zoomAt(1/1.4,innerWidth/2,innerHeight/2));
bind("zfit",fit);
const b3=bind("b3d",()=>{const on=tilt===1;set3D(on);b3.classList.toggle("on",on);});
const bD=bind("bdestr",()=>{const on=gDestr.getAttribute("display")==="none";setCamada("destruicao",on);bD.classList.toggle("on",on);});
const bR=bind("bruas",()=>{const on=gText.getAttribute("display")==="none";setCamada("ruas",on);bR.classList.toggle("on",on);});
// busca
const busca=document.getElementById("busca"),res=document.getElementById("resultados");
function norm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");}
if(busca){busca.addEventListener("input",()=>{const q=norm(busca.value.trim());if(!q){res.hidden=true;return;}
    const hits=locais.filter(l=>norm(l.n).includes(q)||norm(l.cat).includes(q)).slice(0,12);
    res.innerHTML=hits.length?hits.map(l=>'<button data-id="'+esc(l.id)+'"><span>'+esc(l.e||"•")+'</span>'+esc(l.n)+(l.oculto?' <i>(oculto)</i>':"")+'</button>').join(""):'<div class="vazio">Nada encontrado</div>';res.hidden=false;});
  res.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;focar(b.dataset.id);res.hidden=true;busca.value="";});
  busca.addEventListener("keydown",e=>{if(e.key==="Enter"){const b=res.querySelector("button");if(b)b.click();}if(e.key==="Escape"){res.hidden=true;busca.blur();}});}
// legenda
function legenda(extra){const lg=document.getElementById("legend");if(!lg)return;const cats=new Map();for(const l of locais)if(l.cat&&!cats.has(l.cat))cats.set(l.cat,l.c);
  lg.innerHTML='<h4>Legenda</h4>'+[...cats].map(([n,c])=>'<div><span class="dot" style="background:'+esc(c)+'"></span>'+esc(n)+'</div>').join("")+(extra||"")+
  '<div><span class="sw" style="background:#433863"></span>Avenida</div><div><span class="sw" style="background:#4e2c3c"></span>Rodovia</div><div><span class="sw" style="background:#13254a"></span>Rio / mar</div>'+
  '<div><span class="sw" style="background:#5a5058;height:8px"></span>Escombros</div><div><span class="sw" style="background:#141010;border:2px solid #3a1a10"></span>Carro abandonado</div>'+
  '<div><span class="sw" style="background:repeating-linear-gradient(90deg,#c0502a 0 4px,#e8d8c0 4px 8px)"></span>Rua bloqueada</div><div><span class="sw" style="background:#141016;border-radius:50%;width:12px;height:12px;border:2px solid #4a4048"></span>Cratera</div>'+
  '<div><span class="sw" style="background:#ffe0a0;border-radius:50%;width:8px;height:8px;box-shadow:0 0 6px #ffd38a"></span>Luz acesa</div>';}
const lgBtn=bind("blegenda",()=>{const lg=document.getElementById("legend");lg.hidden=!lg.hidden;lgBtn.classList.toggle("on",!lg.hidden);});

window.Mapa={W,H,setLocais(a,extra){setLocais(a);legenda(extra);},focar,selecionar,fit,toWorld,set3D,setCamada,
  aoClicarLocal(fn){onLocal=fn;},aoClicarMapa(fn){onMapa=fn;},locais(){return locais;},
  camera(){return {k,tx,ty,tilt};},setCamera(c){k=c.k;tx=c.tx;ty=c.ty;apply();},esc};
fit();
})();
