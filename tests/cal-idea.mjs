/* 3.14.0 Calendar → Ideas: a post that came from an idea opens it.
   1. A post an idea points to (idea.calendar_id) has "Open the idea" in its ⋯ menu (>= 44px, with the bulb icon); other posts don't.
   2. Tapping it goes to the Ideas tab and opens that idea's sheet.
   3. A deleted idea gives no link. Light + dark, 390 and 360, no page errors.
   Run: node tests/cal-idea.mjs (server on :8080, or BASE=...). */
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
const db0=seedDesigns(), dids=Object.keys(db0.designs), now=new Date().toISOString();
const mk=(id,day,title)=>({id,brand:'1stchoice',day,at:'19:00',status:'draft',format:'post',title,caption:'Weekly line',hashtags:[],design_ids:[dids[0]],author:'Sara',created_at:now});
const ITEMS=[mk('p1',wd(2),'From an idea'),mk('p2',wd(3),'On its own'),mk('p3',wd(4),'Idea gone')];
const IDEAS=[{id:'i1',brand:'1stchoice',title:'Ice in the sun',note:'',type:'post',stage:'planned',sort:0,calendar_id:'p1',created_at:now,updated_at:now},
  {id:'i2',brand:'1stchoice',title:'Old one',note:'',type:'post',stage:'planned',sort:1,calendar_id:'p3',deleted_at:now,created_at:now,updated_at:now}];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:calPast','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week');
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const menuRows=pg=>pg.$$eval('dialog.cal-dlg[open] .act-row',a=>a.map(x=>({a:x.dataset.a,t:x.textContent.trim(),h:x.getBoundingClientRect().height,svg:!!x.querySelector('svg')})));
for(const scheme of ['light','dark']){ for(const w of scheme==='light'?[390,360]:[390]){
  const T=scheme+' '+w+': ';
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:w,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const db=JSON.parse(JSON.stringify(db0)); db.calendar=JSON.parse(JSON.stringify(ITEMS)); db.ideas=JSON.parse(JSON.stringify(IDEAS)); await ctx.addInitScript({content:init(db)});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(400);
  await pg.tap('[data-mode="week"]'); await pg.waitForSelector('.cal-item[data-id="p1"]',{timeout:8000}); await pg.waitForTimeout(600);
  const open=async id=>{ await pg.tap('.cal-item[data-id="'+id+'"] .ci-more'); await pg.waitForSelector('dialog.cal-dlg[open] .cal-menu'); await pg.waitForTimeout(350); return menuRows(pg); };
  const close=async()=>{ await pg.tap('#calMX'); await pg.waitForSelector('dialog.cal-dlg[open]',{state:'detached'}).catch(()=>{}); await pg.waitForTimeout(250); };
  let r=await open('p2'); ok(T+'a post with no idea has no idea link',!r.some(x=>x.a==='idea'),r.map(x=>x.a)); await close();
  r=await open('p3'); ok(T+'a deleted idea gives no link',!r.some(x=>x.a==='idea'),r.map(x=>x.a)); await close();
  r=await open('p1'); const row=r.find(x=>x.a==='idea');
  ok(T+'a post from an idea has "Open the idea"',!!row&&row.t==='Open the idea',r.map(x=>x.t));
  ok(T+'the row is >= 44px with an icon',row&&row.h>=44&&row.svg,row);
  await pg.tap('dialog.cal-dlg[open] .act-row[data-a="idea"]');
  const went=await pg.waitForSelector('dialog.id-edit[open]',{timeout:8000}).then(()=>true,()=>false); await pg.waitForTimeout(300);
  const st=await pg.evaluate(()=>({hash:location.hash,ideas:!document.getElementById('ideasView').hidden,title:(document.querySelector('dialog.id-edit[open] #idTitle')||{}).value}));
  ok(T+'it opens the Ideas tab and that idea',went&&st.ideas&&st.title==='Ice in the sun',st);
  await ctx.close();
} }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((res.length-f)+' passed, '+f+' failed'); process.exit(f?1:0);
