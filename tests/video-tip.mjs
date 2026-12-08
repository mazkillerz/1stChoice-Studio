/* 2.81.0 Video timeline: a length label while trimming or moving.
   1. Dragging a photo clip's right handle shows a label over the block with its new length ("3.2 s"), centred on the block,
      and the label matches the length kept after release; the label is gone after release.
   2. The left handle shows the length too.
   3. Moving a text bar shows where it starts ("at 0:01.5").
   4. Light + dark phone (touch), no page errors.
   Run: node tests/video-tip.mjs (server on :8080, or BASE=...). Needs tests/fixtures/reels/photo.jpg. */
import { chromium } from 'playwright';
import fs from 'fs';
process.env.PLAYWRIGHT_DISABLE_FORCED_CHROMIUM_PROXIED_LOOPBACK='1';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const PHOTO=new URL('fixtures/reels/photo.jpg',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')); process.exit(1); });
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), errs=[];
let shot=0; const wait=ms=>new Promise(r=>setTimeout(r,ms));
const box=(pg,sel)=>pg.evaluate(s=>{ const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2}; },sel);
const tipNow=pg=>pg.evaluate(()=>{ const t=document.querySelector('#vtIn .vt-tip'); if(!t||t.hidden) return null; const r=t.getBoundingClientRect(); return {text:t.textContent,cx:r.left+r.width/2,bottom:r.bottom,h:r.height}; });
/* touch drag that stops before lifting the finger, so the label can be read mid-drag */
async function dragHold(cdp,pg,x1,y1,dx){ await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:y1,id:1}]});
  for(let i=1;i<=8;i++){ await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+dx*i/8,y:y1,id:1}]}); await wait(20); }
  await wait(120); const t=await tipNow(pg); if(process.env.SHOT&&!shot){ shot=1; await pg.screenshot({path:process.env.SHOT,type:'jpeg',quality:72}); }   /* SHOT=out.jpg: the What's New picture */ await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await wait(350); return t; }
for(const scheme of ['light','dark']){
  const N=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message)); const cdp=await ctx.newCDPSession(pg);
  await pg.goto(BASE+'tools/video.html'); await pg.waitForFunction(()=>window.__video&&window.__video().ready,null,{timeout:60000}); await pg.waitForTimeout(300);
  await pg.tap('#bar [data-open="add"]'); await pg.waitForSelector('#vdShB input[data-f="media"]',{state:'attached'});
  await pg.setInputFiles('#vdShB input[data-f="media"]',[PHOTO]);
  await pg.waitForFunction(()=>document.querySelectorAll('#vtClips .vt-clip').length===2,null,{timeout:60000}); await pg.waitForTimeout(500);
  if(scheme==='light'){ await pg.evaluate(()=>VD.setT(1)); await pg.tap('#bar [data-open="text"]'); await pg.tap('[data-addtxt]'); await pg.waitForSelector('#vdTx'); await pg.tap('#vdShX'); await pg.waitForTimeout(300); }
  const id=await pg.evaluate(()=>window.__video().recipe.clips[1].id);
  await pg.evaluate(id=>{ const L=VD.lay().find(x=>x.c.id===id); VD.setT((L.start+L.end)/2); },id); await pg.waitForTimeout(150);
  await pg.tap(`#vtClips .vt-clip[data-id="${id}"]`); await pg.waitForTimeout(200);
  ok(N+'no label before a drag',!(await tipNow(pg)));
  let h=await box(pg,`#vtClips .vt-clip[data-id="${id}"] .vt-h.r`);
  const t1=await dragHold(cdp,pg,h.cx,h.cy,-50);
  const blk=await box(pg,`#vtClips .vt-clip[data-id="${id}"]`), dur=await pg.evaluate(()=>window.__video().recipe.clips[1].dur);
  ok(N+'right handle: a label shows the new length in seconds',!!t1&&/^\d+\.\d s$/.test(t1.text),t1);
  ok(N+'the label matches the length kept',!!t1&&Math.abs(parseFloat(t1.text)-dur)<=.051,{t:t1&&t1.text,dur});
  ok(N+'the label sits above the block, centred on it',!!t1&&!!blk&&t1.bottom<=blk.y+4&&Math.abs(t1.cx-blk.cx)<=6,{t1,blk});
  ok(N+'the label is gone after release',!(await tipNow(pg)));
  ok(N+'the length inside the block says the same',await pg.evaluate(id=>{ const l=document.querySelector(`#vtClips .vt-clip[data-id="${id}"] .vt-lab bdi`); return !l||parseFloat(l.textContent)===Math.round(window.__video().recipe.clips[1].dur*10)/10; },id));
  h=await box(pg,`#vtClips .vt-clip[data-id="${id}"] .vt-h.l`);
  const t2=await dragHold(cdp,pg,h.cx,h.cy,30), dur2=await pg.evaluate(()=>window.__video().recipe.clips[1].dur);
  ok(N+'left handle: the label shows the length too',!!t2&&Math.abs(parseFloat(t2.text)-dur2)<=.051,{t:t2&&t2.text,dur2});
  if(scheme==='light'){
    const tb=await box(pg,'#vtTexts .vt-text');
    if(tb){ await pg.evaluate(()=>{ const t=window.__video().recipe.texts[0]; VD.setT((t.start+t.end)/2); }); await pg.waitForTimeout(150);
      if(!(await pg.$('#vtTexts .vt-text.sel'))){ await pg.tap('#vtTexts .vt-text'); await pg.waitForTimeout(250); }
      const tbx=await box(pg,'#vtTexts .vt-text.sel'); const t3=tbx?await dragHold(cdp,pg,tbx.cx,tbx.cy,40):null;
      ok('moving a text bar shows where it starts',!!t3&&/^at \d+:\d\d\.\d$/.test(t3.text),{t3,tbx});
    } else ok('a text bar was added',false);
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nvideo-tip: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
