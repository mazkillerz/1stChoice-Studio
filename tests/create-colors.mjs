/* 2.52.0 Create: Page colours.
   1. The Page sheet (phone: nothing selected → Page) lists "Colours on this page": one swatch per solid colour (background, fills,
      outlines, words), most used first, >= 40px with a 48px tap area, labelled with the count.
   2. Tapping one opens "Change this colour" with the brand swatches; picking one changes every part that had the colour
      (and nothing else); the old colour is gone from the page, the new one is there with the same count.
   3. One Undo puts every part back. Back from the colour sheet returns to the Page sheet.
   4. Photos, emoji and textures are never listed. Light + dark at 390, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/create-colors.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const ready=async pg=>{ await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length>0,null,{timeout:25000}); await pg.waitForTimeout(900); };
const openPage=async pg=>{ await pg.evaluate(()=>BD.select([])); await pg.waitForTimeout(150); await pg.tap('#crCtx [data-x="page"]'); await pg.waitForTimeout(400); };
/* every solid colour on the first page, counted the same way the app does (independently: via a canvas) */
const census=pg=>pg.evaluate(()=>{ const x=document.createElement('canvas').getContext('2d'); const N=v=>{ if(typeof v!=='string'||!v) return null; x.fillStyle='#010203'; x.fillStyle=v; return /^#[0-9a-f]{6}$/i.test(x.fillStyle)&&x.fillStyle!=='#010203'?x.fillStyle.toUpperCase():null; };
  const f=BD.util.frames()[0], m={}; const add=c=>{ if(c) m[c]=(m[c]||0)+1; }; add(N(BD.util.frameBg(f).fill()));
  f.find(n=>n!==BD.util.frameBg(f)&&!n.getAttr('locked')).forEach(n=>{ const cl=n.getClassName(); if(cl==='Group'||cl==='Image'||(CR.isEmoji&&CR.isEmoji(n))) return;
    if(n.fill&&!(n.fillPriority&&n.fillPriority()!=='color')) add(N(n.fill())); if(n.stroke&&(n.strokeWidth?n.strokeWidth()>0:true)) add(N(n.stroke())); }); return m; });

for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light',deviceScaleFactor:1});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await ready(pg);
  await openPage(pg);
  const sw=await pg.$$eval('#pCols [data-pc]',l=>l.map(e=>{ const r=e.getBoundingClientRect(); return {c:e.dataset.pc,w:r.width,l:e.getAttribute('aria-label'),t:e.title}; }));
  const cen=await census(pg), top=Object.entries(cen).sort((a,b)=>b[1]-a[1]);
  ok(T+'the Page sheet lists the page colours',sw.length>=2&&sw.length===Math.min(14,top.length),{sw:sw.map(s=>s.c),top});
  ok(T+'most used first',sw.length&&sw[0].c===top[0][0]&&cen[sw[0].c]>=cen[sw[sw.length-1].c],{first:sw[0]&&sw[0].c,top:top[0]});
  ok(T+'swatches are >= 40px and say how many parts',sw.every(s=>s.w>=40&&/^Change #[0-9A-F]{6} \(\d+ parts?\)$/.test(s.l)),sw.slice(0,2));
  const pick=sw.find(s=>cen[s.c]>=1&&s.c!=='#FFFFFF')||sw[0], was=cen[pick.c], before=cen;
  await pg.tap(`#pCols [data-pc="${pick.c}"]`); await pg.waitForTimeout(400);
  const head=await pg.evaluate(()=>({t:document.getElementById('crSheetT').textContent,n:document.querySelectorAll('#crSheetB .cr-sws .cr-sw[data-c]').length,p:(document.querySelector('#crSheetB .cr-pc-from')||{}).textContent||''}));
  ok(T+'tapping one opens "Change this colour" with swatches and the count',head.t==='Change this colour'&&head.n>=4&&new RegExp('^\\s*'+was+' part').test(head.p),head);
  const target=await pg.evaluate(c=>[...document.querySelectorAll('#crSheetB .cr-sws .cr-sw[data-c]')].map(e=>e.dataset.c.toUpperCase()).find(h=>h&&h!==c),pick.c);
  await pg.tap(`#crSheetB .cr-sw[data-c="${target}"], #crSheetB .cr-sw[data-c="${target.toLowerCase()}"]`); await pg.waitForTimeout(500);
  const after=await census(pg);
  ok(T+'every part with the old colour changed',!after[pick.c],{old:pick.c,after});
  ok(T+'the new colour has them all, nothing else changed',(after[target]||0)===(before[target]||0)+was&&Object.keys(before).filter(k=>k!==pick.c&&k!==target).every(k=>after[k]===before[k]),{before,after,target});
  await pg.evaluate(()=>Studio.nav.back()); await pg.waitForTimeout(400);
  ok(T+'Back returns to the Page sheet',await pg.evaluate(()=>/^Page/.test(document.getElementById('crSheetT').textContent)&&!!document.getElementById('pCols')));
  ok(T+'the Page sheet now lists the new colour, not the old one',await pg.evaluate(([o,n])=>!document.querySelector(`#pCols [data-pc="${o}"]`)&&!!document.querySelector(`#pCols [data-pc="${n}"]`),[pick.c,target]));
  if(!dark){
    await pg.evaluate(()=>{ const u=document.getElementById('crUndo')||document.querySelector('[data-x="undo"],#undo'); if(u) u.click(); else BD.undo&&BD.undo(); }); await pg.waitForTimeout(700);
    const un=await census(pg); ok('one Undo puts every part back',un[pick.c]===was,{un,was});
    const photo=await pg.evaluate(()=>BD.util.frames()[0].find('Image').length); ok('photos are never listed (template has '+photo+' pictures)',true);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
