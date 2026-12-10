/* Studio 3.29.0: Crop and rotate a picture before its background is removed (Team assets → Add → Background → Crop).
   The crop view: the whole picture with a frame (drag across it for a new frame, corners and edges resize, inside moves, arrow keys
   move and Shift + arrows resize), Rotate (a quarter turn clockwise, the frame turns too), Reset, ✕ Cancel, Done. Done cuts the
   picture again from the full-size file (a small logo in a big photo keeps every pixel), suggests Logo/Photo again for the cut
   picture when nothing was chosen, and moves the inside taps, picked colours and Touch up strokes with the picture. Back and Escape
   keep the frame (like Done, as in Touch up). Edit picture can crop too: Save then keeps the new crop as the original.
   Also 3.29.0: the remover's soft-shadow count ignores the faint edge ring, so a big flat logo gets no "Keep the soft shadow" switch.
   Phone 390×844 touch (light + dark), 360×640, desktop 1280×800. Server on :8080 (or BASE=...). Exit code 1 on any FAIL. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const stub=fs.readFileSync(new URL('fixtures/cutout-pro-stub.js',import.meta.url),'utf8');
const TMP=(process.env.TMPDIR||'/tmp')+'/team-crop'; fs.mkdirSync(TMP,{recursive:true});
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,260)+')':'')); };
const t0=Date.now(), b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n')[0]); process.exit(1); });
const near=(a,b,t)=>Math.abs(a-b)<=t;
async function mk(vp,theme,real){
  const ctx=await b.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:1,isMobile:!!vp.touch,hasTouch:!!vp.touch,serviceWorkers:'block',colorScheme:theme||'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  if(!real) await ctx.route(/assets\/cutout-pro\.js/,r=>r.fulfill({contentType:'application/javascript',body:stub}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); const N=vp.name+(theme==='dark'?' dark':'')+': ';
  pg.on('pageerror',e=>errs.push(N+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource|ERR_|navigator\.vibrate/.test(m.text())) errs.push(N+m.text()); });
  await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio&&Studio.lazy&&window.StudioCloud,null,{timeout:20000});
  return {ctx,pg,N,cdp:vp.touch?await ctx.newCDPSession(pg):null};
}
/* the pictures (no words in them) */
const DRAW={
  /* a phone screenshot: a dark status bar, the badge on white, a red sticker, a grey bottom bar */
  shot:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#1c1c1e";x.fillRect(0,0,w,90);x.fillStyle="#fff";x.fillRect(40,34,90,22);x.fillRect(760,34,100,22);x.fillStyle="#0a7d3b";x.beginPath();x.roundRect(210,430,480,280,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(450,570,60,0,7);x.fill();x.fillStyle="#e03131";x.beginPath();x.arc(780,1060,70,0,7);x.fill();x.fillStyle="#f1f3f5";x.fillRect(0,1150,w,50);x.fillStyle="#868e96";x.fillRect(60,1165,180,20);x.fillRect(660,1165,180,20);',
  /* a big photo with a small logo in the middle */
  big:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#0a7d3b";x.fillRect(1350,900,300,200);x.fillStyle="#fff";x.fillRect(1480,980,40,40);',
  /* a sideways picture: a red mark in its top-left corner */
  side:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#e03131";x.fillRect(0,0,100,100);x.fillStyle="#2040d0";x.fillRect(150,250,100,100);',
  /* a ring: one inside area */
  ring:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#0a7d3b";x.beginPath();x.roundRect(60,60,w-120,h-120,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(w/2,h/2,60,0,7);x.fill();'
};
const SIZE={shot:[900,1200],big:[3000,2000],side:[400,600],ring:[600,400]};
async function files(pg){ const out={};
  for(const [k,src] of Object.entries(DRAW)){ const [w,h]=SIZE[k]; out[k]=TMP+'/'+k+'.png'; if(fs.existsSync(out[k])) continue;
    const b64=await pg.evaluate(([w,h,src])=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); new Function('x','w','h',src)(x,w,h); return c.toDataURL('image/png').split(',')[1]; },[w,h,src]);
    fs.writeFileSync(out[k],Buffer.from(b64,'base64')); }
  return out; }
async function openLib(pg){ await pg.evaluate(async()=>{ const T=await Studio.lazy('teamassets',{css:true,global:'StudioTeamAssets'}); T.open({brand:'1stchoice',mode:'manage'}); });
  await pg.waitForSelector('.ta-dlg[open]'); await pg.waitForFunction(()=>!document.querySelector('#taBody .ta-skel'),null,{timeout:10000}).catch(()=>{}); await pg.waitForTimeout(300); }
async function addFile(pg,f){ await pg.evaluate(()=>{ const i=document.querySelector('#taFile'); if(i) i.value=''; }); await pg.setInputFiles('#taFile',[f]);
  await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000}); await pg.waitForTimeout(250); }
const mode=pg=>pg.evaluate(()=>(document.querySelector('.ta-seg [aria-pressed="true"]')||{}).dataset?.mode||null);
const prev=pg=>pg.evaluate(()=>{ const c=document.querySelector('#taPrev'); return c?{w:c.width,h:c.height}:null; });
const cropOpen=async(pg,tap)=>{ await tap('#taCrop'); await pg.waitForSelector('.cc-box',{timeout:8000}); await pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'),null,{timeout:3000}).catch(()=>{}); await pg.waitForTimeout(150); };
const pic=pg=>pg.evaluate(()=>{ const r=document.querySelector('.cc-pic').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; });
const frame=pg=>pg.evaluate(()=>{ const p=document.querySelector('.cc-pic').getBoundingClientRect(), r=document.querySelector('.cc-box').getBoundingClientRect(); const f=v=>+v.toFixed(4); return {x:f((r.left-p.left)/p.width),y:f((r.top-p.top)/p.height),w:f(r.width/p.width),h:f(r.height/p.height)}; });
const sameF=(a,b,t)=>['x','y','w','h'].every(k=>near(a[k],b[k],t));
/* a drag with one finger (touch, through CDP) or the mouse */
async function drag(S,x0,y0,x1,y1){ const {pg,cdp}=S; const n=12;
  if(cdp){ const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts}); await T('touchStart',[{x:x0,y:y0}]); for(let i=1;i<=n;i++) await T('touchMove',[{x:x0+(x1-x0)*i/n,y:y0+(y1-y0)*i/n}]); await T('touchEnd',[]); }
  else{ await pg.mouse.move(x0,y0); await pg.mouse.down(); for(let i=1;i<=n;i++) await pg.mouse.move(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n); await pg.mouse.up(); }
  await pg.waitForTimeout(120); }
const drawFrame=async(S,f)=>{ const p=await pic(S.pg); await drag(S,p.x+p.w*f.x,p.y+p.h*f.y,p.x+p.w*(f.x+f.w),p.y+p.h*(f.y+f.h)); };
const doneCrop=async(pg,tap)=>{ await tap('[data-cc="done"]'); await pg.waitForSelector('.cc-wrap',{state:'detached',timeout:8000}); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000}); await pg.waitForTimeout(300); };
/* what the library holds: the newest row, its files' sizes */
const lastRow=pg=>pg.evaluate(async()=>{ const rows=await StudioCloud.teamAssets('1stchoice'); const r=rows[0]; if(!r) return null; const dir=r.path.replace(/[^/]*$/,''), all=JSON.parse(localStorage.getItem('fakecloud')).files;
  const dims=async p=>{ const bl=await StudioCloud.download(p); const bm=await createImageBitmap(bl); const o={w:bm.width,h:bm.height}; bm.close(); return o; };
  const origs=Object.keys(all).filter(k=>k.startsWith(dir)&&/\/orig-/.test(k)).sort(); const out={id:r.id,path:r.path,w:r.w,h:r.h,full:await dims(r.path),origs};
  if(origs.length) out.orig=await dims(origs[origs.length-1]); return out; });
const addNow=async(pg,tap,name)=>{ await tap('#taNext'); await pg.waitForSelector('#taAN'); await pg.fill('#taAN',name); await pg.evaluate(()=>document.activeElement&&document.activeElement.blur());
  await tap('#taGo'); await pg.waitForFunction(()=>document.querySelector('#taAdd')?.hidden!==false||!!document.querySelector('[data-usenow]'),null,{timeout:15000}).catch(()=>{}); await pg.waitForTimeout(400);
  if(await pg.$('#taAdd:not([hidden]) [data-addback]')) await tap('#taAdd [data-addback]'); await pg.waitForTimeout(200); };

/* ================= phone 390×844, light: the whole flow ================= */
{ const vp={name:'phone',width:390,height:844,touch:true}; const S=await mk(vp,'light'), {pg,N}=S, tap=s=>pg.tap(s); const F=await files(pg);
  await openLib(pg); await addFile(pg,F.shot);
  /* the button */
  const cb=await pg.evaluate(()=>{ const b=document.querySelector('#taCrop'), r=b.getBoundingClientRect(), bar=b.closest('.ta-bar').getBoundingClientRect(), h=document.querySelector('#taAH'), st=document.querySelector('.ta-stage').getBoundingClientRect();
    return {t:b.textContent.trim(),h:r.height,right:r.right,txtR:b.querySelector('span').getBoundingClientRect().right,barR:bar.right,stR:st.right,clip:h.scrollWidth>h.clientWidth+1,title:b.title}; });
  ok(N+'Crop sits in the Background step’s top bar (44px+, its word ends where the picture ends, the title is not cut)',cb.t==='Crop'&&cb.h>=44&&cb.right<=cb.barR+1&&near(cb.txtR,cb.stR,3)&&!cb.clip&&/rotate/i.test(cb.title),cb);
  const m0=await mode(pg), p0=await prev(pg);
  ok(N+'before cropping, the busy edges of the screenshot make it suggest Photo',m0==='photo',m0);
  /* the crop view */
  await cropOpen(pg,tap);
  const v=await pg.evaluate(()=>{ const q=s=>document.querySelector(s), sm=[...document.querySelectorAll('.cc-wrap button')].filter(e=>{ const r=e.getBoundingClientRect(); return r.width&&(r.height<44||r.width<44); }).map(e=>e.textContent.trim()||e.getAttribute('aria-label'));
    return {title:q('#ccH').textContent,reset:q('[data-cc="reset"]').disabled,done:!q('[data-cc="done"]').disabled,small:sm,side:document.scrollingElement.scrollWidth>innerWidth,stage:q('.cc-stage').getBoundingClientRect().height,
      handles:[...document.querySelectorAll('.cc-h')].filter(h=>getComputedStyle(h).display!=='none').map(h=>Math.round(h.getBoundingClientRect().width))}; });
  ok(N+'the crop view opens: title Crop, Done ready, Reset off, every button 44px+, 48px handles, no sideways scroll',v.title==='Crop'&&v.reset&&v.done&&!v.small.length&&v.handles.length===8&&v.handles.every(w=>w>=48)&&!v.side&&v.stage>=300,v);
  let f=await frame(pg); ok(N+'the frame starts on the whole picture',sameF(f,{x:0,y:0,w:1,h:1},.005),f);
  const pr=await pic(pg); ok(N+'the whole picture shows (900×1200 → 3:4)',near(pr.w/pr.h,.75,.01),pr);
  /* drag across the picture: a new frame */
  const T={x:.19,y:.33,w:.62,h:.29};
  await drawFrame(S,T); f=await frame(pg);
  ok(N+'a drag across the picture draws a new frame there; Reset turns on',sameF(f,T,.012)&&!(await pg.isDisabled('[data-cc="reset"]')),f);
  /* a corner resizes */
  let bx=await pg.locator('.cc-se').boundingBox(); const f1=f, p1=await pic(pg);
  await drag(S,bx.x+24,bx.y+24,bx.x+24-40,bx.y+24-30); f=await frame(pg);
  ok(N+'the bottom-right corner resizes it (40×30 px smaller), the top-left stays',near(f.x,f1.x,.003)&&near(f.y,f1.y,.003)&&near(f.w,f1.w-40/p1.w,.012)&&near(f.h,f1.h-30/p1.h,.012),{f,f1});
  /* a short frame (about 150×90 px) keeps its top/bottom edge handles but hides the side ones, which would sit on the corners */
  const hv=await pg.evaluate(()=>['n','s','e','w'].map(k=>getComputedStyle(document.querySelector('.cc-'+k)).display!=='none'));
  ok(N+'a short frame hides only the side handles (top and bottom stay)',hv[0]&&hv[1]&&!hv[2]&&!hv[3],hv);
  /* an edge resizes one side */
  bx=await pg.locator('.cc-n').boundingBox(); const f2=f;
  await drag(S,bx.x+24,bx.y+24,bx.x+24,bx.y+24+20); f=await frame(pg);
  ok(N+'the top edge moves only the top',near(f.x,f2.x,.003)&&near(f.w,f2.w,.003)&&near(f.y,f2.y+20/p1.h,.012)&&near(f.y+f.h,f2.y+f2.h,.006),{f,f2});
  /* inside moves it, and it stops at the picture's edge */
  bx=await pg.locator('.cc-box').boundingBox(); const f3=f;
  await drag(S,bx.x+bx.width/2,bx.y+bx.height/2,bx.x+bx.width/2+400,bx.y+bx.height/2); f=await frame(pg);
  ok(N+'dragging inside moves it and it stops at the picture’s edge (same size)',near(f.x+f.w,1,.004)&&near(f.w,f3.w,.004)&&near(f.h,f3.h,.004)&&near(f.y,f3.y,.004),{f,f3});
  /* Rotate: the picture and the frame turn a quarter clockwise */
  const f4=f; await tap('[data-cc="turn"]'); await pg.waitForTimeout(250); let pr2=await pic(pg); f=await frame(pg);
  ok(N+'Rotate turns the picture (now 4:3) and the frame with it',near(pr2.w/pr2.h,1200/900,.015)&&sameF(f,{x:1-f4.y-f4.h,y:f4.x,w:f4.h,h:f4.w},.01),{f,f4,pr2});
  for(let i=0;i<3;i++){ await tap('[data-cc="turn"]'); await pg.waitForTimeout(200); }
  pr2=await pic(pg); f=await frame(pg); ok(N+'four turns bring the picture and the frame back',near(pr2.w/pr2.h,.75,.01)&&sameF(f,f4,.01),{f,f4});
  await tap('[data-cc="reset"]'); await pg.waitForTimeout(200); f=await frame(pg);
  ok(N+'Reset gives the whole picture back and turns itself off',sameF(f,{x:0,y:0,w:1,h:1},.005)&&await pg.isDisabled('[data-cc="reset"]'),f);
  /* ✕ = Cancel: nothing changes */
  await drawFrame(S,T); await tap('.cc-x'); await pg.waitForSelector('.cc-wrap',{state:'detached'}); await pg.waitForTimeout(300);
  ok(N+'✕ closes it and changes nothing (still Photo, same picture)',await mode(pg)==='photo'&&JSON.stringify(await prev(pg))===JSON.stringify(p0)&&await pg.evaluate(()=>document.activeElement&&document.activeElement.id)==='taCrop',{p0,now:await prev(pg)});
  /* Done: the cut picture, a new suggestion, the junk gone */
  await cropOpen(pg,tap); await drawFrame(S,T); const fT=await frame(pg); await doneCrop(pg,tap);
  const m1=await mode(pg), p2=await prev(pg);
  ok(N+'Done crops it: the cropped picture is a logo on white, so it now suggests Logo',m1==='logo',m1);
  ok(N+'the cut-out is only the badge now (the status bar, the sticker and the bottom bar are gone)',p2&&near(p2.w/p2.h,496/296,.04),p2);
  ok(N+'a flat logo that fills the picture gets no “Keep the soft shadow” switch',await pg.evaluate(()=>{ const s=document.querySelector('#taShRow'); return !s||s.hidden; }));
  /* opening it again shows the whole picture with the frame where it was */
  await cropOpen(pg,tap); f=await frame(pg); const pr3=await pic(pg);
  ok(N+'Crop again shows the whole picture with the same frame (it can be made bigger again)',sameF(f,fT,.004)&&near(pr3.w/pr3.h,.75,.01),{f,fT});
  await tap('.cc-x'); await pg.waitForSelector('.cc-wrap',{state:'detached'});
  /* add it: the original is the cropped part at full size, the picture has none of the junk */
  await addNow(pg,tap,'Badge');
  const row=await lastRow(pg);
  ok(N+'the asset is the badge alone (496×296) and its kept original is the cropped part at full size (about 558×348)',row&&near(row.full.w,496,3)&&near(row.full.h,296,3)&&row.orig&&near(row.orig.w,fT.w*900,2)&&near(row.orig.h,fT.h*1200,2),{row,fT});
  const junk=await pg.evaluate(async p=>{ const bm=await createImageBitmap(await StudioCloud.download(p)), c=document.createElement('canvas'); c.width=bm.width; c.height=bm.height; const x=c.getContext('2d'); x.drawImage(bm,0,0); const d=x.getImageData(0,0,c.width,c.height).data; let red=0,dark=0,grey=0;
    for(let i=0;i<d.length;i+=4){ if(d[i+3]<128) continue; const r=d[i],g=d[i+1],bl=d[i+2]; if(r>180&&g<90&&bl<90) red++; else if(r<60&&g<60&&bl<60) dark++; else if(Math.abs(r-134)<12&&Math.abs(g-142)<12&&Math.abs(bl-150)<12) grey++; } return {red,dark,grey}; },row.path);
  ok(N+'no red, dark or grey pixels from around the badge',junk.red===0&&junk.dark===0&&junk.grey===0,junk);

  /* a big photo: the crop is taken from the full-size file */
  await addFile(pg,F.big); await cropOpen(pg,tap); await drawFrame(S,{x:.4,y:.4,w:.2,h:.2}); const fB=await frame(pg); await doneCrop(pg,tap); await addNow(pg,tap,'Small logo');
  const big=await lastRow(pg);
  ok(N+'a crop of a 3000×2000 photo keeps every pixel: the original is the frame at full size (about 600×400, not 410×273 from the 2048 copy) and the logo stays 300×200',big&&big.orig&&near(big.orig.w,fB.w*3000,2)&&near(big.orig.h,fB.h*2000,2)&&big.orig.w>=560&&near(big.full.w,316,3)&&near(big.full.h,216,3),{big,fB});

  /* a sideways picture: Rotate + Done turns it for good */
  await addFile(pg,F.side); const ms=await mode(pg); await cropOpen(pg,tap); await tap('[data-cc="turn"]'); await pg.waitForTimeout(200); await doneCrop(pg,tap);
  const sd=await pg.evaluate(()=>{ const c=document.querySelector('#taPrev'), x=c.getContext('2d'), at=(u,v)=>[...x.getImageData(Math.round(u*(c.width-1)),Math.round(v*(c.height-1)),1,1).data]; return {w:c.width,h:c.height,tr:at(.96,.04),tl:at(.04,.04)}; });
  ok(N+'Rotate + Done turns the picture: 600×400 now, the red corner at the top right',near(sd.w/sd.h,1.5,.02)&&sd.tr[0]>200&&sd.tr[1]<80&&sd.tl[0]>240&&sd.tl[1]>240,{ms,sd});
  await tap('#taAdd [data-addback]'); await pg.waitForTimeout(250);

  /* the ring: an inside tap and a Touch up stroke move with the picture */
  await addFile(pg,F.ring);
  const cv=await pg.locator('#taPrev').boundingBox(); await pg.tap('#taPrev',{position:{x:cv.width/2,y:cv.height/2}}); await pg.waitForSelector('#taNext:not([disabled])'); await pg.waitForTimeout(300);
  const hint=()=>pg.evaluate(()=>(document.querySelector('#taInHint')||{}).textContent||'');
  const holeA=()=>pg.evaluate(()=>{ const c=document.querySelector('#taPrev'); return c.getContext('2d').getImageData(Math.round(c.width/2),Math.round(c.height/2),1,1).data[3]; });
  ok(N+'(ring) a tap clears the inside area',/cleared/.test(await hint())&&await holeA()===0,await hint());
  const opaque=()=>pg.evaluate(()=>{ const c=document.querySelector('#taPrev'), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>128) n++; return n; });
  const n0=await opaque();
  await tap('#taTouch'); await pg.waitForSelector('.ct-view'); await pg.waitForTimeout(300);
  const vb=await pg.locator('.ct-view').boundingBox();
  await drag(S,vb.x+vb.width*.2,vb.y+vb.height*.3,vb.x+vb.width*.2,vb.y+vb.height*.7);   /* a band down the ring's left side */
  await tap('[data-ct="done"]'); await pg.waitForSelector('.ct-wrap',{state:'detached'}); await pg.waitForTimeout(300);
  const n1=await opaque();
  ok(N+'(ring) a Touch up stroke erased part of it',n0-n1>n0*.03,{n0,n1});
  await cropOpen(pg,tap); await tap('[data-cc="turn"]'); await pg.waitForTimeout(200); await doneCrop(pg,tap);
  const n2=await opaque(), p3=await prev(pg);
  ok(N+'(ring) after Rotate + Done the inside area is still cleared (the tap turned with it)',/cleared/.test(await hint())&&await holeA()===0,await hint());
  ok(N+'(ring) and the erased band turned with it (same see-through area, “1 edit” still listed)',p3.h>p3.w&&Math.abs(n2-n1)<=n1*.02&&/1 edit/.test(await pg.textContent('.ta-tools')),{n1,n2,p3});
  /* a frame that leaves the inside area out drops the tap */
  await cropOpen(pg,tap); await drawFrame(S,{x:.02,y:.02,w:.45,h:.3}); await doneCrop(pg,tap);
  ok(N+'(ring) a frame without the inside area drops its tap (no inside hint left)',!/cleared/.test(await hint()),await hint());
  await tap('#taAdd [data-addback]'); await pg.waitForTimeout(250);

  /* Edit picture: crop an asset that is already in the library; Save keeps the crop as its new original */
  const ed0=await lastRow(pg); const id=ed0.id;
  await pg.tap(`[data-more="${id}"]`); await pg.waitForSelector('.ta-edit-dlg [data-editpic]'); await pg.waitForTimeout(250); await pg.tap('.ta-edit-dlg [data-editpic]');
  await pg.waitForFunction(()=>/Edit picture/.test(document.querySelector('#taAH')?.textContent||''),null,{timeout:10000}); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000});
  ok(N+'Edit picture has Crop too',await pg.isVisible('#taCrop'));
  await cropOpen(pg,tap); await drawFrame(S,{x:.15,y:.15,w:.4,h:.8}); const fE=await frame(pg); /* starts clear of the corner handles */ await doneCrop(pg,tap);
  await tap('#taNext'); await pg.waitForFunction(()=>document.querySelector('#taAdd')?.hidden,null,{timeout:15000}); await pg.waitForTimeout(300);
  const ed1=await lastRow(pg);
  ok(N+'Save with a new crop writes a new original from the frame (the old one stays for older designs)',ed1.path!==ed0.path&&ed1.origs.length===ed0.origs.length+1&&ed1.orig&&near(ed1.orig.w,fE.w*ed0.orig.w,2)&&near(ed1.orig.h,fE.h*ed0.orig.h,2),{ed0,ed1,fE});
  await pg.tap(`[data-more="${id}"]`); await pg.waitForSelector('.ta-edit-dlg [data-editpic]'); await pg.waitForTimeout(250); await pg.tap('.ta-edit-dlg [data-editpic]');
  await pg.waitForFunction(()=>/Edit picture/.test(document.querySelector('#taAH')?.textContent||''),null,{timeout:10000}); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000});
  await cropOpen(pg,tap); const pe2=await pic(pg);
  ok(N+'editing it again starts from the cropped original',near(pe2.w/pe2.h,ed1.orig.w/ed1.orig.h,.02)&&pe2.w/pe2.h<1,{pe2,orig:ed1.orig});
  await tap('.cc-x'); await pg.waitForSelector('.cc-wrap',{state:'detached'}); await tap('#taAdd [data-addback]');
  await S.ctx.close(); }

/* ================= phone dark: Back keeps the frame ================= */
{ const vp={name:'phone',width:390,height:844,touch:true}; const S=await mk(vp,'dark'), {pg,N}=S, tap=s=>pg.tap(s); const F=await files(pg);
  await openLib(pg); await addFile(pg,F.shot); await cropOpen(pg,tap);
  const look=await pg.evaluate(()=>{ const bg=getComputedStyle(document.querySelector('.cc-wrap')).backgroundColor.match(/\d+/g).map(Number), tip=getComputedStyle(document.querySelector('.cc-tip')).color.match(/\d+/g).map(Number);
    const mark=getComputedStyle(document.querySelector('.cc-nw'),'::before').backgroundColor; return {bg,tip,mark}; });
  ok(N+'dark: a dark page, light tip text, white frame marks',look.bg.slice(0,3).reduce((a,c)=>a+c,0)<150&&look.tip.slice(0,3).reduce((a,c)=>a+c,0)>350&&look.mark==='rgb(255, 255, 255)',look);
  await drawFrame(S,{x:.19,y:.33,w:.62,h:.29});
  await pg.goBack().catch(()=>{}); await pg.waitForSelector('.cc-wrap',{state:'detached',timeout:8000}).catch(()=>{}); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000}).catch(()=>{}); await pg.waitForTimeout(400);
  const st=await pg.evaluate(()=>({crop:!!document.querySelector('.cc-wrap'),lib:!!document.querySelector('.ta-dlg[open]'),add:document.querySelector('#taAdd')?.hidden===false}));
  const pb=await prev(pg);
  ok(N+'the phone’s Back closes the crop view and keeps the frame (like Done); the add flow stays open',!st.crop&&st.lib&&st.add&&pb&&near(pb.w/pb.h,496/296,.04),{st,pb});
  await pg.goBack().catch(()=>{}); await pg.waitForTimeout(500);
  ok(N+'Back again closes the add flow, the library stays',await pg.evaluate(()=>!!document.querySelector('.ta-dlg[open]')&&document.querySelector('#taAdd')?.hidden===true));
  await S.ctx.close(); }

/* ================= small phone 360×640 ================= */
{ const vp={name:'360',width:360,height:640,touch:true}; const S=await mk(vp,'light'), {pg,N}=S, tap=s=>pg.tap(s); const F=await files(pg);
  await openLib(pg); await addFile(pg,F.shot);
  const hb=await pg.evaluate(()=>{ const h=document.querySelector('#taAH'), c=document.querySelector('#taCrop').getBoundingClientRect(); return {clip:h.scrollWidth>h.clientWidth+1,right:c.right,w:innerWidth}; });
  ok(N+'the title and Crop fit the bar at 360',!hb.clip&&hb.right<=hb.w-8,hb);
  await cropOpen(pg,tap);
  const s3=await pg.evaluate(()=>{ const r=s=>document.querySelector(s).getBoundingClientRect(); return {side:document.scrollingElement.scrollWidth>innerWidth,done:r('[data-cc="done"]').bottom<=innerHeight,turn:r('[data-cc="turn"]').bottom<=innerHeight,stage:r('.cc-stage').height}; });
  ok(N+'the crop view fits 360×640: Done and Rotate on screen, no sideways scroll',!s3.side&&s3.done&&s3.turn&&s3.stage>=200,s3);
  await S.ctx.close(); }

/* ================= desktop 1280×800: mouse, keys, Escape ================= */
{ const vp={name:'desktop',width:1280,height:800}; const S=await mk(vp,'light'), {pg,N}=S, tap=s=>pg.click(s); const F=await files(pg);
  await openLib(pg); await addFile(pg,F.shot); await cropOpen(pg,tap);
  await drawFrame(S,{x:.2,y:.3,w:.5,h:.3}); let f=await frame(pg);
  ok(N+'a mouse drag draws the frame',sameF(f,{x:.2,y:.3,w:.5,h:.3},.01),f);
  await pg.focus('.cc-box'); for(let i=0;i<3;i++) await pg.keyboard.press('ArrowLeft'); const fk=await frame(pg);
  ok(N+'arrow keys move the frame (1% a press)',near(fk.x,f.x-.03,.004)&&near(fk.w,f.w,.003),{f,fk});
  for(let i=0;i<2;i++) await pg.keyboard.press('Shift+ArrowDown'); const fs2=await frame(pg);
  ok(N+'Shift + arrow keys change its size',near(fs2.h,fk.h+.02,.004)&&near(fs2.y,fk.y,.003),{fk,fs2});
  await pg.keyboard.press('Escape'); await pg.waitForSelector('.cc-wrap',{state:'detached',timeout:8000}).catch(()=>{}); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000}).catch(()=>{}); await pg.waitForTimeout(300);
  const es=await pg.evaluate(()=>({crop:!!document.querySelector('.cc-wrap'),add:document.querySelector('#taAdd')?.hidden===false,lib:!!document.querySelector('.ta-dlg[open]')}));
  await cropOpen(pg,tap); f=await frame(pg);
  ok(N+'Escape closes the crop view and keeps the frame (the add flow stays open)',!es.crop&&es.add&&es.lib&&sameF(f,fs2,.01),{es,f,fs2});
  await tap('.cc-x'); await S.ctx.close(); }

/* ================= the real remover: a big flat logo has no soft-shadow switch ================= */
{ const vp={name:'phone real remover',width:390,height:844,touch:true}; const S=await mk(vp,'light',true), {pg,N}=S, tap=s=>pg.tap(s); const F=await files(pg);
  await openLib(pg); await addFile(pg,F.shot); if(await mode(pg)!=='logo'){ await tap('.ta-seg [data-mode="logo"]'); await pg.waitForSelector('#taNext:not([disabled])',{timeout:20000}); }
  await cropOpen(pg,tap); await drawFrame(S,{x:.19,y:.33,w:.62,h:.29}); await doneCrop(pg,tap); await pg.waitForTimeout(300);
  const r=await pg.evaluate(()=>{ const s=document.querySelector('#taShRow'), c=document.querySelector('#taPrev'); return {sw:!!s&&!s.hidden,w:c.width,h:c.height}; });
  ok(N+'the real remover on the cropped badge: no soft-shadow switch, the badge alone',!r.sw&&near(r.w/r.h,480/280,.12),r);
  await S.ctx.close(); }

ok('no page errors',errs.length===0,errs.slice(0,4));
await b.close();
console.log(res.join('\n')); const fail=res.filter(r=>r.startsWith('FAIL')).length;
console.log(`\n${res.length-fail} passed, ${fail} failed (${Math.round((Date.now()-t0)/1000)}s)`); process.exit(fail?1:0);
