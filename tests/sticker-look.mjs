/* Studio 3.26.0: the sticker look. A picture layer (a team cut-out, a brand can, a picture logo) takes an Outline (any colour, a width)
   and a Soft shadow in the layer bar's Colour tab, kept in the design (the layer's stroke / sw, like a shape's outline, and
   layers[id].shadow like text).
   Checks: the Colour tab rows (Outline with None, Outline width, Soft shadow, Opacity; no Corners) and their sizes; the first colour
   gives a width from the picture's size; the outline is drawn around the picture's shape in the preview and in the 2160×3840 PNG
   (about 4× the pixels, the same place); a wider outline draws more; None + shadow off is pixel-identical to a layer that never had
   them (old designs); the shadow darkens under the picture; a see-through layer never shows the outline through the picture; the
   selection box grows with the outline; Undo; Copy style → Paste style carries it to another cut-out; the tinted logo keeps its
   Colour row and gains the outline; shapes keep Corners and get no Soft shadow row; text layers show none of it.
   Phone 390×844 touch (light + dark) and desktop 1280×800. Server on :8080 (or BASE=...). Exit code 1 on any FAIL. */
import { chromium } from 'playwright';
import fs from 'fs';
import { chooseTeam } from './_saveflow-helpers.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const SAMPLE=new URL('../brands/1stchoice/samples/pair.jpg',import.meta.url).pathname;
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const t0=Date.now(), b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n')[0]); process.exit(1); });
const newCtx=(vp,theme)=>b.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:1,isMobile:!!vp.touch,hasTouch:!!vp.touch,serviceWorkers:'block',colorScheme:theme,acceptDownloads:true});
const fakeRoutes=async ctx=>{ await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake})); };
const MAG='#FF00FF';
/* magenta pixels (the outline colour; the photo and the can have none) in a canvas: count + bounding box, in that canvas's pixels */
const MAGC=`(cv)=>{ const w=cv.width,h=cv.height,d=cv.getContext('2d').getImageData(0,0,w,h).data; let n=0,x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=(y*w+x)*4; if(d[i]>200&&d[i+1]<70&&d[i+2]>200){ n++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } }
  return {n,x0,y0,x1,y1}; }`;

for(const vp of [{name:'phone',width:390,height:844,touch:true},{name:'desktop',width:1280,height:800}]){
  for(const theme of vp.touch?['light','dark']:['light']){
    const N=vp.name+(theme==='dark'?' dark':'')+': ', main=vp.touch&&theme==='light';
    const ctx=await newCtx(vp,theme); await fakeRoutes(ctx);
    const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
    pg.on('console',m=>{ if(m.type()==='error'&&!/favicon|net::|Failed to load resource|navigator\.vibrate/i.test(m.text())) errs.push(N+'console: '+m.text()); });
    const dls=[]; pg.on('download',d=>dls.push(d));
    const tap=s=>vp.touch?pg.tap(s):pg.click(s);
    const sel=()=>pg.evaluate(()=>Studio.debug.S.sel);
    const X=id=>pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); return x&&{stroke:x.stroke||null,sw:x.sw||0,w:x.w,shadow:!!(Studio.debug.S.layers[id]||{}).shadow}; },id);
    const rbox=id=>pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id&&!x.empty&&!x.hidden); return r&&{x:r.x,y:r.y,w:r.w,h:r.h}; },id);
    const hash=()=>pg.evaluate(()=>document.getElementById('view').toDataURL());
    const mag=()=>pg.evaluate(`(${MAGC})(document.getElementById('view'))`);
    const settle=()=>pg.waitForTimeout(250);
    const part=async p=>{ const t=pg.locator(`#sh-insp .itab[data-part="${p}"]`); if(!(await t.isVisible())) return false; if((await t.getAttribute('aria-pressed'))!=='true'){ await t.click({force:true}).catch(()=>{}); await pg.waitForTimeout(300); } return true; };
    const closeSheet=async()=>{ if(await pg.evaluate(()=>!!document.querySelector('.sheet.open'))){ await pg.evaluate(()=>document.querySelector('.sheet.open .done')?.click()); await pg.waitForTimeout(300); } };
    const tapBox=async id=>{ await closeSheet(); await pg.locator('#view').scrollIntoViewIfNeeded(); await pg.waitForTimeout(150);
      const r=await rbox(id), vr=await pg.locator('#view').boundingBox(), k=vr.width/1080; const x=vr.x+(r.x+r.w/2)*k, y=vr.y+(r.y+r.h/2)*k;
      if(vp.touch) await pg.touchscreen.tap(x,y); else await pg.mouse.click(x,y); await pg.waitForTimeout(450); };
    const rows=()=>pg.evaluate(()=>{ const v=id=>{ const e=document.getElementById(id); if(!e) return null; const r=e.getBoundingClientRect(); return {vis:e.checkVisibility()&&r.height>0,h:Math.round(r.height),w:Math.round(r.width)}; };
      const sw=[...document.querySelectorAll('#inspStroke .sw-btn')].filter(e=>e.checkVisibility()).map(e=>{ const r=e.getBoundingClientRect(); return Math.round(Math.min(r.width,r.height)); });
      return {stroke:v('inspStroke'),sw:v('inspSWRow'),shRow:v('inspAShRow'),r:v('inspRRow'),op:v('inspOp'),colors:document.getElementById('inspColors').innerHTML.trim().length,
        none:!!document.querySelector('#inspStroke [data-c="none"]'),swMin:sw.length?Math.min(...sw):0,lbl:(document.querySelector('#inspShape > .lbl')||{}).textContent||''}; });
    const pickHex=async hex=>{ await pg.evaluate(()=>document.querySelector('#inspStroke [data-palmore]')?.click()); await pg.waitForTimeout(150);
      await pg.locator('#inspStroke [data-chex]').fill(hex); await settle(); };
    const setRange=(id,v)=>pg.evaluate(([id,v])=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); },[id,v]);

    await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForTimeout(1500);
    await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(vp.touch?3400:700);
    await pg.setInputFiles('#slots input[type=file]',SAMPLE); await pg.waitForTimeout(1200);
    /* add a can from the Asset sheet, like a person does */
    if(vp.touch){ await tap('#bar [data-open="layers"]'); await pg.waitForTimeout(500); }
    await pg.locator('#addAsset').scrollIntoViewIfNeeded(); await tap('#addAsset'); await pg.waitForTimeout(500);
    await pg.locator('[data-asset="can-classic"]').scrollIntoViewIfNeeded(); await tap('[data-asset="can-classic"]');
    await pg.waitForFunction(()=>{ const s=Studio.debug.S.sel; return s&&Studio.debug.reg().some(r=>r.id===s&&!r.empty); },null,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(400);
    const id=await sel(); ok(N+'the can is the selected layer',!!id&&/^asset/.test(id),id);
    await pg.evaluate(id=>{ const l=Studio.debug.S.layers[id]; l.dx=0; l.dy=-260; Studio.debug.render(); },id);   // above the headline
    await part('color'); await settle();

    /* 1. the rows */
    const r0=await rows();
    ok(N+'Colour tab of a cut-out: Outline (with None), Outline width, Soft shadow and Opacity; no Corners, no colour row',r0.stroke&&r0.stroke.vis&&r0.none&&r0.sw&&r0.sw.vis&&r0.shRow&&r0.shRow.vis&&r0.op&&r0.op.vis&&!(r0.r&&r0.r.vis)&&r0.colors===0&&r0.lbl.trim()==='Outline',r0);
    ok(N+'Soft shadow row is a full tap target (≥ 44px tall) and the swatches ≥ 40px',r0.shRow&&r0.shRow.h>=44&&r0.swMin>=40,{sh:r0.shRow&&r0.shRow.h,sw:r0.swMin});
    ok(N+'no sideways page scroll with the Colour tab open',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const ch=await pg.evaluate(()=>{ const c=document.getElementById('inspAShadow'); return {checked:c.checked,label:c.closest('label').textContent.trim()}; });
    ok(N+'Soft shadow is off at first and says "Soft shadow"',!ch.checked&&ch.label==='Soft shadow',ch);
    if(theme==='dark'){ const cc=await pg.evaluate(()=>{ const l=document.getElementById('inspAShRow'), c=getComputedStyle(l).color, bg=getComputedStyle(document.getElementById('sh-insp')).backgroundColor; return {c,bg}; });
      const lum=s=>{ const m=(s.match(/[\d.]+/g)||[0,0,0]).slice(0,3).map(v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }); return .2126*m[0]+.7152*m[1]+.0722*m[2]; };
      const ratio=(Math.max(lum(cc.c),lum(cc.bg))+.05)/(Math.min(lum(cc.c),lum(cc.bg))+.05); ok(N+'Soft shadow label is readable in dark (≥ 4.5:1)',ratio>=4.5,{...cc,ratio:+ratio.toFixed(2)}); }

    /* 2. an outline */
    const box0=await rbox(id), h0=await hash(), m0=await mag();
    const tb=Date.now(); await pickHex(MAG); const took=Date.now()-tb;
    const x1=await X(id), m1=await mag(), box1=await rbox(id);
    const want=Math.max(6,Math.min(40,Math.round(Math.max(x1.w,x1.w*box0.h/box0.w)*.02)));
    ok(N+'a colour gives the cut-out an outline with a width from its size',x1.stroke&&x1.stroke.toUpperCase()===MAG&&x1.sw===want,{x1,want});
    ok(N+'the outline is drawn in the preview (magenta pixels appear)',m0.n===0&&m1.n>3000,{before:m0.n,after:m1.n,ms:took});
    ok(N+'the outline hugs the picture: inside the layer box, touching its edges',m1.n&&m1.x0>=Math.floor(box1.x)-1&&m1.x1<=Math.ceil(box1.x+box1.w)+1&&m1.y0>=Math.floor(box1.y)-1&&m1.y1<=Math.ceil(box1.y+box1.h)+1&&m1.y0-box1.y<box1.h*.2,{m1,box1});
    ok(N+'the selection box grows by the outline on each side, centre unchanged',Math.abs(box1.w-(box0.w+2*x1.sw))<1.5&&Math.abs(box1.h-(box0.h+2*x1.sw))<1.5&&Math.abs((box1.x+box1.w/2)-(box0.x+box0.w/2))<1,{box0,box1,sw:x1.sw});
    const ws=await pg.evaluate(()=>+document.getElementById('inspSW').value); ok(N+'the width slider shows the width',ws===x1.sw,{ws,sw:x1.sw});
    await setRange('inspSW',34); await settle(); const m2=await mag(), x2=await X(id);
    ok(N+'a wider outline draws more of it',x2.sw===34&&m2.n>m1.n*1.6,{n1:m1.n,n2:m2.n,sw:x2.sw});
    await setRange('inspSW',x1.sw); await settle();

    /* 3. the shadow */
    const cx=Math.round((m1.x0+m1.x1)/2), band={x:cx-60,y:m1.y1+6,w:120,h:40};
    const under=()=>pg.evaluate(b=>{ const d=document.getElementById('view').getContext('2d').getImageData(b.x,b.y,b.w,b.h).data; let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11; return s/(d.length/4); },band);
    const u0=await under(); await tap('#inspAShadow'); await settle(); const u1=await under(), x3=await X(id);
    ok(N+'Soft shadow is kept on the layer and darkens just under the picture',x3.shadow&&u1<u0-3,{u0:+u0.toFixed(1),u1:+u1.toFixed(1)});
    const sc=await pg.evaluate(()=>document.getElementById('inspAShadow').checked); ok(N+'the box shows it ticked',sc);

    if(main){
      /* 4. Undo / Redo */
      await pg.waitForTimeout(700); const hOn=await hash();
      await pg.evaluate(()=>document.getElementById('undo').click()); await pg.waitForTimeout(500); const xu=await X(id);
      await pg.evaluate(()=>document.getElementById('redo').click()); await pg.waitForTimeout(500); const xr=await X(id);
      ok(N+'Undo takes the shadow back off, Redo puts it on',!xu.shadow&&xr.shadow&&hOn===await hash(),{xu,xr});

      /* 5. see-through: the outline never shows through the picture */
      const inner=await pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id); return {x:Math.round(r.x+r.w/2),y:Math.round(r.y+r.h*.55)}; },id);
      const px=()=>pg.evaluate(p=>[...document.getElementById('view').getContext('2d').getImageData(p.x,p.y,1,1).data].slice(0,3),inner);
      const grab=()=>pg.evaluate(()=>Array.from(document.getElementById('view').getContext('2d').getImageData(0,0,1080,1920).data));
      await setRange('inspOp',0.5); await settle(); const pA=await px(), gA=await grab();
      await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); x._s=x.stroke; x.stroke=null; Studio.debug.render(); },id); await settle(); const pB=await px(), gB=await grab();
      await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); x.stroke=x._s; delete x._s; Studio.debug.render(); },id); await settle();
      let moved=0; for(let i=0;i<gA.length;i+=4) if(Math.abs(gA[i]-gB[i])+Math.abs(gA[i+1]-gB[i+1])+Math.abs(gA[i+2]-gB[i+2])>40) moved++;
      ok(N+'at 50% opacity the picture looks the same with or without the outline behind it, and the outline still shows around it',pA.every((v,i)=>Math.abs(v-pB[i])<=3)&&moved>3000,{with:pA,without:pB,outlinePx:moved});
      await setRange('inspOp',1); await settle();

      /* 6. the saved picture: 2160×3840, about 4× the outline pixels, in the same place */
      const mP=await mag();
      await closeSheet(); await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open',{timeout:5000}).catch(()=>{});
      if(await pg.evaluate(()=>document.getElementById('sh-save').classList.contains('open'))){ await chooseTeam(pg,'Suite'); await pg.tap('#save'); }
      for(let i=0;i<80&&!dls.length;i++) await pg.waitForTimeout(300);
      const d=dls[0]; let size='', mS=null;
      if(d){ const buf=fs.readFileSync(await d.path()); size=buf.readUInt32BE(16)+'x'+buf.readUInt32BE(20);
        mS=await pg.evaluate(async([b64,F])=>{ const im=new Image(); im.src='data:image/png;base64,'+b64; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; c.getContext('2d').drawImage(im,0,0); return eval(F)(c); },[buf.toString('base64'),MAGC]); }
      ok(N+'Save makes the full-size PNG (2160×3840)',size==='2160x3840',size);
      const ratio=mS&&mS.n/mP.n;
      ok(N+'the saved outline has about 4× the preview pixels (same shape at twice the size)',!!mS&&ratio>3.4&&ratio<4.6,{preview:mP.n,saved:mS&&mS.n,ratio:ratio&&+ratio.toFixed(2)});
      ok(N+'the saved outline sits where the preview shows it',!!mS&&Math.abs(mS.x0/2-mP.x0)<=3&&Math.abs(mS.y1/2-mP.y1)<=3&&Math.abs(mS.x1/2-mP.x1)<=3&&Math.abs(mS.y0/2-mP.y0)<=3,{mP,mS});
      /* 7. it comes back: reload the page (the story's own link reopens the same draft or the saved design) */
      await pg.reload(); await pg.waitForFunction(()=>window.Studio&&Studio.debug&&Studio.debug.S.extras.some(e=>e.type==='asset'),null,{timeout:10000}).catch(()=>{}); await pg.waitForTimeout(800);
      const back=await pg.evaluate(()=>{ const x=Studio.debug.S.extras.find(e=>e.type==='asset'); return x&&{id:x.id,stroke:x.stroke,sw:x.sw,shadow:!!(Studio.debug.S.layers[x.id]||{}).shadow}; });
      ok(N+'after a reload the cut-out still has its outline and shadow',!!back&&!!back.stroke&&back.stroke.toUpperCase()===MAG&&back.sw===x1.sw&&back.shadow,{back,url:pg.url().replace(BASE,'')});
      const rec=await pg.evaluate(()=>JSON.stringify(Studio.debug.recipe().extras||[]));
      ok(N+'the design recipe holds the look on the layer (stroke, sw)',/"stroke":"#FF00FF"/i.test(rec)&&/"sw":\d+/.test(rec),rec.slice(0,160));
    }

    /* 8. None + shadow off = exactly the old drawing (on the main run: the reopened can) */
    const tid=main?(await pg.evaluate(()=>{ const x=Studio.debug.S.extras.find(e=>e.type==='asset'); return x&&x.id; })):id;
    if(tid){
      await pg.evaluate(([id,mag])=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); x.stroke=mag; x.sw=14; S.layers[id].shadow=true; delete S.layers[id].op; Studio.debug.render(); },[tid,MAG]); await settle();
      const hLook=await hash();
      await pg.evaluate(id=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); delete x.stroke; delete x.sw; delete S.layers[id].shadow; Studio.debug.render(); },tid); await settle(); const hOld=await hash();
      await pg.evaluate(id=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); x.stroke=null; x.sw=14; Studio.debug.render(); },tid); await settle(); const hNone=await hash();
      await pg.evaluate(id=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); x.stroke='#FF00FF'; x.sw=0; S.layers[id].shadow=false; Studio.debug.render(); },tid); await settle(); const hZero=await hash();
      ok(N+'no outline key, None, width 0 and shadow off all draw exactly like a can that never had them',hOld===hNone&&hOld===hZero&&hLook!==hOld,{none:hOld===hNone,zero:hOld===hZero,changed:hLook!==hOld});
      if(main){ /* the UI way: pick None and untick */
        await pg.evaluate(([id,mag])=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); x.stroke=mag; x.sw=14; S.layers[id].shadow=true; Studio.debug.render(); },[tid,MAG]); await settle();
        await tapBox(tid); await part('color');
        await pg.evaluate(()=>document.querySelector('#inspStroke [data-c="none"]').click()); await settle();
        await tap('#inspAShadow'); await settle();
        const xs=await X(tid); ok(N+'None and unticking Soft shadow clear the look',!xs.stroke&&!xs.shadow&&(await mag()).n===0,xs);
      }
    }

    if(main){
      /* 9. Copy style → Paste style to another cut-out */
      const a=tid;
      await pg.evaluate(([id,mag])=>{ const S=Studio.debug.S, x=S.extras.find(e=>e.id===id); x.stroke=mag; x.sw=20; S.layers[id].shadow=true; S.layers[id].dx=-240; Studio.debug.render(); },[a,MAG]); await settle();
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.push({id:'asset77',type:'asset',ref:'can-passion',w:300,x:820,y:700}); S.layers.asset77={dx:0,dy:0,k:1,color:null,hidden:false}; Studio.debug.render(); });
      await pg.waitForFunction(()=>Studio.debug.reg().some(r=>r.id==='asset77'&&!r.empty),null,{timeout:8000}).catch(()=>{}); await settle();
      const nOne=(await mag()).n;
      await tapBox(a); await part('more'); await tap('#inspCopyStyle'); await settle();
      await tapBox('asset77'); await part('more'); await pg.waitForSelector('#inspPasteStyle:not([hidden])',{timeout:3000}).catch(()=>{}); await tap('#inspPasteStyle'); await pg.waitForTimeout(500);
      const p=await X('asset77'), nTwo=(await mag()).n;
      ok(N+'Paste style gives the other cut-out the same outline colour, width and shadow',p.stroke&&p.stroke.toUpperCase()===MAG&&p.sw===20&&p.shadow&&nTwo>nOne*1.3,{p,nOne,nTwo});

      /* 9b. two copies of one picture at different sizes, both outlined: each keeps its own outline (no rebuild every frame) */
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.push({id:'asset80',type:'asset',ref:'can-classic',w:200,x:160,y:1650,stroke:'#FF00FF',sw:10}); S.layers.asset80={dx:0,dy:0,k:1,color:null,hidden:false}; Studio.debug.render(); });
      await settle(); const nb0=await pg.evaluate(()=>{ for(let i=0;i<6;i++) Studio.debug.render(); return Studio.debug.stkBuilds(); }); const nb1=await pg.evaluate(()=>{ for(let i=0;i<6;i++) Studio.debug.render(); return Studio.debug.stkBuilds(); });
      ok(N+'two copies of one picture at different sizes keep their own outline (no rebuild on every frame)',nb0>0&&nb1===nb0,{nb0,nb1});
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras=S.extras.filter(e=>e.id!=='asset80'); delete S.layers.asset80; Studio.debug.render(); });
      /* 10. the tinted logo keeps its Colour row and gains the outline rows */
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.push({id:'asset78',type:'asset',ref:'logo',w:320,x:540,y:1500}); S.layers.asset78={dx:0,dy:0,k:1,color:null,hidden:false}; Studio.debug.render(); });
      await pg.waitForFunction(()=>Studio.debug.reg().some(r=>r.id==='asset78'&&!r.empty),null,{timeout:8000}).catch(()=>{}); await settle();
      await tapBox('asset78'); await part('color'); const rl=await rows();
      ok(N+'the tinted logo: Colour row + Outline + width + Soft shadow + Opacity',(await sel())==='asset78'&&rl.colors>0&&rl.stroke.vis&&rl.sw.vis&&rl.shRow.vis&&rl.op.vis&&!(rl.r&&rl.r.vis),rl);
      await pickHex(MAG); const lx=await X('asset78'); ok(N+'the logo takes an outline too',lx.stroke&&lx.stroke.toUpperCase()===MAG&&lx.sw>=6,lx);

      /* 11. shapes and text: unchanged */
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.push({id:'asset79',type:'asset',ref:'shape-rect',w:260,x:540,y:300,color:'#123456'}); S.layers.asset79={dx:0,dy:0,k:1,color:null,hidden:false}; Studio.debug.render(); });
      await settle();
      const okShape=await pg.evaluate(()=>Studio.debug.reg().some(r=>r.id==='asset79'&&!r.empty));
      if(okShape){ await tapBox('asset79'); await part('color'); const rs=await rows();
        ok(N+'a shape keeps Fill, Outline and Corners, with no Soft shadow row',rs.colors>0&&rs.stroke.vis&&rs.sw.vis&&!(rs.shRow&&rs.shRow.vis),rs); }
      await pg.evaluate(()=>{ const S=Studio.debug.S; S.extras.forEach(e=>{ if(e.type==='asset') S.layers[e.id].hidden=true; }); Studio.debug.render(); }); await settle();   // nothing over the words
      const txt=await pg.evaluate(()=>{ const r=Studio.debug.reg().find(x=>x.kind==='text'&&!x.hidden&&!x.empty); return r&&r.id; });
      if(txt){ await tapBox(txt); await part('color'); const rt=await pg.evaluate(()=>({sel:Studio.debug.S.sel,shape:document.getElementById('inspShape').checkVisibility(),sh:document.getElementById('inspAShRow').checkVisibility()}));
        ok(N+'a text layer shows no outline or Soft shadow rows in Colour',rt.sel===txt&&!rt.shape&&!rt.sh,{...rt,txt}); }
    }
    await ctx.close();
  }
}
await b.close();
ok('no page errors',!errs.length,errs.slice(0,4));
console.log(res.join('\n'));
const fails=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-fails} passed, ${fails} failed (${((Date.now()-t0)/1000).toFixed(0)}s)`);
process.exit(fails?1:0);
