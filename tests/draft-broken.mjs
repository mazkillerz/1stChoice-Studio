/* Studio 3.19.1 (debug round): an unfinished story whose photo the phone can no longer read still opens.
   Before, one unreadable photo made the whole draft fail: ?draft= showed a raw error and the banner's Continue did nothing.
   Checks, phone 390×844 touch: a Restock draft with a photo, then its stored photo replaced by bytes that are not a picture:
   - ?draft=<id> opens it with no page error and no raw error message, and the URL keeps the draft
   - the banner's Continue opens it too
   Run like tests/full.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i?' ('+i+')':'')); };
const b=await chromium.launch(); const errs=[];
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:qAuto','0'); }catch(e){} });
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
const photo=fs.readdirSync(S).find(f=>/\.jpe?g$/i.test(f));
await pg.goto(BASE+'tools/restock.html'); await pg.waitForTimeout(1200);
await pg.setInputFiles('#pick',S+photo); await pg.waitForTimeout(1800);
await pg.goto(BASE+'index.html'); await pg.waitForTimeout(800);   // leaving writes the draft
const dr=await pg.evaluate(async()=>{ const pre='studio:draft:1stchoice:restock:'; let k=null; for(let i=0;i<localStorage.length;i++){ const x=localStorage.key(i); if(x.startsWith(pre)&&!x.slice(pre.length).includes(':')) k=x; }
  if(!k) return null; const d=JSON.parse(localStorage.getItem(k)), pfx=d.pfx||k, pk=(d.keys||[]).find(Boolean); if(!pk) return {id:k.slice(pre.length),photo:false};
  const db=await new Promise((res,rej)=>{ const r=indexedDB.open('studio',1); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
  await new Promise((res,rej)=>{ const t=db.transaction('files','readwrite'); t.objectStore('files').put(new Blob(['not a picture'],{type:'image/jpeg'}),pfx+':'+pk); t.oncomplete=res; t.onerror=()=>rej(t.error); });
  return {id:k.slice(pre.length),photo:true}; });
ok('a draft with a photo was written, and its photo is now unreadable',dr&&dr.photo,JSON.stringify(dr));
if(dr){
  await pg.goto(BASE+'tools/restock.html?draft='+dr.id); await pg.waitForTimeout(1800);
  const st=await pg.evaluate(()=>({url:location.search,status:(document.getElementById('status')||{}).textContent||''}));
  ok('?draft= opens it: the URL keeps the draft and no raw error shows',st.url.includes(dr.id)&&!/unexpected|undefined|null|error|failed to|could not/i.test(st.status),JSON.stringify(st));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForTimeout(1500);
  const bar=await pg.isVisible('#draftGo');
  if(bar){ await pg.click('#draftGo'); await pg.waitForTimeout(1500); }
  const st2=await pg.evaluate(()=>({url:location.search,status:(document.getElementById('status')||{}).textContent||''}));
  ok('the banner offers it and Continue opens it',bar&&st2.url.includes(dr.id),JSON.stringify({bar,...st2}));
}
ok('no page errors',!errs.length,errs.slice(0,3).join(' | '));
await b.close();
res.forEach(r=>console.log(r)); const f=res.filter(r=>r.startsWith('FAIL')).length;
console.log(`draft-broken: ${res.length-f} pass, ${f} fail`); process.exit(f?1:0);
