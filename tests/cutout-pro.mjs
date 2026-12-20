/* Cutout Pro (r3): numbers, not looks. Logo mode against canvas-drawn ground truth (alpha error, nothing outside the shape, holes,
   halo check on black and magenta, 1-2 px strokes, JPEG/gradient/uneven light), already-transparent input, trim, speed; photo mode
   (local model) against the known can alpha and against StudioCutout.run. Run: server on :8080 (BASE=... to change), node tests/cutout-pro.mjs */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ const r=(c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):''); res.push(r); if(process.env.LIVE) console.log(r); };
const b=await chromium.launch(), errs=[];
const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},hasTouch:true});
const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|fonts\.g/.test(m.text())) errs.push(m.text()); });
await pg.goto(BASE+'lab/cutout-pro-test.html');
ok('page loads, API present, supported',await pg.evaluate(()=>['analyse','run','trim','supported'].every(k=>typeof StudioCutoutPro[k]==='function')&&StudioCutoutPro.supported('logo')===''));

/* measure one case in the page */
const measure=(name,opts)=>pg.evaluate(async ([name,opts])=>{
  const c=await CutoutCases.make(name), t0=performance.now(), out=await StudioCutoutPro.run(c.img,Object.assign({mode:'logo'},opts||{})), ms=performance.now()-t0;
  const W=out.width,H=out.height,rd=out.getContext('2d').getImageData(0,0,W,H).data,td=c.truth.getContext('2d').getImageData(0,0,W,H).data,n=W*H;
  let err=0; for(let i=0;i<n;i++) err+=Math.abs(rd[i*4+3]-td[i*4+3])/255;
  /* shape = truth alpha > .02, grown by 2px (chebyshev) */
  const sh=new Uint8Array(n); for(let i=0;i<n;i++) sh[i]=td[i*4+3]>5?1:0;
  const tmp=new Uint8Array(n),gr=new Uint8Array(n);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let v=0; for(let q=Math.max(0,x-2);q<=Math.min(W-1,x+2);q++) if(sh[y*W+q]){ v=1; break; } tmp[y*W+x]=v; }
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let v=0; for(let q=Math.max(0,y-2);q<=Math.min(H-1,y+2);q++) if(tmp[q*W+x]){ v=1; break; } gr[y*W+x]=v; }
  let outside=0; for(let i=0;i<n;i++) if(!gr[i]&&rd[i*4+3]>25) outside++;
  /* composites on black and magenta vs the truth composite */
  const comp=(cv,col)=>{ const k=document.createElement('canvas'); k.width=W; k.height=H; const x=k.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,W,H); x.drawImage(cv,0,0); return x.getImageData(0,0,W,H).data; };
  const halo={}; for(const col of ['#000000','#ff00ff']){ const a=comp(out,col),t=comp(c.truth,col); let e=0,en=0,es=0; for(let i=0;i<n;i++){ const d=(Math.abs(a[i*4]-t[i*4])+Math.abs(a[i*4+1]-t[i*4+1])+Math.abs(a[i*4+2]-t[i*4+2]))/3; e+=d; const ta=td[i*4+3]; if(ta>5&&ta<250){ es+=d; en++; } } halo[col]={all:e/n,edge:es/Math.max(1,en)}; }
  /* enclosed truth-transparent regions (counters): mean result alpha inside, and inside truth-white enclosed text */
  const lab=new Int32Array(n),stack=new Int32Array(n); let cnt=0; const comps=[];
  for(let s=0;s<n;s++){ if(lab[s]||td[s*4+3]>5) continue; cnt++; let sp=0,a=0,touch=false; stack[sp++]=s; lab[s]=cnt; const px=[];
    while(sp){ const p=stack[--sp]; a++; px.push(p); const x=p%W,y=(p/W)|0; if(x===0||y===0||x===W-1||y===H-1) touch=true;
      for(const q of [x>0?p-1:-1,x<W-1?p+1:-1,y>0?p-W:-1,y<H-1?p+W:-1]) if(q>=0&&!lab[q]&&td[q*4+3]<=5){ lab[q]=cnt; stack[sp++]=q; } }
    if(!touch&&a>=40) comps.push(px); }
  let hs=0,hn=0; for(const px of comps) for(const p of px){ hs+=rd[p*4+3]/255; hn++; }
  /* white text kept: truth opaque near-white pixels */
  let wk=0,wn=0; for(let i=0;i<n;i++) if(td[i*4+3]>250&&td[i*4]>235&&td[i*4+1]>235&&td[i*4+2]>235){ wn++; if(rd[i*4+3]>240) wk++; }
  /* thin strokes: truth alpha > .5 pixels that survive */
  let tk=0,tn=0; for(let i=0;i<n;i++) if(td[i*4+3]>128){ tn++; if(rd[i*4+3]>128) tk++; }
  /* 3.20.0: truth-opaque pixels that lost alpha, and the colour change of those that kept it (grey must stay grey, not see-through black) */
  let so=0,sl=0,ce=0,cn=0; for(let i=0;i<n;i++) if(td[i*4+3]>250){ so++; if(rd[i*4+3]<250) sl++; else { ce+=(Math.abs(rd[i*4]-td[i*4])+Math.abs(rd[i*4+1]-td[i*4+1])+Math.abs(rd[i*4+2]-td[i*4+2]))/3; cn++; } }
  /* outside pixels open to the picture's edge once gaps up to 4 px are closed (with holes:false a counter, or one behind a hairline gap, may stay) */
  const open=new Uint8Array(n); { let sp=0; const sd=i=>{ if(!gr[i]&&!open[i]){ open[i]=1; stack[sp++]=i; } };
    for(let x=0;x<W;x++){ sd(x); sd((H-1)*W+x); } for(let y=0;y<H;y++){ sd(y*W); sd(y*W+W-1); }
    while(sp){ const p=stack[--sp],x=p%W,y=(p/W)|0; if(x>0) sd(p-1); if(x<W-1) sd(p+1); if(y>0) sd(p-W); if(y<H-1) sd(p+W); } }
  let outsideOpen=0; for(let i=0;i<n;i++) if(open[i]&&rd[i*4+3]>25) outsideOpen++;
  return {ms:Math.round(ms),mae:err/n,outside,outsideOpen,halo,holes:comps.length,holeAlpha:hn?hs/hn:null,whiteN:wn,whiteKept:wn?wk/wn:null,strokeKeep:tn?tk/tn:null,solidLost:so?sl/so:0,colourErr:cn?ce/cn:0,W,H,info:c.note,run:out.info&&{inside:out.info.inside,cleared:out.info.cleared,gaps:out.info.gaps,shadow:out.info.shadow}};
},[name,opts]);

const FLAT=['wordmark','badge','whiteOnDark','thin','cropped','brandLogo','brandLogoCream','brandCan'], SOFT=['jpeg','jpegColour','gradient','paper','paperColour','twoTone','shadow','phoneLogo'];
const R={};
for(const n of [...FLAT,...SOFT]){
  const r=R[n]=await measure(n);
  const lim=FLAT.includes(n)?.02:.05;
  ok(n+': mean alpha error '+r.mae.toFixed(4)+' <= '+lim,r.mae<=lim,r.mae);
  ok(n+': nothing outside the shape (+2px) with alpha > 0.1 ('+r.outside+' px)',r.outside<=(n==='jpegColour'?20:6),r.outside);
  if(!/^paper/.test(n)){
    const lim2=SOFT.includes(n)?3:1.5;
    /* 3.50.0: brandCan uses the can cut-out, whose new photo (3.48.0) has real water drops on a lighter rim: its edges measure ~16.3 (was under 14) */
    ok(n+': composite on black and magenta matches the truth (mean '+r.halo['#000000'].all.toFixed(2)+' / '+r.halo['#ff00ff'].all.toFixed(2)+' of 255, edges '+r.halo['#ff00ff'].edge.toFixed(1)+')',r.halo['#000000'].all<=lim2&&r.halo['#ff00ff'].all<=lim2&&r.halo['#ff00ff'].edge<=(n==='jpegColour'?22:n==='brandCan'?18:14)&&r.halo['#000000'].edge<=(n==='jpegColour'?22:n==='brandCan'?18:14),r.halo);
  }
}
ok('wordmark: letter counters cleared with holes:true (mean alpha '+R.wordmark.holeAlpha?.toFixed(3)+', '+R.wordmark.holes+' holes)',R.wordmark.holes>=2&&R.wordmark.holeAlpha<=.05,R.wordmark);
ok('brand logo: counters cleared with holes:true ('+R.brandLogo.holeAlpha?.toFixed(3)+')',R.brandLogo.holes>=2&&R.brandLogo.holeAlpha<=.06,R.brandLogo);
ok('badge: white text and ring inside a red badge are kept with holes:true ('+(R.badge.whiteKept*100).toFixed(1)+'%)',R.badge.whiteN>1000&&R.badge.whiteKept>=.9,R.badge);
ok('white logo on dark ground: counters of the O cleared, logo intact',R.whiteOnDark.mae<=.02);
ok('thin 1-2 px strokes survive ('+(R.thin.strokeKeep*100).toFixed(1)+'% of stroke pixels above 0.5)',R.thin.strokeKeep>=.9,R.thin);
ok('JPEG artefacts: ringing leaves no dust ('+R.jpeg.outside+' / '+R.jpegColour.outside+' px outside)',R.jpeg.outside<=6&&R.jpegColour.outside<=20);
const keep=await measure('wordmark',{holes:false});
ok('holes:false keeps every enclosed area (mean counter alpha '+keep.holeAlpha?.toFixed(3)+')',keep.holeAlpha>=.95,keep);
const keepB=await measure('badge',{holes:false});
ok('holes:false on the badge keeps its white text too',keepB.whiteKept>=.9,keepB);
const keepL=await measure('brandLogo',{holes:false});
ok('holes:false on the brand logo keeps the counters',keepL.holeAlpha>=.95,keepL);
/* 3.20.0 keep the inside (holes:false, the add flow's default): only the ground joined to the picture's edge goes */
const KI={};
for(const n of ['cup','cupJpeg','greyInk','gapRing','product']) KI[n]=await measure(n,{holes:false});
ok('keep inside: a white cup with a dark outline keeps its white body, heart and saucer ('+(KI.cup.whiteKept*100).toFixed(2)+'% of white kept, mae '+KI.cup.mae.toFixed(4)+')',KI.cup.whiteKept>=.995&&KI.cup.mae<=.01&&KI.cup.outside<=6,KI.cup);
ok('keep inside: the same cup as a JPEG keeps its white inside too ('+(KI.cupJpeg.whiteKept*100).toFixed(2)+'%, '+KI.cupJpeg.outside+' px outside)',KI.cupJpeg.whiteKept>=.99&&KI.cupJpeg.mae<=.01&&KI.cupJpeg.outside<=20,KI.cupJpeg);
ok('keep inside: grey and light grey parts stay solid and keep their colour (lost '+(KI.greyInk.solidLost*100).toFixed(2)+'%, colour change '+KI.greyInk.colourErr.toFixed(2)+')',KI.greyInk.solidLost<=.01&&KI.greyInk.colourErr<=3&&KI.greyInk.mae<=.01,KI.greyInk);
ok('keep inside: a thin outline with a small gap does not let the outside in ('+(KI.gapRing.whiteKept*100).toFixed(1)+'% of the white disc kept, '+KI.gapRing.run?.gaps+' gap found)',KI.gapRing.whiteKept>=.98&&KI.gapRing.run?.gaps>=1&&KI.gapRing.outside<=6,KI.gapRing);
ok('keep inside: a can keeps its light grey cap and white label solid ('+(KI.product.solidLost*100).toFixed(2)+'% lost)',KI.product.solidLost<=.01&&KI.product.whiteKept>=.995,KI.product);
ok('keep inside: its soft shadow is still found and stays see-through (black '+KI.product.halo['#000000'].all.toFixed(2)+', magenta '+KI.product.halo['#ff00ff'].all.toFixed(2)+', '+KI.product.run?.shadow+' px)',KI.product.run?.shadow>3000&&KI.product.halo['#000000'].all<=3&&KI.product.halo['#ff00ff'].all<=3&&KI.product.mae<=.02,KI.product);
const KO={}; for(const n of ['wordmark','badge','thin','jpeg','jpegColour','shadow','paperColour','brandLogo']) KO[n]=await measure(n,{holes:false});
ok('keep inside: the outside is still clean on the old cases ('+Object.entries(KO).map(([k,v])=>k+' '+v.outsideOpen).join(', ')+' px)',Object.entries(KO).every(([k,v])=>v.outsideOpen<=(k==='jpegColour'||k==='paperColour'?25:8)),Object.fromEntries(Object.entries(KO).map(([k,v])=>[k,v.outsideOpen])));
ok('keep inside: letter holes, a badge\'s white text and grey parts are kept with holes:false',KO.wordmark.holeAlpha>=.95&&KO.badge.whiteKept>=.9&&KO.thin.strokeKeep>=.9,{w:KO.wordmark.holeAlpha,b:KO.badge.whiteKept,t:KO.thin.strokeKeep});
/* spots: a tap clears or keeps the inside area under it; the last tap on an area wins; a tap on the picture itself does nothing */
const SP=await pg.evaluate(async()=>{ const c=await CutoutCases.make('cup'), W=c.img.width-1, H=c.img.height-1, at=(x,y)=>[x/W,y/H];
  const run=async o=>{ const r=await StudioCutoutPro.run(c.img,Object.assign({mode:'logo',holes:false},o)), x=r.getContext('2d'), a=(px,py)=>x.getImageData(px,py,1,1).data[3]; return {body:a(500,420),saucer:a(500,540),heart:a(500,300),top:a(500,210),info:{inside:r.info.inside,cleared:r.info.cleared,spots:r.info.spots}}; };
  return {base:await run({}),one:await run({spots:[{at:at(500,420),clear:true}]}),back:await run({spots:[{at:at(500,420),clear:true},{at:at(500,420),clear:false}]}),onInk:await run({spots:[{at:at(500,300),clear:true},{at:at(420,301),clear:true}]}),
    holesKeep:await run({holes:true,spots:[{at:at(500,420),clear:false}]}),shadowOff:await (async()=>{ const p=await CutoutCases.make('product'); const a=await StudioCutoutPro.run(p.img,{mode:'logo',holes:false}), b=await StudioCutoutPro.run(p.img,{mode:'logo',holes:false,shadow:false});
      const semi=cv=>{ const d=cv.getContext('2d').getImageData(0,560,cv.width,60).data; let k=0; for(let i=3;i<d.length;i+=4) if(d[i]>12&&d[i]<243) k++; return k; }; return {on:semi(a),off:semi(b)}; })()}; });
ok('spots: by default every inside area stays (body, saucer, heart, '+SP.base.info.inside+' areas)',SP.base.body===255&&SP.base.saucer===255&&SP.base.heart===255&&SP.base.top===255&&SP.base.info.inside>=4&&SP.base.info.cleared===0,SP.base);
ok('spots: a tap clears the inside area under it and nothing else',SP.one.body===0&&SP.one.saucer===255&&SP.one.top===255&&SP.one.info.cleared===1&&SP.one.info.spots.join()==='1',SP.one);
ok('spots: tapping the same area again keeps it (the last tap wins)',SP.back.body===255&&SP.back.info.cleared===0,SP.back);
ok('spots: a tap on the picture itself (the heart is enclosed by the band; the band is ink) clears only an inside area',SP.onInk.body===255&&SP.onInk.info.spots.length===2,SP.onInk);
ok('spots: with holes:true a tap with clear:false keeps an area that would be cleared',SP.holesKeep.body===255&&SP.holesKeep.saucer===0,SP.holesKeep);
ok('shadow:false removes the soft shadow under the can ('+SP.shadowOff.on+' see-through px with it, '+SP.shadowOff.off+' without)',SP.shadowOff.on>2000&&SP.shadowOff.off<SP.shadowOff.on/10,SP.shadowOff);

/* tolerance: higher removes at least as much */
const tl=await pg.evaluate(async()=>{ const c=await CutoutCases.make('paper'),f=async t=>{ const o=await StudioCutoutPro.run(c.img,{mode:'logo',tolerance:t}),d=o.getContext('2d').getImageData(0,0,o.width,o.height).data; let s=0; for(let i=3;i<d.length;i+=4) s+=d[i]; return s; }; return [await f(10),await f(50),await f(90)]; });
ok('tolerance is monotonic (alpha mass '+tl.map(v=>Math.round(v/255)).join(' >= ')+')',tl[0]>=tl[1]-255&&tl[1]>=tl[2]-255,tl);

/* analyse + auto + keep + trim + speed */
const an=await pg.evaluate(async()=>{ const o={}; for(const n of ['wordmark','gradient','shadow','paper','brandCan']){ const c=await CutoutCases.make(n); o[n]=await StudioCutoutPro.analyse(c.img); }
  const img=await new Promise((r,j)=>{ const i=new Image(); i.onload=()=>r(i); i.onerror=j; i.src='../brands/1stchoice/samples/hand.jpg'; }); o.photo=await StudioCutoutPro.analyse(img); return o; });
ok('analyse: flat logo grounds suggest logo, white bg found',['wordmark','gradient','shadow','paper','brandCan'].every(k=>an[k].suggest==='logo'&&an[k].flat)&&an.wordmark.bg.every(v=>v>245)&&an.wordmark.w===1000&&an.wordmark.h===640,an);
ok('analyse: a busy photo suggests photo',an.photo.suggest==='photo'&&!an.photo.flat,an.photo);
const tr=await pg.evaluate(async()=>{
  const c=document.createElement('canvas'); c.width=300; c.height=200; const x=c.getContext('2d'); x.fillStyle='#e23'; x.beginPath(); x.arc(150,100,60,0,7); x.fill();
  const before=x.getImageData(0,0,300,200).data, a=await StudioCutoutPro.analyse(c), o=await StudioCutoutPro.run(c,{mode:'auto'}), after=o.getContext('2d').getImageData(0,0,o.width,o.height).data;
  let same=o.width===300&&o.height===200; for(let i=0;i<before.length&&same;i++) if(before[i]!==after[i]) same=false;
  const t0=StudioCutoutPro.trim(c), t5=StudioCutoutPro.trim(c,5), empty=document.createElement('canvas'); empty.width=50; empty.height=40;
  const full=document.createElement('canvas'); full.width=20; full.height=20; full.getContext('2d').fillRect(0,0,20,20);
  return {a,same,t0:[t0.width,t0.height],t5:[t5.width,t5.height],emptySame:StudioCutoutPro.trim(empty)===empty,fullSame:StudioCutoutPro.trim(full)===full,notCopy:t0!==c}; });
ok('already-transparent input: analyse says keep, auto run returns it unchanged',tr.a.hasAlpha&&tr.a.suggest==='keep'&&tr.same,tr);
ok('trim: box is exact, pad adds px, nothing to trim returns the same canvas',tr.t0[0]>=118&&tr.t0[0]<=122&&tr.t0[1]>=118&&tr.t0[1]<=122&&tr.t5[0]===tr.t0[0]+10&&tr.t5[1]===tr.t0[1]+10&&tr.emptySame&&tr.fullSame&&tr.notCopy,tr);
const big=await pg.evaluate(async()=>{ const c=await CutoutCases.make('jpegColour'), k=document.createElement('canvas'); k.width=2000; k.height=2000; const x=k.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,2000,2000); x.drawImage(c.img,0,180,2000,1640);
  const t0=performance.now(), o=await StudioCutoutPro.run(k,{mode:'logo'}); const ms=performance.now()-t0; const d=o.getContext('2d').getImageData(0,0,o.width,o.height).data; let tr=0,op=0; for(let i=3;i<d.length;i+=4){ if(d[i]<5) tr++; else if(d[i]>250) op++; }
  const t1=performance.now(); const big=document.createElement('canvas'); big.width=3000; big.height=1500; const bx=big.getContext('2d'); bx.fillStyle='#fff'; bx.fillRect(0,0,3000,1500); bx.drawImage(c.img,0,0,3000,1500); const o2=await StudioCutoutPro.run(big,{mode:'logo'});
  return {ms:Math.round(ms),w:o.width,h:o.height,tr,op,cap:[o2.width,o2.height]}; });
ok('a 2000x2000 logo finishes in under 3 s ('+big.ms+' ms) with transparent and opaque areas',big.ms<3000&&big.w===2000&&big.tr>1e5&&big.op>1e5,big);
ok('input larger than 2048 is capped on the long side',big.cap[0]===2048&&big.cap[1]===1024,big.cap);
ok('a UI-friendly progress text is reported',await pg.evaluate(async()=>{ const t=[]; const c=await CutoutCases.make('wordmark'); await StudioCutoutPro.run(c.img,{mode:'logo',onProgress:s=>t.push(s)}); return t.length>0&&t.every(s=>typeof s==='string'); }));
const tiny=await pg.evaluate(async()=>{ const o=[]; for(const [w,h] of [[1,1],[8,8],[40,12],[300,3]]){ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,w,h); x.fillStyle='#000'; x.fillRect(w>>2,0,Math.max(1,w>>1),h); try{ const r=await StudioCutoutPro.run(c,{mode:'logo'}); o.push([r.width,r.height]); }catch(e){ o.push(String(e)); } }
  const c=await CutoutCases.make('wordmark'); const a=await StudioCutoutPro.run(c.img,{mode:'auto'}); o.push([a.width,a.height]); return o; });
ok('tiny images and auto mode work (sizes kept)',JSON.stringify(tiny)===JSON.stringify([[1,1],[8,8],[40,12],[300,3],[1000,640]]),tiny);
/* the UI never freezes while the worker thinks */
const frames=await pg.evaluate(async()=>{ const gaps=[]; let last=performance.now(),go=true; const f=t=>{ gaps.push(t-last); last=t; if(go) requestAnimationFrame(f); }; requestAnimationFrame(f);
  const k=document.createElement('canvas'); k.width=2000; k.height=2000; const x=k.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,2000,2000); x.fillStyle='#000'; x.font='900 500px sans-serif'; x.fillText('Logo',100,1000);
  await StudioCutoutPro.run(k,{mode:'logo'}); go=false; return {n:gaps.length,worst:Math.max(...gaps)}; });
ok('logo mode keeps the page drawing (longest frame gap '+Math.round(frames.worst)+' ms over '+frames.n+' frames)',frames.n>3&&frames.worst<400,frames);

/* photo mode: local model, same files as the existing remover */
const ph=await pg.evaluate(async()=>{
  const ld=s=>new Promise((r,j)=>{ const i=new Image(); i.onload=()=>r(i); i.onerror=j; i.src=s; });
  const img=await ld('../tests/fixtures/cutout-can.jpg'), al=await ld('../tests/fixtures/cutout-can-alpha.png'), W=img.naturalWidth,H=img.naturalHeight;
  const g=document.createElement('canvas'); g.width=W; g.height=H; const gx=g.getContext('2d'); gx.drawImage(al,0,0,W,H); const gd=gx.getImageData(0,0,W,H).data;
  const near=new Uint8Array(W*H); for(let y=4;y<H-4;y++) for(let x=4;x<W-4;x++){ const i=(y*W+x)*4; for(const [dx,dy] of [[-4,0],[4,0],[0,-4],[0,4]]) if((gd[((y+dy)*W+x+dx)*4]>127)!==(gd[i]>127)){ near[y*W+x]=1; break; } }
  const score=c=>{ const d=c.getContext('2d').getImageData(0,0,W,H).data; let I=0,U=0,e=0,n=0,tr=0,op=0,gs=0,gn=0;
    for(let i=0;i<W*H;i++){ const a=d[i*4+3]/255,t=gd[i*4]/255; if(a>.5&&t>.5) I++; if(a>.5||t>.5) U++; if(near[i]){ e+=Math.abs(a-t); n++; } if(a<.02) tr++; if(a>.98) op++; }
    for(let y=2;y<H-2;y++) for(let x=2;x<W-2;x++){ const i=(y*W+x)*4+3; const a=d[i]>127; if(a!==(d[i-4]>127)||a!==(d[i+4]>127)||a!==(d[i-W*4]>127)||a!==(d[i+W*4]>127)){ gs+=Math.max(Math.abs(d[i+4]-d[i-4]),Math.abs(d[i+W*4]-d[i-W*4]))/255; gn++; } }
    return {iou:I/U,bandErr:e/n,tr,op,sharp:gs/Math.max(1,gn),w:c.width,h:c.height}; };
  const t0=performance.now(); const notes=[]; const a=await StudioCutoutPro.run(img,{mode:'photo',onProgress:s=>notes.push(s)}); const ms=performance.now()-t0; const o=await StudioCutoutPro.run(img,{mode:'photo',raw:true});   /* BSR Part 7: the model's own mask (what the archived one-tap cutout.js gave) */
  /* 3.20.0 keep the inside: with holes:false the whole silhouette is solid (only its rim stays soft) */
  const k=await StudioCutoutPro.run(img,{mode:'photo',holes:false}), kd=k.getContext('2d').getImageData(0,0,W,H).data; let core=0,soft=0;
  for(let y=6;y<H-6;y++) for(let x=6;x<W-6;x++){ let inn=true; for(let dy=-6;dy<=6&&inn;dy+=2) for(let dx=-6;dx<=6;dx+=2) if(gd[((y+dy)*W+x+dx)*4]<=127){ inn=false; break; } if(!inn) continue; core++; if(kd[(y*W+x)*4+3]<250) soft++; }
  return {pro:score(a),old:score(o),keep:Object.assign(score(k),{core,soft}),ms:Math.round(ms),notes,W,H}; });
ok('photo: a canvas of the right size with transparent and opaque areas ('+ph.pro.w+'x'+ph.pro.h+', '+ph.ms+' ms)',ph.pro.w===ph.W&&ph.pro.h===ph.H&&ph.pro.tr>1e4&&ph.pro.op>1e4,ph.pro);
ok('photo: IoU against the known can alpha >= 0.97 ('+ph.pro.iou.toFixed(4)+')',ph.pro.iou>=.97,ph.pro);
ok('photo: edge band error is lower than the raw model mask ('+ph.pro.bandErr.toFixed(3)+' vs '+ph.old.bandErr.toFixed(3)+')',ph.pro.bandErr<ph.old.bandErr,ph);
ok('photo: edge sharpness (mean alpha gradient on the boundary) is higher than the raw model mask ('+ph.pro.sharp.toFixed(3)+' vs '+ph.old.sharp.toFixed(3)+')',ph.pro.sharp>ph.old.sharp,ph);
ok('photo: reports progress text',ph.notes.length>0,ph.notes);
ok('photo, keep the inside: nothing inside the silhouette is see-through ('+ph.keep.soft+' of '+ph.keep.core+' inner px under 250) and IoU stays >= 0.97 ('+ph.keep.iou.toFixed(4)+')',ph.keep.core>1e4&&ph.keep.soft<=ph.keep.core*.001&&ph.keep.iou>=.97,ph.keep);
/* photo mode taps: a ring's hole is kept (filled) by default, a tap clears it, a tap on the ring changes nothing */
const ring=await pg.evaluate(async()=>{ const k=document.createElement('canvas'); k.width=800; k.height=600; const x=k.getContext('2d'); let s=7; const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  x.fillStyle='#c9d6c2'; x.fillRect(0,0,800,600); for(let i=0;i<60;i++){ x.fillStyle=`hsl(${rnd()*360},30%,${55+rnd()*25}%)`; x.beginPath(); x.arc(rnd()*800,rnd()*600,20+rnd()*60,0,7); x.fill(); }
  x.lineWidth=90; x.strokeStyle='#e0762b'; x.beginPath(); x.arc(400,300,170,0,7); x.stroke(); x.lineWidth=8; x.strokeStyle='#8a3d10'; for(const r of [215,125]){ x.beginPath(); x.arc(400,300,r,0,7); x.stroke(); }
  const at=(px,py)=>[px/799,py/599], run=async o=>{ const c=await StudioCutoutPro.run(k,Object.assign({mode:'photo'},o)), d=c.getContext('2d'), a=(px,py)=>d.getImageData(px,py,1,1).data[3]; return {hole:a(400,300),ring:a(400,130),out:a(30,30),info:c.info}; };
  return {model:await run({}),keep:await run({holes:false}),tap:await run({holes:false,spots:[{at:at(400,300),clear:true}]}),miss:await run({holes:false,spots:[{at:at(400,130),clear:true}]}),all:await run({holes:'all'})}; });
ok('photo taps: the model sees the ring\'s hole; keep the inside fills it',ring.model.hole===0&&ring.keep.hole===255&&ring.keep.ring===255&&ring.keep.out===0&&ring.keep.info.inside>=1,ring);
ok('photo taps: a tap clears the hole, a tap on the ring itself misses, Clear all clears it',ring.tap.hole===0&&ring.tap.info.spots.join()==='1'&&ring.tap.info.cleared>=1&&ring.miss.hole===255&&ring.miss.info.spots.join()==='0'&&ring.all.hole===0&&ring.all.ring===255,ring);
/* 3.22.0 edges: the model's outline is kept per picture (key), Strength moves a photo's edge, cleaner edges, a picked ground inside a frame goes */
const ed=await pg.evaluate(async()=>{
  const ld=s=>new Promise((r,j)=>{ const i=new Image(); i.onload=()=>r(i); i.onerror=j; i.src=s; }); const img=await ld('../tests/fixtures/cutout-can.jpg');
  const mass=c=>{ const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let m=0; for(let i=3;i<d.length;i+=4) m+=d[i]; return m/255; };
  const same=(a,b)=>{ const x=a.getContext('2d').getImageData(0,0,a.width,a.height).data, y=b.getContext('2d').getImageData(0,0,b.width,b.height).data; if(x.length!==y.length) return false; for(let i=0;i<x.length;i++) if(x[i]!==y[i]) return false; return true; };
  const key='t'+Date.now(); let t=performance.now(); const a50=await StudioCutoutPro.run(img,{mode:'photo',holes:false,key}); const first=performance.now()-t;
  t=performance.now(); const b50=await StudioCutoutPro.run(img,{mode:'photo',holes:false,key}); const again=performance.now()-t;
  const a80=await StudioCutoutPro.run(img,{mode:'photo',holes:false,key,tolerance:80}), a20=await StudioCutoutPro.run(img,{mode:'photo',holes:false,key,tolerance:20}), plain=await StudioCutoutPro.run(img,{mode:'photo',holes:false});
  return {first:Math.round(first),again:Math.round(again),same:same(a50,b50),samePlain:same(a50,plain),m50:mass(a50),m80:mass(a80),m20:mass(a20)}; });
ok('photo: the outline is kept for the same picture (again in '+ed.again+' ms vs '+ed.first+' ms) with the same pixels as a fresh run',ed.same&&ed.samePlain&&ed.again<ed.first*.8,ed);
ok('photo Strength: more trims the edge, less keeps more, 50 is the model\'s edge (alpha mass '+[ed.m20,ed.m50,ed.m80].map(Math.round).join(' > ')+')',ed.m20>ed.m50&&ed.m50>ed.m80&&ed.m80>ed.m50*.95,ed);
const cl=await pg.evaluate(async()=>{ const out={}; for(const [name,mode] of [['brandCan','photo'],['phoneLogo','photo'],['paperColour','logo']]){ const c=await CutoutCases.make(name), W=c.truth.width, H=c.truth.height, T=c.truth.getContext('2d').getImageData(0,0,W,H).data;
  const err=async o=>{ const r=await StudioCutoutPro.run(c.img,Object.assign({mode,holes:false},o)), d=r.getContext('2d').getImageData(0,0,W,H).data; let e=0,n=0;
    for(let y=3;y<H-3;y++) for(let x=3;x<W-3;x++){ const i=y*W+x, ta=T[i*4+3]>127; let edge=false; for(const q of [i-3,i+3,i-3*W,i+3*W]) if((T[q*4+3]>127)!==ta){ edge=true; break; } if(edge){ e+=Math.abs(d[i*4+3]-T[i*4+3])/255; n++; } } return +(e/n).toFixed(4); };
  out[name]={on:await err({}),off:await err({clean:false})}; } return out; });
ok('clean edges: a light rim along the edge goes, closer to the truth ('+Object.entries(cl).map(([k,v])=>k+' '+v.off+' -> '+v.on).join(', ')+')',Object.values(cl).every(v=>v.on<v.off*.97),cl);
const fr=await pg.evaluate(async()=>{ const k=document.createElement('canvas'); k.width=600; k.height=400; const x=k.getContext('2d'); x.fillStyle='#efe8d8'; x.fillRect(0,0,600,400); x.strokeStyle='#2f8f8a'; x.lineWidth=60; x.strokeRect(30,30,540,340); x.fillStyle='#c8321e'; x.beginPath(); x.roundRect(180,120,240,160,30); x.fill();
  const r=await StudioCutoutPro.run(k,{mode:'logo',holes:false,ground:[[239,232,216]],seeds:[[100/599,200/399]]}), d=r.getContext('2d'), a=(px,py)=>d.getImageData(px,py,1,1).data[3]; return {cream:a(100,200),frame:a(10,200),red:a(300,200)}; });
ok('Pick the background: a picked ground inside a frame is removed with holes:false (3.20.0 kept it)',fr.cream===0&&fr.frame===255&&fr.red===255,fr);
/* BSR Part 7: photo mode on busy grounds (hair, a product, a logo), with the hair matte against the same run without it */
const BZ=await pg.evaluate(async()=>{ const out={};
  for(const name of ['hair','productBusy','logoBare','logoBusy']){ const c=await CutoutCases.make(name), W=c.truth.width, H=c.truth.height, T=c.truth.getContext('2d').getImageData(0,0,W,H).data;
    const m=async o=>{ const r=await StudioCutoutPro.run(c.img,Object.assign({mode:'photo',holes:false},o)), d=r.getContext('2d').getImageData(0,0,W,H).data; let e=0,I=0,U=0,be=0,bn=0;
      for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x, a=d[i*4+3]/255, t=T[i*4+3]/255; e+=Math.abs(a-t); if(a>.5&&t>.5) I++; if(a>.5||t>.5) U++;
        let band=T[i*4+3]>5&&T[i*4+3]<250; if(!band&&x>=4&&y>=4&&x<W-4&&y<H-4){ const v=T[i*4+3]>127; for(const q of [i-4,i+4,i-4*W,i+4*W]) if((T[q*4+3]>127)!==v){ band=true; break; } } if(band){ be+=Math.abs(a-t); bn++; } }
      return {mae:+(e/(W*H)).toFixed(4),iou:+(I/U).toFixed(4),band:+(be/bn).toFixed(4)}; };
    out[name]={on:await m({}),off:await m({matte:false}),auto:(await StudioCutoutPro.analyse(c.img)).suggest}; }
  return out; });
ok('hair on a busy ground: the matte lets the ground between strands go (mae '+BZ.hair.off.mae+' -> '+BZ.hair.on.mae+', edge band '+BZ.hair.off.band+' -> '+BZ.hair.on.band+', IoU '+BZ.hair.off.iou+' -> '+BZ.hair.on.iou+')',BZ.hair.on.mae<BZ.hair.off.mae*.93&&BZ.hair.on.band<BZ.hair.off.band*.93&&BZ.hair.on.iou>BZ.hair.off.iou,BZ.hair);
ok('a product on a busy ground: IoU >= 0.98 ('+BZ.productBusy.on.iou+'), the matte changes nothing worse',BZ.productBusy.on.iou>=.98&&BZ.productBusy.on.mae<=BZ.productBusy.off.mae+.001,BZ.productBusy);
ok('a logo on a busy ground (bare letters / on a sticker): IoU >= 0.97 ('+BZ.logoBare.on.iou+' / '+BZ.logoBusy.on.iou+')',BZ.logoBare.on.iou>=.97&&BZ.logoBusy.on.iou>=.97,{a:BZ.logoBare,b:BZ.logoBusy});
ok('Auto picks Photo for every busy ground ('+['hair','productBusy','logoBare','logoBusy'].map(k=>k+' '+BZ[k].auto).join(', ')+')',['hair','productBusy','logoBare','logoBusy'].every(k=>BZ[k].auto==='photo'),BZ);
ok('no page errors',errs.length===0,errs);
await b.close();
const fails=res.filter(r=>r.startsWith('FAIL')); console.log(res.join('\n')); console.log('\n'+(res.length-fails.length)+' passed, '+fails.length+' failed'); process.exit(fails.length?1:0);
