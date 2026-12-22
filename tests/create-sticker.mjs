/* 3.36.0 Create: sticker look (outline + soft shadow) on a picture with see-through parts.
   1. A picture with transparency shows a Sticker button in the edit bar; an opaque photo does not.
   2. Outline On: a ring of the chosen colour around the shape (pixels just outside its edge); width slider 2-40 grows it; colour changes it.
   3. Soft shadow On: darker just below the shape.
   4. One undo takes the outline away; the look is kept in the node (stk, stkShadow) and survives reloading the draft.
   5. The saved 2x PNG shows the outline at the same relative place; a picture with nothing set saves byte-identical, also after On then Off.
   6. Tap targets >= 44px, no sideways scroll, no page errors. Phone 390x844 touch light + dark, computer 1280x800.
   Run: node tests/create-sticker.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const RED='#e63946';
for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const phone=vp.width<500, T=scheme+' '+vp.width+': ';
  const ctx=await b.newContext({viewport:vp,isMobile:phone,hasTouch:phone,colorScheme:scheme,serviceWorkers:'block',acceptDownloads:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const tap=s=>phone?pg.tap(s):pg.click(s);
  await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:20000}); await pg.waitForTimeout(800);
  /* a blue disc (see-through corners) and an opaque square, as real picture layers */
  await pg.evaluate(async()=>{ const png=(draw,w,h)=>new Promise(r=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d')); c.toBlob(r,'image/png'); });
    const disc=await png(x=>{ x.fillStyle='#2a6fdb'; x.beginPath(); x.arc(200,200,150,0,7); x.fill(); },400,400), sq=await png(x=>{ x.fillStyle='#2a6fdb'; x.fillRect(0,0,400,400); },400,400);
    const f=BD.util.frames()[0]; const mk=async(blob,x,y,lab)=>{ const id=await BD.addPhotoFile(new File([blob],lab+'.png',{type:'image/png'})); const n=BD.make.image(id,300,300); n.setAttr('label',lab); f.add(n); n.position({x,y}); return n.id(); };
    window.DID=await mk(disc,390,700,'disc'); window.SID=await mk(sq,60,1200,'square'); BD.changed(); BD.select([f.findOne('#'+DID)]); });
  await pg.waitForTimeout(700);
  const sel=id=>pg.evaluate(id=>{ BD.select([BD.util.frames()[0].findOne('#'+id)]); },id).then(()=>pg.waitForTimeout(350));
  const node=()=>pg.evaluate(()=>{ const n=BD.util.frames()[0].findOne('#'+DID); return {stk:n.getAttr('stk')||null,sh:!!n.getAttr('stkShadow')}; });
  /* the colour at a point of the picture (node units from its top left), read from the page canvas as it is on screen */
  const px=async(dx,dy)=>{ await pg.evaluate(()=>BD.main.batchDraw()); await pg.waitForTimeout(160); return pg.evaluate(([dx,dy])=>{ const n=BD.util.frames()[0].findOne('#'+DID), p=n.getAbsoluteTransform().point({x:dx,y:dy}); const cs=[...document.querySelectorAll('.konvajs-content canvas')];
    const c=cs[0], k=c.width/c.clientWidth; const d=c.getContext('2d').getImageData(Math.round(p.x*k),Math.round(p.y*k),1,1).data; return [d[0],d[1],d[2]]; },[dx,dy]); };
  const near=(a,hex,t=40)=>{ const h=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)); return a.every((v,i)=>Math.abs(v-h[i])<=t); };
  const lum=a=>a[0]+a[1]+a[2];
  const exp=()=>pg.evaluate(async()=>{ const f=BD.util.frames()[0]; const o=await BD.exportFrame(f,{scale:2}); const buf=new Uint8Array(await o.blob.arrayBuffer()); let h=2166136261; for(let i=0;i<buf.length;i+=3) h=(h^buf[i])*16777619>>>0;
    const bm=await createImageBitmap(o.blob); window.EXP={bm}; return {hash:h+':'+buf.length,w:bm.width,h:bm.height,scale:o.scale}; });
  const ex=(dx,dy)=>pg.evaluate(([dx,dy])=>{ const bm=EXP.bm, n=BD.util.frames()[0].findOne('#'+DID), c=document.createElement('canvas'); c.width=bm.width; c.height=bm.height; const x=c.getContext('2d'); x.drawImage(bm,0,0);
    const d=x.getImageData(Math.round((n.x()+dx)*2)-1,Math.round((n.y()+dy)*2)-1,3,3).data; let r=0,g=0,bl=0; for(let i=0;i<d.length;i+=4){ r+=d[i]; g+=d[i+1]; bl+=d[i+2]; } return [r/9,g/9,bl/9].map(Math.round); },[dx,dy]);
  const openSk=async()=>{ await sel(await pg.evaluate(()=>DID)); await pg.evaluate(()=>document.querySelector('.cx[data-x="sticker"]').scrollIntoView({block:'nearest',inline:'center'})); await tap('.cx[data-x="sticker"]'); await pg.waitForSelector('#skO',{timeout:5000}); await pg.waitForTimeout(300); };
  const R=112.5, C=150;   // the disc: centre (150,150) in node units, radius 112.5
  /* 1. who gets the button */
  let btn=await pg.$('.cx[data-x="sticker"]'); ok(T+'a picture with see-through parts has a Sticker button',!!btn);
  await sel(await pg.evaluate(()=>SID)); btn=await pg.$('.cx[data-x="sticker"]'); ok(T+'an opaque photo has none',!btn);
  await sel(await pg.evaluate(()=>DID));
  /* untouched: nothing drawn outside the shape */
  const before=await px(C+R+10,C); ok(T+'nothing set: the page shows just white/dark page outside the disc',!near(before,RED,60));
  const e0=await exp(); ok(T+'saved at 2160x3840 PNG',e0.w===2160&&e0.h===3840&&e0.scale===2,e0);
  /* 2. outline */
  await openSk();
  const seg=await pg.$$eval('#skO button, #skS button',l=>l.map(x=>x.getBoundingClientRect().height)); ok(T+'switches >= 44px',seg.length===4&&seg.every(h=>h>=44),seg);
  await tap('#skO [data-v="true"]'); await pg.waitForTimeout(500);
  let a=await node(); ok(T+'Outline On sets stk (a colour and a width) and no shadow',!!a.stk&&!!a.stk.col&&a.stk.w>=2&&!a.sh,a);
  ok(T+'outline controls show: colours + width 2-40',await pg.evaluate(()=>{ const s=document.getElementById('skW'); return !!s&&s.min==='2'&&s.max==='40'&&document.querySelectorAll('#crSheet .cr-sw').length>2; }));
  await tap('#crSheet .cr-sw[data-k="o"][data-c]:nth-of-type(1)'); await pg.waitForTimeout(100);
  await pg.evaluate(c=>{ const i=document.querySelector('#crSheet input[type=color][data-k="o"]'); i.value=c; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); },RED); await pg.waitForTimeout(500);
  const w0=(await node()).stk.w; const ring=await px(C+R+Math.round(w0*.4),C);
  ok(T+'a ring of the colour just outside the shape (width '+w0+')',near(ring,RED),ring);
  await pg.evaluate(()=>{ const i=document.getElementById('skW'); i.value='12'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(450);
  const thin=await px(C+R+26,C), ringAt=[]; for(const u of [4,5,6,7,8]) ringAt.push(await px(C+R+u,C));   /* the ring is only 2 to 3 screen pixels wide here, so one point can fall on its soft edge */
  ok(T+'width 12: the ring around 6 units, nothing at 26',ringAt.some(c=>near(c,RED,60))&&!near(thin,RED,60),[ringAt,thin,await pg.evaluate(()=>BD.util.frames()[0].getAbsoluteScale().x)]);
  await pg.evaluate(()=>{ const i=document.getElementById('skW'); i.value='38'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); await pg.waitForTimeout(450);
  const wide=await px(C+R+24,C); ok(T+'width 38: the ring reaches 24 units out (26 was bare at width 12)',near(wide,RED),wide);
  /* 5. exported 2x png at the same relative place */
  const eO=await exp(); const xr=await ex(C+R+30,C), xo=await ex(C+R+60,C); ok(T+'the saved PNG shows the ring at the same place (and not beyond)',near(xr,RED)&&!near(xo,RED,60),[xr,xo,eO.w]);
  /* 3. shadow */
  await tap('#skS [data-v="true"]'); await pg.waitForTimeout(500); a=await node(); ok(T+'Soft shadow On sets stkShadow',a.sh,a);
  await tap('#skO [data-v="false"]'); await pg.waitForTimeout(500); a=await node(); ok(T+'Outline Off drops stk, keeps the shadow',!a.stk&&a.sh,a);
  const dark=await px(C,C+R+5); const base=before; const lightBelow=await px(C,C+R+5);
  const below=await px(C,C+R+4); ok(T+'Soft shadow: darker just below the shape than beside it',lum(below)<lum(await px(C+R+4,C-R*.4))-6,[below,await px(C+R+4,C-R*.4)]);
  /* 4. undo, reload */
  await tap('#skS [data-v="false"]'); await pg.waitForTimeout(500);
  await tap('#skO [data-v="true"]'); await pg.waitForTimeout(700); a=await node(); const had=!!a.stk;
  await pg.evaluate(()=>BD.undo()); await pg.waitForTimeout(700); a=await node(); ok(T+'one undo takes the outline away',had&&!a.stk,a);
  await pg.evaluate(()=>BD.redo()); await pg.waitForTimeout(700); a=await node(); ok(T+'redo brings it back',!!a.stk,a);
  if(phone&&scheme==='light'){
    await pg.evaluate(()=>{ const n=BD.util.frames()[0].findOne('#'+DID); n.setAttr('stk',{col:'#e63946',w:20}); n.setAttr('stkShadow',true); BD.prepPic(n); BD.changed(); }); await pg.waitForTimeout(1800);
    await pg.reload(); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length,null,{timeout:20000}); await pg.waitForTimeout(1500);
    const kept=await pg.evaluate(()=>{ const l=BD.util.frames()[0].find(n=>n.getAttr&&n.getAttr('stk')); return l.length?{stk:l[0].getAttr('stk'),sh:!!l[0].getAttr('stkShadow'),id:l[0].id(),draws:!!l[0].sceneFunc()}:null; });
    ok('reload of the draft keeps the look, drawn',!!kept&&kept.stk.col==='#e63946'&&kept.stk.w===20&&kept.sh&&kept.draws,kept);
    if(kept){ await pg.evaluate(id=>{ window.DID=id; },kept.id); const rr=await px(C+R+10,C); ok('and the ring is on screen after reload',near(rr,RED),rr); }
    /* duplicate carries it */
    await pg.evaluate(()=>{ BD.select([BD.util.frames()[0].findOne('#'+DID)]); BD.act.duplicate(); }); await pg.waitForTimeout(500);
    const dup=await pg.evaluate(()=>{ const l=BD.util.frames()[0].find(n=>n.getAttr&&n.getAttr('stk')); return l.length; }); ok('duplicate carries the look',dup===2,dup);
  }
  /* 5b. nothing set exports byte-identical, also after On then Off */
  await pg.evaluate(()=>{ for(const n of BD.util.frames()[0].find(n=>n.getAttr&&n.getAttr('stk')||n.getAttr&&n.getAttr('stkShadow'))){ n.setAttr('stk',undefined); n.setAttr('stkShadow',undefined); BD.prepPic(n); } });
  const eA=await exp();
  await sel(await pg.evaluate(()=>DID)); await openSk(); await tap('#skO [data-v="true"]'); await pg.waitForTimeout(400); await tap('#skS [data-v="true"]'); await pg.waitForTimeout(400);
  const eOn=await exp(); await tap('#skO [data-v="false"]'); await pg.waitForTimeout(300); await tap('#skS [data-v="false"]'); await pg.waitForTimeout(400);
  const eB=await exp(); ok(T+'a picture with nothing set saves byte-identical after On then Off',eA.hash===eB.hash&&eA.hash!==eOn.hash,[eA.hash,eOn.hash,eB.hash]);
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncreate-sticker: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
