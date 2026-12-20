/* BSR Part 7: ONE Remove background sheet everywhere. The same sheet (dialog.cu-dlg / the Team assets overlay, same controls) opens
   from a tool page's photo, a Create image layer and Team assets; Auto runs at once (Done is one tap, with an "Auto" tag on the mode it
   picked); Before (hold) shows the original; Touch up erase changes the alpha; Edit cut-out reopens with the stroke; Original + Done puts
   the photo back; Back closes without a change. 390x844 touch (light + dark) and 1280x800. The remover is the test stand-in
   (tests/fixtures/cutout-pro-stub.js); the real model is covered by cutout.mjs / cutout-pro.mjs.
   Run: server on :8080 (BASE=... to change), node tests/bsr-cutout.mjs. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8'), stub=fs.readFileSync(new URL('fixtures/cutout-pro-stub.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):'')); };
const b=await chromium.launch(), errs=[];
const PIC='/tmp/bsr-cutout-block.png';
async function mk(o){ const ctx=await b.newContext({serviceWorkers:'block',...o});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.route(/assets\/cutout-pro\.js/,r=>r.fulfill({contentType:'application/javascript',body:stub}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); localStorage.setItem('studio:flag:cutout','1'); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e.message))); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource|ERR_/.test(m.text())) errs.push(m.text()); });
  return {ctx,pg}; }
const sheet=pg=>pg.evaluate(()=>{ const d=document.querySelector('dialog.cu-dlg[open]')||document.querySelector('#taAdd:not([hidden])'); if(!d) return null; const r=s=>{ const e=d.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return {h:Math.round(b.height),w:Math.round(b.width),r:Math.round(b.right),vis:b.width>0}; };
  return {title:(d.querySelector('#taAH')||{}).textContent,modes:[...d.querySelectorAll('.ta-seg [data-mode]')].map(x=>x.dataset.mode).join(','),pressed:(d.querySelector('.ta-seg [aria-pressed="true"]')||{dataset:{}}).dataset.mode,auto:!!d.querySelector('.ta-seg .cu-auto'),
    done:r('#taNext'),seg:r('.ta-seg [data-mode="photo"]'),touch:r('#taTouch'),cmp:r('#cuCmp'),tol:!!d.querySelector('#taTol'),vw:innerWidth}; });
async function run(tag,o){
  const phone=!!o.hasTouch, N=tag+': ', {ctx,pg}=await mk(o), tap=s=>phone?pg.tap(s):pg.click(s);
  if(!fs.existsSync(PIC)){ await pg.goto(BASE+'index.html'); const d=await pg.evaluate(()=>{ const c=document.createElement('canvas'); c.width=800; c.height=600; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,800,600); x.fillStyle='#c8202a'; x.fillRect(200,150,400,300); return c.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(PIC,Buffer.from(d,'base64')); }
  /* 1. a tool page's photo */
  await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForSelector('#slots',{state:'attached'});
  await pg.setInputFiles('input[data-file="0"]',PIC); await pg.waitForFunction(()=>Studio.debug.S.photos.some(p=>p.img&&!p.sample),null,{timeout:10000});
  if(phone){ await pg.tap('#bar [data-open="photo"]'); await pg.waitForSelector('#sh-photo.open',{timeout:5000}); }
  await pg.waitForSelector('#photoCut',{state:'visible'}); await tap('#photoCut');
  await pg.waitForSelector('dialog.cu-dlg[open] #taNext:not([disabled])',{timeout:20000});
  const s1=await sheet(pg);
  ok(N+'tool page: Remove background opens the shared sheet with Auto already run (Original/Photo/Logo, Auto tag, Strength, Touch up, Before)',s1&&s1.title==='Remove background'&&s1.modes==='keep,photo,logo'&&s1.auto&&s1.pressed==='logo'&&s1.tol&&s1.touch&&s1.cmp&&s1.cmp.vis,s1);
  ok(N+'tool page: Done, the mode switch, Touch up and Before are at least '+(phone?44:40)+'px and on screen',[s1.done,s1.seg,s1.touch,s1.cmp].every(x=>x&&x.h>=(phone?44:40)&&x.r<=s1.vw),s1);
  /* Before: hold to see the original */
  const cmp=await pg.evaluate(()=>{ const b=document.querySelector('#cuCmp'), c=document.querySelector('#taPrev'), a=()=>c.getContext('2d').getImageData(2,2,1,1).data[3]; const before=a();
    b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); const held=[b.getAttribute('aria-pressed'),a()]; b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); return {before,held,after:[b.getAttribute('aria-pressed'),a()]}; });
  ok(N+'Before: holding shows the original (solid corner), letting go shows the cut-out again',cmp.held[0]==='true'&&cmp.held[1]===255&&cmp.after[0]==='false'&&cmp.after[1]===cmp.before,cmp);
  /* Touch up: erase a band across the middle */
  await tap('#taTouch'); await pg.waitForSelector('.cu-dlg .ct-view',{timeout:8000}); await pg.waitForTimeout(250);
  const v=await pg.evaluate(()=>{ const r=document.querySelector('.ct-view').getBoundingClientRect(); return {x0:r.left+r.width*.3,x1:r.left+r.width*.7,y:r.top+r.height/2}; });
  if(phone){ const cdp=await ctx.newCDPSession(pg), T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts}); await T('touchStart',[{x:v.x0,y:v.y}]); for(let i=1;i<=10;i++) await T('touchMove',[{x:v.x0+(v.x1-v.x0)*i/10,y:v.y}]); await T('touchEnd',[]); }
  else { await pg.mouse.move(v.x0,v.y); await pg.mouse.down(); for(let i=1;i<=10;i++) await pg.mouse.move(v.x0+(v.x1-v.x0)*i/10,v.y); await pg.mouse.up(); }
  await pg.waitForTimeout(150); await tap('[data-ct="done"]'); await pg.waitForSelector('.cu-dlg #taTouchReset',{timeout:5000}); await pg.waitForSelector('.cu-dlg #taNext:not([disabled])');
  await tap('.cu-dlg #taNext'); await pg.waitForFunction(()=>Studio.debug.S.photos.some(p=>p.cutout),null,{timeout:10000});
  const cut=await pg.evaluate(()=>{ const p=Studio.debug.S.photos.find(p=>p.cutout), c=p.img, x=c.getContext('2d'), a=(fx,fy)=>x.getImageData(Math.round(c.width*fx),Math.round(c.height*fy),1,1).data[3];
    return {w:c.width,h:c.height,corner:a(.01,.01),mid:a(.5,.5),top:a(.5,.3),strokes:(p.cutEdit&&p.cutEdit.strokes||[]).length,label:document.querySelector('#photoCut span').textContent}; });
  ok(N+'Done: the cut-out keeps the photo size, the ground is gone, the erased band is see-through, the rest solid',cut.w===800&&cut.h===600&&cut.corner===0&&cut.mid===0&&cut.top===255,cut);
  ok(N+'the button becomes Edit cut-out and the settings (with the stroke) are kept',cut.label==='Edit cut-out'&&cut.strokes===1,cut);
  /* Edit cut-out reopens with the stroke; Back closes without a change */
  if(phone&&!(await pg.isVisible('#photoCut'))){ await pg.tap('#bar [data-open="photo"]'); await pg.waitForSelector('#sh-photo.open'); }
  await tap('#photoCut'); await pg.waitForSelector('dialog.cu-dlg[open] #taNext:not([disabled])',{timeout:20000});
  const s2=await sheet(pg), edits=await pg.textContent('.cu-dlg .ta-touchrow');
  ok(N+'Edit cut-out reopens the same sheet with the last mode and the Touch up edit',s2.title==='Edit cut-out'&&s2.pressed==='logo'&&!s2.auto&&/1 edit/.test(edits),{s2,edits});
  await pg.goBack().catch(()=>{}); await pg.waitForSelector('dialog.cu-dlg',{state:'detached',timeout:8000}).catch(()=>{});
  ok(N+'Back closes the sheet and changes nothing',!(await pg.$('dialog.cu-dlg[open]'))&&await pg.evaluate(()=>Studio.debug.S.photos.some(p=>p.cutout)));
  /* Original + Done puts the photo back */
  if(phone&&!(await pg.isVisible('#photoCut'))){ await pg.tap('#bar [data-open="photo"]'); await pg.waitForSelector('#sh-photo.open'); }
  await tap('#photoCut'); await pg.waitForSelector('dialog.cu-dlg[open] #taNext:not([disabled])',{timeout:20000});
  await tap('.cu-dlg [data-mode="keep"]'); await pg.waitForSelector('.cu-dlg #taNext:not([disabled])'); await tap('.cu-dlg #taTouchReset').catch(()=>{}); await tap('.cu-dlg #taNext');
  await pg.waitForFunction(()=>!Studio.debug.S.photos.some(p=>p.cutout),null,{timeout:8000}).catch(()=>{});
  const back=await pg.evaluate(()=>{ const p=Studio.debug.S.photos.find(p=>p.img&&!p.sample); const c=document.createElement('canvas'); c.width=p.img.width; c.height=p.img.height; const x=c.getContext('2d'); x.drawImage(p.img,0,0); return {cut:!!p.cutout,corner:x.getImageData(2,2,1,1).data[3],label:document.querySelector('#photoCut span').textContent}; });
  ok(N+'Original + Done puts the photo back (solid, Remove background again)',!back.cut&&back.corner===255&&back.label==='Remove background',back);
  /* 2. Create: an image layer */
  await pg.goto(BASE+'tools/create.html'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:20000}); await pg.waitForTimeout(300);
  await pg.evaluate(()=>{ const s=document.getElementById('crSheetX'); s&&s.click(); }); await pg.waitForTimeout(250);
  await pg.evaluate(async()=>{ const c=document.createElement('canvas'); c.width=800; c.height=600; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,800,600); x.fillStyle='#1f5fd1'; x.fillRect(200,150,400,300);
    const bl=await new Promise(r=>c.toBlob(r,'image/png')); const [n]=await BD.addPhotos([new File([bl],'b.png',{type:'image/png'})]); BD.select([n]); });
  await pg.waitForSelector('#crCtx [data-x="cutout"]',{timeout:8000}); await tap('#crCtx [data-x="cutout"]');
  await pg.waitForSelector('dialog.cu-dlg[open] #taNext:not([disabled])',{timeout:20000});
  const s3=await sheet(pg);
  ok(N+'Create: Cut out opens the same sheet (same modes, Auto, Touch up, Before)',s3&&s3.title==='Remove background'&&s3.modes===s1.modes&&s3.auto&&s3.touch&&s3.cmp,s3);
  await tap('.cu-dlg #taNext'); await pg.waitForFunction(()=>BD.S.sel[0]&&/cut-out/.test(BD.S.sel[0].getAttr('label')||''),null,{timeout:15000});
  const lay=await pg.evaluate(()=>{ const m=BD.S.sel[0]; return {edit:!!m.getAttr('cutEdit'),src:!!m.getAttr('cutSrc'),hidden:m.getParent().children.filter(c=>c.visible()===false).length}; });
  ok(N+'Create: Done adds the cut-out layer above the hidden photo and keeps its settings',lay.edit&&lay.src&&lay.hidden===1,lay);
  await pg.waitForSelector('#crCtx [data-x="cutout"]'); await tap('#crCtx [data-x="cutout"]'); await pg.waitForSelector('dialog.cu-dlg[open] #taNext:not([disabled])',{timeout:20000});
  ok(N+'Create: on the cut-out layer the same button reopens the sheet as Edit cut-out',(await sheet(pg)).title==='Edit cut-out');
  await tap('.cu-dlg .ta-add-foot [data-addback]'); await pg.waitForSelector('dialog.cu-dlg',{state:'detached',timeout:8000}).catch(()=>{});
  /* 3. Team assets: the add flow mounts the same sheet */
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(600);
  await pg.evaluate(()=>Studio.lazy('teamassets',{css:true,global:'StudioTeamAssets'}).then(T=>T.open({mode:'manage'})));
  await pg.waitForSelector('.ta-dlg .ta-note [data-add], .ta-dlg .ta-addbtn:not([hidden])',{timeout:15000});
  await pg.setInputFiles('#taFile',[PIC]); await pg.waitForSelector('#taNext:not([disabled])',{timeout:15000});
  const s4=await sheet(pg);
  ok(N+'Team assets: adding a picture shows the same sheet (same modes, Auto, Touch up, Before) with Next',s4&&s4.modes===s1.modes&&s4.auto&&s4.touch&&s4.cmp&&(await pg.textContent('#taNext')).trim()==='Next',s4);
  if(process.env.SHOTS) await pg.screenshot({path:process.env.SHOTS+'/bsr-cutout-'+tag.replace(/\s/g,'-')+'.png'});
  await ctx.close();
}
const PH={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};
for(const [tag,o] of [['phone light',{...PH,colorScheme:'light'}],['phone dark',{...PH,colorScheme:'dark'}],['desktop',{viewport:{width:1280,height:800},colorScheme:'light'}]]){ if(process.env.ONLY&&!tag.includes(process.env.ONLY)) continue;
  try{ await run(tag,o); }catch(e){ ok(tag+': block ran',false,String(e.message).split('\n')[0]); } }
ok('no page errors',errs.length===0,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); process.exit(f?1:0);
