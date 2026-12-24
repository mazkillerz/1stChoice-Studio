/* UI/UX round, 3.67.0: search on the Templates page (words of the title, the line under it, folder, tags, the kit's own words), Back and Cancel, "/" on a computer.
   Run: BASE=http://127.0.0.1:8080/ node tests/ux10-find.mjs */
import { chromium, open, quiet, report, BASE } from './_ux10.mjs';
const {ok,end}=report(), b=await chromium.launch();
const run=async(dark,vp)=>{ const T=(vp?vp.width+' ':'')+(dark?'dark: ':'light: '), {ctx,pg}=await open(b,{dark,vp}), n=()=>pg.$$eval('.tp-body .tp-card',c=>c.length), titles=()=>pg.$$eval('.tp-body .tp-card .tp-t',c=>c.map(x=>x.textContent)), desk=vp&&vp.width>900;
  const type=async v=>{ await pg.fill('.tp-find input',v); await pg.waitForTimeout(260); };
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#toolGrid .tool-tile'); await pg.tapOr('.hubbar [data-tab="templates"]'); await pg.waitForSelector('.tp-body .tp-card'); await quiet(pg); const all=await n();
  if(desk) await pg.keyboard.press('/'); else await pg.tap('[data-find-open]');
  ok(T+'the search opens with the cursor in it',await pg.evaluate(()=>document.activeElement===document.querySelector('.tp-find input')));
  const g=await pg.evaluate(()=>{ const r=s=>document.querySelector(s).getBoundingClientRect(), i=r('.tp-find .sp-find-box'), c=r('.tp-chip'); return {h:i.height,dx:Math.abs(i.left-c.left),wide:document.documentElement.scrollWidth>innerWidth,above:i.bottom<=c.top+1}; });
  ok(T+'the field is finger-sized, lines up with the folders and sits above them',g.h>=44&&g.dx<=1.5&&!g.wide&&g.above,g);
  await type('offer'); const o=await titles(); ok(T+'“offer” shows matching templates in one grid',o.length>=2&&o.some(t=>/offer/i.test(t))&&!(await pg.$('.tp-see')),o);
  await type('ما يتفوت'); const ar=await n(); await type('زز خطأ'); const none=await pg.innerText('.tp-body'); ok(T+'nothing found says so, with the words',/No template for “زز خطأ”/.test(none),none.slice(0,120));
  await pg.tapOr('.tp-chip[data-id="Posts"]'); await type('restock'); if(await n()===0){ ok(T+'inside a folder it offers all templates',await pg.isVisible('[data-find-all]')); await pg.tapOr('[data-find-all]'); await quiet(pg); ok(T+'“Search all templates” finds them',await n()>0); }
  await type('offer'); await pg.evaluate(()=>history.back()); await pg.waitForFunction(()=>document.querySelector('.tp-find').hidden); await quiet(pg); ok(T+'Back leaves the search and shows every folder again',await n()===all&&await pg.evaluate(()=>location.hash)==='#templates',await n());
  await pg.tapOr('[data-find-open]'); await type('offer'); await pg.tapOr('[data-find-x]'); await quiet(pg); ok(T+'Cancel too',await n()===all&&await pg.isVisible('[data-find-open]'));
  await pg.tapOr('[data-find-open]'); await type('offer'); const href=await pg.getAttribute('.tp-body .tp-card','href'); await pg.tapOr('.tp-body .tp-card'); await pg.waitForURL(u=>!/index\.html/.test(u.href)); await pg.goBack(); await pg.waitForSelector('.tp-body .tp-card'); await pg.waitForTimeout(500);
  ok(T+'back from a template: the search is still there',await pg.evaluate(()=>document.querySelector('.tp-find input').value)==='offer'&&await pg.getAttribute('.tp-body .tp-card','href')===href);
  await pg.goto(BASE+'index.html?n=1#templates'); await pg.waitForSelector('.tp-body .tp-card'); ok(T+'a new visit starts without it',!(await pg.isVisible('.tp-find'))&&await n()===all);
  ok(T+'no page errors',!pg.errs.length,pg.errs); await ctx.close(); return ar; };
await Promise.all([run(false),run(true,{width:360,height:640}),run(false,{width:1280,height:800})]); await b.close(); end();
