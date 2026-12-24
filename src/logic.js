(function(root){
'use strict';
const PIVOT={x:437,y:105}, BG=232;
const SEEDS={left:{x:370,y:110},right:{x:495,y:108}};
// ラベル: 0=体・針 1=外側 2=左の穴 3=右の穴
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
  const holes={};
  [['left',2],['right',3]].forEach(([k,id])=>{
    const s=SEEDS[k], cells=flood([s.y*w+s.x],id), rim=[];
    for(const i of cells)if([i-1,i+1,i-w,i+w].some(j=>label[j]!==id))rim.push([i%w,i/w|0]);
    const dist=new Map(); let max=0,cx=s.x,cy=s.y;
    for(const i of cells){const x=i%w,y=i/w|0;let d=1e9;
      for(const r of rim){const e=(r[0]-x)**2+(r[1]-y)**2;if(e<d)d=e}
      d=Math.sqrt(d)+.5;dist.set(i,d);if(d>max){max=d;cx=x;cy=y}}
    holes[k]={id,cells,count:cells.length,rim,dist,max,cx,cy};
  });
  return {label,w,h,holes};
}
// x,y は画像座標、r は糸の半径(画像座標)
function judge(m,x,y,target,r){
  x=Math.round(x);y=Math.round(y);
  if(x<0||y<0||x>=m.w||y>=m.h)return{result:'outside',precision:0};
  const i=y*m.w+x,l=m.label[i];
  if(l===1)return{result:'outside',precision:0};
  if(l===0)return{result:'body',precision:0};
  const k=l===2?'left':'right',o=m.holes[k];
  if(k!==target)return{result:'wrong',precision:0};
  const d=o.dist.get(i);
  if(d<Math.min(r,o.max*.5))return{result:'body',precision:0};
  return{result:'success',precision:Math.min(1,d/o.max)};
}
const scoreFor=(precision,combo)=>50+Math.round(precision*100)+Math.min(combo-1,10)*20;
function stageParams(n){const k=n-1;return{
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
const api={PIVOT,buildMask,judge,scoreFor,stageParams,pose,toScreen,toImage};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Logic=api;
})(globalThis);
