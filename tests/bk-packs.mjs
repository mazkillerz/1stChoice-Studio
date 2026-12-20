/* 3.18.0 Brand kit → Occasion packs: each pack the kit lists, its season and what is inside.
   1. Settings → Brand kit has an "Occasion packs" section (and a Packs jump chip) with every listed pack by name.
   2. Season lines (clock 8 Dec 2026): a pack in season says "In season now"; yearly dates say "Every year, 1 Nov – 30 Nov";
      a pack with no dates says "Always on". Each row says what it holds (templates · pictures).
   3. "Templates" (>= 44px) on a pack with templates closes the sheet and opens Templates on that pack's chip.
   4. Light + dark, 390; no page errors.
   Run: node tests/bk-packs.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const clockAt=t=>{ const R=Date, off=t-R.now(); class D extends R{ constructor(...a){ if(a.length) super(...a); else super(R.now()+off); } static now(){ return R.now()+off; } } window.Date=D; };
for(const scheme of ['light','dark']){ const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(clockAt,new Date('2026-12-08T10:00:00').getTime());
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#setBtn'); await pg.waitForTimeout(500);
  await pg.tap('#setBtn'); await pg.waitForSelector('dialog.set-dlg[open]'); await pg.tap('[data-set="g:brand"]'); await pg.waitForSelector('dialog[open][data-group="brand"]'); await pg.waitForTimeout(450); await pg.tap('[data-set=brandkit]'); await pg.waitForSelector('dialog.bk-dlg[open] .bk-sec',{timeout:8000}); await pg.waitForTimeout(400);
  const r=await pg.evaluate(()=>{ const s=document.getElementById('bk-packs'); if(!s) return null;
    return {jump:!!document.querySelector('.bk-jump [data-j="packs"]'),rows:[...s.querySelectorAll('.bk-pack')].map(x=>({name:x.querySelector('b').textContent,when:x.querySelector('.bk-pw').textContent,what:(x.querySelector('.bk-pn')||{}).textContent||'',btn:x.querySelector('[data-pack]')?{cat:x.querySelector('[data-pack]').dataset.pack,h:x.querySelector('[data-pack]').getBoundingClientRect().height}:null}))}; });
  ok(T+'the Brand kit has an Occasion packs section and a Packs chip',!!r&&r.jump&&r.rows.length>=4,r);
  ok(T+'National Day: every year, 1 Nov – 30 Nov',(r&&r.rows.find(x=>/National Day/.test(x.name))||{}).when==='Every year, 1 Nov – 30 Nov',r&&r.rows.map(x=>x.name+': '+x.when));
  ok(T+'a pack in season says "In season now"',r&&r.rows.some(x=>x.when==='In season now'),r&&r.rows.map(x=>x.when));
  ok(T+'a pack with no dates says "Always on"',(r&&r.rows.find(x=>/December/.test(x.name))||{}).when==='Always on',r&&r.rows.map(x=>x.name+': '+x.when));
  ok(T+'rows say what they hold',r&&r.rows.every(x=>/template|picture|reel/.test(x.what)),r&&r.rows.map(x=>x.what));
  const nd=r&&r.rows.find(x=>/National Day/.test(x.name));
  ok(T+'a pack with templates has a Templates button >= 44px',nd&&nd.btn&&nd.btn.h>=44&&nd.btn.cat==='nationalday',nd);
  await pg.evaluate(()=>document.querySelector('#bk-packs [data-pack="nationalday"]').scrollIntoView({block:'center'})); await pg.waitForTimeout(200);
  await pg.tap('#bk-packs [data-pack="nationalday"]');
  const went=await pg.waitForFunction(()=>{ const v=document.getElementById('templatesView'); const c=document.querySelector('.tp-chip[aria-pressed="true"]'); return v&&!v.hidden&&c&&c.dataset.id==='nationalday'&&!document.querySelector('dialog.bk-dlg[open]'); },null,{timeout:8000}).then(()=>true,()=>false);
  ok(T+'Templates opens the Templates page on that pack\'s chip',went,await pg.evaluate(()=>({tv:!document.getElementById('templatesView')?.hidden,chip:document.querySelector('.tp-chip[aria-pressed="true"]')?.dataset.id,dlg:!!document.querySelector('dialog.bk-dlg[open]')})));
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((res.length-f)+' passed, '+f+' failed'); process.exit(f?1:0);
