/* 3.16.0 Accessibility: reduced motion, zoom (reflow) and small text, on every main screen.
   1. Reduce motion on: while each page loads and after its first sheet opens, no animation runs longer than 150 ms and none loops forever.
   2. 320 px wide (a 390 phone at ~120% zoom, the WCAG reflow width): no page scrolls sideways and nothing sticks out of the screen.
   3. Visible interface text (not drawings or charts) is at least 11 px at 390.
   Pages: hub, Saved, Templates, Calendar, Ideas, Goals, Restock, Carousel, Highlight, Create, Video, What's New, Brand kit, Board.
   Run: node tests/a11y-motion.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns, seedScript } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const PAGES=[['hub','index.html'],['Saved','index.html#saved'],['Templates','index.html#templates'],['Calendar','index.html#calendar'],['Ideas','index.html#ideas'],['Goals','index.html#goals'],
  ['Restock','tools/restock.html'],['Carousel','tools/carousel.html'],['Highlight','tools/highlight.html'],['Create','tools/create.html'],['Video','tools/video.html'],['What\'s New','whats-new.html'],['Brand kit','brand.html'],['Board','lab/board.html']];
const mk=async o=>{ const ctx=await b.newContext({isMobile:true,hasTouch:true,serviceWorkers:'block',...o});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:seedScript(seedDesigns())});
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'T'})); localStorage.setItem('lab:pass','1'); }catch(e){} });
  return ctx; };
const moving=pg=>pg.evaluate(()=>document.getAnimations().map(x=>{ const t=x.effect&&x.effect.getTiming?x.effect.getTiming():{}, el=x.effect&&x.effect.target;
  return {n:x.animationName||x.transitionProperty||'anim',d:Math.round(+t.duration||0),inf:t.iterations===Infinity,el:el?(el.id?'#'+el.id:String(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className).split(' ')[0]):''}; })
  .filter(x=>x.d>150||x.inf)).catch(()=>[]);

/* 1. reduced motion */
{ const ctx=await mk({viewport:{width:390,height:844},reducedMotion:'reduce'});
  for(const [n,u] of PAGES){ const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(n+': '+e.message));
    await pg.goto(BASE+u).catch(()=>{}); const seen=new Map(); const sample=async()=>(await moving(pg)).forEach(x=>seen.set(x.n+x.el,x));
    for(let i=0;i<6;i++){ await sample(); await pg.waitForTimeout(220); }
    const t=await pg.$('#bar .tab:not(.save), .cr-bar [data-cr="text"], [data-open]'); if(t&&await t.isVisible()){ await t.tap({timeout:3000}).catch(()=>{}); for(let i=0;i<4;i++){ await sample(); await pg.waitForTimeout(120); } }
    ok('reduce motion: '+n+' has no long or looping animation',!seen.size,[...seen.values()].slice(0,4)); await pg.close(); }
  await ctx.close(); }
/* 2. 320 px reflow */
{ const ctx=await mk({viewport:{width:320,height:640}});
  for(const [n,u] of PAGES){ const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('320 '+n+': '+e.message));
    await pg.goto(BASE+u).catch(()=>{}); await pg.waitForTimeout(1500);
    const r=await pg.evaluate(()=>{ const W=innerWidth, over=document.documentElement.scrollWidth-W;
      const out=[...document.querySelectorAll('body *')].filter(e=>{ if(!e.getClientRects().length) return false; const r=e.getBoundingClientRect(); if(r.width<1||r.height<1) return false;
        for(let p=e.parentElement;p;p=p.parentElement){ if(/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return false; } return r.right>W+1||r.left<-1; })
        .slice(0,4).map(e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0]));
      return {over,out}; });
    ok('320 px: '+n+' does not scroll sideways or stick out',r.over<=1&&!r.out.length,r); await pg.close(); }
  await ctx.close(); }
/* 3. text size floor */
{ const ctx=await mk({viewport:{width:390,height:844}});
  for(const [n,u] of PAGES){ const pg=await ctx.newPage();
    await pg.goto(BASE+u).catch(()=>{}); await pg.waitForTimeout(1500);
    const small=await pg.evaluate(()=>{ const out={}, w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let t;
      while(t=w.nextNode()){ if(!t.textContent.trim()) continue; const e=t.parentElement; if(!e||e.closest('svg,canvas')||!e.getClientRects().length) continue; const cs=getComputedStyle(e);
        if(cs.visibility==='hidden'||+cs.opacity===0) continue; const r=e.getBoundingClientRect(); if(r.bottom<0||r.top>innerHeight*3) continue;
        const fs=parseFloat(cs.fontSize); if(fs<11) out[(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0])+' '+fs+'px']=1; }
      return Object.keys(out).slice(0,4); });
    ok('text: '+n+' has no interface text under 11 px',!small.length,small); await pg.close(); }
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((res.length-f)+' passed, '+f+' failed'); process.exit(f?1:0);
