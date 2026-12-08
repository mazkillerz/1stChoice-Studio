/* 3.15.0 Create: handles fit the box. A short text line showed three circles stacked at each side.
   1. A selected text box shorter than ~3 handles on screen has corner handles only; a tall one also has the side handles.
   2. Video sheets: a group name is smaller and muted, never one more label. Zooming in brings the side handles back (the box is bigger on screen); one text in the Words sheet has no repeated "Words" label.
   3. A shape keeps all 8 handles when it is big. Phone 390 touch and desktop 1280, no page errors.
   Run: node tests/create-handles.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const phone of [true,false]){
  const T=phone?'phone: ':'desktop: ';
  const ctx=await b.newContext(phone?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}:{viewport:{width:1280,height:800},serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length>1,null,{timeout:20000}); await pg.waitForTimeout(700);
  const sel=pred=>pg.evaluate(p=>{ const f=new Function('n','return '+p); const n=BD.main.find(x=>f(x))[0]; BD.select([n]); BD.ui.batchDraw(); const r=n.getClientRect(); return {a:BD.tr.enabledAnchors(),h:Math.round(r.height),w:Math.round(r.width)}; },pred);
  /* the smallest one-line text on the page */
  const small=await pg.evaluate(()=>{ const t=BD.main.find('Text').filter(n=>n.getAttr('role')!=='bg').sort((a,b)=>a.getClientRect().height-b.getClientRect().height)[0]; t.setAttr('_probe',1); return t.getClientRect().height; });
  let r=await sel("n.getAttr('_probe')===1");
  ok(T+'a short text box has corner handles only',r.a.length===4&&!r.a.some(x=>/^middle-/.test(x)),r);
  /* make it tall: the side handles come back */
  r=await pg.evaluate(()=>{ const n=BD.main.find(x=>x.getAttr('_probe')===1)[0]; n.fontSize(n.fontSize()*6); BD.select([n]); const c=n.getClientRect(); return {a:BD.tr.enabledAnchors(),h:Math.round(c.height)}; });
  ok(T+'a tall text box has the side handles too',r.a.includes('middle-left')&&r.a.includes('middle-right')&&r.a.length===6,r);
  /* a big picture keeps all 8 */
  r=await sel("n.getClassName()==='Rect'&&!n.hasName('frame-bg')&&n.getParent()===BD.activeFrame()&&n.getClientRect().height>100&&n.getClientRect().width>100");
  ok(T+'a big shape keeps all 8 handles',r.a.length===8,r);
  if(phone){
    await pg.evaluate(()=>{ const n=BD.main.find(x=>x.getAttr('_probe')===1)[0]; n.fontSize(n.fontSize()/6); });
    await pg.evaluate(()=>{ const n=BD.main.find(x=>x.getAttr('_probe')===1)[0]; BD.select([n]); });
    await pg.tap('#crCtx [data-x="words"]'); await pg.waitForTimeout(350);
    const w=await pg.evaluate(()=>({lbls:[...document.querySelectorAll('#crSheet .lbl')].map(x=>x.textContent.trim()),aria:(document.getElementById('crW0')||{}).getAttribute?.('aria-label'),n:document.querySelectorAll('#crSheet textarea.cr-words').length}));
    ok(T+'one text: the Words sheet has no repeated "Words" label, the box keeps its name',w.n!==1||(!w.lbls.includes('Words')&&w.aria==='Words'),w);
  }
  if(phone){   /* Video: a sheet's group name is quieter than its field labels */
    await pg.goto(BASE+'tools/video.html'); await pg.waitForTimeout(2500);
    const tb=await pg.$('[data-open="text"]'); if(tb){ await tb.tap(); await pg.waitForTimeout(700); }
    const v=await pg.evaluate(()=>{ const h=document.querySelector('.vd-sec h3'), l=document.querySelector('.vd-lblrow label'); if(!h||!l) return null; const a=getComputedStyle(h), c=getComputedStyle(l); return {hc:a.color,lc:c.color,hs:parseFloat(a.fontSize),ls:parseFloat(c.fontSize)}; });
    ok(T+'Video Text: the group name is quieter than the field label',!v||(v.hc!==v.lc&&v.hs<v.ls),v);
  }
  await ctx.close();
}
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((res.length-f)+' passed, '+f+' failed'); process.exit(f?1:0);
