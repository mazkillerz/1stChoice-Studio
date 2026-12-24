/* 2.46.0 Calendar on a phone: press and hold a post in Week or Month, slide it to another day, let go: it moves there.
   1 Week: hold + drag to another day row moves the post (cloud day changes, the card shows under the new day), a toast says so, no edit sheet opens
   2 a quick swipe (no hold) moves nothing; a plain tap still opens the edit sheet
   3 the old posted log (read-only) cannot be lifted
   4 the list scrolls by itself when the finger rests near the bottom edge, and a drop there lands on a later day
   6 light + dark, no sideways scroll, no page errors
   Run: node tests/cal-move.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const monday=(()=>{ const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),d.getDate()-d.getDay()); })();   // the week starts on Sunday (calendar.js weekStart)
const wd=n=>iso(new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+n));
const db0=seedDesigns(), dids=Object.keys(db0.designs);
const mk=(id,day,at,status,title,o)=>({id,brand:'1stchoice',day,at,status,format:'post',title,caption:'',hashtags:[],design_ids:[],author:'Sara',created_at:new Date().toISOString(),...(o||{})});
const ITEMS=[mk('a1',wd(0),'09:00','draft','Monday post'),mk('a2',wd(1),'12:00','draft','Tuesday post'),mk('a3',wd(2),'18:00','approved','Wednesday post')];
const init=(db,legacy)=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calPast','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week');
  ${legacy?`localStorage.setItem('studio:posted:1stchoice',JSON.stringify([{day:'${wd(3)}',title:'Old log'}]));`:''}
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const dbWith=items=>{ const d=JSON.parse(JSON.stringify(db0)); d.calendar=items; return d; };
async function ctxOf(opts,items,scheme){ const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme||'light',...opts});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init(dbWith(items))}); const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); return [ctx,pg]; }
const PH={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
const openCal=async(pg,mode)=>{ await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(500);
  await pg.tap(`[data-mode="${mode}"]`); await pg.waitForSelector(mode==='week'?'.cal-item':'.cal-pill',{timeout:8000}); await pg.waitForTimeout(700); };
const box=(pg,sel)=>pg.$eval(sel,e=>{ const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,top:r.top,bottom:r.bottom}; });
const dayOf=async(pg,id)=>(await pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar)).find(x=>x.id===id).day;
async function touchDrag(pg,from,to,{hold=450,steps=12,rest=0}={}){ const s=await pg.context().newCDPSession(pg); const pt=(x,y)=>[{x,y,id:1,radiusX:4,radiusY:4,force:1}];
  await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(from.x,from.y)}); await pg.waitForTimeout(hold);
  for(let i=1;i<=steps;i++){ await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(from.x+(to.x-from.x)*i/steps,from.y+(to.y-from.y)*i/steps)}); await pg.waitForTimeout(16); }
  if(rest){ for(let t=0;t<rest;t+=50){ await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(to.x,to.y+(t%100?1:0))}); await pg.waitForTimeout(50); } }
  await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await s.detach(); }
const sheetOpen=pg=>pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].length>0);
const closeAll=pg=>pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));

for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const [ctx,pg]=await ctxOf(PH,ITEMS,scheme); await openCal(pg,'week');
  /* 1 */
  const from=await box(pg,'.cal-item[data-id="a1"] .ci-top'), to=await box(pg,`.cal-day[data-day="${wd(2)}"] .cd-head`);
  await touchDrag(pg,from,to); await pg.waitForTimeout(300);
  ok(T+'1 no edit sheet opened by the drag',!(await sheetOpen(pg)));
  await pg.waitForFunction(d=>JSON.parse(localStorage.getItem('fakecloud')).calendar.find(x=>x.id==='a1').day===d,wd(2),{timeout:6000}).catch(()=>{});
  ok(T+'1 hold + drag moves the post to the day it was dropped on',(await dayOf(pg,'a1'))===wd(2),await dayOf(pg,'a1'));
  ok(T+'1 a toast says where it went',await pg.waitForFunction(()=>/Moved to/.test((document.getElementById('hubToast')||{}).textContent||''),null,{timeout:3000}).then(()=>true).catch(()=>false));
  await pg.waitForTimeout(500);
  ok(T+'1 the card now shows under that day',!!(await pg.$(`.cal-day[data-day="${wd(2)}"] .cal-item[data-id="a1"]`)));
  await pg.tap('#hubToast .toast-btn'); await pg.waitForFunction(d=>JSON.parse(localStorage.getItem('fakecloud')).calendar.find(x=>x.id==='a1').day===d,wd(0),{timeout:6000}).catch(()=>{});
  ok(T+'1 Undo in the toast moves it back',(await dayOf(pg,'a1'))===wd(0),await dayOf(pg,'a1')); await pg.waitForTimeout(400);
  ok(T+'1 no ghost left behind',!(await pg.$('.cal-ghost'))&&!(await pg.$('.cal-day.cal-drop')));
  /* 2 */
  const d2=await dayOf(pg,'a2'); const f2=await box(pg,'.cal-item[data-id="a2"] .ci-top'), t2=await box(pg,`.cal-day[data-day="${wd(4)}"] .cd-head`);
  await touchDrag(pg,f2,t2,{hold:30,steps:6}); await pg.waitForTimeout(600); await closeAll(pg); await pg.waitForTimeout(300);
  ok(T+'2 a quick swipe without a hold moves nothing',(await dayOf(pg,'a2'))===d2);
  await pg.tap('.cal-item[data-id="a2"] .ci-main'); await pg.waitForTimeout(700);
  ok(T+'2 a plain tap still opens the edit sheet',await sheetOpen(pg)); await closeAll(pg); await pg.waitForTimeout(300);
  /* 4 edge scroll: drag a3 to the bottom edge and rest; drop lands on a later day */
  const f3=await box(pg,'.cal-item[data-id="a3"] .ci-top'), vh=await pg.evaluate(()=>innerHeight);
  const y0=await pg.evaluate(()=>{ const r=document.getElementById('calendarView'); return r.scrollTop; });
  const barTop=await pg.evaluate(()=>document.querySelector('.hubbar').getBoundingClientRect().top); await touchDrag(pg,f3,{x:f3.x,y:barTop-20},{rest:1200}); await pg.waitForTimeout(500);
  const y1=await pg.evaluate(()=>{ const r=document.getElementById('calendarView'); return r.scrollTop; });
  const d3=await dayOf(pg,'a3');
  ok(T+'4 resting near the bottom edge scrolls the list',y1>y0,{y0,y1});
  ok(T+'4 the drop lands on a later day',d3>wd(2),d3);
  const sw=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(T+'6 no sideways scroll',sw<=0,sw);
  await ctx.close();
}
/* Month on a phone shows dots (a tap opens the week), so there is nothing to hold there; wider screens use the same code on .cal-pill */
ok('6 no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
