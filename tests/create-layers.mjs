/* 3.12.0 Create: the Layers sheet renames and reorders.
   1. The one chosen layer shows its name in a box (>= 44px, dir=auto) with Move forward / Move backward (>= 44px; the top one can't go forward,
      the bottom one can't go back); other rows show the name as text. Several chosen: no box.
   2. Typing a name and pressing Enter keeps it (the layer's label, shown in the list, kept after a reload); an empty name goes back to the automatic one;
      tapping into the box doesn't change which layer is chosen. Arabic names read right to left.
   3. Move forward / backward changes the order on the page (and in the list), the layer stays chosen; one undo puts it back.
   4. Phone light + dark at 390, 360; no page errors.
   Run: node tests/create-layers.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const [scheme,w] of [['light',390],['dark',390],['light',360]]){
  const T=scheme+' '+w+': ';
  const ctx=await b.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:15000}); await pg.waitForTimeout(800);
  await pg.evaluate(()=>{ const f=BD.util.frames()[0]; window.T=['One','Two','Three'].map((s,i)=>{ const t=BD.make.text(s,{fontSize:120,x:200,y:300+i*300}); f.add(t); return t.id(); }); BD.changed(); BD.select([f.findOne('#'+T[1])]); });
  await pg.waitForTimeout(500);
  const order=()=>pg.evaluate(()=>BD.util.frames()[0].getChildren(n=>!n.hasName('frame-bg')&&T.includes(n.id())).map(n=>n.text()));
  const rows=()=>pg.$$eval('#crLy .cr-ly',l=>l.map(r=>({id:r.dataset.id,on:r.getAttribute('aria-selected'),inp:!!r.querySelector('#lyName'),name:(r.querySelector('#lyName')||{}).value||(r.querySelector('.nm')||{}).textContent,up:(r.querySelector('[data-mv="up"]')||{}).disabled,dn:(r.querySelector('[data-mv="down"]')||{}).disabled})));
  await pg.evaluate(()=>window.CRUI.openLayers()); await pg.waitForSelector('#crLy .cr-ly'); await pg.waitForTimeout(300);
  let R=await rows();
  const me=R.find(r=>r.on==='true');
  ok(T+'the chosen layer has a name box and Move buttons; the others show text',!!me&&me.inp&&me.name==='Two'&&me.up===false&&me.dn===false&&R.filter(r=>r.inp).length===1,R);
  const box=await pg.evaluate(()=>{ const i=document.getElementById('lyName'), r=i.getBoundingClientRect(), bs=[...i.closest('.cr-ly').querySelectorAll('[data-mv]')].map(x=>x.getBoundingClientRect().height); return {h:r.height,dir:i.dir,bs}; });
  ok(T+'name box and Move buttons >= 44px, dir=auto',box.h>=44&&box.dir==='auto'&&box.bs.every(h=>h>=44),box);
  await pg.tap('#lyName'); await pg.waitForTimeout(150);
  ok(T+'tapping into the box keeps the same layer chosen',await pg.evaluate(()=>BD.S.sel.length===1&&BD.S.sel[0].id()===T[1]));
  await pg.fill('#lyName','Price line'); await pg.press('#lyName','Enter'); await pg.waitForTimeout(400);
  ok(T+'Enter keeps the name (label on the layer)',await pg.evaluate(()=>BD.util.frames()[0].findOne('#'+T[1]).getAttr('label'))==='Price line');
  await pg.fill('#lyName','روّق'); await pg.press('#lyName','Enter'); await pg.waitForTimeout(300);
  ok(T+'an Arabic name reads right to left',await pg.evaluate(()=>getComputedStyle(document.getElementById('lyName')).direction)==='rtl');
  await pg.fill('#lyName',''); await pg.press('#lyName','Enter'); await pg.waitForTimeout(300);
  ok(T+'an empty name goes back to the automatic one',await pg.evaluate(()=>!BD.util.frames()[0].findOne('#'+T[1]).getAttr('label'))&&(await pg.$eval('#lyName',e=>e.value))==='Two');
  /* order: list is top first: Three, Two, One */
  ok(T+'starting order (bottom to top): One, Two, Three',(await order()).join()==='One,Two,Three',await order());
  await pg.tap('#crLy [data-mv="up"]'); await pg.waitForTimeout(400);
  ok(T+'Move forward: Two goes on top, stays chosen',(await order()).join()==='One,Three,Two'&&await pg.evaluate(()=>BD.S.sel[0].id()===T[1]),await order());
  R=await rows(); ok(T+'now on top: it can\'t go further forward',R[0].inp&&R[0].up===true&&R[0].dn===false,R[0]);
  await pg.waitForTimeout(400); await pg.tap('#crLy [data-mv="down"]'); await pg.waitForTimeout(400); await pg.tap('#crLy [data-mv="down"]'); await pg.waitForTimeout(400);
  ok(T+'Move backward twice: Two at the bottom',(await order()).join()==='Two,One,Three',await order());
  R=await rows(); ok(T+'at the bottom: it can\'t go further back',R[R.length-1].inp&&R[R.length-1].dn===true,R[R.length-1]);
  if(w===390&&scheme==='light'){
    await pg.waitForTimeout(400); await pg.evaluate(()=>BD.undo()); await pg.waitForTimeout(500);
    ok('one undo takes back the last move',(await order()).join()==='One,Two,Three',await order());
    await pg.evaluate(()=>{ BD.select([BD.util.frames()[0].findOne('#'+T[0])]); window.CRUI.openLayers(); }); await pg.waitForTimeout(300);
    await pg.fill('#lyName','Big title'); await pg.press('#lyName','Enter'); await pg.waitForTimeout(1600);
    await pg.reload(); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:15000}); await pg.waitForTimeout(1200);
    ok('a name is kept after a reload',await pg.evaluate(()=>BD.util.frames()[0].find(n=>n.getAttr&&n.getAttr('label')==='Big title').length===1));
    await pg.evaluate(()=>{ const f=BD.util.frames()[0], l=f.find(n=>n.getClassName&&n.getClassName()==='Text'); BD.select(l.slice(0,2)); window.CRUI.openLayers(); }); await pg.waitForTimeout(300);
    ok('two chosen: no name box',(await rows()).every(r=>!r.inp));
  }
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncreate-layers: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
