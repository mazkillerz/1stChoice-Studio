/* 2.73.0 Calendar: the week at a glance.
   1. This week (Week view) shows one quiet line over the days: "N planned · M ready" (M only when > 0), then a chip for each day
      from today on with nothing planned; the chips are the right days in order, each >= 44px.
   2. Tapping a free day opens "Plan a …" on that day.
   3. A past week shows no line; a week with a post every day from today says "Every day has a post"; an empty week says "Nothing planned yet".
   4. Light + dark at 390, 360 without sideways scroll, no page errors.
   Run: node tests/cal-wsum.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
const mk=(id,day,status)=>({id,brand:'1stchoice',day,at:'19:00',status,format:'story',title:'Post '+id,caption:'',hashtags:[],design_ids:[],author:'Sara',created_at:new Date().toISOString()});
const run=async(scheme,w,items,fn)=>{
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:w,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calPast','1'); localStorage.setItem('studio:calMode','week'); localStorage.setItem('studio:who','{"name":"Sara"}'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify({designs:{},collections:[],calendar:items}))}); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForSelector('.cal-week',{timeout:8000}); await pg.waitForTimeout(700);
  await fn(pg); await ctx.close(); };
/* the week Studio shows starts on the day weekStart() picks: read it from the page */
const weekDays=pg=>pg.$$eval('#calendarView .cal-day',l=>l.map(x=>x.dataset.day));
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  await run(scheme,390,[],async pg=>{
    const days=await weekDays(pg), t=iso(today), live=days.filter(d=>d>=t);
    ok(T+'an empty week says Nothing planned yet',await pg.$eval('#calendarView .cal-wsum',e=>/Nothing planned yet/.test(e.textContent)));
    ok(T+'3.5.0: an empty week: no chips (the days\' own + does it), a hint instead',(await pg.$$eval('#calendarView .cws-day',l=>l.length))===0&&await pg.$eval('#calendarView .cal-wsum',e=>/Tap \+ on a day/.test(e.textContent)));
  });
}
/* seeded weeks: compute from the page's own week */
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  let days=[]; await run(scheme,390,[],async pg=>{ days=await weekDays(pg); });
  const t=iso(today), live=days.filter(d=>d>=t), last=days[6];
  const items=[mk('a',live[0],'draft'),mk('b',last,'approved')];   /* one draft today, one ready post on the week's last day */
  await run(scheme,390,items,async pg=>{
    const txt=await pg.$eval('#calendarView .cws-h',e=>e.textContent.replace(/\s+/g,' ').trim());
    ok(T+'"2 planned · 1 ready"',txt==='2 planned · 1 ready',txt);
    const want=live.filter(d=>d!==live[0]&&d!==last), chips=await pg.$$eval('#calendarView .cws-day',l=>l.map(x=>{ const r=x.getBoundingClientRect(); return {d:x.dataset.add,h:r.height,w:r.width}; }));
    ok(T+'free days are the right ones, in order',chips.map(c=>c.d).join()===want.join(),{chips,want});
    ok(T+'free-day chips are >= 44px',chips.every(c=>c.h>=44&&c.w>=44),chips);
    if(chips.length){ await pg.tap(`#calendarView .cws-day[data-add="${chips[0].d}"]`); await pg.waitForSelector('dialog[open] #calEH',{timeout:4000}); await pg.waitForTimeout(300);
      ok(T+'tapping a free day plans a post on it',await pg.$eval('dialog[open] #calDay',(e,d)=>e.value===d,chips[0].d)); await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())); await pg.waitForTimeout(300); }
    await pg.tap('#calendarView [data-nav="-1"]'); await pg.waitForTimeout(700);
    ok(T+'a past week shows no line',!(await pg.$('#calendarView .cal-wsum')));
  });
  await run(scheme,360,live.map((d,i)=>mk('f'+i,d,'draft')),async pg=>{
    ok(T+'a full week says Every day has a post',await pg.$eval('#calendarView .cal-wsum',e=>/Every day has a post/.test(e.textContent)));
    ok(T+'360: no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  });
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
