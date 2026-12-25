/* Studio video engine (brand-agnostic): the ONE place that keeps, plays, reads and exports video. Contract: studio-notes/video-engine.md.
   Quality rule: the original file is kept as it is and every export reads from it, encoded once. The small copy (proxy) is only for the screen.
     Reading   Mediabunny (assets/vendor/video/mediabunny.js, MPL-2.0) + WebCodecs: exact frames, no seeking. A <video> element only when the browser can't decode that way.
     Writing   H.264 High + AAC in MP4. AAC by Mediabunny's own small encoder where the browser has none (iPhone before iOS 26, Linux).
               ffmpeg.wasm (assets/vendor/video/ffmpeg, GPL, 34 MB, loaded only then) where the browser has no H.264 encoder at all. */
(function(){
'use strict';
const ROOT=(document.currentScript&&document.currentScript.src)?document.currentScript.src.replace(/assets\/video-engine\.js.*$/,''):'../';
const LIMITS={dur:60,slack:1.5,short:1080,max:1920}, SR=48000, ABITR=192e3, PROXY=540;
const VBITR=(fps,dur)=>dur>30?(fps>31?30e6:20e6):(fps>31?36e6:28e6);   // a long one stays under what a phone can share in one go (~200 MB)
const L=()=>Studio.lab, idb=()=>L().idb;
const K={o:id=>'studio:vid:'+id,p:id=>'studio:vidp:'+id,m:id=>'studio:vidm:'+id,c:id=>'studio:vidc:'+id};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), even=v=>Math.max(2,Math.round(v/2)*2);
const err=(code,msg,cause)=>{ const e=new Error(msg); e.code=code; e.plain=true; if(cause) e.cause=cause; return e; };
const abortErr=()=>{ try{ return new DOMException('Cancelled','AbortError'); }catch(_){ const e=new Error('Cancelled'); e.name='AbortError'; return e; } };
const mc=new MessageChannel(), waiters=[]; mc.port1.onmessage=()=>{ const f=waiters.shift(); if(f) f(); };
const tick=()=>new Promise(r=>{ waiters.push(r); mc.port2.postMessage(0); });
const once=(el,ev,ms)=>new Promise(res=>{ let to; const f=()=>{ clearTimeout(to); el.removeEventListener(ev,f); res(true); }; el.addEventListener(ev,f); to=setTimeout(()=>{ el.removeEventListener(ev,f); res(false); },ms); });
const mkCanvas=(w,h)=>{ if(window.OffscreenCanvas) return new OffscreenCanvas(w,h); const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
const freeCanvas=c=>{ if(c) try{ c.width=0; c.height=0; }catch(_){} };

/* ---------- libraries, loaded on first use ---------- */
const libs={};
const script=src=>libs[src]||(libs[src]=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=ROOT+src; s.onload=ok; s.onerror=()=>{ delete libs[src]; s.remove(); no(err('load','Could not load the video tools. Check the connection.')); }; document.head.appendChild(s); }));
async function MB(){ if(!window.Mediabunny) await script('assets/vendor/video/mediabunny.js'); return window.Mediabunny; }
let aacKind=null;
async function aac(){ if(aacKind) return aacKind; const M=await MB(); let ok=false; try{ ok=await M.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:SR,bitrate:ABITR}); }catch(_){}
  if(!ok){ await script('assets/vendor/video/mediabunny-aac-encoder.js'); window.MediabunnyAacEncoder.registerAacEncoder(); } return aacKind=ok?'native':'wasm'; }

/* the H.264 settings this device can really use for a size and speed: High first, then Main and Baseline; hardware first */
const encCache=new Map();
function h264(w,h,fps,bitrate){ const key=[w,h,fps,bitrate].join(); if(!encCache.has(key)) encCache.set(key,(async()=>{
  if(!window.VideoEncoder||!window.VideoFrame||StudioVideo.forceFfmpeg) return null; const mbs=Math.ceil(w/16)*Math.ceil(h/16)*fps, lv=mbs>245760||bitrate>25e6?'2a':mbs>108000||bitrate>17.5e6?'28':'1f';
  for(const hardwareAcceleration of ['no-preference','prefer-software']) for(const p of ['6400','4d00','42e0']){ const codec='avc1.'+p+lv;
    try{ const r=await VideoEncoder.isConfigSupported({codec,width:w,height:h,bitrate,framerate:fps,hardwareAcceleration,latencyMode:'quality',avc:{format:'avc'}}); if(r&&r.supported) return {codec,hardwareAcceleration}; }catch(_){} }
  return null; })()); return encCache.get(key); }
async function support(){ const e=await h264(1080,1920,30,VBITR(30,60)); return {encode:e?'webcodecs':window.WebAssembly&&window.Worker?'ffmpeg':'none',codec:e&&e.codec,aac:aacKind}; }

/* ---------- reading a file ---------- */
const VIDEO_EXT=/\.(mp4|mov|m4v|webm|3gp|mkv)$/i;
const isVideo=f=>!!f&&(/^video\//.test(f.type||'')||(!f.type&&VIDEO_EXT.test(f.name||'')));
const openInput=async blob=>{ const M=await MB(); return new M.Input({source:new M.BlobSource(blob),formats:M.ALL_FORMATS}); };
const val=async(t,p,g)=>{ try{ return g&&typeof t[g]==='function'?await t[g]():t[p]; }catch(_){ return null; } };
/* the speeds a camera means: 30.00 stays 30, 29.97 stays 29.97, an uneven phone clip (28.6) takes the next full one */
const RATES=[[24000,1001],[24,1],[25,1],[30000,1001],[30,1],[50,1],[60000,1001],[60,1]];
function rate(v){ if(!(v>0)) return 30; for(const [n,d] of RATES) if(Math.abs(v-n/d)/(n/d)<.0006) return n/d; if(v<20) return 30; if(v>60) return 60;
  const r=[24,25,30,50,60].find(x=>x>=v*.98); return r||60; }
const ratio=f=>{ const r=RATES.find(([n,d])=>Math.abs(f-n/d)<1e-6); return r||[Math.round(f*1000),1000]; };

async function probe(blob){
  const out={dur:0,w:0,h:0,fps:30,codec:null,audio:false,acodec:null,decode:false,hdr:false,start:0};
  let input=null; try{ input=await openInput(blob); const v=await input.getPrimaryVideoTrack(); if(!v) throw err('novideo','There is no picture in this video.');
    out.w=await val(v,'displayWidth','getDisplayWidth'); out.h=await val(v,'displayHeight','getDisplayHeight'); out.codec=await val(v,'codec','getCodec');
    const st=await v.computePacketStats(); out.raw=st.averagePacketRate; out.fps=rate(st.averagePacketRate); out.start=Math.max(0,await v.getFirstTimestamp()); out.dur=await v.computeDuration();
    try{ out.hdr=await v.hasHighDynamicRange(); }catch(_){} try{ out.decode=!!window.VideoDecoder&&await v.canDecode(); }catch(_){}
    const a=await input.getPrimaryAudioTrack(); if(a){ out.audio=true; out.acodec=await val(a,'codec','getCodec'); }
  }catch(e){ if(e&&e.plain) throw e; out.failed=String(e&&e.message||e); }
  if(!out.w||!out.dur){ const v=await videoEl(URL.createObjectURL(blob)); try{ if(!v.videoWidth) throw err('open','This video cannot be opened here. Try another one.'); out.w=v.videoWidth; out.h=v.videoHeight; out.dur=isFinite(v.duration)?v.duration:0; out.audio=true; } finally{ URL.revokeObjectURL(v.src); v.removeAttribute('src'); } }
  return out;
}
async function videoEl(url){ const v=document.createElement('video'); v.muted=true; v.playsInline=true; v.preload='auto'; v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline',''); v.src=url; if(v.readyState<2) await Promise.race([once(v,'loadeddata',10000),once(v,'error',10000)]); return v; }

/* ---------- keeping files on this device ---------- */
const metas=new Map(), origs=new Map(), proxies=new Map(), making=new Map(), urls=new Map(); let cloud=null;
const slow=b=>15000+b.size/2000;   // a big file takes a slow phone a while: 2 MB a second is still fine
/* no room left: this phone's copies of videos the team keeps byte for byte make room (they come back when needed; the team's stay) */
async function makeRoom(but){ const C=await C0(); if(!C||!C.videoGet) return 0; const keys=await idb().tx('readonly',s=>s.getAllKeys())||[]; let n=0; for(const k of keys){ if(!String(k).startsWith('studio:vid:')) continue; const id=String(k).slice(11); if(id===but) continue;
    try{ const b=await idb().get(k), row=b&&await C.videoGet(id); if(row&&!row.reduced&&!row.archived_at&&+row.bytes===b.size){ await idb().del(k); n+=b.size; } }catch(_){ return n; } } return n; }
async function putBig(k,b,id){ let r=await idb().put(k,b,slow(b)); if(r==null&&idb().full()&&await makeRoom(id)) r=await idb().put(k,b,slow(b)); return r; }
const C0=async()=>cloud||(cloud=await L().cloud().catch(()=>null));   // the team's storage, on first need
async function fingerprint(b){ const n=262144, parts=[b.slice(0,n),b.slice(Math.max(0,(b.size>>1)-n/2),(b.size>>1)+n/2),b.slice(Math.max(0,b.size-n))]; const bufs=await Promise.all(parts.map(p=>p.arrayBuffer()));
  const all=new Uint8Array(bufs.reduce((s,x)=>s+x.byteLength,0)+8); let o=0; for(const x of bufs){ all.set(new Uint8Array(x),o); o+=x.byteLength; } new DataView(all.buffer).setFloat64(o,b.size);
  const d=new Uint8Array(await crypto.subtle.digest('SHA-256',all)); return 'v'+[...d.slice(0,12)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
/* the first 60 seconds of a longer file, copied as they are (no re-encode) */
async function cutStart(blob,secs){ const M=await MB(), input=await openInput(blob), file=pieces(M), mov=/quicktime/.test(blob.type), out=new M.Output({format:mov?new M.MovOutputFormat({fastStart:false}):new M.Mp4OutputFormat({fastStart:false}),target:file.target});
  const v=await input.getPrimaryVideoTrack(), a=await input.getPrimaryAudioTrack(), sink=new M.EncodedPacketSink(v);
  /* a clip trimmed on the phone keeps hidden frames before 0, its key frame among them: everything moves by that much and the clip starts after them (lead) */
  let lead=0, n=0; for await(const p of sink.packets()){ lead=Math.max(lead,-p.timestamp); if(++n>300||p.timestamp>.5) break; }
  const vs=new M.EncodedVideoPacketSource(await val(v,'codec','getCodec')); out.addVideoTrack(vs,{rotation:await val(v,'rotation','getRotation')||0});
  let as=null; if(a){ as=new M.EncodedAudioPacketSource(await val(a,'codec','getCodec')); out.addAudioTrack(as); }
  await out.start();
  const copy=async(t,src)=>{ const cfg={decoderConfig:await t.getDecoderConfig()}; let first=true; for await(const p of new M.EncodedPacketSink(t).packets()){ if(p.timestamp>=secs) break; const ts=p.timestamp+lead; if(ts<-1e-6) continue; await src.add(lead?p.clone({timestamp:Math.max(0,ts)}):p,first?cfg:undefined); first=false; } src.close(); };
  await Promise.all([copy(v,vs),as?copy(a,as):0]); await out.finalize(); return {blob:new Blob([file.blob()],{type:mov?'video/quicktime':'video/mp4'}),lead}; }

async function add(file,o){ o=o||{}; const tell=p=>{ if(o.onProgress) try{ o.onProgress(p); }catch(_){} };
  if(!isVideo(file)) throw err('type','That is not a video.'); const name=(file.name||'Video').replace(/\.[^.]+$/,'').slice(0,60); let blob=file, info=await probe(blob), lead=0; tell(.3);
  if(info.dur>LIMITS.dur+LIMITS.slack){ if(!o.cut){ const e=err('long','Videos can be up to '+LIMITS.dur+' seconds.'); e.dur=info.dur; throw e; } const c=await cutStart(blob,LIMITS.dur); blob=c.blob; lead=c.lead; info=await probe(blob); }
  const id=await fingerprint(blob); tell(.6);
  const meta={id,name,w:info.w,h:info.h,dur:+info.dur.toFixed(3),fps:info.fps,audio:info.audio,bytes:blob.size,codec:info.codec,hdr:info.hdr||undefined,lead:lead||undefined,type:blob.type||'video/mp4',at:Date.now()};
  origs.set(id,blob); metas.set(id,meta); const put=await putBig(K.o(id),blob,id); await idb().put(K.m(id),meta);
  if(put==null) meta.loose=true;   // no room on the phone: it lives as long as the page
  try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{}); }catch(_){}
  tell(1); makeProxy(id).catch(()=>{}); return meta; }
async function meta(id){ if(metas.has(id)) return metas.get(id); let m=await idb().get(K.m(id)); if(!m&&await C0()){ try{ const r=await cloud.videoGet(id); if(r) m={id,name:r.name||'Video',w:r.w,h:r.h,dur:r.dur,fps:r.fps,audio:r.audio,bytes:+r.bytes||0,type:r.part_type||'video/mp4',far:true}; }catch(_){} } if(m) metas.set(id,m); return m||null; }
const layer=m=>({id:m.id,name:m.name,w:m.w,h:m.h,dur:m.dur,fps:m.fps,audio:!!m.audio,in:m.lead||0,out:Math.min(m.dur,(m.lead||0)+LIMITS.dur),loop:true,mute:false,vol:1});
/* a picked file can go away and a stored one can come back unreadable (iPhone): both ends are read before it is trusted, else the next copy is used */
const reads=async b=>{ if(!b||!b.size) return false; try{ const n=Math.min(64,b.size), [x,y]=await Promise.all([b.slice(0,n).arrayBuffer(),b.slice(b.size-n).arrayBuffer()]); return x.byteLength===n&&y.byteLength===n; }catch(_){ return false; } };
async function hereBlob(id){ if(origs.has(id)){ if(await reads(origs.get(id))) return origs.get(id); origs.delete(id); } const b=await idb().get(K.o(id)); if(await reads(b)){ origs.set(id,b); return b; } return null; }
async function originalBlob(id,o){ const b=await hereBlob(id); if(b) return b; if(!await C0()) throw err('gone','This video is not on this phone. Sign in to get it from the team.');
  const c=await cloud.videoOriginal(id,o||{}); if(!c) throw err('gone','This video could not be found.'); origs.set(id,c); idb().put(K.o(id),c,slow(c)).catch(()=>{}); return c; }

/* convert a whole file to another size in one go (proxy, 1080 copy of a 4K file) */
async function convert(blob,o){ const M=await MB(); await aac(); const input=await openInput(blob), file=pieces(M), out=new M.Output({format:new M.Mp4OutputFormat({fastStart:false}),target:file.target});
  const cfg=await h264(o.w,o.h,o.fps,o.bitrate); if(!cfg) throw err('encode','no encoder');
  const conv=await M.Conversion.init({input,output:out,video:{width:o.w,height:o.h,fit:'fill',codec:'avc',bitrate:o.bitrate,keyFrameInterval:o.key||2,forceTranscode:true,hardwareAcceleration:cfg.hardwareAcceleration,...(o.cap?{frameRate:o.cap}:{}),allowRotationMetadata:false},audio:o.audio||{},showWarnings:false});
  if(!conv.isValid) throw err('encode','cannot convert'); if(o.onProgress) conv.onProgress=o.onProgress; if(o.signal) o.signal.addEventListener('abort',()=>conv.cancel().catch(()=>{}),{once:true});
  await conv.execute(); if(o.signal&&o.signal.aborted) throw abortErr(); return file.blob(); }
const fitShort=(m,s)=>{ const k=Math.min(1,s/Math.min(m.w,m.h)); return {w:even(m.w*k),h:even(m.h*k)}; };
/* the screen copy: a small H.264 with a key frame every half second, so scrubbing is quick. A light H.264 file is its own proxy. */
function makeProxy(id){ if(!making.has(id)) making.set(id,(async()=>{ const have=proxies.get(id)||await idb().get(K.p(id)); if(have&&have.size){ proxies.set(id,have); return have; }
  const m=await meta(id), b=await hereBlob(id); if(!m||!b) return null; if(m.codec==='avc'&&Math.min(m.w,m.h)<=720&&b.size*8/m.dur<5e6) return b;
  await proxyTurn; let done; proxyTurn=new Promise(r=>{ done=r; }); try{ const s=fitShort(m,PROXY), p=await convert(b,{...s,fps:Math.min(30,m.fps),cap:m.fps>31?30:0,bitrate:2.2e6,key:.5,audio:{codec:'aac',bitrate:128e3}}); proxies.set(id,p); await idb().put(K.p(id),p); ev('proxy',id); return p; } finally{ done(); }
  })().catch(e=>{ making.delete(id); throw e; })); return making.get(id); }
let proxyTurn=Promise.resolve();
async function proxyBlob(id){ if(await hereBlob(id)){ try{ const p=await makeProxy(id); if(p) return p; }catch(_){} return hereBlob(id); } const p=proxies.get(id)||await idb().get(K.p(id)); if(p&&p.size){ proxies.set(id,p); return p; }
  if(!await C0()) return null; const c=await cloud.videoProxy(id).catch(()=>null)||await originalBlob(id); if(c){ proxies.set(id,c); idb().put(K.p(id),c).catch(()=>{}); } return c; }
/* what goes to the team: the file itself, byte for byte. Only one bigger than 1080 on its short side is copied down once, near lossless. */
async function cloudBlob(id,o){ o=o||{}; const m=await meta(id), b=await originalBlob(id,o); if(!m||Math.min(m.w,m.h)<=LIMITS.short+8) return {blob:b,reduced:false}; const kept=await idb().get(K.c(id)); if(kept&&kept.size) return {blob:kept,reduced:true,...fitShort(m,LIMITS.short)};
  const s=fitShort(m,LIMITS.short), c=await convert(b,{...s,fps:m.fps,bitrate:m.fps>31?28e6:20e6,signal:o.signal,onProgress:o.onProgress}); await idb().put(K.c(id),c); return {blob:c,reduced:true,...s}; }
/* send a design's videos to the team (each once) */
async function toTeam(ids,o){ o=o||{}; const C=o.C||await C0(), B=o.brand; let i=0; const list=[...new Set(ids)]; for(const id of list){ const n=i++, tell=(p,s)=>{ if(o.onProgress) o.onProgress({step:s||'video',i:n+1,n:list.length,pct:p}); }; tell(0);
    const row=await C.videoGet(id).catch(e=>{ if(e&&e.offline) throw e; return null; }); if(row&&!row.archived_at){ if(o.library&&!row.library) await C.videoLibrary(id,true,o.library===true?{}:o.library); continue; }
    if(!await hereBlob(id)){ console.warn('video not here and not in the team',id); continue; }   // one lost clip never stops the save of everything else
    const m=await meta(id), c=await cloudBlob(id,{signal:o.signal,onProgress:p=>tell(p*.4,'ready')}), proxy=await proxyBlob(id), pc=await poster(id,.1,480), pj=await L().canvasBlob(pc,'image/jpeg',.82); freeCanvas(pc);
    await C.videoSave({id,brand:B,meta:{...m,...(c.reduced?{w:c.w,h:c.h}:{}),reduced:c.reduced,type:c.blob.type||m.type},blob:c.blob,proxy:proxy===c.blob?null:proxy,poster:pj,library:o.library||false,author:o.author,signal:o.signal,onProgress:p=>tell(typeof p==='number'?p:p&&p.pct||0)}); } }

/* ---------- on screen ---------- */
async function screenUrl(id){ const p=proxies.get(id)||await idb().get(K.p(id)); if(p&&p.size) proxies.set(id,p); const b=(p&&p.size?p:null)||await hereBlob(id)||await proxyBlob(id); if(!b) throw err('gone','This video could not be found.'); const have=urls.get(id); if(have&&have.b===b) return have.u; const u=URL.createObjectURL(b); urls.set(id,{b,u}); return u; }
const seekEl=async(v,t)=>{ const D=isFinite(v.duration)?v.duration:t+1, to=clamp(t,0,Math.max(0,D-.02)); if(Math.abs(v.currentTime-to)<.0005&&v.readyState>=2&&!v.seeking) return; const w=once(v,'seeked',3000); v.currentTime=to; await w; };
function shot(v,short){ const k=short?Math.min(1,short/Math.min(v.videoWidth||1,v.videoHeight||1)):1, c=document.createElement('canvas'); c.width=Math.max(1,Math.round((v.videoWidth||9)*k)); c.height=Math.max(1,Math.round((v.videoHeight||16)*k)); const x=c.getContext('2d'); x.imageSmoothingQuality='high'; try{ x.drawImage(v,0,0,c.width,c.height); }catch(_){} return c; }
async function poster(id,t,short){ const v=await videoEl(await screenUrl(id)); await seekEl(v,t||0); const c=shot(v,short); v.removeAttribute('src'); v.load(); return c; }
const thumbC=new Map();
/* each(i,canvas): as soon as one is there (a big file takes a few seconds) */
function thumbs(id,n,h,each){ const k=[id,n,h].join(); if(!thumbC.has(k)) thumbC.set(k,(async()=>{ const v=await videoEl(await screenUrl(id)), out=[], D=v.duration||1, s=h*Math.min(1,(v.videoWidth||9)/(v.videoHeight||16)); for(let i=0;i<n;i++){ await seekEl(v,(i+.5)/n*D); out.push(shot(v,s)); if(each) each(i,out[i]); } v.removeAttribute('src'); v.load(); return out; })().catch(e=>{ thumbC.delete(k); throw e; })); return thumbC.get(k); }
/* one playing video of a design: loops between in and out, holds the last frame when loop is off. Silent until sound(true) (a phone only lets a tap start sound). */
async function player(vid){ let s={...vid}, want=false, snd=false, dead=false, raf=0; const v=await videoEl(await screenUrl(vid.id)); if(!v.videoWidth) throw err('open','This video cannot be played here.'); v.width=v.videoWidth; v.height=v.videoHeight;
  const vol=()=>{ v.muted=!snd||!!s.mute||!s.audio||s.vol===0; try{ v.volume=clamp(s.vol==null?1:s.vol,0,1); }catch(_){} };
  const loop=()=>{ if(dead||!want) return; const end=Math.min(s.out,(v.duration||s.out)-.03); if(v.currentTime>=end||v.ended){ if(s.loop){ v.currentTime=s.in; if(v.paused) v.play().catch(()=>{}); } else { v.pause(); want=false; if(P.onend) P.onend(); return; } } else if(v.currentTime<s.in-.1) v.currentTime=s.in; raf=setTimeout(loop,30); };
  const P={el:v,get vid(){ return s; },get playing(){ return want; },
    async play(){ if(dead) return; want=true; vol(); if(v.currentTime<s.in||v.currentTime>=s.out-.05) v.currentTime=s.in; clearTimeout(raf); try{ await v.play(); }catch(_){ if(!v.muted){ v.muted=true; try{ await v.play(); }catch(e){} } } loop(); },
    pause(){ want=false; clearTimeout(raf); v.pause(); }, set(n){ s={...s,...n}; vol(); if(v.currentTime<s.in||v.currentTime>s.out) v.currentTime=s.in; }, async seek(t){ await seekEl(v,t); }, sound(on){ snd=!!on; vol(); },
    async refresh(){ if(dead) return; const u=await screenUrl(s.id); if(u===v.src) return; const t=v.currentTime, was=want; v.src=u; await once(v,'loadeddata',8000); v.width=v.videoWidth; v.height=v.videoHeight; v.currentTime=t; if(was) P.play(); },
    destroy(){ dead=true; want=false; clearTimeout(raf); v.pause(); v.removeAttribute('src'); try{ v.load(); }catch(_){} off(); }};
  const off=on('proxy',id=>{ if(id===s.id) setTimeout(()=>P.refresh().catch(()=>{}),200); });
  v.currentTime=s.in; await once(v,'seeked',1500); vol(); return P; }
const bus=new Map(); const ev=(n,d)=>(bus.get(n)||[]).slice().forEach(f=>{ try{ f(d); }catch(_){} }); function on(n,f){ if(!bus.has(n)) bus.set(n,[]); bus.get(n).push(f); return ()=>bus.set(n,bus.get(n).filter(x=>x!==f)); }

/* ---------- export: exact frames of the original, in order ---------- */
/* draws part of a frame into the page. More than twice too big: halved first, so a 4K clip stays clean and never shimmers. */
function painter(w,h,put){ let half=null, hx=null, hk=''; return {w,h,free(){ freeCanvas(half); half=null; },fresh(){ hk=''; },
  draw(ctx,sx,sy,sw,sh,dx,dy,dw,dh){ const m=ctx.getTransform(), px=Math.max(1,Math.abs(dw)*Math.hypot(m.a,m.b)), py=Math.max(1,Math.abs(dh)*Math.hypot(m.c,m.d)), r=Math.min(sw/px,sh/py); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
    if(r<=2.02){ put(ctx,sx,sy,sw,sh,dx,dy,dw,dh); return; }
    const W=Math.ceil(w/2), H=Math.ceil(h/2); if(!half){ half=mkCanvas(W,H); hx=half.getContext('2d',{alpha:false}); hx.imageSmoothingQuality='high'; } if(hk!=='x'){ put(hx,0,0,w,h,0,0,W,H); hk='x'; }
    const kx=W/w, ky=H/h; ctx.drawImage(half,sx*kx,sy*ky,sw*kx,sh*ky,dx,dy,dw,dh); }}; }
async function reader(vid,o){ const inp=o.blob?o.blob:o.preview?await proxyBlob(vid.id):await originalBlob(vid.id,{signal:o.signal,onProgress:o.onFetch}); let start=vid.in||0, end=vid.out||vid.dur; const len0=Math.max(.05,end-start);
  /* a file read by a <video> element: only where the browser can't hand out frames */
  const byElement=async()=>{ const u=URL.createObjectURL(inp), v=await videoEl(u); if(!v.videoWidth) throw err('decode','This browser can’t open “'+(vid.name||'this video')+'”. Try from another phone or computer.');
    const p=painter(v.videoWidth,v.videoHeight,(c,...a)=>c.drawImage(v,...a)); return {start,len:len0,src:p,how:'element',async at(t){ await seekEl(v,Math.min(start+t+.001,end-.001)); p.fresh(); },close(){ v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); p.free(); }}; };
  if(!window.VideoDecoder) return byElement();
  let input, track; try{ input=await openInput(inp); track=await input.getPrimaryVideoTrack(); if(!track||!await track.canDecode()) return byElement(); }catch(_){ return byElement(); }
  const M=await MB(), sink=new M.VideoSampleSink(track), t0=Math.max(0,await track.getFirstTimestamp()); if(start<t0) start=t0;
  const f0=await sink.getSample(start+.004)||await sink.getSample(t0); if(f0){ start=Math.max(0,f0.timestamp); f0.close(); }   // start on a real frame: no doubled or skipped ones after it
  let cur=null, next=null, it=null, last=-1, p=null; const eps=.004;
  const shut=async()=>{ if(it) try{ await it.return(); }catch(_){} it=null; if(cur) cur.close(); if(next) next.close(); cur=next=null; };
  const pull=async()=>{ const r=await it.next(); return r.done?null:r.value; };
  return {start,len:Math.max(.05,end-start),how:'codecs',get src(){ return p; },
    async at(t){ const want=start+t; if(!it||t<last-1e-6){ await shut(); it=sink.samples(start,Math.max(end,start+.05)); cur=await pull(); next=await pull(); if(p) p.fresh(); }
      last=t; while(next&&next.timestamp<=want+eps){ cur.close(); cur=next; next=await pull(); if(p) p.fresh(); }
      if(!cur) throw err('decode','“'+(vid.name||'This video')+'” could not be read.'); if(!p) p=painter(cur.displayWidth,cur.displayHeight,(c,...a)=>cur.draw(c,...a)); },
    async close(){ await shut(); if(p) p.free(); }}; }

/* sound of a file as 48 kHz stereo, from the start of the file's clock */
const pcmC=new Map();
function pcm(vid,blob){ const id=vid+'|'+(blob&&blob.size); if(!pcmC.has(id)) pcmC.set(id,(async()=>{ const M=await MB(), input=await openInput(blob), a=await input.getPrimaryAudioTrack().catch(()=>null); if(!a) return null; const t0=await a.getFirstTimestamp(), end=await a.computeDuration(), N=Math.ceil(Math.max(0,end)*SR)+1;
  /* only the sound is copied out first (a 4K file is hundreds of MB), then decoded in one go by the browser */
  const out=new M.Output({format:await val(a,'codec','getCodec')==='aac'?new M.Mp4OutputFormat({fastStart:'in-memory'}):new M.MkvOutputFormat(),target:new M.BufferTarget()}), src=new M.EncodedAudioPacketSource(await val(a,'codec','getCodec')), cfg={decoderConfig:await a.getDecoderConfig()}; out.addAudioTrack(src); await out.start();
  let first=true; const off=Math.min(0,t0); for await(const p of new M.EncodedPacketSink(a).packets()){ await src.add(off<0?p.clone({timestamp:p.timestamp-off}):p,first?cfg:undefined); first=false; } src.close(); await out.finalize();
  let d=null; try{ d=await new OfflineAudioContext(2,1,SR).decodeAudioData(out.target.buffer); }catch(_){}
  if(!d&&window.AudioDecoder){ const L1=new Float32Array(N), R1=new Float32Array(N); let any=false; for await(const w of new M.AudioBufferSink(a).buffers()){ const l=await resample(w.buffer), at=Math.round(w.timestamp*SR); for(let i=0;i<l.L.length;i++){ const j=at+i; if(j>=0&&j<N){ L1[j]=l.L[i]; R1[j]=l.R[i]; any=true; } } } return any?{L:L1,R:R1}:null; }
  if(!d) return null; const l=d.getChannelData(0), r=d.numberOfChannels>1?d.getChannelData(1):l, L1=new Float32Array(N), R1=new Float32Array(N);
  /* some browsers leave the encoder's lead-in in, some take it out: tell by the length */
  const full=(end-off)*SR, lead=t0<0?Math.round(-t0*SR):0, shift=Math.abs(d.length-full)<=Math.abs(d.length-(full-lead))?lead:0, at=t0>0&&Math.abs(d.length-(end-t0)*SR)<Math.abs(d.length-end*SR)?Math.round(t0*SR):0;
  for(let i=0;i<d.length;i++){ const j=i-shift+at; if(j>=0&&j<N){ L1[j]=l[i]; R1[j]=r[i]; } } return {L:L1,R:R1}; })().catch(e=>{ pcmC.delete(id); console.warn('video sound',e); return null; })); const p=pcmC.get(id); if(pcmC.size>3) pcmC.delete(pcmC.keys().next().value); return p; }
async function resample(b){ if(b.sampleRate===SR) return {L:b.getChannelData(0),R:b.numberOfChannels>1?b.getChannelData(1):b.getChannelData(0)}; const c=new OfflineAudioContext(2,Math.ceil(b.duration*SR),SR), s=c.createBufferSource(); s.buffer=b; s.connect(c.destination); s.start(); const d=await c.startRendering(); return {L:d.getChannelData(0),R:d.getChannelData(1)}; }
/* a file's whole sound, from the original (screen: the small copy will do when the original isn't here) */
async function sound(id,o){ o=o||{}; const b=o.blob||o.screen&&(await hereBlob(id)||await proxyBlob(id))||await originalBlob(id,o); return pcm(id,b); }
/* one exact frame of the original (a cover picture): {src (like get(key) in an export), close()} */
async function still(vid,t,o){ const r=await reader(vid,o||{}); try{ await r.at(t); return {src:r.src,close:()=>r.close()}; }catch(e){ await r.close(); throw e; } }
const heard=v=>v&&v.audio&&!v.mute&&(v.vol==null||v.vol>0);
async function mix(list,dur){ const N=Math.round(dur*SR), A=new Float32Array(N), B=new Float32Array(N); let any=false;
  for(const {vid,rd,start,blob} of list){ const d=await pcm(vid.id,blob); if(!d){ ev('silent',vid.id); continue; } any=true; const g=clamp(vid.vol==null?1:vid.vol,0,2), a=Math.round(rd.start*SR), n=Math.max(1,Math.round(rd.len*SR)), at=Math.round((start||0)*SR), f=240;   // 5 ms at a loop's seam: no click
    for(let i=at;i<N;i++){ const k=i-at; if(!vid.loop&&k>=n) break; const j=k%n, e=vid.loop&&N-at>n?Math.min(1,(k<n&&j<f?f:j)/f,(n-j)/f):1, x=a+j; if(x<d.L.length){ A[i]+=d.L[x]*g*e; B[i]+=d.R[x]*g*e; } } }
  if(!any) return null; let pk=0; for(let i=0;i<N;i++) pk=Math.max(pk,Math.abs(A[i]),Math.abs(B[i])); if(pk>1) for(let i=0;i<N;i++){ A[i]/=pk; B[i]/=pk; } return {L:A,R:B,sampleRate:SR}; }

async function exportVideo(o){
  const t0=performance.now(), M=await MB(), sig=o.signal, stop=()=>{ if(sig&&sig.aborted) throw abortErr(); }, W=even(o.W), H=even(o.H), dur=clamp(o.dur,.1,o.max||LIMITS.dur+LIMITS.slack);
  const tell=(p,w)=>{ if(o.onProgress) try{ o.onProgress(clamp(p,0,1),w); }catch(_){} }; stop(); tell(0,'ready');
  let fps=o.fps||Math.max(0,...o.sources.map(s=>s.vid.fps||30))||30; if(o.preview) fps=Math.min(30,fps); fps=rate(fps); const [fn,fd]=ratio(fps), frames=Math.max(1,Math.round(dur*fn/fd)), bitrate=o.bitrate||(o.preview?1.6e6:VBITR(fps,dur));
  const rds=new Map(), all=[]; let enc=null, out=null, cv=null, hid=document.hidden; const seen=()=>{ if(document.hidden) hid=true; }; document.addEventListener('visibilitychange',seen);
  try{
    for(const s of o.sources){ stop(); const r=await reader(s.vid,{blob:s.blob,preview:o.preview,signal:sig,onFetch:p=>tell(p*.05,'fetch')}); rds.set(s.key,r); all.push(r); }
    const get=key=>{ const r=rds.get(key); return r&&!r.idle?r.src:null; };
    const at=async t=>{ for(const s of o.sources){ const r=rds.get(s.key), k=t-(s.start||0);
      if(s.len!=null){ const off=k<-.002||k>=s.len+.002; if(off){ if(r.idle===false) await r.close(); r.idle=true; continue; } r.idle=false; }   // clips one after the other: only the one on screen is open (a phone has few decoders)
      await r.at(k<0?0:s.vid.loop?(k+1e-7)%r.len:Math.min(k,r.len-1e-3)); } };
    /* sound: one untouched track goes through as it is; anything mixed, looped or turned down is mixed once */
    let copy=null, sound=typeof o.pcm==='function'?await o.pcm(key=>rds.get(key)&&rds.get(key).start):o.pcm||null; const au=(o.audio||[]).filter(a=>heard(a.vid));
    if(!sound&&au.length){ const items=[]; for(const a of au){ let rd=rds.get(a.key); if(!rd){ rd=[...o.sources].filter(s=>s.vid.id===a.vid.id&&s.vid.in===a.vid.in).map(s=>rds.get(s.key))[0]||{start:a.vid.in||0,len:(a.vid.out||a.vid.dur)-(a.vid.in||0)}; } items.push({...a,rd,blob:a.blob||await (o.preview?proxyBlob(a.vid.id):originalBlob(a.vid.id))}); }
      const one=items.length===1&&items[0]; if(one&&!one.start&&(one.vid.vol==null||one.vid.vol===1)&&dur<=one.rd.len+.1){ const inp=await openInput(one.blob), tr=await inp.getPrimaryAudioTrack().catch(()=>null); if(tr&&await val(tr,'codec','getCodec')==='aac') copy={tr,blob:one.blob,start:one.rd.start,len:Math.min(dur,one.rd.len)}; }
      if(!copy) sound=await mix(items,dur); }
    stop(); if(sound||o.audio&&au.length) await aac();
    cv=mkCanvas(W,H); const cx=cv.getContext('2d',{alpha:false});
    const cfg=o.useFfmpeg?null:await h264(W,H,fps,bitrate);
    if(!cfg){ if(o.preview) throw err('encode','no preview here'); return await viaFfmpeg({o,W,H,fn,fd,frames,dur,at,get,cv,cx,sound,copy,tell,stop,t0}); }
    const file=pieces(M), plain=o.preview||await canvasOk(cfg), yuv=plain?null:new Uint8Array(W*H*3/2); out=new M.Output({format:new M.Mp4OutputFormat({fastStart:'reserve'}),target:file.target});
    const vs=new M.VideoSampleSource({codec:'avc',bitrate,bitrateMode:'variable',latencyMode:'quality',keyFrameInterval:2,fullCodecString:cfg.codec,hardwareAcceleration:cfg.hardwareAcceleration}); out.addVideoTrack(vs,{frameRate:Number.isInteger(fps)?fps:undefined,maximumPacketCount:frames+8});
    let as=null; if(copy){ as=new M.EncodedAudioPacketSource('aac'); out.addAudioTrack(as,{maximumPacketCount:Math.ceil(dur*96000/1024)+99}); } else if(sound){ as=new M.AudioSampleSource({codec:'aac',bitrate:o.preview?96e3:ABITR}); out.addAudioTrack(as,{maximumPacketCount:Math.ceil(dur*SR/1024)+99}); }
    await out.start();
    let ap=0, gen=null, pk=null, firstA=true; const feed=async upTo=>{   // sound goes in beside the picture, never all at once
      if(copy){ const C={decoderConfig:await copy.tr.getDecoderConfig()}; if(!gen){ gen=new M.EncodedPacketSink(copy.tr).packets(); pk=(await gen.next()).value; } while(pk&&pk.timestamp-copy.start<upTo&&pk.timestamp-copy.start<copy.len){ const ts=pk.timestamp-copy.start; if(ts>=0){ await as.add(pk.clone({timestamp:ts}),firstA?C:undefined); firstA=false; } pk=(await gen.next()).value; } }
      else if(sound){ const end=Math.min(sound.L.length,Math.round(Math.min(upTo,dur)*SR)); while(ap<end){ const n=Math.min(4800,sound.L.length-ap), d=new Float32Array(n*2); d.set(sound.L.subarray(ap,ap+n),0); d.set(sound.R.subarray(ap,ap+n),n); const s=new M.AudioSample({format:'f32-planar',sampleRate:SR,numberOfChannels:2,timestamp:ap/SR,data:d}); await as.add(s); s.close(); ap+=n; } } };
    for(let i=0;i<frames;i++){ stop(); const t=i*fd/fn; await at(t); cx.setTransform(1,0,0,1,0,0); cx.globalAlpha=1; cx.globalCompositeOperation='source-over'; cx.clearRect(0,0,W,H); const r=o.draw(cx,t,get); if(r&&r.then) await r;
      const vf=plain?new VideoFrame(cv,{timestamp:Math.round(t*1e6),duration:Math.round(fd/fn*1e6)}):new VideoFrame(toYuv(cx.getImageData(0,0,W,H).data,W,H,yuv),{format:'I420',codedWidth:W,codedHeight:H,timestamp:Math.round(t*1e6),duration:Math.round(fd/fn*1e6),colorSpace:{matrix:'bt709',primaries:'bt709',transfer:'bt709',fullRange:false}}); const vsamp=new M.VideoSample(vf,{timestamp:t,duration:fd/fn}); await vs.add(vsamp); vsamp.close(); if(as) await feed(t+1); if(i%2===0||i===frames-1) tell(.05+.94*(i+1)/frames,'make'); await tick(); }
    if(as) await feed(dur+1); vs.close(); if(as) as.close(); if(gen) try{ await gen.return(); }catch(_){}
    await out.finalize(); const blob=file.blob(); out=null; tell(1,'done');
    return {blob,W,H,dur:frames*fd/fn,fps,frames,codec:cfg.codec,audio:copy?'copy':sound?'aac':null,bitrate:Math.round(blob.size*8/dur),how:'webcodecs',colour:plain?'browser':'own',read:all.map(r=>r.how),ms:Math.round(performance.now()-t0)};
  }catch(e){ if(out) try{ await out.cancel(); }catch(_){}
    /* the phone took the encoder away while Studio was in the background: wait until it's back, then once more the same way */
    if(hid&&!o.again&&!(sig&&sig.aborted)&&!(e&&e.plain)){ console.warn('video export: again after the background',e); for(const r of all) await r.close(); all.length=0; await new Promise(ok=>{ const t=setInterval(()=>{ if(!document.hidden||sig&&sig.aborted){ clearInterval(t); ok(); } },400); }); stop(); return await exportVideo({...o,again:true}); }
    /* a phone that promised H.264 and then failed: once more with ffmpeg */
    if(!o.preview&&!o.useFfmpeg&&!(sig&&sig.aborted)&&!(e&&e.plain)&&/encod|configur|EncodingError|OperationError/i.test(String(e&&e.name)+' '+String(e&&e.message))){ console.warn('video export: trying ffmpeg',e); for(const r of all) await r.close(); all.length=0; return await exportVideo({...o,useFfmpeg:true}); }
    throw sig&&sig.aborted?abortErr():e; }
  finally{ document.removeEventListener('visibilitychange',seen); for(const r of all) try{ await r.close(); }catch(_){} freeCanvas(cv); }
}

/* What does this browser's encoder make of a canvas? Desktop Chrome writes full-range colour, which some players and apps show with the wrong
   contrast. One red frame is encoded, decoded and measured: anything but standard video colour (BT.709, limited range) → Studio converts itself. */
let plainOk=null;
function canvasOk(cfg){ return plainOk||(plainOk=(async()=>{ if(!window.VideoDecoder) return true; let enc=null, dec=null; try{ const c=mkCanvas(320,320), x=c.getContext('2d',{alpha:false}); x.fillStyle='#ff0000'; x.fillRect(0,0,320,320); let chunk=null, conf=null, got=null;
    enc=new VideoEncoder({output:(k,m)=>{ chunk=chunk||k; if(m&&m.decoderConfig) conf=m.decoderConfig; },error(){}}); enc.configure({codec:cfg.codec.slice(0,9)+'1e',width:320,height:320,bitrate:2e6,framerate:30,hardwareAcceleration:cfg.hardwareAcceleration,avc:{format:'avc'}}); const f=new VideoFrame(c,{timestamp:0}); enc.encode(f,{keyFrame:true}); f.close(); await enc.flush();
    dec=new VideoDecoder({output:v=>{ got=v; },error(){}}); dec.configure(conf); dec.decode(chunk); await dec.flush(); const b=new Uint8Array(got.allocationSize()), pl=await got.copyTo(b), nv=got.format==='NV12', Y=b[pl[0].offset+pl[0].stride*80+80], U=b[pl[1].offset+pl[1].stride*40+(nv?80:40)], V=nv?b[pl[1].offset+pl[1].stride*40+81]:b[pl[2].offset+pl[2].stride*40+40]; got.close(); freeCanvas(c);
    return Math.abs(Y-63)<=4&&Math.abs(U-102)<=4&&Math.abs(V-240)<=4; }catch(_){ return false; } finally{ for(const e of [enc,dec]) try{ e&&e.close(); }catch(_){} } })()); }
/* RGBA → BT.709 limited 4:2:0, colour averaged over each 2×2 block */
function toYuv(px,W,H,out){ const n=W*H, cw=W>>1, uo=n, vo=n+cw*(H>>1), a=new Uint32Array(px.buffer,px.byteOffset,n); for(let y=0;y<H;y+=2){ let i=y*W, j=i+W, c=(y>>1)*cw; for(let x=0;x<W;x+=2,i+=2,j+=2,c++){ const p=a[i],q=a[i+1],s=a[j],t=a[j+1];
    let r=p&255,g=p>>8&255,b=p>>16&255,R=r,G=g,B=b; out[i]=(11966*r+40254*g+4064*b+1081344)>>16; r=q&255;g=q>>8&255;b=q>>16&255;R+=r;G+=g;B+=b; out[i+1]=(11966*r+40254*g+4064*b+1081344)>>16;
    r=s&255;g=s>>8&255;b=s>>16&255;R+=r;G+=g;B+=b; out[j]=(11966*r+40254*g+4064*b+1081344)>>16; r=t&255;g=t>>8&255;b=t>>16&255;R+=r;G+=g;B+=b; out[j+1]=(11966*r+40254*g+4064*b+1081344)>>16;
    out[uo+c]=(-6596*R-22189*G+28784*B+33685504)>>18; out[vo+c]=(28784*R-26145*G-2639*B+33685504)>>18; } } return out; }
/* the file leaves in pieces the browser can park on disk: a 60 second export never sits in memory twice */
function pieces(M){ const parts=[]; let head=null, hl=0, tail=0, buf=[], n=0; const HEAD=4<<20; const flush=()=>{ if(n){ parts.push(new Blob(buf)); buf=[]; n=0; } };
  const target=new M.StreamTarget(new WritableStream({write(c){ const d=c.data, at=c.position; if(at<tail){ if(at+d.length>hl) throw new Error('video piece'); head.set(d,at); return; }
    if(at>tail) throw new Error('video gap'); let o=0; if(hl===tail&&hl<HEAD){ head=head||new Uint8Array(HEAD); o=Math.min(d.length,HEAD-hl); head.set(d.subarray(0,o),hl); hl+=o; } if(o<d.length){ buf.push(d.slice(o)); n+=d.length-o; if(n>8<<20) flush(); } tail+=d.length; }}));
  return {target,blob(){ flush(); return new Blob([head.subarray(0,hl),...parts],{type:'video/mp4'}); }}; }

/* ---------- ffmpeg.wasm, in a worker: only for a browser with no H.264 encoder ---------- */
let ffW=null;
function ffmpeg(){ return ffW||(ffW=new Promise((ok,no)=>{ const w=new Worker(ROOT+'assets/video-ffmpeg-worker.js'); let n=0; const wait=new Map(); w.onmessage=e=>{ const j=wait.get(e.data.n); if(!j) return; wait.delete(e.data.n); e.data.error?j.no(err('encode',e.data.error)):j.ok(e.data.r); }; w.onerror=e=>{ ffW=null; const x=err('encode','The video tools could not start.'); wait.forEach(j=>j.no(x)); no(x); };
  const call=(cmd,d,tr)=>new Promise((o2,n2)=>{ const k=++n; wait.set(k,{ok:o2,no:n2}); w.postMessage({n:k,cmd,...d},tr||[]); }); call('load',{base:new URL(ROOT+'assets/vendor/video/ffmpeg/',location.href).href}).then(()=>ok({call,end(){ w.terminate(); ffW=null; }}),e=>{ ffW=null; no(e); }); })); }
async function viaFfmpeg(j){ const {o,W,H,fn,fd,frames,dur,at,get,cv,cx,sound,copy,tell,stop,t0}=j; tell(.02,'tools'); const F=await ffmpeg(), per=10; await F.call('begin',{W,H,fn,fd});
  try{ let buf=null, k=0; const rgba=W*H*4;
    for(let i=0;i<frames;i++){ stop(); const t=i*fd/fn; await at(t); cx.setTransform(1,0,0,1,0,0); cx.globalAlpha=1; cx.globalCompositeOperation='source-over'; cx.clearRect(0,0,W,H); const r=o.draw(cx,t,get); if(r&&r.then) await r;
      if(!buf){ buf=new Uint8Array(rgba*Math.min(per,frames-i)); k=0; } buf.set(cx.getImageData(0,0,W,H).data,rgba*k++); if((k+1)*rgba>buf.length){ await F.call('frames',{data:buf.buffer,count:k},[buf.buffer]); buf=null; } tell(.05+.9*(i+1)/frames,'make'); await tick(); }
    let wav=null; if(sound||copy){ const s=sound||await mix((o.audio||[]).filter(a=>heard(a.vid)).map(a=>({...a,rd:{start:copy.start,len:copy.len},blob:copy.blob})),dur).catch(()=>null); if(s){ wav=new Float32Array(s.L.length*2); for(let i=0;i<s.L.length;i++){ wav[2*i]=s.L[i]; wav[2*i+1]=s.R[i]; } } }
    const r=await F.call('finish',{pcm:wav&&wav.buffer,rate:SR},wav?[wav.buffer]:[]); tell(1,'done'); const blob=new Blob([r],{type:'video/mp4'}); return {blob,W,H,dur:frames*fd/fn,fps:fn/fd,frames,codec:'x264',audio:wav?'aac':null,bitrate:Math.round(blob.size*8/dur),how:'ffmpeg',ms:Math.round(performance.now()-t0)}; }
  finally{ F.end(); } }

window.StudioVideo={LIMITS,support,probe,isVideo,add,meta,layer,screenUrl,poster,thumbs,player,sound,still,here:async id=>!!await hereBlob(id),near:async id=>proxies.has(id)||!!await hereBlob(id)||!!await idb().get(K.p(id)),originalBlob,proxyBlob,cloudBlob,makeProxy,toTeam,exportVideo,rate,on,useCloud:C=>{ cloud=C; },
  get jobs(){ return window.StudioVideoJobs; }};
const StudioVideo=window.StudioVideo;
})();
