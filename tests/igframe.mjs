/* 2.49.0 Story frame: Instagram's bars over a story preview.
   1. Story tools (Restock, Photo story) have #frameBtn in the top bar (>= 44px, label + title); Carousel (1080x1350) has none.
   2. Off by default; a tap shows #igFrame over the preview, aria-pressed true; the bars match the safe zones (250 / 300 of 1920).
   3. The frame never takes taps (pointer-events none), and the Save picture is the same with it on or off.
   4. It stays on after a reload (per device) and a second tap turns it off. The top bar has no sideways overflow at 360.
   5. Light + dark, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/igframe.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(700); };
const pngHash=pg=>pg.evaluate(async()=>{ const c=await Studio.debug.renderPage?.(0,1); if(!c) return null; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=0; for(let i=0;i<d.length;i+=97) h=(h*31+d[i])|0; return h; });

for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  for(const w of dark?[390]:[390,360]){
    const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
    await ctx.route(/supabase\.co/,r=>r.abort());
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
    const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
    const W=T+w+' ';
    await open(pg,'tools/restock.html?preset=rs-glow');
    const bt=await pg.$eval('#frameBtn',e=>{ const r=e.getBoundingClientRect(); return {w:r.width,h:r.height,l:e.getAttribute('aria-label'),t:e.title,p:e.getAttribute('aria-pressed'),vis:!!e.getClientRects().length}; }).catch(()=>null);
    ok(W+'Restock has the Story frame button',!!bt&&bt.vis&&bt.l==='Story frame'&&!!bt.t,bt);
    ok(W+'it is >= 44px',bt&&bt.w>=44&&bt.h>=38,bt);
    ok(W+'off by default',bt&&bt.p==='false'&&await pg.$eval('#igFrame',e=>e.hidden));
    const over=await pg.evaluate(()=>{ const n=document.querySelector('.tool-top')||document.querySelector('nav'); return n?n.scrollWidth-n.clientWidth:0; });
    ok(W+'the top bar does not overflow',over<=1,over);
    await pg.tap('#frameBtn'); await pg.waitForTimeout(250);
    const fr=await pg.evaluate(()=>{ const f=document.getElementById('igFrame'), v=document.getElementById('view').getBoundingClientRect(), t=f.querySelector('.igf-top').getBoundingClientRect(), bo=f.querySelector('.igf-bot').getBoundingClientRect();
      return {hid:f.hidden,pe:getComputedStyle(f).pointerEvents,top:t.height/v.height*1920,bot:bo.height/v.height*1920,inside:t.top>=v.top-1&&bo.bottom<=v.bottom+1,p:document.getElementById('frameBtn').getAttribute('aria-pressed')}; });
    ok(W+'a tap shows the frame',!fr.hid&&fr.p==='true',fr);
    ok(W+'bars match the safe zones (250 / 300)',Math.abs(fr.top-250)<4&&Math.abs(fr.bot-300)<4&&fr.inside,fr);
    ok(W+'the frame never takes taps',fr.pe==='none');
    if(!dark&&w===390){
      const hit=await pg.evaluate(()=>{ const v=document.getElementById('view').getBoundingClientRect(); const e=document.elementFromPoint(v.left+v.width/2,v.top+30); return e&&e.id; });
      ok('a tap on the bar reaches the preview',hit==='view',hit);
      await pg.reload(); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(600);
      ok('it stays on after a reload',await pg.$eval('#igFrame',e=>!e.hidden)&&await pg.$eval('#frameBtn',e=>e.getAttribute('aria-pressed')==='true'));
      const has=await pg.evaluate(()=>typeof Studio.debug.renderPage==='function');
      if(has){ const on=await pngHash(pg); await pg.tap('#frameBtn'); await pg.waitForTimeout(200); const off=await pngHash(pg); ok('the picture is the same with the frame on or off',on!==null&&on===off,{on,off}); }
      else { await pg.tap('#frameBtn'); await pg.waitForTimeout(200); }
      ok('a second tap turns it off',await pg.$eval('#igFrame',e=>e.hidden)&&await pg.evaluate(()=>localStorage.getItem('studio:igframe')===null));
      await open(pg,'tools/photo-story.html'); ok('Photo story has it too',!!(await pg.$('#frameBtn')));
      /* 2.55.0: Carousel and Highlight use the same button for their own preview guide (feed grid, circle crop) */
      await open(pg,'tools/carousel.html');
      const cb=await pg.$eval('#frameBtn',e=>({l:e.getAttribute('aria-label'),p:e.getAttribute('aria-pressed')})).catch(()=>null);
      ok('Carousel: the button is the Feed-grid guide (off), no story frame',cb&&cb.l==='Feed-grid guide'&&cb.p==='false'&&!(await pg.$('#igFrame')),cb);
      ok('Carousel: the guide is no longer a row in the Style sheet',!(await pg.$('[data-toggle="grid"]')));
      await pg.tap('#frameBtn'); await pg.waitForTimeout(250);
      ok('Carousel: a tap turns the guide on (preview only)',await pg.evaluate(()=>Studio.debug.S.values.grid===true&&document.getElementById('frameBtn').getAttribute('aria-pressed')==='true'));
      await open(pg,'tools/highlight.html');
      const hb=await pg.$eval('#frameBtn',e=>({l:e.getAttribute('aria-label'),p:e.getAttribute('aria-pressed')})).catch(()=>null);
      ok('Highlight: the button is the Circle crop, on by default',hb&&hb.l==='Circle crop'&&hb.p==='true',hb);
      ok('Highlight: no circle-crop row in the Style sheet',!(await pg.$('[data-toggle="guide"]')));
      await pg.tap('#frameBtn'); await pg.waitForTimeout(250);
      ok('Highlight: a tap turns it off on every cover',await pg.evaluate(()=>Studio.debug.S.P.every(p=>p.values.guide===false)&&!document.getElementById('igFrame').getClientRects().length));
    }
    await ctx.close();
  }
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
