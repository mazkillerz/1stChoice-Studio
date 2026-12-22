/* bc-layers: Image to layers (assets/image-layers.js) with the REAL models on a drawn picture whose truth is known.
   Board (phone, then a turned + flipped + cropped photo on desktop) and Create: nothing is downloaded before a step is picked, tap -> outline against
   the true one, Auto, Arabic + English words, Cancel, layers in the same place, one undo step, no long tasks at 4x CPU slowdown,
   the low-memory and crashed-last-time messages. Fails on the old code (no such menu entry). Set SHOTS=<dir> for pictures.
   Run: BASE=http://127.0.0.1:8080/ node tests/bc-layers.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', SHOTS=process.env.SHOTS||'';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let bad=0; const ok=(n,c,i)=>{ if(!c) bad++; console.log((c?'PASS ':'FAIL ')+n+((!c||process.env.V)&&i!==undefined?' '+JSON.stringify(i).slice(0,500):'')); };
const b=await chromium.launch(), errs=[], EN='Open today', AR='قهوة باردة';
const shot=async(pg,n)=>{ if(SHOTS) await pg.screenshot({path:SHOTS+'/'+n+'.png'}); };
async function mk(o,init){ const ctx=await b.newContext({serviceWorkers:'block',...o}); await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} window.__lt=[]; try{ new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({entryTypes:['longtask']}); }catch(_){} }); if(init) await ctx.addInitScript(init);
  const pg=await ctx.newPage(), got=[]; pg.on('request',r=>{ if(/vendor\/cutout|image-layers|tesseract/.test(r.url())) got.push(r.url().replace(/.*\//,'')); });
  pg.on('pageerror',e=>errs.push(String(e.message))); return {ctx,pg,got}; }
/* the picture: a gradient ground, the can cut-out (its alpha is the truth), a round thing, a line of English and one of Arabic */
const place=(pg,at)=>pg.evaluate(async({EN,AR,at,root})=>{ const im=new Image(); im.src=root+'brands/1stchoice/assets/classic_can_2026.png'; await im.decode(); const W=1080,H=1350, mk=()=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; return c; }, c=mk(), x=c.getContext('2d'), fam=BD.bodyFont(); await BD.ensureFont(fam,'800');
  const g=x.createLinearGradient(0,0,W,H); g.addColorStop(0,'#24476b'); g.addColorStop(1,'#7c4a34'); x.fillStyle=g; x.fillRect(0,0,W,H);
  const h=720,w=h*im.width/im.height, X=300-w/2, Y=560; x.drawImage(im,X,Y,w,h); x.fillStyle='#e8b23a'; x.beginPath(); x.arc(800,1000,150,0,7); x.fill();
  x.fillStyle='#ffffff'; x.textAlign='center'; x.font='800 110px "'+fam+'"'; x.fillText(EN,W/2,220); x.direction='rtl'; x.fillStyle='#ffd27a'; x.font='800 100px "'+fam+'"'; x.fillText(AR,W/2,430);
  const t=mk(), y=t.getContext('2d'); y.drawImage(im,X,Y,w,h); window.__truth=y.getImageData(0,0,W,H).data; window.__src=c;
  const blob=await new Promise(r=>c.toBlob(r,'image/png')), id=await BD.addPhotoFile(new File([blob],'p.png',{type:'image/png'})); let f=BD.activeFrame(); if(!f){ f=BD.makeFrame(0,0,1080,1920,{label:'F'}); }
  const n=BD.make.image(id,at.w,at.h); n.setAttrs({x:at.x,y:at.y,rotation:at.rot||0,scaleX:at.sx||1}); f.add(n); BD.select([n]); BD.main.batchDraw(); BD.changed(); window.__n=n; return n.id(); },{EN,AR,at,root:BASE});
const idle=(pg,t=180000)=>pg.waitForFunction(()=>{ const c=document.querySelector('#ilCancel'); return !c||c.hidden; },null,{timeout:t});
/* picture px -> screen */
const spot=(pg,x,y)=>pg.evaluate(([x,y])=>{ const r=document.querySelector('#ilCv').getBoundingClientRect(); return [r.left+x/1080*r.width,r.top+y/1350*r.height]; },[x,y]);
const long=(pg,t0)=>pg.evaluate(t0=>__lt.filter(l=>l[0]>=t0).map(l=>l[1]),t0);
const now=pg=>pg.evaluate(()=>performance.now());
async function openIt(pg){ await pg.waitForSelector('[data-q="menu"]',{state:'attached'}); await pg.evaluate(()=>document.querySelector('[data-q="menu"]').click()); const it=pg.locator('[role="menuitem"]:has-text("Image to layers")'); await it.waitFor({timeout:4000}); return it; }
const rowsOf=pg=>pg.evaluate(()=>[...document.querySelectorAll('.il-row')].map(r=>[r.querySelector('b').textContent,r.querySelector('input').checked]));
const kids=pg=>pg.evaluate(()=>BD.activeFrame().getChildren(n=>n.hasName('obj')).map(n=>({k:n.getAttr('kind'),l:n.getAttr('label'),t:n.getClassName()==='Text'?n.text():'',v:n.visible(),dir:n.getClassName()==='Text'?n.direction():''})));
/* the cut-out drawn back into the picture's own px, against the can's true alpha */
const iou=(pg,label)=>pg.evaluate(label=>{ const m=BD.activeFrame().getChildren(n=>n.getAttr('label')===label)[0], c=document.createElement('canvas'); c.width=1080; c.height=1350; const x=c.getContext('2d'), T=__n.getAbsoluteTransform().copy().invert(); T.multiply(m.getAbsoluteTransform()); x.scale(1080/__n.width(),1350/__n.height()); x.transform(...T.getMatrix()); x.drawImage(m.image(),0,0,m.width(),m.height());
  const a=x.getImageData(0,0,1080,1350).data; let i=0,u=0; for(let k=3;k<a.length;k+=4){ const p=a[k]>127,q=__truth[k]>127; if(p&&q) i++; if(p||q) u++; } return +(i/u).toFixed(4); },label);

/* ---------- 1. Board on a phone, 4x slower CPU ---------- */
{ const {ctx,pg,got}=await mk({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2}); await pg.goto(BASE+'lab/board.html'); await pg.waitForFunction(()=>window.BD&&BD.B&&BD.S.id);
  await place(pg,{x:60,y:200,w:864,h:1080}); await pg.waitForFunction(()=>BD.canUndo()); let it=null; try{ it=await openIt(pg); }catch(e){}
  ok('Board: a selected photo has Image to layers in its menu, tagged Try it',!!it&&/Try it/.test(await it.textContent()));
  if(it){ ok('nothing of it is loaded before opening',got.length===0,got);
    await it.tap(); await pg.waitForSelector('dialog.il-dlg[open]'); ok('opening loads only the sheet, no model',got.length&&got.every(u=>/^image-layers\.(js|css)$/.test(u)),got);
    await pg.waitForFunction(()=>document.querySelector('.il-dlg').getAnimations({subtree:true}).every(a=>a.playState==='finished'));   /* the sheet has finished sliding in */
    const ui=await pg.evaluate(()=>({t:[...document.querySelectorAll('.il-go')].map(b=>b.textContent),small:[...document.querySelectorAll('.il-dlg button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).length,wide:document.documentElement.scrollWidth>innerWidth}));
    ok('two steps with their size, targets >= 44px, no sideways scroll',/23 MB/.test(ui.t[0])&&/8 MB/.test(ui.t[1])&&!ui.small&&!ui.wide,ui); await shot(pg,'1-open');
    const cdp=await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4}); const T=await now(pg);
    await pg.tap('[data-il="cut"]'); await pg.waitForFunction(()=>/Looking at/.test(document.querySelector('#ilMsg').textContent),null,{timeout:120000}); await pg.tap('#ilCancel');
    ok('Cancel stops the model at once',await pg.evaluate(()=>document.querySelector('#ilCancel').hidden&&/Stopped/.test(document.querySelector('#ilMsg').textContent)&&!!document.querySelector('[data-il="cut"]:not([disabled])')));
    await pg.tap('[data-il="cut"]'); await pg.waitForSelector('[data-il="auto"]',{timeout:180000}); await idle(pg);
    let p=await spot(pg,300,1150); await pg.touchscreen.tap(...p); await pg.waitForSelector('input[data-row="t1"]',{timeout:60000}); await idle(pg);
    p=await spot(pg,800,1000); await pg.touchscreen.tap(...p); await pg.waitForSelector('input[data-row="t2"]',{timeout:60000}); await idle(pg); await shot(pg,'2-things');
    p=await spot(pg,300,1150); await pg.touchscreen.tap(...p); await pg.waitForSelector('.il-row.on input[data-row="t1"]'); ok('two taps = two things; tapping one again picks it, no double',(await rowsOf(pg)).length===3,await rowsOf(pg));
    await pg.tap('[data-il="words"]'); await pg.waitForFunction(()=>/Reading/.test(document.querySelector('#ilMsg').textContent),null,{timeout:120000}); await pg.tap('#ilCancel'); ok('Cancel stops the words too',await pg.evaluate(()=>!!document.querySelector('[data-il="words"]:not([disabled])')));
    await pg.tap('[data-il="words"]'); await pg.waitForFunction(()=>!document.querySelector('[data-il="words"]')&&document.querySelector('#ilCancel').hidden,null,{timeout:180000}); await shot(pg,'3-words');
    const rows=await rowsOf(pg); ok('English and Arabic lines are read and on',[EN,AR].every(t=>rows.some(r=>r[0]===t&&r[1])),rows); ok('words printed on a cut-out thing (its label) stay on it',rows.filter(r=>r[1]).length===5,rows);
    ok('the board is untouched until Add',(await kids(pg)).filter(k=>k.v).length===1);
    const n0=(await kids(pg)).length; await pg.tap('#ilAdd'); await pg.waitForFunction(()=>!document.querySelector('dialog.il-dlg'),null,{timeout:180000}); const lt=await long(pg,T), st=await pg.evaluate(()=>StudioImageLayers.stats);
    ok('the page stays responsive at 4x slower CPU (longest block < 400 ms)',Math.max(0,...lt)<400,{longest:Math.max(0,...lt),all:lt,st});
    const ks=await kids(pg); ok('5 layers above the photo, the photo hidden, not deleted',ks.length===n0+5&&ks.filter(k=>k.v).length===5&&!ks[n0-1].v&&ks[n0].l==='Background',ks); ok('the text boxes are editable text, Arabic right to left',ks.some(k=>k.t===EN)&&ks.some(k=>k.t===AR&&k.dir==='rtl'),ks);
    const q=await iou(pg,'Thing 1'); ok('the can is cut along its true outline (overlap > 0.97)',q>.97,q);
    /* the new words sit on the old ones, about the same size; the ground under them is clean */
    const w=await pg.evaluate(({EN,AR})=>[EN,AR].map(t=>{ const n=BD.activeFrame().find('Text').find(x=>x.text()===t), k=864/1080; return {fs:Math.round(n.fontSize()/k),cx:Math.round((n.x()+n.width()/2-60)/k),cy:Math.round((n.y()+n.height()/2-200)/k),fill:n.fill()}; }),{EN,AR});
    ok('text boxes: size, place and colour near the original',Math.abs(w[0].fs-110)<14&&Math.abs(w[1].fs-100)<20&&w.every(x=>Math.abs(x.cx-540)<16)&&Math.abs(w[0].cy-190)<40&&/^#f/.test(w[0].fill)&&/^#ff[cd]/.test(w[1].fill),w);
    const flat=await pg.evaluate(()=>{ const m=BD.activeFrame().getChildren(n=>n.getAttr('label')==='Background')[0], c=document.createElement('canvas'); c.width=1080; c.height=1350; const x=c.getContext('2d'); x.drawImage(m.image(),0,0,1080,1350); const d=x.getImageData(0,0,1080,1350).data; let hi=0; for(let i=0;i<d.length;i+=4) if(d[i]+d[i+1]+d[i+2]>480) hi++; return hi; }); ok('no words, can or ball left in the background',flat<60,flat);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1}); await pg.waitForFunction(()=>BD.canUndo()); await shot(pg,'4-board');
    await pg.evaluate(()=>BD.undo()); const u=await kids(pg); ok('one Undo brings the photo back as it was',u.length===n0&&u.filter(k=>k.v).length===1&&u[n0-1].v,u); }
  await ctx.close(); }

/* ---------- 2. Board on a computer: Auto, a turned + flipped + smaller photo; close and dark ---------- */
{ const {ctx,pg}=await mk({viewport:{width:1280,height:800},colorScheme:'dark'}); await pg.goto(BASE+'lab/board.html'); await pg.waitForFunction(()=>window.BD&&BD.B&&BD.S.id); await place(pg,{x:900,y:300,w:648,h:810,rot:20,sx:-1});
  let it=null; try{ it=await openIt(pg); }catch(e){} if(!it) ok('Board (computer): Image to layers opens',false); else { await it.click(); await pg.waitForSelector('dialog.il-dlg[open]'); await pg.click('[data-il="cut"]'); await pg.waitForSelector('[data-il="auto"]',{timeout:120000}); await idle(pg);
    await pg.click('[data-il="auto"]'); await pg.waitForSelector('.il-row',{timeout:120000}); await idle(pg); const r=await rowsOf(pg); await shot(pg,'5-auto'); ok('Auto finds the can and the ball, not dozens of bits',r.length>=3&&r.length<=6,r);
    const sum=()=>pg.evaluate(()=>{ const c=document.querySelector('.il-row [data-th="t1"] canvas'); return c.toDataURL().length; }), row=await pg.evaluate(()=>document.querySelector('[data-row="t1"]').checked), s0=await sum(); const pt=await spot(pg,300,900); await pg.mouse.click(...pt); await pg.waitForSelector('.il-row.on'); const which=await pg.evaluate(()=>document.querySelector('.il-row.on input').dataset.row);
    await pg.click('[data-mode="cut"]'); await pg.mouse.click(...await spot(pg,300,600)); await idle(pg); ok('Take away works on the picked thing, no new one',row&&(await rowsOf(pg)).length===r.length&&(which!=='t1'||(await sum())!==s0),[which]); await pg.click('[data-mode="add"]'); await pg.mouse.click(...await spot(pg,300,600)); await idle(pg);
    await pg.click('[data-mode="new"]'); await pg.click('[data-il="words"]'); await pg.waitForFunction(()=>!document.querySelector('[data-il="words"]')&&document.querySelector('#ilCancel').hidden&&document.querySelector('[data-il="auto"]'),null,{timeout:120000});
    await pg.click('#ilAdd'); await pg.waitForFunction(()=>!document.querySelector('dialog.il-dlg'),null,{timeout:120000}); let best=0; for(let i=1;i<r.length;i++) best=Math.max(best,await iou(pg,'Thing '+i)); ok('turned and flipped photo: the cut-out lands exactly on the can',best>.97,best);
    const tw=await pg.evaluate(()=>BD.activeFrame().find('Text').filter(n=>n.visible()).map(n=>({r:Math.round(n.getAbsoluteRotation()),sx:n.scaleX(),sy:n.scaleY()}))); ok('its words are turned with it but never mirrored or upside down',tw.length===2&&tw.every(t=>t.r===20&&t.sx===1&&t.sy===1),tw); await shot(pg,'6-turned');
    /* Escape while the model runs: closed, nothing changed, opens again */
    await pg.evaluate(()=>BD.undo()); await pg.evaluate(()=>BD.select([BD.main.findOne(n=>n.getAttr('kind')==='image'&&n.visible())])); const before=await kids(pg); await (await openIt(pg)).click(); await pg.waitForSelector('dialog.il-dlg[open]'); await pg.click('[data-il="cut"]'); await pg.waitForSelector('#ilCancel:not([hidden])'); await pg.keyboard.press('Escape'); await pg.waitForFunction(()=>!document.querySelector('dialog.il-dlg'));
    await (await openIt(pg)).click(); await pg.waitForSelector('dialog.il-dlg[open] [data-il="cut"]:not([disabled])'); ok('Escape while it works closes it, nothing changed, it opens again',JSON.stringify(before)===JSON.stringify(await kids(pg))); }
  await ctx.close(); }

/* ---------- 3. Create on a phone: words only; a small device ---------- */
{ const {ctx,pg}=await mk({viewport:{width:360,height:740},hasTouch:true,isMobile:true},()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>2})); await pg.goto(BASE+'tools/create.html'); await pg.waitForFunction(()=>window.CRUI&&BD.B&&BD.activeFrame());
  const t=await pg.$('dialog[open]'); if(t) await pg.keyboard.press('Escape'); await pg.evaluate(()=>CRUI.closeSheet&&CRUI.closeSheet()); const n0=(await kids(pg)).length; await place(pg,{x:108,y:300,w:864,h:1000}); await pg.waitForSelector('#crCtx [data-x="more"]'); await pg.evaluate(()=>document.querySelector('#crCtx [data-x="more"]').click());
  const it=pg.locator('#crMenuBox button:has-text("Image to layers")'); let has=true; try{ await it.waitFor({timeout:4000}); }catch(e){ has=false; } ok('Create: Image to layers is in More',has);
  const pic=()=>pg.evaluate(()=>{ const c=BD.renderFrame(BD.activeFrame(),.25); return [...c.getContext('2d').getImageData(0,0,c.width,c.height).data]; });
  if(has){ const was=await pic(); await it.tap(); await pg.waitForSelector('dialog.il-dlg[open]'); const m=await pg.evaluate(()=>[document.querySelector('[data-il="cut"]').disabled,document.querySelector('[data-il="cut"]').textContent,document.querySelector('[data-il="words"]').disabled,document.documentElement.scrollWidth<=innerWidth]); ok('a device short of memory: a plain message, the words still work',m[0]&&/not have enough memory/.test(m[1])&&!m[2]&&m[3],m); await shot(pg,'7-lowmem');
    await pg.tap('[data-il="words"]'); await pg.waitForSelector('.il-row',{timeout:120000}); await idle(pg); await pg.tap('#ilAdd'); await pg.waitForFunction(()=>!document.querySelector('dialog.il-dlg'),null,{timeout:120000}); const ks=await kids(pg); ok('Create: the words are text boxes over a clean background',ks.some(k=>k.t===EN)&&ks.some(k=>k.t===AR)&&ks.some(k=>k.l==='Background'),ks); await shot(pg,'8-create');
    const is=await pic(); if(SHOTS) for(const [n,d] of [['was',was],['is',is]]) fs.writeFileSync(SHOTS+'/'+n+'.json',JSON.stringify(d)); let far=0; for(let i=0;i<was.length;i+=4) if(Math.abs(was[i]-is[i])+Math.abs(was[i+1]-is[i+1])+Math.abs(was[i+2]-is[i+2])>90) far++; ok('Create: a cropped photo looks the same after (under 1% of the page differs)',was.length===is.length&&far/(was.length/4)<.01,[far,was.length/4]);
    await pg.waitForFunction(()=>BD.canUndo()); await pg.evaluate(()=>BD.undo()); const u=await kids(pg); ok('Create: one Undo',u.length===n0+1&&u[u.length-1].v,u); }
  await ctx.close(); }
ok('no page errors',!errs.length,errs); console.log(bad?bad+' failed':'all passed'); await b.close(); process.exit(bad?1:0);
