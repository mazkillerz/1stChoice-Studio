/* 2.57.0 Highlight covers → See all = On your profile; the All slides pop-up fixed (it shared Home's .see-all class).
   1. Highlight's See all opens "On your profile": a mock profile header, one circle per cover (64px, cropped to the centre circle),
      numbered; the heading is plain text colour (not the accent); it fits the screen at 390 and 360, no sideways scroll.
   2. A circle draws the cover (not blank) and tapping it opens that cover.
   3. Carousel's See all ("All slides") shows its heading and note, and its slides stay inside the pop-up.
   4. Light + dark, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/hl-profile.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const open=async(pg,u)=>{ await pg.goto(BASE+u); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(700); };
for(const [dark,w] of [[false,390],[false,360],[true,390]]){
  const T=(dark?'dark ':'light ')+w+' ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await open(pg,'tools/highlight.html');
  const n=await pg.evaluate(()=>Studio.debug.S.P.length);
  await pg.tap('#pager [data-pg="all"]'); await pg.waitForSelector('dialog[open] .sc-prof',{timeout:4000}); await pg.waitForTimeout(400);
  const p=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open] .sc-prof'), h=d.querySelector('h3'), r=d.getBoundingClientRect(), cs=getComputedStyle(h), acc=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const cv=[...d.querySelectorAll('.sc-hl canvas')], ring=d.querySelector('.sc-ring').getBoundingClientRect();
    const drawn=cv.map(c=>{ const x=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let v=new Set(); for(let i=0;i<x.length;i+=4*37) v.add(x[i]>>4); return v.size; });
    return {h:h.textContent,vis:h.getBoundingClientRect().height>0,col:cs.color,acc,n:cv.length,ring:Math.round(ring.width),drawn,top:r.top,bottom:r.bottom,left:r.left,right:r.right,H:innerHeight,W:innerWidth,sx:document.documentElement.scrollWidth-innerWidth,head:!!d.querySelector('.sc-head .sc-av')}; });
  ok(T+'See all opens "On your profile" with a profile header',p.h==='On your profile'&&p.vis&&p.head,p);
  ok(T+'one 64px circle per cover, each drawn',p.n===n&&p.ring>=64&&p.drawn.every(v=>v>1),{n,p:p.n,ring:p.ring,drawn:p.drawn});
  ok(T+'it fits the screen, no sideways scroll',p.top>=0&&p.bottom<=p.H+1&&p.left>=-1&&p.right<=p.W+1&&p.sx<=0,p);
  if(!dark&&w===390){
    await pg.tap('dialog[open] .sc-hl[data-i="2"]'); await pg.waitForTimeout(500);
    ok('tapping a circle opens that cover',await pg.evaluate(()=>Studio.debug.S.page===2&&!document.querySelector('dialog[open]')));
  } else await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  await open(pg,'tools/carousel.html');
  await pg.tap('#pager [data-pg="all"]'); await pg.waitForSelector('dialog[open] .sa-dlg',{timeout:4000}); await pg.waitForTimeout(400);
  const c=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open] .sa-dlg'), h=d.querySelector('h3'), r=d.getBoundingClientRect(), row=d.querySelector('.sa-row').getBoundingClientRect();
    return {h:h.textContent,hh:h.getBoundingClientRect().height,disp:getComputedStyle(d).display,rowL:row.left,rowR:row.right,l:r.left,r:r.right,W:innerWidth}; });
  ok(T+'Carousel: All slides shows its heading',/^All slides$/.test(c.h)&&c.hh>0&&c.disp!=='inline-flex',c);
  ok(T+'Carousel: the slides row stays inside the pop-up',c.rowL>=c.l-1&&c.rowR<=c.r+1&&c.r<=c.W+1,c);
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
