/* Studio 3.27.0: one-colour team pictures take any colour on the design. A team asset whose solid pixels are nearly all one colour
   (a partner's black or white logo, an icon) shows the Colour row (Original + the palette) in the layer bar's Colour tab, like the
   brand logo; full-colour pictures (two-colour logos, photo cut-outs) do not.
   Checks: which pictures get the row; Original is chosen at first and draws exactly as before; a colour repaints every solid pixel
   (edges stay soft) in the preview and in the 2160×3840 PNG (about 4× the pixels, same place); Undo / Redo; the sticker outline
   works on top of a colour; Paste style gives the colour to a one-colour picture but never to a full-colour one; a reload keeps it.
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
const MAG='#FF00FF', GRN='#00FF00';
const COUNT=`(cv,bx,want)=>{ const k=cv.width/1080, x0=Math.max(0,Math.floor(bx.x*k)), y0=Math.max(0,Math.floor(bx.y*k)), w=Math.min(cv.width-x0,Math.ceil(bx.w*k)), h=Math.min(cv.height-y0,Math.ceil(bx.h*k));
  const d=cv.getContext('2d').getImageData(x0,y0,w,h).data; let n=0; for(let i=0;i<d.length;i+=4){ const r=d[i],g=d[i+1],b=d[i+2];
    if(want==='mag'?(r>200&&g<70&&b>200):want==='grn'?(g>200&&r<70&&b<70):false) n++; } return n; }`;
/* the pictures: drawn on a page, uploaded to the fake team library */
const DRAW={
  cup:`x.fillStyle='#111111'; x.strokeStyle='#111111'; x.beginPath(); x.roundRect(130,230,260,250,[0,0,70,70]); x.fill(); x.lineWidth=42; x.beginPath(); x.arc(400,330,62,-Math.PI/2,Math.PI/2); x.stroke(); x.beginPath(); x.roundRect(90,500,380,34,17); x.fill();`,
  white:`x.fillStyle='#ffffff'; x.beginPath(); x.arc(300,300,220,0,7); x.fill(); x.globalCompositeOperation='destination-out'; x.beginPath(); x.arc(300,300,120,0,7); x.fill();`,
  two:`x.fillStyle='#0a7d3b'; x.beginPath(); x.roundRect(60,120,480,360,40); x.fill(); x.fillStyle='#111111'; x.beginPath(); x.arc(300,300,110,0,7); x.fill();`,
  photo:`const g=x.createLinearGradient(0,0,600,600); g.addColorStop(0,'#d9a066'); g.addColorStop(.5,'#3b5bdb'); g.addColorStop(1,'#e8590c'); x.fillStyle=g; x.beginPath(); x.ellipse(300,300,250,200,.3,0,7); x.fill();`
};

for(const vp of [{name:'phone',width:390,height:844,touch:true},{name:'desktop',width:1280,height:800}]){
  for(const theme of vp.touch?['light','dark']:['light']){
    const N=vp.name+(theme==='dark'?' dark':'')+': ', main=vp.touch&&theme==='light';
    const ctx=await newCtx(vp,theme); await fakeRoutes(ctx);
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
    const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
    pg.on('console',m=>{ if(m.type()==='error'&&!/favicon|net::|Failed to load resource|navigator\.vibrate/i.test(m.text())) errs.push(N+'console: '+m.text()); });
    const dls=[]; pg.on('download',d=>dls.push(d));
    const tap=s=>vp.touch?pg.tap(s):pg.click(s);
    const sel=()=>pg.evaluate(()=>Studio.debug.S.sel);
    const rbox=id=>pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id&&!x.empty&&!x.hidden); return r&&{x:r.x,y:r.y,w:r.w,h:r.h}; },id);
    const count=async(id,want)=>pg.evaluate(`(()=>{ const r=Studio.debug.reg().find(x=>x.id===${JSON.stringify(id)}); return (${COUNT})(document.getElementById('view'),r,${JSON.stringify(want)}); })()`);
    const hash=()=>pg.evaluate(()=>document.getElementById('view').toDataURL());
    const settle=()=>pg.waitForTimeout(250);
    const part=async p=>{ const t=pg.locator(`#sh-insp .itab[data-part="${p}"]`); if(!(await t.isVisible())) return false; if((await t.getAttribute('aria-pressed'))!=='true'){ await t.click({force:true}).catch(()=>{}); await pg.waitForTimeout(300); } return true; };
    /* a sheet opened from another returns to it on Done (layer bar → Asset → Layers), so close until none is open */
    const closeSheet=async()=>{ for(let i=0;i<5&&await pg.evaluate(()=>!!document.querySelector('.sheet.open'));i++){ await pg.evaluate(()=>document.querySelector('.sheet.open .done')?.click()); await pg.waitForTimeout(350); } };
    const tapBox=async id=>{ await closeSheet(); await pg.locator('#view').scrollIntoViewIfNeeded(); await pg.waitForTimeout(150);
      const r=await rbox(id), vr=await pg.locator('#view').boundingBox(), k=vr.width/1080; const x=vr.x+(r.x+r.w/2)*k, y=vr.y+(r.y+r.h/2)*k;
      if(vp.touch) await pg.touchscreen.tap(x,y); else await pg.mouse.click(x,y); await pg.waitForTimeout(450); };
    const colRow=()=>pg.evaluate(()=>{ const c=document.getElementById('inspColors'); const auto=c.querySelector('.sw-btn[data-c=""]'); const r=c.getBoundingClientRect();
      return {shown:c.innerHTML.trim().length>0&&r.height>0,label:(c.querySelector('.lbl')||{}).textContent||'',orig:auto?{name:auto.getAttribute('aria-label'),on:auto.getAttribute('aria-pressed')}:null}; });
    const pickCol=async hex=>{ await pg.evaluate(()=>document.querySelector('#inspColors [data-palmore]')?.click()); await pg.waitForTimeout(150); await pg.locator('#inspColors [data-chex]').fill(hex); await settle(); };

    /* the team library: four pictures */
    await pg.goto(BASE+'index.html'); await pg.waitForTimeout(900);
    const ids=await pg.evaluate(async D=>{ const out={};
      const mk=(src,s)=>new Promise(r=>{ const c=document.createElement('canvas'); c.width=s; c.height=s; const x=c.getContext('2d'); x.scale(s/600,s/600); new Function('x',src)(x); c.toBlob(r,'image/png'); });
      for(const [k,src] of Object.entries(D)){ const row=await StudioCloud.saveTeamAsset({brand:'1stchoice',name:'Test '+k,tags:[],folder:'Logos',blob:await mk(src,600),prevBlob:await mk(src,300)}); out[k]=row&&row.id; }
      return out; },DRAW);
    ok(N+'four team pictures in the library',Object.values(ids).every(Boolean),ids);

    await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForTimeout(1500);
    await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(vp.touch?3400:700);
    await pg.setInputFiles('#slots input[type=file]',SAMPLE); await pg.waitForTimeout(1200);
    const lay={}, spots={cup:[-300,-560],white:[260,-560],two:[-300,120],photo:[260,120]};
    for(const k of ['cup','white','two','photo']){
      await closeSheet(); if(vp.touch){ await tap('#bar [data-open="layers"]'); await pg.waitForTimeout(500); }
      await pg.locator('#addAsset').scrollIntoViewIfNeeded(); await tap('#addAsset'); await pg.waitForSelector(`[data-team="${ids[k]}"]`,{timeout:15000}).catch(()=>{}); await pg.waitForTimeout(300);
      const nA=await pg.evaluate(()=>Studio.debug.S.extras.filter(e=>e.type==='asset').length);
      await pg.locator(`[data-team="${ids[k]}"]`).scrollIntoViewIfNeeded(); await tap(`[data-team="${ids[k]}"]`);
      /* a team picture loads first (download → blob), so wait for the new layer, selected and drawn */
      await pg.waitForFunction(n=>{ const S=Studio.debug.S, s=S.sel; return S.extras.filter(e=>e.type==='asset').length>n&&s&&Studio.debug.reg().some(r=>r.id===s&&!r.empty); },nA,{timeout:10000}).catch(()=>{});
      lay[k]=await sel();
      await pg.evaluate(([id,s])=>{ const l=Studio.debug.S.layers[id]; l.dx=s[0]; l.dy=s[1]; l.k=.55; Studio.debug.render(); },[lay[k],spots[k]]); await settle();
    }
    ok(N+'the four pictures are on the design',Object.values(lay).every(v=>/^asset/.test(v||''))&&new Set(Object.values(lay)).size===4,lay);

    /* 1. which pictures get the Colour row */
    const rowOf={};
    for(const k of ['cup','white','two','photo']){ await tapBox(lay[k]); await part('color'); rowOf[k]=await colRow(); rowOf[k].sel=(await sel())===lay[k]; }
    ok(N+'a one-colour black logo shows Colour, with Original chosen',rowOf.cup.sel&&rowOf.cup.shown&&rowOf.cup.label==='Colour'&&rowOf.cup.orig&&rowOf.cup.orig.name==='Original'&&rowOf.cup.orig.on==='true',rowOf.cup);
    ok(N+'a one-colour white logo (with a hole) shows Colour too',rowOf.white.sel&&rowOf.white.shown,rowOf.white);
    ok(N+'a two-colour logo keeps its colours: no Colour row',rowOf.two.sel&&!rowOf.two.shown,rowOf.two);
    ok(N+'a full-colour cut-out keeps its colours: no Colour row',rowOf.photo.sel&&!rowOf.photo.shown,rowOf.photo);
    ok(N+'no sideways page scroll with the Colour tab open',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

    /* 2. a colour */
    await tapBox(lay.cup); await part('color');
    const h0=await hash(), m0=await count(lay.cup,'mag');
    await pickCol(MAG); const m1=await count(lay.cup,'mag'), c1=await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.cup);
    const area=await pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id); return Math.round(r.w*r.h); },lay.cup);
    ok(N+'a colour repaints the logo in the preview (kept on the layer)',m0===0&&m1>area*.15&&String(c1).toUpperCase()===MAG,{m0,m1,area,c1});
    const soft=await pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id), cv=document.getElementById('view'), d=cv.getContext('2d').getImageData(Math.round(r.x),Math.round(r.y),Math.round(r.w),Math.round(r.h)).data; let pure=0,mid=0;
      for(let i=0;i<d.length;i+=4){ const r0=d[i],g=d[i+1],b=d[i+2]; if(r0>200&&g<70&&b>200) pure++; else if(r0>b-30&&b>g+40&&r0>g+40) mid++; } return {pure,mid}; },lay.cup);
    ok(N+'its edges stay soft (blended pixels between the colour and the photo)',soft.mid>40,soft);
    await pg.evaluate(()=>document.querySelector('#inspColors .sw-btn[data-c=""]').click()); await settle();
    ok(N+'Original brings back exactly the old drawing',await hash()===h0&&!(await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.cup)));
    await pickCol(MAG);

    if(main){
      /* 3. Undo / Redo */
      await pg.waitForTimeout(700); const hOn=await hash();
      await pg.evaluate(()=>document.getElementById('undo').click()); await pg.waitForTimeout(500); const cu=await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.cup);
      await pg.evaluate(()=>document.getElementById('redo').click()); await pg.waitForTimeout(500); const cr=await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.cup);
      ok(N+'Undo takes the colour off, Redo puts it back',!cu&&String(cr).toUpperCase()===MAG&&hOn===await hash(),{cu,cr});

      /* 4. a colour plus the sticker outline */
      await pg.evaluate(()=>document.querySelector('#inspStroke [data-palmore]')?.click()); await pg.waitForTimeout(150);
      await pg.locator('#inspStroke [data-chex]').fill(GRN); await settle();
      const both={mag:await count(lay.cup,'mag'),grn:await count(lay.cup,'grn')};
      ok(N+'an outline goes around a recoloured logo (both colours drawn)',both.mag>area*.1&&both.grn>500,both);

      /* 5. Paste style: the colour goes to a one-colour picture, never to a full-colour one */
      await part('more'); await tap('#inspCopyStyle'); await settle();
      const hTwo=await pg.evaluate(id=>{ const r=Studio.debug.reg().find(x=>x.id===id); const c=document.createElement('canvas'); c.width=Math.round(r.w); c.height=Math.round(r.h); c.getContext('2d').drawImage(document.getElementById('view'),r.x,r.y,r.w,r.h,0,0,c.width,c.height); return c.toDataURL(); },lay.two);
      await tapBox(lay.two); await part('more'); await pg.waitForSelector('#inspPasteStyle:not([hidden])',{timeout:3000}).catch(()=>{}); await tap('#inspPasteStyle'); await pg.waitForTimeout(500);
      const two={col:await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.two),mag:await count(lay.two,'mag'),grn:await count(lay.two,'grn')};
      ok(N+'Paste style on a two-colour logo: no colour (the outline only)',!two.col&&two.mag===0&&two.grn>500,two);
      await tapBox(lay.white); await part('more'); await tap('#inspPasteStyle'); await pg.waitForTimeout(500);
      const wh={col:await pg.evaluate(id=>(Studio.debug.S.layers[id]||{}).color,lay.white),mag:await count(lay.white,'mag')};
      ok(N+'Paste style on a one-colour white logo: it takes the colour',String(wh.col).toUpperCase()===MAG&&wh.mag>500,wh);
      void hTwo;

      /* 6. the saved picture */
      await pg.evaluate(id=>{ const x=Studio.debug.S.extras.find(e=>e.id===id); x.stroke=null; Studio.debug.render(); },lay.cup); await settle();
      const mP=await count(lay.cup,'mag'), bx=await rbox(lay.cup);
      await closeSheet(); await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open',{timeout:5000}).catch(()=>{});
      if(await pg.evaluate(()=>document.getElementById('sh-save').classList.contains('open'))){ await chooseTeam(pg,'Suite'); await pg.tap('#save'); }
      for(let i=0;i<80&&!dls.length;i++) await pg.waitForTimeout(300);
      const d=dls[0]; let size='', mS=null;
      if(d){ const buf=fs.readFileSync(await d.path()); size=buf.readUInt32BE(16)+'x'+buf.readUInt32BE(20);
        mS=await pg.evaluate(async([b64,F,bx])=>{ const im=new Image(); im.src='data:image/png;base64,'+b64; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; c.getContext('2d').drawImage(im,0,0); return eval(F)(c,bx,'mag'); },[buf.toString('base64'),COUNT,bx]); }
      ok(N+'Save makes the full-size PNG (2160×3840)',size==='2160x3840',size);
      const ratio=mS&&mS/mP; ok(N+'the saved logo has the colour too, about 4× the preview pixels in the same box',!!mS&&ratio>3.4&&ratio<4.6,{preview:mP,saved:mS,ratio:ratio&&+ratio.toFixed(2)});

      /* 7. a reload keeps it */
      await pg.reload(); await pg.waitForFunction(()=>window.Studio&&Studio.debug&&Studio.debug.S.extras.filter(e=>e.type==='asset').length>=4,null,{timeout:12000}).catch(()=>{}); await pg.waitForTimeout(1200);
      const back=await pg.evaluate(()=>Studio.debug.S.extras.filter(e=>e.type==='asset').map(e=>({id:e.id,col:(Studio.debug.S.layers[e.id]||{}).color||null})));
      const cupBack=back.find(e=>e.id===lay.cup);
      ok(N+'after a reload the logo keeps its colour',!!cupBack&&String(cupBack.col).toUpperCase()===MAG,{back,url:pg.url().replace(BASE,'')});
      await pg.waitForFunction(id=>Studio.debug.reg().some(r=>r.id===id&&!r.empty),lay.cup,{timeout:10000}).catch(()=>{}); await settle();
      ok(N+'and draws it in that colour',(await count(lay.cup,'mag'))>area*.15);
    }
    await ctx.close();
  }
}
await b.close();
ok('no page errors',!errs.length,errs.slice(0,4));
console.log(res.join('\n'));
const fails=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-fails} passed, ${fails} failed (${((Date.now()-t0)/1000).toFixed(0)}s)`);
process.exit(fails?1:0);
