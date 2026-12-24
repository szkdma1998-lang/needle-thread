'use strict';
const L=Logic,$=id=>document.getElementById(id),cv=$('c'),g=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(k){try{return localStorage.getItem('needle-thread:'+k)}catch{return null}},set(k,v){try{localStorage.setItem('needle-thread:'+k,v)}catch{}}};
const v={w:0,h:0},unit=()=>Math.min(v.w/390,v.h/700,1.5);
let mask,sprite,goldSprite,aura,glow,turned={},state='title',D=null,paused=false,muted=store.get('muted')==='1',best=+store.get('best-dive')||0;
let theme=0,themeOld=0,themeMix=1,parts=[],shake=0,clock=0,pid=null;
function resize(){v.w=innerWidth;v.h=innerHeight;const d=Math.min(devicePixelRatio||1,2.5);cv.width=v.w*d;cv.height=v.h*d;g.setTransform(d,0,0,d,0,0)}

function prepare(img){
  const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;
  const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(img,0,0);
  const im=q.getImageData(0,0,w,h),p=im.data;mask=L.buildMask(p,w,h);const lb=mask.label;
  // 白背景を透明にし、輪郭2pxの白にじみを除く
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=i*4;if(lb[i]){p[k+3]=0;continue}
    let near=false;for(let b=-2;b<=2&&!near;b++)for(let a=-2;a<=2;a++){const X=x+a,Y=y+b;if(X>=0&&Y>=0&&X<w&&Y<h&&lb[Y*w+X]){near=true;break}}
    if(near){const m=Math.min(p[k],p[k+1],p[k+2]),a=Math.max(0,Math.min(1,(250-m)/110));
      if(a<1){p[k+3]=a*255;for(let j=0;j<3;j++)p[k+j]=a>.05?Math.max(0,(p[k+j]-(1-a)*255)/a):0}}
    if(y>1141||(y>1128&&Math.abs(x-437)>(1142-y)*.3+2))p[k+3]=0}
  q.putImageData(im,0,0);sprite=c;
  // 金の針: 金属の部分だけを明るさに応じた金色へ。人物の部分は変えない
  const c2=document.createElement('canvas');c2.width=w;c2.height=h;const q2=c2.getContext('2d'),G=[[52,28,4],[196,132,18],[255,214,74],[255,250,214]];
  for(let y=365;y<h;y++){const f=Math.min(1,(y-365)/60);for(let x=0;x<w;x++){const k=(y*w+x)*4;if(!p[k+3])continue;
    const l=(p[k]*.3+p[k+1]*.59+p[k+2]*.11)/255*2.999,i=l|0,e=l-i;for(let j=0;j<3;j++)p[k+j]=p[k+j]*(1-f)+(G[i][j]*(1-e)+G[i+1][j]*e)*f}}
  q2.putImageData(im,0,0);goldSprite=c2;
  const c3=document.createElement('canvas');c3.width=w;c3.height=h;const q3=c3.getContext('2d');q3.shadowColor='#ffd84d';q3.shadowBlur=38;q3.drawImage(c2,0,420,w,h-420,0,420,w,h-420);aura=c3;
  const hole=(r,gg,b)=>{const e=document.createElement('canvas');e.width=w;e.height=h;const z=e.getContext('2d');z.fillStyle=`rgb(${r},${gg},${b})`;for(const i of mask.hole.cells)z.fillRect(i%w,i/w|0,1,1);return e};
  glow={wait:hole(255,255,255),ok:hole(77,255,136)};
  turned={plain:turnImage(sprite),gold:turnImage(goldSprite),aura:turnImage(aura),wait:turnImage(glow.wait),ok:turnImage(glow.ok)};
}
// 縦1列ずつ遠近を付けて描き直し、斜めを向いた針の絵を作る
const TW=300,TH=1260,TX=130,TY=135,TR=1.5;
function turnImage(src){const c=document.createElement('canvas');c.width=TW*TR;c.height=TH*TR;const q=c.getContext('2d'),C=mask.spots.center;q.scale(TR,TR);q.imageSmoothingQuality='high';
  for(let a=-190;a<190;a++){const p=L.turn(a),n=L.turn(a+1);q.drawImage(src,C.cx+a,0,1,1168,TX+p.x,TY-C.cy*p.k,n.x-p.x+.35,1168*p.k)}return c}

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
function say(a,b=''){const m=$('msg');m.textContent=a;if(b){const s=document.createElement('small');s.textContent=b;m.append(s)}m.classList.toggle('gold',a.startsWith('金'));m.classList.remove('on');void m.offsetWidth;m.classList.add('on')}
const setText=(id,x)=>{$(id).textContent=x};
function hud(){setText('score',D.score);setText('count',D.count+'本')}
function setTheme(i){i%=THEMES.length;if(i===theme)return;themeOld=theme;theme=i;themeMix=calm?1:0}
const SHEETS=['home','over','pause','revive'];
function screen(id){$('msg').classList.remove('on');for(const s of SHEETS)$(s).hidden=s!==id;$('hud').hidden=!!id&&id!=='pause'}
function muteUI(){for(const b of document.querySelectorAll('[data-mute]')){b.setAttribute('aria-pressed',String(!muted));b.setAttribute('aria-label',muted?'音をつける':'音を消す');b.classList.toggle('off',muted)}}
function goHome(){paused=false;D=null;state='title';parts=[];setTheme(0);setText('best',best?'最高 '+best+'点':'押すと上昇、離すと下降');screen('home')}
function pauseGame(){if(paused||state!=='play'||!$('revive').hidden)return;paused=true;pid=null;D.hold=false;screen('pause')}
function resume(){paused=false;screen(null);if(D.phase==='run')D.wait=.8}
function burst(x,y,n){if(calm)return;for(let i=0;i<n;i++){const a=Math.random()*6.283,q=80+Math.random()*260;parts.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-120,life:.7+Math.random()*.6,r:3+Math.random()*5,a})}}
function star(x,y,r,o){g.save();g.translate(x,y);g.globalAlpha=o;g.fillStyle='#fff3b0';g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?r*.28:r;g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.fill();g.restore()}
function showResult(rec,val,bestV,rows){state='over';screen('over');setText('rank',rec?'新記録！':'最高 '+bestV+'点');$('rank').classList.toggle('rec',rec);$('final').firstChild.textContent=val;
  $('detail').replaceChildren(...rows.map(([k,x])=>{const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=x;d.append(a,b);return d}))}

// ---- 進行。長さの単位は針の画像の1px(u) ----
const RANKS=[[60,'針の神'],[35,'糸通し名人'],[20,'仕立て屋'],[8,'お針子'],[0,'見習い']];
const S=()=>1.35*unit(),tipX=()=>v.w*.25,midY=()=>v.h*.37,sx=d=>tipX()+(d-D.dist)*S(),sy=y=>midY()+y*S();
function begin(){state='play';paused=false;parts=[];shake=0;setTheme(0);
  D={phase:'ready',b:{y:0,vy:0},hold:false,gates:[],n:0,lastY:0,score:0,count:0,perfect:0,streak:0,trail:[],dist:0,t:0,wait:0,flash:0,since:0,revived:false};
  fillTrail();screen(null);hud();beep(520)}
const wave=d=>calm?0:Math.sin(d*.022)*20;
function fillTrail(){D.trail=[];for(let d=D.dist-v.w/S();d<D.dist;d+=2)D.trail.push({d,y:wave(d)});D.b={y:wave(D.dist),vy:0}}
function go(){D.phase='run';D.t=0;D.b.vy=0;addGates(D.dist+L.DIVE.spacing*1.35)}
function addGates(first){while(D.gates.length<4){D.n++;const p=L.diveParams(D.n),prev=D.gates[D.gates.length-1],y=L.nextGate(D.lastY,D.n,D.n===1?.5:Math.random());let gold=false;
  if(D.n>4){gold=Math.random()<.1||D.since>=14;D.since=gold?0:D.since+1}
  D.gates.push({n:D.n,y,d:prev?prev.d+L.DIVE.spacing:first,tilt:p.tilt*(Math.random()*2-1),gold,passed:false});D.lastY=y}}
function pass(q){const r=L.divePass(mask,D.b.y-q.y,q.tilt,q.n);q.passed=true;if(!r.pass){crash();return}
  const nice=r.precision>.65,x=tipX(),y=sy(D.b.y);D.streak=nice?D.streak+1:0;if(nice)D.perfect++;const add=L.diveScore(r.precision,D.streak,q.gold);D.score+=add;D.count++;D.flash=1;setTheme(D.count/10|0);
  if(q.gold){say('金の針！','+'+add);burst(x,y,40);[1047,1319,1568,2093].forEach((f,i)=>beep(f,.3,'sine',i*.07,.18))}
  else if(nice){say(D.streak===5?'フィーバー！':'ど真ん中！','+'+add);burst(x,y,10);beep(880+Math.min(D.streak,8)*70,.16);beep(1320,.16,'triangle',.06)}
  else beep(700,.12);navigator.vibrate?.(nice?20:10);$('score').classList.remove('bump');void $('score').offsetWidth;$('score').classList.add('bump');hud()}
function crash(){D.phase='crash';D.t=0;D.hold=false;D.streak=0;D.b.vy=0;shake=calm?0:1;say('ひっかかった！');beep(170,.28,'sawtooth',0,.09);navigator.vibrate?.([40,40,40])}
function crashed(){if(!D.revived&&D.count>=3){D.phase='ask';setText('reviveScore',D.score+'点');screen('revive')}else end()}
function revive(){D.revived=true;D.phase='run';D.wait=.8;D.gates=[];D.lastY=0;D.n--;fillTrail();addGates(D.dist+L.DIVE.spacing*1.35);screen(null);hud()}
function end(){const rec=D.score>best;if(rec){best=D.score;store.set('best-dive',best)}
  showResult(rec,D.score,best,[['称号',RANKS.find(r=>D.count>=r[0])[1]],['通した針',D.count+'本'],['ど真ん中',D.perfect+'回']])}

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

function step(dt){clock+=dt;for(const q of parts){q.vy+=520*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt}parts=parts.filter(q=>q.life>0);shake=Math.max(0,shake-dt*2.5);
  if(state!=='play')return;D.t+=dt;D.flash=Math.max(0,D.flash-dt*3);if(D.wait>0){D.wait-=dt;return}
  if(D.phase==='ready'){D.dist+=L.scrollSpeed(1)*dt;D.b.y=wave(D.dist)}
  else if(D.phase==='run'){const q=D.gates.find(x=>!x.passed),sp=L.scrollSpeed(q.n);D.dist+=sp*dt;D.b=L.diveStep(D.b,D.hold,dt);D.b=L.divePull(D.b,q.y,(q.d-D.dist)/sp,q.n,dt);
    if(D.dist>=q.d)pass(q);D.gates=D.gates.filter(x=>sx(x.d)>-150*S());addGates()}
  else if(D.phase==='crash'){D.b.vy+=700*dt;const m=D.b.vy*dt;D.b.y+=m;for(const p of D.trail){const k=Math.max(0,1-(D.dist-p.d)/70);p.y+=m*k*k}if(D.t>1){crashed();return}}
  if(D.phase!=='crash'){D.trail.push({d:D.dist,y:D.b.y});while(D.trail.length>2&&sx(D.trail[1].d)<-20)D.trail.shift()}}

const THEMES=[['#ffe169','#ffbf1f','#f7a70a','#fff0b0'],['#a6f0d8','#43cfa6','#25b088','#d8fff0'],['#a9deff','#4fa9ff','#2f86e6','#dcf0ff'],['#e0d2ff','#a78bfa','#8566e6','#f0e8ff'],['#3b3f8c','#1c2057','#14173f','#8c93e6']];
const hex=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-k)+parseInt(b.substr(i,2),16)*k).toString(16).padStart(2,'0')).join('');
const pal=i=>themeMix>=1?THEMES[theme][i]:hex(THEMES[themeOld][i],THEMES[theme][i],themeMix);
const blob=(x,y,r,c,o)=>{g.globalAlpha=o;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha=1};
function sky(){const q=g.createLinearGradient(0,0,0,v.h);q.addColorStop(0,pal(0));q.addColorStop(1,pal(1));g.fillStyle=q;g.fillRect(0,0,v.w,v.h)}
// 布の丘。k=流れる速さの割合
function hill(y,amp,len,k,c,stitch){const o=D?D.dist*S()*k:clock*14*k;const f=x=>y+Math.sin((x+o)/len)*amp+Math.sin((x+o)/len*2.3+1)*amp*.35;
  g.fillStyle=c;g.beginPath();g.moveTo(0,v.h);for(let x=0;x<=v.w+12;x+=12)g.lineTo(x,f(x));g.lineTo(v.w,v.h);g.fill();
  if(stitch){g.strokeStyle=pal(3);g.globalAlpha=.8;g.lineWidth=3;g.lineCap='round';g.setLineDash([12,11]);g.lineDashOffset=o%23;g.beginPath();for(let x=-12;x<=v.w+12;x+=12)x<0?g.moveTo(x,f(x)+14):g.lineTo(x,f(x)+14);g.stroke();g.setLineDash([]);g.globalAlpha=1}}
const MOTES=Array.from({length:9},(_,i)=>({x:(i*.371)%1,y:.06+(i*.283)%.6,r:9+i*7%24,k:.12+(i%3)*.07}));
function back(){sky();const u=unit(),o=D?D.dist*S():clock*14;blob(v.w*.62,v.h*.36,230*u,'#fff',.14);blob(v.w*.62,v.h*.36,140*u,'#fff',.18);
  for(const m of MOTES){const W=v.w+80,x=((m.x*W-o*m.k)%W+W)%W-40;blob(x,m.y*v.h,m.r*u,'#fff',.3)}
  g.globalAlpha=.45;hill(v.h*.8,20*u,95*u,.3,pal(2));g.globalAlpha=1}
const front=()=>hill(v.h*.92,9*unit(),120*unit(),1,pal(2),true);
const yarn=()=>D&&D.streak>=5?['#ff5fa8','#7a1746','#ffd3e6']:['#ff4b3e','#7d1713','#ffc9bf'];
function strand(pts,w){if(pts.length<2)return;const c=yarn(),path=()=>{g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length-1;i++)g.quadraticCurveTo(pts[i].x,pts[i].y,(pts[i].x+pts[i+1].x)/2,(pts[i].y+pts[i+1].y)/2);const e=pts[pts.length-1];g.lineTo(e.x,e.y)};
  g.lineCap=g.lineJoin='round';for(const [col,k] of [[c[1],w+2.6],[c[0],w]]){path();g.strokeStyle=col;g.lineWidth=k;g.stroke()}
  path();g.setLineDash([w*.5,w*1.2]);g.lineDashOffset=0;g.strokeStyle=c[2];g.globalAlpha=.8;g.lineWidth=w*.4;g.stroke();g.setLineDash([]);g.globalAlpha=1}
// 針の左半分(奥)と右半分(手前)を分けて描き、その間に糸を通す
function needle(q,right,next){const s=S(),x=sx(q.d);if(x<-140*s||x>v.w+110*s)return;
  g.save();g.translate(x,sy(q.y));g.rotate(q.tilt);g.scale(s,s);const X=right?TX:0,W=right?TW-TX:TX+1,put=c=>g.drawImage(c,X*TR,0,W*TR,TH*TR,X-TX,-TY,W,TH);
  if(q.gold)put(turned.aura);
  if(q===next){const ok=Math.abs(D.b.y-q.y)<13;g.globalAlpha=ok?.65:.55;put(ok?turned.ok:turned.wait);g.globalAlpha=1}
  put(q.gold?turned.gold:turned.plain);g.restore()}
function tip(o){const x=tipX(),y=sy(D.b.y),r=6.5*unit(),c=yarn();g.globalAlpha=o;g.fillStyle=c[1];g.beginPath();g.arc(x,y,r+1.6,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle=c[0];g.beginPath();g.arc(x,y,r*.62,0,7);g.fill();g.globalAlpha=1}
function drawPlay(){back();g.save();if(shake)g.translate(Math.sin(shake*40)*shake*8,0);
  const next=D.phase==='crash'||D.phase==='ask'?null:D.gates.find(q=>!q.passed);
  for(const q of D.gates)needle(q,false,next);
  const pts=[];for(let i=0;i<D.trail.length;i+=3)pts.push({x:sx(D.trail[i].d),y:sy(D.trail[i].y)});pts.push({x:tipX(),y:sy(D.b.y)});strand(pts,4.6*unit());
  if(D.flash)blob(tipX(),sy(D.b.y),unit()*(14+(1-D.flash)*34),'#fff',D.flash*.6);
  tip(1);for(const q of D.gates)needle(q,true,next);tip(.55);
  front();g.restore();
  if(D.phase==='ready'){const x=v.w/2,y=v.h*.66;g.fillStyle='#1b1b2f';g.beginPath();g.roundRect?g.roundRect(x-128,y-38,256,76,24):g.rect(x-128,y-38,256,76);g.fill();g.textAlign='center';g.fillStyle='#fff';
    g.font='800 18px "Hiragino Sans",sans-serif';g.fillText('押すと上昇、離すと下降',x,y-5);g.font='600 14px "Hiragino Sans",sans-serif';g.fillText('画面を押してスタート',x,y+20)}}
// ホームと結果: 正面の針に糸を通した絵
function drawHero(){back();const s=Math.min(v.w/430,v.h/860),rot=calm?0:Math.sin(clock*1.1)*.03,cx=v.w/2,cy=v.h*(state==='title'?.31:.2),C=mask.spots.center,w=calm?0:Math.sin(clock*2)*8;
  const at=a=>a.map(([x,y])=>{const X=(x-C.cx)*s,Y=(y-C.cy)*s;return{x:cx+X*Math.cos(rot)-Y*Math.sin(rot),y:cy+X*Math.sin(rot)+Y*Math.cos(rot)}});
  strand(at([[60,-150],[150,-40],[260,10],[380,20],[430,60],[437,103]]),4.6*unit());
  g.save();g.translate(cx,cy);g.rotate(rot);g.scale(s,s);g.drawImage(sprite,-C.cx,-C.cy);g.restore();
  const p=at([[437,107],[446,150],[490,220],[550,275+w],[575,350+w]]);strand(p,4.6*unit());ball(p[4].x,p[4].y,30*unit())}
function ball(x,y,r){const c=yarn();g.save();g.translate(x,y);g.fillStyle=c[1];g.beginPath();g.arc(0,0,r+1.5,0,7);g.fill();g.fillStyle=c[0];g.beginPath();g.arc(0,0,r,0,7);g.fill();g.clip();g.lineWidth=r*.1;
  for(const a of [-.7,.8])for(let k=-3;k<4;k++){g.strokeStyle=k===0?c[2]:'#b8281f';g.beginPath();g.save();g.rotate(a);g.ellipse(k*r*.3,0,r*.55,r*1.25,0,0,7);g.restore();g.stroke()}g.restore()}
function draw(){if(state==='play')drawPlay();else drawHero();for(const q of parts)star(q.x,q.y,q.r,Math.min(1,q.life*2))}
let last=0;function frame(now){let dt=Math.min(.05,(now-last)/1000||0);last=now;if(paused)dt=0;themeMix=Math.min(1,themeMix+dt*1.4);while(dt>0){const d=Math.min(dt,1/90);step(d);dt-=d}draw();requestAnimationFrame(frame)}
const img=new Image();img.onload=()=>{prepare(img);resize();muteUI();goHome();requestAnimationFrame(frame)};
img.onerror=()=>{$('loadErr').hidden=false;$('start').disabled=true};
img.src='/*IMAGE*/';
