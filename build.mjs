import {readFileSync as r,writeFileSync as w} from 'node:fs';
const u=p=>new URL(p,import.meta.url);
const html=r(u('src/game.html'),'utf8').replace('/*APP*/',()=>r(u('src/app.js'),'utf8')).replace('/*LOGIC*/',()=>r(u('src/logic.js'),'utf8')).replace('/*BGM*/',()=>r(u('src/bgm.mp3')).toString('base64')).replace('/*IMAGE*/',()=>'data:image/webp;base64,'+r(u('src/needle.webp')).toString('base64'));
w(u('index.html'),html);console.log('index.html',html.length);
