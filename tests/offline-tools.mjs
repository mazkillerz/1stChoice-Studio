/* 2.93.0 Offline: tools and drafts open with no connection; updates keep the pictures; Home offers Reload after an update.
   Uses the real service worker (no serviceWorkers:'block').
   1. Pictures go in their own cache (studio-media-1), separate from the code cache; Home fetches the brand's sample photos once (studio:warm:<brand>).
   2. Offline: Offer and Collage open with their sample photos (no failed requests); the Video editor starts a blank video with a short note, no error.
   3. Offline: a draft made online is in Continue editing and opens with its words.
   4. A new version (sw.js changed): Home shows "Studio has been updated." with Reload (>= 44px); the media cache is kept with its pictures,
      the old code cache is gone. A tool page shows nothing. No page errors.
   Run: node tests/offline-tools.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const SW=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8'), NEXT=new URL('../_sw-test-next.js',import.meta.url);   // a temporary "next version" (deleted at the end)
const tidy=()=>{ try{ fs.unlinkSync(NEXT); }catch(_){} }; process.on('exit',tidy);
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
const watch=p=>{ const fails=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('requestfailed',r=>{ const u=r.url(); if(!/supabase|fonts\.g/.test(u)) fails.push(u.replace(BASE,'')); }); return fails; };
const pg=await ctx.newPage(); watch(pg);
await pg.goto(BASE+'index.html'); await pg.evaluate(()=>navigator.serviceWorker.ready); await pg.waitForTimeout(2500); await pg.reload();
await pg.waitForFunction(()=>localStorage.getItem('studio:warm:1stchoice'),null,{timeout:25000}).catch(()=>{});
const c1=await pg.evaluate(async()=>{ const o={}; for(const k of await caches.keys()) o[k]=(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname); return o; });
const codeKey=Object.keys(c1).find(k=>/^studio-v/.test(k)), media=c1['studio-media-1']||[];
ok('pictures have their own cache, apart from the code',!!codeKey&&media.length>0,Object.keys(c1));
const want=await pg.evaluate(()=>[...new Set(Object.values(Studio.brand?Studio.brand().samples||{}:{}).flat())]).catch(()=>[]);
ok('Home fetched the brand sample photos once (kept in the media cache)',!!(await pg.evaluate(()=>localStorage.getItem('studio:warm:1stchoice')))&&media.filter(p=>/\/samples\//.test(p)).length>=10,media.filter(p=>/samples/.test(p)));
/* a draft made online */
const t=await ctx.newPage(); watch(t); await t.goto(BASE+'tools/offer.html'); await t.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:15000}); await t.waitForTimeout(800);
await t.tap('#bar [data-open]:nth-child(2)'); await t.waitForTimeout(400);
const inp=t.locator('.sheet.open :is(input[type="text"],textarea):visible').first(); await inp.fill('Offline draft words'); await t.waitForTimeout(1800); await t.close();
await ctx.setOffline(true);
for(const [path,name] of [['tools/offer.html','Offer'],['tools/collage.html','Collage']]){
  const p=await ctx.newPage(); const fails=watch(p); await p.goto(BASE+path); await p.waitForTimeout(2500);
  ok('offline: '+name+' opens with its sample photos (nothing failed)',fails.length===0&&await p.evaluate(()=>document.getElementById('view').width>0),fails); await p.close(); }
{ const p=await ctx.newPage(); watch(p); await p.goto(BASE+'tools/video.html'); await p.waitForTimeout(3500);
  const v=await p.evaluate(()=>({err:!document.getElementById('vdErr').hidden,toast:(document.getElementById('vdToast')||{}).textContent||''}));
  ok('offline: the Video editor starts a blank video with a note, no error',!v.err&&/offline/.test(v.toast),v); await p.close(); }
{ const p=await ctx.newPage(); watch(p); await p.goto(BASE+'index.html'); await p.waitForTimeout(2500);
  const href=await p.evaluate(()=>{ const a=document.querySelector('#continueList .ccard a[href*="offer"], #continueList a[href*="offer"]'); return a?a.getAttribute('href'):null; });
  ok('offline: the draft is in Continue editing',!!href,href);
  if(href){ await p.goto(new URL(href,BASE+'index.html').href); await p.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:15000}); await p.waitForTimeout(1500);
    ok('offline: the draft opens with its words',await p.evaluate(()=>JSON.stringify(Studio.debug.S.values).includes('Offline draft words'))); }
  await p.close(); }
await ctx.setOffline(false);
/* a new version arrives while Home and a tool are open */
const tool=await ctx.newPage(); watch(tool); await tool.goto(BASE+'tools/restock.html'); await tool.waitForTimeout(1500);
await pg.goto(BASE+'index.html'); await pg.waitForTimeout(1500);
fs.writeFileSync(NEXT,SW.replace(/const VERSION='[^']+'/,"const VERSION='studio-v-test-next'"));
await pg.evaluate(()=>navigator.serviceWorker.register('_sw-test-next.js',{scope:'./',updateViaCache:'none'}));
await pg.waitForFunction(()=>{ const t=document.getElementById('hubToast'); return t&&!t.hidden&&/updated/.test(t.textContent); },null,{timeout:45000,polling:100}).catch(()=>{});   // 3.0.0: the test SW precaches the whole shell; under a 4-at-a-time run that took more than 15 s
const up=await pg.evaluate(()=>{ const t=document.getElementById('hubToast'); const bt=t&&t.querySelector('button'); return t?{text:t.querySelector('span').textContent,btn:bt&&bt.textContent,h:bt?bt.getBoundingClientRect().height:0,hid:t.hidden}:null; });
ok('after an update Home offers Reload',!!up&&!up.hid&&up.text==='Studio has been updated.'&&up.btn==='Reload'&&up.h>=44,up);
ok('a tool page shows nothing',await tool.evaluate(()=>!document.getElementById('hubToast')));
for(let i=0;i<80;i++){ if(await pg.evaluate(async k=>{ const l=await caches.keys(); return !l.includes(k)&&l.includes('studio-v-test-next'); },codeKey)) break; await pg.waitForTimeout(250); }   // the old code cache goes once the new worker has activated
const c2=await pg.evaluate(async()=>{ const o={}; for(const k of await caches.keys()) o[k]=(await (await caches.open(k)).keys()).length; return o; });
ok('the update keeps the media cache and its pictures; the old code cache is gone',c2['studio-media-1']>=media.length&&!c2[codeKey]&&!!c2['studio-v-test-next'],{c2,before:media.length,codeKey});
await pg.evaluate(()=>{ window.__beforeReload=1; });
await Promise.all([pg.waitForEvent('load',{timeout:20000}).catch(()=>{}),pg.tap('#hubToast button')]); await pg.waitForSelector('#homeView',{timeout:15000}).catch(()=>{});
ok('Reload reloads Home',await pg.evaluate(()=>!!document.getElementById('homeView')&&!window.__beforeReload));   // a fresh page (the toast may show again if the test worker activates late)
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\noffline-tools: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
