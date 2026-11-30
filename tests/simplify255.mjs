/* 2.55.0 Simplify: sliders on one row, preview guides on the top bar's frame button.
   1. Every slider field in a Style sheet (Collage, Photo story) is one row: name + value on the left, slider on the right
      (same vertical centre), the slider >= 44px tall and >= 150px wide at 360.
   2. Dragging (input) still updates the value text and the design value.
   3. Sheet heights at 390 are lower than before (Collage Style < 1063, Carousel Style < 1102, Highlight Style < 1017).
   4. Light + dark at 390 and 360, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/simplify255.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(600); };
for(const [dark,w] of [[false,390],[false,360],[true,390]]){
  const T=(dark?'dark ':'light ')+w+' ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  for(const t of ['collage','photo-story']){
    await open(pg,'tools/'+t+'.html'); await pg.tap('#bar [data-open="style"]'); await pg.waitForTimeout(450);
    const rows=await pg.$$eval('#sh-style .field.f-range',l=>l.filter(f=>!f.hidden&&f.getClientRects().length).map(f=>{ const a=f.querySelector('.lbl').getBoundingClientRect(), r=f.querySelector('input[type=range]').getBoundingClientRect(); return {id:f.dataset.fw,dc:Math.abs((a.top+a.height/2)-(r.top+r.height/2)),rh:r.height,rw:r.width,left:a.right<=r.left}; }));
    ok(T+t+': sliders are one row (name left, slider right)',rows.length>=1&&rows.every(r=>r.dc<=12&&r.left),rows);
    ok(T+t+': sliders are >= 44px tall and >= 150px wide',rows.every(r=>r.rh>=44&&r.rw>=150),rows);
    if(t==='collage'&&!dark&&w===390){
      await pg.$eval('#sh-style [data-range="gap"]',e=>{ e.value='30'; e.dispatchEvent(new Event('input',{bubbles:true})); }); await pg.waitForTimeout(250);
      ok('dragging still updates the value text and the design',await pg.evaluate(()=>document.querySelector('[data-rout="gap"]').textContent==='30px'&&Studio.debug.S.values.gap===30));
    }
  }
  if(!dark&&w===390){
    const H=async(u,n)=>{ await open(pg,u); return pg.$eval('#sh-'+n+' .sheet-body',e=>e.scrollHeight); };
    const h={collage:await H('tools/collage.html','style'),carousel:await H('tools/carousel.html','style'),highlight:await H('tools/highlight.html','style')};
    ok('sheets are shorter than before 2.55.0',h.collage<1063&&h.carousel<1102&&h.highlight<1017,h);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
