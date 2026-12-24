(function(root){
'use strict';
// 針4種。数字は元画像(高さ1168)での位置: 穴の上端・下端(中心の列で実測)、金属が始まる高さ、先端
const KINDS=[{top:71,bot:439,metal:640,tip:1138},{top:67,bot:354,metal:590,tip:1138},{top:74,bot:294,metal:530,tip:1138},{top:74,bot:245,metal:480,tip:1138}];
const SCALE=.44; // 元画像の1px → 画面のpx(幅390のとき)
// 長さの単位は幅390のときの画面px、上がマイナス
const RULE={acc:560,vmax:215,range:150};
function move(b,hold,dt){const vy=Math.max(-RULE.vmax,Math.min(RULE.vmax,b.vy+(hold?-1:1)*RULE.acc*dt)),y=b.y+vy*dt;
  return Math.abs(y)>RULE.range+70?{y:Math.sign(y)*(RULE.range+70),vy:0}:{y,vy}}
const half=k=>(KINDS[k].bot-KINDS[k].top)/2*SCALE;
const speed=n=>Math.min(215,125+2.2*n);
// 進むほど短い穴が増える
function kindOf(n,rnd){const w=n<=4?[1,0,0,0]:n<=10?[5,5,0,0]:n<=20?[2,4,4,0]:n<=35?[1,3,4,2]:[0,2,4,4];let s=rnd*w.reduce((a,b)=>a+b,0);
  for(let k=0;k<4;k++){s-=w[k];if(s<0)return k}return 3}
// 次の針までの距離と、穴の中心の高さ。必ず届く範囲に置く
function next(y,n,r1,r2){const d=(200-Math.min(35,n))*(.85+.4*r1),t=d/speed(n),reach=Math.min(40+7*n,(t-.25)*RULE.vmax*.6),q=y+(r2*2-1)*reach;
  return{d,y:Math.abs(q)>RULE.range?Math.max(-RULE.range,Math.min(RULE.range,y-(r2*2-1)*reach)):q}}
function pass(dy,k){const h=half(k),a=Math.abs(dy);return{pass:a<=h-1.5,precision:Math.max(0,1-a/h)}}
const count=(n,gold)=>n+(gold?5:1);
const api={KINDS,SCALE,RULE,move,half,speed,kindOf,next,pass,count};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Logic=api;
})(globalThis);
