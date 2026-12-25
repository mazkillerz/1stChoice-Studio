/* Board: nothing gets lost (bc-core). The safety net behind moving, frames, undo and opening:
   BD.safe.rescue()   runs before each undo step is stored, after undo and when a board opens. It repairs bad numbers, frame backgrounds that
                      are not at the bottom, masks without a shape, things clipped away outside their frame and things lying behind a frame.
                      What you can see never moves; what you can't see comes back at the place it has on the board.
   BD.safe.settle(l)  things moved with the arrow keys, typed positions or align follow the frame under them, like a drag does.
   BD.safe.dropped(l) a thing dragged out of its group or mask to where the frame or mask hides it leaves the group.
   BD.safe.land(l)    things put into a frame from somewhere else (Layers, paste) land where the frame shows them.
   BD.safe.reveal(n)  a layer picked in the list: the view goes to it, and when it can't be seen a note says why with one button to fix it. */
(function(){
const BD=window.BD, S=BD.S, U=BD.util, main=BD.main;
const {kind,isFrame,isObj,isLocked,frames,items,fsize,wrect,unionRect,frameOf,frameBg,reparent,moveByWorld}=U;
const fin=Number.isFinite, BOX=['group','mask','bool'];
const Z={off:new URLSearchParams(location.search).get('render')==='1'};   // a saved design drawn again must look exactly as it was saved

/* ---------- places ---------- */
const mid=r=>({x:r.x+r.width/2,y:r.y+r.height/2});
const good=r=>!!r&&[r.x,r.y,r.width,r.height].every(fin);
const meets=(a,b)=>a.x<b.x+b.width-.5&&a.x+a.width>b.x+.5&&a.y<b.y+b.height-.5&&a.y+a.height>b.y+.5;
const holds=(a,b)=>b.x>=a.x-.5&&b.y>=a.y-.5&&b.x+b.width<=a.x+a.width+.5&&b.y+b.height<=a.y+a.height+.5;
const fat=r=>({x:r.x-(r.width<1?.6:0),y:r.y-(r.height<1?.6:0),width:Math.max(r.width,1.2),height:Math.max(r.height,1.2)});   // a straight line still has a size
/* a clip box (a frame's or a mask's) in board units; null = nothing is hidden */
function clipBox(c){ if(c.clipWidth()==null||!(c.clipWidth()>0)) return null; const t=c.getAbsoluteTransform(BD.stage), x=c.clipX()||0, y=c.clipY()||0, w=c.clipWidth(), h=c.clipHeight();
  const p=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([a,b])=>t.point({x:a,y:b})), xs=p.map(q=>q.x), ys=p.map(q=>q.y), r={x:Math.min(...xs),y:Math.min(...ys)}; r.width=Math.max(...xs)-r.x; r.height=Math.max(...ys)-r.y; return good(r)?r:null; }
const rectOf=n=>{ const r=wrect(n); return good(r)&&(r.width||r.height)?fat(r):null; };
/* the first box around n (its mask or its frame) that hides all of it */
function clippedBy(n){ const r=rectOf(n); if(!r) return null; for(let p=n.getParent();p&&p!==main;p=p.getParent()) if(isFrame(p)||(kind(p)==='mask'&&!n.getAttr('isMask'))){ const c=clipBox(p); if(c&&!meets(r,c)) return p; } return null; }
const homeAt=r=>BD.frameAt(mid(r))||main;
const flows=n=>!!(BD.flex&&BD.flex.parentOf(n));   // a stack places it, so it stays in the stack

/* ---------- numbers ---------- */
const ZERO=['x','y','offsetX','offsetY','rotation','skewX','skewY'], SIZE={width:100,height:100,radius:50,radiusX:50,radiusY:50,outerRadius:50,innerRadius:25,fontSize:40};
function fixNumbers(n){ const a=n.attrs; let hit=false; const set=(k,v)=>{ n.setAttr(k,v); hit=true; }, bad=v=>typeof v==='number'&&!fin(v);
  ZERO.forEach(k=>{ if(bad(a[k])||Math.abs(a[k])>1e7) set(k,0); });
  ['scaleX','scaleY'].forEach(k=>{ if(a[k]!=null&&(!fin(a[k])||Math.abs(a[k])<1e-5)) set(k,1); });
  if(isObj(n)||n.hasName('frame-bg')) Object.keys(SIZE).forEach(k=>{ const v=a[k]; if(v==null) return; if(bad(v)||(v<=0&&k!=='innerRadius')) set(k,k in {width:1,height:1}&&kind(n)==='text'?undefined:SIZE[k]); });
  if(bad(a.opacity)) set('opacity',1); if(bad(a.strokeWidth)) set('strokeWidth',2);
  if(Array.isArray(a.points)&&a.points.some(v=>!fin(v))){ const p=[]; for(let i=0;i<a.points.length;i+=2) if(fin(a.points[i])&&fin(a.points[i+1])) p.push(a.points[i],a.points[i+1]); set('points',p.length>=4?p:[0,0,200,0]); }
  if(isObj(n)&&a.listening===false) set('listening',undefined);
  if(hit&&(kind(n)==='image'||kind(n)==='asset')) BD.applyCrop(n);
  return hit; }

/* a locked background photo that hides everything behind it (no see-through parts) */
function isSolid(n){ if(n.getAttr('mask')||(n.opacity()??1)<1||n.getAttr('globalCompositeOperation')&&n.globalCompositeOperation()!=='source-over') return false; if(kind(n)==='rect') return U_alpha(n.fill()); const v=BD.IMGS.get(n.getAttr('imgId')); if(!v) return false;
  if(v.solid===undefined){ try{ const c=document.createElement('canvas'); c.width=c.height=16; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(v.el,0,0,16,16); const d=x.getImageData(0,0,16,16).data; v.solid=true; for(let i=3;i<d.length;i+=4) if(d[i]<250){ v.solid=false; break; } c.width=c.height=0; }catch(_){ v.solid=false; } } return v.solid; }
const U_alpha=f=>{ const c=typeof f==='string'&&f?Konva.Util.colorToRGBA(f):null; return !!c&&c.a>=1; };

/* ---------- the rescue pass ---------- */
function rescue(o){ o=o||{}; if(Z.off||BD.busyMove()) return 0; const ed=BD.editNode&&BD.editNode(); let n0=0;
  main.find(n=>{ if(fixNumbers(n)) n0++; return false; });
  /* mask shapes and empty groups */
  main.find(n=>n.getAttr('isMask')&&kind(n.getParent())!=='mask').forEach(n=>{ U.unmaskShape(n); n0++; });
  main.find(n=>BOX.includes(kind(n))).reverse().forEach(g=>{ if(!g.children.length){ g.destroy(); n0++; return; }
    if(kind(g)==='mask'&&!g.children.some(c=>c.getAttr('isMask'))){ g.setAttrs({kind:'group',clipFunc:undefined,clipX:undefined,clipY:undefined,clipWidth:undefined,clipHeight:undefined}); if(g.getAttr('label')==='Mask') g.setAttr('label',undefined); n0++; } });
  const fs=frames();
  fs.forEach(f=>{ const s0=fsize(f); if(!(s0.w>0&&s0.h>0&&fin(s0.w+s0.h))){ const b=frameBg(f); BD.setFrameSize(f,b&&b.width()>0?b.width():1080,b&&b.height()>0?b.height():1080); n0++; }
    const had=frameBg(f), bg=U.ensureBg(f); if(!had) n0++; if(bg.zIndex()){ bg.moveToBottom(); n0++; }
    if(f.getAttr('fw')&&!f.getAttr('noClip')){ const b=U.bleedOf(f), s=fsize(f); if(Math.abs((f.clipWidth()||0)-s.w-2*b)>.5||Math.abs((f.clipHeight()||0)-s.h-2*b)>.5||Math.abs((f.clipX()||0)+b)>.5||Math.abs((f.clipY()||0)+b)>.5){ BD.setFrameSize(f,s.w,s.h); n0++; } } });
  /* clipped away outside its frame: back to the board (or the frame it lies over), in the same place */
  fs.forEach(f=>{ const c=f.visible()&&clipBox(f); if(!c) return;
    items(f).filter(n=>n!==ed&&n.visible()&&!flows(n)).forEach(n=>{ const r=rectOf(n); if(!r||meets(r,c)) return; if(n.getAttr('isBg')) n.setAttrs({isBg:undefined,locked:undefined}); reparent(n,homeAt(r)); n0++; }); });
  /* under a locked background photo: the photo goes under it */
  fs.forEach(f=>items(f).filter(b=>b.getAttr('isBg')&&isLocked(b)&&b.visible()).forEach(b=>{ const z=b.zIndex(); if(z<2) return; const under=items(f).filter(n=>n.zIndex()<z&&!n.getAttr('isBg')&&n.visible()&&n!==ed); if(!under.length||!isSolid(b)) return;
    const br=wrect(b), h=under.filter(n=>{ const r=rectOf(n); return r&&holds(br,r); }); if(h.length){ b.zIndex(Math.min(...h.map(n=>n.zIndex()))); n0++; } }));
  /* lying completely behind a frame: in front of it */
  items(main).slice().forEach(n=>{ if(!n.visible()||n===ed) return; const r=isFrame(n)?clipBox(n):rectOf(n); if(!r) return;
    const over=fs.filter(f=>f!==n&&f.visible()&&f.zIndex()>n.zIndex()).filter(f=>{ const s=fsize(f), q={x:f.x(),y:f.y(),width:s.w,height:s.h}; return holds(q,r)&&!(isFrame(n)&&holds(r,q))&&seesNothing(f); });
    if(over.length){ n.zIndex(Math.max(...over.map(f=>f.zIndex()))); n0++; } });
  if(n0){ BD.tr.nodes(BD.tr.nodes().filter(n=>n.getStage())); if(S.sel.some(n=>!n.getStage())) BD.select(S.sel.filter(n=>n.getStage())); if(!o.quiet){ main.find(n=>kind(n)==='mask').forEach(BD.decorate); BD.paintUI(); BD.emitDoc(); } main.batchDraw(); }
  return n0; }
/* a frame you can't look through */
const seesNothing=f=>{ const bg=frameBg(f); return !!bg&&bg.visible()&&(f.opacity()??1)>=1&&((bg.getAttr('fillType')||'solid')!=='solid'||U_alpha(bg.fill())); };
Z.rescue=rescue;

/* ---------- moves ---------- */
Z.settle=function(list){ let any=false; (list||[]).filter(n=>!isFrame(n)&&n.getParent()===main).sort((a,b)=>a.zIndex()-b.zIndex()).forEach(n=>{ const r=rectOf(n), f=r&&homeAt(r); if(f&&f!==main){ reparent(n,f); any=true; } }); if(any) BD.emitDoc(); return any; };
Z.dropped=function(list){ (list||[]).forEach(n=>{ const g=n.getParent&&n.getParent(); if(!g||g===main||isFrame(g)||n.getAttr('isMask')||kind(g)==='bool'||flows(n)||(BD.comps&&BD.comps.compOf(g))) return;
    if(!clippedBy(n)) return; if(S.entered===g) S.entered=null; reparent(n,homeAt(rectOf(n))); }); };
/* from: the frame it came out of (Layers): it keeps its place in the frame when that shows, else it goes to the middle */
Z.land=function(list,from){ const lost=(list||[]).filter(n=>!isFrame(n)&&clippedBy(n)); if(!lost.length) return 0;
  const to=frameOf(lost[0]), s=to&&fsize(to); if(!to) return 0;
  if(from&&from!==to){ lost.forEach(n=>moveByWorld(n,to.x()-from.x(),to.y()-from.y())); if(!lost.some(clippedBy)) return lost.length; }
  const r=unionRect(lost); lost.forEach(n=>moveByWorld(n,Math.round(to.x()+s.w/2-(r.x+r.width/2)),Math.round(to.y()+s.h/2-(r.y+r.height/2)))); return lost.length; };
/* Layers: put n into box t (a frame, a group or a mask); false when it can't go there */
Z.putInto=function(n,t){ if(kind(t)==='bool'&&!BD.bool.BOOLABLE.includes(kind(n))){ BD.toast('Only simple shapes can be combined.'); return false; }
  const from=frameOf(n), was=n.getParent(); reparent(n,t); n.moveToTop(); BD.decorate(n); if(kind(was)==='bool') BD.decorate(was); if(BOX.includes(kind(t))) BD.decorate(t); Z.land([n],from); return true; };

/* ---------- finding one again ---------- */
/* what lies over n at every place you could press it (null = it can be picked somewhere) */
function covered(n){ const r=rectOf(n), st=BD.stage; if(!r) return null; const a=U.toScreen({x:r.x,y:r.y}), b=U.toScreen({x:r.x+r.width,y:r.y+r.height}), x0=Math.max(0,a.x), y0=Math.max(0,a.y), x1=Math.min(st.width(),b.x), y1=Math.min(st.height(),b.y); if(x1<=x0||y1<=y0) return null;
  main.draw(); const path=q=>{ const p=[]; while(q&&q!==main){ p.unshift(q.zIndex()); q=q.getParent(); } return p; }, me=path(n); let top=null;
  for(let i=0;i<7;i++) for(let j=0;j<7;j++){ const h=main.getIntersection({x:x0+(x1-x0)*(i+.5)/7,y:y0+(y1-y0)*(j+.5)/7}); if(!h||h===n||(n.isAncestorOf&&n.isAncestorOf(h))) return null; const p=path(h); let up=false; for(let k=0;k<Math.max(p.length,me.length);k++){ const d=(p[k]??-1)-(me[k]??-1); if(d){ up=d>0; break; } } if(!up) return null; top=h; }
  return top; }
Z.covered=covered; Z.clippedBy=clippedBy;
Z.why=function(n){ for(let p=n;p&&p!==main;p=p.getParent()) if(!p.visible()) return {why:'hidden',at:p}; const c=clippedBy(n); if(c) return {why:'outside',at:c};
  for(let p=n;p&&p!==main;p=p.getParent()) if((p.opacity()??1)<.02&&!p.getAttr('isMask')) return {why:'clear',at:p}; return null; };
Z.reveal=function(n){ const say=(t,btn,fix)=>BD.UI.toast(t,8000,()=>{ fix(); main.batchDraw(); BD.changed(); BD.emitDoc(); go(); },btn);
  const go=()=>{ if(!n.getStage()) return; BD.select([n]); const r=isFrame(n)?wrect(n):rectOf(n); if(!r) return; const a=U.toScreen({x:r.x,y:r.y}), k=BD.stage.scaleX(), w=BD.stage.width(), h=BD.stage.height();
    const seenW=Math.min(w,a.x+r.width*k)-Math.max(0,a.x), seenH=Math.min(h,a.y+r.height*k)-Math.max(0,a.y);
    if(seenW<Math.min(24,r.width*k*.5)||seenH<Math.min(24,r.height*k*.5)||Math.max(r.width,r.height)*k<8){ const f=!isFrame(n)&&frameOf(n); BD.view.fitRect(f&&!clippedBy(n)&&Math.max(r.width/fsize(f).w,r.height/fsize(f).h)>.05?wrect(f):r,80); } };
  const w=Z.why(n);
  if(w&&w.why==='hidden'){ say(w.at===n?'It’s hidden.':(isFrame(w.at)?'Its frame is hidden.':'Its group is hidden.'),'Show',()=>w.at.visible(true)); return w.why; }
  go();
  if(w&&w.why==='outside'){ say('Outside its frame.','Bring back',()=>{ if(kind(w.at)==='mask'){ const c=clipBox(w.at), r=rectOf(n); moveByWorld(n,mid(c).x-mid(r).x,mid(c).y-mid(r).y); } else Z.land([n]); }); return w.why; }
  if(w){ say('It’s see-through.','Show',()=>w.at.opacity(1)); return w.why; }
  if(!isLocked(n)&&!isFrame(n)&&covered(n)){ say('Something covers it.','Bring to front',()=>{ for(let p=n;p&&p!==main&&!isFrame(p);p=p.getParent()) p.moveToTop(); }); return 'covered'; }
  return ''; };
BD.safe=Z; BD.rescue=rescue;
})();
