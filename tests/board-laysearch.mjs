/* 3.7.0 Board: search layers (an idea from Penpot).
   1. The Layers list has a search field once there are 2+ layers (hidden with fewer).
   2. Typing finds layers by name, by the words of a text layer and by kind ("text", "photo", "rectangle"), at any depth, as a flat list,
      each row with the frame it sits in; several words all have to match; Arabic words match too.
   3. Tapping a result selects that layer; Enter picks the first one; nothing found says so; Escape / clearing brings the tree back.
   4. Computer 1440 and touch 390 (field >= 44px on touch); no page errors.
   Run: node tests/board-laysearch.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const [tag,vp,touch] of [['desk',{width:1440,height:900},false],['touch',{width:390,height:844},true]]){
  const T=tag+': ';
  const ctx=await b.newContext({viewport:vp,isMobile:touch,hasTouch:touch,serviceWorkers:'block'}); await ctx.route(/supabase\.co/,r=>r.abort());
  await ctx.addInitScript(()=>{ localStorage.setItem('studio:lab','"1"'); });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const tap=s=>touch?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'lab/board.html?preset=story'); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length===1); await pg.waitForTimeout(700);
  /* open the Layers pane on a phone */
  const showLayers=async()=>{ if(await pg.isVisible('#layersPane')) return; if(await pg.isVisible('#panelL')) await tap('#panelL'); await pg.waitForTimeout(300); if(!(await pg.isVisible('#layersPane'))&&await pg.isVisible('#tabLayers')){ await tap('#tabLayers'); await pg.waitForTimeout(300); } };
  await showLayers();
  ok(T+'one frame only: no search field',await pg.evaluate(()=>document.getElementById('layTop').hidden));
  await pg.evaluate(()=>{ const f=BD.util.frames()[0], A=BD.make;
    const t1=A.text('Cold brew',{fontSize:90,x:100,y:200}); f.add(t1);
    const t2=A.text('روّق',{fontSize:90,x:100,y:400}); f.add(t2);
    const r=new Konva.Rect({x:100,y:600,width:300,height:200,fill:'#ddd',name:'obj',id:'rectA'}); r.setAttr('kind','rect'); f.add(r);
    const g=new Konva.Group({x:0,y:900,name:'obj',id:'grpA'}); g.setAttr('kind','group'); f.add(g);
    const t3=A.text('Deep inside',{fontSize:60,x:100,y:0}); g.add(t3); t3.setAttr('label','Price tag');
    window.IDS={t1:t1.id(),t2:t2.id(),t3:t3.id()}; f.setAttr('label','Story one'); BD.changed(); });
  await pg.waitForTimeout(400); await pg.evaluate(()=>BD.UI.paintLayers()); await pg.waitForTimeout(200);
  const vis=await pg.evaluate(()=>{ const t=document.getElementById('layTop'); return !t.hidden&&t.getClientRects().length>0; });
  ok(T+'with layers: the search field shows',vis);
  if(touch){ const h=await pg.$eval('#layQ',e=>e.getBoundingClientRect().height); ok(T+'search field >= 44px on touch',h>=44,h); }
  const q=async v=>{ await pg.fill('#layQ',v); await pg.waitForTimeout(150); return pg.$$eval('#layers .lr',l=>l.map(r=>({id:r.dataset.id,n:r.querySelector('.lr-n').textContent,w:(r.querySelector('.lr-where')||{}).textContent||'',d:r.style.getPropertyValue('--d')}))); };
  let r=await q('cold');
  ok(T+'a text layer by its words, with its frame shown',r.length===1&&r[0].n==='Cold brew'&&r[0].w==='Story one',r);
  r=await q('price');
  ok(T+'a renamed layer inside a group (any depth), flat',r.length===1&&r[0].n==='Price tag'&&r[0].d==='0',r);
  r=await q('inside');
  ok(T+'a renamed text layer still matches its words',r.length===1&&r[0].n==='Price tag',r);
  r=await q('text');
  ok(T+'by kind: "text" finds every text layer',r.length===3,r.map(x=>x.n));
  r=await q('rectangle');
  ok(T+'by kind: "rectangle"',r.length===1&&r[0].id==='rectA',r);
  r=await q('روق');
  ok(T+'Arabic words match without the shadda',r.length===1&&r[0].id===await pg.evaluate(()=>IDS.t2),r);
  r=await q('text cold');
  ok(T+'every word has to match',r.length===1&&r[0].n==='Cold brew',r);
  await q('zzz');
  ok(T+'nothing found says so',/No layers match “zzz”/.test(await pg.textContent('#layers')));
  await q('price'); await tap('#layers .lr .lr-n');  await pg.waitForTimeout(250);
  ok(T+'tapping a result selects that layer',await pg.evaluate(()=>BD.S.sel.length===1&&BD.S.sel[0].id()===IDS.t3));
  await pg.evaluate(()=>BD.select([])); await showLayers(); await q('cold'); await pg.press('#layQ','Enter'); await pg.waitForTimeout(250);
  ok(T+'Enter picks the first result',await pg.evaluate(()=>BD.S.sel.length===1&&BD.S.sel[0].id()===IDS.t1));
  await showLayers(); await pg.focus('#layQ'); await pg.press('#layQ','Escape'); await pg.waitForTimeout(200);
  const back=await pg.evaluate(()=>({v:document.getElementById('layQ').value,frame:!!document.querySelector('#layers .lr.lr-frame'),where:document.querySelectorAll('#layers .lr-where').length}));
  ok(T+'Escape clears the search and the tree comes back',back.v===''&&back.frame&&back.where===0,back);
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nboard-laysearch: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
