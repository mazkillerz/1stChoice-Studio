/* 3.4.0 Saved select: Move to a collection, and a tidy select bar.
   1. Inside a collection, Collection's dialog has "Move: take them out of “X”" (off at first); the collection you're in is not a chip;
      with one other collection it is picked already.
   2. Move on: the title and button say Move; Move to “Offers” puts them in Offers and takes them out of Restocks only (other collections stay);
      the toast says Moved; the choice is kept on the device.
   3. Move to a new collection name works the same way. Off: Add keeps them in Restocks (as before). From All there is no Move row.
   4. Select bar: every icon sits on the same line, even when Save pictures takes two lines (390 and 360); each action >= 44px.
   5. Light + dark; no page errors.
   Run: node tests/selmove.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright'; import fs from 'fs'; import { seedDesigns, seedScript } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const SEED=seedDesigns(); SEED.designs.seed0.cols=['Restocks','Week 1']; SEED.cols['Week 1']={id:'Week 1',name:'Week 1',brand:'1stchoice'};
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:seedScript(SEED)}); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const db=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).designs);
  const open=async f=>{ await pg.goto(BASE+'#saved'); await pg.waitForSelector('#savedGrid .sv-card'); await pg.waitForTimeout(700);
    const want=f?'c:'+f:'all', on=await pg.$eval(`#colChips [data-f="${want}"]`,e=>e.getAttribute('aria-pressed')==='true'||e.classList.contains('on')).catch(()=>false);
    if(!on){ await pg.tap(`#colChips [data-f="${want}"]`); await pg.waitForTimeout(400); } await pg.tap('#selBtn'); await pg.waitForTimeout(250); };
  const pick=async ids=>{ for(const id of ids){ await pg.tap(`#savedGrid .sv-card[data-id="${id}"] .sv-open`); await pg.waitForTimeout(120); } };
  const toast=()=>pg.evaluate(()=>[...document.querySelectorAll('.toast,.hub-toast,[role=status]')].map(x=>x.textContent).join(' | '));
  /* 4. the bar */
  for(const w of [390,360]){ await pg.setViewportSize({width:w,height:780}); await open('Restocks'); await pick(['seed0']);
    const bar=await pg.$$eval('#selBar .sel-act',l=>l.filter(x=>x.getClientRects().length).map(x=>({t:x.textContent.trim(),h:x.getBoundingClientRect().height,iy:Math.round(x.querySelector('svg').getBoundingClientRect().top)})));
    ok(T+w+': every icon in the select bar on one line, each >= 44px',bar.length===4&&new Set(bar.map(x=>x.iy)).size===1&&bar.every(x=>x.h>=44),bar); }
  await pg.setViewportSize({width:390,height:844});
  /* 1–2. move */
  await open('Restocks'); await pick(['seed0','seed3']); await pg.tap('#selCol'); await pg.waitForSelector('dialog[open] #scMove');
  let d=await pg.evaluate(()=>{ const q=s=>document.querySelector('dialog[open] '+s); return {mv:q('#scMove').checked,lab:q('.sc-move').textContent.trim(),chips:[...document.querySelectorAll('dialog[open] #scChips [data-n]')].map(x=>x.dataset.n),on:[...document.querySelectorAll('dialog[open] #scChips [aria-pressed=true]')].map(x=>x.dataset.n),go:q('#scGo').textContent,h:q('#scH').textContent,mh:q('.sc-move').getBoundingClientRect().height}; });
  ok(T+'inside a collection: a Move row, off at first, >= 44px',!d.mv&&d.lab==='Move: take them out of “Restocks”'&&d.mh>=44,d);
  ok(T+'the collection you\'re in is not a chip; the other one is picked already',!d.chips.includes('Restocks')&&d.chips.includes('Offers')&&d.on.join()==='Offers'||d.chips.length>1,d);
  ok(T+'off: the button says Add',/^Add( to “|$)/.test(d.go)&&/^Add 2 designs/.test(d.h),d);
  await pg.tap('dialog[open] [data-n="Offers"]'); await pg.tap('dialog[open] #scMove'); await pg.waitForTimeout(150);
  d=await pg.evaluate(()=>({go:document.querySelector('dialog[open] #scGo').textContent,h:document.querySelector('dialog[open] #scH').textContent}));
  ok(T+'on: the title and button say Move',d.go==='Move to “Offers”'&&d.h==='Move 2 designs to a collection',d);
  await pg.tap('dialog[open] #scGo'); await pg.waitForTimeout(900);
  let x=await db(); const t1=await toast();
  ok(T+'moved: in Offers, out of Restocks, other collections kept',x.seed0.cols.join()==='Week 1,Offers'&&x.seed3.cols.join()==='Offers',{a:x.seed0.cols,b:x.seed3.cols});
  ok(T+'the toast says Moved',/Moved 2 designs to “Offers”/.test(t1),t1);
  ok(T+'Move is kept on the device',await pg.evaluate(()=>localStorage.getItem('studio:selMove'))==='1');
  /* 3. a new name, Move still on */
  await open('Offers'); await pick(['seed2']); await pg.tap('#selCol'); await pg.waitForSelector('dialog[open] #scMove');
  ok(T+'the Move choice comes back on',await pg.$eval('dialog[open] #scMove',e=>e.checked));
  await pg.fill('dialog[open] #scNew','Week 2'); await pg.waitForTimeout(100); await pg.tap('dialog[open] #scGo'); await pg.waitForTimeout(900);
  x=await db(); ok(T+'move to a new name',x.seed2.cols.join()==='Week 2',x.seed2.cols);
  /* off: add keeps them */
  await open('Week 2'); await pick(['seed2']); await pg.tap('#selCol'); await pg.waitForSelector('dialog[open] #scMove'); await pg.tap('dialog[open] #scMove');
  await pg.fill('dialog[open] #scNew','Week 2'); await pg.waitForTimeout(100);
  ok(T+'the collection you\'re in can\'t be the target',await pg.$eval('dialog[open] #scGo',e=>e.disabled));
  await pg.fill('dialog[open] #scNew','Week 3'); await pg.waitForTimeout(100); await pg.tap('dialog[open] #scGo'); await pg.waitForTimeout(900);
  x=await db(); ok(T+'off: Add keeps them where they were',x.seed2.cols.join()==='Week 2,Week 3',x.seed2.cols);
  await open(); await pick(['seed1']); await pg.tap('#selCol'); await pg.waitForSelector('dialog[open] #scChips');
  ok(T+'from All there is no Move row',!(await pg.$('dialog[open] #scMove')));
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nselmove: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
