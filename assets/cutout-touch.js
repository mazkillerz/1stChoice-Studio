/* Cutout touch-up (Studio 3.21.0): an Erase / Restore brush over a cut-out, full screen, phone first. Brand-agnostic.
   Lazy: Studio.lazy('cutout-touch',{css:1,global:'StudioCutoutTouch'}).
   StudioCutoutTouch.open({host,base,src,strokes,ground,onDone(strokes),onCancel()}) mounts the touch-up view into `host` (it fills it)
     base = the original picture (canvas), src = the cut-out before any touch-up (canvas, same size), strokes = earlier strokes to go on from,
     ground = 'checker'|'white'|'black'|'mid' (the preview ground). Returns {close(keep)} (keep=true is Done, false is Cancel).
   StudioCutoutTouch.apply(src,base,strokes) -> a new canvas: src with the strokes painted in, in order.
   A stroke = {m:'e'|'r', s:<brush width in picture px>, p:[x0,y0,x1,y1,...] (picture px)}. Erase clears to see-through;
   Restore brings the original picture back, solid. Both have a soft 15% edge. Strokes are data, so they replay on a new cut-out
   (after the Strength or the mode changes) and can be kept with the asset. */
(function(){
'use strict';
const L=()=>(window.Studio&&window.Studio.lab)||{};
const ic=n=>((L().ICON||{})[n])||'';
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(_){} return null; };
const SVG=p=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I={
  erase:SVG('<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>'),
  restore:SVG('<path d="M18.4 2.6a2.2 2.2 0 0 1 3 3L12 15l-4 1 1-4Z"/><path d="M6 19c-1.7 0-3-1.3-3-3"/>'),
  eye:SVG('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
  fit:SVG('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>')
};
const MIN=8, MAX=120, DEF=36;

/* ---------- painting (shared by the live view and apply) ---------- */
const brushes=new Map();
function brush(d){ d=Math.max(1,Math.round(d)); let b=brushes.get(d); if(b) return b;
  const c=document.createElement('canvas'); c.width=c.height=d+2; const x=c.getContext('2d'), r=d/2, cx=r+1, g=x.createRadialGradient(cx,cx,0,cx,cx,r);
  const hard=Math.max(0,Math.min(.95,1-Math.max(1,r*.15)/r)); g.addColorStop(0,'#000'); g.addColorStop(hard,'#000'); g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g; x.beginPath(); x.arc(cx,cx,r,0,Math.PI*2); x.fill(); if(brushes.size>24) brushes.clear(); brushes.set(d,c); return c; }
let scratch=null;
function stamp(ctx,base,m,d,x,y){ const b=brush(d), h=b.width/2, x0=Math.round(x-h), y0=Math.round(y-h);
  if(m==='e'){ ctx.save(); ctx.globalCompositeOperation='destination-out'; ctx.drawImage(b,x0,y0); ctx.restore(); return; }
  if(!scratch) scratch=document.createElement('canvas'); if(scratch.width<b.width||scratch.height<b.height){ scratch.width=b.width; scratch.height=b.height; }
  const s=scratch.getContext('2d'); s.globalCompositeOperation='source-over'; s.clearRect(0,0,scratch.width,scratch.height); s.drawImage(b,0,0);
  s.globalCompositeOperation='source-in'; s.drawImage(base,-x0,-y0); s.globalCompositeOperation='source-over';
  ctx.drawImage(scratch,0,0,b.width,b.height,x0,y0,b.width,b.height); }
/* stamps along the path from point i-1 to i (spacing ~12% of the brush) */
function seg(ctx,base,st,i,carry){ const p=st.p, d=st.s, sp=Math.max(1,d*.12);
  if(i===0){ stamp(ctx,base,st.m,d,p[0],p[1]); return 0; }
  const ax=p[i*2-2],ay=p[i*2-1],bx=p[i*2],by=p[i*2+1],len=Math.hypot(bx-ax,by-ay); let t=sp-(carry||0);
  while(t<=len){ const k=len?t/len:1; stamp(ctx,base,st.m,d,ax+(bx-ax)*k,ay+(by-ay)*k); t+=sp; }
  return len-(t-sp); }
function paintStroke(ctx,base,st){ let c=0; const n=st.p.length/2; for(let i=0;i<n;i++) c=seg(ctx,base,st,i,c); }
function copy(src){ const c=document.createElement('canvas'); c.width=src.width; c.height=src.height; c.getContext('2d').drawImage(src,0,0); return c; }
function apply(src,base,strokes){ const c=copy(src), x=c.getContext('2d'); (strokes||[]).forEach(st=>{ if(st&&st.p&&st.p.length>=2) paintStroke(x,base,st); }); c.info=src.info; return c; }
const valid=a=>(Array.isArray(a)?a:[]).filter(st=>st&&(st.m==='e'||st.m==='r')&&st.s>0&&Array.isArray(st.p)&&st.p.length>=2);

/* ---------- the view ---------- */
function open(o){
  const host=o.host, base=o.base, src=o.src, W=src.width, H=src.height;
  let strokes=valid(o.strokes).slice(), redo=[], mode='e', size=Math.max(MIN,Math.min(MAX,+ls('studio:ct:size')||DEF)), orig=false, closed=false;
  host.innerHTML=`<div class="ct-wrap">
    <div class="ct-bar"><button type="button" class="ct-x" data-ct="cancel" aria-label="Cancel">${ic('close')||'×'}</button><h3 id="ctH">Touch up</h3><button type="button" class="btn slim ct-done" data-ct="done">Done</button></div>
    <div class="ct-stage" data-ground="${o.ground||'checker'}"><canvas class="ct-view" aria-label="The picture: drag to paint, pinch to zoom"></canvas><span class="ct-ring" aria-hidden="true" hidden></span></div>
    <div class="ct-tools">
      <div class="ct-seg" role="group" aria-label="Brush"><button type="button" data-m="e" aria-pressed="true">${I.erase}<span>Erase</span></button><button type="button" data-m="r" aria-pressed="false">${I.restore}<span>Restore</span></button></div>
      <label class="ct-row"><span class="lbl">Size</span><input type="range" class="ct-size" min="${MIN}" max="${MAX}" step="1" value="${size}" aria-label="Brush size"></label>
      <div class="ct-acts"><button type="button" class="ct-act" data-ct="undo" aria-label="Undo" disabled>${ic('undo')}</button><button type="button" class="ct-act" data-ct="redo" aria-label="Redo" disabled>${ic('redo')}</button>
        <button type="button" class="ct-act" data-ct="orig" aria-label="Hold to see the original" aria-pressed="false">${I.eye}</button><button type="button" class="ct-act" data-ct="fit" aria-label="Fit to screen">${I.fit}</button></div>
      <p class="small ct-tip">Paint with one finger. Pinch to zoom, two fingers to move.</p>
    </div></div>`;
  const $=s=>host.querySelector(s), stage=$('.ct-stage'), view=$('.ct-view'), ring=$('.ct-ring'), vx=view.getContext('2d');
  /* the working picture = src + strokes; a stroke paints straight into it (a snapshot undoes a stroke a pinch interrupts) */
  let work=apply(src,base,strokes), wx=work.getContext('2d');
  let k=1, ox=0, oy=0, fitK=1, cw=0, ch=0, dpr=1, raf=0;
  const draw=()=>{ raf=0; if(closed) return; vx.setTransform(dpr,0,0,dpr,0,0); vx.clearRect(0,0,cw,ch); vx.imageSmoothingEnabled=k<2; vx.imageSmoothingQuality='high'; vx.drawImage(orig?base:work,ox,oy,W*k,H*k); };
  const redraw=()=>{ if(!raf) raf=requestAnimationFrame(draw); };
  const fit=()=>{ fitK=Math.min(cw/W,ch/H)*.94; k=fitK; ox=(cw-W*k)/2; oy=(ch-H*k)/2; redraw(); };
  const size2=()=>{ const r=stage.getBoundingClientRect(); dpr=Math.min(3,window.devicePixelRatio||1); const nw=Math.max(1,r.width), nh=Math.max(1,r.height); const first=!cw;
    if(!first){ const cxp=(cw/2-ox)/k, cyp=(ch/2-oy)/k; cw=nw; ch=nh; ox=cw/2-cxp*k; oy=ch/2-cyp*k; } else { cw=nw; ch=nh; }
    view.width=Math.round(cw*dpr); view.height=Math.round(ch*dpr); view.style.width=cw+'px'; view.style.height=ch+'px'; if(first) fit(); else redraw(); };
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(size2):null; if(ro) ro.observe(stage); size2();
  const sync=()=>{ $('[data-ct="undo"]').disabled=!strokes.length; $('[data-ct="redo"]').disabled=!redo.length;
    host.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===mode))); stage.dataset.brush=mode; };   /* not data-mode: the add flow's Logo/Photo switch listens for that */
  sync();
  const rebuild=()=>{ work=apply(src,base,strokes); wx=work.getContext('2d'); redraw(); };
  const toPic=(cx,cy)=>{ const r=view.getBoundingClientRect(); return [(cx-r.left-ox)/k,(cy-r.top-oy)/k]; };
  const showRing=(cx,cy)=>{ const r=stage.getBoundingClientRect(); ring.hidden=false; ring.style.width=ring.style.height=size+'px'; ring.style.transform=`translate(${cx-r.left-size/2}px,${cy-r.top-size/2}px)`; };

  /* pointers: one = paint, two = pinch + move (a stroke a second finger interrupts is taken back) */
  const pts=new Map(); let cur=null, snap=null, carry=0, pinch=null, painted=false;
  const startStroke=e=>{ const [x,y]=toPic(e.clientX,e.clientY); cur={m:mode,s:+(size/k).toFixed(2),p:[+x.toFixed(1),+y.toFixed(1)]}; snap=copy(work); carry=seg(wx,base,cur,0,0); painted=true; redraw(); };
  const addPt=(cx,cy)=>{ const [x,y]=toPic(cx,cy), p=cur.p, lx=p[p.length-2], ly=p[p.length-1]; if(Math.hypot(x-lx,y-ly)<Math.max(.5,cur.s*.06)) return; p.push(+x.toFixed(1),+y.toFixed(1)); carry=seg(wx,base,cur,p.length/2-1,carry); redraw(); };
  const endStroke=keep=>{ if(!cur) return; if(keep&&painted){ strokes.push(cur); redo=[]; } else if(snap){ work=snap; wx=work.getContext('2d'); redraw(); } cur=null; snap=null; painted=false; sync(); };
  const pinchStart=()=>{ const [a,b]=[...pts.values()]; pinch={d:Math.hypot(b.x-a.x,b.y-a.y)||1,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,k,ox,oy}; };
  view.addEventListener('pointerdown',e=>{ if(closed) return; if(e.pointerType==='mouse'&&e.button!==0) return; view.setPointerCapture&&view.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===1){ startStroke(e); if(e.pointerType!=='mouse') showRing(e.clientX,e.clientY); }
    else if(pts.size===2){ endStroke(false); ring.hidden=true; pinchStart(); } e.preventDefault(); });
  view.addEventListener('pointermove',e=>{ if(closed) return;
    if(!pts.has(e.pointerId)){ if(e.pointerType==='mouse') showRing(e.clientX,e.clientY); return; }
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2&&pinch){ const [a,b]=[...pts.values()], d=Math.hypot(b.x-a.x,b.y-a.y)||1, mx=(a.x+b.x)/2, my=(a.y+b.y)/2, r=view.getBoundingClientRect();
      const nk=Math.max(fitK*.5,Math.min(Math.max(16,fitK*4),pinch.k*d/pinch.d)), px=(pinch.mx-r.left-pinch.ox)/pinch.k, py=(pinch.my-r.top-pinch.oy)/pinch.k;
      k=nk; ox=mx-r.left-px*k; oy=my-r.top-py*k; redraw(); return; }
    if(cur&&pts.size===1){ const es=e.getCoalescedEvents?e.getCoalescedEvents():[e]; (es.length?es:[e]).forEach(ev=>addPt(ev.clientX,ev.clientY)); showRing(e.clientX,e.clientY); } });
  const up=e=>{ if(!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if(pts.size===0){ if(cur) endStroke(e.type!=='pointercancel'); pinch=null; if(e.pointerType!=='mouse') ring.hidden=true; } else if(pts.size===1){ pinch=null; } };
  view.addEventListener('pointerup',up); view.addEventListener('pointercancel',up);
  view.addEventListener('touchmove',e=>{ if(e.cancelable) e.preventDefault(); },{passive:false});   /* a quick stroke is not a fling: without this Chrome drops the next tap (Done, Undo) for a moment */
  view.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse'&&!pts.size) ring.hidden=true; });
  view.addEventListener('wheel',e=>{ e.preventDefault(); const r=view.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top, px=(mx-ox)/k, py=(my-oy)/k;
    k=Math.max(fitK*.5,Math.min(Math.max(16,fitK*4),k*Math.exp(-e.deltaY*(e.deltaMode?.05:.0015)))); ox=mx-px*k; oy=my-py*k; redraw(); },{passive:false});

  /* tools */
  const sizeIn=$('.ct-size');
  sizeIn.addEventListener('input',()=>{ size=+sizeIn.value; ls('studio:ct:size',String(size)); const r=stage.getBoundingClientRect(); showRing(r.left+r.width/2,r.top+r.height/2); clearTimeout(sizeIn._t); sizeIn._t=setTimeout(()=>{ ring.hidden=true; },700); });
  const origBtn=$('[data-ct="orig"]'), hold=on=>{ if(orig===on) return; orig=on; origBtn.setAttribute('aria-pressed',String(on)); redraw(); };
  origBtn.addEventListener('pointerdown',e=>{ e.preventDefault(); hold(true); });
  ['pointerup','pointerleave','pointercancel'].forEach(n=>origBtn.addEventListener(n,()=>hold(false)));
  origBtn.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); hold(true); } });
  origBtn.addEventListener('keyup',()=>hold(false));
  host.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||closed) return;
    if(b.dataset.m){ mode=b.dataset.m; sync(); return; }
    const a=b.dataset.ct;
    if(a==='undo'&&strokes.length){ redo.push(strokes.pop()); rebuild(); sync(); }
    else if(a==='redo'&&redo.length){ strokes.push(redo.pop()); rebuild(); sync(); }
    else if(a==='fit') fit();
    else if(a==='done') close(true);
    else if(a==='cancel') close(false); });
  function close(keep){ if(closed) return; closed=true; if(ro) ro.disconnect(); cancelAnimationFrame(raf); if(cur) endStroke(true);
    if(keep){ if(o.onDone) o.onDone(strokes.slice()); } else if(o.onCancel) o.onCancel(); }
  return {close,get strokes(){ return strokes.slice(); }};
}
window.StudioCutoutTouch={open,apply,valid};
})();
