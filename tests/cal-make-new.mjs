/* 2.71.0 Make the design from a NEW planned post (backlog #85).
   1. Plan a post (hub + on the Calendar tab): "Make the design" is hidden until a format is chosen, then shows (>= 44px).
   2. Tapping it saves the post once (with the typed caption, day and format) and opens the chooser for that format;
      every maker link carries post=<the new id>.
   3. A second tap cannot save twice; no page errors; light + dark at 390.
   Run: node tests/cal-make-new.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const init=`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calMode','week'); }catch(e){}`;
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#calendar'); await pg.waitForSelector('.cal-bar'); await pg.waitForTimeout(800);
  await pg.tap('#fab'); await pg.waitForSelector('dialog[open] #calEH',{timeout:6000}); await pg.waitForTimeout(400);
  ok(T+'new post: Make the design hidden before a format',await pg.$eval('dialog[open] #calMake',e=>e.hidden));
  await pg.tap('dialog[open] [data-fmt="story"]'); await pg.waitForTimeout(150);
  const m=await pg.$eval('dialog[open] #calMake',e=>({hidden:e.hidden,h:e.getBoundingClientRect().height}));
  ok(T+'shows once a format is chosen (>= 44px)',!m.hidden&&m.h>=44,m);
  await pg.fill('dialog[open] #calCap','Caption for the new one');
  const before=await pg.evaluate(()=>(JSON.parse(localStorage.getItem('fakecloud')||'{}').calendar||[]).length);
  await pg.$eval('dialog[open] #calMake',e=>{ e.click(); e.click(); });
  await pg.waitForSelector('dialog[open] #calMkH',{timeout:6000}); await pg.waitForTimeout(400);
  const rows=await pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).calendar||[]);
  const n=rows.filter(r=>r.caption==='Caption for the new one');
  ok(T+'the post is saved once, with its caption and format',rows.length===before+1&&n.length===1&&n[0].format==='story'&&!!n[0].id,{before,after:rows.length,n});
  const links=await pg.$$eval('dialog[open] .act-list .act-row',e=>e.map(a=>a.getAttribute('href')||''));
  ok(T+'the chooser links carry post=<new id>',links.length>=2&&n[0]&&links.every(h=>h.includes('post='+encodeURIComponent(n[0].id))),links);
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
