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
    const blob=(n,t)=>{ const a=new Uint8Array(n).fill(7); a.set([0xFF,0xD8,0xFF,0xE0]); a[n-2]=0xFF; a[n-1]=0xD9; return new Blob([a],{type:t||'image/jpeg'}); };   // 3.45.1: a file must start like a JPEG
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
  ok('4. every upload stalls: it fails in words, in bounded time (3 tries)',!r.id&&r.offline&&/too slow|connection/i.test(r.err||'')&&r.ms<22000,r);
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

/* ---- 9. (2.60.0) the team save runs while the share sheet is still open ---- */
{ const N='9. ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=()=>new Promise(r=>{ window.__shareOpen=true; window.__release=()=>{ window.__shareOpen=false; r(); }; }); });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones');
  await pg.tap('#save');
  await pg.waitForFunction(()=>window.__shareOpen,null,{timeout:20000,polling:100});
  const during=await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('ok'),null,{timeout:20000,polling:100}).then(()=>true,()=>false);
  ok(N+'the design reaches the team while the share sheet is still open',during&&api.db.designs.length===1&&await pg.evaluate(()=>window.__shareOpen),{during,rows:api.db.designs.length});
  await pg.evaluate(()=>window.__release());
  await pg.waitForFunction(()=>!document.getElementById('doneBox').hidden,null,{timeout:10000,polling:100}).catch(()=>{});
  const s=await pg.evaluate(()=>({done:document.getElementById('doneTitle').textContent,team:document.getElementById('teamOn').checked,line:document.getElementById('teamStatus').textContent,save:!document.getElementById('save').hidden}));
  ok(N+'after the share sheet: picture saved, team line kept, one design, the switch is off',/Saved/.test(s.done)&&/Saved to the team/.test(s.line)&&!s.team&&s.save&&api.db.designs.length===1,s);
  await ctx.close(); }

/* ---- 10.–11. (2.61.0) a cut-off save never makes a copy ---- */
{ const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{};
    let vis='visible'; Object.defineProperty(document,'visibilityState',{get:()=>vis,configurable:true}); Object.defineProperty(document,'hidden',{get:()=>vis==='hidden',configurable:true});
    window.__vis=v=>{ vis=v; document.dispatchEvent(new Event('visibilitychange')); }; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('10: '+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.evaluate(async()=>{ if(window.StudioCloud) return; for(const f of ['assets/config.js','assets/cloud.js']){ const s=document.createElement('script'); s.src='../'+f; document.head.appendChild(s); await new Promise(r=>s.onload=r); } });
  /* 10. API: the page goes to the background mid-save and the row's answer is lost: one retry when back, one row, files kept */
  api.mode.loseRowReply=1;
  const r10=await pg.evaluate(async()=>{ const steps=[]; const blob=(n)=>{ const a=new Uint8Array(n).fill(3); a.set([0xFF,0xD8,0xFF,0xE0]); a[n-2]=0xFF; a[n-1]=0xD9; return new Blob([a],{type:'image/jpeg'}); };
    window.__vis('hidden'); setTimeout(()=>window.__vis('visible'),600);
    try{ const id=await StudioCloud.saveDesign({brand:'t',tool:'restock',name:'Bg',kind:'design',recipe:{v:1},photos:[{blob:blob(5000)}],thumb:blob(900),collections:['Phones'],onProgress:x=>steps.push(x.step)}); return {id,steps}; }
    catch(e){ return {err:e.message,steps}; } });
  const rows10=api.db.designs.filter(d=>d.name==='Bg');
  ok('10. background + lost answer: tried again (3.45.1: right away, up to 3 times), ONE row, its files kept',!!r10.id&&(r10.steps.includes('resume')||r10.steps.filter(x=>x==='design').length>=2)&&rows10.length===1&&Object.keys(api.files).filter(f=>f.includes(rows10[0].id)).length>=2,{r10,rows:rows10.length,files:Object.keys(api.files).filter(f=>rows10[0]&&f.includes(rows10[0].id))});
  /* 11. tool: the answer is lost while the page is open (an error shows), then Save again: still ONE design */
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones');
  const before=api.db.designs.length; api.mode.loseRowReply=3;   // 3.45.1: a row is tried 3 times before it is kept on the phone
  await pg.tap('#save');
  await pg.waitForFunction(()=>/team/i.test(document.getElementById('status').textContent)&&!document.getElementById('save').hidden,null,{timeout:30000,polling:100}).catch(()=>{});
  const m11=await pg.evaluate(()=>document.getElementById('teamStatus').textContent);
  /* since 2.62.0 a lost answer is kept in the outbox; sending it later fills the same row */
  await pg.evaluate(()=>window.dispatchEvent(new Event('online')));
  await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:20000,polling:200}).catch(()=>{});
  await pg.evaluate(()=>document.querySelector('#saveWhere [data-where="team"]').click()); await pg.waitForTimeout(400);
  await pg.tap('#save');
  await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('ok'),null,{timeout:30000,polling:100}).catch(()=>{});
  const s11=await pg.evaluate(()=>({line:document.getElementById('teamStatus').textContent,dlg:!!document.querySelector('dialog[open]')}));
  ok('11. a lost answer (kept), sent later, then Save again: one design (the same row), no "same name" question',api.db.designs.length===before+1&&/on this phone/.test(m11)&&/Saved to the team/.test(s11.line)&&!s11.dlg,{first:m11,line:s11.line,dlg:s11.dlg,rows:api.db.designs.length-before});
  await ctx.close(); }

/* ---- 12. (2.62.0) the team outbox: no signal → kept on the phone → sent by itself, never a copy ---- */
{ const N='12. ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones');
  api.mode.offline=true;
  await pg.tap('#save');
  await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('wait')||/team/i.test(document.getElementById('status').textContent),null,{timeout:30000,polling:100}).catch(()=>{});
  await pg.waitForFunction(()=>!document.getElementById('save').hidden,null,{timeout:10000,polling:100}).catch(()=>{});
  let s=await pg.evaluate(()=>({line:document.getElementById('teamStatus').textContent,wait:document.getElementById('teamStatus').classList.contains('wait'),spin:!!document.querySelector('#teamStatus .spin'),
    msg:document.getElementById('status').textContent,see:!document.getElementById('seeSaved').hidden,team:document.getElementById('teamOn').checked,box:JSON.parse(localStorage.getItem('studio:outbox:1stchoice')||'[]')}));
  ok(N+'no signal: "Saved on this phone", no spinner, nothing in the team yet',s.wait&&!s.spin&&/Saved on this phone/.test(s.line)&&api.db.designs.length===0,s);
  ok(N+'...one entry waiting in the outbox, the switch is off',s.box.length===1&&!s.team,{box:s.box,team:s.team});
  const lineBox=await pg.evaluate(()=>{ const r=document.getElementById('teamStatus').getBoundingClientRect(); return {w:Math.round(r.width),sw:document.getElementById('teamStatus').scrollWidth}; });
  ok(N+'the message fits the sheet (no sideways overflow)',lineBox.sw<=lineBox.w+1,lineBox);
  /* back online: sent by itself */
  api.mode.offline=false; await pg.evaluate(()=>window.dispatchEvent(new Event('online')));
  const sent=await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:20000,polling:200}).then(()=>true,()=>false);
  const row=api.db.designs[0];
  ok(N+'back online: sent by itself, the outbox is empty',sent&&api.db.designs.length===1,{sent,rows:api.db.designs.length});
  ok(N+'...with its photo and cover, in its collection',!!row&&Object.keys(api.files).filter(f=>f.includes(row.id)).length===2&&api.db.design_collections.some(x=>x.design_id===row.id),row&&Object.keys(api.files).filter(f=>f.includes(row.id)));
  const ln=await pg.evaluate(()=>({line:document.getElementById('teamStatus').textContent,ok:document.getElementById('teamStatus').classList.contains('ok'),see:!document.getElementById('seeSaved').hidden}));
  ok(N+'...the Save sheet then says "Saved to the team" and offers See it in Saved',ln.ok&&/Saved to the team/.test(ln.line)&&ln.see,ln);
  ok(N+'(while waiting, See it in Saved was hidden)',s.see===false,s.see);
  const toast=await pg.evaluate(()=>[...document.querySelectorAll('.toast,#planToast')].map(t=>t.textContent).join(' | '));
  ok(N+'a note says it is now saved to the team',/now saved to the team/.test(toast),toast);
  /* Save again on the same story: the same row, no copy */
  await pg.evaluate(()=>document.querySelector('#saveWhere [data-where="team"]').click()); await pg.waitForTimeout(400);
  await pg.tap('#save'); await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('ok'),null,{timeout:30000,polling:100}).catch(()=>{});
  ok(N+'Save again afterwards updates the same design (no copy)',api.db.designs.length===1,api.db.designs.length);
  /* kept on one page, sent from Home on the next visit */
  await pg.goto(BASE+'tools/restock.html?o=2'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Second one');
  api.mode.offline=true; await pg.tap('#save');
  await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('wait'),null,{timeout:30000,polling:100}).catch(()=>{});
  await pg.waitForTimeout(400); api.mode.offline=false;
  await pg.goto(BASE+'index.html'); 
  const home=await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:20000,polling:200}).then(()=>true,()=>false);
  ok(N+'a save kept on a tool page is sent from Home on the next visit',home&&api.db.designs.some(d=>d.name==='Second one'),{home,names:api.db.designs.map(d=>d.name)});
  await ctx.close(); }

/* ---- 13. (2.63.0) Home's "waiting to go to the team" bar ---- */
for(const scheme of ['light','dark']){ const N='13. '+scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Waiting one');
  api.mode.offline=true; await pg.tap('#save');
  await pg.waitForFunction(()=>document.getElementById('teamStatus').classList.contains('wait'),null,{timeout:30000,polling:100}).catch(()=>{});
  await pg.waitForTimeout(300);
  await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio,null,{polling:100}); await pg.waitForTimeout(800);
  let h=await pg.evaluate(()=>{ const b=document.getElementById('obxBar'); return {shown:!b.hidden,title:document.getElementById('obxTitle').textContent,sub:document.getElementById('obxSub').textContent,
    go:document.getElementById('obxGo').getBoundingClientRect().height,info:document.getElementById('obxInfo').getBoundingClientRect().height,sw:document.documentElement.scrollWidth}; });
  ok(N+'Home shows "1 design not sent yet" with Send now',h.shown&&h.title==='1 design not sent yet'&&h.go>=44&&h.info>=44&&h.sw<=390,h);
  await pg.tap('#obxInfo'); await pg.waitForSelector('dialog[open] .obx-list li',{timeout:5000}).catch(()=>{});
  await pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'),null,{timeout:3000,polling:100}).catch(()=>{});
  const dl=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); if(!d) return null; const r=d.getBoundingClientRect(); return {r:[r.top,r.bottom,r.left,r.right].map(Math.round),items:[...d.querySelectorAll('.obx-list li')].map(li=>li.querySelector('b').textContent),fits:r.top>=0&&r.bottom<=845&&r.left>=0&&r.right<=391}; });
  ok(N+'tapping it lists the waiting design in a sheet that fits the screen',dl&&dl.items.join()==='Waiting one'&&dl.fits,dl);
  if(scheme==='light'){
    await pg.tap('dialog[open] [data-obxdel]'); await pg.waitForTimeout(400);
    const conf=await pg.evaluate(()=>{ const ds=[...document.querySelectorAll('dialog[open]')]; return ds.length?ds[ds.length-1].querySelector('h3').textContent:''; });
    ok(N+'Remove asks first',/Remove “Waiting one”/.test(conf),conf);
    await pg.evaluate(()=>{ const ds=[...document.querySelectorAll('dialog[open]')]; ds[ds.length-1].querySelector('#obxNo').click(); });
    await pg.waitForTimeout(300);
    ok(N+'Keep it keeps it',JSON.parse(await pg.evaluate(()=>localStorage.getItem('studio:outbox:1stchoice')||'[]')).length===1);
    await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); if(d) d.querySelector('#obxClose').click(); }); await pg.waitForTimeout(300);
  } else { await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); if(d) d.querySelector('#obxClose').click(); }); await pg.waitForTimeout(300); }
  /* Send now, still offline: it stays, in words */
  await pg.tap('#obxGo'); await pg.waitForTimeout(1500);
  h=await pg.evaluate(()=>({shown:!document.getElementById('obxBar').hidden,toast:(document.getElementById('planToast')||{}).textContent||''}));
  ok(N+'Send now with no signal: it stays, and says so',h.shown&&/stays on this phone/.test(h.toast),h);
  api.mode.offline=false;
  await pg.evaluate(()=>{ window.__subs=[]; new MutationObserver(()=>window.__subs.push(document.getElementById('obxSub').textContent)).observe(document.getElementById('obxSub'),{childList:true,characterData:true,subtree:true}); });
  await pg.tap('#obxGo');
  const gone=await pg.waitForFunction(()=>document.getElementById('obxBar').hidden,null,{timeout:20000,polling:200}).then(()=>true,()=>false);
  ok(N+'Send now online: sent, the bar goes, the design is in the team',gone&&api.db.designs.some(d=>d.name==='Waiting one'),{gone,names:api.db.designs.map(d=>d.name)});
  const subs=await pg.evaluate(()=>window.__subs);   /* 2.86.0: the bar names the design it is sending, then its progress */
  ok(N+'while sending, the bar says which design, then its progress',subs.some(t=>/^Sending “Waiting one”/.test(t))&&subs.some(t=>/^Sending “Waiting one” · /.test(t))&&!subs.some(t=>/· Sending/.test(t)),subs);
  await ctx.close(); }

/* ---- 14.–15. (2.65.0) Create and the Video editor use the same outbox ---- */
{ const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG}); api.db.collections.push({id:'c-collabs',brand:'1stchoice',name:'Collabs'},{id:'c-restocks',brand:'1stchoice',name:'Restocks'});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('14: '+e.message));
  const box=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:outbox:1stchoice')||'[]'));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:30000}); await pg.waitForTimeout(500);
  await pg.tap('#crBar [data-cr="save"]'); await pg.waitForSelector('#crGo'); await pg.waitForTimeout(400);
  await pg.tap('#crWhere [data-where="team"]'); await pg.waitForSelector('#crCols [data-col]',{timeout:15000}); await pg.tap('#crCols [data-col="Collabs"]');
  await pg.fill('#crTName','Create offline');
  api.mode.offline=true; await pg.tap('#crTeamOnly');
  await pg.waitForFunction(()=>{ const el=document.getElementById('crSt'); return el.classList.contains('wait')||/Could not|Couldn’t|No connection/i.test(el.textContent); },null,{timeout:30000,polling:100}).catch(()=>{});   // 3.45.1: not "The connection dropped. Trying again"
  let c=await pg.evaluate(()=>({t:document.getElementById('crSt').textContent,wait:document.getElementById('crSt').classList.contains('wait')}));
  ok('14. Create with no signal: saved on this phone, waiting in the outbox',c.wait&&/on this phone/.test(c.t)&&(await box()).length===1&&api.db.designs.length===0,{c,box:(await box()).length});
  api.mode.offline=false; await pg.evaluate(()=>window.dispatchEvent(new Event('online')));
  await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:20000,polling:200}).catch(()=>{});
  c=await pg.evaluate(()=>({t:document.getElementById('crSt').textContent,ok:document.getElementById('crSt').classList.contains('ok')}));
  ok('14. ...back online: sent by itself, the sheet says "Saved to the team"',api.db.designs.some(d=>d.name==='Create offline'&&d.tool==='create')&&c.ok&&/Saved to the team/.test(c.t),{c,names:api.db.designs.map(d=>d.name)});
  /* 15. Video */
  await pg.goto(BASE+'tools/video.html'); await pg.waitForFunction(()=>window.__video&&window.__video().ready,null,{timeout:60000}); await pg.waitForTimeout(400);
  await pg.tap('#vdSave'); await pg.waitForSelector('dialog[open] #vsGo'); await pg.waitForTimeout(300);
  await pg.tap('#vsWhere [data-where="team"]'); await pg.waitForSelector('#vsCols [data-col]',{timeout:15000}); await pg.tap('#vsCols [data-col="Restocks"]');
  api.mode.offline=true; const n0=api.db.designs.length; await pg.tap('#vsTeam');
  await pg.waitForFunction(()=>/on this phone|Could not|Couldn’t|No connection/i.test(document.getElementById('vsSt').textContent),null,{timeout:30000,polling:100}).catch(()=>{});
  const v=await pg.evaluate(()=>document.getElementById('vsSt').textContent);
  ok('15. Video with no signal: saved on this phone, waiting in the outbox',/on this phone/.test(v)&&(await box()).length===1,{v,box:(await box()).length});
  api.mode.offline=false; await pg.evaluate(()=>window.dispatchEvent(new Event('online')));
  await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:20000,polling:200}).catch(()=>{});
  ok('15. ...back online: the video edits reach the team by themselves',api.db.designs.length===n0+1&&api.db.designs.some(d=>d.tool==='video'),api.db.designs.map(d=>d.tool));
  await ctx.close(); }

/* ---- 16. (2.66.0) leaving the page mid-save: the next page finishes it ---- */
{ const N='16. ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:{...CFG,stallMs:60000}});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Left mid-save');
  api.mode.stallUploads=1; await pg.tap('#save');
  await pg.waitForFunction(()=>/Sending/.test(document.getElementById('teamStatus').textContent),null,{timeout:20000,polling:100}).catch(()=>{});
  const mid=await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:outbox:1stchoice')||'[]'));
  ok(N+'while it sends, the save is already kept on the phone (with a heartbeat)',mid.length===1&&!!mid[0].beat,mid);
  const t=Date.now(); await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio,null,{polling:100}); await pg.waitForTimeout(600);
  const bar0=await pg.evaluate(()=>!document.getElementById('obxBar').hidden);
  ok(N+'Home does not send it while the beat is fresh (no double send)',!bar0&&api.db.designs.length===0,{bar0,rows:api.db.designs.length});
  const done=await pg.waitForFunction(()=>!localStorage.getItem('studio:outbox:1stchoice'),null,{timeout:45000,polling:500}).then(()=>true,()=>false);
  ok(N+'...then Home finishes it by itself: one design in the team with its photo',done&&api.db.designs.filter(d=>d.name==='Left mid-save').length===1,{done,s:Math.round((Date.now()-t)/1000),names:api.db.designs.map(d=>d.name)});
  await ctx.close(); }

/* ---- 17. (2.69.0) the HD can pictures that never arrive: the save stops with words (never a lower-quality picture), and works once they come ---- */
{ const N='17. ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const api=await supa(ctx); await realCloudPage(ctx,{config:CFG});
  await ctx.addInitScript(()=>{ window.STUDIO_HD_WAIT=3000; navigator.canShare=()=>true; navigator.share=async()=>{}; });
  let hold=true; const held=[]; await ctx.route(/brands\/1stchoice\/assets\/[^/]+\.png(\?|$)/,r=>{ if(hold) held.push(r); else r.continue(); });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.push({id:'a99',type:'asset',ref:'can-classic',w:300,x:300,y:1450}); S.layers.a99={dx:0,dy:0,k:1,color:null,hidden:false}; Studio.debug.render(); });
  await pg.waitForFunction(()=>Studio.debug.reg().some(r=>r.id==='a99'&&!r.empty),null,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(800);
  const words=[]; await pg.exposeFunction('__pw',t=>words.push(t));
  await pg.evaluate(()=>{ const el=document.getElementById('progressTxt'); if(el) new MutationObserver(()=>window.__pw(el.textContent)).observe(el,{childList:true,subtree:true,characterData:true}); });
  await pg.tap('#barSave'); await pg.waitForTimeout(500); const a=Date.now(); await pg.tap('#save');
  const msg=await pg.waitForFunction(()=>/HD pictures did not arrive/.test(document.getElementById('status').textContent),null,{timeout:12000,polling:100}).then(()=>true,()=>false);
  const st=await pg.evaluate(()=>({save:!document.getElementById('save').hidden&&!document.getElementById('save').disabled,done:!document.getElementById('doneBox').hidden}));
  ok(N+'HD cut-outs held back: the save stops in bounded time with words',msg&&Date.now()-a<9000&&held.length>0,{msg,ms:Date.now()-a,held:held.length});
  ok(N+'...the Save button is back and nothing claims to be saved',st.save&&!st.done,st);
  ok(N+'...the wait was described ("Getting the HD pictures…")',words.some(t=>/Getting the HD pictures/.test(t)),words.slice(0,4));
  hold=false; for(const r of held.splice(0)) r.continue().catch(()=>{});
  await pg.waitForTimeout(800); await pg.tap('#save');
  const ok2=await pg.waitForFunction(()=>!document.getElementById('doneBox').hidden,null,{timeout:20000,polling:100}).then(()=>true,()=>false);
  ok(N+'once the pictures arrive, Save works (full quality)',ok2&&await pg.evaluate(()=>!/did not arrive/.test(document.getElementById('status').textContent)));
  await ctx.close(); }

ok('no page errors',errs.length===0,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(x=>x.startsWith('FAIL')).length;
console.log(`save-ios: ${res.length-f} pass, ${f} fail, ${Math.round((Date.now()-t0)/1000)} s`); process.exit(f?1:0);
