/* 2.97.0 Create: lining up several things.
   1. With several picked, Align has "Line up with: Each other | The page" (>= 44px); Each other is the default.
   2. Each other: Centre puts every centre on the middle of the picked box (as before); The page: Centre puts them on the page's middle,
      Left on the page's left edge, Bottom on its bottom; the choice is kept on this device.
   3. Spread out: Each other needs 3 (between the first and last, as before); The page works for 2 and leaves the same space at the
      edges as between them.
   4. Same gap: a slider set to the current average gap; moving it puts exactly that gap between them (the first stays put),
      across or down, whichever way they run; one undo puts them back.
   5. One thing picked: no Line up with row and no Same gap. Phone light + dark at 390, desktop 1280; no page errors.
   Run: node tests/create-align.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const near=(a,v,t=1.5)=>Math.abs(a-v)<=t;
for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const phone=vp.width<500, T=scheme+' '+vp.width+': ';
  const ctx=await b.newContext({viewport:vp,isMobile:phone,hasTouch:phone,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const tap=s=>phone?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:15000}); await pg.waitForTimeout(800);
  const W=await pg.evaluate(()=>BD.util.fsize(BD.util.frames()[0]).w), H=await pg.evaluate(()=>BD.util.fsize(BD.util.frames()[0]).h);
  const place=(spec)=>pg.evaluate(spec=>{ const f=BD.util.frames()[0]; (window.TT||[]).forEach(n=>n.destroy()); window.TT=spec.map(([t,x,y,fs])=>{ const r=BD.make.text(t,{fontSize:fs,x,y}); f.add(r); return r; }); window.TI=TT.map(n=>n.id()); BD.changed(); BD.select(TT); },spec);
  const relink=()=>pg.evaluate(()=>{ const f=BD.util.frames()[0]; window.TT=TI.map(id=>f.findOne('#'+id)).filter(Boolean); BD.select(TT); });
  const rs=()=>pg.evaluate(()=>{ const f=BD.util.frames()[0]; window.TT=TI.map(id=>f.findOne('#'+id)).filter(Boolean); return TT; }).then(()=>pg.evaluate(()=>TT.map(n=>{ const r=n.getClientRect({relativeTo:BD.util.frames()[0],skipShadow:true}); return {x:r.x,y:r.y,w:r.width,h:r.height}; })));
  const sheet=async()=>{ await pg.evaluate(()=>document.querySelector('.cx[data-x="arrange"]').scrollIntoView({block:'nearest',inline:'center'})); await tap('.cx[data-x="arrange"]'); await pg.waitForSelector('#alTo, .cr-grid3',{timeout:5000}); await pg.waitForTimeout(350); };
  const btn=async s=>{ await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),s); await tap(s); await pg.waitForTimeout(450); };   // past Create's 260 ms history window, so each tap is its own undo step
  const SPEC=[['Cold',100,300,60],['Brew',500,900,120],['Classic',300,1400,90]];
  await place(SPEC); await sheet();
  const seg=await pg.$$eval('#alTo button',l=>l.map(x=>({t:x.textContent.trim(),on:x.getAttribute('aria-pressed'),h:x.getBoundingClientRect().height})));
  ok(T+'Line up with: Each other (on) | The page, >= 44px',seg.map(x=>x.t).join()==='Each other,The page'&&seg[0].on==='true'&&seg.every(x=>x.h>=44),seg);
  /* each other: centre on the picked box */
  let r0=await rs(); const ux=Math.min(...r0.map(r=>r.x)), uw=Math.max(...r0.map(r=>r.x+r.w))-ux;
  await btn('[data-al="hc"]'); let r=await rs();
  ok(T+'Each other: Centre lines them up on the middle of the picked box',r.every(q=>near(q.x+q.w/2,ux+uw/2)),{r,ux,uw});
  /* the page */
  await btn('#alTo [data-to="page"]');
  ok(T+'The page: pressed and kept on this device',await pg.evaluate(()=>localStorage.getItem('studio:crAlignTo')==='page'&&document.querySelector('#alTo [data-to="page"]').getAttribute('aria-pressed')==='true'));
  await btn('[data-al="hc"]'); r=await rs();
  ok(T+'The page: Centre puts every one on the page\'s middle',r.every(q=>near(q.x+q.w/2,W/2)),{r,W});
  await btn('[data-al="left"]'); r=await rs(); ok(T+'The page: Left puts them on the page\'s left edge',r.every(q=>near(q.x,0)),r.map(q=>q.x));
  await btn('[data-al="bottom"]'); r=await rs(); ok(T+'The page: Bottom puts them on the page\'s bottom',r.every(q=>near(q.y+q.h,H)),r.map(q=>q.y+q.h));
  if(phone&&scheme==='light'){
    /* undo the three page moves one by one */
    for(let i=0;i<3;i++){ await pg.evaluate(()=>BD.undo?BD.undo():document.querySelector('#undo,[data-act="undo"]')?.click()); await pg.waitForTimeout(200); }
    r=await rs(); ok('undo three times: back to the Each other centre line',r.length===3&&r.every(q=>near(q.x+q.w/2,ux+uw/2)),r); await relink();
  }
  /* spread across the page, two things */
  await place([['Cold',100,300,60],['Brew',300,900,90]]); await pg.waitForTimeout(200); await sheet();
  ok(T+'The page, two picked: Spread out across the page is offered',await pg.evaluate(()=>!!document.querySelector('[data-di="h"]')&&/across the page/.test(document.querySelector('.sheet-body, #crSheet').textContent)));
  await btn('[data-di="h"]'); r=(await rs()).sort((a,b)=>a.x-b.x);
  { const g1=r[0].x, g2=r[1].x-(r[0].x+r[0].w), g3=W-(r[1].x+r[1].w); ok(T+'across the page: the same space at both edges and between',near(g1,g2,2)&&near(g2,g3,2),{g1,g2,g3}); }
  /* each other with two: no spread (needs 3) */
  await btn('#alTo [data-to="sel"]'); ok(T+'Each other, two picked: no Spread out',await pg.evaluate(()=>!document.querySelector('[data-di]')));
  /* same gap: a column */
  await place([['Cold',200,300,80],['Brew',220,520,80],['Classic',180,900,80]]); await pg.waitForTimeout(200); await sheet();
  r0=await rs();
  const g0=await pg.evaluate(()=>+document.getElementById('alGap').value);
  const avg=Math.round(((r0[1].y-(r0[0].y+r0[0].h))+(r0[2].y-(r0[1].y+r0[1].h)))/2);
  ok(T+'Same gap starts at the current average gap',near(g0,avg,4),{g0,avg});
  await pg.evaluate(()=>{ const i=document.getElementById('alGap'); i.value='40'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(250);
  r=await rs();
  ok(T+'Same gap 40: exactly 40 between each, down the column, the first stays put',near(r[1].y-(r[0].y+r[0].h),40)&&near(r[2].y-(r[1].y+r[1].h),40)&&near(r[0].y,r0[0].y)&&r.every((q,i)=>near(q.x,r0[i].x)),{r,r0});
  ok(T+'the number beside it says 40',(await pg.textContent('#alGapO')).trim()==='40');
  /* a row */
  await place([['Cold',100,600,60],['Brew',400,620,60],['Classic',700,590,60]]); await pg.waitForTimeout(200); await sheet();
  await pg.evaluate(()=>{ const i=document.getElementById('alGap'); i.value='20'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(250);
  r=await rs(); ok(T+'Same gap 20 on a row: across, 20 apart',near(r[1].x-(r[0].x+r[0].w),20)&&near(r[2].x-(r[1].x+r[1].w),20),r);
  if(phone&&scheme==='light'){ await pg.evaluate(()=>BD.undo&&BD.undo()); await pg.waitForTimeout(250); const back=await rs(); ok('one undo puts the row back',back.length===3&&near(back[1].x,400,2)&&near(back[2].x,700,2),back); await relink(); }
  /* one thing */
  await pg.evaluate(()=>{ const f=BD.util.frames()[0]; BD.select([f.findOne('#'+TI[0])]); }); await pg.waitForTimeout(250); await sheet();
  ok(T+'one picked: no Line up with and no Same gap',await pg.evaluate(()=>!document.getElementById('alTo')&&!document.getElementById('alGap')));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncreate-align: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
