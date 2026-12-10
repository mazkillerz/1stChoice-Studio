/* Team assets from anywhere (3.24.0): a picture shared to Studio from another app (Android share target) offers Team assets next
   to the photo tools; the library opens straight on the add flow, and the shared photo is used up only once something was added
   (closing without adding brings back Home's "Your photo is in" row). A camera or chat file name (IMG-20261210-WA0003) is not
   kept: Details asks for a name, and a typed name survives Back. On a computer, pictures dropped on the library are added like
   pasted ones, and a dropped file never opens in the browser. The share sheet scrolls inside on a 360x640 phone.
   Real remover (logo mode), fake cloud, the shared photo seeded in IndexedDB as sw.js keeps it (tests/share.mjs covers the POST).
   Run: server on :8080 (BASE=...), node tests/share-assets.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const SHOTS=process.env.SHOTS||'/tmp/share-assets-shots'; fs.mkdirSync(SHOTS,{recursive:true});
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ const r=(c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):''); res.push(r); if(process.env.LIVE) console.log(r); };
const b=await chromium.launch(), errs=[];
const watch=(pg,tag)=>{ pg.on('pageerror',e=>errs.push(tag+': '+e)); pg.on('console',m=>{ if(m.type()==="error"&&!/Failed to load resource|fonts\.g|status of 404|ERR_|navigator\.vibrate/.test(m.text())) errs.push(tag+': '+m.text()); }); };
async function newPage(o){ const ctx=await b.newContext({serviceWorkers:'block',...o});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); watch(pg,(o.colorScheme||'light')+' '+o.viewport.width); return pg; }
/* a green badge with a white "O" on a white ground, as a PNG file in the page */
const LOGO=`(name,col)=>{ const c=document.createElement('canvas'); c.width=600; c.height=400; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,600,400); x.fillStyle=col||'#00a040'; x.beginPath(); x.roundRect(60,60,480,280,40); x.fill(); x.fillStyle='#fff'; x.beginPath(); x.arc(300,200,60,0,7); x.fill();
  return new Promise(r=>c.toBlob(bl=>r(new File([bl],name,{type:'image/png'})),'image/png')); }`;
/* the shared photos as sw.js keeps them: IndexedDB 'studio' > 'files' > 'studio:shared' = {files,at} */
const seedShared=(pg,names)=>pg.evaluate(async([names,LOGO])=>{ const mk=eval(LOGO), cols=['#00a040','#c0392b','#2f5bff'], files=[];
  for(let i=0;i<names.length;i++) files.push(await mk(names[i],cols[i%3]));
  await new Promise((res,rej)=>{ const q=indexedDB.open('studio',1); q.onupgradeneeded=()=>{ if(!q.result.objectStoreNames.contains('files')) q.result.createObjectStore('files'); };
    q.onsuccess=()=>{ const t=q.result.transaction('files','readwrite'); t.objectStore('files').put({files,at:Date.now()},'studio:shared'); t.oncomplete=()=>{ q.result.close(); res(); }; t.onerror=rej; }; q.onerror=rej; }); },[names,LOGO]);
const sharedLeft=pg=>pg.evaluate(()=>new Promise(r=>{ const q=indexedDB.open('studio',1); q.onsuccess=()=>{ const g=q.result.transaction('files').objectStore('files').get('studio:shared'); g.onsuccess=()=>{ const v=g.result; q.result.close(); r(v&&v.files?v.files.length:0); }; g.onerror=()=>r(-1); }; q.onerror=()=>r(-1); }));
const fdb=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')||'{}'));
const idle=pg=>pg.waitForSelector('#taNext:not([disabled])',{timeout:30000});
const calm=pg=>pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'),null,{timeout:5000}).catch(()=>{});
const openShare=async(pg,n)=>{ await pg.goto(BASE+'index.html?shared='+n); await pg.waitForSelector('dialog[open] #shareH',{timeout:20000}); await calm(pg); };
const heading=pg=>pg.$eval('#taAH',e=>e.textContent.trim()).catch(()=>'');

/* ---------- 1. phone: one shared picture into Team assets ---------- */
{ const pg=await newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>localStorage.clear()); await pg.evaluate(()=>localStorage.setItem('studio:welcome','seen'));
  await seedShared(pg,['IMG-20261210-WA0003.png']); await openShare(pg,1);
  const tools=await pg.$$eval('dialog[open] [data-share]',l=>l.map(x=>x.dataset.share).join());
  ok('the photo tools are unchanged',tools==='restock,photo-story,collage,carousel,highlight',tools);
  const it=await pg.$eval('dialog[open] [data-share-asset]',e=>{ const r=e.getBoundingClientRect(), last=[...e.parentElement.children].pop()===e; return {h:r.height,t:e.textContent.replace(/\s+/g,' ').trim(),last}; }).catch(()=>null);
  ok('the share sheet offers Team assets as the last choice',!!it&&it.last&&/^Team assets/.test(it.t),it);
  ok('it says what it does: a logo or cut-out for the team',!!it&&/A logo or cut-out for the team/.test(it.t),it&&it.t);
  ok('the Team assets choice is at least 48px tall',!!it&&it.h>=48,it&&it.h);
  ok('its line fits one row like the others',await pg.$eval('dialog[open] [data-share-asset] .fi-txt span',e=>e.getClientRects().length===1&&e.getBoundingClientRect().height<24).catch(()=>false));
  await pg.screenshot({path:SHOTS+'/01-share-light.png'});
  await pg.tap('dialog[open] [data-share-asset]');
  await pg.waitForSelector('.ta-dlg[open] #taAdd:not([hidden])',{timeout:20000}); await idle(pg);
  ok('the library opens straight on the add flow (Background)',await heading(pg)==='Background',await heading(pg));
  ok('the flat-ground logo opens in Logo mode',await pg.getAttribute('.ta-seg [data-mode="logo"]','aria-pressed')==='true');
  ok('the shared photo still waits while nothing is added',await sharedLeft(pg)===1);
  await pg.tap('#taNext'); await pg.waitForSelector('#taAN');
  const nm=await pg.$eval('#taAN',e=>({v:e.value,ph:e.placeholder}));
  ok('a chat file name is not kept: the name starts empty with a hint',nm.v===''&&nm.ph==='Give it a name',nm);
  await pg.waitForFunction(()=>document.activeElement&&document.activeElement.id==='taAN',null,{timeout:2000}).catch(()=>{});
  ok('the empty name field is focused',await pg.evaluate(()=>document.activeElement&&document.activeElement.id==='taAN'));
  await pg.tap('#taGo'); await pg.waitForTimeout(250);
  ok('Add with no name asks for one and adds nothing',/Give it a name first/.test(await pg.textContent('#taProg'))&&!((await fdb(pg)).team_assets||[]).length);
  await pg.fill('#taAN','Partner logo'); await pg.tap('[data-stepback]'); await idle(pg); await pg.tap('#taNext'); await pg.waitForSelector('#taAN');
  ok('a typed name survives Back',await pg.inputValue('#taAN')==='Partner logo');
  await pg.tap('#taGo'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:20000});
  const db=await fdb(pg), rows=db.team_assets||[];
  ok('the asset is added for the team, cut out',rows.length===1&&rows[0].name==='Partner logo'&&rows[0].cutout===true,rows.map(r=>[r.name,r.cutout]));
  ok('the shared photo is used up once added',await sharedLeft(pg)===0);
  await pg.tap('.ta-dlg[open] [data-back]'); await pg.waitForSelector('.ta-dlg[open]',{state:'detached',timeout:5000}).catch(()=>{}); await pg.waitForTimeout(400);
  ok('Home shows no "Your photo is in" row after adding',await pg.$eval('#sharedBar',e=>e.hidden).catch(()=>true));

  /* closing without adding keeps the photo, and Home offers it again */
  await seedShared(pg,['IMG_2041.png']); await openShare(pg,1);
  await pg.tap('dialog[open] [data-share-asset]'); await pg.waitForSelector('.ta-dlg[open] #taAdd:not([hidden])',{timeout:20000}); await idle(pg);
  await pg.tap('.ta-add-foot [data-addback]'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:5000});
  ok('Cancel goes back to the library, nothing added',((await fdb(pg)).team_assets||[]).length===1);
  await pg.tap('.ta-dlg[open] [data-back]'); await pg.waitForFunction(()=>{ const b=document.getElementById('sharedBar'); return b&&!b.hidden; },null,{timeout:5000}).catch(()=>{});
  ok('closing without adding brings back "Your photo is in" on Home',await pg.$eval('#sharedBar',e=>!e.hidden&&/Your photo is in/.test(e.textContent)).catch(()=>false));
  ok('the shared photo is still kept',await sharedLeft(pg)===1);
  await pg.tap('#sharedGo'); await pg.waitForSelector('dialog[open] [data-share-asset]',{timeout:10000}).catch(()=>{});
  ok('Continue on that row offers Team assets again',!!(await pg.$('dialog[open] [data-share-asset]')));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);

  /* three photos: one after another, the third needs a name */
  await seedShared(pg,['logo-a.png','logo-b.png','IMG_2042.png']); await openShare(pg,3);
  ok('three photos: the choice talks about them all',/Logos or cut-outs for the team/.test(await pg.textContent('dialog[open] [data-share-asset]')));
  await pg.tap('dialog[open] [data-share-asset]'); await pg.waitForSelector('.ta-dlg[open] #taAdd:not([hidden])',{timeout:20000}); await idle(pg);
  ok('the add flow counts them (1 of 3)',(await pg.textContent('.ta-add-count')).trim()==='1 of 3');
  for(const want of ['logo a','logo b','']){ await idle(pg); await pg.tap('#taNext'); await pg.waitForSelector('#taAN');
    const v=await pg.inputValue('#taAN'); if(want!==v) ok('the name of "'+want+'" comes from its file',false,v);
    if(!v) await pg.fill('#taAN','Third logo');
    const before=((await fdb(pg)).team_assets||[]).length; await pg.tap('#taGo');
    await pg.waitForFunction(n=>(JSON.parse(localStorage.getItem('fakecloud')||'{}').team_assets||[]).length>n,before,{timeout:20000}).catch(()=>{}); }
  await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:20000}).catch(()=>{});
  const names=((await fdb(pg)).team_assets||[]).map(r=>r.name);
  ok('all three are added, with their names',['logo a','logo b','Third logo'].every(n=>names.includes(n))&&names.length===4,names);
  ok('the three shared photos are used up',await sharedLeft(pg)===0);
  await pg.context().close(); }

/* ---------- 2. signed out: the picture waits for the sign in ---------- */
{ const pg=await newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:welcome','seen'); localStorage.setItem('fakecloud-signedout','1'); });
  await seedShared(pg,['partner.png']); await openShare(pg,1);
  await pg.tap('dialog[open] [data-share-asset]'); await pg.waitForSelector('.ta-dlg[open] .ta-note [data-signin]',{timeout:20000}).catch(()=>{});
  const t=await pg.$eval('.ta-dlg[open] .ta-note',e=>e.textContent.replace(/\s+/g,' ')).catch(()=>'');
  ok('signed out: the library says the picture waits for the sign in',/Sign in to add it for the team/.test(t)&&/waits here/.test(t),t);
  await pg.tap('.ta-dlg[open] [data-back]'); await pg.waitForTimeout(500);
  ok('signed out: the photo is kept for later',await sharedLeft(pg)===1&&await pg.$eval('#sharedBar',e=>!e.hidden).catch(()=>false));
  await pg.context().close(); }

/* ---------- 3. a computer: drop pictures on the library ---------- */
{ const pg=await newPage({viewport:{width:1280,height:800}});
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:welcome','seen'); });
  await pg.reload(); await pg.waitForTimeout(400);
  const lib=()=>pg.evaluate(()=>Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}).then(T=>T.open({mode:'manage'})).then(dl=>{ window.__ta=dl; }));
  await lib(); await pg.waitForSelector('.ta-dlg[open] .ta-note [data-add]',{timeout:15000});
  ok('computer: the empty library says pictures can be dropped or pasted',/drop or paste pictures here/.test(await pg.textContent('.ta-dlg[open] .ta-note')));
  const drag=(type,name)=>pg.evaluate(async([type,name,LOGO])=>{ const dt=new DataTransfer(); if(name) dt.items.add(await eval(LOGO)(name)); const w=document.querySelector('.ta-dlg[open] .ta-body')||document.querySelector('.ta-dlg[open]');
    const ev=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}); w.dispatchEvent(ev); return ev.defaultPrevented; },[type,name,LOGO]);
  const shown=()=>pg.$eval('.ta-dlg[open] .ta-drop',e=>getComputedStyle(e).display!=='none'&&/Drop to add for the team/.test(e.textContent)).catch(()=>false);
  await drag('dragenter','drop-logo.png');
  ok('computer: dragging a picture over the library shows the drop zone',await shown());
  await pg.screenshot({path:SHOTS+'/03-drop-desktop.png'});
  await drag('dragleave','drop-logo.png');
  ok('computer: leaving hides the drop zone',!(await shown()));
  await drag('dragenter','drop-logo.png'); const prevented=await drag('drop','drop-logo.png');
  ok('computer: the drop is handled by Studio (the browser does not open the file)',prevented===true);
  await pg.waitForSelector('.ta-dlg[open] #taAdd:not([hidden])',{timeout:20000}).catch(()=>{}); await idle(pg).catch(()=>{});
  ok('computer: a dropped picture starts the add flow',await heading(pg)==='Background'&&!(await shown()));
  await pg.click('#taNext'); await pg.waitForSelector('#taAN');
  ok('computer: its file name is kept as the name',await pg.inputValue('#taAN')==='drop logo');
  await pg.click('#taGo'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:20000});
  const db=await fdb(pg); ok('computer: the dropped picture is added',(db.team_assets||[]).length===1);
  /* while editing a picture a drop does nothing, but the browser still never opens the file */
  const id=(db.team_assets||[])[0].id; await pg.click(`[data-more="${id}"]`); await pg.waitForSelector('.ta-edit-dlg [data-editpic]'); await pg.click('.ta-edit-dlg [data-editpic]');
  await pg.waitForFunction(()=>(document.querySelector('#taAH')||{}).textContent==='Edit picture',null,{timeout:15000}); await idle(pg);
  await drag('dragenter','x.png'); const p2=await drag('drop','x.png'); await pg.waitForTimeout(400);
  ok('computer: a drop during Edit picture is ignored safely',p2===true&&await heading(pg)==='Edit picture'&&!(await shown()));
  await pg.context().close(); }

/* ---------- 4. small phone and dark ---------- */
{ const pg=await newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true,colorScheme:'dark'});
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:welcome','seen'); });
  await seedShared(pg,['IMG_1.png']); await openShare(pg,1);
  const m=await pg.$eval('dialog[open] .share-menu',e=>{ const r=e.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,sh:e.scrollHeight,ch:e.clientHeight}; });
  ok('360x640: the share sheet stays on the screen (it scrolls inside)',m.top>=0&&m.bottom<=640,m);
  await pg.$eval('dialog[open] .share-menu',e=>e.scrollTop=e.scrollHeight); await pg.waitForTimeout(200);
  const lastIn=await pg.$eval('dialog[open] [data-share-asset]',e=>{ const r=e.getBoundingClientRect(), mr=e.closest('.share-menu').getBoundingClientRect(); return r.bottom<=mr.bottom+1&&r.top>=mr.top-1; });
  ok('360x640: Team assets can be reached',lastIn);
  await pg.screenshot({path:SHOTS+'/04-share-360-dark.png'});
  await pg.context().close(); }

ok('no page errors',!errs.length,errs.slice(0,5));
await b.close();
const fails=res.filter(r=>r.startsWith('FAIL'));
console.log(res.join('\n')); console.log(`\n${res.length-fails.length} passed, ${fails.length} failed`); process.exit(fails.length?1:0);
