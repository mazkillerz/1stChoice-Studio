/* 2.74.0 Create: Story frame (Instagram's bars over a story page; backlog #82).
   1. Page sheet on a story page has "Show Instagram’s story frame"; a post page has none.
   2. On: the overlay draws the frame (bars, reply pill) over the story page and the switch is kept per device (studio:igframe,
      shared with the tool pages); off removes it. The design menu has "Story frame" too.
   3. Never saved: the exported page (2×) is byte-identical with the frame on and off.
   4. Light + dark at 390, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/create-igframe.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const ready=async pg=>{ await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length>0,null,{timeout:25000}); await pg.waitForTimeout(900); };
const openPage=async pg=>{ await pg.evaluate(()=>BD.select([])); await pg.waitForTimeout(150); await pg.tap('#crCtx [data-x="page"]'); await pg.waitForTimeout(400); };
const overlay=pg=>pg.evaluate(()=>{ const t=BD.stage.find('Text').filter(n=>n.text()==='Send message'); return t.length; });
const hash=pg=>pg.evaluate(async()=>{ const r=await BD.exportFrame(BD.util.frames()[0],{scale:2,type:'image/png'}); const a=new Uint8Array(await r.blob.arrayBuffer()); let h=0; for(let i=0;i<a.length;i+=7) h=(h*31+a[i])>>>0; return a.length+':'+h; });
for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light',deviceScaleFactor:1});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold-post'); await ready(pg); await openPage(pg);
  ok(T+'post page: no story frame switch',!(await pg.$('#pIg')));
  await pg.goto(BASE+'tools/create.html?new=1&tpl=ice-cold&o='+Math.random()); await ready(pg);
  const off1=await hash(pg);
  ok(T+'off by default: no frame drawn',(await overlay(pg))===0);
  await openPage(pg);
  ok(T+'story page: the switch is there, off',await pg.$eval('#pIg',e=>!e.checked).catch(()=>false));
  await pg.tap('#pIg'); await pg.waitForTimeout(300);
  ok(T+'on: the frame is drawn over the page',(await overlay(pg))===1);
  ok(T+'kept per device (studio:igframe)',await pg.evaluate(()=>localStorage.getItem('studio:igframe')==='1'));
  const on=await hash(pg);
  ok(T+'never saved: the 2× page is the same with the frame on',on===off1,{on,off1});
  await pg.reload(); await ready(pg);
  ok(T+'after a reload it is still on',(await overlay(pg))===1);
  await pg.tap('#crMenu'); await pg.waitForTimeout(350);
  const item=await pg.evaluate(()=>[...document.querySelectorAll('[role=menuitem],[role=menuitemcheckbox],.menu button')].find(x=>/Story frame/.test(x.textContent)));
  ok(T+'the design menu has Story frame',!!item);
  await pg.evaluate(()=>[...document.querySelectorAll('[role=menuitem],[role=menuitemcheckbox],.menu button')].find(x=>/Story frame/.test(x.textContent))?.click()); await pg.waitForTimeout(300);
  ok(T+'off from the menu: frame gone, not kept',(await overlay(pg))===0&&await pg.evaluate(()=>localStorage.getItem('studio:igframe')===null));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
