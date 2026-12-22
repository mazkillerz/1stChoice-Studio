/* Image to layers worker: everything heavy, off the main thread. The page starts one worker per job and ends it after (so only one model is
   in memory at a time, and Cancel = end the worker, at any moment).
   In: {id,cmd,...}   Out: {id,progress:{t,f}} (words, 0..1 or null), {id,done}, {id,error}
     encode {bmp}                      the picture (long side 1024) -> {emb,ms}: MobileSAM's picture embedding (the slow, once-per-picture part)
     open   {emb,w,h}                  loads the small decoder with that embedding; w,h = the picture's size inside the 1024 square
     tap    {points:[[x,y,1|0],..]}    -> {mask:Float32Array(256*256) logits, score}: x,y in the 1024 square, 1 = this, 0 = not this
     auto   {max}                      -> {list:[{mask,score}]}: a few big things (never a floor or a wall: what runs from side to side, or fills a corner, is ground)
     prep   {bmp}                      -> {plain,wide,near}: grey pictures for reading words: as it is, and black-on-white by the distance to the ground around
     ink    {bmp,lines:[{x,y,w,h}]}    -> per text line: its colour, the ground's colour and the tight box of the ink
     build  {bmp,things:[{id,mask,k}],lines,ground} -> {things:[{id,blob,x,y,w,h}],ground:blob|null,w,h}: the cut-outs and the filled ground
   Models: assets/vendor/cutout/layers (MobileSAM, Apache-2.0; made by make-models.py there). Edges: the guided filter and colour clean-up of cutout-pro-worker.js. */
'use strict';
(function(){
const HERE=self.location.href.replace(/[^/]*$/,''), CUT=HERE+'vendor/cutout/', LAY=CUT+'layers/', N=256;
let cur=0, dec=null, view=null;
const say=(t,f)=>postMessage({id:cur,progress:{t,f:f==null?null:f}});
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- models ---------- */
async function bytes(url,size,from,to){ const res=await fetch(url); if(!res.ok) throw new Error('load'); if(!res.body) return new Uint8Array(await res.arrayBuffer());
  const out=[], rd=res.body.getReader(); let n=0; for(;;){ const {done,value}=await rd.read(); if(done) break; out.push(value); n+=value.length; say('Getting it ready…',from+(to-from)*Math.min(1,n/size)); }
  const a=new Uint8Array(n); let o=0; for(const c of out){ a.set(c,o); o+=c.length; } return a; }
async function session(file,size,whole){
  if(!self.ort){ importScripts(CUT+'ort.wasm.min.js'); ort.env.wasm.numThreads=1; ort.env.wasm.proxy=false; ort.env.wasm.simd=true; ort.env.wasm.wasmPaths=CUT; }
  /* the runtime first (shared with Remove background), so its download shows in the bar too */
  if(whole) await bytes(CUT+'ort-wasm-simd.wasm',10014674,0,.55);
  const buf=await bytes(LAY+file,size,whole?.55:0,1); say(whole?'Looking at the picture…':'Getting it ready…');
  return ort.InferenceSession.create(buf,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false}); }
async function encode({bmp}){
  const w=bmp.width,h=bmp.height,c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(bmp,0,0); bmp.close();
  const s=await session('mobilesam-encoder.onnx',7343592,true), d=x.getImageData(0,0,w,h).data, m=1024*1024, t=new Float32Array(3*m), mean=[123.675,116.28,103.53];
  for(let k=0;k<3;k++) t.fill(mean[k],k*m,(k+1)*m);
  for(let y=0;y<h;y++) for(let i=0;i<w;i++){ const p=(y*w+i)*4,q=y*1024+i; t[q]=d[p]; t[m+q]=d[p+1]; t[2*m+q]=d[p+2]; }
  say('Looking at the picture…'); const t0=performance.now(), r=await s.run({image:new ort.Tensor('float32',t,[1,3,1024,1024])}), emb=new Float32Array(r.embedding.data);
  return {emb,ms:Math.round(performance.now()-t0)}; }
async function open({emb,w,h}){ dec=await session('mobilesam-decoder.onnx',5424409,false); view={emb:new ort.Tensor('float32',emb,[1,256,64,64]),w,h}; return {ok:true}; }
/* one question to the decoder -> 4 masks (0 = the general one, 1-3 = part, bigger part, whole) */
async function ask(points){ const p=points.concat([[0,0,-1]]), P=new Float32Array(p.length*2), L=new Float32Array(p.length); p.forEach((q,i)=>{ P[i*2]=q[0]; P[i*2+1]=q[1]; L[i]=q[2]; });
  const r=await dec.run({embedding:view.emb,points:new ort.Tensor('float32',P,[1,p.length,2]),labels:new ort.Tensor('float32',L,[1,p.length])});
  const W=Math.min(N,Math.ceil(view.w/4)), H=Math.min(N,Math.ceil(view.h/4)), iou=r.iou.data, out=[];
  for(let k=0;k<4;k++){ const m=new Float32Array(r.masks.data.subarray(k*N*N,(k+1)*N*N)); let a=0,hi=0,lo=0,e=0;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const i=y*N+x; if(x>=W||y>=H){ m[i]=-20; continue; } const v=m[i]; if(v>0){ a++; if(x<3) e|=1; if(y<3) e|=2; if(x>W-4) e|=4; if(y>H-4) e|=8; } if(v>1) hi++; if(v>-1) lo++; }
    out.push({mask:m,score:iou[k],area:a/(W*H),steady:lo?hi/lo:0,band:(e&5)===5||(e&10)===10||(a>.15*W*H&&(e&(e-1))!==0)}); }
  return out; }
/* a single tap is ambiguous (the cap, the can, the shelf): of the masks the model trusts, the biggest that is not nearly the whole picture */
function whole(list){ const l=list.slice(1).filter(m=>m.area>0), top=Math.max(...l.map(m=>m.score)); if(!l.length) return list[0];
  const ok=l.filter(m=>m.score>=Math.max(.8,top-.1)&&m.steady>=.8&&m.area<.85); return (ok.length?ok:l.filter(m=>m.score===top)).sort((a,b)=>b.area-a.area)[0]; }
async function tap({points}){ const l=await ask(points), m=points.length===1?whole(l):l[0]; return m.area?{mask:m.mask,score:m.score}:{mask:null}; }
function overlap(a,b){ let i=0,x=0,y=0; for(let k=0;k<a.length;k++){ const p=a[k]>0,q=b[k]>0; if(p) x++; if(q) y++; if(p&&q) i++; } return {iou:i/Math.max(1,x+y-i),inA:i/Math.max(1,x),inB:i/Math.max(1,y)}; }
async function auto({max}){ const G=5, pts=[], got=[]; for(let j=0;j<G;j++) for(let i=0;i<G;i++) pts.push([(i+.5)/G*view.w,(j+.5)/G*view.h]);
  pts.sort((a,b)=>Math.hypot(a[0]-view.w/2,a[1]-view.h/2)-Math.hypot(b[0]-view.w/2,b[1]-view.h/2));   /* the middle first */
  for(let k=0;k<pts.length;k++){ say('Looking for things…',k/pts.length); const [x,y]=pts[k], at=Math.min(N-1,y/4|0)*N+Math.min(N-1,x/4|0); if(got.some(g=>g.mask[at]>0)) continue;
    const m=whole(await ask([[x,y,1]])); if(!m||m.score<.86||m.steady<.88||m.area<.012||m.area>.6||m.band) continue;
    let skip=false; for(let i=got.length-1;i>=0;i--){ const o=overlap(m.mask,got[i].mask); if(o.inA>.7||o.iou>.5){ skip=true; break; } if(o.inB>.7) got.splice(i,1); } if(!skip) got.push(m); }
  return {list:got.sort((a,b)=>b.score*Math.sqrt(b.area)-a.score*Math.sqrt(a.area)).slice(0,max||5).map(m=>({mask:m.mask,score:m.score}))}; }

/* ---------- pixels ---------- */
function pixels(bmp){ const w=bmp.width,h=bmp.height,c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(bmp,0,0); bmp.close(); return {d:x.getImageData(0,0,w,h).data,w,h}; }
const med=a=>{ a.sort((x,y)=>x-y); return a.length?a[a.length>>1]:0; };
/* a line of text: the ground = the middle colour of a thin ring around it; ink = what is far from that */
function inkOf(I,l){ const {d,w,h}=I, p=Math.max(2,Math.round(l.h*.12)), x0=clamp(Math.floor(l.x-p),0,w-1), y0=clamp(Math.floor(l.y-p),0,h-1), x1=clamp(Math.ceil(l.x+l.w+p),x0+1,w), y1=clamp(Math.ceil(l.y+l.h+p),y0+1,h), bw=x1-x0, bh=y1-y0;
  const ring=[[],[],[]], add=(x,y)=>{ const i=(y*w+x)*4; ring[0].push(d[i]); ring[1].push(d[i+1]); ring[2].push(d[i+2]); }, st=Math.max(1,bw>>8); for(let x=x0;x<x1;x+=st){ add(x,y0); add(x,y1-1); } for(let y=y0;y<y1;y++){ add(x0,y); add(x1-1,y); }
  const bg=ring.map(med), n=bw*bh, D=new Float32Array(n), all=[]; for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const i=((y+y0)*w+x+x0)*4, v=Math.hypot(d[i]-bg[0],d[i+1]-bg[1],d[i+2]-bg[2]); D[y*bw+x]=v; if(!((x+y)&1)) all.push(v); }
  all.sort((a,b)=>a-b); const top=all[Math.min(all.length-1,Math.floor(all.length*.97))]||1, T=Math.max(18,top*.42), on=new Uint8Array(n); let k=0,X0=bw,Y0=bh,X1=0,Y1=0; const c=[[],[],[]];
  for(let i=0;i<n;i++) if(D[i]>T){ on[i]=1; k++; const x=i%bw,y=i/bw|0; if(D[i]>top*.8){ const q=((y+y0)*w+x+x0)*4; c[0].push(d[q]); c[1].push(d[q+1]); c[2].push(d[q+2]); } }
  const rows=new Int32Array(bh), cols=new Int32Array(bw); for(let i=0;i<n;i++) if(on[i]){ rows[i/bw|0]++; cols[i%bw]++; }
  for(let y=0;y<bh;y++) if(rows[y]>=2){ if(y<Y0) Y0=y; Y1=y+1; } for(let x=0;x<bw;x++) if(cols[x]>=1){ if(x<X0) X0=x; X1=x+1; }
  if(X1<=X0||Y1<=Y0){ X0=p; Y0=p; X1=bw-p; Y1=bh-p; }
  return {x0,y0,bw,bh,on,D,top,share:k/n,color:c[0].length?c.map(med):[0,0,0],bg,box:{x:x0+X0,y:y0+Y0,w:X1-X0,h:Y1-Y0},weight:k/Math.max(1,(X1-X0)*(Y1-Y0))}; }
const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
function ink({bmp,lines}){ const I=pixels(bmp); return lines.map(l=>{ const k=inkOf(I,l); return {color:hex(k.color),ground:hex(k.bg),box:k.box,weight:k.weight,contrast:k.top}; }); }
/* a reader wants dark letters on an even ground: how far each pixel is from the mean around it (r = share of the long side), any colour */
async function prep({bmp}){ const {d,w,h}=pixels(bmp), n=w*h, cv=new OffscreenCanvas(w,h), x=cv.getContext('2d'), im=x.createImageData(w,h), o=im.data, out={}; const put=async(name,f)=>{ for(let i=0;i<n;i++){ o[i*4]=o[i*4+1]=o[i*4+2]=f(i); o[i*4+3]=255; } x.putImageData(im,0,0); out[name]=await cv.convertToBlob({type:'image/png'}); };
  await put('plain',i=>.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]);
  const W1=w+1, S=new Float64Array(W1*(h+1)), D=new Float32Array(n);
  for(const [name,q] of [['wide',.2],['near',.05]]){ const r=Math.max(4,Math.round(q*Math.max(w,h))); D.fill(0);
    for(let k=0;k<3;k++){ for(let y=0;y<h;y++){ let t=0; for(let i=0;i<w;i++){ t+=d[(y*w+i)*4+k]; S[(y+1)*W1+i+1]=S[y*W1+i+1]+t; } }
      for(let y=0;y<h;y++){ const e=Math.max(0,y-r)*W1, f=Math.min(h,y+r+1)*W1, hh=(f-e)/W1; for(let i=0;i<w;i++){ const a=i>r?i-r:0, b=i+r+1<w?i+r+1:w, v=Math.abs(d[(y*w+i)*4+k]-(S[f+b]-S[e+b]-S[f+a]+S[e+a])/((b-a)*hh)); if(v>D[y*w+i]) D[y*w+i]=v; } } }
    await put(name,i=>255-Math.min(255,D[i]*1.6)); }
  return out; }
/* fill a hole softly from what is around it (smooth colours, no made-up detail) */
function fill(I,hole,bx){ const {d,w,h}=I, mx=Math.max(24,Math.round(Math.max(bx.w,bx.h)*.2)), x0=Math.max(0,bx.x-mx), y0=Math.max(0,bx.y-mx), x1=Math.min(w,bx.x+bx.w+mx), y1=Math.min(h,bx.y+bx.h+mx), bw=x1-x0, bh=y1-y0, s=Math.min(1,420/Math.max(bw,bh)), sw=Math.max(1,Math.round(bw*s)), sh=Math.max(1,Math.round(bh*s)), V=new Float32Array(sw*sh*3), Wt=new Float32Array(sw*sh);
  for(let y=y0;y<y1;y++){ const sy=Math.min(sh-1,(y-y0)*s|0); for(let x=x0;x<x1;x++){ if(hole[y*w+x]) continue; const j=sy*sw+Math.min(sw-1,(x-x0)*s|0), i=(y*w+x)*4; Wt[j]++; V[j*3]+=d[i]; V[j*3+1]+=d[i+1]; V[j*3+2]+=d[i+2]; } }
  const F=pushPull(V,Wt,sw,sh);
  for(let y=bx.y;y<bx.y+bx.h;y++) for(let x=bx.x;x<bx.x+bx.w;x++){ if(!hole[y*w+x]) continue; const fx=clamp((x-x0+.5)*s-.5,0,sw-1), fy=clamp((y-y0+.5)*s-.5,0,sh-1), a=fx|0, b=fy|0, a1=Math.min(sw-1,a+1), b1=Math.min(sh-1,b+1), tx=fx-a, ty=fy-b, i=(y*w+x)*4;
    for(let k=0;k<3;k++) d[i+k]=(F[(b*sw+a)*3+k]*(1-tx)+F[(b*sw+a1)*3+k]*tx)*(1-ty)+(F[(b1*sw+a)*3+k]*(1-tx)+F[(b1*sw+a1)*3+k]*tx)*ty; } }
function grow(hole,W,H,bx,r){ const p=r+1, x0=Math.max(0,bx.x-p), y0=Math.max(0,bx.y-p), w=Math.min(W,bx.x+bx.w+p)-x0, h=Math.min(H,bx.y+bx.h+p)-y0, m=new Uint8Array(w*h); for(let y=0;y<h;y++) for(let x=0;x<w;x++) m[y*w+x]=hole[(y+y0)*W+x+x0];
  const o=morph(m,w,h,r,true); for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(o[y*w+x]) hole[(y+y0)*W+x+x0]=1; return {x:x0,y:y0,w,h}; }
/* the model's coarse outline (256 px) -> a clean edge at the picture's own size, only inside the thing's box */
function cut(I,mask,k){ const {d,w,h}=I; let a=N,b=N,c=-1,e=-1; for(let y=0;y<N;y++) for(let x=0;x<N;x++) if(mask[y*N+x]>0){ if(x<a) a=x; if(x>c) c=x; if(y<b) b=y; if(y>e) e=y; } if(c<0) return null;
  const q=4*k, m=3*q+8, x0=Math.max(0,Math.floor(a*q-m)), y0=Math.max(0,Math.floor(b*q-m)), x1=Math.min(w,Math.ceil((c+1)*q+m)), y1=Math.min(h,Math.ceil((e+1)*q+m)), W=x1-x0, H=y1-y0, n=W*H, px=new Uint8ClampedArray(n*4), P=new Float32Array(n);
  for(let y=0;y<H;y++) px.set(d.subarray(((y+y0)*w+x0)*4,((y+y0)*w+x1)*4),y*W*4);
  for(let y=0;y<H;y++){ const fy=clamp((y+y0+.5)/q-.5,0,N-1), j=fy|0, j1=Math.min(N-1,j+1), ty=fy-j; for(let x=0;x<W;x++){ const fx=clamp((x+x0+.5)/q-.5,0,N-1), i=fx|0, i1=Math.min(N-1,i+1), tx=fx-i;
    const g=(o)=>clamp(mask[o],-8,8); P[y*W+x]=clamp(.5+((g(j*N+i)*(1-tx)+g(j*N+i1)*tx)*(1-ty)+(g(j1*N+i)*(1-tx)+g(j1*N+i1)*tx)*ty)/4,0,1); } }
  const G=gray(px,n); let fa=guided(G,P,W,H,Math.max(2,Math.round(q*1.6)),.0012); fa=guided(G,fa,W,H,Math.max(1,Math.round(q*.6)),.0006); for(let i=0;i<n;i++) fa[i]=smooth(.2,.8,fa[i]);
  /* no stray specks, no pinholes */
  const bin=new Uint8Array(n); for(let i=0;i<n;i++) bin[i]=fa[i]>.5?1:0; const cc=label(bin,1,W,H,true); let big=0; for(let i=1;i<=cc.n;i++) big=Math.max(big,cc.area[i]); if(!big) return null;
  const keep=new Uint8Array(n); for(let i=0;i<n;i++){ const l=cc.lab[i]; if(l&&cc.area[l]>=.08*big) keep[i]=1; } const near=morph(keep,W,H,3,true); for(let i=0;i<n;i++) if(!near[i]) fa[i]=0;
  const gh=label(bin,0,W,H,false), touch=new Uint8Array(gh.n+1); for(let x=0;x<W;x++){ touch[gh.lab[x]]=1; touch[gh.lab[(H-1)*W+x]]=1; } for(let y=0;y<H;y++){ touch[gh.lab[y*W]]=1; touch[gh.lab[y*W+W-1]]=1; } for(let i=0;i<n;i++){ const l=gh.lab[i]; if(l&&!touch[l]&&gh.area[l]<.01*big) fa[i]=1; }
  const hole=new Uint8Array(n); for(let i=0;i<n;i++) hole[i]=fa[i]>.02?1:0;
  const r=photoFinish(px,W,H,fa,{},cur), o=new Uint8ClampedArray(r.buf); let X0=W,Y0=H,X1=-1,Y1=-1; for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(o[(y*W+x)*4+3]>2){ if(x<X0) X0=x; if(x>X1) X1=x; if(y<Y0) Y0=y; if(y>Y1) Y1=y; } if(X1<0) return null;
  const tw=X1-X0+1, th=Y1-Y0+1, cv=new OffscreenCanvas(tw,th); cv.getContext('2d').putImageData(new ImageData(o,W,H),-X0,-Y0); return {cv,x:x0+X0,y:y0+Y0,w:tw,h:th,hole,hx:x0,hy:y0,hw:W,hh:H}; }
async function build({bmp,things,lines,ground}){ importScripts(HERE+'cutout-pro-worker.js'); self.onmessage=onMsg;   /* its maths only; this worker keeps answering */
  const I=pixels(bmp), {w,h}=I, k0=things.length+lines.length+1; let step=0; const out=[]; const note=()=>say('Making the layers…',step++/k0);
  /* the words go first, so a cut-out (a label) and the ground are both clean under the new text boxes */
  for(const l of lines){ note(); const k=inkOf(I,l), hole=new Uint8Array(w*h), all=k.share>.6; for(let i=0;i<k.on.length;i++) if(all||k.on[i]) hole[(k.y0+(i/k.bw|0))*w+k.x0+i%k.bw]=1; const bx=grow(hole,w,h,{x:k.x0,y:k.y0,w:k.bw,h:k.bh},Math.max(2,Math.round(l.h*.07))); fill(I,hole,bx); }
  /* small things first: a big thing under them is filled where they were */
  const size=t=>{ let a=0; for(const v of t.mask) if(v>0) a++; return a; };
  for(const t of things.map(t=>({...t,a:size(t)})).sort((a,b)=>a.a-b.a)){ note(); const c=cut(I,t.mask,t.k); if(!c) continue;
    out.push({id:t.id,blob:await c.cv.convertToBlob({type:'image/png'}),x:c.x,y:c.y,w:c.w,h:c.h}); c.cv.width=c.cv.height=1;
    const hole=new Uint8Array(w*h); for(let y=0;y<c.hh;y++) for(let x=0;x<c.hw;x++) if(c.hole[y*c.hw+x]) hole[(y+c.hy)*w+x+c.hx]=1; const bx=grow(hole,w,h,{x:c.hx,y:c.hy,w:c.hw,h:c.hh},Math.max(3,Math.round(Math.max(w,h)/220))); fill(I,hole,bx); }
  note(); let g=null; if(ground){ const cv=new OffscreenCanvas(w,h); cv.getContext('2d').putImageData(new ImageData(I.d,w,h),0,0); g=await cv.convertToBlob({type:'image/png'}); }
  return {things:out,ground:g,w,h}; }

const CMD={encode,open,tap,auto,prep,ink,build};
async function onMsg(e){ const m=e.data; cur=m.id; try{ const r=await CMD[m.cmd](m); postMessage({id:m.id,done:r},r&&r.emb?[r.emb.buffer]:[]); }catch(err){ postMessage({id:m.id,error:String(err&&err.message||err)}); } }
self.onmessage=onMsg;
})();
