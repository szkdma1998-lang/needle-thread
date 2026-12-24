(function(root){
'use strict';
const PIVOT={x:437,y:105}, BG=232;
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
const isFever=combo=>combo>=5;
const scoreFor=(precision,combo,timeRatio=0)=>(50+Math.round(precision*100)+Math.min(combo-1,10)*20+Math.round(timeRatio*50))*(isFever(combo)?2:1);
// ボタン5個で糸が1つ回復(最大3)
function collect(buttons,lives){if(buttons+1<5)return{buttons:buttons+1,lives,healed:false};
  return{buttons:0,lives:Math.min(3,lives+1),healed:lives<3}}
// 横切るはさみのx座標。画面の外まで往復する
const scissorX=(p,t,w)=>w/2-Math.cos(t*p.cutSpeed)*w*.62;
function ropeHit(pts,cx,cy,r){for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
  const k=l?Math.max(0,Math.min(1,((cx-a.x)*dx+(cy-a.y)*dy)/l)):0;if(Math.hypot(a.x+dx*k-cx,a.y+dy*k-cy)<=r)return true}return false}
function stageParams(n){const k=n-1,stitches=n%3===0?(n<9?2:3):1;return{
  stitches, time:Math.max(6,14-.5*k)+3*(stitches-1),
  wind:n>=4&&(n%3===1||(n>=12&&n%4===0))?Math.min(60,30+3*(n-4)):0,
  scissors:n>=5&&(n%3===2||(n>=12&&n%2===0)), assist:Math.max(100,185-6*k), cutSpeed:Math.min(1.6,1.05+.03*k),
  scale:Math.max(.6,1-.035*k), sway:Math.min(60,9*k), speed:Math.min(2.1,.8+.07*k),
  rot:n<3?0:Math.min(.25,.03*(n-2)), bob:n<5?0:Math.min(26,5*(n-4))};}
function pose(p,t,v){
  const u=Math.min(v.w/390,v.h/700,1.5);
  return{x:v.w/2+Math.sin(t*p.speed)*p.sway*u, y:v.h*.32+Math.sin(t*p.speed*1.37+1)*p.bob*u,
    s:p.scale*u, rot:Math.sin(t*p.speed*.83+2)*p.rot};
}
function toScreen(p,x,y){const a=(x-PIVOT.x)*p.s,b=(y-PIVOT.y)*p.s,c=Math.cos(p.rot),s=Math.sin(p.rot);
  return{x:p.x+a*c-b*s,y:p.y+a*s+b*c}}
function toImage(p,x,y){const a=x-p.x,b=y-p.y,c=Math.cos(p.rot),s=Math.sin(p.rot);
  return{x:(a*c+b*s)/p.s+PIVOT.x,y:(-a*s+b*c)/p.s+PIVOT.y}}
// ---- 投げる操作 ----
const FLIGHT=.62;
const restPos=v=>({x:v.w/2,y:v.h*.82});
// 指の速度(px/秒)から着地点を求める。弱い・横向き・下向きは null
function throwLanding(from,vel,v){const up=-vel.y,sp=Math.hypot(vel.x,vel.y);
  if(up<v.h*.35||Math.abs(vel.x)>up*1.7)return null;
  const d=Math.max(.15,Math.min(.8,.5*Math.sqrt(sp/(1.6*v.h))))*v.h, y=restPos(v).y-d*up/sp;
  return{x:from.x+vel.x/up*(from.y-y),y}}
// 穴の近くなら中心へ引き寄せる
function assist(p,hole,r){const dx=p.x-hole.x,dy=p.y-hole.y,d=Math.hypot(dx,dy);
  if(d>=r)return{x:p.x,y:p.y};const k=d/r;return{x:hole.x+dx*k,y:hole.y+dy*k}}
// 描いた円の回転量(ラジアン、右回りが正)
function spinTurn(pts){let sum=0,pa=null,l=pts[0];
  for(const q of pts){const dx=q.x-l.x,dy=q.y-l.y;if(Math.hypot(dx,dy)<4)continue;const a=Math.atan2(dy,dx);
    if(pa!==null){let d=a-pa;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;sum+=d}pa=a;l=q}
  return sum}
// カーブの向き 1=右回り -1=左回り 0=なし
const spinDir=pts=>{const a=spinTurn(pts);return Math.abs(a)>7.5?Math.sign(a):0};
// aim=はじいた向きの先、land=実際の着地点。aim へまっすぐ出て、進むほど land 側へ曲がる
const flightPos=(s,aim,land,p,lift)=>({x:s.x+(aim.x-s.x)*p+(land.x-aim.x)*p*p,y:s.y+(aim.y-s.y)*p+(land.y-aim.y)*p*p-(p>0?lift*Math.sin(Math.PI*p):0)});
// カーブ: 回した側へ 45〜140u 曲がる。穴の反対側をねらうほど大きく曲がって入る
function curveThrow(S,hole,spin,u,r){const need=(hole.x-S.x)*spin,min=45*u,aim={x:S.x,y:S.y};
  let bend=Math.min(need,140*u);
  if(need<min){aim.x-=spin*Math.min(min-need,min);bend=min}
  const raw={x:aim.x+spin*bend,y:S.y},land=assist(raw,hole,r);
  if((land.x-aim.x)*spin<30*u)land.x=aim.x+spin*30*u;
  return{aim,raw,land}}
const itemPos=(v,side)=>({x:v.w/2+side*80*Math.min(v.w/390,v.h/700,1.5),y:v.h*.52});
const ringScale=t=>.6+.4*Math.cos(t*3.2);
const ringBonus=(precision,ring)=>1-precision<=ring?Math.round((1-ring)*75):0;
// ---- 玉の回転(3x3行列)。手前の面が動く向き(dx,dy)へ転がり、dz は画面上の右回り ----
const IDENT=[1,0,0,0,1,0,0,0,1];
const spinPoint=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];
function rollBy(m,dx,dy,dz=0){const a=Math.hypot(dx,dy,dz);if(a<1e-9)return m;
  const x=-dy/a,y=dx/a,z=dz/a,c=Math.cos(a),s=Math.sin(a),k=1-c,
  r=[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k],o=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)o.push(r[i*3]*m[j]+r[i*3+1]*m[3+j]+r[i*3+2]*m[6+j]);return o}
const power=(land,rest,holeY)=>(rest.y-land.y)/(rest.y-holeY);
function goldRoll(rnd,since,stage){if(stage<2)return'';if(rnd<.12)return'needle';if(rnd<.28)return'thread';
  return since>=5?(rnd<.6?'thread':'needle'):''}
const total=o=>(o.base+(o.ring+(o.curve?100:0))*(isFever(o.combo)?2:1))*(o.gold==='thread'?2:1)+(o.gold==='needle'?300:0);
// ---- くぐるモード。長さの単位は画像の1px、上がマイナス ----
const DIVE={acc:400,vmax:150,range:110};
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
const api={DIVE,divePull,diveStep,diveParams,nextGate,divePass,diveScore,IDENT,spinPoint,rollBy,curveThrow,itemPos,power,goldRoll,total,FLIGHT,restPos,throwLanding,assist,spinTurn,spinDir,flightPos,ringScale,ringBonus,PIVOT,buildMask,judge,scoreFor,isFever,collect,scissorX,ropeHit,stageParams,pose,toScreen,toImage};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Logic=api;
})(globalThis);
