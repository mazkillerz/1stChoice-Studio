/* Reel export: a coded reel or a video project as an MP4, made by the ONE shared engine (assets/video-engine.js, studio-notes/video-engine.md).
   StudioReelExport.support() -> { mode:'webcodecs'|'ffmpeg'|'none', video, audio, mime }
   StudioReelExport.run({reel, texts, audio, onProgress(part, frame, frames, word), signal, sub, shutter, fps, preview, W, H}) -> { blob, mode, codec, audio, fps, ms, frames }
   This file only draws: motion blur from sub-frames for coded reels (never across a cut), one exact frame for camera clips. A project brings
   reel.sources() (its clips, read from the original files) and reel.soundFor(); `audio` = a ready mix instead (null = no sound).
   Its old encoder is in _archive/reel-export-old (2026-12-25)/. */
(function(){
'use strict';
const ROOT=(document.currentScript&&document.currentScript.src)?document.currentScript.src.replace(/assets\/reel-export\.js.*$/,''):'../';
const W0=1080,H0=1920,FPS0=30,SUB=4,SLOW=250;
const abortErr=()=>{ try{ return new DOMException('Export cancelled','AbortError'); }catch(e){ const x=new Error('Export cancelled'); x.name='AbortError'; return x; } };
let engP=null;
function engine(){ if(window.StudioVideo) return Promise.resolve(window.StudioVideo); if(window.Studio&&Studio.lazy) return Studio.lazy('video-engine',{global:'StudioVideo'});
  return engP||(engP=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=ROOT+'assets/video-engine.js'; s.onload=()=>ok(window.StudioVideo); s.onerror=()=>{ engP=null; s.remove(); no(new Error('Could not load the video tools. Check the connection.')); }; document.head.appendChild(s); })); }
let cached=null;
const support=()=>cached||(cached=engine().then(E=>E.support()).then(s=>({mode:s.encode,video:s.codec||null,audio:s.encode==='none'?null:'aac',mime:'video/mp4'})).catch(e=>{ cached=null; throw e; }));

const mkCanvas=(w,h)=>{ if(window.OffscreenCanvas) return new OffscreenCanvas(w,h); const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };

// the times drawn for one output frame: sub-frames over the shutter, never blurred across a cut
function frameTimes(i,fps,T,cuts,sub,shutter){
  const t0=i/fps, out=[];
  for(let j=0;j<sub;j++){
    let t=sub===1?t0:Math.min(T-1e-3,Math.max(0,t0+(j-(sub-1)/2)*shutter/(fps*sub)));
    for(const c of cuts||[]) if((t<c)!==(t0<c)) t=t0>=c?c:c-1e-4;
    out.push(t);
  }
  return out;
}

async function run(o){
  if(!o.reel&&o.draw) o=Object.assign({},o,{reel:o});   // a project can be passed as the whole option object
  const R=o.reel, T=R.duration, W=o.W||R.W||W0, H=o.H||R.H||H0, sig=o.signal, tell=o.onProgress||(()=>{}); if(sig&&sig.aborted) throw abortErr();
  const E=await engine(); if((await support()).mode==='none') throw new Error('This browser cannot make videos.');
  const src=R.sources?await R.sources():{list:[],fps:R.fps||FPS0}, fps=E.rate(Math.min(o.preview?30:60,o.fps||src.fps||FPS0)), frames=Math.max(1,Math.round(T*fps));
  const snd=o.audio?{pcm:o.audio}:o.audio===undefined&&R.soundFor?R.soundFor(src.list,o.preview):{};
  if(sig&&sig.aborted) throw abortErr();
  let sub=o.sub||(o.preview?1:SUB), timed=!!o.sub, cv=null, cx=null, n=0; const shutter=o.shutter==null?0.5:o.shutter, auto=!o.sub;
  const part=R.part||(()=>0), moves=R.moves||(()=>true);
  const draw=(ctx,t,get)=>{ const i=n++;
    const one=c=>tt=>{ c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.globalCompositeOperation='source-over'; c.clearRect(0,0,W,H); R.draw(c,tt,{texts:o.texts,get}); };
    if(sub===1||!moves(t)) return one(ctx)(t);
    if(!cv){ cv=mkCanvas(W,H); cx=cv.getContext('2d'); }
    const p0=part(t), ts=frameTimes(i,fps,T,R.cuts,sub,shutter).map(x=>part(x)===p0?x:t), a=performance.now();
    ts.forEach((tt,j)=>{ one(cx)(tt); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=j===0?1:1/(j+1); ctx.globalCompositeOperation=j===0?'copy':'source-over'; ctx.drawImage(cv,0,0); });
    ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
    if(auto&&i>1&&!timed){ timed=true; if((performance.now()-a)/ts.length>SLOW) sub=2; }   // a slow phone draws 2 sub-frames (still smooth)
  };
  try{
    const r=await E.exportVideo({W,H,dur:T,max:T+1,fps,preview:o.preview,sources:src.list,audio:snd.audio||[],pcm:snd.pcm||null,draw,signal:sig,onProgress:(p,w)=>{ if(w==='ready') n=0; tell(p,Math.max(0,Math.min(n,frames)-1),frames,w); }});
    return Object.assign({},r,{mode:r.how});
  } finally{ if(cv) try{ cv.width=0; cv.height=0; }catch(_){} }
}
window.StudioReelExport={support,run,frameTimes};
})();
