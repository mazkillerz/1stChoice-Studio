/* 3.2.0 Collage: rounded corners with no gap.
   1. A grid with Gap 0 and a Corner radius: the grid's four outer corners are rounded (the ground shows in the very corner),
      and where photos meet inside there is no notch (photo, not ground, right next to the meeting point).
   2. With a gap, every photo keeps its own rounded corners (ground shows next to the meeting point), as before.
   3. With a border at Gap 0: the outer corners stay rounded and the inside meeting point has no notch of ground.
   4. Light + dark interface; no page errors (saving is checked by collage-grids).
   Run: node tests/collage-corners.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const near=(a,c,t=24)=>a.every((v,i)=>Math.abs(v-c[i])<=t);
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:adv:collage','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/collage.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(900);
  /* a 2 × 2 grid, white ground, logo off, outer margin on (edge 40) */
  const set=v=>pg.evaluate(v=>{ const D=Studio.debug; D.S.style='white'; D.S.count=4; Object.assign(D.S.values,{lay4:'g-2-2',logo:false,margin:true,edge:40,border:0,bg:null},v); D.syncUI(); D.render(); },v);
  const px=(x,y)=>pg.evaluate(([x,y])=>{ const c=document.getElementById('view'), k=c.width/1080, d=c.getContext('2d').getImageData(Math.round(x*k),Math.round(y*k),1,1).data; return [d[0],d[1],d[2]]; },[x,y]);
  const cells=()=>pg.evaluate(()=>Studio.debug.reg().filter(r=>r.photo!=null).map(r=>({x:r.x,y:r.y,w:r.w,h:r.h})).sort((a,b)=>a.y-b.y||a.x-b.x));
  await set({gap:0,radius:60}); await pg.waitForTimeout(500);
  const ground=await px(10,10);
  let c=await cells(); const ax=c[0].x, ay=c[0].y, mx=c[1].x, my=c[2].y, ex=c[1].x+c[1].w, ey=c[2].y+c[2].h;
  ok(T+'gap 0: the four outer corners are rounded (ground in the very corner)',near(await px(ax+4,ay+4),ground)&&near(await px(ex-4,ay+4),ground)&&near(await px(ax+4,ey-4),ground)&&near(await px(ex-4,ey-4),ground),{ground,c:await px(ax+4,ay+4)});
  const inner=[await px(mx-4,my-4),await px(mx+4,my-4),await px(mx-4,my+4),await px(mx+4,my+4)];
  ok(T+'gap 0: no notch where the photos meet (photo, not ground)',inner.every(p=>!near(p,ground,10)),{inner,ground});
  await set({gap:20,radius:60}); await pg.waitForTimeout(500);
  c=await cells();
  ok(T+'with a gap: every photo keeps its own rounded corners',near(await px(c[0].x+c[0].w-4,c[0].y+c[0].h-4),ground)&&near(await px(c[3].x+4,c[3].y+4),ground),{a:await px(c[0].x+c[0].w-4,c[0].y+c[0].h-4),ground});
  await set({gap:0,radius:60,border:16,bcol:'#ff0000'}); await pg.waitForTimeout(500);
  c=await cells();
  ok(T+'border at gap 0: the outer corners stay rounded',near(await px(ax+3,ay+3),ground),await px(ax+3,ay+3));
  const binner=[await px(mx-2,my-2),await px(mx+2,my+2)];
  ok(T+'border at gap 0: no notch of ground where the frames meet',binner.every(p=>!near(p,ground,10)),{binner,ground});
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncollage-corners: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
