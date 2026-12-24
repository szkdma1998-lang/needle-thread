import {test} from 'node:test'; import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process'; import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os'; import {join} from 'node:path'; import {createRequire} from 'node:module';
const L=createRequire(import.meta.url)('../src/logic.js');
const bmp=join(mkdtempSync(join(tmpdir(),'needle-')),'n.bmp');
execFileSync('sips',['-s','format','bmp',new URL('../src/needle.webp',import.meta.url).pathname.replace(/%20/g,' '),'--out',bmp]);
const b=readFileSync(bmp),off=b.readUInt32LE(10),w=b.readInt32LE(18),H=b.readInt32LE(22),h=Math.abs(H),bpp=b.readUInt16LE(28)/8,stride=Math.ceil(w*bpp/4)*4;
const px=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=off+(H>0?h-1-y:y)*stride+x*bpp,d=(y*w+x)*4;px[d]=b[s+2];px[d+1]=b[s+1];px[d+2]=b[s];px[d+3]=255}
const m=L.buildMask(px,w,h);
test('US-02 実画像の穴は1つで、外側とつながっていない。ねらう場所は左・中央・右',()=>{
  const o=m.hole,S=m.spots;console.log('穴',o.count,o.max,JSON.stringify(S));assert.ok(o.count>4000&&o.count<8000);assert.ok(o.max>12);
  assert.ok(S.left.cx<S.center.cx&&S.center.cx<S.right.cx);
  for(const k in S)assert.equal(m.label[S[k].cy*w+S[k].cx],2);
});
test('US-02 判定',()=>{const l=m.spots.left,r=m.spots.right;
  assert.equal(L.judge(m,l.cx,l.cy,'left',2).result,'success');assert.ok(L.judge(m,l.cx,l.cy,'left',2).precision>.99);
  const far=L.judge(m,r.cx,r.cy,'left',2);assert.equal(far.result,'success');assert.ok(far.precision<.2);
  for(const [x,y] of [[437,70],[437,220],[437,700],[300,100]])assert.equal(L.judge(m,x,y,'left',2).result,'body');
  assert.equal(L.judge(m,60,500,'left',2).result,'outside');assert.equal(L.judge(m,-50,9999,'left',2).result,'outside');
});
test('US-04 得点は中心ほど高く、連続成功で増える',()=>{
  assert.equal(L.scoreFor(0,1),50);assert.equal(L.scoreFor(1,1),150);assert.equal(L.scoreFor(1,3),190);
});
test('US-03 難易度は単調に上がり上限がある',()=>{let p=L.stageParams(1);assert.equal(p.sway,0);assert.equal(p.rot,0);
  for(let n=2;n<60;n++){const q=L.stageParams(n);assert.ok(q.scale<=p.scale&&q.scale>=.6);assert.ok(q.sway>=p.sway&&q.sway<=60);assert.ok(q.rot>=p.rot&&q.rot<=.25);p=q}
});
test('US-03 どのステージでも両方の穴が画面内。座標変換は往復で一致',()=>{
  for(const v of [{w:320,h:568},{w:390,h:844},{w:430,h:932}])for(const n of [1,5,12,40])for(let t=0;t<30;t+=.1){
    const p=L.pose(L.stageParams(n),t,v);
    for(const k of ['left','right']){const o=m.spots[k],s=L.toScreen(p,o.cx,o.cy);
      assert.ok(s.x>10&&s.x<v.w-10&&s.y>70&&s.y<v.h-110,JSON.stringify({v,n,t,s}));
      const q=L.toImage(p,s.x,s.y);assert.ok(Math.hypot(q.x-o.cx,q.y-o.cy)<1e-6)}}
});
test('US-06 制限時間は短くなるが下限があり、残り時間は得点になる',()=>{
  assert.equal(L.stageParams(1).time,14);let p=99;
  for(let n=1;n<60;n++){const q=L.stageParams(n),per=q.time-3*(q.stitches-1);assert.ok(per<=p&&per>=6);p=per}
  assert.equal(L.scoreFor(1,1,1),200);
});
test('US-07 おじゃま要素は順番に登場する',()=>{
  const f=n=>{const q=L.stageParams(n);return [q.stitches,q.wind>0,q.scissors]};
  assert.deepEqual(f(1),[1,false,false]);assert.deepEqual(f(2),[1,false,false]);
  assert.deepEqual(f(3),[2,false,false]);assert.deepEqual(f(4),[1,true,false]);assert.deepEqual(f(5),[1,false,true]);
  for(let n=10;n<40;n++){const q=L.stageParams(n);assert.ok(q.stitches>1||q.wind||q.scissors);assert.ok(q.wind<=60)}
});
test('US-07 はさみは糸に触れたときだけ切る',()=>{const r=[{x:0,y:0},{x:0,y:100}];
  assert.equal(L.ropeHit(r,10,50,20),true);assert.equal(L.ropeHit(r,30,50,20),false);assert.equal(L.ropeHit(r,0,130,20),false)});
test('US-07 はさみには毎回通れるすき間の時間がある',()=>{
  for(const n of [5,8,20,41])for(const k of [-55,55]){let safe=0,best=0;const p=L.stageParams(n);
    for(let t=0;t<20;t+=.02){if(Math.abs(L.scissorX(p,t,390)-(195+k))>90){safe+=.02;best=Math.max(best,safe)}else safe=0}assert.ok(best>=1,`${n} ${best}`)}
});
test('US-08 5連続からフィーバーで得点2倍',()=>{assert.equal(L.scoreFor(1,4),210);assert.equal(L.scoreFor(1,5),460);assert.equal(L.isFever(4),false);assert.equal(L.isFever(5),true)});
test('US-09 ボタン5個ごとに糸が1つ回復し、3を超えない',()=>{
  assert.deepEqual(L.collect(3,2),{buttons:4,lives:2,healed:false});assert.deepEqual(L.collect(4,2),{buttons:0,lives:3,healed:true});assert.deepEqual(L.collect(4,3),{buttons:0,lives:3,healed:false})});
const V={w:390,h:844},R0=L.restPos(V);
test('US-01 スワイプの向きと速さで着地点が決まる',()=>{
  const a=L.throwLanding(R0,{x:0,y:-1000},V),b=L.throwLanding(R0,{x:0,y:-1800},V),c=L.throwLanding(R0,{x:200,y:-1300},V);
  assert.ok(b.y<a.y&&a.y<R0.y);assert.equal(a.x,R0.x);assert.ok(c.x>R0.x);
  assert.equal(L.throwLanding(R0,{x:0,y:-100},V),null);assert.equal(L.throwLanding(R0,{x:0,y:900},V),null);assert.equal(L.throwLanding(R0,{x:900,y:-300},V),null);
});
test('US-11 引き寄せは範囲内だけで、中心ほど強い',()=>{const h={x:100,y:100};
  assert.deepEqual(L.assist({x:100,y:100},h,80),{x:100,y:100});assert.deepEqual(L.assist({x:300,y:100},h,80),{x:300,y:100});
  const q=L.assist({x:140,y:100},h,80);assert.ok(q.x>100&&q.x<=120);
  let p=999;for(let n=1;n<50;n++){const r=L.stageParams(n).assist;assert.ok(r<=p&&r>=55);p=r}
});
test('US-11 人の指のばらつきでも、序盤は半分以上通り、後半は難しくなる',()=>{
  let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,gs=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.283*rnd());
  const rate=n=>{let ok=0;const N=600;for(let i=0;i<N;i++){const k=rnd()<.5?'left':'right',t=rnd()*20,p=L.pose(L.stageParams(n),t+L.FLIGHT,V),o=m.spots[k],g=L.toScreen(p,o.cx,o.cy);
    const ang=Math.atan2(g.x-R0.x,R0.y-g.y)+gs()*.05+(n>1?gs()*.03:0),sp=V.h*1.6*Math.exp(gs()*.28);
    const l=L.throwLanding(R0,{x:Math.sin(ang)*sp,y:-Math.cos(ang)*sp},V);if(!l)continue;
    const a=L.assist(l,g,L.stageParams(n).assist),q=L.toImage(p,a.x,a.y);if(L.judge(m,q.x,q.y,k,2).result==='success')ok++}return ok/N};
  const e=rate(1),mid=rate(8),late=rate(16);console.log('成功率',e,mid,late);assert.ok(e>=.5&&e<.95);assert.ok(late<e);assert.ok(late>.12);
});
test('US-12 円を描くとカーブになる',()=>{
  const c=(d,n)=>Array.from({length:n},(_,i)=>({x:Math.cos(i*.4*d)*30,y:Math.sin(i*.4*d)*30}));
  assert.equal(L.spinDir(c(1,30)),1);assert.equal(L.spinDir(c(-1,30)),-1);
  assert.equal(L.spinDir(Array.from({length:30},(_,i)=>({x:i,y:-i*9}))),0);assert.equal(L.spinDir([]),0);
});
test('US-13 輪が小さいほど、中に入ったときのボーナスが大きい',()=>{
  assert.equal(L.ringBonus(.2,.3),0);assert.ok(L.ringBonus(.95,.3)>L.ringBonus(.95,.9));
  for(let t=0;t<9;t+=.1){const r=L.ringScale(t);assert.ok(r>=.2&&r<=1)}
});
const near=(a,b)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<1e-9,`${a} / ${b}`));
test('US-14 玉の手前の面は、玉が動く向きへ転がる',()=>{const f=[0,0,1];
  const go=(x,y,z=0)=>L.spinPoint(L.rollBy(L.IDENT,x,y,z),f);
  assert.ok(go(0,-.3)[1]<0);assert.ok(go(0,.3)[1]>0);assert.ok(go(.3,0)[0]>0);assert.ok(go(-.3,0)[0]<0);
  near(go(0,-Math.PI/2),[0,-1,0]);near(go(0,0),f);
  // 右回り(画面上)では上の点が右へ動く
  assert.ok(L.spinPoint(L.rollBy(L.IDENT,0,0,.3),[0,-1,0])[0]>0);
});
test('US-14 カーブは、はじいた向きに飛び出し、回した側へ曲がり続ける',()=>{
  const s={x:195,y:690},h={x:195,y:270};
  for(const d of [1,-1])for(const off of [-160,-100,-50,0,40]){const S={x:h.x+off*d,y:280},c=L.curveThrow(S,h,d,1,150);
    const at=p=>L.flightPos(s,c.aim,c.land,p,0),a=at(.02),ang=Math.atan2(a.x-s.x,s.y-a.y),fl=Math.atan2(S.x-s.x,s.y-S.y);
    assert.ok(Math.abs(ang-fl)<.13,`飛び出しの向き ${d} ${off}`);
    let prev=0;for(let p=.05;p<=1.001;p+=.05){const q=at(p),dev=(q.x-(s.x+(c.aim.x-s.x)*p))*d;assert.ok(dev>=prev,'回した側へ増え続ける');prev=dev}
    assert.ok(prev>=30,'曲がりが見える');
    assert.ok(Math.hypot(at(1).x-c.land.x,at(1).y-c.land.y)<1e-6)}
});
test('US-14 曲がる側の反対をねらうか、まっすぐ穴へ投げれば届く。逆へ外すと届かない',()=>{const h={x:195,y:270};
  for(const d of [1,-1]){const x=off=>Math.abs(L.curveThrow({x:h.x+off*d,y:270},h,d,1,120).land.x-h.x);
    for(const o of [-130,-80,-45,0])assert.ok(x(o)<20,`${o} ${x(o)}`);assert.ok(x(110)>50)}
});
test('US-12 穴の外側へ投げて曲げるとボタンに触れ、まっすぐでは触れない',()=>{const s=R0,u=1,h=V.h;
  for(const d of [1,-1]){const hole={x:195-52*d,y:272},it=L.itemPos(V,-d),hit=(a,l)=>{for(let p=0;p<=1;p+=.01){const q=L.flightPos(s,a,l,p,h*.07);if(Math.hypot(q.x-it.x,q.y-it.y)<36)return true}return false};
    const c=L.curveThrow({x:hole.x-110*d,y:272},hole,d,1,150);assert.equal(hit(c.aim,c.land),true);assert.equal(hit(hole,hole),false)}
});
test('US-15 勢いメーターはちょうど届く強さが1',()=>{const R={x:195,y:700};
  assert.equal(L.power({x:0,y:300},R,300),1);assert.ok(L.power({x:0,y:500},R,300)<1);assert.ok(L.power({x:0,y:200},R,300)>1)});
test('US-17 金色ボーナスは1面では出ず、たまに出て、長く出ないと必ず出る',()=>{
  assert.equal(L.goldRoll(0,99,1),'');assert.equal(L.goldRoll(.05,0,3),'needle');assert.equal(L.goldRoll(.2,0,3),'thread');assert.equal(L.goldRoll(.9,0,3),'');
  assert.notEqual(L.goldRoll(.9,5,8),'');assert.notEqual(L.goldRoll(.3,5,8),'');
});
test('US-16/17 得点の合計',()=>{
  assert.equal(L.total({base:200,ring:30,curve:false,combo:1,gold:''}),230);
  assert.equal(L.total({base:200,ring:0,curve:true,combo:1,gold:''}),300);
  assert.equal(L.total({base:200,ring:0,curve:true,combo:1,gold:'thread'}),600);
  assert.equal(L.total({base:200,ring:0,curve:false,combo:1,gold:'needle'}),500);
  assert.equal(L.total({base:460,ring:10,curve:true,combo:5,gold:''}),680);
});
test('US-18 回し始めから向きと量が分かり、まっすぐでは0に近い',()=>{
  const c=(d,n)=>Array.from({length:n},(_,i)=>({x:Math.cos(i*.4*d)*30,y:Math.sin(i*.4*d)*30}));
  assert.ok(L.spinTurn(c(1,10))>2&&L.spinTurn(c(1,10))<7.5);assert.ok(L.spinTurn(c(-1,10))<-2);
  assert.ok(Math.abs(L.spinTurn(Array.from({length:20},(_,i)=>({x:i,y:-i*9}))))<1e-9);
});

test('US-20 くぐる: 押すと上がり、離すと下がり、速さに上限がある',()=>{
  let b={y:0,vy:0};for(let i=0;i<30;i++)b=L.diveStep(b,true,1/60);assert.ok(b.y<0&&b.vy<0);
  for(let i=0;i<200;i++)b=L.diveStep(b,false,1/60);assert.ok(b.vy<=L.DIVE.vmax+1e-9);assert.ok(b.y<=L.DIVE.range);
});
test('US-20 くぐる: 進むほど間隔が短くなり、次の針には必ず届く',()=>{let p=99,y=0,s=3;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let n=1;n<200;n++){const q=L.diveParams(n);assert.ok(q.gap<=p&&q.gap>=1);p=q.gap;const y2=L.nextGate(y,n,rnd());
    assert.ok(Math.abs(y2)<=L.DIVE.range-15);let b={y,vy:0},t=0;while(Math.abs(b.y-y2)>4&&t<9){b=L.diveStep(b,y2<b.y,1/60);t+=1/60}assert.ok(t<q.gap,`${n} ${t} ${q.gap}`);y=y2}
});
test('US-20 くぐる: 穴の中だけ通り、中央ほど正確。序盤だけ少しおまけする',()=>{
  const j=(d,n)=>L.divePass(m,d,0,n);
  assert.equal(j(0,50).pass,true);assert.ok(j(0,50).precision>.95);assert.ok(j(10,50).pass&&j(10,50).precision<.6);
  assert.equal(j(20,50).pass,false);assert.equal(j(-20,50).pass,false);assert.equal(j(19,1).pass,true);assert.equal(j(30,1).pass,false);
});
test('US-20 くぐる: 反応の遅れる人でも数本は通れ、無限には続かない',()=>{
  let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,gs=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.283*rnd());
  const run=skill=>{let b={y:0,vy:0},g=0,n=0,q=[];while(n<300){n++;g=L.nextGate(g,n,rnd());const e=gs()*skill,T=L.diveParams(n).gap+(n===1?1:0);
    for(let t=0;t<T;t+=1/60){q.push(b.y+b.vy*.17+b.vy*Math.abs(b.vy)/(2*L.DIVE.acc)>g+e);b=L.diveStep(b,q.length>8?q.shift():false,1/60);b=L.divePull(b,g,T-t,n,1/60)}
    if(!L.divePass(m,b.y-g,0,n).pass)return n-1}return n};
  const med=k=>{const a=Array.from({length:201},()=>run(k)).sort((x,y)=>x-y);return a[100]};
  const hi=med(4),lo=med(9);console.log('くぐる本数 上手/初心者',hi,lo);assert.ok(lo>=6);assert.ok(hi>lo&&hi<200);
});
test('US-20 くぐる: 得点は1本1点、ど真ん中の連続と金の針で増える',()=>{
  assert.equal(L.diveScore(.2,0,false),1);assert.equal(L.diveScore(.9,1,false),2);assert.equal(L.diveScore(.9,9,false),4);assert.equal(L.diveScore(.2,0,true),6);
});
