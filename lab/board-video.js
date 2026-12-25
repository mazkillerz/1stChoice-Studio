/* Board: the Board's side of videos. Loaded by BD.videos() (board.js) the first time a board has one; everything that plays, trims and exports is shared with
   Create (assets/video-layers.js, video-controls.js, video-engine.js, video-jobs.js). Here: which videos play, drawing only the piece of the canvas that
   moves, where a new one lands, the trim panel (Design panel, or a sheet on a phone), a picture of the moment for PNG/PDF, MP4s of frames, Present. */
(function(){
const BD=window.BD, L=Studio.lab, S=BD.S, U=BD.util, UI=BD.UI, main=BD.main, stage=BD.stage, wrap=BD.wrap, $=id=>document.getElementById(id);
const {isVid,isFrame,frameOf,fsize,frameBg}=U, VL=()=>window.StudioVideoLayers, V=()=>window.StudioVideo;
const BV=BD.video={MAX:4}, all=x=>x.area?x.nodes.flatMap(all):isVid(x)?[x]:x.find?x.find(isVid):[], shown=x=>all(x).filter(n=>n.isVisible());

/* ---------- which videos play: the biggest on the screen, at most four ---------- */
const meet=(a,b)=>{ const x=Math.max(a.x,b.x), y=Math.max(a.y,b.y), r=Math.min(a.x+a.width,b.x+b.width), t=Math.min(a.y+a.height,b.y+b.height); return r>x&&t>y?{x,y,width:r-x,height:t-y}:null; };
const cutOf=f=>{ if(!f||!f.clipWidth()) return null; const p=f.getAbsoluteTransform().point({x:f.clipX()||0,y:f.clipY()||0}), k=stage.scaleX()*f.scaleX(); return {x:p.x,y:p.y,width:f.clipWidth()*k,height:f.clipHeight()*k}; };
/* the piece of a layer you can see, in screen pixels */
function seen(n){ if(!n.getStage()||!n.isVisible()) return null; let r=meet(n.getClientRect({skipShadow:true}),{x:0,y:0,width:stage.width(),height:stage.height()}); const c=r&&cutOf(frameOf(n)); return c?meet(r,c):r; }
let now=[], hold=false, plan=null;
function which(){ const was=new Set(now.map(n=>n.id())), l=main.find(isVid).map(n=>{ const r=seen(n), a=r?r.width*r.height:0; return {n,a:a<500?0:S.sel[0]===n?1e12:a*(was.has(n.id())?1.25:1)}; }).filter(x=>x.a).sort((a,b)=>b.a-a.a).slice(0,BV.MAX);
  plan=null; return now=l.map(x=>x.n); }
/* sound: what you'd hear in that frame's video, never everything at once */
const heard=n=>{ const t=now[0], f=t&&frameOf(t); return n===t||!!f&&frameOf(n)===f; };
let vt=0, v0=0; const soon=()=>{ const t=Date.now(); if(!vt) v0=t; else if(t-v0>450) return; clearTimeout(vt); vt=setTimeout(()=>{ vt=0; VL().sync(); },140); };
BD.on('view',soon); BD.on('select',()=>VL()&&VL().sync()); BD.on('load',on=>{ hold=on; if(VL()) VL().again(); });

/* ---------- a new video frame: only the piece under the videos is drawn again ---------- */
main.on('draw.video',()=>{ plan=null; });
function planDraw(){ const pr=main.getCanvas().getPixelRatio(), W=main.getCanvas()._canvas.width, H=main.getCanvas()._canvas.height;
  const px=now.map(seen).filter(Boolean).map(r=>{ const x=Math.max(0,Math.floor(r.x*pr)-1), y=Math.max(0,Math.floor(r.y*pr)-1); return {x,y,width:Math.min(W,Math.ceil((r.x+r.width)*pr)+1)-x,height:Math.min(H,Math.ceil((r.y+r.height)*pr)+1)-y}; }), css=px.map(r=>({x:r.x/pr,y:r.y/pr,width:r.width/pr,height:r.height/pr}));
  const hit=n=>{ if(!n.isVisible()) return false; const r=n.getClientRect(), b=(+n.getAttr('lblur')||0)*2*stage.scaleX(), q={x:r.x-b,y:r.y-b,width:Math.max(.1,r.width+2*b),height:Math.max(.1,r.height+2*b)}; return css.some(c=>meet(c,q)); };
  return {px,tops:main.children.filter(n=>n.isVisible()).map(n=>{ const c=isFrame(n)&&!n.isCached()&&cutOf(n); if(!c) return hit(n)?{n}:null; return css.some(r=>meet(r,c))?{f:n,kids:n.children.filter(hit)}:null; }).filter(Boolean)}; }
function draw(){ if(main._waitingForDraw||BD.rendering) return; const p=plan||(plan=planDraw()); if(!p.px.length) return; const cv=main.getCanvas(), c=cv.getContext()._context, T=c.getTransform();
  c.save(); c.setTransform(1,0,0,1,0,0); c.beginPath(); p.px.forEach(r=>c.rect(r.x,r.y,r.width,r.height)); c.clip(); p.px.forEach(r=>c.clearRect(r.x,r.y,r.width,r.height)); c.setTransform(T);
  for(const t of p.tops){ if(t.n){ t.n.drawScene(cv); continue; } const m=t.f.getAbsoluteTransform().getMatrix(); c.save(); c.transform(...m); c.beginPath(); c.rect(t.f.clipX()||0,t.f.clipY()||0,t.f.clipWidth(),t.f.clipHeight()); c.clip(); c.setTransform(T); t.kids.forEach(k=>k.drawScene(cv)); c.restore(); }
  c.restore(); BV.draws=(BV.draws||0)+1; }

/* ---------- a new video: where you look, on the frame there or on the open canvas ---------- */
function place(key,v,im,o){ const at=o.at||null, w=stage.width(), h=stage.height(), t=at?BD.frameAt(at):BD.targetFrame(), c=t&&cutOf(t), f=t&&(at||!c||meet(c,{x:0,y:0,width:w,height:h}))?t:null, box=f?fsize(f):{w:1080,h:1080}, bare=!!f&&!U.items(f).length, ar=im.w/im.h, own=bare&&Math.abs(ar/(box.w/box.h)-1)<.035;
  const k=Math.min(bare?box.w/im.w:box.w*.8/im.w,box.h*.8/im.h,f?Infinity:1), n=BD.make.image(key,own?box.w:Math.max(2,Math.round(im.w*k)),own?box.h:Math.max(2,Math.round(im.h*k)));   // the page's own shape: it fills the page
  n.setAttrs({vid:v,label:String(im.meta&&im.meta.name||'Video').slice(0,40)}); VL().prep(n); return BD.place(n,{frame:f,at:own?null:at}); }
BV.addFiles=async function(files,at){ const out=[]; for(const f of files){ const n=await VL().addFile(f,{at:at&&{x:at.x+40*out.length,y:at.y+40*out.length}}); if(n) out.push(n); } if(out.length>1) BD.select(out); BD.UI.paintAdd&&BD.UI.paintAdd(); return out; };
/* one that is here already or in the team's clips */
BV.addId=async function(id,at){ BD.busy('Getting your video ready…'); try{ return await VL().addId(id,{at}); }catch(e){ BD.busy(null); BD.toast(e&&e.plain?e.message:'Could not add that video. Check your connection.'); return null; } finally{ BD.busy(null); } };
BV.replace=async function(n,file){ const r=await VL().addFile(file,{replace:n}); if(r){ n.setAttrs({stroke:undefined,strokeWidth:undefined,lblur:undefined,shadowEnabled:undefined,shadowOn:undefined}); main.batchDraw(); BD.changed(); UI.paintProps(); } return r; };

/* ---------- trim, sound and loop: one shared panel, kept while the Design panel repaints ---------- */
let pan=null;
async function mount(host,n){ const id=n.id(), box=document.createElement('div'), me=pan={id,box,m:null}; box.className='bv-panel'; host.replaceChildren(box); let VC; try{ VC=await Studio.lazy('video-controls',{css:true,global:'StudioVideoControls'}); }catch(_){ box.innerHTML='<p class="hint">Could not load the video tools. Check the connection.</p>'; pan=null; return; }
  if(pan!==me||!box.isConnected) return; const cur=()=>main.findOne('#'+id), pl=()=>VL().handle(cur()||n);
  me.m=VC.mount(box,{vid:n.getAttr('vid'),player:{get el(){ return pl().el; },hold:()=>pl().hold(),seek:t=>pl().seek(t),free:()=>pl().free(),hear:()=>pl().hear()},onChange:(v,o)=>{ if(cur()) VL().handle(cur()).set(v,o); }}); }
BV.panel=function(host,n){ if(!BD.IMGS.get(n.getAttr('imgId'))){ host.innerHTML='<p class="hint">This video isn’t on this '+L.devWord()+'. Sign in to get it from the team.</p>'; return; }
  if(sheet&&host!==sheet.body) return; if(pan&&pan.m&&pan.id===n.id()){ if(pan.box.parentNode!==host) host.replaceChildren(pan.box); const v=n.getAttr('vid'); if(JSON.stringify(pan.m.vid)!==JSON.stringify(v)) pan.m.set(v); return; } if(pan&&pan.id===n.id()&&pan.box.parentNode===host) return; mount(host,n); };
/* a phone: the same panel from below, the video in view above it */
let sheet=null;
function close(){ if(!sheet) return; const s=sheet; sheet=null; pan=null; s.el.remove(); UI.navOn('bVideo',false); UI.paintQbar(); VL().paint(); UI.paintProps(); }
BV.open=function(n){ if(!isVid(n)) return; if(innerWidth>=900){ UI.panel('R',true); UI.focusField(''); return; } UI.panel('L',false); UI.panel('R',false); if(sheet) close();
  const el=document.createElement('div'); el.className='vs-sheet'; el.setAttribute('role','dialog'); el.setAttribute('aria-label','Video'); el.innerHTML='<div class="vs-top"><b>Video</b><button type="button" class="ib" aria-label="Close" data-x>'+UI.IC.close+'</button></div><div class="vs-body"></div>'; wrap.appendChild(el);
  sheet={el,body:el.querySelector('.vs-body'),id:n.id()}; el.querySelector('[data-x]').onclick=close; UI.navOn('bVideo',true,close); $('qbar').hidden=true; VL().paint(); pan=null; BV.panel(sheet.body,n);
  setTimeout(()=>{ if(!sheet||!n.getStage()) return; const H=stage.height()-sheet.el.offsetHeight, r=n.getClientRect({skipShadow:true}), k0=stage.scaleX(), top=S.rulers?28:12; if(r.x>=0&&r.y>=top&&r.x+r.width<=stage.width()&&r.y+r.height<=H-8) return;
    const k=k0*Math.min(1,(H-top-16)/r.height,(stage.width()-24)/r.width), cx=(r.x+r.width/2-stage.x())/k0, cy=(r.y+r.height/2-stage.y())/k0; BD.view.set(stage.width()/2-cx*k,(top+H)/2-cy*k,k); },260); };
BV.sheetOpen=()=>!!sheet; BV.close=close;
BD.on('select',l=>{ if(!sheet) return; const n=l&&l.length===1?l[0]:null; if(!isVid(n)) close(); else if(n.id()!==sheet.id){ sheet.id=n.id(); pan=null; BV.panel(sheet.body,n); } else { $('qbar').hidden=true; BV.panel(sheet.body,n); } });

/* ---------- the picture of this moment (PNG, JPG, PDF, SVG, print): the original's own frame, not the small copy on the screen ---------- */
BV.moment=async function(x){ const done=[]; for(const n of shown(x)){ const v=n.getAttr('vid'), el=VL().handle(n).el; if(!BD.IMGS.get(n.getAttr('imgId'))) continue; let s=null;
    try{ s=await V().still(v,Math.max(0,(el?el.currentTime:v.in||0)-(v.in||0))); const c=document.createElement('canvas'); c.width=s.src.w; c.height=s.src.h; s.src.draw(c.getContext('2d'),0,0,c.width,c.height,0,0,c.width,c.height); n._vsrc={el:c,w:c.width,h:c.height}; done.push(n); }catch(e){ console.warn('video picture',e); } finally{ if(s) await s.close(); } }
  return ()=>done.forEach(n=>{ if(n._vsrc) n._vsrc.el.width=n._vsrc.el.height=0; delete n._vsrc; main.batchDraw(); }); };
BV.ready=x=>Promise.race([VL().ready({find:()=>shown(x)}),new Promise(r=>setTimeout(r,8000))]);   // covers for thumbnails: no waiting for long downloads

/* ---------- MP4 ---------- */
/* the frames with a video as MP4, the others as pictures (o.pic), made one after the other while you go on working (the shared pill) */
BV.save=async function(list,o){ const lost=list.flatMap(shown).find(n=>!BD.IMGS.get(n.getAttr('imgId'))); if(lost) throw Object.assign(new Error('“'+U.nameOf(lost)+'” isn’t on this '+L.devWord()+' and the team doesn’t have it. Replace it, then export again.'),{plain:true});
  const J=await Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'}), jobs=[], at=Date.now(); let total=0;
  for(const [i,f] of list.entries()){ if(BD.hasVid(f)){ const j=await VL().snapshot(f); jobs.push({j,name:o.name(f,i,'.mp4'),d:j.dur}); total+=j.dur; } else jobs.push({file:await o.pic(f,i)}); }
  const free=()=>jobs.forEach(x=>x.j&&x.j.free()), log=(res,x)=>{ if(L.saveLog) L.saveLog({at,tool:'board',job:'video',res,ms:Date.now()-at,pages:list.length,...(x||{})}); };
  const h=J.start({name:S.name,run:async(tell,signal)=>{ VL().rest(true); const files=[]; let done=0;
      try{ for(const x of jobs){ if(x.file){ files.push(x.file); continue; } const r=await x.j.run({signal,onProgress:(p,w)=>tell((done+p*x.d)/total,w)}); done+=x.d; x.r=r; files.push(new File([r.blob],x.name,{type:'video/mp4'})); } } finally{ VL().rest(false); } return {files}; },
    onDone:()=>{ log('made',{size:jobs.filter(x=>x.r).map(x=>x.r.W+'×'+x.r.H+' '+Math.round(x.r.fps)+' fps').join(', ')}); free(); }});
  h.promise.catch(e=>{ if(e&&e.name==='AbortError') free(); else log('failed',{err:String(e&&e.message||e).slice(0,160)}); }); return true; };
/* the size and length an MP4 of this frame will have */
BV.info=f=>{ const s=fsize(f), k=Math.min(1,1080/s.w,1920/s.h); return {W:Math.round(s.w*k/2)*2,H:Math.round(s.h*k/2)*2,dur:VL().pageLength(f)}; };
/* before a board goes to the team: its videos first (each once), then the small clip that plays in Saved */
BV.ids=()=>[...new Set(main.find(isVid).map(n=>n.getAttr('vid').id))];
BV.toTeam=async function(C,o){ if(!C.videoSave) throw Object.assign(new Error('Videos can’t go to the team yet. Export the frame to keep it for now.'),{plain:true}); await V().toTeam(BV.ids(),{C,...o}); };
BV.play=async function(tell){ const f=U.frames().find(f=>f.visible()&&VL().hasVideo(f)); if(!f) return null; try{ return await VL().playClip(f,{onProgress:tell}); }catch(e){ console.warn('video preview',e); return null; } };

/* ---------- Present: the frame plays, with the same drawing as its MP4 ---------- */
let show=null;
BV.unshow=()=>{ if(!show) return; const s=show; show=null; s.dead=true; cancelAnimationFrame(s.raf); s.pl.forEach(p=>p.destroy()); if(s.p) s.p.free(); if(s.c) s.c.remove(); VL().rest(false); };
BV.show=async function(f,img){ BV.unshow(); const me=show={pl:new Map(),dead:false}; VL().rest(true); try{ const s=fsize(f), p=me.p=await VL().planFrame(f,{W:Math.min(1080,s.w)}); if(me.dead){ p.free(); return; }
    for(const x of p.sources){ const pl=await V().player(x.vid); if(me.dead){ pl.destroy(); return; } me.pl.set(x.key,pl); pl.sound(true); }
    const c=me.c=document.createElement('canvas'), g=c.getContext('2d'), get=k=>{ const v=me.pl.get(k).el; return {w:v.videoWidth,h:v.videoHeight,draw:(q,...a)=>{ q.imageSmoothingQuality='high'; q.drawImage(v,...a); }}; }; c.width=p.W; c.height=p.H; c.className='present-v'; c.onclick=()=>img.click();
    me.pl.forEach(pl=>pl.play()); const step=()=>{ if(me.dead) return; if([...me.pl.values()].every(q=>q.el.readyState>=2&&!q.el.seeking)){ p.draw(g,0,get); if(!c.isConnected) img.after(c); } me.raf=requestAnimationFrame(step); }; step();
  }catch(e){ console.warn('present',e); if(show===me) BV.unshow(); } };

BD.videoOpts={toast:t=>UI.toast(t),busy:t=>BD.busy(t),still:new URLSearchParams(location.search).get('render')==='1',host:wrap,idle:2,which,heard,draw,place,ghost:BD.vidGhost,
  wait:()=>hold,ctl:()=>!S.sel.length&&!sheet&&!(UI.cropping&&UI.cropping()),under:f=>{ const b=frameBg(f), c=b&&b.visible()&&b.opacity()>=1&&typeof b.fill()==='string'?Konva.Util.colorToRGBA(b.fill()):null; return c&&c.a>=1?null:S.bg||'#ffffff'; }};
})();
