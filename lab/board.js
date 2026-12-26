/* Board (experimental): a free canvas editor. Frames (artboards) on an endless canvas, with text, shapes,
   photos, brand assets, icons and drawings you can move, resize, rotate, style and export.
   This file is the engine: canvas, objects, selection, moving, snapping, undo and saving.
   board-ui.js draws the panels and menus on top of it. Uses Konva (assets/vendor/konva.min.js, MIT). */
(function(){
const BD=window.BD=window.BD||{};
const L=Studio.lab;
const $=id=>document.getElementById(id);
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const AR=/[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const ACCENT='#3d5afe', GUIDE='#ff3d7f';
let B=null;

/* ---------- canvas ---------- */
const wrap=$('stageWrap');
const stage=new Konva.Stage({container:'stage',width:wrap.clientWidth||800,height:wrap.clientHeight||600});
const main=new Konva.Layer();               // the design: frames and loose objects
const ui=new Konva.Layer();                 // selection box, guides, frame names (never exported)
stage.add(main); stage.add(ui);
const COARSE=matchMedia('(pointer:coarse)').matches;   /* bsr-board: finger-sized handles on a phone */
const tr=new Konva.Transformer({rotateAnchorOffset:COARSE?34:26,anchorSize:COARSE?18:9,anchorCornerRadius:2,anchorStroke:ACCENT,anchorFill:'#fff',borderStroke:ACCENT,borderStrokeWidth:1.5,
  ignoreStroke:true,flipEnabled:false,rotationSnaps:[0,45,90,135,180,225,270,315],rotationSnapTolerance:4,padding:0,keepRatio:true});
ui.add(tr);
const hoverBox=new Konva.Rect({stroke:ACCENT,strokeWidth:1.5,strokeScaleEnabled:false,listening:false,visible:false});
const marquee=new Konva.Rect({fill:'rgba(61,90,254,.08)',stroke:ACCENT,strokeWidth:1,strokeScaleEnabled:false,listening:false,visible:false});
const groupBox=new Konva.Rect({stroke:ACCENT,strokeWidth:1,dash:[4,4],strokeScaleEnabled:false,listening:false,visible:false});
const guideG=new Konva.Group({listening:false});
const labelG=new Konva.Group();
const overlayG=new Konva.Group({listening:false});   // safe zones, drop target
const userGuides=new Konva.Group();
ui.add(overlayG,userGuides,labelG,groupBox,hoverBox,guideG,marquee); tr.moveToTop();

/* ---------- state ---------- */
const S={id:null,name:'Untitled board',tool:'select',sel:[],entered:null,snap:true,grid:true,safe:false,bg:null,clean:true,
  unit:'px',dpi:300,rulers:innerWidth>=620,styles:{colors:[],text:[]},
  pen:{color:'#161210',size:12,mode:'pen'},recent:[],imgs:new Set()};
BD.S=S; BD.stage=stage; BD.main=main; BD.ui=ui; BD.tr=tr;
const IMGS=new Map();   // imgId -> {el,w,h} (photo pixels, kept in memory while the board is open)
BD.IMGS=IMGS;
const ev=new EventTarget(); BD.on=(n,f)=>ev.addEventListener(n,e=>f(e.detail)); const emit=(n,d)=>ev.dispatchEvent(new CustomEvent(n,{detail:d}));

/* ---------- node helpers ---------- */
const kind=n=>n&&n.getAttr('kind');
const isFrame=n=>kind(n)==='frame';
const isObj=n=>!!n&&n.hasName&&n.hasName('obj');
const isLocked=n=>!!(n&&n.getAttr('locked'));
const isVid=n=>!!(n&&n.getAttr&&n.getAttr('vid'));   // a video layer: a photo layer that also has `vid` (assets/video-layers.js)
const frameBg=f=>f.children.find(c=>c.hasName('frame-bg'))||f.findOne('.frame-bg');
const frames=()=>main.getChildren(isFrame);
const items=c=>c.getChildren(n=>isObj(n)||isFrame(n));
const fsize=f=>{ const w=f.getAttr('fw'), h=f.getAttr('fh'); if(w&&h) return {w,h}; if(f.clipWidth()) return {w:f.clipWidth(),h:f.clipHeight()}; const bg=frameBg(f); return {w:bg?bg.width():1,h:bg?bg.height():1}; };
const bleedOf=f=>f&&f.getAttr('bleed')||0;
const sc=()=>stage.scaleX();
function wrect(n){ return n.getClientRect({relativeTo:stage,skipShadow:true}); }   // box in canvas (world) units
function unionRect(list){ if(!list.length) return null; let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity; list.forEach(n=>{ const r=wrect(n); a=Math.min(a,r.x); b=Math.min(b,r.y); c=Math.max(c,r.x+r.width); d=Math.max(d,r.y+r.height); }); return {x:a,y:b,width:c-a,height:d-b}; }
function toWorld(p){ return stage.getAbsoluteTransform().copy().invert().point(p); }
function toScreen(p){ return stage.getAbsoluteTransform().point(p); }
function toLocal(container,screenPt){ return container.getAbsoluteTransform().copy().invert().point(screenPt); }
function frameAt(w,skip){ const fs=frames().filter(f=>f!==skip&&f.visible()); for(let i=fs.length-1;i>=0;i--){ const f=fs[i], s=fsize(f); if(w.x>=f.x()&&w.x<=f.x()+s.w&&w.y>=f.y()&&w.y<=f.y()+s.h) return f; } return null; }
function frameOf(n){ let p=n; while(p&&p!==main){ if(isFrame(p)) return p; p=p.getParent(); } return null; }
/* keep a node exactly where it is on screen while moving it to another parent (bc-core: numbers that make no sense are never written, an offset counts, a mask shape that leaves its mask shows again) */
function reparent(n,to,index){ const m=n.getAbsoluteTransform().copy(); n.moveTo(to); if(index!=null) n.zIndex(index); const inv=to.getAbsoluteTransform().copy().invert(); inv.multiply(m);
  const d=inv.decompose(), at=inv.point({x:n.offsetX(),y:n.offsetY()}), v={x:at.x,y:at.y,rotation:d.rotation,scaleX:d.scaleX,scaleY:d.scaleY,skewX:d.skewX,skewY:d.skewY};
  if(Object.values(v).every(Number.isFinite)) n.setAttrs(v);
  if(n.getAttr('isMask')&&kind(to)!=='mask') unmaskShape(n);
  if(isFrame(to)) ensureBg(to).moveToBottom(); }
function unmaskShape(n){ n.setAttrs({opacity:n.getAttr('maskOpacity')??1,isMask:undefined,maskOpacity:undefined}); }
/* every frame has a background; one without gets a see-through one, so it can always hold and order things */
function ensureBg(f){ let bg=frameBg(f); if(!bg){ const w=f.getAttr('fw')||f.clipWidth()||1080, h=f.getAttr('fh')||f.clipHeight()||1080, b=bleedOf(f); bg=new Konva.Rect({name:'frame-bg',x:-b,y:-b,width:w+2*b,height:h+2*b,fill:'rgba(0,0,0,0)'}); f.add(bg); bg.moveToBottom(); } return bg; }
function moveByWorld(n,dx,dy){ const p=n.absolutePosition(), k=sc(); n.absolutePosition({x:p.x+dx*k,y:p.y+dy*k}); }
function nameOf(n){ const l=n.getAttr('label'); if(l) return l; const k=kind(n);
  if(k==='text'){ const t=(n.text()||'').replace(/\s+/g,' ').trim(); return t.slice(0,28)||'Text'; }
  return ({frame:'Frame',rect:'Rectangle',ellipse:'Ellipse',poly:'Polygon',star:'Star',ring:'Ring',path:'Shape',icon:'Icon',line:'Line',arrow:'Arrow',pen:'Drawing',image:isVid(n)?'Video':'Photo',asset:'Asset',sticker:'Sticker',group:'Group',bool:'Combined shape',stroke:'Line'})[k]||'Layer'; }
/* units: everything is stored in pixels; print frames know their DPI, so sizes can be shown and typed in mm, cm, inches or points */
const UNITS={mm:25.4,cm:2.54,in:1,pt:72};
function dpiOf(n){ const f=n&&(isFrame(n)?n:frameOf(n)); return (f&&f.getAttr('dpi'))||S.dpi||300; }
function toUnit(px,dpi,u){ u=u||S.unit; return u==='px'?px:px/(dpi||300)*UNITS[u]; }
function fromUnit(v,dpi,u){ u=u||S.unit; return u==='px'?v:v/UNITS[u]*(dpi||300); }
function fmtU(px,dpi,u){ u=u||S.unit; const v=toUnit(px,dpi,u); const q=u==='px'?1:u==='mm'||u==='pt'?10:100; return String(Math.round(v*q)/q); }
BD.units={toUnit,fromUnit,fmt:fmtU,dpiOf,list:['px','mm','cm','in','pt']};
BD.util={isVid,ensureBg,unmaskShape,bleedOf,kind,isFrame,isObj,isLocked,frames,items,fsize,wrect,unionRect,toWorld,toScreen,frameOf,nameOf,frameBg,uid,clamp,AR,reparent,moveByWorld};

/* ---------- photos ---------- */
async function imgFromBlob(blob){ const el=await L.loadFile(blob); return {el,w:el.width,h:el.height,t:Date.now()}; }
/* bc-core: the screen draws a lighter copy of a big photo (2048 px, made once) whenever that copy is sharp enough for the size shown;
   zooming in and every export draw the full photo. */
const LO_PX=4.5e6, LO_SIDE=2048;
function loOf(v){ if(v.w*v.h<=LO_PX) return null; if(v.lo===undefined){ const k=LO_SIDE/Math.max(v.w,v.h); try{ v.lo={k,el:L.stepDown(v.el,Math.round(v.w*k),Math.round(v.h*k))}; }catch(_){ v.lo=null; } } return v.lo; }
/* bc-core: photos no layer uses any more are let go (undo reads them again from this device). Only a photo that is safely stored here, and not one that was just loaded. */
let gcT=0, gcAt=0;
function gcImgs(){ clearTimeout(gcT); gcT=setTimeout(async()=>{ gcAt=Date.now();
    const used=()=>{ const u=new Set(); main.find(n=>{ for(const k in n.attrs){ const v=n.attrs[k]; if(typeof v==='string'&&IMGS.has(v)) u.add(v); } return false; }); return u; };
    const u=used(), old=[...IMGS].filter(([id,v])=>!u.has(id)&&!id.startsWith('brand:')&&Date.now()-(v.t||0)>BD.IMG_KEEP).map(([id])=>id);
    for(const id of old){ if(!id.startsWith('vid:')&&!await L.idb.get('bimg:'+id)||used().has(id)) continue; const v=IMGS.get(id); if(!v) continue; IMGS.delete(id); if(v.lo) v.lo.el.width=v.lo.el.height=0; if(v.el.close) v.el.close(); else if(v.el.getContext) v.el.width=v.el.height=0; }
  },Math.max(400,BD.IMG_GAP-(Date.now()-gcAt))); }
BD.IMG_KEEP=60000; BD.IMG_GAP=15000;
const TEAMP=new Map();   /* 'team:<id>' -> its file path in the team bucket, noted when a board or a paste is read */
async function teamCloud(){ return L.cloud?await L.cloud():window.StudioCloud; }
async function getImg(id){
  if(IMGS.has(id)) return IMGS.get(id);
  try{
    if(id.startsWith('vid:')){ const v=await vidTurn(async()=>IMGS.get(id)||await (await BD.videos()).picture(id.slice(4))); if(v&&!IMGS.has(id)){ v.t=Date.now(); IMGS.set(id,v); } return IMGS.get(id)||null; }   // its first picture
    if(id.startsWith('team:')){   // a team asset: loaded again from its own file
      const path=TEAMP.get(id); let v=null;
      if(path){ try{ v=await imgFromBlob(await (await teamCloud()).download(path)); }catch(_){ v=null; } }
      if(!v||!v.w){ const blob=await L.idb.get('bimg:'+id); v=blob?await imgFromBlob(blob):null; }   /* 3.32.0: a board file carries a copy, so it shows when signed out or offline too */
      if(!v) return null; IMGS.set(id,v); return v; }
    if(id.startsWith('brand:')){ const a=L.brandAssets().find(x=>x.id===id.slice(6))||L.assetDef(id.slice(6)); if(!a) return null; const im=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=L.assetUrl(a); }); const v={el:im,w:im.width,h:im.height,t:Date.now()}; IMGS.set(id,v); return v; }
    const blob=await L.idb.get('bimg:'+id)||(BD.picFrom?await BD.picFrom(id):null); if(!blob) return null; const v=await imgFromBlob(blob); IMGS.set(id,v); return v;   /* bc-live: picFrom = a picture a teammate put on the shared board */
  }catch(_){ return null; }
}
/* video everywhere: the shared video layers (assets/video-layers.js) and the Board's side of them (board-video.js) load the first time a board has a video */
let vidP=null; BD.videos=()=>vidP||(vidP=Promise.all([Studio.lazy('video-engine',{global:'StudioVideo'}),Studio.lazy('video-layers',{css:true,global:'StudioVideoLayers'}),new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='board-video.js'; s.onload=ok; s.onerror=()=>{ s.remove(); no(new Error('board-video')); }; document.head.appendChild(s); })]).then(([,V])=>{ V.init(BD,BD.videoOpts); return V; }).catch(e=>{ vidP=null; throw e; }));
BD.hasVid=x=>x.area?x.nodes.some(BD.hasVid):isVid(x)?x.isVisible():!!x.find&&x.find(n=>isVid(n)&&n.isVisible()).length>0;   // a frame, an area, a group or a layer
/* two at a time: each opens a player for a moment, and a phone has few */
let vidN=0; const vidQ=[]; async function vidTurn(f){ if(vidN>=2) await new Promise(r=>vidQ.push(r)); vidN++; try{ return await f(); } finally{ vidN--; const n=vidQ.shift(); if(n) n(); } }
/* a video that isn't here (yet): a quiet grey box with a play mark, never an invisible layer */
function vidGhost(ctx,n){ const c=ctx._context, w=n.width(), h=n.height(), r=Math.min(w,h)*.09; c.save(); if(window.StudioShapes) StudioShapes.clip(c,n.getAttr('mask'),n.cornerRadius(),w,h); c.fillStyle='#d8d6d1'; c.fillRect(0,0,w,h); c.fillStyle='rgba(0,0,0,.4)'; c.beginPath(); c.moveTo(w/2-r*.8,h/2-r); c.lineTo(w/2+r,h/2); c.lineTo(w/2-r*.8,h/2+r); c.fill(); c.restore(); }
BD.vidGhost=vidGhost;
async function addPhotoFile(file){
  const id=uid(); const v=await imgFromBlob(file); IMGS.set(id,v); S.imgs.add(id);
  await L.idb.put('bimg:'+id,file); return id;
}
BD.getImg=getImg;

/* the part of the picture that shows. cropZ + focX/focY (scale against "just covers the box" + place) describe any window exactly, so old boards
   and Create designs look the same; a picture that is stretched (stretch:true) shows whole, or its window cropBox [x,y,w,h] (0..1 of the picture).
   board-crop.js (BD.photo) reads and writes windows: a side handle cuts its own side */
function applyCrop(n){
  const im=IMGS.get(n.getAttr('imgId')); if(!im) return;
  if(n.getAttr('stretch')){ const b=n.getAttr('cropBox')||[0,0,1,1]; n.crop({x:b[0]*im.w,y:b[1]*im.h,width:b[2]*im.w,height:b[3]*im.h}); return; }
  const w=n.width(), h=n.height(), z=n.getAttr('cropZ')||1, fx=n.getAttr('focX')??.5, fy=n.getAttr('focY')??.5;
  const k=Math.max(w/im.w,h/im.h)*z, cw=Math.min(im.w,w/k), ch=Math.min(im.h,h/k);
  n.crop({x:(im.w-cw)*fx,y:(im.h-ch)*fy,width:cw,height:ch});
}
/* one-pass photo adjust filter (brightness, contrast, saturation, warmth, fade, vignette, B&W, sepia, invert) */
function Adjust(id){
  const f=this.getAttr('fx')||{}, d=id.data, W=id.width, H=id.height;
  const br=(f.bright||0)*1.4, C=(f.contrast||0)*1.28, cf=(259*(C+255))/(255*(259-C)), sat=1+(f.sat||0)/100, tp=(f.temp||0)*.45;
  const fade=(f.fade||0)/100*.4, vig=(f.vignette||0)/100, gray=(f.gray||0)/100, sep=(f.sepia||0)/100, inv=!!f.invert;
  const cx=W/2, cy=H/2, md=Math.sqrt(cx*cx+cy*cy);
  for(let y=0;y<H;y++){ const dy=y-cy;
    for(let x=0;x<W;x++){ const i=(y*W+x)*4; let r=d[i],g=d[i+1],b=d[i+2];
      r+=br; g+=br; b+=br;
      r=cf*(r-128)+128; g=cf*(g-128)+128; b=cf*(b-128)+128;
      let l=.299*r+.587*g+.114*b; r=l+(r-l)*sat; g=l+(g-l)*sat; b=l+(b-l)*sat;
      r+=tp; b-=tp;
      if(gray){ l=.299*r+.587*g+.114*b; r+=(l-r)*gray; g+=(l-g)*gray; b+=(l-b)*gray; }
      if(sep){ const sr=r*.393+g*.769+b*.189, sg=r*.349+g*.686+b*.168, sb=r*.272+g*.534+b*.131; r+=(sr-r)*sep; g+=(sg-g)*sep; b+=(sb-b)*sep; }
      if(fade){ r=r*(1-fade)+fade*190; g=g*(1-fade)+fade*185; b=b*(1-fade)+fade*180; }
      if(vig){ const dx=x-cx, t=Math.sqrt(dx*dx+dy*dy)/md, k=1-vig*Math.max(0,(t-.35)/.65)**1.6; r*=k; g*=k; b*=k; }
      if(inv){ r=255-r; g=255-g; b=255-b; }
      d[i]=r; d[i+1]=g; d[i+2]=b; } }
}
const FX_KEYS=['bright','contrast','sat','temp','fade','vignette','gray','sepia','invert','blur','noise','hue'];
function hasFx(n){ const f=n.getAttr('fx'); return !!f&&FX_KEYS.some(k=>f[k]); }
/* bc-core: Konva means to empty the canvases of a layer that is no longer kept as a picture, but empties its own wrapper and not the canvas (9.3): every look or blur change left four behind */
Konva.Util.releaseCanvas=(...list)=>list.forEach(c=>{ const e=c&&(c._canvas||c); if(e) e.width=e.height=0; });
/* bc-core: a look or blur is only worked out again when something that changes it did (it used to run on every edit of anything).
   _fxSig = what the kept picture was made from, _fxPr = its sharpness. On screen it is kept to a sane size; an export makes its own at full size. */
const FX_CAP=COARSE?2.6e6:6e6, FX_SKIP=['x','y','rotation','id','label','opacity','visible','locked','globalCompositeOperation','blurRadius','hue','noise','ovr','guides','ref','path'];
const fxSig=n=>{ const o=toObj(n); FX_SKIP.forEach(k=>delete o.a[k]); return JSON.stringify(o); };
function BlurFx(id){ const a=this.attrs, r=a.blurRadius; a.blurRadius=Math.max(1,r*(this._fxPr||2)/2); try{ Konva.Filters.Blur.call(this,id); } finally{ a.blurRadius=r; } }   // the same blur at any sharpness
function applyFx(n,pr,force){
  if(!n||!n.getStage||isFrame(n)) return;
  if(isVid(n)||(n.find&&+n.getAttr('lblur')&&n.find(isVid).length)){ if(n.isCached()) n.clearCache(); if(n.filters&&(n.filters()||[]).length) n.filters([]); return; }   // a kept picture would stand still
  const img=kind(n)==='image'||kind(n)==='asset', fxOn=img&&hasFx(n), lb=+n.getAttr('lblur')||0;
  if(!fxOn&&!lb){ if(n.isCached()) n.clearCache(); if(n.filters) n.filters([]); return; }
  const f=fxOn?n.getAttr('fx'):{}, list=[], put=(k,v)=>{ if(n.attrs[k]!==v) n[k](v); }; let blur=lb;
  if(fxOn){ list.push(Adjust); if(f.hue){ list.push(Konva.Filters.HSL); put('hue',f.hue); } if(f.noise){ list.push(Konva.Filters.Noise); put('noise',f.noise/100); } blur=Math.max(blur,f.blur||0); }
  if(blur){ list.push(BlurFx); put('blurRadius',blur); }
  if(!n.getStage()){ n.filters(list); return; }
  const r=n.getClientRect({skipTransform:true}), big=Math.max(1,r.width*Math.abs(n.scaleX()),r.height*Math.abs(n.scaleY()));
  const full=Math.min(2,4096/big), k=pr?(img?pr:Math.min(pr,full)):Math.min(full,Math.sqrt(FX_CAP/Math.max(1,r.width*r.height))), sig=fxSig(n), im=img?n.image():null;
  if(!force&&n.isCached()&&n._fxSig===sig&&n._fxIm===im&&Math.abs(n._fxPr-k)<.005) return;
  n.filters(list); n._fxPr=k; n._fxSig=sig; n._fxIm=im; BD.fxRuns=(BD.fxRuns||0)+1;
  try{ n.clearCache(); n.cache({pixelRatio:k,offset:Math.ceil(lb*2)}); }catch(_){}
}
/* masks, outline position and other drawing extras are functions, so they are put back after loading */
function maskClip(ctx){ const g=this;
  const p=Object.create(ctx); p.fillStrokeShape=()=>{}; p.fillShape=()=>{}; p.strokeShape=()=>{}; p.fillText=()=>{}; p.strokeText=()=>{}; p.drawImage=()=>{}; p.beginPath=()=>{};
  const draw=(m,pre)=>{ const t=pre?pre.copy().multiply(m.getTransform()):m.getTransform(); if(m.getChildren){ m.getChildren().forEach(c=>draw(c,t)); return; } const M=t.getMatrix(), I=t.copy().invert().getMatrix();
    ctx.transform(M[0],M[1],M[2],M[3],M[4],M[5]); (m.getAttr('sceneFunc')||m._sceneFunc).call(m,p,m); ctx.transform(I[0],I[1],I[2],I[3],I[4],I[5]); };
  g.getChildren(c=>c.getAttr('isMask')).forEach(m=>draw(m,null)); }
function alignedScene(ctx,shape){ const mode=shape.getAttr('strokeAlign'), p=Object.create(ctx);
  p.fillStrokeShape=function(sh){ const w=sh.strokeWidth(); if(!sh.hasStroke()||!w){ ctx.fillShape(sh); return; }
    if(mode==='outside'){ sh.attrs.strokeWidth=w*2; ctx.strokeShape(sh); sh.attrs.strokeWidth=w; ctx.fillShape(sh); }
    else { ctx.fillShape(sh); ctx._context.save(); ctx._context.clip(); sh.attrs.strokeWidth=w*2; ctx.strokeShape(sh); sh.attrs.strokeWidth=w; ctx._context.restore(); } };
  Object.getPrototypeOf(shape)._sceneFunc.call(shape,p,shape); }
/* boolean shapes (Penpot-style): a 'bool' group keeps its shapes editable; the bottom shape draws the result in its own colour */
function ownScene(ctx,s){ const a=s.getAttr('strokeAlign'); if(a==='inside'||a==='outside') alignedScene(ctx,s); else Object.getPrototypeOf(s)._sceneFunc.call(s,ctx,s); }
function pathInto(ctx,base,o){ const t=base.getTransform().copy().invert(); t.multiply(o.getTransform()); const M=t.getMatrix(), c=ctx._context;
  c.save(); c.transform(M[0],M[1],M[2],M[3],M[4],M[5]); const p=Object.create(ctx); p.beginPath=()=>{}; p.fillStrokeShape=()=>{}; p.fillShape=()=>{}; p.strokeShape=()=>{};
  Object.getPrototypeOf(o)._sceneFunc.call(o,p,o); c.restore(); }
function boolScene(ctx,shape){ const g=shape.getParent();
  if(!g||kind(g)!=='bool'||(ctx.canvas&&ctx.canvas.hitCanvas)){ ownScene(ctx,shape); return; }
  const kids=g.getChildren(c=>c.visible()&&!!c._sceneFunc), base=kids[0]; if(shape!==base) return;
  const op=g.getAttr('boolOp')||'union', others=kids.slice(1), c=ctx._context; c.save();
  if(op==='subtract'||op==='intersect'){ others.forEach(o=>{ c.beginPath(); if(op==='subtract') c.rect(-1e7,-1e7,2e7,2e7); pathInto(ctx,base,o); c.clip(op==='subtract'?'evenodd':'nonzero'); }); ownScene(ctx,base); }
  else { if(op==='exclude'){ c.beginPath(); kids.forEach(o=>pathInto(ctx,base,o)); c.clip('evenodd'); }
    kids.forEach(o=>{ c.beginPath(); pathInto(ctx,base,o); ctx.fillShape(base); }); }
  c.restore(); }
BD.boolScene=boolScene;
function decorate(n){
  if(BD.stickers&&BD.stickers.prep(n)) return;   // a sticker: its drawing is put back (board-stickers.js)
  if(kind(n)==='bool'){ n.getChildren().forEach(ch=>{ if(ch._sceneFunc&&ch.sceneFunc) ch.sceneFunc(boolScene); }); return; }
  if(kind(n)==='mask'){ n.clipFunc(maskClip); const ms=n.getChildren(c=>c.getAttr('isMask')); if(ms.length){ let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity; ms.forEach(m=>{ const r=m.getClientRect({relativeTo:n,skipStroke:true}); a=Math.min(a,r.x); b=Math.min(b,r.y); c=Math.max(c,r.x+r.width); d=Math.max(d,r.y+r.height); }); n.setAttrs({clipX:a,clipY:b,clipWidth:Math.max(1,c-a),clipHeight:Math.max(1,d-b)}); } }
  const a=n.getAttr('strokeAlign');
  const par=n.getParent&&n.getParent();
  if(par&&kind(par)==='bool'&&n._sceneFunc&&n.sceneFunc){ n.sceneFunc(boolScene); return; }
  if(n.getAttr('sceneFunc')===boolScene) n.setAttr('sceneFunc',undefined);
  if(n.getClassName()!=='Text'&&n.getClassName()!=='Image'&&n._sceneFunc&&n.sceneFunc){ if(a==='inside'||a==='outside') n.sceneFunc(alignedScene); else if(n.getAttr('sceneFunc')===alignedScene) n.setAttr('sceneFunc',undefined); }
}
BD.decorate=decorate;
BD.applyFx=applyFx; BD.applyCrop=applyCrop; BD.hasFx=hasFx;
function refreshCaches(){ main.find(n=>n.isCached&&n.isCached()&&!isFrame(n)).forEach(n=>applyFx(n)); main.find('.obj').forEach(n=>{ if(kind(n)==='mask') decorate(n); }); }
BD.refreshCaches=refreshCaches;

/* text background (a coloured box behind the words) is drawn by wrapping Konva's own text drawing */
function textScene(ctx,shape){
  const bg=shape.getAttr('tbg');
  if(bg){ const r=shape.getAttr('tbgR')||0, w=shape.width(), h=shape.height(); ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(0,0,w,h,Math.min(r,w/2,h/2)); else ctx.rect(0,0,w,h); ctx.fillStyle=bg; ctx.fill(); }
  Konva.Text.prototype._sceneFunc.call(shape,ctx);
}
function prepText(n){ n.sceneFunc(textScene); n.direction(AR.test(n.text()||'')?'rtl':'inherit'); texApply(n); }
BD.prepText=prepText;
/* bsr-board: Create's extras, so a Create design or template added from Studio looks the same here.
   Picture-filled text (fillTex:'brand:<id>', the fill colour stays the fallback) and the sticker look on a picture (stk:{col,w}, stkShadow). */
function texApply(n){ const id=n.getAttr('fillTex'); if(!id){ if(n.getAttr('fillPriority')==='pattern'&&n.fillPatternImage()){ n.fillPatternImage(null); n.fillPriority('color'); } return; }
  const set=v=>{ if(!v||!v.el||n.getAttr('fillTex')!==id) return; const k=Math.min(1,Math.max(.15,(n.fontSize()||96)/300)); n.fillPatternImage(v.el); n.fillPatternRepeat('repeat'); n.fillPriority('pattern'); n.fillPatternScale({x:k,y:k}); if(n.isCached()) applyFx(n,0,true); n.getLayer&&n.getLayer()&&n.getLayer().batchDraw(); };
  const have=IMGS.get(id); if(have) set(have); else getImg(id).then(set).catch(()=>{}); }
function stkScene(ctx,shape){ const o=shape.getAttr('stk'), sh=!!shape.getAttr('stkShadow'), img=shape.image();
  if(!Studio.sticker||!img||(shape.filters()&&shape.filters().length)||!(o&&o.col&&o.w>0||sh)){ picScene(ctx,shape); return; }
  const c=shape.crop(); let src=img; if(c&&c.width&&(c.x||c.y||c.width<img.width-.5||c.height<img.height-.5)){ src=document.createElement('canvas'); src.width=Math.max(1,Math.round(c.width)); src.height=Math.max(1,Math.round(c.height)); src.getContext('2d').drawImage(img,c.x,c.y,c.width,c.height,0,0,src.width,src.height); }
  const nc=ctx._context, m=nc.getTransform(), px=Math.hypot(m.a,m.b)||1, r=o&&o.col?Math.max(0,Math.min(Studio.sticker.PAD,o.w||0)):0;
  nc.save(); nc.translate(-r,-r); Studio.sticker.draw(nc,{src,pic:src,w:shape.width(),hh:shape.height(),r,col:r>0?o.col:null,shadow:sh,px,preview:true}); nc.restore(); }
let fullPics=false;   // an export: always the photo itself
function picScene(ctx,shape){ const own=Konva.Image.prototype._sceneFunc, v=IMGS.get(shape.getAttr('imgId')), c=shape.crop();
  if(fullPics||!v||v.el!==shape.image()||v.w*v.h<=LO_PX||!c||!c.width){ own.call(shape,ctx); return; }
  const m=ctx._context.getTransform(), k0=LO_SIDE/Math.max(v.w,v.h); if(c.width*k0<shape.width()*Math.hypot(m.a,m.b)||c.height*k0<shape.height()*Math.hypot(m.c,m.d)){ own.call(shape,ctx); return; }
  const lo=loOf(v); if(!lo){ own.call(shape,ctx); return; }
  const p=Object.create(ctx); p.drawImage=(im,x,y,w,h,a,b,d,e)=>ctx.drawImage(lo.el,x*lo.k,y*lo.k,w*lo.k,h*lo.k,a,b,d,e); own.call(shape,p); }
/* cut to a shape (attr mask, assets/photo-shapes.js), as in Create */
function maskScene(ctx,shape){ const c=ctx._context; c.save(); StudioShapes.clip(c,shape.getAttr('mask'),0,shape.width(),shape.height()); picScene(ctx,shape); c.restore(); }
function prepPic(n){ if(!n||n.getClassName()!=='Image') return;
  if(isVid(n)){ if(window.StudioVideoLayers) StudioVideoLayers.prep(n); else { n.sceneFunc(vidGhost); n.hitFunc(Konva.Image.prototype._hitFunc); } return; }
  n.sceneFunc(n.getAttr('mask')&&window.StudioShapes?maskScene:n.getAttr('stk')||n.getAttr('stkShadow')?stkScene:picScene); n.hitFunc(Konva.Image.prototype._hitFunc); }
BD.prepPic=prepPic;

/* fills: solid, linear or radial gradient (angle in degrees) */
function applyFill(n){
  if(!n||typeof n.fillPriority!=='function') return;
  const t=n.getAttr('fillType')||'solid';
  if(t==='svg') return;   // a gradient that came from an imported file stays as it was
  if(t==='solid'||kind(n)==='image'){ n.fillPriority('color'); return; }
  const r=n.getSelfRect(), a=(n.getAttr('gradAngle')??90)*Math.PI/180, A=n.getAttr('gradA')||'#ffffff', Bc=n.getAttr('gradB')||'#000000';
  const cx=r.x+r.width/2, cy=r.y+r.height/2, len=(Math.abs(r.width*Math.sin(a))+Math.abs(r.height*Math.cos(a)))/2;
  if(t==='linear') n.setAttrs({fillPriority:'linear-gradient',fillLinearGradientStartPoint:{x:cx-Math.sin(a)*len,y:cy+Math.cos(a)*len},fillLinearGradientEndPoint:{x:cx+Math.sin(a)*len,y:cy-Math.cos(a)*len},fillLinearGradientColorStops:[0,A,1,Bc]});
  else{ const rad=Math.max(r.width,r.height)/2; n.setAttrs({fillPriority:'radial-gradient',fillRadialGradientStartPoint:{x:cx,y:cy},fillRadialGradientEndPoint:{x:cx,y:cy},fillRadialGradientStartRadius:0,fillRadialGradientEndRadius:rad,fillRadialGradientColorStops:[0,A,1,Bc]}); }
}
BD.applyFill=applyFill;

/* ---------- making things ---------- */
function brandColors(){ const c=(B&&B.colors)||{}; return {ink:c.ink||'#161210',paper:c.paper||'#ffffff',accent:c.accent||'#D6B078',cream:c.cream||'#F3EADC',blob:c.blob||'#E5D5C0',brown:c.brown||'#7A563A'}; }
function displayFont(){ return (B&&B.fonts&&B.fonts.display)||'system-ui'; }
function bodyFont(){ return (B&&B.fonts&&B.fonts.body)||'system-ui'; }
BD.brandColors=brandColors; BD.displayFont=displayFont; BD.bodyFont=bodyFont;

function makeFrame(x,y,w,h,opt){ opt=opt||{};
  const f=new Konva.Group({id:uid(),x:Math.round(x),y:Math.round(y),kind:'frame',label:opt.label||'Frame '+(frames().length+1),dpi:opt.dpi||S.dpi||300,print:opt.print||undefined,bleed:opt.bleed||0,safe:opt.safe||0});
  f.add(new Konva.Rect({name:'frame-bg',width:w,height:h,fill:opt.fill||'#ffffff'}));
  main.add(f); setFrameSize(f,w,h); return f; }
/* trim size w×h; bleed extends the background and the visible area around it */
function setFrameSize(f,w,h){ w=Math.max(1,Math.round(w*100)/100); h=Math.max(1,Math.round(h*100)/100); const b=bleedOf(f); f.setAttrs({fw:w,fh:h});
  if(f.getAttr('noClip')) f.setAttrs({clipX:undefined,clipY:undefined,clipWidth:undefined,clipHeight:undefined}); else f.setAttrs({clipX:-b,clipY:-b,clipWidth:w+2*b,clipHeight:h+2*b});
  const bg=frameBg(f); bg.setAttrs({x:-b,y:-b,width:w+2*b,height:h+2*b}); applyFill(bg); }
function setClip(f,on){ f.setAttr('noClip',on?undefined:true); const s=fsize(f); setFrameSize(f,s.w,s.h); }
function setBleed(f,px){ f.setAttr('bleed',Math.max(0,px)||0); const s=fsize(f); setFrameSize(f,s.w,s.h); }
BD.makeFrame=makeFrame; BD.setFrameSize=setFrameSize; BD.setClip=setClip; BD.setBleed=setBleed;

function obj(cls,attrs){ const n=new Konva[cls](Object.assign({id:uid(),name:'obj'},attrs)); return n; }
function makeText(text,o){ o=o||{}; const n=obj('Text',Object.assign({kind:'text',text,autoW:o.width==null,fontFamily:displayFont(),fontSize:96,fontStyle:'normal',fill:brandColors().ink,align:'center',lineHeight:1.15,padding:0,fillAfterStrokeEnabled:true},o)); prepText(n); return n; }
function makeShape(def,size,color){ const s=size||300, c=color||brandColors().accent; let n;
  if(def.make==='rect') n=obj('Rect',{kind:'rect',width:s,height:s,fill:c,cornerRadius:def.radius||0});
  else if(def.make==='ellipse') n=obj('Ellipse',{kind:'ellipse',radiusX:s/2,radiusY:s/2,fill:c});
  else if(def.make==='poly') n=obj('RegularPolygon',{kind:'poly',sides:def.sides,radius:s/2,fill:c});
  else if(def.make==='star') n=obj('Star',{kind:'star',numPoints:def.points||5,innerRadius:s/2*(def.inner||.45),outerRadius:s/2,fill:c});
  else if(def.make==='ring') n=obj('Ring',{kind:'ring',innerRadius:s*.34,outerRadius:s/2,fill:c});
  else if(def.make==='line') n=obj('Line',{kind:'line',points:[0,0,s*1.4,0],stroke:c,strokeWidth:12,lineCap:'round',lineJoin:'round',hitStrokeWidth:30});
  else if(def.make==='arrow') n=obj('Arrow',{kind:'arrow',points:[0,0,s*1.4,0],stroke:c,fill:c,strokeWidth:12,pointerLength:36,pointerWidth:36,lineCap:'round',lineJoin:'round',hitStrokeWidth:30});
  else if(def.stroke) n=obj('Path',{kind:'stroke',data:def.path,stroke:c,strokeWidth:8,lineCap:'round',lineJoin:'round',scaleX:s/100,scaleY:s/100,strokeScaleEnabled:false,hitStrokeWidth:30});
  else n=obj('Path',{kind:'path',data:def.path,fill:c,scaleX:s/100,scaleY:s/100,strokeScaleEnabled:false});
  return n; }
function makeIcon(def,size,color){ const s=size||200; return obj('Path',{kind:'icon',data:def.d,stroke:color||brandColors().ink,strokeWidth:2,lineCap:'round',lineJoin:'round',fill:'',scaleX:s/24,scaleY:s/24,hitStrokeWidth:6,iconId:def.id}); }
function makeImage(imgId,w,h,k){ const im=IMGS.get(imgId); const n=obj('Image',{kind:k||'image',imgId,image:im&&im.el,width:w,height:h,cropZ:1,focX:.5,focY:.5}); applyCrop(n); prepPic(n); return n; }
BD.make={text:makeText,shape:makeShape,icon:makeIcon,image:makeImage,frame:makeFrame};

/* place a new object in the frame you're looking at (or the selected one), centred */
function targetFrame(){ const s=S.sel[0]; if(s){ if(isFrame(s)) return s; const f=frameOf(s); if(f) return f; }
  const c=toWorld({x:stage.width()/2,y:stage.height()/2}); return frameAt(c)||frames().slice(-1)[0]||null; }
function place(n,opt){ opt=opt||{}; const f=opt.frame!==undefined?opt.frame:targetFrame(); const parent=f||main;
  parent.add(n);
  const r=n.getClientRect({relativeTo:parent}), pos=n.position();
  let cx,cy; if(opt.at){ const l=toLocal(parent,toScreen(opt.at)); cx=l.x; cy=l.y; } else if(f){ const s=fsize(f); cx=s.w/2; cy=s.h/2; } else { const c=toLocal(parent,{x:stage.width()/2,y:stage.height()/2}); cx=c.x; cy=c.y; }
  n.position({x:Math.round(pos.x+cx-(r.x+r.width/2)),y:Math.round(pos.y+cy-(r.y+r.height/2))});
  if(kind(n)==='image'||kind(n)==='asset') applyFx(n);
  applyFill(n); select([n]); changed(); emit('doc'); return n; }   // 'doc' so the layer list shows it at once
BD.place=place; BD.targetFrame=targetFrame;

async function addPhotos(files,at){
  const list=[...files].filter(L.isPhotoFile); if(!list.length) return [];
  busy('Adding '+(list.length>1?list.length+' photos':'the photo')+'…');
  const out=[];
  for(const file of list){ try{ const id=await addPhotoFile(file), im=IMGS.get(id), f=at?frameAt(at):targetFrame(), box=f?fsize(f):{w:1080,h:1080};
      const k=Math.min(1,box.w*.8/im.w,box.h*.8/im.h), n=makeImage(id,Math.round(im.w*k),Math.round(im.h*k));
      n.setAttr('label',(file.name||'Photo').replace(/\.[a-z0-9]+$/i,'').slice(0,40));
      place(n,{frame:f,at:at&&out.length===0?at:null}); if(at) at={x:at.x+40,y:at.y+40}; out.push(n);
    }catch(err){ toast('Could not open '+(file.name||'that photo')+'.'); } }
  busy(null); if(out.length>1) select(out); emit('photos'); return out;
}
async function addAsset(a,at){ const id='brand:'+a.id; const im=await getImg(id); if(!im){ toast(a.label+' is not added to the brand kit yet.'); return; }
  const f=at?frameAt(at):targetFrame(), box=f?fsize(f):{w:1080,h:1080}, k=Math.min(1,box.w*.6/im.w,box.h*.6/im.h);
  const n=makeImage(id,Math.round(im.w*k),Math.round(im.h*k),'asset'); n.setAttr('label',a.label); return place(n,{frame:f,at}); }
/* a team asset (table team_assets): an 'asset' image at <= 40% of its frame, centred; keeps ref, path and label so save, undo, copies and reopening find it again */
async function addTeamAsset(r,at){ const id=L.teamRef?L.teamRef(r):'team:'+r.id; TEAMP.set(id,r.path); busy('Adding the picture…');   /* 3.23.0: an edited picture has its own ref (team:<id>~<v>) */
  try{ const im=await getImg(id); if(!im){ toast('Could not add that picture. Check your connection.'); return null; }
    const f=at?frameAt(at):targetFrame(), box=f?fsize(f):{w:1080,h:1080}, k=Math.min(1,box.w*.4/im.w,box.h*.4/im.h);
    const n=makeImage(id,Math.max(2,Math.round(im.w*k)),Math.max(2,Math.round(im.h*k)),'asset'); n.setAttrs({label:(r.name||'Team asset').slice(0,40),ref:id,path:r.path}); return place(n,{frame:f,at});
  }catch(_){ toast('Could not add that picture. Check your connection.'); return null; } finally{ busy(null); } }
BD.addPhotos=addPhotos; BD.addAsset=addAsset; BD.addTeamAsset=addTeamAsset;

/* ---------- selection ---------- */
function canTransform(list){ return list.length&&list.every(n=>!isLocked(n)); }
function select(list,opt){
  list=(list||[]).filter(n=>n&&n.getStage()&&n.visible());
  S.sel=list;
  const t=list.filter(n=>!isLocked(n));
  const onlyText=t.length&&t.every(n=>kind(n)==='text');
  const anyFrame=t.some(isFrame);
  tr.nodes(t);
  tr.rotateEnabled(!anyFrame);
  tr.resizeEnabled(!(anyFrame&&t.length>1));
  tr.enabledAnchors(onlyText?['top-left','top-right','bottom-left','bottom-right','middle-left','middle-right']:
    t.length===1&&['line','arrow'].includes(kind(t[0]))?['middle-left','middle-right']:
    ['top-left','top-center','top-right','middle-right','middle-left','bottom-left','bottom-center','bottom-right']);
  tr.keepRatio(t.length>1||t.some(n=>['icon','path','stroke','star','poly','ring','group','pen','image','asset','sticker'].includes(kind(n))));
  hoverBox.visible(false);
  paintUI();
  if(!(opt&&opt.quiet)) emit('select',list);
}
BD.select=select;
function selectAll(){ const scope=S.entered||(S.sel[0]&&frameOf(S.sel[0])&&!isFrame(S.sel[0])?frameOf(S.sel[0]):main); select(items(scope).filter(n=>!isLocked(n)&&n.visible())); }
BD.selectAll=selectAll;

/* ---------- drawing the overlay: frame names, safe zones, entered group ---------- */
let uiK=0;   // the zoom the overlay was last drawn at
function paintLight(){ if(S.entered&&S.entered.getStage()){ const r=wrect(S.entered); groupBox.setAttrs({x:r.x,y:r.y,width:r.width,height:r.height,visible:true}); } else groupBox.visible(false); ui.batchDraw(); drawRulers(); }   // while things inside frames move: the frame names and zones stay as they are
function paintUI(){
  const k=uiK=sc(); labelG.destroyChildren(); overlayG.destroyChildren(); userGuides.destroyChildren();
  const muted=document.documentElement.dataset.dark==='1'?'#a9a49b':'#6b665e';
  frames().forEach(f=>{ if(!f.visible()) return; const s=fsize(f), on=S.sel.includes(f), b=bleedOf(f), dpi=dpiOf(f), x=f.x(), y=f.y();
    const size=fmtU(s.w,dpi)+' × '+fmtU(s.h,dpi)+(S.unit==='px'?'':' '+S.unit);
    labelG.add(new Konva.Text({x:x-b,y:y-b-20/k,text:nameOf(f)+'   '+size,fontSize:12/k,fontFamily:'system-ui,sans-serif',fill:on?ACCENT:muted,fontStyle:on?'bold':'normal',frameRef:f.id(),width:Math.max(40/k,s.w+2*b),wrap:'none',ellipsis:true}));
    if(b>0) overlayG.add(new Konva.Rect({x,y,width:s.w,height:s.h,stroke:'#e5398f',strokeWidth:1,dash:[6,4],strokeScaleEnabled:false,listening:false,name:'trim'}));
    const sm=f.getAttr('safe')||0; if(sm>0) overlayG.add(new Konva.Rect({x:x+sm,y:y+sm,width:Math.max(0,s.w-2*sm),height:Math.max(0,s.h-2*sm),stroke:'#1f9d55',strokeWidth:1,dash:[3,3],strokeScaleEnabled:false,listening:false}));
    if(S.safe&&Math.abs(s.w/s.h-9/16)<.01){ const top=s.h*250/1920, bot=s.h*340/1920;
      overlayG.add(new Konva.Rect({x,y,width:s.w,height:top,fill:'rgba(255,61,127,.10)'}),new Konva.Rect({x,y:y+s.h-bot,width:s.w,height:bot,fill:'rgba(255,61,127,.10)'}),
        new Konva.Text({x:x+8/k,y:y+6/k,text:'Kept clear of the app’s top bar',fontSize:11/k,fill:'#ff3d7f'}),new Konva.Text({x:x+8/k,y:y+s.h-bot+6/k,text:'Kept clear of the reply bar',fontSize:11/k,fill:'#ff3d7f'})); }
    const g=f.getAttr('lgrid'); if(g&&g.on) gridCols(f).forEach(c=>overlayG.add(new Konva.Rect({x:x+c.x,y:y+(g.margin||0),width:c.w,height:Math.max(0,s.h-2*(g.margin||0)),fill:'rgba(255,61,127,.07)',listening:false})));
    const gd=f.getAttr('guides'); if(gd&&S.rulers){ (gd.v||[]).forEach((v,i)=>userGuides.add(guideLine(f,'v',i,v))); (gd.h||[]).forEach((v,i)=>userGuides.add(guideLine(f,'h',i,v))); }
  });
  if(S.entered&&S.entered.getStage()){ const r=wrect(S.entered); groupBox.setAttrs({x:r.x,y:r.y,width:r.width,height:r.height,visible:true}); } else groupBox.visible(false);
  ui.batchDraw(); drawRulers();
}
const GUIDE_C='#00a3d9';
function guideLine(f,axis,i,v){ const big=1e5, x=f.x(), y=f.y();
  return new Konva.Line({points:axis==='v'?[x+v,-big,x+v,big]:[-big,y+v,big,y+v],stroke:GUIDE_C,strokeWidth:1,strokeScaleEnabled:false,hitStrokeWidth:8,name:'guide',guideOf:f.id(),axis,idx:i}); }
/* layout grid: equal columns with a gap and an outer margin */
function gridCols(f){ const g=f.getAttr('lgrid')||{}, s=fsize(f), n=Math.max(1,g.cols||12), m=g.margin||0, gap=g.gutter||0, w=(s.w-2*m-gap*(n-1))/n, out=[]; for(let i=0;i<n;i++) out.push({x:m+i*(w+gap),w}); return out; }
BD.gridCols=gridCols;
BD.paintUI=paintUI;
/* rulers along the top and left, in the board's unit, measured from the frame you're working in */
const rx=document.getElementById('rulerX'), ry=document.getElementById('rulerY'), rcn=document.getElementById('rulerC');
function activeFrame(){ const s=S.sel[0]; if(s) return isFrame(s)?s:frameOf(s); const c=toWorld({x:stage.width()/2,y:stage.height()/2}); return frameAt(c)||frames()[0]||null; }
BD.activeFrame=activeFrame;
let rulerRaf=0;
function drawRulers(){ if(!rx) return; if(rulerRaf) return; rulerRaf=requestAnimationFrame(()=>{ rulerRaf=0;
  const on=S.rulers; rx.hidden=ry.hidden=!on; if(rcn) rcn.hidden=!on; wrap.classList.toggle('has-rulers',on); if(!on) return;
  const T=20, dpr=devicePixelRatio||1, W=wrap.clientWidth, H=wrap.clientHeight, cs=getComputedStyle(wrap);
  const bg=cs.getPropertyValue('--ui').trim()||'#fff', fg=cs.getPropertyValue('--muted').trim()||'#666', line=cs.getPropertyValue('--line').trim()||'#ddd', hi='rgba(61,90,254,.18)';
  const f=activeFrame(), ox=f?f.x():0, oy=f?f.y():0, dpi=dpiOf(f), k=sc(), upx=fromUnit(1,dpi), ppu=upx*k;
  const steps=[1,2,5]; let step=1, mag=Math.pow(10,Math.floor(Math.log10(60/ppu)));
  for(;;){ const c=steps.map(x=>x*mag).find(v=>v*ppu>=60); if(c){ step=c; break; } mag*=10; }
  const minor=step/((step/mag)===2?4:5);
  const sel=S.sel.length?unionRect(S.sel):null;
  const one=(cv,len,horiz)=>{ const cw=Math.round((horiz?len:T)*dpr), ch=Math.round((horiz?T:len)*dpr); if(cv.width!==cw) cv.width=cw; if(cv.height!==ch) cv.height=ch; const x=cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0);
    x.fillStyle=bg; x.fillRect(0,0,horiz?len:T,horiz?T:len); x.fillStyle=line; if(horiz) x.fillRect(0,T-1,len,1); else x.fillRect(T-1,0,1,len);
    const s0=horiz?stage.x():stage.y(), o=horiz?ox:oy;
    if(sel){ const a=(horiz?sel.x:sel.y)*k+s0, b=((horiz?sel.x+sel.width:sel.y+sel.height))*k+s0; x.fillStyle=hi; if(horiz) x.fillRect(a,0,b-a,T); else x.fillRect(0,a,T,b-a); }
    const vmin=((-s0)/k-o)/upx, vmax=((len-s0)/k-o)/upx;
    x.strokeStyle=fg; x.fillStyle=fg; x.lineWidth=1; x.font='10px system-ui,sans-serif'; x.textBaseline='top';
    for(let v=Math.floor(vmin/minor)*minor; v<=vmax; v+=minor){ const p=Math.round((o+v*upx)*k+s0)+.5, major=Math.abs(v/step-Math.round(v/step))<1e-6, t=major?8:4;
      x.beginPath(); if(horiz){ x.moveTo(p,T); x.lineTo(p,T-t); } else { x.moveTo(T,p); x.lineTo(T-t,p); } x.stroke();
      if(major){ const lab=String(Math.round(v*1000)/1000); if(horiz) x.fillText(lab,p+3,2); else { x.save(); x.translate(2,p+3); x.rotate(Math.PI/2); x.translate(0,-10); x.fillText(lab,0,0); x.restore(); } } }
    if(sel){ x.fillStyle=ACCENT; x.font='bold 10px system-ui,sans-serif'; } };
  one(rx,W,true); one(ry,H,false);
  if(rcn) rcn.textContent=S.unit; }); }
BD.drawRulers=drawRulers;

/* ---------- view: pan and zoom ---------- */
function setView(x,y,k){ k=clamp(k,.02,8); stage.scale({x:k,y:k}); stage.position({x,y}); viewChanged(); }
function zoomAt(k,pt){ const old=sc(); k=clamp(k,.02,8); const w={x:(pt.x-stage.x())/old,y:(pt.y-stage.y())/old}; setView(pt.x-w.x*k,pt.y-w.y*k,k); }
function zoomBy(f){ zoomAt(sc()*f,{x:stage.width()/2,y:stage.height()/2}); }
function fitRect(r,pad){ if(!r||!r.width) return; pad=pad==null?60:pad; const k=clamp(Math.min((stage.width()-pad*2)/r.width,(stage.height()-pad*2)/r.height),.02,8);
  setView(stage.width()/2-(r.x+r.width/2)*k,stage.height()/2-(r.y+r.height/2)*k,k); }
function fitAll(){ const list=items(main); if(!list.length){ setView(stage.width()/2,stage.height()/2,1); return; } fitRect(unionRect(list)); }
function fitSel(){ if(S.sel.length) fitRect(unionRect(S.sel),80); else fitAll(); }
let viewT=0;
function viewChanged(){ const k=sc(), g=20*k;
  wrap.style.backgroundSize=S.grid&&g>=6?g+'px '+g+'px':'0 0'; wrap.style.backgroundPosition=stage.x()+'px '+stage.y()+'px';
  if(k!==uiK) paintUI(); else drawRulers();   // panning moves the overlay with the canvas: nothing to draw again
  if(edit) placeEditor(); emit('view'); clearTimeout(viewT); viewT=setTimeout(()=>scheduleSave(true),800); }
BD.view={set:setView,zoomAt,zoomBy,fitRect,fitAll,fitSel,changed:viewChanged};
function resize(){ stage.size({width:wrap.clientWidth,height:wrap.clientHeight}); viewChanged(); }
new ResizeObserver(()=>resize()).observe(wrap);

/* ---------- snapping ---------- */
const TOL=6;
function snapLines(skip,scopeNodes){
  const xs=[], ys=[];
  scopeNodes.forEach(n=>{ if(skip.includes(n)||!n.visible()) return; const r=wrect(n); xs.push(r.x,r.x+r.width/2,r.x+r.width); ys.push(r.y,r.y+r.height/2,r.y+r.height); });
  return {xs,ys};
}
function targetsFor(list){
  const out=[]; const f=list.length&&!isFrame(list[0])?frameOf(list[0]):null;
  if(f){ out.push(f); items(f).forEach(n=>out.push(n)); }
  else items(main).forEach(n=>out.push(n));
  if(S.entered) items(S.entered).forEach(n=>out.push(n));
  const L=snapLines(list,out);
  if(f){ const gd=f.getAttr('guides'); if(gd&&S.rulers){ (gd.v||[]).forEach(v=>L.xs.push(f.x()+v)); (gd.h||[]).forEach(v=>L.ys.push(f.y()+v)); }
    const g=f.getAttr('lgrid'); if(g&&g.on){ gridCols(f).forEach(c=>L.xs.push(f.x()+c.x,f.x()+c.x+c.w)); const m=g.margin||0; L.ys.push(f.y()+m,f.y()+fsize(f).h-m); }
    const sm=f.getAttr('safe')||0; if(sm>0){ L.xs.push(f.x()+sm,f.x()+fsize(f).w-sm); L.ys.push(f.y()+sm,f.y()+fsize(f).h-sm); } }
  return L;
}
/* equal spacing: snap so the gaps on both sides match, or match a gap already used in the row */
function siblingRects(list){ const p=list[0]&&list[0].getParent(); if(!p) return []; const pool=isFrame(list[0])?frames():items(p); return pool.filter(n=>!list.includes(n)&&n.visible()).map(wrect); }
function gapSnap(r,R,X,tol){
  const st=o=>X?o.x:o.y, en=o=>X?o.x+o.width:o.y+o.height, a0=X?r.x:r.y, len=X?r.width:r.height, c0=X?r.y:r.x, cl=X?r.height:r.width;
  const row=R.filter(o=>{ const p=X?o.y:o.x, q=X?o.height:o.width; return p<c0+cl&&p+q>c0; });
  const lo=row.filter(o=>en(o)<=a0+tol).sort((m,n)=>en(n)-en(m))[0], hi=row.filter(o=>st(o)>=a0+len-tol).sort((m,n)=>st(m)-st(n))[0];
  const cands=[]; if(lo&&hi) cands.push((en(lo)+st(hi)-len)/2);
  const srt=row.slice().sort((m,n)=>st(m)-st(n)); for(let i=1;i<srt.length;i++){ const g=st(srt[i])-en(srt[i-1]); if(g>1){ if(lo) cands.push(en(lo)+g); if(hi) cands.push(st(hi)-g-len); } }
  let best=null; cands.forEach(p=>{ const d=p-a0; if(Math.abs(d)<=tol&&(!best||Math.abs(d)<Math.abs(best.d))) best={d,p}; }); if(!best) return null;
  const p=best.p, mid=c0+cl/2, marks=[]; if(lo) marks.push(X?[en(lo),mid,p,mid]:[mid,en(lo),mid,p]); if(hi) marks.push(X?[p+len,mid,st(hi),mid]:[mid,p+len,mid,st(hi)]);
  return {d:best.d,marks}; }
function drawMarks(marks){ const k=sc(); marks.forEach(([x1,y1,x2,y2])=>{ const len=Math.round(Math.hypot(x2-x1,y2-y1)); if(len<1) return;
  guideG.add(new Konva.Line({points:[x1,y1,x2,y2],stroke:GUIDE,strokeWidth:1,strokeScaleEnabled:false}));
  const lb=new Konva.Label({x:(x1+x2)/2,y:(y1+y2)/2}); lb.add(new Konva.Tag({fill:GUIDE,cornerRadius:3/k})); lb.add(new Konva.Text({text:fmtU(len,S.sel[0]?dpiOf(S.sel[0]):S.dpi),fontSize:11/k,padding:3/k,fill:'#fff',fontFamily:'system-ui,sans-serif',fontStyle:'bold'}));
  lb.offsetX(lb.width()/2); lb.offsetY(lb.height()/2); guideG.add(lb); }); ui.batchDraw(); }
function snapBox(r,lines){ const k=sc(), tol=TOL/k; let dx=0,dy=0,bx=null,by=null;
  const cand=[r.x,r.x+r.width/2,r.x+r.width]; let best=tol+1;
  cand.forEach(c=>lines.xs.forEach(l=>{ const d=l-c; if(Math.abs(d)<Math.abs(best)&&Math.abs(d)<=tol){ best=d; bx=l; } })); if(bx!=null) dx=best;
  const cy=[r.y,r.y+r.height/2,r.y+r.height]; best=tol+1;
  cy.forEach(c=>lines.ys.forEach(l=>{ const d=l-c; if(Math.abs(d)<Math.abs(best)&&Math.abs(d)<=tol){ best=d; by=l; } })); if(by!=null) dy=best;
  return {dx,dy,gx:bx,gy:by}; }
function drawGuides(gx,gy,r){ guideG.destroyChildren(); const big=1e6;
  if(gx!=null) guideG.add(new Konva.Line({points:[gx,r?Math.min(r.y-80/sc(),r.y):-big,gx,r?r.y+r.height+80/sc():big],stroke:GUIDE,strokeWidth:1,strokeScaleEnabled:false}));
  if(gy!=null) guideG.add(new Konva.Line({points:[r?r.x-80/sc():-big,gy,r?r.x+r.width+80/sc():big,gy],stroke:GUIDE,strokeWidth:1,strokeScaleEnabled:false}));
  ui.batchDraw(); }
function clearGuides(){ guideG.destroyChildren(); ui.batchDraw(); }

/* resize handles snap too (only for objects that aren't turned) */
let anchorLines=null;
tr.anchorDragBoundFunc((oldPos,newPos)=>{
  if(!S.snap||!anchorLines) return newPos; if(tr.nodes().some(n=>Math.abs(n.getAbsoluteRotation()%90)>.01)) return newPos;
  const k=sc(), tol=TOL; let x=newPos.x, y=newPos.y, gx=null, gy=null;
  const a=tr.getActiveAnchor()||''; const hx=!/center/.test(a), vy=!/middle/.test(a);
  if(hx) for(const l of anchorLines.xs){ const sx=l*k+stage.x(); if(Math.abs(sx-x)<=tol){ x=sx; gx=l; break; } }
  if(vy) for(const l of anchorLines.ys){ const sy=l*k+stage.y(); if(Math.abs(sy-y)<=tol){ y=sy; gy=l; break; } }
  drawGuides(gx,gy,null); return {x,y}; });

/* turn the stretch the handles make into real sizes, so strokes, corners and text stay crisp */
function bakeScale(n){
  const k=kind(n), sx=n.scaleX(), sy=n.scaleY(), ax=Math.abs(sx), ay=Math.abs(sy), anchor=tr.getActiveAnchor()||'';
  if(k==='frame'){ const b=bleedOf(n), s=fsize(n); setFrameSize(n,(s.w+2*b)*ax-2*b,(s.h+2*b)*ay-2*b); n.scale({x:1,y:1}); return; }
  if(k==='group'&&BD.flex&&BD.flex.of(n)){ BD.flex.resize(n,ax,ay); n.scale({x:Math.sign(sx)||1,y:Math.sign(sy)||1}); return; }
  if(k==='text'){ if(/middle-(left|right)/.test(anchor)){ n.width(Math.max(24,n.width()*ax)); n.setAttr('autoW',false); }
      else { n.fontSize(Math.max(4,n.fontSize()*ay)); if(!n.getAttr('autoW')) n.width(Math.max(24,n.width()*ax)); n.padding(n.padding()*ay); }
      n.scale({x:Math.sign(sx)||1,y:Math.sign(sy)||1}); if(n.getAttr('autoW')) n.width(undefined); return; }
  if((k==='image'||k==='asset')&&BD.photo&&BD.photo.bake(n)) return;   /* a side handle cuts that side (board-crop.js) */
  if(k==='rect'||k==='image'||k==='asset'||k==='sticker'){ n.width(Math.max(2,n.width()*ax)); n.height(Math.max(2,n.height()*ay)); n.scale({x:Math.sign(sx)||1,y:Math.sign(sy)||1}); if(k!=='rect'&&k!=='sticker') applyCrop(n); return; }
  if(k==='ellipse'){ n.radiusX(Math.max(1,n.radiusX()*ax)); n.radiusY(Math.max(1,n.radiusY()*ay)); n.scale({x:Math.sign(sx)||1,y:Math.sign(sy)||1}); return; }
  if(k==='line'||k==='arrow'){ n.points(n.points().map((v,i)=>i%2?v*ay:v*ax)); n.scale({x:Math.sign(sx)||1,y:Math.sign(sy)||1}); return; }
}
tr.on('transformstart',()=>{ if(drag&&drag.type!=='move'&&drag.type!=='pan'&&drag.type!=='pinch'){ const p=drag.prevSel; drag=null; marquee.visible(false); if(p) select(p,{quiet:true}); } anchorLines=S.snap?targetsFor(tr.nodes()):null; transforming=true; hitsOff(); });
tr.on('transform',()=>{ tr.nodes().forEach(n=>{ bakeScale(n); applyFill(n); }); if(!trRaf) trRaf=requestAnimationFrame(()=>{ trRaf=0; if(!transforming) return; badge(); tr.nodes().some(isFrame)?paintUI():paintLight(); emit('geom'); }); });
tr.on('transformend',()=>{ transforming=false; anchorLines=null; if(BD.photo) BD.photo.baked(); hitsOn(); clearGuides(); paintUI(); tr.nodes().forEach(n=>{ applyFx(n); }); badge(true); changed(); emit('geom'); });
let transforming=false, trRaf=0;
/* while something is dragged nothing needs picking, so the hidden hit picture isn't drawn (half the work of a frame) */
function hitsOff(){ main.listening(false); }
function hitsOn(){ if(!main.listening()){ main.listening(true); main.drawHit(); } }

/* ---------- size badge (W × H under the selection while moving/resizing) ---------- */
const badgeEl=$('badge');
function badge(hide,txt){ if(hide){ badgeEl.hidden=true; return; } const r=S.sel.length?unionRect(S.sel):null; if(!r){ badgeEl.hidden=true; return; }
  const dp=dpiOf(S.sel[0]); const p=toScreen({x:r.x+r.width/2,y:r.y+r.height}); badgeEl.textContent=txt||fmtU(r.width,dp)+' × '+fmtU(r.height,dp)+(S.unit==='px'?'':' '+S.unit); badgeEl.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y+12)}px) translateX(-50%)`; badgeEl.hidden=false; }
BD.badge=badge; BD.busyMove=()=>!!drag||transforming;

/* ---------- pointer: select, move, marquee, draw, pan ---------- */
let drag=null, spaceDown=false, edit=null;
const ptrs=new Map();
function spt(e){ const r=stage.container().getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; }
function nearAnchor(p){ if(!tr.nodes().length||!tr.visible()) return false; return tr.getChildren(c=>c.getClassName()==='Rect'&&c.name()!=='back'&&c.visible()&&c.listening()).some(a=>{ const r=a.getClientRect(); return p.x>=r.x-3&&p.x<=r.x+r.width+3&&p.y>=r.y-3&&p.y<=r.y+r.height+3; }); }
function trPart(shape){ let p=shape; while(p){ if(p===tr) return true; p=p.getParent(); } return false; }
function pick(shape,deep){
  if(!shape) return null;
  if(shape.getLayer()===ui){ const ref=shape.getAttr('frameRef'); if(ref){ const f=main.findOne('#'+ref); return f?{node:f,label:true}:null; } return null; }
  if(shape.hasName('frame-bg')){ const f=shape.getParent(); return isLocked(f)?{empty:true}:{bg:f}; }
  let n=shape;
  if(deep){ while(n.getParent()&&!isObj(n)&&n.getParent()!==main) n=n.getParent(); }
  else while(n.getParent()&&n.getParent()!==main&&!isFrame(n.getParent())&&n.getParent()!==S.entered) n=n.getParent();
  if(!isObj(n)&&!isFrame(n)) return null;
  for(let p=n;p&&p!==main;p=p.getParent()) if(isLocked(p)&&!isFrame(p)) return {locked:n,bg:frameOf(n)};
  return {node:n};
}
BD.pick=pick;
function setTool(t){ S.tool=t; wrap.dataset.tool=t; if(t!=='select'&&S.entered){ S.entered=null; } emit('tool',t); }
BD.setTool=setTool;
const DRAW_TOOLS=['frame','rect','ellipse','line','arrow','text','pen','star','poly'];
function placeBadge(p){ badgeEl.style.transform=`translate(${Math.round(p.x+14)}px,${Math.round(p.y+14)}px)`; }

wrap.addEventListener('contextmenu',e=>{ e.preventDefault(); if(e.target.closest(OVER)) return; const p=spt(e), hit=pick(stage.getIntersection(p));
  if(hit&&hit.node&&!S.sel.includes(hit.node)) select([hit.node]); else if(!hit||hit.empty||(hit.bg&&!hit.node)) { if(hit&&hit.bg&&!items(hit.bg).length) select([hit.bg]); }
  emit('context',{x:e.clientX,y:e.clientY,world:toWorld(p)}); });

/* clicks on the canvas never steal focus (so a new text box keeps it); a field in a panel gives it back */
wrap.addEventListener('mousedown',e=>{ if(!e.target.closest('.ed-text,input,textarea,select,button')) e.preventDefault(); });
const OVER='.ed-text,.vl-ctl,.vs-sheet,.crop-pad,.crop-bar,.b-corner,.drop-hint,.dock,.qbar,.ruler-c';
wrap.addEventListener('pointerdown',e=>{
  if(e.target.closest(OVER)) return;
  flushMove(); if(!drag&&!transforming) hitsOn();
  const ae=document.activeElement; if(ae&&ae!==document.body&&!ae.classList.contains('ed-text')&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) ae.blur();
  const p=spt(e); ptrs.set(e.pointerId,p);
  if(edit) commitEdit();
  if(ptrs.size===2){ // two fingers: pinch to zoom, move to pan
    cancelDrag(); const [a,b]=[...ptrs.values()]; drag={type:'pinch',d0:Math.hypot(a.x-b.x,a.y-b.y),k0:sc(),c0:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},s0:stage.position()}; hitsOff(); return; }
  if(ptrs.size>2) return;
  if(e.button===2) return;
  const shape=stage.getIntersection(p);
  if(shape&&trPart(shape)) return;     // the selection handles take it from here
  if(nearAnchor(p)) return;
  wrap.setPointerCapture(e.pointerId);
  const w=toWorld(p);
  if(e.target.closest('.ruler')){ drag={type:'guide',axis:e.target.id==='rulerX'?'h':'v',f:null,idx:null}; return; }
  if(shape&&shape.hasName('guide')){ drag={type:'guide',axis:shape.getAttr('axis'),f:main.findOne('#'+shape.getAttr('guideOf')),idx:shape.getAttr('idx')}; return; }
  if(S.tool==='eraser'){ drag={type:'erase',hit:false}; eraseAt(w); return; }
  const touchPan=e.pointerType==='touch'&&S.tool==='select'&&!shape;
  if(e.button===1||spaceDown||S.tool==='hand'||touchPan){ drag={type:'pan',p0:p,s0:stage.position(),tap:touchPan}; hitsOff(); wrap.classList.add('panning'); e.preventDefault(); return; }
  if(DRAW_TOOLS.includes(S.tool)){ startDraw(w,p,e); return; }
  const prevSel=[...S.sel];
  const hit=pick(shape,e.ctrlKey||e.metaKey);
  if(S.entered&&(!hit||!hit.node||!S.entered.isAncestorOf(hit.node))){ S.entered=null; paintUI(); }
  const inSelBox=S.sel.length>1&&!e.shiftKey&&(()=>{ const r=unionRect(S.sel); return w.x>=r.x&&w.x<=r.x+r.width&&w.y>=r.y&&w.y<=r.y+r.height; })();
  if(hit&&hit.node){
    const n=hit.node;
    if(e.shiftKey){ if(S.sel.includes(n)) select(S.sel.filter(x=>x!==n)); else select([...S.sel.filter(x=>!isFrame(x)||isFrame(n)),n]); }
    else if(!S.sel.includes(n)&&!inSelBox) select([n]);
    drag={type:'pending',p0:p,w0:w,alt:e.altKey,via:hit.label?'label':'node',prevSel,n};
    /* bsr-board: on a phone, press and hold a thing to add it to the selection (or take it out): several at once without a keyboard */
    if(e.pointerType==='touch'&&!isFrame(n)){ const d0=drag; d0.hold=setTimeout(()=>{ if(drag!==d0) return; const base=d0.prevSel.filter(x=>!isFrame(x)&&x!==n);
      select(d0.prevSel.includes(n)?base:[...base,n]); drag=null; d0.held=true; try{ Studio.lab.haptic&&Studio.lab.haptic(); }catch(_){} toast(S.sel.length>1?S.sel.length+' selected. Hold another to add it.':'Hold another thing to select it too.'); },480); }
    return;
  }
  if(inSelBox){ drag={type:'pending',p0:p,w0:w,alt:e.altKey,prevSel}; return; }
  if(hit&&hit.bg&&!items(hit.bg).length&&!e.shiftKey){ select([hit.bg]); drag={type:'pending',p0:p,w0:w,alt:e.altKey,prevSel}; return; }
  // empty canvas or a frame's empty area: drag a box to select
  if(!e.shiftKey) select([]);
  drag={type:'marquee',w0:w,scope:hit&&hit.bg?hit.bg:main,base:e.shiftKey?[...S.sel]:[],prevSel};
});
wrap.addEventListener('pointermove',e=>{ if(!drag&&e.target.closest(OVER)) return;
  const p=spt(e); if(ptrs.has(e.pointerId)) ptrs.set(e.pointerId,p);
  if(!drag){ hover(p); return; }
  if(drag.type==='draw'||drag.type==='erase'||!mvRaf){ dragStep(p,e); if(!mvRaf) mvRaf=requestAnimationFrame(()=>{ mvRaf=0; flushMove(); }); } else mvNext=[p,e]; });   // one step per screen frame, however fast the mouse reports; a drawing keeps every point
let mvRaf=0, mvNext=null;
function flushMove(){ const m=mvNext; mvNext=null; if(m&&drag) dragStep(m[0],m[1]); }
function dragStep(p,e){
  if(drag.type==='pinch'){ if(ptrs.size<2) return; const [a,b]=[...ptrs.values()], d=Math.hypot(a.x-b.x,a.y-b.y), c={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    const k=clamp(drag.k0*d/Math.max(1,drag.d0),.02,8), w0={x:(drag.c0.x-drag.s0.x)/drag.k0,y:(drag.c0.y-drag.s0.y)/drag.k0};
    setView(c.x-w0.x*k,c.y-w0.y*k,k); return; }
  if(drag.type==='pan'){ if(Math.hypot(p.x-drag.p0.x,p.y-drag.p0.y)>=6) drag.tap=false; stage.position({x:drag.s0.x+p.x-drag.p0.x,y:drag.s0.y+p.y-drag.p0.y}); viewChanged(); return; }
  const w=toWorld(p);
  if(drag.type==='guide'){ const f=drag.f||frameAt(w)||activeFrame(); if(!f) return; drag.f=f; const v=Math.round(drag.axis==='v'?w.x-f.x():w.y-f.y()); drag.v=v; drag.out=S.rulers&&(drag.axis==='v'?p.x<20:p.y<20);
    guideG.destroyChildren(); if(!drag.out) guideG.add(guideLine(f,drag.axis,-1,v)); ui.batchDraw(); badgeEl.textContent=(drag.axis==='v'?'X ':'Y ')+fmtU(v,dpiOf(f))+(S.unit==='px'?'':' '+S.unit); badgeEl.hidden=false; placeBadge(p); return; }
  if(drag.type==='erase'){ eraseAt(w); return; }
  if(drag.type==='pending'){ if(Math.hypot(p.x-drag.p0.x,p.y-drag.p0.y)<(e.pointerType==='touch'?8:4)) return; clearTimeout(drag.hold); startMove(drag.alt); if(!drag) return; }
  if(drag.type==='move'){ moveTo(w,e); return; }
  if(drag.type==='marquee'){ const r=normRect(drag.w0,w); marquee.setAttrs({...r,visible:true});
    const hits=items(drag.scope).filter(n=>n.visible()&&!isLocked(n)&&Konva.Util.haveIntersection(r,wrect(n)));
    select([...new Set([...drag.base,...hits])],{quiet:true}); ui.batchDraw(); return; }
  if(drag.type==='draw'){ drawMove(w,e); return; }
}
function endPtr(e){ if(ptrs.has(e.pointerId)) flushMove();
  ptrs.delete(e.pointerId);
  try{ endDrag(e); } finally{ if(!drag&&!transforming) hitsOn(); } }
function endDrag(e){
  if(!drag) return;
  if(drag.type==='pinch'){ if(ptrs.size<2){ drag=null; } return; }
  const d=drag; drag=null; clearTimeout(d.hold);
  /* bsr-board: a double tap on a phone edits the words (text) or crops (photo), like a double-click */
  if(d.type==='pending'&&e.pointerType==='touch'&&e.type==='pointerup'&&d.n){ const t=Date.now(), l=lastTap; lastTap={n:d.n,t,p:d.p0};
    if(l&&l.n===d.n&&t-l.t<380&&Math.hypot(l.p.x-d.p0.x,l.p.y-d.p0.y)<30){ lastTap=null; dtapAt=t; const k=kind(d.n); if(k==='text'&&!isLocked(d.n)) startEdit(d.n); else if(k==='image'||k==='asset') emit('crop',d.n); return; } }
  if(d.type==='pan'){ wrap.classList.remove('panning'); if(d.tap&&e.type==='pointerup'&&S.sel.length) select([]); return; }   // a still tap on the empty canvas lets go of the selection (1.42.0)
  if(d.type==='move'){ endMove(d.list); return; }
  if(d.type==='marquee'){ marquee.visible(false); ui.batchDraw(); emit('select',S.sel); return; }
  if(d.type==='draw'){ endDraw(d); return; }
  if(d.type==='erase'){ if(d.hit){ changed(); emit('doc'); } return; }
  if(d.type==='guide'){ guideG.destroyChildren(); badge(true); const f=d.f; if(!f||d.v==null){ ui.batchDraw(); return; }
    const gd=JSON.parse(JSON.stringify(f.getAttr('guides')||{v:[],h:[]})); const arr=gd[d.axis]||(gd[d.axis]=[]);
    if(d.idx!=null){ if(d.out) arr.splice(d.idx,1); else arr[d.idx]=d.v; } else if(!d.out) arr.push(d.v);
    f.setAttr('guides',gd); paintUI(); changed(); return; }
}
wrap.addEventListener('pointerup',endPtr); wrap.addEventListener('pointercancel',endPtr);
let lastTap=null, dtapAt=0;
wrap.addEventListener('dblclick',e=>{ if(e.target.closest(OVER)||Date.now()-dtapAt<700) return;
  const p=spt(e), shape=stage.getIntersection(p); if(shape&&trPart(shape)){ const n=S.sel[0]; if(n&&kind(n)==='text') startEdit(n); else if(n&&(kind(n)==='image'||kind(n)==='asset')) emit('crop',n); return; }
  const hit=pick(shape); if(!hit) return;
  if(hit.label){ emit('rename',hit.node); return; }
  const n=hit.node; if(!n) return;
  if(kind(n)==='text'){ startEdit(n); return; }
  if(kind(n)==='group'||kind(n)==='mask'||kind(n)==='bool'){ S.entered=n; let inner=pick(shape,true); /* go one level in at a time */ if(inner&&inner.node){ let c=inner.node; while(c.getParent()&&c.getParent()!==n) c=c.getParent(); select([c]); } paintUI(); return; }
  if(kind(n)==='barcode'||kind(n)==='qr'||kind(n)==='arc'){ emit('editspecial',n); return; }
  if(kind(n)==='image'||kind(n)==='asset') emit('crop',n);
});
function normRect(a,b){ return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)}; }
function cancelDrag(){ mvNext=null; if(drag&&drag.type==='move') endMove(); if(drag&&drag.type==='marquee'){ marquee.visible(false); } drag=null; }

/* hold Alt to measure: distances from the selection to the thing under the pointer (or its frame) */
let altDown=false, lastP=null;
const frameRect=f=>({x:f.x(),y:f.y(),width:fsize(f).w,height:fsize(f).h});
function measure(p){ guideG.destroyChildren(); if(!altDown||!S.sel.length||drag){ ui.batchDraw(); return; }
  const a=unionRect(S.sel); let t=null;
  if(p){ const sh=stage.getIntersection(p), h=sh&&!trPart(sh)?pick(sh):null; if(h&&h.node&&!S.sel.includes(h.node)&&!h.label) t=wrect(h.node); else if(h&&h.bg&&!S.sel.includes(h.bg)) t=frameRect(h.bg); }
  if(!t){ const f=!isFrame(S.sel[0])&&frameOf(S.sel[0]); if(f) t=frameRect(f); }
  if(!t){ ui.batchDraw(); return; }
  const k=sc(), L=[], ay=a.y+a.height/2, ax=a.x+a.width/2, ar=a.x+a.width, ab=a.y+a.height, tr_=t.x+t.width, tb=t.y+t.height;
  if(ar<=t.x) L.push([ar,ay,t.x,ay]); else if(tr_<=a.x) L.push([tr_,ay,a.x,ay]); else { if(t.x<a.x) L.push([t.x,ay,a.x,ay]); if(tr_>ar) L.push([ar,ay,tr_,ay]); }
  if(ab<=t.y) L.push([ax,ab,ax,t.y]); else if(tb<=a.y) L.push([ax,tb,ax,a.y]); else { if(t.y<a.y) L.push([ax,t.y,ax,a.y]); if(tb>ab) L.push([ax,ab,ax,tb]); }
  guideG.add(new Konva.Rect({...t,stroke:GUIDE,strokeWidth:1,dash:[4,3],strokeScaleEnabled:false}));
  L.forEach(([x1,y1,x2,y2])=>{ const len=Math.round(Math.hypot(x2-x1,y2-y1)); if(len<1) return;
    guideG.add(new Konva.Line({points:[x1,y1,x2,y2],stroke:GUIDE,strokeWidth:1,strokeScaleEnabled:false}));
    const lb=new Konva.Label({x:(x1+x2)/2,y:(y1+y2)/2}); lb.add(new Konva.Tag({fill:GUIDE,cornerRadius:3/k})); lb.add(new Konva.Text({text:String(len),fontSize:11/k,padding:3/k,fill:'#fff',fontFamily:'system-ui,sans-serif',fontStyle:'bold'}));
    lb.offsetX(lb.width()/2); lb.offsetY(lb.height()/2); guideG.add(lb); });
  ui.batchDraw(); }
BD.setAlt=v=>{ if(altDown===v) return; altDown=v; measure(v?lastP:null); };
let hoverRaf=0;
function hover(p){ lastP=p; if(altDown){ measure(p); } if(hoverRaf) return; hoverRaf=requestAnimationFrame(()=>{ hoverRaf=0; if(drag||transforming){ hoverBox.visible(false); return; }
  const shape=stage.getIntersection(p); wrap.style.cursor=shape&&shape.hasName('guide')?(shape.getAttr('axis')==='v'?'ew-resize':'ns-resize'):''; const hit=shape&&!trPart(shape)?pick(shape):null; const n=hit&&hit.node;
  if(n&&!S.sel.includes(n)){ const r=wrect(n); hoverBox.setAttrs({...r,visible:true}); } else hoverBox.visible(false);
  ui.batchDraw(); }); }

/* moving the selection */
function startMove(dup){
  let list=S.sel.filter(n=>!isLocked(n)); if(!list.length){ drag=null; return; }
  if(dup){ list=duplicate(list,0); }
  const r=unionRect(list);
  drag={type:'move',list,w0:drag.w0,r0:r,start:list.map(n=>n.absolutePosition()),lines:S.snap?targetsFor(list):null,sibs:S.snap?siblingRects(list):[],
    home:list.map(n=>({p:n.getParent(),z:n.zIndex()})),rank:rankOf(list),fr:list.some(isFrame)};
  hoverBox.visible(false); hitsOff();
}
/* bc-core: which of these is above which, all over the board (a frame's things sit at the frame's level) */
function rankOf(list){ const key=n=>{ const k=[]; let p=n; while(p&&p!==main){ k.unshift(p.zIndex()); p=p.getParent(); } return k; }, ks=new Map(list.map(n=>[n,key(n)]));
  const cmp=(a,b)=>{ const x=ks.get(a), y=ks.get(b); for(let i=0;i<Math.max(x.length,y.length);i++){ const d=(x[i]??-1)-(y[i]??-1); if(d) return d; } return 0; }; return new Map(list.slice().sort(cmp).map((n,i)=>[n,i])); }
/* bc-core: after things moved into another frame together they keep their own order (a photo that got there last used to land on top and hide the words),
   and things that come back to the frame they started in get their old place back */
function keepOrder(d,p){ const back=[], came=[]; d.list.forEach((n,i)=>{ if(n.getParent()!==p) return; (d.home[i].p===p?back:came).push({n,z:d.home[i].z}); });
  came.sort((a,b)=>d.rank.get(a.n)-d.rank.get(b.n)).forEach(o=>o.n.moveToTop()); back.sort((a,b)=>a.z-b.z).forEach(o=>o.n.zIndex(Math.min(o.z,p.children.length-1))); }
function moveTo(w,e){
  const d=drag; let dx=w.x-d.w0.x, dy=w.y-d.w0.y;
  if(e.shiftKey){ if(Math.abs(dx)>Math.abs(dy)) dy=0; else dx=0; }
  let gx=null, gy=null;
  let marks=[];
  if(d.lines&&!e.ctrlKey&&!e.metaKey){ const s=snapBox({x:d.r0.x+dx,y:d.r0.y+dy,width:d.r0.width,height:d.r0.height},d.lines); dx+=s.dx; dy+=s.dy; gx=s.gx; gy=s.gy;
    const tol=TOL/sc(), rr={x:d.r0.x+dx,y:d.r0.y+dy,width:d.r0.width,height:d.r0.height};
    if(gx==null){ const g=gapSnap(rr,d.sibs,true,tol); if(g){ dx+=g.d; rr.x+=g.d; marks=marks.concat(g.marks); } }
    if(gy==null){ const g=gapSnap(rr,d.sibs,false,tol); if(g){ dy+=g.d; marks=marks.concat(g.marks); } } }
  dx=Math.round(dx); dy=Math.round(dy);
  const k=sc();
  d.list.forEach((n,i)=>{ n.absolutePosition({x:d.start[i].x+dx*k,y:d.start[i].y+dy*k}); });
  // objects follow the frame under them (so they never vanish behind a frame's edge)
  const into=new Set();
  d.list.forEach((n,i)=>{ if(isFrame(n)||(n.getParent()!==main&&!isFrame(n.getParent()))) return; const r=wrect(n), c={x:r.x+r.width/2,y:r.y+r.height/2}, f=frameAt(c)||main;
    if(f!==n.getParent()){ reparent(n,f); into.add(f); const a=n.absolutePosition(); d.start[i]={x:a.x-dx*k,y:a.y-dy*k}; } });
  if(into.size){ into.forEach(f=>keepOrder(d,f)); tr.nodes(tr.nodes()); }
  const r={x:d.r0.x+dx,y:d.r0.y+dy,width:d.r0.width,height:d.r0.height};
  if(gx!=null||gy!=null) drawGuides(gx,gy,r); else clearGuides();
  if(marks.length) drawMarks(marks);
  tr.forceUpdate(); d.fr?paintUI():paintLight(); { const dp=dpiOf(d.list[0]), o=frameOrigin(d.list[0]); badge(false,'X '+fmtU(r.x-o.x,dp)+'   Y '+fmtU(r.y-o.y,dp)); }
  emit('geom');
}
/* eraser: removes the part of a drawing it passes over (drawings split where they're cut) */
function eraseAt(w){ const sp=toScreen(w), R=Math.max(4,S.pen.size)*sc();
  main.find(n=>kind(n)==='pen'&&n.isVisible()&&!isLocked(n)).forEach(n=>{ const inv=n.getAbsoluteTransform().copy().invert(), pt=inv.point(sp), r=R/Math.abs(n.getAbsoluteScale().x)+n.strokeWidth()/2, P=n.points();
    let cut=false; const keep=[]; for(let i=0;i<P.length;i+=2){ const k=Math.hypot(P[i]-pt.x,P[i+1]-pt.y)>r; keep.push(k); if(!k) cut=true; } if(!cut) return;
    const runs=[]; let cur=[]; keep.forEach((k,j)=>{ if(k) cur.push(P[j*2],P[j*2+1]); else { if(cur.length>=4) runs.push(cur); cur=[]; } }); if(cur.length>=4) runs.push(cur);
    const par=n.getParent(), z=n.zIndex(); runs.forEach(pts=>{ const c=n.clone({id:uid(),points:pts}); par.add(c); c.zIndex(Math.min(z,par.children.length-1)); }); n.destroy(); drag.hit=true; });
  main.batchDraw(); }
function frameOrigin(n){ const f=n&&!isFrame(n)&&frameOf(n); return f?{x:f.x(),y:f.y()}:{x:0,y:0}; }
function endMove(list){ clearGuides(); badge(true); if(!list&&drag) list=drag.list; if(drag) drag=null; if(BD.safe&&list) BD.safe.dropped(list); if(BD.flex&&list) BD.flex.dropped(list); changed(); emit('geom'); emit('doc'); }

/* drawing new shapes, frames, text and freehand lines */
function startDraw(w,p,e){
  const t=S.tool, c=brandColors();
  if(t==='text'){ const f=frameAt(w); const n=makeText('',{fontSize:f?Math.round(fsize(f).w/12):72,autoW:true}); (f||main).add(n); const l=toLocal(f||main,p); n.position({x:Math.round(l.x),y:Math.round(l.y-n.fontSize()/2)}); select([n]); setTool('select'); startEdit(n,true); return; }
  const parent=t==='frame'?main:(frameAt(w)||main), l=toLocal(parent,p);
  let n;
  if(t==='frame'){ n=makeFrame(w.x,w.y,1,1); n.setAttr('label','Frame '+frames().length); }
  else if(t==='rect') n=obj('Rect',{kind:'rect',x:l.x,y:l.y,width:1,height:1,fill:c.accent});
  else if(t==='ellipse') n=obj('Ellipse',{kind:'ellipse',x:l.x,y:l.y,radiusX:1,radiusY:1,fill:c.accent});
  else if(t==='star') n=obj('Star',{kind:'star',x:l.x,y:l.y,numPoints:5,innerRadius:1,outerRadius:2,fill:c.accent});
  else if(t==='poly') n=obj('RegularPolygon',{kind:'poly',x:l.x,y:l.y,sides:3,radius:1,fill:c.accent});
  else if(t==='line') n=obj('Line',{kind:'line',x:l.x,y:l.y,points:[0,0,0,0],stroke:c.ink,strokeWidth:10,lineCap:'round',lineJoin:'round',hitStrokeWidth:30});
  else if(t==='arrow') n=obj('Arrow',{kind:'arrow',x:l.x,y:l.y,points:[0,0,0,0],stroke:c.ink,fill:c.ink,strokeWidth:10,pointerLength:32,pointerWidth:32,lineCap:'round',lineJoin:'round',hitStrokeWidth:30});
  else if(t==='pen'){ const pen=S.pen; n=obj('Line',{kind:'pen',x:l.x,y:l.y,points:[0,0],stroke:pen.color,strokeWidth:pen.size,lineCap:'round',lineJoin:'round',tension:.4,hitStrokeWidth:Math.max(20,pen.size),
      opacity:pen.mode==='marker'?.45:1,globalCompositeOperation:pen.mode==='marker'?'multiply':'source-over'}); }
  if(t!=='frame') parent.add(n);
  select([],{quiet:true});
  drag={type:'draw',tool:t,node:n,w0:w,l0:l,parent,p0:p};
}
function drawMove(w,e){
  const d=drag, n=d.node, l=toLocal(d.parent,toScreen(w));
  let dx=l.x-d.l0.x, dy=l.y-d.l0.y;
  if(d.tool==='pen'){ const pts=n.points(); const lx=pts[pts.length-2], ly=pts[pts.length-1]; if(Math.hypot(dx-lx,dy-ly)>2/sc()) n.points(pts.concat([dx,dy])); main.batchDraw(); return; }
  if(d.tool==='line'||d.tool==='arrow'){ if(e.shiftKey){ const a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4), len=Math.hypot(dx,dy); dx=Math.cos(a)*len; dy=Math.sin(a)*len; } n.points([0,0,dx,dy]); badge(false,Math.round(Math.hypot(dx,dy))+' px'); main.batchDraw(); return; }
  if(e.shiftKey){ const m=Math.max(Math.abs(dx),Math.abs(dy)); dx=Math.sign(dx||1)*m; dy=Math.sign(dy||1)*m; }
  const x=Math.min(d.l0.x,d.l0.x+dx), y=Math.min(d.l0.y,d.l0.y+dy), W=Math.abs(dx), H=Math.abs(dy);
  if(d.tool==='frame'){ n.position({x:Math.round(x),y:Math.round(y)}); setFrameSize(n,W,H); paintUI(); }
  else if(d.tool==='rect') n.setAttrs({x,y,width:W,height:H});
  else if(d.tool==='ellipse') n.setAttrs({x:x+W/2,y:y+H/2,radiusX:W/2,radiusY:H/2});
  else if(d.tool==='star') n.setAttrs({x:x+W/2,y:y+H/2,outerRadius:Math.max(W,H)/2,innerRadius:Math.max(W,H)/2*.45});
  else if(d.tool==='poly') n.setAttrs({x:x+W/2,y:y+H/2,radius:Math.max(W,H)/2});
  badge(false,Math.round(W)+' × '+Math.round(H)); main.batchDraw();
}
function endDraw(d){
  const n=d.node; badge(true);
  const r=n.getClientRect({relativeTo:d.parent});
  const small=r.width*sc()<6&&r.height*sc()<6;
  if(d.tool==='pen'){ if(n.points().length<4){ n.points([0,0,.1,.1]); } changed(); emit('doc'); return; }
  if(small){ // a click without dragging: drop a default size
    if(d.tool==='frame'){ setFrameSize(n,1080,1920); n.position({x:Math.round(d.w0.x),y:Math.round(d.w0.y)}); }
    else if(d.tool==='rect') n.setAttrs({width:300,height:300,x:d.l0.x-150,y:d.l0.y-150});
    else if(d.tool==='ellipse') n.setAttrs({radiusX:150,radiusY:150});
    else if(d.tool==='star') n.setAttrs({outerRadius:150,innerRadius:68});
    else if(d.tool==='poly') n.setAttrs({radius:150});
    else if(d.tool==='line'||d.tool==='arrow') n.points([0,0,400,0]);
  }
  if(d.tool==='frame'){ const s=fsize(n); setFrameSize(n,s.w,s.h); }
  if(n.width&&kind(n)==='rect'){ n.width(Math.round(n.width())); n.height(Math.round(n.height())); }
  applyFill(n); setTool('select'); select([n]); changed(); emit('doc'); paintUI();
}

/* ---------- editing text in place ---------- */
function startEdit(n,fresh){
  if(isLocked(n)) return;
  const ta=document.createElement('textarea'); ta.className='ed-text'; ta.value=n.text(); ta.setAttribute('dir','auto'); ta.spellcheck=false;
  wrap.appendChild(ta); edit={n,ta,fresh,before:n.text()}; tr.nodes([]); n.opacity(n.opacity()); n.hide(); main.batchDraw();
  placeEditor(); ta.focus(); if(fresh) ta.select(); else ta.select();
  ta.addEventListener('input',()=>{ n.text(ta.value||' '); prepText(n); if(BD.flex) BD.flex.reflow(); placeEditor(); });
  ta.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Escape'||(e.key==='Enter'&&(e.metaKey||e.ctrlKey))){ e.preventDefault(); commitEdit(); } });
  ta.addEventListener('blur',()=>setTimeout(()=>{ if(edit&&edit.ta===ta) commitEdit(); },0));
}
function placeEditor(){ if(!edit) return; const {n,ta}=edit, k=n.getAbsoluteScale().x, p=n.absolutePosition(), rot=n.getAbsoluteRotation();
  const fs=n.fontSize()*k, pad=n.padding()*k;
  Object.assign(ta.style,{left:p.x+'px',top:p.y+'px',fontSize:fs+'px',fontFamily:'"'+n.fontFamily()+'"',fontWeight:/\d{3}|bold/.test(n.fontStyle())?(n.fontStyle().match(/\d{3}/)||['700'])[0]:'400',
    fontStyle:/italic/.test(n.fontStyle())?'italic':'normal',lineHeight:n.lineHeight(),letterSpacing:(n.letterSpacing()*k)+'px',textAlign:n.align(),color:typeof n.fill()==='string'&&n.fill()?n.fill():'#000',
    padding:pad+'px',transform:`rotate(${rot}deg)`,transformOrigin:'0 0'});
  if(n.getAttr('autoW')){ ta.style.width='1px'; ta.style.width=Math.max(fs*.6,ta.scrollWidth+2)+'px'; } else ta.style.width=n.width()*k+'px';
  ta.style.height='1px'; ta.style.height=ta.scrollHeight+'px'; }
function commitEdit(){ if(!edit) return; const {n,ta}=edit; edit=null; ta.remove();
  const v=ta.value; if(!v.trim()){ n.destroy(); select([]); } else { n.text(v); prepText(n); if(n.getAttr('autoW')) n.width(undefined); n.show(); if(BD.comps) BD.comps.markText(n); select([n]); }
  main.batchDraw(); changed(); emit('doc'); }
BD.startEdit=startEdit; BD.commitEdit=commitEdit; BD.editing=()=>!!edit; BD.editNode=()=>edit&&edit.n;

/* ---------- actions on the selection ---------- */
function del(){ const list=S.sel.filter(n=>!isLocked(n)); if(!list.length) return; list.forEach(n=>n.destroy()); select([]); changed(); emit('doc'); paintUI(); }
/* a new frame never lands on top of another one */
function freeSpot(f){ const s=fsize(f); for(let i=0;i<200;i++){ const o=frames().find(g=>g!==f&&g.visible()&&f.x()<g.x()+fsize(g).w&&f.x()+s.w>g.x()&&f.y()<g.y()+fsize(g).h&&f.y()+s.h>g.y()); if(!o) return; f.x(o.x()+fsize(o).w+80); } }
function duplicate(list,off){ list=list||S.sel; off=off==null?24:off; const out=[];
  list.forEach(n=>{ const c=rebuild(toObj(n),true); n.getParent().add(c); c.zIndex(Math.min(n.getParent().children.length-1,n.zIndex()+1)); if(isFrame(c)){ c.x(c.x()+fsize(n).w+80); freeSpot(c); c.setAttr('label',nameOf(n)+' copy'); } else { c.x(c.x()+off); c.y(c.y()+off); } out.push(c); });
  select(out); changed(); emit('doc'); return out; }
function nudge(dx,dy){ const list=S.sel.filter(n=>!isLocked(n)); if(!list.length) return; list.forEach(n=>{ n.x(n.x()+dx); n.y(n.y()+dy); }); if(BD.safe) BD.safe.settle(list); tr.forceUpdate(); paintUI(); changed(); emit('geom'); }
/* the floor of a frame: its background and a locked background photo. Nothing goes under it (it could never be seen or picked again) */
const isFloor=(b,n)=>!!b&&(b.hasName('frame-bg')||b.hasName('flex-bg')||(isFrame(b.getParent())&&b.getAttr('isBg')&&isLocked(b)&&!(n&&n.getAttr('isBg'))));
function toBack(n){ const p=n.getParent(); let z=0; while(p.children[z]&&p.children[z]!==n&&isFloor(p.children[z],n)) z++; n.zIndex(Math.min(z,p.children.length-1)); if(isFrame(p)) ensureBg(p).moveToBottom(); }
function order(how){ S.sel.forEach(n=>{ if(how==='front') n.moveToTop(); if(how==='back') toBack(n);
    if(how==='up') n.moveUp(); if(how==='down'&&!isFloor(n.getParent().children[n.zIndex()-1],n)) n.moveDown(); }); main.batchDraw(); changed(); emit('doc'); }
function group(){ const list=S.sel.filter(n=>!isFrame(n)); if(list.length<2) return; const parent=list[0].getParent(); if(!list.every(n=>n.getParent()===parent)){ toast('Pick things inside the same frame to group them.'); return; }
  const top=Math.max(...list.map(n=>n.zIndex())); const g=new Konva.Group({id:uid(),name:'obj',kind:'group'}); parent.add(g); g.zIndex(Math.min(top,parent.children.length-1));
  list.sort((a,b)=>a.zIndex()-b.zIndex()).forEach(n=>reparent(n,g)); select([g]); changed(); emit('doc'); }
function ungroup(){ const out=[]; S.sel.filter(n=>kind(n)==='group').forEach(g=>{ g.getChildren(c=>c.hasName('flex-bg')).forEach(c=>c.destroy()); const p=g.getParent(); let z=g.zIndex(); [...g.getChildren()].forEach(c=>{ reparent(c,p); c.zIndex(++z>p.children.length-1?p.children.length-1:z); out.push(c); }); g.destroy(); });
  if(out.length){ S.entered=null; select(out); changed(); emit('doc'); } }
function flip(axis){ S.sel.filter(n=>!isFrame(n)&&!isLocked(n)).forEach(n=>{ const r=wrect(n), c={x:r.x+r.width/2,y:r.y+r.height/2};
    if(axis==='x') n.scaleX(-n.scaleX()); else n.scaleY(-n.scaleY()); const r2=wrect(n); moveByWorld(n,c.x-(r2.x+r2.width/2),c.y-(r2.y+r2.height/2)); }); tr.forceUpdate(); main.batchDraw(); changed(); }
function lock(v){ const on=v!=null?v:!S.sel.every(isLocked); S.sel.forEach(n=>n.setAttr('locked',on||undefined)); select(on?[]:S.sel); changed(); emit('doc'); }
function hide(v){ const list=S.sel; const on=v!=null?v:list.some(n=>n.visible()); list.forEach(n=>n.visible(!on)); select([]); main.batchDraw(); paintUI(); changed(); emit('doc'); }
/* align to the frame (one thing) or to the selection box (several) */
function align(how){ const list=S.sel.filter(n=>!isLocked(n)); if(!list.length) return;
  let ref; if(list.length===1){ const f=isFrame(list[0])?null:frameOf(list[0]); if(!f) return; ref={x:f.x(),y:f.y(),width:fsize(f).w,height:fsize(f).h}; } else ref=unionRect(list);
  list.forEach(n=>{ const r=wrect(n); let dx=0,dy=0;
    if(how==='left') dx=ref.x-r.x; if(how==='hcenter') dx=ref.x+ref.width/2-(r.x+r.width/2); if(how==='right') dx=ref.x+ref.width-(r.x+r.width);
    if(how==='top') dy=ref.y-r.y; if(how==='vcenter') dy=ref.y+ref.height/2-(r.y+r.height/2); if(how==='bottom') dy=ref.y+ref.height-(r.y+r.height);
    moveByWorld(n,Math.round(dx),Math.round(dy)); });
  if(BD.safe) BD.safe.settle(list); tr.forceUpdate(); main.batchDraw(); paintUI(); changed(); emit('geom'); }
function distribute(axis){ const list=S.sel.filter(n=>!isLocked(n)); if(list.length<3) return; const rs=list.map(n=>({n,r:wrect(n)}));
  const k=axis==='x'?'x':'y', sz=axis==='x'?'width':'height'; rs.sort((a,b)=>a.r[k]-b.r[k]);
  const total=rs.reduce((s,o)=>s+o.r[sz],0), span=rs[rs.length-1].r[k]+rs[rs.length-1].r[sz]-rs[0].r[k], gap=(span-total)/(rs.length-1);
  let at=rs[0].r[k]+rs[0].r[sz]+gap; for(let i=1;i<rs.length-1;i++){ const o=rs[i], d=at-o.r[k]; moveByWorld(o.n,axis==='x'?d:0,axis==='y'?d:0); at+=o.r[sz]+gap; }
  tr.forceUpdate(); main.batchDraw(); changed(); emit('geom'); }
/* make one object cover its frame (photo backgrounds) */
function fillFrame(n,lockIt,quiet){ n=n||S.sel[0]; const f=n&&frameOf(n); if(!f) return; const s=fsize(f);
  n.rotation(0); n.scale({x:Math.sign(n.scaleX())||1,y:Math.sign(n.scaleY())||1});
  if(n.width&&['image','asset','rect'].includes(kind(n))){ if(kind(n)!=='rect'&&BD.photo) BD.photo.plain(n); n.setAttrs({x:n.scaleX()<0?s.w:0,y:n.scaleY()<0?s.h:0,width:s.w,height:s.h}); if(kind(n)!=='rect') applyCrop(n); applyFx(n); }
  else { const r=n.getClientRect({relativeTo:f}), k=Math.max(s.w/r.width,s.h/r.height); n.scale({x:n.scaleX()*k,y:n.scaleY()*k}); const r2=n.getClientRect({relativeTo:f}); n.x(n.x()+s.w/2-(r2.x+r2.width/2)); n.y(n.y()+s.h/2-(r2.y+r2.height/2)); }
  if(quiet) return;
  if(lockIt){ n.moveToBottom(); frameBg(f).moveToBottom(); n.setAttr('locked',true); n.setAttr('isBg',true); n.setAttr('label',(n.getAttr('label')||nameOf(n)).replace(/ \(background\)$/,'')+' (background)'); select([]); } else select([n]);
  changed(); emit('doc'); }
/* copy a frame to another size, scaling and centring what's inside (backgrounds are filled again) */
function resizeWithContent(f,w,h,copy,label){ if(!isFrame(f)) return null;
  if(copy){ const c=rebuild(toObj(f),true); main.add(c); const r=unionRect(frames()); c.position({x:Math.round(r.x+r.width+160),y:f.y()}); c.setAttr('label',label||nameOf(f)+' copy'); c.find('Image').forEach(n=>applyFx(n)); f=c; }
  const s=fsize(f), k=Math.min(w/s.w,h/s.h), kids=items(f), bgs=kids.filter(n=>n.getAttr('isBg'));
  const g=new Konva.Group(); f.add(g); kids.forEach(n=>reparent(n,g)); g.scale({x:k,y:k}); g.position({x:(w-s.w*k)/2,y:(h-s.h*k)/2});
  setFrameSize(f,w,h); [...g.getChildren()].forEach(n=>reparent(n,f)); g.destroy(); frameBg(f).moveToBottom();
  kids.forEach(n=>{ const sw=n.strokeWidth&&n.strokeWidth(); const was=['text','rect','image','asset','sticker','ellipse','line','arrow'].includes(kind(n));
    if(was){ bakeScale(n); if(sw&&n.strokeScaleEnabled&&n.strokeScaleEnabled()!==false) n.strokeWidth(sw*k); if(n.shadowBlur&&n.shadowBlur()) n.setAttrs({shadowBlur:n.shadowBlur()*k,shadowOffsetX:n.shadowOffsetX()*k,shadowOffsetY:n.shadowOffsetY()*k}); }
    applyFill(n); applyFx(n); });
  bgs.forEach(n=>{ const l=n.getAttr('locked'); n.setAttr('locked',undefined); fillFrame(n,false,true); n.setAttr('locked',l); });
  select([f]); paintUI(); changed(); emit('doc'); return f; }

/* one photo across several frames (carousel panoramas): a copy goes into each frame it touches */
function spread(){ const n=S.sel[0]; if(!n||isFrame(n)) return; const r=wrect(n); const hit=frames().filter(f=>{ const s=fsize(f); return Konva.Util.haveIntersection(r,{x:f.x(),y:f.y(),width:s.w,height:s.h}); });
  if(hit.length<2){ toast('Move it so it overlaps two or more frames first.'); return; }
  const json=toObj(n), abs=n.getAbsoluteTransform().copy(), out=[];
  hit.forEach(f=>{ const c=rebuild(json,true); main.add(c); c.setAttrs(abs.decompose()); reparent(c,f); out.push(c); });
  n.destroy(); select(out); changed(); emit('doc'); toast('Spread across '+hit.length+' frames.'); }
/* copy and paste a look (fill, stroke, shadow, font…) */
const STYLE_KEYS=['fill','fillType','gradA','gradB','gradAngle','stroke','strokeWidth','dash','opacity','shadowEnabled','shadowColor','shadowBlur','shadowOffsetX','shadowOffsetY','shadowOpacity','globalCompositeOperation','cornerRadius',
  'fontFamily','fontStyle','fontSize','textDecoration','align','lineHeight','letterSpacing','tbg','tbgR','fx'];
let styleClip=null;
function copyStyle(){ const n=S.sel[0]; if(!n) return; styleClip={}; STYLE_KEYS.forEach(k=>{ const v=n.getAttr(k); if(v!==undefined) styleClip[k]=JSON.parse(JSON.stringify(v)); }); toast('Style copied.'); }
function pasteStyle(){ if(!styleClip) return; S.sel.filter(n=>!isFrame(n)).forEach(n=>{ Object.entries(styleClip).forEach(([k,v])=>{ if(k==='fontSize'&&kind(n)!=='text') return; if(isVid(n)&&!/^(opacity|cornerRadius|globalComp)/.test(k)) return; if(k==='fx'&&kind(n)!=='image'&&kind(n)!=='asset') return; n.setAttr(k,JSON.parse(JSON.stringify(v))); });
    if(kind(n)==='text') prepText(n); applyFill(n); applyFx(n); }); main.batchDraw(); tr.forceUpdate(); changed(); emit('select',S.sel); }
BD.act={resizeWithContent,del,duplicate,nudge,order,group,ungroup,flip,lock,hide,align,distribute,fillFrame,spread,copyStyle,pasteStyle,selectAll};

/* ---------- copy / paste (also between tabs and boards, through the clipboard) ---------- */
let clip=null;
function copy(cut){ if(!S.sel.length) return null; clip={items:S.sel.map(n=>({o:toObj(n),abs:n.getAbsoluteTransform(stage).copy().getMatrix(),world:1,parent:(frameOf(n)&&!isFrame(n))?frameOf(n).id():null}))};   // the place on the board, whatever the zoom is when it is pasted
  try{ localStorage.setItem('lab:clip',JSON.stringify(clip)); }catch(_){}
  if(cut) del(); return 'board-clip:'+JSON.stringify(clip); }
async function paste(data){ let c=data||clip; if(!c) try{ c=JSON.parse(localStorage.getItem('lab:clip')||'null'); }catch(_){}
  if(!c||!c.items) return;
  const ids=new Set(); c.items.forEach(it=>collectImgs(it.o,ids)); for(const id of ids) await getImg(id);
  const selFrame=S.sel.length===1&&isFrame(S.sel[0])?S.sel[0]:null, out=[];
  c.items.forEach(it=>{ const n=rebuild(it.o,true);
    if(isFrame(n)){ main.add(n); n.x(n.x()+40); n.y(n.y()+40); freeSpot(n); out.push(n); return; }
    const par=selFrame||(it.parent&&main.findOne('#'+it.parent))||targetFrame()||main;
    par.add(n);
    const sameSpot=par.id()===it.parent&&!selFrame;
    if(sameSpot){ const m=new Konva.Transform(it.abs); const inv=(it.world?par.getAbsoluteTransform(stage):par.getAbsoluteTransform()).copy().invert(); inv.multiply(m); const at=inv.point({x:n.offsetX(),y:n.offsetY()}); n.setAttrs(Object.assign(inv.decompose(),at)); n.x(n.x()+24); n.y(n.y()+24); }
    out.push(n); });
  if(selFrame&&out.length){ const r=unionRect(out), s=fsize(selFrame); out.forEach(n=>moveByWorld(n,selFrame.x()+s.w/2-(r.x+r.width/2),selFrame.y()+s.h/2-(r.y+r.height/2))); }
  if(BD.safe) BD.safe.land(out);   // pasted where it can't be seen (other board, other frame): to the middle instead
  out.forEach(n=>{ (n.find?n.find('Image'):[]).concat(kind(n)==='image'||kind(n)==='asset'?[n]:[]).forEach(applyFx); });   // a text or sticker has no find()
  select(out); changed(); emit('doc'); }
BD.copy=copy; BD.paste=paste;

/* ---------- saving the design as data ---------- */
const SKIP=new Set(['image','filters','sceneFunc','dragBoundFunc','container']);
function attrsOf(n){ const a={}; Object.entries(n.attrs).forEach(([k,v])=>{ if(SKIP.has(k)||typeof v==='function'||v==null) return; if(typeof v==='object'&&!Array.isArray(v)&&v.constructor!==Object) return; a[k]=v; }); return a; }
function toObj(n){ const o={c:n.getClassName(),a:attrsOf(n)}; if(n.getChildren) o.k=n.getChildren().map(toObj); return o; }
function collectImgs(o,set){ if(o.a&&o.a.imgId){ set.add(o.a.imgId); if(o.a.path&&String(o.a.imgId).startsWith('team:')) TEAMP.set(o.a.imgId,o.a.path); } if(o.a&&o.a.fillTex) set.add(o.a.fillTex); (o.k||[]).forEach(k=>collectImgs(k,set)); return set; }
/* the picture of a photo layer; one that isn't in memory any more is read again and shows as soon as it is there */
function putPic(n){ const id=n.getAttr('imgId'), im=IMGS.get(id); if(im){ if(n.image()!==im.el) n.image(im.el); } else { if(n.image()) n.image(null); if(id) getImg(id).then(v=>{ if(!v||n.getAttr('imgId')!==id||n.image()) return; n.image(v.el); applyCrop(n); prepPic(n); applyFx(n); main.batchDraw(); }); } applyCrop(n); prepPic(n); }
function rebuild(o,fresh){ const a=Object.assign({},o.a); if(fresh&&a.id) a.id=uid();
  const n=new Konva[o.c](a); (o.k||[]).forEach(k=>n.add(rebuild(k,fresh)));
  if(o.c==='Image') putPic(n);
  if(o.c==='Text') prepText(n);
  decorate(n); if(a.lblur||(o.c==='Image'&&hasFx(n))) setTimeout(()=>{ if(n.getStage()){ applyFx(n); main.batchDraw(); } },0);
  return n; }
BD.attrsOf=attrsOf; BD.putPic=putPic; BD.SKIP=SKIP; BD.toObj=toObj; BD.rebuild=rebuild; BD.collectImgs=collectImgs;
function docObj(){ const en=edit&&edit.n; if(en) en.visible(true); try{ return {v:1,name:S.name,bg:S.bg,unit:S.unit,dpi:S.dpi,rulers:S.rulers,styles:S.styles,nodes:main.getChildren().map(toObj)}; } finally{ if(en&&edit) en.visible(false); } }
function docJson(){ return JSON.stringify(docObj()); }
/* bc-core: the new layers are put in one go once their photos are read (the board is never empty in between, so an autosave can't store an empty one, and two quick undos can't mix),
   and with keep (undo, redo) every layer that didn't change stays as it is instead of being made again */
let loadN=0, loading=0;
async function loadDoc(d,keep){ const my=++loadN, nodes=d.nodes||[], ids=new Set(); nodes.forEach(o=>collectImgs(o,ids)); loading++; if(!keep) emit('load',true);
  try{ await Promise.all([...ids].map(getImg).concat(BD.stickers?[BD.stickers.need(nodes)]:[])); } finally{ loading--; if(!keep) emit('load',false); }
  if(my!==loadN) return false;
  tr.nodes([]); hoverBox.visible(false); S.entered=null; const old=[...main.children], pool=new Map(); if(keep) main.find(n=>{ const id=n.id(); if(id&&!pool.has(id)) pool.set(id,n); return false; });
  const kept=[], made=nodes.map(o=>keep?reuse(o,pool,kept):rebuild(o)); old.forEach(n=>{ if(!made.includes(n)) n.destroy(); }); made.forEach(n=>main.add(n)); kept.forEach(n=>decorate(n));
  if(BD.safe) BD.safe.rescue({quiet:true});
  main.find(n=>{ if(n.getAttr('lblur')||n.getClassName()==='Image') applyFx(n); return false; }); main.batchDraw(); paintUI();
  await fontsInDoc(); return my===loadN; }
/* the layer already on the board when nothing in it changed; a photo that only moved or got other settings is updated in place (its look isn't worked out again) */
function reuse(o,pool,kept){ const id=o.a&&o.a.id, n=id&&pool.get(id);
  if(n&&n.getClassName()===o.c){
    if(JSON.stringify(toObj(n))===JSON.stringify(o)){ pool.delete(id); if(n.find) n.find(c=>{ if(pool.get(c.id())===c) pool.delete(c.id()); return false; }); kept.push(n); return n; }
    if(o.c==='Image'){ pool.delete(id); Object.keys(n.attrs).forEach(k=>{ if(!SKIP.has(k)&&typeof n.attrs[k]!=='function'&&!(k in o.a)) n.setAttr(k,undefined); }); n.setAttrs(o.a); putPic(n); kept.push(n); return n; } }
  if(!o.k||!id||!n) return rebuild(o);
  const g=new Konva[o.c](Object.assign({},o.a)); o.k.forEach(k=>g.add(reuse(k,pool,kept))); kept.push(g); return g; }
async function fontsInDoc(){ const fams=new Set(); main.find('Text').forEach(t=>fams.add(t.fontFamily()+'|'+t.fontStyle())); await Promise.all([...fams].map(s=>{ const [f,st]=s.split('|'); return BD.ensureFont(f,st); })); main.find('Text').forEach(t=>{ if(t._setTextData) t._setTextData(); }); main.batchDraw(); }
BD.docJson=docJson; BD.loading=()=>loading>0;

/* ---------- undo / redo ---------- */
const H={stack:[],i:-1,t:0};
/* undo keeps up to 120 steps and at most this many characters of them (big drawings and opened PDFs used to fill the memory) */
const H_MAX=COARSE?12e6:40e6, H_MIN=12;
function trimHist(){ let sum=H.stack.reduce((a,s)=>a+s.length,0); while(H.stack.length>120||(sum>H_MAX&&H.stack.length>H_MIN)) sum-=H.stack.shift().length; H.i=H.stack.length-1; }
BD.histInfo=()=>({n:H.stack.length,i:H.i,chars:H.stack.reduce((a,s)=>a+s.length,0)});
function snap(){ return docJson(); }
function changed(){ if(BD.flex) BD.flex.reflow(); S.clean=false; clearTimeout(H.rc); H.rc=setTimeout(refreshCaches,120); clearTimeout(H.t); H.t=setTimeout(commit,250); scheduleSave(); emit('changed'); }
function commit(){ H.t=0; if(edit||drag||transforming||loading){ H.t=setTimeout(commit,250); return; } if(BD.comps) BD.comps.sync(); if(BD.flex) BD.flex.reflow(); if(BD.safe) BD.safe.rescue(); if(BD.hist){ BD.hist.commit(); gcImgs(); emit('history'); return; }   /* bc-live: on a live board each person has their own undo (board-live.js) */
  const s=snap(); if(H.stack[H.i]===s) return; H.stack=H.stack.slice(0,H.i+1); H.stack.push(s); trimHist(); gcImgs(); emit('history'); }
function flushHist(){ if(H.t){ clearTimeout(H.t); commit(); } }
let selIds=null;
async function restore(s){ if(!selIds) selIds=S.sel.map(n=>n.id()); if(!await loadDoc(JSON.parse(s),true)) return; const ids=selIds; selIds=null; H.stack[H.i]=snap(); select(ids.map(id=>main.findOne('#'+id)).filter(Boolean)); scheduleSave(); gcImgs(); emit('doc'); emit('history'); }
async function undo(){ if(drag||transforming) return; if(edit) commitEdit(); flushHist(); if(BD.hist){ BD.hist.undo(); return; } if(H.i>0){ H.i--; await restore(H.stack[H.i]); } }
async function redo(){ if(drag||transforming) return; if(edit) commitEdit(); flushHist(); if(BD.hist){ BD.hist.redo(); return; } if(H.i<H.stack.length-1){ H.i++; await restore(H.stack[H.i]); } }
BD.changed=changed; BD.flushHist=flushHist; BD.undo=undo; BD.redo=redo; BD.canUndo=()=>BD.hist?BD.hist.can(-1)||!!H.t:H.i>0||!!H.t; BD.canRedo=()=>BD.hist?BD.hist.can(1):H.i<H.stack.length-1;
/* bc-live: a teammate's version comes in: what changed is changed in place, the selection stays, and the last undo steps get it too (undo never takes back someone else's work) */
BD.takeDoc=async function(doc,rebase){ flushHist(); selIds=S.sel.map(n=>n.id()); const steps=H.stack.slice(-13,-1).map(s=>{ try{ return JSON.stringify(rebase(JSON.parse(s))); }catch(_){ return null; } }).filter(Boolean);
  const ids=selIds; selIds=null; if(!await loadDoc(doc,true)) return false; S.bg=doc.bg||null; S.styles=doc.styles||S.styles; H.stack=[...steps,snap()]; H.i=H.stack.length-1; select(ids.map(id=>main.findOne('#'+id)).filter(Boolean)); scheduleSave(); gcImgs(); emit('doc'); emit('history'); return true; };
BD.histSay=()=>emit('history');
BD.resetHist=function(){ H.stack=BD.hist?[]:[snap()]; H.i=H.stack.length-1; emit('history'); };

/* ---------- boards on this device (IndexedDB), with a list in localStorage ---------- */
const INDEX='lab:boards';
function boards(){ return L.store(INDEX)||[]; }
function saveIndex(list){ L.store(INDEX,list); }
let saveT=0;
/* viewOnly: only the zoom or place on the canvas changed (saved quietly) */
function scheduleSave(viewOnly){ if(!S.id) return; clearTimeout(saveT); if(viewOnly!==true) emit('saving',true); saveT=setTimeout(saveNow,900); }
async function saveNow(){ clearTimeout(saveT); if(!S.id) return; const view={x:stage.x(),y:stage.y(),k:sc()};
  const d=docObj(); d.view=view; d.imgs=[...S.imgs]; await L.idb.put('board:'+S.id,JSON.stringify(d));
  const list=boards(); let e=list.find(b=>b.id===S.id); if(!e){ e={id:S.id,created:Date.now()}; list.unshift(e); }
  e.name=S.name; e.updated=Date.now(); e.frames=frames().length; saveIndex(list);
  thumbSoon(); S.clean=true; emit('saving',false); }
let thumbT=0, thumbOf='';
function thumbSoon(){ clearTimeout(thumbT); thumbT=setTimeout(async()=>{ if(document.hidden){ document.addEventListener('visibilitychange',thumbSoon,{once:true}); return; } if(drag||transforming||(BD.UI&&BD.UI.cropping&&BD.UI.cropping())){ thumbSoon(); return; }
  const id=S.id, f=frames()[0], sig=id+(f?JSON.stringify(toObj(f)):S.bg+JSON.stringify(docObj().nodes)); if(sig===thumbOf) return;   // what the picture shows is the same: keep it
  try{ const r=await BD.io.cover(360,{max:true,canvas:true}); if(!r) return; const u=r.canvas.toDataURL('image/jpeg',.75); r.canvas.width=r.canvas.height=0; if(u.length>400&&S.id===id){ await L.idb.put('bthumb:'+id,u); thumbOf=sig; } }catch(_){} },1500); }
async function openBoard(id){ const raw=await L.idb.get('board:'+id); if(!raw) return false; const d=JSON.parse(raw);
  S.id=id; S.name=d.name||'Untitled board'; S.bg=d.bg||null; S.imgs=new Set(d.imgs||[]); S.unit=d.unit||'px'; S.dpi=d.dpi||300; S.rulers=d.rulers==null?innerWidth>=620:d.rulers!==false; S.styles=d.styles||{colors:[],text:[]};
  await loadDoc(d); if(d.view) setView(d.view.x,d.view.y,d.view.k); else fitAll();
  H.stack=[snap()]; H.i=0; emit('history'); emit('doc'); emit('opened'); return true; }
async function newBoard(opt){ opt=opt||{}; S.id=uid(); S.name=opt.name||'Untitled board'; S.imgs=new Set(); main.destroyChildren();
  if(opt.template) await BD.buildTemplate(opt.template);
  else if(BD.startPrint){ const p=BD.startPrint, d=S.dpi||300; makeFrame(0,0,fromUnit(p.w,d,'mm'),fromUnit(p.h,d,'mm'),{label:p.label,print:true,dpi:d,bleed:fromUnit(3,d,'mm'),safe:fromUnit(3,d,'mm')}); S.unit='mm'; }
  else { const p=BD.PRESETS.find(x=>x.id===(opt.preset||'story'))||BD.PRESETS[0]; makeFrame(0,0,p.w,p.h,{label:p.label}); }
  paintUI(); fitAll(); H.stack=[snap()]; H.i=0; await saveNow(); history.replaceState(null,'','?id='+S.id); emit('history'); emit('doc'); emit('opened'); }
BD.boards=boards; BD.saveIndex=saveIndex; BD.saveNow=saveNow; BD.openBoard=openBoard; BD.newBoard=newBoard; BD.scheduleSave=scheduleSave;

/* ---------- exporting (same quality rules as the studio: lossless PNG at 2×, falling back to 1.5× then 1×) ---------- */
/* phones and tablets give an empty picture above 16.7 MP (Safari's canvas limit); computers can make big print sheets */
const MAX_PX=COARSE||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.userAgent))?16.7e6:40e6;
/* big photos are shrunk in halves to the exact size they're drawn at, so exports stay sharp (never enlarged) */
function sharpen(scale,top){ const undo=[];
  (top||main).find('Image').forEach(n=>{ if(!n.isVisible()||n.isCached()||isVid(n)) return; const im=IMGS.get(n.getAttr('imgId')); if(!im) return; const c=n.crop(), ak=n.getAbsoluteScale(), k=scale;
    const tw=Math.max(1,Math.round(n.width()*Math.abs(ak.x)*k)), th=Math.max(1,Math.round(n.height()*Math.abs(ak.y)*k));
    if(!c.width||c.width<=tw*2||c.height<=th*2) return;
    /* the first halving happens while cutting the window out: a 12 MP photo never needs a second 12 MP canvas (phones run out of picture memory) */
    const src=document.createElement('canvas'); src.width=Math.round(c.width/2); src.height=Math.round(c.height/2); const x=src.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(im.el,c.x,c.y,c.width,c.height,0,0,src.width,src.height);
    const out=L.stepDown(src,tw,th); src.width=src.height=0;
    undo.push([n,n.image(),{...c},out]); n.image(out); n.crop({x:0,y:0,width:out.width,height:out.height}); });
  return ()=>undo.forEach(([n,img,c,out])=>{ n.image(img); n.crop(c); out.width=out.height=0; }); }
BD.sharpen=(f,scale)=>sharpen(scale,f);   // a page being made into a video
/* Konva leaves the helper canvases of toCanvas to the browser to clean up, which a phone does late or never: they are emptied here */
function tidy(make){ const U_=Konva.Util, mk=U_.createCanvasElement, made=[]; let c; U_.createCanvasElement=function(){ const x=mk.call(U_); made.push(x); return x; };
  try{ return c=make(); } finally{ U_.createCanvasElement=mk; made.forEach(x=>{ if(x!==c&&(!c||(x.width===c.width&&x.height===c.height))) x.width=x.height=0; }); } }
BD.tidy=tidy;
function renderRegion(rect,scale,keep){
  const view={x:stage.x(),y:stage.y(),k:sc()}, hidden=[];
  ui.hide(); stage.scale({x:1,y:1}); stage.position({x:-rect.x,y:-rect.y});   // the area sits at 0,0: Konva's helper canvases grow with the distance from 0,0 (a tenth frame needed 10x the memory)
  if(keep) main.getChildren().forEach(n=>{ if(!keep.includes(n)&&n.visible()){ n.hide(); hidden.push(n); } });
  const recache=[]; main.find(n=>n.isCached()&&!isFrame(n)&&n.isVisible()).forEach(n=>{ const k=n.getClassName()==='Image'?Math.min(scale,Math.sqrt(MAX_PX/Math.max(1,n.width()*n.height()))):scale; if(n._fxPr<k-.01){ applyFx(n,k); recache.push(n); } });   // small pictures use the look that is already there
  const restoreImgs=sharpen(scale);
  let c;
  fullPics=scale>=1;
  try{ c=tidy(()=>main.toCanvas({x:0,y:0,width:rect.width,height:rect.height,pixelRatio:scale})); }
  finally{ fullPics=false; restoreImgs(); hidden.forEach(n=>n.show()); recache.forEach(n=>applyFx(n)); stage.scale({x:view.k,y:view.k}); stage.position({x:view.x,y:view.y}); ui.show(); main.batchDraw(); ui.batchDraw(); }
  return c; }
function renderFrame(f,scale,opt){ opt=opt||{}; const s=fsize(f), b=opt.bleed?bleedOf(f):0, bg=frameBg(f), hide=opt.transparent&&bg.visible(), off=!f.visible(); if(hide) bg.hide(); if(off) f.show();
  try{ return renderRegion({x:f.x()-b,y:f.y()-b,width:s.w+2*b,height:s.h+2*b},scale,[f]); } finally{ if(hide) bg.show(); if(off) f.hide(); } }
/* sizes to try, biggest first: the asked one, 2x, 1.5x, 1x, then smaller ones only when even 1x can't be made */
function scalesFor(w,h,want){ const cap=Math.min(Math.sqrt(MAX_PX/(w*h)),16384/w,16384/h), out=[want,2,1.5,1].filter((v,i,a)=>v<=want&&v<=cap&&a.indexOf(v)===i).sort((a,b)=>b-a); if(!out.length) out.push(Math.min(want,cap));
  for(let k=out[out.length-1]*.7;out.length<8&&(out.length<2||w*h*k*k>4e5);k*=.7) out.push(k); return out; }
/* did the canvas really take the drawing? Safari hands back an empty one when it is too big or memory is short, without any error */
function emptyCanvas(c,solid){ if(!c||!c.width||!c.height) return true;
  try{ const t=document.createElement('canvas'); t.width=t.height=24; const x=t.getContext('2d'); x.drawImage(c,0,0,24,24); const d=x.getImageData(0,0,24,24).data; for(let i=3;i<d.length;i+=4) if(d[i]) return false; if(solid) return true;
    const g=c.getContext('2d'); g.save(); g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.fillStyle='#000'; g.fillRect(0,0,1,1); const live=g.getImageData(0,0,1,1).data[3]>0; g.clearRect(0,0,1,1); g.restore(); return !live; }catch(_){ return true; } }
/* the one way the Board makes a picture: draw(k) at each size until one really worked. opt: type, quality, scale, canvas (the canvas itself), under (colour behind) */
async function makePicture(w,h,opt,draw,solid){ const type=opt.type||'image/png', under=opt.under||(type==='image/jpeg'?'#ffffff':null);
  for(const k of scalesFor(w,h,opt.scale||2)){ let c=null; try{ BD.rendering=!!(opt.cover||BD.covers); try{ c=draw(k); } finally{ BD.rendering=false; } if(!emptyCanvas(c,solid)){   /* rendering: covers and saved pictures show a video's cover picture, an export the moment you see */
        if(under){ const g=c.getContext('2d'); g.save(); g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.globalCompositeOperation='destination-over'; g.fillStyle=under; g.fillRect(0,0,c.width,c.height); g.restore(); }
        if(opt.canvas) return {canvas:c,scale:k};
        const blob=await L.canvasBlob(c,type,type==='image/png'?undefined:(opt.quality||.95)); if(blob&&blob.size>60){ c.width=c.height=0; return {blob,scale:k}; } } }catch(err){ console.warn('Board picture',k,err); }
    if(c) c.width=c.height=0; }
  throw new Error('This device could not make the picture. Close other apps or tabs and try again.'); }
const solidBg=f=>{ const bg=frameBg(f); if(!bg||!bg.visible()||f.opacity()<=0||bg.opacity()<=0) return false; if((bg.getAttr('fillType')||'solid')!=='solid') return false; const c=Konva.Util.colorToRGBA(bg.fill()); return !!c&&c.a>.02; };
async function exportFrame(f,opt){ opt=opt||{}; const b=opt.bleed?bleedOf(f):0, s0=fsize(f); return makePicture(s0.w+2*b,s0.h+2*b,opt,k=>renderFrame(f,k,opt),!opt.transparent&&solidBg(f)); }
BD.renderFrame=renderFrame; BD.exportFrame=exportFrame; BD.renderRegion=renderRegion; BD.makePicture=makePicture; BD.scalesFor=scalesFor;   /* a selection or the whole board: BD.io.area (board-io.js) */

/* ---------- board files (.board): the whole board with its photos, to move it to another computer ---------- */
/* 3.32.0 a team picture for a board file: its own file from the team, else the copy kept here, else the loaded picture drawn at full size */
async function teamBlob(id){ const path=TEAMP.get(id);
  if(path){ try{ const b=await (await teamCloud()).download(path); if(b&&b.size&&/^image\//.test(b.type||'image/')) return b; }catch(_){} }
  try{ const b=await L.idb.get('bimg:'+id); if(b) return b; }catch(_){}
  const v=IMGS.get(id)||await getImg(id); if(!v||!v.el) return null;
  const c=document.createElement('canvas'); c.width=v.w; c.height=v.h; c.getContext('2d').drawImage(v.el,0,0); const b=await L.canvasBlob(c,'image/png'); c.width=c.height=0; return b; }
/* videos: up to 25 MB each go in the file; a bigger one stays with the team (or this device) and only its id is in the file. blob.left says which: {name, mb, team} */
const VID_IN=25*1048576, VID_ALL=100*1048576;
async function exportBoardFile(){ await saveNow(); const d=JSON.parse(docJson()); const ids=new Set(); d.nodes.forEach(o=>collectImgs(o,ids)); d.files={}; const left=[]; let sum=0;
  const url=blob=>new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(blob); });
  for(const id of ids){ if(id.startsWith('brand:')) continue;
    if(id.startsWith('vid:')){ const vid=id.slice(4); await BD.videos(); const V=StudioVideo, m=await V.meta(vid)||{}, big=(m.bytes||0)>VID_IN||sum+(m.bytes||0)>VID_ALL; let b=null; if(!big) try{ b=await V.originalBlob(vid); }catch(_){}
      if(b&&b.size<=VID_IN){ sum+=b.size; d.files[id]={type:b.type||m.type||'video/mp4',name:m.name||'Video',data:await url(b)}; continue; }
      let team=false; try{ const C=await teamCloud(); team=!!(C&&C.videoGet&&await C.videoGet(vid)); }catch(_){} left.push({name:m.name||'Video',mb:Math.round((m.bytes||0)/1048576),team}); continue; }
    if(id.startsWith('team:')){ const b=await teamBlob(id); if(b) d.files[id]={type:b.type||'image/png',data:await url(b),team:1}; continue; }   /* 3.32.0: team pictures go in the file too */
    const blob=await L.idb.get('bimg:'+id); if(blob) d.files[id]={type:blob.type,data:await url(blob)}; }
  return Object.assign(new Blob([JSON.stringify(d)],{type:'application/json'}),{left}); }
async function importBoardFile(file){ const d=JSON.parse(await file.text()); if(!d||!d.nodes) throw new Error('That is not a board file.');
  const id=uid(); const map={};
  const keepTeam=[];
  for(const [old,f] of Object.entries(d.files||{})){ const blob=await (await fetch(f.data)).blob();
    if(old.startsWith('vid:')){ const m=await (await Studio.lazy('video-engine',{global:'StudioVideo'})).add(new File([blob],(f.name||'Video')+'.mp4',{type:f.type||'video/mp4'})); if('vid:'+m.id!==old) map[old]='vid:'+m.id; continue; }   // the same file has the same id everywhere
    if(f.team||old.startsWith('team:')){ await L.idb.put('bimg:'+old,blob); keepTeam.push(old); continue; }   /* 3.32.0: a team picture keeps its ref (the team file first, this copy when signed out) */
    const nid=uid(); await L.idb.put('bimg:'+nid,blob); map[old]=nid; }
  const swap=o=>{ const to=o.a&&o.a.imgId&&map[o.a.imgId]; if(to){ o.a.imgId=to; if(o.a.vid) o.a.vid={...o.a.vid,id:to.slice(4)}; } (o.k||[]).forEach(swap); }; d.nodes.forEach(swap); delete d.files; d.imgs=Object.values(map).filter(x=>!x.startsWith('vid:')).concat(keepTeam);
  d.name=(d.name||'Imported board'); await L.idb.put('board:'+id,JSON.stringify(d)); const list=boards(); list.unshift({id,name:d.name,created:Date.now(),updated:Date.now()}); saveIndex(list); return id; }
BD.exportBoardFile=exportBoardFile; BD.importBoardFile=importBoardFile;

/* ---------- fonts ---------- */
const FONT_OK=new Set();
BD.allFonts=function(){ const out=[]; const seen=new Set(); const add=(f,tag)=>{ if(seen.has(f.family)) return; seen.add(f.family); out.push(Object.assign({tag},f)); };
  L.brandFonts().forEach(f=>add(f,'brand')); (L.MORE_FONTS||[]).forEach(f=>add(f,'ar')); BD.FONTS_EXTRA.forEach(f=>add(f,f.tag||'latin')); ['system-ui','Georgia','Courier New'].forEach(f=>add({family:f,w:''},'system')); return out; };
function cssReady(l){ if(!l||l.sheet) return Promise.resolve(); return new Promise(r=>{ l.addEventListener('load',r,{once:true}); l.addEventListener('error',r,{once:true}); setTimeout(r,4000); }); }
BD.ensureFont=async function(fam,style){ const key=fam+'|'+(style||''); if(FONT_OK.has(key)) return;
  const info=BD.FONTS_EXTRA.find(x=>x.family===fam)||(L.MORE_FONTS||[]).find(x=>x.family===fam);
  if(info&&info.w&&!document.querySelector(`link[data-font="${CSS.escape(fam)}"]`)){ const l=document.createElement('link'); l.rel='stylesheet'; l.dataset.font=fam; l.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(fam).replace(/%20/g,'+')+':wght@'+info.w+'&display=swap'; document.head.appendChild(l); }
  await cssReady(document.querySelector(`link[data-font="${CSS.escape(fam)}"]`)||document.querySelector('link[data-brand-fonts]'));
  try{ await Promise.race([document.fonts.load(((style||'').replace('normal','')||'')+' 64px "'+fam+'"','Aaنص'),new Promise(r=>setTimeout(r,5000))]); }catch(_){}
  FONT_OK.add(key); };

/* ---------- little status helpers (the UI fills these) ---------- */
function toast(t){ emit('toast',t); } function busy(t){ emit('busy',t); }
BD.toast=toast; BD.busy=busy;

/* ---------- start ---------- */
BD.start=async function(){
  B=await Studio.useBrand(); BD.B=B;
  await Promise.all([BD.ensureFont(displayFont(),''),BD.ensureFont(bodyFont(),'800'),BD.ensureFont(bodyFont(),'600')]);
  /* when a font finishes loading later, measure and draw the words again */
  if(document.fonts) document.fonts.addEventListener('loadingdone',()=>{ main.find('Text').forEach(t=>{ if(t._setTextData) t._setTextData(); }); if(BD.flex) BD.flex.reflow(); main.find(n=>n.isCached()&&n.getClassName()!=='Image').forEach(n=>applyFx(n,0,true)); main.batchDraw(); if(tr.nodes().length) tr.forceUpdate(); });
  const q=new URLSearchParams(location.search);
  const id=q.get('id'), dsg=q.get('design');
  if(dsg&&BD.studio&&await BD.studio.openDesign(dsg,q.get('render')==='1')) return;   /* bsr-board: a board design from Saved */
  if(id&&await openBoard(id)) return;
  await newBoard({template:q.get('template')||null,preset:q.get('preset')||null});
};
BD.obj=obj; BD.select_=select; BD.addPhotoFile=addPhotoFile;
BD.loadDocJson=async raw=>{ selIds=null; if(!await loadDoc(JSON.parse(raw))) return; select([]); changed(); emit('doc'); };
BD.emitSelect=()=>emit('select',S.sel); BD.emitDoc=()=>emit('doc'); BD.toObjFn=toObj; BD.frameAt=frameAt;
BD.setSpace=v=>{ spaceDown=v; wrap.classList.toggle('space',v); };
BD.frameAt=frameAt; BD.wrap=wrap;
})();
