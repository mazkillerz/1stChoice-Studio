/* 3.33.0 Templates: an occasion pack whose dates have passed goes after the everyday groups.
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
  const r=await pg.evaluate(()=>({chips:[...document.querySelectorAll('.tp-chip')].map(c=>c.dataset.id),groups:[...document.querySelectorAll('#templatesView .tp-h')].map(h=>(h.closest('[data-cat]')||h).dataset.cat||h.textContent.trim()),count:document.querySelector('.tp-count')?.textContent}));
  got[name]=r; await ctx.close(); }
const a=got['in season'], z=got['out of season'], nd=c=>c.findIndex(x=>/nd|national/i.test(x));
ok('in season: National Day comes right after All, before Restock',a&&nd(a.chips)>0&&nd(a.chips)<a.chips.indexOf('restock'),a&&a.chips);
ok('out of season: National Day comes after Reels (or the last everyday group), before Team',z&&nd(z.chips)>z.chips.indexOf('restock')&&(z.chips.indexOf('reels')<0||nd(z.chips)>z.chips.indexOf('reels'))&&(z.chips.indexOf('team')<0||nd(z.chips)<z.chips.indexOf('team')),z&&z.chips);
const gt=c=>c.indexOf('gottalent');
ok('an all-year pack (Got Talent) stays before the everyday groups in both, first out of season',a&&z&&gt(a.chips)>0&&gt(a.chips)<a.chips.indexOf('restock')&&z.chips[1]==='gottalent',[a&&a.chips,z&&z.chips]);
ok('nothing lost: the same chips and the same count',a&&z&&[...a.chips].sort().join()===[...z.chips].sort().join()&&a.count===z.count,[a&&a.count,z&&z.count]);
ok('the All view follows the chip order (first group is not National Day out of season)',z&&!/national/i.test(String(z.groups[0]||'')),z&&z.groups.slice(0,3));
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
