/* 3.13.0 Carousel swipe arrow: a small › on the right edge says "keep swiping".
   1. Style sheet has a "Swipe arrow" switch, off by default; turning it on sets it on every slide (global).
   2. With it on, every slide but the last shows the arrow (pixels at the edge change), the last never does.
   3. It sits on photo slides and on plain slides, light + dark, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/carousel-swipe.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
/* show slide i in the preview, then sum the pixels where the arrow goes */
const edge=(pg,i)=>pg.evaluate(async i=>{ const D=Studio.debug, S=D.S; S.page=i; D.render(); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); const v=document.getElementById('view');
  const x=v.getContext('2d'), k=v.width/1080, cx=Math.round((1080-62)*k), cy=Math.round(v.height/2), d=x.getImageData(cx-Math.round(14*k),cy-Math.round(14*k),Math.round(28*k),Math.round(28*k)).data;
  let s=0; for(let j=0;j<d.length;j+=4) s+=d[j]+d[j+1]+d[j+2]; return s; },i);
for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort());
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/carousel.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
  const has=await pg.evaluate(()=>{ const i=document.querySelector('[data-toggle="swipe"]'); return i?{on:i.checked,txt:i.closest('label').textContent.trim()}:null; });
  ok(T+'the Swipe arrow switch is there',!!has&&/Swipe arrow/.test(has.txt),has);
  ok(T+'off by default',has&&has.on===false,has);
  const n=await pg.evaluate(()=>Studio.debug.S.P.length);
  ok(T+'the carousel has 2+ slides',n>=2,n);
  const off=[]; for(let i=0;i<n;i++) off.push(await edge(pg,i));
  await pg.evaluate(()=>{ const i=document.querySelector('[data-toggle="swipe"]'); i.click(); }); await pg.waitForTimeout(300);
  const g=await pg.evaluate(()=>Studio.debug.S.P.map(p=>p.values.swipe));
  ok(T+'turning it on sets every slide',g.every(v=>v===true),g);
  const on=[]; for(let i=0;i<n;i++) on.push(await edge(pg,i));
  for(let i=0;i<n-1;i++) ok(T+'slide '+(i+1)+' shows the arrow',on[i]!==off[i],{on:on[i],off:off[i]});
  ok(T+'the last slide never shows it',on[n-1]===off[n-1],{on:on[n-1],off:off[n-1]});
  /* a plain Words-only slide shows it too */
  await pg.evaluate(()=>{ const D=Studio.debug; D.S.P[0].values.kind='words'; D.render(); });
  const w1=await edge(pg,0); await pg.evaluate(()=>{ const D=Studio.debug; D.S.P.forEach(p=>p.values.swipe=false); D.render(); }); const w0=await edge(pg,0);
  ok(T+'a Words-only slide shows it too',w1!==w0,{w1,w0});
  await ctx.close();
}
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((res.length-f)+' passed, '+f+' failed'); process.exit(f?1:0);
