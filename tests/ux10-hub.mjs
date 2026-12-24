/* UI/UX round, the hub (3.62.0–3.64.0): Home's today row, tile alignment, the hold tip that leaves, Arabic cards, the computer dock.
   Run: BASE=http://127.0.0.1:8080/ node tests/ux10-hub.mjs */
import { chromium, open, quiet, report, BASE } from './_ux10.mjs';
const {ok,end}=report(), b=await chromium.launch();
const phone=async dark=>{ const T=dark?'dark: ':'light: ', {ctx,pg}=await open(b,{dark});
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('.cal-home-row.today'); await pg.waitForSelector('#savedRowList .sv-card[data-id]'); await quiet(pg);
  const r=await pg.evaluate(()=>{ const q=s=>document.querySelector(s), t=q('.cal-home-row b'), m=q('.cal-home-row small'), L=e=>{ const g=document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    return {t:t.textContent,m:m.textContent,dir:getComputedStyle(t).direction,cut:t.scrollWidth>t.clientWidth+1,dx:Math.abs(L(t).left-L(m).left),tile:q('#toolTiles .tile-ic').getBoundingClientRect().left,h2:L(q('#toolsH')).left,lab:!!q('#labBtn'),wide:document.documentElement.scrollWidth>innerWidth}; });
  ok(T+'today: the title alone on its line, whole',r.t==='رجع متوفر'&&!r.cut,r); ok(T+'today: time and count under it, in order',/^Posting today · 9 am · 1 more$/.test(r.m),r.m);
  ok(T+'today: the Arabic title is right to left and starts where its time starts',r.dir==='rtl'&&r.dx<=3,r);
  ok(T+'the first tool icon starts where its heading starts',Math.abs(r.tile-r.h2)<=1.5,r); ok(T+'Experimental lives in Settings only',!r.lab); ok(T+'no sideways scroll',!r.wide);
  const cards=async(sel)=>pg.$$eval(sel,cs=>cs.map(c=>{ const x=c.querySelector('.sv-txt'), rtl=getComputedStyle(x).direction==='rtl', t=x.querySelector('b'), s=[...x.querySelectorAll(':scope>span')].pop(), m=c.querySelector('.sv-more').getBoundingClientRect(), L=e=>{ const g=document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, a=L(t), z=L(s);
    return {rtl,edge:rtl?Math.abs(a.right-z.right):Math.abs(a.left-z.left),line:Math.abs((z.top+z.bottom)/2-(m.top+m.bottom)/2),side:rtl?m.left<z.left:m.right>z.right}; }));
  const chk=(n,l)=>{ ok(T+n+': name and time start at the same edge',l.length>2&&l.some(x=>x.rtl)&&l.every(x=>x.edge<=3),l); ok(T+n+': the more button is on the time line, at its end',l.every(x=>x.side&&x.line<=8),l); };
  chk('Home',await cards('#savedRowList .sv-card[data-id]')); await pg.goto(BASE+'index.html?s=1#saved'); await pg.waitForSelector('#savedGrid .sv-card[data-id]'); await quiet(pg); chk('Saved',await cards('#savedGrid .sv-card[data-id]'));
  await pg.tap('#savedGrid .sv-card[data-id="seed0"] .sv-more'); await pg.waitForSelector('dialog[open]'); ok(T+'the menu opens from an Arabic card',/رجع متوفر/.test(await pg.textContent('dialog[open]')));
  await pg.goto(BASE+'index.html?i=1#ideas'); await pg.waitForSelector('.id-card'); await quiet(pg);
  const id=await pg.evaluate(()=>{ const c=[...document.querySelectorAll('.id-card')].find(c=>/صباح/.test(c.textContent)), t=c.querySelector('.id-title'), g=document.createRange(); g.selectNodeContents(t); const p=c.querySelector('.id-main'); return Math.round(c.getBoundingClientRect().right-g.getBoundingClientRect().right-parseFloat(getComputedStyle(p).paddingLeft)); });
  ok(T+'Ideas: an Arabic title reaches the same margin as an English one',Math.abs(id)<=2,id);
  ok(T+'no page errors',!pg.errs.length,pg.errs); await ctx.close(); };
const tip=async()=>{ const {ctx,pg}=await open(b); const vis=[]; for(let i=0;i<7;i++){ await pg.goto(BASE+'index.html?v='+i); await pg.waitForSelector('#toolGrid .tool-tile'); vis.push(await pg.isVisible('#tileTip')); } ok('the hold tip shows on the first five visits, then leaves',vis.join()==='true,true,true,true,true,false,false',vis); await ctx.close(); };
const desk=async()=>{ const {ctx,pg}=await open(b,{vp:{width:1280,height:800}});
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('.hubbar'); await quiet(pg);
  const d=await pg.evaluate(()=>{ const h=document.querySelector('.hubbar').getBoundingClientRect(), f=document.querySelector('#fab').getBoundingClientRect(); return {c:Math.abs((h.left+h.right)/2-innerWidth/2),w:h.width,b:innerHeight-h.bottom,clear:h.right<f.left}; });
  ok('computer: the dock is centred, small and clear of the + button',d.c<=8&&d.w<=360&&d.b>=8&&d.clear,d);
  for(const [t,s] of [['templates','#templatesView .tp-card'],['saved','#savedGrid .sv-card[data-id]'],['home','#toolGrid .tool-tile']]){ await pg.click(`.hubbar [data-tab="${t}"]`); await pg.waitForSelector(s); ok('computer: one click opens '+t,await pg.getAttribute(`.hubbar [data-tab="${t}"]`,'aria-current')==='true'); }
  await pg.evaluate(()=>scrollTo(0,99999)); await quiet(pg); ok('computer: the end of Home scrolls clear of the dock',await pg.evaluate(()=>document.querySelector('.foot').getBoundingClientRect().bottom<=document.querySelector('.hubbar').getBoundingClientRect().top));
  await pg.goto(BASE+'index.html?s=1#saved'); await pg.waitForSelector('#savedGrid .sv-card[data-id]'); await pg.click('#selBtn'); ok('computer: selecting swaps the dock for the actions',!(await pg.isVisible('.hubbar'))&&await pg.isVisible('#selBar'));
  ok('computer: no page errors',!pg.errs.length,pg.errs); await ctx.close(); };
await Promise.all([phone(false),phone(true),tip(),desk()]); await b.close(); end();
