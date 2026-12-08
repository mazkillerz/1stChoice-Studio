/* 2.77.0 Highlight covers: names under the circles in the profile preview (backlog #84).
   1. The profile preview has a name field under every circle (>= 44px tall, as wide as its circle, dir=auto, max 16 letters);
      empty ones show a hint (the cover's word, else "Name").
   2. Typing a name keeps it with the design: it is in the recipe (pages[i].name) and back after a reload (draft).
   3. Names are never drawn: the saved cover's pixels are the same with and without a name.
   4. Arabic is typed right to left; Enter closes the keyboard; tapping a circle still opens that cover.
   5. Light + dark at 390, 360 without sideways scroll, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/hl-names.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(700); };
const prof=async pg=>{ await pg.tap('#pager [data-pg="all"]'); await pg.waitForSelector('dialog[open] .sc-prof',{timeout:4000}); await pg.waitForTimeout(400); };
const pix=pg=>pg.evaluate(()=>{ const v=document.getElementById('view'); const d=v.getContext('2d').getImageData(0,0,v.width,v.height).data; let h=0; for(let i=0;i<d.length;i+=97) h=(h*31+d[i])>>>0; return h; });
for(const [dark,w] of [[false,390],[true,390],[false,360]]){
  const T=(dark?'dark ':'light ')+w+' ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await open(pg,'tools/highlight.html'); await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(300);
  const n=await pg.evaluate(()=>Studio.debug.S.P.length);
  const p0=await pix(pg);
  await prof(pg);
  const f=await pg.$$eval('dialog[open] .sc-name',l=>l.map(e=>{ const r=e.getBoundingClientRect(), c=e.parentNode.querySelector('.sc-ring').getBoundingClientRect(); return {h:r.height,w:r.width,cw:c.width,dir:e.dir,max:e.maxLength,ph:e.placeholder}; }));
  ok(T+'a name field under every circle',f.length===n,{n,f:f.length});
  ok(T+'>= 44px tall, at least as wide as its circle, dir=auto, max 16',f.every(x=>x.h>=44&&x.w>=x.cw-1&&x.dir==='auto'&&x.max===16),f[0]);
  ok(T+'empty ones show a hint',f.every(x=>x.ph.length>0),f.map(x=>x.ph));
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await pg.tap('dialog[open] .sc-name[data-ni="0"]'); await pg.keyboard.type('Menu');
  await pg.fill('dialog[open] .sc-name[data-ni="1"]','الخريطة');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(200);
  ok(T+'Enter closes the keyboard',await pg.evaluate(()=>!document.activeElement||!document.activeElement.matches('.sc-name')));
  ok(T+'Arabic runs right to left',await pg.$eval('dialog[open] .sc-name[data-ni="1"]',e=>getComputedStyle(e).direction==='rtl'));
  const rec=await pg.evaluate(()=>Studio.debug.recipe().pages.map(p=>p.name||null));
  ok(T+'the names are in the recipe',rec[0]==='Menu'&&rec[1]==='الخريطة',rec);
  await pg.tap('dialog[open] .sc-hl[data-i="1"]'); await pg.waitForTimeout(500);
  ok(T+'tapping a circle still opens that cover',await pg.evaluate(()=>Studio.debug.S.page===1&&!document.querySelector('dialog[open] .sc-prof')));
  await pg.evaluate(()=>{ Studio.debug.S.page=0; }); await pg.evaluate(()=>document.querySelector('#pager [data-pg="0"]')?.click()); await pg.waitForTimeout(500);
  ok(T+'names are never drawn (cover pixels unchanged)',(await pix(pg))===p0);
  await pg.waitForTimeout(1200); await pg.reload(); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(900);
  await prof(pg);
  ok(T+'kept after a reload (draft)',await pg.$$eval('dialog[open] .sc-name',l=>l[0].value==='Menu'&&l[1].value==='الخريطة'));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
