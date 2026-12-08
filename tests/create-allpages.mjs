/* 2.72.0 Create: Page colours / fonts "On all pages" (backlog #83).
   1. With one page there is no switch. With two pages that share the colour, "Change this colour" has "On all 2 pages" (off).
   2. Off: picking a colour changes page 1 only. On: page 2 follows at once; off again puts page 2 back.
   3. Fonts the same: "On all 2 pages" changes every text in that font on both pages.
   4. Light + dark at 390, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/create-allpages.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const ready=async pg=>{ await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length>0,null,{timeout:25000}); await pg.waitForTimeout(900); };
const openPage=async pg=>{ await pg.evaluate(()=>BD.select([])); await pg.waitForTimeout(150); await pg.tap('#crCtx [data-x="page"]'); await pg.waitForTimeout(400); };
const bgs=pg=>pg.evaluate(()=>BD.util.frames().map(f=>String(BD.util.frameBg(f).fill()).toUpperCase()));
const fonts=(pg,fam)=>pg.evaluate(fam=>BD.util.frames().map(f=>f.find('Text').filter(t=>t.fontFamily()===fam).length),fam);
for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light',deviceScaleFactor:1});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await ready(pg);
  await openPage(pg);
  const bg0=(await bgs(pg))[0];
  await pg.tap(`#pCols [data-pc="${bg0}"]`); await pg.waitForTimeout(400);
  ok(T+'one page: no All pages switch',!(await pg.$('#pcAll')));
  await pg.evaluate(()=>Studio.nav.back()); await pg.waitForTimeout(400);
  await openPage(pg); await pg.tap('[data-pg="dup"]'); await pg.waitForTimeout(600);
  await pg.evaluate(()=>{ BD.showPage(BD.util.frames()[0]); }); await pg.waitForTimeout(300);
  ok(T+'two pages, same background',(await bgs(pg)).length===2&&(await bgs(pg))[1]===bg0,await bgs(pg));
  await openPage(pg); await pg.tap(`#pCols [data-pc="${bg0}"]`); await pg.waitForTimeout(400);
  const sw=await pg.$eval('#pcAll',e=>({on:e.checked,txt:e.parentNode.textContent.trim()})).catch(()=>null);
  ok(T+'two pages: "On all 2 pages", off',sw&&!sw.on&&/On all 2 pages/.test(sw.txt),sw);
  const pick=await pg.$$eval('#crSheetB .cr-sws .cr-sw[data-c]',(l,bg)=>{ const e=l.find(x=>x.dataset.c&&x.dataset.c.toUpperCase()!==bg); return e&&e.dataset.c; },bg0);
  await pg.$eval(`#crSheetB .cr-sws .cr-sw[data-c="${pick}"]`,e=>e.click()); await pg.waitForTimeout(300);
  let v=await bgs(pg);
  ok(T+'off: only this page changes',v[0]!==bg0&&v[1]===bg0,{v,bg0,pick});
  await pg.tap('#pcAll'); await pg.waitForTimeout(300); v=await bgs(pg);
  ok(T+'on: page 2 follows at once',v[0]===v[1]&&v[0]!==bg0,v);
  ok(T+'the note counts both pages',/all 2 pages/.test(await pg.$eval('#pcMsg',e=>e.textContent)));
  await pg.tap('#pcAll'); await pg.waitForTimeout(300); v=await bgs(pg);
  ok(T+'off again: page 2 goes back',v[1]===bg0&&v[0]!==bg0,v);
  /* fonts */
  await pg.evaluate(()=>Studio.nav.back()); await pg.waitForTimeout(300);
  await openPage(pg);
  const fam=await pg.$eval('#pFonts [data-pf]',e=>e.dataset.pf); const n0=await fonts(pg,fam);
  await pg.tap(`#pFonts [data-pf="${fam}"]`); await pg.waitForTimeout(400);
  ok(T+'fonts: "On all 2 pages" switch',!!(await pg.$('#pfAll')));
  await pg.tap('#pfAll'); await pg.waitForTimeout(200);
  const nf=await pg.$$eval('#pfList [data-fam]',(l,fam)=>l.find(x=>x.dataset.fam!==fam).dataset.fam,fam); const m0=await fonts(pg,nf);
  await pg.$eval(`#pfList [data-fam="${nf}"]`,e=>e.click()); await pg.waitForTimeout(1500);
  const n1=await fonts(pg,nf), n2=await fonts(pg,fam);
  ok(T+'fonts: every text in that font changes on both pages',n1[0]===n0[0]+m0[0]&&n1[1]===n0[1]+m0[1]&&n2[0]===0&&n2[1]===0,{n0,n1,n2,fam,nf});
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
