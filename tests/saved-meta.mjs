/* 3.10.0 Saved cards: the line under a design's name never ends in "…".
   1. Phone 390 / 360 (3 a row): the line is just the time; no collection squeezed in; nothing cut off.
   2. A wider card (tablet 800): the time and the collection, not cut off.
   3. Inside a collection, the card doesn't repeat it: it names another collection the design is in, or none.
   4. Light + dark; no page errors.
   Run: node tests/saved-meta.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright'; import fs from 'fs'; import { seedDesigns, seedScript } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const SEED=seedDesigns(); SEED.designs.seed0.cols=['Restocks','Offers'];
const lines=pg=>pg.$$eval('#savedGrid .sv-card',l=>l.map(c=>{ const s=c.querySelector('.sv-txt > span'), w=c.querySelector('.sv-colw'); return {id:c.dataset.id,t:s.innerText.replace(/\s+/g,' ').trim(),cut:s.scrollWidth>s.clientWidth+1,col:!!w&&getComputedStyle(w).display!=='none',colT:w?w.textContent.replace(/[ ·]/g,''):''}; }));
for(const scheme of ['light','dark']){
  for(const [w,phone] of [[390,true],[360,true],[800,false]]){
    const T=scheme+' '+w+': ';
    const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:phone,hasTouch:phone,colorScheme:scheme,serviceWorkers:'block'});
    await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
    await ctx.addInitScript({content:seedScript(SEED)}); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
    const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
    await pg.goto(BASE+'#saved'); await pg.waitForSelector('#savedGrid .sv-card'); await pg.waitForTimeout(800);
    let L=await lines(pg);
    ok(T+'no line under a name is cut off',L.every(x=>!x.cut),L.filter(x=>x.cut));
    if(phone) ok(T+'3 a row: just the time, no collection squeezed in',L.every(x=>!x.col),L.filter(x=>x.col));
    else ok(T+'a wider card shows the collection too',L.find(x=>x.id==='seed0').col&&L.find(x=>x.id==='seed0').colT==='Restocks',L.find(x=>x.id==='seed0'));
    if(!phone){ await pg.click('#colChips [data-f="c:Restocks"]'); await pg.waitForTimeout(500); L=await lines(pg);
      const a=L.find(x=>x.id==='seed0'), c=L.find(x=>x.id==='seed3');
      ok(T+'inside Restocks: a card names its other collection, not Restocks',!!a&&a.colT==='Offers'&&!!c&&c.colT==='',{a,c}); }
    await ctx.close();
  }
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nsaved-meta: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
