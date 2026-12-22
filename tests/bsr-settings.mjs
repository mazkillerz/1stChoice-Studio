/* bsr-settings (3.51.0): Settings = account line + Brand · Team · App · About, each one tap deep with Back; no Previews row while FLAGS is
   empty; team features on without a flag; Create has no Import / Moving story; an old moving-story design still opens and saves as a still;
   Look (Auto/Light/Dark) and Haptics switch per device. 390×844 touch light + dark, 1280×800. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let fails=0; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
const b=await chromium.launch(), errs=[];
for(const [w,h,mob,scheme] of [[390,844,true,'light'],[390,844,true,'dark'],[1280,800,false,'light']]){ const N=`${w} ${scheme}: `;
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message)); const tap=s=>mob?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#setBtn'); await pg.waitForTimeout(900);
  await tap('#setBtn'); await pg.waitForSelector('dialog[open] .set-groups'); await pg.waitForTimeout(400);
  ok(N+'four groups and the account line, no Previews on the first page',await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .set-groups [data-set]')].map(x=>x.dataset.set).join()==='g:brand,g:team,g:app,g:about'&&!!document.querySelector('dialog[open] [data-set=account]')&&!document.querySelector('[data-set=previews]')));
  for(const g of ['brand','team','app','about']){ await tap(`dialog[open] [data-set="g:${g}"]`); await pg.waitForSelector(`dialog[open][data-group="${g}"]`); await pg.waitForTimeout(400);
    ok(N+g+' opens one tap deep',await pg.evaluate(g=>document.querySelectorAll('dialog[open]').length===2&&!!document.querySelector('[data-set=previews]')===(g==='about'),g));
    if(g==='brand') ok(N+'Phrasebook is there without a flag',!!(await pg.$('dialog[open] [data-set=phrases]')));
    if(g==='app'){ await tap('[data-theme-pick="dark"]'); ok(N+'Look: Dark sets the theme and is kept',await pg.evaluate(()=>document.documentElement.dataset.theme==='dark'&&localStorage.getItem('studio:theme')==='dark'));
      await tap('[data-theme-pick="auto"]'); ok(N+'Look: Auto follows the device again',await pg.evaluate(()=>!document.documentElement.dataset.theme&&localStorage.getItem('studio:theme')===null));
      await tap('[data-set=haptics]'); ok(N+'Haptics switch turns off per device',await pg.evaluate(()=>localStorage.getItem('studio:haptics')==='0'&&document.querySelector('[data-set=haptics]').getAttribute('aria-checked')==='false')); await tap('[data-set=haptics]'); }
    await tap('dialog[open][data-group] [data-back]'); await pg.waitForTimeout(400);
    ok(N+g+': Back returns to Settings',await pg.evaluate(()=>document.querySelectorAll('dialog[open]').length===1&&!!document.querySelector('dialog[open] .set-groups'))); }
  if(w===390&&scheme==='light'){
    await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForTimeout(2500);
    const txt=await pg.evaluate(async()=>{ CRUI.openAdd(); await new Promise(r=>setTimeout(r,500)); const a=document.body.innerText; CRUI.closeSheet(true); return a; });
    ok(N+'Create: no Import a Claude Design board',!/Import a Claude Design board/.test(txt));
    ok(N+'Create: no Moving story, and its files are never asked for',await pg.evaluate(()=>!('openMotion' in CRUI)&&!window.CRMotion&&!window.CRImport));
    /* an old design made with a moving story (enter/motion attrs on its layers) still opens and saves as a still */
    const r=await pg.evaluate(async()=>{ const f=BD.activeFrame(); const t=CR&&BD.make?BD.make.text('Hello',{fontSize:80,fill:'#000'}):null; if(t){ t.setAttr('enter',{type:'fade',at:0}); f.add(t); } f.setAttr('motion',{len:5});
      const pic=await Studio.renderer?.page?.(0,1).catch(()=>null); const ex=await BD.exportFrame(f,{scale:1,type:'image/png'}); return {blob:ex&&ex.blob&&ex.blob.size>0}; });
    ok(N+'a layer with moving-story settings still exports as a still PNG',r.blob,r); }
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); process.exit(fails?1:0);
