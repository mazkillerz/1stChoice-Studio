/* Touch up (3.21.0): the Erase / Restore brush (assets/cutout-touch.js) and its place in the Team assets add flow.
   Painting maths (apply), the view on a phone (touch strokes, undo/redo, pinch, hold to see the original, Done/Cancel),
   and the add flow end to end with the stub remover (edits replay after a Strength change, Undo all, Back, the uploaded PNG).
   Run: server on :8080 (BASE=... to change), node tests/cutout-touch.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ const r=(c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):''); res.push(r); if(process.env.LIVE) console.log(r); };
const b=await chromium.launch(), errs=[];
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8'), stub=fs.readFileSync(new URL('fixtures/cutout-pro-stub.js',import.meta.url),'utf8');

/* ---------- 1. painting maths ---------- */
{ const ctx=await b.newContext({serviceWorkers:'block'}), pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(BASE+'index.html'); await pg.addScriptTag({url:BASE+'assets/cutout-touch.js'});
  const r=await pg.evaluate(()=>{ const T=StudioCutoutTouch, W=200, H=100;
    const base=document.createElement('canvas'); base.width=W; base.height=H; const bx=base.getContext('2d'); bx.fillStyle='#e03030'; bx.fillRect(0,0,W,H);
    const src=document.createElement('canvas'); src.width=W; src.height=H; const sx=src.getContext('2d'); sx.fillStyle='#e03030'; sx.fillRect(0,0,W/2,H);   /* left half kept, right half removed */
    const px=(c,x,y)=>[...c.getContext('2d').getImageData(x,y,1,1).data];
    const e=T.apply(src,base,[{m:'e',s:20,p:[50,50]}]), rs=T.apply(src,base,[{m:'r',s:20,p:[150,50,170,50]}]), both=T.apply(src,base,[{m:'e',s:30,p:[50,50]},{m:'r',s:30,p:[50,50]}]);
    const line=T.apply(src,base,[{m:'e',s:10,p:[5,20,95,20]}]); let gaps=0; for(let x=8;x<=92;x++) if(px(line,x,20)[3]>10) gaps++;
    return {eC:px(e,50,50)[3],eEdge:px(e,59,50)[3],eFar:px(e,70,50)[3],srcUntouched:px(src,50,50)[3],rC:px(rs,160,50),rOut:px(rs,160,80)[3],both:px(both,50,50)[3],gaps,
      junk:T.valid([null,{m:'x',s:3,p:[1,1]},{m:'e',s:0,p:[1,1]},{m:'e',s:4,p:[]},{m:'r',s:4,p:[1,2]}]).length,
      off:T.apply(src,base,[{m:'e',s:40,p:[-500,-500,900,-300]}]).getContext('2d').getImageData(0,0,W,H).data.every((v,i)=>i%4!==3||v===(((i/4)%W)<W/2?255:0))}; });
  ok('apply: Erase clears the middle of the brush, keeps a soft edge, leaves the rest (and the source) alone',r.eC===0&&r.eEdge>0&&r.eEdge<255&&r.eFar===255&&r.srcUntouched===255,r);
  ok('apply: Restore brings the original back, solid, only under the brush',r.rC[3]===255&&r.rC[0]>200&&r.rC[1]<80&&r.rOut===0,r);
  ok('apply: strokes run in order (erase then restore = restored)',r.both===255,r);
  ok('apply: a fast line is stamped without gaps',r.gaps===0,r);
  ok('valid: junk strokes are dropped',r.junk===1,r);
  ok('apply: a stroke off the picture changes nothing',r.off===true,r);
  await ctx.close(); }

/* ---------- 2. the view on a phone ---------- */
const phone=()=>b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
{ const ctx=await phone(), pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(BASE+'index.html'); await pg.addScriptTag({url:BASE+'assets/cutout-touch.js'}); await pg.addStyleTag({url:BASE+'assets/cutout-touch.css'});
  await pg.evaluate(()=>{ const W=600,H=400, base=document.createElement('canvas'); base.width=W; base.height=H; const bx=base.getContext('2d'); bx.fillStyle='#2050d0'; bx.fillRect(0,0,W,H);
    const src=document.createElement('canvas'); src.width=W; src.height=H; src.getContext('2d').drawImage(base,0,0);
    const host=document.createElement('div'); host.id='ctHost'; host.style.cssText='position:fixed;inset:0;z-index:99;background:#fff'; document.body.appendChild(host);
    window.__ct={done:null,cancel:0}; window.__ctv=StudioCutoutTouch.open({host,base,src,strokes:[],ground:'checker',onDone:s=>{ window.__ct.done=s; },onCancel:()=>{ window.__ct.cancel++; }}); });
  await pg.waitForTimeout(300);
  const view=await pg.locator('.ct-view').boundingBox(), stage=await pg.locator('.ct-stage').boundingBox();
  ok('the view fills the stage, Erase is on, Undo and Redo are off',Math.abs(view.width-stage.width)<3&&await pg.getAttribute('[data-m="e"]','aria-pressed')==='true'&&await pg.isDisabled('[data-ct="undo"]')&&await pg.isDisabled('[data-ct="redo"]'),{view,stage});
  const tiny=await pg.evaluate(()=>[...document.querySelectorAll('#ctHost button, #ctHost input')].filter(e=>{ const r=e.getBoundingClientRect(); return r.width&&(r.height<44||r.width<44); }).map(e=>e.getAttribute('aria-label')||e.textContent.trim()));
  ok('every control is at least 44 px',tiny.length===0,tiny);
  /* where the picture is drawn: its middle on screen */
  const mid=await pg.evaluate(()=>{ const c=document.querySelector('.ct-view'), r=c.getBoundingClientRect(), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let x0=1e9,y0=1e9,x1=-1,y1=-1;
    for(let y=0;y<c.height;y+=2) for(let x=0;x<c.width;x+=2) if(d[(y*c.width+x)*4+3]>0){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } const s=r.width/c.width; return {x:r.left+(x0+x1)/2*s,y:r.top+(y0+y1)/2*s,w:(x1-x0)*s}; });
  const at=(x,y)=>pg.evaluate(([x,y])=>{ const c=document.querySelector('.ct-view'), r=c.getBoundingClientRect(), s=c.width/r.width; return c.getContext('2d').getImageData(Math.round((x-r.left)*s),Math.round((y-r.top)*s),1,1).data[3]; },[x,y]);
  const cdp=await ctx.newCDPSession(pg), T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
  const stroke=async(x0,y0,x1,y1)=>{ await T('touchStart',[{x:x0,y:y0}]); for(let i=1;i<=10;i++) await T('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10}]); await T('touchEnd',[]); await pg.waitForTimeout(150); };   /* taps come quickly after a fast stroke on purpose: without the canvas's touchmove preventDefault Chrome took the stroke for a fling and dropped the next tap */
  await stroke(mid.x-60,mid.y,mid.x+60,mid.y);
  ok('a finger stroke erases under it (and only there); Undo turns on',await at(mid.x,mid.y)===0&&await at(mid.x,mid.y+60)===255&&!(await pg.isDisabled('[data-ct="undo"]')));
  await pg.tap('[data-ct="undo"]'); await pg.waitForTimeout(150);
  ok('Undo brings it back; Redo turns on',await at(mid.x,mid.y)===255&&!(await pg.isDisabled('[data-ct="redo"]')));
  await pg.tap('[data-ct="redo"]'); await pg.waitForTimeout(150);
  ok('Redo erases it again',await at(mid.x,mid.y)===0);
  /* hold to see the original */
  const eye=await pg.locator('[data-ct="orig"]').boundingBox();
  await T('touchStart',[{x:eye.x+eye.width/2,y:eye.y+eye.height/2}]); await pg.waitForTimeout(150);
  const held=await at(mid.x,mid.y); await T('touchEnd',[]); await pg.waitForTimeout(150);
  ok('holding the eye shows the original; letting go shows the edit',held===255&&await at(mid.x,mid.y)===0,{held});
  /* Restore paints the original back */
  await pg.tap('[data-m="r"]'); await stroke(mid.x-20,mid.y,mid.x+20,mid.y);
  ok('Restore paints the original back',await pg.getAttribute('[data-m="r"]','aria-pressed')==='true'&&await at(mid.x,mid.y)===255);
  /* pinch: zooms, never paints */
  const n0=await pg.evaluate(()=>__ctv.strokes.length), rowBefore=await pg.evaluate(()=>{ const c=document.querySelector('.ct-view'), d=c.getContext('2d').getImageData(0,Math.round(c.height*.1),c.width,1).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) n++; return n/c.width; });
  await T('touchStart',[{x:mid.x-30,y:mid.y,id:1},{x:mid.x+30,y:mid.y,id:2}]);
  for(let i=1;i<=8;i++) await T('touchMove',[{x:mid.x-30-i*12,y:mid.y,id:1},{x:mid.x+30+i*12,y:mid.y,id:2}]);
  await T('touchEnd',[]); await pg.waitForTimeout(200);
  /* a row near the top: empty while the picture fits, covered once zoomed in (the erased band is in the middle) */
  const topRow=()=>pg.evaluate(()=>{ const c=document.querySelector('.ct-view'), d=c.getContext('2d').getImageData(0,Math.round(c.height*.1),c.width,1).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) n++; return n/c.width; });
  const before=rowBefore, zoomed=await topRow();
  ok('two fingers pinch to zoom in and paint nothing',before===0&&zoomed>.99&&await pg.evaluate(()=>__ctv.strokes.length)===n0,{before,zoomed,n0});
  await pg.tap('[data-ct="fit"]'); await pg.waitForTimeout(150);
  ok('Fit shows the whole picture again',await topRow()===0);
  await pg.tap('[data-ct="done"]');
  const done=await pg.evaluate(()=>__ct.done);
  ok('Done hands back the strokes (erase, restore) in picture pixels',Array.isArray(done)&&done.length===2&&done[0].m==='e'&&done[1].m==='r'&&done[0].p.every(v=>v>=0&&v<=600),done&&done.map(s=>[s.m,s.s,s.p.length]));
  await ctx.close(); }

/* ---------- 3. in the add flow (stub remover, fake cloud) ---------- */
{ const ctx=await phone(); await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.route(/assets\/cutout-pro\.js/,r=>r.fulfill({contentType:'application/javascript',body:stub}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e))); await pg.goto(BASE+'index.html'); await pg.waitForTimeout(900);
  const pic=await pg.evaluate(()=>{ const c=document.createElement('canvas'); c.width=600; c.height=400; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,600,400); x.fillStyle='#10a050'; x.fillRect(100,100,400,200); return c.toDataURL('image/png').split(',')[1]; });
  const f='/tmp/ct-green-block.png'; fs.writeFileSync(f,Buffer.from(pic,'base64'));
  await pg.evaluate(()=>Studio.lazy('teamassets',{css:true,global:'StudioTeamAssets'}).then(T=>T.open({mode:'manage'})));
  await pg.waitForSelector('.ta-dlg .ta-note [data-add], .ta-dlg .ta-addbtn:not([hidden])',{timeout:15000});
  await pg.setInputFiles('#taFile',[f]); await pg.waitForSelector('#taNext:not([disabled])',{timeout:15000});
  ok('the Background step has Touch up, no edits yet',await pg.isVisible('#taTouch')&&!(await pg.locator('#taTouchReset').count()));
  await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view',{timeout:8000}); await pg.waitForTimeout(300);
  ok('Touch up opens full screen over the add flow',await pg.evaluate(()=>{ const h=document.querySelector('.ta-touch-host').getBoundingClientRect(), a=document.querySelector('#taAdd').getBoundingClientRect(); return Math.abs(h.width-a.width)<2&&Math.abs(h.height-a.height)<2; }));
  /* erase a band across the green block's middle */
  const vis=await pg.evaluate(()=>{ const c=document.querySelector('.ct-view'), r=c.getBoundingClientRect(), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let x0=1e9,y0=1e9,x1=-1,y1=-1;
    for(let y=0;y<c.height;y+=2) for(let x=0;x<c.width;x+=2) if(d[(y*c.width+x)*4+3]>0){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } const s=r.width/c.width; return {x0:r.left+x0*s,y0:r.top+y0*s,x1:r.left+x1*s,y1:r.top+y1*s}; });
  const cdp=await ctx.newCDPSession(pg), T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts}), my=(vis.y0+vis.y1)/2;
  await T('touchStart',[{x:vis.x0+4,y:my}]); for(let i=1;i<=12;i++) await T('touchMove',[{x:vis.x0+4+(vis.x1-vis.x0-8)*i/12,y:my}]); await T('touchEnd',[]); await pg.waitForTimeout(150);
  await pg.tap('[data-ct="done"]'); await pg.waitForSelector('#taTouchReset',{timeout:5000});
  const prevMid=()=>pg.evaluate(()=>{ const c=document.querySelector('#taPrev'); return c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data[3]; });
  ok('Done: "1 edit" with Undo all, and the preview shows the erased band',/1 edit/.test(await pg.textContent('.ta-touchrow'))&&await prevMid()===0);
  await pg.fill('#taTol','60'); await pg.waitForTimeout(500); await pg.waitForSelector('#taNext:not([disabled])');
  ok('the edit is painted again on the new cut-out after a Strength change',await prevMid()===0&&/1 edit/.test(await pg.textContent('.ta-touchrow')));
  await pg.tap('#taTouchReset'); await pg.waitForTimeout(200);
  ok('Undo all takes the edits away',await prevMid()===255&&!(await pg.locator('#taTouchReset').count()));
  /* 3.23.0 fix: a tap (a dot) inside Touch up never reaches the add flow's Logo/Photo switch (both used data-mode) */
  await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view'); await pg.waitForTimeout(250);
  await pg.tap('.ct-view',{position:{x:30,y:30}}); await pg.waitForTimeout(200); await pg.tap('[data-ct="done"]'); await pg.waitForSelector('#taTouchReset',{timeout:5000}); await pg.waitForSelector('#taNext:not([disabled])');
  ok('a tap inside Touch up keeps Logo and Strength (it only paints a dot)',await pg.getAttribute('.ta-seg [data-mode="logo"]','aria-pressed')==='true'&&await pg.inputValue('#taTol').catch(()=>'')==='60'&&/1 edit/.test(await pg.textContent('.ta-touchrow')));
  await pg.tap('#taTouchReset'); await pg.waitForTimeout(200);
  /* Back while painting keeps the edits */
  await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view'); await pg.waitForTimeout(250);
  await T('touchStart',[{x:vis.x0+4,y:my}]); for(let i=1;i<=12;i++) await T('touchMove',[{x:vis.x0+4+(vis.x1-vis.x0-8)*i/12,y:my}]); await T('touchEnd',[]); await pg.waitForTimeout(150);
  await pg.evaluate(()=>{ const d=document.querySelector('.ta-dlg'); d.dispatchEvent(new Event('cancel',{cancelable:true})); }); await pg.waitForTimeout(200);
  ok('Back closes the brush view, keeps the add flow open and the edit',!(await pg.locator('.ta-touch-host').count())&&await pg.isVisible('#taNext')&&/1 edit/.test(await pg.textContent('.ta-touchrow')));
  /* Cancel drops a new stroke */
  await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view'); await pg.waitForTimeout(250);
  await T('touchStart',[{x:vis.x0+10,y:vis.y0+10}]); await T('touchMove',[{x:vis.x0+30,y:vis.y0+12}]); await T('touchEnd',[]); await pg.waitForTimeout(120);
  await pg.tap('[data-ct="cancel"]'); await pg.waitForTimeout(150);
  ok('Cancel drops what was painted this time',/1 edit/.test(await pg.textContent('.ta-touchrow')));
  await pg.tap('#taNext'); await pg.waitForSelector('#taAN'); await pg.fill('#taAN','Green block'); await pg.tap('#taGo');
  await pg.waitForFunction(()=>{ const db=JSON.parse(localStorage.getItem('fakecloud')||'{}'); return (db.team_assets||[]).length>0; },null,{timeout:15000});
  const up=await pg.evaluate(async()=>{ const db=JSON.parse(localStorage.getItem('fakecloud')), row=db.team_assets[0], im=new Image(); im.src=db.files[row.path]; await im.decode();
    const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); return {w:im.width,h:im.height,mid:x.getImageData(im.width>>1,im.height>>1,1,1).data[3],top:x.getImageData(im.width>>1,Math.round(im.height*.15),1,1).data[3],cutout:row.cutout}; });
  ok('the uploaded PNG carries the edit (the band is see-through, the rest solid)',up.mid===0&&up.top===255&&up.cutout===true,up);
  await ctx.close(); }

ok('no page errors',errs.length===0,errs);
await b.close();
const fails=res.filter(r=>r.startsWith('FAIL')); console.log(res.join('\n')); console.log('\n'+(res.length-fails.length)+' passed, '+fails.length+' failed'); process.exit(fails.length?1:0);
