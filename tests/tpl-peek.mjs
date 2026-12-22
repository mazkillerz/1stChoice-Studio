/* 2.83.0 Templates: All shows the first 4 of each category, with "See all N <category>".
   1. In All, a category with more than 5 templates shows 4 cards and a "See all N" button (>= 44px tall, full width); a category of 5 or fewer shows all.
   2. See all opens that category (its chip pressed, all N cards); Back returns to All at the same place.
   3. The All page is much shorter than before (< 9000 px at 390 for the 1st Choice kit).
   4. Light + dark at 390, desktop 1280; no page errors.
   Run: node tests/tpl-peek.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const T=scheme+' '+vp.width+': ', phone=vp.width<500;
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:vp,isMobile:phone,hasTouch:phone});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#templates'); await pg.waitForSelector('.tp-sec .tp-card',{timeout:15000}); await pg.waitForTimeout(800);
  const secs=await pg.$$eval('.tp-sec',l=>l.filter(s=>!['fav','recent'].includes(s.dataset.cat)).map(s=>{ const n=+((s.querySelector('.tp-n')||{}).textContent||0), see=s.querySelector('.tp-see'), r=see&&see.getBoundingClientRect(), gg=s.querySelector('.tp-grid'), g=gg?gg.getBoundingClientRect():{width:0};
    return {cat:s.dataset.cat,n,cards:[...s.querySelectorAll('.tp-card')].filter(c=>c.offsetParent).length,see:see?see.textContent.replace(/\s+/g,' ').trim():null,h:r?r.height:0,full:r?r.width>=g.width-2:false}; }));
  const big=secs.filter(s=>s.n>5), small=secs.filter(s=>s.n&&s.n<=5);
  ok(T+'big folders show whole rows (4 on a phone, 5 on a computer) and See all',big.length>=1&&big.every(s=>s.cards===(phone?4:5)&&s.see==='See all'),secs);
  ok(T+'small categories show every card, no See all',small.every(s=>s.cards===s.n&&!s.see),small);
  ok(T+'See all is >= 44px tall, a quiet link in the heading row (bc-hub)',big.every(s=>s.h>=44&&!s.full),big.map(s=>[s.h,s.full]));
  if(phone&&scheme==='light'){ const H=await pg.evaluate(()=>document.documentElement.scrollHeight); ok('the All page is much shorter (< 9000 px)',H<9000,H); }
  const first=big[0];
  if(first){
    await pg.evaluate(c=>document.querySelector(`.tp-sec[data-cat="${c}"] .tp-see`).scrollIntoView({block:'center'}),first.cat); await pg.waitForTimeout(200);
    const y0=await pg.evaluate(()=>{ const sc=document.scrollingElement; return sc.scrollTop; });
    await (phone?pg.tap(`.tp-sec[data-cat="${first.cat}"] .tp-see`):pg.click(`.tp-sec[data-cat="${first.cat}"] .tp-see`)); await pg.waitForTimeout(700);
    const st=await pg.evaluate(c=>({pressed:(document.querySelector('.tp-chip[aria-pressed="true"]')||{}).dataset?.id,cards:document.querySelectorAll('.tp-card').length,see:document.querySelectorAll('.tp-see').length}),first.cat);
    ok(T+'See all opens the category with all its cards',st.pressed===first.cat&&st.cards===first.n&&st.see===0,{st,first});
    await pg.evaluate(()=>Studio.nav.back()); await pg.waitForTimeout(700);
    const back=await pg.evaluate(()=>({pressed:(document.querySelector('.tp-chip[aria-pressed="true"]')||{}).dataset?.id,y:document.scrollingElement.scrollTop}));
    ok(T+'Back returns to All at the same place',back.pressed==='all'&&Math.abs(back.y-y0)<60,{back,y0});
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ntpl-peek: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
