import {readFileSync as r,writeFileSync as w} from 'node:fs';
const u=p=>new URL(p,import.meta.url),t=p=>r(u(p),'utf8'),b=p=>r(u(p)).toString('base64');
const html=t('src/game.html').replace('/*APP*/',()=>t('src/app.js')).replace('/*LOGIC*/',()=>t('src/logic.js')).replace('/*BGM*/',()=>b('src/bgm.mp3'))
  .replace('/*NEEDLES*/',()=>[1,2,3,4].map(i=>`'data:image/webp;base64,${b(`src/needle-${i}.webp`)}'`).join(','));
w(u('index.html'),html);console.log('index.html',html.length);
