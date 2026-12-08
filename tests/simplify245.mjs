/* Studio 2.45.0 (Simplify): long choice grids fold. A seg field with fold:N shows its first N choices and "More <noun> (k)";
   the grid opens for good on that tap, or by itself when the chosen choice is in the folded part (a later cover, an old design).
   Highlight covers: Icon (fold 8). Collage: Layout (fold 6). Phone 390 + 360, light + dark. Drawing code unchanged. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+JSON.stringify(i)+')':''));
const b=await chromium.launch(), errs=[];
const mk=async(w,h,dark)=>{ const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e))); return {ctx,pg}; };
const grid=(pg,id)=>pg.evaluate(id=>{ const g=document.querySelector(`#sh-style [data-seg="${id}"]`), m=document.querySelector(`#sh-style [data-segmore="${id}"]`);
  return g&&{vis:[...g.querySelectorAll('.seg')].filter(x=>x.offsetParent).length,all:g.querySelectorAll('.seg').length,folded:g.classList.contains('folded'),more:m&&!m.hidden&&m.offsetParent?m.textContent.trim():'',moreH:m?Math.round(m.getBoundingClientRect().height):0,
    sel:(g.querySelector('[aria-pressed="true"]')||{}).offsetParent!=null}; },id);
const sheetH=pg=>pg.evaluate(()=>document.querySelector('#sh-style .sheet-body').scrollHeight);
const openStyle=async pg=>{ await pg.tap('#bar [data-open="style"]'); await pg.waitForTimeout(650); };

for(const [w,h] of [[390,844],[360,740]]) for(const dark of [false,true]){ const N=w+(dark?' dark':'')+': ';
  /* Highlight */
  { const {ctx,pg}=await mk(w,h,dark); await pg.goto(BASE+'tools/highlight.html'); await pg.waitForTimeout(1500); await openStyle(pg);
    let g=await grid(pg,'icon');
    ok(N+'Highlight: 8 icons shown, "More icons (26)" (34 since 3.8.0)',g&&g.folded&&g.vis===8&&g.all===34&&g.more==="More icons (26)",g);
    ok(N+'Highlight: More is a 44px+ target',g&&g.moreH>=44,g);
    { const lim=w>=390?1200:1300; ok(N+'Highlight: Style sheet is shorter (under '+lim+'px)',(await sheetH(pg))<lim,await sheetH(pg)); }
    await pg.tap('#sh-style [data-segmore="icon"]'); await pg.waitForTimeout(200); g=await grid(pg,'icon');
    ok(N+'Highlight: More shows all 34 and hides itself',g.vis===34&&!g.more&&!g.folded,g);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    /* Product (every brand picture: cans first) and Emoji fold too */
    await openStyle(pg);
    await pg.tap('#sh-style [data-seg="kind"] [data-v="product"]'); await pg.waitForTimeout(300); g=await grid(pg,'product');
    ok(N+'Highlight Product: 6 pictures shown (the cans), "More pictures"',g&&g.folded&&g.vis===6&&/^More pictures \(\d+\)$/.test(g.more)&&g.sel,g);
    const ph=await sheetH(pg); ok(N+'Highlight Product: Style sheet under 1700px (was 7000+ with every picture)',ph<1700,ph);
    const secs=async()=>pg.$$eval('#sh-style [data-seg="product"] .seg-sec',e=>e.filter(x=>x.offsetParent).map(x=>x.textContent.trim()));
    let sc=await secs(); ok(N+'2.47.0 Product: one heading while folded, the first kit group',sc.length===1&&/^Cans/.test(sc[0]),sc);
    await pg.evaluate(()=>document.querySelector('[data-segmore="product"]').click()); await pg.waitForTimeout(200); sc=await secs();
    ok(N+'2.47.0 Product: More shows every kit group under its own heading',sc.length>=6&&new Set(sc).size===sc.length,sc);
    const hd=await pg.$eval('#sh-style [data-seg="product"] .seg-sec',e=>{ const g=e.parentElement.getBoundingClientRect(), r=e.getBoundingClientRect(); return {w:Math.round(r.width),gw:Math.round(g.width),l:Math.round(r.left-g.left)}; });
    ok(N+'2.47.0 Product: a heading spans the grid and starts at its edge',hd.l===0&&hd.w>=hd.gw-1,hd);
    ok(N+'Highlight Product: folded pictures are not loaded',await pg.evaluate(()=>[...document.querySelectorAll('#sh-style [data-seg="product"] .xtra img')].every(i=>i.loading==='lazy')));
    await pg.tap('#sh-style [data-seg="kind"] [data-v="emoji"]'); await pg.waitForTimeout(300); g=await grid(pg,'emoji');
    ok(N+'Highlight Emoji: 8 shown, "More emoji (16)"',g&&g.folded&&g.vis===8&&g.more==='More emoji (16)',g);
    await pg.tap('#sh-style [data-seg="kind"] [data-v="icon"]'); await pg.waitForTimeout(300);
    /* a design whose chosen icon is in the folded part opens the grid */
    await pg.reload(); await pg.waitForTimeout(1500); await openStyle(pg);
    await pg.evaluate(()=>{ const v=document.querySelectorAll('#sh-style [data-seg="icon"] .seg')[12].dataset.v; Studio.debug.S.values.icon=v; Studio.debug.syncUI(); });
    await pg.waitForTimeout(150); g=await grid(pg,'icon');
    ok(N+'Highlight: a chosen icon in the folded part opens the grid',g.vis===34&&g.sel,g);
    await ctx.close(); }
  /* Collage */
  { const {ctx,pg}=await mk(w,h,dark); await pg.goto(BASE+'tools/collage.html'); await pg.waitForTimeout(1500); await openStyle(pg);
    const id=await pg.evaluate(()=>{ const g=[...document.querySelectorAll('#sh-style [data-seg^="lay"]')].find(x=>x.offsetParent); return g&&g.dataset.seg; });
    const g=await grid(pg,id);
    ok(N+'Collage: the layout grid folds to 6 with "More layouts"',g&&(g.all<=7||(g.folded&&g.vis===6&&/^More layouts \(\d+\)$/.test(g.more))),{id,g});
    ok(N+'Collage: the chosen layout is visible',g&&g.sel,g);
    const sw=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(N+'no sideways scroll',sw<=0,sw);
    await ctx.close(); }
}
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
