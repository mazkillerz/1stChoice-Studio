/* Cutout Pro worker: logo-grade background removal, off the main thread.
   In:  {id,cmd:'analyse'|'logo'|'photo', bmp:ImageBitmap, opts}   Out: {id,progress}, {id,done}, {id,error}
   Logo mode = classic image maths (no model): ground field -> OKLab distance -> flood/holes -> soft alpha -> colour decontamination.
   Photo mode = U2-Net mask (u2netp.onnx in assets/vendor/cutout; the old one-tap cutout.js is archived since BSR Part 7) refined with guided filters + blur-fusion decontamination. */
'use strict';
const BASE=new URL('vendor/cutout/',self.location.href).href, SIZE=320;
const smooth=(a,b,x)=>{ x=(x-a)/(b-a); x=x<0?0:x>1?1:x; return x*x*(3-2*x); };
const LIN=new Float32Array(256); for(let i=0;i<256;i++){ const c=i/255; LIN[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4); }
const enc=c=>{ c=c<=0?0:c>=1?1:c; return c<=.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-.055; };
const post=(id,m,tr)=>postMessage(Object.assign({id},m),tr||[]);

/* ---------- decode ---------- */
function decode(bmp,maxSide,flatten){
  const w=bmp.width,h=bmp.height,s=Math.min(1,maxSide/Math.max(w,h)),W=Math.max(1,Math.round(w*s)),H=Math.max(1,Math.round(h*s));
  let src=bmp,cw=w,ch=h;
  while(cw>=W*2&&ch>=H*2){ const nw=Math.max(W,cw>>1),nh=Math.max(H,ch>>1),c=new OffscreenCanvas(nw,nh),x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,nw,nh); src=c; cw=nw; ch=nh; }
  const c=new OffscreenCanvas(W,H),x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high';
  if(flatten){ x.fillStyle='#fff'; x.fillRect(0,0,W,H); }
  x.drawImage(src,0,0,W,H);
  return {data:x.getImageData(0,0,W,H).data,W,H};
}
const _f=new Float32Array(1),_i=new Int32Array(_f.buffer);
function cbrtf(x){ if(x<=1e-12) return 0; _f[0]=x; _i[0]=(_i[0]/3|0)+709921077; let y=_f[0]; y=y-(y*y*y-x)/(3*y*y); return y-(y*y*y-x)/(3*y*y); }
/* OKLab planes */
function toLab(d,n){
  const L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n);
  for(let i=0,j=0;i<n;i++,j+=4){
    const r=LIN[d[j]],g=LIN[d[j+1]],b=LIN[d[j+2]];
    const l=cbrtf(.4122214708*r+.5363325363*g+.0514459929*b),m=cbrtf(.2119034982*r+.6806995451*g+.1073969566*b),s=cbrtf(.0883024619*r+.2817188376*g+.6299787005*b);
    L[i]=.2104542553*l+.793617785*m-.0040720468*s; A[i]=1.9779984951*l-2.428592205*m+.4505937099*s; B[i]=.0259040371*l+.7827717662*m-.808675766*s;
  }
  return {L,A,B};
}
function labToRgb(L,a,b,o){ /* -> o[0..2] in 0..1 sRGB */
  const l_=L+.3963377774*a+.2158037573*b,m_=L-.1055613458*a-.0638541728*b,s_=L-.0894841775*a-1.291485548*b,l=l_*l_*l_,m=m_*m_*m_,s=s_*s_*s_;
  o[0]=enc(4.0767416621*l-3.3077115913*m+.2309699292*s); o[1]=enc(-1.2684380046*l+2.6097574011*m-.3413193965*s); o[2]=enc(-.0041960863*l-.7034186147*m+1.707614701*s);
}
const median=a=>{ if(!a.length) return 0; const b=Float32Array.from(a).sort(); return b[b.length>>1]; };
const pct=(a,p)=>{ if(!a.length) return 0; const b=Float32Array.from(a).sort(); return b[Math.min(b.length-1,Math.floor(p*b.length))]; };

/* ---------- ground model: border ring -> robust planes per channel (1 or 2 clusters) ---------- */
function solve3(M,v){ /* M symmetric 3x3 as [a,b,c,d,e,f] = [[a,b,c],[b,d,e],[c,e,f]] */
  const [a,b,c,d,e,f]=M, det=a*(d*f-e*e)-b*(b*f-e*c)+c*(b*e-d*c); if(Math.abs(det)<1e-9) return [v[0]/Math.max(a,1e-9),0,0];
  const i00=(d*f-e*e)/det,i01=(c*e-b*f)/det,i02=(b*e-c*d)/det,i11=(a*f-c*c)/det,i12=(b*c-a*e)/det,i22=(a*d-b*b)/det;
  return [i00*v[0]+i01*v[1]+i02*v[2],i01*v[0]+i11*v[1]+i12*v[2],i02*v[0]+i12*v[1]+i22*v[2]];
}
function fitPlanes(lab,w,h){
  const {L,A,B}=lab,rw=Math.max(1,Math.round(.02*Math.min(w,h))),ring=[];
  const total=w*h-Math.max(0,w-2*rw)*Math.max(0,h-2*rw), stride=Math.max(1,Math.ceil(total/12000)); let k=0;
  for(let y=0;y<h;y++){ const full=y<rw||y>=h-rw; for(let x=0;x<w;x++){ if(!full&&x>=rw&&x<w-rw){ x=w-rw-1; continue; } if((k++)%stride===0) ring.push(y*w+x); } }
  const N=ring.length, xs=new Float32Array(N),ys=new Float32Array(N),cl=[new Float32Array(N),new Float32Array(N),new Float32Array(N)];
  for(let i=0;i<N;i++){ const p=ring[i],x=p%w,y=(p/w)|0; xs[i]=w>1?x/(w-1)*2-1:0; ys[i]=h>1?y/(h-1)*2-1:0; cl[0][i]=L[p]; cl[1][i]=A[p]; cl[2][i]=B[p]; }
  const dist=(i,m)=>{ const x=xs[i],y=ys[i],a=cl[0][i]-(m[0][0]+m[0][1]*x+m[0][2]*y),b=cl[1][i]-(m[1][0]+m[1][1]*x+m[1][2]*y),c=cl[2][i]-(m[2][0]+m[2][1]*x+m[2][2]*y); return Math.sqrt(a*a+b*b+c*c); };
  const fit=idx=>{ let sx=0,sy=0,sxx=0,sxy=0,syy=0,n=idx.length; const v=[[0,0,0],[0,0,0],[0,0,0]];
    for(const i of idx){ const x=xs[i],y=ys[i]; sx+=x; sy+=y; sxx+=x*x; sxy+=x*y; syy+=y*y; for(let c=0;c<3;c++){ const q=cl[c][i]; v[c][0]+=q; v[c][1]+=q*x; v[c][2]+=q*y; } }
    const M=[n,sx,sy,sxx,sxy,syy]; return [0,1,2].map(c=>solve3(M,v[c])); };
  let rest=Array.from({length:N},(_,i)=>i); const models=[];
  for(let kc=0;kc<2&&rest.length>=Math.max(8,.2*N);kc++){
    const g0=[0,1,2].map(c=>median(rest.map(i=>cl[c][i]))), r0=rest.map(i=>Math.hypot(cl[0][i]-g0[0],cl[1][i]-g0[1],cl[2][i]-g0[2])), t0=Math.max(.04,2.5*1.4826*median(r0));
    let S=rest.filter((i,j)=>r0[j]<t0); if(S.length<8) break;
    let m=null; for(let it=0;it<4;it++){ m=fit(S); const rr=rest.map(i=>dist(i,m)), thr=Math.max(.02,2.5*1.4826*median(S.map(q=>dist(q,m)))), inl=rest.filter((i,j)=>rr[j]<=thr); if(inl.length<8) break; S=inl; }
    const spread=pct(S.map(i=>dist(i,m)),.95);
    if(kc===1&&(S.length<.25*N||spread>.05)) break;
    models.push({m,frac:S.length/N,spread}); const set=new Set(S); rest=rest.filter(i=>!set.has(i));
  }
  if(!models.length){ const g=[0,1,2].map(c=>median(cl[c])); models.push({m:g.map(v=>[v,0,0]),frac:0,spread:1}); }
  /* border colour (rgb) for analyse(): the first model at the centre */
  return {models,rw,spread:models[0].spread,coverage:models.reduce((s,q)=>s+q.frac,0)};
}
const planeAt=(m,x,y)=>[m[0][0]+m[0][1]*x+m[0][2]*y,m[1][0]+m[1][1]*x+m[1][2]*y,m[2][0]+m[2][1]*x+m[2][2]*y];

/* min/max box (chebyshev radius r) on a Uint8 mask; op 1 = dilate, 0 = erode */
function morph(m,w,h,r,dil){
  const n=w*h,t=new Uint8Array(n),o=new Uint8Array(n);
  for(let y=0;y<h;y++){ const row=y*w; for(let x=0;x<w;x++){ let v=dil?0:1; const a=Math.max(0,x-r),b=Math.min(w-1,x+r); for(let q=a;q<=b;q++){ const z=m[row+q]; if(dil){ if(z){ v=1; break; } } else if(!z){ v=0; break; } } t[row+x]=v; } }
  for(let y=0;y<h;y++){ const a=Math.max(0,y-r),b=Math.min(h-1,y+r); for(let x=0;x<w;x++){ let v=dil?0:1; for(let q=a;q<=b;q++){ const z=t[q*w+x]; if(dil){ if(z){ v=1; break; } } else if(!z){ v=0; break; } } o[y*w+x]=v; } }
  return o;
}
/* connected components. mask value `val` is labelled; returns {lab,n,area[]} (labels from 1) */
function label(mask,val,w,h,eight){
  const n=w*h,lab=new Int32Array(n),stack=new Int32Array(n),area=[0]; let cnt=0;
  for(let s=0;s<n;s++){
    if(mask[s]!==val||lab[s]) continue; cnt++; let sp=0,a=0; stack[sp++]=s; lab[s]=cnt;
    while(sp){ const p=stack[--sp]; a++; const x=p%w,y=(p/w)|0;
      if(x>0&&mask[p-1]===val&&!lab[p-1]){ lab[p-1]=cnt; stack[sp++]=p-1; }
      if(x<w-1&&mask[p+1]===val&&!lab[p+1]){ lab[p+1]=cnt; stack[sp++]=p+1; }
      if(y>0&&mask[p-w]===val&&!lab[p-w]){ lab[p-w]=cnt; stack[sp++]=p-w; }
      if(y<h-1&&mask[p+w]===val&&!lab[p+w]){ lab[p+w]=cnt; stack[sp++]=p+w; }
      if(eight){
        if(x>0&&y>0&&mask[p-w-1]===val&&!lab[p-w-1]){ lab[p-w-1]=cnt; stack[sp++]=p-w-1; }
        if(x<w-1&&y>0&&mask[p-w+1]===val&&!lab[p-w+1]){ lab[p-w+1]=cnt; stack[sp++]=p-w+1; }
        if(x>0&&y<h-1&&mask[p+w-1]===val&&!lab[p+w-1]){ lab[p+w-1]=cnt; stack[sp++]=p+w-1; }
        if(x<w-1&&y<h-1&&mask[p+w+1]===val&&!lab[p+w+1]){ lab[p+w+1]=cnt; stack[sp++]=p+w+1; }
      } }
    area.push(a); }
  return {lab,n:cnt,area};
}
/* chamfer 3-4 distance (in px) from each pixel to the nearest pixel whose mask value is `val` */
function chamfer(mask,val,w,h){
  const n=w*h,D=new Float32Array(n),INF=1e9; for(let i=0;i<n;i++) D[i]=mask[i]===val?0:INF;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x; let v=D[i]; if(v===0) continue;
    if(x>0){ const t=D[i-1]+3; if(t<v) v=t; } if(y>0){ const t=D[i-w]+3; if(t<v) v=t; if(x>0){ const u=D[i-w-1]+4; if(u<v) v=u; } if(x<w-1){ const u=D[i-w+1]+4; if(u<v) v=u; } } D[i]=v; }
  for(let y=h-1;y>=0;y--) for(let x=w-1;x>=0;x--){ const i=y*w+x; let v=D[i]; if(v===0) continue;
    if(x<w-1){ const t=D[i+1]+3; if(t<v) v=t; } if(y<h-1){ const t=D[i+w]+3; if(t<v) v=t; if(x<w-1){ const u=D[i+w+1]+4; if(u<v) v=u; } if(x>0){ const u=D[i+w-1]+4; if(u<v) v=u; } } D[i]=v; }
  for(let i=0;i<n;i++) D[i]/=3;
  return D;
}

/* ---------- ground field: planes + a coarse residual grid grown from the smooth border-connected region ---------- */
function groundField(lab,w,h,fp,progress){
  const n=w*h,{L,A,B}=lab,gL=new Float32Array(n),gA=new Float32Array(n),gB=new Float32Array(n),models=fp.models;
  const planeVal=(k,x,y,xn,yn)=>planeAt(models[k].m,xn,yn);
  const fillPlanes=()=>{
    const K=models.length, mid=new Uint8Array(n);
    if(K>1){
      /* two ground colours: each pixel uses the model of the nearest border-connected ground region, so a grey edge pixel
         next to the white half is not mistaken for the cream half */
      const dk=(k,i,xn,yn)=>{ const g=planeAt(models[k].m,xn,yn),a=L[i]-g[0],b=A[i]-g[1],c=B[i]-g[2]; return Math.sqrt(a*a+b*b+c*c); };
      const st=new Int32Array(n); let sp=0;
      const seed=(x,y)=>{ const i=y*w+x; if(mid[i]) return; const xn=w>1?x/(w-1)*2-1:0,yn=h>1?y/(h-1)*2-1:0; let bk=0,bd=1e9; for(let k=0;k<K;k++){ const d=dk(k,i,xn,yn); if(d<bd){ bd=d; bk=k; } } if(bd<.05){ mid[i]=bk+1; st[sp++]=i; } };
      for(let x=0;x<w;x++){ seed(x,0); seed(x,h-1); } for(let y=0;y<h;y++){ seed(0,y); seed(w-1,y); }
      while(sp){ const p=st[--sp],k=mid[p]-1,x=p%w,y=(p/w)|0;
        for(let q=0;q<4;q++){ let X=x,Y=y; if(q===0){ if(x===0) continue; X--; } else if(q===1){ if(x===w-1) continue; X++; } else if(q===2){ if(y===0) continue; Y--; } else { if(y===h-1) continue; Y++; }
          const j=Y*w+X; if(mid[j]) continue; if(dk(k,j,w>1?X/(w-1)*2-1:0,h>1?Y/(h-1)*2-1:0)<.04){ mid[j]=k+1; st[sp++]=j; } } }
      /* grow the assignment to every other pixel (nearest assigned neighbour) */
      const qu=new Int32Array(n); let qh=0,qt=0; for(let i=0;i<n;i++) if(mid[i]) qu[qt++]=i;
      if(qt===0){ for(let i=0;i<n;i++) mid[i]=1; }
      else while(qh<qt){ const p=qu[qh++],k=mid[p],x=p%w,y=(p/w)|0;
        if(x>0&&!mid[p-1]){ mid[p-1]=k; qu[qt++]=p-1; } if(x<w-1&&!mid[p+1]){ mid[p+1]=k; qu[qt++]=p+1; } if(y>0&&!mid[p-w]){ mid[p-w]=k; qu[qt++]=p-w; } if(y<h-1&&!mid[p+w]){ mid[p+w]=k; qu[qt++]=p+w; } }
    }
    for(let y=0;y<h;y++){ const yn=h>1?y/(h-1)*2-1:0; for(let x=0;x<w;x++){ const xn=w>1?x/(w-1)*2-1:0,i=y*w+x,g=planeAt(models[K>1?mid[i]-1:0].m,xn,yn); gL[i]=g[0]; gA[i]=g[1]; gB[i]=g[2]; } }
  };
  fillPlanes();
  if(models.length>1) return {gL,gA,gB,cand:null};
  /* stage 1: smooth, border-connected region (follows soft gradients and uneven light, stops at edges) */
  const pl=models[0].m, cand=new Uint8Array(n), stack=new Int32Array(n); let sp=0;
  const LOOSE=.10, STEP=.025;
  const near=(i)=>{ const a=L[i]-gL[i],b=A[i]-gA[i],c=B[i]-gB[i]; return a*a+b*b+c*c<LOOSE*LOOSE; };
  const push=i=>{ if(!cand[i]&&near(i)){ cand[i]=1; stack[sp++]=i; } };
  for(let x=0;x<w;x++){ push(x); push((h-1)*w+x); } for(let y=0;y<h;y++){ push(y*w); push(y*w+w-1); }
  const stp=(i,j)=>{ const a=L[i]-L[j],b=A[i]-A[j],c=B[i]-B[j]; return a*a+b*b+c*c<STEP*STEP; };
  while(sp){ const p=stack[--sp],x=p%w,y=(p/w)|0;
    if(x>0){ const q=p-1; if(!cand[q]&&near(q)&&stp(p,q)){ cand[q]=1; stack[sp++]=q; } }
    if(x<w-1){ const q=p+1; if(!cand[q]&&near(q)&&stp(p,q)){ cand[q]=1; stack[sp++]=q; } }
    if(y>0){ const q=p-w; if(!cand[q]&&near(q)&&stp(p,q)){ cand[q]=1; stack[sp++]=q; } }
    if(y<h-1){ const q=p+w; if(!cand[q]&&near(q)&&stp(p,q)){ cand[q]=1; stack[sp++]=q; } } }
  const core=morph(cand,w,h,2,false);
  const cs=Math.max(6,Math.ceil(Math.max(w,h)/110)),gw=Math.ceil(w/cs),gh=Math.ceil(h/cs),sum=new Float64Array(gw*gh*3),cnt=new Float64Array(gw*gh);
  for(let y=0;y<h;y++){ const row=y*w,gy=((y/cs)|0)*gw; for(let x=0;x<w;x++){ const i=row+x; if(!core[i]) continue; const c=gy+((x/cs)|0); cnt[c]++; sum[c*3]+=L[i]-gL[i]; sum[c*3+1]+=A[i]-gA[i]; sum[c*3+2]+=B[i]-gB[i]; } }
  const valid=new Uint8Array(gw*gh),res=new Float32Array(gw*gh*3); let nv=0;
  for(let c=0;c<gw*gh;c++) if(cnt[c]>=Math.max(4,cs*cs*.06)){ valid[c]=1; nv++; res[c*3]=sum[c*3]/cnt[c]; res[c*3+1]=sum[c*3+1]/cnt[c]; res[c*3+2]=sum[c*3+2]/cnt[c]; }
  if(nv===0) return {gL,gA,gB,cand:core};
  /* diffuse the residual into empty cells */
  for(let it=0;it<gw+gh&&nv<gw*gh;it++){ const add=[]; for(let gy=0;gy<gh;gy++) for(let gx=0;gx<gw;gx++){ const c=gy*gw+gx; if(valid[c]) continue; let a=0,b=0,d=0,k=0;
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const X=gx+dx,Y=gy+dy; if(X<0||Y<0||X>=gw||Y>=gh) continue; const q=Y*gw+X; if(valid[q]){ a+=res[q*3]; b+=res[q*3+1]; d+=res[q*3+2]; k++; } }
      if(k) add.push(c,a/k,b/k,d/k); }
    for(let j=0;j<add.length;j+=4){ const c=add[j]; valid[c]=1; nv++; res[c*3]=add[j+1]; res[c*3+1]=add[j+2]; res[c*3+2]=add[j+3]; } }
  /* a light smooth of the residual grid */
  const sm=new Float32Array(res.length); for(let gy=0;gy<gh;gy++) for(let gx=0;gx<gw;gx++){ for(let ch=0;ch<3;ch++){ let a=0,k=0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const X=gx+dx,Y=gy+dy; if(X<0||Y<0||X>=gw||Y>=gh) continue; a+=res[(Y*gw+X)*3+ch]; k++; } sm[(gy*gw+gx)*3+ch]=a/k; } }
  for(let y=0;y<h;y++){ const fy=Math.min(gh-1,Math.max(0,y/cs-.5)),y0=Math.floor(fy),y1=Math.min(gh-1,y0+1),ty=fy-y0;
    for(let x=0;x<w;x++){ const fx=Math.min(gw-1,Math.max(0,x/cs-.5)),x0=Math.floor(fx),x1=Math.min(gw-1,x0+1),tx=fx-x0,i=y*w+x;
      const a=(y0*gw+x0)*3,b=(y0*gw+x1)*3,c=(y1*gw+x0)*3,d=(y1*gw+x1)*3,w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
      gL[i]+=sm[a]*w00+sm[b]*w10+sm[c]*w01+sm[d]*w11; gA[i]+=sm[a+1]*w00+sm[b+1]*w10+sm[c+1]*w01+sm[d+1]*w11; gB[i]+=sm[a+2]*w00+sm[b+2]*w10+sm[c+2]*w01+sm[d+2]*w11; } }
  return {gL,gA,gB,cand:core};
}

/* ---------- picked ground: up to 3 colours replace the border estimate (distance to the nearest pick, flat colour) ---------- */
function pickedPicks(g){
  if(!Array.isArray(g)||!g.length) return null;
  const list=(typeof g[0]==='number'?[g]:g).filter(c=>Array.isArray(c)&&c.length>=3&&c.slice(0,3).every(v=>isFinite(v))).slice(0,3);
  if(!list.length) return null;
  return list.map(c=>{ const l=toLab(Uint8ClampedArray.of(c[0],c[1],c[2],255),1); return [l.L[0],l.A[0],l.B[0]]; });
}
function pickedField(lab,n,picks){
  const {L,A,B}=lab,gL=new Float32Array(n),gA=new Float32Array(n),gB=new Float32Array(n),cand=new Uint8Array(n);
  for(let i=0;i<n;i++){ let bk=0,bd=1e9; for(let k=0;k<picks.length;k++){ const p=picks[k],a=L[i]-p[0],b=A[i]-p[1],c=B[i]-p[2],e=a*a+b*b+c*c; if(e<bd){ bd=e; bk=k; } }
    const p=picks[bk]; gL[i]=p[0]; gA[i]=p[1]; gB[i]=p[2]; if(bd<.03*.03) cand[i]=1; }
  return {gL,gA,gB,cand};
}

/* ---------- analyse ---------- */
function analyse(bmp){
  const ow=bmp.width,oh=bmp.height, {data,W,H}=decode(bmp,256,false), n=W*H;
  let tr=0; for(let i=3;i<data.length;i+=4) if(data[i]<250) tr++;
  if(tr/n>.003) return {hasAlpha:true,flat:false,bg:null,suggest:'keep',w:ow,h:oh};
  const lab=toLab(data,n), fp=fitPlanes(lab,W,H), m=fp.models[0].m, c=planeAt(m,0,0), rgb=[0,0,0]; labToRgb(c[0],c[1],c[2],rgb);
  /* a logo has a handful of ink colours; a photo of something on a plain wall spreads over many */
  const bins=new Int32Array(4096); let tot=0;
  for(let y=0;y<H;y++){ const yn=H>1?y/(H-1)*2-1:0; for(let x=0;x<W;x++){ const xn=W>1?x/(W-1)*2-1:0,i=y*W+x; let bd=1e9; for(const mo of fp.models){ const g=planeAt(mo.m,xn,yn),e=Math.hypot(lab.L[i]-g[0],lab.A[i]-g[1],lab.B[i]-g[2]); if(e<bd) bd=e; }
    if(bd>.1){ const j=i*4; bins[(data[j]>>4)<<8|(data[j+1]>>4)<<4|(data[j+2]>>4)]++; tot++; } } }
  const top=Array.from(bins).sort((a,b)=>b-a).slice(0,6).reduce((a,v)=>a+v,0), conc=tot>.002*n?top/tot:1;
  const flat=fp.coverage>=.6&&((fp.spread<=.07&&conc>=.5)||fp.spread<=.01);
  return {conc:+conc.toFixed(2),spread:+fp.spread.toFixed(3),hasAlpha:false,flat,bg:flat||fp.coverage>=.5?rgb.map(v=>Math.round(v*255)):null,suggest:flat?'logo':'photo',w:ow,h:oh};
}

/* a pixel that is the ground darkened evenly in R, G and B is black at alpha 1-s (soft shadows stay translucent) */
function shade(data,j,l,a,b,bg){
  labToRgb(l,a,b,bg); const sr=data[j]/255/Math.max(bg[0],.02),sg=data[j+1]/255/Math.max(bg[1],.02),sb=data[j+2]/255/Math.max(bg[2],.02),mx=Math.max(sr,sg,sb),mn=Math.min(sr,sg,sb);
  if(mx-mn>.07) return -1; const s=(sr+sg+sb)/3; return s>1?0:s<.3?-1:1-s;
}
/* 3.20.0 keep the inside: a part of a border-connected ground area that is reached only through a gap narrower than about 2r px
   and is wide behind it (the inside of a shape whose outline has a small gap: JPEG, a thin or broken line) is INSIDE, not outside.
   Returns {lab,n,area}: lab[i] = 1..n for such pixels. Narrow channels (the space between two letters) stay outside. */
function behindGap(X,gr,touch,w,h,r,minArea,seeded){
  const n=w*h,G=new Uint8Array(n),out={lab:new Int32Array(n),n:0,area:[0]}; let any=0;
  for(let i=0;i<n;i++){ const g=gr.lab[i]; if(g&&touch[g]&&!X[i]){ G[i]=1; any=1; } }
  if(!any) return out;
  /* the ground shrunk by r: a gap narrower than 2r+1 px closes, and the wide parts fall apart */
  const E=morph(G,w,h,r,false), EL=label(E,1,w,h,false), edge=new Uint8Array(EL.n+1);
  for(let x=0;x<w;x++){ edge[EL.lab[x]]=1; edge[EL.lab[(h-1)*w+x]]=1; } for(let y=0;y<h;y++){ edge[EL.lab[y*w]]=1; edge[EL.lab[y*w+w-1]]=1; }
  /* a ground area the person tapped with Pick the background is outside, even inside a frame (3.22.0: 3.20.0 kept it) */
  if(seeded) for(let i=0;i<n;i++){ const k=EL.lab[i]; if(k&&seeded[gr.lab[i]]) edge[k]=1; }
  let inner=0; for(let k=1;k<=EL.n;k++) if(!edge[k]) inner++;
  if(!inner) return out;
  /* every ground pixel joins the wide part nearest to it along the ground (a step never jumps a thin line),
     so a gap is cut across its middle, not in steps at its mouth */
  const own=new Int32Array(n), q=new Int32Array(n); let qh=0,qt=0;
  for(let i=0;i<n;i++) if(EL.lab[i]){ own[i]=EL.lab[i]; q[qt++]=i; }
  while(qh<qt){ const p=q[qh++],k=own[p],x=p%w,y=(p/w)|0;
    if(x>0&&G[p-1]&&!own[p-1]){ own[p-1]=k; q[qt++]=p-1; } if(x<w-1&&G[p+1]&&!own[p+1]){ own[p+1]=k; q[qt++]=p+1; }
    if(y>0&&G[p-w]&&!own[p-w]){ own[p-w]=k; q[qt++]=p-w; } if(y<h-1&&G[p+w]&&!own[p+w]){ own[p+w]=k; q[qt++]=p+w; } }
  /* the parts that never reach the picture's edge, wide and big enough, are inside */
  const wide=new Int32Array(EL.n+1), area=new Int32Array(EL.n+1);
  for(let i=0;i<n;i++){ const k=own[i]; if(k&&!edge[k]){ area[k]++; if(E[i]) wide[k]++; } }
  const map=new Int32Array(EL.n+1); for(let k=1;k<=EL.n;k++) if(!edge[k]&&wide[k]>=Math.max(4,r*r)&&area[k]>=minArea){ map[k]=++out.n; out.area.push(area[k]); }
  if(out.n) for(let i=0;i<n;i++){ const k=own[i]; if(k&&map[k]) out.lab[i]=map[k]; }
  return out;
}
/* ---------- logo mode ---------- */
function logo(bmp,o,id){ const T0=performance.now(),tm=[],lap=n=>tm.push(n+':'+Math.round(performance.now()-T0));
  /* holes: true = clear enclosed areas with thin walls (letter holes; the old default), false = keep every inside area, 'all' = clear every one */
  const t=Math.max(0,Math.min(100,o.tolerance==null?50:o.tolerance))/100, holes=o.holes!==false, all=o.holes==='all';
  const {data,W,H}=decode(bmp,o.maxSide||2048,true), n=W*H; post(id,{progress:'Finding the ground…'});
  lap('decode'); const lab=toLab(data,n),{L,A,B}=lab; lap('lab'); const picks=pickedPicks(o.ground), gf=picks?pickedField(lab,n,picks):groundField(lab,W,H,fitPlanes(lab,W,H)), {gL,gA,gB}=gf; lap('ground');
  /* distance to the local ground */
  const d=new Float32Array(n); for(let i=0;i<n;i++){ const a=L[i]-gL[i],b=A[i]-gA[i],c=B[i]-gB[i]; d[i]=Math.sqrt(a*a+b*b+c*c); }
  lap('d');
  /* noise floor from the smooth ground region (or the border samples) */
  const hist=new Int32Array(1001); let hn=0; const srcMask=gf.cand;
  for(let i=0;i<n;i+=(n>400000?3:1)){ if(srcMask?!srcMask[i]:false) continue; const b=Math.min(1000,(d[i]*2000)|0); hist[b]++; hn++; }
  let noise=.01; if(hn>50){ let acc=0; for(let b=0;b<=1000;b++){ acc+=hist[b]; if(acc>=.97*hn){ noise=b/2000; break; } } }
  const lo=Math.min(.22,Math.max(.012,1.2*noise)+.05*t), kmin=.03+.15*t*t;
  /* ink mask, specks, ground regions */
  let X=new Uint8Array(n); for(let i=0;i<n;i++) X[i]=d[i]>=lo?1:0;
  post(id,{progress:'Tracing the outline…'});
  lap('X');const ink=label(X,1,W,H,true), peak=new Float32Array(ink.n+1);
  for(let i=0;i<n;i++){ const k=ink.lab[i]; if(k&&d[i]>peak[k]) peak[k]=d[i]; }
  const minA=Math.max(4,Math.round(5e-6*n)), dustPeak=Math.max(2.4*lo,.1), speck=new Uint8Array(ink.n+1);
  for(let k=1;k<=ink.n;k++) if(ink.area[k]<minA||(peak[k]<dustPeak&&ink.area[k]<minA*10)) speck[k]=1;
  for(let i=0;i<n;i++){ const k=ink.lab[i]; if(k&&speck[k]) X[i]=0; }
  lap('speck');const gr=label(X,0,W,H,false), touch=new Uint8Array(gr.n+1);
  for(let x=0;x<W;x++){ touch[gr.lab[x]]=1; touch[gr.lab[(H-1)*W+x]]=1; } for(let y=0;y<H;y++){ touch[gr.lab[y*W]]=1; touch[gr.lab[y*W+W-1]]=1; }
  /* tapped points (fractions 0..1) mark their ground region as ground, even when enclosed (the inside of an O) */
  const seeded=new Uint8Array(gr.n+1);
  if(picks&&Array.isArray(o.seeds)) for(const sd of o.seeds.slice(0,8)){ if(!Array.isArray(sd)) continue; const sx=Math.min(W-1,Math.max(0,Math.round(sd[0]*(W-1)))),sy=Math.min(H-1,Math.max(0,Math.round(sd[1]*(H-1)))); let hit=0;
    for(let r=0;r<=3&&!hit;r++) for(let dy=-r;dy<=r&&!hit;dy++) for(let dx=-r;dx<=r;dx++){ const x=sx+dx,y=sy+dy; if(x<0||y<0||x>=W||y>=H) continue; const k=gr.lab[y*W+x]; if(k){ hit=k; break; } }
    if(hit){ touch[hit]=1; seeded[hit]=1; } }
  const pin=Math.max(3,Math.min(9,Math.round(2e-6*n))); let pins=0;
  for(let i=0;i<n;i++){ const k=gr.lab[i]; if(k&&!touch[k]&&gr.area[k]<=pin){ X[i]=1; pins++; } }
  /* 3.20.0 keep the inside (holes:false): an inside area whose outline has a small gap is not flooded through the gap */
  const inner=holes&&!all?{lab:new Int32Array(0),n:0,area:[0]}:behindGap(X,gr,touch,W,H,Math.max(1,Math.round(.002*Math.max(W,H))),Math.max(64,Math.round(5e-4*n)),seeded);
  const inn=i=>inner.n?inner.lab[i]:0;
  lap('gap');
  /* holes: an enclosed ground-coloured region is a counter (cleared) when the ink around it is not much
     thicker than the hole is wide: thick ink around a small hole (white text on a badge) is design and is kept */
  const clear=new Uint8Array(gr.n+1);
  if(all) for(let g=1;g<=gr.n;g++) if(!touch[g]&&gr.area[g]>pin) clear[g]=1;
  let cand=0; if(holes&&!all) for(let g=1;g<=gr.n;g++) if(!touch[g]&&gr.area[g]>pin){ cand=1; break; }
  if(cand){
    const dtI=chamfer(X,0,W,H),T=new Float32Array(gr.n+1),Tm=new Float32Array(ink.n+1);
    for(let i=0;i<n;i++){ const k=ink.lab[i]; if(k&&X[i]&&dtI[i]>Tm[k]) Tm[k]=dtI[i]; }
    const par=new Float32Array(gr.n+1);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x,g=gr.lab[i]; if(!g||touch[g]||X[i]) continue;
      let q;  if(x>0&&(q=ink.lab[i-1])&&X[i-1]&&Tm[q]>par[g]) par[g]=Tm[q]; if(x<W-1&&(q=ink.lab[i+1])&&X[i+1]&&Tm[q]>par[g]) par[g]=Tm[q];
      if(y>0&&(q=ink.lab[i-W])&&X[i-W]&&Tm[q]>par[g]) par[g]=Tm[q]; if(y<H-1&&(q=ink.lab[i+W])&&X[i+W]&&Tm[q]>par[g]) par[g]=Tm[q]; }
    const dtB=chamfer(X,1,W,H);
    for(let i=0;i<n;i++){ const g=gr.lab[i]; if(g&&!touch[g]&&!X[i]&&dtB[i]>T[g]) T[g]=dtB[i]; }
    const K=4.5, thin=.0035*Math.max(W,H); for(let g=1;g<=gr.n;g++) if(!touch[g]&&gr.area[g]>pin&&(T[g]*K>=par[g]||T[g]<=thin)) clear[g]=1;
  }
  lap('holes');
  /* spots (3.20.0): taps on the picture, [{at:[fx,fy],clear}]: the inside area under each one is cleared (clear:true) or kept;
     the last tap on an area wins. spotHit[k] = 1 when tap k landed on an inside area (0 = on the picture itself or the outside). */
  const spotHit=[], innerClear=new Int8Array(inner.n+1); if(all) innerClear.fill(1);
  if(Array.isArray(o.spots)) for(const sp of o.spots.slice(-24)){ let hit=0;
    if(sp&&Array.isArray(sp.at)){ const sx=Math.min(W-1,Math.max(0,Math.round(sp.at[0]*(W-1)))),sy=Math.min(H-1,Math.max(0,Math.round(sp.at[1]*(H-1))));
      for(let r=0;r<=3&&!hit;r++) for(let dy=-r;dy<=r&&!hit;dy++) for(let dx=-r;dx<=r;dx++){ const x=sx+dx,y=sy+dy; if(x<0||y<0||x>=W||y>=H) continue; const i=y*W+x; if(X[i]) continue;
        const k=inn(i); if(k){ innerClear[k]=sp.clear?1:0; hit=1; break; }
        const g=gr.lab[i]; if(g&&!touch[g]){ clear[g]=sp.clear?1:0; hit=1; break; } } }
    spotHit.push(hit); }
  /* ground set = outside + cleared inside areas */
  const gs=new Uint8Array(n); for(let i=0;i<n;i++){ if(X[i]) continue; const k=inn(i); if(k){ if(innerClear[k]) gs[i]=1; continue; } const g=gr.lab[i]; if(g&&(touch[g]||clear[g])) gs[i]=1; }
  const band=morph(gs,W,H,2,true); lap('band');
  /* 3.20.0 soft zone: only pixels reached from the removed ground by SMOOTH steps (a soft shadow, a faint glow, a fading rim)
     may turn see-through. A hard edge stops it, so light or grey parts of the picture itself stay solid and untouched. */
  const bg=[0,0,0], soft=new Uint8Array(n), sa=new Float32Array(n), keepShadow=o.shadow!==false, LONG=Math.max(W,H); let shadowReal=0;
  const RS=Math.max(8,Math.round(.04*LONG)), RF=2, slope=.025, G0=Math.max(6,Math.round(.006*LONG)), gmin=Math.max(.003,.6*noise), tau=.05;
  /* Dg = px to the removed ground; s1 = d blurred 3x3 (its slope tells a soft gradient from a flat plateau) */
  const Dg=chamfer(gs,1,W,H), s1=new Float32Array(n), tb=new Float32Array(n); box(d,s1,tb,W,H,1);
  const grad=i=>{ const x=i%W,y=(i/W)|0; if(x<2||y<2||x>W-3||y>H-3) return 0; const gx=(s1[i+2]-s1[i-2])/4,gy=(s1[i+2*W]-s1[i-2*W])/4; return Math.sqrt(gx*gx+gy*gy); };
  { const q=new Int32Array(n), dist=new Uint16Array(n); let qh=0,qt=0;
    /* faint pixels (JPEG ringing, the last of a glow) right next to the removed ground join; a stronger one only as a SHADOW:
       the ground darkened evenly and visibly, darkening gradually away from the ground (never a jump: an object's edge), and
       not a flat plateau right next to the ground (an object's light part). Everything else inside the outline is untouched. */
    const tryIn=(p,j,dp)=>{ if(soft[j]||!X[j]||gs[j]) return; const yy=(j/W)|0, xx=j-yy*W; if(xx<1||yy<1||xx>W-2||yy>H-2) return;
      const s=shade(data,j*4,gL[j],gA[j],gB[j],bg);
      if(!(d[j]<kmin&&dp<RF)){
        if(s<.03||dp>=RS) return;
        if(d[j]>lo+slope*Math.max(0,Dg[j]-1)+2*noise) return;
        if(Dg[j]<G0&&grad(j)<gmin) return;
        if(Math.abs(d[j]-d[p])>tau) return; }
      soft[j]=1; sa[j]=s; dist[j]=dp+1; q[qt++]=j; };
    for(let p=0;p<n;p++){ if(!gs[p]) continue; const x=p%W,y=(p/W)|0; if(x>0) tryIn(p,p-1,0); if(x<W-1) tryIn(p,p+1,0); if(y>0) tryIn(p,p-W,0); if(y<H-1) tryIn(p,p+W,0); }
    while(qh<qt){ const p=q[qh++],dp=dist[p]; const x=p%W,y=(p/W)|0; if(x>0) tryIn(p,p-1,dp); if(x<W-1) tryIn(p,p+1,dp); if(y>0) tryIn(p,p-W,dp); if(y<H-1) tryIn(p,p+W,dp); }
    /* 3.29.0: a shadow worth a switch reaches past the faint edge ring (RF px); a big flat logo's smooth edge alone is not one */
    for(let i=0;i<n;i++) if(soft[i]&&dist[i]>RF) shadowReal++; }
  lap('soft');
  /* strongest-ink neighbour (5x5) for the foreground colour reference */
  post(id,{progress:'Cleaning the edges…'});
  const hi=new Int32Array(n); for(let y=0;y<H;y++){ const row=y*W; for(let x=0;x<W;x++){ let bi=row+x,bd=d[bi]; const a=Math.max(0,x-2),b=Math.min(W-1,x+2); for(let q=a;q<=b;q++){ const j=row+q; if(d[j]>bd){ bd=d[j]; bi=j; } } hi[row+x]=bi; } }
  lap('hi');const out=new Uint8ClampedArray(n*4), kRGB=1.73*kmin, dbg=o.debug?new Uint8Array(n):null, cleanE=o.clean!==false; let shadowN=0;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i=y*W+x,j=i*4; let al=1,r=data[j],g=data[j+1],b=data[j+2];
    if(gs[i]) al=0;
    else if(!X[i]) al=1;
    else if(soft[i]&&sa[i]>=0){ shadowN++; al=!keepShadow||sa[i]<.03?0:sa[i]; r=g=b=0; }
    else if(band[i]){
      let bi=hi[i],bd=d[bi]; const y0=Math.max(0,y-2),y1=Math.min(H-1,y+2); for(let q=y0;q<=y1;q++){ const c=hi[q*W+x]; if(d[c]>bd){ bd=d[c]; bi=c; } }
      labToRgb(gL[i],gA[i],gB[i],bg);
      /* 3.22.0 clean edges: the ground's own colour right beside this pixel (removed-ground pixels within 3 px), not the smooth
         estimate, so paper grain or a JPEG shade next to the edge does not leave light specks along it */
      if(cleanE){ let sr=0,sg=0,sb=0,sn=0; const xa=Math.max(0,x-3),xb=Math.min(W-1,x+3),ya=Math.max(0,y-3),yb=Math.min(H-1,y+3);
        for(let yy=ya;yy<=yb;yy++) for(let xx=xa;xx<=xb;xx++){ const q=yy*W+xx; if(gs[q]){ sr+=data[q*4]; sg+=data[q*4+1]; sb+=data[q*4+2]; sn++; } }
        if(sn>=4){ bg[0]=sr/sn/255; bg[1]=sg/sn/255; bg[2]=sb/sn/255; } }
      const fr=data[bi*4]/255,fg=data[bi*4+1]/255,fb=data[bi*4+2]/255,ux=fr-bg[0],uy=fg-bg[1],uz=fb-bg[2];
      const cr=r/255,cg=g/255,cb=b/255,vx=cr-bg[0],vy=cg-bg[1],vz=cb-bg[2],uu=ux*ux+uy*uy+uz*uz,den=Math.max(uu,kRGB*kRGB);
      let p=(vx*ux+vy*uy+vz*uz)/den; p=p<0?0:p>1?1:p;
      /* a pixel that is not a mix of ground and that ink (two inks meeting) is solid */
      const px=vx-p*ux,py=vy-p*uy,pz=vz-p*uz,rho=Math.sqrt(px*px+py*py+pz*pz);
      /* 3.22.0: ...but a pixel that is nearly the ground's own colour (paper grain a little lighter than the paper) is ground, not ink */
      const s=smooth(.07,.22,rho)*(cleanE?smooth(.12,.3,Math.sqrt((vx*vx+vy*vy+vz*vz)/Math.max(uu,1e-6))):1); al=1-(1-p)*(1-s);
      if(al<.03) al=0;
      else if(al<1){ const k=1/al; r=((cr-(1-al)*bg[0])*k)*255; g=((cg-(1-al)*bg[1])*k)*255; b=((cb-(1-al)*bg[2])*k)*255; if(al<.12){ const m=smooth(.03,.12,al); r=fr*255*(1-m)+r*m; g=fg*255*(1-m)+g*m; b=fb*255*(1-m)+b*m; } }
    } else if(soft[i]&&d[i]<kmin) al=Math.max(d[i]/kmin,.35);
    out[j]=r; out[j+1]=g; out[j+2]=b; out[j+3]=al*255+.5;
    if(dbg) dbg[i]=gs[i]?0:!X[i]?1:soft[i]&&sa[i]>=0?2:band[i]?3:soft[i]&&d[i]<kmin?4:5;
  }
  lap('alpha');
  let insideN=0,clearedN=0; for(let g=1;g<=gr.n;g++) if(!touch[g]&&gr.area[g]>pin){ if(clear[g]) clearedN++; else insideN++; }
  for(let k=1;k<=inner.n;k++){ if(innerClear[k]) clearedN++; else insideN++; }
  return {w:W,h:H,buf:out.buffer,info:{tm:tm.join(' '),lo,kmin,noise,holes:gr.n,inside:insideN,cleared:clearedN,gaps:inner.n,spots:spotHit,shadow:shadowReal,pins,...(dbg?{dbg:Array.from(dbg),dd:Array.from(d,v=>Math.round(v*1000))}:{})}};
}

/* ---------- photo mode ---------- */
let sess=null,loading=null;
async function loadModel(id){
  if(sess) return sess;
  if(!loading) loading=(async()=>{
    importScripts(BASE+'ort.wasm.min.js'); ort.env.wasm.wasmPaths=BASE; ort.env.wasm.numThreads=1; ort.env.wasm.proxy=false; ort.env.wasm.simd=true;
    post(id,{progress:'Loading the model…'});
    const buf=await (await fetch(BASE+'u2netp.onnx')).arrayBuffer();
    sess=await ort.InferenceSession.create(buf,{executionProviders:['wasm'],graphOptimizationLevel:'all'}); return sess; })();
  return loading;
}
function box(src,dst,tmp,w,h,r){
  for(let y=0;y<h;y++){ const row=y*w; let s=0; for(let x=0;x<=Math.min(r,w-1);x++) s+=src[row+x];
    for(let x=0;x<w;x++){ const x0=x-r,x1=x+r,lo=x0<0?0:x0,hi=x1>=w?w-1:x1; tmp[row+x]=s/(hi-lo+1); if(x1+1<w) s+=src[row+x1+1]; if(x0>=0) s-=src[row+x0]; } }
  const col=new Float64Array(w); for(let y=0;y<=Math.min(r,h-1);y++) for(let x=0;x<w;x++) col[x]+=tmp[y*w+x];
  for(let y=0;y<h;y++){ const y0=y-r,y1=y+r,cnt=(y1>=h?h-1:y1)-(y0<0?0:y0)+1,row=y*w; for(let x=0;x<w;x++) dst[row+x]=col[x]/cnt;
    if(y1+1<h){ const q=(y1+1)*w; for(let x=0;x<w;x++) col[x]+=tmp[q+x]; } if(y0>=0){ const q=y0*w; for(let x=0;x<w;x++) col[x]-=tmp[q+x]; } }
}
/* gray guided filter (He et al.) */
function guided(I,P,w,h,r,eps){
  const n=w*h,t=new Float32Array(n),mI=new Float32Array(n),mP=new Float32Array(n),a=new Float32Array(n),b=new Float32Array(n),q=new Float32Array(n);
  box(I,mI,t,w,h,r); box(P,mP,t,w,h,r);
  for(let i=0;i<n;i++) q[i]=I[i]*I[i]; box(q,a,t,w,h,r); /* a = mean(I*I) */
  for(let i=0;i<n;i++) q[i]=I[i]*P[i]; box(q,b,t,w,h,r); /* b = mean(I*P) */
  for(let i=0;i<n;i++){ const v=a[i]-mI[i]*mI[i],c=b[i]-mI[i]*mP[i],A=c/(v+eps); a[i]=A; b[i]=mP[i]-A*mI[i]; }
  box(a,mI,t,w,h,r); box(b,mP,t,w,h,r);
  const o=new Float32Array(n); for(let i=0;i<n;i++){ const v=mI[i]*I[i]+mP[i]; o[i]=v<0?0:v>1?1:v; } return o;
}
function gray(data,n){ const g=new Float32Array(n); for(let i=0,j=0;i<n;i++,j+=4) g[i]=(.299*data[j]+.587*data[j+1]+.114*data[j+2])/255; return g; }
/* 3.22.0 Strength in Photo mode: the edge moves in (d > 0 px: more is taken away) or out (d < 0). A signed distance to the outline
   (sub-pixel from the soft alpha next to it) is cut again d px further in, about 1 px soft. d = 0 changes nothing. */
function shiftEdge(fa,w,h,d){
  if(!d) return; const n=w*h, ins=new Uint8Array(n); for(let i=0;i<n;i++) ins[i]=fa[i]>=.5?1:0;
  const Do=chamfer(ins,0,w,h), Di=chamfer(ins,1,w,h);
  for(let i=0;i<n;i++){ let sd=ins[i]?Do[i]-.5:.5-Di[i]; if(sd>-1&&sd<1) sd=fa[i]-.5; const v=(sd-d)/1.2+.5; fa[i]=v<0?0:v>1?1:v; }
}
/* 3.22.0 clean rim: an opaque line in the colour of the ground right beside it (a light line around a can) turns see-through.
   F and B = the subject's and the ground's own colours near each edge pixel (box means weighted by alpha, as the blur-fusion below);
   an edge pixel's alpha becomes where its colour sits between them, and may only go down. Only within ~2 px of the removed ground
   and only where F and B clearly differ, so the picture's own light parts further in are never touched. Returns how many changed. */
function cleanRim(data,fa,W,H,R,t,w1,w0,bw1,bw0,src,fb,bb){
  const n=W*H, RB=Math.max(2.5,Math.max(W,H)/600), out=new Uint8Array(n); let no=0;
  for(let i=0;i<n;i++) if(fa[i]<.04){ out[i]=1; no++; } if(!no||no===n) return 0;
  const D=chamfer(out,1,W,H), num=new Float32Array(n), den=new Float32Array(n);
  for(let ch=0;ch<3;ch++){
    for(let i=0;i<n;i++) src[i]=data[i*4+ch]/255*w1[i]; box(src,fb,t,W,H,R);
    for(let i=0;i<n;i++) src[i]=data[i*4+ch]/255*w0[i]; box(src,bb,t,W,H,R);
    for(let i=0;i<n;i++){ if(out[i]||(D[i]>RB&&fa[i]>=.97)||bw1[i]<1e-4||bw0[i]<1e-4) continue; const F0=fb[i]/bw1[i], B0=bb[i]/bw0[i], C=data[i*4+ch]/255; num[i]+=(C-B0)*(F0-B0); den[i]+=(F0-B0)*(F0-B0); } }
  let k=0; for(let i=0;i<n;i++){ if(out[i]||(D[i]>RB&&fa[i]>=.97)||den[i]<CLEAN_DEN) continue; let a=num[i]/den[i]*1.1; a=a<0?0:a; if(a<fa[i]-.02){ fa[i]=a; k++; } }
  return k;
}
let CLEAN_DEN=.02;
/* BSR Part 7 hair / busy-ground matte: the model marks loose hair (and a busy ground seen through it) as solid. Near the outline, the
   ground behind the subject (B, filled in from the sure ground) and the subject's own colour (F, filled in from its solid middle) are
   estimated as smooth fields; a pixel whose colour sits on the ground's side of the F-B line is ground showing through. Only such pixels
   joined to the outside by other ground-looking pixels change (a flood from the outside), so a light label inside a can is never touched.
   Their alpha (and their neighbours', for the soft edges of strands) becomes where the colour sits between B and F. Returns a mask of
   what it reached (photoFinish treats it as outside, so "keep the inside" does not fill the gaps between strands again). */
function pushPull(V,Wt,w,h){ /* V: w*h*3 sums of colour*weight, Wt: weights -> filled colours (w*h*3) */
  const lv=[{V,Wt,w,h}]; while(lv[lv.length-1].w>1||lv[lv.length-1].h>1){ const a=lv[lv.length-1], nw=Math.max(1,(a.w+1)>>1), nh=Math.max(1,(a.h+1)>>1), nV=new Float32Array(nw*nh*3), nW=new Float32Array(nw*nh);
    for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++){ const i=y*a.w+x, j=(y>>1)*nw+(x>>1); nW[j]+=a.Wt[i]; nV[j*3]+=a.V[i*3]; nV[j*3+1]+=a.V[i*3+1]; nV[j*3+2]+=a.V[i*3+2]; }
    lv.push({V:nV,Wt:nW,w:nw,h:nh}); }
  let up=null; for(let l=lv.length-1;l>=0;l--){ const a=lv[l], o=new Float32Array(a.w*a.h*3);
    for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++){ const i=y*a.w+x, c=Math.min(1,a.Wt[i]); let p0=0,p1=0,p2=0;
      if(up){ const b=lv[l+1], fx=Math.min(b.w-1,Math.max(0,(x+.5)/2-.5)), fy=Math.min(b.h-1,Math.max(0,(y+.5)/2-.5)), x0=fx|0, y0=fy|0, x1=Math.min(b.w-1,x0+1), y1=Math.min(b.h-1,y0+1), tx=fx-x0, ty=fy-y0;
        for(let k=0;k<3;k++){ const v=(up[(y0*b.w+x0)*3+k]*(1-tx)+up[(y0*b.w+x1)*3+k]*tx)*(1-ty)+(up[(y1*b.w+x0)*3+k]*(1-tx)+up[(y1*b.w+x1)*3+k]*tx)*ty; if(k===0) p0=v; else if(k===1) p1=v; else p2=v; } }
      const wt=a.Wt[i]>1e-6?a.Wt[i]:1; o[i*3]=c*(a.V[i*3]/wt)+(1-c)*p0; o[i*3+1]=c*(a.V[i*3+1]/wt)+(1-c)*p1; o[i*3+2]=c*(a.V[i*3+2]/wt)+(1-c)*p2; }
    up=o; }
  return up; }
function hairMatte(data,fa,W,H){
  const n=W*H, L=Math.max(W,H), DM=Math.max(6,Math.round(L*.09)), ins=new Uint8Array(n); for(let i=0;i<n;i++) ins[i]=fa[i]>=.5?1:0;
  const Dout=chamfer(ins,0,W,H);   /* distance (inside) to the outside */
  const s=Math.min(1,256/L), sw=Math.max(1,Math.round(W*s)), sh=Math.max(1,Math.round(H*s)), sn=sw*sh, BV=new Float32Array(sn*3), BW=new Float32Array(sn), FV=new Float32Array(sn*3), FW=new Float32Array(sn);
  for(let y=0;y<H;y++){ const sy=Math.min(sh-1,(y*s)|0); for(let x=0;x<W;x++){ const i=y*W+x, j=sy*sw+Math.min(sw-1,(x*s)|0), r=data[i*4]/255, g=data[i*4+1]/255, b=data[i*4+2]/255;
    if(fa[i]<.03){ BW[j]++; BV[j*3]+=r; BV[j*3+1]+=g; BV[j*3+2]+=b; } else if(fa[i]>.97&&Dout[i]>DM){ FW[j]++; FV[j*3]+=r; FV[j*3+1]+=g; FV[j*3+2]+=b; } } }
  let fs=0,bs=0; for(let j=0;j<sn;j++){ fs+=FW[j]; bs+=BW[j]; } if(fs<16||bs<16) return null;
  for(let j=0;j<sn;j++){ const k=1/(s*s); BW[j]/=k*.25; FW[j]/=k*.25; BV[j*3]/=k*.25; BV[j*3+1]/=k*.25; BV[j*3+2]/=k*.25; FV[j*3]/=k*.25; FV[j*3+1]/=k*.25; FV[j*3+2]/=k*.25; }   /* a quarter-full cell counts as sure */
  const Bf=pushPull(BV,BW,sw,sh);
  const at=(f,x,y,k)=>{ const fx=Math.min(sw-1,Math.max(0,(x+.5)*s-.5)), fy=Math.min(sh-1,Math.max(0,(y+.5)*s-.5)), x0=fx|0, y0=fy|0, x1=Math.min(sw-1,x0+1), y1=Math.min(sh-1,y0+1), tx=fx-x0, ty=fy-y0;
    return (f[(y0*sw+x0)*3+k]*(1-tx)+f[(y0*sw+x1)*3+k]*tx)*(1-ty)+(f[(y1*sw+x0)*3+k]*(1-tx)+f[(y1*sw+x1)*3+k]*tx)*ty; };
  /* F also from the picture's own strong colours near the edge (hair strands are far from the ground behind them; the solid middle alone
     would give a face's colour to the hair around it) */
  const kq=4/(1/(s*s));
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(!ins[i]||Dout[i]>DM) continue; let cb=0; for(let k=0;k<3;k++){ const d=data[i*4+k]/255-at(Bf,x,y,k); cb+=d*d; }
    if(cb>.12){ const j=Math.min(sh-1,(y*s)|0)*sw+Math.min(sw-1,(x*s)|0); FW[j]+=kq; FV[j*3]+=data[i*4]/255*kq; FV[j*3+1]+=data[i*4+1]/255*kq; FV[j*3+2]+=data[i*4+2]/255*kq; } }
  const Ff=pushPull(FV,FW,sw,sh);
  /* fine texture (hair over a ground): the mean colour step to the next pixel, over a small window; smooth areas (a face, a can) never flood */
  const gr=new Float32Array(n), tex=new Float32Array(n), tmp=new Float32Array(n);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(x<W-1&&y<H-1){ let g=0; for(let k=0;k<3;k++){ g+=Math.abs(data[i*4+k]-data[(i+1)*4+k])+Math.abs(data[i*4+k]-data[(i+W)*4+k]); } gr[i]=g/1530; } }
  box(gr,tex,tmp,W,H,Math.max(2,Math.round(L/400)));
  const ap=new Float32Array(n).fill(1), bgl=new Uint8Array(n), T2=.17*.17, TX=.045;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(!ins[i]||Dout[i]>DM) continue;
    let num=0,den=0,cb=0; for(let k=0;k<3;k++){ const B=at(Bf,x,y,k), F=at(Ff,x,y,k), C=data[i*4+k]/255; num+=(C-B)*(F-B); den+=(F-B)*(F-B); cb+=(C-B)*(C-B); }
    if(den<T2) continue; const a=num/den; ap[i]=a<0?0:a>1?1:a; if(a<.35&&cb<den*.16&&tex[i]>TX) bgl[i]=1; }
  /* flood from the outside through ground-looking pixels */
  const got=new Uint8Array(n), st=new Int32Array(n); let sp=0;
  for(let i=0;i<n;i++) if(bgl[i]){ const x=i%W, y=(i/W)|0; if((x>0&&!ins[i-1])||(x<W-1&&!ins[i+1])||(y>0&&!ins[i-W])||(y<H-1&&!ins[i+W])){ got[i]=1; st[sp++]=i; } }
  while(sp){ const p=st[--sp], x=p%W, y=(p/W)|0; for(const q of [x>0?p-1:-1,x<W-1?p+1:-1,y>0?p-W:-1,y<H-1?p+W:-1]) if(q>=0&&bgl[q]&&!got[q]){ got[q]=1; st[sp++]=q; } }
  let k=0; for(let i=0;i<n;i++) if(got[i]) k++; if(k<Math.max(32,n*2e-4)) return null;
  /* the reached pixels and the strand pixels right next to them take the matte's alpha */
  const near=morph(got,W,H,1,true);
  for(let i=0;i<n;i++) if(near[i]&&ins[i]&&Dout[i]<=DM+1){ const a=got[i]?smooth(.12,.88,ap[i]):smooth(.05,.75,ap[i]); if(a<fa[i]) fa[i]=a; }
  return got; }

/* 3.22.0: the model's outline for the last picture (o.key from the page), so a tap or a Strength change does not run the model again */
let pcache=null;
async function photo(bmp,o,id){
  const {data,W,H}=decode(bmp,o.maxSide||2048,true), n=W*H;
  let fa;
  if(!o.raw&&o.key&&pcache&&pcache.key===o.key&&pcache.W===W&&pcache.H===H) { fa=pcache.fa.slice(); if(pcache.matte) fa.matte=pcache.matte; }
  else { fa=await photoMask(bmp,o,id,data,W,H); if(o.key&&!o.raw) pcache={key:o.key,W,H,fa:fa.slice(),matte:fa.matte||null}; }
  if(o.raw){ const res=new Uint8ClampedArray(n*4); for(let i=0;i<n;i++){ res[i*4]=data[i*4]; res[i*4+1]=data[i*4+1]; res[i*4+2]=data[i*4+2]; res[i*4+3]=fa[i]*255+.5; } return {w:W,h:H,buf:res.buffer,info:{raw:true}}; }
  return photoFinish(data,W,H,fa,o,id);
}
async function photoMask(bmp,o,id,data,W,H){ const n=W*H;
  const s=await loadModel(id); post(id,{progress:'Finding the edges…'});
  /* coarse mask */
  const c=new OffscreenCanvas(SIZE,SIZE),x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(bmp,0,0,SIZE,SIZE);
  const cd=x.getImageData(0,0,SIZE,SIZE).data,m=SIZE*SIZE,tt=new Float32Array(3*m),mean=[.485,.456,.406],sd=[.229,.224,.225];
  for(let i=0;i<m;i++) for(let k=0;k<3;k++) tt[k*m+i]=(cd[i*4+k]/255-mean[k])/sd[k];
  const out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',tt,[1,3,SIZE,SIZE])}), raw=out[s.outputNames[0]].data;
  let lo=Infinity,hi=-Infinity; for(let i=0;i<m;i++){ if(raw[i]<lo) lo=raw[i]; if(raw[i]>hi) hi=raw[i]; }
  const mc=new OffscreenCanvas(SIZE,SIZE),mx=mc.getContext('2d'),mi=mx.createImageData(SIZE,SIZE);
  for(let i=0;i<m;i++){ const v=Math.round(255*(raw[i]-lo)/(hi-lo||1)); mi.data[i*4]=mi.data[i*4+1]=mi.data[i*4+2]=v; mi.data[i*4+3]=255; } mx.putImageData(mi,0,0);
  post(id,{progress:'Refining the outline…'});
  /* working size <= 1024: upsample the mask, snap it to image edges with a guided filter */
  const sc=Math.min(1,1024/Math.max(W,H)),ww=Math.max(1,Math.round(W*sc)),wh=Math.max(1,Math.round(H*sc)),wn=ww*wh;
  const wc=new OffscreenCanvas(ww,wh),wx=wc.getContext('2d',{willReadFrequently:true}); wx.imageSmoothingQuality='high';
  const fullC=new OffscreenCanvas(W,H),fx=fullC.getContext('2d'); fx.putImageData(new ImageData(new Uint8ClampedArray(data),W,H),0,0);
  wx.drawImage(fullC,0,0,ww,wh); const wd=wx.getImageData(0,0,ww,wh).data;
  wx.drawImage(mc,0,0,ww,wh); const md=wx.getImageData(0,0,ww,wh).data;
  const P=new Float32Array(wn); for(let i=0;i<wn;i++) P[i]=md[i*4]/255;
  if(o.raw){ /* BSR Part 7: the model's own mask, scaled up with a short curve (what the old one-tap remover gave): a baseline for tests */
    const bc=new OffscreenCanvas(W,H),bx=bc.getContext('2d',{willReadFrequently:true}); bx.imageSmoothingQuality='high'; bx.drawImage(mc,0,0,W,H); const bd=bx.getImageData(0,0,W,H).data, f=new Float32Array(n); for(let i=0;i<n;i++) f[i]=smooth(.3,.7,bd[i*4]/255); return f; }
  const G=gray(wd,wn),r1=Math.max(4,Math.round(Math.max(ww,wh)/70));
  let al=guided(G,P,ww,wh,r1,.004); al=guided(G,al,ww,wh,Math.max(2,r1>>1),.0008);
  for(let i=0;i<wn;i++) al[i]=smooth(.3,.7,al[i]);
  /* drop stray blobs, fill small pinholes */
  const bin=new Uint8Array(wn); for(let i=0;i<wn;i++) bin[i]=al[i]>.5?1:0;
  const cc=label(bin,1,ww,wh,true); let big=0; for(let k=1;k<=cc.n;k++) if(cc.area[k]>big) big=cc.area[k];
  const keep=new Uint8Array(wn); for(let i=0;i<wn;i++){ const k=cc.lab[i]; if(k&&cc.area[k]>=.08*big) keep[i]=1; }
  const keepD=morph(keep,ww,wh,Math.max(2,r1>>1),true); for(let i=0;i<wn;i++) if(!keepD[i]) al[i]=0;
  const gh=label(bin,0,ww,wh,false),tch=new Uint8Array(gh.n+1);
  for(let x=0;x<ww;x++){ tch[gh.lab[x]]=1; tch[gh.lab[(wh-1)*ww+x]]=1; } for(let y=0;y<wh;y++){ tch[gh.lab[y*ww]]=1; tch[gh.lab[y*ww+ww-1]]=1; }
  for(let i=0;i<wn;i++){ const k=gh.lab[i]; if(k&&!tch[k]&&gh.area[k]<.0015*wn&&keepD[i]) al[i]=1; }
  /* up to full size, then a small full-resolution guided pass */
  let fa;
  if(sc<1){ const ac=new OffscreenCanvas(ww,wh),ax=ac.getContext('2d'),ai=ax.createImageData(ww,wh); for(let i=0;i<wn;i++){ const v=Math.round(al[i]*255); ai.data[i*4]=ai.data[i*4+1]=ai.data[i*4+2]=v; ai.data[i*4+3]=255; } ax.putImageData(ai,0,0);
    const bc=new OffscreenCanvas(W,H),bx=bc.getContext('2d',{willReadFrequently:true}); bx.imageSmoothingQuality='high'; bx.drawImage(ac,0,0,W,H); const bd=bx.getImageData(0,0,W,H).data; fa=new Float32Array(n); for(let i=0;i<n;i++) fa[i]=bd[i*4]/255; }
  else fa=al;
  fa=guided(gray(data,n),fa,W,H,Math.max(2,Math.round(Math.max(W,H)/600)),.0012);
  for(let i=0;i<n;i++) fa[i]=smooth(.1,.9,fa[i]);
  if(o.matte!==false){ post(id,{progress:'Working on hair and fine edges…'}); const m=hairMatte(data,fa,W,H); if(m) fa.matte=m; }
  return fa;
}
function photoFinish(data,W,H,fa,o,id){ const n=W*H;
  /* 3.20.0 keep the inside (holes:false): everything within the outline is solid (light or white parts of the subject too);
     only a thin rim along the outer edge stays soft. holes:true keeps the model's own see-through areas. */
  /* holes:false keeps the inside; holes:'all' (or true) keeps the model's see-through holes; taps toggle single holes either way */
  const info={inside:0,cleared:0,spots:[]}, tapped=Array.isArray(o.spots)&&o.spots.length>0;
  if(o.holes===false||o.holes==='all'||tapped){ const bin=new Uint8Array(n); for(let i=0;i<n;i++) bin[i]=fa[i]>=.5?1:0;
    const bgl=label(bin,0,W,H,false), tch=new Uint8Array(bgl.n+1);
    for(let x=0;x<W;x++){ tch[bgl.lab[x]]=1; tch[bgl.lab[(H-1)*W+x]]=1; } for(let y=0;y<H;y++){ tch[bgl.lab[y*W]]=1; tch[bgl.lab[y*W+W-1]]=1; }
    /* spots: a tap on a see-through hole inside the subject (the gap between an arm and the body) clears it; the last tap on a hole wins */
    const clr=new Int8Array(bgl.n+1); if(o.holes!==false) clr.fill(1);
    if(tapped) for(const sp of o.spots.slice(-24)){ let hit=0;
      if(sp&&Array.isArray(sp.at)){ const sx=Math.min(W-1,Math.max(0,Math.round(sp.at[0]*(W-1)))),sy=Math.min(H-1,Math.max(0,Math.round(sp.at[1]*(H-1))));
        for(let r=0;r<=3&&!hit;r++) for(let dy=-r;dy<=r&&!hit;dy++) for(let dx=-r;dx<=r;dx++){ const x=sx+dx,y=sy+dy; if(x<0||y<0||x>=W||y>=H) continue;
          const k=bgl.lab[y*W+x]; if(k&&!tch[k]){ clr[k]=sp.clear?1:0; hit=1; break; } } }
      info.spots.push(hit); }
    const minA=Math.max(64,Math.round(5e-4*n)); for(let k=1;k<=bgl.n;k++) if(!tch[k]&&bgl.area[k]>=minA){ if(clr[k]) info.cleared++; else info.inside++; }
    const outer=new Uint8Array(n), mt=fa.matte; let any=0; for(let i=0;i<n;i++){ const k=bgl.lab[i]; if((k&&(tch[k]||clr[k]))||(mt&&mt[i])){ outer[i]=1; any=1; } }
    if(any){ const D=chamfer(outer,1,W,H), rim=Math.max(2,Math.round(Math.max(W,H)/400)); for(let i=0;i<n;i++) if(!outer[i]&&D[i]>rim) fa[i]=1; } }
  post(id,{progress:'Cleaning the edges…'});
  /* Strength (3.22.0): 50 = the model's edge; higher takes more away, lower keeps more (up to ~0.2% of the long side) */
  const tol=o.tolerance==null?50:+o.tolerance; if(tol!==50) shiftEdge(fa,W,H,(tol-50)/50*Math.max(1.5,Math.max(W,H)/500));
  /* blur-fusion foreground estimate (removes the old ground colour from edge pixels) */
  const R=Math.max(3,Math.round(Math.max(W,H)/260)),t=new Float32Array(n),w1=new Float32Array(n),w0=new Float32Array(n),bw1=new Float32Array(n),bw0=new Float32Array(n);
  const res=new Uint8ClampedArray(n*4), src=new Float32Array(n), bb=new Float32Array(n), fb=new Float32Array(n);
  const weigh=()=>{ for(let i=0;i<n;i++){ w1[i]=fa[i]*fa[i]; w0[i]=(1-fa[i])*(1-fa[i]); } box(w1,bw1,t,W,H,R); box(w0,bw0,t,W,H,R); };
  weigh(); if(o.clean!==false&&cleanRim(data,fa,W,H,R,t,w1,w0,bw1,bw0,src,fb,bb)) weigh();
  for(let ch=0;ch<3;ch++){
    for(let i=0;i<n;i++) src[i]=data[i*4+ch]/255*w1[i]; box(src,fb,t,W,H,R);
    for(let i=0;i<n;i++) src[i]=data[i*4+ch]/255*w0[i]; box(src,bb,t,W,H,R);
    for(let i=0;i<n;i++){ const a=fa[i],C=data[i*4+ch]/255; let F=C; if(a<.995){ const F0=bw1[i]>1e-4?fb[i]/bw1[i]:C,B0=bw0[i]>1e-4?bb[i]/bw0[i]:C; F=F0+a*(C-a*F0-(1-a)*B0); F=F<0?0:F>1?1:F; if(a<.08) F=F0; } res[i*4+ch]=F*255; } }
  for(let i=0;i<n;i++) res[i*4+3]=fa[i]*255+.5;
  return {w:W,h:H,buf:res.buffer,info};
}

onmessage=async e=>{
  const {id,cmd,bmp,opts}=e.data;
  try{
    let r;
    if(cmd==='analyse') r=analyse(bmp);
    else if(cmd==='logo'){ r=logo(bmp,opts||{},id); }
    else if(cmd==='photo'){ r=await photo(bmp,opts||{},id); }
    else if(cmd==='warm'){ await loadModel(id); r={ready:true}; }
    bmp&&bmp.close&&bmp.close();
    post(id,{done:r},r&&r.buf?[r.buf]:[]);
  }catch(err){ post(id,{error:String(err&&err.message||err)}); }
};
