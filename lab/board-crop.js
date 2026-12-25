/* Board: cropping a photo, like Figma and Canva.
   BD.photo = the crop window of a photo (what part of the picture shows): a side handle cuts its own side, the other three stay put.
   Crop mode (double-click / double-tap / Crop): the whole picture shows dimmed around the bright window. Sides and corners cut, a drag moves
   the picture under the window, "Picture size" makes the picture bigger inside it. Wheel and pinch only ever zoom the canvas.
   A window is saved as cropZ + focX/focY (or cropBox on a stretched picture), see applyCrop in board.js. */
(function(){
const BD=window.BD, L=Studio.lab, U=BD.util, S=BD.S, UI=BD.UI, tr=BD.tr;
const $=id=>document.getElementById(id);
const {kind,isLocked,clamp}=U;
const isPic=n=>!!n&&(kind(n)==='image'||kind(n)==='asset');
const picOf=n=>BD.IMGS.get(n.getAttr('imgId'));
const COARSE=matchMedia('(pointer:coarse)').matches;
const MIN=8;   // the smallest window, in canvas pixels

/* ---------- the window ---------- */
/* show the window win {x,y,w,h} (picture pixels) at sx, sy canvas pixels per picture pixel */
function put(n,im,win,sx,sy){ const W=win.w*sx, H=win.h*sy;
  if(Math.abs(sx/sy-1)*Math.max(W,H)<.5){ const z=Math.max(sx,sy)/Math.max(W/im.w,H/im.h), fx=im.w-win.w, fy=im.h-win.h;
    n.setAttrs({width:W,height:H,cropZ:z>1+1e-9?z:1,focX:fx>1e-6?clamp(win.x/fx,0,1):.5,focY:fy>1e-6?clamp(win.y/fy,0,1):.5,stretch:undefined,cropBox:undefined}); }
  else n.setAttrs({width:W,height:H,cropZ:1,focX:.5,focY:.5,stretch:true,cropBox:[win.x/im.w,win.y/im.h,win.w/im.w,win.h/im.h]});
  BD.applyCrop(n); }
/* the size of a photo goes into its width and height (its scale only keeps a flip) */
function flat(n){ const sx=n.scaleX(), sy=n.scaleY(); if(Math.abs(sx)!==1||Math.abs(sy)!==1) n.setAttrs({width:n.width()*Math.abs(sx),height:n.height()*Math.abs(sy),scaleX:Math.sign(sx)||1,scaleY:Math.sign(sy)||1}); }
/* everything needed to cut a photo from where it is now */
function read(n){ const im=picOf(n); if(!im||!im.w) return null; flat(n); const c=n.crop(); if(!c||!(c.width>0)) return null;
  return {n,im,T:n.getTransform().copy(),ox:n.offsetX(),oy:n.offsetY(),c:{x:c.x,y:c.y,w:c.width,h:c.height},sx:n.width()/c.width,sy:n.height()/c.height}; }
/* a new window, placed so the picture itself does not move */
function place(g,win){ const p=g.T.point({x:g.ox+(win.x-g.c.x)*g.sx,y:g.oy+(win.y-g.c.y)*g.sy}); g.n.position(p); put(g.n,g.im,win,g.sx,g.sy); }
/* a small copy of the picture with its look on it, so a crop shows the look without filtering the full photo at every step */
function look(n,max){ if(U.isVid(n)&&window.StudioVideoLayers){ const s=StudioVideoLayers.source(n); if(s){ const c=document.createElement('canvas'); c.width=s.w; c.height=s.h; c.getContext('2d').drawImage(s.el,0,0,s.w,s.h); return {el:c,made:true}; } }   // a video stands still while it is cropped
  const im=picOf(n), k=Math.min(1,max/Math.max(im.w,im.h)), w=Math.max(1,Math.round(im.w*k)), h=Math.max(1,Math.round(im.h*k)); let base=im.el, made=false;
  try{ if(k<1){ base=L.stepDown(im.el,w,h); made=true; } if(!BD.hasFx(n)) return {el:base,made};
    const t=new Konva.Image({image:base,width:w,height:h,kind:'image',fx:{...n.getAttr('fx'),vignette:0,noise:0}}); BD.applyFx(t); if(!(t.filters()||[]).length){ t.destroy(); return {el:base,made}; }
    t.cache({pixelRatio:1}); const c=BD.tidy(()=>t.toCanvas({x:0,y:0,width:w,height:h,pixelRatio:1})); t.clearCache(); t.destroy(); if(made) base.width=base.height=0; return {el:c,made:true};
  }catch(_){ return {el:im.el,made:false}; } }
const drop=l=>{ if(l&&l.made&&l.el) l.el.width=l.el.height=0; };

const P=BD.photo={
  /* a picture that only counts as stretched because of rounding becomes a normal photo, so filling a frame never squashes it */
  plain(n){ if(!n.getAttr('stretch')) return; const g=read(n); if(g&&Math.abs(g.sx/g.sy-1)*Math.max(n.width(),n.height())<.5) put(n,g.im,g.c,g.sx,g.sy); },
  /* the whole picture again, at the size it has now */
  reset(n){ const g=read(n); if(g) place(g,{x:0,y:0,w:g.im.w,h:g.im.h}); },
  /* one side handle of one photo, at every step: the side goes where the finger is (worked out here, not from the handles' stretch,
     so turned and flipped photos cut the side that is held) */
  bake(n){ if(!G||G.n!==n) return false; const c=G.c, w={...c}, s=G.side, X=s==='left'||s==='right', p=BD.stage.getPointerPosition();
    if(p){ let a={x:G.h0.x+p.x-G.p0.x,y:G.h0.y+p.y-G.p0.y}; const f=tr.anchorDragBoundFunc&&tr.anchorDragBoundFunc(); if(f) a=f(a,a)||a; const q=G.M.copy().invert().point(a), v=X?c.x+(q.x-G.ox)/G.sx:c.y+(q.y-G.oy)/G.sy;
      const r=c.x+c.w, b=c.y+c.h, mw=Math.min(c.w,MIN/G.sx), mh=Math.min(c.h,MIN/G.sy);
      if(s==='right') w.w=clamp(v,c.x+mw,G.im.w)-c.x; if(s==='left'){ w.x=clamp(v,0,r-mw); w.w=r-w.x; } if(s==='bottom') w.h=clamp(v,c.y+mh,G.im.h)-c.y; if(s==='top'){ w.y=clamp(v,0,b-mh); w.h=b-w.y; } }
    n.setAttrs(G.keep); place(G,w); G.show(); return true; },
  baked(){ if(!G) return; const g=G; G=null; g.n.image(g.im.el); BD.applyCrop(g.n); drop(g.look); }
};
let G=null;
tr.on('transformstart.photo',()=>{ G=null; const n=tr.nodes()[0], a=tr.getActiveAnchor()||'', m=/^middle-|-center$/.test(a);
  if(tr.nodes().length!==1||!m||!isPic(n)) return; const g=read(n); if(!g) return; g.keep={rotation:n.rotation(),scaleX:n.scaleX(),scaleY:n.scaleY(),skewX:n.skewX(),skewY:n.skewY()};
  g.M=n.getParent().getAbsoluteTransform().copy().multiply(g.T); g.p0={...(BD.stage.getPointerPosition()||{x:0,y:0})}; const W=n.width(), H=n.height(), at={left:[0,H/2],right:[W,H/2],top:[W/2,0],bottom:[W/2,H]}, h=tr.findOne('.'+a).getAbsolutePosition(); let near=Infinity;
  for(const s in at){ const q=g.M.point({x:g.ox+at[s][0],y:g.oy+at[s][1]}), d=Math.hypot(q.x-h.x,q.y-h.y); if(d<near){ near=d; g.side=s; g.h0=q; } }   /* the photo's own side: on a flipped photo Konva's handle names are turned round */
  if(n.isCached()){ g.look=look(n,1400); n.clearCache(); }   /* a photo with a look is a cached picture: draw the light copy while the side moves */
  g.show=()=>{ if(!g.look) return; const c=n.crop(), k=g.look.el.width/g.im.w; n.image(g.look.el); n.crop({x:c.x*k,y:c.y*k,width:c.width*k,height:c.height*k}); };
  G=g; });
/* fingers: a 44px grab area around every handle (when the box is big enough to leave room to move it) */
if(COARSE&&tr.anchorStyleFunc) tr.anchorStyleFunc(a=>{ const w=Math.abs(tr.width()), h=Math.abs(tr.height()); a.hitStrokeWidth(Math.min(w,h)>=132?Math.max(10,44-a.width()):10); });

/* ---------- crop mode ---------- */
const pad=$('cropPad'), bar=$('cropBar'), size=$('cropSize'), wrap=BD.wrap;
const RATIOS={free:0,'1':1,'4:5':4/5,'9:16':9/16};
const KEEP=['x','y','width','height','scaleX','scaleY','cropZ','focX','focY','stretch','cropBox'];
const grab=n=>{ const o={}; KEEP.forEach(k=>{ o[k]=n.getAttr(k); }); return o; };
let C=null;   /* {n,im,T,look,px,py,sx,sy (the picture: place and scale), win {x,y,w,h}, base, ratio, was} in the photo's own units when crop mode opened */
UI.cropping=()=>!!C;
BD.on('crop',n=>UI.startCrop(n));

/* the photo's own units ↔ the screen */
const M=()=>C.n.getParent().getAbsoluteTransform().copy().multiply(C.T);
const scr=(x,y)=>M().point({x:x+C.ox,y:y+C.oy});
const loc=p=>{ const q=M().invert().point(p); return {x:q.x-C.ox,y:q.y-C.oy}; };
const kxy=()=>{ const m=M().getMatrix(); return {x:Math.hypot(m[0],m[1])||1,y:Math.hypot(m[2],m[3])||1}; };
const picRect=()=>({x:C.px,y:C.py,w:C.im.w*C.sx,h:C.im.h*C.sy});
const here=e=>{ const r=BD.stage.container().getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; };

/* the dimmed picture, the bright window and its handles, over everything else (never exported) */
const over=new Konva.Shape({listening:false,visible:false,sceneFunc(ctx){ if(!C||!C.n.getStage()) return; const c=ctx._context, p=picRect(), w=C.win, dpr=BD.ui.getCanvas().getPixelRatio(), m=M().getMatrix();
  c.save(); c.setTransform(dpr,0,0,dpr,0,0); c.transform(...m); c.translate(C.ox,C.oy); c.imageSmoothingQuality='high';
  c.save(); c.beginPath(); c.rect(p.x,p.y,p.w,p.h); c.rect(w.x,w.y,w.w,w.h); c.clip('evenodd'); c.drawImage(C.look.el,p.x,p.y,p.w,p.h); c.fillStyle='rgba(12,12,14,.58)'; c.fillRect(p.x,p.y,p.w,p.h); c.restore();
  c.save(); c.beginPath(); c.rect(w.x,w.y,w.w,w.h); c.clip(); c.drawImage(C.look.el,p.x,p.y,p.w,p.h); c.restore(); c.restore();
  /* frame and handles in screen pixels */
  const q=[scr(w.x,w.y),scr(w.x+w.w,w.y),scr(w.x+w.w,w.y+w.h),scr(w.x,w.y+w.h)], len=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y), to=(a,b,d)=>{ const l=len(a,b)||1; return {x:a.x+(b.x-a.x)/l*d,y:a.y+(b.y-a.y)/l*d}; }, mid=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  c.save(); c.setTransform(dpr,0,0,dpr,0,0); c.lineCap='round'; c.lineJoin='round';
  const line=(pts,lw,col)=>{ c.beginPath(); pts.forEach((a,i)=>i?c.lineTo(a.x,a.y):c.moveTo(a.x,a.y)); c.lineWidth=lw; c.strokeStyle=col; c.stroke(); }, both=(pts,lw)=>{ line(pts,lw+2.5,'rgba(0,0,0,.45)'); line(pts,lw,'#fff'); };
  if(D&&D.type!=='pan'&&D.moved) for(const t of [1/3,2/3]){ line([mid(q[0],q[1],t),mid(q[3],q[2],t)],1,'rgba(255,255,255,.55)'); line([mid(q[0],q[3],t),mid(q[1],q[2],t)],1,'rgba(255,255,255,.55)'); }
  both([q[0],q[1],q[2],q[3],q[0]],1.5);
  for(let i=0;i<4;i++){ const a=q[i], b=q[(i+1)%4], z=q[(i+3)%4], l=len(a,b); both([to(a,z,Math.min(18,len(a,z)/3)),a,to(a,b,Math.min(18,l/3))],4); if(l>84){ const h=mid(a,b,.5); both([to(h,a,11),to(h,b,11)],4); } }
  c.restore(); }});
BD.ui.add(over);

function draw(){ if(!C) return; BD.main.batchDraw(); BD.ui.batchDraw(); }
/* the picture must always fill the window */
function hold(){ const p=picRect(), w=C.win; C.px=clamp(C.px,w.x+w.w-p.w,w.x); C.py=clamp(C.py,w.y+w.h-p.h,w.y); }
function live(){ const w=C.win; C.n.position(C.T.point({x:C.ox+w.x,y:C.oy+w.y})); put(C.n,C.im,{x:clamp((w.x-C.px)/C.sx,0,C.im.w),y:clamp((w.y-C.py)/C.sy,0,C.im.h),w:Math.min(C.im.w,w.w/C.sx),h:Math.min(C.im.h,w.h/C.sy)},C.sx,C.sy); draw(); tools(); }
const zoomNow=()=>1/Math.max(C.win.w/(C.im.w*C.sx),C.win.h/(C.im.h*C.sy));   // 1 = the picture just fills the window
function tools(){ const z=zoomNow(); if(document.activeElement!==size||!C.sizing){ size.max=Math.max(5,Math.ceil(z)); size.value=z; } const p=picRect(), w=C.win; $('cropReset').disabled=Math.abs(p.w-w.w)<.5&&Math.abs(p.h-w.h)<.5;
  bar.querySelectorAll('[data-ratio]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ratio===C.ratio))); }
/* bring the window (and the picture, when it is not much bigger) into view if a handle can't be reached */
function seen(){ const box=(x,y,w,h)=>{ const q=[scr(x,y),scr(x+w,y),scr(x+w,y+h),scr(x,y+h)], xs=q.map(a=>a.x), ys=q.map(a=>a.y); return {x:Math.min(...xs),y:Math.min(...ys),r:Math.max(...xs),b:Math.max(...ys)}; };
  const W=wrap.clientWidth, H=wrap.clientHeight, top=S.rulers?44:24, bot=H-bar.offsetHeight-28, side=26, w=box(C.win.x,C.win.y,C.win.w,C.win.h);
  const small=Math.min(w.r-w.x,w.b-w.y)<56; if(!small&&w.x>=side&&w.r<=W-side&&w.y>=top&&w.b<=bot) return;
  const p=picRect(), a=box(p.x,p.y,p.w,p.h), use=(a.r-a.x)<=(w.r-w.x)*2.5&&(a.b-a.y)<=(w.b-w.y)*2.5?a:w, k0=BD.stage.scaleX();
  const k=clamp(k0*Math.min((W-2*side)/(use.r-use.x),(bot-top)/(use.b-use.y)),.02,8), cx=((use.x+use.r)/2-BD.stage.x())/k0, cy=((use.y+use.b)/2-BD.stage.y())/k0; BD.view.set(W/2-cx*k,(top+bot)/2-cy*k,k); }

let openedAt=0;
UI.startCrop=n=>{ if(C) end(true); if(!isPic(n)||isLocked(n)||!n.getStage()) return; if(BD.editing()) BD.commitEdit(); if(BD.flushHist) BD.flushHist();
  const was=grab(n), g=read(n); if(!g){ n.setAttrs(was); return; }
  if(U.isVid(n)&&BD.video){ BD.video.close(); StudioVideoLayers.handle(n).hold(); }
  C={n,im:g.im,T:g.T,ox:g.ox,oy:g.oy,sx:g.sx,sy:g.sy,px:-g.c.x*g.sx,py:-g.c.y*g.sy,win:{x:0,y:0,w:n.width(),h:n.height()},ratio:'free',was,look:look(n,1600)};
  C.base={...C.win}; C.start=JSON.stringify([C.px,C.py,C.sx,C.win]); if(n.isCached()) n.clearCache(); openedAt=Date.now(); D=null; pts.clear();
  if(innerWidth<900){ UI.panel('L',false); UI.panel('R',false); }
  UI.navOn('bCrop',true,()=>end(true)); BD.select([n]); tr.nodes([]); $('qbar').hidden=true; wrap.classList.add('cropping'); bar.hidden=false; pad.hidden=false; over.visible(true); over.moveToTop(); BD.hoverNode&&BD.hoverNode(null); tools(); seen(); draw(); };
function end(ok){ if(!C) return; const c=C, n=c.n; C=null; D=null; UI.navOn('bCrop',false); wrap.classList.remove('cropping'); bar.hidden=true; pad.hidden=true; over.visible(false); BD.badge(true); BD.ui.batchDraw(); drop(c.look); if(U.isVid(n)&&window.StudioVideoLayers) StudioVideoLayers.handle(n).free();
  if(!n.getStage()){ return; }   /* it was taken away under us (undo, or someone else on the board) */
  const same=c.start===JSON.stringify([c.px,c.py,c.sx,c.win]); if(!ok||same){ n.setAttrs(c.was); BD.applyCrop(n); }
  BD.applyFx(n); BD.main.batchDraw(); BD.select([n]); if(ok&&!same){ BD.changed(); BD.emitDoc(); } }
UI.endCrop=end;
$('cropDone').onclick=()=>end(true); $('cropCancel').onclick=()=>end(false);
$('cropReset').onclick=()=>{ if(!C) return; C.ratio='free'; const p=picRect(); C.win={...p}; C.base={...p}; live(); seen(); };
size.addEventListener('input',()=>{ if(!C) return; C.sizing=true; const f=Math.max(1,+size.value)/zoomNow(), w=C.win, cx=w.x+w.w/2, cy=w.y+w.h/2; C.px=cx-(cx-C.px)*f; C.py=cy-(cy-C.py)*f; C.sx*=f; C.sy*=f; hold(); live(); });
size.addEventListener('change',()=>{ if(C) C.sizing=false; });
/* on a photo turned on its side the shape is the one you see */
const ratioOf=()=>{ const r=RATIOS[C.ratio]||0, a=Math.abs(C.n.getAbsoluteRotation()%180); return r&&a>45&&a<135?1/r:r; };
bar.addEventListener('click',e=>{ const b=e.target.closest('[data-ratio]'); if(!b||!C) return; C.ratio=b.dataset.ratio; const r=ratioOf(), o=C.base; if(r){ const k=kxy(), rr=r*k.y/k.x, w=Math.min(o.w,o.h*rr), h=w/rr; C.win={x:o.x+(o.w-w)/2,y:o.y+(o.h-h)/2,w,h}; } else C.win={...o}; hold(); live(); });

/* what is under the pointer: a side, a corner, the window, the picture or nothing. Fingers get 44px, half of it outside */
function hit(p,touch){ const q=loc(p), k=kxy(), w=C.win, W=w.w*k.x, H=w.h*k.y, a=(q.x-w.x)*k.x, b=(q.y-w.y)*k.y, R=touch?22:9, ix=Math.min(R,W/4), iy=Math.min(R,H/4), ex=2*R-ix, ey=2*R-iy;
  if(a>-ex&&a<W+ex&&b>-ey&&b<H+ey){ const l=Math.abs(a)<Math.abs(a-W), t=Math.abs(b)<Math.abs(b-H), x=l?(a<ix?'l':''):(a>W-ix?'r':''), y=t?(b<iy?'t':''):(b>H-iy?'b':''); if(x||y) return y+x; return 'in'; }
  const o=picRect(); return q.x>=o.x&&q.x<=o.x+o.w&&q.y>=o.y&&q.y<=o.y+o.h?'pic':'out'; }
function cursor(h){ if(h==='in'||h==='pic') return 'move'; if(h==='out') return 'default'; const q=C.win, m=scr(q.x+q.w/2,q.y+q.h/2), x=/l/.test(h)?q.x:/r/.test(h)?q.x+q.w:q.x+q.w/2, y=/t/.test(h)?q.y:/b/.test(h)?q.y+q.h:q.y+q.h/2, s=scr(x,y); let d=Math.atan2(s.y-m.y,s.x-m.x); if(h.length===1){ const u=scr(q.x+q.w,q.y), v=scr(q.x,q.y); d=Math.atan2(u.y-v.y,u.x-v.x)+(/[tb]/.test(h)?Math.PI/2:0); } else { const u=scr(q.x+q.w,q.y), v=scr(q.x,q.y), f=scr(q.x,q.y+q.h), n1=t=>{ const l=Math.hypot(t.x,t.y)||1; return {x:t.x/l,y:t.y/l}; }, e1=n1({x:u.x-v.x,y:u.y-v.y}), e2=n1({x:f.x-v.x,y:f.y-v.y}), i=/r/.test(h)?1:-1, j=/b/.test(h)?1:-1; d=Math.atan2(e1.y*i+e2.y*j,e1.x*i+e2.x*j); }
  return ['ew-resize','nwse-resize','ns-resize','nesw-resize'][((Math.round(d/(Math.PI/4))%4)+4)%4]; }
/* one side or corner: only what is held moves, never past the edge of the picture */
function cut(h,dx,dy,o,keep){ const p=picRect(), k=kxy(), mw=Math.min(o.w,MIN), mh=Math.min(o.h,MIN), L0=p.x, R0=p.x+p.w, T0=p.y, B0=p.y+p.h, l=/l/.test(h), r=/r/.test(h), t=/t/.test(h), b=/b/.test(h); let x=o.x,y=o.y,w=o.w,g=o.h;
  if(l) w=clamp(o.w-dx,mw,o.x+o.w-L0); if(r) w=clamp(o.w+dx,mw,R0-o.x); if(t) g=clamp(o.h-dy,mh,o.y+o.h-T0); if(b) g=clamp(o.h+dy,mh,B0-o.y);
  const q=keep?keep*k.y/k.x:0;
  if(q){ const cx=o.x+o.w/2, cy=o.y+o.h/2, aw=l?o.x+o.w-L0:r?R0-o.x:2*Math.min(cx-L0,R0-cx), ah=t?o.y+o.h-T0:b?B0-o.y:2*Math.min(cy-T0,B0-cy);
    w=h.length===2?Math.max(w,g*q):(l||r)?w:g*q; w=Math.max(Math.min(w,aw,ah*q),Math.min(mw,aw)); g=w/q; if(!l&&!r) x=cx-w/2; if(!t&&!b) y=cy-g/2; }
  if(l) x=o.x+o.w-w; if(t) y=o.y+o.h-g; return {x,y,w,h:g}; }

let D=null; const pts=new Map();
pad.addEventListener('pointerdown',e=>{ if(!C||!C.n.getStage()) return; e.preventDefault(); const p=here(e); pts.set(e.pointerId,p); try{ pad.setPointerCapture(e.pointerId); }catch(_){}
  if(pts.size===2){ if(D&&D.back) D.back(); const [a,b]=[...pts.values()], k=BD.stage.scaleX(); D={type:'pinch',d0:Math.hypot(a.x-b.x,a.y-b.y),k0:k,w0:{x:((a.x+b.x)/2-BD.stage.x())/k,y:((a.y+b.y)/2-BD.stage.y())/k}}; live(); return; }   /* two fingers zoom the canvas, never the picture */
  if(pts.size>2) return; const h=hit(p,e.pointerType==='touch'), s={win:{...C.win},base:{...C.base},px:C.px,py:C.py}, back=()=>{ C.win=s.win; C.base=s.base; C.px=s.px; C.py=s.py; };
  if(e.button===1||wrap.classList.contains('space')||h==='out') D={type:'pan',p0:p,x:BD.stage.x(),y:BD.stage.y(),tap:h==='out'&&e.button===0};
  else D={type:h==='in'||h==='pic'?'move':'cut',h,p0:p,q0:loc(p),s,back,tap:h==='pic'}; });
pad.addEventListener('pointermove',e=>{ if(!C||!C.n.getStage()) return; const p=here(e); if(pts.has(e.pointerId)) pts.set(e.pointerId,p);
  if(!D){ if(e.pointerType==='mouse') pad.style.cursor=wrap.classList.contains('space')?'grab':cursor(hit(p,false)); return; }
  if(D.type==='pinch'){ if(pts.size<2) return; const [a,b]=[...pts.values()], k=clamp(D.k0*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,D.d0),.02,8); BD.view.set((a.x+b.x)/2-D.w0.x*k,(a.y+b.y)/2-D.w0.y*k,k); return; }
  if(!D.moved){ if(Math.hypot(p.x-D.p0.x,p.y-D.p0.y)<(e.pointerType==='touch'?5:2)) return; D.moved=true; D.tap=false; }
  if(D.type==='pan'){ BD.view.set(D.x+p.x-D.p0.x,D.y+p.y-D.p0.y,BD.stage.scaleX()); return; }
  const q=loc(p), dx=q.x-D.q0.x, dy=q.y-D.q0.y, s=D.s;
  if(D.type==='move'){ C.px=s.px+dx; C.py=s.py+dy; hold(); live(); return; }
  const k=kxy(), keep=ratioOf()||(e.shiftKey&&D.h.length===2?s.win.w*k.x/(s.win.h*k.y):0); C.win=cut(D.h,dx,dy,s.win,keep); C.base={...C.win}; live(); BD.badge(false); });
function up(e){ if(!pts.delete(e.pointerId)||!D||!C) return; if(D.type==='pinch'){ if(pts.size<2) D={type:'rest'}; if(!pts.size) D=null; return; }
  const d=D; D=pts.size?{type:'rest'}:null; BD.badge(true); draw(); if(e.type==='pointerup'&&d.tap&&Date.now()-openedAt>450) end(true); }   /* a tap outside the window is Done */
pad.addEventListener('pointerup',up); pad.addEventListener('pointercancel',up);
pad.addEventListener('dblclick',()=>{ if(C&&Date.now()-openedAt>700) end(true); });
/* anything outside the canvas (the top bar, a panel) finishes the crop first */
document.addEventListener('pointerdown',e=>{ if(C&&!wrap.contains(e.target)) end(true); },true);
BD.on('view',()=>{ if(C) BD.ui.batchDraw(); });
BD.on('doc',()=>{ if(C&&!C.n.getStage()) end(false); });
/* keys while cropping: Enter = Done, Escape = Cancel, arrows move the picture; canvas zoom and Space keep working. true = handled */
UI.cropKey=e=>{ if(!C) return false; const k=e.key, on=e.target===size;
  if(k==='Escape'){ e.preventDefault(); end(false); return true; } if(k==='Enter'){ e.preventDefault(); end(e.target!==$('cropCancel')); return true; }
  if((e.ctrlKey||e.metaKey)&&/^[eps]$/i.test(k)){ end(true); return false; }
  if(k===' '&&!(e.target.closest&&e.target.closest('.crop-bar'))) return false; if((e.ctrlKey||e.metaKey)&&/^[-=+_0]$/.test(k)) return false; if(e.shiftKey&&/^(Digit1|Digit0)$/.test(e.code)) return false;
  if(/^Arrow/.test(k)&&!on){ e.preventDefault(); const s=(e.shiftKey?10:1), c=loc(scr(0,0)), q=scr(0,0), z=BD.stage.scaleX(), t=loc({x:q.x+(k==='ArrowRight'?s:k==='ArrowLeft'?-s:0)*z,y:q.y+(k==='ArrowDown'?s:k==='ArrowUp'?-s:0)*z}); C.px+=t.x-c.x; C.py+=t.y-c.y; hold(); live(); }
  return true; };
})();
