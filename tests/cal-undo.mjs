/* 3.31.0 Undo after deleting a calendar post.
   1. Delete still asks first; Delete removes the post and the toast offers Undo.
   2. Undo puts the very same post back (same id, day, time, title, caption, designs, status) and it shows in the week again.
   3. Light + dark, no page errors.
   Run: node tests/cal-undo.mjs (server on :8080, or BASE=...). */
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
const ITEMS=[mk('u1',wd(2),'09:30','approved','Restock Tuesday'),mk('u2',wd(3),'18:00','draft','Other post',{format:'post'})];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calPast','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week');
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const cal=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar);
const pick=x=>x&&JSON.stringify([x.id,x.day,x.at,x.status,x.format,x.title,x.caption,x.hashtags,x.design_ids,x.author]);
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const db=JSON.parse(JSON.stringify(db0)); db.calendar=JSON.parse(JSON.stringify(ITEMS)); await ctx.addInitScript({content:init(db)});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(400);
  await pg.tap('[data-mode="week"]'); await pg.waitForSelector('.cal-item[data-id="u1"]',{timeout:8000}); await pg.waitForTimeout(600);
  const before=(await cal(pg)).find(x=>x.id==='u1');
  await pg.tap('.cal-item[data-id="u1"] .ci-more'); await pg.waitForSelector('dialog.cal-dlg[open] .cal-menu'); await pg.waitForTimeout(350);
  await pg.tap('dialog.cal-dlg[open] [data-a="del"]'); await pg.waitForSelector('dialog.cal-dlg[open] [data-yes]');
  ok(T+'Delete still asks first',/Delete this post/.test(await pg.textContent('dialog.cal-dlg[open]')));
  await pg.tap('dialog.cal-dlg[open] [data-yes]');
  await pg.waitForFunction(()=>!document.querySelector('.cal-item[data-id="u1"]'),null,{timeout:6000}).catch(()=>{});
  ok(T+'Delete removes it',!(await cal(pg)).some(x=>x.id==='u1')&&!(await pg.$('.cal-item[data-id="u1"]')));
  const tt=await pg.waitForFunction(()=>/Deleted/.test((document.getElementById('hubToast')||{}).textContent||''),null,{timeout:3000}).then(()=>pg.textContent('#hubToast')).catch(()=>'');
  const btn=await pg.$('#hubToast:not([hidden]) .toast-btn');
  ok(T+'the toast says Deleted and offers Undo',/Deleted/.test(tt)&&!!btn&&(await btn.textContent())==='Undo',tt);
  const bb=btn&&await btn.boundingBox(); ok(T+'Undo is at least 44px tall',bb&&bb.height>=44,bb);
  await pg.tap('#hubToast .toast-btn');
  await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar.some(x=>x.id==='u1'),null,{timeout:6000}).catch(()=>{});
  const back=(await cal(pg)).find(x=>x.id==='u1');
  ok(T+'Undo puts the same post back (id, day, time, status, words, designs)',pick(back)===pick(before),[pick(before),pick(back)]);
  await pg.waitForSelector('.cal-item[data-id="u1"]',{timeout:6000}).catch(()=>{});
  ok(T+'it shows in the week again',!!(await pg.$('.cal-item[data-id="u1"]')));
  ok(T+'the other post was never touched',pick((await cal(pg)).find(x=>x.id==='u2'))===pick(ITEMS[1]));
  const t2=await pg.waitForFunction(()=>/Back in the calendar/.test((document.getElementById('hubToast')||{}).textContent||''),null,{timeout:3000}).then(()=>true).catch(()=>false);
  ok(T+'a second toast says it is back',t2);
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
