/* 末班車，回林口：捲動驅動的 3D 夜景。原生 WebGL2，沒有外部程式庫。 */
(() => {
'use strict';

/* ───────── 內容：要改作品、站名、文案，改這裡就好 ───────── */
const WORKS = [
  { id:'xiaobenben', name:'小本本',           desc:'手機記帳本，可以分帳、抓旅行預算、看每月回顧。', url:'https://btsai19.github.io/xiaobenben/',     bg:'#f3f4f8', fg:'#1f3fae' },
  { id:'mahjong',    name:'開一桌',           desc:'台灣 16 張麻將記分，自動算台數、排莊和連莊。',   url:'https://btsai19.github.io/mahjong/',        bg:'#1f7d72', fg:'#fff6dc' },
  { id:'grid',       name:'THE GRID',         desc:'自己做的瀏覽器遊戲合集，有西洋棋、21 點和掃雷。', url:'https://btsai19.github.io/THE_GRID/',       bg:'#15161c', fg:'#efece7' },
  { id:'vibe',       name:"What's the Vibe?", desc:'不知道吃什麼的時候，讓它幫你決定。',             url:'https://btsai19.github.io/MealRandomizer/', bg:'#8a35e0', fg:'#ffffff' },
  { id:'grnd',       name:'GRND',             desc:'記錄打球、健身、喝水和體重的每日面板。',         url:'https://btsai19.github.io/GRND/',           bg:'#101208', fg:'#d4ff4e' },
  { id:'walletiq',   name:'WalletIQ',         desc:'比較信用卡回饋，找出每筆消費該刷哪張。',         url:'https://btsai19.github.io/WalletIQ/',       bg:'#0f3d6e', fg:'#ffd98a' },
];
const RED = '#e3002c', BLUE = '#2a7de1', HOME = '#ffc46b';
const PLATES = [ // [開始的 t, 代碼, 中文, 英文, 顏色]
  [0,    'R02', '象山',         'Xiangshan', RED],
  [1.95, 'R03', '台北101/世貿', 'Taipei 101/World Trade Center', RED],
  [4.2,  'A1',  '台北車站',     'Taipei Main Station', BLUE],
  [6.95, 'A2',  '三重',         'Sanchong', BLUE],
  [7.3,  'A3',  '新北產業園區', 'New Taipei Industrial Park', BLUE],
  [7.5,  'A4',  '新莊副都心',   'Xinzhuang Fuduxin', BLUE],
  [7.7,  'A5',  '泰山',         'Taishan', BLUE],
  [7.88, 'A6',  '泰山貴和',     'Taishan Guihe', BLUE],
  [8.06, 'A7',  '體育大學',     'National Taiwan Sport University', BLUE],
  [8.24, 'A8',  '長庚醫院',     'Chang Gung Memorial Hospital', BLUE],
  [8.42, 'A9',  '林口',         'Linkou', BLUE],
  [9.0,  '家',  '到家',         'Home', HOME],
];
const LINES = [ // 站牌上方的一句話 [開始, 結束, 文字]
  [2.2, 4.1,  '招牌都還亮著，點一個看看我做的東西。'],
  [4.35,5.6,  '往下走，末班車在月台等。'],
  [6.5, 7.25, '過了河，101 就在身後了。'],
  [7.45,8.0,  '一站一站，窗外慢慢暗下來。'],
  [8.2, 8.9,  '上了台地，風會涼一點。'],
];
const STOPS = [ // 路線圖 [t, 名稱]
  [0,'象山'],[2.75,'信義'],[5.1,'台北車站'],[7.0,'淡水河'],[7.85,'新莊'],[8.55,'林口'],[10,'家'],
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
const T_END = 10;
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

const C1 = { x:-34, z:-912 }, C2 = { x:-6, z:-902 };
function blocked(x,z,w,d){
  const hit=(x0,x1,z0,z1)=>x+w/2>x0&&x-w/2<x1&&z+d/2>z0&&z-d/2<z1;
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
    if (i===0 && j===0) continue; // 台北 101
    const xinyi = east && bz>-62 && Math.abs(bx)<120;
    const main  = east && bz<-90 && bz>-260 && Math.abs(bx)<130;
    const n = lk ? (R()<.55?1:2) : xinyi ? (R()<.4?1:2) : (R()<.35?3:2);
    const cell = 23/n;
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
  }
  // 路燈
  for (let i=-4;i<=4;i++) for (let z=126;z>-1010;z-=12){
    const x=36*i; if (z>-352&&z<-326||z<=-326&&z>-490||z<-628&&z>-782) continue;
    if (Math.abs(x)<33&&z<-98&&z>-226||x===0&&z<-215&&z>-350) continue;
    if (z<-864&&z>-946&&x<32&&x>-80) continue;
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
  W.add(x,y,z,1.5,18,1.5,{c:DAY[2],style:1,em:1.3,taper:.25}); y+=18;
  G(x,y+.4,z,2.4,REDL,1,0);
  G(x,96,z,20,DAY[2].map(v=>v*.10));
}
function a101(x,y,z){ // 一節竹節：下窄上寬，用倒梯形蓋住內核
  W.a.length-=FL; const g=[.05,.11,.11];
  W.add(x,y,z,13.2,7.7,13.2,{c:g,style:2,lit:.55,seed:y,taper:1.25});
  W.add(x,y+7.7,z,16.9,.3,16.9,{c:DAY[2].map(v=>.3+.7*v),style:9,em:1.2});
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

function buildHome(){
  const tile=[.47,.4,.33], dark=[.2,.18,.18], g=PL;
  const tower=(cx,cz,w,h,d,bays,seed,lit)=>{
    W.add(cx,g,cz,w,h,d,{c:tile,lit,style:4,seed});
    const f=cz+d/2,b=cz-d/2;
    for (let i=0;i<=bays;i++){ const x=cx-w/2+w*i/bays; W.add(x,g,f+.25,.7,h+1.2,.9,{c:i%2?tile:dark,style:7}); W.add(x,g,b-.25,.7,h+1.2,.9,{c:tile,style:7}); }
    for (let i=0;i<bays;i++) if (i%2===0) for (let k=3;k<h;k++){ const x=cx-w/2+w*(i+.5)/bays, bw=w/bays-.9;
      W.add(x,g+k,f+.8,bw,.18,1.6,{c:[.6,.54,.46],style:7}); W.add(x,g+k+.18,f+1.55,bw,.5,.08,{c:[.27,.27,.26],style:7}); }
    W.add(cx,g+h,cz,w+1,.5,d+1,{c:[1,.78,.48],style:9,em:.95});
    // 女兒牆與屋突
    for (const s of [-1,1]) { W.add(cx,g+h+.5,cz+s*(d/2+.3),w+1,1.1,.4,{c:tile,style:7}); W.add(cx+s*(w/2+.3),g+h+.5,cz,.4,1.1,d+1,{c:tile,style:7}); }
  };
  tower(C1.x,C1.z,21,29,13,7,31,.26); tower(C2.x,C2.z,15,12,11,5,33,.34);
  // 屋頂：後方機房和一圈燈
  W.add(C1.x+5,g+29.5,C1.z-3.4,8,3.4,5,{c:tile,style:7}); W.add(C1.x+5,g+32.9,C1.z-3.4,8.4,.25,5.4,{c:[1,.78,.48],style:1,em:.9});
  for (let i=0;i<9;i++) G(C1.x-9.4+i*2.35,g+31,C1.z+6.6,.26,WARM);
  G(C1.x+5,g+35.5,C1.z-3.4,1.2,REDL,1,1);
  // 大廳、水池、門口
  W.add(-19,g,-899,38,3.2,6,{c:[.4,.34,.28],style:7}); W.add(-19,g+.3,-895.9,35,2.3,.2,{c:[1,.74,.42],style:1,em:.8}); W.add(-19,g+3.2,-898.4,40,.4,8.6,{c:[.6,.52,.44],style:7});
  for (let i=0;i<13;i++) W.add(-36+i*2.85,g,-894.8,.3,3.2,.3,{c:[.3,.25,.2],style:1});
  W.add(-25,g+.05,-886,20,.25,6.4,{c:[.5,.48,.45],style:7}); W.add(-25,g+.2,-886,19,.2,5.4,{c:[.08,.75,.85],style:8,em:1});
  G(-25,g+1,-886,13,[.03,.16,.19]);
  for (let i=0;i<12;i++) for (const x of [-46,14]) G(x+rr(-1,1),g+.7,-874-i*5,.7,WARM);
  for (const x of [-23,-9]) { W.add(x,g,-873,1.6,3.6,1.6,{c:tile,style:7}); W.add(x,g+3.6,-873,2,.25,2,{c:[1,.78,.48],style:1,em:1.2}); }
  for (let i=0;i<30;i++){ const s=i%2?1:-1; tree(-16+s*rr(9,30),PL,-rr(872,882),rr(3.5,6)); }
  for (let i=0;i<70;i++){ const x=rr(-74,32),z=-rr(778,868),cx=((x+18)%36+36)%36-18,cz=((z+18)%36+36)%36-18; if (Math.abs(cx)<7.5||Math.abs(cz)<7.5||Math.abs(x+10)<9||Math.abs(cx-cz*.6)<2.5||Math.abs(x-trackX(z)+2.9)<9) continue; tree(x,PL,z,rr(3.4,6)); }
  for (let i=0;i<16;i++) tree(i%2?rr(-60,-48):rr(6,24),PL,-rr(886,930),rr(4,7));
}

/* ───────── 貼圖：招牌與樹 ───────── */
const AS=2048, ATL={ works:[], fill:[], trees:[] };
WORKS.forEach((w,i)=>ATL.works.push([i*256,0,256,896]));
for (let i=0;i<16;i++) ATL.fill.push([i*128,896,128,448]);
ATL.a1=[0,1344,1024,208]; ATL.a9=[1024,1344,1024,208]; ATL.station=[1536,0,512,104];
for (let i=0;i<4;i++) ATL.trees.push([i*480,1560,470,480]);
const FILL=[['牙醫','#fff','#0a7a4b'],['滷肉飯','#c9151b','#ffe9a8'],['藥局','#fff','#d81f2a'],['珍珠奶茶','#f2b21b','#3b1c07'],['補習班','#12479c','#fff'],['豆花','#ffe9c9','#8c2f14'],['影印','#0c6fb5','#fff'],['機車行','#f7d117','#111'],['書局','#176b45','#fff'],['眼鏡','#fff','#1a49b5'],['火鍋','#a80f16','#ffd34d'],['理髮','#1f2a5c','#fff'],['麵店','#f5f0df','#b3141c'],['旅社','#5d1791','#ffd9f4'],['鐘錶','#161616','#ffcf5e'],['水餃','#d6451b','#fff']];
const FONT='"Chiron GoRound TC","PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
function quad(x,y,z,w,h,r,kind,ax=1,az=0){
  const u0=(r[0]+1)/AS,u1=(r[0]+r[2]-1)/AS,v0=(r[1]+1)/AS,v1=(r[1]+r[3]-1)/AS;
  const p=[[-.5,-.5,u0,v1],[.5,-.5,u1,v1],[.5,.5,u1,v0],[-.5,.5,u0,v0]];
  for (const i of [0,1,2,0,2,3]) { const q=p[i]; quads.push(x+q[0]*w*ax,y+q[1]*h,z+q[0]*w*az,q[2],q[3],kind); }
}
function sign(x,y,z,w,h,r){ quad(x,y,z,w,h,r,0); }
function tree(x,y,z,h,kind=1){ const r=pick(ATL.trees),a=R()*3; const yy=y+h*.48;
  quad(x,yy,z,h,h,r,kind,Math.cos(a),Math.sin(a)); quad(x,yy,z,h,h,r,kind,-Math.sin(a),Math.cos(a)); }
const workSigns=[];
function buildSigns(){
  const zs=[66,44,-4,-26,-50,-76], side=[-1,-1,1,-1,1,-1];
  WORKS.forEach((w,i)=>{ const x=side[i]*5.2,y=9.6,z=zs[i],ww=2.7,hh=9.4;
    W.add(x,y-hh/2-.12,z-.22,ww+.24,hh+.24,.36,{c:[.08,.08,.1],style:1}); W.add(x+side[i]*1.6,y+3,z-.22,1.6,.2,.2,{c:[.2,.2,.22],style:1}); W.add(x+side[i]*1.6,y-3,z-.22,1.6,.2,.2,{c:[.2,.2,.22],style:1});
    sign(x,y,z,ww,hh,ATL.works[i]); workSigns.push({x,y,z,w:ww,h:hh}); });
  let k=0;
  for (let z=104;z>-98;z-=6.5) for (const s of [-1,1]){
    if (s>0&&z>1&&z<36) continue; if (Math.abs(((z+18)%36+36)%36-18)<5.5) continue;
    if (zs.some((q,i)=>side[i]===s&&z<q+11&&z>q-4)) continue;
    const h=rr(3.4,5.6),w=h/3.5,y=rr(5,12),x=s*(6.5-w/2+.1),zz=z+rr(-1,1);
    W.add(x,y-h/2-.06,zz-.15,w+.12,h+.12,.24,{c:[.1,.1,.12],style:1}); sign(x,y,zz,w,h,ATL.fill[k++%16]);
  }
}
function drawAtlas(cv){
  const c=cv.getContext('2d'); c.clearRect(0,0,AS,AS); c.textAlign='center'; c.textBaseline='middle';
  const box=(r,bg)=>{ c.fillStyle=bg; c.fillRect(...r); const g=c.createLinearGradient(r[0],0,r[0]+r[2],0); g.addColorStop(0,'rgba(0,0,0,.28)'); g.addColorStop(.2,'rgba(0,0,0,0)'); g.addColorStop(.8,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.28)'); c.fillStyle=g; c.fillRect(...r); };
  const fit=(t,max,size,wt)=>{ do { c.font=`${wt} ${size}px ${FONT}`; size-=4; } while (c.measureText(t).width>max&&size>10); };
  WORKS.forEach((w,i)=>{ const r=ATL.works[i],cx=r[0]+r[2]/2,cy=r[1]+r[3]/2; box(r,w.bg);
    c.strokeStyle=w.fg; c.lineWidth=7; c.beginPath(); c.roundRect(r[0]+18,r[1]+18,r[2]-36,r[3]-36,26); c.stroke(); c.fillStyle=w.fg;
    const cjk=/[\u4e00-\u9fff]/.test(w.name);
    if (cjk||w.name.length<=4){ const n=w.name.length,st=(r[3]-120)/n; c.font=`800 ${Math.min(178,st*.92)}px ${FONT}`; [...w.name].forEach((ch,k)=>c.fillText(ch,cx,r[1]+60+st*(k+.5)+6)); }
    else { c.save(); c.translate(cx,cy); c.rotate(Math.PI/2); fit(w.name,r[3]-110,150,800); c.fillText(w.name,0,8); c.restore(); } });
  FILL.forEach((f,i)=>{ const r=ATL.fill[i]; box(r,f[1]); c.fillStyle=f[2]; const n=f[0].length,st=(r[3]-36)/n; c.font=`800 ${Math.min(100,st*.9)}px ${FONT}`; [...f[0]].forEach((ch,k)=>c.fillText(ch,r[0]+r[2]/2,r[1]+18+st*(k+.5)+4)); });
  const plate=(r,code,zh,en)=>{ c.fillStyle='#0b1322'; c.fillRect(...r); c.fillStyle=BLUE; c.fillRect(r[0],r[1]+r[3]-20,r[2],20); c.beginPath(); c.roundRect(r[0]+34,r[1]+34,170,120,24); c.fill();
    c.fillStyle='#fff'; c.font=`800 92px ${FONT}`; c.fillText(code,r[0]+119,r[1]+98); c.textAlign='left'; c.font=`700 92px ${FONT}`; c.fillText(zh,r[0]+240,r[1]+76); c.font=`500 42px ${FONT}`; c.fillText(en,r[0]+244,r[1]+150); c.textAlign='center'; };
  plate(ATL.a1,'A1','台北車站','Taipei Main Station'); plate(ATL.a9,'A9','林口','Linkou');
  { const r=ATL.station; c.fillStyle='#ffe2ae'; fit('台北車站',r[2]-30,92,800); c.fillText('台北車站',r[0]+r[2]/2,r[1]+r[3]/2+4); }
  _s=77; ATL.trees.forEach(r=>{ const cx=r[0]+r[2]/2,b=r[1]+r[3]-4; c.strokeStyle='#17120f'; c.lineCap='round';
    c.lineWidth=16; c.beginPath(); c.moveTo(cx,b); c.quadraticCurveTo(cx+rr(-20,20),b-120,cx+rr(-16,16),b-220); c.stroke(); c.lineWidth=8;
    for (let k=0;k<6;k++){ c.beginPath(); c.moveTo(cx,b-130-k*12); c.lineTo(cx+rr(-120,120),b-rr(230,330)); c.stroke(); }
    for (let k=0;k<620;k++){ const a=R()*6.283,q=Math.sqrt(R()),x=cx+Math.cos(a)*q*185*(1+.1*Math.sin(a*5)),y=b-275+Math.sin(a)*q*160+rr(-14,14),l=.5+.5*(b-275-y)/160; const v=28+34*Math.max(0,l)+rr(-8,12);
      c.fillStyle=`rgb(${v*.62|0},${v|0},${v*.6|0})`; c.beginPath(); c.ellipse(x,y,rr(8,20),rr(5,12),R()*3,0,7); c.fill(); } });
}
function buildTrees(){
  for (let k=0;k<420;k++){ const z=rr(196,300),x=rr(-190,150),px=-30+(292-z)*.1; const near=z>262;
    if (Math.abs(x-px)<(near?13:7)) continue; if (near&&x>px&&x<px+26&&z<285) continue;
    tree(x,ground(x,z)-.6,z,rr(8,13)*(near?1.05:1)); }
  for (const [x,z,h] of [[-52,274,17],[-58,282,19],[-6,276,15],[2,281,19],[-48,266,13]]) tree(x,ground(x,z)-1,z,h);
  for (let k=0;k<620;k++){ const z=-rr(640,772),x=rr(-230,230); if (Math.abs(x-trackX(z)+2.9)<8) continue; tree(x,ground(x,z)-.6,z,rr(6,12)); }
  for (let z=120;z>-98;z-=9) for (const s of [-1,1]) if (R()<.4) tree(s*6.1,0,z,rr(3,4.4));
  for (let k=0;k<26;k++) { const s=k%2?1:-1; tree(s*rr(7,30),0,-rr(104,160),rr(4,7)); }
  for (let z=-776;z>-868;z-=8) for (const s of [-1,1]) tree(-10+s*rr(11,15),PL,z,rr(4.5,6.5));
  for (let x=-300;x<300;x+=9) if (R()<.6) tree(x,0,-rr(472,482),rr(4,7));
}

/* ───────── 著色器 ───────── */
const COMMON=`#version 300 es
precision highp float; precision highp int;
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime,uFog,uClip; uniform vec3 uDay;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return h31(vec3(p,p.x*.37+1.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 skyBase(vec3 d){float h=max(d.y,0.);vec3 c=mix(vec3(.020,.032,.085),vec3(.004,.008,.030),smoothstep(0.,.5,h));return c+vec3(.075,.040,.022)*exp(-h*11.);}
vec3 fog(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);d/=max(l,.001);float f=1.-exp(-pow(l*uFog,2.));return mix(c,skyBase(vec3(d.x,max(d.y,.015),d.z)),f);}
`;
const SH={
box:[COMMON+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3;
out vec3 vW,vN,vL; flat out vec3 vLn,vS; flat out vec4 vC; flat out vec3 vM;
vec3 rot(vec3 p){float c=cos(i3.w),s=sin(i3.w);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);c=cos(i0.w);s=sin(i0.w);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
void main(){float t=mix(1.,i1.w,aP.y);vec3 l=vec3(aP.x*t*i1.x,aP.y*i1.y,aP.z*t*i1.z);vL=l;vLn=aN;vS=i1.xyz;vC=i2;vM=i3.xyz;
 vec3 n=aN;if(abs(aN.y)<.5)n.y=(1.-i1.w)*.5*dot(abs(aN.xz),i1.xz)/i1.y;vN=rot(normalize(n));vW=rot(l)+i0.xyz;gl_Position=uVP*vec4(vW,1);}`,
COMMON+`
in vec3 vW,vN,vL; flat in vec3 vLn,vS; flat in vec4 vC; flat in vec3 vM; out vec4 o;
float bx(vec2 f,vec2 m,vec2 a){vec2 q=smoothstep(m-a,m+a,f)*smoothstep(m-a,m+a,1.-f);return q.x*q.y;}
void main(){ if(vW.y<uClip)discard;
 int st=int(vM.x+.5);vec3 c=vC.rgb,n=normalize(vN),col;float s=vC.a,face=vLn.x*3.+vLn.z*5.+9.;
 bool side=abs(vLn.y)<.5;float u=abs(vLn.x)>.5?vL.z+vS.z*.5:vL.x+vS.x*.5,v=vL.y;
 float ug=smoothstep(-1.,-5.,vW.y);
 vec3 amb=vec3(.10,.125,.22)*(.55+.45*n.y)+vec3(.09,.1,.15)*max(dot(n,normalize(vec3(-.5,.3,.6))),0.);
 amb+=ug*.34;
 if(st==1){col=c*(amb+vM.z);}
 else if(st==9){col=side?c*vM.z:vec3(.03,.034,.05);}
 else if(st==5||st==6){vec2 q=side?vec2(u,v):vL.xz;vec2 g=abs(fract(q/(st==5?1.5:4.))-.5);vec2 w=fwidth(q/(st==5?1.5:4.));float ln=max(smoothstep(.5-w.x*1.5,.5,g.x),smoothstep(.5-w.y*1.5,.5,g.y))*(1.-smoothstep(.1,.4,max(w.x,w.y)));
  float a=st==5?.235+.10*n.y+.06*abs(n.x):.09+.05*n.y;if(st==6){float l=abs(fract(vW.z/4.)-.5);a+=.3*exp(-l*l*22.)*(side?1.:.6)*ug;}
  if(st==5&&!side&&n.y>.5)a+=.25*exp(-pow(abs(fract((vL.x+5.)/4.)-.5)*4.,2.));
  col=c*a*(1.-.4*ln)*vec3(1.,.99,.97);}
 else if(st==7){col=c*(amb*1.3+vec3(1.,.72,.42)*(.20*exp(-max(vW.y-44.,0.)/7.)+.05+.10*smoothstep(69.,73.,vW.y)));}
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
  float k=h11(s*7.3+1.),cw=st==2?.85:st==4?1.5:mix(.85,1.9,k);vec2 q=vec2(u/cw,v);vec2 w=fwidth(q);float ld=exp2(floor(log2(max(max(w.x,w.y)*2.6,1.))));ld=min(ld,8.);q/=ld;w/=ld;vec2 id=floor(q),f=fract(q);float far=smoothstep(.45,1.,max(w.x,w.y));float nr=1.-smoothstep(1.,2.,ld);
  vec2 m=st==2?vec2(.08,.18):st==4?vec2(.17,.24):k>.6?vec2(.03,.27):vec2(.2,.25);
  float win=bx(f,m,max(w*.6,vec2(.01)));
  float r=h31(vec3(id,s+face)),r2=h31(vec3(id.yx,s*1.7+face)),fl=h21(vec2(id.y,s+3.));
  float lit=vM.y*(st==0?(fl<.22?1.7:.75):1.);float on=step(r,lit);
  float cool=st==4?.12:st==2?.8:mix(.15,.75,h11(s*3.1));
  vec3 wc=mix(vec3(1.,.62,.27),st==2?vec3(.72,1.,.86):vec3(.72,.87,1.),step(r2,cool));
  vec3 avgc=mix(vec3(1.,.62,.27),st==2?vec3(.72,1.,.86):vec3(.72,.87,1.),cool);
  float it=.18+.95*r2*r2+.25*step(.93,fract(r*37.));it*=.75+.25*f.y;
  float cl=min(max(w.x,w.y)*8.,1.);it*=mix((1.-.55*smoothstep(.03,.015,abs(f.x-.5)))*(.72+.28*step(h11(r*91.)*.55,abs(f.x-.5)*1.6))*(1.-.35*step(.5,h11(r*57.))*step(.62,f.y)),1.,cl);it*=mix(.8,1.,nr);
  vec3 e=mix(on*win*wc*it,avgc*vM.y*.5*(1.-2.*m.x)*(1.-2.*m.y)*(.6+.8*fl),far);
  vec3 wall=c*(amb+vec3(1.,.58,.26)*.34*exp(-v/4.5)*(st==2?.4:1.));
  wall=mix(wall,wall*.45+vec3(.006,.009,.016),win*(1.-far));
  col=wall+e;
  if(st==0&&v<3.3&&v>1.){float g=u/2.7,sg=floor(g),hs=h31(vec3(sg,s,face));vec3 pc=hs<.3?vec3(1.,.8,.5):hs<.5?vec3(.75,.92,1.):hs<.65?vec3(1.,.35,.25):hs<.8?vec3(.4,1.,.6):vec3(1.,.9,.7);
   float a=step(.05,fract(g))*step(fract(g),.95),shop=step(1.1,v)*step(v,2.6),bnd=step(2.65,v)*step(v,3.25);
   col=mix(col,pc*(shop*(.55+.35*h21(floor(vec2(u*2.6,v*3.))))+bnd*.85)*step(hs,.86)*a,(1.-far)*step(.1,shop+bnd));}
  if(st==2){float t=v/vS.y;col+=uDay*(.05+.16*t*t)*smoothstep(20.,60.,vW.y);col+=vec3(.7,1.,.85)*.03;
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
 vec3 n=normalize(vN);vec3 amb=vec3(.10,.125,.22);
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
 vec3 av=am*.055+vec3(.02);if(ax<6.||az<6.)av+=am*.13;col=mix(col,av,far);
 o=vec4(fog(mix(wild,col,smoothstep(.4,.6,vK)),vW),1);}`],
tex:[COMMON+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aU;out vec3 vW;out vec3 vU;void main(){vW=aP;vU=aU;vec3 p=aP;if(aU.z>.5)p.x+=sin(uTime*.9+aP.z*.7+aP.x)*.05*(1.-fract(aU.y*4.));gl_Position=uVP*vec4(p,1);}`,
COMMON+`in vec3 vW,vU;uniform sampler2D uT;out vec4 o;void main(){if(vW.y<uClip)discard;vec4 t=texture(uT,vU.xy);if(t.a<.45)discard;vec3 c=t.rgb/max(t.a,.01);c=pow(c,vec3(2.2));
 if(vU.z<.5)c=c*(1.15-.5*smoothstep(.45,.9,dot(c,vec3(.33))))+.004;else{float street=smoothstep(12.,0.,vW.y)*.5+smoothstep(56.,44.,vW.y)*step(43.,vW.y)*.45*step(vW.z,-760.);c*=vec3(.32,.4,.62)+vec3(1.,.6,.3)*2.4*street;}
 o=vec4(fog(c,vW),1);}`],
pts:[COMMON+`layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform float uPx;out vec3 vC;out float vY;
void main(){vec3 p=a0.xyz;float k=1.;if(a1.w>1.5){float q=mod(a2.x+uTime*a2.y,a2.z)-a2.z*.5;p.z+=q;k=smoothstep(0.,8.,a2.z*.5-abs(q));}else if(a1.w>.5)k=.15+.85*smoothstep(.2,.9,sin(uTime*2.2+a2.x));
 vY=p.y;gl_Position=uVP*vec4(p,1);float s=a0.w*2.2*uPx/max(gl_Position.w,.1);float m=max(s,1.6);k*=min(1.,pow(s/m,1.2)+.08);gl_PointSize=min(m,420.);float l=length(p-uCam);k*=exp(-pow(l*uFog*.8,2.))*smoothstep(1.,7.,l);vC=a1.rgb*k;}`,
COMMON+`in vec3 vC;in float vY;out vec4 o;void main(){if(vY<uClip)discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float g=pow(1.-r,2.);o=vec4(vC*(g*.35+exp(-r*26.)*2.2),0);}`],
sky:[`#version 300 es
layout(location=0) in vec2 aP;out vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,1.,1);}`,
COMMON+`in vec2 vP;uniform vec3 uR,uU,uF;uniform vec2 uTan;out vec4 o;
void main(){vec3 d=normalize(uF+uR*vP.x*uTan.x+uU*vP.y*uTan.y);if(uClip>-50.)d.y=-d.y;vec3 c=skyBase(d);
 if(d.y>0.){vec2 q=d.xz/(d.y+.12);float n=vn(q*1.3+uTime*.006)*.5+vn(q*2.9+4.)*.28+vn(q*6.1)*.15+vn(q*13.)*.07;float cl=smoothstep(.46,.8,n)*smoothstep(.0,.12,d.y);c+=cl*(vec3(.040,.030,.034)*exp(-d.y*3.2)+vec3(.004,.007,.016));
  vec3 g=floor(d*190.);float s=step(.9972,h31(g));vec3 l=fract(d*190.)-.5;c+=s*exp(-dot(l,l)*22.)*(1.-cl)*smoothstep(.08,.4,d.y)*vec3(.6,.68,.85)*(.4+h31(g+7.));}
 vec3 md=normalize(vec3(-.24,.172,1.));float m=dot(d,md);c+=vec3(1.,.9,.72)*(smoothstep(.99985,.99990,m)*1.5*(.75+.25*vn(d.xy*260.))+.10*exp((m-1.)*2400.)+.035*exp((m-1.)*190.));
 o=vec4(c,1);}`],
water:[COMMON+`layout(location=0) in vec3 aP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1);}`,
COMMON+`in vec3 vW;uniform sampler2D uT;uniform vec2 uRes;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 d=vW-uCam;float l=length(d);
 float n=vn(vW.xz*vec2(.35,.9)+vec2(uTime*.25,uTime*.5))-.5,n2=vn(vW.xz*vec2(1.1,2.6)-uTime*.7)-.5;vec2 of=vec2(n*.014+n2*.006,n*.03+n2*.016)*clamp(60./l,.25,1.6);vec3 c=vec3(0);float w=0.;
 for(int i=-4;i<=4;i++){float k=exp(-float(i*i)*.09);c+=texture(uT,clamp(uv+of+vec2(0,float(i)*.0085*(1.+n)),.002,.998)).rgb*k;w+=k;}
 float fr=.32+.6*pow(1.-abs(d.y)/l,4.);o=vec4(fog(c/w*fr+vec3(.003,.007,.014),vW),1);}`],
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
let P={}, vao={}, count={}, atlasTex, fb=null, HF, MS=0, scale=1, dynBuf, dyn=new Float32Array(FL*96), dynN=0;
function prog(k){ const p=gl.createProgram();
  SH[k].forEach((s,i)=>{ const h=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER); gl.shaderSource(h,s); gl.compileShader(h); if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw Error(k+(i?' fs ':' vs ')+gl.getShaderInfoLog(h)); gl.attachShader(p,h); });
  gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(k+' '+gl.getProgramInfoLog(p));
  const u={}; for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); } P[k]={p,u}; }
const buf=(d,t=gl.ARRAY_BUFFER,us=gl.STATIC_DRAW)=>{ const b=gl.createBuffer(); gl.bindBuffer(t,b); gl.bufferData(t,d,us); return b; };
const attr=(l,n,st,of,dv=0)=>{ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,n,gl.FLOAT,false,st*4,of*4); gl.vertexAttribDivisor(l,dv); };
const mkVao=(k,f)=>{ vao[k]=gl.createVertexArray(); gl.bindVertexArray(vao[k]); f(); gl.bindVertexArray(null); };

function initGL(){
  Object.keys(SH).forEach(prog);
  HF=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const s=gl.getInternalformatParameter(gl.RENDERBUFFER,HF?gl.RGBA16F:gl.RGBA8,gl.SAMPLES); MS=s&&s.length?Math.min(4,s[0]):0;
  const cube=[]; for (const [n,a,b] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]])
    for (const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) { const p=[0,1,2].map(k=>(n[k]+a[k]*i+b[k]*j)*.5); cube.push(p[0],p[1]+.5,p[2],...n); }
  const cb=buf(new Float32Array(cube));
  const boxV=ib=>()=>{ gl.bindBuffer(gl.ARRAY_BUFFER,cb); attr(0,3,6,0); attr(1,3,6,3); gl.bindBuffer(gl.ARRAY_BUFFER,ib); for(let i=0;i<4;i++) attr(2+i,4,FL,i*4,1); };
  const bins=new Map(); for(let i=0;i<W.a.length;i+=FL){ const a=W.a,k=Math.floor(a[i]/90)+','+Math.floor(a[i+2]/60); let b=bins.get(k); if(!b) bins.set(k,b={i:[],lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]}); b.i.push(i); const e=Math.hypot(a[i+4],a[i+6])/2,h=a[i+5]+(a[i+15]?e:0); [[a[i]-e,a[i+1]-(a[i+15]?e:0),a[i+2]-e],[a[i]+e,a[i+1]+h,a[i+2]+e]].forEach((p,s)=>p.forEach((v,j)=>{ s?b.hi[j]=Math.max(b.hi[j],v):b.lo[j]=Math.min(b.lo[j],v); })); }
  const sorted=new Float32Array(W.a.length); let at=0; for(const b of bins.values()){ b.s=at; b.n=b.i.length; for(const i of b.i){ for(let j=0;j<FL;j++) sorted[at*FL+j]=W.a[i+j]; at++; } b.i=null;  chunks.push(b); }
  const ib=buf(sorted); for(const b of chunks){ b.v=gl.createVertexArray(); gl.bindVertexArray(b.v); gl.bindBuffer(gl.ARRAY_BUFFER,cb); attr(0,3,6,0); attr(1,3,6,3); gl.bindBuffer(gl.ARRAY_BUFFER,ib); for(let i=0;i<4;i++) attr(2+i,4,FL,b.s*FL+i*4,1); } gl.bindVertexArray(null);
  dynBuf=buf(dyn,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW); mkVao('dyn',boxV(dynBuf));
  // 地形
  const v=[],ix=[],nx=100,nz=210,X=i=>-700+i*14,Z=j=>420-j*8;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){ const x=X(i),z=Z(j),h=ground(x,z),a=ground(x+2,z)-ground(x-2,z),b=ground(x,z+2)-ground(x,z-2),l=Math.hypot(a,4,b);
    const city=Math.abs(x)<415&&(z<150&&z>-334||z<-462&&z>-640||z<-768)?1:0; v.push(x,h,z,-a/l,4/l,-b/l,city); }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){ const a=j*(nx+1)+i,b=a+nx+1; ix.push(a,a+1,b,a+1,b+1,b); }
  mkVao('land',()=>{ buf(new Float32Array(v)); attr(0,3,7,0); attr(1,4,7,3); buf(new Uint32Array(ix),gl.ELEMENT_ARRAY_BUFFER); }); count.land=ix.length;
  mkVao('tex',()=>{ buf(new Float32Array(quads)); attr(0,3,6,0); attr(1,3,6,3); }); count.tex=quads.length/6;
  mkVao('pts',()=>{ buf(new Float32Array(glow)); attr(0,4,12,0); attr(1,4,12,4); attr(2,4,12,8); }); count.pts=glow.length/12;
  mkVao('tri',()=>{ buf(new Float32Array([-1,-1,3,-1,-1,3])); attr(0,2,2,0); });
  mkVao('water',()=>{ buf(new Float32Array([-700,-1.4,-335,-700,-1.4,-468,700,-1.4,-335,700,-1.4,-335,-700,-1.4,-468,700,-1.4,-468])); attr(0,3,3,0); });
  atlasTex=gl.createTexture();
}
function upAtlas(){ const c=document.createElement('canvas'); c.width=c.height=AS; drawAtlas(c); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,atlasTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c); gl.generateMipmap(gl.TEXTURE_2D);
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
 [0,   -32,82,292,  -3,-5, 42,.0013],
 [.9,  -29,83,262,  -1,-6, 43,.0013],
 [1.75,-10,50,182,   3,-7, 47,.0014],
 [2.35,-.5,15,104,   3, 3, 54,.0018],
 [2.9,  0, 8.6,58,   7,12, 58,.002],
 [3.5, .2, 7.4,4,    1, 5, 56,.002],
 [4.0,  0, 6.2,-60,  0, 2, 54,.002],
 [4.35, 0, 3.6,-104, 0,-5, 55,.002],
 [4.8,  0,-9.4,-147, 0,-5, 60,.0015],
 [5.25,-.8,-9.5,-186,15, 0, 60,.0015],
 [5.7,  0,-9.6,-240, 6, 0, 62,.0015],
 [6.05, 0,-2,-296,   0, 6, 60,.0015],
 [6.3, -8,17,-344,  10, 0, 56,.0014],
 [6.65,-34,20,-410, 80,-3, 50,.0012],
 [7.0, -56,17,-468,158,-1, 46,.0010],
 [7.22,-52,22,-500,120,-3, 46,.0012],
 [7.6, -34,25,-552, 46,-7, 52,.0014],
 [8.0, -30,44,-632, 22,-3, 52,.0014],
 [8.45,-2, 68,-752,  4,-9, 50,.0014],
 [8.85,-13,54,-846,-11, 6, 52,.0014],
 [9.15,-19,59,-862,-18, 5, 52,.0013],
 [9.42,-12,76,-872,-26,-6, 50,.0011],
 [9.7, -12,84,-900, 78,-10,44,.0008],
 [10,  -36,77.3,-917.5,176,-.6,30,.00050],
];
const TRAIN=[[0,-190],[5.2,-190],[5.7,-264],[6.05,-318],[6.3,-350],[6.65,-368],[7.0,-404],[7.22,-452],[7.6,-560],[8,-660],[8.45,-790],[8.8,-845],[10,-845]];
function curve(K,t,j){ // 單調三次內插，不會衝過頭
  const n=K.length; if(t<=K[0][0]) return K[0][j]; if(t>=K[n-1][0]) return K[n-1][j]; let i=0; while(t>K[i+1][0]) i++;
  const sl=k=>(K[k+1][j]-K[k][j])/(K[k+1][0]-K[k][0]); const tan=k=>{ if(k===0||k===n-1) return 0; const a=sl(k-1),b=sl(k); if(a*b<=0) return 0; const h0=K[k][0]-K[k-1][0],h1=K[k+1][0]-K[k][0]; return 3*(h0+h1)/((2*h1+h0)/a+(h1+2*h0)/b); };
  const h=K[i+1][0]-K[i][0],u=(t-K[i][0])/h,u2=u*u,u3=u2*u; return (2*u3-3*u2+1)*K[i][j]+(u3-2*u2+u)*h*tan(i)+(-2*u3+3*u2)*K[i+1][j]+(u3-u2)*h*tan(i+1);
}
const cam={};
function setCam(t,time){
  const g=j=>curve(CAM,t,j); let x=g(1),y=g(2),z=g(3),yaw=g(4),pit=g(5),fov=g(6);
  if(z<-100&&z>-330&&t<6.4){ // 地下段貼著坡道走
    const f=z>-236?shaftY(z)+2.7:rail(z)+4, k=Math.min(S((-100-z)/12),S((z+330)/30)); y=y*(1-k)+f*k; }
  const as=innerWidth/innerHeight;
  if(as<1){ yaw+=(1-as)*(t<1.6?13*(1-S(t-.6)):0); if(t>9.7) yaw+=(1-as)*10*S((t-9.7)/.3); }
  if(!RM){ x+=Math.sin(time*.23)*.12; y+=Math.sin(time*.31)*.09; yaw+=Math.sin(time*.17)*.12; }
  const tv=Math.max(Math.tan(rad(fov)/2),Math.tan(rad(fov)/2)*.88/as), ty=rad(yaw),tp=rad(pit),sy=Math.sin(ty),cy=Math.cos(ty),sp=Math.sin(tp),cp=Math.cos(tp);
  Object.assign(cam,{x,y,z,as,tv,fog:g(7),f:[sy*cp,sp,-cy*cp],r:[cy,0,sy],u:[-sy*sp,cp,cy*sp]});
  cam.vp=vp(false); }
function vp(mir){ const n=.25,f=2600,{r,u,tv,as}=cam,F=cam.f,m=(a)=>-(a[0]*cam.x+a[1]*cam.y+a[2]*cam.z);
  const X=[...r,m(r)].map(v=>v/(tv*as)),Y=[...u,m(u)].map(v=>v/tv),Wd=[...F,m(F)],A=(f+n)/(f-n),B=-2*f*n/(f-n),Zc=Wd.map((v,i)=>v*A+(i===3?B:0));
  const rows=[X,Y,Zc,Wd]; if(mir) for(const q of rows){ q[3]+=q[1]*2*-1.4; q[1]=-q[1]; }
  const o=new Float32Array(16); for(let i=0;i<4;i++)for(let j=0;j<4;j++) o[j*4+i]=rows[i][j]; return o; }
function project(x,y,z){ const m=cam.vp,w=m[3]*x+m[7]*y+m[11]*z+m[15]; return [(.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth,(.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight,w]; }
const HOMEWIN=[C1.x+6,PL+15.12,C1.z+6.5];
function setDyn(t,time){ const d=new Boxes();
  if(t<4.6) for(const c of cars){ const q=((c.ph+time*c.sp)%250+250)%250-125,z=10+q; if(Math.abs(q)>118||Math.abs(z-cam.z)>150) continue; d.add(c.x,.22,z,1.25,.52,3.2,{style:1,c:c.col,em:.1,seed:1}); d.add(c.x,.72,z+.1,1.1,.44,1.7,{style:1,c:[.03,.035,.05],em:.1,seed:1,taper:.86}); if(c.col[0]>.9) d.add(c.x,1.16,z+.1,.4,.14,.2,{style:1,c:[1,.75,.2],em:1.2,seed:1}); } const zc=curve(TRAIN,t,1);
  for(let i=0;i<4;i++){ const z=zc+(i-1.5)*13.3,a=z-6,b=z+6; d.add(trackX(z),rail(z)+.35,z,2.3,2.75,13,{style:3,seed:i*9+2,yaw:Math.atan2(trackX(a)-trackX(b),12),pitch:Math.atan2(rail(a)-rail(b),12)}); }
  const on=S((t-9.02)/.08); d.add(...HOMEWIN,1.9,.72,.3,{style:1,c:[1,.62,.24],em:.02+on*2.6}); dynN=d.a.length/FL; dyn.set(d.a); gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf); gl.bufferSubData(gl.ARRAY_BUFFER,0,dyn); }

function use(k,m,time,clip){ const q=P[k]; gl.useProgram(q.p); const u=q.u; u.uVP&&gl.uniformMatrix4fv(u.uVP,false,m); u.uCam&&gl.uniform3f(u.uCam,cam.x,cam.y,cam.z); u.uTime&&gl.uniform1f(u.uTime,time); u.uFog&&gl.uniform1f(u.uFog,cam.fog); u.uClip&&gl.uniform1f(u.uClip,clip); u.uDay&&gl.uniform3fv(u.uDay,DAY[2]); return u; }
function seen(b,m){ let l=0,r=0,t=0,d=0,n=0; for(let i=0;i<8;i++){ const x=i&1?b.hi[0]:b.lo[0],y=i&2?b.hi[1]:b.lo[1],z=i&4?b.hi[2]:b.lo[2],X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[3]*x+m[7]*y+m[11]*z+m[15]; if(X<-w)l++; if(X>w)r++; if(Y<-w)d++; if(Y>w)t++; if(w<0)n++; } return l<8&&r<8&&t<8&&d<8&&n<8; }
function scene(m,time,clip,h){
  const mir=clip>-50; gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.frontFace(mir?gl.CW:gl.CCW);
  use('box',m,time,clip); for(const b of chunks) if(seen(b,m)){ gl.bindVertexArray(b.v); gl.drawArraysInstanced(gl.TRIANGLES,0,36,b.n); } gl.bindVertexArray(vao.dyn); gl.drawArraysInstanced(gl.TRIANGLES,0,36,dynN);
  if(!mir){ use('land',m,time,clip); gl.bindVertexArray(vao.land); gl.drawElements(gl.TRIANGLES,count.land,gl.UNSIGNED_INT,0); }
  gl.disable(gl.CULL_FACE); const u=use('tex',m,time,clip); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,atlasTex); gl.uniform1i(u.uT,0); gl.bindVertexArray(vao.tex); gl.drawArrays(gl.TRIANGLES,0,count.tex);
  gl.frontFace(gl.CCW); const s=use('sky',m,time,clip); gl.uniform3fv(s.uR,cam.r); gl.uniform3fv(s.uU,cam.u); gl.uniform3fv(s.uF,cam.f); gl.uniform2f(s.uTan,cam.tv*cam.as,cam.tv); gl.bindVertexArray(vao.tri); gl.drawArrays(gl.TRIANGLES,0,3);
  if(!mir&&cam.river){ const w=use('water',m,time,clip); gl.bindTexture(gl.TEXTURE_2D,fb.ref.t); gl.uniform1i(w.uT,0); gl.uniform2f(w.uRes,fb.w,fb.h); gl.bindVertexArray(vao.water); gl.drawArrays(gl.TRIANGLES,0,6); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false); const p=use('pts',m,time,clip); gl.uniform1f(p.uPx,h/(2*cam.tv)); gl.bindVertexArray(vao.pts); gl.drawArrays(gl.POINTS,0,count.pts); gl.depthMask(true); gl.disable(gl.BLEND);
}
function pass(dst,mode,a,dx,dy,b,c,time=0,dim=1){ gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null); gl.viewport(0,0,dst?dst.w:fb.w,dst?dst.h:fb.h); const u=P.post.u; gl.useProgram(P.post.p); [a,b,c].forEach((x,i)=>{ if(x){ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,x.t); } }); gl.uniform1i(u.uA,0); gl.uniform1i(u.uB,b?1:0); gl.uniform1i(u.uC,c?2:0); gl.uniform1i(u.uMode,mode); gl.uniform2f(u.uD,dx,dy); gl.uniform1f(u.uTime,time); gl.uniform1f(u.uDim,dim); gl.drawArrays(gl.TRIANGLES,0,3); gl.activeTexture(gl.TEXTURE0); }
function draw(t,time){
  sizeGL(); setCam(t,time); setDyn(t,time); cam.river=t<2||t>6&&t<8.5||t>9.5;
  if(t>6&&t<8.2){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ref.f); gl.viewport(0,0,fb.ref.w,fb.ref.h); scene(vp(true),time,-1.4,fb.ref.h); }
  else if(cam.river){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ref.f); gl.clearColor(.03,.03,.05,1); gl.clear(gl.COLOR_BUFFER_BIT); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,MS?fb.ms:fb.main.f); gl.viewport(0,0,fb.w,fb.h); scene(cam.vp,time,-99,fb.h);
  if(MS){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb.main.f); gl.blitFramebuffer(0,0,fb.w,fb.h,0,0,fb.w,fb.h,gl.COLOR_BUFFER_BIT,gl.NEAREST); }
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vao.tri); const {a1,b1,a2,b2}=fb;
  pass(a1,0,fb.main,1/fb.w,1/fb.h); pass(b1,1,a1,1/a1.w,0); pass(a1,1,b1,0,1/a1.h); pass(a2,1,a1,1/a1.w,1/a1.h); pass(b2,1,a2,1/a2.w,0); pass(a2,1,b2,0,1/a2.h); pass(b2,1,a2,1.8/a2.w,0); pass(a2,1,b2,0,1.8/a2.h);
  pass(null,2,fb.main,0,0,a1,a2,time); }

/* ───────── 介面 ───────── */
const ui={ hero:$('#hero'),fin:$('#final'),plate:$('#plate'),code:$('#code'),zh:$('#zh'),en:$('#en'),line:$('#line'),clock:$('#clock'),route:$('#route'),dot:$('#dot'),t101:$('#tag101'),thome:$('#tagHome'),signs:$('#signs'),dlg:$('#works'),list:$('#workList') };
$('#day').textContent=`星期${DAY[0]}亮${DAY[1]}色`;
const signEls=WORKS.map(w=>{ const a=document.createElement('a'); a.href=w.url; a.target='_blank'; a.rel='noopener'; a.className='sign'; a.tabIndex=-1; a.setAttribute('aria-hidden','true'); a.innerHTML='<span></span>'; a.firstChild.textContent=w.desc; ui.signs.append(a);
  const li=document.createElement('li'),b=document.createElement('a'); b.href=w.url; b.target='_blank'; b.rel='noopener'; b.innerHTML='<i></i><span><b></b><small></small></span>'; b.children[0].style.cssText=`background:${w.bg};color:${w.fg}`; b.children[0].textContent=[...w.name][0]; b.querySelector('b').textContent=w.name; b.querySelector('small').textContent=w.desc; li.append(b); ui.list.append(li); return a; });
const maxScroll=()=>document.documentElement.scrollHeight-innerHeight;
const go=t=>scrollTo({top:t/T_END*maxScroll()*.985+1,behavior:RM?'auto':'smooth'});
const stopEls=STOPS.map(([t,n],i)=>{ const b=document.createElement('button'); b.type='button'; b.style.setProperty('--p',i/(STOPS.length-1)); b.innerHTML='<i></i><span></span>'; b.lastChild.textContent=n; b.onclick=()=>go(t); ui.route.append(b); return b; });
document.querySelectorAll('[data-works]').forEach(b=>b.onclick=()=>ui.dlg.showModal());
$('#close').onclick=()=>ui.dlg.close(); ui.dlg.onclick=e=>{ if(e.target===ui.dlg) ui.dlg.close(); };
$('#again').onclick=()=>go(0);
const set=(el,k,v)=>{ if(el['_'+k]!==v){ el['_'+k]=v; if(k==='text') el.textContent=v; else el.style[k]=v; } };
const show=(el,on)=>{ if(el._on!==on){ el._on=on; el.classList.toggle('on',on); el.inert=!on; } };
let plateNow=null;
function hud(t){
  show(ui.hero,t<1.15); show(ui.fin,t>9.72);
  let p=PLATES[0]; for(const q of PLATES) if(t>=q[0]) p=q;
  if(p!==plateNow){ plateNow=p; ui.plate.style.setProperty('--line',p[4]); ui.plate.classList.toggle('home',p[1]==='家'); ui.code.textContent=p[1]; ui.zh.textContent=p[2]; ui.en.textContent=p[3]; if(!RM) ui.plate.animate([{transform:'rotateX(-70deg)',opacity:.2},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'}); }
  show(ui.plate,t<9.72);
  const l=LINES.find(q=>t>=q[0]&&t<q[1]); if(l) set(ui.line,'text',l[2]); show(ui.line,!!l);
  const m=23*60+8+Math.round(t/T_END*46); set(ui.clock,'text',`${m/60|0}:${String(m%60).padStart(2,'0')}`);
  let i=0; while(i<STOPS.length-2&&t>=STOPS[i+1][0]) i++; const f=clamp((t-STOPS[i][0])/(STOPS[i+1][0]-STOPS[i][0]),0,1),pos=(i+f)/(STOPS.length-1); ui.route.style.setProperty('--pos',pos.toFixed(4));
  const near=Math.round(pos*(STOPS.length-1)); stopEls.forEach((b,k)=>{ if(b._c!==(k===near)){ b._c=k===near; b.toggleAttribute('data-now',b._c); b._c?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'); } });
  const pin=(el,p,on)=>{ const [x,y,w]=project(...p); show(el,on&&w>0&&x>0&&x<innerWidth); if(w>0) el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  pin(ui.t101,[26,96,18],t>.02&&t<1.35); pin(ui.thome,[HOMEWIN[0]+1.2,HOMEWIN[1]+.5,HOMEWIN[2]],t>9.08&&t<9.45);
  signEls.forEach((a,k)=>{ const s=workSigns[k],[x0,y0,w]=project(s.x-s.w/2,s.y+s.h/2,s.z),[x1,y1]=project(s.x+s.w/2,s.y-s.h/2,s.z); const on=t>1.9&&t<4.3&&w>5&&w<70&&x1>0&&x0<innerWidth&&y1>0; if(a._on!==on){ a._on=on; a.classList.toggle('on',on); } if(on){ a.style.transform=`translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`; a.style.width=(x1-x0).toFixed(1)+'px'; a.style.height=(y1-y0).toFixed(1)+'px'; a.classList.toggle('flip',x0>innerWidth/2); } });
}

/* ───────── 開始 ───────── */
let goal=0,cur=0,last=0,slow=0,frames=0;
const read=()=>{ goal=clamp(scrollY/(maxScroll()*.985)*T_END,0,T_END); if(RM){ let b=STOPS[0][0]; for(const s of STOPS) if(goal>=s[0]-.45) b=s[0]; goal=b; } };
function loop(now){ requestAnimationFrame(loop); if(document.hidden) return; const dt=Math.min(100,now-last); last=now; cur=RM?goal:cur+(goal-cur)*(1-Math.exp(-dt/170)); if(Math.abs(goal-cur)<.0004) cur=goal;
  draw(cur,RM?0:now/1000); hud(cur);
  if(dt<90){ frames++; slow+=dt; } if(frames===50){ const ms=slow/50; if(ms>24&&scale>.5) scale*=.84; frames=0; slow=0; } }
async function start(){
  addEventListener('scroll',read,{passive:true}); addEventListener('resize',read); read(); cur=goal;
  if(!gl){ document.body.classList.add('nogl','ready'); const f=()=>{ cur=goal; Object.assign(cam,{x:0,y:0,z:0,vp:new Float32Array(16)}); hud(cur); }; addEventListener('scroll',f,{passive:true}); f(); return; }
  buildCity(); build101(); buildStation(); buildLine(); buildSigns(); buildTrees(); buildHome(); initGL();
  const text=WORKS.map(w=>w.name).join('')+FILL.map(f=>f[0]).join('')+'台北車站林口A19TaipeiMainStationLinkou';
  const font=document.fonts.load(`800 40px "Chiron GoRound TC"`,text).catch(()=>{}); await Promise.race([font,new Promise(r=>setTimeout(r,2200))]); upAtlas(); font.then(()=>upAtlas());
  last=performance.now(); requestAnimationFrame(n=>{ loop(n); document.body.classList.add('ready'); });
}
cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); location.reload(); });
start().catch(e=>{ console.error(e); document.body.classList.add('nogl','ready'); });
})();
