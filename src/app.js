'use strict';
const L=Logic,$=id=>document.getElementById(id),cv=$('c'),g=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(k){try{return localStorage.getItem('needle-thread:'+k)}catch{return null}},set(k,v){try{localStorage.setItem('needle-thread:'+k,v)}catch{}}};
const SRC=[/*NEEDLES*/];
const v={w:0,h:0},U=()=>Math.min(v.w/390,v.h/700,1.6),MIN='"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
let plain=[],golden=[],state='title',D=null,paused=false,muted=store.get('muted')==='1',best=+store.get('best-hon')||0,clock=0,shake=0,pid=null,parts=[];
function resize(){v.w=innerWidth;v.h=innerHeight;const d=Math.min(devicePixelRatio||1,3);cv.width=Math.round(v.w*d);cv.height=Math.round(v.h*d);g.setTransform(d,0,0,d,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'}
// 金の針: 金属の部分だけを明るさに応じた金色へ。人物の部分は変えない
function gild(img,k){const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d');q.drawImage(img,0,0);const im=q.getImageData(0,0,w,h),p=im.data,m=(L.KINDS[k].metal-60)*2,G=[[46,24,4],[190,126,18],[255,212,80],[255,250,214]];
  for(let y=m;y<h;y++){const f=Math.min(1,(y-m)/110);for(let x=0;x<w;x++){const o=(y*w+x)*4;if(!p[o+3])continue;const l=(p[o]*.3+p[o+1]*.59+p[o+2]*.11)/255*2.999,i=l|0,e=l-i;for(let j=0;j<3;j++)p[o+j]=p[o+j]*(1-f)+(G[i][j]*(1-e)+G[i+1][j]*e)*f}}
  q.putImageData(im,0,0);return c}

let ac,bgmGain,bgmState='none';
// BGM: 1周56.0327秒の曲。前後に余白を付けて切り出し、中間の1周ぶんだけを繰り返す
const LOOP=56.03265306,LOOP_AT=.5;
function audio(){try{ac=ac||new(window.AudioContext||webkitAudioContext)();if(ac.state!=='running'&&!document.hidden)ac.resume().catch(()=>{});
  if(bgmState==='none'){bgmState='loading';const s=atob($('bgm').textContent.trim()),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
    ac.decodeAudioData(b.buffer,buf=>{const n=ac.createBufferSource();bgmGain=ac.createGain();bgmGain.gain.value=muted?0:.4;n.buffer=buf;n.loop=true;n.loopStart=LOOP_AT;n.loopEnd=LOOP_AT+LOOP;n.connect(bgmGain).connect(ac.destination);n.start(0,LOOP_AT);bgmState='playing'},()=>{bgmState='error'})}
  }catch{}}
addEventListener('pointerup',audio,true);addEventListener('click',audio,true);
document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else ac.resume().catch(()=>{})});
function beep(f,d=.12,type='triangle',at=0,vol=.2){if(muted)return;try{audio();
  const o=ac.createOscillator(),a=ac.createGain(),s=ac.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,s);a.gain.setValueAtTime(vol,s);a.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(a).connect(ac.destination);o.start(s);o.stop(s+d)}catch{}}
const setText=(id,x)=>{$(id).textContent=x};
function hud(){setText('count',D.score);setText('len',Math.floor(D.dist/12))}
const SHEETS=['home','over','pause','revive'];
function screen(id){for(const s of SHEETS)$(s).hidden=s!==id;$('hud').hidden=!!id}
function muteUI(){for(const b of document.querySelectorAll('[data-mute]')){b.setAttribute('aria-pressed',String(!muted));b.setAttribute('aria-label',muted?'音をつける':'音を消す');b.classList.toggle('off',muted)}}
function goHome(){paused=false;D=null;state='title';parts=[];setText('best',best?'最高 '+best+' 本':'');screen('home')}
function pauseGame(){if(paused||state!=='play'||!$('revive').hidden)return;paused=true;pid=null;D.hold=false;screen('pause')}
function resume(){paused=false;screen(null);if(D.phase==='run')D.wait=.8}

// ---- 進行 ----
const RANKS=[[60,'針の神'],[35,'糸通し名人'],[20,'仕立て屋'],[8,'お針子'],[0,'見習い']];
const tipX=()=>v.w*.3,midY=()=>v.h*.38,sx=d=>tipX()+(d-D.dist)*U(),sy=y=>midY()+y*U();
const wave=d=>calm?0:Math.sin(d*.021)*34+Math.sin(d*.009+1)*14;
function begin(){state='play';paused=false;parts=[];shake=0;D={phase:'ready',b:{y:0,vy:0},hold:false,gates:[],n:0,lastY:0,score:0,passed:0,perfect:0,trail:[],dist:0,t:0,wait:0,rings:[],since:0,revived:false};fillTrail();screen(null);hud();beep(520)}
function fillTrail(){D.trail=[];for(let d=D.dist-v.w;d<D.dist;d+=3)D.trail.push({d,y:wave(d)});D.b={y:wave(D.dist),vy:0}}
function go(){D.phase='run';D.t=0;D.b.vy=0;addGates(D.dist+330)}
function addGates(first){while(D.gates.length<6){D.n++;const kind=L.kindOf(D.n,Math.random()),q=L.next(D.lastY,D.n,Math.random(),D.n===1?.5:Math.random()),prev=D.gates[D.gates.length-1];let gold=false;
  if(D.n>4){gold=Math.random()<.07||D.since>=16;D.since=gold?0:D.since+1}
  D.gates.push({n:D.n,kind,y:q.y,d:prev?prev.d+q.d:first,gold,done:false});D.lastY=q.y}}
function through(q){const r=L.pass(D.b.y-q.y,q.kind);q.done=true;if(!r.pass){crash();return}
  D.score=L.count(D.score,q.gold);D.passed++;const nice=r.precision>.8;if(nice)D.perfect++;D.rings.push({top:q.y-L.half(q.kind)-L.KINDS[q.kind].top*L.SCALE,d:q.d,y:D.b.y,t:0,gold:q.gold,nice});
  if(q.gold){for(let i=0;i<(calm?0:34);i++){const a=Math.random()*6.283,s=50+Math.random()*190;parts.push({x:tipX(),y:sy(D.b.y),vx:Math.cos(a)*s,vy:Math.sin(a)*s-70,life:.6+Math.random()*.6})}[1047,1319,1568,2093].forEach((f,i)=>beep(f,.3,'sine',i*.07,.16))}
  else{beep(nice?1175:880,.18,'sine',0,.16);if(nice)beep(1760,.2,'sine',.05,.09)}
  navigator.vibrate?.(q.gold?25:8);hud()}
function crash(){D.phase='crash';D.t=0;D.hold=false;D.b.vy=0;shake=calm?0:1;beep(150,.3,'sawtooth',0,.08);navigator.vibrate?.([40,40,40])}
function crashed(){if(!D.revived&&D.passed>=3){D.phase='ask';setText('reviveScore',D.score+' 本');screen('revive')}else end()}
function revive(){D.revived=true;D.phase='run';D.wait=.8;D.gates=[];D.n--;D.lastY=0;fillTrail();addGates(D.dist+330);screen(null);hud()}
function end(){const rec=D.score>best;if(rec){best=D.score;store.set('best-hon',best)}state='over';setText('final',D.score);setText('rank',rec?'新記録':'最高 '+best+' 本');$('rank').classList.toggle('rec',rec);
  setText('title2',RANKS.find(r=>D.passed>=r[0])[1]);setText('stat','糸の長さ '+Math.floor(D.dist/12)+' cm　ど真ん中 '+D.perfect+' 回');screen('over')}

const press=()=>{if(D.phase==='ready')go();if(D.phase==='run')D.hold=true};
cv.addEventListener('pointerdown',e=>{if(paused||state!=='play'||pid!==null)return;e.preventDefault();audio();pid=e.pointerId;try{cv.setPointerCapture(pid)}catch{}press()});
for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,e=>{if(e.pointerId!==pid)return;pid=null;if(D)D.hold=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.code==='Escape'||e.code==='KeyP')paused?resume():pauseGame();if(e.code==='Space'&&state==='play'&&!paused&&$('revive').hidden){e.preventDefault();if(!e.repeat)press()}});
addEventListener('keyup',e=>{if(e.code==='Space'&&D)D.hold=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
$('start').onclick=$('again').onclick=begin;for(const b of document.querySelectorAll('[data-home]'))b.onclick=goHome;
$('pauseBtn').onclick=pauseGame;$('resume').onclick=resume;$('goRevive').onclick=revive;$('giveUp').onclick=end;
for(const b of document.querySelectorAll('[data-mute]'))b.onclick=()=>{muted=!muted;store.set('muted',muted?'1':'0');muteUI();if(bgmGain)bgmGain.gain.setTargetAtTime(muted?0:.4,ac.currentTime,.05);beep(700)};
addEventListener('resize',resize);

function step(dt){clock+=dt;shake=Math.max(0,shake-dt*2.5);for(const q of parts){q.vy+=260*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt}parts=parts.filter(q=>q.life>0);
  if(state!=='play')return;D.t+=dt;for(const r of D.rings)r.t+=dt;D.rings=D.rings.filter(r=>r.t<.6);if(D.wait>0){D.wait-=dt;return}
  if(D.phase==='ready'){D.dist+=L.speed(1)*dt;D.b.y=wave(D.dist)}
  else if(D.phase==='run'){const q=D.gates.find(x=>!x.done);D.dist+=L.speed(q.n)*dt;D.b=L.move(D.b,D.hold,dt);if(D.dist>=q.d)through(q);D.gates=D.gates.filter(x=>sx(x.d)>-60*U());addGates()}
  else if(D.phase==='crash'){D.b.vy+=900*dt;const m=D.b.vy*dt;D.b.y+=m;for(const p of D.trail){const k=Math.max(0,1-(D.dist-p.d)/110);p.y+=m*k*k}if(D.t>1){crashed();return}}
  if(D.phase!=='crash'){D.trail.push({d:D.dist,y:D.b.y});while(D.trail.length>2&&sx(D.trail[1].d)<-20)D.trail.shift();setText('len',Math.floor(D.dist/12))}}

// ---- 描画 ----
function back(){g.fillStyle='#000';g.fillRect(0,0,v.w,v.h);const q=g.createRadialGradient(v.w*.55,v.h*.4,0,v.w*.55,v.h*.4,v.h*.62);q.addColorStop(0,'#202226');q.addColorStop(.55,'#0d0e10');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,v.w,v.h)}
const path=p=>{g.beginPath();g.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i].x,p[i].y,(p[i].x+p[i+1].x)/2,(p[i].y+p[i+1].y)/2);const e=p[p.length-1];g.lineTo(e.x,e.y)};
// 白い糸。先端の少し手前から細くなる
function thread(p,u,taper){if(p.length<3)return;g.lineCap=g.lineJoin='round';path(p);g.strokeStyle='rgba(255,255,255,.07)';for(const w of [9,6.5,4.5]){g.lineWidth=w*u;g.stroke()}
  const n=taper?Math.max(2,p.length-7):p.length;path(p.slice(0,n));g.strokeStyle='#fff';g.lineWidth=2.6*u;g.stroke();
  for(let i=n-1;i<p.length-1;i++){g.lineWidth=(2.6-1.5*(i-n+2)/(p.length-n+1))*u;g.beginPath();g.moveTo(p[i].x,p[i].y);g.lineTo(p[i+1].x,p[i+1].y);g.stroke()}}
// 針。金属の部分だけ画面の下まで伸ばす。half: -1=左半分 1=右半分 0=全体
function needle(kind,x,y,s,gold,half,bottom){const K=L.KINDS[kind],img=(gold?golden:plain)[kind],top=y-(K.top+K.bot)/2*s,cut=K.metal+40,end=1142,W=204*s,my=top+cut*s,by=Math.max(top+end*s,bottom||0);
  const X=half>0?204:0,w=half?204:408,dx=half>0?x:x-W/2,dw=half?W/2:W;
  g.drawImage(img,X,0,w,cut*2,dx,top,dw,cut*s);g.drawImage(img,X,cut*2,w,(end-cut)*2,dx,my-.3,dw,by-my+.3)}
function drawPlay(){back();const u=U(),s=L.SCALE*u;g.save();if(shake)g.translate(Math.sin(shake*40)*shake*6,0);
  const vis=D.gates.filter(q=>sx(q.d)<v.w+60*u);
  for(const q of vis){if(q.gold){const x=sx(q.d),y=sy(q.y),r=150*u,a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,'rgba(255,205,70,.3)');a.addColorStop(1,'rgba(255,205,70,0)');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)}needle(q.kind,sx(q.d),sy(q.y),s,q.gold,0,v.h+30)}
  const p=[];for(let i=D.trail.length%4;i<D.trail.length;i+=4)p.push({x:sx(D.trail[i].d),y:sy(D.trail[i].y)});p.push({x:tipX(),y:sy(D.b.y)});thread(p,u,true);
  // 糸は左腕の手前から入り、右腕の奥へ抜ける
  for(const q of vis)if(sx(q.d)<tipX()+1&&q.done&&!(D.phase!=='run'&&q===D.gates.filter(x=>x.done).pop()))needle(q.kind,sx(q.d),sy(q.y),s,q.gold,1,v.h+30);
  for(const r of D.rings){const k=r.t/.6;g.globalAlpha=1-k;g.strokeStyle=r.gold?'#ffd45a':'#fff';g.lineWidth=(r.nice||r.gold?2.2:1.2)*u;g.beginPath();g.ellipse(sx(r.d),sy(r.y),(6+20*k)*u,(9+38*k)*u,0,0,7);g.stroke();if(r.gold||r.nice){g.fillStyle=r.gold?'#ffd45a':'#fff';g.font=`600 ${17*u}px ${MIN}`;g.textAlign='center';g.fillText(r.gold?'金の針 +5':'ど真ん中',Math.max(50*u,sx(r.d)),sy(r.top)-(8+12*k)*u)}g.globalAlpha=1}
  g.restore();g.fillStyle='#ffd45a';for(const q of parts){g.globalAlpha=Math.min(1,q.life*2);g.beginPath();g.arc(q.x,q.y,1.8*u,0,7);g.fill()}g.globalAlpha=1;
  if(D.phase==='ready'){g.textAlign='center';g.fillStyle='#fff';g.font=`600 ${22*u}px ${MIN}`;g.fillText('押すと上がる　離すと下がる',v.w/2,v.h*.7);g.globalAlpha=calm?.8:.55+.35*Math.sin(clock*3);g.font=`400 ${15*u}px ${MIN}`;g.fillText('画面を押して始める',v.w/2,v.h*.7+32*u);g.globalAlpha=1}}
function drawHero(){back();const over=state==='over',s=v.h*.86/1168,x=v.w*(over?.5:.36),y=v.h*.05+(71+439)/2*s,u=U();
  if(over)g.globalAlpha=.28;needle(0,x,y,s,false,0);
  const f=X=>y+Math.sin((X-x)*.0165/u+clock*(calm?0:.9))*46*u*(1-.85*Math.exp(-(((X-x)/70)**2))),p=[];for(let X=-10;X<=v.w+10;X+=6)p.push({x:X,y:f(X)});thread(p,u,false);needle(0,x,y,s,false,1);g.globalAlpha=1}
function draw(){if(state==='play')drawPlay();else drawHero()}
let last=0;function frame(now){let dt=Math.min(.05,(now-last)/1000||0);last=now;if(paused)dt=0;while(dt>0){const d=Math.min(dt,1/90);step(d);dt-=d}draw();requestAnimationFrame(frame)}
Promise.all(SRC.map(s=>new Promise((ok,ng)=>{const m=new Image();m.onload=()=>ok(m);m.onerror=ng;m.src=s}))).then(a=>{plain=a;golden=a.map(gild);resize();muteUI();goHome();requestAnimationFrame(frame)}).catch(()=>{$('loadErr').hidden=false;$('start').disabled=true});
