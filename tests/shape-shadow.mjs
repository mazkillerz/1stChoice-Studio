/* 3.39.0 Soft shadow for shapes on tool pages (backlog #123).
   A shape layer (Circle, Rectangle…) shows Soft shadow in its Colour tab; ticking it darkens the ground just below the shape (one shadow
   even with an outline), the layer keeps shadow:true in the recipe, unticking draws exactly the old pixels; lines and drawn stickers
   do not offer it. Phone light + dark, computer. Run: node tests/shape-shadow.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,300)+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const vp of [{n:'phone light',w:390,h:844,touch:true},{n:'phone dark',w:390,h:844,touch:true,dark:true},{n:'computer',w:1280,h:800}]){ const N=vp.n+': ';
  const ctx=await b.newContext({viewport:{width:vp.w,height:vp.h},isMobile:!!vp.touch,hasTouch:!!vp.touch,serviceWorkers:'block',colorScheme:vp.dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  const tap=s=>vp.touch?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:20000}); await pg.waitForTimeout(1200);
  await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(vp.touch?3400:700);
  if(vp.touch){ await tap('#bar [data-open="layers"]'); await pg.waitForTimeout(500); }
  await pg.locator('#addAsset').scrollIntoViewIfNeeded(); await tap('#addAsset'); await pg.waitForTimeout(500);
  await pg.locator('[data-asset="shape:circle"]').scrollIntoViewIfNeeded(); await tap('[data-asset="shape:circle"]'); await pg.waitForTimeout(700);
  const id=await pg.evaluate(()=>Studio.debug.S.sel); ok(N+'the circle is chosen',/^asset/.test(id||''),id);
  /* put it on a light, empty spot: the top left, big, light grey on the white ground */
  await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); x.x=300; x.y=420; x.w=300; Studio.debug.S.layers[id]=Object.assign(Studio.debug.S.layers[id]||{},{color:'#dddddd'}); Studio.debug.render(); },id);
  await pg.waitForTimeout(400);
  const band=()=>pg.evaluate(()=>{ const v=document.getElementById('view'), k=v.width/1080, d=v.getContext('2d').getImageData(Math.round(220*k),Math.round(571*k),Math.round(160*k),Math.round(8*k)).data; let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11; return s/(d.length/4); });
  const hash=()=>pg.evaluate(()=>{ const v=document.getElementById('view'), d=v.getContext('2d').getImageData(0,0,v.width,v.height).data; let h=0; for(let i=0;i<d.length;i+=16) h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0; return h; });
  const h0=await hash(), u0=await band();
  /* the Colour tab of the inspector */
  await pg.evaluate(()=>{ const t=document.querySelector('#sh-insp .itab[data-part="color"]'); if(t) t.click(); }); await pg.waitForTimeout(400);
  if(!(await pg.locator('#inspAShRow').isVisible())){ await pg.evaluate(id=>Studio.debug.select&&Studio.debug.select(id),id); await pg.waitForTimeout(300); }
  const row=await pg.evaluate(()=>{ const r=document.getElementById('inspAShRow'), b=r.getBoundingClientRect(); return {vis:r.checkVisibility()&&b.height>0,h:Math.round(b.height),checked:document.getElementById('inspAShadow').checked,txt:r.textContent.trim()}; });
  ok(N+'a shape offers Soft shadow (≥ 44px, off)',row.vis&&row.h>=44&&!row.checked&&row.txt==='Soft shadow',row);
  await pg.evaluate(()=>{ const c=document.getElementById('inspAShadow'); c.click(); }); await pg.waitForTimeout(500);
  const u1=await band(), st=await pg.evaluate(id=>!!(Studio.debug.S.layers[id]||{}).shadow,id);
  ok(N+'ticking it darkens the ground just below the shape',u1<u0-4,{u0,u1});
  ok(N+'the layer keeps shadow:true',st);
  ok(N+'the recipe keeps it',await pg.evaluate(id=>!!((Studio.debug.recipe().layers||{})[id]||{}).shadow,id));
  /* with an outline: still one shadow (the band is about as dark as without, not twice) */
  await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); x.stroke='#222222'; x.sw=12; Studio.debug.render(); },id); await pg.waitForTimeout(400);
  const u2=await band(); await pg.evaluate(()=>document.getElementById('inspAShadow').click()); await pg.waitForTimeout(500); const u2n=await band();
  ok(N+'with an outline the shadow still shows below it',u2<u2n-2,{u2,u2n});
  await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); delete x.stroke; delete x.sw; Studio.debug.render(); },id); await pg.waitForTimeout(500);
  ok(N+'unticking draws exactly the old pixels',(await hash())===h0);
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
