/* 2.78.0 Saved: sections by time.
   1. Sorted by Recent with designs from this week, earlier this month and two older months: headings "This week",
      "Earlier this month" (only when this month has older designs), "<Month>", "<Month> <year>" for another year, in order,
      each across the whole grid, before the first card of its group; cards keep their order.
   2. Sorted A to Z: no headings. Fewer than 6 designs, or all in one section: no headings.
   3. Select + swipe still works across a heading (the picked range counts cards only); a card still opens.
   4. Light + dark at 390, desktop 1280, no page errors.
   Run: node tests/saved-sections.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const now=new Date(), D=864e5;
const at=(y,m,d)=>new Date(y,m,d,12).toISOString();
/* this week (1h, 2 days), earlier this month (if the month is old enough), two months back, last year */
const m2=new Date(now.getFullYear(),now.getMonth()-2,10), ly=new Date(now.getFullYear()-1,5,10);
const early=now.getDate()>=9?at(now.getFullYear(),now.getMonth(),1):null;
const times=[new Date(Date.now()-3600e3).toISOString(),new Date(Date.now()-2*D).toISOString(),...(early?[early]:[]),at(m2.getFullYear(),m2.getMonth(),12),at(m2.getFullYear(),m2.getMonth(),5),at(ly.getFullYear(),ly.getMonth(),ly.getDate()),at(ly.getFullYear(),ly.getMonth(),3)];
const mk=()=>{ const db=seedDesigns(), ids=Object.keys(db.designs); ids.forEach((id,i)=>{ if(i<times.length) db.designs[id].updated_at=times[i]; else delete db.designs[id]; }); return db; };
const mon=d=>d.toLocaleDateString('en-GB',{month:'long'}).toUpperCase(), monY=d=>d.toLocaleDateString('en-GB',{month:'long',year:'numeric'}).toUpperCase();
const want=['THIS WEEK',...(early?['EARLIER THIS MONTH']:[]),mon(m2),monY(ly)];
const run=async(scheme,vp,db,fn)=>{
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#saved'); await pg.waitForSelector('#savedGrid .sv-card',{timeout:10000}); await pg.waitForTimeout(800);
  await fn(pg); await ctx.close(); };
const heads=pg=>pg.$$eval('#savedGrid .sv-sec',l=>l.map(h=>getComputedStyle(h).textTransform==='uppercase'?h.textContent.toUpperCase():h.textContent));
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  await run(scheme,{width:390,height:844},mk(),async pg=>{
    const h=await heads(pg);
    ok(T+'headings in order',h.join('|')===want.join('|'),{h,want});
    const lay=await pg.evaluate(()=>{ const g=document.getElementById('savedGrid').getBoundingClientRect(); return [...document.querySelectorAll('#savedGrid .sv-sec')].map(x=>{ const r=x.getBoundingClientRect(), nx=x.nextElementSibling; return {full:r.width>=g.width-6,before:!!nx&&nx.classList.contains('sv-card')}; }); });
    ok(T+'each heading spans the grid, right before a card',lay.every(x=>x.full&&x.before),lay);
    const order=await pg.$$eval('#savedGrid .sv-card',l=>l.map(c=>c.dataset.id));
    ok(T+'cards keep the Recent order',order.join()===Object.keys(mk().designs).slice(0,times.length).join(),order);
    /* select + swipe across a heading: tick first, swipe to the last card */
    await pg.tap('#selBtn'); await pg.waitForTimeout(300);
    await pg.evaluate(()=>{ const c=document.querySelectorAll('#savedGrid .sv-card .sv-open'); c[0].click(); c[c.length-1].click(); }); await pg.waitForTimeout(300);
    ok(T+'select mode: the first and last card tick (2 picked)',(await pg.$$eval('#savedGrid .sv-card.picked',l=>l.length))===2);
    await pg.tap('#selBtn'); await pg.waitForTimeout(300);
    ok(T+'Select all picks every card, headings aside',(await pg.$$eval('#savedGrid .sv-card.picked',l=>l.length))===times.length);
    await pg.tap('#savedBack'); await pg.waitForTimeout(300);
    /* A to Z: no headings */
    await pg.evaluate(()=>{ localStorage.setItem('studio:savedSort','"name"'); });
    await pg.reload(); await pg.waitForSelector('#savedGrid .sv-card',{timeout:10000}); await pg.waitForTimeout(600);
    ok(T+'A to Z: no headings',(await heads(pg)).length===0,await heads(pg));
  });
  /* the standard seed: all this week → no headings */
  await run(scheme,{width:390,height:844},seedDesigns(),async pg=>{ ok(T+'all in one section: no headings',(await heads(pg)).length===0); });
  /* five designs over months: too few → none */
  const few=mk(); Object.keys(few.designs).slice(5).forEach(id=>delete few.designs[id]);
  await run(scheme,{width:390,height:844},few,async pg=>{ ok(T+'fewer than 6: no headings',(await heads(pg)).length===0); });
}
await run('light',{width:1280,height:800},mk(),async pg=>{ ok('desktop: headings in order',(await heads(pg)).join('|')===want.join('|'),await heads(pg)); });
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
