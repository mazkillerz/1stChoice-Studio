/* 3.33.0 Templates (bsr-tpl 3.55.0: packs are tags; out of season → under Past): an occasion pack whose dates have passed folds away.
   - 15 Nov (National Day in season): its chip and its group come right after All, before Restock.
   - 14 Dec (out of season): it comes after Reels, before Team; Got Talent (all year) stays first; nothing is lost (same chips, same count).
   Run: node tests/tpl-season.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[]; const got={};
for(const [name,day] of [['in season','2026-11-15T09:00:00'],['out of season','2026-12-14T09:00:00']]){
  const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ localStorage.setItem('studio:welcome','1'); });
  const pg=await ctx.newPage(); await pg.clock.setFixedTime(new Date(day)); pg.on('pageerror',e=>errs.push(name+': '+e.message));
  await pg.goto(BASE+'index.html#templates'); await pg.waitForSelector('.tp-chip',{timeout:10000}); await pg.waitForTimeout(800);
  const r=await pg.evaluate(()=>({chips:[...document.querySelectorAll('.tp-chip')].map(c=>c.dataset.id),tags:[...document.querySelectorAll('.tp-tags .chip')].map(c=>c.dataset.t||'Past'),count:document.querySelector('.tp-count')?.textContent}));
  await pg.evaluate(()=>{ const p=document.querySelector('.tp-tags [data-past]'); if(p) p.click(); }); await pg.waitForTimeout(300);
  r.open=await pg.evaluate(()=>[...document.querySelectorAll('.tp-tags .chip')].map(c=>c.dataset.t||'Past'));
  got[name]=r; await ctx.close(); }
/* bsr-tpl (3.55.0): packs are tags under the folder chips; a pack out of season sits under Past, the chips never change */
const a=got['in season'], z=got['out of season'], past=r=>r.open.slice(r.open.indexOf('Past')+1);
ok('in season: National Day is a tag in the main row (not under Past)',a&&a.tags.includes('National Day')&&a.tags.indexOf('National Day')<(a.tags.indexOf('Past')<0?1e9:a.tags.indexOf('Past')),a&&a.tags);
ok('out of season: National Day sits under Past',z&&!z.tags.includes('National Day')&&past(z).includes('National Day'),z&&z.open);
ok('an all-year pack (Got Talent) is never under Past',a&&z&&a.tags.includes('Got Talent')&&z.tags.includes('Got Talent'),[a&&a.tags,z&&z.tags]);
ok('nothing lost: the same folder chips and the same count',a&&z&&a.chips.join()===z.chips.join()&&a.count===z.count&&a.chips.includes('Occasions'),[a&&a.chips,z&&z.chips,a&&a.count,z&&z.count]);
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
