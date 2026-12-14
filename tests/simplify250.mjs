/* 2.50.0 Simplify: folded colour lists and shorter word lists in the tool sheets.
   1. Every colour field in a Style sheet is one row (Auto, 5 colours, More colours); the others, recent, custom and #hex are hidden.
   2. More colours (>= 44px hit, label) opens the whole list incl. #hex and hides itself; picking a folded colour keeps it visible
      after the sheet is reopened and rebuilt (it is the chosen one).
   3. Word lists show at most 5 phrases + More… + Write my own; a chosen phrase further down stays visible.
   4. Sheet heights at 390 are lower than before 2.50.0 (Highlight Style < 1125, Restock Style < 800, Offer Words < 959).
   5. Light + dark; the More colours dots are readable (>= 3:1 against the button). No page errors.
   Run: server on :8080 (or BASE=...), then node tests/simplify250.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(600); };
const sheet=async(pg,n)=>{ await pg.tap(`#bar [data-open="${n}"]`); await pg.waitForTimeout(450); };
const done=async pg=>{ await pg.evaluate(()=>{ const d=document.querySelector('.sheet.open .done'); if(d) d.click(); }); await pg.waitForTimeout(400); };
function lum(c){ const m=c.match(/[\d.]+/g).map(Number); const f=v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }; return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2]); }
const cr=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };

for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); if(localStorage.getItem('studio:adv:highlight')==null) localStorage.setItem('studio:adv:highlight','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));

  await open(pg,'tools/highlight.html'); await sheet(pg,'style');
  const pals=await pg.$$eval('#sh-style .pal',l=>l.map(p=>{ const vis=[...p.children].filter(c=>c.getClientRects().length); const tops=new Set(vis.map(c=>Math.round(c.getBoundingClientRect().top)));
    return {fold:p.classList.contains('pal-fold'),rows:tops.size,n:vis.length,more:!!p.querySelector('[data-palmore]')&&!!p.querySelector('[data-palmore]').getClientRects().length,hex:!!p.querySelector('.hex').getClientRects().length}; }));
  ok(T+'Highlight: every colour field is folded to one row',pals.length>=2&&pals.every(p=>p.fold&&p.rows===1&&p.n===7&&p.more&&!p.hex),pals);
  const mb=await pg.$eval('#sh-style .pal [data-palmore]',e=>{ const r=e.getBoundingClientRect(), a=getComputedStyle(e,'::after'), cs=getComputedStyle(e); return {w:r.width,h:r.height,l:e.getAttribute('aria-label'),c:cs.color,bg:cs.backgroundColor,ai:a.inset}; });
  ok(T+'More colours has a label and a 48px tap area',mb.l==='More colours'&&mb.w>=40&&/-4px/.test(mb.ai||''),mb);
  ok(T+'its dots are readable (>= 3:1)',cr(mb.c,mb.bg)>=3,mb);
  const pid=await pg.$eval('#sh-style .pal-fold',p=>p.dataset.pal);
  await pg.tap(`#sh-style [data-pal="${pid}"] [data-palmore]`); await pg.waitForTimeout(200);
  const op=await pg.$eval(`#sh-style [data-pal="${pid}"]`,p=>({open:p.classList.contains('open'),hex:!!p.querySelector('.hex').getClientRects().length,more:!!p.querySelector('[data-palmore]').getClientRects().length,n:[...p.querySelectorAll('[data-c]')].filter(c=>c.getClientRects().length).length}));
  ok(T+'More colours opens the whole list with #hex and hides itself',op.open&&op.hex&&!op.more&&op.n>=11,op);
  const far=await pg.$eval(`#sh-style [data-pal="${pid}"] .sw-x`,e=>e.dataset.c);
  await pg.tap(`#sh-style [data-pal="${pid}"] [data-c="${far}"]`); await pg.waitForTimeout(300);
  const keep=await pg.$eval(`#sh-style [data-pal="${pid}"]`,(p,c)=>{ p.classList.remove('open'); const e=p.querySelector(`[data-c="${c}"]`); return {pressed:e.getAttribute('aria-pressed'),vis:!!e.getClientRects().length,open:p.classList.contains('open')}; },far);
  ok(T+'a folded colour once chosen stays visible (folded list)',keep.pressed==='true'&&keep.vis&&!keep.open,keep);
  await done(pg);

  await open(pg,'tools/offer.html'); await sheet(pg,'words');
  const ch=await pg.$$eval('#sh-words .chips[data-f]',l=>l.map(g=>({f:g.dataset.f,phr:[...g.querySelectorAll('.chip[data-v]')].filter(c=>c.getClientRects().length).length,all:g.querySelectorAll('.chip[data-v]').length,more:!!g.querySelector('[data-more]')})));
  ok(T+'word lists show at most 5 phrases (+ More… when longer)',ch.length>=1&&ch.every(c=>c.all<=5?c.phr===c.all:(c.phr<=6&&c.more)),ch);
  const long=ch.find(c=>c.all>6);
  if(long){ const v=await pg.$eval(`#sh-words .chips[data-f="${long.f}"] .chip.extra`,e=>e.dataset.v);
    await pg.tap(`#sh-words .chips[data-f="${long.f}"] [data-more]`); await pg.waitForTimeout(150);
    await pg.tap(`#sh-words .chips[data-f="${long.f}"] .chip[data-v="${v}"]`); await pg.waitForTimeout(250);
    await pg.tap(`#sh-words .chips[data-f="${long.f}"] [data-more]`); await pg.waitForTimeout(150);
    const st=await pg.$eval(`#sh-words .chips[data-f="${long.f}"]`,(g,v)=>{ const e=g.querySelector(`.chip[data-v="${v}"]`); return {open:g.classList.contains('open'),vis:!!e.getClientRects().length,p:e.getAttribute('aria-pressed')}; },v);
    ok(T+'a chosen phrase further down stays visible when the list closes',!st.open&&st.vis&&st.p==='true',st); }
  await done(pg);

  if(!dark){
    const H=async(u,n)=>{ await open(pg,u); return pg.$eval('#sh-'+n+' .sheet-body',e=>e.scrollHeight); };
    const h1=await H('tools/highlight.html','style'), h2=await H('tools/restock.html','style'), h3=await H('tools/offer.html','words');
    ok('sheets are shorter than before (Highlight Style, Restock Style, Offer Words)',h1<1125&&h2<800&&h3<959,{h1,h2,h3});
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
