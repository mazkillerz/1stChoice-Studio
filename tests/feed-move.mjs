/* 2.44.0 Feed: move planned posts by dragging one onto another (their day and time swap).
   1 a one-line hint above the grid when 2+ planned tiles (touch wording on a phone, drag wording on a computer); none with fewer
   2 phone: press and hold a planned tile, slide onto another planned tile, let go: the two swap day + time in the cloud, the grid re-orders, a toast says so, no edit sheet opens
   3 phone: a quick swipe (no hold) moves nothing; a plain tap still opens the edit sheet
   4 a drop on a posted tile moves nothing; a posted tile cannot be lifted
   5 computer: mouse drag swaps at once
   6 light + dark, no page errors
   Run: node tests/feed-move.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const off=n=>{ const d=new Date(); return iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)); };
const db0=seedDesigns(), dids=Object.keys(db0.designs);
const mk=(id,n,at,status,format,title,design)=>({id,brand:'1stchoice',day:off(n),at,status,format,title,caption:'',hashtags:[],design_ids:design?[design]:[],author:'Sara',created_at:new Date().toISOString()});
const ITEMS=[mk('p1',10,'09:00','draft','post','Planned far',dids[0]),mk('p2',5,'18:00','approved','reel','Planned reel',dids[1]),mk('p3',3,'08:00','draft','post','Planned near',null),mk('q1',-1,'12:00','posted','post','Posted one',dids[2])];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false}));
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const dbWith=items=>{ const d=JSON.parse(JSON.stringify(db0)); d.calendar=items; return d; };
async function ctxOf(opts,items,scheme){ const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme||'light',...opts});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init(dbWith(items))}); const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); return [ctx,pg]; }
const PH={viewport:{width:390,height:844},isMobile:true,hasTouch:true}, PC={viewport:{width:1280,height:800}};
const openFeed=async(pg,touch)=>{ await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(500); if(touch) await pg.tap('[data-mode="feed"]'); else await pg.click('[data-mode="feed"]'); await pg.waitForSelector('.feed-tile',{timeout:8000}); await pg.waitForTimeout(700); };
const center=(pg,id)=>pg.$eval(`.feed-tile[data-id="${id}"]`,e=>{ const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
const cal=async pg=>Object.fromEntries((await pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar)).map(x=>[x.id,x.day+' '+x.at]));
const order=pg=>pg.$$eval('.feed-tile',e=>e.map(x=>x.dataset.id).join());
async function touchDrag(pg,from,to,{hold=450,steps=10}={}){ const s=await pg.context().newCDPSession(pg); const a=await center(pg,from), z=await center(pg,to);
  const pt=(x,y)=>[{x,y,id:1,radiusX:4,radiusY:4,force:1}];
  await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(a.x,a.y)}); await pg.waitForTimeout(hold);
  for(let i=1;i<=steps;i++){ await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(a.x+(z.x-a.x)*i/steps,a.y+(z.y-a.y)*i/steps)}); await pg.waitForTimeout(16); }
  await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await s.detach(); }
const sheetOpen=pg=>pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].length>0);

for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const [ctx,pg]=await ctxOf(PH,ITEMS,scheme); await openFeed(pg,true);
  const hint=await pg.$eval('.feed-hint',e=>e.textContent.trim()).catch(()=>'');
  ok(T+'1 hint above the grid (touch wording)',/Press and hold a planned post/.test(hint),hint);
  const o0=await order(pg); ok(T+'(start order p1,p2,p3,q1)',o0==='p1,p2,p3,q1',o0);
  const before=await cal(pg);
  await touchDrag(pg,'p1','p3'); await pg.waitForTimeout(250);
  ok(T+'2 no edit sheet opened by the drag',!(await sheetOpen(pg)));
  await pg.waitForFunction(()=>{ const c=JSON.parse(localStorage.getItem('fakecloud')).calendar, a=c.find(x=>x.id==='p1'); return a&&a.at==='08:00'; },null,{timeout:6000}).catch(()=>{});
  const after=await cal(pg);
  ok(T+'2 press-hold-drag swaps day + time of the two planned posts',after.p1===before.p3&&after.p3===before.p1&&after.p2===before.p2,{before,after});
  ok(T+'2 a toast says it swapped',await pg.waitForFunction(()=>/Swapped/.test((document.getElementById('hubToast')||{}).textContent||''),null,{timeout:3000}).then(()=>true).catch(()=>false));
  await pg.waitForTimeout(500); const o1=await order(pg); ok(T+'2 the grid re-ordered (p3 first now)',o1==='p3,p2,p1,q1',o1);
  await pg.tap('#hubToast .toast-btn'); await pg.waitForFunction(at=>JSON.parse(localStorage.getItem('fakecloud')).calendar.find(x=>x.id==='p1').at===at,'09:00',{timeout:6000}).catch(()=>{});
  ok(T+'2 Undo in the toast swaps them back (2.46.0)',JSON.stringify(await cal(pg))===JSON.stringify(before),await cal(pg)); await pg.waitForTimeout(500);
  /* quick swipe without hold */
  const b2=await cal(pg); await touchDrag(pg,'p2','p1',{hold:30,steps:6}); await pg.waitForTimeout(600);
  ok(T+'3 a quick swipe without a hold moves nothing',JSON.stringify(await cal(pg))===JSON.stringify(b2));
  await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())); await pg.waitForTimeout(300);
  /* drop on posted */
  const b3=await cal(pg); await touchDrag(pg,'p2','q1'); await pg.waitForTimeout(700);
  ok(T+'4 a drop on a posted tile moves nothing',JSON.stringify(await cal(pg))===JSON.stringify(b3));
  await touchDrag(pg,'q1','p2'); await pg.waitForTimeout(700);
  ok(T+'4 a posted tile cannot be lifted',JSON.stringify(await cal(pg))===JSON.stringify(b3));
  await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())); await pg.waitForTimeout(300);
  await pg.tap('.feed-tile[data-id="p2"]'); await pg.waitForTimeout(700);
  ok(T+'3 a plain tap still opens the edit sheet',await sheetOpen(pg));
  const sw=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(T+'no sideways scroll',sw<=0,sw);
  await ctx.close();
}
/* fewer than two planned: no hint */
{ const [ctx,pg]=await ctxOf(PH,[ITEMS[0],ITEMS[3]]); await openFeed(pg,true); ok('1 no hint with one planned post',!(await pg.$('.feed-hint'))); await ctx.close(); }
/* computer */
{ const [ctx,pg]=await ctxOf(PC,ITEMS); await openFeed(pg,false);
  ok('1 computer hint says drag',/^Drag a planned post/.test(await pg.$eval('.feed-hint',e=>e.textContent.trim()).catch(()=>'')));
  const before=await cal(pg), a=await center(pg,'p2'), z=await center(pg,'p1');
  await pg.mouse.move(a.x,a.y); await pg.mouse.down(); for(let i=1;i<=12;i++){ await pg.mouse.move(a.x+(z.x-a.x)*i/12,a.y+(z.y-a.y)*i/12); await pg.waitForTimeout(16); } await pg.mouse.up();
  await pg.waitForFunction(()=>{ const c=JSON.parse(localStorage.getItem('fakecloud')).calendar; return c.find(x=>x.id==='p2').at==='09:00'; },null,{timeout:6000}).catch(()=>{});
  const after=await cal(pg); ok('5 computer: mouse drag swaps at once',after.p2===before.p1&&after.p1===before.p2,{before,after});
  await pg.waitForTimeout(300); ok('5 no edit sheet after a mouse drag',!(await sheetOpen(pg)));
  await ctx.close(); }
ok('6 no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
