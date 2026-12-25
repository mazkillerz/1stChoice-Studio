/* Video layers on a Konva page (brand-agnostic; Create and the Board). Contract: studio-notes/video-engine.md.
   A video is an ordinary photo layer (class Image, kind 'image', imgId 'vid:<id>') with attr `vid`; this file gives it a picture that moves:
   one player per LAYER (two layers of one video can have their own trim), kept by the layer's id, so undo and redo pick the same player up again.
   Crop is kept in the original's pixels whatever copy is on screen. Export: planFrame() flattens everything that stands still into pictures once,
   then every video frame is only pictures + the video, cut and turned with the same numbers Konva uses.
   init(BD,o): o.busy(text|null) · o.toast(text) · o.still (no playing: a hidden page that only makes pictures) · o.host (where the play button sits)
               · o.fillSlot(slot,imgId,vid) · o.isSlot(node) */
(function(){
'use strict';
const L=Studio.lab, V=()=>window.StudioVideo;
let BD=null, U=null, O={}, on=false;
const P=new Map(), covers=new Map();   // layer id → its player · video+start → the picture used on covers
const isVid=n=>!!(n&&n.getAttr&&n.getAttr('vid')&&n.getClassName()==='Image');
const vidOf=n=>n.getAttr('vid');
/* visible inside its page (a page that is not on screen is itself hidden) */
const shown=(n,top)=>{ for(let p=n;p&&p!==top;p=p.getParent()) if(!p.visible()) return false; return true; };
const all=top=>top?(top.find?top.find(isVid):[]):[];
const vids=f=>all(f).filter(n=>shown(n,f));
const lenOf=v=>Math.max(.05,(v.out||v.dur)-(v.in||0));
const hasVideo=f=>vids(f).length>0;
const pageLength=f=>Math.min(V().LIMITS.dur,Math.max(1,...vids(f).map(n=>lenOf(vidOf(n)))));

/* ---------- drawing ---------- */
const good=e=>{ const v=e&&e.pl&&e.pl.el; return v&&v.readyState>=2&&!v.seeking&&v.videoWidth?v:null; };
const coverKey=v=>v.id+'@'+(+v.in||0).toFixed(2);
function source(n){ if(n._vsrc) return n._vsrc; const e=P.get(n.id()), v=vidOf(n); if(BD.rendering&&covers.has(coverKey(v))) return covers.get(coverKey(v));
  const el=e&&e.id===v.id?good(e):null; if(el) return {el,w:el.videoWidth,h:el.videoHeight}; if(e&&e.id===v.id&&e.still) return e.still; const im=BD.IMGS.get(n.getAttr('imgId')); return im&&im.el?{el:im.el,w:im.el.width,h:im.el.height}:null; }
function scene(ctx,n){ const im=BD.IMGS.get(n.getAttr('imgId')), s=im&&source(n); if(!s||!s.w) return; const q=n.crop(), c=ctx._context, w=n.width(), h=n.height(), kx=s.w/im.w, ky=s.h/im.h;
  c.save(); StudioShapes.clip(c,n.getAttr('mask'),n.cornerRadius(),w,h); c.imageSmoothingEnabled=true; c.imageSmoothingQuality='high';
  try{ c.drawImage(s.el,(q.x||0)*kx,(q.y||0)*ky,(q.width||im.w)*kx,(q.height||im.h)*ky,0,0,w,h); }catch(_){} c.restore(); }
function prep(n){ n.sceneFunc(scene); n.hitFunc(Konva.Image.prototype._hitFunc); }

/* ---------- players: only for the page you're on ---------- */
let playing=true, sound=false, raf=0, rested=false;
const calm=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
/* a new video frame redraws the page's picture only (not the touch map), once per screen frame however many videos play */
const dirty=()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; if(!document.hidden) BD.main.drawScene(); }); };
const keep=e=>{ const v=good(e); if(!v) return; const k=Math.min(1,540/Math.min(v.videoWidth,v.videoHeight)), w=Math.round(v.videoWidth*k), h=Math.round(v.videoHeight*k), c=e.still&&e.still.own?e.still.el:document.createElement('canvas'); if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
  try{ c.getContext('2d').drawImage(v,0,0,w,h); e.still={el:c,w,h,own:true}; }catch(_){} };
function watch(e){ const v=e.pl.el; if(v.requestVideoFrameCallback){ if(e.cb) v.cancelVideoFrameCallback(e.cb); const f=()=>{ if(e.dead) return; if(e.live) dirty(); e.cb=v.requestVideoFrameCallback(f); }; e.cb=v.requestVideoFrameCallback(f); }
  else { let t=-1; const f=()=>{ if(e.dead) return; if(e.live&&v.currentTime!==t){ t=v.currentTime; dirty(); } setTimeout(()=>requestAnimationFrame(f),e.live&&!v.paused?0:120); }; f(); } }
const live=()=>[...P.values()].filter(e=>e.live&&e.pl);
/* a video that doesn't loop waits on its last frame until the longest one starts again */
function ended(e){ const l=live(), top=l.reduce((a,b)=>lenOf(b.vid)>lenOf(a.vid)?b:a,e); if(top===e||!top.pl.playing) l.forEach(x=>x.pl.play()); else e.waits=true; }
async function make(e){ if(e.pl||e.making) return; e.making=true; try{ const pl=await V().player(e.vid); if(e.dead){ pl.destroy(); return; } e.pl=pl; pl.set(e.vid); pl.sound(sound); pl.onend=()=>ended(e); const v=pl.el; keep(e);
      v.addEventListener('seeked',()=>{ keep(e); if(e.live) dirty(); if(Math.abs(v.currentTime-(e.vid.in||0))<.25) live().forEach(x=>{ if(x.waits&&x!==e){ x.waits=false; x.pl.play(); } }); });
      v.addEventListener('loadeddata',()=>watch(e)); watch(e); if(e.live) run(e); dirty(); }
  catch(err){ e.bad=true; console.warn('video layer',err); } finally{ e.making=false; paint(); } }
const canPlay=()=>playing&&!document.hidden&&!rested;
async function run(e){ if(!e.pl) return; if(canPlay()&&!e.held){ await e.pl.play(); if(e.pl.playing&&e.pl.el.paused&&!e.dead&&!e.held&&canPlay()&&e.live&&!e.pl.el.ended){ playing=false; e.pl.pause(); paint(); } }   // the phone said no (low power): the button shows Play, a tap may start it
  else e.pl.pause(); }
function drop(id){ const e=P.get(id); if(!e) return; e.dead=true; e.live=false; P.delete(id); if(e.pl) e.pl.destroy(); }
function sync(){ if(O.still||!on) return; const f=BD.activeFrame(), now=new Set(), start=[];
  vids(f).forEach(n=>{ const v=vidOf(n), id=n.id(); now.add(id); let e=P.get(id); if(e&&e.id!==v.id){ drop(id); e=null; }
    if(!e){ e={id:v.id,vid:v,used:0}; const twin=[...P.values()].find(x=>x.id===v.id&&x.still); if(twin) e.still={...twin.still,own:false}; P.set(id,e); }
    if(JSON.stringify(e.vid)!==JSON.stringify(v)){ e.vid={...v}; if(e.pl&&!e.held) e.pl.set(e.vid); } e.used=Date.now(); if(!e.live){ e.live=true; start.push(e); } });
  P.forEach((e,id)=>{ if(!now.has(id)&&e.live){ e.live=false; e.waits=false; if(e.pl) e.pl.pause(); } });
  start.forEach(e=>e.pl?run(e):make(e));
  /* the ones not on this page wait for undo or a page change; a phone can only keep a few open */
  [...P].filter(([,e])=>!e.live).sort((a,b)=>b[1].used-a[1].used).slice(4).forEach(([id])=>drop(id)); paint(); }
let syncT=0; const later=()=>{ if(!syncT) syncT=setTimeout(()=>{ syncT=0; sync(); },0); };
function setPlaying(v){ playing=!!v; rested=false; live().forEach(e=>{ e.waits=false; run(e); }); paint(); }
function setSound(v){ sound=!!v; live().forEach(e=>{ e.pl.sound(sound); if(sound&&canPlay()) e.pl.play(); }); paint(); }
/* the phone's decoder is for the export while one is being made */
function rest(v){ rested=!!v; live().forEach(run); paint(); }

/* one small play + sound button, only on a page with a video */
const svg=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={play:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8c0 .8.9 1.3 1.6.8l9.6-6.4c.6-.4.6-1.2 0-1.6L9.6 4.8C8.9 4.3 8 4.8 8 5.6z"/></svg>',pause:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
  on:svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.4 6a8.5 8.5 0 0 1 0 12"/>'),off:svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>')};
let ctl=null;
function paint(){ if(O.still||!O.host) return; const l=on?vids(BD.activeFrame()):[]; if(!l.length){ if(ctl) ctl.hidden=true; return; }
  if(!ctl){ ctl=document.createElement('div'); ctl.className='vl-ctl'; ctl.innerHTML='<button type="button" data-p></button><button type="button" data-s></button>'; O.host.appendChild(ctl);
    ctl.querySelector('[data-p]').onclick=()=>setPlaying(!(playing&&!rested)); ctl.querySelector('[data-s]').onclick=()=>setSound(!sound); }
  const go=playing&&!rested, heard=l.some(n=>vidOf(n).audio), a=ctl.querySelector('[data-p]'), b=ctl.querySelector('[data-s]'), put=(x,ic,t)=>{ if(x.dataset.t!==t){ x.dataset.t=t; x.innerHTML=ic; x.setAttribute('aria-label',t); x.title=t; } };
  ctl.hidden=false; put(a,go?IC.pause:IC.play,go?'Pause the video':'Play the video'); put(b,sound?IC.on:IC.off,sound?'Turn the sound off':'Hear the sound'); b.hidden=!heard; }

/* ---------- pictures of a video ---------- */
async function wantCloud(id){ if(await V().here(id)) return; try{ const C=await L.cloud(); if(C&&C.videoGet&&(!C.signedInHere||C.signedInHere())) V().useCloud(C); }catch(_){} }
/* what BD.IMGS keeps for 'vid:<id>': the first good picture, and the size of the original (null = the video is nowhere to be found) */
async function picture(id){ await wantCloud(id); const m=await V().meta(id); if(!m) return null; try{ const el=await V().poster(id,.04,720); if(!el||el.width<10) return null; return {el,w:m.w,h:m.h,vid:true,meta:m}; }catch(_){ return null; } }
const bright=c=>{ const x=document.createElement('canvas'); x.width=x.height=12; const g=x.getContext('2d',{willReadFrequently:true}); g.drawImage(c,0,0,12,12); const d=g.getImageData(0,0,12,12).data; let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]+d[i+1]+d[i+2]; return s/(144*3); };
/* the picture on covers and thumbnails: the start of the clip, or a little later when it starts in the dark */
const covering=new Map();
function cover(v){ const k=coverKey(v); if(covers.has(k)) return Promise.resolve(); if(!covering.has(k)) covering.set(k,(async()=>{ let best=null; const n=lenOf(v); for(const t of [0,.4,1.2,n/2].filter(t=>t<n)){ const c=await V().poster(v.id,(v.in||0)+t+.02,1080), b=bright(c); if(!best||b>best.b) best={c,b}; if(b>22) break; }
    if(best&&best.c.width>9) covers.set(k,{el:best.c,w:best.c.width,h:best.c.height}); if(covers.size>12) covers.delete(covers.keys().next().value); })().finally(()=>covering.delete(k))); return covering.get(k); }
const ready=f=>Promise.all(all(f||BD&&BD.main).map(n=>cover(vidOf(n)).catch(()=>{})));

/* ---------- adding ---------- */
const clock=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0');
const askLong=dur=>new Promise(res=>{ let yes=false; const d=L.dialog(`<div class="dlg-body"><h3>This video is ${clock(dur)}. Use the first 60 seconds?</h3><p class="small">You can choose which part to show after that.</p><div class="dlg-actions"><button type="button" class="mini" data-n>Cancel</button><button type="button" class="btn" data-y>Use the first 60 seconds</button></div></div>`,'vl-long');
  d.querySelector('[data-n]').onclick=()=>d.close(); d.querySelector('[data-y]').onclick=()=>{ yes=true; d.close(); }; d.addEventListener('close',()=>res(yes)); });
/* a file → kept at full quality → a layer. o: {slot} fill that spot · {replace:node} change what a layer shows */
async function addFile(file,o){ const busy=O.busy||(()=>{}); busy('Getting your video ready…');
  try{ let m; try{ m=await V().add(file); }catch(e){ if(!e||e.code!=='long') throw e; busy(null); if(!await askLong(e.dur)) return null; busy('Getting your video ready…'); m=await V().add(file,{cut:true}); }
    if(m.loose&&O.toast) O.toast('This phone is almost out of room. Save this design before you leave.'); return await addId(m.id,o); }
  catch(e){ console.warn(e); if(O.toast) O.toast(e&&e.plain?e.message:'This video could not be opened here. Try another one.'); return null; } finally{ busy(null); } }
async function addId(id,o){ o=o||{}; const im=await BD.getImg('vid:'+id); if(!im) throw Object.assign(new Error('This video could not be opened here. Try another one.'),{plain:true}); const v=V().layer(im.meta), key='vid:'+id;
  if(o.slot&&o.slot.getStage()) return O.fillSlot(o.slot,key,v);
  if(o.replace&&o.replace.getStage()){ const n=o.replace; n.setAttrs({imgId:key,vid:v,cropZ:1,focX:.5,focY:.5,stk:undefined,stkShadow:undefined,fx:undefined}); if(n.getAttr('label')==='Photo') n.setAttr('label','Video'); n.image(im.el); BD.applyCrop(n); BD.applyFx(n); prep(n); BD.main.batchDraw(); BD.select([n]); BD.changed(); BD.emitDoc(); return n; }
  const f=o.frame||BD.activeFrame(), s=U.fsize(f), bare=!U.items(f).some(n=>!n.hasName('frame-bg')), ar=im.w/im.h, n=BD.make.image(key,100,100); n.setAttrs({vid:v,label:'Video'});
  if(bare&&s.w/ar>=s.h*.97){ n.setAttrs({x:0,y:0,width:s.w,height:s.h}); }   // the page's own shape (or taller): it fills the page
  else { const k=bare?s.w/im.w:Math.min(s.w*.8/im.w,s.h*.6/im.h), w=Math.round(im.w*k), h=Math.round(im.h*k); n.setAttrs({width:w,height:h,x:Math.round((s.w-w)/2),y:Math.round((s.h-h)/2)}); }
  f.add(n); BD.applyCrop(n); prep(n); BD.select([n]); BD.changed(); BD.emitDoc(); return n; }
/* every video id a saved document uses */
const used=doc=>[...BD.collectImgs({k:doc.nodes||[]},new Set())].filter(i=>String(i).startsWith('vid:')).map(i=>i.slice(4));

/* ---------- the panel's side of a layer (video-controls.js): the design shows the moment under your finger ---------- */
function handle(n){ const e=()=>P.get(n.id()); let want=null, busy=false;
  return {get el(){ const x=e(); return x&&x.pl?x.pl.el:null; },get playing(){ const x=e(); return !!(x&&x.pl&&x.pl.playing); },
    hold(){ const x=e(); if(x){ x.held=true; if(x.pl) x.pl.pause(); } },
    async seek(t){ want=t; if(busy) return; busy=true; try{ while(want!=null){ const x=e(), to=want; want=null; if(!x||!x.pl) break; await x.pl.seek(to); } } finally{ busy=false; } },
    free(){ const x=e(); if(x){ x.held=false; if(x.pl){ x.pl.set(vidOf(n)); run(x); } } },
    set(v,o){ n.setAttr('vid',{...v}); const x=e(); if(x){ x.vid={...v}; if(x.pl&&!x.held) x.pl.set(x.vid); if(x.pl&&!x.held&&canPlay()&&!x.pl.playing) x.pl.play(); } if(!(o&&o.live)) BD.changed(); },
    hear(){ if(!sound) setSound(true); }}; }

/* ---------- export ---------- */
/* everything needed to make this page's video, taken now: you can go on editing. o.W = another width (the small preview) */
async function planFrame(f,o){ o=o||{}; if(BD.hdReady) await BD.hdReady(); if(BD.settle) await BD.settle(); if(document.fonts&&document.fonts.ready) await document.fonts.ready;
  const s=U.fsize(f), k=o.W?o.W/s.w:Math.min(1,1080/s.w,1920/s.h), W=Math.round(s.w*k/2)*2, H=Math.round(s.h*k/2)*2, dur=pageLength(f), steps=[], sources=[];
  /* a copy of the page on a stage of its own: hiding things there never shows on screen */
  const box=document.createElement('div'), st=new Konva.Stage({container:box,width:1,height:1}), ly=new Konva.Layer({listening:false}); st.add(ly); const c=BD.rebuild(BD.toObj(f)); c.setAttrs({x:0,y:0,visible:true}); ly.add(c); c.find('Image').forEach(n=>{ if(!isVid(n)) BD.applyFx(n); });
  const was=BD.rendering; BD.rendering=true; let undo=null;
  try{ if(BD.sharpen) undo=BD.sharpen(c,k); const leaves=c.find(n=>n.getClassName()!=='Group').filter(n=>shown(n,c)); let runNow=[], seen=false;
    leaves.forEach(n=>n.visible(false));
    const flush=op=>{ if(!runNow.length) return; runNow.forEach(n=>n.visible(true)); if(op) runNow[0].globalCompositeOperation('source-over'); const bmp=c.toCanvas({x:0,y:0,width:s.w,height:s.h,pixelRatio:k}); runNow.forEach(n=>n.visible(false)); steps.push({bmp,op}); runNow=[]; };
    for(const n of leaves){ const op=n.globalCompositeOperation(), mix=op&&op!=='source-over'?op:null;
      if(isVid(n)){ flush(); seen=true; const v={...vidOf(n)}, im=BD.IMGS.get(n.getAttr('imgId')); if(!im) continue; const key='v'+sources.length, q=n.crop(); sources.push({key,vid:v});
        steps.push({key,op:mix,m:n.getAbsoluteTransform(c).getMatrix().slice(),a:n.getAbsoluteOpacity(),w:n.width(),h:n.height(),iw:im.w,ih:im.h,mask:n.getAttr('mask'),r:n.cornerRadius(),q:{x:q.x||0,y:q.y||0,w:q.width||im.w,h:q.height||im.h}}); }
      else if(mix&&seen){ flush(); runNow=[n]; flush(mix); }   // a layer that mixes with the video under it goes on by itself
      else runNow.push(n); }
    flush(); }
  finally{ if(undo) undo(); BD.rendering=was; st.destroy(); }
  const kx=W/s.w, ky=H/s.h;
  return {W,H,dur,sources,audio:sources.map(x=>({key:x.key,vid:x.vid})),
    draw(ctx,t,get){ for(const p of steps){ ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1; ctx.globalCompositeOperation=p.op||'source-over';
        if(p.bmp){ ctx.drawImage(p.bmp,0,0,W,H); continue; } const src=get(p.key); if(!src) continue; const [a,b,c2,d,e,g]=p.m, x=src.w/p.iw, y=src.h/p.ih;
        ctx.save(); ctx.setTransform(a*kx,b*ky,c2*kx,d*ky,e*kx,g*ky); ctx.globalAlpha=p.a; StudioShapes.clip(ctx,p.mask,p.r,p.w,p.h); src.draw(ctx,p.q.x*x,p.q.y*y,p.q.w*x,p.q.h*y,0,0,p.w,p.h); ctx.restore(); }
      ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over'; },
    free(){ steps.forEach(p=>{ if(p.bmp) p.bmp.width=p.bmp.height=0; }); steps.length=0; }}; }
/* one page as a job that can run later: {dur,W,H,run({onProgress,signal})} */
async function snapshot(f,o){ const p=await planFrame(f,o), {free,...opt}=p; return {dur:p.dur,W:p.W,H:p.H,free,run:x=>V().exportVideo({...opt,...(o&&o.preview?{preview:true}:{}),...(x||{})})}; }
/* the small finished clip that plays in Saved */
const playClip=async(f,x)=>{ const j=await snapshot(f,{W:Math.min(540,U.fsize(f).w),preview:true}); try{ const r=await j.run(x); return {blob:r.blob,dur:r.dur,w:r.W,h:r.H}; } finally{ j.free(); } };

function init(b,o){ if(BD) return api; BD=b; U=b.util; O=o||{}; on=true; if(calm()) playing=false; if(O.still) return api;
  ['doc','page','history','changed'].forEach(n=>BD.on(n,later)); document.addEventListener('visibilitychange',()=>{ live().forEach(run); }); addEventListener('pagehide',()=>live().forEach(e=>e.pl.pause()));
  V().on('proxy',id=>P.forEach(e=>{ if(e.id===id) keep(e); })); later(); return api; }
const api={init,prep,isVid,vids,hasVideo,pageLength,picture,ready,addFile,addId,used,handle,planFrame,snapshot,playClip,sync,rest,setPlaying,playPage:setPlaying,setSound,clock,get playing(){ return playing&&!rested; },get sound(){ return sound; },_players:P};
window.StudioVideoLayers=api;
})();
