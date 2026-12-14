/* 2.95.0 Simplify: "More settings" in a tool sheet (fields marked adv in the tool's config).
   1. Collage Style: rarely changed settings (Border, Border colour, Corner radius, Outer margin, Edge space) sit after the others behind
      "More settings" (>= 44px, names listed under it), closed on a new device; the sheet is shorter.
   2. Opening it shows them and they work as before (Border 10 → values.border 10, the border colour row appears); it stays open on this device
      (reload); closing it hides them again.
   3. A design that already has a border keeps it (the recipe value is drawn even while the row is folded).
   4. Tools without adv fields (Offer, Carousel) show no More settings. Light + dark; no page errors.
   Run: node tests/tool-adv.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const ADV=['border','bcol','radius','margin','edge'];
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const open=async()=>{ await pg.goto(BASE+'tools/collage.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:15000}); await pg.waitForTimeout(700); await pg.tap('#bar [data-open="style"]'); await pg.waitForTimeout(450); };
  await open();
  const st=await pg.evaluate(ADV=>{ const a=document.querySelector('#sh-style [data-adv]'), box=a&&a.nextElementSibling;
    return {btn:!!a,exp:a&&a.getAttribute('aria-expanded'),h:a?a.getBoundingClientRect().height:0,names:a?a.querySelector('.adv-n').textContent:'',hid:box&&box.hidden,inside:ADV.every(id=>box&&box.querySelector(`[data-fw="${id}"]`)),
      main:['gap','bg','gfx','logo'].every(id=>{ const f=document.querySelector(`#sh-style [data-fw="${id}"]`); return f&&!f.closest('.adv-box'); }),sh:document.querySelector('#sh-style .sheet-body').scrollHeight}; },ADV);
  ok(T+'Collage Style: More settings (>= 44px) lists the rarely changed settings',st.btn&&st.h>=44&&st.names==='Border, Border colour, Corner radius, Outer margin, Edge space',st);
  ok(T+'closed on a new device; those settings are inside it, the main ones are not',st.exp==='false'&&st.hid===true&&st.inside&&st.main,st);
  ok(T+'the sheet is shorter (< 830 px of content; was ~950)',st.sh<830,st.sh);
  if(scheme==='light'){
    await pg.evaluate(()=>document.querySelector('#sh-style [data-adv]').scrollIntoView({block:'center'})); await pg.tap('#sh-style [data-adv]'); await pg.waitForTimeout(300);
    ok('tapping it opens it',await pg.evaluate(()=>{ const a=document.querySelector('#sh-style [data-adv]'); return a.getAttribute('aria-expanded')==='true'&&!a.nextElementSibling.hidden; }));
    await pg.evaluate(()=>{ const r=document.querySelector('[data-range="border"]'); r.value='10'; r.dispatchEvent(new Event('input',{bubbles:true})); r.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(400);
    const v=await pg.evaluate(()=>({b:Studio.debug.recipe().values.border,bcol:!!document.querySelector('[data-fw="bcol"]').getClientRects().length}));
    ok('the settings work as before (Border 10 is kept, the border colour row appears)',+v.b===10&&v.bcol,v);
    await open();
    ok('it stays open on this device after a reload',await pg.evaluate(()=>document.querySelector('#sh-style [data-adv]').getAttribute('aria-expanded')==='true'&&!document.querySelector('#sh-style .adv-box').hidden));
    ok('the border is still there after the reload (draft)',await pg.evaluate(()=>+Studio.debug.recipe().values.border===10));
    await pg.tap('#sh-style [data-adv]'); await pg.waitForTimeout(300);
    ok('closing it hides them again (and is remembered)',await pg.evaluate(()=>document.querySelector('#sh-style .adv-box').hidden&&localStorage.getItem('studio:adv:collage')==='0'));
    for(const t of ['offer']){ await pg.goto(BASE+'tools/'+t+'.html'); await pg.waitForTimeout(1200);
      ok(t+': no More settings',await pg.evaluate(()=>!document.querySelector('[data-adv]'))); }
    /* 3.35.0: Carousel folds its four all-slides rows (logo, counter, counter place, swipe arrow); Background colour stays out */
    await pg.goto(BASE+'tools/carousel.html'); await pg.waitForTimeout(1200);
    const ca=await pg.evaluate(()=>({btn:!!document.querySelector('#sh-style [data-adv]'),inBox:['logo','dots','dotsPos','swipe'].every(id=>{ const f=document.querySelector(`#sh-style [data-fw="${id}"]`); return f&&f.closest('.adv-box'); }),bgOut:(()=>{ const f=document.querySelector('#sh-style [data-fw="bg"]'); return f&&!f.closest('.adv-box'); })(),closed:document.querySelector('#sh-style .adv-box')?.hidden}));
    ok('carousel: logo, counter, counter place and swipe arrow are in More settings, closed; Background colour is not',ca.btn&&ca.inBox&&ca.bgOut&&ca.closed===(await pg.evaluate(()=>localStorage.getItem('studio:adv:carousel')!=='1')),ca);
    /* 3.40.0: Highlight folds Line weight and both colours; Behind the icon stays out */
    await pg.goto(BASE+'tools/highlight.html'); await pg.waitForTimeout(1200);
    const hl=await pg.evaluate(()=>({btn:!!document.querySelector('#sh-style [data-adv]'),inBox:['weight','bg','ink'].every(id=>{ const f=document.querySelector(`#sh-style [data-fw="${id}"]`); return f&&f.closest('.adv-box'); }),shapeOut:(()=>{ const f=document.querySelector('#sh-style [data-fw="shape"]'); return f&&!f.closest('.adv-box'); })(),names:document.querySelector('#sh-style [data-adv] .adv-n')?.textContent}));
    ok('highlight: Line weight, Background colour and Icon and word colour are in More settings; Behind the icon is not',hl.btn&&hl.inBox&&hl.shapeOut&&hl.names==='Line weight, Background colour, Icon and word colour',hl);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ntool-adv: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
