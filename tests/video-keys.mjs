/* 3.38.0 Video timeline for the keyboard and screen readers (backlog #88).
   - The playhead (#vdHead) is the slider (role, value text that follows the time, focus ring); the timeline is a group, not a slider.
   - No slider or button holds another control (axe nested-interactive).
   - One Tab stop for the blocks: the chosen block, else the first; Arrow Right/Left move along a row, Down/Up to the nearest block of the next
     row, Home/End to the row's ends; Enter chooses it (the edit panel follows); a block scrolled out of view comes into view.
   - Arrow keys on the playhead still move one frame (Shift: one second); Space plays.
   Computer 1280×800 light + dark. Run: node tests/video-keys.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,300)+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const scheme of ['light','dark']){ const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/video.html'); await pg.waitForFunction(()=>window.__video&&window.__video().ready,null,{timeout:60000}); await pg.waitForTimeout(500);
  /* two text layers (at 1 s and 5 s) so the Text row has blocks next to the clip */
  const unsel=()=>pg.evaluate(()=>{ document.querySelectorAll('dialog[open]').forEach(d=>d.close()); const x=document.querySelector('#vdSheet:not([hidden]) .vd-done,#vdSheet:not([hidden]) [data-done]'); if(x) x.click(); document.getElementById('vtIn').dispatchEvent(new MouseEvent('click',{bubbles:true})); });
  for(const t of [1,5]){ await unsel(); await pg.waitForTimeout(300); await pg.evaluate(t=>{ const h=document.getElementById('vdHead'); h.focus(); h.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true})); for(let i=0;i<t;i++) h.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true})); },t);
    await pg.click('#bar [data-open="text"]'); await pg.waitForSelector('#vdShB [data-addtxt]'); await pg.click('#vdShB [data-addtxt]'); await pg.waitForTimeout(400);
    await pg.evaluate(()=>{ const d=document.querySelector('#vdSheet .done,#vdSheet [data-done],#vdDone'); if(d) d.click(); }); await pg.waitForTimeout(300); }
  await pg.evaluate(()=>{ const s=document.querySelector('.vt-blk.sel'); if(s) s.click(); document.getElementById('vtIn').click(); }); await pg.waitForTimeout(300);
  const a=await pg.evaluate(()=>{ const h=document.getElementById('vdHead'), s=document.getElementById('vtScroll');
    const nested=[...document.querySelectorAll('[role=slider],[role=button],button')].filter(x=>x.querySelector('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"]),[role=button],[role=slider]')).map(x=>x.id||x.className);
    return {hr:h.getAttribute('role'),ht:h.tabIndex,hv:h.getAttribute('aria-valuetext'),sr:s.getAttribute('role'),hidden:h.getAttribute('aria-hidden'),nested,blocks:document.querySelectorAll('.vt-blk').length,stops:[...document.querySelectorAll('.vt-blk')].filter(x=>x.tabIndex===0).length}; });
  ok(T+'the playhead is a focusable slider with a value text; the timeline is not a slider',a.hr==='slider'&&a.ht===0&&/seconds of/.test(a.hv)&&a.sr!=='slider'&&a.hidden===null,a);
  ok(T+'no slider or button holds another control',a.nested.length===0,a.nested);
  ok(T+'the blocks are one Tab stop',a.blocks>=2&&a.stops===1,a);
  /* playhead keys */
  await pg.focus('#vdHead'); await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowRight'); const k1=await pg.evaluate(()=>window.__video().t);
  await pg.keyboard.press('Shift+ArrowRight'); const k2=await pg.evaluate(()=>window.__video().t);
  ok(T+'on the playhead: an arrow is one frame, Shift+arrow one second',Math.abs(k1-1/30)<.002&&Math.abs(k2-k1-1)<.002,{k1,k2});
  ok(T+'the value text follows',/^1\.0 seconds/.test(await pg.getAttribute('#vdHead','aria-valuetext')),await pg.getAttribute('#vdHead','aria-valuetext'));
  const ring=await pg.evaluate(()=>getComputedStyle(document.getElementById('vdHead')).boxShadow); ok(T+'the playhead shows a focus ring',/0px 0px 0px 3px/.test(ring),ring);
  /* Tab reaches the first block; arrows move */
  await pg.focus('#vdHead'); await pg.keyboard.press('Tab');
  let f=await pg.evaluate(()=>{ const e=document.activeElement; return {blk:e.classList.contains('vt-blk'),k:e.dataset.k,id:e.dataset.id,first:e===document.querySelector('.vt-blk')}; });
  ok(T+'Tab from the playhead reaches the first block',f.blk&&f.first,f);
  const lane=await pg.evaluate(()=>[...document.activeElement.closest('.vt-lane').querySelectorAll('.vt-blk')].map(x=>x.dataset.id));
  if(lane.length>1){ await pg.keyboard.press('ArrowRight'); const n2=await pg.evaluate(()=>document.activeElement.dataset.id);
    ok(T+'Arrow Right moves to the next block in the row (one Tab stop follows)',n2===lane[1]&&await pg.evaluate(()=>[...document.querySelectorAll('.vt-blk')].filter(x=>x.tabIndex===0).length===1&&document.activeElement.tabIndex===0),n2);
    await pg.keyboard.press('End'); ok(T+'End goes to the row\'s last block',await pg.evaluate(()=>document.activeElement.dataset.id)===lane[lane.length-1]);
    await pg.keyboard.press('Home'); ok(T+'Home goes back to the first',await pg.evaluate(()=>document.activeElement.dataset.id)===lane[0]); }
  const rowOf=()=>pg.evaluate(()=>{ const l=document.activeElement.closest('.vt-lane'); return l&&l.id; });
  const r0=await rowOf(); await pg.keyboard.press('ArrowDown'); const r1=await rowOf();
  ok(T+'Arrow Down moves to a block in the next row with blocks',r1&&r1!==r0,{r0,r1});
  await pg.keyboard.press('ArrowUp'); ok(T+'Arrow Up comes back',await rowOf()===r0);
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
  const sel=await pg.evaluate(()=>({sel:!!document.querySelector('.vt-blk.sel')}));
  ok(T+'Enter chooses the block',sel.sel,sel);
  ok(T+'the chosen block is the Tab stop after the timeline redraws',await pg.evaluate(()=>{ const s=document.querySelector('.vt-blk.sel'); return !!s&&s.tabIndex===0&&[...document.querySelectorAll('.vt-blk')].filter(x=>x.tabIndex===0).length===1; }));
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
