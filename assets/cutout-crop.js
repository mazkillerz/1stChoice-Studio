/* Cutout crop (Studio 3.29.0): crop and turn a picture before its background is removed. Full screen, phone first. Brand-agnostic.
   Lazy: Studio.lazy('cutout-crop',{css:1,global:'StudioCutoutCrop'}).
   StudioCutoutCrop.open({host,src,geo,onDone(geo),onCancel()}) mounts the crop view into `host` (it fills it). Returns {close(keep)}
     (keep=true is Done, false is Cancel; Done with nothing changed counts as Cancel).
     src = the whole picture (canvas or bitmap, not turned); geo = {r,x,y,w,h}: r = quarter turns clockwise in degrees (0|90|180|270),
     x,y,w,h = the frame in 0..1 of the turned picture.
   StudioCutoutCrop.render(src,geo,long) -> a canvas: src turned by geo.r, cut to the frame, long side at most `long` (never enlarged).
   StudioCutoutCrop.map(a,b) -> fn(fx,fy) -> [fx,fy]: a spot on the picture made with geo a (0..1 of it) on the picture made with geo b
     (outside it when below 0 or above 1). The add flow uses it so taps, picked colours and Touch up strokes stay where they were. */
(function(){
'use strict';
const L=()=>(window.Studio&&window.Studio.lab)||{};
const ic=n=>((L().ICON||{})[n])||'';
const SVG=p=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const TURN=SVG('<path d="M12 5H6a2 2 0 0 0-2 2v3"/><path d="m9 8 3-3-3-3"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* ---------- geometry (shared by the view and the add flow) ---------- */
const quarter=r=>(((Math.round((+r||0)/90)%4)+4)%4)*90;
const WHOLE={r:0,x:0,y:0,w:1,h:1};
function norm(g){ g=g||WHOLE; const r=quarter(g.r), x=clamp(+g.x||0,0,1), y=clamp(+g.y||0,0,1);
  let w=+g.w, h=+g.h; if(!(w>0)) w=1; if(!(h>0)) h=1; return {r,x,y,w:Math.min(w,1-x)||1e-3,h:Math.min(h,1-y)||1e-3}; }
const same=(a,b)=>{ a=norm(a); b=norm(b); return a.r===b.r&&['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-4); };
const whole=g=>same(g,WHOLE);
/* a point of the picture (0..1) on the turned picture, and back */
const turn=(u,v,r)=>r===90?[1-v,u]:r===180?[1-u,1-v]:r===270?[v,1-u]:[u,v];
const unturn=(u,v,r)=>r===90?[v,1-u]:r===180?[1-u,1-v]:r===270?[1-v,u]:[u,v];
function map(a,b){ a=norm(a); b=norm(b); return (fx,fy)=>{ const s=unturn(a.x+a.w*fx,a.y+a.h*fy,a.r), t=turn(s[0],s[1],b.r); return [(t[0]-b.x)/b.w,(t[1]-b.y)/b.h]; }; }
/* a quarter turn clockwise: the frame turns with the picture */
const turnGeo=g=>{ g=norm(g); return norm({r:g.r+90,x:1-g.y-g.h,y:g.x,w:g.h,h:g.w}); };
function render(src,g,long){
  g=norm(g); const W=src.naturalWidth||src.width, H=src.naturalHeight||src.height, side=g.r%180!==0, rw=side?H:W, rh=side?W:H;
  const cw=Math.max(1,g.w*rw), ch=Math.max(1,g.h*rh), k=Math.min(1,(long||Infinity)/Math.max(cw,ch));
  let s=src; if(k<.5&&L().stepDown){ try{ const m=k*1.5; s=L().stepDown(src,Math.max(1,Math.round(W*m)),Math.max(1,Math.round(H*m))); }catch(_){ s=src; } }   /* a big shrink in careful halves, like loadFile */
  const out=document.createElement('canvas'); out.width=Math.max(1,Math.round(cw*k)); out.height=Math.max(1,Math.round(ch*k));
  const x=out.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  x.setTransform(k,0,0,k,-g.x*rw*k,-g.y*rh*k);   /* from here on: pixels of the turned picture at full size */
  if(g.r===90){ x.translate(rw,0); x.rotate(Math.PI/2); } else if(g.r===180){ x.translate(rw,rh); x.rotate(Math.PI); } else if(g.r===270){ x.translate(0,rh); x.rotate(-Math.PI/2); }
  x.drawImage(s,0,0,W,H); if(s!==src&&s.width) s.width=s.height=0; return out; }

/* ---------- the view ---------- */
const HANDLES=['nw','n','ne','e','se','s','sw','w'];
function open(o){
  const host=o.host, src=o.src, start=norm(o.geo);
  let g=start, closed=false, turned=null, drag=null;
  host.innerHTML=`<div class="cc-wrap">
    <div class="cc-bar"><button type="button" class="cc-x" data-cc="cancel" aria-label="Cancel">${ic('close')||'×'}</button><h3 id="ccH">Crop</h3><button type="button" class="btn slim cc-done" data-cc="done">Done</button></div>
    <div class="cc-stage"><span class="cc-pic" aria-hidden="true"></span><canvas class="cc-view" aria-hidden="true"></canvas>
      <div class="cc-box" tabindex="0" role="group" aria-label="Crop frame. Arrow keys move it; Shift and an arrow key change its size."><span class="cc-grid" aria-hidden="true"></span>${HANDLES.map(h=>`<i class="cc-h cc-${h}" data-h="${h}" aria-hidden="true"></i>`).join('')}</div></div>
    <div class="cc-tools">
      <div class="cc-acts"><button type="button" class="cc-act" data-cc="turn">${TURN}<span>Rotate</span></button><button type="button" class="link cc-reset" data-cc="reset">Reset</button></div>
      <p class="small cc-tip">Drag the corners, or drag across the picture for a new frame.</p>
    </div></div>`;
  const $=s=>host.querySelector(s), stage=$('.cc-stage'), view=$('.cc-view'), pic=$('.cc-pic'), box=$('.cc-box'), vx=view.getContext('2d');
  const PAD=24, MIN=48, ROOM=96; let cw=0, ch=0, dpr=1, ox=0, oy=0, dw=1, dh=1;
  const minW=()=>Math.min(1,Math.max(.02,MIN/dw)), minH=()=>Math.min(1,Math.max(.02,MIN/dh));
  const turnPic=()=>{ turned=render(src,{r:g.r,x:0,y:0,w:1,h:1},1600); };
  function draw(){ if(closed) return; vx.setTransform(dpr,0,0,dpr,0,0); vx.clearRect(0,0,cw,ch); vx.imageSmoothingEnabled=true; vx.imageSmoothingQuality='high'; vx.drawImage(turned,ox,oy,dw,dh); }
  function place(){ box.style.left=(ox+g.x*dw)+'px'; box.style.top=(oy+g.y*dh)+'px'; box.style.width=(g.w*dw)+'px'; box.style.height=(g.h*dh)+'px';
    /* an edge handle needs the room of two 48 px handles between the corners: a narrow frame hides the top/bottom ones, a short one the side ones */
    box.dataset.sw=g.w*dw<ROOM?'1':'0'; box.dataset.sh=g.h*dh<ROOM?'1':'0'; $('[data-cc="reset"]').disabled=whole(g); }
  function layout(){ const r=stage.getBoundingClientRect(); dpr=Math.min(3,window.devicePixelRatio||1); cw=Math.max(1,r.width); ch=Math.max(1,r.height);
    view.width=Math.round(cw*dpr); view.height=Math.round(ch*dpr); view.style.width=cw+'px'; view.style.height=ch+'px';
    const k=Math.max(.01,Math.min((cw-PAD*2)/turned.width,(ch-PAD*2)/turned.height)); dw=turned.width*k; dh=turned.height*k; ox=(cw-dw)/2; oy=(ch-dh)/2;
    pic.style.left=ox+'px'; pic.style.top=oy+'px'; pic.style.width=dw+'px'; pic.style.height=dh+'px'; draw(); place(); }
  turnPic(); const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{ if(!closed) layout(); }):null; if(ro) ro.observe(stage); layout();

  /* one finger: a handle resizes, inside the frame moves it, elsewhere on the picture draws a new frame */
  const toPic=(cx,cy)=>{ const r=stage.getBoundingClientRect(); return [(cx-r.left-ox)/dw,(cy-r.top-oy)/dh]; };
  stage.addEventListener('pointerdown',e=>{ if(closed||drag) return; if(e.pointerType==='mouse'&&e.button!==0) return;
    const h=e.target.closest('.cc-h'), p=toPic(e.clientX,e.clientY), on=p[0]>=0&&p[0]<=1&&p[1]>=0&&p[1]<=1;
    const all=g.w>.98&&g.h>.98, kind=h?h.dataset.h:e.target.closest('.cc-box')&&!all?'move':on?'new':null; if(!kind) return;   /* on the whole picture a drag draws the frame (there is nothing to move) */
    drag={id:e.pointerId,kind,p0:p,g0:{...g},moved:false}; if(stage.setPointerCapture) try{ stage.setPointerCapture(e.pointerId); }catch(_){}
    e.preventDefault(); });
  stage.addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.id||closed) return;
    const p=toPic(e.clientX,e.clientY), dx=p[0]-drag.p0[0], dy=p[1]-drag.p0[1], a=drag.g0, mw=minW(), mh=minH(), k=drag.kind;
    if(!drag.moved){ if(Math.hypot(dx*dw,dy*dh)<(k==='new'?8:2)) return; drag.moved=true; stage.classList.add('cc-dragging'); }
    if(k==='move') g={...a,x:clamp(a.x+dx,0,1-a.w),y:clamp(a.y+dy,0,1-a.h)};
    else if(k==='new'){ const x0=clamp(drag.p0[0],0,1), y0=clamp(drag.p0[1],0,1), x1=clamp(p[0],0,1), y1=clamp(p[1],0,1);
      let l=Math.min(x0,x1), t=Math.min(y0,y1), w=Math.abs(x1-x0), h=Math.abs(y1-y0);
      if(w<mw){ w=mw; l=clamp(x1<x0?x0-mw:x0,0,1-mw); } if(h<mh){ h=mh; t=clamp(y1<y0?y0-mh:y0,0,1-mh); }
      g={r:a.r,x:l,y:t,w,h}; }
    else{ let l=a.x, t=a.y, r=a.x+a.w, b=a.y+a.h;
      if(k.includes('w')) l=clamp(a.x+dx,0,r-mw); if(k.includes('e')) r=clamp(r+dx,l+mw,1);
      if(k.includes('n')) t=clamp(a.y+dy,0,b-mh); if(k.includes('s')) b=clamp(b+dy,t+mh,1);
      g={r:a.r,x:l,y:t,w:r-l,h:b-t}; }
    place(); });
  const up=e=>{ if(!drag||e.pointerId!==drag.id) return; drag=null; stage.classList.remove('cc-dragging'); };
  stage.addEventListener('pointerup',up); stage.addEventListener('pointercancel',up);
  stage.addEventListener('touchmove',e=>{ if(e.cancelable) e.preventDefault(); },{passive:false});   /* a drag is not a fling: Chrome would drop the next tap (Done) for a moment */
  box.addEventListener('keydown',e=>{ const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!d) return; e.preventDefault(); const st=.01;
    g=e.shiftKey?{...g,w:clamp(g.w+d[0]*st,minW(),1-g.x),h:clamp(g.h+d[1]*st,minH(),1-g.y)}:{...g,x:clamp(g.x+d[0]*st,0,1-g.w),y:clamp(g.y+d[1]*st,0,1-g.h)}; place(); });
  host.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||closed) return; const a=b.dataset.cc;
    if(a==='turn'){ g=turnGeo(g); turnPic(); layout(); }
    else if(a==='reset'){ const r0=g.r; g={...WHOLE}; if(r0) turnPic(); layout(); }
    else if(a==='done') close(true);
    else if(a==='cancel') close(false); });
  function close(keep){ if(closed) return; closed=true; drag=null; if(ro) ro.disconnect();
    if(keep&&!same(g,start)){ if(o.onDone) o.onDone(norm(g)); } else if(o.onCancel) o.onCancel(); }
  return {close,get geo(){ return norm(g); }};
}
window.StudioCutoutCrop={open,render,map,norm,same,whole,turnGeo};
})();
