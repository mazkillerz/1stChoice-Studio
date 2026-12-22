/* bc-core: a Board stays quick for hours, and nothing on it gets lost.
   1. Soak: moves, undo, zoom, looks and autosaves leave no canvases behind, looks aren't worked out again for nothing, undo and photos in memory are bounded.
   2. Lost elements: every way a thing could go invisible (or under something) while Layers still lists it, and the layer list that brings you to it.
   3. Boards saved with lost things are healed when they open; what you can see stays exactly where it is. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const PHOTO=new URL('../brands/1stchoice/samples/hand.jpg',import.meta.url).pathname;
const b=await chromium.launch(); let fails=0; const errs=[];
const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
async function page(vp){ const ctx=await b.newContext({viewport:vp||{width:1280,height:800},serviceWorkers:'block'});
  await ctx.addInitScript(()=>{ localStorage.setItem('studio:lab','"1"'); localStorage.setItem('studio:welcome','seen');
    /* canvases given up without being emptied (a phone keeps their memory), the biggest canvas asked for, and big pixel reads (a look being worked out) */
    const T=window.__cv={left:0,max:0,made:0,px:0}, W=new WeakMap(), reg=new FinalizationRegistry(t=>{ T.left+=t.a; }), P=HTMLCanvasElement.prototype;
    for(const k of ['width','height']){ const d=Object.getOwnPropertyDescriptor(P,k); Object.defineProperty(P,k,{configurable:true,get:d.get,set(v){ d.set.call(this,v); let t=W.get(this); if(!t){ t={a:0}; W.set(this,t); reg.register(this,t); T.made++; } t.a=this.width*this.height; T.max=Math.max(T.max,t.a); }}); }
    const X=CanvasRenderingContext2D.prototype, g=X.getImageData; X.getImageData=function(x,y,w,h,...r){ if(w*h>1e5) T.px++; return g.call(this,x,y,w,h,...r); }; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e.stack||e))); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await pg.goto(BASE+'lab/board.html?preset=story'); await ready(pg); return {ctx,pg}; }
const ready=pg=>pg.waitForFunction(()=>window.BD&&BD.util&&BD.UI&&BD.util.frames().length>0&&BD.S.id&&!document.getElementById('undoB').hidden);
/* the undo step of the last change is stored (and with it the safety pass ran) */
const settled=async pg=>{ await pg.evaluate(()=>{ window.__h=0; if(!window.__hOn){ window.__hOn=1; BD.on('history',()=>{ window.__h=1; }); } BD.main.findOne('.frame-bg').setAttr('tick',Math.random()); BD.changed(); }); await pg.waitForFunction(()=>window.__h===1,null,{timeout:8000}).catch(()=>{}); };
/* a fresh page state: one 1080 x 1920 frame (plus more), nothing else, everything in view; helpers in window.t */
const reset=async(pg,extra)=>{ await pg.evaluate(extra=>{ BD.select([]); BD.S.entered=null; BD.S.snap=false; BD.main.destroyChildren(); const t=window.t={};
    t.f=BD.makeFrame(0,0,1080,1920,{label:'One'}); if(extra) t.g=BD.makeFrame(1300,0,1080,1920,{label:'Two'});
    t.rect=(p,id,x,y,w,h,fill,o)=>{ const n=BD.obj('Rect',Object.assign({kind:'rect',x,y,width:w,height:h,fill},o||{})); n.id(id); p.add(n); return n; };
    t.text=(p,id,x,y,s)=>{ const n=BD.make.text(s||'Words here',{x,y,fontSize:90}); n.id(id); p.add(n); return n; };
    t.n=id=>BD.main.findOne('#'+id);
    /* can it be seen and picked with the mouse? asked of the canvas itself, with the whole board in view */
    t.pick=id=>{ const n=t.n(id); if(!n||!n.getStage()) return 'gone'; BD.view.fitRect(BD.util.wrect(n),200); BD.main.draw(); const r=n.getClientRect(); if(![r.x,r.y,r.width,r.height].every(Number.isFinite)) return 'numbers'; for(let i=0;i<15;i++) for(let j=0;j<15;j++){ const h=BD.main.getIntersection({x:r.x+r.width*(i+.5)/15,y:r.y+r.height*(j+.5)/15}); if(h&&(h===n||(n.isAncestorOf&&n.isAncestorOf(h)))) return 'ok'; } return 'lost'; };
    t.at=id=>{ const r=BD.util.wrect(t.n(id)); return [Math.round(r.x),Math.round(r.y)]; };
    t.fit=()=>BD.view.fitRect({x:-1200,y:-200,width:4000,height:2300},20);
    t.fit(); BD.emitDoc(); BD.paintUI(); },!!extra); await settled(pg); };
const scr=(pg,x,y)=>pg.evaluate(([x,y])=>{ const p=BD.util.toScreen({x,y}), r=BD.stage.container().getBoundingClientRect(); return {x:r.left+p.x,y:r.top+p.y}; },[x,y]);
/* a real mouse drag, in board units, through points */
async function drag(pg,...pts){ let p=await scr(pg,...pts[0]); await pg.mouse.move(p.x,p.y); await pg.mouse.down(); for(const q of pts.slice(1)){ p=await scr(pg,...q); await pg.mouse.move(p.x,p.y,{steps:24}); } await pg.mouse.up(); await settled(pg); }
const pick=(pg,...ids)=>pg.evaluate(ids=>ids.map(i=>t.pick(i)),ids);
const allOk=a=>a.every(x=>x==='ok');
/* a Layers row dropped on another one */
const dropRow=async(pg,from,to,where)=>{ await pg.evaluate(()=>{ document.getElementById('tabLayers').click(); BD.select([]); }); const open=id=>pg.evaluate(id=>{ const q=document.querySelector(`#layers .lr[data-id="${id}"]`); const c=q&&q.getAttribute('aria-expanded')==='false'&&q.querySelector('[data-caret]'); if(c) c.click(); },id);
  await pg.evaluate(()=>BD.UI.paintLayers()); for(const id of await pg.evaluate(()=>BD.main.find(n=>['frame','group','mask','bool'].includes(n.getAttr('kind'))).map(n=>n.id()))) await open(id);
  await pg.evaluate(([a,c,where])=>{ const A=document.querySelector(`#layers .lr[data-id="${a}"]`), C=document.querySelector(`#layers .lr[data-id="${c}"]`), r=C.getBoundingClientRect(), dt=new DataTransfer(), y=r.top+r.height*({in:.5,a:.1,b:.9}[where]);
    const ev=(el,t)=>el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.left+40,clientY:y})); ev(A,'dragstart'); ev(C,'dragover'); ev(C,'drop'); ev(A,'dragend'); },[from,to,where||'in']); await settled(pg); };

const {ctx,pg}=await page(); const cdp=await ctx.newCDPSession(pg); await cdp.send('Performance.enable');
const gc=async()=>{ for(let i=0;i<3;i++){ await cdp.send('HeapProfiler.collectGarbage'); await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))); } const m=(await cdp.send('Performance.getMetrics')).metrics, v=k=>m.find(x=>x.name===k).value; return {heap:v('JSHeapUsedSize')/1e6,nodes:v('Nodes'),lis:v('JSEventListeners'),...await pg.evaluate(()=>({...__cv}))}; };

/* ---------- 1. hours on a board, in short ---------- */
await pg.setInputFiles('#pickImg',[PHOTO,PHOTO]); await pg.waitForFunction(()=>BD.main.find('Image').length===2);
await pg.evaluate(()=>{ const [a,c]=BD.main.find('Image'); a.id('ph'); a.setAttr('fx',{bright:10,contrast:20}); BD.applyFx(a); c.setAttrs({id:'ph2',x:80,y:80,width:500,height:600}); BD.applyCrop(c); const n=BD.obj('Rect',{kind:'rect',x:300,y:1500,width:200,height:200,fill:'#c33'}); n.id('box'); BD.util.frames()[0].add(n); BD.select([n]); BD.view.fitAll(); });
await settled(pg);
const saved=()=>pg.waitForFunction(()=>document.getElementById('bSaved').textContent==='Saved',null,{timeout:10000});
await saved(); await pg.waitForFunction(async()=>!!await Studio.lab.idb.get('bthumb:'+BD.S.id),null,{polling:200});
/* a look is not worked out again when something else changes */
await pg.evaluate(()=>{ __cv.px=0; }); await pg.evaluate(()=>BD.act.nudge(1,0)); await settled(pg); await saved();
await pg.waitForFunction(()=>new Promise(r=>setTimeout(()=>r(true),1800)));   // the pause after which the list picture and the frame pictures are made
const px=await pg.evaluate(()=>__cv.px); ok('moving a box does not work out the photo looks again',px===0,px);
const g0=await gc(); const K0=await pg.evaluate(()=>{ window.__ph=t0=>BD.main.findOne('#ph'); window.__a=BD.main.findOne('#ph'); return 1; });
for(let k=0;k<6;k++){ const p=await scr(pg,400,1600); await pg.evaluate(()=>{ const n=BD.main.findOne('#box'); n.position({x:300,y:1500}); BD.select([n]); BD.view.fitAll(); });
  await pg.mouse.move(p.x,p.y); await pg.mouse.down(); await pg.mouse.move(p.x+40,p.y-30,{steps:15}); await pg.mouse.up(); await settled(pg);
  await pg.evaluate(async()=>{ await BD.undo(); await BD.redo(); BD.act.duplicate(); BD.act.del(); for(let i=0;i<20;i++) BD.view.zoomBy(i%2?1.1:1/1.1); BD.UI.openAssets('shapes'); document.getElementById('tabLayers').click(); BD.UI.exportDialog(); document.querySelectorAll('dialog[open]').forEach(d=>d.close()); BD.UI.paintProps(); const c=BD.renderFrame(BD.util.frames()[0],.3); c.width=c.height=0; }); await settled(pg); }
const g1=await gc();
ok('six rounds of work leave under 8 megapixels of unfreed canvases',g1.left-g0.left<8e6,(g1.left-g0.left)/1e6);
ok('no listeners or page elements pile up',g1.lis-g0.lis<=4&&g1.nodes-g0.nodes<200,[g0.lis,g1.lis,g0.nodes,g1.nodes]);
ok('memory does not grow',g1.heap-g0.heap<4,[g0.heap,g1.heap]);
ok('undo and redo keep the layers that did not change (the photo and its look stay)',await pg.evaluate(()=>!!window.__a.getStage()&&window.__a===BD.main.findOne('#ph')));
/* crop mode, again and again, on a photo with a look: its light copies are emptied each time */
for(let i=0;i<8;i++) await pg.evaluate(i=>{ const n=BD.main.findOne('#ph'); BD.UI.startCrop(n); document.querySelector(`#cropBar [data-ratio="${i%2?'1':'4:5'}"]`).click(); document.getElementById(i%3?'cropDone':'cropCancel').click(); },i); await settled(pg);
const g2=await gc(); ok('cropping eight times leaves under 4 megapixels of unfreed canvases, and no listeners',g2.left-g1.left<4e6&&g2.lis-g1.lis<=4,[(g2.left-g1.left)/1e6,g1.lis,g2.lis]);
/* a frame far from the start costs the same as the first one */
ok('a frame far to the right is drawn at its own size, not 12 000 px wide',await pg.evaluate(()=>{ const f=BD.makeFrame(12000,0,1080,1920); __cv.max=0; const c=BD.renderFrame(f,1), w=c.width, m=__cv.max; c.width=c.height=0; f.destroy(); return w===1080&&m<=1080*1920*1.05; }),await pg.evaluate(()=>__cv.max));
/* two undos at once, and never an empty board in between */
await pg.evaluate(()=>BD.act.nudge(5,0)); await settled(pg); await pg.evaluate(()=>BD.act.nudge(5,0)); await settled(pg);
const u=await pg.evaluate(async()=>{ const a=BD.undo(), empty=!BD.main.children.length, c=BD.undo(); await Promise.all([a,c]); return {empty,frames:BD.util.frames().length,ph:BD.main.find('#ph').length}; });
ok('two undos at once: nothing twice, and the board is never empty in between',!u.empty&&u.frames===1&&u.ph===1,u);
/* undo has a size, not only a count */
await pg.evaluate(()=>{ const p=[]; for(let i=0;i<150000;i++) p.push(i/7,Math.sin(i)*900); const n=BD.obj('Line',{kind:'pen',points:p,stroke:'#000',strokeWidth:3}); n.id('big'); BD.util.frames()[0].add(n); n.visible(false); }); await settled(pg);
for(let i=0;i<14;i++){ await pg.evaluate(()=>{ const n=BD.main.findOne('#box'); n.x(n.x()+1); }); await settled(pg); }
const hi=await pg.evaluate(()=>BD.histInfo?{...BD.histInfo(),one:BD.docJson().length}:null); ok('undo steps of a very big drawing stay under 45 MB (and at least 12 stay)',!!hi&&(hi.chars<45e6||hi.n<=12)&&hi.n>=12,hi);
await pg.evaluate(()=>BD.main.findOne('#big').destroy()); await settled(pg);
/* photos nobody uses any more */
await pg.evaluate(()=>{ BD.IMG_KEEP=0; BD.IMG_GAP=0; window.__n=BD.IMGS.size; BD.select([BD.main.findOne('#ph2')]); BD.act.del(); }); await settled(pg);
const letGo=await pg.waitForFunction(()=>[...BD.IMGS.keys()].filter(k=>!k.startsWith('brand:')).length===1,null,{timeout:4000}).then(()=>true,()=>false); ok('a deleted photo leaves the memory',letGo,await pg.evaluate(()=>[...BD.IMGS.keys()]));
await pg.evaluate(async()=>{ await BD.undo(); await BD.undo(); }); ok('undo brings its picture back',await pg.waitForFunction(()=>{ const n=BD.main.findOne('#ph2'); return !!n&&!!n.image()&&n.image().width>10; },null,{timeout:5000}).then(()=>true,()=>false));

/* ---------- 2. nothing gets lost ---------- */
/* several at once: the words' middle reaches the frame first, the big photo after them */
await reset(pg); await pg.evaluate(()=>{ t.rect(BD.main,'pic',-1100,300,900,1200,'#7a5'); t.text(BD.main,'wd',-560,700); BD.select([t.n('pic'),t.n('wd')]); });
await drag(pg,[-1000,1200],[60,1200]); let r=await pick(pg,'wd','pic');
ok('a photo and the words on it dragged into a frame: the words stay on top',allOk(r)&&await pg.evaluate(()=>t.n('wd').getParent()===t.f&&t.n('pic').getParent()===t.f&&t.n('wd').zIndex()>t.n('pic').zIndex()),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(BD.main,'pic',-1100,300,900,1200,'#7a5'); t.text(BD.main,'wd',-1000,700); t.rect(BD.main,'dot',-950,900,90,90,'#c33'); BD.select([t.n('wd'),t.n('dot'),t.n('pic')]); });
await drag(pg,[-400,1300],[660,1300]); r=await pick(pg,'wd','dot','pic'); ok('picked in another order: still the same order in the frame',allOk(r),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'pic',100,300,900,1200,'#7a5'); t.text(t.f,'wd',300,700); BD.select([t.n('pic')]); });
await drag(pg,[200,1300],[-800,1300],[210,1300]); r=await pick(pg,'wd'); ok('dragged out of its frame and back in one go: it goes back under the words',allOk(r),r);
/* a thing in a group, a masked thing */
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',100,300,200,200,'#7a5'); t.rect(t.f,'c',400,300,200,200,'#c33'); BD.select([t.n('a'),t.n('c')]); BD.act.group(); BD.S.sel[0].id('gr'); BD.S.entered=t.n('gr'); BD.select([t.n('a')]); t.fit(); });
await drag(pg,[200,400],[-500,400]); r=await pick(pg,'a','c'); ok('one thing of a group dragged off the frame is on the board, not clipped away',allOk(r)&&await pg.evaluate(()=>t.at('a')[0]<-500),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'pic',100,300,500,500,'#7a5'); t.rect(t.f,'shp',200,400,300,300,'#000'); BD.select([t.n('pic'),t.n('shp')]); BD.tools.mask(); BD.S.sel[0].id('mk'); BD.S.entered=t.n('mk'); BD.select([t.n('pic')]); t.fit(); });
await drag(pg,[350,550],[350,1600]); r=await pick(pg,'pic'); ok('a masked photo dragged out of its mask shows again',allOk(r),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'pic',100,300,500,500,'#7a5'); t.rect(t.f,'shp',200,400,300,300,'#000'); BD.select([t.n('pic'),t.n('shp')]); BD.tools.mask(); BD.S.sel[0].id('mk'); });
await dropRow(pg,'shp',await pg.evaluate(()=>t.f.id())); r=await pick(pg,'shp','pic'); ok('Layers: the mask shape pulled out of its mask shows, and so does the photo',allOk(r),r);
/* Layers */
await reset(pg,true); await pg.evaluate(()=>{ t.rect(t.f,'a',100,300,200,200,'#7a5'); t.rect(BD.main,'c',-900,300,200,200,'#c33'); });
await dropRow(pg,'a',await pg.evaluate(()=>t.g.id())); await dropRow(pg,'c',await pg.evaluate(()=>t.g.id())); r=await pick(pg,'a','c');
ok('Layers: dropped on another frame, it lands where that frame shows it',allOk(r)&&await pg.evaluate(()=>t.n('a').getParent()===t.g&&t.at('a')[0]===1400&&t.n('c').getParent()===t.g),[r,await pg.evaluate(()=>[t.at('a'),t.at('c')])]);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',100,300,200,200,'#7a5'); t.rect(t.f,'c',200,400,200,200,'#c33'); t.text(t.f,'wd',300,900); BD.select([t.n('a'),t.n('c')]); BD.bool.make('union'); BD.S.sel[0].id('bo'); });
await dropRow(pg,'wd','bo'); r=await pick(pg,'wd'); ok('Layers: words dropped on combined shapes are not swallowed',allOk(r),r);
/* arrow keys, typed places, sizes */
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',10,300,40,40,'#7a5'); BD.select([t.n('a')]); }); await pg.focus('body'); for(let i=0;i<7;i++) await pg.keyboard.press('Shift+ArrowLeft'); await settled(pg);
r=await pick(pg,'a'); ok('arrow keys past the edge of the frame: it is on the board, in that place',allOk(r)&&await pg.evaluate(()=>t.at('a')[0]===-60),[r,await pg.evaluate(()=>t.at('a'))]);
await reset(pg); await pg.evaluate(()=>{ const n=t.rect(BD.main,'a',-60,300,40,40,'#7a5'); n.moveToBottom(); BD.select([n]); }); for(let i=0;i<9;i++) await pg.keyboard.press('Shift+ArrowRight'); await settled(pg);
r=await pick(pg,'a'); ok('arrow keys onto a frame: it is in front of it',allOk(r),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',300,300,200,200,'#7a5'); BD.select([t.n('a')]); }); await pg.fill('#props input[data-k="x"]','5000'); await pg.press('#props input[data-k="x"]','Enter'); await settled(pg);
r=await pick(pg,'a'); ok('X typed far outside the frame: still there to pick',allOk(r),r);
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',700,300,200,200,'#7a5'); BD.select([t.f]); }); await settled(pg); await pg.fill('#props input[data-k="w"]','500'); await pg.press('#props input[data-k="w"]','Enter'); await settled(pg);
r=await pick(pg,'a'); ok('a frame made smaller: what falls outside goes to the board',allOk(r)&&await pg.evaluate(()=>t.at('a')[0]===700),r);
await pg.evaluate(async()=>{ await BD.undo(); }); r=await pick(pg,'a'); ok('and undo keeps it in sight',allOk(r),r);
/* frames over things */
await reset(pg); await pg.evaluate(()=>{ const n=t.rect(BD.main,'a',-600,300,200,200,'#7a5'); n.moveToBottom(); BD.select([t.f]); }); await drag(pg,[500,900],[-400,900]); r=await pick(pg,'a');
ok('a frame moved over a loose thing does not bury it',allOk(r)&&await pg.evaluate(()=>t.at('a')[0]===-600),r);
await reset(pg,true); await pg.evaluate(()=>{ t.g.position({x:1160,y:0}); t.rect(t.g,'a',100,300,200,200,'#7a5'); BD.select([t.f]); BD.act.duplicate(); }); await settled(pg); r=await pick(pg,'a'); ok('a copied frame does not land on the frame beside it',allOk(r),r);
await reset(pg); await pg.evaluate(()=>{ const p=t.rect(t.f,'bg',0,0,1080,1920,'#123',{isBg:true,locked:true}); t.rect(t.f,'a',300,300,200,200,'#7a5'); BD.select([t.n('a')]); BD.act.order('back'); }); await settled(pg);
r=await pick(pg,'a'); ok('Send to back stays above a locked background',allOk(r),r); await pg.evaluate(()=>{ BD.act.order('down'); }); await settled(pg); r=await pick(pg,'a'); ok('Send backward too',allOk(r),r);
/* copy and paste */
await reset(pg,true); await pg.evaluate(async()=>{ t.rect(t.f,'a',300,300,200,200,'#7a5'); BD.select([t.n('a')]); BD.copy(); BD.view.zoomAt(1.7,{x:10,y:10}); BD.select([]); await BD.paste(); BD.S.sel[0].id('p1'); }); await settled(pg);
ok('copy, zoom, paste: the copy is beside the original, at the same size',await pg.evaluate(()=>{ const r=BD.util.wrect(t.n('p1')); return Math.abs(r.x-324)<1&&Math.abs(r.y-324)<1&&Math.abs(r.width-200)<1; }),await pg.evaluate(()=>BD.util.wrect(t.n('p1'))));
await pg.evaluate(async()=>{ const n=t.rect(BD.main,'far',6000,300,200,200,'#c33'); BD.select([n]); BD.copy(); BD.act.del(); BD.select([]); t.fit(); BD.view.fitRect({x:1300,y:0,width:1080,height:1920}); await BD.paste(); BD.S.sel[0].id('p2'); }); await settled(pg);
r=await pick(pg,'p2'); ok('pasted from the board into a frame: inside it, in sight',allOk(r)&&await pg.evaluate(()=>t.n('p2').getParent()===t.g),r);
/* still right: hidden and see-through frames, big things, a turned and flipped thing */
await reset(pg,true); await pg.evaluate(()=>{ t.g.visible(false); t.rect(t.f,'big',-400,-300,1900,2500,'#7a5'); t.rect(t.f,'tu',300,900,200,300,'#c33',{rotation:33,scaleX:-1}); BD.select([t.n('tu')]); t.fit(); window.__b=BD.util.wrect(t.n('tu')); }); const mid=await pg.evaluate(()=>[__b.x+__b.width/2,__b.y+__b.height/2]);
await drag(pg,mid,[mid[0]+1500,mid[1]]); r=await pick(pg,'tu','big'); ok('a turned, flipped thing dropped where a hidden frame is stays on the board',allOk(r)&&await pg.evaluate(()=>t.n('tu').getParent()===BD.main&&Math.abs(BD.util.wrect(t.n('tu')).width-__b.width)<1),r);
/* a flat line stretched with its handles */
await reset(pg); await pg.evaluate(()=>{ const n=BD.obj('Line',{kind:'line',x:200,y:800,points:[0,0,400,0],stroke:'#c33',strokeWidth:12,hitStrokeWidth:30}); n.id('ln'); t.f.add(n); BD.select([n]); }); { const h=await pg.evaluate(()=>{ const a=BD.tr.findOne('.middle-right').getClientRect(), o=BD.stage.container().getBoundingClientRect(); return {x:o.left+a.x+a.width/2,y:o.top+a.y+a.height/2}; }); await pg.mouse.move(h.x,h.y); await pg.mouse.down(); await pg.mouse.move(h.x+60,h.y+3,{steps:8}); await pg.mouse.up(); await settled(pg); } r=await pick(pg,'ln'); ok('a flat line keeps its shape when it is stretched',allOk(r),r);

/* the layer list brings you to it */
await reset(pg); await pg.evaluate(()=>{ t.rect(t.f,'a',300,300,200,200,'#7a5'); t.rect(t.f,'c',250,250,400,400,'#c33'); t.rect(BD.main,'far',9000,300,200,200,'#7a5'); t.rect(t.f,'hid',300,1200,200,200,'#7a5').visible(false); document.getElementById('tabLayers').click(); BD.UI.paintLayers(); });
const row=id=>pg.click(`#layers .lr[data-id="${id}"] .lr-n`), note=()=>pg.evaluate(()=>document.getElementById('bToast').hidden?'':document.getElementById('bToast').textContent);
await row('far'); ok('a layer far away: the view goes to it',await pg.evaluate(()=>{ const r=t.n('far').getClientRect(); return r.x>=0&&r.y>=0&&r.x+r.width<=BD.stage.width()&&r.y+r.height<=BD.stage.height()&&BD.S.sel[0]===t.n('far'); }));
await row('a'); const n1=await note(); await pg.click('#tUndo',{timeout:3000}).catch(()=>{}); await settled(pg); r=await pick(pg,'a'); ok('a covered layer: a note says so and one tap brings it to the front',/covers/.test(n1)&&allOk(r),[n1,r]);
await row('hid'); const n2=await note(); await pg.click('#tUndo',{timeout:3000}).catch(()=>{}); await settled(pg); r=await pick(pg,'hid'); ok('a hidden layer: one tap shows it',/hidden/.test(n2)&&allOk(r),[n2,r]);

/* ---------- 3. old boards ---------- */
const open=async(id,nodes)=>{ await pg.evaluate(async([id,nodes])=>{ await Studio.lab.idb.put('board:'+id,JSON.stringify({v:1,name:'Old',nodes})); },[id,nodes]); await pg.goto(BASE+'lab/board.html?id='+id); await ready(pg); await pg.waitForFunction(id=>BD.S.id===id&&document.getElementById('bName').value==='Old',id);
  await pg.evaluate(()=>{ window.t={n:id=>BD.main.findOne('#'+id)}; }); };
const R=(id,x,y,o)=>({c:'Rect',a:Object.assign({id,name:'obj',kind:'rect',x,y,width:200,height:200,fill:'#77aa55'},o||{})}), F=(id,x,k,o)=>({c:'Group',a:Object.assign({id,kind:'frame',label:id,fw:1080,fh:1920,x,y:0,clipX:0,clipY:0,clipWidth:1080,clipHeight:1920},o||{}),k:[{c:'Rect',a:{name:'frame-bg',width:1080,height:1920,fill:'#ffffff'}},...k]});
const bgTop=F('f3',2600,[R('d',100,100)]); bgTop.k.reverse(); const noBg=F('f4',3900,[R('e',100,100)]); noBg.k.shift();
await open('oldlost',[R('behind',200,300),F('f1',0,[R('out',4000,300),R('zero',300,300,{scaleX:0,scaleY:0}),R('fine',500,900,{rotation:20})]),F('f2',1300,[{c:'Group',a:{id:'mk',name:'obj',kind:'mask',clipX:0,clipY:0,clipWidth:10,clipHeight:10,x:0,y:0},k:[R('m',300,300)]},{c:'Group',a:{id:'none',name:'obj',kind:'group'},k:[]},R('ms',600,300,{isMask:true,opacity:0,maskOpacity:1})]),bgTop,noBg]);
const heal=await pg.evaluate(()=>{ const pick=id=>{ const n=t.n(id); if(!n) return 'gone'; BD.view.fitRect(BD.util.wrect(n),200); BD.main.draw(); const r=n.getClientRect(); for(let i=0;i<15;i++) for(let j=0;j<15;j++){ const h=BD.main.getIntersection({x:r.x+r.width*(i+.5)/15,y:r.y+r.height*(j+.5)/15}); if(h&&(h===n||(n.isAncestorOf&&n.isAncestorOf(h)))) return 'ok'; } return 'lost'; };
  const r=BD.util.wrect(t.n('out')); return {st:Object.fromEntries(['behind','out','zero','fine','m','ms','d','e'].map(i=>[i,pick(i)])),out:Math.round(r.x),empty:!!t.n('none'),bg:BD.util.frames().every(f=>BD.util.frameBg(f)&&BD.util.frameBg(f).zIndex()===0)}; });
ok('an old board with lost things opens healed: all of them can be seen and picked',allOk(Object.values(heal.st)),heal.st); ok('the one outside its frame keeps its place; empty groups go; backgrounds are at the bottom',heal.out===4000&&!heal.empty&&heal.bg,heal);
const good=[F('g1',0,[R('a',-150,300),R('b2',500,900,{rotation:20,scaleX:-1}),{c:'Text',a:{id:'w',name:'obj',kind:'text',text:'Words',fontSize:90,x:100,y:1200,fill:'#000'}}]),R('loose',-500,300),R('edge',1000,500)];
await open('oldgood',good); const same=await pg.evaluate(()=>JSON.parse(BD.docJson()).nodes.map(function f(o){ return [o.a.id,o.a.x||0,o.a.y||0,o.a.rotation||0,o.a.scaleX||1,(o.k||[]).map(f)]; }));
const want=good.map(function f(o){ return [o.a.id,o.a.x||0,o.a.y||0,o.a.rotation||0,o.a.scaleX||1,(o.k||[]).map(f)]; }); ok('a good old board opens exactly as it was (places, order, frames)',JSON.stringify(same)===JSON.stringify(want),same);

ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0);
