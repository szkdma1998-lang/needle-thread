'use strict';
const L=Logic,$=id=>document.getElementById(id),cv=$('c'),g=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(k){try{return localStorage.getItem('needle-thread:'+k)}catch{return null}},set(k,v){try{localStorage.setItem('needle-thread:'+k,v)}catch{}}};
const v={w:0,h:0},N=26,unit=()=>Math.min(v.w/390,v.h/700,1.5);
let mode='throw',D=null,paused=false,theme=0,themeMix=1,themeOld=0,practiced=store.get('practiced')==='1',bestDive=+store.get('best-dive')||0;
let mask,sprite,glow={},state='title',stage=1,score=0,lives=3,combo=0,passed=0,best=+store.get('best')||0,muted=store.get('muted')==='1';
let left=0,done=0,stitched=[],buttons=0,item=null,clock=0,windNow=0,samples=[],spin=0,turn=0,fly=null,ori=L.IDENT,prev={x:0,y:0},practice=0,lastPower=null,gold='',since=0,parts=[],goldSprite,aura;
let par=L.stageParams(1),target='left',t=0,cur,phaseT=0,result=null,pid=null,shake=0;
const tip={x:0,y:0,vx:0,vy:0};let rope=[];

function resize(){v.w=innerWidth;v.h=innerHeight;const d=Math.min(devicePixelRatio||1,2.5);cv.width=v.w*d;cv.height=v.h*d;g.setTransform(d,0,0,d,0,0);
  pid=null;if(state==='fly'||state==='drop')state='aim';if(state!=='success')resetTip()}
function anchor(){return{x:v.w*.5,y:v.h+30}}
function resetTip(){const r=L.restPos(v),a=anchor();tip.x=r.x;tip.y=r.y;tip.vx=tip.vy=0;samples=[];spin=0;turn=0;fly=null;ori=L.rollBy(L.IDENT,.5,.35);prev={x:tip.x,y:tip.y};
  rope=Array.from({length:N},(_,i)=>{const k=i/(N-1),x=r.x+(a.x-r.x)*k+Math.sin(k*9)*12,y=r.y+(a.y-r.y)*k;return{x,y,px:x,py:y}})}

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
  for(const k in mask.spots){const o=mask.spots[k],e=document.createElement('canvas');e.width=w;e.height=200;const z=e.getContext('2d');
    for(const i of mask.hole.cells){const x=i%w;z.fillStyle=`rgba(255,255,255,${Math.max(.18,1-Math.abs(x-o.cx)/75)})`;z.fillRect(x,i/w|0,1,1)}glow[k]=e}
  const f=document.createElement('canvas');f.width=w;f.height=200;const fz=f.getContext('2d');fz.fillStyle='#4dff88';for(const i of mask.hole.cells)fz.fillRect(i%w,i/w|0,1,1);glow.ok=f;
}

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
function hud(){const dive=mode==='dive';$('score').textContent=dive?D.score:score;$('throwHud').hidden=dive;$('score').classList.toggle('small',!dive);$('lives').hidden=$('btn').parentNode.hidden=!!practice;
  if(dive)return;setText('stage',practice?'練習 '+practice+'/3':'ステージ '+stage);$('lives').innerHTML=[0,1,2].map(i=>`<i class="${i<lives?'':'off'}"></i>`).join('');$('lives').setAttribute('aria-label','残り'+lives+'回');
  setText('btn',buttons+'/5');
  $('hint').firstChild.textContent=practice?['光る場所へ、まっすぐはじこう','右側へ、強さを合わせよう','右に回して、すき間の左へ投げよう'][practice-1]:'光る場所へ、玉をはじこう'+(par.stitches>1?`（${done+1}/${par.stitches}）`:'')}
function setTheme(i){i%=THEMES.length;if(i===theme)return;themeOld=theme;theme=i;themeMix=calm?1:0}
const show=(id,on)=>{$(id).hidden=!on};
const SHEETS=['home','over','pause','revive'];
function screen(id){$('msg').classList.remove('on');for(const s of SHEETS)show(s,s===id);const play=!id;show('hud',play||id==='pause');show('hint',play&&mode==='throw');show('time',play&&mode==='throw'&&!practice);show('skip',play&&mode==='throw'&&!!practice)}
function goHome(){paused=false;D=null;mode='throw';state='title';cur=null;practice=0;setTheme(0);titleBest();screen('home')}
function pauseGame(){if(paused||state==='title'||state==='over'||!$('revive').hidden)return;paused=true;pid=null;if(D)D.hold=false;screen('pause')}
function resume(){paused=false;screen(null);if(mode==='throw'&&state==='aim')resetTip();if(D&&D.phase==='run')D.wait=.8}
function muteUI(){for(const b of document.querySelectorAll('[data-mute]')){b.setAttribute('aria-pressed',String(!muted));b.setAttribute('aria-label',muted?'音をつける':'音を消す');b.classList.toggle('off',muted)}}
function titleBest(){setText('bestThrow',best?'最高 '+best+'点':'狙ってはじく');setText('bestDive',bestDive?'最高 '+bestDive+'点':'押して上昇')}

function begin(withPractice){mode='throw';D=null;paused=false;setTheme(0);stage=1;score=0;lives=3;buttons=0;combo=0;passed=0;since=0;gold='';parts=[];lastPower=null;practice=withPractice?1:0;
  screen(null);beep(520);if(practice)drill();else next()}
// 練習: 針は動かず、ミス・時間・得点なし
function drill(){par=L.stageParams(1);target=practice===2?'right':'left';state='aim';result=null;t=0;clock=0;left=par.time;done=0;stitched=[];item=null;pid=null;combo=0;resetTip();hud()}
function nextDrill(){practice++;if(practice>3)startReal();else drill()}
function startReal(){practiced=true;store.set('practiced','1');practice=0;combo=0;passed=0;score=0;lastPower=null;screen(null);next();say('本番スタート！')}
function next(){setTheme(stage-1>>2);par=L.stageParams(stage);target=stage===1?'left':stage===2?'right':Math.random()<.5?'left':'right';state='aim';result=null;t=Math.random()*(stage>1?6:0);clock=0;left=par.time;done=0;stitched=[];pid=null;resetTip();
  item=stage>1?L.itemPos(v,target==='left'?-1:1):null;
  gold=L.goldRoll(Math.random(),since,stage);since=gold?0:since+1;hud();
  const w=[];if(par.stitches>1)w.push(par.stitches+'回続けて縫おう');if(par.wind)w.push('風に注意');if(par.scissors)w.push('はさみに注意');
  if(gold){say(gold==='needle'?'金の針！':'金の糸！',(gold==='needle'?'通すと +300':'得点2倍')+(w.length?'\n'+w.join('・'):''));[784,988,1175,1568].forEach((f,i)=>beep(f,.22,'sine',i*.07,.18))}
  else if(w.length)say('ステージ '+stage,w.join('・'))}
function burst(x,y,n){if(calm)return;for(let i=0;i<n;i++){const a=Math.random()*6.283,q=80+Math.random()*260;parts.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-120,life:.7+Math.random()*.6,r:3+Math.random()*5,a})}}
function star(x,y,r,o){g.save();g.translate(x,y);g.globalAlpha=o;g.fillStyle='#fff3b0';g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?r*.28:r;g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.fill();g.restore()}
function miss(text,sub=''){combo=0;lives--;state='miss';phaseT=0;pid=null;shake=calm?0:1;say(text,sub);tip.vx=(Math.random()<.5?-1:1)*(70+Math.random()*60);tip.vy=-260;beep(170,.28,'sawtooth',0,.09);navigator.vibrate?.([40,40,40]);hud()}
const RANKS=[[15,'針の神'],[10,'糸通し名人'],[6,'仕立て屋'],[3,'お針子'],[0,'見習い']];
function result2(rec,val,bestV,rows){state='over';screen('over');setText('rank',rec?'新記録！':'最高 '+bestV+'点');$('rank').classList.toggle('rec',rec);$('final').firstChild.textContent=val;
  $('detail').replaceChildren(...rows.map(([k,x])=>{const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=x;d.append(a,b);return d}))}
function end(){const rec=score>best;if(rec){best=score;store.set('best',best)}
  result2(rec,score,best,[['称号',RANKS.find(r=>stage>=r[0])[1]],['ステージ',stage],['通した回数',passed]])}
// ---- くぐるモード ----
const SPEED=2.2,DR=[[60,'針の神'],[35,'糸通し名人'],[20,'仕立て屋'],[8,'お針子'],[0,'見習い']];
function beginDive(){mode='dive';state='dive';paused=false;practice=0;combo=0;gold='';parts=[];setTheme(0);ori=L.IDENT;
  D={phase:'ready',b:{y:0,vy:0},cam:0,hold:false,gates:[],n:0,lastY:0,score:0,count:0,perfect:0,streak:0,trail:[],t:0,revived:false,since:0,wait:0,dist:0,flash:0};
  addGates();screen(null);hud();beep(520)}
function addGates(){while(D.gates.length<4){D.n++;const p=L.diveParams(D.n),prev=D.gates[D.gates.length-1],y=L.nextGate(D.lastY,D.n,D.n===1?.5:Math.random());
  let gd='';if(D.n>4){gd=Math.random()<.1||D.since>=14?'needle':'';D.since=gd?0:D.since+1}
  D.gates.push({n:D.n,y,z:prev?prev.z+p.gap*SPEED:1+2.6*SPEED,tilt:p.tilt*(Math.random()*2-1),gold:gd,passed:false});D.lastY=y}}
function passGate(q){const r=L.divePass(mask,D.b.y-q.y,q.tilt,q.n);q.passed=true;if(!r.pass){crash();return}
  const nice=r.precision>.65;D.streak=nice?D.streak+1:0;if(nice)D.perfect++;const add=L.diveScore(r.precision,D.streak,!!q.gold);D.score+=add;D.count++;D.flash=1;combo=D.streak;
  setTheme(D.count/10|0);const h=ballPos();
  if(q.gold){say('金の針！','+'+add);burst(h.x,h.y,40);[1047,1319,1568,2093].forEach((f,i)=>beep(f,.3,'sine',i*.07,.18))}
  else if(nice){say(D.streak===5?'フィーバー！':'ど真ん中！','+'+add);burst(h.x,h.y,12);beep(880+Math.min(D.streak,8)*70,.16);beep(1320,.16,'triangle',.06)}
  else beep(700,.12);navigator.vibrate?.(nice?20:10);$('score').classList.remove('bump');void $('score').offsetWidth;$('score').classList.add('bump');hud()}
function crash(){D.phase='crash';D.t=0;D.hold=false;D.streak=combo=0;shake=calm?0:1;say('ひっかかった！');beep(170,.28,'sawtooth',0,.09);navigator.vibrate?.([40,40,40])}
function crashed(){if(!D.revived&&D.count>=3){D.phase='ask';setText('reviveScore',D.score+'点');screen('revive')}else endDive()}
function revive(){D.revived=true;D.phase='run';D.wait=.8;D.gates=[];D.lastY=0;D.n--;D.b={y:0,vy:0};D.cam=0;D.trail=[];addGates();screen(null);hud()}
function endDive(){const rec=D.score>bestDive;if(rec){bestDive=D.score;store.set('best-dive',bestDive)}
  result2(rec,D.score,bestDive,[['称号',DR.find(r=>D.count>=r[0])[1]],['通した針',D.count+'本'],['ど真ん中',D.perfect+'回']])}
const horizon=()=>v.h*.46,SB=()=>1.75*unit(),sag=z=>z<1?(1-z)*95:0;
const proj=(y,z)=>horizon()+(y-D.cam+sag(z))*SB()/z;
const ballPos=()=>({x:v.w/2,y:proj(D.b.y,1)});
function stepDive(dt){D.t+=dt;D.flash=Math.max(0,D.flash-dt*3);
  if(D.wait>0){D.wait-=dt;return}
  if(D.phase==='ready'){D.b.y=calm?0:Math.sin(D.t*2.4)*5}
  else if(D.phase==='run'){D.b=L.diveStep(D.b,D.hold,dt);D.dist+=dt*SPEED;
    const q=D.gates.find(g=>!g.passed);if(q)D.b=L.divePull(D.b,q.y,(q.z-1)/SPEED,q.n,dt);
    for(const g of D.gates){g.z-=dt*SPEED;if(!g.passed&&g.z<=1&&D.phase==='run')passGate(g)}
    D.gates=D.gates.filter(g=>g.z>.3);if(D.gates.filter(g=>!g.passed).length<3||D.gates.length<4)addGates()}
  else if(D.phase==='crash'){D.b.vy+=700*dt;D.b.y+=D.b.vy*dt*.6;if(D.t>1){crashed();return}}
  for(const p of D.trail)p.z-=dt*SPEED;D.trail.unshift({y:D.b.y,z:1});while(D.trail.length&&D.trail[D.trail.length-1].z<.12)D.trail.pop();
  if(D.phase!=='crash')D.cam+=(D.b.y-D.cam)*(1-Math.exp(-dt*14));
  ori=L.rollBy(ori,0,-dt*5)}
// 指を離した瞬間の速さと向きで投げる
function release(e){
  const last=samples[samples.length-1],from=samples.find(q=>last.t-q.t<=(spin?55:100))||last,dt=(last.t-from.t)/1000;
  const vel=dt>.004&&e.timeStamp-last.t<120?{x:(last.x-from.x)/dt,y:(last.y-from.y)/dt}:{x:0,y:0};
  const start={x:tip.x,y:tip.y},land=L.throwLanding(start,vel,v);
  if(!land){resetTip();if(vel.y)say('上へ、もっと勢いよく！');return}
  const u=unit(),p=L.pose(par,t+L.FLIGHT,v),o=mask.spots[target],hole=L.toScreen(p,o.cx,o.cy);
  land.x+=windAt(clock+L.FLIGHT)*1.4;
  if(spin)fly={start,spin,...L.curveThrow(land,hole,spin,u,par.assist*u)};
  else{const e=L.assist(land,hole,par.assist*u);fly={start,spin,raw:{...land},aim:e,land:e}}
  state='fly';phaseT=0;beep(420,.1);beep(620,.14,'triangle',.06);navigator.vibrate?.(12)}
function advice(){const o=mask.spots[target],h=L.toScreen(cur,o.cx,o.cy),dx=fly.raw.x-h.x,dy=fly.raw.y-h.y;
  return Math.abs(dy)>Math.abs(dx)?(dy>0?'もう少し強く':'もう少し弱く'):(dx>0?'もう少し左へ':'もう少し右へ')+(fly.spin?'\n'+(fly.spin>0?'右回しは右へ曲がるよ':'左回しは左へ曲がるよ'):'')}
function landed(){
  cur=L.pose(par,t,v);tip.x=fly.land.x;tip.y=fly.land.y;phaseT=0;
  const q=L.toImage(cur,tip.x,tip.y);result=L.judge(mask,q.x,q.y,target,2/cur.s);
  if(practice){const o=mask.spots[target];lastPower=L.power(fly.raw,L.restPos(v),L.toScreen(cur,o.cx,o.cy).y);
    if(result.result==='success'){state='success';result.at=q;say(fly.spin?'ナイスカーブ！':'その調子！',practice===3&&!fly.spin?'回してから投げると、本番で +100':fly.spin?'本番では +100':'');[660,880,1175].forEach((f,i)=>beep(f,.18,'triangle',i*.08))}
    else{state='drop';tip.vx=(fly.land.x-fly.start.x)*.5;tip.vy=-120;say('おしい！',advice())}return}
  if(result.result==='outside'){state='drop';tip.vx=(fly.land.x-fly.start.x)*.5;tip.vy=-120;say('おしい！',advice());return}
  if(result.result==='success'){combo++;passed++;done++;const ring=L.ringBonus(result.precision,L.ringScale(clock)),g0=gold==='needle'&&done<par.stitches?'':gold,add=L.total({base:L.scoreFor(result.precision,combo,Math.max(0,left/par.time)),ring,curve:!!fly.spin,combo,gold:g0});
    score+=add;state='success';result.at=q;
    const more=[];if(fly.spin)more.push('カーブ +100');if(combo>1)more.push(combo+'連続');
    say(g0?(g0==='needle'?'金の針ボーナス！':'金の糸で2倍！'):combo===5?'フィーバー！ 得点2倍':fly.spin?'ナイスカーブ！':result.precision>.8?'ど真ん中！':ring>=30?'すごい！':'通った！','+'+add+(more.length?'\n'+more.join('　'):''));
    if(g0){burst(tip.x,tip.y,46);[1047,1319,1568,2093].forEach((f,i)=>beep(f,.3,'sine',.25+i*.07,.18))}else if(fly.spin)burst(tip.x,tip.y,16);[660,880,1175].forEach((f,i)=>beep(f,.18,'triangle',i*.08));navigator.vibrate?.(25);hud()}
  else miss('はずれ！',advice())}

const windAt=c=>par.wind?Math.sin(c*1.3)*par.wind*Math.min(v.w/390,1.5):0;
let grab={x:0,y:0};
function drag(e){tip.x=Math.max(24,Math.min(v.w-24,e.clientX+grab.x));tip.y=Math.max(v.h*.58,Math.min(v.h*.94,e.clientY+grab.y));
  samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp});while(samples.length&&e.timeStamp-samples[0].t>1500)samples.shift();
  turn=L.spinTurn(samples);const s=L.spinDir(samples);if(s&&s!==spin){spin=s;beep(880,.1);beep(1175,.12,'triangle',.07)}}
cv.addEventListener('pointerdown',e=>{if(paused)return;if(state==='dive'){e.preventDefault();audio();if(D.phase==='ready'){D.phase='run';D.t=0}if(D.phase==='run'){D.hold=true;pid=e.pointerId;try{cv.setPointerCapture(pid)}catch{}}return}if(state!=='aim'||pid!==null)return;e.preventDefault();pid=e.pointerId;try{cv.setPointerCapture(pid)}catch{}samples=[];spin=0;grab={x:tip.x-e.clientX,y:tip.y-e.clientY};drag(e)});
cv.addEventListener('pointermove',e=>{if(e.pointerId===pid&&state==='aim')drag(e)});
cv.addEventListener('pointerup',e=>{if(e.pointerId!==pid)return;pid=null;if(D)D.hold=false;if(state==='aim')release(e)});
cv.addEventListener('pointercancel',e=>{if(e.pointerId===pid){pid=null;if(D)D.hold=false;if(state==='aim')resetTip()}});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.code==='Escape'||e.code==='KeyP'){paused?resume():pauseGame()}if(e.code==='Space'&&state==='dive'&&!paused&&$('revive').hidden){e.preventDefault();if(e.repeat)return;if(D.phase==='ready'){D.phase='run';D.t=0}if(D.phase==='run')D.hold=true}});
addEventListener('keyup',e=>{if(e.code==='Space'&&D)D.hold=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
$('goDive').onclick=beginDive;$('goThrow').onclick=()=>begin(!practiced);$('drill').onclick=()=>begin(true);$('skip').onclick=startReal;
$('again').onclick=()=>mode==='dive'?beginDive():begin(false);for(const b of document.querySelectorAll('[data-home]'))b.onclick=goHome;
$('pauseBtn').onclick=pauseGame;$('resume').onclick=resume;$('goRevive').onclick=revive;$('giveUp').onclick=endDive;
for(const b of document.querySelectorAll('[data-mute]'))b.onclick=()=>{muted=!muted;store.set('muted',muted?'1':'0');muteUI();if(bgmGain)bgmGain.gain.setTargetAtTime(muted?0:.4,ac.currentTime,.05);beep(700)};
addEventListener('resize',resize);

const ballR=()=>{const big=27*unit(),small=12*(cur?cur.s:1),k=state==='fly'?Math.min(1,phaseT/L.FLIGHT):state==='aim'?0:1;return big+(small-big)*k};
const laneY=()=>v.h*.32+150*Math.min(v.w/390,v.h/700,1.5);
function step(dt){
  phaseT+=dt;if(state!=='success'&&state!=='miss'&&state!=='over')t+=dt;
  if(state==='dive'){stepDive(dt);for(const q of parts){q.vy+=520*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt}parts=parts.filter(q=>q.life>0);shake=Math.max(0,shake-dt*2.5);return}
  const live=state==='aim'||state==='fly'||state==='drop';
  if(live)clock+=dt;windNow=live?windAt(clock):0;
  for(const q of parts){q.vy+=520*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt}parts=parts.filter(q=>q.life>0);
  if(state==='success'){const p=L.toScreen(cur,result.at.x,result.at.y);tip.x=p.x;tip.y=p.y;
    if(!practice&&done<par.stitches){if(phaseT>.8){stitched.push({at:result.at,side:target});target=target==='left'?'right':'left';state='aim';result=null;resetTip();hud()}}
    else if(phaseT>1.25){if(practice)nextDrill();else{stage++;next()}}}
  else if(state==='fly'){
    const k=Math.min(1,phaseT/L.FLIGHT),q=L.flightPos(fly.start,fly.aim,fly.land,1-(1-k)**1.4,v.h*.07);tip.x=q.x;tip.y=q.y;
    if(item&&Math.hypot(tip.x-item.x,tip.y-item.y)<36*unit()){item=null;score+=30;left=Math.min(par.time,left+1);const c=L.collect(buttons,lives);buttons=c.buttons;lives=c.lives;say(c.healed?'糸が1つ回復！':'ボタン +30');beep(990,.12);beep(1320,.16,'triangle',.08);hud()}
    if(par.scissors&&L.ropeHit([tip,...rope.slice(1)],L.scissorX(par,clock,v.w),laneY(),17))miss('切られた！');
    else if(k>=1)landed()}
  else if(state==='miss'||state==='drop'){tip.vy+=1300*dt;tip.x+=tip.vx*dt;tip.y+=tip.vy*dt;
    if(state==='drop'&&phaseT>(practice?1.1:.6)){if(practice)nextDrill();else{state='aim';result=null;resetTip()}}
    else if(state==='miss'&&phaseT>1.1){if(lives<=0)end();else{state='aim';result=null;left=par.time;clock=0;resetTip()}}}
  if(!practice&&(state==='aim'||state==='drop')){left-=dt;if(left<=0){left=0;miss('時間切れ！')}}
  // 進んだ距離 ÷ 半径 だけ、進む向きへ転がす
  if(state!=='success'){const r=ballR()/(spin?.3:1);ori=L.rollBy(ori,(tip.x-prev.x)/r,(tip.y-prev.y)/r,spin?spin*15*dt:0)}prev.x=tip.x;prev.y=tip.y;
  shake=Math.max(0,shake-dt*2.5);
  const end0=anchor(),seg=Math.max(v.h*.2,Math.hypot(tip.x-end0.x,tip.y-end0.y))*1.05/(N-1);
  for(let i=1;i<N-1;i++){const p=rope[i],x=p.x,y=p.y;p.x+=(p.x-p.px)*.93;p.y+=(p.y-p.py)*.93+700*dt*dt;p.px=x;p.py=y}
  for(let j=0;j<16;j++){rope[0].x=tip.x;rope[0].y=tip.y;rope[N-1].x=end0.x;rope[N-1].y=end0.y;
    for(let i=1;i<N;i++){const a=rope[i-1],b=rope[i],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,f=(l-seg)/l/2;a.x+=dx*f;a.y+=dy*f;b.x-=dx*f;b.y-=dy*f}}
  rope[0].x=tip.x;rope[0].y=tip.y;
}
const yarn=()=>gold==='thread'?['#ffc22e','#c98a16','#8a5a12','#fff3b0']:L.isFever(combo)?['#ff5fa8','#c42f77','#7a1746','#ffd3e6']:['#ff4b3e','#b8281f','#7d1713','#ffc9bf'];
function strand(pts){if(pts.length<2)return;const path=()=>{g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length-1;i++)g.quadraticCurveTo(pts[i].x,pts[i].y,(pts[i].x+pts[i+1].x)/2,(pts[i].y+pts[i+1].y)/2);const e=pts[pts.length-1];g.lineTo(e.x,e.y)};
  g.lineCap=g.lineJoin='round';g.setLineDash([]);path();g.strokeStyle=yarn()[2];g.lineWidth=6;g.stroke();path();g.strokeStyle=yarn()[0];g.lineWidth=4;g.stroke();
  path();g.setLineDash([2,5]);g.strokeStyle='#ffa79a';g.lineWidth=1.6;g.stroke();g.setLineDash([])}
// ---- 背景 [上, 下, 地面, ステッチ] ----
const THEMES=[['#ffe169','#ffbf1f','#f7a70a','#fff0b0'],['#a6f0d8','#43cfa6','#25b088','#d8fff0'],['#a9deff','#4fa9ff','#2f86e6','#dcf0ff'],['#e0d2ff','#a78bfa','#8566e6','#f0e8ff'],['#3b3f8c','#1c2057','#14173f','#8c93e6']];
const hex=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-k)+parseInt(b.substr(i,2),16)*k).toString(16).padStart(2,'0')).join('');
const pal=i=>themeMix>=1?THEMES[theme][i]:hex(THEMES[themeOld][i],THEMES[theme][i],themeMix);
const blob=(x,y,r,c,o)=>{g.globalAlpha=o;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha=1};
function sky(){const q=g.createLinearGradient(0,0,0,v.h);q.addColorStop(0,pal(0));q.addColorStop(1,pal(1));g.fillStyle=q;g.fillRect(0,0,v.w,v.h)}
function mat(){sky();const u=unit(),y=v.h*.32;blob(v.w/2,y,300*u,'#fff',.13);blob(v.w/2,y,205*u,'#fff',.16);blob(v.w/2,y,120*u,'#fff',.2);
  const gy=v.h*.74;g.fillStyle=pal(2);g.beginPath();g.moveTo(0,gy+26);g.quadraticCurveTo(v.w/2,gy-30,v.w,gy+26);g.lineTo(v.w,v.h);g.lineTo(0,v.h);g.fill();
  g.strokeStyle=pal(3);g.globalAlpha=.7;g.lineWidth=3;g.lineCap='round';g.setLineDash([12,11]);g.beginPath();g.moveTo(-8,gy+42);g.quadraticCurveTo(v.w/2,gy-14,v.w+8,gy+42);g.stroke();g.setLineDash([]);g.globalAlpha=1}
// くぐるモードの描画: 奥の針 → 糸玉 → 手前へ抜けた針の順
const GROUND=520;
const MOTES=Array.from({length:16},(_,i)=>({x:((i*137)%100/50-1)*620+(i%2?130:-130),y:-60-(i*71)%330,z:(i*.61)%7,r:16+i*7%22}));
function drawGate(q){const s=SB()/q.z,y=proj(q.y,q.z),near=q.z<1?Math.max(0,(q.z-.52)/.33):1,a=Math.min(1,near,(8.2-q.z)/2);if(a<=0)return;
  const gy=proj(GROUND,q.z),C=mask.spots.center,H=Math.min(1168,C.cy+(GROUND-q.y)/Math.cos(q.tilt)),nx=v.w/2;
  g.save();g.globalAlpha=a;if(q.z>.8){g.fillStyle='rgba(30,20,0,.2)';g.beginPath();g.ellipse(nx-Math.sin(q.tilt)*(GROUND-q.y)*s,gy,70*s,13*s,0,0,7);g.fill()}
  g.translate(nx,y);g.rotate(q.tilt);g.scale(s,s);g.translate(-C.cx,-C.cy);
  if(q.gold)g.drawImage(aura,0,0,880,H,0,0,880,H);g.drawImage(q.gold?goldSprite:sprite,0,0,880,H,0,0,880,H);
  if(q===D.next){const on=Math.abs(D.b.y-q.y)<13;g.globalAlpha=a*(on?.95:.75);g.drawImage(on?glow.ok:glow.center,0,0)}
  g.restore()}
const sideways=z=>v.w/2+48*(1-z)*(1+Math.sin(D.dist*1.1+z*5)*.35)*SB()/z;
function drawTrail(z0,z1){const p=D.trail.filter(q=>q.z<=z0+.03&&q.z>=z1-.03);if(p.length<2)return;const c=yarn(),u=unit();g.lineCap='round';
  for(const [col,w] of [[c[2],7.5],[c[0],5]]){g.strokeStyle=col;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];g.lineWidth=w*u/Math.max(.3,b.z);g.beginPath();g.moveTo(sideways(a.z),proj(a.y,a.z));g.lineTo(sideways(b.z),proj(b.y,b.z));g.stroke()}}
  // より目
  g.strokeStyle=c[3];g.globalAlpha=.75;const st=.045,off=D.dist%st;for(let z=z0-off;z>Math.max(z1,.3);z-=st){const k=Math.min(p.length-1,p.findIndex(q=>q.z<=z));if(k<0)break;const W=2*u/z,x=sideways(z),y=proj(p[k].y,z);g.lineWidth=1.4*u/z;g.beginPath();g.moveTo(x-W,y-W*.7);g.lineTo(x+W,y+W*.7);g.stroke()}g.globalAlpha=1}
function drawDive(){sky();const hy=horizon(),cx=v.w/2,k=SB();blob(cx,hy,250*unit(),'#fff',.14);blob(cx,hy,150*unit(),'#fff',.2);
  for(const m of MOTES){const z=((m.z-D.dist*.55)%7+7)%7+.5,s=k/z;blob(cx+m.x*s,hy+(m.y-D.cam*.6)*s,m.r*s,'#fff',Math.min(.5,(7.5-z)*.2)*Math.min(1,(z-.5)*2))}
  const top=proj(GROUND,9);g.fillStyle=pal(2);g.fillRect(0,top,v.w,v.h-top);
  g.strokeStyle=pal(3);g.lineCap='round';const st=.5,off=D.dist%st;
  for(let i=16;i>=0;i--){const z=i*st-off+.55;if(z<.5)continue;const z2=z+st*.5;g.globalAlpha=Math.min(.75,(8.5-z)*.2);if(g.globalAlpha<=0||z>8.4)continue;g.lineWidth=Math.max(1,9*k/z/1.75);
    for(const X of [-560,-190,190,560]){g.beginPath();g.moveTo(cx+X*k/z,proj(GROUND,z));g.lineTo(cx+X*k/z2,proj(GROUND,z2));g.stroke()}}
  g.globalAlpha=1;D.next=D.gates.find(q=>!q.passed);
  const far=D.gates.filter(q=>!q.passed||D.phase==='crash'&&q.z>.9).sort((a,b)=>b.z-a.z),nearG=D.gates.filter(q=>!far.includes(q)).sort((a,b)=>b.z-a.z);
  g.save();if(shake)g.translate(Math.sin(shake*40)*shake*8,0);
  for(const q of far)drawGate(q);
  const b=ballPos(),R=12*unit();let z=1;
  for(const q of nearG){drawTrail(z,q.z);z=q.z}
  if(!nearG.length)drawTrail(1,.12);
  if(D.flash)blob(b.x,b.y,R*(1.6+(1-D.flash)*3),'#fff',D.flash*.5);
  drawBall(b.x,b.y,R);
  for(const q of nearG)drawGate(q);if(nearG.length)drawTrail(z,.12);
  // 次の穴が上か下かを示す矢印
  if(D.next&&D.phase!=='crash'){const d=D.next.y-D.b.y;if(Math.abs(d)>13){const s=Math.sign(d),y=b.y+s*(R+17),x=b.x+(R+20);for(const [c,w] of [['#1b1b2f',8],['#fff',4]]){g.strokeStyle=c;g.lineWidth=w;g.lineJoin='round';g.beginPath();g.moveTo(x-9,b.y+s*4);g.lineTo(x,b.y+s*13);g.lineTo(x+9,b.y+s*4);g.stroke()}}}
  g.restore();
  if(D.phase==='ready'){g.textAlign='center';const y=v.h*.78;g.fillStyle='#1b1b2f';g.beginPath();g.roundRect?g.roundRect(cx-128,y-40,256,76,24):g.rect(cx-128,y-40,256,76);g.fill();
    g.fillStyle='#fff';g.font='800 18px "Hiragino Sans",sans-serif';g.fillText('押すと上昇、離すと下降',cx,y-7);g.font='600 14px "Hiragino Sans",sans-serif';g.fillText('画面を押してスタート',cx,y+18)}
  for(const q of parts)star(q.x,q.y,q.r,Math.min(1,q.life*2))}
function behind(o,side,e){const dir=side==='left'?-1:1,n=24,pts=[];for(let i=0;i<=n*e;i++){const a=i/n;pts.push(L.toScreen(cur,o.x+dir*(a*70+Math.sin(a*7)*16),o.y-a*165+Math.sin(a*3.1)*18))}strand(pts);return pts[pts.length-1]}
// 球面に巻いた糸を ori で回し、手前側だけ描く
const WRAPS=[];for(const [ax,ay,az] of [[1,0,0],[0,1,0],[.58,.58,.58]]){const n=[ax,ay,az],u0=ax>.9?[0,1,0]:[1,0,0],d=n[0]*u0[0]+n[1]*u0[1]+n[2]*u0[2];let u=u0.map((q,i)=>q-d*n[i]);const l=Math.hypot(...u);u=u.map(q=>q/l);
  const w=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  for(const h of [-.36,-.18,0,.18,.36]){const R=Math.sqrt(1-h*h),c=[];for(let i=0;i<=26;i++){const a=i/26*6.2832;c.push([0,1,2].map(k=>n[k]*h+R*(u[k]*Math.cos(a)+w[k]*Math.sin(a))))}WRAPS.push({c,light:h===0})}}
// 回転の向きを示す2本の矢印。カーブ成立前は薄く、成立すると黄色
function drawSpinArrows(r){const amt=spin?1:pid!==null?Math.min(1,Math.abs(turn)/7.5):0;if(state==='success'||amt<.2)return;
  const d=spin||Math.sign(turn),R=r*1.5,q=calm?0:clock*4*d,hd=Math.max(5,r*.42);g.lineCap=g.lineJoin='round';g.globalAlpha=spin?1:amt*.7;
  for(const [col,w] of [['#1b1b2f',Math.max(5,r*.36)],[spin?'#ffe27a':'#ffffff',Math.max(2.5,r*.17)]]){g.strokeStyle=col;g.lineWidth=w;
    for(const o of [0,Math.PI]){const a0=q+o,a1=a0+d*2.05,x=Math.cos(a1)*R,y=Math.sin(a1)*R,dir=a1+d*(Math.PI/2+.18);
      g.beginPath();g.arc(0,0,R,a0,a1,d<0);g.stroke();
      g.beginPath();g.moveTo(x-Math.cos(dir-.65)*hd,y-Math.sin(dir-.65)*hd);g.lineTo(x,y);g.lineTo(x-Math.cos(dir+.65)*hd,y-Math.sin(dir+.65)*hd);g.stroke()}}
  g.globalAlpha=1}
function drawBall(x,y,r){const y4=yarn();g.save();g.translate(x,y);
  if(gold==='thread'){g.globalAlpha=.35;g.fillStyle='#ffe27a';g.beginPath();g.arc(0,0,r*1.5,0,7);g.fill();g.globalAlpha=1}
  drawSpinArrows(r);
  g.beginPath();g.arc(0,0,r,0,7);g.fillStyle=y4[0];g.fill();g.lineCap='round';
  for(const w of WRAPS){g.beginPath();let on=false;for(const q of w.c){const s=L.spinPoint(ori,q);if(s[2]>0){on?g.lineTo(s[0]*r,s[1]*r):g.moveTo(s[0]*r,s[1]*r);on=true}else on=false}
    g.strokeStyle=w.light?y4[3]:y4[1];g.lineWidth=Math.max(1,r*(w.light?.1:.085));g.stroke()}
  g.globalAlpha=.3;g.fillStyle='#ffffff';g.beginPath();g.ellipse(-r*.35,-r*.42,r*.3,r*.17,-.6,0,7);g.fill();g.globalAlpha=1;
  g.strokeStyle=y4[2];g.lineWidth=Math.max(1.2,r*.08);g.beginPath();g.arc(0,0,r,0,7);g.stroke();g.restore()}
// 練習用の手本(点線と指)と勢いメーター
function drawGuide(){const u=unit();
  if(state==='aim'&&pid===null){const r=L.restPos(v),o=mask.spots[target],h=L.toScreen(cur,o.cx,o.cy),q=calm?1:(clock%1.9)/1.9,curve=practice===3;
    const A=curve?{x:h.x-100*u,y:h.y}:h,e={x:r.x+(A.x-r.x)*.42,y:r.y+(A.y-r.y)*.42};
    const tr=k=>L.flightPos(r,A,h,k,0),E=curve?tr(.93):e,B=curve?tr(.85):r;
    g.lineCap='round';for(const [c,w] of [['#1b1b2f',9],['#ffffff',5]]){g.strokeStyle=c;g.lineWidth=w;g.setLineDash([1,12]);g.beginPath();if(curve){for(let i=2;i<=19;i++){const c=tr(i*.93/19);i===2?g.moveTo(c.x,c.y):g.lineTo(c.x,c.y)}}else{g.moveTo(r.x,r.y-36*u);g.lineTo(e.x,e.y)}g.stroke()}g.setLineDash([]);g.lineWidth=4;
    const a=Math.atan2(E.y-B.y,E.x-B.x);g.beginPath();g.moveTo(E.x-Math.cos(a-.6)*16,E.y-Math.sin(a-.6)*16);g.lineTo(E.x,E.y);g.lineTo(E.x-Math.cos(a+.6)*16,E.y-Math.sin(a+.6)*16);g.stroke();
    if(curve){g.beginPath();g.arc(r.x,r.y,42*u,-2.6,1.9);g.stroke();const b=1.9,X=r.x+Math.cos(b)*42*u,Y=r.y+Math.sin(b)*42*u;g.beginPath();g.moveTo(X+13,Y-8);g.lineTo(X,Y);g.lineTo(X+11,Y+11);g.stroke()}
    if(!calm){let x,y,al=1;if(curve&&q<.62){const b=q/.62*12.57-1.57;x=r.x+Math.cos(b)*42*u;y=r.y+Math.sin(b)*42*u}
      else{const k0=curve?(q-.62)/.38:q,k=k0*k0;x=r.x+(e.x-r.x)*k;y=r.y+(e.y-r.y)*k;al=1-Math.max(0,k0-.75)*4}
      g.globalAlpha=.75*al;g.fillStyle='#ffffff';g.beginPath();g.arc(x,y,15*u,0,7);g.fill();g.globalAlpha=.9*al;g.strokeStyle='#1b1b2f';g.lineWidth=2;g.stroke();g.globalAlpha=1}}
  if(lastPower!==null){const W=200*u,x=v.w/2-W/2,y=v.h*.68,pos=Math.max(0,Math.min(1,lastPower/2));
    g.fillStyle='#1b1b2f';g.beginPath();g.roundRect?g.roundRect(x-14,y-27,W+28,54,12):g.rect(x-14,y-27,W+28,54);g.fill();
    g.fillStyle='#4a4a66';g.fillRect(x,y+5,W,10);g.fillStyle='#ffe27a';g.fillRect(x+W*.41,y+5,W*.18,10);
    g.fillStyle='#ffffff';g.font='700 12px "Hiragino Sans",sans-serif';g.textAlign='left';g.fillText('弱い',x,y-7);g.textAlign='center';g.fillText('ちょうどいい',v.w/2,y-7);g.textAlign='right';g.fillText('強い',x+W,y-7);
    g.fillStyle='#ff4b3e';g.strokeStyle='#ffffff';g.lineWidth=2.5;g.beginPath();g.arc(x+W*pos,y+10,8,0,7);g.fill();g.stroke()}}
function drawRing(){const o=mask.spots[target],c=L.toScreen(cur,o.cx,o.cy),R=mask.hole.max*cur.s*1.5,k=L.ringScale(clock);g.lineWidth=2;g.strokeStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(c.x,c.y,R,0,7);g.stroke();g.lineWidth=3;g.strokeStyle=k<.45?'#ff4b3e':k<.75?'#ffc22e':'#ffffff';g.beginPath();g.arc(c.x,c.y,R*k,0,7);g.stroke()}
function drawButton(b){g.save();g.translate(b.x,b.y+(calm?0:Math.sin(clock*4)*3));g.fillStyle='#8a5a12';g.beginPath();g.arc(0,2,16,0,7);g.fill();g.fillStyle='#ffc22e';g.beginPath();g.arc(0,0,16,0,7);g.fill();g.strokeStyle='#c98a16';g.lineWidth=2;g.beginPath();g.arc(0,0,11,0,7);g.stroke();g.fillStyle='#6b430a';for(const [x,y] of [[-4,-4],[4,-4],[-4,4],[4,4]]){g.beginPath();g.arc(x,y,2.1,0,7);g.fill()}g.restore()}
function drawScissors(){const x=L.scissorX(par,clock,v.w),y=laneY(),dir=Math.sin(clock*par.cutSpeed)>=0?1:-1,o=.16+.2*Math.abs(Math.sin(clock*7));
  g.strokeStyle='rgba(255,244,220,.55)';g.lineWidth=2;g.setLineDash([7,8]);g.beginPath();g.moveTo(0,y);g.lineTo(v.w,y);g.stroke();g.setLineDash([]);
  g.save();g.translate(x,y);g.scale(dir,1);for(const s of [1,-1]){g.save();g.rotate(s*o);g.fillStyle='#e9eef0';g.strokeStyle='#26302d';g.lineWidth=1.5;g.beginPath();g.moveTo(-6,-3.5);g.lineTo(30,-1);g.lineTo(30,1);g.lineTo(-6,4);g.closePath();g.fill();g.stroke();g.strokeStyle='#26302d';g.lineWidth=8;g.beginPath();g.ellipse(-20,0,11,7,0,0,7);g.stroke();g.strokeStyle='#ff4b3e';g.lineWidth=5;g.stroke();g.restore()}
  g.fillStyle='#26302d';g.beginPath();g.arc(0,0,3,0,7);g.fill();g.restore()}
// ホーム: 糸が腕の後ろから穴を通って手前へ垂れる
const heroLine=(a)=>a.map(([x,y])=>L.toScreen(cur,x,y));
function heroBack(){strand(heroLine([[60,-150],[150,-40],[260,10],[380,20],[430,60],[437,100]]))}
function heroFront(){const w=calm?0:Math.sin(performance.now()/500)*8,p=heroLine([[437,104],[446,150],[490,220],[550,275+w],[575,350+w]]);strand(p);const e=p[p.length-1];gold='';ori=L.rollBy(ori,.006,.004);drawBall(e.x,e.y,30*unit())}
function draw(){
  if(state==='over'&&mode==='dive'){sky()}else if(state==='dive'){drawDive();return}else mat();
  if(state==='title'||state==='over'){const s=Math.min(v.w/430,v.h/860);cur={x:v.w/2,y:v.h*(state==='title'?.31:.2),s,rot:calm?0:Math.sin(performance.now()/900)*.03}}
  else if(state==='aim'||state==='fly'||state==='drop'||!cur)cur=L.pose(par,t,v);
  const sx=Math.sin(shake*40)*shake*7,place=()=>{g.translate(cur.x+sx,cur.y);g.rotate(cur.rot);g.scale(cur.s,cur.s);g.translate(-L.PIVOT.x,-L.PIVOT.y)};
  if(windNow){g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=2.5;g.lineCap='round';for(let i=0;i<9;i++){const l=windNow*1.4+Math.sign(windNow)*14,y=v.h*(.14+i*.085),x=((i*97+clock*windNow*5)%(v.w+80)+v.w+80)%(v.w+80)-40;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l/2,y-7,x+l,y);g.stroke()}}
  for(const o of stitched)behind(o.at,o.side,1);
  // 通った糸は腕の後ろを回って外へ出る
  if(state==='success'){const b=behind(result.at,target,1-(1-Math.min(1,phaseT/.55))**3);drawBall(b.x,b.y,12*cur.s)}
  if(state==='title'||state==='over')heroBack();
  g.save();place();const gn=gold==='needle'&&state!=='title'&&state!=='over';if(gn){g.globalAlpha=calm?.8:.65+.35*Math.sin(performance.now()/260);g.drawImage(aura,0,0);g.globalAlpha=1}
  g.drawImage(gn?goldSprite:sprite,0,0);
  if(state==='aim'||state==='fly'){g.globalAlpha=calm?.8:.72+.2*Math.sin(performance.now()/220);g.drawImage(glow[target],0,0);g.globalAlpha=1}
  g.restore();
  if(state==='title'||state==='over'){heroFront();return}
  if(gn)for(let i=0;i<7;i++){const b=(performance.now()/1000*.7+i*.37)%1,p=L.toScreen(cur,437+Math.sin(i*2.4)*20,430+i*85);star(p.x,p.y,(calm?9:15*Math.sin(b*Math.PI))*unit(),.95)}
  if(item&&state!=='success')drawButton(item);if(state==='aim'||state==='fly')drawRing();
  const tb=$('time');tb.firstChild.style.transform='scaleX('+Math.max(0,left/par.time)+')';tb.classList.toggle('low',left<3);
  strand(rope);
  if(par.scissors&&state!=='success')drawScissors();
  if(state!=='success'){drawBall(tip.x,tip.y,ballR())}
  if(practice)drawGuide();
  for(const q of parts)star(q.x,q.y,q.r,Math.min(1,q.life*2));
}
let last=0;function frame(now){let dt=Math.min(.05,(now-last)/1000||0);last=now;if(paused)dt=0;if(themeMix<1&&!paused)themeMix=Math.min(1,themeMix+dt*1.4);while(dt>0){const d=Math.min(dt,1/90);step(d);dt-=d}draw();requestAnimationFrame(frame)}
const img=new Image();img.onload=()=>{prepare(img);resize();muteUI();goHome();requestAnimationFrame(frame)};
img.onerror=()=>{$('loadErr').hidden=false;$('goDive').disabled=$('goThrow').disabled=true};
img.src='/*IMAGE*/';
