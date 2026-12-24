(function(root){
'use strict';
const BG=232;
const SEED={x:437,y:108}, SPOT_X={left:385,center:437,right:490};
// ラベル: 0=体・針 1=外側 2=穴
function buildMask(px,w,h){
  const label=new Uint8Array(w*h), light=i=>Math.min(px[i*4],px[i*4+1],px[i*4+2])>=BG;
  function flood(starts,id){
    const st=[],out=[];
    const push=i=>{if(!label[i]&&light(i)){label[i]=id;st.push(i);out.push(i)}};
    starts.forEach(push);
    while(st.length){const i=st.pop(),x=i%w;
      if(x>0)push(i-1); if(x<w-1)push(i+1); if(i>=w)push(i-w); if(i<w*(h-1))push(i+w);}
    return out;
  }
  const edge=[];
  for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);
  for(let y=0;y<h;y++)edge.push(y*w,y*w+w-1);
  flood(edge,1);
  const cells=flood([SEED.y*w+SEED.x],2),rim=[],dist=new Map();let max=0;
  for(const i of cells)if([i-1,i+1,i-w,i+w].some(j=>label[j]!==2))rim.push([i%w,i/w|0]);
  for(const i of cells){const x=i%w,y=i/w|0;let d=1e9;for(const r of rim){const e=(r[0]-x)**2+(r[1]-y)**2;if(e<d)d=e}
    d=Math.sqrt(d)+.5;dist.set(i,d);if(d>max)max=d}
  const spots={};
  for(const k in SPOT_X){let b=0;for(const i of cells)if(i%w===SPOT_X[k]&&dist.get(i)>b){b=dist.get(i);spots[k]={cx:i%w,cy:i/w|0}}}
  return {label,w,h,hole:{cells,count:cells.length,dist,max},spots};
}
// x,y は画像座標、r は糸の半径(画像座標)
function judge(m,x,y,target,r){
  x=Math.round(x);y=Math.round(y);
  if(x<0||y<0||x>=m.w||y>=m.h)return{result:'outside',precision:0};
  const i=y*m.w+x,l=m.label[i];
  if(l===1)return{result:'outside',precision:0};
  if(l===0)return{result:'body',precision:0};
  const o=m.hole,q=m.spots[target],d=o.dist.get(i);
  if(d<Math.min(r,o.max*.5))return{result:'body',precision:0};
  return{result:'success',precision:Math.max(0,1-Math.hypot((x-q.cx)/90,(y-q.cy)/o.max))};
}
// ---- くぐるモード。長さの単位は画像の1px、上がマイナス ----
const DIVE={acc:400,vmax:150,range:110,spacing:215};
function diveStep(b,hold,dt){const vy=Math.max(-DIVE.vmax,Math.min(DIVE.vmax,b.vy+(hold?-1:1)*DIVE.acc*dt)),y=b.y+vy*dt;
  return Math.abs(y)>DIVE.range?{y:Math.sign(y)*DIVE.range,vy:0}:{y,vy}}
const diveParams=n=>({gap:Math.max(1.1,1.95-.022*n),reach:Math.min(75,30+2*n),tilt:n<12?0:Math.min(.12,.01*(n-11))});
function nextGate(y,n,rnd){const lim=DIVE.range-20,d=(rnd*2-1)*diveParams(n).reach,q=y+d;return Math.abs(q)>lim?Math.max(-lim,Math.min(lim,y-d)):q}
// 穴の手前0.35秒だけ、近くにいれば中心へ寄せる。進むほど弱い
const divePull=(b,gy,left,n,dt)=>left<.35&&Math.abs(gy-b.y)<30?{y:b.y+(gy-b.y)*(1-Math.exp(-dt*Math.max(.8,4.5-.1*n))),vy:b.vy}:b;
// dy=玉と穴の中心のずれ、rot=針の傾き。序盤は少し外れても通す
function divePass(m,dy,rot,n){const c=m.spots.center,ease=Math.max(0,6-.4*n),y=Math.sign(dy)*Math.max(0,Math.abs(dy)-ease);
  const q=judge(m,c.cx+y*Math.sin(rot),c.cy+y*Math.cos(rot),'center',2);return{pass:q.result==='success',precision:Math.max(0,1-Math.abs(dy)/m.hole.max)}}
const diveScore=(precision,streak,gold)=>1+(precision>.65?Math.min(3,streak):0)+(gold?5:0);
const scrollSpeed=n=>DIVE.spacing/diveParams(n).gap;
// 針を縦軸まわりに回して斜めから見る。a=穴の中心からの横のずれ → 画面上のずれ x と拡大率 k(右側が手前)
const COS=.45,SIN=Math.sqrt(1-COS*COS),EYE=900;
const turn=a=>{const k=EYE/(EYE-a*SIN);return{x:a*COS*k,k}};
const api={DIVE,diveStep,diveParams,nextGate,divePull,divePass,diveScore,scrollSpeed,turn,buildMask,judge};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Logic=api;
})(globalThis);
