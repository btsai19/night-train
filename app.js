/* 末班車，回林口：捲動驅動的 3D 夜景。原生 WebGL2，沒有外部程式庫。 */
(() => {
'use strict';

/* ───────── 內容：要改站名、文案，改這裡就好 ───────── */
const RED = '#e3002c', BLUE = '#2a7de1', HOME = '#ffc46b', BAN = '#0070bd'; // 板南線
const PLATES = [ // [開始的 t, 代碼, 中文, 英文, 顏色]
  [0,    'BL18','市政府',       'Taipei City Hall', BAN],
  [1.4,  'R03', '台北101/世貿', 'Taipei 101/World Trade Center', RED],
  [3.75, 'BL17','國父紀念館',   'Sun Yat-Sen Memorial Hall', BAN],
  [4.45, 'R08', '中正紀念堂',   'Chiang Kai-Shek Memorial Hall', RED],
  [5.25, 'A1',  '台北車站',     'Taipei Main Station', BLUE],
  [8.0,  'A2',  '三重',         'Sanchong', BLUE],
  [8.35, 'A3',  '新北產業園區', 'New Taipei Industrial Park', BLUE],
  [8.55, 'A4',  '新莊副都心',   'Xinzhuang Fuduxin', BLUE],
  [8.72, 'A5',  '泰山',         'Taishan', BLUE],
  [8.87, 'A6',  '泰山貴和',     'Taishan Guihe', BLUE],
  [9.02, 'A7',  '體育大學',     'National Taiwan Sport University', BLUE],
  [9.17, 'A8',  '長庚醫院',     'Chang Gung Memorial Hospital', BLUE],
  [9.66, 'A9',  '林口',         'Linkou', BLUE],
  [10.75,'家',  '到家',         'Home', HOME],
];
const LINES = [ // 站牌上方的一句話 [開始, 結束, 文字]
  [1.4, 2.35, '點一下 101，幫它換個顏色。'],
  [2.5, 2.93, '點一下路上的車看看。'],
  [2.95,3.6,  '電影散場了，廣場還很熱鬧。',{dusk:'電影快開演了，廣場很熱鬧。',dawn:'太早了，廣場上還沒什麼人。'}],
  [4.5, 5.0,  '穿過牌樓，就快到車站了。'],
  [5.4, 6.65, '往下走，末班車在月台等。',{dusk:'往下走，車在月台等。',dawn:'往下走，首班車在月台等。'}],
  [7.55,8.3,  '過了河，101 就在身後了。'],
  [8.5, 9.05, '一站一站，窗外慢慢暗下來。',{dawn:'一站一站，窗外慢慢亮起來。'}],
  [9.2, 9.62, '上了台地，風會涼一點。'],
  [11.75,12.2,'樓下的店還開著。',{dawn:'樓下很安靜，店都還沒開。'}],
  [12.7,13.4, '中庭的燈還亮著。',{dusk:'中庭的燈剛亮。'}],
  [13.8,14.4, '進門，往左邊搭電梯。'],
];
const STOPS = [ // 路線圖 [t, 名稱]
  [0,'市政府'],[2.05,'101'],[2.75,'信義'],[4.6,'自由廣場'],[6.15,'台北車站'],[8.05,'淡水河'],[9.45,'長庚'],[10.16,'林口'],[10.85,'到家'],[12.85,'中庭'],[14.05,'大廳'],[16.32,'走廊'],[17.3,'頂樓'],
];
const DAYS = [['日','紫',[.62,.2,1]],['一','紅',[1,.09,.1]],['二','橙',[1,.36,.04]],['三','黃',[1,.78,.1]],['四','綠',[.1,1,.35]],['五','藍',[.12,.4,1]],['六','靛',[.3,.22,1]]];
const DAY = DAYS[new Date().getDay()];

/* ───────── 工具 ───────── */
const $ = s => document.querySelector(s);
const clamp = (x,a,b) => Math.min(b, Math.max(a, x));
const S = x => { x = clamp(x,0,1); return x*x*(3-2*x); };
const rad = d => d*Math.PI/180;
let _s = 20261228;
const R = () => { _s |= 0; _s = _s + 0x6D2B79F5 | 0; let t = Math.imul(_s ^ _s>>>15, 1|_s); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; };
const rr = (a,b) => a + (b-a)*R();
const cars = [], chunks = [];
const pick = a => a[R()*a.length|0];
const T_END = 17.3;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 760 || innerHeight < 480;

/* ───────── 地形與軌道（1 單位約等於一層樓，往 -z 是往西） ───────── */
const PL = 44;
const hash = (x,z) => { const s = Math.sin(x*127.1+z*311.7)*43758.5453; return s-Math.floor(s); };
const noise = (x,z) => { const i=Math.floor(x),j=Math.floor(z),f=S(x-i),g=S(z-j); return (hash(i,j)*(1-f)+hash(i+1,j)*f)*(1-g)+(hash(i,j+1)*(1-f)+hash(i+1,j+1)*f)*g; };
function ground(x,z){
  let h = PL*S((-640-z)/130);
  if (z > 200) h += 70*S((z-215)/60)*(.86+.28*noise(x*.03,z*.03));
  h -= 8*S((-338-z)/10)*S((z+460)/10);
  const m = Math.max(S((x-400)/170)*1.25, S((-x-430)/170)*.8);
  if (m > 0) h += m*(50+115*noise(x*.008+3,z*.007)+22*noise(x*.03,z*.03))*(1-S((-230-z)/110)*S((z+580)/110)*.94);
  return h;
}
const trackX = z => 5.9 - 16*S((-470-z)/110) + 50*S((-620-z)/170);
const rail   = z => -13.6 + 22.6*S((-262-z)/83) + 45*S((-600-z)/170);
const shaftY = z => -12*clamp((-112-z)/36,0,1);

/* ───────── 今天的樣子：時間、天氣、節日 ───────── */
const mode={ tod:'auto', wx:'auto', fest:'auto' }, act={ card:0, lift:0, door:0 };
let wxOK=false, liveWx='clear';
const TOD=()=>{ if(mode.tod!=='auto') return mode.tod; const h=new Date().getHours()+new Date().getMinutes()/60; return h>=4.5&&h<8?'dawn':h>=16.5&&h<19?'dusk':'night'; };
const WX=()=>mode.wx==='auto'?liveWx:mode.wx;
const lunar=d=>{ try{ const p=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'}).formatToParts(d),g=k=>p.find(q=>q.type===k).value; return [g('month'),+g('day')]; }catch(e){ return ['0',0]; } };
function todayFest(d=new Date()){ const m=d.getMonth()+1,q=d.getDate(); if(m===12&&q===31||m===1&&q===1) return 'nye'; const [a,b]=lunar(d); if(a==='1'&&b<=15||[1,2].some(k=>lunar(new Date(+d+k*864e5)).join()==='1,1')) return 'cny'; return a==='8'&&b>=14&&b<=16?'moon':'none'; }
const FEST=()=>mode.fest==='auto'?todayFest():mode.fest;
const SKY={ // A 地平線、B 天頂、C 光暈、D 雲、K [太陽方向 +1東 -1西, 光暈範圍, 星星, 雲量]、M 環境光、O [月亮亮度, 大小, 霧, 雨]
  night:{A:[.020,.032,.085],B:[.004,.008,.030],C:[.075,.040,.022],D:[.040,.030,.034],K:[0,11,1,0],M:[1,1,1],O:[1,1,1,0]},
  dusk: {A:[.112,.066,.135],B:[.020,.032,.115],C:[.62,.21,.07],D:[.30,.11,.09],K:[-1,7,.3,.15],M:[1.8,1.5,1.5],O:[.55,1,1,0]},
  dawn: {A:[.140,.150,.235],B:[.035,.070,.180],C:[.66,.31,.13],D:[.34,.19,.15],K:[1,6,.1,.15],M:[2,1.9,2],O:[.3,1,1,0]} };
function skyNow(){ const n=TOD(),w=WX(),s=JSON.parse(JSON.stringify(SKY[n])),b=n==='night'?1:n==='dusk'?2:3.2;
  if(FEST()==='moon'){ s.O[0]=1.3; s.O[1]=2.1; }
  if(w!=='clear'){ const f=w==='fog',g=(f?[.060,.066,.082]:[.030,.036,.052]).map(v=>v*b); s.A=s.A.map((v,i)=>v*.25+g[i]*.75); s.B=s.B.map((v,i)=>v*.3+g[i]*(f?.55:.35)); s.C=s.C.map(v=>v*.35); s.D=g.map(v=>v*.6); s.K[2]=0; s.K[3]=f?.5:1; s.O=[f?.12:0,s.O[1],f?3.1:1.35,f?0:1]; }
  return s; }
let E=null;
function stepSky(dt){ const s=skyNow(); if(!E||RM){ E=s; return; } const k=1-Math.exp(-dt/450); for(const q in s) s[q].forEach((v,i)=>{ E[q][i]+=(v-E[q][i])*k; }); }
const outside=t=>DRV.on?S((-cam.z-296)/14)*(1-(HALTS.some((h,i)=>DRV.nose-h[3]<(i<2?(i?38:54):54)&&DRV.nose-h[3]>-4)?.85:0)):1-S((t-5.35)/.25)*(1-S((t-7.0)/.2))-S((t-13.75)/.25)*(1-S((t-16.95)/.02));
// 煙火：每一發的位置和顏色都由時間算出來，不用記狀態
const FWC=[[1,.45,.18],[1,.78,.32],[.35,.75,1],[1,.28,.45],[.55,1,.5],[.8,.55,1]];
const fwOn=t=>(FEST()==='nye'&&(t<2.45||t>7.4&&t<9.05||t>16.96))||(t>16.96&&stamped()===STAMPS.length);
function shells(t,time){ const out=[]; if(!fwOn(t)) return out; const T=RM?40.9:time,roof=t>16.96,gap=roof?.42:.5; for(let k=Math.floor((T-2.8)/gap);k<=Math.floor((T+.9)/gap);k++){ const a=T-k*gap-hash(k,3)*.3; if(a<-.9||a>2.8) continue; const h=n=>hash(k*1.37,n*7.1+2);
    const near=roof&&k%3!==0; out.push({k,a,o:near?[-100+h(1)*110,98+h(2)*34,-690+h(3)*60]:[18+(h(1)-.5)*(t<1.2?46:70),(roof?125:t<1.2?58:96)+h(2)*36,18+(h(3)-.5)*40],c:FWC[Math.floor(h(4)*6)%6],R:near?20+h(5)*12:roof?46+h(5)*18:19+h(5)*13}); } return out; }

/* ───────── 盒子：整座城市都用這個畫 ───────── */
const FL = 16;
class Boxes { constructor(){ this.a = []; }
  add(x,y,z,w,h,d,o={}){ const c=o.c||[.2,.2,.22];
    this.a.push(x,y,z,o.yaw||0, w,h,d,o.taper===undefined?1:o.taper, c[0],c[1],c[2],o.seed===undefined?R()*100:o.seed, o.style||0,o.lit||0,o.em||0,o.pitch||0); } }
const W = new Boxes();
const glow = [];  // 光點 x,y,z,size, r,g,b,type, phase,speed,len,axis
const G = (x,y,z,s,c,type=0,ph=0,sp=0,len=1,ax=0) => glow.push(x,y,z,s,c[0],c[1],c[2],type,ph,sp,len,ax);
const quads = []; // 貼圖面 x,y,z,u,v,kind
const AMBER=[1,.6,.25], WARM=[1,.76,.45], WHITE=[.95,.97,1], REDL=[1,.08,.05];

const LM=[ // 地標佔地 [x0,x1,z0,z1]：一般大樓、路燈、路樹都讓開
  [-31,31,-104,104],[42,66,40,68],
  [40,112,-790,-738],[-10,31,-837,-782],[-90,-34,-822,-778],[-100,-42,-868,-826],[40,80,-1004,-960],
];
const inLM=(x,z,m=0)=>LM.some(q=>x>q[0]-m&&x<q[1]+m&&z>q[2]-m&&z<q[3]+m);
const C1 = { x:-34, z:-914 }, HB = { w:13, d:9, h:29 };
function blocked(x,z,w,d){
  const hit=(x0,x1,z0,z1)=>x+w/2>x0&&x-w/2<x1&&z+d/2>z0&&z-d/2<z1;
  if (inLM(x,z,Math.max(w,d)/2)) return true;
  if (hit(-32,32,-224,-100)) return true;                 // 台北車站廣場
  if (hit(-12,17,-348,-220)) return true;                 // 隧道出口
  if (hit(-78,30,-945,-866)) return true;                 // 住宅大樓
  if (hit(-34,14,-870,-770)) return true;                 // 往住宅大樓的鏡頭路線
  if (z < -330 && Math.abs(x-(trackX(z)-2.9)) < 9+w/2) return true;
  return false;
}
function buildCity(){
  const pal=[[.24,.22,.21],[.18,.2,.24],[.3,.27,.23],[.2,.19,.2],[.26,.22,.2],[.15,.18,.23]];
  for (let i=-11;i<=10;i++) for (let j=3;j>=-34;j--){
    const bx=18+36*i, bz=18+36*j;
    const west = bz<-485 && bz>-628, lk = bz<-782, east = bz>-326 && bz<132;
    if (!(west||lk||east)) continue;
    if ((i===0||i===-1) && j<=2 && j>=-3) continue; // 信義區的地標
    const xinyi = east && bz>-62 && Math.abs(bx)<120;
    const main  = east && bz<-90 && bz>-260 && Math.abs(bx)<130;
    const n = lk ? (R()<.55?1:2) : xinyi ? (R()<.4?1:2) : (R()<.35?3:2);
    const cell = 23/n, keep=[W.a.length,glow.length];
    for (let a=0;a<n;a++) for (let b=0;b<n;b++){
      if (R()<(lk?.14:.05)) continue;
      const w=cell*rr(.72,.96), d=cell*rr(.72,.96);
      const edgeX = (a+.5)*cell-11.5, edgeZ=(b+.5)*cell-11.5;
      const x=bx+edgeX, z=bz+edgeZ;
      if (blocked(x,z,w,d)) continue;
      const nz=noise(x*.022+9,z*.022);
      let h = lk ? rr(13,25) : xinyi ? (n===1?rr(24,46):rr(9,30)) : main ? rr(8,24) : 4+nz*13+(R()<.05?rr(8,18):0);
      if (west) h=5+nz*13+(R()<.12?rr(6,12):0);
      if (z<-330 && Math.abs(x-trackX(z))<46) h=Math.min(h,lk?15:rr(5,11));
      if (lk && Math.abs(x+20)<80 && z>-905) h=Math.min(h,rr(10,17));
      if (Math.abs(x)<30 && bz>-100 && bz<120 && !xinyi) h=Math.max(h,8);
      if (bz>95) h=Math.min(h,rr(5,13));
      const gy=ground(x,z);
      const c=pick(pal), lit = lk?rr(.26,.44):xinyi?rr(.3,.6):rr(.2,.46);
      W.add(x,gy-1,z,w,h+1,d,{c,lit,style:lk?4:0});
      const near=Math.abs(x)<75||lk&&Math.abs(x)<120;
      if (near){ // 屋頂水塔、鐵皮加蓋
        W.add(x+rr(-.2,.2)*w,gy+h,z+rr(-.2,.2)*d,w*rr(.25,.5),rr(.8,2),d*rr(.25,.5),{c:c.map(v=>v*.8),style:1});
        if (!lk&&h<18&&R()<.5) W.add(x+rr(-.25,.25)*w,gy+h,z+rr(-.25,.25)*d,w*.35,rr(1,1.6),d*.4,{c:pick([[.1,.25,.2],[.32,.1,.08],[.2,.24,.3]]),style:1});
      }
      if (h>27) G(x,gy+h+2.6,z,1.1,REDL,1,R()*6);
      if (xinyi&&h>22&&R()<.7) W.add(x,gy+h-.1,z,w*1.02,.35,d*1.02,{c:pick([[.4,.7,1],[1,.75,.4],[.9,.95,1]]),style:9,em:1.1});
    }
    if (i===-2&&(j===1||j===0)) { W.a.length=keep[0]; glow.length=keep[1]; }
  }
  // 路燈
  for (let i=-4;i<=4;i++) for (let z=126;z>-1010;z-=12){
    const x=36*i; if (z>-352&&z<-326||z<=-326&&z>-490||z<-628&&z>-782) continue;
    if (Math.abs(x)<33&&z<-98&&z>-226||x===0&&z<-215&&z>-350) continue;
    if (z<-864&&z>-946&&x<32&&x>-80||z<-700&&inLM(x,z,6)) continue;
    const y=ground(x,z);
    for (const s of [-1,1]){ G(x+s*5,y+4.2,z,1.5,AMBER);
      if (i===0&&z>-100||z<-770&&Math.abs(x)<40) { W.add(x+s*5.6,y,z,.14,4.3,.14,{c:[.2,.2,.22],style:1}); W.add(x+s*5.2,y+4.2,z,1,.12,.2,{c:[1,.75,.45],style:1,em:1.4}); } }
  }
  for (let k=0;k<26;k++){ const out=k%2, ln=k%4>1, x=(out?1:-1)*(ln?3.5:1.35), c={x,ph:k*19.7,sp:out?(ln?-6:-9):(ln?8:11),col:pick([[.95,.68,.05],[.95,.68,.05],[.7,.72,.75],[.1,.1,.12],[.5,.06,.05],[.75,.75,.72]])}; cars.push(c);
    for (const s of [-.42,.42]) for (const e of [-1,1]) G(x+s,.5,10+e*1.62,e*(out?-1:1)>0?.5:.34,e*(out?-1:1)>0?[1,.93,.8]:REDL,2,c.ph,c.sp,250,0); }
}

function build101(){
  const x=18,z=18, g=[.05,.11,.11];
  W.add(x,0,z,25,5,25,{c:[.2,.2,.19],lit:.7,style:0});
  W.add(x,4,z,20.5,20,20.5,{c:g,style:2,taper:.74,lit:.5,seed:3});
  let y=24;
  for (const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]) W.add(x+dx*7.7,22.4,z+dz*7.7,dx?.4:2.2,2.2,dz?.4:2.2,{c:[1,.8,.45],style:1,em:.4});
  for (let i=0;i<8;i++){ W.add(x,y,z,16.4,7.8,16.4,{c:g,style:2,lit:.55,seed:5+i,yaw:0,taper:1}); // 內核
    a101(x,y,z); y+=8; }
  W.add(x,y,z,11,4.5,11,{c:g,style:2,lit:.8,seed:20,taper:.94}); y+=4.5;
  W.add(x,y,z,8,4,8,{c:g,style:2,lit:.8,seed:21,taper:.92}); y+=4;
  W.add(x,y,z,5,4,5,{c:g,style:2,lit:.9,seed:22,taper:.8}); y+=4;
  W.add(x,y,z,1.5,18,1.5,{c:[-1,0,1],style:1,em:1.3,taper:.25}); y+=18;
  G(x,y+.4,z,2.4,REDL,1,0);
  G(x,96,z,20,[-1,0,.10]);
}
function a101(x,y,z){ // 一節竹節：下窄上寬，用倒梯形蓋住內核
  W.a.length-=FL; const g=[.05,.11,.11];
  W.add(x,y,z,13.2,7.7,13.2,{c:g,style:2,lit:.55,seed:y,taper:1.25});
  W.add(x,y+7.7,z,16.9,.3,16.9,{c:[-1,.06,1],style:9,em:1.35});
}

function buildStation(){
  // 地面站體：紅磚色大屋頂
  const z=-186, br=[.42,.17,.11];
  W.add(0,0,z,48,13,30,{c:br,lit:.42,style:4,seed:12});
  W.add(0,13,z,56,1.1,38,{c:[1,.62,.3],style:9,em:.5});
  W.add(0,14,z,57,6.5,39,{c:[.36,.16,.1],style:1,em:.05,taper:.66});
  W.add(0,20.5,z,38.5,1,26.5,{c:[.5,.24,.14],style:1,em:.1});
  for (let i=-3;i<=3;i++) W.add(i*7,0,z+16.4,1.2,13,1.2,{c:[.55,.25,.16],style:1,em:.12});
  sign(0,10.7,z+17.4,18,3.6,ATL.station,0);
  // 新光摩天樓的剪影
  W.add(-50,0,-150,17,58,17,{c:[.34,.2,.2],lit:.42,style:0,seed:44}); W.add(-50,58,-150,13,8,13,{c:[.4,.24,.22],lit:.5,style:0}); W.add(-50,66,-150,12,9,12,{c:[1,.7,.42],style:1,em:.55,taper:.1}); G(-50,77,-150,1.6,REDL,1,2);

  // 入口斜坡
  const p=-Math.atan2(12,36), L=39, I=[.72,.74,.78];
  const sl=(x,dy,w,h,o)=>W.add(x,-6+dy,-130.4,w,h,L,Object.assign({pitch:p,style:5,c:I},o));
  sl(0,-.4,6.6,.4,{c:[.34,.36,.4]}); sl(-3.4,-.3,.3,5.7,{}); sl(3.4,-.3,.3,5.7,{}); sl(0,5.3,7.2,.3,{c:[.6,.62,.66]});
  for (const x of [-1.6,1.6]) sl(x,5.2,.35,.12,{style:1,em:1.5,c:[.95,.97,1]});
  for (const x of [-1.15,0,1.15]) { sl(x,0,.16,1,{c:[.3,.32,.36]}); sl(x,1,.24,.08,{style:1,em:0,c:[.12,.13,.15]}); }
  sign(0,5.6,-111.4,7.4,1.5,ATL.a1,0);
  W.add(0,4.9,-111.7,8,2.4,.3,{c:[.12,.14,.18],style:1});
  for (const x of [-3.9,3.9]) W.add(x,0,-111.7,.4,7,.4,{c:[.3,.32,.36],style:1,em:.2});
  G(0,3,-113,9,[.16,.19,.24]);

  // 月台層
  const z0=-148,z1=-236,zc=(z0+z1)/2,zl=z0-z1;
  W.add(-2.3,-12.5,zc,11.4,.5,zl,{c:[.5,.5,.52],style:5});
  W.add(6,-14.1,zc,5.2,.5,zl,{c:[.1,.1,.11],style:5});
  W.add(-8.2,-12.5,zc,.4,6.6,zl,{c:[.62,.66,.72],style:5});
  W.add(8.7,-14,zc,.4,8,zl,{c:[.22,.25,.3],style:5});
  W.add(.2,-6.4,zc,17.4,.4,zl,{c:[.34,.36,.4],style:5});
  W.add(-5.8,-12.5,z0+.2,4.8,6.5,.4,{c:I,style:5}); W.add(6,-14,z0+.2,5.2,8,.4,{c:I,style:5});
  W.add(-5.6,-12.5,z1-.2,4.6,6.5,.4,{c:I,style:5});
  W.add(2.7,-7.35,z1-.3,12.8,1.4,.7,{c:I,style:5});
  for (const x of [-5.6,-1.2,2]) W.add(x,-6.52,zc,.4,.12,zl,{c:[.93,.97,1],style:1,em:1.5});
  W.add(2.9,-12,zc,.35,.04,zl,{c:[1,.8,.1],style:1,em:.4});
  for (let q=z0-6;q>z1;q-=11) W.add(-4.4,-12,q,1,5.7,1,{c:[.75,.77,.8],style:5});
  for (let q=z0-2;q>z1+1;q-=4.4){ W.add(3.4,-12,q-1.4,.14,1.05,2.8,{c:[.42,.52,.6],style:5}); W.add(3.4,-10.95,q-1.4,.2,.1,2.8,{c:[.2,.5,1],style:1,em:.7}); }
  for (let q=z0-14;q>z1+4;q-=26) { sign(-1.2,-7.55,q,6,1.2,ATL.a1,0); W.add(-1.2,-8.2,q-.15,6.2,1.35,.2,{c:[.05,.07,.12],style:1}); }
  for (let q=z0-20;q>z1;q-=22) W.add(-6.9,-12,q,1,.9,4,{c:[.16,.3,.5],style:5});

  // 閘門：刷卡進站
  for (const x of [-3.2,-1.1,1.1,3.05]) { W.add(x,-12,-157.6,.42,1.35,3,{c:[.75,.77,.8],style:5,seed:1}); W.add(x,-10.65,-157.6,.44,.06,3,{c:[.2,.5,1],style:1,em:.6,seed:1}); W.add(x,-10.6,-156.35,.32,.1,.46,{c:[.05,.07,.12],style:1,seed:1}); W.add(x,-10.5,-156.35,.24,.02,.34,{c:[1,.78,.4],style:1,em:.9,seed:1}); }

  // 隧道與爬升段
  for (let q=z1;q>-312;q-=4){ const m=q-2,y=rail(m),pt=Math.atan2(rail(q-4)-rail(q),4),o={pitch:pt,style:6,c:[.3,.31,.34]};
    W.add(2.7,y-.5,m,12.2,.4,4.5,o); W.add(-3.3,y-.4,m,.4,7,4.5,o); W.add(8.8,y-.4,m,.4,7,4.5,o);
    if (q>-296) W.add(2.7,y+6.5,m,12.4,.4,4.5,o);
    if (y<-1) for (const x of [-3,8.5]) W.add(x,y+4,m,.12,.22,2,{pitch:pt,style:1,c:[1,.86,.62],em:1.6}); }
}

function buildLine(){
  for (let q=-306;q>-1060;q-=8){ const m=q-4,cx=trackX(m)-2.9,y=rail(m),yaw=Math.atan2(trackX(q-8)-trackX(q),8),pt=Math.atan2(rail(q-8)-rail(q),8);
    const o={yaw,pitch:pt,style:1,c:[.2,.21,.24],em:.1};
    W.add(cx,y-1,m,9.6,1,8.6,o);
    for (const s of [-1,1]) { W.add(cx+s*4.7,y-.2,m,.25,1.1,8.6,Object.assign({},o,{c:[.3,.32,.36]})); W.add(cx+s*4.7,y+.9,m,.3,.1,8.6,Object.assign({},o,{c:[.3,.6,1],em:.75})); }
    if ((-q-306)%24===0){ const g=ground(cx,m)-4; W.add(cx,g,m,2.2,y-1-g,2.2,{style:1,c:[.2,.21,.24],em:.06}); W.add(cx,y-2,m,7,1,2.4,{style:1,c:[.2,.21,.24],em:.06}); } }
  // 旁邊的公路橋
  for (const bx of [78,-150]) { W.add(bx,5,-398,10,1,150,{style:1,c:[.2,.2,.22],em:.12});
    for (let z=-328;z>-470;z-=9) { for (const s of [-1,1]) G(bx+s*4.6,9.4,z,2,AMBER); }
    for (let z=-345;z>-455;z-=27) W.add(bx,-8,z,3,13,3,{style:1,c:[.2,.2,.22]});
    for (let k=0;k<12;k++) G(bx+(k%2?2:-2),6.8,-398,1.1,k%2?REDL:[1,.94,.8],2,k*13,k%2?-12:12,140,0); }
  // 河岸燈
  for (let x=-390;x<400;x+=13) { G(x,2.6,-334,1.7,AMBER); G(x,2.6,-470,1.5,WARM); }
  // A9 高架站
  const z=-845,x=trackX(z)-2.9,y=rail(z);
  for (const s of [-1,1]) { W.add(x+s*7.4,y,z,4.6,1,56,{style:1,c:[.5,.52,.56],em:.3}); W.add(x+s*9.6,y+1,z,.3,4,56,{style:4,c:[.5,.55,.6],lit:.9}); }
  W.add(x,y+6.4,z,22,.6,60,{style:1,c:[.55,.6,.68],em:.2}); W.add(x,y+6.2,z,21,.15,58,{style:1,c:[.95,.97,1],em:1});
  for (let q=-820;q>-875;q-=10) for (const s of [-1,1]) W.add(x+s*6,y,q,.5,6.4,.5,{style:1,c:[.6,.63,.7],em:.3});
  sign(x,y+7.9,z+30.4,14,2.8,ATL.a9,0); W.add(x,y+6.9,z+30,14.4,3,.4,{c:[.05,.08,.14],style:1});
}

const OR=[.62,.150,.026], GREY=[.56,.55,.53], BRZ=[.10,.075,.055];
// 斜的橫桿：立面（xy 面）和側面（zy 面）各一種
function bar(x0,y0,x1,y1,z,th,dp,o){ const a=Math.atan2(y1-y0,x1-x0),L=Math.hypot(x1-x0,y1-y0); W.add((x0+x1)/2+th/2*Math.sin(a),(y0+y1)/2-th/2*Math.cos(a),z,dp,th,L,Object.assign({yaw:Math.PI/2,pitch:a},o)); }
function barZ(z0,y0,z1,y1,x,th,dp,o){ const a=-Math.atan2(y1-y0,z1-z0),L=Math.hypot(z1-z0,y1-y0); W.add(x,(y0+y1)/2-th/2*Math.cos(a),(z0+z1)/2-th/2*Math.sin(a),dp,th,L,Object.assign({pitch:a},o)); }
const dm = new Boxes(); // 圓的東西：灌木、石頭
const GREENS=[[.10,.17,.05],[.07,.13,.05],[.15,.21,.05],[.20,.24,.06],[.06,.11,.06]];
function island(cx,cz,rx,rz,n){
  const y=PL+.1; dm.add(cx,y-.25,cz,rx*2,.75,rz*2,{c:[.08,.14,.05],style:17});
  for (let i=0;i<n;i++){ const a=R()*6.28,q=Math.sqrt(R())*.86,s=rr(.8,2.1); dm.add(cx+Math.cos(a)*q*rx,y-s*.12,cz+Math.sin(a)*q*rz,s*rr(1,1.5),s*rr(.55,.85),s*rr(.9,1.3),{c:pick(GREENS),style:17,yaw:R()*3}); }
  for (let i=0;i<n/5;i++){ const a=R()*6.28,s=rr(.5,1.1); dm.add(cx+Math.cos(a)*rx*.8,y-.1,cz+Math.sin(a)*rz*.8,s*1.4,s*.7,s,{c:[.17,.145,.125],style:7,yaw:R()*3}); }
}
function lattice(cx,cz,w,d,h){ // 頂樓的樹枝狀框架，四面都有
  const g=PL,o={c:OR,style:11,em:.3},H=3.2;
  for (const f of [0,1,2,3]){ const side=f>1,span=side?d+.6:w+.6,s=f%2?-1:1,n=Math.round(span/.8),st=span/n;
    const v=(u,a,b,t=.13)=>side?W.add(cx+s*(w/2+.3),g+h+a,cz+u,.2,b-a,t,o):W.add(cx+u,g+h+a,cz+s*(d/2+.3),t,b-a,.2,o);
    const k=(u0,a,u1,b)=>side?barZ(cz+u0,g+h+a,cz+u1,g+h+b,cx+s*(w/2+.3),.12,.2,o):bar(cx+u0,g+h+a,cx+u1,g+h+b,cz+s*(d/2+.3),.12,.2,o);
    const beam=(y,t)=>side?W.add(cx+s*(w/2+.3),g+h+y,cz,.32,t,span,o):W.add(cx,g+h+y,cz+s*(d/2+.3),span,t,.32,o);
    beam(H,.24); beam(-.05,.2);
    for (let i=0;i<=n;i++){ const u=-span/2+i*st,m=i%4; if (i===0||i===n) { v(u,0,H,.34); continue; }
      if (m===0){ v(u,0,H); k(u,.7,u+st,1.6); if(i>1) k(u,1.2,u-st,2.1); }
      if (m===1){ v(u,1.6,H); if(i<n-1) k(u,2.1,u+st,2.95); }
      if (m===2){ v(u,0,2.2); k(u,1.5,u+st,.6); }
      if (m===3){ v(u,0,H); if(i<n-1) k(u,2.4,u+st,1.4); } }
  }
}
function buildHome(){
  const g=PL,{x:cx,z:cz}=C1,w=HB.w,d=HB.d,h=HB.h, gy={c:GREY,style:7}, or={c:OR,style:11,em:.16};
  // 主棟
  W.add(cx,g+3.6,cz,w,h-3.6,d,{c:[.40,.41,.42],style:10,lit:.3,seed:31});
  for (const s of [1,-1]){ const f=cz+s*d/2, z=f+s*.8;
    for (let k=4;k<h;k++) for (const m of [-1,1]){ const y=g+k;
      W.add(cx+m*2.2,y-.08,f+s*.5,2.1,.14,1,gy); W.add(cx+m*2.2,y,f+s*.98,2.1,.4,.08,gy);
      const st=(k+(m>0?1:0))%2; W.add(cx+m*(st?3.75:4.2),y-.08,f+s*.3,st?1.1:1.6,.34,.6,gy); }
    for (const m of [-1,1]){ W.add(cx+m*5.25,g+3.6,f+s*.18,.5,h-3.6,.36,gy); W.add(cx+m*3.2,g+3.6,f+s*.12,.14,h-3.6,.24,gy);
      W.add(cx+m*(w/2-.02),g,f+s*.12,.4,h,.5,or);
      for (const [u,y] of [[1.35,13],[2.7,20.5],[3.8,24.2],[4.7,26.4]]){ const x=cx+m*u; W.add(x,g+y,f+s*1.14,.11,h-y,.12,or); bar(x,g+y,x+m*.45,g+y-.6,f+s*1.14,.11,.12,or); W.add(x+m*.45,g+y-2,f+s*1.14,.11,1.42,.12,or); } }
    W.add(cx,g+3.6,f+s*.08,2.2,h-3.6,.16,{c:[.06,.06,.065],style:7});
    for (const u of [-.92,-.55,-.18,.18,.55,.92]) W.add(cx+u,g+3.7,z,.1,h-3.7,.16,or);
    for (let y=6;y<h-2;y+=4.6){ // 中柱上的枝枒
      for (const m of [-1,1]){ bar(cx+m*.92,g+y,cx+m*.18,g+y+.75,z+s*.08,.13,.16,or); bar(cx+m*.55,g+y+1.5,cx-m*.18,g+y+.8,z+s*.08,.13,.16,or); }
      const m=Math.round(y/4.6)%2?1:-1; W.add(cx+m*1.75,g+y+2,z+s*.35,1.7,.1,.12,or); W.add(cx+m*2.6,g+y+2,z+s*.35,.1,1.5,.12,or); }
  }
  for (const s of [1,-1]){ const f=cx+s*w/2;
    for (let k=4;k<h;k++) for (const m of [-1,1]){ const y=g+k; W.add(f+s*.45,y-.08,cz+m*2.35,.9,.14,3.1,gy); W.add(f+s*.88,y,cz+m*2.35,.08,.42,3.1,gy); }
    W.add(f+s*.3,g+3.6,cz,.6,h-3.6,1.1,gy);
    for (const m of [-1,1]){ W.add(f+s*.66,g+3.6,cz+m*.62,.14,h-3.6,.12,or); W.add(f+s*.14,g,cz+m*(d/2-.02),.5,h,.4,or); } }
  lattice(cx,cz,w,d,h);
  for (const s of [-1,1]) for (let i=0;i<5;i++) G(cx-5+i*2.5,g+h+.4,cz+s*(d/2-.3),.5,[.9,.5,.18]);
  G(cx-3,g+h+4,cz-1,1.1,REDL,1,1);
  // 旁邊的大樓和車道
  { const bx=9,bz=-921,bd=9,bw=21,bh=13.2,st={c:[.33,.31,.29],style:18},tl={c:[.50,.485,.46],style:18},bk={c:[.03,.03,.033],style:7},or2={c:OR,style:11,em:.26},wm=e=>({c:WARM,style:1,em:e});
    W.add(bx,g+3.3,bz,bd,bh-3.3,bw,{c:[.36,.35,.33],style:10,lit:.42,seed:33}); W.add(bx,g,bz+3.1,bd-1.6,3.3,bw-6.4,bk); W.add(bx,g,-910.75,bd,3.3,.5,st); for (const x of [6.4,9,11.6]) { W.add(x,g+.5,-910.46,1.5,2,.06,{c:[1,.8,.52],style:1,em:.22}); W.add(x,g+.5,-910.42,.06,2,.06,bk); }
    for (const s of [1,-1]){ const X=p=>bx+s*(bd/2+p),Z=u=>bz-s*u;                      // u：站在這一面看，由左到右；p：往外凸
      const B=(u,y,p,w,h,d,o)=>W.add(X(p),g+y,Z(u),d,h,w,o), L=(u0,y0,u1,y1,p,th,o)=>barZ(Z(u0),g+y0,Z(u1),g+y1,X(p),th,.13,o);
      const Q=(u,y,p,w,h,r)=>quad(X(p),g+y,Z(u),w,h,r,.3,0,-s);
      for (let k=0;k<10;k++){ const y=3.4+k, hi=k%2;
        B(-7.2,y-.1,.22,6,.14,.44,tl); B(-7.2,y,.42,6,.34,.1,tl);                         // 左翼：長條窗
        B(-2.1,y-.08,.6,3.3,.14,1.2,tl); B(-2.1,y,1.18,3.3,hi?.44:.38,.1,tl); B(-2.1,y+(hi?.44:.38),1.18,3.3,.12,.04,{c:[.3,.38,.44],style:7});
        B(1.6,y-.08,.45,3.3,.14,.9,tl); B(1.6,y,.9,3.3,hi?.38:.44,.1,tl);
        B(5.4,y-.1,.12,3.9,.36,.24,tl); B(3.45,y,.3,.14,1,.6,tl); B(-3.9,y,.3,.12,1,.6,tl); }
      B(8.9,3.3,.4,3.2,bh-2.9,.8,tl); B(-.25,3.3,.16,.34,bh-3.3,.3,bk);
      // 一條橘線往上，到頂散成樹枝
      const e={c:OR,style:11,em:.42};
      B(-2.6,3.3,1.34,.13,bh-4.6,.13,or2); L(-2.6,bh-1.35,-1.2,bh+.1,1.34,.14,e); B(-1.2,bh+.1,1.34,.13,1.3,.13,e);
      for (const [a,b] of [[-.1,.6],[.75,1.1]]){ L(-1.2,bh+a,-1.2+b,bh+a+.55,1.34,.12,e); B(-1.2+b,bh+a+.5,1.34,.12,1.9-a-.5,.12,e); L(-1.2,bh+a+.25,-1.2-b,bh+a+.8,1.34,.12,e); B(-1.2-b,bh+a+.75,1.34,.12,1.9-a-.75,.12,e); }
      L(.6,bh+1,3.4,bh+1.7,1.34,.12,e); L(1.7,bh+1.3,2.6,bh+.7,1.34,.1,e); L(-2.3,bh+1.3,-4.6,bh+1.8,1.34,.12,e); L(-3.4,bh+1.55,-4.2,bh+1,1.34,.1,e);
      B(0,bh+1.9,.9,bw,.22,.5,or2); for (const u of [-10.3,-5.2,5,10.3]) B(u,bh-.2,.7,.2,2.1,.3,or2); B(0,bh,.05,bw,.35,.3,tl);
      G(X(1.7),g+bh+.7,Z(-1.2),2.2,[.24,.10,.025]);
      if (s>0){ // 正面
        const us=[-10.2,-7.35,-4.5,-1.65,1.2,4.35];
        for (const u of us) { B(u,0,.1,.62,3.3,1.2,st); if(u<4) { B(u,1.3,.78,.09,.62,.12,wm(1)); G(X(1),g+1.6,Z(u),.9,[.55,.34,.15]); } }
        B(-3,3.12,.9,15.4,.2,1.9,Object.assign({},or2,{em:.36})); B(-3,2.98,.35,14.8,.14,1.3,bk);
        for (let i=0;i<5;i++){ const u=(us[i]+us[i+1])/2,w=2.25,q=-.35,wc=[[1,.72,.42],[.95,.9,.8],[1,.8,.55],[1,.86,.66],[.9,.95,1]][i];
          B(u,.12,-.72,w,1.6,.08,{c:wc,style:1,em:[.5,.62,.3,.44,.62][i]}); for (let j=0;j<5;j++) B(u-.9+j*.42,.12,-.6,rr(.1,.3),rr(.3,1.1),.1,{c:pick([[.12,.08,.05],[.2,.13,.08],[.08,.1,.1]]),style:1,em:.1});
          for (const v of [-1.1,-.36,.38,1.1]) B(u+v,.06,q,.06,1.7,.1,bk); B(u,1.72,q+.1,w,.2,.24,bk); B(u,0,q,w,.12,.2,st);
          const lv=i%2?-1:1; B(u+lv*.6,1.95,q,1.05,1.05,.12,bk); for (let j=0;j<8;j++) B(u+lv*.6,2+j*.13,q+.1,1.05,.035,.08,{c:[.10,.10,.11],style:7});
          B(u-lv*.55,1.95,q-.1,1.1,1.05,.08,{c:wc,style:1,em:i===1?.3:.07}); B(u-lv*.55,1.95,q,.05,1.05,.08,bk); }
        Q(2.2,2.45,.12,1.5,.5,ATL.shop); Q(-8.8,2.45,.12,2,.42,ATL.home);
        W.add(X(1.5),g,Z(4.0),.3,1.75,.3,bk); for (const v of [-.17,.17]) W.add(X(1.66),g+.1,Z(4.0+v),.03,1.6,.04,{c:[.3,1,.55],style:1,em:.8}); // 綠光立牌
        // 車道口：天花往右下折的橘色格柵，花崗石牆，兩條斜光
        B(9.9,0,.35,1.6,3.3,1.5,st); L(8.3,3.12,10.6,1.72,1.02,.24,Object.assign({},or2,{em:.5})); B(6.5,2.98,1.02,3.8,.22,.16,Object.assign({},or2,{em:.5}));
        for (const [a,b] of [[9.0,2.75],[9.55,2.42]]) L(a,b-.1,a+.75,b+.52,1.14,.07,{c:WHITE,style:1,em:.8});
        G(X(-1),g+2.3,Z(7),2.6,[.42,.24,.09]);
      } else { // 背面靠中庭：花崗石牆和植栽，出口只是一個窄開口
        B(3.1,0,.1,14.8,3.3,.6,st); B(-10.2,0,.1,.8,3.3,.6,st); B(-7,2.75,.1,5.8,.55,.6,st);
        for (let u=-3;u<10;u+=2.6) { B(u,0,.5,.34,3,.34,tl); B(u+1.3,.5,.44,1.2,1.7,.05,{c:[1,.78,.5],style:1,em:.16}); }
        B(3,3.02,.8,15.6,.16,1.2,tl); }
    }
    // 車道裡面：z 是寬，x 是深
    const zl=-925.7,zr=-931.4,zc=(zl+zr)/2; W.add(bx,g,zl,bd+.6,3.3,.3,st); W.add(bx,g,zr,bd+.6,3.3,.3,st); W.add(bx,g+3.1,zc,bd,.1,5.8,bk);
    for (let x=bx-bd/2+.2;x<=bx+bd/2+.9;x+=.3){ W.add(x,g+2.86,zl-1.75,.12,.15,3.4,Object.assign({},or2,{em:.4})); barZ(zl-3.4,g+2.95,zr+.2,g+1.75,x,.14,.12,Object.assign({},or2,{em:.4})); }
    for (const z of [zl-.35,zl-3.3]) W.add(bx,g+2.78,z,bd,.05,.06,wm(1.3)); W.add(bx-1.2,g,zr+.5,2.6,1.5,.7,st); for (let k=0;k<7;k++) W.add(bx+.6+k*.34,g,zr+.55,.34,.25+k*.24,.8,{c:[.24,.23,.22],style:7});
    W.add(bx+2.6,g+2.42,zc+.7,.1,.09,3.4,{c:[.35,1,.5],style:1,em:.9}); W.add(bx+2.4,g+.72,zc+1.2,.07,.08,2.8,{c:[1,.35,.2],style:1,em:.5}); W.add(bx+2.4,g,zl-.6,.3,1,.3,{c:[.75,.35,.05],style:7});
    for (const z of [-913.4,-920.6]) { tree2(18.2,g,z,4,5.4,ATL.big); for (let k=0;k<9;k++) dm.add(18.2+rr(-.5,.5),g+.02,z+rr(-1.3,1.3),rr(.5,.8),rr(.35,.6),rr(.6,1),{c:pick(GREENS),style:17,yaw:R()*3}); W.add(18.2,g+.05,z,1.5,.12,3.2,{c:[.2,.19,.18],style:7}); }
    for (const z of [-938,-904]) tree(20.5,g,z,rr(4,5)); for (const z of [-915,-921,-926]) tree(bx,g+bh,z,2.2); }

  // 停車場入口：緊貼會館右邊，黑盒子壓在上面，白色門框、綠燈、柵欄
  { const x=-4.2,z=-901.6,bk={c:[.028,.028,.032],style:7},cn={c:[.50,.48,.45],style:18};
    W.add(x,g+2.7,-904.9,6.5,1.7,7.4,bk); for (let u=-3.1;u<3.2;u+=.2) W.add(x+u,g+2.75,-901.15,.05,1.6,.08,{c:[.12,.12,.13],style:7}); W.add(x,g+4.4,-904.9,6.5,.5,7.2,{c:[.2,.26,.3],style:7});
    W.add(x,g,-908.3,6.4,2.7,.3,bk); W.add(x+3.2,g,-905,.2,2.7,7,cn); W.add(x,g+.02,-904.8,6.2,.05,7,{c:[.12,.12,.13],style:7}); W.add(x,g+2.6,-904,5.6,.06,.16,{c:WHITE,style:1,em:1.2}); W.add(x,g+2.6,-906.6,5.6,.06,.16,{c:WHITE,style:1,em:.9});
    W.add(x+1.2,g+2.35,-900.3,5,.55,1,cn); W.add(x+3.4,g,-900.3,.75,2.35,1,cn);
    W.add(x-.5,g+1.95,z,4.8,.13,.1,{c:WHITE,style:1,em:.5}); W.add(x-.5,g+1.9,z+.06,4.8,.04,.05,{c:[.3,1,.5],style:1,em:1.3});
    W.add(x+.2,g+.72,z+.5,4.2,.08,.07,{c:[1,.45,.25],style:1,em:.5}); W.add(x+2.5,g,z+.5,.32,1,.32,{c:[.8,.38,.06],style:7});
    W.add(-8.1,g,-897.6,.26,1.9,.3,bk); for (const v of [-.14,.14]) W.add(-8.1+v,g+.1,-897.44,.04,1.75,.03,{c:[.35,1,.55],style:1,em:.9}); quad(-4.4,g+3.55,-901.05,3.4,.72,ATL.park,.3);
    G(x,g+1.8,-903,3,[.22,.23,.24]);
    W.add(1.9,g,-906.5,4.4,2.8,7,cn); W.add(1.9,g+2.8,-906.5,4.6,.2,7.2,{c:[.08,.12,.05],style:7}); for (let k=0;k<14;k++) dm.add(rr(0,3.8),g+2.8,rr(-909,-903.6),rr(.7,1.2),rr(.5,.9),rr(.7,1.1),{c:pick(GREENS),style:17,yaw:R()*3});
    for (let k=0;k<12;k++) dm.add(rr(.3,4),g+.02,rr(-902.6,-901.8),rr(.6,1),rr(.4,.7),rr(.6,.9),{c:pick(GREENS),style:17,yaw:R()*3}); }

  // 會館：橘色直柵包住的玻璃盒
  { const ax=-12,az=-905,aw=9,ad=7,ah=6.8,f=az+ad/2,o={c:OR,style:11,em:.2};
    W.add(ax,g,az,aw-.9,4.3,ad-.9,{c:[.07,.07,.075],style:10,lit:.62,seed:41}); W.add(ax,g+4.3,az,aw-.5,.2,ad-.5,{c:[.12,.12,.12],style:7});
    const hs=[ah,ah,4.6,ah,2.2,ah,ah,4.6]; let i=0;
    for (let u=-aw/2;u<=aw/2+.01;u+=.5625){ const H=hs[i++%8]; W.add(ax+u,g,f,.13,H,.34,o); if(H<ah) W.add(ax+u,g+5.7,f,.13,ah-5.7,.34,o); W.add(ax+u,g,az-ad/2,.13,ah,.34,o); }
    for (let u=-ad/2;u<=ad/2+.01;u+=.4375) for (const s of [-1,1]) W.add(ax+s*aw/2,g,az+u,.34,ah,.12,o);
    for (const y of [2.1,4.35,5.6,ah]) { for (const s of [-1,1]) W.add(ax,g+y,az+s*ad/2,aw,.16,.26,o); for (const s of [-1,1]) W.add(ax+s*aw/2,g+y,az,.26,.16,ad,o); }
    for (let u=-3;u<=3;u+=1.5) W.add(ax,g+ah,az+u,aw,.14,.14,o);
    for (let k=0;k<16;k++) dm.add(ax+rr(-3.8,3.8),g+4.4,f-rr(.5,1.1),rr(.6,1.1),rr(.4,.8),rr(.5,.9),{c:pick(GREENS),style:17});
    for (let k=0;k<5;k++) G(ax-4+k*2,g+.5,f+.7,1.3,[.75,.40,.14]);
  }

  // 中庭
  W.add(-17.5,g-.9,-906,97,1,72,{style:13,c:[.5,.49,.47]});
  island(-17.6,-893.6,3.9,2.6,30); island(-29.5,-886.5,4.2,2.4,22); island(-43.5,-893,4.4,3.6,26); island(-25,-911,1.9,5.2,28); island(-45,-908,2.2,8,20);
  tree2(-18.2,g,-893.8,9.2,13.4,ATL.big); for (const [x,z,s] of [[-25.2,-908,8.5],[-24.6,-912,9.5],[-25.4,-915,8]]) tree2(x,g,z,s*.36,s,ATL.fir);
  { const hedge=(x,z,w,d,h=.55)=>{ const n=Math.ceil(w*d*1.6); for(let k=0;k<n;k++) dm.add(x+rr(-w/2,w/2),g+.02,z+rr(-d/2,d/2),rr(.7,1.1),h*rr(.85,1.1),rr(.7,1.1),{c:pick(GREENS),style:17,yaw:R()*3}); };
    hedge(-22.5,-921,1,9); hedge(-3,-934.4,16,1.2,.8); hedge(-16.5,-912.4,6,.9); hedge(1.6,-918,1,9,.7); for (const [x,z] of [[-22.5,-916],[-22.5,-926],[-19.4,-912.4]]) dm.add(x,g+.3,z,1.3,1.25,1.3,{c:GREENS[1],style:17});
    W.add(-20,g,-938.5,34,.5,6,{c:[.42,.40,.36],style:18}); W.add(-20,g+.5,-938.5,33,3.3,5.4,{c:[1,.82,.56],style:9,em:.20}); W.add(-20,g+3.8,-938.5,35,.35,7,{c:[.5,.5,.48],style:7}); for (let x=-36;x<-3;x+=1.1) W.add(x,g+.5,-935.7,.12,3.3,.16,{c:[.16,.17,.17],style:7}); W.add(-20,g+2.4,-935.68,33,.12,.16,{c:[.16,.17,.17],style:7});
    for (const x of [-34,-27.5,-19,-6]) tree2(x,g,-933.8,3.4,rr(5,6.5),ATL.big); for (const x of [-30,-23,-10]) { W.add(x,g,-931.8,2.6,.45,.7,{c:[.2,.2,.2],style:7}); G(x,g+.2,-931.2,1.8,[.5,.32,.13]); } }
  tree(-30,g,-886.6,4.4); tree(-43,g,-893,6);  island(-8,-914.5,4.6,1.7,22); island(-14,-931,6,3.4,26); tree2(-14.5,g,-931.5,7,10,ATL.big); tree2(-6,g,-914.6,2.6,7,ATL.fir); tree2(-9.4,g,-914.4,2.8,8,ATL.fir);
  for (const [x,z] of [[-16.4,-891],[-20.6,-892.6],[-14.6,-895],[-28,-884.4],[-31.6,-888],[-24.5,-906.4],[-23.2,-910],[-23.4,-915],[-17,-918],[-9,-912],[-1,-918],[-41,-891]]) { W.add(x,g,z,.12,.5,.12,{c:[.05,.05,.05],style:1}); W.add(x,g+.5,z,.16,.08,.16,{c:WARM,style:1,em:1.5}); G(x,g+.55,z,1.5,[.85,.5,.2]); }
  for (let i=0;i<34;i++){ const s=i%2?1:-1,x=-13+s*rr(9,40); if(x<-26||x>42) tree(x,g,-rr(872,879),rr(3.5,6)); }
  for (let i=0;i<22;i++) tree(rr(-62,-50),g,-rr(884,938),rr(4,7));
  for (let i=0;i<70;i++){ const x=rr(-74,32),z=-rr(778,868),qx=((x+18)%36+36)%36-18,qz=((z+18)%36+36)%36-18; if (Math.abs(qx)<7.5||Math.abs(qz)<7.5||Math.abs(x+10)<9||Math.abs(qx-qz*.6)<2.5||Math.abs(x-trackX(z)+2.9)<9||inLM(x,z,2)||x>-34&&x<14&&z<-846) continue; tree(x,g,z,rr(3.4,6)); }
  buildLobby();
}
// 電梯廳
const UP=58.3, RISE=2.5, LIFT={x:-34.4,x2:-32.9,z:-917.72}, liftY=t=>clamp(curve(CAM,t,2)-.85,PL+.27,UP+.02), liftZ=t=>LIFT.z+RISE*clamp((liftY(t)-PL-1)/(UP-PL-2),0,1),
  liftOpen=t=>Math.max(S((t-14.9)/.15)*(1-S((t-15.28)/.09))+S((t-15.78)/.1),t<15.28?S(act.lift):0), doorOpen=t=>Math.max(S((t-16.64)/.17),S(act.door));
const CM={ bz:{c:BRZ,style:14}, stone:{c:[.66,.58,.46],style:14}, mar:{c:[.2,.2,.2],style:15}, wh:{c:[.84,.82,.77],style:14}, wood:{c:[.24,.13,.065],style:19}, dark:{c:[.15,.08,.042],style:19}, blk:{c:[.02,.02,.02],style:1}, gold:{c:[.30,.215,.10],style:14}, glow:e=>({c:[1,.66,.30],style:1,em:e}), lamp:e=>({c:[1,.9,.7],style:1,em:e}) };
const slabAt=y=>(x0,x1,z0,z1,h,o,b=0)=>W.add((x0+x1)/2,y+b,(z0+z1)/2,x1-x0,h,z0-z1,o);   // z0 靠大門，z1 靠裡面
function spots(y,H,a){ for (const [x,z] of a) { W.add(x,y+H-.02,z,.3,.03,.14,CM.blk); for (const s of [-.07,.07]) W.add(x+s,y+H-.035,z,.08,.02,.08,CM.lamp(2.4)); } }
function liftHall(y,dz,H){
  const {bz,stone,mar,wh,blk,gold,glow}=CM, b0=slabAt(y), box=(x0,x1,z0,z1,h,o,b)=>b0(x0,x1,z0+dz,z1+dz,h,o,b), z=dz;
  box(-35.7,-31.85,-915.86,-917.24,.08,wh,H); box(-35.6,-31.95,-915.95,-915.98,.035,glow(1.5),H-.05); spots(y,H,[[-34.9,-916.5+z],[-33.65,-916.5+z],[-32.4,-916.5+z]]);
  box(-35.62,-31.85,-915.86,-915.93,H,stone); for (let x=-34.7;x<-32;x+=.95) box(x-.008,x+.008,-915.93,-915.935,H,gold); box(-31.95,-31.85,-915.9,-917.2,H,stone); W.add(-32.02,y+.5,-916.5+z,.03,.95,.6,bz); W.add(-32.04,y+.53,-916.5+z,.02,.89,.54,{c:[.34,.27,.17],style:20});
  const L=[LIFT.x,LIFT.x2],w=.37; let q=-35.62; for (const x of L) { box(q,x-w,-917.15,-917.24,H,mar); q=x+w; box(x-w,x+w,-917.15,-917.24,H-1.24,mar,1.24);
    for (const s of [-1,1]) box(x+s*(w+.03)-.035,x+s*(w+.03)+.035,-917.1,-917.24,1.31,gold); box(x-w-.06,x+w+.06,-917.1,-917.24,.07,gold,1.24); box(x-.15,x+.15,-917.1,-917.14,.12,blk,1.4); W.add(x,y+1.43,-917.09+z,.08,.06,.02,{c:[1,.55,.18],style:1,em:1.6,taper:.04}); } box(q,-31.9,-917.15,-917.24,H,mar);
  for (const s of [-1,1]) box(LIFT.x2+s*.18-.178,LIFT.x2+s*.18+.178,-917.19,-917.22,1.24,{c:[.46,.38,.27],style:20});
  // 按鈕：兩部電梯正中間
  const m=(LIFT.x+LIFT.x2)/2; box(m-.095,m+.095,-917.115,-917.15,.42,{c:[.30,.26,.19],style:20},.55); box(m-.075,m+.075,-917.108,-917.115,.38,{c:[.05,.045,.04],style:20},.57);
  for (const b of [.65,.79]) { box(m-.04,m+.04,-917.1,-917.108,.08,{c:[1,.78,.45],style:1,em:b>.7?1.5:.55},b); }
}
function buildCore(){
  const g=PL,y=g+.25,H=1.75,{bz,stone,wh,wood,dark,blk,gold,glow}=CM,st={c:[.33,.31,.29],style:18},box=slabAt(y);
  // 外殼（從中庭看得到的後面）
  W.add(-35.5,g,-919.52,10.3,3.6,.16,st); W.add(-31.12,g,-917.7,1.45,3.6,3.55,st); W.add(-39.2,g,-919,3,3.6,1,st); for (let x=-39.4;x<-31;x+=2.1) { W.add(x,g+.7,-919.63,1.5,1.9,.05,{c:[1,.80,.52],style:1,em:.16}); W.add(x,g+.7,-919.66,.05,1.9,.05,blk); }
  // 從大廳進去的開口
  box(-37.5,-35.7,-915.75,-915.87,3.1-H,wood,H); box(-37.6,-36.85,-915.75,-918.2,H,stone); box(-36.88,-36.8,-915.7,-915.88,H,bz); box(-36.85,-35.7,-915.68,-915.75,.05,glow(1.3),H-.02);
  box(-32.45,-30.5,-915.84,-915.9,H+.7,{c:[.13,.07,.036],style:19}); box(-31.5,-31.49,-915.8,-915.84,H+.6,blk); box(-31.64,-31.6,-915.78,-915.84,.4,gold,.7); box(-32.45,-30.5,-915.78,-915.84,.06,bz,H+.6);
  box(-35.76,-35.62,-915.85,-916.05,H,stone); box(-35.76,-35.62,-917.02,-918.2,H,stone); box(-35.76,-35.62,-916.05,-917.02,H-1.4,stone,1.4);
  for (const z of [-916.05,-917.02]) box(-35.8,-35.58,z+.03,z-.03,1.42,bz); box(-35.8,-35.58,-916.05,-917.02,.05,bz,1.4);
  box(-36.85,-35.76,-918.1,-918.2,H,wood); box(-36.7,-35.9,-918.07,-918.1,1.36,dark); box(-36.06,-36.02,-918.03,-918.07,.32,gold,.55);
  box(-36.9,-35.7,-915.86,-918.2,.08,wh,H); box(-36.83,-36.79,-915.9,-918.1,.035,glow(1.5),H-.05); spots(y,H,[[-36.25,-916.3],[-36.25,-917.4]]);
  liftHall(y,0,H); W.add(-34,g+HB.h,-917.6,2.6,2.2,1.5,{c:GREY,style:7}); buildFloor();
}
function buildFloor(){ // 樓上的走廊
  const y=UP,H=1.7,{bz,stone,mar,wh,wood,dark,blk,gold,glow}=CM,box=slabAt(y),xw=-37,xe=-35.7,z0=-909.9,z1=-918.1,mz=-914;
  liftHall(y,RISE,H); W.add(-34.6,y-.15,mz,5.9,.15,8.4,{c:[.2,.2,.2],style:15}); box(xw-.05,xe+.05,z0,z1,.08,wh,H);
  box(xe,xe+.08,z0,-913.36,H,stone); box(xe,xe+.08,-914.65,z1,H,stone); for (const z of [-913.36,-914.65]) box(xe-.03,xe+.1,z+.035,z-.035,H,bz);
  const dz0=-911, hw=.37, hh=1.26; box(xw-.08,xw,z0,dz0+hw,H,stone); box(xw-.08,xw,dz0-hw,z1,H,stone); box(xw-.08,xw,dz0+hw,dz0-hw,H-hh,stone,hh);
  box(xw,xe,z0+.08,z0,H,stone); box(xw,xe,z1,z1-.08,H,stone);
  box(xw+.03,xw+.06,z0,z1,.035,glow(1.4),H-.05); for (const s of [0,1]) for (const x of [xw+.004,xe-.004]) box(x-.004,x+.004,s?-914.7:z0,s?z1:-913.3,.07,bz);
  spots(y,H,[[-36.35,-910.7],[-36.35,-912.3],[-36.35,-914],[-36.35,-915.7],[-36.35,-917.3]]);
  // 出電梯廳正對的牆
  box(xw,xw+.03,mz+.66,mz-.66,H,mar); for (const s of [-1,1]) box(xw,xw+.05,mz+s*.68+.02,mz+s*.68-.02,H,bz); box(xw+.03,xw+.3,mz+.5,mz-.5,.05,dark,.5); box(xw+.03,xw+.05,mz+.5,mz-.5,.015,glow(1.1),.48);
  _s=57; dm.add(xw+.17,y+.55,mz+.2,.16,.22,.16,{c:[.06,.055,.05],style:14}); for (let i=0;i<5;i++) { const a=rr(-.22,.22); barZ(mz+.2,y+.72,mz+.2+a,y+1.05+rr(0,.2),xw+.17,.012,.012,{c:[.16,.10,.06],style:14}); dm.add(xw+.17,y+1.03+rr(0,.22),mz+.2+a,.06,.05,.06,{c:[.75,.35,.25],style:14}); }
  // 門：p 牆面位置，n 門面朝哪邊
  const door=(p,n,open)=>{ const [px,pz]=p,ax=n[1],az=n[0],A=(u,b,d,w,h,t,o)=>W.add(px+ax*u+n[0]*d,y+b,pz+az*u+n[1]*d,ax?w:t,h,ax?t:w,o);
    for (const s of [-1,1]) A(s*(hw+.03),0,.02,.075,hh+.05,.1,bz); A(0,hh-.025,.02,hw*2+.13,.095,.1,bz);
    if (!open) { A(0,0,.005,hw*2,hh,.03,dark); for (const u of [-.2,.2]) A(u,.12,.025,.012,hh-.24,.012,gold); A(0,.92,.026,.03,.03,.012,gold); A(.27,.46,.035,.075,.3,.03,blk); A(.27,.68,.052,.04,.05,.006,{c:[.45,.75,1],style:1,em:.8}); A(.23,.52,.07,.15,.025,.025,gold); }
    A(0,.005,.27,.62,.012,.32,{c:[.10,.085,.075],style:14}); };
  door([xw,-912.7],[1,0]); door([xw,dz0],[1,0],true); door([xw,-915.3],[1,0]); door([xw,-917],[1,0]); door([-36.35,z0],[0,-1]); door([-36.35,z1],[0,1]);
  // 門後的玄關
  const wl={c:[.78,.68,.54],style:14}; W.add(-38,y-.06,-910.95,1.9,.075,1.7,{c:[.40,.25,.13],style:19}); box(-39,-37.08,-910.1,-911.8,.08,wh,1.62); box(-39,-37.08,-910.1,-910.18,1.62,wl); box(-39,-37.08,-911.72,-911.8,1.62,wl); box(-39,-38.92,-910.1,-911.8,1.62,wl);
  box(-38.9,-37.5,-911.45,-911.72,.52,wood,.1); box(-38.92,-37.48,-911.43,-911.72,.03,{c:[.7,.64,.54],style:14},.62); box(-38.9,-37.5,-911.45,-911.72,.38,wood,1.2); box(-38.85,-37.55,-911.5,-911.53,.015,glow(1.6),1.185);
  for (const [x,z] of [[-37.75,-911.2],[-37.75,-911.08],[-38.1,-911.22],[-38.1,-911.1]]) W.add(x,y+.015,z,.2,.05,.075,{c:x>-38?[.5,.12,.08]:[.12,.14,.2],style:14});
  W.add(-38.6,y,-910.42,.3,.34,.3,{c:[.55,.5,.44],style:14}); for (let i=0;i<9;i++) dm.add(-38.6+rr(-.12,.12),y+.3+rr(0,.4),-910.42+rr(-.1,.1),.24,.24,.22,{c:[.035,.085,.022],style:14,yaw:i});
  W.add(-38.1,y+1.3,-910.95,.012,.32,.012,blk); W.add(-38.1,y+1.12,-910.95,.22,.18,.22,{c:[1,.80,.50],style:1,em:1.2,taper:.6}); W.add(-38.9,y+.5,-911,.03,.75,.55,bz); W.add(-38.88,y+.53,-911,.02,.69,.49,{c:[1,.72,.40],style:1,em:.5});
}
function dynCore(d,t){ // 會動的部分：客梯門、車廂、家門
  const c=(r,g,b,style=14)=>({c:[r,g,b],style,seed:1}),em=(k,e)=>({c:k,style:1,em:e,seed:1});
  const X=LIFT.x,f=liftY(t),Z=liftZ(t),o=liftOpen(t),leaf=c(.46,.38,.27,20),k=z=>Z+(z-LIFT.z);
  for(const [y,dz,on] of [[PL+.25,0,t<15.6],[UP,RISE,t>15.6]]) if(on) for(const s of [-1,1]) d.add(X+s*(.18+.36*o),y,-917.205+dz,.356,1.24,.03,leaf);
  d.add(X,f-.05,Z,1.12,.05,.94,c(.13,.115,.10,20)); d.add(X,f+1.42,Z,1.12,.05,.94,c(.8,.78,.72)); d.add(X,f+1.395,Z-.02,.7,.03,.46,em([1,.86,.64],1.25));
  d.add(X,f,k(-918.2),1.12,1.42,.05,c(.24,.13,.065,19)); d.add(X,f+.62,k(-918.17),.7,.68,.02,c(.20,.17,.13,20)); d.add(X,f+.5,k(-918.13),.92,.03,.03,c(.55,.42,.2));
  for(const s of [-1,1]) { d.add(X+s*.565,f,Z,.05,1.42,.96,c(.24,.13,.065,19)); d.add(X+s*.52,f+.5,Z-.02,.03,.03,.7,c(.55,.42,.2)); d.add(X+s*.455,f,k(-917.29),.2,1.42,.05,c(.40,.33,.24,20)); d.add(X+s*(.18+.36*o),f,k(-917.26),.356,1.2,.025,leaf); }
  const p=f-Math.floor(f)-.5,mv=f>PL+.4&&f<UP-.1?1:0; if(o<.02) d.add(X,f+.05,k(-917.276),.014,1.1,.012,em([1,.78,.5],.12+mv*2.4*Math.exp(-p*p*30)));
  d.add(X,f+1.2,k(-917.29),.74,.22,.05,c(.40,.33,.24,20)); d.add(X,f+1.25,k(-917.32),.26,.11,.02,em([.02,.02,.02],0)); d.add(X,f+1.27+(mv?((f*1.5)%1)*.02:0),k(-917.335),.075,.055,.01,Object.assign(em([1,.55,.18],1.6),{taper:.04}));
  d.add(X+.45,f+.42,k(-917.32),.1,.5,.015,c(.12,.11,.10,20)); for(let i=0;i<4;i++) for(const u of [-.022,.022]) d.add(X+.45+u,f+.5+i*.09,k(-917.332),.026,.026,.01,em([1,.82,.55],i===3&&u<0?1.8:.45));
  // 家門往裡面開
  const a=1.42*doorOpen(t),sx=-Math.sin(a),cz=Math.cos(a),h=(r,b,off,w,hh,th,o)=>d.add(-37.02+sx*r+cz*off,UP+b,-911.36+cz*r-sx*off,th,hh,w,Object.assign({yaw:a},o));
  h(.36,0,0,.73,1.25,.035,c(.15,.08,.042,19)); for(const r of [.16,.56]) h(r,.12,.022,.012,1.01,.01,c(.30,.215,.10)); h(.63,.46,.03,.075,.3,.03,em([.02,.02,.02],0)); h(.63,.68,.048,.04,.05,.006,em([.45,.75,1],.8)); h(.59,.52,.065,.15,.025,.025,c(.30,.215,.10));
}

function buildLobby(){ // 室內 x -37.5…-30.5、z -915.8…-905，1 單位約 2 公尺
  const g=PL,y=g+.25,T=3.1,bz={c:BRZ,style:14},cream={c:[.74,.66,.54],style:14},wh={c:[.84,.82,.77],style:14},em=(c,e)=>({c,style:1,em:e}),amber=[1,.66,.30],led=[1,.84,.60],blk={c:[.02,.02,.02],style:1},wood={c:[.24,.13,.065],style:19};
  W.add(-34,g+.1,-912.2,7.4,.15,14.6,{c:[.2,.2,.2],style:15});
  W.add(-37.62,g,-910.4,.2,3.6,11,cream); W.add(-39.2,g,-914,3,3.6,9,{c:GREY,style:7});
  for (let z=-906.8;z>-912;z-=1.75) W.add(-37.515,y,z,.012,T,.018,{c:[.36,.31,.25],style:14}); W.add(-37.5,y,-910.4,.06,.14,10.8,bz);
  W.add(-34,g+3.55,-907,8.4,.35,5,{c:BRZ,style:7}); W.add(-34,g+3.5,-904.46,8.4,.42,.12,{c:OR,style:11,em:.4});
  // 天花板：兩側各兩個內凹燈槽，邊緣一圈 LED
  const cy=y+T; W.add(-34,cy+.2,-910.4,7.2,.1,11,wh);
  W.add(-34,cy,-910.4,3.7,.2,11,wh); for (const s of [-1,1]) { W.add(-34+s*3.42,cy,-910.4,.36,.2,11,wh); for (const [a,b] of [[-905,-906.3],[-909.1,-911.2],[-914,-915.9]]) W.add(-34+s*2.55,cy,(a+b)/2,1.42,.2,a-b,wh);
    for (const [a,b] of [[-906.3,-909.1],[-911.2,-914]]) { const m=(a+b)/2,l=a-b,X=-34+s*2.55; W.add(X,cy+.17,m,1.4,.03,l,em([1,.86,.66],.34)); W.add(X-.66,cy+.12,m,.07,.05,l,em(led,1.5)); W.add(X+.66,cy+.12,m,.07,.05,l,em(led,1.5)); W.add(X,cy+.12,a-.04,1.4,.05,.07,em(led,1.5)); W.add(X,cy+.12,b+.04,1.4,.05,.07,em(led,1.5)); } }
  W.add(-34.15,cy-.05,-915.5,3.1,.05,.1,em(amber,1.5)); W.add(-37.46,cy-.04,-910.4,.06,.04,10.6,em(amber,1.3)); W.add(-34,cy-.012,-910.2,.09,.02,8.6,blk);
  for (const x of [-35.2,-32.8]) for (const z of [-906.4,-909,-911.6,-914.2]) { W.add(x,cy-.02,z,.36,.03,.17,blk); for (const s of [-.085,.085]) W.add(x+s,cy-.035,z,.09,.02,.09,em([1,.88,.66],2.6)); }
  // 端景：石材牆與松樹畫，兩側是深色木廊
  W.add(-34.15,y,-915.7,3.1,T,.3,{c:[.2,.2,.2],style:15}); for (const x of [-35.76,-32.54]) W.add(x,y,-915.6,.14,T,.4,bz);
  W.add(-34.2,y+.58,-915.52,1.7,2.04,.05,bz); W.add(-34.2,y+.62,-915.49,1.62,1.96,.03,{c:[.45,.33,.17],style:14}); quad(-34.2,y+1.6,-915.46,1.52,1.86,ATL.paint,.3);
  buildCore();
  W.add(-31.5,y+2.35,-915.8,1.9,T-2.35,.2,wood); for (const x of [-32.32,-30.6]) W.add(x,y,-915.7,.1,2.4,.3,bz); W.add(-31.5,y+2.3,-915.62,1.8,.05,.1,em(amber,1.2)); W.add(-32.2,y+1,-915.52,.1,.22,.02,em([1,.8,.5],.5));
  // 燈箱屏風：前後錯開的深色立柱，燈箱浮在中間
  const post=(x,z,h0,h1,a,b)=>W.add(x,y+h0,z,a,h1-h0,b,bz);
  const boxZ=(x,z,wd,hh,r)=>{ const c=y+.38; quad(x,c+hh/2,z,wd,hh,r,.3); W.add(x,c-.07,z-.1,wd+.14,hh+.14,.14,bz); W.add(x,c-.03,z-.035,wd+.06,hh+.06,.03,em(amber,1)); post(x-wd/2-.13,z-.05,0,2.62,.11,.3); post(x+wd/2+.13,z-.05,0,3.08,.11,.3); post(x+wd/2-.1,z+.05,1.9,3.08,.05,.05); post(x+wd/2-.22,z+.05,2.1,3.08,.035,.05); post(x-wd/2+.08,z+.05,0,.75,.05,.05); W.add(x,y,z-.1,wd+.14,.06,.2,bz); };
  const boxX=(x,z,wd,hh,r,s)=>{ const c=y+.38; quad(x,c+hh/2,z,wd,hh,r,.3,0,1); W.add(x-s*.1,c-.07,z,.14,hh+.14,wd+.14,bz); W.add(x-s*.035,c-.03,z,.03,hh+.06,wd+.06,em(amber,1)); post(x-s*.05,z-wd/2-.13,0,2.62,.3,.11); post(x-s*.05,z+wd/2+.13,0,3.08,.3,.11); post(x+s*.05,z+wd/2-.1,1.9,3.08,.05,.05); post(x+s*.05,z+wd/2-.22,2.1,3.08,.05,.035); post(x+s*.05,z-wd/2+.08,0,.75,.05,.05); };
  boxX(-37.2,-912.6,1.25,2.2,ATL.pine[0],1); boxZ(-37.02,-914.1,.62,2.1,ATL.pine[1]); boxX(-30.84,-911.8,1.25,2.25,ATL.pine[2],-1); boxZ(-31.08,-913.25,.6,2.1,ATL.pine[3]);
  // 櫃台
  const mb={c:[.84,.83,.80],style:16}; W.add(-36.3,y+.05,-908.6,.8,.62,5,mb); W.add(-36.24,y+.67,-908.6,1.02,.06,5.2,{c:[.025,.055,.042],style:20}); W.add(-36.3,y,-908.6,.7,.05,4.8,blk);
  W.add(-35.893,y+.44,-908.1,.02,.03,4,blk); W.add(-35.893,y+.24,-909.2,.02,.03,3.4,blk); W.add(-35.9,y+.655,-908.6,.03,.02,5,em(amber,.9));
  W.add(-36.62,y+.73,-910.2,.05,.34,.55,blk); W.add(-36.59,y+.76,-910.2,.012,.27,.49,em([.5,.65,.9],.35)); W.add(-36.66,y+.73,-910.2,.16,.02,.2,blk);
  const ring=(x,z,r,q)=>{ const n=30,c=y+.79+r; W.add(x,y+.73,z,r*.95,.055,.2,mb); for (let i=0;i<n;i++){ const a=i/n*6.2832,b=(i+1.15)/n*6.2832; bar(x+Math.cos(a)*r,c+Math.sin(a)*r,x+Math.cos(b)*r,c+Math.sin(b)*r,z,.022,.05,{c:[.03,.028,.026],style:14}); }
    bar(x-r*.86,c-r*.35,x-r*.1,c+r*.12,z,.022,.03,{c:[.42,.27,.10],style:14}); bar(x-r*.1,c+r*.12,x+r*.8,c+r*.3,z,.018,.03,{c:[.42,.27,.10],style:14}); bar(x-r*.3,c,x-r*.42,c+r*.5,z,.014,.02,{c:[.42,.27,.10],style:14}); for (const u of q) dm.add(x+u*r,c+u*r*.3,z+.03,.075,.07,.06,{c:[.95,.9,.82],style:14}); };
  ring(-36.35,-907.9,.34,[-.45,.15,.6]); ring(-36.0,-908.35,.24,[-.2,.4]);
  // 長凳、石雕、花器
  W.add(-31.75,y+.13,-908.4,.95,.22,3.5,mb); W.add(-31.75,y,-908.4,.68,.13,3,blk); W.add(-31.75,y+.35,-908.2,.88,.075,3,{c:[.60,.235,.10],style:14}); for (let i=-3;i<4;i++) W.add(-31.75,y+.424,-908.2+i*.42,.88,.003,.012,{c:[.34,.12,.05],style:14});
  W.add(-31.5,y,-910.35,.85,.6,.8,{c:[.03,.03,.034],style:20}); _s=41; for (let i=0;i<20;i++){ const h=i/20,a=i*2.4; dm.add(-31.5+Math.cos(a)*.13*(1-h*.5),y+.58+h*.74,-910.35+Math.sin(a)*.1,rr(.13,.3)*(1.1-h*.5),rr(.12,.26),rr(.12,.26)*(1.1-h*.4),{c:[.045,.042,.04],style:14,yaw:a}); }
  dm.add(-36.9,y,-911.1,.34,.6,.34,{c:[.06,.055,.05],style:14}); for (let i=0;i<7;i++){ const a=rr(-.5,.5); bar(-36.9,y+.5,-36.9+a*.7,y+1.3+rr(0,.4),-911.1+rr(-.1,.1),.012,.015,{c:[.16,.10,.06],style:14}); dm.add(-36.9+a*.7,y+1.25+rr(0,.45),-911.1,.07,.06,.06,{c:[.75,.35,.25],style:14}); }
  // 落地窗、大門、窗外庭園
  for (let z=-905.1;z>-911.2;z-=1.5) W.add(-30.5,y,z,.12,T,.09,bz); W.add(-30.5,y+1.72,-908.1,.18,.34,6.2,bz); W.add(-30.5,y,-908.1,.1,.06,6.2,bz); W.add(-30.45,g,-913.6,.14,3.6,4.6,cream);
  for (const x of [-37.5,-36.2,-35.05,-32.95,-31.8,-30.5]) W.add(x,y,-905,.1,T,.12,bz); for (const s of [-1,1]) W.add(-34+s*2.3,y+2.3,-905,2.5,.2,.14,bz); W.add(-34,y+2.3,-905,2.2,.2,.14,bz); for (const s of [-1,1]) W.add(-34+s*.86,y+.85,-904.93,.022,.5,.03,{c:[.5,.36,.16],style:14});
  _s=71; W.add(-28.6,g+.05,-908,.9,.1,8,{c:[.40,.39,.37],style:7}); for (let i=0;i<46;i++){ const q=i%3?rr(-30.1,-29.3):rr(-27.9,-26.6); dm.add(q,g+.02,-904.6-rr(0,7.4),rr(.5,.95),rr(.4,.85),rr(.5,.95),{c:pick(GREENS),style:17,yaw:R()*3}); }
  for (const [x,z,h] of [[-28,-906.4,6],[-27.6,-910.6,7]]) tree2(x,g,z,h*.7,h,ATL.big); for (const z of [-905.8,-908.4,-910.8]) { W.add(-29.1,g+.1,z,.08,.25,.08,blk); W.add(-29.1,g+.35,z,.1,.05,.1,em(WARM,1.4)); G(-29.1,g+.4,z,.9,[.6,.36,.15]); }
  W.add(-34,g+.1,-903,5,.06,3.6,{c:[.22,.21,.2],style:7}); for (const x of [-38.8,-29.2]) { W.add(x,g+.1,-903.6,1.1,.7,1.1,{c:[.1,.1,.1],style:7}); dm.add(x,g+.6,-903.6,1.2,1.1,1.2,{c:[.09,.16,.05],style:17}); G(x,g+1.4,-902.8,1.6,[.5,.28,.1]); }
}

/* ───────── 地標 ───────── */
const PINS=[ // 地標名牌 [名稱, 說明, x,y,z, 從 t, 到 t]
  ['台北市政府','',-50,14,36,.62,1.02],['台北南山廣場','',50,46,54,1.3,1.62],['四四南村','眷村老房子',-10,3.4,88,2.2,2.55],
  ['威秀影城','信義商圈的紅柱子',-13,9.4,10,3.0,3.5],['國父紀念館','',-9,8.6,-54,3.75,4.2],['台北大巨蛋','',12,11.5,-50,3.75,4.2],
  ['長庚醫院','',58,PL+13,-748,9.2,9.58],['東森總部','',16.6,PL+40,-811,9.72,10.02],['三井 Outlet','',-46,PL+9,-788,10.02,10.26],['昕境廣場','',-52,PL+10,-838,10.34,10.62],['摩天41','',50,PL+30,-969,11.34,11.6],
];
const pad=(x,z,w,d,y=0,c=[.40,.38,.36])=>W.add(x,y-.9,z,w,.96,d,{style:13,c});
function arc(cx,cz,r,y,h,a0,a1,n,o,d=.3){ const s=(a1-a0)/n,w=2*r*Math.sin(Math.abs(s)/2)*1.05; for(let i=0;i<n;i++){ const a=a0+(i+.5)*s; W.add(cx+r*Math.cos(a),y,cz+r*Math.sin(a),w,h,d,Object.assign({seed:7},o,{yaw:a-Math.PI/2})); } }
function crowd(n,x0,x1,z0,z1,y=0){ for(let i=0;i<n;i++) W.add(rr(x0,x1),y+.06,rr(z0,z1),.13,rr(.36,.46),.11,{c:pick([[.12,.12,.15],[.3,.1,.08],[.35,.33,.3],[.08,.14,.25],[.25,.2,.1]]),style:7}); }
function roof(x,y,z,w,d,h,c,tp=.5,em=.05){ W.add(x,y,z,w,.28,d,{c,style:1,em:em+.08}); W.add(x,y+.28,z,w*.96,h,d*.94,{c,style:1,em,taper:tp}); W.add(x,y+.28+h-.1,z,w*.5,.24,d*.12,{c,style:1,em:em+.1}); }
function face(n,x,y,z,w,h,r,k=0){ quad(x,y,z,w,h,r,k,n[1],-n[0]); } // 面朝 n 的招牌
const dmT=new Boxes();

function buildTaipei(){
  const wht={c:[.80,.79,.76],style:7}, warm=(e,c=WARM)=>({c,style:1,em:e});
  // 四四南村：矮房子、彩色門、串燈
  pad(-18.5,88,24,29); for (const [i,z] of [78.5,86,93.5,101].entries()){ const x=-18,w=20,c=[[.50,.46,.36],[.42,.43,.40],[.52,.44,.34],[.44,.42,.36]][i];
    W.add(x,0,z,w,2.1,4,{c,style:7}); for (const s of [-1,1]) W.add(x,2.02,z+s*1.12,w+.5,.16,2.6,{c:[.17,.13,.12],style:7,pitch:s*.46,seed:1}); for (const s of [-1,1]) W.add(x+s*(w/2-.12),2.1,z,.24,1.02,4,{c,style:7,taper:.02});
    W.add(x+w/2+.03,.05,z,.06,1.35,.85,{c:[[.10,.30,.55],[.62,.08,.05],[.08,.36,.20],[.70,.42,.05]][i],style:1,em:.3}); for (const s of [-1,1]) W.add(x+w/2+.03,.8,z+s*1.25,.06,.62,.7,warm(.85)); W.add(x+w/2+.1,2.25,z,.1,.1,.3,warm(1.4)); G(x+w/2+.4,2,z,1.3,[.6,.36,.14]);
    for (let k=0;k<6;k++){ W.add(x-8+k*3,.8,z+2.03,.8,.7,.06,warm(k%3?.8:.2)); W.add(x-6.6+k*3,.05,z+2.03,.6,1.3,.06,{c:pick([[.10,.30,.55],[.62,.08,.05],[.08,.36,.20]]),style:1,em:.22}); } }
  for (const z of [82.2,89.7,97.2]) for (let k=0;k<13;k++) G(-27+k*1.6,2.7-.5*Math.sin(k/12*Math.PI),z,.34,[1,.72,.35]);
  face([1,0],-6.1,2.9,82.3,5,1.35,ATL.nan); W.add(-6.25,0,79.9,.12,3.6,.12,{c:[.1,.1,.1],style:7}); W.add(-6.25,0,84.7,.12,3.6,.12,{c:[.1,.1,.1],style:7}); crowd(26,-9,-6.6,76,101);
  // 世貿一館：層層內縮的白色格子
  pad(-18.5,54,25,25); W.add(-19,0,54,22,6,22,{c:[.62,.62,.62],style:21,lit:.5,seed:8}); W.add(-20,6,54,18,4,18,{c:[.62,.62,.62],style:21,lit:.45,seed:9}); W.add(-21,10,54,13,3.6,13,{c:[.62,.62,.62],style:21,lit:.4,seed:10});
  W.add(-8.4,0,54,1.6,5,7,{c:[1,.86,.62],style:9,em:.42}); for (let k=0;k<5;k++) W.add(-7.5,0,51+k*1.5,.12,5,.12,wht); face([1,0],-7.4,5.9,54,8,1.3,ATL.twtc);
  // 101 購物中心和 LOVE
  pad(18.5,54,25,25); W.add(20,0,54,19,6.6,22,{c:[.20,.22,.22],style:12,lit:.85,seed:15}); W.add(20,6.6,54,19.6,.5,22.6,{c:[.9,.92,.95],style:9,em:.7}); W.add(20,7.1,54,9,2.4,12,{c:[1,.85,.6],style:9,em:.4,taper:.5}); W.add(10.2,0,54,.6,3,20,{c:[1,.82,.56],style:9,em:.5}); for(let z=45;z<64;z+=2.2) W.add(9.7,0,z,.4,3.2,.4,{c:[.2,.2,.21],style:7});
  for (let k=6;k>=0;k--) quad(7.8+k*.03,1.75,66.2-k*.07,3.2,3.2,k?ATL.love2:ATL.love,0,.94,-.34); W.add(7.9,0,66,3.6,.18,1.2,{c:[.2,.2,.2],style:7}); G(7.6,1.2,67.6,1.8,[.5,.05,.04]);
  // 南山廣場：合掌的兩片玻璃
  { const x=54,z=54,c=[.10,.13,.17]; W.add(x,0,z,22,5,22,{c:[.2,.2,.21],lit:.8,style:0,seed:21}); for (const s of [-1,1]) { W.add(x+s*4.5,5,z,8.6,s<0?58:62,15,{c,style:12,lit:.5,seed:30+s,taper:.5}); W.add(x+s*4.5,s<0?63:67,z,4.4,.3,7.6,{c:[1,.86,.62],style:9,em:1}); } G(x,69,z,1.6,REDL,1,1); }
  // 威秀影城＋香堤大道：紅色鋼架、大螢幕、廣場
  pad(-18.5,0,25,60); W.add(-24,0,0,14,10.5,52,{c:[.16,.15,.17],style:7}); W.add(-16.8,.1,0,.5,3,50,{c:[1,.78,.5],style:9,em:.5}); W.add(-16.8,3.1,0,.8,.3,51,{c:[.9,.95,1],style:9,em:.8});
  for (let z=-23;z<=23;z+=2) W.add(-16.5,0,z,.12,3,.14,{c:[.08,.07,.08],style:7});
  { const rd={c:[.62,.022,.018],style:11,em:.34};
    for (let z=-24,i=0;z<=24;z+=6,i++){ for (const x of [-10.2,-15.6]) W.add(x,0,z,.62,11.6,.62,rd); for (const y of [4.4,8,11.2]) W.add(-12.9,y,z,5.6,.4,.4,rd); if(z<24) for (const y of [4.4,11.2]) for (const x of [-10.2,-15.6]) W.add(x,y,z+3,.4,.4,6,rd);
      if(z<24){ if(i%2) barZ(z,4.7,z+6,11.2,-10.2,.3,.3,rd); else barZ(z+6,4.7,z,11.2,-10.2,.3,.3,rd); } G(-10.2,.6,z+.8,1.6,[.55,.05,.03]); }
    W.add(-12.9,11.5,0,6.4,.16,49,{c:[.1,.1,.11],style:7}); }
  for (const [z,i] of [[15,0],[-9,1]]) { W.add(-15.1,5,z,.3,5.6,9.6,{c:[.02,.02,.025],style:7}); face([1,0],-14.9,7.8,z,9.2,5.2,ATL.led[i]); G(-13,6.5,z,8,[.10,.05,.13]); }
  W.add(-21,3.8,26.1,11,6.4,.3,{c:[.02,.02,.025],style:7}); face([0,1],-21,7,26.3,10.4,5.9,ATL.led[1]); face([1,0],-9.8,10,3,10.5,2.1,ATL.vie); face([0,1],-12.9,10,24.6,4.8,1.1,ATL.vie); crowd(80,-15,-6.6,-26,26);
  for (const z of [-20,-6,6,20]) { tree(-7.6,0,z,3.6); }
  // 新光三越和空橋
  pad(18.5,-18,25,25); W.add(19,0,-18,21,12.5,22,{c:[.60,.60,.62],style:22,seed:3}); W.add(8.4,0,-18,.5,3.2,21,{c:[1,.84,.62],style:9,em:.55}); W.add(9,3.4,-9.4,3.2,9,3.4,{c:[.12,.15,.2],style:12,lit:.9,seed:44}); for (let z=-27;z<-12;z+=2.5) W.add(8.35,4,z,.25,8,.3,{c:[1,.86,.6],style:9,em:.7}); W.add(19,12.5,-18,21.6,.5,22.6,{c:[.95,.95,1],style:9,em:.6});
  face([-1,0],8.1,10.6,-21,9,1.5,ATL.skm); face([0,1],19,10.6,-6.7,11,1.8,ATL.skm); face([0,1],19,5.4,-6.8,8.5,4.8,ATL.led[0]); W.add(19,2.8,-6.95,9,5.2,.2,{c:[.02,.02,.02],style:7});
  for (const z of [-14,-28]) { W.add(-1.4,8.5,z,20,.4,3,wht); W.add(-1.4,8.9,z,20,1.9,2.6,{c:[.75,.88,1],style:9,em:.32}); W.add(-1.4,10.8,z,20,.3,3.2,wht); for (let x=-10;x<8;x+=1.5) for (const s of [-1,1]) W.add(x,8.9,z+s*1.35,.12,1.9,.1,wht); W.add(-1.4,8.44,z,19,.08,.2,warm(1.3,[.8,.9,1])); }
  // 國父紀念館：大黃屋頂
  { const x=-19,z=-54,gd=[.80,.47,.07]; pad(-18.5,z,25,28); W.add(x,0,z,23.4,.7,23.4,wht); W.add(x,.7,z,17,5.2,17,{c:[.45,.40,.34],style:4,lit:.9,seed:19}); for (let k=0;k<=6;k++) for (const s of [-1,1]) { W.add(x-10.2+k*3.4,.7,z+s*10.2,.8,5.4,.8,{c:[.60,.55,.48],style:7}); W.add(x+s*10.2,.7,z-10.2+k*3.4,.8,5.4,.8,{c:[.60,.55,.48],style:7}); }
    W.add(x,6,z,23.6,.5,23.6,{c:gd,style:1,em:.34}); W.add(x,6.5,z,23.6,1.3,23.6,{c:gd,style:1,em:.17,taper:.86}); W.add(x,7.8,z,20.4,2.6,20.4,{c:gd,style:1,em:.13,taper:.62}); W.add(x,10.4,z,12.8,.5,12.8,{c:gd,style:1,em:.3});
    for (let u=-5.5;u<=5.5;u+=.5) { const q=Math.cos(u/5.5*Math.PI/2); W.add(x+11.4,6,z+u,1.6,.5+2.2*q,.52,{c:gd,style:1,em:.26}); W.add(x+12.1,6+2*q,z+u,.5,.55,.52,{c:gd,style:1,em:.5}); }
    face([1,0],x+12.5,7,z,6.4,1.25,ATL.sun); for (let k=0;k<7;k++) G(x+11,1.2,z-9+k*3,2,[.6,.34,.12]); crowd(16,-7.6,-6.6,-64,-44); }
  // 台北大巨蛋
  { const x=19.5,z=-54; pad(18.5,z,25,28); arc(x,z,11.6,0,4.6,0,6.2832,26,{c:[1,.84,.6],style:9,em:.42}); arc(x,z,11.9,4.6,.7,0,6.2832,26,{c:[.85,.85,.88],style:1,em:.25},.8); for (let k=0;k<26;k++){ const a=k/26*6.2832; W.add(x+12*Math.cos(a),0,z+12*Math.sin(a),.3,4.7,.3,{c:[.3,.3,.32],style:7}); }
    dmT.add(x,-4.4,z,24.4,19,24.4,{c:[.50,.46,.42],style:23}); face([-1,0],x-13,3.7,z,8,1.4,ATL.dome); face([-.7071,.7071],x-9.2,3.7,z+9.2,7,1.25,ATL.dome); }
  // 自由廣場：牌樓、戲劇院、音樂廳
  { const z=-80,bl=[.025,.10,.36],sh={c:[.88,.88,.86],style:7}; pad(0,-91,60,24,0,[.46,.45,.43]);
    for (const [x,w] of [[2.75,.8],[6.3,.7],[9.4,.6]]) for (const s of [-1,1]) { W.add(s*x,0,z,w,x<3?8.4:x<7?7:5.8,1.1,sh); W.add(s*x,0,z,w+.4,.9,1.6,sh); G(s*x,.8,z+1.5,2.2,[.55,.50,.42]); }
    const tier=(x,w,y,rw)=>{ W.add(x,y-1.5,z,w,.55,.9,sh); W.add(x,y-.95,z,w,.95,.6,{c:[.05,.20,.42],style:1,em:.12}); W.add(x,y-.15,z,rw*.94,.3,1.6,sh); roof(x,y+.15,z,rw,2.6,1.15,bl,.62,.10); };
    tier(0,6,9.6,7.4); for (const s of [-1,1]) { tier(s*4.55,3.4,7.6,4.2); tier(s*7.85,3,6.2,3.7); }
    W.add(0,8.0,z+.55,4.4,1.05,.16,{c:[.06,.07,.12],style:7}); face([0,1],0,8.52,z+.68,4.2,.95,ATL.free);
    for (const s of [-1,1]) { const x=s*20,q=-93,rd=[.62,.05,.03],yl=[.78,.36,.04]; W.add(x,0,q,24,1.2,17,wht); W.add(x,1.2,q,17,4.6,11,{c:[.5,.12,.07],style:4,lit:.8,seed:60+s}); for (let k=0;k<=8;k++) W.add(x-9.2+k*2.3,1.2,q+6.6,.55,4.8,.55,{c:rd,style:1,em:.3}); for (let k=0;k<5;k++) W.add(x-s*9.6,1.2,q-5.2+k*2.6,.55,4.8,.55,{c:rd,style:1,em:.3});
      W.add(x,5.8,q,20,.6,14.6,{c:[.08,.24,.34],style:1,em:.16}); roof(x,6.4,q,23.6,17.4,1.5,yl,.74,.12); W.add(x,8.1,q,15.4,1.2,10.4,{c:[.5,.08,.04],style:1,em:.22}); roof(x,9.3,q,18,13,2.4,yl,.5,.12); for (let k=0;k<6;k++) G(x-9+k*3.6,1.6,q+8.2,2,[.6,.32,.12]); }
    crowd(40,-9,9,-100,-83); }
  // 北門
  { const x=-18,z=-121,b=[.34,.15,.09]; pad(x,z,13,11); W.add(x,0,z,9,3,6.6,{c:b,style:18}); W.add(x,0,z+3.32,1.9,2,.1,{c:[1,.6,.26],style:1,em:.5}); W.add(x,2,z+3.32,1.4,.4,.1,{c:[1,.6,.26],style:1,em:.4}); W.add(x,3,z,9.3,.35,6.9,{c:[.5,.46,.4],style:7}); W.add(x,3.3,z,7.4,2.6,5.2,{c:[.48,.10,.06],style:7}); W.add(x,4.1,z+2.65,1.5,.9,.1,warm(.7)); for (const s of [-1,1]) W.add(x+s*2.3,4.1,z+2.65,.8,.8,.1,warm(.6));
    roof(x,5.8,z,9.6,7.4,1.5,[.24,.09,.06],.72,.07); for (const s of [-1,1]) bar(x+s*3.2,7.5,x+s*5.1,8.2,z,.2,.3,{c:[.5,.12,.07],style:1,em:.2}); for (const s of [-1,1]) G(x+s*3,.7,z+4.4,2.2,[.6,.34,.14]); }
  // 象山六巨石
  for (const [x,z,s] of [[-20,276,7],[-14,279,9],[-25,281,8]]) dmT.add(x,ground(x,z)-2,z,s*1.3,s,s,{c:[.13,.12,.11],style:7,yaw:x});
}
function palm(x,y,z,h){ W.add(x,y,z,.2,h,.2,{c:[.30,.24,.18],style:7,taper:.7}); for(let i=0;i<9;i++){ const a=i/9*6.2832+x; W.add(x+Math.cos(a)*.75,y+h-.02,z+Math.sin(a)*.75,.3,.05,1.7,{c:[.10,.19,.06],style:7,yaw:a-Math.PI/2,pitch:.38}); W.add(x+Math.cos(a+.3)*.45,y+h+.2,z+Math.sin(a+.3)*.45,.2,.05,1.1,{c:[.13,.23,.07],style:7,yaw:a+.3-Math.PI/2,pitch:-.25}); } G(x,y+.6,z+.4,1.3,[.5,.42,.2]); }
function buildLinkou(){
  const g=PL,wht={c:[.82,.82,.80],style:7},bk={c:[.035,.035,.04],style:7},gl=(c,e)=>({c,style:9,em:e});
  // 長庚醫院：好幾棟米白長板樓，橫向窗帶，側牆紅字
  { const y=30,cr={c:[.70,.66,.58],style:24,lit:.62},slab=(x,z,w,d,h,s)=>{ W.add(x,y,z,w,g-y+h,d,Object.assign({seed:s},cr)); W.add(x,g+h,z,w+.3,.5,d+.3,{c:[.75,.72,.65],style:7}); W.add(x+w*.2,g+h+.5,z,w*.3,1.8,d*.6,{c:[.6,.57,.5],style:7}); };
    slab(62,-748,34,9,14,3); slab(92,-756,26,9,17,4); slab(56,-768,9,26,16,5); slab(78,-772,28,9,19,6); slab(102,-776,9,24,13,7);
    W.add(45,g,-748,.3,14.4,9.2,{c:[.74,.71,.64],style:7}); W.add(49.6,g,-743.35,6.4,14.4,.3,{c:[.74,.71,.64],style:7});
    face([-1,0],44.8,g+7.6,-748,2.6,11.4,ATL.cgmh); face([0,1],49.6,g+7.6,-743.15,2.6,11.4,ATL.cgmh); W.add(68,g,-742.6,12,3,4,{c:[1,.86,.64],style:9,em:.55}); W.add(68,g+3,-742,14,.5,6,wht); face([0,1],68,g+4.5,-739.2,9,1.7,ATL.cgh2);
    for (const [x,h,z] of [[62,14.8,-748],[92,17.8,-756],[78,19.8,-772]]) { G(x-12,g+h,z,1.2,REDL,1,x); G(x+12,g+h,z,1.2,REDL,1,x); } }
  // 東森總部：白框方格高塔、八層白盒子、鑽石格玻璃裙樓
  { const X=22.5,Z=-817,wp=[.80,.82,.84]; pad(10.5,-809.5,41,53,g,[.44,.43,.42]);
    W.add(X,g,Z,12.4,4,12.4,gl([1,.88,.7],.5)); for (const a of [-6,-2,2,6]) for (const b of [-6,6]) { W.add(X+a,g,Z+b,.7,4,.7,wht); W.add(X+b,g,Z+a,.7,4,.7,wht); }
    W.add(X,g+4,Z,13,45,13,{c:wp,style:21,lit:.5,seed:71}); for (const s of [-1,1]) for (const q of [-1,1]) W.add(X+s*6.1,g+4,Z+q*6.55,1,46.6,.3,{c:[.9,.92,.95],style:7}); for (const s of [1]) { W.add(X+s*6.55,g+4,Z,.2,45,10.6,{c:[.08,.13,.22],style:12,lit:.5,seed:72}); for (let k=-5;k<=5;k++) W.add(X+s*6.75,g+4,Z+k,.25,45,.09,{c:[.7,.74,.8],style:7}); }
    W.add(X,g+44.6,Z,13.2,1.5,13.2,gl([1,.86,.62],.85)); W.add(X,g+46.1,Z,13.2,.5,13.2,wht); for (let k=-6;k<=6;k+=1.5) for (const s of [-1,1]) { W.add(X+k,g+46.6,Z+s*6.4,.3,2.6,.3,wht); W.add(X+s*6.4,g+46.6,Z+k,.3,2.6,.3,wht); } for (const s of [-1,1]) { W.add(X,g+49.2,Z+s*6.4,13.2,.5,.4,wht); W.add(X+s*6.4,g+49.2,Z,.4,.5,13.2,wht); }
    face([0,1],X-3,g+42.3,Z+6.62,5.2,2.3,ATL.ebc); face([-1,0],X-6.62,g+42.3,Z-2.6,5.2,2.3,ATL.ebc); G(X,g+50.6,Z,1.4,REDL,1,3); G(X-7,g+42,Z+7,5,[.12,.01,.01]);
    W.add(-1.5,g,-823,15,12,22,{c:wp,style:21,lit:.55,seed:73}); W.add(-1.5,g+12,-823,15.3,.5,22.3,wht); W.add(-9.15,g+3.4,-819,.3,5,11,bk); face([-1,0],-9.35,g+5.9,-819,10.4,4.6,ATL.led[1]); W.add(-4,g+3.4,-811.85,7.6,5,.3,bk); face([0,1],-4,g+5.9,-811.65,7.2,4.6,ATL.led[0]); G(-11,g+5.5,-816,7,[.08,.05,.12]);
    // 裙樓
    const cx=7,cz=-796,w=30,d=15,h=6.6,wl={c:[.86,.88,.9],style:1,em:.34}; W.add(cx,g,cz,w-1,h,d-1,{c:[1,.62,.28],style:9,em:.24}); for (let u=-w/2+1.2;u<w/2-1;u+=1.5) for (const l of [0,3.4]) for (const q of [1,-1]) if(R()<.55) W.add(cx+u,g+l+.1,cz+q*(d/2-.48),1.3,2.9,.06,{c:pick([[.35,.26,.16],[1,.94,.8],[.55,.7,.85]]),style:1,em:rr(.12,.7)}); W.add(cx,g+3.2,cz,w-.7,.2,d-.7,{c:[.4,.4,.4],style:7}); W.add(cx,g+h,cz,w,1.5,d,{c:[.62,.74,.86],style:9,em:.34,taper:.9}); W.add(cx,g+h-.1,cz,w+.3,.22,d+.3,wl); W.add(cx,g,cz,w+.2,.4,d+.2,wht);
    for (const s of [1,-1]){ const f=cz+s*(d/2-.3); for (let u=-w/2+1.5;u<w/2-1;u+=3) { bar(cx+u,g+.3,cx+u-1.5,g+h,f,.13,.16,wl); bar(cx+u,g+.3,cx+u+1.5,g+h,f,.13,.16,wl); bar(cx+u,g+2.6,cx+u-.8,g+h,f,.09,.12,wl); bar(cx+u,g+2.6,cx+u+.8,g+h,f,.09,.12,wl); }
      const e=cx+s*(w/2-.3); for (let u=-d/2+1.5;u<d/2-1;u+=3) { barZ(cz+u,g+.3,cz+u-1.5,g+h,e,.13,.16,wl); barZ(cz+u,g+.3,cz+u+1.5,g+h,e,.13,.16,wl); } }
    face([0,1],cx-10,g+5.2,cz+d/2+.1,4.6,2,ATL.ebc); face([-1,0],cx-w/2-.1,g+5.2,cz+3,4.6,2,ATL.ebc);
    W.add(cx,g+h+1.4,cz,w*.86,.25,d*.8,{c:[.08,.13,.05],style:7}); arc(cx+1,cz,3,g+h+1.6,2.4,0,6.2832,18,gl([.8,.9,1],.5)); W.add(cx+1,g+h+3.9,cz,5,.3,5,wht); for (let k=0;k<12;k++) tree(cx+rr(-12,12),g+h+1.5,cz+(k%2?1:-1)*rr(4,5.4),rr(2,3)); crowd(46,-9,26,-787.6,-783,g); for (let k=0;k<7;k++) tree(-8+k*5,g,-783.6,rr(3,4.4)); }
  // 三井 Outlet：弧形玻璃入口、白色大雨遮、棕櫚樹
  { const q=[.74,.66,.54],x0=-64,ex=-46,ez=-793; pad(-61,-798,54,44,g,[.45,.42,.38]);
    W.add(x0,g,-806,44,6.4,22,{c:q,style:18}); W.add(x0-6,g+6.4,-808,28,2.2,14,{c:[.6,.55,.48],style:18}); W.add(x0-2,g+.1,-794.9,40,2.7,.3,gl([1,.84,.6],.6)); for (let x=-83;x<-46;x+=3) { W.add(x,g,-794.6,.5,6.8,.6,{c:[.8,.74,.64],style:7}); W.add(x+1.5,g+2.8,-794.1,2.4,.3,1.6,{c:pick([[.5,.08,.06],[.08,.22,.34],[.12,.28,.16],[.6,.4,.1]]),style:7}); G(x,g+3.6,-793.9,.9,[.6,.38,.16]); }
    for (let x=-82;x<-50;x+=6) W.add(x+1.5,g+4,-794.75,2.6,1.6,.2,{c:pick([[.9,.85,.75],[1,.7,.4],[.6,.75,.9]]),style:1,em:.5}); W.add(ex+4.1,g,-808,.3,2.8,16,gl([1,.84,.6],.5)); for (let z=-815;z<-800;z+=2.5) { W.add(ex+4.3,g,z,.4,6.6,.5,{c:[.8,.74,.64],style:7}); W.add(ex+4.7,g+2.8,z+1.25,1.2,.3,1.9,{c:pick([[.5,.08,.06],[.08,.22,.34],[.12,.28,.16]]),style:7}); }
    W.add(ex,g,ez-2,8.6,8,8.6,{c:[1,.84,.58],style:1,em:.24}); for (let l=0;l<3;l++) for (let k=0;k<22;k++) { const a=-1.2+k*4/22; arc(ex,ez,6.4,g+l*2.75,2.7,a,a+4/22,1,{c:pick([[1,.60,.24],[1,.68,.34],[1,.52,.18]]),style:1,em:l?rr(.08,.26):rr(.28,.46)},.14); } for (let k=0;k<=22;k++){ const a=-1.2+k*4/22; W.add(ex+6.5*Math.cos(a),g,ez+6.5*Math.sin(a),.14,8.2,.14,wht); } for (const y of [2.8,5.5]) arc(ex,ez,6.52,g+y,.16,-1.2,2.8,22,wht,.14); arc(ex,ez,6.7,g+8.2,1,-1.2,2.8,22,{c:[.95,.95,.93],style:1,em:.5},.8); W.add(ex,g+8.6,ez,10,.4,10,wht);
    arc(ex,ez,8.4,g+3.4,.5,-1.3,1.9,20,{c:[1,.98,.94],style:1,em:.75},3); W.add(-62.5,g+6.8,-793.4,30,.6,3.2,{c:[1,.98,.94],style:1,em:.6}); for (const a of [-1,-.3,.4,1.1,1.8]) W.add(ex+9.4*Math.cos(a),g,ez+9.4*Math.sin(a),.24,3.4,.24,wht);
    face([.7071,.7071],ex+6.2,g+10.4,ez+6.2,12.5,1.8,ATL.outlet); face([0,1],-63,g+8.6,-791.8,16,2.2,ATL.outlet); for (const [x,z] of [[-36,-781],[-41,-779.6],[-47,-779.6],[-54,-780],[-61,-780],[-68,-780],[-75,-780],[-35.4,-788],[-35.4,-796]]) palm(x,g,z,rr(5,6.4)); crowd(56,-80,-37,-785,-781.4,g); G(ex+7,g+6,ez+7,9,[.12,.09,.05]); }
  // 昕境廣場：白色金屬殼、圓角、兩層黑色露台、樓頂大字
  { const x1=-46,z1=-831,r=7,cx=x1-r,cz=z1-r,L=28,D=22,mt={c:[.72,.74,.76],style:22,seed:4},dk={c:[.05,.042,.042],style:7},A0=0,A1=Math.PI/2; pad(-70,-847,60,42,g,[.44,.43,.42]);
    // 圓角加兩側直牆：r2 半徑、y 起點、h 高
    const shell=(k,y,h,o,th=.3,a=L,b=D)=>{ arc(cx,cz,r+k,g+y,h,A0,A1,12,o,th); W.add(cx-a/2,g+y,cz+r+k-th/2*0,a,h,th,o); W.add(cx+r+k,g+y,cz-b/2,th,h,b,o); };
    W.add(cx-L/2+.5,g,cz-D/2+.5,L+r,11,D+r,{c:[.10,.10,.105],style:7}); W.add(cx-L/2-.5,g+11,cz-D/2-.5,L+r-1,.5,D+r-1,wht);
    shell(-1,0,3.3,gl([1,.78,.5],.34)); for (let u=0;u<L;u+=1.15) W.add(cx-u,g,cz+r-.75,.14,3.3,.2,dk); for (let u=0;u<D;u+=1.15) W.add(cx+r-.75,g,cz-u,.2,3.3,.14,dk); shell(-.8,1.55,.35,dk);
    W.add(cx+r-1.7,g,cz+r-1.7,2,3.5,2,{c:[.40,.40,.39],style:18,yaw:.785}); W.add(cx-6,g,cz+r-.8,2,3.5,1.6,{c:[.40,.40,.39],style:18}); W.add(cx+r-.8,g,cz-7,1.6,3.5,2,{c:[.40,.40,.39],style:18});
    for (const y of [3.4,5.6]) { shell(.9,y,.75,dk,.5); W.add(cx-L/2,g+y,cz+r,L,.2,2.2,dk); W.add(cx+r,g+y,cz-D/2,2.2,.2,D,dk); W.add(cx+1.6,g+y+.02,cz+1.6,9,.2,9,Object.assign({yaw:.785},dk)); shell(1,y+.75,.5,{c:[.5,.62,.7],style:1,em:.12},.05); shell(-.9,y+.75,1.45,gl([1,.74,.45],y<4?.42:.24)); shell(.8,y-.03,.05,{c:WARM,style:1,em:1.1},.1); }
    // 白殼：圓角處露出露台，往兩邊斜斜蓋下來
    shell(1,7.7,3.6,mt,.34); shell(1.05,11.25,.18,{c:[.95,.96,1],style:1,em:.5},.4);
    for (let i=0;i<20;i++){ const u=8+i*1,low=7.75-4.3*S((u-8)/7); W.add(cx-u-.5,g+low,cz+r+1.02,1.02,7.75-low,.34,mt); if(u<D) W.add(cx+r+1.02,g+low,cz-u-.5,.34,7.75-low,1.02,mt); }
    for (const [u,y,h] of [[2,9,1.6],[5,8.4,1.2],[9,9.4,1.4],[12,6.6,2],[16,8.6,1.8],[20,7,1.5],[24,9.2,1.4]]) { W.add(cx-u,g+y,cz+r+1.22,.09,h,.05,bk); if(u<D) W.add(cx+r+1.22,g+y-.4,cz-u,.05,h,.09,bk); }
    for (let i=0;i<6;i++) face([1,0],cx+r+1.24,g+5.3,cz-10.4-i*1.7,.8,1.9,ATL.post[i]);
    W.add(cx-L-2.5,g,cz+r-3,6,13.6,9.6,{c:[.42,.44,.45],style:22,seed:9}); // 灰色樓梯塔
    { const y=g+11.6; for (const n of [[0,1],[1,0]]){ const ax=n[1],az=n[0],mx=n[1]?cx-1.5:cx+r-1.2,mz=n[1]?cz+r-1.2:cz-1.5; for (let u=-6;u<=6;u+=.75) W.add(mx-ax*u*.9,y,mz-az*u*.9,.1,3.3,.1,{c:[.6,.6,.62],style:7}); for (const q of [0,3.2]) W.add(mx,y+q,mz,ax?11:.16,.16,az?11:.16,{c:[.6,.6,.62],style:7}); face(n,mx+n[0]*.3,y+1.75,mz+n[1]*.3,10.4,2.45,ATL.xin); } G(cx+r,y+2,cz+r,4,[.03,.028,.025]); }
    face([.7071,.7071],cx+(r+.1)*.75,g+5.0,cz+(r+.1)*.75,3.6,.95,ATL.eat[0]); face([0,1],cx-3.4,g+2.5,cz+r-.45,3.4,.9,ATL.eat[1]); face([1,0],cx+r-.45,g+2.5,cz-3.4,3.4,.9,ATL.eat[2]);
    W.add(cx-15,g,cz+r+.3,8,3.2,1.8,bk); W.add(cx-13,g,cz+r+1.25,3.6,2.2,.06,{c:[1,.8,.5],style:1,em:.24}); face([0,1],cx-17.6,g+2.75,cz+r+1.3,.9,.9,ATL.p); face([0,1],cx-14.6,g+2.75,cz+r+1.3,4,.94,ATL.xin);
    for (let u=0;u<9;u++) { W.add(cx-3-u*3,g,cz+r+3.2,2.8,.5,.8,{c:[.40,.34,.26],style:18}); for(let k=0;k<4;k++) dm.add(cx-4+k*.7-u*3,g+.4,cz+r+3.2,.9,.5,.8,{c:pick(GREENS),style:17}); }
    for (const [x,z] of [[-60,-829],[-68,-829],[-76,-829],[-42.6,-846],[-42.6,-853]]) tree2(x,g,z,3.4,rr(8,9.5),ATL.fir);
    // 後面蓋到一半的大樓：藍色帆布和吊車
    const tx=-88,tz=-851; W.add(tx,g,tz,13,27,13,{c:[.03,.14,.42],style:22,seed:12}); for (let y=3;y<27;y+=3) W.add(tx,g+y,tz,13.2,.12,13.2,{c:[.12,.3,.6],style:1,em:.12}); W.add(tx+3,g+27,tz,.5,7,.5,{c:[.8,.55,.05],style:1,em:.2}); bar(tx-3,g+31,tx+11,g+38,tz,.35,.35,{c:[.8,.5,.05],style:1,em:.25}); G(tx+11,g+38.4,tz,1.3,REDL,1,2); for(let k=0;k<4;k++) G(tx-6+k*4,g+8+k*5,tz+7,1.5,[.7,.75,.85]);
    crowd(20,-68,-45,-829,-827.6,g); }
  // 摩天41：兩棟藍玻璃高塔
  pad(60,-982,40,44,g); W.add(58,g,-980,30,5,32,{c:[.25,.26,.28],lit:.8,style:0,seed:81}); W.add(58,g+5,-980,30.5,.4,32.5,gl([1,.88,.68],.7));
  for (const [x,z,s] of [[50.5,-972,1],[66,-988,2]]) { W.add(x,g+5,z,11.5,38,11.5,{c:[.08,.13,.24],style:12,lit:.46,seed:80+s}); for (const a of [-1,1]) for (const b of [-1,1]) W.add(x+a*5.75,g+5,z+b*5.75,.8,39,.8,{c:[.62,.66,.72],style:7}); for (const n of [0,1]) for (const s2 of [-1,1]) for (const u of [-1.9,1.9]) W.add(x+(n?s2*5.85:u),g+5,z+(n?u:s2*5.85),.28,39,.28,{c:[.55,.6,.68],style:7});
    W.add(x,g+43,z,12.2,.4,12.2,gl([.7,.85,1],1.1)); W.add(x,g+43.4,z,8,2.6,8,{c:[.3,.33,.38],style:7}); W.add(x,g+30,z,11.8,.3,11.8,gl([.7,.85,1],.6)); G(x,g+47,z,1.5,REDL,1,s); }
  // 路邊的樹
  for (let z=-846;z>-1000;z-=9) for (const s of [-1,1]) if(!inLM(36+s*7,z,1)&&(s>0||z<-944)) tree(36+s*7,g,z,rr(3.4,5));
}
/* ───────── 貼圖：招牌與樹 ───────── */
const AS=2048, AH=3072, ATL={ trees:[], led:[[0,0,640,360],[644,0,640,360]], love:[1288,0,240,240], love2:[1288,244,240,240], vie:[0,364,512,120], skm:[516,364,512,100], sun:[0,488,512,100], free:[516,468,512,120], dome:[0,592,512,96], twtc:[516,592,512,90], nan:[1032,488,400,110], xin:[0,692,640,150], ebc:[644,692,300,140], p:[948,692,120,120], park:[1072,602,440,96], home:[1072,702,440,96], outlet:[0,846,1200,170], cgh2:[1204,820,320,64], cgmh:[1880,900,150,440], eat:[[0,1020,420,110],[424,1020,420,110],[848,1020,420,110]], post:[0,1,2,3,4,5].map(i=>[i*112,1134,108,200]) };
ATL.bl=[0,2836,1024,208]; ATL.hall=[1032,2836,560,100]; ATL.a1=[0,1344,1024,208]; ATL.a9=[1024,1344,1024,208]; ATL.station=[1536,0,512,104];
for (let i=0;i<4;i++) ATL.trees.push([i*480,1560,470,480]);
ATL.big=[1536,110,512,780]; ATL.fir=[1922,1562,124,478]; ATL.paint=[0,2052,640,774]; ATL.shop=[648,2704,360,112]; ATL.pine=[0,1,2,3].map(i=>[648+i*324,2052,316,640]);
const FONT='"Chiron GoRound TC","PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
function quad(x,y,z,w,h,r,kind,ax=1,az=0){
  const u0=(r[0]+1)/AS,u1=(r[0]+r[2]-1)/AS,v0=(r[1]+1)/AH,v1=(r[1]+r[3]-1)/AH;
  const p=[[-.5,-.5,u0,v1],[.5,-.5,u1,v1],[.5,.5,u1,v0],[-.5,.5,u0,v0]];
  for (const i of [0,1,2,0,2,3]) { const q=p[i]; quads.push(x+q[0]*w*ax,y+q[1]*h,z+q[0]*w*az,q[2],q[3],kind); }
}
function sign(x,y,z,w,h,r){ quad(x,y,z,w,h,r,0); }
function tree(x,y,z,h,kind=1){ const r=pick(ATL.trees),a=R()*3; const yy=y+h*.48;
  quad(x,yy,z,h,h,r,kind,Math.cos(a),Math.sin(a)); quad(x,yy,z,h,h,r,kind,-Math.sin(a),Math.cos(a)); }
function tree2(x,y,z,w,h,r){ const a=R()*.6; quad(x,y+h/2,z,w,h,r,1,Math.cos(a),Math.sin(a)); quad(x,y+h/2,z,w,h,r,1,-Math.sin(a),Math.cos(a)); }
function drawAtlas(cv){
  const c=cv.getContext('2d'); c.clearRect(0,0,AS,AH); c.textAlign='center'; c.textBaseline='middle';
  const fit=(t,max,size,wt)=>{ do { c.font=`${wt} ${size}px ${FONT}`; size-=4; } while (c.measureText(t).width>max&&size>10); };
  // 地標字樣：透明底，只留字
  const word=(r,t,col,wt=800,sp=0)=>{ c.save(); if(sp) c.letterSpacing=sp+'px'; fit(t,r[2]-16,r[3]*.86,wt); c.fillStyle=col; c.fillText(t,r[0]+r[2]/2,r[1]+r[3]/2+3); c.restore(); }, slab=(r,bg)=>{ c.fillStyle=bg; c.fillRect(...r); };
  word(ATL.vie,'威秀影城','#ff3b30'); word(ATL.skm,'新光三越','#ffffff',700); word(ATL.sun,'國父紀念館','#fff3d0',700); word(ATL.free,'自由廣場','#ffe7a6',700); word(ATL.dome,'臺北大巨蛋','#ffffff'); word(ATL.twtc,'台北世貿中心','#e8f0ff',700); word(ATL.xin,'昕境廣場','#ffffff',700,14); word(ATL.outlet,'MITSUI OUTLET PARK','#c4281c',800); word(ATL.ebc,'東森','#ff2a22',800); word(ATL.cgh2,'長庚紀念醫院','#ff4a3a',800);
  slab(ATL.nan,'#2c2a26'); word(ATL.nan,'四四南村','#ffe3a8'); slab(ATL.park,'#15171a'); word(ATL.park,'P 停車場','#7dffab',700); slab(ATL.p,'#ef7a1f'); word(ATL.p,'P','#ffffff'); slab(ATL.home,'#16304a'); word(ATL.home,'房屋仲介','#ffffff',700); ATL.eat.forEach((r,i)=>{ slab(r,['#1a0d0b','#5a1418','#14181f'][i]); word(r,['炭火燒肉','日式火鍋','居酒屋'][i],['#ff5a3a','#ffe9c8','#ffd98a'][i]); });
  { const r=ATL.cgmh; c.fillStyle='#ff3326'; c.font=`800 ${r[2]*.86}px ${FONT}`; [...'長庚醫院'].forEach((ch,k)=>c.fillText(ch,r[0]+r[2]/2,r[1]+r[3]/4*(k+.5))); }
  for (const [r,f,s] of [[ATL.love,'#e3170f',0],[ATL.love2,'#5a0806',0]]) { c.save(); c.font=`900 ${r[3]*.56}px Georgia,"Times New Roman",serif`; c.fillStyle=f; c.strokeStyle=f; c.lineWidth=7; const h=r[3]/4; const L=(ch,x,y,a=0)=>{ c.save(); c.translate(r[0]+x,r[1]+y); c.rotate(a); c.fillText(ch,0,0); c.strokeText(ch,0,0); c.restore(); }; L('L',h*1.05,h*1.08); L('O',h*2.95,h*1.08,.32); L('V',h*1.05,h*2.98); L('E',h*2.95,h*2.98); c.restore(); }
  ATL.led.forEach((r,i)=>{ _s=900+i; const g=c.createLinearGradient(r[0],r[1],r[0]+r[2],r[1]+r[3]); (i?['#0a1a4a','#1c6fd0','#8ff0ff']:['#3a0a4a','#d0206a','#ffb23a']).forEach((q,k)=>g.addColorStop(k/2,q)); slab(r,g); c.save(); c.beginPath(); c.rect(...r); c.clip();
    if (i) { c.fillStyle='rgba(255,255,255,.9)'; c.beginPath(); c.arc(r[0]+r[2]*.72,r[1]+r[3]*.4,62,0,7); c.fill(); c.fillStyle='#071233'; let x=r[0]; while(x<r[0]+r[2]){ const w=rr(16,44),h=rr(40,170); c.fillRect(x,r[1]+r[3]-h,w,h); x+=w+3; } c.fillStyle='#fff'; c.font=`800 76px ${FONT}`; c.textAlign='left'; c.fillText('今晚的台北',r[0]+36,r[1]+74); c.textAlign='center'; }
    else { for (let k=0;k<26;k++){ c.strokeStyle=`rgba(255,255,255,${rr(.06,.3)})`; c.lineWidth=rr(2,12); c.beginPath(); c.arc(r[0]+r[2]*.28,r[1]+r[3]*.62,20+k*22,-1.4,1.2); c.stroke(); } c.fillStyle='#fff'; c.font=`800 104px ${FONT}`; c.fillText('午夜場',r[0]+r[2]*.62,r[1]+r[3]*.42); c.font=`700 44px ${FONT}`; c.fillText('23:20 開演',r[0]+r[2]*.62,r[1]+r[3]*.7); }
    c.fillStyle='rgba(0,0,0,.16)'; for (let y=0;y<r[3];y+=6) c.fillRect(r[0],r[1]+y,r[2],2); c.restore(); });
  ATL.post.forEach((r,i)=>{ slab(r,['#7a1712','#1c1c20','#a8324a','#2a5a8c','#c08a1c','#24483a'][i]); c.fillStyle='rgba(255,255,255,.86)'; c.fillRect(r[0]+18,r[1]+20,r[2]-36,8); c.beginPath(); c.arc(r[0]+r[2]/2,r[1]+r[3]*.55,24,0,7); c.fill(); });
  const plate=(r,code,zh,en,col=BLUE)=>{ const q=code.length>2?76:0; c.fillStyle='#0b1322'; c.fillRect(...r); c.fillStyle=col; c.fillRect(r[0],r[1]+r[3]-20,r[2],20); c.beginPath(); c.roundRect(r[0]+34,r[1]+34,170+q,120,24); c.fill();
    c.fillStyle='#fff'; c.font=`800 92px ${FONT}`; c.fillText(code,r[0]+119+q/2,r[1]+98); c.textAlign='left'; c.font=`700 92px ${FONT}`; c.fillText(zh,r[0]+240+q,r[1]+76); c.font=`500 42px ${FONT}`; c.fillText(en,r[0]+244+q,r[1]+150); c.textAlign='center'; };
  plate(ATL.a1,'A1','台北車站','Taipei Main Station'); plate(ATL.a9,'A9','林口','Linkou'); plate(ATL.bl,'BL18','市政府','Taipei City Hall',BAN); word(ATL.hall,'臺北市政府','#ffe9c2',700);
  { const r=ATL.station; c.fillStyle='#ffe2ae'; fit('台北車站',r[2]-30,92,800); c.fillText('台北車站',r[0]+r[2]/2,r[1]+r[3]/2+4); }
  // 松樹：大廳的畫和燈箱，自己畫的，不是照片裡那幾幅
  const pine=(r,seed,lean,tr,leaf,n,base=.98,big=1)=>{ _s=seed; c.save(); c.beginPath(); c.rect(...r); c.clip(); const [X,Y,Wd,Hh]=r; let x=X+Wd*(.5-lean*.25),y=Y+Hh*base,w=Wd*.13*big,a=-1.57+lean*.5; const pts=[]; c.lineCap='round'; c.strokeStyle=tr;
    for (let i=0;i<15;i++){ const nx=x+Math.cos(a)*Hh*.05*big,ny=y+Math.sin(a)*Hh*.05*big; c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(nx,ny); c.stroke(); x=nx; y=ny; w*=.89; a+=rr(-.45,.45)-(a+1.57)*.25; if(i>3) pts.push([x,y,w]); }
    for (let k=0;k<n;k++){ const p=pts[(k/n*pts.length)|0],s=k%2?1:-1,l=Wd*big*rr(.16,.40)*(1.1-k/n*.5),bx=p[0]+s*l,by=p[1]-rr(-.01,.06)*Hh; c.lineWidth=Math.max(3,p[2]*.45); c.beginPath(); c.moveTo(p[0],p[1]); c.quadraticCurveTo(p[0]+s*l*.5,p[1]+Hh*.02,bx,by); c.stroke();
      for (let m=0;m<3;m++){ const px=bx+rr(-.16,.12)*Wd*s,py=by-m*Hh*.014-rr(0,.02)*Hh,rw=Wd*big*rr(.13,.22),rh=Hh*big*rr(.016,.03); for (let q=0;q<110;q++){ const t=R()*6.28,e=Math.sqrt(R()),qx=px+Math.cos(t)*e*rw,qy=py+Math.sin(t)*e*rh; c.strokeStyle=leaf(.5-(qy-py)/rh*.5); c.lineWidth=2.2; c.beginPath(); c.moveTo(qx,qy); c.lineTo(qx+rr(-9,9),qy-rr(4,15)); c.stroke(); } c.strokeStyle=tr; } }
    c.restore(); };
  { const r=ATL.paint,g=c.createLinearGradient(0,r[1],0,r[1]+r[3]); g.addColorStop(0,'#6f6c60'); g.addColorStop(.55,'#7d7764'); g.addColorStop(1,'#2c3620'); c.fillStyle=g; c.fillRect(...r); _s=9;
    for (let i=0;i<300;i++){ c.fillStyle=`rgba(${44+R()*30|0},${60+R()*30|0},34,.5)`; c.beginPath(); c.ellipse(r[0]+R()*r[2],r[1]+r[3]*rr(.8,1),rr(8,34),rr(5,16),0,0,7); c.fill(); }
    pine(r,412,.7,'#3b2f25',k=>`rgb(${34+k*44|0},${48+k*44|0},${34+k*24|0})`,15,.94,1.35); }
  ATL.pine.forEach((r,i)=>{ const g=c.createRadialGradient(r[0]+r[2]*(i%2?.3:.65),r[1]+r[3]*.42,20,r[0]+r[2]/2,r[1]+r[3]/2,r[3]*.62); g.addColorStop(0,'#ffcf86'); g.addColorStop(.5,'#eb9a3e'); g.addColorStop(1,'#b4560f'); c.fillStyle=g; c.fillRect(...r); _s=300+i; for (let k=0;k<3;k++){ c.fillStyle=`rgba(120,66,20,${.10+k*.07})`; c.beginPath(); let yy=r[1]+r[3]*(.5+k*.14); c.moveTo(r[0],r[1]+r[3]); for (let q=0;q<=12;q++) c.lineTo(r[0]+r[2]*q/12,yy+=rr(-22,20)); c.lineTo(r[0]+r[2],r[1]+r[3]); c.fill(); }
    pine(r,[31,58,77,95][i],[.8,-.5,-.9,.6][i],'#3a2110',k=>`rgba(${48+k*40|0},${42+k*26|0},${20+k*8|0},.9)`,[14,12,15,12][i],[1.04,1.02,1.06,1.0][i],[1.45,1.3,1.5,1.35][i]); });
  slab(ATL.shop,'#e8e23a'); word(ATL.shop,'剪髮','#1f6b2c');
  { const r=ATL.big,cx=r[0]+r[2]*.5,b=r[1]+r[3]-2; _s=5; c.strokeStyle='#5d5348'; c.lineCap='round'; const limb=(x,y,a,l,w,k)=>{ const nx=x+Math.cos(a)*l,ny=y+Math.sin(a)*l; c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(nx,ny); c.stroke(); if(k>0){ limb(nx,ny,a-rr(.12,.4),l*rr(.72,.88),w*.66,k-1); limb(nx,ny,a+rr(.12,.42),l*rr(.7,.86),w*.62,k-1); } if(k<3) tuft.push([nx,ny]); }; const tuft=[];
    c.lineWidth=36; c.beginPath(); c.moveTo(cx,b); c.quadraticCurveTo(cx-8,b-120,cx+4,b-250); c.stroke(); limb(cx+2,b-240,-1.86,112,22,4); limb(cx+4,b-250,-1.3,118,23,4); limb(cx,b-170,-2.3,84,12,2);
    c.globalCompositeOperation='source-atop'; for (let k=0;k<420;k++){ const y=b-R()*430,x=cx+rr(-90,90),v=rr(30,120); c.strokeStyle=`rgba(${v},${v*.9|0},${v*.8|0},.35)`; c.lineWidth=rr(1.5,4); c.beginPath(); c.moveTo(x,y); c.lineTo(x+rr(-3,3),y-rr(10,34)); c.stroke(); } const sg=c.createLinearGradient(cx-22,0,cx+22,0); sg.addColorStop(0,'rgba(20,14,10,.6)'); sg.addColorStop(.5,'rgba(20,14,10,0)'); sg.addColorStop(1,'rgba(20,14,10,.5)'); c.fillStyle=sg; c.fillRect(cx-30,b-240,60,240); c.globalCompositeOperation='source-over';
    for (const [x,y] of tuft) for (let k=0;k<44;k++){ const v=rr(36,92); c.fillStyle=`rgb(${v*.72|0},${v|0},${v*.38|0})`; c.beginPath(); c.ellipse(clamp(x+rr(-34,34),r[0]+14,r[0]+r[2]-14),Math.max(r[1]+12,y+rr(-26,22)),rr(4,9),rr(3,6),R()*3,0,7); c.fill(); } }
  { const r=ATL.fir,cx=r[0]+r[2]/2,b=r[1]+r[3]-2; _s=6; c.strokeStyle='#3a2f27'; c.lineWidth=6; c.beginPath(); c.moveTo(cx,b); c.lineTo(cx,r[1]+20); c.stroke();
    for (let k=0;k<760;k++){ const q=R(),y=b-60-q*(r[3]-78),wd=(1-q)*50+5,v=rr(44,90); c.fillStyle=`rgb(${v*.75|0},${v|0},${v*.36|0})`; c.beginPath(); c.ellipse(cx+rr(-1,1)*wd,y,rr(3,8),rr(2,5),rr(-.4,.4),0,7); c.fill(); } }
  _s=77; ATL.trees.forEach(r=>{ const cx=r[0]+r[2]/2,b=r[1]+r[3]-4; c.strokeStyle='#17120f'; c.lineCap='round';
    c.lineWidth=16; c.beginPath(); c.moveTo(cx,b); c.quadraticCurveTo(cx+rr(-20,20),b-120,cx+rr(-16,16),b-220); c.stroke(); c.lineWidth=8;
    for (let k=0;k<6;k++){ c.beginPath(); c.moveTo(cx,b-130-k*12); c.lineTo(cx+rr(-120,120),b-rr(230,330)); c.stroke(); }
    for (let k=0;k<620;k++){ const a=R()*6.283,q=Math.sqrt(R()),x=cx+Math.cos(a)*q*185*(1+.1*Math.sin(a*5)),y=b-275+Math.sin(a)*q*160+rr(-14,14),l=.5+.5*(b-275-y)/160; const v=28+34*Math.max(0,l)+rr(-8,12);
      c.fillStyle=`rgb(${v*.62|0},${v|0},${v*.6|0})`; c.beginPath(); c.ellipse(x,y,rr(8,20),rr(5,12),R()*3,0,7); c.fill(); } });
}
function buildCityHall(){ // 市政府站出口、公車站、YouBike、市政府大樓
  _s=1818; const gl_={c:[.62,.78,.92],style:9,em:.13,seed:1}, st={c:[.46,.45,.43],style:13,seed:1}, dk={c:[.10,.11,.13],style:7,seed:1}, x=8.1, z=-43.8;
  // 出口：玻璃盒，正面朝北
  W.add(x,0,z,4.6,.22,7,st); for (const s of [-1,1]) { W.add(x+s*2.1,.22,z,.1,2.1,6.4,gl_); for (let k=0;k<=4;k++) W.add(x+s*2.12,.22,z-3.2+k*1.6,.16,2.3,.14,dk); W.add(x+s*1.95,1.1,z-.2,.1,.1,6,{c:[.9,.92,.95],style:1,em:.3,seed:1}); }
  W.add(x,.22,z+3.15,4.2,2.1,.12,{c:[1,.90,.74],style:9,em:.34,seed:1}); W.add(x,.23,z-.1,3.7,.03,6,{c:[.06,.07,.09],style:7,seed:1}); for (let k=0;k<9;k++) W.add(x,.26,z-2.8+k*.62,3.6,.03,.1,{c:[1,.86,.5],style:1,em:.2+.07*k,seed:1});
  W.add(x,2.42,z-.2,5.2,.2,7.6,{c:[.80,.82,.86],style:1,em:.22,seed:1}); W.add(x,2.36,z-.2,4.2,.06,6.4,{c:[1,.95,.86],style:1,em:.8,seed:1});
  W.add(x,2.3,z-3.75,5.2,1.1,.22,dk); face([0,-1],x,2.85,z-3.9,5,1.016,ATL.bl); face([-1,0],x-2.65,2.95,z-.3,4.4,.89,ATL.bl); W.add(x-2.56,2.5,z-.3,.14,.95,4.6,dk);
  G(x,1.5,z-3.6,2.6,[.20,.18,.14]);
  // YouBike 一排，橘白相間
  for (let k=0;k<9;k++) { const q=-50.2-k*.62; for (const s of [-1,1]) W.add(6.9+s*.3,.06,q,.34,.34,.05,dk); W.add(6.9,.34,q,.62,.07,.07,{c:k%4===3?[.9,.9,.9]:[1,.50,.04],style:1,em:.25,seed:1}); W.add(6.66,.34,q,.06,.32,.06,{c:[.9,.9,.9],style:1,em:.2,seed:1}); W.add(7.35,.06,q,.14,.55,.14,{c:[1,.55,.05],style:1,em:.35,seed:1}); }
  // 公車站牌和雨棚
  W.add(-6.9,0,-47,.1,1.7,.1,dk); W.add(-6.9,0,-43,.1,1.7,.1,dk); W.add(-6.7,1.7,-45,1.3,.1,5,{c:[.7,.75,.8],style:1,em:.25,seed:1}); W.add(-7.2,.4,-45,.06,1.2,4,gl_); W.add(-6.9,.3,-45,.4,.1,3.4,dk); G(-6.6,1.5,-45,2.4,[.4,.42,.45]);
  crowd(34,6.2,11,-60,-48); crowd(16,-7.6,-6.3,-58,-40); crowd(10,6.4,9.6,-40,-31);
  // 臺北市政府：兩個十字併起來的大樓
  const hx=-54,hz=46,wl=[.62,.55,.47]; pad(hx,hz-9,25,44); for (const [a,b] of [[-9,-19],[-9,-26],[9,-19],[9,-26],[-3,-28],[3,-28]]) tree(hx+a,0,hz+b,4.2); crowd(14,hx-8,hx+8,hz-24,hz-14); W.add(hx,0,hz,24,1,24,st);
  const wing=(px,pz,w,d,hh)=>{ W.add(px,1,pz,w,hh,d,{c:wl,style:4,lit:.62,seed:70+px}); W.add(px,1+hh,pz,w+.3,.5,d+.3,{c:[.66,.6,.52],style:1,em:.12,seed:1}); };
  wing(hx,hz,23,6,12); for (const s of [-1,1]) { wing(hx+s*5.5,hz,5.6,22,12); W.add(hx+s*5.5,13.4,hz,4,1.6,4,{c:wl,style:1,em:.08,seed:1}); }
  W.add(hx,1,hz-9.4,5,3.4,.4,{c:[1,.84,.6],style:9,em:.6,seed:1}); W.add(hx,14,hz-3.2,10.4,1.9,.25,dk); face([0,-1],hx,14.95,hz-3.4,10,1.7,ATL.hall); face([1,0],hx+11.6,11.6,hz,5.6,1,ATL.hall);
  for (let k=0;k<5;k++) { W.add(hx-4+k*2,1,hz-12.2,.07,5,.07,{c:[.8,.82,.85],style:1,em:.2,seed:1}); G(hx-4+k*2,1.4,hz-11.6,1.6,[.5,.42,.3]); }
}
function buildTrees(){
  for (let k=0;k<420;k++){ const z=rr(196,300),x=rr(-190,150),px=-30+(292-z)*.1; const near=z>262;
    if (Math.abs(x-px)<(near?13:7)) continue; if (near&&x>px&&x<px+26&&z<285) continue;
    tree(x,ground(x,z)-.6,z,rr(8,13)*(near?1.05:1)); }
  for (const [x,z,h] of [[-52,274,17],[-58,282,19],[-6,276,15],[2,281,19],[-48,266,13]]) tree(x,ground(x,z)-1,z,h);
  for (let k=0;k<620;k++){ const z=-rr(640,772),x=rr(-230,230); if (Math.abs(x-trackX(z)+2.9)<8||z<-738&&x>-34&&x<34||inLM(x,z,3)) continue; tree(x,ground(x,z)-.6,z,rr(6,12)); }
  for (const z of [126,117,108,44,33,-42]) for (const s of [-1,1]) { const n=quads.length; tree(s*6.2,0,z,rr(3,4.2)); if(z===-42&&s>0) quads.length=n; }
  for (let k=0;k<26;k++) { const s=k%2?1:-1; tree(s*rr(7,30),0,-rr(104,160),rr(4,7)); }
  for (let z=-842;z>-868;z-=8) tree(2+rr(0,4),PL,z,rr(4,5.5));
  for (let x=-300;x<300;x+=9) if (R()<.6) tree(x,0,-rr(472,482),rr(4,7));
}

/* ───────── 著色器 ───────── */
const COMMON=`#version 300 es
precision highp float; precision highp int;
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime,uFog,uClip; uniform vec3 uDay;
uniform vec3 uSkA,uSkB,uSkC,uAmb;uniform vec4 uSky;uniform float uWet;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return h31(vec3(p,p.x*.37+1.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 skyBase(vec3 d){float h=max(d.y,0.);vec3 c=mix(uSkA,uSkB,smoothstep(0.,.5,h));float q=mix(1.,.22+.78*smoothstep(-.6,1.,d.z*sign(uSky.x)/max(length(d.xz),.001)),abs(uSky.x));return c+uSkC*exp(-h*uSky.y)*q;}
vec3 fog(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);d/=max(l,.001);float f=1.-exp(-pow(l*uFog,2.));return mix(c,skyBase(vec3(d.x,max(d.y,.015),d.z)),f);}
`;
const SH={
box:[COMMON+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3;
out vec3 vW,vN,vL; flat out vec3 vLn,vS; flat out vec4 vC; flat out vec3 vM;
vec3 rot(vec3 p){float c=cos(i3.w),s=sin(i3.w);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);c=cos(i0.w);s=sin(i0.w);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
void main(){float t=mix(1.,i1.w,aP.y);vec3 l=vec3(aP.x*t*i1.x,aP.y*i1.y,aP.z*t*i1.z);vL=l;vLn=aN;vS=i1.xyz;vC=i2;if(i2.x<-.5)vC.rgb=i2.y+i2.z*uDay;vM=i3.xyz;
 vec3 n=aN;if(abs(aN.y)<.5)n.y=(1.-i1.w)*.5*dot(abs(aN.xz),i1.xz)/i1.y;vN=rot(normalize(n));vW=rot(l)+i0.xyz;gl_Position=uVP*vec4(vW,1);}`,
COMMON+`
in vec3 vW,vN,vL; flat in vec3 vLn,vS; flat in vec4 vC; flat in vec3 vM; out vec4 o;
float bx(vec2 f,vec2 m,vec2 a){vec2 q=smoothstep(m-a,m+a,f)*smoothstep(m-a,m+a,1.-f);return q.x*q.y;}
float yard(vec2 p){float a=0.;vec2 q=p-vec2(-34.,-902.5);a+=1.1*exp(-dot(q,q)/14.);q=p-vec2(-12.,-900.);a+=.8*exp(-dot(q*vec2(.5,1.),q)/10.);q=p-vec2(-3.6,-900.5);a+=.8*exp(-dot(q,q)/9.);q=p-vec2(-15.,-891.);a+=.6*exp(-dot(q,q)/22.);q=p-vec2(-27.,-886.);a+=.45*exp(-dot(q,q)/20.);q=p-vec2(16.6,-918.);a+=.75*exp(-dot(q*vec2(1.,.16),q)/6.);q=p-vec2(9.,-928.4);a+=.55*exp(-dot(q*vec2(.25,1.),q)/7.);q=p-vec2(-8.,-921.);a+=.32*exp(-dot(q*vec2(.3,1.),q)/22.);q=p-vec2(-28.6,-908.);a+=.7*exp(-dot(q*vec2(1.,.3),q)/5.);q=p-vec2(-25.,-908.);a+=.75*exp(-dot(q*vec2(1.,.45),q)/12.);return a;}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+7.)*.15+vn(p*8.9)*.08;}
float vein(vec2 p,float k){vec2 q=p+vec2(fb(p*1.3+2.),fb(p*1.3+9.))*1.7;return pow(1.-abs(2.*fb(q*vec2(1.,1.7))-1.),k);}
vec3 marble(vec2 p){float a=fb(p*1.6+fb(p*3.)*1.5);vec3 c=mix(vec3(.050,.042,.022),vec3(.235,.170,.085),smoothstep(.28,.68,a));c+=vec3(.20,.17,.12)*vein(p*1.5,34.)*.55+vec3(.16,.13,.08)*vein(p.yx*2.6+5.,40.)*.4;return c*(.86+.28*vn(p*16.));}
uniform sampler2D uRef;uniform vec3 uRf;
float rc(vec2 p,vec2 c,vec2 h){vec2 q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float sh(float d,float k){return exp(-max(d,0.)*k);}
vec3 room(vec3 w,vec3 n){float ih=w.y-44.25;vec3 wl=vec3(1.,.89,.74),am=vec3(1.,.60,.24);float up=step(.5,n.y),dn=step(.5,-n.y);bool in_=ih<3.35;
 vec2 q=w.xz-vec2(-35.2,-906.4);q-=vec2(2.4,2.6)*floor(q/vec2(2.4,2.6)+.5);
 bool lo=w.z<-915.84&&w.y<46.9&&w.x>-37.&&w.x<-31.8,hi=w.y>58.&&w.y<60.3&&w.x>-39.1&&w.x<-31.8&&w.z>-918.3&&w.z<-909.7;
 if(lo||hi){float h=w.y-(hi?58.3:44.25),dz=hi?2.5:0.,top=hi?59.8:45.95;bool cr=w.x<=-35.6,ha=!cr&&w.z-dz>-917.2;vec3 L=wl*(.20+.07*n.y+.05*n.x+.03*n.z+.08*dn);
  if(hi&&w.x<-37.05){vec3 l=vec3(-38.1,59.3,-910.95)-w;float d2=dot(l,l);return vec3(1.,.80,.54)*(.42+.10*n.y+.75*(.3+.7*max(dot(n,l)/sqrt(d2+.01),0.))/(.5+d2*1.6));}
  if(cr)for(int i=0;i<5;i++){if(!hi&&i>1)break;vec3 l=vec3(hi?-36.35:-36.25,top,hi?-910.7-1.65*float(i):-916.3-1.1*float(i))-w;float d2=dot(l,l);L+=wl*(hi?.40:.50)*(.25+.75*max(dot(n,l)/sqrt(d2+.01),0.))/(.55+d2*1.7);}
  else if(ha)for(int i=0;i<3;i++){vec3 l=vec3(-34.9+1.25*float(i),top,-916.5+dz)-w;float d2=dot(l,l);L+=wl*.44*(.25+.75*max(dot(n,l)/sqrt(d2+.01),0.))/(.55+d2*1.7);}
  else L+=wl*.28;
  return L*(1.-.3*sh(h,5.)*(1.-up));}
 vec3 L=wl*(.225+.06*n.y+.04*n.z+.10*dn);
 if(!in_)return L+wl*.2;
 L+=wl*(1.-up)*(1.-dn)*.24*exp(-(3.1-min(ih,3.1))*1.15);
 L+=wl*up*.42*exp(-dot(q,q)*1.5);
 if(n.z>.5){float a=3.1-ih;L+=wl*.42*exp(-q.x*q.x/(.02+.16*a*a))*exp(-a*.75)*smoothstep(-912.,-915.,w.z);}
 vec3 P[4];P[0]=vec3(-37.1,45.7,-912.6);P[1]=vec3(-37.02,45.7,-914.);P[2]=vec3(-30.95,45.7,-911.8);P[3]=vec3(-31.08,45.7,-913.15);
 for(int i=0;i<4;i++){vec3 l=P[i]-w;float d2=dot(l,l);L+=am*.34*(.25+.75*max(dot(n,l)/sqrt(d2+.01),0.))/(1.+d2*1.5);}
 float ao=1.;if(up>.5&&ih<.05){vec2 p=w.xz;ao-=.62*sh(rc(p,vec2(-36.3,-908.6),vec2(.36,2.45)),5.);ao-=.6*sh(rc(p,vec2(-31.75,-908.4),vec2(.36,1.6)),4.5);ao-=.5*sh(rc(p,vec2(-31.5,-910.35),vec2(.42,.4)),6.);ao-=.35*sh(p.y+915.55,3.5);ao-=.3*sh(p.x+37.5,4.);}
 else if(dn>.5&&ih>3.)ao-=.28*sh(min(w.x+37.5,min(-30.5-w.x,w.z+915.6)),2.6);
 else if(up<.5){ao-=.34*sh(ih,3.2);if(abs(n.z)>.5&&w.z<-915.)ao-=.22*sh(min(w.x+35.7,-32.6-w.x),3.5);}
 return L*max(ao,.12);}
void main(){ if(vW.y<uClip)discard;
 int st=int(vM.x+.5);vec3 c=vC.rgb,n=normalize(vN),col;float s=vC.a,face=vLn.x*3.+vLn.z*5.+9.;
 bool side=abs(vLn.y)<.5;float u=abs(vLn.x)>.5?vL.z+vS.z*.5:vL.x+vS.x*.5,v=vL.y;
 float ug=smoothstep(-1.,-5.,vW.y);
 vec3 amb=vec3(.10,.125,.22)*(.55+.45*n.y)+vec3(.09,.1,.15)*max(dot(n,normalize(vec3(-.5,.3,.6))),0.);
 amb=mix(amb*uAmb,amb,ug)+ug*.34;
 if(st==1){col=c*(amb+vM.z);}
 else if(st==9){col=side?c*vM.z:vec3(.03,.034,.05);}
 else if(st==5||st==6){vec2 q=side?vec2(u,v):vL.xz;vec2 g=abs(fract(q/(st==5?1.5:4.))-.5);vec2 w=fwidth(q/(st==5?1.5:4.));float ln=max(smoothstep(.5-w.x*1.5,.5,g.x),smoothstep(.5-w.y*1.5,.5,g.y))*(1.-smoothstep(.1,.4,max(w.x,w.y)));
  float a=st==5?.235+.10*n.y+.06*abs(n.x):.09+.05*n.y;if(st==6){float l=abs(fract(vW.z/4.)-.5);a+=.3*exp(-l*l*22.)*(side?1.:.6)*ug;}
  if(st==5&&!side&&n.y>.5)a+=.25*exp(-pow(abs(fract((vL.x+5.)/4.)-.5)*4.,2.));
  col=c*a*(1.-.4*ln)*vec3(1.,.99,.97);}
 else if(st==7){col=c*(amb*1.3+vec3(1.,.72,.42)*(.20*exp(-max(vW.y-44.,0.)/7.)+.05+.10*smoothstep(69.,73.,vW.y)));}
 else if(st==11){float y=max(vW.y-44.,0.);col=c*(amb*1.3+vec3(1.,.86,.66)*(vM.z+.42*exp(-y/3.5)+.30*smoothstep(24.,31.,y))*(.62+.38*abs(n.z)));}
 else if(st==22){vec2 q=vec2(u/.78,v/2.7);q.x+=.37*floor(q.y);vec2 w=fwidth(q),f=abs(fract(q)-.5);float ln=max(smoothstep(.5-w.x*1.3-.012,.5,f.x),smoothstep(.5-w.y*1.3-.006,.5,f.y))*(1.-smoothstep(.2,.6,max(w.x,w.y)));float hh=max(vW.y-(vW.z<-700.?44.:0.),0.);col=c*(.92+.16*h21(floor(q)+s))*(1.-.45*ln)*(amb*1.7+vec3(1.,.80,.58)*(.05+.30*exp(-hh/5.))+vec3(.7,.85,1.)*.05*(.5+.5*n.x));}
 else if(st==23){float a=atan(vL.z,vL.x)*4.774,b=vL.y/vS.y*13.;vec2 q=vec2(a+.5*mod(floor(b),2.),b);vec2 w=fwidth(vec2(a,b)),f=abs(fract(q)-.5);float ln=smoothstep(.42,.5,max(f.x,f.y))*(1.-smoothstep(.2,.6,w.y));col=c*(.9+.2*h21(floor(q)))*(1.-.35*ln)*(amb*1.9+vec3(1.,.78,.5)*(.10+.42*exp(-max(vW.y-5.,0.)/3.)));}
 else if(st==13){vec2 p=vW.xz,q=vec2(p.x/1.3,p.y/.65),w=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float ln=max(smoothstep(.5-w.x*1.5,.5,f.x),smoothstep(.5-w.y*1.5,.5,f.y))*(1.-smoothstep(.15,.5,max(w.x,w.y)));
  float d=p.x*.62+p.y*.78;float bd=smoothstep(.55,.5,abs(mod(d+8.,17.)-8.5));vec3 k=c*(.82+.3*h21(floor(q)))*(1.-.4*bd);col=k*(1.-.35*ln)*(amb*1.35+vec3(1.,.70,.38)*(.07+.55*yard(p)));if(uWet>.01){float pd=smoothstep(.40,.72,vn(p*1.3)*.7+vn(p*4.1)*.3);col=col*(1.-.35*uWet)+uWet*(.25+.75*pd)*(vec3(1.,.66,.32)*.13*yard(p)+uSkA*.6);}}
 else if(st==17){vec3 e=normalize(uCam-vW);float dist=length(uCam-vW),lf=mix(.5,smoothstep(.12,.42,vn(vW.xz*17.+vW.y*9.)*vn(vW.yx*vec2(21.,15.)+vW.z*8.)),smoothstep(34.,12.,dist)),lg=vn(vW.xz*5.+vW.y*6.);if(abs(dot(n,e))<.16+.30*lf&&dist<40.&&vS.y>.76)discard;
  vec3 m=normalize(n+(vec3(lf,vn(vW.zy*19.+vW.x*7.),lg)-.5)*1.5);if(!gl_FrontFacing)m=-m;col=c*(.35+.75*lf+.7*lg)*(vec3(.10,.125,.22)*uAmb*(.6+.5*m.y)*1.4+vec3(1.,.74,.40)*(.13+.95*yard(vW.xz))*(.30+.7*max(m.y,0.)+.3*max(m.z,0.)));}
 else if(st==18){vec2 q=side?vec2(u/.15,v/.05):vL.xz/.3;vec2 w=fwidth(q);float fd=1.-smoothstep(.25,.9,max(w.x,w.y));q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float ln=max(step(.47,f.x),step(.43,f.y));col=c*(1.+fd*(.13*(h21(floor(q))-.5)-.13*ln))*(amb*1.35+vec3(1.,.72,.42)*(.24*exp(-max(vW.y-44.,0.)/4.)+.05+.5*yard(vW.xz)*exp(-max(vW.y-44.,0.)/2.)));}
 else if(st>=14&&st<=20){vec3 L=room(vW,n);
  if(st==14)col=c*L;
  else if(st==19){vec2 p=vec2(u,v);float a=vn(vec2(p.x*26.,p.y*1.3)+vn(p*vec2(5.,.6))*3.);col=c*(.62+.75*a)*L;}
  else if(st==20){col=c*L+pow(max(dot(reflect(normalize(vW-uCam),n),normalize(vec3(.1,1.,-.2))),0.),18.)*vec3(.16,.13,.09);}
  else if(st==16){vec2 p=abs(vLn.x)>.5?vW.zy:abs(vLn.z)>.5?vW.xy:vW.xz;float k=vein(p*.8,30.)*.42+vein(p*2.1+4.,38.)*.22+smoothstep(.45,.75,fb(p*1.3))*.20;col=c*(1.-k)*L*1.05;}
  else {vec2 p=side?vec2(abs(vLn.x)>.5?vW.z:abs(vW.x+34.2),vW.y*1.15+3.):vec2(abs(vW.x+34.1)*.8,vW.z*.55);vec3 m=marble(p*(vW.z<-916.||vW.y>50.?2.3:1.15));float gl=1.,F0=.07;if(!side){bool in_=vW.y<50.&&abs(vW.x+34.1)<1.75&&vW.z>-915.6&&vW.z<-905.9;
    if(!in_){vec2 g=abs(fract(vW.xz/vec2(.6,1.2))-.5);float ln=max(smoothstep(.485,.5,g.x),smoothstep(.49,.5,g.y));m=vec3(.085,.088,.10)*(1.-.4*ln)*(.75+.5*fb(vW.xz*4.));gl=.42;}
    else {float j=max(smoothstep(.012,.004,abs(vW.x+34.1)),smoothstep(.496,.5,abs(fract((vW.z+905.9)/2.42)-.5)));m*=1.-.5*j;}}
   col=m*L*1.55;
   if(!side&&uRf.z>.5){vec3 d=normalize(vW-uCam);float F=F0+.75*pow(1.-max(-d.y,0.),3.2);vec2 uv=gl_FragCoord.xy/uRf.xy;float rg=gl>.9?.0016:.006;vec3 rs=vec3(0);float ws=0.;for(int i=-2;i<=2;i++)for(int j=-1;j<=1;j++){float k=exp(-float(i*i)*.25-float(j*j)*.4);rs+=min(textureLod(uRef,clamp(uv+vec2(float(j)*rg*.7,float(i)*rg),.002,.998),0.).rgb,vec3(2.))*k;ws+=k;}col+=rs/ws*F*gl;}
   else if(side)col+=L*.02;}}
 else if(st==8){float w=vn(vW.xz*1.6+uTime*.35)*.5+vn(vW.xz*3.1-uTime*.3)*.5;col=c*(.55+.9*pow(w,2.));}
 else if(st==3){ // 列車
  vec3 body=vec3(.66,.7,.76);col=body*(amb*(1.6-.95*ug)+.07);
  if(abs(vLn.x)>.5){float d=mod(u,4.33);float door=step(1.55,d)*step(d,2.8);float win=smoothstep(1.02,1.08,v)*smoothstep(2.12,2.06,v);
   float fr=door>.5?step(.08,abs(d-2.17))*step(abs(d-2.17),.52):step(.16,abs(d-(d<2.?0.:4.33)));
   float ppl=step(.55,h21(vec2(floor(u/.45),s)))*step(v,1.32+.3*h11(floor(u/.45)+s));
   vec3 inn=vec3(1.,.88,.68)*(.78-.55*ppl);col=mix(col,inn,win*fr);
   col=mix(col,vec3(.06,.32,.95)*1.0,smoothstep(.46,.5,v)*smoothstep(.8,.76,v));
   col=mix(col,vec3(.7,.78,.9)*.9,smoothstep(2.4,2.44,v)*smoothstep(2.52,2.48,v)); }
  else if(abs(vLn.z)>.5){float ax=abs(vL.x);col=mix(col,vec3(.06,.32,.95),step(v,.9));col=mix(col,vec3(.05,.07,.1)+vec3(.25,.22,.17)*step(v,1.7),step(1.05,v)*step(v,2.25)*step(ax,.95));
   float l=smoothstep(.2,.12,length(vec2(ax-.78,v-.62)));col+=l*(vLn.z<0.?vec3(1.,.95,.85)*5.:vec3(1.,.05,.03)*3.);} }
 else if(!side){col=c*amb*.8;}
 else { // 大樓
  float k=h11(s*7.3+1.),cw=st==12?1.15:st==21?1.02:st==24?1.3:st==2?.85:st==10?1.08:st==4?1.5:mix(.85,1.9,k);vec2 q=vec2(u/cw,v);vec2 w=fwidth(q);float ld=exp2(floor(log2(max(max(w.x,w.y)*2.6,1.))));ld=min(ld,8.);q/=ld;w/=ld;if(st==21&&ld<1.5)q.x+=.5*mod(floor(q.y/8.),2.);vec2 id=floor(q),f=fract(q);float far=smoothstep(.45,1.,max(w.x,w.y));float nr=1.-smoothstep(1.,2.,ld);
  vec2 m=st==12?vec2(.035,.10):st==21?vec2(.17,.17):st==24?vec2(.03,.30):st==2?vec2(.08,.18):st==10?vec2(.05,.17):st==4?vec2(.17,.24):k>.6?vec2(.03,.27):vec2(.2,.25);
  float win=bx(f,m,max(w*.6,vec2(.01)));
  float r=h31(vec3(id,s+face)),r2=h31(vec3(id.yx,s*1.7+face)),fl=h21(vec2(id.y,s+3.));
  float lit=vM.y*(st==0?(fl<.22?1.7:.75):1.);float on=step(r,lit);
  float cool=st==12?.6:st==21?.42:st==24?.5:st==4||st==10?.14:st==2?.8:mix(.15,.75,h11(s*3.1));
  vec3 wc=mix(vec3(1.,.62,.27),st==2?vec3(.72,1.,.86):vec3(.72,.87,1.),step(r2,cool));
  vec3 avgc=mix(vec3(1.,.62,.27),st==2?vec3(.72,1.,.86):vec3(.72,.87,1.),cool);
  float it=.18+.95*r2*r2+.25*step(.93,fract(r*37.));it*=.75+.25*f.y;
  float cl=min(max(w.x,w.y)*8.,1.);it*=mix((1.-.55*smoothstep(.03,.015,abs(f.x-.5)))*(.72+.28*step(h11(r*91.)*.55,abs(f.x-.5)*1.6))*(1.-.35*step(.5,h11(r*57.))*step(.62,f.y)),1.,cl);it*=mix(.8,1.,nr);
  vec3 e=mix(on*win*wc*it,avgc*vM.y*.5*(1.-2.*m.x)*(1.-2.*m.y)*(.6+.8*fl),far);
  vec3 wall=c*(amb+vec3(1.,.58,.26)*.34*exp(-v/4.5)*(st==2?.4:1.));
  if(st==10)wall=c*(amb*1.35+vec3(1.,.72,.42)*(.16*exp(-v/5.)+.05+.10*smoothstep(22.,27.,v)));
  if(st==21||st==24){float hh=max(vW.y-(vW.z<-700.?44.:0.),0.);wall=c*(amb*1.55+vec3(1.,.82,.6)*(.055+.26*exp(-hh/9.)));}
  if(st==12)wall=c*(amb*2.2+.04)+vec3(.05,.07,.12)*pow(max(n.x*.4+.5,0.),2.)*.5;
  wall=mix(wall,st==12?vec3(.014,.022,.045):st==10?vec3(.012,.017,.034):wall*.45+vec3(.006,.009,.016),win*(1.-far));
  col=wall+e;
  if(st==0&&v<3.3&&v>1.){float g=u/2.7,sg=floor(g),hs=h31(vec3(sg,s,face));vec3 pc=hs<.3?vec3(1.,.8,.5):hs<.5?vec3(.75,.92,1.):hs<.65?vec3(1.,.35,.25):hs<.8?vec3(.4,1.,.6):vec3(1.,.9,.7);
   float a=step(.05,fract(g))*step(fract(g),.95),shop=step(1.1,v)*step(v,2.6),bnd=step(2.65,v)*step(v,3.25);
   col=mix(col,pc*(shop*(.55+.35*h21(floor(vec2(u*2.6,v*3.))))+bnd*.85)*step(hs,.86)*a,(1.-far)*step(.1,shop+bnd));}
  if(st==2){float t=v/vS.y;col+=uDay*(.10+.26*t*t)*smoothstep(20.,60.,vW.y);col+=vec3(.7,1.,.85)*.03;
    float edge=min(u,(abs(vLn.x)>.5?vS.z:vS.x)-u);col*=.8+.2*smoothstep(0.,1.,edge);}
  if(st==4)col+=c*vec3(1.,.7,.4)*.16*exp(-v/6.);
 }
 o=vec4(fog(col,vW),1);}`],
land:[COMMON+`layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;out vec3 vW,vN;out float vK;void main(){vW=aP;vN=aN.xyz;vK=aN.w;gl_Position=uVP*vec4(aP,1);}`,
COMMON+`in vec3 vW,vN;in float vK;out vec4 o;
vec3 lane(float c,float a,float id){ // c:橫向 a:沿路
 vec3 e=vec3(0);float side=sign(c),x=abs(abs(c)-2.4),sp=(side>0.?-1.:1.)*(8.+4.*h11(id+3.));float g=(a-uTime*sp)/8.;float r=h21(vec2(floor(g),id+side));
 float d=abs(fract(g)-.5)*8.;float on=step(a<-760.||id>30.&&vW.z<-760.?.8:.52,r)*exp(-x*x*1.6);return side>0.?vec3(1.,.07,.04)*on*exp(-d*d*.7)*1.2:vec3(1.,.9,.72)*on*exp(-d*d*.35)*.9;}
void main(){
 vec2 p=vW.xz;if(p.x>-3.2&&p.x<3.2&&p.y<-112.&&p.y>-131.)discard;if(p.x>-3.1&&p.x<8.6&&p.y<-291.&&p.y>-312.)discard;
 vec3 n=normalize(vN);vec3 amb=vec3(.10,.125,.22)*uAmb;
 vec3 wild=mix(vec3(.05,.075,.05),vec3(.03,.05,.035),vn(p*.4))*(amb*1.6*(.4+.6*n.y));
 float cx=mod(p.x+18.,36.)-18.,cz=mod(p.y+18.,36.)-18.;float ix=floor((p.x+18.)/36.),iz=floor((p.y+18.)/36.);float ax=abs(cx),az=abs(cz);
 float fw=max(length(dFdx(p)),length(dFdy(p)));float far=smoothstep(1.2,7.,fw);
 bool ns=ax<5.,ew=az<5.;vec3 col;
 vec3 am=vec3(1.,.55,.22);float lz=mod(p.y+6.,12.)-6.,lx=mod(p.x+6.,12.)-6.;
 float pool=exp(-(lz*lz+(ax-4.6)*(ax-4.6))/9.)+exp(-(lx*lx+(az-4.6)*(az-4.6))/9.);
 vec2 tg=abs(fract(p*.5)-.5);float tl=1.-.35*smoothstep(.46,.5,max(tg.x,tg.y))*(1.-smoothstep(.1,.5,fw));bool park=p.y<-770.&&p.y>-950.&&ax>6.4&&az>6.4&&p.x>-80.&&p.x<33.;
 vec3 base=(ns||ew)?vec3(.075,.078,.09):vec3(.13,.125,.12)*tl;if(park){float path=smoothstep(1.5,1.2,abs(abs(cx-cz*.6)-0.));base=mix(vec3(.045,.085,.04)*(.7+.6*vn(p*1.7)),vec3(.2,.17,.13),path);}
 col=base*(amb+am*(.35+2.6*pool));
 if(ns&&!ew){bool main=ix==0.&&p.y>-112.&&p.y<135.;float ln=step(ax,.12)*step(.5,fract(p.y/4.));float zb=step(5.6,az)*step(az,7.6)*step(.5,fract(p.x*.8));col+=vec3(.75,.7,.6)*(ln+zb*.8)*(.06+.35*pool);if(!main)col+=lane(cx,p.y,ix);}
 if(ew&&!ns){float zb=step(5.6,ax)*step(ax,7.6)*step(.5,fract(p.y*.8));col+=vec3(.75,.7,.6)*zb*(.05+.3*pool);col+=lane(-cz,p.x,iz+40.);}
 if(uWet>.01){float pd=smoothstep(.40,.72,vn(p*.9)*.7+vn(p*3.1)*.3);vec3 e=normalize(uCam-vW);float gr=pow(1.-max(e.y,0.),3.);col*=1.-.4*uWet;col+=uWet*(.3+.7*pd)*(am*(.10+.55*pool)*(.25+.75*gr)+skyBase(vec3(0.,.25,-1.))*(.3+gr));}
 vec3 av=am*.055+vec3(.02);if(ax<6.||az<6.)av+=am*.13;col=mix(col,av,far);
 o=vec4(fog(mix(wild,col,smoothstep(.4,.6,vK)),vW),1);}`],
tex:[COMMON+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aU;out vec3 vW;out vec3 vU;void main(){vW=aP;vU=aU;vec3 p=aP;if(aU.z>.5)p.x+=sin(uTime*.9+aP.z*.7+aP.x)*.05*(1.-fract(aU.y*4.));gl_Position=uVP*vec4(p,1);}`,
COMMON+`in vec3 vW,vU;uniform sampler2D uT;out vec4 o;void main(){if(vW.y<uClip)discard;vec4 t=texture(uT,vU.xy);if(t.a<.45)discard;vec3 c=t.rgb/max(t.a,.01);c=pow(c,vec3(2.2))*(vU.z>.2&&vU.z<.4?.62:1.);
 if(vU.z<.5)c=c*(1.15-.5*smoothstep(.45,.9,dot(c,vec3(.33))))+.004;else{float street=smoothstep(12.,0.,vW.y)*.5+smoothstep(56.,44.,vW.y)*step(43.,vW.y)*.45*step(vW.z,-760.);c*=vec3(.32,.4,.62)*uAmb+vec3(1.,.6,.3)*2.4*street;}
 o=vec4(fog(c,vW),1);}`],
pts:[COMMON+`layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform float uPx;out vec3 vC;out float vY;
void main(){vec3 p=a0.xyz;float k=1.;if(a1.w>1.5){float q=mod(a2.x+uTime*a2.y,a2.z)-a2.z*.5;p.z+=q;k=smoothstep(0.,8.,a2.z*.5-abs(q));}else if(a1.w>.5)k=.15+.85*smoothstep(.2,.9,sin(uTime*2.2+a2.x));
 vY=p.y;gl_Position=uVP*vec4(p,1);float s=a0.w*2.2*uPx/max(gl_Position.w,.1);float m=max(s,1.6);k*=min(1.,pow(s/m,1.2)+.08);gl_PointSize=min(m,420.);float l=length(p-uCam);k*=exp(-pow(l*uFog*.8,2.))*smoothstep(1.,7.,l);vC=(a1.r<-.5?a1.g+a1.b*uDay:a1.rgb)*k;}`,
COMMON+`in vec3 vC;in float vY;out vec4 o;void main(){if(vY<uClip)discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float g=pow(1.-r,2.);o=vec4(vC*(g*.35+exp(-r*26.)*2.2),0);}`],
sky:[`#version 300 es
layout(location=0) in vec2 aP;out vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,1.,1);}`,
COMMON+`in vec2 vP;uniform vec3 uR,uU,uF,uCld,uMd;uniform vec2 uTan,uMoon;out vec4 o;
void main(){vec3 d=normalize(uF+uR*vP.x*uTan.x+uU*vP.y*uTan.y);if(uClip>-50.)d.y=-d.y;vec3 c=skyBase(d);
 if(d.y>0.){vec2 q=d.xz/(d.y+.12);float n=vn(q*1.3+uTime*.006)*.5+vn(q*2.9+4.)*.28+vn(q*6.1)*.15+vn(q*13.)*.07;float cl=smoothstep(.46-.34*uSky.w,.8-.2*uSky.w,n)*smoothstep(.0,.12,d.y);c+=cl*(uCld*exp(-d.y*3.2)+uCld*.12+vec3(-.0008,.0034,.0119));
  vec3 g=floor(d*190.);float s=step(.9972,h31(g))*uSky.z;vec3 l=fract(d*190.)-.5;c+=s*exp(-dot(l,l)*22.)*(1.-cl)*smoothstep(.08,.4,d.y)*vec3(.6,.68,.85)*(.4+h31(g+7.));}
 vec3 md=normalize(uMd);float m=1.-(1.-dot(d,md))/(uMoon.y*uMoon.y);c+=uMoon.x*vec3(1.,.9,.72)*(smoothstep(.99985,.99990,m)*1.5*(.75+.25*vn(d.xy*260.))+.10*exp((m-1.)*2400.)+.035*exp((m-1.)*190.));
 o=vec4(c,1);}`],
water:[COMMON+`layout(location=0) in vec3 aP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1);}`,
COMMON+`in vec3 vW;uniform sampler2D uT;uniform vec2 uRes;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 d=vW-uCam;float l=length(d);
 float n=vn(vW.xz*vec2(.35,.9)+vec2(uTime*.25,uTime*.5))-.5,n2=vn(vW.xz*vec2(1.1,2.6)-uTime*.7)-.5;vec2 of=vec2(n*.014+n2*.006,n*.03+n2*.016)*clamp(60./l,.25,1.6);vec3 c=vec3(0);float w=0.;
 for(int i=-4;i<=4;i++){float k=exp(-float(i*i)*.09);c+=texture(uT,clamp(uv+of+vec2(0,float(i)*.0085*(1.+n)),.002,.998)).rgb*k;w+=k;}
 float fr=.32+.6*pow(1.-abs(d.y)/l,4.);o=vec4(fog(c/w*fr+vec3(.003,.007,.014),vW),1);}`],
rain:[COMMON+`uniform float uAmt;out vec3 vC;out float vY;
void main(){float id=float(gl_VertexID/2),e=float(gl_VertexID&1);vec3 r=vec3(h11(id+.5),h11(id*1.7+91.),h11(id*2.3+37.)),b=vec3(26.,18.,26.);vec3 p=r*b;p.y-=uTime*(17.+6.*r.x);p.x+=uTime*1.1;
 p=uCam+mod(p-uCam,b)-b*.5;p.y+=e*(.42+.3*r.z);p.x-=e*.03;vY=p.y;float l=length(p-uCam);bool in_=p.z<-904.6&&p.z>-920.&&p.x<-30.3&&p.x>-41.&&p.y<74.;
 vC=vec3(.62,.72,.95)*uAmt*(.10+.16*r.y)*smoothstep(.6,2.5,l)*smoothstep(13.,7.,l)*(in_?0.:1.)*(.4+.6*e);gl_Position=uVP*vec4(p,1);}`,
COMMON+`in vec3 vC;in float vY;out vec4 o;void main(){if(vY<uClip)discard;o=vec4(vC,0);}`],
fw:[COMMON+`uniform vec4 uO,uK;uniform float uPx,uSh;uniform vec3 uR,uU;out vec3 vC;out float vY;
void main(){int i=gl_VertexID/4;float lag=float(gl_VertexID%4),f=float(i),a=uO.w-lag*.055;vec3 p=uO.xyz;float k,s;
 if(uO.w<0.){a=uO.w-f*.012-lag*.004;float q=-a/.9;p.y-=uK.w*2.6*q*q;p.x+=sin(q*9.)*.25;k=i<24&&a>-.9?.55*(1.-f/24.):0.;s=uK.w*.022;}
 else{float z=h11(f*1.31+uO.x)*2.-1.,an=6.2832*h11(f*2.17+uO.y);vec3 d=vec3(sqrt(1.-z*z)*vec2(cos(an),sin(an)),z).xzy;float v=.72+.28*h11(f+.7);float g=.12;if(uSh>2.5){v=.55+.45*h11(f+.7);g=.34;}else if(uSh>1.5){float t=6.2832*(f+h11(f)*.7)/140.,st=sin(t),ct=cos(t);d=uR*(st*st*st)+uU*((13.*ct-5.*cos(2.*t)-2.*cos(3.*t)-cos(4.*t))/16.+.1);v=mix(.93,1.,h11(f+.3))*(h11(f+4.)>.8?.55:1.);g=.05;}else if(uSh>.5){float t=an;bool in2=h11(f+9.)>.68;d=in2?d*.42:uR*cos(t)+uU*sin(t)*.42+cross(uR,uU)*sin(t)*.9;v=in2?1.:.95+.05*h11(f);}a=max(a,0.);
  p+=d*uK.w*v*(1.-exp(-a*2.7));p.y-=uK.w*g*a*a;k=smoothstep(2.6,.7,a)*(1.-lag*.22);k*=mix(1.,.25+1.5*step(.55,h11(f+floor(uTime*18.))),smoothstep(1.,1.7,a));s=uK.w*.036*(1.-lag*.14);}
 vY=p.y;gl_Position=uVP*vec4(p,1);float px=s*2.2*uPx/max(gl_Position.w,.1),m=max(px,2.);k*=min(1.,px/m+.25);gl_PointSize=min(m,60.);vC=mix(vec3(1.,.95,.85),uK.rgb,smoothstep(.0,.35,uO.w))*k*1.5;}`,
COMMON+`in vec3 vC;in float vY;out vec4 o;void main(){if(vY<uClip)discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vC*(pow(1.-r,2.)*.5+exp(-r*12.)*1.6),0);}`],
post:[`#version 300 es
layout(location=0) in vec2 aP;out vec2 vP;void main(){vP=aP*.5+.5;gl_Position=vec4(aP,0,1);}`,
`#version 300 es
precision highp float;in vec2 vP;uniform sampler2D uA,uB,uC;uniform int uMode;uniform vec2 uD;uniform float uTime,uDim;out vec4 o;
void main(){ if(uMode==0){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.;c+=min(texture(uA,vP+q*uD).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.32,1.1,l),1);}
 else if(uMode==1){vec3 c=texture(uA,vP).rgb*.2042;c+=(texture(uA,vP+uD*1.41).rgb+texture(uA,vP-uD*1.41).rgb)*.3036*.95;c+=(texture(uA,vP+uD*3.3).rgb+texture(uA,vP-uD*3.3).rgb)*.0928*1.05;o=vec4(c,1);}
 else {vec3 c=texture(uA,vP).rgb+texture(uB,vP).rgb*.42+texture(uC,vP).rgb*.42;c*=1.25;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec2 q=vP-.5;c*=1.-dot(q,q)*.55;c*=uDim;float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*.018;o=vec4(c,1);} }`]
};

/* ───────── WebGL ───────── */
const cv=$('#city'), gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
let P={}, vao={}, count={}, atlasTex, fb=null, HF, MS=0, scale=1, dynBuf, FW=[], dyn=new Float32Array(FL*240), dynN=0;
// 室內材質很重，拆成另一支著色器，城市那支就不用陪著算
{ const cut=(t,a,b)=>{ const i=t.indexOf(a); return t.slice(0,i)+t.slice(t.indexOf(b,i)); }, [v,f]=SH.box; SH.lob=[v,f]; SH.box=[v,cut(cut(f,' else if(st==17)',' else if(st==18)'),' else if(st>=14&&st<=20)',' else if(st==8)')]; }
const INDOOR=new Set([14,15,16,17,19,20]);
function prog(k){ const p=gl.createProgram();
  SH[k].forEach((s,i)=>{ const h=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER); gl.shaderSource(h,s); gl.compileShader(h); if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw Error(k+(i?' fs ':' vs ')+gl.getShaderInfoLog(h)); gl.attachShader(p,h); });
  gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(k+' '+gl.getProgramInfoLog(p));
  const u={}; for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); } P[k]={p,u}; }
const buf=(d,t=gl.ARRAY_BUFFER,us=gl.STATIC_DRAW)=>{ const b=gl.createBuffer(); gl.bindBuffer(t,b); gl.bufferData(t,d,us); return b; };
const attr=(l,n,st,of,dv=0)=>{ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,n,gl.FLOAT,false,st*4,of*4); gl.vertexAttribDivisor(l,dv); };
const mkVao=(k,f)=>{ vao[k]=gl.createVertexArray(); gl.bindVertexArray(vao[k]); f(); gl.bindVertexArray(null); };

const lan=new Boxes();
function buildLanterns(){ // 過年才掛出來
  const one=(x,y,z,k)=>{ lan.add(x,y,z,.95*k,.78*k,.95*k,{c:[1,.085,.03],style:1,em:.85,seed:1}); lan.add(x,y+.74*k,z,.36*k,.12*k,.36*k,{c:[1,.72,.22],style:1,em:.6,seed:1}); lan.add(x,y-.05*k,z,.36*k,.12*k,.36*k,{c:[1,.72,.22],style:1,em:.6,seed:1}); lan.add(x,y-.55*k,z,.07*k,.56*k,.07*k,{c:[1,.12,.04],style:1,em:.5,seed:1}); };
  const row=(x0,x1,y,z,n,k,sag)=>{ for(let i=0;i<n;i++){ const u=(i+.5)/n; one(x0+(x1-x0)*u,y-sag*4*u*(1-u)-.85*k,z,k); } for(let i=0;i<24;i++){ const u=(i+.5)/24; lan.add(x0+(x1-x0)*u,y-sag*4*u*(1-u),z,Math.abs(x1-x0)/22,.05,.05,{c:[.12,.03,.02],style:1,em:.1,seed:1}); } };
  for(const z of [72,60,48,36,24,12,0]) row(-9.6,8.6,11.4,z,8,1,1.1);
  for(const s of [-1,1]) for(const x of [2.75,6.3]) one(s*x,3.6,-78.9,.9);
  for(const z of [-889,-896]) row(-41,-27,PL+4.6,z,8,.55,.55); row(-37.4,-30.6,PL+3.3,-903.9,6,.5,.18);
  row(23,31,PL+5,-892,6,.6,.4); row(23,31,PL+5,-906,6,.6,.4); }
function initGL(){
  Object.keys(SH).forEach(prog);
  HF=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const s=gl.getInternalformatParameter(gl.RENDERBUFFER,HF?gl.RGBA16F:gl.RGBA8,gl.SAMPLES); MS=s&&s.length?Math.min(4,s[0]):0;
  const cube=[]; for (const [n,a,b] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]])
    for (const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) { const p=[0,1,2].map(k=>(n[k]+a[k]*i+b[k]*j)*.5); cube.push(p[0],p[1]+.5,p[2],...n); }
  const cb=buf(new Float32Array(cube));
  const boxV=ib=>()=>{ gl.bindBuffer(gl.ARRAY_BUFFER,cb); attr(0,3,6,0); attr(1,3,6,3); gl.bindBuffer(gl.ARRAY_BUFFER,ib); for(let i=0;i<4;i++) attr(2+i,4,FL,i*4,1); };
  const bins=new Map(); for(let i=0;i<W.a.length;i+=FL){ const a=W.a,k=Math.floor(a[i]/90)+','+Math.floor(a[i+2]/60)+(INDOOR.has(a[i+12])?'L':''); let b=bins.get(k); if(!b) bins.set(k,b={lob:INDOOR.has(a[i+12]),i:[],lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]}); b.i.push(i); const e=Math.hypot(a[i+4],a[i+6])/2,h=a[i+5]+(a[i+15]?e:0); [[a[i]-e,a[i+1]-(a[i+15]?e:0),a[i+2]-e],[a[i]+e,a[i+1]+h,a[i+2]+e]].forEach((p,s)=>p.forEach((v,j)=>{ s?b.hi[j]=Math.max(b.hi[j],v):b.lo[j]=Math.min(b.lo[j],v); })); }
  const sorted=new Float32Array(W.a.length); let at=0; for(const b of bins.values()){ b.s=at; b.n=b.i.length; for(const i of b.i){ for(let j=0;j<FL;j++) sorted[at*FL+j]=W.a[i+j]; at++; } b.i=null;  chunks.push(b); }
  const ib=buf(sorted); for(const b of chunks){ b.v=gl.createVertexArray(); gl.bindVertexArray(b.v); gl.bindBuffer(gl.ARRAY_BUFFER,cb); attr(0,3,6,0); attr(1,3,6,3); gl.bindBuffer(gl.ARRAY_BUFFER,ib); for(let i=0;i<4;i++) attr(2+i,4,FL,b.s*FL+i*4,1); } gl.bindVertexArray(null);
  { const v=[],P=(i,j)=>{ const a=i/6*Math.PI,b=j/12*Math.PI*2; return [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)]; }; for(let i=0;i<6;i++)for(let j=0;j<12;j++) for(const [a,b] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){ const q=P(i+a,j+b); v.push(q[0]*.5,q[1]*.5+.5,q[2]*.5,...q); }
    const sb=buf(new Float32Array(v)),round=(k,a)=>{ const ib2=buf(new Float32Array(a)); count[k]=a.length/FL; mkVao(k,()=>{ gl.bindBuffer(gl.ARRAY_BUFFER,sb); attr(0,3,6,0); attr(1,3,6,3); gl.bindBuffer(gl.ARRAY_BUFFER,ib2); for(let i=0;i<4;i++) attr(2+i,4,FL,i*4,1); }); }; count.sph=v.length/6; round('dm',dm.a); round('dmT',dmT.a); round('lan',lan.a); }
  dynBuf=buf(dyn,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW); mkVao('dyn',boxV(dynBuf));
  // 地形
  const v=[],ix=[],nx=100,nz=210,X=i=>-700+i*14,Z=j=>420-j*8;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){ const x=X(i),z=Z(j),h=ground(x,z),a=ground(x+2,z)-ground(x-2,z),b=ground(x,z+2)-ground(x,z-2),l=Math.hypot(a,4,b);
    const city=Math.abs(x)<415&&(z<150&&z>-334||z<-462&&z>-640||z<-768)?1:0; v.push(x,h,z,-a/l,4/l,-b/l,city); }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){ const a=j*(nx+1)+i,b=a+nx+1; ix.push(a,a+1,b,a+1,b+1,b); }
  mkVao('land',()=>{ buf(new Float32Array(v)); attr(0,3,7,0); attr(1,4,7,3); buf(new Uint32Array(ix),gl.ELEMENT_ARRAY_BUFFER); }); count.land=ix.length;
  mkVao('tex',()=>{ buf(new Float32Array(quads)); attr(0,3,6,0); attr(1,3,6,3); }); count.tex=quads.length/6;
  mkVao('pts',()=>{ buf(new Float32Array(glow)); attr(0,4,12,0); attr(1,4,12,4); attr(2,4,12,8); }); count.pts=glow.length/12;
  mkVao('nil',()=>{});
  mkVao('tri',()=>{ buf(new Float32Array([-1,-1,3,-1,-1,3])); attr(0,2,2,0); });
  mkVao('water',()=>{ buf(new Float32Array([-700,-1.4,-335,-700,-1.4,-468,700,-1.4,-335,700,-1.4,-335,-700,-1.4,-468,700,-1.4,-468])); attr(0,3,3,0); });
  atlasTex=gl.createTexture();
}
function upAtlas(){ const c=document.createElement('canvas'); c.width=AS; c.height=AH; drawAtlas(c); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,atlasTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); const an=gl.getExtension('EXT_texture_filter_anisotropic'); if(an) gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4); }
function target(w,h,depth){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,HF?gl.RGBA16F:gl.RGBA8,w,h); for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,a,b);
  const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); let d; if(depth){ d=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d); } return {t,f,d,w,h}; }
function sizeGL(){
  const dpr=Math.min(devicePixelRatio||1,small()?1.6:1.5)*scale, w=Math.max(2,Math.round(innerWidth*dpr)), h=Math.max(2,Math.round(innerHeight*dpr));
  if(fb&&fb.w===w&&fb.h===h) return; cv.width=w; cv.height=h;
  if(fb){ for(const k of ['main','a1','b1','a2','b2','ref']){ gl.deleteTexture(fb[k].t); gl.deleteFramebuffer(fb[k].f); if(fb[k].d) gl.deleteRenderbuffer(fb[k].d); } gl.deleteFramebuffer(fb.ms); gl.deleteRenderbuffer(fb.mc); gl.deleteRenderbuffer(fb.md); }
  fb={w,h,main:target(w,h,!MS)}; const q=(n)=>[Math.max(1,w/n|0),Math.max(1,h/n|0)];
  fb.a1=target(...q(4)); fb.b1=target(...q(4)); fb.a2=target(...q(14)); fb.b2=target(...q(14)); fb.ref=target(...q(2),true);
  if(MS){ fb.ms=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ms); fb.mc=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,fb.mc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,MS,HF?gl.RGBA16F:gl.RGBA8,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,fb.mc);
    fb.md=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,fb.md); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,MS,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,fb.md); }
}

/* ───────── 鏡頭與列車 ───────── */
// t, x, y, z, 左右角, 俯仰, 視角, 霧
const CAM=[
 [0,   -2.7,3.3,-54, 149,22, 66,.0014],
 [.45, -2.9,7,-47,   162,18, 62,.0014],
 [.88, -7, 23,-38,  188, 1, 58,.0014],
 [1.3, -17,37,-8,   148, 4, 60,.0014],
 [1.7, -30,43,26,    88, 8, 62,.0014],
 [2.05,-26,36,76,    40, 0, 56,.0015],
 [2.4, -8, 17,108,   10, 2, 58,.0017],
 [2.75, .4, 8.4,74,  3,14, 62,.0018],
 [3.25, .8, 7.2,34,-22, 4, 62,.0018],
 [3.65, .2, 6.6,0,   3, 3, 60,.0018],
 [4.0,  0,  6.8,-22, 0, 3, 64,.0018],
 [4.6,  0,  5.2,-63, 0, 5, 58,.0018],
 [5.0,  0,  4.4,-84, 0, 3, 56,.002],
 [5.4,  0, 3.6,-104, 0,-5, 55,.002],
 [5.85, 0,-9.4,-147, 0,-5, 60,.0015],
 [6.3,-.8,-9.5,-186,15, 0, 60,.0015],
 [6.75, 0,-9.6,-240, 6, 0, 62,.0015],
 [7.1,  0,-2,-296,   0, 6, 60,.0015],
 [7.35,-8,17,-344,  10, 0, 56,.0014],
 [7.7,-34,20,-410, 80,-3, 50,.0012],
 [8.05,-56,17,-468,158,-1, 46,.0010],
 [8.27,-52,22,-500,120,-3, 46,.0012],
 [8.65,-34,25,-552, 46,-7, 52,.0014],
 [9.02,-30,44,-632, 28,-3, 52,.0014],
 [9.45,-16,61,-706, 57,-8, 48,.0013],
 [9.86,-27,58,-756, 37, 5, 56,.0012],
 [10.16,-24,51,-770,-46,-2, 58,.0013],
 [10.48,-29,47.3,-821,-54, 9, 66,.0013],
 [10.85,-7,56,-843, -10, 4, 58,.0013],
 [11.15,-17,46.6,-876,  7,10, 66,.0013],
 [11.5, 22,48,-884,  12,14, 62,.0013],
 [11.86,29.5,46.3,-914,-78,13, 66,.0013],
 [12.2, 24,46,-927.6,-88, 5, 62,.0013],
 [12.5,  9,45.7,-928.2,-90, 1, 64,.0013],
 [12.85,-2.5,46.1,-926,-103, 9, 64,.0013],
 [13.05,-12.5,46,-920,-96, 9, 64,.0013],
 [13.28,-20.2,45.9,-906,-52, 7, 62,.0013],
 [13.51,-26.5,45.6,-892.5,-30, 4, 60,.0013],
 [13.77,-33.7,45.3,-902.6,-3, 1, 60,.0013],
 [14.05,-34,45.25,-906.6,-1, 2, 62,.0013],
 [14.32,-35.2,45.15,-911.9,-11, 1, 64,.0013],
 [14.54,-36.42,45.1,-915.1, 11, 0, 68,.0013],
 [14.74,-36.2,45.1,-916.42, 62, 0, 70,.0013],
 [14.94,-35.25,45.1,-916.12, 44, 0, 70,.0013],
 [15.12,-34.5,45.1,-916.45, 8, 0, 66,.0013],
 [15.26,-34.4,45.1,-917.8,  2, 0, 66,.0013],
 [15.38,-34.4,45.12,-917.95,176, 7, 70,.0013],
 [15.78,-34.4,59.15,-915.45,180, 5, 70,.0013],
 [15.9,-34.45,59.15,-914.2,212, 0, 70,.0013],
 [16.0,-35.3,59.15,-914.0,270, 0, 72,.0013],
 [16.13,-36.1,59.15,-914.1,316, 0, 72,.0013],
 [16.32,-36.2,59.15,-913.6,206, 0, 72,.0013],
 [16.5, -36.1,59.15,-912.3,208, 0, 72,.0013],
 [16.68,-35.92,59.12,-911.05,266,0, 70,.0013],
 [16.8, -36.1,59.12,-911.0,270, 0, 68,.0013],
 [16.95,-37.3,59.12,-911.0,270, 0, 64,.0013],
 [16.97,-33,76.4,-915,180,-1,38,.0006],
 [17.3, -33,77.15,-913.4,179.2,-1.4,32,.00050],
];
const TRAIN=[[0,-190],[6.25,-190],[6.75,-264],[7.1,-318],[7.35,-350],[7.7,-368],[8.05,-404],[8.27,-452],[8.65,-560],[9.05,-660],[9.5,-770],[9.95,-845],[16,-845]];
function curve(K,t,j){ // 單調三次內插，不會衝過頭
  const n=K.length; if(t<=K[0][0]) return K[0][j]; if(t>=K[n-1][0]) return K[n-1][j]; let i=0; while(t>K[i+1][0]) i++;
  const sl=k=>(K[k+1][j]-K[k][j])/(K[k+1][0]-K[k][0]); const tan=k=>{ if(k===0||k===n-1) return 0; const a=sl(k-1),b=sl(k); if(a*b<=0) return 0; const h0=K[k][0]-K[k-1][0],h1=K[k+1][0]-K[k][0]; return 3*(h0+h1)/((2*h1+h0)/a+(h1+2*h0)/b); };
  const h=K[i+1][0]-K[i][0],u=(t-K[i][0])/h,u2=u*u,u3=u2*u; return (2*u3-3*u2+1)*K[i][j]+(u3-2*u2+u)*h*tan(i)+(-2*u3+3*u2)*K[i+1][j]+(u3-u2)*h*tan(i+1);
}
const cam={};
function setCam(t,time){
  const g=j=>curve(CAM,t,j); let x=g(1),y=g(2),z=g(3),yaw=g(4),pit=g(5),fov=g(6);
  if(z<-100&&z>-330&&t<7.45){ // 地下段貼著坡道走
    const f=z>-236?shaftY(z)+2.7:rail(z)+4, k=Math.min(S((-100-z)/12),S((z+330)/30)); y=y*(1-k)+f*k; }
  const as=innerWidth/innerHeight; yaw+=look.x; pit=clamp(pit+look.y,-40,45); cam.top=t>16.96; cam.fest=FEST(); cam.rain=E.O[3]*outside(t);
  if(as<1){ yaw+=(1-as)*(t<1.6?16*(1-S((t-.3)/.8)):0); if(t>16.96) yaw+=(1-as)*1.5; }
  if(!RM){ const q=t>14.4&&t<16.96?.15:1; x+=Math.sin(time*.23)*.12*q; y+=Math.sin(time*.31)*.09*q; yaw+=Math.sin(time*.17)*.12; }
  if(DRV.on){ [x,y,z,yaw,pit,fov]=driveCam(); if(!RM){ const q=DRV.v/VMAX; x+=Math.sin(time*7.3)*.012*q; y+=Math.sin(time*11.7)*.014*q; } }
  if(t>15.38&&t<15.78) z=liftZ(t)-.23; cam.n=t>12&&t<16.96?(t>14.4?.05:.1):.25; cam.up=t>15.78&&t<16.96;
  const tv=Math.max(Math.tan(rad(fov)/2),Math.tan(rad(fov)/2)*.88/as), ty=rad(yaw),tp=rad(pit),sy=Math.sin(ty),cy=Math.cos(ty),sp=Math.sin(tp),cp=Math.cos(tp);
  Object.assign(cam,{x,y,z,as,tv,fog:g(7)*(1+(E.O[2]-1)*outside(t)),f:[sy*cp,sp,-cy*cp],r:[cy,0,sy],u:[-sy*sp,cp,cy*sp]});
  cam.vp=vp(false); }
function vp(mir){ const n=cam.n,f=2600,{r,u,tv,as}=cam,F=cam.f,m=(a)=>-(a[0]*cam.x+a[1]*cam.y+a[2]*cam.z);
  const X=[...r,m(r)].map(v=>v/(tv*as)),Y=[...u,m(u)].map(v=>v/tv),Wd=[...F,m(F)],A=(f+n)/(f-n),B=-2*f*n/(f-n),Zc=Wd.map((v,i)=>v*A+(i===3?B:0));
  const rows=[X,Y,Zc,Wd]; if(mir) for(const q of rows){ q[3]+=q[1]*2*cam.my; q[1]=-q[1]; }
  const o=new Float32Array(16); for(let i=0;i<4;i++)for(let j=0;j<4;j++) o[j*4+i]=rows[i][j]; return o; }
function project(x,y,z){ const m=cam.vp,w=m[3]*x+m[7]*y+m[11]*z+m[15]; return [(.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth,(.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight,w]; }
const HOMEWIN=[C1.x+4.05,PL+15.24,C1.z+HB.d/2-.08];
function setDyn(t,time){ const d=new Boxes();
  if(t<5.65) for(const c of cars){ c.z=undefined; const q=((c.ph+time*c.sp)%250+250)%250-125,z=10+q; if(Math.abs(q)>118||Math.abs(z-cam.z)>150) continue; c.z=z; const y=hopY(c); d.add(c.x,y+.22,z,1.25,.52,3.2,{style:1,c:c.col,em:.1,seed:1}); d.add(c.x,y+.72,z+.1,1.1,.44,1.7,{style:1,c:[.03,.035,.05],em:.1,seed:1,taper:.86}); if(c.col[0]>.9) d.add(c.x,y+1.16,z+.1,.4,.14,.2,{style:1,c:[1,.75,.2],em:1.2,seed:1}); } const zc=DRV.on?DRV.nose+NOSE:curve(TRAIN,t,1); if(DRV.on) driveBoxes(d);
  if(!DRV.on) for(let i=0;i<4;i++){ const z=zc+(i-1.5)*13.3,a=z-6,b=z+6; d.add(trackX(z),rail(z)+.35,z,2.3,2.75,13,{style:3,seed:i*9+2,yaw:Math.atan2(trackX(a)-trackX(b),12),pitch:Math.atan2(rail(a)-rail(b),12)}); }
  if(t>5.2&&t<6.5) { const o=Math.max(S((t-5.84)/.07),S(act.card*1.6)); for(const [x,k] of [[0,o],[-2.15,0],[2.08,0]]) for(const s of [-1,1]) { const w=.8*(1-.94*k); d.add(x+s*(.88-w/2),-11.7,-157.6,w,.85,.07,{style:1,c:[.85,.12,.10],em:.32,seed:1}); }
    if(o>.02) d.add(1.1,-10.47,-156.35,.26,.02,.36,{style:1,c:[.25,1,.45],em:1.4*o,seed:1}); }
  if(act.lift>0&&t<15.4) d.add((LIFT.x+LIFT.x2)/2,PL+.25+.785,-917.095,.09,.09,.008,{style:1,c:[1,.72,.3],em:2.6,seed:1});
  const on=S((t-10.6)/.06); d.add(...HOMEWIN,1.5,.62,.3,{style:1,c:[1,.62,.24],em:.02+on*2.6}); if(t>13.4) dynCore(d,t); dynN=Math.min(240,d.a.length/FL); dyn.set(d.a.slice(0,dyn.length)); gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf); gl.bufferSubData(gl.ARRAY_BUFFER,0,dyn); }

function use(k,m,time,clip){ const q=P[k]; gl.useProgram(q.p); const u=q.u; u.uVP&&gl.uniformMatrix4fv(u.uVP,false,m); u.uCam&&gl.uniform3f(u.uCam,cam.x,cam.y,cam.z); u.uTime&&gl.uniform1f(u.uTime,time); u.uFog&&gl.uniform1f(u.uFog,cam.fog); u.uClip&&gl.uniform1f(u.uClip,clip); u.uDay&&gl.uniform3fv(u.uDay,lamp); u.uSkA&&gl.uniform3fv(u.uSkA,E.A); u.uSkB&&gl.uniform3fv(u.uSkB,E.B); u.uSkC&&gl.uniform3fv(u.uSkC,E.C); u.uAmb&&gl.uniform3fv(u.uAmb,E.M); u.uSky&&gl.uniform4fv(u.uSky,E.K); u.uWet&&gl.uniform1f(u.uWet,E.O[3]); return u; }
function seen(b,m){ let l=0,r=0,t=0,d=0,n=0; for(let i=0;i<8;i++){ const x=i&1?b.hi[0]:b.lo[0],y=i&2?b.hi[1]:b.lo[1],z=i&4?b.hi[2]:b.lo[2],X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[3]*x+m[7]*y+m[11]*z+m[15]; if(X<-w)l++; if(X>w)r++; if(Y<-w)d++; if(Y>w)t++; if(w<0)n++; } return l<8&&r<8&&t<8&&d<8&&n<8; }
function scene(m,time,clip,h){
  const mir=clip>-50; gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.frontFace(mir?gl.CW:gl.CCW);
  const vis=chunks.filter(b=>seen(b,m)),cubes=b=>{ gl.bindVertexArray(b.v); gl.drawArraysInstanced(gl.TRIANGLES,0,36,b.n); };
  use('box',m,time,clip); for(const b of vis) if(!b.lob) cubes(b); const dynD=()=>{ gl.bindVertexArray(vao.dyn); gl.drawArraysInstanced(gl.TRIANGLES,0,36,dynN); }; if(cam.z>=-740) dynD();
  if(cam.z<-740){ const u=use('lob',m,time,clip),on=cam.lob&&!mir; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,on?fb.ref.t:atlasTex); gl.uniform1i(u.uRef,3); gl.uniform3f(u.uRf,fb.w,fb.h,on?1:0); gl.activeTexture(gl.TEXTURE0);
    for(const b of vis) if(b.lob) cubes(b); dynD(); gl.disable(gl.CULL_FACE); gl.bindVertexArray(vao.dm); gl.drawArraysInstanced(gl.TRIANGLES,0,count.sph,count.dm); gl.enable(gl.CULL_FACE); }
  if(cam.z>-100&&!mir){ use('box',m,time,clip); gl.bindVertexArray(vao.dmT); gl.drawArraysInstanced(gl.TRIANGLES,0,count.sph,count.dmT); }
  if(cam.fest==='cny'){ use('box',m,time,clip); gl.bindVertexArray(vao.lan); gl.drawArraysInstanced(gl.TRIANGLES,0,count.sph,count.lan); }
  if(!mir){ use('land',m,time,clip); gl.bindVertexArray(vao.land); gl.drawElements(gl.TRIANGLES,count.land,gl.UNSIGNED_INT,0); }
  gl.disable(gl.CULL_FACE); const u=use('tex',m,time,clip); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,atlasTex); gl.uniform1i(u.uT,0); gl.bindVertexArray(vao.tex); gl.drawArrays(gl.TRIANGLES,0,count.tex);
  gl.frontFace(gl.CCW); const s=use('sky',m,time,clip); gl.uniform3fv(s.uR,cam.r); gl.uniform3fv(s.uU,cam.u); gl.uniform3fv(s.uF,cam.f); gl.uniform2f(s.uTan,cam.tv*cam.as,cam.tv); gl.uniform3fv(s.uCld,E.D); gl.uniform2f(s.uMoon,E.O[0],E.O[1]); gl.uniform3fv(s.uMd,cam.fest==='moon'&&cam.z>-880&&!cam.top?[.02,.20,-1]:[-.24,.172,1]); gl.bindVertexArray(vao.tri); gl.drawArrays(gl.TRIANGLES,0,3);
  if(!mir&&cam.river){ const w=use('water',m,time,clip); gl.bindTexture(gl.TEXTURE_2D,fb.ref.t); gl.uniform1i(w.uT,0); gl.uniform2f(w.uRes,fb.w,fb.h); gl.bindVertexArray(vao.water); gl.drawArrays(gl.TRIANGLES,0,6); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false); const p=use('pts',m,time,clip); gl.uniform1f(p.uPx,h/(2*cam.tv)); gl.bindVertexArray(vao.pts); gl.drawArrays(gl.POINTS,0,count.pts);
  gl.bindVertexArray(vao.nil); if(FW.length){ const q=use('fw',m,time,clip); gl.uniform1f(q.uPx,h/(2*cam.tv)); gl.uniform3fv(q.uR,cam.r); gl.uniform3fv(q.uU,cam.u); for(const f of FW){ gl.uniform1f(q.uSh,f.s||0); gl.uniform4f(q.uO,...f.o,f.a); gl.uniform4f(q.uK,...f.c,f.R); gl.drawArrays(gl.POINTS,0,560); } }
  if(!mir&&cam.rain>.01){ const q=use('rain',m,time,clip); gl.uniform1f(q.uAmt,cam.rain); gl.drawArrays(gl.LINES,0,3200); } gl.depthMask(true); gl.disable(gl.BLEND);
}
function pass(dst,mode,a,dx,dy,b,c,time=0,dim=1){ gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null); gl.viewport(0,0,dst?dst.w:fb.w,dst?dst.h:fb.h); const u=P.post.u; gl.useProgram(P.post.p); [a,b,c].forEach((x,i)=>{ if(x){ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,x.t); } }); gl.uniform1i(u.uA,0); gl.uniform1i(u.uB,b?1:0); gl.uniform1i(u.uC,c?2:0); gl.uniform1i(u.uMode,mode); gl.uniform2f(u.uD,dx,dy); gl.uniform1f(u.uTime,time); gl.uniform1f(u.uDim,dim); gl.drawArrays(gl.TRIANGLES,0,3); gl.activeTexture(gl.TEXTURE0); }
function draw(t,time){
  sizeGL(); setCam(t,time); setDyn(t,time); FW=shells(t,time).concat(UFW.length?userFW(t):[]); cam.my=-1.4; const lob=cam.up||cam.z<-894&&cam.y<PL+6&&cam.x<-26,fl=cam.up?UP:PL+.25; cam.lob=lob; cam.river=t>1.1&&t<2.7||(DRV.on?cam.z<-285:t>7.05&&t<9.6)||t>16.96;
  if(DRV.on?cam.z<-285&&cam.z>-470:t>7.05&&t<9.25){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ref.f); gl.viewport(0,0,fb.ref.w,fb.ref.h); scene(vp(true),time,-1.4,fb.ref.h); }
  else if(lob){ cam.my=fl; gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ref.f); gl.viewport(0,0,fb.ref.w,fb.ref.h); scene(vp(true),time,fl+.012,fb.ref.h); }
  else if(cam.river){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ref.f); gl.clearColor(.03,.03,.05,1); gl.clear(gl.COLOR_BUFFER_BIT); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,MS?fb.ms:fb.main.f); gl.viewport(0,0,fb.w,fb.h); scene(cam.vp,time,-99,fb.h);
  if(MS){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb.main.f); gl.blitFramebuffer(0,0,fb.w,fb.h,0,0,fb.w,fb.h,gl.COLOR_BUFFER_BIT,gl.NEAREST); }
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vao.tri); const {a1,b1,a2,b2}=fb;
  pass(a1,0,fb.main,1/fb.w,1/fb.h); pass(b1,1,a1,1/a1.w,0); pass(a1,1,b1,0,1/a1.h); pass(a2,1,a1,1/a1.w,1/a1.h); pass(b2,1,a2,1/a2.w,0); pass(a2,1,b2,0,1/a2.h); pass(b2,1,a2,1.8/a2.w,0); pass(a2,1,b2,0,1.8/a2.h);
  pass(null,2,fb.main,0,0,a1,a2,time); }

/* ───────── 介面 ───────── */
const ui={ hero:$('#hero'),fin:$('#final'),plate:$('#plate'),code:$('#code'),zh:$('#zh'),en:$('#en'),line:$('#line'),clock:$('#clock'),route:$('#route'),dot:$('#dot'),t101:$('#tag101'),thome:$('#tagHome'),warm:$('#warm') };
$('#day').textContent=`星期${DAY[0]}亮${DAY[1]}色`;
const maxScroll=()=>document.documentElement.scrollHeight-innerHeight;
const go=t=>{ unpin(); auto=true; scrollTo({top:t/T_END*maxScroll()*.985+1,behavior:RM?'auto':'smooth'}); };
const stopEls=STOPS.map(([t,n],i)=>{ const b=document.createElement('button'); b.type='button'; b.style.setProperty('--p',i/(STOPS.length-1)); b.innerHTML='<i></i><span></span>'; b.lastChild.textContent=n; b.onclick=()=>go(t); ui.route.append(b); return b; });
$('#again').onclick=()=>go(0);
const set=(el,k,v)=>{ if(el['_'+k]!==v){ el['_'+k]=v; if(k==='text') el.textContent=v; else el.style[k]=v; } };
const show=(el,on)=>{ if(el._on!==on){ el._on=on; el.classList.toggle('on',on); el.inert=!on; } };
const pinEls=PINS.map(q=>{ const e=document.createElement('div'); e.className='tag'; e.inert=true; e.innerHTML=`<div><b>${q[0]}</b><span>${q[1]}</span></div>`; ui.t101.after(e); return e; });
let plateNow=null, warmNow=0;
function hud(t){
  show(ui.hero,t<.62); show(ui.fin,t>17.08);
  let p=PLATES[0]; for(const q of PLATES) if(t>=q[0]) p=q;
  if(p!==plateNow){ plateNow=p; ui.plate.style.setProperty('--line',p[4]); ui.plate.classList.toggle('home',p[1]==='家'); ui.code.textContent=p[1]; ui.zh.textContent=p[2]; ui.en.textContent=p[3]; if(!RM) ui.plate.animate([{transform:'rotateX(-70deg)',opacity:.2},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'}); }
  show(ui.plate,t<16.9);
  const w=RM?0:S((t-16.82)/.1)*(1-S((t-16.985)/.13)); if(w!==warmNow){ warmNow=w; ui.warm.style.opacity=w.toFixed(3); }
  const l=LINES.find(q=>t>=q[0]&&t<q[1]); if(l) set(ui.line,'text',l[3]&&l[3][TOD()]||l[2]); show(ui.line,!!l);
  const m=WORD[TOD()][1]+Math.round(t/T_END*46); set(ui.clock,'text',`${m/60|0}:${String(m%60).padStart(2,'0')}`);
  let i=0; while(i<STOPS.length-2&&t>=STOPS[i+1][0]) i++; const f=clamp((t-STOPS[i][0])/(STOPS[i+1][0]-STOPS[i][0]),0,1),pos=(i+f)/(STOPS.length-1); ui.route.style.setProperty('--pos',pos.toFixed(4));
  const near=Math.round(pos*(STOPS.length-1)); stopEls.forEach((b,k)=>{ if(b._c!==(k===near)){ b._c=k===near; b.toggleAttribute('data-now',b._c); b._c?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'); } });
  const pin=(el,p,on)=>{ if(!on){ show(el,false); return; } const [x,y,w]=project(...p); show(el,on&&w>0&&x>0&&x<innerWidth&&(innerWidth>760||y<innerHeight-190)); if(w>0) el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  PINS.forEach((q,i)=>pin(pinEls[i],[q[2],q[3],q[4]],t>q[5]&&t<q[6]));
  pin(ui.t101,[25,innerWidth<760?70:62,18],t>.02&&t<1.2); pin(ui.thome,[HOMEWIN[0]+1.2,HOMEWIN[1]+.5,HOMEWIN[2]],t>10.64&&t<11.0);
}

/* ───────── 印章：路上十個發亮的圓點 ───────── */
const STAMPS=[ // 代號, 名稱, 提示, 位置, [從 t, 到 t], 顏色
  ['t101','台北 101','出了市政府站，抬頭就看得到。',[18,60,18],[.3,2.3],'#c4122f'],
  ['vie','威秀','信義區裡一排紅色的大柱子。',[-10.2,6.6,9],[2.6,3.5],'#c4122f'],
  ['free','自由廣場','穿過去之前，抬頭看牌樓。',[0,9.7,-79],[3.95,4.8],'#c4122f'],
  ['main','台北車站','出了自由廣場，正前方的紅色大屋頂。',[0,17,-168],[4.9,5.38],'#c4122f'],
  ['train','列車','月台右邊，正等著你的那一班。',[4.6,-10.9,-206],[5.98,6.55],'#1d62b8'],
  ['river','淡水河','過河的時候看看另一座橋。',[78,6.5,-398],[7.42,8.12],'#1d62b8'],
  ['hosp','長庚','上了台地，右邊一整片醫院大樓。',[56,PL+10,-743],[9.2,9.8],'#1d62b8'],
  ['mop','Outlet','林口站旁邊，招牌最亮的那一區。',[-46,PL+8,-788],[9.98,10.34],'#b4560f'],
  ['m41','摩天41','林口最高的兩棟藍色玻璃塔。',[55,PL+34,-972],[11.3,11.85],'#b4560f'],
  ['roof','頂樓','到家以後，回頭找 101。',[18,96,18],[17.02,99],'#b4560f'],
];
const KEY='night-train'; let got={}; try{ got=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){}
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(got)); }catch(e){} };
const stamped=()=>STAMPS.filter(s=>got[s[0]]).length;
const today=()=>{ const d=new Date(),z=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}.${z(d.getMonth()+1)}.${z(d.getDate())}`; };
const FACE='"Chiron GoRound TC","PingFang TC","Microsoft JhengHei",sans-serif';
const ART={
  t101(c){ for(let k=0;k<5;k++){ const y=20-k*11; c.beginPath(); c.moveTo(-8,y); c.lineTo(8,y); c.lineTo(12,y-9); c.lineTo(-12,y-9); c.fill(); } c.fillRect(-14,21,28,5); c.fillRect(-6,-39,12,5); c.fillRect(-3,-46,6,6); c.fillRect(-1,-62,2,16); for(const [x,h] of [[-52,14],[-38,24],[-25,17],[22,21],[35,13],[46,27]]) c.fillRect(x,26-h,10,h); },
  vie(c){ c.lineWidth=5; for(let i=0;i<5;i++) c.fillRect(-52+i*25,-44,6,70); c.fillRect(-56,-48,115,7); c.fillRect(-52,-18,106,5); c.lineWidth=3.5; c.beginPath(); for(let i=0;i<4;i++){ const a=-49+i*25,b=a+25; c.moveTo(i%2?b:a,-16); c.lineTo(i%2?a:b,-42); } c.stroke(); for(const x of [-36,-10,16,41]){ c.beginPath(); c.arc(x,10,4,0,7); c.fill(); c.fillRect(x-4,15,8,11); } },
  free(c){ const r=(x,y,w)=>{ c.beginPath(); c.moveTo(x-w,y); c.quadraticCurveTo(x-w*.6,y-3,x-w*.55,y-11); c.lineTo(x+w*.55,y-11); c.quadraticCurveTo(x+w*.6,y-3,x+w,y); c.fill(); }; r(0,-32,24); r(-31,-18,17); r(31,-18,17); r(-54,-6,12); r(54,-6,12); c.fillRect(-17,-29,34,7); c.fillRect(-42,-15,84,6); c.fillRect(-62,-3,124,5); for(const x of [-60,-43,-19,13,37,54]) c.fillRect(x,x<-50||x>50?-3:x<-30||x>30?-14:-28,6,x<-50||x>50?29:x<-30||x>30?40:54); },
  main(c){ const p=(...q)=>{ c.beginPath(); for(let i=0;i<q.length;i+=2) c.lineTo(q[i],q[i+1]); c.fill(); }; p(-30,-46,30,-46,37,-37,-37,-37); p(-38,-34,38,-34,60,-15,-60,-15); c.fillRect(-52,-12,104,38); c.globalCompositeOperation='destination-out'; for(let k=0;k<9;k++) if(k!==4) c.fillRect(-47+k*10.9,-6,6.6,24); c.fillRect(-7,2,14,24); c.globalCompositeOperation='source-over'; c.fillRect(-60,24,120,4); },
  train(c){ c.beginPath(); c.roundRect(-31,-50,62,68,[20,20,9,9]); c.fill(); c.globalCompositeOperation='destination-out'; c.beginPath(); c.roundRect(-23,-37,46,25,7); c.fill(); for(const s of [-1,1]){ c.beginPath(); c.arc(s*18,4,5.5,0,7); c.fill(); } c.fillRect(-9,2,18,4); c.globalCompositeOperation='source-over'; c.lineWidth=4; c.beginPath(); c.moveTo(-20,20); c.lineTo(-33,28); c.moveTo(20,20); c.lineTo(33,28); c.moveTo(-46,26); c.lineTo(46,26); c.stroke(); },
  river(c){ c.lineWidth=4; c.beginPath(); c.moveTo(-60,-8); c.lineTo(60,-8); for(const x of [-28,28]){ c.moveTo(x,8); c.lineTo(x,-46); for(const q of [11,21,31]){ c.moveTo(x,-44); c.lineTo(x-q,-8); c.moveTo(x,-44); c.lineTo(x+q,-8); } } c.stroke(); c.lineWidth=3.5; for(const y of [14,23]){ c.beginPath(); for(let x=-56;x<=56;x+=2){ const v=y+Math.sin(x*.28+y)*2.6; x===-56?c.moveTo(x,v):c.lineTo(x,v); } c.stroke(); } },
  hosp(c){ for(const [x,w,h] of [[-54,30,44],[-20,40,62],[24,32,50]]){ c.fillRect(x,26-h,w,h); c.globalCompositeOperation='destination-out'; for(let y=32-h;y<20;y+=8) c.fillRect(x+4,y,w-8,3.4); c.globalCompositeOperation='source-over'; } c.fillRect(-60,24,120,4); },
  mop(c){ c.beginPath(); c.roundRect(-27,-30,54,56,5); c.fill(); c.lineWidth=5; c.beginPath(); c.arc(0,-31,14,Math.PI,0); c.stroke(); c.globalCompositeOperation='destination-out'; c.lineWidth=4.5; c.beginPath(); c.arc(0,-16,13,0,Math.PI); c.stroke(); c.globalCompositeOperation='source-over';
    for(const s of [-1,1]){ c.fillRect(s*46-2,-20,4,46); c.lineWidth=4; for(const a of [-2.7,-2.1,-1.57,-1.04,-.44]){ c.beginPath(); c.moveTo(s*46,-20); c.quadraticCurveTo(s*46+Math.cos(a)*9,-20+Math.sin(a)*15,s*46+Math.cos(a)*16,-18+Math.sin(a)*9); c.stroke(); } } c.fillRect(-60,24,120,4); },
  m41(c){ for(const [x,h] of [[-32,78],[6,70]]){ c.fillRect(x,26-h,27,h); c.globalCompositeOperation='destination-out'; for(let k=1;k<4;k++) c.fillRect(x+k*6.75-1,31-h,2,h-8); for(let y=38-h;y<20;y+=11) c.fillRect(x+3,y,21,2); c.globalCompositeOperation='source-over'; } c.fillRect(-46,16,92,10); },
  roof(c){ c.beginPath(); c.arc(30,-34,13,0,7); c.fill(); for(const [x,h] of [[-52,12],[-40,20],[-16,15],[-4,9],[8,17],[22,11],[36,19],[48,9]]) c.fillRect(x,-h,10,h); c.fillRect(-27,-26,8,26); c.fillRect(-24,-40,2,16); c.lineWidth=6; c.beginPath(); c.moveTo(-60,6); c.lineTo(60,6); for(const x of [-44,-14,16,46]){ c.moveTo(x,6); c.lineTo(x,28); } c.moveTo(-14,8); c.lineTo(16,28); c.stroke(); },
};
function drawStamp(c,s,x,y,r,date,rot=0){ // 先畫在小畫布上，刮掉一點墨，再貼過去
  const k=document.createElement('canvas'),n=k.width=k.height=Math.ceil(r*2.1),q=k.getContext('2d'),i=STAMPS.indexOf(s); q.translate(n/2,n/2); q.scale(r/100,r/100); q.fillStyle=q.strokeStyle=s[5]; q.lineJoin='round'; q.lineCap='butt';
  const ring=(d,w)=>{ q.lineWidth=w; q.beginPath(); if(i%3===1) q.roundRect(-d*.93,-d*.93,d*1.86,d*1.86,d*.2); else if(i%3===2){ for(let a=0;a<8;a++){ const g=a*Math.PI/4+Math.PI/8; q.lineTo(Math.cos(g)*d*1.04,Math.sin(g)*d*1.04); } q.closePath(); } else q.arc(0,0,d,0,7); q.stroke(); }; ring(93,5); ring(84,1.8);
  q.save(); q.translate(0,-12); ART[s[0]](q); q.restore(); q.textAlign='center'; q.textBaseline='middle'; q.font=`700 14px ${FACE}`; q.fillText(date,0,31); q.font=`800 23px ${FACE}`; q.fillText(s[1],0,56);
  q.globalCompositeOperation='destination-out'; for(let a=0;a<170;a++){ const u=hash(a,i+1)*200-100,v=hash(a+9,i+5)*200-100; q.globalAlpha=.25+.5*hash(a,3); q.beginPath(); q.arc(u,v,.4+1.5*hash(a+4,i),0,7); q.fill(); }
  c.save(); c.translate(x,y); c.rotate(rot); c.globalAlpha=.93; c.drawImage(k,-n/2,-n/2); c.restore(); }

/* ───────── 聲音：全部由程式合成，按了才開 ───────── */
const snd={ on:false, C:null };
function makeSound(){
  const C=new (window.AudioContext||window.webkitAudioContext)(), sr=C.sampleRate, out=C.createGain(), lim=C.createDynamicsCompressor(); out.gain.value=0; out.connect(lim); lim.connect(C.destination);
  const make=(s,f)=>{ const n=Math.round(s*sr),b=C.createBuffer(1,n,sr),d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=f(i/sr,i); return b; };
  const seam=b=>{ const d=b.getChannelData(0),n=d.length,m=Math.round(sr*.3); for(let i=0;i<m;i++){ const k=i/m; d[n-m+i]=d[n-m+i]*(1-k)+d[i]*0; d[i]*=k; } for(let i=0;i<m;i++) d[i]+=0; return b; };
  let br=0; const white=make(5,()=>Math.random()*2-1), brown=seam(make(7,()=>{ br=(br+(Math.random()*2-1)*.02)/1.02; return br*3.5; }));
  const bugs=make(5,t=>{ let v=0; for(const [f,p,g,o] of [[4300,.62,.5,0],[3720,.94,.4,.3],[5130,.5,.25,.12]]){ const u=((t+o)%p)/p; const on=u<.55?Math.sin(u/.55*Math.PI):0; v+=Math.sin(6.2832*f*t)*g*on*(.5+.5*Math.sin(6.2832*30*t))**2; } return v*.5; });
  const clack=make(1.5,t=>{ let v=0; for(const a of [.05,.21,.8,.96]){ const u=t-a; if(u>0&&u<.12) v+=(Math.sin(6.2832*78*u)+.5*(Math.random()*2-1))*Math.exp(-u*42); } return v; });
  const L={}, layer=(k,b,type,f,q=.7)=>{ const s=C.createBufferSource(),g=C.createGain(),b2=C.createBiquadFilter(); s.buffer=b; s.loop=true; b2.type=type; b2.frequency.value=f; b2.Q.value=q; g.gain.value=0; s.connect(b2); b2.connect(g); g.connect(out); s.start(); L[k]={s,g:g.gain,f:b2.frequency}; };
  layer('bugs',bugs,'highpass',2000); layer('city',brown,'lowpass',620); layer('train',brown,'lowpass',210); layer('clack',clack,'lowpass',900); layer('wind',white,'bandpass',420,.8); layer('rain',white,'highpass',1500); layer('patter',white,'bandpass',700,.5); layer('hum',make(1,t=>Math.sin(6.2832*60*t)+.4*Math.sin(6.2832*120*t)+.15*Math.sin(6.2832*241*t)),'lowpass',400);
  const env=(g,t,a,v,d)=>{ g.setValueAtTime(0,t); g.linearRampToValueAtTime(v,t+a); g.exponentialRampToValueAtTime(.0001,t+a+d); };
  const tone=(f,at,d,v=.2,type='sine')=>{ const t=C.currentTime+at,o=C.createOscillator(),g=C.createGain(); o.type=type; o.frequency.value=f; env(g.gain,t,.006,v,d); o.connect(g); g.connect(out); o.start(t); o.stop(t+d+.1); };
  const hit=(at,d,f,v,type='lowpass',b=white)=>{ const t=C.currentTime+at,s=C.createBufferSource(),g=C.createGain(),q=C.createBiquadFilter(); s.buffer=b; s.loop=true; q.type=type; q.frequency.value=f; env(g.gain,t,.004,v,d); s.connect(q); q.connect(g); g.connect(out); s.start(t,Math.random()*4); s.stop(t+d+.1); };
  const bell=(f,at,v,d=1.1)=>{ tone(f,at,d,v); tone(f*2.01,at,d*.5,v*.3); tone(f*3.02,at,d*.25,v*.12); };
  Object.assign(snd,{ C,out,L,
    card(){ tone(1980,0,.09,.22); tone(2640,.11,.13,.2); hit(.25,.12,500,.35); },
    chime(){ bell(784,0,.13); bell(988,.24,.13); bell(659,.48,.15,1.5); },
    doors(){ hit(0,.7,900,.10,'bandpass'); hit(.68,.12,260,.5); },
    ding(){ bell(1175,0,.18,1.6); bell(880,.28,.14,1.8); },
    press(){ tone(1500,0,.05,.12,'triangle'); hit(0,.03,2500,.12,'bandpass'); },
    lock(){ bell(1319,0,.12,.25); bell(1760,.1,.13,.5); hit(.34,.08,420,.55); hit(.42,.06,1300,.2,'bandpass'); },
    horn(){ for(const at of [0,.17]) for(const f of [415,523]) tone(f,at,.13,.07,'square'); },
    squeak(){ const t=C.currentTime; for(const [at,a,b] of [[0,620,1250],[.13,1150,760]]){ const o=C.createOscillator(),g=C.createGain(); o.type='triangle'; o.frequency.setValueAtTime(a,t+at); o.frequency.exponentialRampToValueAtTime(b,t+at+.1); env(g.gain,t+at,.01,.12,.11); o.connect(g); g.connect(out); o.start(t+at); o.stop(t+at+.2); } },
    stamp(){ hit(0,.16,210,2.6); hit(0,.03,1900,.25,'bandpass'); },
    whistle(){ const t=C.currentTime,o=C.createOscillator(),g=C.createGain(); o.frequency.setValueAtTime(620,t); o.frequency.exponentialRampToValueAtTime(1900,t+.55); env(g.gain,t,.05,.035,.55); o.connect(g); g.connect(out); o.start(t); o.stop(t+.65); },
    boom(v){ hit(.12,1.2,170,3.6*v,'lowpass',white); for(let i=0;i<16;i++) hit(.75+Math.random()*1.1,.025,3200,.4*v*Math.random(),'highpass'); } }); }
const play=k=>{ if(snd.on&&snd[k]) snd[k](1); };
let mixAt=0, zLast=0, boomLast=null;
function mix(t,time,now){ if(!snd.on||now-mixAt<90) return; const dt=(now-mixAt)/1000; mixAt=now; const L=snd.L,T=snd.C.currentTime,o=outside(t),wet=E.O[3],g=(k,v)=>L[k].g.setTargetAtTime(v,T,.25),band=(a,b,c,d)=>S((t-a)/(b-a))*(1-S((t-c)/(d-c)));
  const dawn=TOD()==='dawn'?.4:1, v=Math.min(1.5,Math.abs(cam.z-zLast)/Math.max(.05,Math.min(dt,.5))/45); zLast=cam.z; const ride=band(6.55,6.9,9.7,10.1);
  g('bugs',(band(11.9,12.5,13.6,13.9)*.055+(t>16.96?.03:0))*(1-wet*.8)*dawn); g('city',(band(1.4,2.6,5.1,5.5)*.55+band(9.8,10.3,12,12.6)*.35+(t>16.96?.18:0)+(1-S((t-1.4)/1))*.5));
  g('train',ride*(.5+.8*v)+band(5.7,6,6.5,6.7)*.28); g('clack',ride*Math.min(1,v*1.4)*.5); L.clack.s.playbackRate.setTargetAtTime(.75+Math.min(1,v)*.6,T,.4);
  L.train.f.setTargetAtTime(DRV.on?170+DRV.v*22:210,T,.15); if(DRV.on){ const q=DRV.v/VMAX; g('train',.12+q*1.2); g('clack',q*.55); L.clack.s.playbackRate.setTargetAtTime(.5+q*1.1,T,.2); }
  g('wind',(t>16.96?.12:0)+band(.7,1.2,1.9,2.4)*.05+band(8.9,9.3,10,10.6)*.06); L.wind.f.setTargetAtTime(420+160*Math.sin(time*.5)+90*Math.sin(time*1.3),T,.4);
  g('rain',wet*o*.085); g('patter',wet*(o*.10+(1-o)*(t>13?.035:0))); g('hum',band(15.3,15.42,15.72,15.8)*.10+band(5.6,5.9,6.7,7)*.02);
  const f=shells(t,time).filter(q=>q.a>=0&&q.a<.3).pop(); if(f&&f.k!==boomLast&&!RM){ boomLast=f.k; snd.boom(t>16.96?.5:.32); } }

/* ───────── 新的介面 ───────── */
const X={ snd:$('#bSound'),mood:$('#bMood'),book:$('#bBook'),n:$('#nBook'),act:$('#act'),note:$('#note'),dMood:$('#mood'),dBook:$('#book'),grid:$('#grid'),slam:$('#slam'),tick:$('#ticket'),wx:$('#wxNow') };
const store=()=>{ X.n.textContent=`${stamped()}/${STAMPS.length}`; };
X.snd.onclick=()=>{ if(!snd.C){ try{ makeSound(); }catch(e){ note('這個瀏覽器放不出聲音。'); return; } } snd.on=!snd.on; if(snd.on) snd.C.resume(); snd.out.gain.setTargetAtTime(snd.on?.9:0,snd.C.currentTime,.15); if(!snd.on) setTimeout(()=>{ if(!snd.on) snd.C.suspend(); },700); X.snd.setAttribute('aria-pressed',snd.on); X.snd.lastElementChild.textContent=snd.on?'關聲音':'開聲音'; };
document.addEventListener('visibilitychange',()=>{ if(snd.on) document.hidden?snd.C.suspend():snd.C.resume(); });
let noteT=0; function note(s,label,fn){ X.note.firstElementChild.textContent=s; const b=X.note.lastElementChild; b.hidden=!label; b.textContent=label||''; b.onclick=()=>{ show(X.note,false); fn&&fn(); }; show(X.note,true); clearTimeout(noteT); noteT=setTimeout(()=>show(X.note,false),label?9000:3800); }
for(const d of [X.dMood,X.dBook]) d.addEventListener('click',e=>{ if(e.target===d||e.target.closest('[data-close]')) d.close(); });
// 時間、天氣、節日
const WORD={ night:['末班車',23*60+8,'從這裡望回去，整個台北都還亮著。'], dusk:['下班車',17*60+22,'從這裡望回去，台北的燈一盞一盞亮了。'], dawn:['首班車',5*60+12,'從這裡望回去，台北正要醒來。'] };
const HI={ nye:'新年快樂。', cny:'新年快樂，回家過年。', moon:'中秋快樂，回家看月亮。', none:'' };
function applyMode(){ const n=TOD(); $('#hero h1').innerHTML=`${WORD[n][0]}，<br>回林口。`; $('#hi').textContent=HI[FEST()]; $('#finSay').textContent=WORD[n][2]; X.dMood.querySelectorAll('button[data-k]').forEach(b=>b.setAttribute('aria-pressed',mode[b.dataset.k]===b.dataset.v)); X.wx.textContent=mode.wx==='auto'?(wxOK?`林口現在${{clear:'沒下雨',rain:'在下雨',fog:'起霧了'}[liveWx]}。`:'查不到林口的天氣，先當作沒下雨。'):''; }
X.mood.onclick=()=>{ applyMode(); X.dMood.showModal(); };
X.dMood.querySelectorAll('button[data-k]').forEach(b=>b.onclick=()=>{ mode[b.dataset.k]=b.dataset.v; applyMode(); });
$('#fwHint').textContent=matchMedia('(pointer:coarse)').matches?'點一下天空就放煙火，按久一點會更大朵。':'在天空上點一下就放煙火，按久一點會更大朵。';
$('#look').textContent=matchMedia('(pointer:coarse)').matches?'手指左右滑，可以轉頭看。':'按住畫面拖曳，可以轉頭看。';

async function askWeather(){ try{ const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=25.08&longitude=121.38&current=weather_code',{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(5000)}),c=(await r.json()).current.weather_code; liveWx=c===45||c===48?'fog':c>=51&&!(c>=71&&c<=77)?'rain':'clear'; wxOK=true; applyMode(); }catch(e){} }
// 集章本和車票
function openBook(){ X.grid.replaceChildren(...STAMPS.map((s,i)=>{ const li=document.createElement('li'),b=document.createElement(got[s[0]]?'canvas':'div'); if(got[s[0]]){ b.width=b.height=220; drawStamp(b.getContext('2d'),s,110,110,100,got[s[0]],(hash(i,2)-.5)*.3); b.setAttribute('role','img'); b.setAttribute('aria-label',`${s[1]}，已蓋章`); li.append(b); } else { b.className='empty'; b.textContent=i+1; const p=document.createElement('p'); p.textContent=s[2]; li.append(b,p); } return li; }));
  const all=stamped()===STAMPS.length; $('#bookSay').textContent=all?'十個章都蓋滿了，頂樓有煙火。這張車票送你。':'路上有十個發亮的圓點，點一下就蓋章。錯過了就捲回去，或是轉頭找找看。'; $('#prize').hidden=!all; X.grid.hidden=all; if(all) ticket(); $('#wipe').hidden=!stamped(); if(!X.dBook.open) X.dBook.showModal(); }
X.book.onclick=openBook;
$('#wipe').onclick=()=>{ if($('#wipe')._sure){ got={}; save(); store(); $('#wipe')._sure=false; $('#wipe').textContent='清掉重蓋'; openBook(); } else { $('#wipe')._sure=true; $('#wipe').textContent='再按一次就清掉'; setTimeout(()=>{ $('#wipe')._sure=false; $('#wipe').textContent='清掉重蓋'; },3000); } };
function paper(c,w,h){ const n=TOD(),m=WORD[n][1]; c.beginPath(); c.roundRect(0,0,w,h,36); c.clip(); c.fillStyle='#f3efe2'; c.fillRect(0,0,w,h);
  c.strokeStyle='rgba(42,125,225,.13)'; c.lineWidth=2; for(let y=-20;y<h+20;y+=13){ c.beginPath(); for(let x=0;x<=w;x+=12) c.lineTo(x,y+Math.sin(x*.02+y*.05)*9); c.stroke(); }
  c.fillStyle='#0070bd'; c.fillRect(0,0,w/6,22); c.fillStyle='#e3002c'; c.fillRect(w/6,0,w/3,22); c.fillStyle='#2a7de1'; c.fillRect(w/2,0,w/2,22); c.fillStyle='#121830'; c.textBaseline='alphabetic'; c.font=`800 108px ${FACE}`; c.fillText('市政府',64,172); c.textAlign='right'; c.fillText('林口',w-64,172); c.textAlign='left';
  c.lineWidth=9; c.strokeStyle='#121830'; c.lineCap='round'; c.lineJoin='round'; c.beginPath(); c.moveTo(436,134); c.lineTo(866,134); c.moveTo(836,108); c.lineTo(868,134); c.lineTo(836,160); c.stroke(); c.textAlign='center'; c.font=`700 36px ${FACE}`; c.fillText(WORD[n][0],651,108);
  c.textAlign='left'; c.font=`700 34px ${FACE}`; c.fillText(`${today()}　${String(m/60|0).padStart(2,'0')}:${String(m%60).padStart(2,'0')} 開`,64,242); c.fillStyle='rgba(18,24,48,.28)'; for(let x=64;x<w-60;x+=18) c.fillRect(x,272,9,3); c.fillStyle='#121830'; }
const notch=(c,w,h)=>{ c.globalCompositeOperation='destination-out'; c.beginPath(); c.arc(w,h*.5,24,0,7); c.arc(0,h*.5,24,0,7); c.fill(); };
function ticket(){ const k=document.createElement('canvas'),w=k.width=1200,h=k.height=790,c=k.getContext('2d'); paper(c,w,h); c.textAlign='right'; c.font=`700 34px ${FACE}`; c.fillText(best!==null?`十個章，開車拿 ${best} 顆星`:'十個章，全線走完',w-64,242);
  STAMPS.forEach((s,i)=>drawStamp(c,s,152+(i%5)*224+(hash(i,7)-.5)*14,410+(i/5|0)*240+(hash(i,8)-.5)*14,106,got[s[0]]||today(),(hash(i,2)-.5)*.36));
  notch(c,w,h);
  X.tick.src=$('#saveT').href=k.toDataURL('image/png'); }
const dots=STAMPS.map(s=>{ const b=document.createElement('button'); b.type='button'; b.className='spot'; b.inert=true; b.setAttribute('aria-label',`蓋章：${s[1]}`); X.act.before(b); b.onclick=()=>{ if(got[s[0]]) return; got[s[0]]=today(); save(); store(); slam(s); }; return b; });
function slam(s){ play('stamp'); const k=X.slam,c=k.getContext('2d'); c.clearRect(0,0,480,480); drawStamp(c,s,240,240,215,got[s[0]],-.12); const full=stamped()===STAMPS.length, say=()=>full?note('十個章都蓋滿了，頂樓放煙火！','看車票',openBook):note(`蓋到「${s[1]}」，還有 ${STAMPS.length-stamped()} 個。`);
  if(RM){ say(); return; } const r=X.book.getBoundingClientRect(),dx=r.left+r.width/2-innerWidth/2,dy=r.top+r.height/2-innerHeight/2; k.style.visibility='visible';
  k.animate([{transform:'translate(-50%,-50%) scale(1.9)',opacity:0},{transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.11,easing:'linear'},{transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.68,easing:'cubic-bezier(.5,0,.8,.4)'},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.08)`,opacity:.7}],{duration:1500,easing:'cubic-bezier(.3,0,.2,1)'}).onfinish=()=>{ k.style.visibility='hidden'; say(); }; }
// 自己動手：刷卡、按電梯、開門。不按的話，捲過去也會自己開
let gl_=0; const stopGlide=()=>{ cancelAnimationFrame(gl_); gl_=0; };
function glide(to,ms){ if(RM){ go(to); return; } stopGlide(); unpin(); auto=true; const a=scrollY,b=to/T_END*maxScroll()*.985+1,t0=performance.now(); const f=n=>{ const u=clamp((n-t0)/ms,0,1); scrollTo(0,a+(b-a)*(u*u*(3-2*u))); if(u<1) gl_=requestAnimationFrame(f); else gl_=0; }; gl_=requestAnimationFrame(f); }
for(const e of ['wheel','touchstart','keydown']) addEventListener(e,stopGlide,{passive:true});
const CLAW=[-38,-777.9]; // 三台夾娃娃機，擺在 Outlet 廣場上
const DO=[ // 名稱, 文字, 位置, [從 t, 到 t], 聲音, 帶到哪裡, 幾毫秒
  ['card','刷卡進站',[1.1,-10.2,-156.2],[5.62,5.93],'card',6.24,3400],
  ['drive','自己開這班車',[-.6,-10.7,-203],[6.03,6.6],'press'],
  ['claw','夾娃娃',[CLAW[0],PL+4.5,CLAW[1]],[9.98,10.42],'press'],
  ['lift','按電梯',[(LIFT.x+LIFT.x2)/2,PL+1.0,-917.1],[14.8,15.1],'press',16.2,8500],
  ['door','開門',[-36.9,UP+.62,-910.73],[16.56,16.78],'lock',T_END,5200],
];
const done={}; let doing=null;
X.act.onclick=()=>{ const q=doing; if(!q) return; if(q[0]==='drive'){ play('press'); startDrive(); return; } if(q[0]==='claw'){ play('press'); openClaw(); return; } done[q[0]]=true; play(q[4]); if(q[0]==='lift') setTimeout(()=>play('ding'),420); show(X.act,false); setTimeout(()=>glide(q[5],q[6]),q[0]==='card'?350:650); };
const EV=[[6.2,'chime'],[6.42,'doors'],[9.7,'chime'],[14.97,'ding'],[15.8,'ding'],[16.66,'lock']]; let tPrev=0;
function extras(t,dt){
  for(const q of DO){ if(t<q[3][0]-.15||t>q[3][1]+1.6) done[q[0]]=false; act[q[0]]=done[q[0]]?(RM?1:Math.min(1,act[q[0]]+dt/650)):0; }
  if(t>tPrev&&t-tPrev<.12) for(const [a,k] of EV) if(tPrev<a&&t>=a&&!(k==='lock'&&done.door)&&!(a===14.97&&done.lift)) play(k); tPrev=t;
  doing=DO.find(q=>t>=q[3][0]&&t<=q[3][1]&&!done[q[0]])||null;
  if(doing){ let q0; set(X.act,'text',doing[1]); const [x,y,w]=project(...doing[2]),m=innerWidth<760,hw=(m?74:82)+(q0=doing[1].length>4?14:0); if(w>0) X.act.style.transform=`translate(${clamp(x,hw,innerWidth-(m?hw+52:230)).toFixed(1)}px,${clamp(y,120,innerHeight-(m?170:130)).toFixed(1)}px) translate(-50%,-50%)`; show(X.act,w>0); } else show(X.act,false);
  placeToys(t); STAMPS.forEach((s,i)=>{ const b=dots[i]; if(got[s[0]]||t<s[4][0]||t>s[4][1]){ show(b,false); return; } const [x,y,w]=project(...s[3]),on=w>0&&x>14&&x<innerWidth-14&&y>70&&y<innerHeight-14; show(b,on); if(on) b.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
}
// 按住拖曳，轉頭看
const look={ x:0,y:0,tx:0,ty:0,id:null };
const lookMax=t=>t>14.4&&t<16.96?38:t>13.7&&t<16.96?55:t>5.3&&t<7.2?58:80;
addEventListener('pointerdown',e=>{ if(DRV.on||e.button||!e.isPrimary||e.target.closest('button,a,dialog')) return; look.id=e.pointerId; look.px=e.clientX; look.py=e.clientY; document.documentElement.classList.add('drag'); });
addEventListener('pointermove',e=>{ if(e.pointerId!==look.id) return; const touch=e.pointerType==='touch'; look.tx-=(e.clientX-look.px)/innerWidth*(touch?95:120); if(!touch) look.ty+=(e.clientY-look.py)/innerHeight*50; look.px=e.clientX; look.py=e.clientY; });
for(const k of ['pointerup','pointercancel']) addEventListener(k,e=>{ if(e.pointerId===look.id){ look.id=null; document.documentElement.classList.remove('drag'); } });
addEventListener('keydown',e=>{ if(e.target.closest('dialog')||e.altKey||e.ctrlKey||e.metaKey) return; if(e.key==='ArrowLeft') look.tx-=12; else if(e.key==='ArrowRight') look.tx+=12; });
function stepLook(t,moved,dt){ if(look.id===null){ const k=Math.exp(-Math.abs(moved)*7); look.tx*=k; look.ty*=k; } const m=lookMax(t); look.tx=clamp(look.tx,-m,m); look.ty=clamp(look.ty,-18,22); const k=RM?1:1-Math.exp(-dt/110); look.x+=(look.tx-look.x)*k; look.y+=(look.ty-look.y)*k; }

/* ───────── 自己開機捷：車會自己跑，你只負責煞車 ───────── */
const HALTS=[ // 代碼, 中文, 英文, 停車框的位置（車頭）, 進站速度
  ['A2','三重','Sanchong',-528,8.5],['A8','長庚醫院','Chang Gung Memorial Hospital',-797,11],['A9','林口','Linkou',-871.5,13],
];
const NOSE=26.5, VMAX=24, BR=5.5, OK=5, WOW=2, DKEY='night-train-stars'; // 差 2 公尺內三顆星，5 公尺內兩顆
const DRV={ on:false,nose:0,v:0,brake:false,auto:false,lock:0,leg:0,res:[],wait:0,time:0,told:0 };
const D={ box:$('#drive'),code:$('#dCode'),zh:$('#dZh'),dist:$('#dDist'),v:$('#dV'),pad:$('#dPad'),mark:$('#dMark'),gauge:$('#dGauge'),say:$('#dSay'),quit:$('#dQuit'),fade:$('#fade'),card:$('#score') };
let best=null; try{ best=+localStorage.getItem(DKEY)||null; }catch(e){}
const nearT=z=>{ let a=6.25,b=9.95; if(z>=-190) return a; if(z<=-845) return b; for(let i=0;i<26;i++){ const m=(a+b)/2; curve(TRAIN,m,1)>z?a=m:b=m; } return (a+b)/2; };
const fade=f=>{ if(RM){ f(); return; } D.fade.classList.add('on'); setTimeout(()=>{ f(); setTimeout(()=>D.fade.classList.remove('on'),90); },360); };
const jump=t=>{ unpin(); auto=true; scrollTo({top:t/T_END*maxScroll()*.985+1,behavior:'instant'}); goal=cur=prevT=t; };
const deckY=(x,z)=>{ if(z>-236) return rail(z)+.02; const tun=z>-308,n=tun?4:8,q0=tun?-236:-306,q=q0-n*Math.floor((q0-z)/n),m=q-n/2,k=(rail(q-n)-rail(q))/n; if(tun) return rail(m)+(m-z)*k-.08;
  const w=Math.atan2(trackX(q-n)-trackX(q),n); return rail(m)+k*((x-trackX(m)+2.9)*Math.sin(w)+(m-z)*Math.cos(w))+.03; }; // 橋面是一段一段斜的，鐵軌要貼著它
function buildRails(){ // 鐵軌、枕木，讓人感覺得到速度
  const steel={c:[.62,.66,.72],style:1,em:.12,seed:1}, tie={c:[.11,.11,.12],style:1,em:.03,seed:1};
  for(let q=-150;q>-1056;q-=4){ const xa=trackX(q),xb=trackX(q-4),yaw=Math.atan2(xb-xa,4),m=q-2;
    for(const dx of q>-236?[0]:[0,-5.8]) for(const s of [-1,1]){ const o=dx+s*.62,ya=deckY(xa+o,q-.02),yb=deckY(xb+o,q-3.98),H=Math.hypot(4,xb-xa); W.add((xa+xb)/2+o,(ya+yb)/2+.05,m,.09,.12,Math.hypot(H,yb-ya)+.08,{yaw,pitch:Math.atan2(yb-ya,H),...steel}); }
    for(const k of [1,3]){ const x=trackX(q-k); W.add(x,deckY(x,q-k)+.01,q-k,2.3,.07,.34,{yaw,...tie}); } }
}
function driveBoxes(d){ // 沿路的月台和停車線，只有開車的時候才有
  HALTS.forEach((h,i)=>{ const z=h[3]; if(DRV.nose-z>330||DRV.nose-z<-70) return; const yl={style:1,c:[1,.74,.08],em:1.5,seed:1};
    if(i<2) for(let k=0,n=i?5:7;k<n;k++){ const m=z+1-k*8,cx=trackX(m)-2.9,y=rail(m),o={yaw:Math.atan2(trackX(m-4)-trackX(m+4),8),pitch:Math.atan2(rail(m-4)-rail(m+4),8),seed:1}; for(const s of [-1,1]){ d.add(cx+s*7.2,y,m,4,1,8.1,{...o,style:1,c:[.5,.52,.56],em:.26}); d.add(cx+s*5.3,y+1,m,.24,.04,8.1,{...o,style:1,c:[1,.95,.85],em:.7}); if(k%2===0) d.add(cx+s*7.4,y+1,m,.3,4.6,.3,{...o,style:1,c:[.6,.63,.7],em:.3}); } d.add(cx,y+5.6,m,19,.35,8.1,{...o,style:1,c:[.55,.6,.68],em:.14}); for(const s of [-1,1]) d.add(cx+s*6.6,y+5.5,m,.5,.1,6.4,{...o,style:1,c:[.95,.97,1],em:1.3}); if(s0(k,i)) for(let p=0;p<3;p++) d.add(cx+6.3+hash(k,p)*1.6,y+1,m-3+hash(p,k+i)*6,.32,.95+hash(k+p,2)*.2,.26,{style:7,seed:1,c:[[.5,.12,.1],[.15,.2,.4],[.4,.36,.3]][p]}); }
    const x=trackX(z),y=rail(z),tilt=m=>({yaw:Math.atan2(trackX(m-2)-trackX(m+2),4),pitch:Math.atan2(deckY(trackX(m-2),m-2)-deckY(trackX(m+2),m+2),4)}); for(const [o,l,e] of [[0,2*WOW,1.7],[3.5,2.9,.55],[-3.5,2.9,.55]]) d.add(trackX(z+o),deckY(trackX(z+o),z+o)+.13,z+o,3.1,.05,l,{...yl,...tilt(z+o),em:e});
    if(i===DRV.leg&&DRV.wait<=0){ const p=willStop(),m=z+p; if(p<62&&m<DRV.nose-1) d.add(trackX(m),deckY(trackX(m),m)+.3,m,3.8,.1,.55,{style:1,c:[1,1,1],em:2.6,seed:1,...tilt(m)}); } d.add(x+2.05,y+1,z,.16,2.5,.16,yl); d.add(x+2.05,y+3.1,z,.16,.75,.75,yl); });
}
const s0=(k,i)=>k<(i?4:6);
function driveCam(){ const z=DRV.nose-.5,x=trackX(z),a=z-5,y=rail(z)+(z<-590?2.9*(trackX(a)-x)/5*(rail(a)-rail(z))/5:0),yaw=Math.atan2(trackX(a)-x,5),pit=Math.atan2(rail(a)-rail(z),5); return [x,y+2.35,z,yaw*57.3,pit*57.3*.92-3.5,64]; }
const willStop=()=>DRV.nose-HALTS[DRV.leg][3]-DRV.v*DRV.v/(2*BR); // 現在煞車的話，會停在離框幾公尺（正的是還沒到）
function startDrive(){ if(DRV.on) return; stopGlide(); fade(()=>{ Object.assign(DRV,{on:true,nose:-190-NOSE,v:0,brake:false,auto:false,leg:0,res:[],wait:0,time:0,told:0}); look.tx=look.ty=look.x=look.y=0; look.id=null; document.documentElement.classList.add('driving'); for(const e of [X.act,X.note,...dots,...pinEls,ui.t101,ui.thome,...toyEls]) show(e,false); D.box.hidden=false; leg(); say('車會自己開，你只要負責煞車。',4200); D.pad.focus({preventScroll:true}); play('doors'); }); }
function stopDrive(t){ fade(()=>{ DRV.on=false; D.box.hidden=true; document.documentElement.classList.remove('driving'); jump(t); }); }
let sayT=0; function say(s,ms=2600){ D.say.textContent=s; D.say.classList.add('on'); clearTimeout(sayT); sayT=setTimeout(()=>D.say.classList.remove('on'),ms); }
function leg(){ const h=HALTS[DRV.leg]; D.code.textContent=h[0]; D.zh.textContent=h[1]; DRV.brake=DRV.auto=false; }
const starsFor=(m,auto)=>auto?0:m<=WOW?3:m<=OK?2:1, starText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const verdict=['自動煞車幫你停了。','有停到，大家多走幾步。','很穩，門都有對到。','剛剛好，停得超準！'];
function arrive(m){ const n=starsFor(m,DRV.auto); DRV.res.push(n); DRV.v=0; DRV.wait=2.8; play('chime'); setTimeout(()=>play('doors'),500); say(`${starText(n)}　${verdict[n]}`,2700); }
function hitBrake(){ if(DRV.wait>0||DRV.brake) return; const p=willStop(); if(p>14||DRV.v<3){ say('還早，等白線進到黃框再按。',1900); return; } DRV.brake=true; DRV.lock=DRV.nose-DRV.v*DRV.v/(2*BR); play('press'); }
function stepDrive(dt){ const h=HALTS[DRV.leg];
  if(DRV.wait>0){ DRV.wait-=dt; if(DRV.wait<=0){ if(++DRV.leg>=HALTS.length){ DRV.leg=HALTS.length-1; finish(); DRV.wait=1e9; } else { leg(); say(`關門了，下一站${HALTS[DRV.leg][1]}。`); } } return; }
  DRV.time+=dt; const d=DRV.nose-h[3];
  if(DRV.brake){ DRV.v=Math.max(0,DRV.v-BR*dt); DRV.nose=DRV.lock+DRV.v*DRV.v/(2*BR); if(DRV.v===0) arrive(Math.abs(DRV.lock-h[3])); return; }
  const want=Math.min(VMAX,Math.sqrt(h[4]*h[4]+10*Math.max(0,d-55))); DRV.v+=clamp(want-DRV.v,-6*dt,5*dt); DRV.nose-=DRV.v*dt; const p=willStop();
  if(DRV.leg===0&&!DRV.told&&p<62){ DRV.told=1; say('白線進到黃框，就按煞車。',7000); }
  if(p<-8){ DRV.auto=DRV.brake=true; DRV.lock=DRV.nose-DRV.v*DRV.v/(2*BR); } }
function hudDrive(){ const d=DRV.nose-HALTS[DRV.leg][3],w=DRV.wait>0,p=willStop(),now=!w&&!DRV.brake&&DRV.v>3&&Math.abs(p)<=OK; set(D.dist,'text',w?'開門中':`還有 ${Math.max(0,Math.round(d))} 公尺`); set(D.v,'text',String(Math.round(DRV.v*3.6)));
  D.mark.style.left=`${(clamp((50-p)/62.5,0,1)*100).toFixed(2)}%`; D.gauge.classList.toggle('near',p<50);
  set(D.pad,'text',w?'開門中':DRV.brake?'煞車中':now?'現在煞車！':'煞車'); D.pad.classList.toggle('now',now); D.pad.classList.toggle('hold',DRV.brake&&!w);
  const m=WORD[TOD()][1]+18+Math.round(DRV.time/6); set(ui.clock,'text',`${m/60|0}:${String(m%60).padStart(2,'0')}`); }
const rank=n=>n>=9?'機捷該請你去上班了':n>=7?'很穩的司機':n>=5?'乘客坐得很安心':n>=3?'有開過，再練一下':'大家先抓好扶手';
function finish(){ const n=DRV.res.reduce((a,b)=>a+b,0),rec=n>0&&(best===null||n>best); if(rec){ best=n; try{ localStorage.setItem(DKEY,best); }catch(e){} }
  $('#sSum').textContent=n; $('#sRank').textContent=rank(n)+'。'; $('#sList').replaceChildren(...HALTS.map((h,i)=>row(h[1],starText(DRV.res[i])))); $('#sBest').textContent=n>=9?'三站全滿，沒有更好的了。':rec?'這是你最好的一次。':best===null?'':`你最好的一次是 ${best} 顆。`; $('#saveS').href=scoreCard(n); D.card.showModal(); }
const row=(a,b)=>{ const li=document.createElement('li'),x=document.createElement('span'),y=document.createElement('b'); x.textContent=a; y.textContent=b; li.append(x,y); return li; };
function star(c,x,y,r,on){ c.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.46:r; c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q); } c.closePath(); c.lineJoin='round'; c.fillStyle=on?'#f0a51e':'rgba(18,24,48,.14)'; c.fill(); c.fillStyle='#121830'; }
function scoreCard(n){ const k=document.createElement('canvas'),w=k.width=1200,h=k.height=700,c=k.getContext('2d'); paper(c,w,h); c.textAlign='left'; c.font=`700 40px ${FACE}`; c.fillText('自己開到林口，拿到',64,336); c.font=`800 190px ${FACE}`; c.fillText(String(n),56,520); const tw=c.measureText(String(n)).width; c.font=`800 56px ${FACE}`; c.fillText('顆星',76+tw,520); c.font=`700 40px ${FACE}`; c.fillText(rank(n)+'。',64,616);
  c.font=`700 38px ${FACE}`; HALTS.forEach((s,i)=>{ const y=370+i*92; c.textAlign='left'; c.fillText(s[1],720,y); for(let j=0;j<3;j++) star(c,w-64-24-(2-j)*62,y-14,27,j<DRV.res[i]); c.fillStyle='rgba(18,24,48,.2)'; c.fillRect(720,y+30,w-64-720,2); c.fillStyle='#121830'; }); notch(c,w,h); return k.toDataURL('image/png'); }
D.quit.onclick=()=>stopDrive(cur);
D.card.addEventListener('cancel',e=>{ e.preventDefault(); $('#sOff').click(); });
$('#sAgain').onclick=()=>{ D.card.close(); DRV.on=false; startDrive(); };
$('#sOff').onclick=()=>{ D.card.close(); stopDrive(10.16); };
{ addEventListener('pointerdown',e=>{ if(!DRV.on||D.card.open||e.button||e.target.closest('#dQuit,header,dialog')) return; e.preventDefault(); hitBrake(); });
  addEventListener('keydown',e=>{ if(!DRV.on||document.querySelector('dialog[open]')) return; if(e.key==='Escape'){ D.quit.click(); return; } if(e.target===D.quit||e.target.closest('header')) return; if(e.code==='Space'||e.key==='Enter'||e.key==='ArrowDown'){ e.preventDefault(); if(!e.repeat) hitBrake(); } else if(['ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)) e.preventDefault(); });
  for(const k of ['wheel','touchmove']) addEventListener(k,e=>{ if(DRV.on&&!e.target.closest('dialog')) e.preventDefault(); },{passive:false}); addEventListener('contextmenu',e=>{ if(DRV.on||cam.top) e.preventDefault(); }); }

/* ───────── 頂樓放煙火：點哪裡炸哪裡，按住越久越大朵 ───────── */
const UFW=[], ring=$('#charge'); let press=null, seedFW=1;
const skyAt=(x,y)=>{ const a=(x/innerWidth*2-1)*cam.tv*cam.as,b=(1-y/innerHeight*2)*cam.tv,v=[0,1,2].map(i=>cam.f[i]+cam.r[i]*a+cam.u[i]*b),l=Math.hypot(...v); return v.map(q=>q/l); };
function launch(x,y,pow){ const d=skyAt(x,y); d[1]=Math.max(d[1],.045); const far=215,p=[cam.x+d[0]*far,cam.y+d[1]*far,cam.z+d[2]*far],k=seedFW++,kind=pow>=1?2:[0,1,3,0][k%4]; if(UFW.length>=10) UFW.shift(); UFW.push({o:p,at:performance.now(),c:kind===2?[1,.22,.36]:kind===3?[1,.66,.22]:FWC[k*5%6],R:(kind===2?17:11)+pow*19,s:kind,pow}); play('whistle'); setTimeout(()=>{ if(snd.on) snd.boom(.3+pow*.45); },620); }
function userFW(t){ const now=performance.now(); for(let i=UFW.length-1;i>=0;i--) if(now-UFW[i].at>3900||t<16.96) UFW.splice(i,1); return UFW.map(q=>{ const s=(now-q.at)/1000; return { k:-1,o:q.o,a:s<.62?-.9*(1-s/.62):s-.62,c:q.c,R:q.R,s:q.s }; }); }
const power=()=>clamp((performance.now()-press.at-140)/1250,0,1);
addEventListener('pointerdown',e=>{ if(e.button||!e.isPrimary||DRV.on||cur<17.02||e.target.closest('button,a,dialog')) return; press={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()}; });
addEventListener('pointermove',e=>{ if(press&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>14) press=null; });
addEventListener('pointerup',e=>{ if(press&&e.pointerId===press.id){ launch(press.x,press.y,power()); press=null; } }); addEventListener('pointercancel',()=>{ press=null; });
addEventListener('keydown',e=>{ if(e.code==='Space'&&!e.repeat&&cur>=17.02&&!DRV.on&&!document.querySelector('dialog[open]')&&!e.target.closest('button,a')){ e.preventDefault(); launch(innerWidth*(.2+.55*Math.random()),innerHeight*(.14+.24*Math.random()),Math.random()); } });
function stepRing(){ if(!press){ ring.classList.remove('on'); return; } const p=power(); ring.classList.toggle('on',p>0); ring.classList.toggle('full',p>=1); ring.style.transform=`translate(${press.x}px,${press.y}px) translate(-50%,-50%) scale(${(.35+p*.65).toFixed(3)})`; }

/* ───────── 點 101 換燈色、點路上的車 ───────── */
let hue=new Date().getDay(), flash=0; const lamp=[...DAY[2]];
const rainbow=s=>[0,1,2].map(i=>Math.max(.05,.5+.55*Math.cos(6.2832*(s*.12-i/3))));
function stepLamp(dt){ const c=hue===7?rainbow(performance.now()/1000):DAYS[hue][2]; flash*=Math.exp(-dt/260); const k=1-Math.exp(-dt/160); for(let i=0;i<3;i++) lamp[i]+=(c[i]*(1+flash*1.6)-lamp[i])*k; }
function nextLamp(){ hue=(hue+1)%8; flash=1; play('press'); play('ding'); $('#day').textContent=hue===7?'你換成彩虹了':`你換成${DAYS[hue][1]}色了`; }
let tap0=null; const pxPer=w=>innerHeight/(2*cam.tv*w);
addEventListener('pointerdown',e=>{ tap0=e.isPrimary&&!e.button&&!DRV.on&&cur<4.4&&!e.target.closest('button,a,dialog')?[e.clientX,e.clientY,performance.now()]:null; });
addEventListener('pointerup',e=>{ if(!tap0||!e.isPrimary) return; const [x0,y0,at]=tap0; tap0=null; if(Math.hypot(e.clientX-x0,e.clientY-y0)>9||performance.now()-at>600) return; tapCity(x0,y0); });
function tapCity(x,y){ let hit=null,near=1e9; for(const c of cars){ if(c.z===undefined) continue; const [a,b,w]=project(c.x,.7,c.z); if(w>1&&w<95&&Math.hypot(a-x,b-y)<Math.max(20,1.9*pxPer(w))&&w<near){ near=w; hit=c; } }
  if(hit){ hit.hop=performance.now(); play('horn'); return; }
  if(cur<3.6) for(let h=6;h<106;h+=5){ const [a,b,w]=project(18,h,18); if(w>1&&Math.abs(a-x)<Math.max(24,(h>90?3:10)*pxPer(w))&&Math.abs(b-y)<Math.max(14,4*pxPer(w))){ nextLamp(); return; } } }
const hopY=c=>{ if(!c.hop) return 0; const s=(performance.now()-c.hop)/1000; return s<.9?Math.abs(Math.sin(s*7))*1.5*Math.exp(-s*2.6):0; };

/* ───────── 夾娃娃 ───────── */
const TOYS=[['t101','101 娃娃'],['train','機捷小車'],['boba','珍珠奶茶'],['bear','黑熊'],['bird','藍鵲'],['bao','小籠包'],['ice','芒果冰'],['lamp','天燈']];
const TKEY='night-train-toys'; let own={}; try{ own=JSON.parse(localStorage.getItem(TKEY))||{}; }catch(e){}
const owned=()=>TOYS.filter(q=>own[q[0]]).length;
function drawToy(c,id,x,y,r,rot=0){ c.save(); c.translate(x,y); c.rotate(rot); c.scale(r/50,r/50); c.lineJoin=c.lineCap='round';
  const P=(f,...p)=>{ c.beginPath(); p.forEach((q,i)=>i?q.length>2?q.length>4?c.bezierCurveTo(...q):c.quadraticCurveTo(...q):c.lineTo(...q):c.moveTo(...q)); c.closePath(); c.fillStyle=f; c.fill(); };
  const O=(f,x,y,a,b=a,t=0)=>{ c.beginPath(); c.ellipse(x,y,a,b,t,0,7); c.fillStyle=f; c.fill(); }, B=(f,x,y,w,h,q)=>{ c.beginPath(); c.roundRect(x,y,w,h,q); c.fillStyle=f; c.fill(); }, L=(s,w,...p)=>{ c.beginPath(); p.forEach((q,i)=>i?q.length>2?c.quadraticCurveTo(...q):c.lineTo(...q):c.moveTo(...q)); c.strokeStyle=s; c.lineWidth=w; c.stroke(); };
  const face=(y,k=1,col='#2a1d2e')=>{ O(col,-12*k,y,3.6*k,4.4*k); O(col,12*k,y,3.6*k,4.4*k); O('#fff',-10.8*k,y-1.6*k,1.3*k); O('#fff',13.2*k,y-1.6*k,1.3*k); O('rgba(255,110,120,.55)',-20*k,y+7*k,5*k,3.2*k); O('rgba(255,110,120,.55)',20*k,y+7*k,5*k,3.2*k); L(col,2.4*k,[-4*k,y+5*k],[0,y+9*k,4*k,y+5*k]); };
  if(id==='t101'){ L('#2c7d78',5,[0,-34],[0,-49]); O('#ffcf5c',0,-49,3.6); B('#4fb3aa',-9,-38,18,12,3); for(let i=0;i<4;i++){ const w=17+i*2.5,y=-28+i*17; P(i%2?'#5cc4b8':'#4db3a9',[-w+5,y+17],[w-5,y+17],[w,y],[-w,y]); B('#a6e6da',-w-1.500,y-1.500,w*2+3,4,2); } P('#3f9c93',[-22,49],[22,49],[19,40],[-19,40]); O('#e9fbf6',0,12,17,12); face(10,.78); }
  else if(id==='train'){ B('#e9edf5',-34,-40,68,84,24); P('#2f7fe6',[-34,12],[34,12],[34,24],[34,44,14,44],[-14,44],[-34,44,-34,24]); B('#1c2a4e',-26,-32,52,28,12); P('rgba(255,255,255,.22)',[-18,-32],[-4,-32],[-16,-4],[-24,-4]); O('#ffe49a',-23,30,5.5); O('#ffe49a',23,30,5.5); B('#ffbd2e',-34,8,68,5,2); face(16,.85,'#14204a'); }
  else if(id==='boba'){ L('#ef6a8a',7,[8,-22],[16,-50]); P('#e2b98a',[-27,-20],[27,-20],[21,46],[14,49,0,49],[-14,49,-21,46]); P('#f1d6b4',[-27,-20],[27,-20],[26,-8],[8,-2,-6,-9],[-18,-14,-26,-8]); for(const [a,b] of [[-13,38],[-2,42],[9,39],[-8,31],[4,32],[15,31]]) O('#3a1f1a',a,b,5.2); B('#fff',-31,-27,62,9,4.5); P('rgba(255,255,255,.55)',[-24,-27],[-20,-44,0,-44],[20,-44,24,-27]); face(8,.9); }
  else if(id==='bear'){ O('#1d1c22',-27,-30,12); O('#1d1c22',27,-30,12); O('#54424a',-27,-30,6); O('#54424a',27,-30,6); O('#1d1c22',0,26,34,24); O('#26252c',0,-8,36,32); P('#f6edd8',[-24,16],[0,40],[24,16],[17,12],[0,27],[-17,12]); O('#c9a586',0,2,14,10); O('#1a1418',0,-2,5,3.600); L('#1a1418',2.200,[0,1],[0,5]); L('#1a1418',2.200,[-5,5],[0,9,5,5]); for(const s of [-1,1]){ O('#fff',s*14,-13,4.6); O('#1a1418',s*13.500,-12.500,3); O('rgba(255,110,120,.5)',s*24,-2,5,3.200); } }
  else if(id==='bird'){ P('#2667c9',[12,20],[36,34],[50,50],[34,49],[8,36]); P('#f3f6fb',[42,42],[50,50],[36,49]); O('#2f7be0',0,14,31,30); O('#cfe0f7',-4,24,19,18); P('#1f5cb8',[10,2],[34,12,28,34],[14,30,8,14]); O('#1b1d28',-4,-20,25,23); P('#e8402c',[-26,-20],[-48,-13],[-26,-8]); for(const [a,b] of [[-13,-22],[8,-22]]){ O('#ffd23c',a,b,6); O('#10121b',a-1,b,3.400); O('#fff',a,b-1.500,1.200); } L('#e8402c',4,[-7,43],[-9,49]); L('#e8402c',4,[7,43],[7,49]); }
  else if(id==='bao'){ P('#efe3d0',[-44,26],[-46,-6,-16,-22],[0,-40,16,-22],[46,-6,44,26],[40,46,0,46],[-40,46,-44,26]); P('#fff9ee',[-40,20],[-40,-6,-13,-19],[0,-33,13,-19],[40,-6,40,20],[34,40,0,40],[-34,40,-40,20]); for(const a of [-26,-14,0,14,26]) L('#dccbb0',2.600,[a*.28,-24],[a*.8,-14,a*1.050,-1]); O('#e6d6bd',0,-26,8,5); face(16,1.050); }
  else if(id==='ice'){ O('#fff4da',0,-8,33,27); P('#ffb51f',[-33,-2],[-30,-37,0,-37],[30,-37,33,-2],[24,8,16,-2],[8,10,-1,0],[-10,12,-18,0],[-26,8,-33,-2]); for(const [a,b,t] of [[-14,-22,.4],[6,-27,-.3],[18,-14,.6]]){ c.save(); c.translate(a,b); c.rotate(t); B('#ff9310',-6,-5,12,10,3); c.restore(); } O('#e94b5a',-1,-40,6); P('#74c4e8',[-41,2],[41,2],[36,42,16,45],[-16,45],[-36,42,-41,2]); B('#a5def4',-44,-2,88,9,4.500); B('#5aaed6',-15,43,30,6,3); face(20,1); }
  else { const g=c.createLinearGradient(0,-46,0,38); g.addColorStop(0,'#d8402f'); g.addColorStop(.55,'#f4743b'); g.addColorStop(1,'#ffd36b'); P(g,[-19,36],[19,36],[27,18,36,-8],[40,-46,0,-47],[-40,-46,-36,-8],[-27,18,-19,36]); for(const s of [-1,1]){ L('rgba(120,24,20,.35)',2.200,[s*6,35],[s*13,-8,s*5,-46]); L('rgba(120,24,20,.35)',2.200,[s*14,35],[s*31,-6,s*17,-42]); } c.beginPath(); c.ellipse(0,36,19.500,4.500,0,0,7); c.fillStyle='#8f2f1c'; c.fill(); P('#ff9a2e',[0,26],[9,38,5,46],[0,50,-5,46],[-9,38,0,26]); P('#fff0a8',[0,33],[4,41,2,45],[0,47,-2,45],[-4,41,0,33]); O('rgba(255,236,190,.9)',0,-6,21,16); face(-9,.95,'#5a1c10'); }
  c.restore(); }
function toyCanvas(id,s,on=true){ const k=document.createElement('canvas'),c=k.getContext('2d'); k.width=k.height=s; drawToy(c,id,s/2,s/2,s*.47); if(!on){ c.globalCompositeOperation='source-in'; c.fillStyle='#c3cadc'; c.fillRect(0,0,s,s); } return k; }
// 夾到的娃娃坐在頂樓欄杆上
const toyEls=TOYS.map(q=>{ const b=document.createElement('button'); b.type='button'; b.className='toy'; b.inert=true; b.setAttribute('aria-label',q[1]); b.append(toyCanvas(q[0],220)); X.act.before(b); b.onclick=()=>{ play('squeak'); if(!RM) b.firstChild.animate([{transform:'none'},{transform:'scale(1.12,.84)',offset:.2},{transform:'translateY(-46%) scale(.95,1.06)',offset:.52},{transform:'scale(1.08,.9)',offset:.86},{transform:'none'}],{duration:620,easing:'ease-out'}); }; return b; });
function placeToys(t){ const on=t>17.02,s=Math.min(innerHeight*.125,innerWidth*.118); toyEls.forEach((b,i)=>{ if(!on||!own[TOYS[i][0]]){ show(b,false); return; } const half=cam.tv*cam.as*4.2,[x,y,w]=project(-33-(-.83+i*.205)*half,PL+HB.h+3.44,C1.z+HB.d/2+.3); show(b,w>0); if(w>0){ b.style.width=b.style.height=s.toFixed(1)+'px'; b.style.transform=`translate(${(x-s/2).toFixed(1)}px,${(y-s*.95).toFixed(1)}px)`; } }); }
function buildClaws(){ [[1,.26,.48],[1,.72,.18],[.26,.60,1]].forEach((c,i)=>{ const q=(i-1)*1.62,x=CLAW[0]+q,z=CLAW[1]-q,yaw=-.785,C=Math.cos(yaw),N=Math.sin(yaw),at=(u,dy,v,w,h,d,o)=>W.add(x+u*C-v*N,PL+dy,z+u*N+v*C,w,h,d,{yaw,seed:1,style:1,...o});
  at(0,0,0,1.9,1.15,1.9,{c,em:.30}); at(0,1.15,0,1.7,1.7,1.7,{c:c.map(v=>.10+v*.14),em:.55}); at(0,2.85,0,2,.62,2,{c,em:.75}); at(0,3.47,0,2.04,.08,2.04,{c:[1,.9,.75],em:.5}); at(0,.35,.97,.7,.45,.06,{c:[.05,.04,.08],em:.1}); at(.45,.98,1.02,.5,.1,.3,{c:[.9,.9,.95],em:.3});
  for(const s of [-1,1]) for(const v of [-1,1]) at(s*.87,1.1,v*.87,.14,1.8,.14,{c,em:.45}); at(.1,2.45,.87,.5,.12,.06,{c:[.9,.92,1],em:.7});
  [[-.6,.16,[1,.9,.75]],[-.22,.14,[.35,.75,.7]],[.2,.18,[1,.6,.2]],[.6,.15,[.3,.55,1]],[-.42,.52,[.95,.35,.45]],[.05,.5,[.95,.95,1]],[.42,.53,[.15,.14,.18]]].forEach(([u,y,k],j)=>at(u,1.1+y,.86,.36,.34,.1,{c:k,em:.75}));
  G(x,PL+2.6,z,4,c.map(v=>v*.05)); }); }
const K={ box:$('#claw'),cv:$('#clawV'),say:$('#clawSay'),row:$('#clawRow'),go:$('#clawGo'),l:$('#clawL'),r:$('#clawR') }, KW=360, KH=400, PITX=88, TOPY=64;
const cl={ x:52,v:0,y:TOPY,sw:0,sv:0,grip:0,ph:'aim',w:0,toys:[],held:null,slip:0,dir:0,want:null,win:null,raf:0,at:0 };
function fillToys(){ const mix=a=>{ a=[...a]; for(let i=a.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; }, ids=TOYS.map(q=>q[0]), no=mix(ids.filter(i=>!own[i])).slice(0,4); for(const i of mix(ids)) if(no.length<7&&!no.includes(i)) no.push(i);
  cl.toys=no.reverse().map((id,i)=>({id,x:(i<4?124+i*62:154+(i-4)*62)+Math.random()*6-3,y:i<4?KH-60:KH-125-Math.random()*20,px:null,py:0,rot:Math.random()*.5-.25})); for(const q of cl.toys){ q.px=q.x; q.py=q.y; } for(let i=0;i<90;i++) stepToys(1/60); }
const TR=33;
function stepToys(dt){ const T=cl.toys; for(const q of T){ if(q===cl.held) continue; const vx=(q.x-q.px)*.94,vy=(q.y-q.py)*.985; q.px=q.x; q.py=q.y; q.x+=Math.abs(vx)<.04?0:vx; q.y+=vy+900*dt*dt; q.rot+=vx/TR*.6; }
  for(let n=0;n<6;n++){ for(let i=0;i<T.length;i++) for(let j=i+1;j<T.length;j++){ const a=T[i],b=T[j]; if(a===cl.held||b===cl.held) continue; const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,o=TR*1.86-d; if(o>0){ const u=dx/d*o/2,v=dy/d*o/2; a.x-=u; a.y-=v; b.x+=u; b.y+=v; } }
    for(const q of T){ if(q===cl.held) continue; const pit=q.x<PITX+6&&(q.y<KH-120||q.pit); if(pit){ q.pit=true; q.x=clamp(q.x,14+TR*.9,PITX-TR*.55); } else { q.x=clamp(q.x,PITX+8+TR,KW-14-TR); if(q.y>KH-28-TR){ q.y=KH-28-TR; q.x+=(q.px-q.x)*.3; } } } }
  for(let i=T.length-1;i>=0;i--) if(T[i].pit&&T[i].y>KH+50) won(T.splice(i,1)[0]); }
function under(x){ let b=null; for(const q of cl.toys) if(!q.pit&&q!==cl.held&&Math.abs(q.x-x)<TR*.86&&(!b||q.y-Math.sqrt(Math.max(0,TR*TR-(q.x-x)**2))<b.y-Math.sqrt(Math.max(0,TR*TR-(b.x-x)**2)))) b=q; return b; }
const hard=id=>id==='bear'||id==='bird'?.34:.5;
function won(q){ const first=!own[q.id]; own[q.id]=(own[q.id]||0)+1; try{ localStorage.setItem(TKEY,JSON.stringify(own)); }catch(e){} cl.win={id:q.id,at:performance.now(),first}; play('chime'); play('squeak'); const n=TOYS.find(a=>a[0]===q.id)[1]; clawSay(first?(owned()===TOYS.length?`夾到${n}，八種都到齊了！`:`夾到${n}！它會坐在頂樓的欄杆上。`):`又夾到一隻${n}。`); clawRow(); if(cl.toys.length<4) setTimeout(()=>{ if(!cl.held) fillToys(); },1700); }
const clawSay=s=>{ K.say.textContent=s; };
function clawRow(){ K.row.replaceChildren(...TOYS.map(q=>{ const li=document.createElement('li'),k=toyCanvas(q[0],96,!!own[q[0]]); k.setAttribute('role','img'); k.setAttribute('aria-label',own[q[0]]?q[1]:`還沒夾到${q[1]}`); li.append(k); return li; })); }
function dropClaw(){ if(cl.ph!=='aim'||cl.win) return; if(cl.x<PITX+14){ clawSay('先把爪子移到娃娃上面。'); return; } cl.ph='down'; cl.want=null; cl.dir=0; play('press'); }
function stepClaw(dt){ stepToys(dt); const v0=cl.v; let tv=0;
  if(cl.ph==='aim'){ if(cl.dir) tv=cl.dir*165; else if(cl.want!==null) tv=clamp((cl.want-cl.x)*9,-330,330); } else if(cl.ph==='carry') tv=clamp((50-cl.x)*7,-190,190);
  cl.v+=(tv-cl.v)*(1-Math.exp(-dt*14)); cl.x=clamp(cl.x+cl.v*dt,50,KW-44); if(cl.x<=50&&cl.v<0||cl.x>=KW-44&&cl.v>0) cl.v=0; cl.sv+=(-70*cl.sw-6*cl.sv)*dt-(cl.v-v0)*.55; cl.sw=clamp(cl.sw+cl.sv*dt,-26,26);
  const tip=cl.x+cl.sw*.55;
  if(cl.ph==='down'){ const q=under(tip),lim=(q?q.y-10:KH-66); cl.y+=235*dt; if(cl.y>=lim){ cl.y=lim; cl.ph='close'; cl.w=.42; cl.target=q; play('press'); } }
  else if(cl.ph==='close'){ cl.w-=dt; cl.grip=Math.min(1,cl.grip+dt*4); if(cl.w<=0){ const q=cl.target,o=q?Math.abs(q.x-tip)/TR:9; if(q&&cl.toys.includes(q)&&o<.86){ cl.held=q; cl.off=[q.x-tip,q.y-cl.y]; cl.slip=o<=hard(q.id)?0:TOPY+(cl.y-TOPY)*(.35+.45*Math.random()); } cl.ph='up'; } }
  else if(cl.ph==='up'){ cl.y-=165*dt; if(cl.held&&cl.slip&&cl.y<=cl.slip){ letGo(); clawSay('滑掉了！對準中間一點。'); } if(cl.y<=TOPY){ cl.y=TOPY; if(cl.held) cl.ph='carry'; else { cl.ph='aim'; cl.grip=0; if(!cl.slip) clawSay('沒夾到，再試一次。'); cl.slip=0; } } }
  else if(cl.ph==='carry'&&cl.x<53&&Math.abs(cl.sw)<7){ letGo(); cl.ph='open'; cl.w=.5; }
  else if(cl.ph==='open'){ cl.w-=dt; if(cl.w<=0) cl.ph='aim'; }
  if(cl.ph!=='close'&&cl.ph!=='up'&&cl.ph!=='carry') cl.grip=Math.max(0,cl.grip-dt*5);
  if(cl.held){ const q=cl.held; q.x=cl.x+cl.sw*.55+cl.off[0]; q.y=cl.y+cl.off[1]; q.px=q.x; q.py=q.y; } if(cl.win&&performance.now()-cl.win.at>1700) cl.win=null; }
function letGo(){ const q=cl.held; if(!q) return; q.px=q.x; q.py=q.y; cl.held=null; }
function drawClaw(){ const k=K.cv,c=k.getContext('2d'),s=k.width/KW; c.setTransform(s,0,0,s,0,0);
  const g=c.createLinearGradient(0,0,0,KH); g.addColorStop(0,'#3a2468'); g.addColorStop(1,'#8f4a86'); c.fillStyle=g; c.fillRect(0,0,KW,KH);
  c.fillStyle='rgba(255,255,255,.07)'; for(let i=0;i<9;i++) for(let j=0;j<8;j++) star2(c,24+i*40+(j%2)*20,62+j*42,4);
  for(let i=0;i<13;i++){ const on=(i+(performance.now()/380|0))%3===0&&!RM; c.fillStyle=on?'#fff3b8':'#ffb84d'; c.beginPath(); c.arc(16+i*27.3,12,5,0,7); c.fill(); }
  c.fillStyle='#d9deec'; c.fillRect(10,28,KW-20,7); c.fillStyle='#aeb6cd'; c.fillRect(10,35,KW-20,3);
  c.fillStyle='#1a1030'; c.fillRect(10,KH-108,PITX-10,108);
  const tip=cl.x+cl.sw*.55,aim=cl.ph==='aim'&&!cl.win?under(tip):null;
  if(cl.ph==='aim'&&cl.x>PITX+14){ const y1=aim?aim.y-TR+2:KH-30; c.strokeStyle='rgba(255,255,255,.4)'; c.lineWidth=2; c.setLineDash([5,8]); c.beginPath(); c.moveTo(tip,cl.y+30); c.lineTo(tip,y1); c.stroke(); c.setLineDash([]); if(aim){ const ok=Math.abs(aim.x-tip)/TR<=hard(aim.id); c.strokeStyle=ok?'#ffe27a':'rgba(255,255,255,.45)'; c.lineWidth=ok?5:2.5; c.beginPath(); c.arc(aim.x,aim.y,TR+3,0,7); c.stroke(); } }
  const T=[...cl.toys].sort((a,b)=>a.y-b.y); for(const q of T) if(q.pit||q!==cl.held) drawToy(c,q.id,q.x,q.y,TR+2,q.rot);
  c.fillStyle='#ffcf5c'; c.fillRect(10,KH-28,PITX-10,28); c.fillStyle='#7a3410'; c.font=`800 15px ${FACE}`; c.textAlign='center'; c.fillText('掉這裡',10+(PITX-10)/2,KH-9); c.fillStyle='rgba(220,235,255,.55)'; c.fillRect(PITX,KH-120,5,120); c.fillStyle='#5d2f6a'; c.fillRect(PITX+5,KH-28,KW-PITX-5,28);
  // 爪子
  const a=cl.sw*.0105; c.strokeStyle='#c9cfe0'; c.lineWidth=3; c.beginPath(); c.moveTo(cl.x,34); c.lineTo(tip,cl.y); c.stroke(); c.fillStyle='#eef1f8'; c.beginPath(); c.roundRect(cl.x-22,24,44,17,5); c.fill();
  const jaw=f=>{ c.save(); c.translate(tip,cl.y); c.rotate(-a); const o=1-cl.grip; for(const m of f){ c.save(); c.scale(m,1); c.rotate(-.1-o*.34); c.strokeStyle='#dfe4ef'; c.lineWidth=6; c.lineCap=c.lineJoin='round'; c.beginPath(); c.moveTo(4,4); c.lineTo(27,16); c.lineTo(25,38); c.lineTo(14,45); c.stroke(); c.restore(); } c.restore(); };
  if(cl.held) drawToy(c,cl.held.id,cl.held.x,cl.held.y,TR+2,cl.held.rot); jaw([-1,1]); c.save(); c.translate(tip,cl.y); c.rotate(-a); c.fillStyle='#ff5c8a'; c.beginPath(); c.roundRect(-13,-10,26,20,7); c.fill(); c.fillStyle='rgba(255,255,255,.5)'; c.fillRect(-8,-6,5,11); c.restore();
  c.fillStyle='rgba(255,255,255,.06)'; c.beginPath(); c.moveTo(210,0); c.lineTo(262,0); c.lineTo(132,KH); c.lineTo(80,KH); c.fill();
  if(cl.win){ const u=(performance.now()-cl.win.at)/1000,p=RM?1:Math.min(1,u/.28),z=p<1?1-(1-p)**3*1.2+Math.sin(p*3.14)*.14:1; c.fillStyle='rgba(26,14,52,.72)'; c.fillRect(0,0,KW,KH); c.save(); c.translate(KW/2,KH/2-14); c.rotate(RM?0:u*.35); for(let i=0;i<12;i++){ c.rotate(Math.PI/6); c.fillStyle='rgba(255,214,110,.32)'; c.beginPath(); c.moveTo(0,0); c.lineTo(-26,-230); c.lineTo(26,-230); c.fill(); } c.restore(); drawToy(c,cl.win.id,KW/2,KH/2-14,Math.max(.1,z)*88,0); c.fillStyle='#fff'; c.font=`800 28px ${FACE}`; c.textAlign='center'; c.fillText(TOYS.find(q=>q[0]===cl.win.id)[1],KW/2,KH-54); } }
const star2=(c,x,y,r)=>{ c.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r; c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q); } c.fill(); };
function clawLoop(n){ if(!K.box.open){ cl.raf=0; return; } cl.raf=requestAnimationFrame(clawLoop); let dt=Math.min(.05,(n-cl.at)/1000); cl.at=n; while(dt>0){ stepClaw(Math.min(dt,1/60)); dt-=1/60; } drawClaw(); }
function openClaw(){ K.cv.width=KW*2; K.cv.height=KH*2; if(cl.toys.length<4) fillToys(); clawRow(); clawSay('把爪子移到娃娃上面，發亮就按「夾」。'); K.box.showModal(); K.go.focus({preventScroll:true}); cl.at=performance.now(); if(!cl.raf) cl.raf=requestAnimationFrame(clawLoop); }
K.box.addEventListener('click',e=>{ if(e.target===K.box||e.target.closest('[data-close]')) K.box.close(); }); K.box.addEventListener('close',()=>{ cl.dir=0; cl.want=null; });
K.go.onclick=dropClaw;
for(const [b,d] of [[K.l,-1],[K.r,1]]){ b.addEventListener('pointerdown',e=>{ if(e.button) return; cl.dir=d; cl.want=null; try{ b.setPointerCapture(e.pointerId); }catch(e){} }); for(const k of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(k,()=>{ cl.dir=0; }); b.addEventListener('contextmenu',e=>e.preventDefault()); b.addEventListener('click',e=>{ if(!e.detail) cl.want=clamp(cl.x+d*24,50,KW-44); }); }
{ let id=null; const at=e=>{ const r=K.cv.getBoundingClientRect(); cl.want=clamp((e.clientX-r.left)/r.width*KW,50,KW-44); }; K.cv.addEventListener('pointerdown',e=>{ if(e.button) return; id=e.pointerId; try{ K.cv.setPointerCapture(id); }catch(e){} at(e); }); K.cv.addEventListener('pointermove',e=>{ if(e.pointerId===id) at(e); }); for(const k of ['pointerup','pointercancel']) K.cv.addEventListener(k,()=>{ id=null; }); }
K.box.addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ e.preventDefault(); cl.want=null; cl.dir=e.key==='ArrowLeft'?-1:1; } }); K.box.addEventListener('keyup',e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight') cl.dir=0; });

/* ───────── 到站停一下：滑得再快，每一站都會先停住 ───────── */
const GATES=STOPS.slice(1,-1).map(s=>s[0]), DWELL=430;
let pin=null, auto=false, lastIn=-1e9, lastWheel=0, prevT=0;
const topOf=t=>t/T_END*maxScroll()*.985+1;
function gate(t,now){ // 回傳鏡頭該去的 t；中間有站就先停在那一站
  if(pin){ if(Math.abs(t-pin.t)>.004) scrollTo({top:topOf(pin.t),behavior:'instant'}); return pin.t; }
  const a=prevT; prevT=t; if(auto||t===a||now-lastIn>1500) return t; lastIn=Math.max(lastIn,now-700); // 慣性還在滑就一直算數
  const g=t>a?GATES.find(q=>q>a+.012&&q<t):[...GATES].reverse().find(q=>q<a-.012&&q>t); if(g===undefined) return t;
  pin={t:g,at:0,from:now}; prevT=g; document.documentElement.classList.add('halt'); scrollTo({top:topOf(g),behavior:'instant'}); return g; }
function stepGate(now){ if(!pin) return; if(!pin.at){ if(Math.abs(cur-pin.t)<.03||now-pin.from>2600){ pin.at=now; if(!RM) ui.plate.animate([{transform:'none'},{transform:'scale(1.07)',offset:.35},{transform:'none'}],{duration:380,easing:'ease-out'}); play('press'); } return; }
  if(now-pin.at<DWELL||now-lastWheel<140&&now-pin.at<1200) return; prevT=pin.t; pin=null; document.documentElement.classList.remove('halt'); }
const unpin=()=>{ pin=null; document.documentElement.classList.remove('halt'); };
addEventListener('wheel',e=>{ if(DRV.on||e.ctrlKey||e.target.closest('dialog')) return; const n=performance.now(); lastIn=lastWheel=n; auto=false; if(pin) e.preventDefault(); },{passive:false});
for(const k of ['touchstart','touchmove','touchend']) addEventListener(k,e=>{ if(DRV.on||e.target.closest('dialog,button')) return; lastIn=performance.now(); auto=false; },{passive:true});
addEventListener('keydown',e=>{ if(DRV.on||e.target.closest('dialog')) return; if(e.key==='Home'||e.key==='End') auto=true; else if(['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(e.key)){ if(pin&&cur<17.02&&!e.target.closest('button,a')) e.preventDefault(); lastIn=performance.now(); auto=false; } });

/* ───────── 開始 ───────── */
let goal=0,cur=0,last=0,slow=0,frames=0,ups=0;
const read=()=>{ if(DRV.on) return; goal=gate(clamp(scrollY/(maxScroll()*.985)*T_END,0,T_END),performance.now()); if(RM){ goal=[...STOPS.map(s=>s[0]),.5,5.15,5.85,7.7,9.86,11.45,14.95,16.6].reduce((a,b)=>Math.abs(b-goal)<Math.abs(a-goal)?b:a); } };
function loop(now){ requestAnimationFrame(loop); if(document.hidden) return; const dt=Math.min(100,now-last); last=now; if(DRV.on){ stepDrive(dt/1000); stepLamp(dt); goal=cur=nearT(DRV.nose+NOSE); stepSky(dt); draw(cur,RM?0:now/1000); hudDrive(); mix(cur,now/1000,now); tune(dt); return; } read(); const was=cur; { const step=(goal-cur)*(1-Math.exp(-dt/170)),m=auto?9:dt*.0026; cur=RM?goal:cur+clamp(step,-m,m); } if(Math.abs(goal-cur)<.0004) cur=goal;
  stepGate(now); stepLamp(dt); stepSky(dt); stepLook(cur,cur-was,dt); draw(cur,RM?0:now/1000); hud(cur); extras(cur,dt); mix(cur,now/1000,now); stepRing(); tune(dt); }
function tune(dt){
  if(dt<90){ frames++; slow+=dt; } if(frames===50){ const ms=slow/50; if(ms>24&&scale>.5) scale*=.84; else if(ms<12.5&&scale<1&&ups<4){ scale=Math.min(1,scale/.84); ups++; } frames=0; slow=0; } }
async function start(){
  addEventListener('scroll',read,{passive:true}); addEventListener('resize',read); read(); cur=goal; stepSky(0); store(); applyMode(); askWeather();
  if(!gl){ document.body.classList.add('nogl','ready'); const f=()=>{ cur=goal; Object.assign(cam,{x:0,y:0,z:0,vp:new Float32Array(16)}); hud(cur); }; X.book.hidden=X.mood.hidden=X.snd.hidden=true; document.body.classList.add('nogl'); addEventListener('scroll',f,{passive:true}); f(); return; }
  buildCity(); build101(); buildStation(); buildLine(); buildTaipei(); buildTrees(); buildLinkou(); buildHome(); buildLanterns(); buildCityHall(); buildRails(); buildClaws(); initGL();
  const text='市政府站臺BL18CityHall台北車站林口A19TaipeiMainStationLinkou威秀影城新光三越國父紀念館自由廣場臺北大巨蛋世貿中心四四南村昕境東森長庚醫院停剪髮房屋仲介炭火燒肉日式鍋居酒今晚的午夜開演MITSUIOUTLETPARK:0123456789';
  const font=document.fonts.load(`800 40px "Chiron GoRound TC"`,text).catch(()=>{}); await Promise.race([font,new Promise(r=>setTimeout(r,2200))]); upAtlas(); font.then(()=>upAtlas());
  last=performance.now(); requestAnimationFrame(n=>{ loop(n); document.body.classList.add('ready'); });
}
cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); location.reload(); });
start().catch(e=>{ console.error(e); document.body.classList.add('nogl','ready'); });
})();
