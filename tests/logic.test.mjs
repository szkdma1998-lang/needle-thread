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
test('US-22 横視点: 針の間隔は一定で、進むほど流れが速くなる',()=>{let p=0;
  for(let n=1;n<120;n++){const q=L.scrollSpeed(n);assert.ok(q>=p&&Math.abs(q*L.diveParams(n).gap-L.DIVE.spacing)<1e-9);p=q}
});
test('US-22 横視点: 斜め向きの針は穴の中心が動かず、右側が手前で大きい',()=>{
  const c=L.turn(0),l=L.turn(-175),r=L.turn(175);assert.deepEqual(c,{x:0,k:1});assert.ok(r.k>1&&l.k<1);assert.ok(r.x>0&&l.x<0);
  assert.ok(r.x-l.x<L.DIVE.spacing*.85,'隣の針と重ならない');let p=-1e9;for(let a=-180;a<=180;a++){const q=L.turn(a).x;assert.ok(q>p);p=q}
});
