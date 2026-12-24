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
test('US-02 実画像に左右の穴があり、外側とつながっていない',()=>{
  for(const k of ['left','right']){const o=m.holes[k];console.log(k,o.count,o.cx,o.cy,o.max);assert.ok(o.count>300&&o.count<8000);assert.ok(o.max>6)}
  assert.ok(m.holes.left.cx<437&&m.holes.right.cx>437);
});
test('US-02 判定',()=>{const l=m.holes.left,r=m.holes.right;
  assert.equal(L.judge(m,l.cx,l.cy,'left',2).result,'success');
  assert.ok(L.judge(m,l.cx,l.cy,'left',2).precision>.99);
  assert.equal(L.judge(m,r.cx,r.cy,'left',2).result,'wrong');
  for(const [x,y] of [[433,75],[430,220],[437,700],[300,100]])assert.equal(L.judge(m,x,y,'left',2).result,'body');
  assert.equal(L.judge(m,60,500,'left',2).result,'outside');
  assert.equal(L.judge(m,-50,9999,'left',2).result,'outside');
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
    for(const k of ['left','right']){const o=m.holes[k],s=L.toScreen(p,o.cx,o.cy);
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
