/* 2.70.0 Simplify: the place pad and short choice rows sit on one row with their name.
   1. Every visible place field (Photo story, Carousel) is one row: name on the left, pad on the right (centres within 12px),
      the name shows where the words are ("Bottom · right") and follows a tap.
   2. Pad cells stay >= 44px wide and tall at 360 and 390.
   3. Short choice rows (2-3 short words: Headline size, Slide counter, Counter place, Behind the icon, Line weight) are one row,
      every choice >= 44px tall and its word not cut (scrollWidth <= clientWidth + 1); long or icon rows keep their own line.
   4. Style sheets are shorter than before 2.70.0 (Photo story < 821, Carousel < 1036, Highlight < 951, Restock < 692).
   5. Light + dark, 390 and 360, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/simplify270.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(600); };
for(const [dark,w] of [[false,390],[false,360],[true,390]]){
  const T=(dark?'dark ':'light ')+w+' ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); if(localStorage.getItem('studio:adv:carousel')==null) localStorage.setItem('studio:adv:carousel','1'); if(localStorage.getItem('studio:adv:highlight')==null) localStorage.setItem('studio:adv:highlight','1'); }catch(e){} });   /* 3.35.0: Carousel's counter rows sit in More settings */
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  for(const t of ['photo-story','carousel','highlight']){
    await open(pg,'tools/'+t+'.html'); await pg.tap('#bar [data-open="style"]'); await pg.waitForTimeout(450);
    if(t!=='highlight'){
      const p=await pg.$eval('#sh-style .field.f-place',f=>{ const a=f.querySelector('.lbl').getBoundingClientRect(), d=f.querySelector('.place-pick').getBoundingClientRect(), cells=[...f.querySelectorAll('.pp')].map(c=>c.getBoundingClientRect()); return {dc:Math.abs((a.top+a.height/2)-(d.top+d.height/2)),left:a.right<=d.left,minW:Math.min(...cells.map(c=>c.width)),minH:Math.min(...cells.map(c=>c.height)),out:f.querySelector('output').textContent}; });
      ok(T+t+': place pad on one row with its name',p.dc<=12&&p.left,p);
      ok(T+t+': place cells >= 44px',p.minW>=44&&p.minH>=44,p);
      ok(T+t+': the name says where the words are',/^(Top|Middle|Bottom)/.test(p.out),p.out);
      await pg.tap('#sh-style .field.f-place .pp[data-v="top-center"]'); await pg.waitForTimeout(200);
      ok(T+t+': the words follow a tap',await pg.$eval('#sh-style .field.f-place output',o=>o.textContent==='Top · centre'),await pg.$eval('#sh-style .field.f-place output',o=>o.textContent));
    }
    const rows=await pg.$$eval('#sh-style .field.f-inline',l=>l.filter(f=>f.getClientRects().length).map(f=>{ const a=f.querySelector('.lbl').getBoundingClientRect(), g=f.querySelector('.seg-grid').getBoundingClientRect(), segs=[...f.querySelectorAll('.seg')]; return {id:f.dataset.fw,dc:Math.abs((a.top+a.height/2)-(g.top+g.height/2)),left:a.right<=g.left+1,minH:Math.min(...segs.map(s=>s.getBoundingClientRect().height)),cut:segs.some(s=>s.scrollWidth>s.clientWidth+1),inside:g.right<=innerWidth}; }));
    const want={'photo-story':['hsize'],carousel:['dots','dotsPos'],highlight:['weight']}[t];   // 3.8.0: Behind the icon has 4 choices (Filled), so it sits under its name
    ok(T+t+': short choice rows are one row',want.every(id=>rows.some(r=>r.id===id))&&rows.every(r=>r.dc<=12&&r.left),rows);
    ok(T+t+': choices >= 44px, words not cut, inside the screen',rows.every(r=>r.minH>=44&&!r.cut&&r.inside),rows);
    if(t==='carousel') ok(T+'long choice rows keep their own line (Slide type)',await pg.$eval('#sh-style [data-fw="kind"]',f=>!f.classList.contains('f-inline')));
  }
  if(!dark&&w===390){
    const H=async(u)=>{ await pg.evaluate(()=>{ localStorage.setItem('studio:adv:carousel','0'); localStorage.setItem('studio:adv:highlight','0'); }); await open(pg,u); return pg.$eval('#sh-style .sheet-body',e=>e.scrollHeight); };
    const h={ps:await H('tools/photo-story.html'),carousel:await H('tools/carousel.html'),highlight:await H('tools/highlight.html'),restock:await H('tools/restock.html')};
    ok('Style sheets are shorter than before 2.70.0',h.ps<821&&h.carousel<1036&&h.highlight<780&&h.restock<692,h);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
