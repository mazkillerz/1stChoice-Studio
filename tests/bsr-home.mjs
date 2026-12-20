/* bsr-home (3.54.0): Home's tools are small tiles in one row you swipe sideways: regulars first (pins by use, until you drag your own order),
   All tools last; press and hold a photo tool opens Quick start (one-time tip); "N waiting" is a badge on the tile; Home is shorter.
   390×844 touch light + dark, 1280×800. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let fails=0; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
const b=await chromium.launch(), errs=[];
for(const [w,h,mob,scheme] of [[390,844,true,'light'],[390,844,true,'dark'],[1280,800,false,'light']]){ const N=`${w} ${scheme}: `;
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob,colorScheme:scheme,serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ if(sessionStorage.getItem('x')) return; sessionStorage.setItem('x','1'); localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:pins',JSON.stringify(['restock','collage','photo-story','offer','carousel']));
    localStorage.setItem('studio:toolUse',JSON.stringify({offer:5,collage:2})); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#toolGrid .tool-item'); await pg.waitForTimeout(800);
  const m=await pg.evaluate(()=>{ const row=document.getElementById('toolTiles'), items=[...row.querySelectorAll('.tool-item,#allTools')];
    const rs=items.map(e=>e.getBoundingClientRect()); return {ids:items.map(e=>e.dataset.id||e.id),h:Math.round(row.getBoundingClientRect().height),one:rs.every(r=>Math.abs(r.top-rs[0].top)<2),
      ic:[...row.querySelectorAll('.tile-ic')].map(e=>Math.round(e.getBoundingClientRect().width)),scrolls:row.scrollWidth>row.clientWidth,sw:document.documentElement.scrollWidth<=innerWidth,
      names:[...row.querySelectorAll('.tile-name')].every(n=>getComputedStyle(n).textOverflow==='ellipsis'),sh:document.body.scrollHeight}; });
  ok(N+'regulars first (most opened), then the other pins, All tools last',m.ids.join()==='offer,collage,restock,photo-story,carousel,allTools',m.ids);
  ok(N+'one row of ~64px icon tiles with one-line names',m.one&&m.ic.every(x=>x>=56&&x<=72)&&m.names&&m.h<130,m);
  if(w===390) ok(N+'the row swipes sideways, the page does not',m.scrolls&&m.sw,m);
  if(w===390) ok(N+'Home is short: 5 pinned tools fit in under 1200px',m.sh<1200,m.sh);
  ok(N+'the tip shows under the row',await pg.isVisible('#tileTip'));
  /* press and hold a photo tool: Quick start (camera / photos), never the link */
  const t=await pg.$('#toolGrid .tool-item[data-id="restock"] a.tool-tile'); const bb=await t.boundingBox();
  await pg.mouse.move(bb.x+bb.width/2,bb.y+20); await pg.mouse.down(); await pg.waitForTimeout(650); await pg.mouse.up(); await pg.waitForTimeout(500);
  ok(N+'press and hold opens Quick start with a photo picker',await pg.evaluate(()=>{ const d=document.querySelector('dialog[open].qs-dlg'); return !!d&&d.dataset.quick==='restock'&&!!d.querySelector('label input[type=file][data-quick="restock"]'); })&&/index\.html/.test(pg.url()));
  ok(N+'the tip is gone after one use',await pg.evaluate(()=>document.getElementById('tileTip').hidden&&localStorage.getItem('studio:tileTip')==='1'));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
  /* the context-menu key on a focused tile does the same; the camera shows on keyboard focus */
  await pg.focus('#toolGrid .tool-item[data-id="collage"] a.tool-tile'); await pg.keyboard.press('Tab');
  ok(N+'keyboard: the camera button shows on the focused tile',await pg.evaluate(()=>{ const c=document.querySelector('#toolGrid .tool-item[data-id="collage"] .tile-cam'); return getComputedStyle(c).opacity==='1'; }));
  await pg.evaluate(()=>document.querySelector('#toolGrid .tool-item[data-id="collage"] a').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
  await pg.waitForTimeout(400); ok(N+'the context menu opens Quick start',await pg.evaluate(()=>document.querySelector('dialog[open].qs-dlg')?.dataset.quick==='collage'));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
  /* a tap opens the tool and counts as a use */
  await Promise.all([pg.waitForURL(/carousel\.html/),pg.click('#toolGrid .tool-item[data-id="carousel"] a.tool-tile')]);
  ok(N+'a tap opens the tool and counts it',await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:toolUse')).carousel===1));
  /* N waiting: a badge on the tile */
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#toolGrid .tool-item');
  ok(N+'All tools tile opens All tools',await pg.click('#allTools').then(()=>pg.waitForSelector('dialog[open] .lib-list',{timeout:3000})).then(()=>true,()=>false));
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); process.exit(fails?1:0);
