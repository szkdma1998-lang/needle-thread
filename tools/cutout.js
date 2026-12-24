// 針の画像(2倍に拡大済み・幅408)から背景を抜き、輪郭に銀の光を足す。ブラウザで実行する
function cutout(img,holeY,metal){const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d');q.drawImage(img,0,0);
  const d=q.getImageData(0,0,w,h),p=d.data,bg=new Uint8Array(w*h),st=[];const lo=i=>Math.min(p[i*4],p[i*4+1],p[i*4+2]);
  const push=i=>{if(!bg[i]&&lo(i)>=236){bg[i]=1;st.push(i)}};
  for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}push(holeY*w+(w>>1));
  while(st.length){const i=st.pop(),x=i%w;if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w)}
  for(let y=2256;y<h;y++)for(let x=0;x<w;x++)if(y>2272||Math.abs(x-204)>(2284-y)*.3+4)bg[y*w+x]=1;
  // 背景からの距離(12pxまで)
  const D=new Uint8Array(w*h).fill(99);let cur=[];for(let i=0;i<w*h;i++)if(bg[i]){D[i]=0;cur.push(i)}
  for(let k=1;k<=12;k++){const nx=[];for(const i of cur){const x=i%w;for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&D[j]>k){D[j]=k;nx.push(j)}}cur=nx}
  for(let i=0;i<w*h;i++){const k=i*4;if(!D[i]){p[k+3]=0;continue}
    let a=1;if(D[i]<=5){a=Math.max(0,Math.min(1,(248-lo(i))/105));if(D[i]===1)a*=.6;if(a<1&&a>.05)for(let j=0;j<3;j++)p[k+j]=Math.max(0,(p[k+j]-(1-a)*252)/a)}
    const l=p[k]*.3+p[k+1]*.59+p[k+2]*.11;
    const fy=Math.max(0,Math.min(1,(metal-(i/w|0))/60));if(fy&&D[i]<=12&&l<95){const r=fy*Math.pow(1-(D[i]-1)/12,1.6)*(1-l/95);[196,204,216].forEach((v,j)=>{p[k+j]+=(v-p[k+j])*r*.85})}
    p[k+3]=a*255}
  q.putImageData(d,0,0);return c}
