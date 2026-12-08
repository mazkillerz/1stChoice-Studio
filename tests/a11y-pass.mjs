/* 2.91.0 Accessibility pass (keyboard + screen readers). An axe-core scan of the hub and tool pages found these; each is checked here:
   1. Hub search box is a combobox (aria-expanded is allowed on it) and opens / closes; its section titles are h2 (no skipped heading level).
   2. The plan row (Ideas, Goals) is not hidden from screen readers once filled; Saved and Templates are main landmarks.
   3. Template cards are named by their own visible text (no aria-label that leaves out the title line).
   4. Create: one h1, the stage is a labelled group, the sheet header is not a second banner; a sheet opened from the bar with the keyboard
      puts focus on its title and Escape gives focus back to the button; the design name shows the focus colour.
   5. Video editor has an h1. Light + dark; no page errors.
   Run: node tests/a11y-pass.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const page=async(scheme,path,vp)=>{ const ctx=await b.newContext({viewport:vp||{width:390,height:844},isMobile:!vp,hasTouch:!vp,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+path+': '+e.message)); await pg.goto(BASE+path); await pg.waitForTimeout(1800); return {pg,ctx}; };
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  { const {pg,ctx}=await page(scheme,'index.html');
    const s0=await pg.evaluate(()=>{ const i=document.getElementById('uq'), m=document.querySelector('.plan-mini'); return {role:i.getAttribute('role'),exp:i.getAttribute('aria-expanded'),ctl:i.getAttribute('aria-controls'),mini:m?m.getAttribute('aria-hidden'):'none',btns:m?m.querySelectorAll('button').length:0}; });
    ok(T+'search box is a combobox, closed',s0.role==='combobox'&&s0.exp==='false'&&!!s0.ctl,s0);
    ok(T+'the plan row is not hidden from screen readers once filled',s0.mini===null&&s0.btns>=2,s0);
    await pg.tap('#uq'); await pg.fill('#uq','can'); await pg.waitForTimeout(500);
    const s1=await pg.evaluate(()=>({exp:document.getElementById('uq').getAttribute('aria-expanded'),h:[...document.querySelectorAll('#usPanel .us-h')].map(h=>h.tagName)}));
    ok(T+'search open: expanded, section titles are h2',s1.exp==='true'&&s1.h.length>0&&s1.h.every(t=>t==='H2'),s1);
    await ctx.close(); }
  { const {pg,ctx}=await page(scheme,'index.html#templates'); await pg.waitForSelector('.tp-card',{timeout:10000});
    const t=await pg.evaluate(()=>({main:document.getElementById('templatesView').getAttribute('role'),saved:document.getElementById('saved').getAttribute('role'),lab:[...document.querySelectorAll('a.tp-card:not(.tp-mini)')].filter(a=>a.hasAttribute('aria-label')).length,n:document.querySelectorAll('a.tp-card:not(.tp-mini)').length,named:[...document.querySelectorAll('a.tp-card:not(.tp-mini)')].every(a=>a.querySelector('.tp-t')&&a.textContent.includes(a.querySelector('.tp-t').textContent))}));
    ok(T+'Templates and Saved are main landmarks',t.main==='main'&&t.saved==='main',t);
    ok(T+'template cards are named by their visible text',t.n>5&&t.lab===0&&t.named,t);
    await ctx.close(); }
  { const {pg,ctx}=await page(scheme,'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.activeFrame&&BD.activeFrame(),null,{timeout:15000});
    const c=await pg.evaluate(()=>({h1:[...document.querySelectorAll('h1')].map(h=>h.textContent),stage:document.getElementById('crStage').getAttribute('role'),lab:!!document.getElementById('crStage').getAttribute('aria-label'),headers:document.querySelectorAll('#crSheet header').length}));
    ok(T+'Create: one h1, the stage is a labelled group, one banner',c.h1.length===1&&c.stage==='group'&&c.lab&&c.headers===0,c);
    await pg.focus('[data-cr="add"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
    const f1=await pg.evaluate(()=>document.activeElement.id);
    ok(T+'Create: a sheet opened from the bar puts focus on its title',f1==='crSheetT',f1);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    const f2=await pg.evaluate(()=>({cr:document.activeElement.dataset.cr,hid:document.getElementById('crSheet').hidden}));
    ok(T+'Create: Escape closes it and gives focus back to Add',f2.hid&&f2.cr==='add',f2);
    await pg.focus('#crName'); await pg.waitForTimeout(200);
    const nm=await pg.evaluate(()=>{ const i=document.getElementById('crName'), p=document.createElement('i'); p.style.color='var(--focus)'; document.body.appendChild(p); const want=getComputedStyle(p).color; p.remove(); return {got:getComputedStyle(i).borderTopColor,want}; });
    ok(T+'Create: the design name shows the focus colour',nm.got===nm.want,nm);
    await ctx.close(); }
}
{ const {pg,ctx}=await page('light','tools/video.html');
  ok('Video editor has one h1',await pg.evaluate(()=>document.querySelectorAll('h1').length===1));
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\na11y-pass: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
