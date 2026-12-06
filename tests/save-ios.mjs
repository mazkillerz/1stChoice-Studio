/* 2.59.0 (owner: "on iPhone it's loading, then nothing happens"): the REAL assets/cloud.js against a fake Supabase (tests/_supa.mjs),
   reproducing what Safari does to a team save. Each check must END (no spinner without end):
   1. Another tab holds the sign-in lock forever (a frozen Safari tab): the session is still read in a few seconds.
   2. A normal save: photo + cover uploaded, progress reported (photo, cover, design), the row is in the table.
   3. The first upload never answers (Safari parked it): it is given up on and tried again; the save completes.
   4. Every upload stalls: the save fails with "too slow" words, in bounded time.
   5. An upload cut off at the network: retried once, the save completes.
   6. No cover picture (Safari out of picture memory): a clear message, nothing hangs.
   7. cloud.js runs BEFORE config.js (scripts load side by side): the session is still read.
   8. Restock on a phone (touch): Phone + Team with a stalled first upload: "Sending …" shows, then "Saved to the team".
   Run: server on :8080 (or BASE=...), then node tests/save-ios.mjs. Exit 1 on any FAIL. */
import { chromium } from 'playwright';
import { supa, realCloudPage } from './_supa.mjs';
import { chooseTeam } from './_saveflow-helpers.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const PHOTO=new URL('../brands/1stchoice/samples/pair.jpg',import.meta.url).pathname;
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const t0=Date.now(); const b=await chromium.launch(); const errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const CFG={stallMs:2500,replyMs:4000,lockMs:1500};

/* ---- API level, on the hub ---- */
{ const ctx=await b.newContext({serviceWorkers:'block'}); const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('api: '+e.message));
  await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio,null,{polling:100});
  await pg.evaluate(async()=>{ const s=document.createElement('script'); s.src='assets/config.js'; document.head.appendChild(s); await new Promise(r=>s.onload=r);
    const c=document.createElement('script'); c.src='assets/cloud.js'; document.head.appendChild(c); await new Promise(r=>c.onload=r); });
  /* 1. a frozen tab holds the lock */
  const other=await ctx.newPage(); await other.goto(BASE+'whats-new.html');
  await other.evaluate(()=>{ navigator.locks.request('lock:studio-auth',()=>new Promise(()=>{})); });
  await other.waitForTimeout(200);
  const r1=await pg.evaluate(async()=>{ const a=performance.now(); try{ const s=await StudioCloud.session(); return {ok:!!s,ms:Math.round(performance.now()-a)}; }catch(e){ return {err:e.message,ms:Math.round(performance.now()-a)}; } });
  ok('1. a lock held by a frozen tab: the sign-in is still read, in a few seconds',r1.ok&&r1.ms<6000,r1);
  const r1b=await pg.evaluate(async()=>{ const a=performance.now(); const m=await StudioCloud.checkMember(); return {m,ms:Math.round(performance.now()-a)}; });
  ok('1. ...and the team check answers too',r1b.m===true&&r1b.ms<8000,r1b);
  await other.close();
  const save=(extra)=>pg.evaluate(async x=>{ const a=performance.now(), steps=[];
    const blob=(n,t)=>new Blob([new Uint8Array(n).fill(7)],{type:t||'image/jpeg'});
    try{ const id=await StudioCloud.saveDesign({brand:'t',tool:'restock',name:'iOS '+Math.random().toString(36).slice(2,6),kind:'design',recipe:{v:1,values:{}},photos:[{blob:blob(200000)}],thumb:x.noThumb?null:blob(3000),collections:['Phones'],author:'Tester',format:'story',onProgress:s=>steps.push(s.step+(s.pct!=null?':'+Math.round(s.pct*100):''))});
      return {id,steps,ms:Math.round(performance.now()-a)}; }
    catch(e){ return {err:e.message,offline:!!e.offline,steps,ms:Math.round(performance.now()-a)}; } },extra||{});
  /* 2. normal */
  let r=await save(); const row=api.db.designs.find(d=>d.id===r.id);
  ok('2. a normal save completes',!!r.id&&!!row,r);
  ok('2. progress: photo, cover, then design',r.steps&&r.steps.some(s=>s.startsWith('photo'))&&r.steps.some(s=>s.startsWith('cover'))&&r.steps[r.steps.length-1]==='design',r.steps);
  ok('2. photo + cover stored, collection linked',Object.keys(api.files).filter(f=>f.includes(r.id)).length===2&&api.db.design_collections.some(x=>x.design_id===r.id),Object.keys(api.files).filter(f=>f.includes(r.id)));
  /* 3. first upload stalls */
  api.mode.stallUploads=1; r=await save();
  ok('3. a stalled upload is given up on and tried again: the save completes',!!r.id&&r.ms<12000,{ms:r.ms,err:r.err});
  /* 4. everything stalls */
  api.mode.stallUploads=9; r=await save(); api.mode.stallUploads=0;
  ok('4. every upload stalls: it fails in words, in bounded time',!r.id&&r.offline&&/too slow|connection/i.test(r.err||'')&&r.ms<15000,r);
  /* 5. cut off once */
  api.mode.failUploads=1; r=await save();
  ok('5. an upload cut off at the network is retried once: the save completes',!!r.id,r);
  /* 6. no cover */
  r=await save({noThumb:true});
  ok('6. no cover picture: a clear message, no hang',!r.id&&/could not be made/i.test(r.err||'')&&r.ms<5000,r);
  /* 7. cloud.js before config.js */
  const pg7=await ctx.newPage(); pg7.on('pageerror',e=>errs.push('race: '+e.message));
  await pg7.goto(BASE+'whats-new.html');
  const r7=await pg7.evaluate(async()=>{ const keep=window.STUDIO_CONFIG; delete window.STUDIO_CONFIG;
    const c=document.createElement('script'); c.src='assets/cloud.js'; document.head.appendChild(c); await new Promise(r=>c.onload=r);
    const s=document.createElement('script'); s.src='assets/config.js'; document.head.appendChild(s); await new Promise(r=>s.onload=r);
    Object.assign(window.STUDIO_CONFIG,keep||{});
    try{ const x=await StudioCloud.session(); return {ok:!!x,email:StudioCloud.teamEmail}; }catch(e){ return {err:e.message}; } });
  ok('7. cloud.js running before config.js still works',r7.ok&&r7.email==='team@1stchoice.cloud',r7);
  await ctx.close(); }

/* ---- 8. the real flow on a phone ---- */
for(const scheme of ['light','dark']){ const N='8. '+scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500);
  await chooseTeam(pg,'Phones');
  api.mode.stallUploads=1;
  const seen=[]; await pg.exposeFunction('__seen',t=>seen.push(t));
  await pg.evaluate(()=>{ const el=document.getElementById('teamStatus'); new MutationObserver(()=>window.__seen(el.textContent)).observe(el,{childList:true,subtree:true,characterData:true}); });
  const a=Date.now(); await pg.tap('#save');
  const done=await pg.waitForFunction(()=>{ const el=document.getElementById('teamStatus'); return el.classList.contains('ok')||/Not saved|too slow|connection/i.test(document.getElementById('status').textContent); },null,{timeout:30000,polling:100}).then(()=>true,()=>false);
  const s=await pg.evaluate(()=>({line:document.getElementById('teamStatus').textContent,ok:document.getElementById('teamStatus').classList.contains('ok'),msg:document.getElementById('status').textContent}));
  ok(N+'the team save ends with "Saved to the team" (a stalled upload is retried)',done&&s.ok&&/Saved to the team/.test(s.line),{...s,ms:Date.now()-a});
  ok(N+'progress words showed while it worked ("Sending …")',seen.some(t=>/Sending (the|photo)/.test(t)),seen.slice(0,6));
  ok(N+'the design is in the team table',api.db.designs.length===1,api.db.designs.length);
  await ctx.close(); }

ok('no page errors',errs.length===0,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(x=>x.startsWith('FAIL')).length;
console.log(`save-ios: ${res.length-f} pass, ${f} fail, ${Math.round((Date.now()-t0)/1000)} s`); process.exit(f?1:0);
