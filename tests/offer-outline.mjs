/* 2.87.0 Offer: Tiles Solid / Outline (Style sheet).
   1. The Style sheet has a "Tiles" choice: Solid (default) and Outline, each >= 44px tall.
   2. Solid draws a filled tile (the middle of a tile edge strip is the tile colour); Outline leaves the inside showing the ground
      and draws a ring at the edge, in White, Black and Cream.
   3. The choice is kept in the recipe (values.tlook) and a design without it draws Solid (old designs unchanged).
   4. Light + dark interface, no page errors.
   Run: node tests/offer-outline.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
/* pixel at a point of the 1080-wide design (read from the preview canvas) */
const px=(pg,x,y)=>pg.evaluate(([x,y])=>{ const c=document.getElementById('view'), k=c.width/1080, d=c.getContext('2d').getImageData(Math.round(x*k),Math.round(y*k),1,1).data; return [d[0],d[1],d[2]]; },[x,y]);
const tileBox=pg=>pg.evaluate(()=>{ const r=Studio.debug.reg().find(x=>x.id==='tiles'); return r?{x:r.x,y:r.y,w:r.w,h:r.h}:null; });
const near=(a,b,t=40)=>a.every((v,i)=>Math.abs(v-b[i])<=t);
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/offer.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
  await pg.tap('#bar [data-open="style"]'); await pg.waitForTimeout(450);
  const seg=await pg.$$eval('#sh-style [data-fw="tlook"] button',l=>l.map(x=>({t:x.textContent.trim(),h:x.getBoundingClientRect().height,on:x.getAttribute('aria-pressed')})));
  ok(T+'Style sheet has Tiles: Solid (on) and Outline, >= 44px',seg.map(x=>x.t).join()==='Solid,Outline'&&seg[0].on==='true'&&seg.every(x=>x.h>=44),seg);
  if(scheme==='light'){
    for(const st of ['white','black','cream']){
      await pg.evaluate(st=>{ const D=Studio.debug; D.S.style=st; delete D.S.values.tlook; D.syncUI(); D.render(); },st); await pg.waitForTimeout(500);
      const bx=await tileBox(pg); const mid=[bx.x+12+40,bx.y+bx.h/2], ground=await px(pg,30,1880);
      const solid=await px(pg,...mid);
      ok(st+': no choice saved draws Solid (the tile is filled)',!near(solid,ground,30),{solid,ground});
      await pg.tap('#sh-style [data-fw="tlook"] button:nth-child(2)'); await pg.waitForTimeout(500);
      const inside=await px(pg,...mid), ring=await px(pg,bx.x+5,bx.y+bx.h/2);
      ok(st+': Outline shows the ground inside and a ring at the edge',near(inside,ground,30)&&!near(ring,ground,30),{inside,ring,ground});
      ok(st+': kept in the recipe',await pg.evaluate(()=>Studio.debug.recipe().values.tlook==='outline'));
    }
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\noffer-outline: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
