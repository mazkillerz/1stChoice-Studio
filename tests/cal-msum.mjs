/* 2.98.0 Calendar: the month at a glance (Month view).
   1. This month shows one quiet line over the grid: "N planned · M ready" (or "Nothing planned yet"), then "K free days left" and the
      longest run of free days from today on as one chip ("Thu 10 – Mon 14  5 days", >= 44px) that plans a post on its first day.
   2. No two free days in a row: "next:" and a chip for the next free day. Every day planned: "Every day has a post".
   3. A past month shows no line. Light + dark at 390, 360 without sideways scroll, desktop 1280; no page errors.
   Run: node tests/cal-msum.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate()), last=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
const live=Array.from({length:last-today.getDate()+1},(_,i)=>iso(new Date(today.getFullYear(),today.getMonth(),today.getDate()+i)));
const mk=(id,day,status)=>({id,brand:'1stchoice',day,at:'19:00',status,format:'story',title:'Post '+id,caption:'',hashtags:[],design_ids:[],author:'Sara',created_at:new Date().toISOString()});
const run=async(scheme,w,items,fn)=>{
  const phone=w<500, ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:w,height:phone?844:800},isMobile:phone,hasTouch:phone});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calMode','month'); localStorage.setItem('studio:who','{"name":"Sara"}'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify({designs:{},collections:[],calendar:items}))}); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForSelector('[data-mode="month"]',{timeout:8000}); if(!(await pg.$('.cal-month'))){ await pg.click('[data-mode="month"]'); } await pg.waitForSelector('.cal-month',{timeout:8000}); await pg.waitForTimeout(700);
  await fn(pg,phone); await ctx.close(); };
/* the longest run of free days from today on, as the page should work it out */
const longest=busy=>{ let best=null, run=null; live.forEach(d=>{ if(!busy.includes(d)){ run=run?{a:run.a,b:d,n:run.n+1}:{a:d,b:d,n:1}; if(!best||run.n>best.n) best=run; } else run=null; }); return best; };
const line=pg=>pg.$eval('#calendarView .cal-msum',e=>e.textContent.replace(/\s+/g,' ').trim()).catch(()=>null);
for(const [scheme,w] of [['light',390],['dark',390],['light',1280]]){
  const T=scheme+' '+w+': ';
  await run(scheme,w,[],async pg=>{
    const t=await line(pg), chip=await pg.$eval('#calendarView .cws-gap, #calendarView .cal-msum .cws-day',x=>({d:x.dataset.add,h:x.getBoundingClientRect().height})).catch(()=>null);
    ok(T+'an empty month: Nothing planned yet, all the days left are free',!!t&&/^Nothing planned yet/.test(t)&&t.includes(live.length+' free day'+(live.length===1?'':'s')+' left'),t);
    ok(T+'the chip starts today, >= 44px',!!chip&&chip.d===live[0]&&chip.h>=44,chip);
  });
  /* seeded: a draft today, a ready post two days on, a draft five days on (where the month still has room) */
  const busy=[live[0],live[2],live[5]].filter(Boolean), items=busy.map((d,i)=>mk('s'+i,d,i===1?'approved':'draft')), best=longest(busy);
  await run(scheme,w,items,async (pg,phone)=>{
    const h=await pg.$eval('#calendarView .cal-msum .cws-h',e=>e.textContent.replace(/\s+/g,' ').trim());
    const ready=items.filter(x=>x.status==='approved').length;
    ok(T+'"N planned · M ready"',h===items.length+' planned'+(ready?' · '+ready+' ready':''),h);
    const t=await line(pg), free=live.length-busy.length;
    ok(T+'"K free days left"',t.includes(free+' free day'+(free===1?'':'s')+' left'),t);
    if(best&&best.n>1){
      const g=await pg.$eval('#calendarView .cws-gap',x=>({d:x.dataset.add,t:x.textContent.replace(/\s+/g,' ').trim(),h:x.getBoundingClientRect().height,lab:x.getAttribute('aria-label')}));
      ok(T+'longest gap chip: its first day and length',g.d===best.a&&g.t.endsWith(best.n+' days')&&g.h>=44&&/first of \d+ free days in a row/.test(g.lab),{g,best});
      await (phone?pg.tap('#calendarView .cws-gap'):pg.click('#calendarView .cws-gap')); await pg.waitForSelector('dialog[open] #calEH',{timeout:4000}); await pg.waitForTimeout(300);
      ok(T+'tapping it plans a post on the gap\'s first day',await pg.$eval('dialog[open] #calDay',(e,d)=>e.value===d,best.a)); await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())); await pg.waitForTimeout(300);
    }
    await pg.click('#calendarView [data-nav="-1"]'); await pg.waitForTimeout(700);
    ok(T+'a past month shows no line',!(await pg.$('#calendarView .cal-msum')));
  });
}
/* every other day planned: no two free days in a row -> "next:" and the next free day */
{ const busy=live.filter((d,i)=>i%2===0), freeD=live.filter((d,i)=>i%2===1);
  await run('light',360,busy.map((d,i)=>mk('o'+i,d,'draft')),async pg=>{
    const t=await line(pg), c=await pg.$eval('#calendarView .cal-msum .cws-day',x=>x.dataset.add).catch(()=>null);
    if(freeD.length) ok('every other day: "next:" and the next free day',/next:/.test(t)&&c===freeD[0]&&!(await pg.$('#calendarView .cws-gap')),{t,c});
    ok('360: no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  });
  await run('dark',390,live.map((d,i)=>mk('f'+i,d,'draft')),async pg=>{ ok('every day planned: "Every day has a post"',/Every day has a post/.test(await line(pg))); });
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncal-msum: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
