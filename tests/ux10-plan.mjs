/* UI/UX round: the design menu fits a phone, search shortcuts have no hole (3.65.0); the calendar week starts at today, same time words as Home (3.66.0).
   Run: BASE=http://127.0.0.1:8080/ node tests/ux10-plan.mjs */
import { chromium, open, quiet, report, rich, BASE } from './_ux10.mjs';
const {ok,end}=report(), b=await chromium.launch(), THU=new Date('2026-12-24T09:00:00Z').getTime(), SUN=new Date('2026-12-20T09:00:00Z').getTime();
const menu=async dark=>{ const T=dark?'dark: ':'light: ', {ctx,pg}=await open(b,{dark});
  await pg.goto(BASE+'index.html#saved'); await pg.waitForSelector('#savedGrid .sv-card[data-id]'); await pg.tap('#savedGrid .sv-card[data-id="seed1"] .sv-more'); await pg.waitForSelector('dialog.design-dlg[open]'); await quiet(pg);
  const m=await pg.evaluate(()=>{ const d=document.querySelector('dialog.design-dlg[open]'), del=d.querySelector('#dsMain [data-act="del"]').getBoundingClientRect(); return {rows:[...d.querySelectorAll('#dsMain .act-row')].map(x=>x.textContent.trim()),b:del.bottom,h:innerHeight,min:Math.min(...[...d.querySelectorAll('#dsMain .act-row')].map(x=>x.getBoundingClientRect().height))}; });
  ok(T+'the menu shows Delete without scrolling',m.b<=m.h-8&&m.min>=48,m);
  await pg.tap('dialog [data-act="more"]'); ok(T+'More opens Versions and Redraw cover in place',await pg.isVisible('dialog [data-act="ver"]')&&await pg.isVisible('dialog [data-act="cover"]')&&!(await pg.isVisible('dialog [data-act="rename"]')));
  await pg.tap('dialog [data-act="moreback"]'); ok(T+'Back returns to the menu',await pg.isVisible('dialog [data-act="rename"]')&&!(await pg.isVisible('dialog [data-act="ver"]')));
  await pg.goto(BASE+'index.html?q=1'); await pg.waitForSelector('#toolGrid .tool-tile'); await pg.tap('#uq'); await pg.waitForSelector('.us-panel button, .us-panel a'); await quiet(pg);
  const t=await pg.evaluate(()=>document.querySelector('#usPanel').innerText); ok(T+'search shortcuts: Calendar and Ideas are there',/Calendar/.test(t)&&/Ideas/.test(t),t.slice(0,200));
  await pg.fill('#uq','zzqqx'); await pg.waitForFunction(()=>/Nothing found/.test(document.querySelector('#usPanel').innerText)); ok(T+'no word about an inbox that is gone',!/inbox/i.test(await pg.innerText('#usPanel')));
  ok(T+'no page errors',!pg.errs.length,pg.errs); await ctx.close(); };
const cal=async(dark,vp)=>{ const T=(vp?'computer ':'')+(dark?'dark: ':'light: '), {ctx,pg}=await open(b,{dark,vp,now:THU,db:rich(THU),init:()=>{ try{ localStorage.setItem('studio:calMode','"week"'); }catch(_){} }});
  await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-day.today .cal-item'); await quiet(pg);
  const days=()=>pg.$$eval('.cal-day',l=>l.map(x=>x.dataset.day)), r=await days();
  if(vp){ ok(T+'the week grid keeps all seven days',r.length===7&&!(await pg.$('[data-past]')),r); await ctx.close(); return; }
  const p=await pg.evaluate(()=>({past:document.querySelector('[data-past]').innerText.replace(/\s+/g,' ').trim(),top:document.querySelector('.cal-day.today').getBoundingClientRect().top,h:innerHeight,times:[...document.querySelectorAll('.ci-time')].map(x=>x.textContent),sum:document.querySelector('.cal-wsum').getBoundingClientRect().height}));
  ok(T+'the week starts at today, in the upper half of the screen',r[0]==='2026-12-24'&&p.top<p.h/2,{r,p}); ok(T+'the days before it are one row that counts their posts',/^Earlier this week 1 post$/.test(p.past),p.past);
  ok(T+'times read like Home (9 am, 8:30 pm)',p.times.includes('9 am')&&p.times.includes('8:30 pm'),p.times); ok(T+'plan and free days share one line',p.sum<=48,p.sum);
  await pg.tap('[data-past]'); let x=await days(); ok(T+'one tap shows the whole week',x.length===7&&x[0]==='2026-12-20',x); await pg.tap('[data-past]'); ok(T+'one more tap folds it',(await days()).length===3);
  const a=await pg.evaluate(()=>{ const c=[...document.querySelectorAll('.cal-item')].find(c=>/رجع/.test(c.textContent)), t=c.querySelector('.ci-title'), g=document.createRange(); g.selectNodeContents(t); return c.getBoundingClientRect().right-g.getBoundingClientRect().right; }); ok(T+'an Arabic title reaches the card edge',a<=16,a);
  const pill=await pg.evaluate(()=>{ const L=c=>{ const v=document.createElement('canvas').getContext('2d',{willReadFrequently:true}); v.fillStyle=c; v.fillRect(0,0,1,1); const d=v.getImageData(0,0,1,1).data; return d[0]+d[1]+d[2]; }; return L(getComputedStyle(document.querySelector('.cs-pill')).backgroundColor)-L(getComputedStyle(document.querySelector('.cal-seg')).backgroundColor); }); ok(T+'the chosen view is lighter than its track',pill>12,pill);
  await pg.tap('[data-nav="1"]'); await pg.waitForFunction(()=>document.querySelectorAll('.cal-day').length===7); ok(T+'another week shows seven days and no fold',!(await pg.$('[data-past]')));
  ok(T+'no page errors',!pg.errs.length,pg.errs); await ctx.close(); };
const sun=async()=>{ const {ctx,pg}=await open(b,{now:SUN,db:rich(SUN)}); await pg.goto(BASE+'index.html#calendar'); await pg.waitForSelector('.cal-day.today'); ok('Sunday: nothing to fold, seven days',!(await pg.$('[data-past]'))&&(await pg.$$('.cal-day')).length===7); await ctx.close(); };
await Promise.all([menu(false),menu(true),cal(false),cal(true),cal(false,{width:1280,height:800}),sun()]); await b.close(); end();
