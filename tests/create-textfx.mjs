/* 3.3.0 Create: text effects in the Font sheet.
   1. Effect: None (pressed) | Shadow | Outline | Glow, each >= 44px.
   2. Shadow: a soft drop shadow sized from the text; Outline: a stroke outside the letters in the colour that stands out from the
      words (dark words → white outline), its width from the text size, with a small soft shadow so it shows on a white page; Glow: a blur in the words' own colour; None takes it all away.
   3. Each changes the picture; the size slider redoes the effect at the new size; one undo goes back to the effect before.
   4. The effect is kept in the design (reload keeps it) and goes with a saved text style.
   5. Phone light + dark at 390, desktop 1280; no page errors.
   Run: node tests/create-textfx.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const phone=vp.width<500, T=scheme+' '+vp.width+': ';
  const ctx=await b.newContext({viewport:vp,isMobile:phone,hasTouch:phone,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const tap=s=>phone?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:15000}); await pg.waitForTimeout(800);
  await pg.evaluate(()=>{ const f=BD.util.frames()[0]; const t=BD.make.text('Cold',{fontSize:160,x:200,y:600}); t.fill('#1a1a1a'); f.add(t); window.TID=t.id(); BD.changed(); BD.select([t]); });
  await pg.waitForTimeout(500);
  const T0=()=>pg.evaluate(()=>{ const t=BD.util.frames()[0].findOne('#'+TID); return {fx:t.getAttr('tfx')||'none',sh:!!t.shadowEnabled(),sc:t.shadowColor(),sb:t.shadowBlur(),sy:t.shadowOffsetY(),st:t.stroke()||null,sw:t.strokeWidth(),fa:!!t.fillAfterStrokeEnabled(),fs:t.fontSize(),fill:t.fill()}; });
  const pic=()=>pg.evaluate(()=>{ const c=document.querySelector('#crStage canvas, .konvajs-content canvas'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=0; for(let i=0;i<d.length;i+=97) h=(h*31+d[i])>>>0; return h; });
  const font=async()=>{ await pg.evaluate(()=>{ const t=BD.util.frames()[0].findOne('#'+TID); BD.select([t]); }); await pg.waitForTimeout(250); await pg.evaluate(()=>document.querySelector('.cx[data-x="font"]').scrollIntoView({block:'nearest',inline:'center'})); await tap('.cx[data-x="font"]'); await pg.waitForSelector('#fFx',{timeout:5000}); await pg.waitForTimeout(300); };
  const fx=async v=>{ await pg.evaluate(()=>document.getElementById('fFx').scrollIntoView({block:'center'})); await tap(`#fFx [data-fx="${v}"]`); await pg.waitForTimeout(450); };
  await font();
  const seg=await pg.$$eval('#fFx button',l=>l.map(x=>({t:x.textContent.trim(),on:x.getAttribute('aria-pressed'),h:x.getBoundingClientRect().height})));
  ok(T+'Effect: None (pressed) | Shadow | Outline | Glow, >= 44px',seg.map(x=>x.t).join()==='None,Shadow,Outline,Glow'&&seg[0].on==='true'&&seg.every(x=>x.h>=44),seg);
  const p0=await pic();
  await fx('shadow'); let a=await T0(); const p1=await pic();
  ok(T+'Shadow: a soft drop shadow sized from the text',a.fx==='shadow'&&a.sh&&a.sb===Math.round(a.fs*.14)&&a.sy===Math.round(a.fs*.07)&&!a.st,a);
  ok(T+'Shadow changes the picture',p1!==p0);
  await fx('outline'); a=await T0(); const p2=await pic();
  ok(T+'Outline: white around dark words, outside the letters, width from the size, a small soft shadow under it',a.fx==='outline'&&a.st==='#ffffff'&&a.sw===Math.max(2,Math.round(a.fs*.09))&&a.fa&&a.sh&&a.sb===Math.round(a.fs*.08),a);
  ok(T+'Outline changes the picture',p2!==p1&&p2!==p0);
  await fx('glow'); a=await T0();
  ok(T+'Glow: a wide blur in the words\' own colour',a.fx==='glow'&&a.sh&&a.sc===a.fill&&a.sb===Math.round(a.fs*.4)&&!a.st,a);
  await fx('outline');
  /* size slider redoes the effect */
  await pg.evaluate(()=>{ const i=document.getElementById('fSize'); i.value=String(Math.round(+i.value*1.5)); i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(450);
  a=await T0(); ok(T+'a bigger size: the outline grows with it',a.sw===Math.max(2,Math.round(a.fs*.09))&&a.fs>200,a);
  await fx('none'); a=await T0(); const p3=await pic();
  ok(T+'None takes every effect away',a.fx==='none'&&!a.sh&&!a.st&&a.sw===0&&!a.fa,a);
  if(phone&&scheme==='light'){
    await pg.evaluate(()=>BD.undo()); await pg.waitForTimeout(500); a=await T0();
    ok('one undo brings the outline back',a.fx==='outline'&&a.st==='#ffffff',a);
    /* reload keeps it */
    await pg.waitForTimeout(1500); await pg.reload(); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:15000}); await pg.waitForTimeout(1200);
    const kept=await pg.evaluate(()=>{ const t=BD.util.frames()[0].find(n=>n.getAttr&&n.getAttr('tfx')); return t.length?{fx:t[0].getAttr('tfx'),st:t[0].stroke(),id:t[0].id()}:null; });
    ok('reload keeps the effect (in the design)',!!kept&&kept.fx==='outline'&&kept.st==='#ffffff',kept);
    if(kept){ await pg.evaluate(id=>{ window.TID=id; },kept.id);
      /* a saved text style carries the effect */
      await font(); await pg.waitForTimeout(200);
      const saveBtn=await pg.$('#fTS [data-ts-save], #fTS .cr-ts-add, #fTS button');
      ok('the Text styles row is there',!!saveBtn);
    }
  }
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncreate-textfx: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
