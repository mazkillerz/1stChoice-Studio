/* 2.51.0 Copy to next week (Calendar ⋯ menu).
   1. The ⋯ menu has "Copy to next week" (>= 44px, icon) between Move to tomorrow and Delete; the menu fits the screen at 390 and 360.
   2. It adds a new post 7 days later with the same title, time, format, caption and designs; the original stays.
   3. A posted post's copy comes back as Ready (approved); the toast names the day; Undo removes the copy.
   4. Light + dark, no page errors.
   Run: node tests/cal-copy.mjs (server on :8080, or BASE=...). */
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
const mk=(id,day,at,status,title,o)=>({id,brand:'1stchoice',day,at,status,format:'story',title,caption:'Weekly line',hashtags:['cold'],design_ids:[dids[0]],author:'Sara',created_at:new Date().toISOString(),...(o||{})});
const ITEMS=[mk('w1',wd(1),'09:30','approved','Restock Monday'),mk('w2',wd(2),'18:00','posted','Posted Tuesday',{format:'post'})];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calPast','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week');
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const cal=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar);
for(const scheme of ['light','dark']){ for(const w of scheme==='light'?[390,360]:[390]){
  const T=scheme+' '+w+': ';
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:w,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const db=JSON.parse(JSON.stringify(db0)); db.calendar=JSON.parse(JSON.stringify(ITEMS)); await ctx.addInitScript({content:init(db)});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(400);
  await pg.tap('[data-mode="week"]'); await pg.waitForSelector('.cal-item[data-id="w1"]',{timeout:8000}); await pg.waitForTimeout(600);
  await pg.tap('.cal-item[data-id="w1"] .ci-more'); await pg.waitForSelector('dialog.cal-dlg[open] .cal-menu'); await pg.waitForTimeout(350);
  const rows=await pg.$$eval('dialog[open] .act-row',e=>e.map(x=>({t:x.textContent.trim(),h:x.getBoundingClientRect().height,svg:!!x.querySelector('svg')})));
  const ti=rows.map(r=>r.t), i=ti.indexOf('Copy to next week');
  ok(T+'the menu has Copy to next week after Move to tomorrow, before Delete',i>0&&ti[i-1]==='Move to tomorrow'&&ti[i+1]==='Delete',ti);
  ok(T+'the row is >= 44px with an icon',i>=0&&rows[i].h>=44&&rows[i].svg,rows[i]);
  const fit=await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop().getBoundingClientRect(); return {t:d.top,b:d.bottom,h:innerHeight}; });
  ok(T+'the menu fits the screen',fit.t>=0&&fit.b<=fit.h+1,fit);
  if(w===360){ await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())); await ctx.close(); continue; }
  await pg.tap('dialog[open] [data-a="week"]');
  await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar.length===3,null,{timeout:6000}).catch(()=>{});
  let c=await cal(pg); const cp=c.find(x=>x.id!=='w1'&&x.id!=='w2'), w1=c.find(x=>x.id==='w1');
  ok(T+'a copy is added 7 days later',!!cp&&cp.day===wd(8),cp&&cp.day);
  ok(T+'it keeps title, time, format, caption, hashtags and designs',cp&&cp.title==='Restock Monday'&&cp.at==='09:30'&&cp.format==='story'&&cp.caption==='Weekly line'&&JSON.stringify(cp.hashtags)==='["cold"]'&&cp.design_ids[0]===dids[0]&&cp.status==='approved',cp);
  ok(T+'the original stays where it was',w1&&w1.day===wd(1));
  const tt=await pg.waitForFunction(()=>/Copied to/.test((document.getElementById('hubToast')||{}).textContent||''),null,{timeout:3000}).then(()=>pg.textContent('#hubToast')).catch(()=>'');
  ok(T+'the toast names the day and offers Undo',/Copied to \w{3}/.test(tt)&&!!(await pg.$('#hubToast .toast-btn')),tt);
  await pg.tap('#hubToast .toast-btn');
  await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar.length===2,null,{timeout:6000}).catch(()=>{});
  c=await cal(pg); ok(T+'Undo removes the copy',c.length===2&&c.every(x=>x.id==='w1'||x.id==='w2'),c.map(x=>x.id));
  await pg.waitForTimeout(500);
  await pg.tap('.cal-item[data-id="w2"] .ci-more'); await pg.waitForSelector('dialog.cal-dlg[open] .cal-menu'); await pg.waitForTimeout(350);
  await pg.tap('dialog[open] [data-a="week"]');
  await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar.length===3,null,{timeout:6000}).catch(()=>{});
  c=await cal(pg); const cp2=c.find(x=>x.id!=='w1'&&x.id!=='w2');
  ok(T+'a posted post comes back as Ready next week',cp2&&cp2.status==='approved'&&cp2.day===wd(9)&&cp2.format==='post',cp2);
  await ctx.close(); } }
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
