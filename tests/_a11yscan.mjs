import { chromium } from 'playwright'; import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const { seedDesigns, seedScript } = await import('./seed.js');
const b=await chromium.launch();
const pages=[['hub','index.html'],['saved','index.html#saved'],['templates','index.html#templates'],['calendar','index.html#calendar'],['ideas','index.html#ideas'],['restock','tools/restock.html'],['carousel','tools/carousel.html'],['highlight','tools/highlight.html'],['create','tools/create.html'],['video','tools/video.html'],['whatsnew','whats-new.html'],['brand','brand.html']];
for(const [mode,vw] of [['motion',390],['reflow',320]]){
  const ctx=await b.newContext({viewport:{width:vw,height:mode==='reflow'?640:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:mode==='motion'?'reduce':'no-preference'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:seedScript(seedDesigns())});
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'T'})); }catch(e){} });
  for(const [n,u] of pages){ const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
    await pg.goto(BASE+u).catch(()=>{}); await pg.waitForTimeout(400);
    if(mode==='motion'){
      // sample animations repeatedly during load + after opening the first bar sheet
      const seen=new Map(); const sample=async()=>{ const a=await pg.evaluate(()=>document.getAnimations().map(x=>{ const t=x.effect&&x.effect.getTiming?x.effect.getTiming():{}; const el=x.effect&&x.effect.target; return {name:x.animationName||x.transitionProperty||x.constructor.name,dur:+t.duration||0,it:t.iterations,el:el?(el.id?'#'+el.id:'')+'.'+String(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className).split(' ').slice(0,2).join('.'):''}; }).filter(x=>x.dur>150||x.it===Infinity)).catch(()=>[]); a.forEach(x=>seen.set(x.name+' '+x.el,x)); };
      for(let i=0;i<6;i++){ await sample(); await pg.waitForTimeout(250); }
      const t=await pg.$('#bar .tab:not(.save), [data-cr="text"], [data-open]'); if(t){ await t.tap().catch(()=>{}); for(let i=0;i<4;i++){ await sample(); await pg.waitForTimeout(120); } }
      console.log(n.padEnd(10),[...seen.values()].map(x=>`${x.name}(${Math.round(x.dur)}ms${x.it===Infinity?' ∞':''})${x.el}`).join('  ')||'—');
    } else {
      await pg.waitForTimeout(1500);
      const r=await pg.evaluate(()=>{ const W=innerWidth; const over=document.documentElement.scrollWidth-W; const wide=[...document.querySelectorAll('body *')].filter(e=>{ if(!e.getClientRects().length) return false; const cs=getComputedStyle(e); if(cs.position==='fixed'&&cs.visibility==='hidden') return false; const r=e.getBoundingClientRect(); if(r.width<1) return false; let p=e.parentElement; while(p){ const s=getComputedStyle(p); if(/(auto|scroll|hidden|clip)/.test(s.overflowX)) return false; p=p.parentElement; } return r.right>W+1||r.left<-1; }).slice(0,5).map(e=>(e.id?'#'+e.id:e.tagName.toLowerCase())+'.'+String(e.className).split(' ')[0]+' '+Math.round(e.getBoundingClientRect().right));
        return {over,wide}; });
      console.log(n.padEnd(10),'overflow',r.over,r.wide.join(' | '));
    }
    if(errs.length) console.log('   errors:',errs.slice(0,2).join(' / '));
    await pg.close(); }
  await ctx.close(); }
await b.close();
