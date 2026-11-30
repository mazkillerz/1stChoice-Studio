/* 2.56.0 Make the design from a planned post (Calendar).
   1. A post with no design (not posted) has "Make the design" in its ⋯ menu and in its edit sheet; a post with a design or a
      posted one has neither.
   2. The chooser lists the makers for the format (story: Restock story, Photo story, New story; post: New post, Carousel,
      From a template; reel: Video editor, New story); every link carries post=<id>; rows >= 44px; it fits at 390.
   3. A team save from the maker puts the new design on the post (toast says so); the post keeps its day, time and caption.
   4. A draft keeps the post (record field `post`); a fresh visit without ?post links nothing; light + dark, no page errors.
   Run: node tests/cal-make.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const sun=(()=>{ const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),d.getDate()-d.getDay()); })();
const wd=n=>iso(new Date(sun.getFullYear(),sun.getMonth(),sun.getDate()+n));
const db0=seedDesigns(), dids=Object.keys(db0.designs);
const mk=(id,day,status,format,title,ds)=>({id,brand:'1stchoice',day,at:'19:00',status,format,title,caption:'Line for '+id,hashtags:[],design_ids:ds||[],author:'Sara',created_at:new Date().toISOString()});
const ITEMS=[mk('s1',wd(1),'draft','story','Story to make'),mk('p1',wd(2),'approved','post','Post to make'),mk('r1',wd(3),'draft','reel','Reel to make'),mk('h1',wd(4),'approved','story','Has a design',[dids[0]]),mk('x1',wd(5),'posted','story','Posted one')];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week');
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const cal=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar);
const closeAll=pg=>pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const db=JSON.parse(JSON.stringify(db0)); db.calendar=JSON.parse(JSON.stringify(ITEMS)); await ctx.addInitScript({content:init(db)});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/fonts|ERR_FAILED|net::|favicon|Failed to load resource/.test(m.text())) errs.push(T+m.text()); });
  const openCal=async()=>{ await pg.goto(BASE+'index.html?o='+Math.random()+'#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(400); await pg.tap('[data-mode="week"]'); await pg.waitForSelector('.cal-item[data-id="s1"]',{timeout:8000}); await pg.waitForTimeout(600); };
  const menuRows=async id=>{ await pg.tap(`.cal-item[data-id="${id}"] .ci-more`); await pg.waitForSelector('dialog.cal-dlg[open] .cal-menu'); await pg.waitForTimeout(300); const r=await pg.$$eval('dialog[open] .act-row',e=>e.map(x=>x.textContent.trim())); return r; };
  await openCal();
  ok(T+'a post with no design has Make the design in its ⋯ menu',(await menuRows('s1')).includes('Make the design')); await closeAll(pg); await pg.waitForTimeout(250);
  ok(T+'a post with a design has none',!(await menuRows('h1')).includes('Make the design')); await closeAll(pg); await pg.waitForTimeout(250);
  ok(T+'a posted post has none',!(await menuRows('x1')).includes('Make the design')); await closeAll(pg); await pg.waitForTimeout(250);
  const chooser=async id=>{ await menuRows(id); await pg.tap('dialog[open] [data-a="make"]'); await pg.waitForSelector('dialog[open] #calMkH',{timeout:4000}); await pg.waitForTimeout(350);
    const r=await pg.$$eval('dialog[open] .act-list .act-row',e=>e.map(a=>({t:a.textContent.trim(),h:a.getAttribute('href')||'',ht:a.getBoundingClientRect().height})));
    const fit=await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop().getBoundingClientRect(); return d.top>=0&&d.bottom<=innerHeight+1; }); return {r,fit}; };
  let c=await chooser('s1');
  ok(T+'story: Restock story, Photo story, New story',c.r.map(x=>x.t).join('|')==='Restock story|Photo story|New story',c.r.map(x=>x.t));
  ok(T+'every link carries post=s1, rows >= 44px, fits the screen',c.r.every(x=>/[?&]post=s1\b/.test(x.h)&&x.ht>=44)&&c.fit,c);
  await closeAll(pg); await pg.waitForTimeout(250);
  c=await chooser('p1'); ok(T+'post: New post, Carousel, From a template',c.r.map(x=>x.t).join('|')==='New post|Carousel|From a template',c.r.map(x=>x.t)); await closeAll(pg); await pg.waitForTimeout(250);
  c=await chooser('r1'); ok(T+'reel: Video editor first',c.r[0]&&c.r[0].t==='Video editor'&&/video\.html\?post=r1/.test(c.r[0].h),c.r); await closeAll(pg); await pg.waitForTimeout(250);
  await pg.tap('.cal-item[data-id="s1"] .ci-main').catch(()=>pg.tap('.cal-item[data-id="s1"]')); await pg.waitForSelector('dialog.cal-edit[open]',{timeout:5000}); await pg.waitForTimeout(350);
  ok(T+'the edit sheet shows Make the design',await pg.isVisible('dialog.cal-edit[open] #calMake'));
  await pg.tap('dialog.cal-edit[open] #calMake'); ok(T+'it opens the same chooser',await pg.waitForSelector('dialog[open] #calMkH',{timeout:4000}).then(()=>true).catch(()=>false));
  await closeAll(pg); await pg.waitForTimeout(250);
  await pg.tap('.cal-item[data-id="h1"] .ci-main').catch(()=>pg.tap('.cal-item[data-id="h1"]')); await pg.waitForSelector('dialog.cal-edit[open]',{timeout:5000}); await pg.waitForTimeout(300);
  ok(T+'a post with a design: no Make the design in its sheet',!(await pg.isVisible('dialog.cal-edit[open] #calMake'))); await closeAll(pg);

  if(scheme==='light'){
    await pg.goto(BASE+'tools/restock.html?preset=rs-glow&post=s1'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
    ok('the maker remembers the post after rewriting its address',await pg.evaluate(()=>Studio.postPending()==='s1'&&!/post=/.test(location.search)));
    await pg.$eval('[data-seg="gfx"] .seg[data-v="dots"]',e=>e.click()); await pg.waitForFunction(()=>Studio.debug.draftId(),null,{timeout:8000}); await pg.waitForTimeout(1400);
    ok('its draft keeps the post',await pg.evaluate(()=>Object.keys(localStorage).filter(k=>/^studio:draft:[^:]+:restock:[^:]+$/.test(k)).some(k=>JSON.parse(localStorage.getItem(k)).post==='s1')));
    await pg.tap('#barSave'); await pg.waitForTimeout(700); await pg.waitForFunction(()=>document.getElementById('teamOn'),null,{polling:100}); await pg.waitForTimeout(1200);
    await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-newcol]',{timeout:15000}); await pg.waitForTimeout(300); if(await pg.isHidden('#teamNewRow')) await pg.tap('#teamCols [data-newcol]'); await pg.fill('#teamNewCol','Plan');
    await pg.tap('#save');
    await pg.waitForFunction(()=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).calendar.find(i=>i.id==='s1'); return x.design_ids.length>0; },null,{timeout:30000,polling:200}).catch(()=>{});
    const items=await cal(pg), s1=items.find(x=>x.id==='s1'), dbs=await pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).designs);
    ok('the team save puts the new design on the post',s1.design_ids.length===1&&!!dbs[s1.design_ids[0]]&&dbs[s1.design_ids[0]].tool==='restock',s1.design_ids);
    ok('the post keeps its day, time and caption',s1.day===wd(1)&&s1.at==='19:00'&&s1.caption==='Line for s1');
    ok('a toast says so',await pg.waitForFunction(()=>/Added to the planned post/.test((document.getElementById('planToast')||{}).textContent||''),null,{timeout:4000}).then(()=>true).catch(()=>false));
    ok('the post is forgotten after linking',await pg.evaluate(()=>!Studio.postPending()));
    await pg.goto(BASE+'tools/restock.html?preset=rs-glow'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
    ok('a fresh visit without ?post has nothing pending',await pg.evaluate(()=>!Studio.postPending()));
    const keep=await pg.evaluate(async()=>{ if(!window.StudioCloud){ await new Promise(r=>{ const s=document.createElement('script'); s.src='../assets/cloud.js'; s.onload=r; document.head.appendChild(s); }); } return StudioCloud.linkPost('h1','other'); });
    ok('linkPost never replaces a post\'s design',keep===null);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
