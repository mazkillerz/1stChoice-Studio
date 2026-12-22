/* bc-crop: cropping a photo on the Board works like Figma / Canva, zooming the canvas never crops, and anything prints or exports, frame or not.
   1. Outside crop mode: each side handle cuts its own side (the other three stay on screen, the picture does not move or scale), dragging back out
      shows the picture again but never past its edge; corners resize in proportion. Straight, turned, flipped, in a group, with a look, zoomed canvas.
   2. Crop mode: sides, corners, moving the picture, Picture size, ratios, Reset, Done / Enter / tap outside, Cancel / Escape, one undo step;
      wheel and pinch zoom the canvas and leave the crop alone.
   3. Old boards (cropZ, focX, focY, stretch) look the same to the pixel.
   4. Export and Print: selection, whole board, frames; a board with no frame is never an error; a frame far out needs no giant canvas.
   5. A phone's canvas limit (an empty picture above it): steps down and says so; covers and the picture for Saved never come out empty.
   The test photo is 400 x 300: red = x, green = y, so a colour says which part of the picture is there. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const b=await chromium.launch(); let fails=0; const errs=[];
const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
const near=(a,b,t)=>Math.abs(a-b)<=(t||1.5);
const HELP=()=>{ BD.S.snap=false;
    window.T={ n:null,
      async photo(attrs,opt){ opt=opt||{}; const W=opt.w||400,H=opt.h||300, c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'), im=x.createImageData(W,H); for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const k=(j*W+i)*4; im.data[k]=Math.round(i/(W-1)*255); im.data[k+1]=Math.round(j/(H-1)*255); im.data[k+2]=60; im.data[k+3]=255; } x.putImageData(im,0,0);
        const blob=await new Promise(r=>c.toBlob(r,'image/png')); const id=await BD.addPhotoFile(new File([blob],'t.png',{type:'image/png'})); const n=BD.make.image(id,W,H,opt.kind); (opt.loose?BD.main:BD.util.frames()[0]).add(n); n.setAttrs(Object.assign({x:300,y:300},attrs||{})); BD.applyCrop(n); BD.applyFx(n); BD.select([n]); BD.changed(); BD.emitDoc(); T.n=n; await T.rest(); return n.id(); },
      rest:async()=>{ for(let i=0;i<100&&BD.S.busyT;i++) await 0; await new Promise(r=>setTimeout(r,320)); T.n=T.n&&BD.main.findOne('#'+T.n.id())||T.n; },   /* past the undo step's own 250 ms */
      win(){ const c=T.n.crop(); return {x:c.x,y:c.y,w:c.width,h:c.height}; },
      /* the photo's corners on the screen: tl, tr, br, bl of its own box */
      q(){ const n=T.n, m=n.getAbsoluteTransform(), w=n.width(), h=n.height(), r=BD.stage.container().getBoundingClientRect(); return [[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>{ const p=m.point({x,y}); return {x:p.x+r.left,y:p.y+r.top}; }); },
      /* where a picture pixel is on the screen */
      at(px,py){ const n=T.n, c=n.crop(), m=n.getAbsoluteTransform(), r=BD.stage.container().getBoundingClientRect(), p=m.point({x:(px-c.x)/c.width*n.width(),y:(py-c.y)/c.height*n.height()}); return {x:p.x+r.left,y:p.y+r.top}; } }; };
async function board(o){ o=o||{}; const ctx=await b.newContext({viewport:o.vp||{width:1280,height:800},serviceWorkers:'block',hasTouch:!!o.touch,isMobile:!!o.touch,acceptDownloads:true});
  await ctx.addInitScript(()=>{ window.__prints=[]; window.print=()=>{ __prints.push(1); }; try{ Object.defineProperty(navigator,'canShare',{value:undefined,configurable:true}); }catch(_){} });
  if(o.init) await ctx.addInitScript(o.init);
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e.stack||e)));
  await pg.goto(BASE+'lab/board.html?preset=square'); await pg.waitForFunction(()=>window.BD&&BD.S&&BD.S.id&&BD.util.frames().length>0&&BD.UI&&!document.querySelector('#bSaved.busy'));
  await pg.evaluate(HELP); return {pg,ctx}; }
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const SIDE={left:q=>[q[0],q[3]],right:q=>[q[1],q[2]],top:q=>[q[0],q[1]],bottom:q=>[q[3],q[2]]};
const drag=async(pg,a,d)=>{ await pg.mouse.move(a.x,a.y); await pg.mouse.down(); await pg.mouse.move(a.x+d.x/3,a.y+d.y/3); await pg.mouse.move(a.x+d.x*.7,a.y+d.y*.7); await pg.mouse.move(a.x+d.x,a.y+d.y); await pg.mouse.up(); };
const st=pg=>pg.evaluate(()=>({win:T.win(),q:T.q(),p:T.at(200,150)}));
/* unit vector on the screen pointing INTO the photo from a side */
const inward=(q,s)=>{ const [a,b]=SIDE[s](q), m=mid(a,b), c=mid(q[0],q[2]), l=Math.hypot(c.x-m.x,c.y-m.y); return {x:(c.x-m.x)/l,y:(c.y-m.y)/l}; };
const OPP={left:'right',right:'left',top:'bottom',bottom:'top'};
/* a side was cut: only that edge of the window moved, the far side and the picture stayed on the screen */
function sideCut(a,b,s,px){ const A=a.win,B=b.win, e={left:[A.x,B.x],right:[A.x+A.w,B.x+B.w],top:[A.y,B.y],bottom:[A.y+A.h,B.y+B.h]}; const bad=[];
  for(const k in e){ const d=e[k][1]-e[k][0]; if(k===s){ if(!near(d,px,2)) bad.push([k,d,px]); } else if(!near(d,0,.6)) bad.push([k,d]); }
  const fa=SIDE[OPP[s]](a.q), fb=SIDE[OPP[s]](b.q); if(![0,1].every(i=>near(fa[i].x,fb[i].x,.8)&&near(fa[i].y,fb[i].y,.8))) bad.push('far side moved'); if(!near(a.p.x,b.p.x,.8)||!near(a.p.y,b.p.y,.8)) bad.push(['picture moved',a.p,b.p]); return bad; }

/* ---------- 1. side handles outside crop mode ---------- */
{ const {pg,ctx}=await board();
  const cases=[['straight',{}],['turned 30°',{rotation:30,x:500}],['turned 90°',{rotation:90,x:700}],['flipped',{scaleX:-1,x:700}],['upside down and turned',{scaleY:-1,rotation:-20,x:300,y:700}],['with a look',{fx:{sat:-100}}]];
  for(const [name,at] of cases){ await pg.evaluate(async a=>{ BD.main.find('Image').forEach(n=>n.destroy()); await T.photo(a); BD.view.fitAll(); },at); const k=await pg.evaluate(()=>BD.stage.scaleX());
    for(const s of ['left','right','top','bottom']){ const a=await st(pg), [e1,e2]=SIDE[s](a.q), v=inward(a.q,s), D=60*k; await drag(pg,mid(e1,e2),{x:v.x*D,y:v.y*D}); const c=await st(pg), bad=sideCut(a,c,s,(s==='left'||s==='top'?1:-1)*60);
      ok(`side handle, ${name}: ${s} cuts ${s} only, the picture stays put`,!bad.length,bad); }
    const a=await st(pg), [e1,e2]=SIDE.left(a.q), v=inward(a.q,'left'); await drag(pg,mid(e1,e2),{x:-v.x*200*k,y:-v.y*200*k}); const c=await st(pg);
    ok(`side handle, ${name}: pulled far back out, it stops at the picture's edge`,near(c.win.x,0,.01)&&near(c.win.x+c.win.w,a.win.x+a.win.w,.6)&&!sideCut(a,c,'left',-60).length,{a:a.win,c:c.win}); }
  ok('a photo with a look keeps it after a side cut',await pg.evaluate(()=>T.n.isCached()&&T.n.image()===BD.IMGS.get(T.n.getAttr('imgId')).el));
  /* corner = resize in proportion */
  await pg.evaluate(async()=>{ BD.main.find('Image').forEach(n=>n.destroy()); await T.photo({cropZ:1.6,focX:.2,focY:.9}); });
  const a=await st(pg), s0=await pg.evaluate(()=>[T.n.width(),T.n.height()]); await drag(pg,a.q[2],{x:70,y:20}); const c=await st(pg), s1=await pg.evaluate(()=>[T.n.width(),T.n.height()]);
  ok('a corner resizes in proportion and keeps the crop',s1[0]>s0[0]+20&&near(s1[0]/s1[1],s0[0]/s0[1],.01)&&['x','y','w','h'].every(k=>near(a.win[k],c.win[k],.5)),{s0,s1,a:a.win,c:c.win});
  /* in a group, and one undo step */
  await pg.evaluate(async()=>{ await T.rest(); const r=BD.make.shape({make:'rect'},80); BD.place(r); BD.select([T.n,r]); BD.act.group(); const g=BD.S.sel[0]; g.scale({x:.8,y:.8}); g.rotation(15); BD.S.entered=g; BD.select([T.n]); BD.changed(); await T.rest(); });
  const g0=await st(pg), kk=await pg.evaluate(()=>T.n.getAbsoluteScale().x*T.n.width()/T.n.crop().width), v=inward(g0.q,'top'), [t1,t2]=SIDE.top(g0.q); await drag(pg,mid(t1,t2),{x:v.x*40*kk,y:v.y*40*kk}); const g1=await st(pg);
  ok('side handle, inside a turned and scaled group: cuts its own side',!sideCut(g0,g1,'top',40).length,sideCut(g0,g1,'top',40));
  await pg.evaluate(()=>T.rest()); await pg.keyboard.press('Control+z'); await pg.waitForFunction(y=>{ T.n=BD.main.findOne('#'+T.n.id()); return T.n&&Math.abs(T.n.crop().y-y)<.01; },g0.win.y);
  ok('one undo brings the side back',true); await ctx.close(); }

/* ---------- 2. crop mode ---------- */
{ const {pg,ctx}=await board(); const open=async()=>{ await pg.evaluate(()=>BD.UI.startCrop(T.n)); await pg.waitForFunction(()=>BD.UI.cropping()); };
  await pg.evaluate(async()=>{ await T.photo({x:340,y:390}); }); const q=(await st(pg)).q; await pg.mouse.dblclick((q[0].x+q[2].x)/2,(q[0].y+q[2].y)/2); await pg.waitForFunction(()=>BD.UI.cropping()&&!document.getElementById('cropBar').hidden);
  ok('double-click opens crop mode; the dock steps aside and no canvas zoom slider is in it',await pg.evaluate(()=>getComputedStyle(document.getElementById('dock')).display==='none'&&!/zoom/i.test(document.getElementById('cropBar').textContent+document.getElementById('cropBar').innerHTML)));
  for(const [turn,at] of [['straight',null],['turned and flipped',{rotation:25,scaleX:-1,x:760,y:330}]]){
    if(at){ await pg.evaluate(async a=>{ BD.UI.endCrop(true); T.n.destroy(); await T.photo(a); },at); await open(); }
    const k=await pg.evaluate(()=>BD.stage.scaleX());
    for(const s of ['left','right','top','bottom']){ const a=await st(pg), [e1,e2]=SIDE[s](a.q), v=inward(a.q,s); await drag(pg,mid(e1,e2),{x:v.x*50*k,y:v.y*50*k}); const bad=sideCut(a,await st(pg),s,(s==='left'||s==='top'?1:-1)*50); ok(`crop mode, ${turn}: ${s} cuts ${s} only`,!bad.length,bad); }
    const a=await st(pg), c=mid(a.q[0],a.q[2]), w=c2=>({x:(c2.x-a.q[0].x)*.25,y:(c2.y-a.q[0].y)*.25}); const d=w(c); await drag(pg,a.q[0],d); const e=await st(pg);
    ok(`crop mode, ${turn}: a corner cuts its two sides, the far corner and the picture stay`,near(a.q[2].x,e.q[2].x)&&near(a.q[2].y,e.q[2].y)&&near(a.p.x,e.p.x)&&near(a.p.y,e.p.y)&&e.win.x>a.win.x+5&&e.win.y>a.win.y+5&&near(e.win.x+e.win.w,a.win.x+a.win.w)&&near(e.win.y+e.win.h,a.win.y+a.win.h),{a,e});
    await drag(pg,mid(e.q[0],e.q[2]),{x:14,y:9}); const f=await st(pg);
    ok(`crop mode, ${turn}: dragging inside moves the picture under the window`,f.q.every((p,i)=>near(p.x,e.q[i].x)&&near(p.y,e.q[i].y))&&near(f.p.x-e.p.x,14,1.6)&&near(f.p.y-e.p.y,9,1.6)&&near(f.win.w,e.win.w,.5),{e:e.p,f:f.p}); }
  /* canvas zoom never crops */
  const w0=await st(pg), z0=await pg.evaluate(()=>BD.stage.scaleX()), c0=mid(w0.q[0],w0.q[2]); await pg.mouse.move(c0.x,c0.y); await pg.keyboard.down('Control'); await pg.mouse.wheel(0,-60); await pg.keyboard.up('Control'); await pg.waitForFunction(z=>BD.stage.scaleX()>z*1.05,z0); await pg.mouse.wheel(0,-30); await pg.evaluate(()=>document.getElementById('zIn').click());
  const w1=await st(pg); ok('crop mode: wheel, Ctrl + wheel and + zoom the canvas, the crop is untouched',['x','y','w','h'].every(k=>near(w0.win[k],w1.win[k],.001)),{w0:w0.win,w1:w1.win});
  await pg.keyboard.press('Escape'); ok('Escape puts everything back',await pg.evaluate(()=>!BD.UI.cropping()&&T.n.crop().width===400&&T.n.width()===400));
  /* picture size, ratio, reset, enter, one undo */
  await pg.evaluate(async()=>{ BD.view.fitAll(); await T.rest(); }); await open(); const s0=await st(pg); await pg.evaluate(()=>{ const i=document.getElementById('cropSize'); i.value=2; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); }); const s1=await st(pg);
  ok('Picture size makes the picture bigger inside the same window',near(s1.win.w,200)&&near(s1.win.h,150)&&s1.q.every((p,i)=>near(p.x,s0.q[i].x)&&near(p.y,s0.q[i].y)),s1.win);
  await pg.click('[data-ratio="1"]'); const s2=await pg.evaluate(()=>[T.n.width(),T.n.height()]); await pg.click('[data-ratio="9:16"]'); const s3=await pg.evaluate(()=>[T.n.width(),T.n.height()]);
  ok('1:1 and 9:16 give that shape without shrinking each time',near(s2[0],300,.5)&&near(s2[1],300,.5)&&near(s3[0]/s3[1],9/16,.001)&&near(s3[1],300,.5),{s2,s3});
  await pg.click('#cropReset'); ok('Reset shows the whole picture, unscaled',await pg.evaluate(()=>{ const c=T.win(); return c.x===0&&c.y===0&&c.w===400&&c.h===300&&Math.abs(T.n.width()-800)<1&&document.getElementById('cropReset').disabled; }),await pg.evaluate(()=>T.win()));
  await pg.click('[data-ratio="4:5"]'); await pg.keyboard.press('Enter'); await pg.evaluate(()=>T.rest()); const done=await pg.evaluate(()=>[BD.UI.cropping(),T.n.width()/T.n.height()]); ok('Enter keeps the crop',!done[0]&&near(done[1],.8,.001),done);
  await pg.keyboard.press('Control+z'); await pg.waitForFunction(()=>{ T.n=BD.main.findOne('#'+T.n.id()); return T.n&&T.n.width()===400&&T.n.crop().width===400; }); ok('the whole crop is one undo step',true);
  await pg.evaluate(()=>BD.view.fitAll()); await open(); const u=await st(pg), kz=await pg.evaluate(()=>BD.stage.scaleX()), [r1,r2]=SIDE.right(u.q), vv=inward(u.q,'right'); await drag(pg,mid(r1,r2),{x:vv.x*80*kz,y:vv.y*80*kz}); await pg.evaluate(()=>new Promise(r=>setTimeout(r,480))); await pg.mouse.click(500,60); ok('a tap outside is Done',await pg.evaluate(()=>!BD.UI.cropping()&&Math.abs(T.n.crop().width-320)<3),await pg.evaluate(()=>T.win()));
  /* brand and team pictures crop too; a stretched one keeps its stretch */
  await pg.evaluate(async()=>{ T.n.destroy(); await T.photo({stretch:true,width:600,height:300},{kind:'asset'}); BD.view.fitAll(); }); await open(); const x0=await st(pg), kx=await pg.evaluate(()=>BD.stage.scaleX()), [m1,m2]=SIDE.left(x0.q); await drag(pg,mid(m1,m2),{x:150*kx,y:0}); await pg.click('#cropDone');
  ok('a stretched team picture: the left side cuts, the stretch stays',await pg.evaluate(()=>{ const c=T.win(); return Math.abs(c.x-100)<1.5&&Math.abs(T.n.width()/c.w-1.5)<.01&&Math.abs(T.n.height()/c.h-1)<.01; }),await pg.evaluate(()=>[T.win(),T.n.width(),T.n.height()]));
  ok('saved and opened again it is the same',await pg.evaluate(async()=>{ const a=T.win(); await BD.loadDocJson(BD.docJson()); T.n=BD.main.findOne('#'+T.n.id()); const c=T.win(); return JSON.stringify(a)===JSON.stringify(c); }));
  ok('no "Zoom" for a photo in the Design panel',await pg.evaluate(async()=>{ await T.photo(); BD.UI.panel('R',true); BD.UI.paintProps(); return !/zoom/i.test(document.getElementById('props').textContent); }));
  await ctx.close(); }

/* ---------- crop on a phone: 44px sides, pinch zooms the canvas ---------- */
{ const {pg,ctx}=await board({touch:true,vp:{width:390,height:844}}); const cdp=await ctx.newCDPSession(pg); const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((p,i)=>({x:p.x,y:p.y,id:i}))});
  await pg.evaluate(async()=>{ await T.photo({x:140,y:240,width:800,height:600}); }); const a=await st(pg), c=mid(a.q[0],a.q[2]); await pg.touchscreen.tap(c.x,c.y); await pg.touchscreen.tap(c.x,c.y); await pg.waitForFunction(()=>BD.UI.cropping());
  const o=await st(pg), l=mid(...SIDE.left(o.q)), from={x:l.x-18,y:l.y}; await touch('touchStart',[from]); await touch('touchMove',[{x:from.x+20,y:from.y}]); await touch('touchMove',[{x:from.x+50,y:from.y}]); await touch('touchEnd',[]);
  const n=await st(pg), kp=await pg.evaluate(()=>BD.stage.scaleX()*T.n.width()/T.n.crop().width); ok('phone: a finger 18px beside the left side still cuts it',!sideCut(o,n,'left',50/kp).length,sideCut(o,n,'left',50/kp));
  const z=await pg.evaluate(()=>BD.stage.scaleX()), m=mid(n.q[0],n.q[2]); await touch('touchStart',[{x:m.x-30,y:m.y}]); await touch('touchStart',[{x:m.x-30,y:m.y},{x:m.x+30,y:m.y}]); await touch('touchMove',[{x:m.x-60,y:m.y},{x:m.x+60,y:m.y}]); await touch('touchMove',[{x:m.x-75,y:m.y},{x:m.x+75,y:m.y}]); await touch('touchEnd',[]);
  const e=await st(pg); ok('phone: a pinch in crop mode zooms the canvas, not the crop',await pg.evaluate(z=>BD.stage.scaleX()>z*1.5,z)&&['x','y','w','h'].every(k=>near(n.win[k],e.win[k],.001)),{n:n.win,e:e.win});
  const bar=await pg.evaluate(()=>{ const r=document.getElementById('cropBar').getBoundingClientRect(); return {l:r.left,r:r.right,b:r.bottom,h:innerHeight,small:[...document.querySelectorAll('#cropBar button')].filter(x=>{ const q=x.getBoundingClientRect(); return q.width<44||q.height<44; }).map(x=>x.textContent)}; });
  ok('phone: the crop bar fits and its buttons are 44px',bar.l>=0&&bar.r<=390&&bar.b<=bar.h&&!bar.small.length,bar); await ctx.close(); }

/* ---------- 3. old boards: the same crop as the old rule, to the pixel ---------- */
{ const {pg,ctx}=await board(); const r=await pg.evaluate(async()=>{ const bad=[]; await T.photo(); const id=T.n.getAttr('imgId'); T.n.destroy();
    for(const a of [{width:300,height:500,cropZ:1.7,focX:.2,focY:.8},{width:640,height:200,cropZ:1,focX:.5,focY:.1},{width:333,height:334},{width:500,height:100,stretch:true},{width:200,height:200,cropZ:4,focX:1,focY:0,rotation:12,scaleX:-1}]){
      const n=BD.rebuild({c:'Image',a:{id:'o'+Math.random(),name:'obj',kind:'image',imgId:id,x:100,y:100,...a}}), c=n.crop(), im={w:400,h:300}; let e;
      if(a.stretch) e={x:0,y:0,width:400,height:300}; else { const z=a.cropZ||1, fx=a.focX??.5, fy=a.focY??.5, k=Math.max(a.width/im.w,a.height/im.h)*z, cw=Math.min(im.w,a.width/k), ch=Math.min(im.h,a.height/k); e={x:(im.w-cw)*fx,y:(im.h-ch)*fy,width:cw,height:ch}; }
      if(['x','y','width','height'].some(k=>c[k]!==e[k])) bad.push({a,c,e}); BD.util.frames()[0].add(n);
      /* reading and writing the window back gives the same pixels */
      if(!a.scaleX) { const p=async()=>{ const o=await BD.exportFrame(BD.util.frames()[0],{canvas:true,scale:1}); return [...o.canvas.getContext('2d').getImageData(0,0,1080,1080).data]; }; const p0=await p(); BD.select([n]); BD.UI.startCrop(n); document.getElementById('cropSize').dispatchEvent(new Event('input')); BD.UI.endCrop(true); const p1=await p(); let d=0; for(let i=0;i<p0.length;i++) d=Math.max(d,Math.abs(p0[i]-p1[i])); if(d>2) bad.push({a,diff:d}); } n.destroy(); } return bad; });
  ok('old boards: every old crop shows exactly the same part, and survives crop mode',!r.length,r); await ctx.close(); }
/* ---------- 4. export and print, frame or not ---------- */
const fs=await import('node:fs'); const TMP=process.env.TMPDIR||'/tmp';
const size=f=>{ const b=fs.readFileSync(f); return [b.readUInt32BE(16),b.readUInt32BE(20)]; };
const get=async(pg,click)=>{ const [d]=await Promise.all([pg.waitForEvent('download'),click()]); const f=TMP+'/bc-crop-'+Date.now()+'-'+d.suggestedFilename().replace(/[^\w.-]/g,''); await d.saveAs(f); return f; };
/* colours of an exported picture at 0..1 places */
const look=(pg,f,pts)=>pg.evaluate(async([u,pts])=>{ const im=new Image(); im.src=u; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); return pts.map(([a,b])=>[...x.getImageData(Math.min(c.width-1,Math.round(a*c.width)),Math.min(c.height-1,Math.round(b*c.height)),1,1).data]); },['data:image/'+(/jpg$/.test(f)?'jpeg':/webp$/.test(f)?'webp':'png')+';base64,'+fs.readFileSync(f).toString('base64'),pts]);
const openExp=async(pg,key)=>{ await pg.waitForFunction(()=>!document.querySelector('dialog[open]')); await pg.keyboard.press(key||'Control+e'); await pg.waitForSelector('dialog[open] #exGo:not([disabled])'); };
const pressed=pg=>pg.evaluate(()=>{ const b=document.querySelector('dialog[open] [data-seg="what"][aria-pressed="true"]'); return b&&b.dataset.v; });
{ const {pg,ctx}=await board();
  /* a board with no frame at all */
  await pg.evaluate(async()=>{ BD.util.frames().forEach(f=>f.destroy()); BD.select([]); await T.photo({x:100,y:100},{loose:true}); const r=BD.make.shape({make:'rect'},200); BD.main.add(r); r.setAttrs({x:700,y:500,width:200,height:100,scaleX:1,scaleY:1,fill:'#0000ff',strokeWidth:0}); window.R=r; BD.select([]); BD.changed(); await T.rest(); });
  await pg.evaluate(()=>BD.select([])); await openExp(pg); ok('no frame: Export offers the whole board instead of an error',await pg.evaluate(()=>/1600 × 1000/.test(document.getElementById('exInfo').textContent)&&document.getElementById('exFrames').hidden),await pg.evaluate(()=>document.getElementById('exInfo').textContent));
  let f=await get(pg,()=>pg.click('#exGo')), px=await look(pg,f,[[.01,.01],[.99,.99],[.9,.1]]); ok('no frame: the whole board as a 2× PNG on white',JSON.stringify(size(f))==='[1600,1000]'&&px[0][2]===60&&px[1][2]===255&&px[1][0]===0&&px[2].join()==='255,255,255,255',{s:size(f),px});
  await pg.evaluate(()=>BD.select([R])); await openExp(pg); ok('with something selected, Selection is already chosen',await pressed(pg)==='selection'); f=await get(pg,()=>pg.click('#exGo')); px=await look(pg,f,[[.5,.5]]); ok('the selection alone, at its own size',JSON.stringify(size(f))==='[400,200]'&&px[0].join()==='0,0,255,255',{s:size(f),px});
  await pg.evaluate(()=>BD.select([T.n,R])); await openExp(pg); f=await get(pg,()=>pg.click('#exGo')); px=await look(pg,f,[[.9,.1]]); ok('two things selected: see-through between them',px[0][3]===0,px);
  for(const fmt of ['jpg','webp','pdf','svg']){ await openExp(pg); await pg.click(`[data-seg="fmt"][data-v="${fmt}"]`); f=await get(pg,()=>pg.click('#exGo')); const b=fs.readFileSync(f), t=b.toString('latin1');
    if(fmt==='pdf') ok('selection as PDF: one page of that size',/\/Count 1/.test(t)&&/MediaBox \[0 0 600 375\]/.test(t),t.match(/MediaBox[^\]]*\]/)); else if(fmt==='svg') ok('selection as SVG: its layers in place',/viewBox="100 100 800 500"/.test(t)&&/<image/.test(t)&&/<rect/.test(t)&&/href="data:image\/png/.test(t),t.slice(0,300)); else { px=await look(pg,f,[[.9,.1],[.99,.99]]); ok('selection as '+fmt.toUpperCase(),px[1][2]>240&&(fmt==='jpg'?px[0][0]>250&&px[0][3]===255:px[0][3]===0),px); } }
  ok('nothing changed on the board after exporting',await pg.evaluate(()=>T.n.visible()&&R.visible()&&BD.main.getChildren().length===2&&BD.S.sel.length===2));
  /* print: no frame */
  await pg.evaluate(()=>BD.select([])); await openExp(pg,'Control+p'); await pg.click('#exGo'); await pg.waitForFunction(()=>__prints.length===1); const pdf=async()=>{ const t=(await pg.pdf({preferCSSPageSize:true,printBackground:true})).toString('latin1'); return {n:(t.match(/\/Type\s*\/Page[^s]/g)||[]).length,box:[...t.matchAll(/MediaBox\s*\[([^\]]*)\]/g)].map(m=>m[1].trim().split(/\s+/).map(Number).slice(2).map(v=>Math.round(v/72*25.4)))}; };
  let p=await pdf(); ok('Print with no frame: one landscape A4 page, no blank page after it',p.n===1&&near(p.box[0][0],297,1)&&near(p.box[0][1],210,1),p);
  await pg.emulateMedia({media:'print'}); ok('only the picture is on the printed page',await pg.evaluate(()=>getComputedStyle(document.querySelector('.bt')).display==='none'||document.querySelector('.bt').getClientRects().length===0)&&await pg.evaluate(()=>document.querySelector('#bPrint img').getClientRects().length===1)); await pg.emulateMedia({media:null});
  /* print frames keep their size; frames far out on the board */
  await pg.evaluate(async()=>{ BD.UI.addPrintFrame(100,150,'Label'); await T.rest(); BD.UI.addPrintFrame(205,85,'Wide'); await T.rest(); BD.select([]); }); await openExp(pg,'Control+p'); ok('frames are chosen first when nothing is selected',await pressed(pg)==='frames'); await pg.click('#exGo'); await pg.waitForFunction(()=>__prints.length===2); p=await pdf();
  ok('print frames: a page each, at their real size',p.n===2&&near(p.box[0][0],100,1)&&near(p.box[0][1],150,1)&&near(p.box[1][0],205,1)&&near(p.box[1][1],85,1),p);
  await pg.evaluate(()=>BD.main.destroyChildren()); await pg.evaluate(()=>{ BD.select([]); BD.UI.exportDialog(); }); ok('an empty board says so and opens nothing',await pg.evaluate(()=>!document.querySelector('dialog[open]'))); await ctx.close(); }

/* a thing inside a frame: cut by the frame like on the screen; one lying outside its frame still exports; a photo's look reaches the SVG */
{ const {pg,ctx}=await board(); const r=await pg.evaluate(async()=>{ await T.photo({x:-200,y:100}); const f=BD.util.frames()[0], a=BD.io.area('selection'), cut=[a.rect.x-f.x(),a.rect.width]; T.n.x(-3000); const b=BD.io.area('selection'), o=await BD.io.picture(b,{canvas:true,scale:1,transparent:true}), g=[...o.canvas.getContext('2d').getImageData(200,150,1,1).data];
    T.n.x(100); T.n.setAttr('fx',{sat:-100}); BD.applyFx(T.n); const svg=await BD.io.svg(BD.io.area('selection'),{transparent:true}), im=new Image(); im.src=/href="(data:image\/png[^"]+)"/.exec(svg)[1]; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); const q=[...x.getImageData(im.width-5,5,1,1).data];
    return {cut,out:[b.rect.width,b.rect.height],g,clip:f.clipWidth(),q}; });
  ok('selection in a frame is cut by the frame',r.cut[0]===0&&r.cut[1]===200,r.cut); ok('a selection fully outside its frame is not exported empty, and the frame still cuts afterwards',r.out.join()==='400,300'&&r.g[3]===255&&r.clip>0,r); ok('SVG keeps a photo\'s black and white look',Math.abs(r.q[0]-r.q[1])<4&&Math.abs(r.q[1]-r.q[2])<4,r.q); await ctx.close(); }

/* ---------- 5. a phone's canvas limit: anything bigger is silently empty ---------- */
const LIMIT=()=>{ window.__lim=1e12; const big=c=>c&&c.width*c.height>window.__lim, X=CanvasRenderingContext2D.prototype, H=HTMLCanvasElement.prototype, gi=X.getImageData, di=X.drawImage, tb=H.toBlob, td=H.toDataURL; window.__max=0;
  for(const k of ['width','height']){ const d=Object.getOwnPropertyDescriptor(H,k); Object.defineProperty(H,k,{...d,set(v){ d.set.call(this,v); window.__max=Math.max(window.__max,this.width*this.height); }}); }
  X.getImageData=function(x,y,w,h){ return big(this.canvas)?new ImageData(w,h):gi.apply(this,arguments); }; X.drawImage=function(s){ if(big(s)) return; return di.apply(this,arguments); };
  H.toBlob=function(cb,...a){ if(big(this)&&window.__blank){ const e=document.createElement('canvas'); e.width=e.height=300; return tb.call(e,cb,...a); } if(big(this)) return setTimeout(()=>cb(null)); return tb.call(this,cb,...a); }; H.toDataURL=function(...a){ return big(this)?'data:,':td.apply(this,a); }; };
{ const {pg,ctx}=await board({init:LIMIT}); await pg.evaluate(async()=>{ await T.photo(); BD.select([]); window.__lim=3e6; });
  await pg.evaluate(()=>{ window.__blank=true; }); await openExp(pg); const f0=await get(pg,()=>pg.click('#exGo')); ok('a blank picture that looks like a good file is noticed too',JSON.stringify(size(f0))==='[1620,1620]',size(f0)); await pg.evaluate(()=>{ window.__blank=false; });
  await openExp(pg); const f=await get(pg,()=>pg.click('#exGo')); ok('too big for the phone: the export steps down to 1.5× and is a real picture',JSON.stringify(size(f))==='[1620,1620]'&&(await look(pg,f,[[.45,.4]]))[0][3]===255,size(f));
  await pg.waitForFunction(()=>/smaller than asked/i.test(document.body.textContent)); ok('and says it is a bit smaller',true);
  const r=await pg.evaluate(async()=>{ const f=BD.util.frames()[0]; f.x(60000); window.__max=0; const o=await BD.exportFrame(f,{scale:1}); const mx=window.__max; const b0=await BD.io.cover(360); window.__lim=9e4; const b=await BD.io.cover(360); window.__lim=1e12; const none=[...BD.util.frames()].map(f=>f.remove()); const r0=await BD.io.cover(360); const n=BD.make.shape({make:'rect'},200); BD.main.add(n); const board=await BD.io.cover(360); return {o:o.blob.size,mx,b0:b0&&b0.blob.size,b:b&&b.blob.size,r0,board:board&&board.blob.size}; });
  ok('a frame far out on the board needs no giant canvas',r.mx<=1080*1080*1.6,r.mx); ok('the cover for Saved: tries smaller by itself, never an empty file',r.b0>500&&r.b>200,r); ok('a board with no frame has a cover too; an empty board has none',r.r0===null&&r.board>200,r); await ctx.close(); }

/* ---------- Create: a photo's side handles cut their own side too ---------- */
{ const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8'), ctx=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}); await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e.stack||e))); await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length); await pg.evaluate(HELP);
  for(const rot of [0,25]){ await pg.evaluate(async r=>{ await T.photo({x:400,y:600,width:500,height:500,rotation:r}); },rot); const k=await pg.evaluate(()=>T.n.getAbsoluteScale().x*T.n.width()/T.n.crop().width);
    for(const side of ['left','right','top','bottom']){ const a=await st(pg), [e1,e2]=SIDE[side](a.q), v=inward(a.q,side); await drag(pg,mid(e1,e2),{x:v.x*30*k,y:v.y*30*k}); const bad=sideCut(a,await st(pg),side,(side==='left'||side==='top'?1:-1)*30); ok(`Create${rot?', turned photo':''}: ${side} cuts ${side} only`,!bad.length,bad); } }
  await ctx.close(); }

ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0);
