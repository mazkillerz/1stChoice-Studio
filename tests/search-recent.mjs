/* 2.79.0 Search: recent designs before typing, and something to do when nothing is found.
   1. The empty search (tap the field) shows "Recent designs": up to 4 saved designs, newest use first (used_at beats updated_at),
      no team templates, each with its picture; tapping one opens the design sheet.
   2. A search with no result keeps the "Nothing found" text and lists "Instead": Save "<words>" as a new idea, Start a new design,
      Browse templates. The idea row opens New idea with the words typed in; under 3 letters there is no idea row.
   3. No saved designs (signed out): no Recent designs section.
   4. Rows >= 44px tall; light + dark at 390, desktop 1280; no page errors.
   Run: node tests/search-recent.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const mk=()=>{ const db=seedDesigns(); db.designs.seed6.used_at=new Date().toISOString();   // Collage, opened just now: first
  db.designs.seed3.kind='template'; db.designs.seed3.updated_at=new Date(Date.now()+60e3).toISOString(); return db; };   // a team template, newest: never listed
const run=async(scheme,vp,db,fn)=>{
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); ${db?`if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))});`:`localStorage.setItem('fakecloud-signedout','1');`} }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()); await pg.waitForSelector('#uq'); await pg.waitForTimeout(1200);
  await fn(pg); await ctx.close(); };
const recent=pg=>pg.$$eval('#usPanel [data-k="recent"] .us-row',l=>l.map(r=>({t:r.querySelector('.us-t').textContent,s:(r.querySelector('.us-s')||{}).textContent||'',h:r.getBoundingClientRect().height,pic:!!r.querySelector('.us-th')})));
for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const T=scheme+' '+vp.width+': ';
  await run(scheme,vp,mk(),async pg=>{
    await pg.click('#uq'); await pg.waitForTimeout(500);
    const r=await recent(pg);
    ok(T+'empty search shows Recent designs',r.length===4,r);
    ok(T+'newest use first (opened beats changed)',r[0]&&/^Collage/.test(r[0].t)&&/^Restock – 24 Oct/.test((r[1]||{}).t||''),r.map(x=>x.t));
    ok(T+'no team templates in Recent designs',!r.some(x=>/Restock – 21 Oct/.test(x.t)),r.map(x=>x.t));
    ok(T+'each row has a picture, the tool and when',r.every(x=>x.pic&&/ · /.test(x.s)),r);
    ok(T+'rows are >= 44px tall',r.every(x=>x.h>=44),r.map(x=>x.h));
    if(vp.width===390&&scheme==='light'){
      await pg.tap('#usPanel [data-k="recent"] .us-row'); await pg.waitForTimeout(700);
      ok('tapping a recent design opens its sheet',await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop(); return !!d&&/Collage/.test(d.textContent); }));
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    }
    await pg.fill('#uq','zzqx fridge'); await pg.waitForTimeout(500);
    const none=await pg.evaluate(()=>{ const p=document.getElementById('usPanel'); return {empty:!!p.querySelector('.us-empty'),rows:[...p.querySelectorAll('[data-k="none"] .us-row')].map(r=>({t:r.querySelector('.us-t').textContent,h:r.getBoundingClientRect().height}))}; });
    ok(T+'no result: Nothing found text stays',none.empty);
    ok(T+'no result: Instead lists idea, new design, templates',none.rows.map(x=>x.t).join('|')==='Save “zzqx fridge” as a new idea|Start a new design|Browse templates',none.rows);
    ok(T+'Instead rows are >= 44px tall',none.rows.every(x=>x.h>=44),none.rows);
    if(vp.width===390&&scheme==='dark'){
      await pg.tap('#usPanel [data-k="none"] .us-row'); await pg.waitForSelector('#idCT',{timeout:6000}).catch(()=>{});
      ok('the idea row opens New idea with the words typed in',await pg.evaluate(()=>{ const t=document.getElementById('idCT'); return !!t&&t.value==='zzqx fridge'; }));
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
    }
    await pg.fill('#uq','zq'); await pg.waitForTimeout(400);
    const short=await pg.$$eval('#usPanel [data-k="none"] .us-t',l=>l.map(x=>x.textContent));
    ok(T+'under 3 letters: no idea row',short.length===2&&!short.some(x=>/new idea/.test(x)),short);
  });
}
await run('light',{width:390,height:844},null,async pg=>{
  await pg.click('#uq'); await pg.waitForTimeout(500);
  ok('signed out: no Recent designs section',!(await pg.$('#usPanel [data-k="recent"]')));
});
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nsearch-recent: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
