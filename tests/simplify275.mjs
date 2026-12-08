/* 2.75.0 Simplify: the layer editor's colour rows fold like the sheets (backlog #86).
   1. Text layer → Colour: Auto + 5 colours + More colours on one row; the other colours, recent, custom and #hex hidden until More.
   2. More opens the rest; picking a folded colour applies it and that colour stays visible after the row redraws.
   3. Typing a #hex after More keeps the row open (no fold while typing) and applies the colour.
   4. A button element's colour rows fold too (shapes' fill + outline use the same option).
   5. The colour row is shorter than before (one row, <= 60px tall at 390; two at 360, where seven 44px swatches do not fit); light + dark, 360 without sideways scroll, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/simplify275.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const vis=(pg,sel)=>pg.$$eval(sel,l=>l.filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none').length);
for(const [dark,w] of [[false,390],[true,390],[false,360]]){
  const T=(dark?'dark ':'light ')+w+' ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
  await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(300);
  /* tap the headline on the preview */
  const r=await pg.evaluate(()=>{ const r=Studio.debug.reg().find(x=>x.id==='head'&&!x.empty&&!x.hidden); return r&&{x:r.x,y:r.y,w:r.w,h:r.h}; });
  const vr=await pg.locator('#view').boundingBox(), k=vr.width/1080; await pg.touchscreen.tap(vr.x+(r.x+r.w/2)*k,vr.y+(r.y+r.h/2)*k); await pg.waitForTimeout(500);
  const ct=pg.locator('#sh-insp .itab[data-part="color"]'); if(await ct.isVisible()&&(await ct.getAttribute('aria-pressed'))!=='true'){ await ct.tap(); await pg.waitForTimeout(300); }
  const row=await pg.$eval('#inspColors .pal',p=>({fold:p.classList.contains('pal-fold'),h:p.getBoundingClientRect().height}));
  ok(T+'text colour row is folded',row.fold,row);
  ok(T+(w<380?'at most two rows at 360 (seven 44px swatches)':'one row (<= 60px tall)'),row.h<=(w<380?100:60),row);
  ok(T+'Auto + 5 colours + More visible, #hex hidden',(await vis(pg,'#inspColors .sw-btn[data-c]'))===6&&(await vis(pg,'#inspColors [data-palmore]'))===1&&(await vis(pg,'#inspColors [data-chex]'))===0,await vis(pg,'#inspColors .sw-btn[data-c]'));
  await pg.tap('#inspColors [data-palmore]'); await pg.waitForTimeout(200);
  ok(T+'More opens the rest',(await vis(pg,'#inspColors .sw-x'))>=3&&(await vis(pg,'#inspColors [data-chex]'))===1);
  const pick=await pg.$eval('#inspColors .sw-x[data-c^="#"]',e=>e.dataset.c);
  await pg.tap(`#inspColors .sw-x[data-c="${pick}"]`); await pg.waitForTimeout(300);
  ok(T+'a folded colour applies',await pg.evaluate(c=>Studio.debug.S.layers.head.color===c,pick));
  ok(T+'and stays visible after the row redraws',await pg.$eval(`#inspColors [data-c="${pick}"]`,e=>e.getClientRects().length>0&&e.getAttribute('aria-pressed')==='true'));
  if(!(await pg.$('#inspColors .pal-fold.open'))){ await pg.tap('#inspColors [data-palmore]'); await pg.waitForTimeout(200); }
  await pg.fill('#inspColors [data-chex]','#12ab34'); await pg.waitForTimeout(250);
  ok(T+'typing a #hex keeps the row open and applies it',(await vis(pg,'#inspColors [data-chex]'))===1&&await pg.evaluate(()=>String(Studio.debug.S.layers.head.color).toUpperCase()==='#12AB34'),await pg.evaluate(()=>Studio.debug.S.layers.head.color));
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(!dark&&w===390){
    /* a button element: its colour row folds too */
    await pg.evaluate(()=>{ document.getElementById('addComp').click(); document.querySelector('#compList [data-comp="button"]').click(); }); await pg.waitForTimeout(500);
    const ct2=pg.locator('#sh-insp .itab[data-part="color"]'); if(await ct2.isVisible()&&(await ct2.getAttribute('aria-pressed'))!=='true'){ await ct2.tap(); await pg.waitForTimeout(300); }
    ok('button element: its colour rows fold',await pg.evaluate(()=>[...document.querySelectorAll('#inspColors .pal, #inspPillPal .pal')].filter(p=>p.getClientRects().length).every(p=>p.classList.contains('pal-fold'))&&!!document.querySelector('#inspColors .pal-fold, #inspPillPal .pal-fold')));
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
