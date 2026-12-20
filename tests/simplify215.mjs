/* Studio 2.15.0 (Simplify), 3.51.0 (bsr-settings): Settings is the account line and four groups (Brand, Team, App, About); each group opens
   one tap deep with Back to Settings, every row has its own icon and starts at the same place. Phone 390 light + dark, computer. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
let fails=0; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' '+JSON.stringify(i):'')); };
const b=await chromium.launch(); const errs=[];
for(const [w,h,mob,scheme] of [[390,844,true,'light'],[390,844,true,'dark'],[1280,800,false,'light']]){ const N=`${w} ${scheme}: `;
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(1200);
  await pg.click('[aria-label="Settings"]'); await pg.waitForSelector('dialog[open] .set-groups'); await pg.waitForTimeout(500);
  /* bsr-settings (3.51.0): the account line, then four groups (Brand, Team, App, About), each one tap deep */
  const top=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); return {acc:!!d.querySelector('.set-list:not(.set-groups) [data-set="account"]'),groups:[...d.querySelectorAll('.set-groups [data-set]')].map(x=>x.dataset.set),sw:document.documentElement.scrollWidth<=innerWidth}; });
  ok(N+'Settings: the account line, then Brand, Team, App, About',top.acc&&top.groups.join()==='g:brand,g:team,g:app,g:about',top);
  const want={brand:['brandkit','teamassets','rules','phrases'],team:['account','who','owner'],app:['remind','haptics','savecheck'],about:['new','welcome','feedback','lab']};
  for(const g of Object.keys(want)){
    await pg.click(`dialog[open] [data-set="g:${g}"]`); await pg.waitForSelector(`dialog[open][data-group="${g}"]`); await pg.waitForTimeout(450);
    const m=await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop();
      const rows=[...d.querySelectorAll('.set-row')].filter(r=>r.getClientRects().length);
      const icons=rows.map(r=>({id:r.dataset.set||r.className,svg:(r.querySelector(':scope>svg')||{}).innerHTML,x:Math.round(r.querySelector(':scope>svg').getBoundingClientRect().left),h:Math.round(r.getBoundingClientRect().height)}));
      return {ids:rows.map(r=>r.dataset.set).filter(Boolean),icons,back:!!d.querySelector('[data-back]'),inside:d.querySelector('.dlg-body.set').contains(d.querySelector('.set-list'))}; });
    ok(N+g+': its rows are there',want[g].every(x=>m.ids.includes(x)),m.ids);
    ok(N+g+': a Back to Settings button and the list inside the body',m.back&&m.inside);
    const dup=m.icons.filter((a,i)=>m.icons.findIndex(b=>b.svg===a.svg)!==i).map(a=>a.id);
    ok(N+g+': no two rows share an icon, all start at the same place, ≥ 44px',!dup.length&&m.icons.every(x=>x.x===m.icons[0].x&&x.h>=44),{dup,icons:m.icons.map(x=>[x.id,x.x,x.h])});
    if(g==='brand') ok(N+'switches still work (Brand check toggles)',await pg.evaluate(async()=>{ const r=document.querySelector('dialog[open] [data-set="rules"]'), a=r.getAttribute('aria-checked'); r.click(); await new Promise(z=>setTimeout(z,50)); const c=r.getAttribute('aria-checked'); r.click(); return a!==c; }));
    await pg.click('dialog[open][data-group] [data-back]'); await pg.waitForTimeout(450);
    ok(N+g+': Back returns to the Settings list',await pg.evaluate(()=>!document.querySelector('dialog[open][data-group]')&&!!document.querySelector('dialog[open] .set-groups')));
  }
  ok(N+'no sideways scroll',top.sw);
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); process.exit(fails?1:0);
