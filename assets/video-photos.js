/* Videos in the photo boxes of the tool pages (brand-agnostic): Photo story, Restock, Collage, Offer, Carousel… Contract: studio-notes/video-engine.md.
   A photo with `vid` has a poster canvas as its `img` (the video's own shape), so boxes, zoom, drag, swap and undo work as for a photo. The tool's own
   draw() asks frame(p) for what to draw instead: the playing video on screen, an exact frame of the original in an export.
   init(T) → api; T is what tool() in studio.js hands over (its state S and a few of its functions). Loaded with the first video, never before. */
(function(){
'use strict';
const L=Studio.lab, V=()=>window.StudioVideo, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lenOf=v=>Math.max(.05,(v.out||v.dur)-(v.in||0)), clock=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0');
const longest=l=>Math.min(V().LIMITS.dur,Math.max(1,...l.map(x=>lenOf(x.vid))));
const calm=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
const canvas=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }, plain=t=>Object.assign(new Error(t),{plain:true});
let keyN=0; const newKey=()=>'k'+(++keyN);

/* ---------- posters: the start of the clip, or a little later when it starts in the dark ---------- */
const coverKey=v=>v.id+'@'+(+v.in||0).toFixed(2);
const bright=c=>{ const x=canvas(12,12), g=x.getContext('2d',{willReadFrequently:true}); g.drawImage(c,0,0,12,12); const d=g.getImageData(0,0,12,12).data; let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]+d[i+1]+d[i+2]; return s/(144*3); };
async function cover(v){ let best=null; const n=lenOf(v); for(const t of [0,.4,1.2,n/2].filter(t=>t<n)){ const c=await V().poster(v.id,(v.in||0)+t+.02,V().LIMITS.short), b=bright(c); if(!best||b>best.b) best={c,b}; if(b>22) break; }
  if(!best||best.c.width<10) throw plain('This video could not be opened here. Try another one.');
  /* always the size the original gives, whatever copy it was drawn from: a design measures the same on every device */
  const k=Math.min(1,V().LIMITS.short/Math.min(v.w,v.h)), w=Math.max(1,Math.round(v.w*k)), h=Math.max(1,Math.round(v.h*k)); if(best.c.width===w&&best.c.height===h) return best.c;
  const c=canvas(w,h), x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(best.c,0,0,w,h); best.c.width=best.c.height=0; return c; }
const thumbOf=im=>{ const k=240/Math.max(im.width,im.height), c=canvas(Math.round(im.width*k),Math.round(im.height*k)); c.getContext('2d').drawImage(im,0,0,c.width,c.height); return c.toDataURL('image/jpeg',.7); };
async function photoOf(vid){ if(!await V().meta(vid.id)) throw plain('This video could not be found.'); const v={...vid}, img=await cover(v); return {img,zoom:1,ox:0,oy:0,sample:false,thumb:thumbOf(img),vid:v,vk:newKey(),cov:coverKey(v)}; }

const svg=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={play:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8c0 .8.9 1.3 1.6.8l9.6-6.4c.6-.4.6-1.2 0-1.6L9.6 4.8C8.9 4.3 8 4.8 8 5.6z"/></svg>',pause:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
  on:svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.4 6a8.5 8.5 0 0 1 0 12"/>'),off:svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>')};
const askLong=dur=>new Promise(res=>{ let yes=false; const d=L.dialog(`<div class="dlg-body"><h3>This video is ${clock(dur)}. Use the first 60 seconds?</h3><p class="small">You can choose which part to show after that.</p><div class="dlg-actions"><button type="button" class="mini" data-n>Cancel</button><button type="button" class="btn" data-y>Use the first 60 seconds</button></div></div>`,'vl-long');
  d.querySelector('[data-n]').onclick=()=>d.close(); d.querySelector('[data-y]').onclick=()=>{ yes=true; d.close(); }; d.addEventListener('close',()=>res(yes)); });

function init(T){ const S=T.S, W=T.W, H=T.H, $=id=>document.getElementById(id);

  /* ---------- adding: one after the other, so two long ones never ask at once ---------- */
  let line=Promise.resolve(); const addFile=(i,file)=>line=line.then(()=>addOne(i,file));
  async function addOne(i,file){ T.status('Getting your video ready…',60000);
    try{ let m; try{ m=await V().add(file); }catch(e){ if(!e||e.code!=='long') throw e; T.status(''); if(!await askLong(e.dur)) return; T.status('Getting your video ready…',60000); m=await V().add(file,{cut:true}); }
      const p=await photoOf(V().layer(m)); T.status(''); T.put(i,p); if(m.loose) T.toast('This '+L.devWord()+' is almost out of room. Save this design before you leave.',6000); }
    catch(e){ console.warn(e); T.status(e&&e.plain?e.message:'This video could not be opened here. Try another one.'); } }
  /* the start moved: a new poster follows quietly (covers, thumbnails) */
  const covering=new Set();
  function freshCover(p){ const k=coverKey(p.vid); if(p.cov===k||covering.has(p.vk)) return; covering.add(p.vk); cover(p.vid).then(img=>{ const th=thumbOf(img); S.photos.forEach(q=>{ if(q.vk===p.vk&&coverKey(q.vid)===k){ q.img=img; q.thumb=th; q.cov=k; } }); T.changed(); }).catch(()=>{}).finally(()=>covering.delete(p.vk)); }

  /* ---------- players: only for the videos drawn on the page you're on ---------- */
  const P=new Map(); let playing=!calm(), sound=false, rested=false, seen=true;
  const good=e=>{ const v=e&&e.pl&&e.pl.el; return v&&v.readyState>=2&&!v.seeking&&v.videoWidth?v:null; };
  const pic=(el,w,h)=>({w,h,draw(ctx,...a){ ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high'; ctx.drawImage(el,...a); }});
  function frame(p){ const e=P.get(p.vk); if(!e||e.id!==p.vid.id) return null; const v=good(e); return v?pic(v,v.videoWidth,v.videoHeight):e.still?pic(e.still,e.still.width,e.still.height):null; }
  const keep=e=>{ const v=good(e); if(!v) return; const k=Math.min(1,540/Math.min(v.videoWidth,v.videoHeight)), w=Math.round(v.videoWidth*k), h=Math.round(v.videoHeight*k); if(!e.still||e.still.width!==w||e.still.height!==h) e.still=canvas(w,h); try{ e.still.getContext('2d').drawImage(v,0,0,w,h); }catch(_){} };
  /* a new frame redraws the design, at most once per screen frame. A heavy page on a slow phone goes to 15 a second: smooth to touch beats smooth to watch */
  let raf=0, wait=0, last=0, cost=0, slow=false, drawn=0;
  function dirty(){ if(raf||wait||document.hidden||!seen) return; const left=slow?62-(performance.now()-last):0; if(left>8){ wait=setTimeout(()=>{ wait=0; dirty(); },left); return; }
    raf=requestAnimationFrame(()=>{ raf=0; if(T.busy()||document.hidden) return; const t=performance.now(); T.tick(); last=performance.now();
      requestAnimationFrame(()=>{ const c=last-t+Math.max(0,performance.now()-last-17); drawn++; cost=cost?cost*.9+Math.min(c,80)*.1:c; if(drawn>8) slow=slow?cost>13:cost>20; }); }); }   // the painting itself happens after the call: a late next frame tells
  function watch(e){ const v=e.pl.el; if(v.requestVideoFrameCallback){ if(e.cb) v.cancelVideoFrameCallback(e.cb); const f=()=>{ if(e.dead) return; if(e.live) dirty(); e.cb=v.requestVideoFrameCallback(f); }; e.cb=v.requestVideoFrameCallback(f); }
    else if(!e.poll){ e.poll=true; let t=-1; const f=()=>{ if(e.dead) return; if(e.live&&v.currentTime!==t){ t=v.currentTime; dirty(); } setTimeout(()=>requestAnimationFrame(f),e.live&&!v.paused?0:120); }; f(); } }
  const live=()=>[...P.values()].filter(e=>e.live&&e.pl), canPlay=()=>playing&&!document.hidden&&!rested;
  /* a video that doesn't loop waits on its last frame until the longest one starts again */
  function ended(e){ const l=live(), top=l.reduce((a,b)=>lenOf(b.vid)>lenOf(a.vid)?b:a,e); if(top===e||!top.pl.playing) l.forEach(x=>x.pl.play()); else e.waits=true; }
  async function open(e){ if(e.pl||e.making) return; e.making=true; try{ const pl=await V().player(e.vid); if(e.dead){ pl.destroy(); return; } e.pl=pl; pl.set(e.vid); pl.sound(sound); pl.onend=()=>ended(e); const v=pl.el; keep(e);
      v.addEventListener('seeked',()=>{ keep(e); if(e.live) dirty(); if(Math.abs(v.currentTime-(e.vid.in||0))<.25) live().forEach(x=>{ if(x.waits&&x!==e){ x.waits=false; x.pl.play(); } }); });
      v.addEventListener('loadeddata',()=>watch(e)); watch(e); if(e.live) run(e); dirty(); }
    catch(err){ console.warn('video',err); } finally{ e.making=false; paint(); } }
  async function run(e){ if(!e.pl) return; if(!canPlay()||e.held){ e.pl.pause(); return; } await e.pl.play(); if(e.pl.playing&&e.pl.el.paused&&!e.dead&&!e.held&&canPlay()&&e.live&&!e.pl.el.ended){ playing=false; e.pl.pause(); paint(); } }   // the phone said no (low power): the button shows Play
  function drop(k){ const e=P.get(k); if(!e) return; e.dead=true; e.live=false; P.delete(k); if(e.pl) e.pl.destroy(); }
  /* after every full drawing: what is on the page now plays, the rest waits */
  function sync(){ if(T.still) return; const now=new Set(), start=[];
    for(const r of T.reg()){ const p=r.photo!=null&&S.photos[r.photo]; if(!p||!p.vid||p.lost||now.has(p.vk)) continue; now.add(p.vk); let e=P.get(p.vk); if(e&&e.id!==p.vid.id){ drop(p.vk); e=null; }
      if(!e){ e={id:p.vid.id,vid:p.vid}; P.set(p.vk,e); } if(e.vid!==p.vid){ const was=JSON.stringify(e.vid); e.vid=p.vid; if(e.pl&&!e.held&&was!==JSON.stringify(p.vid)){ e.pl.set(e.vid); if(!e.pl.playing) run(e); } } e.used=Date.now(); if(!e.live){ e.live=true; start.push(e); } }
    P.forEach((e,k)=>{ if(!now.has(k)&&e.live){ e.live=false; e.waits=false; if(e.pl) e.pl.pause(); } });
    start.forEach(e=>e.pl?run(e):open(e)); [...P].filter(([,e])=>!e.live).sort((a,b)=>b[1].used-a[1].used).slice(3).forEach(([k])=>drop(k));
    S.photos.forEach((p,i)=>{ if(p.vid&&!p.lost&&T.used(i)) freshCover(p); }); paint(); told(); }
  /* the words on the Save sheet follow when a video comes, goes or changes length */
  let toldT=0, toldK=''; function told(){ const k=S.P.length+S.photos.map((p,i)=>p.vid&&T.used(i)?i+':'+lenOf(p.vid).toFixed(2):'').join(); if(k===toldK) return; toldK=k; clearTimeout(toldT); toldT=setTimeout(T.words,60); }
  function setPlaying(v){ playing=!!v; live().forEach(e=>{ e.waits=false; run(e); }); paint(); }
  function setSound(v){ sound=!!v; live().forEach(e=>{ e.pl.sound(sound); if(sound&&canPlay()&&!e.held) e.pl.play(); }); paint(); }
  const rest=v=>{ rested=!!v; live().forEach(run); paint(); };   // the phone's decoder is for the export while one is being made

  /* the small play + sound button on the design (the same look as in Create) */
  let ctl=null;
  function paint(){ if(T.still) return; const l=[...P.values()].filter(e=>e.live); if(!l.length){ if(ctl) ctl.hidden=true; return; }
    if(!ctl){ ctl=document.createElement('div'); ctl.className='vl-ctl vp-ctl'+(H<1500?' vp-top':''); ctl.innerHTML='<button type="button" data-p></button><button type="button" data-s></button>'; T.host.appendChild(ctl);
      ctl.querySelector('[data-p]').onclick=()=>setPlaying(!(playing&&!rested)); ctl.querySelector('[data-s]').onclick=()=>setSound(!sound); }
    const go=playing&&!rested, a=ctl.querySelector('[data-p]'), b=ctl.querySelector('[data-s]'), put=(x,ic,t)=>{ if(x.dataset.t!==t){ x.dataset.t=t; x.innerHTML=ic; x.setAttribute('aria-label',t); x.title=t; } };
    ctl.hidden=false; a.disabled=rested; put(a,go?IC.pause:IC.play,go?'Pause the video':'Play the video'); put(b,sound?IC.on:IC.off,sound?'Turn the sound off':'Hear the sound'); b.hidden=!l.some(e=>e.vid.audio); }

  /* ---------- the Photo sheet: trim, sound and loop under the boxes (the shared panel) ---------- */
  const row=document.createElement('div'); row.className='field vp-row'; row.id='vidRow'; row.hidden=true; $('slots').after(row); let vcm=null;
  const close=()=>{ if(vcm){ if(vcm.m) vcm.m.destroy(); vcm=null; row.innerHTML=''; } };
  function panel(opened){ const p=S.photos[S.active], on=!!(p&&p.vid&&!p.lost&&T.used(S.active)); row.hidden=!on; if(!on) return close(); if(!T.shown()) return;
    if(opened&&T.many()) requestAnimationFrame(()=>{ const b=row.closest('.sheet-body'), sl=$('slots'); if(b) b.scrollTop+=sl.getBoundingClientRect().top-b.getBoundingClientRect().top-4; });   // several boxes: straight to the video's own controls
    if(vcm&&vcm.vk===p.vk){ if(vcm.m) vcm.m.set(p.vid); return; } close(); const me=vcm={vk:p.vk,m:null}, at=()=>S.photos.find(q=>q.vk===me.vk), e=()=>P.get(me.vk); let want=null, busy=false;
    L_controls().then(VC=>{ if(vcm!==me||!at()) return; me.m=VC.mount(row,{vid:at().vid,player:{get el(){ const x=e(); return x&&x.pl?x.pl.el:null; },get playing(){ const x=e(); return !!(x&&x.pl&&x.pl.playing); },
        hold(){ const x=e(); if(x){ x.held=true; if(x.pl) x.pl.pause(); } },
        async seek(t){ want=t; if(busy) return; busy=true; try{ while(want!=null){ const x=e(), to=want; want=null; if(!x||!x.pl) break; await x.pl.seek(to); } } finally{ busy=false; } },
        free(){ const x=e(), q=at(); if(x){ x.held=false; if(x.pl&&q){ x.pl.set(q.vid); run(x); } } }, hear(){ if(!sound) setSound(true); }},
      onChange(v,o){ const q=at(), x=e(); if(!q) return; q.vid={...v}; if(x){ x.vid=q.vid; if(x.pl&&!x.held){ x.pl.set(q.vid); if(canPlay()&&!x.pl.playing) run(x); } } if(!(o&&o.live)){ T.changed(); T.render(); } }}); }).catch(()=>{ if(vcm===me) vcm=null; T.status('Could not load the video tools. Check the connection.'); }); }
  const L_controls=()=>Studio.lazy('video-controls',{css:true,global:'StudioVideoControls'});
  const badge=p=>`<b class="vp-len">${clock(lenOf(p.vid))}</b>`;

  /* ---------- export: the tool's own draw(), once per frame of the originals ---------- */
  const snap=()=>({style:S.style,count:S.count,page:S.page,photos:S.photos.map(p=>({...p})),P:T.clone(S.P)});
  /* fn runs with the design as it was in sn (nothing async inside sees it) */
  function within(sn,fn){ if(!sn) return fn(); const keep={style:S.style,count:S.count,page:S.page,photos:S.photos,P:S.P,sel:S.sel}; Object.assign(S,sn,{sel:null}); try{ return fn(); } finally{ Object.assign(S,keep); } }
  const spare=canvas(9,16).getContext('2d');
  /* the videos drawn on a page (a panorama slide shows another slide's), found by drawing it very small */
  function on(pg,sn){ if(!(sn||S).photos.some(p=>p.vid)) return []; return within(sn,()=>{ const keep=S.sel; S.sel=null; let r; try{ r=T.withPage(pg,()=>T.draw(spare,true,9/W,true)); } finally{ S.sel=keep; } return [...new Set(r.filter(x=>x.photo!=null&&S.photos[x.photo].vid).map(x=>x.photo))].map(i=>({i,vid:{...S.photos[i].vid}})); }); }
  const pages=(list,sn)=>list.filter(pg=>on(pg,sn).length), every=()=>[...Array(T.pages()).keys()];
  /* one page as a job that can run later: {dur,W,H,run({onProgress,signal})}. o.W: another width (the small preview) */
  function job(pg,sn,o){ o=o||{}; sn=sn||snap(); const l=on(pg,sn), w=o.W||W, scale=w/W, h=Math.round(H*scale/2)*2, sources=l.map(x=>({key:'p'+x.i,vid:x.vid})), dur=longest(l);
    const draw=(ctx,t,get)=>within(sn,()=>T.withPage(pg,()=>{ T.source((p,i)=>get('p'+i)); try{ ctx.setTransform(1,0,0,h/(H*scale),0,0); T.draw(ctx,false,scale); } finally{ T.source(null); } }));
    return {pg,dur,W:w,H:h,sources,draw,run:async x=>{ rest(true); try{ return await V().exportVideo({W:w,H:h,dur,sources,audio:sources,draw,...(o.preview?{preview:true}:{}),...(x||{})}); } finally{ rest(false); T.freeSharp(); } }}; }
  /* everything Save needs, taken now: the pages with a video as jobs, the others as the usual PNG. start() hands it to the pill (video-jobs.js) */
  async function make(list,o){ const sn=snap(), J=await Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'}), jobs=[]; let total=0, top=o.sizes[0];
    for(const pg of list){ if(on(pg,sn).length){ const j=job(pg,sn); jobs.push({j,name:o.fileName(pg,'mp4')}); total+=j.dur; continue; }
      let blob=null; for(const K of o.sizes){ if(K>top) continue; blob=await within(sn,()=>o.page(pg,K,true)); if(blob){ top=K; break; } } if(!blob) throw plain('Your '+L.devWord()+' could not make the image. Close other apps or tabs and try again.');
      jobs.push({file:new File([blob],o.fileName(pg,'png'),{type:'image/png'})}); }
    const log=(res,x)=>o.saveLog({at:+o.stamp,tool:T.tool,job:'video',res,ms:Date.now()-o.stamp,pages:list.length,...x});
    return {free(){ jobs.length=0; },start(){ const h=J.start({name:o.name,run:async(prog,signal)=>{ const files=[]; let done=0;
          for(const x of jobs){ if(x.file){ files.push(x.file); continue; } const r=await x.j.run({signal,onProgress:(p,w)=>prog((done+p*x.j.dur)/total,w)}); done+=x.j.dur; x.r={size:r.W+'×'+r.H+' '+Math.round(r.fps)+' fps',kb:Math.round(r.blob.size/1024)}; files.push(new File([r.blob],x.name,{type:'video/mp4'})); }
          return {files}; },
        onDone(){ const v=jobs.filter(x=>x.r).map(x=>x.r); log('made',{size:v.map(x=>x.size).join(', '),kb:v.reduce((a,x)=>a+x.kb,0)}); o.onEnd(); },onSaved:o.onSaved,onGone:o.onEnd});
      h.promise.catch(e=>{ if(!(e&&e.name==='AbortError')) log('failed',{err:String(e&&e.message||e).slice(0,160)}); o.onEnd(); }); return h; }}; }
  /* the team: the originals (each once), then the small clip that plays in Saved */
  async function toTeam(o){ const ids=[...new Set(S.photos.filter((p,i)=>p.vid&&T.used(i)).map(p=>p.vid.id))], say=(t,p)=>o.say(t+(p>0&&p<1?' '+Math.round(p*100)+'%':'')+'…'); if(!o.C.videoSave) throw plain('Videos can’t go to the team yet. Save it to your phone for now.');
    const pg=every().find(n=>on(n).length), j=pg!=null?job(pg,snap(),{W:Math.min(540,W),preview:true}):null; say('Sending your video');
    await V().toTeam(ids,{C:o.C,brand:o.brand,author:o.author,onProgress:x=>say(x.step==='ready'?'Getting your video ready':x.n>1?'Sending video '+x.i+' of '+x.n:'Sending your video',x.pct)});
    if(!j) return null; try{ const r=await j.run({onProgress:p=>say('Making the preview',p)}); return {blob:r.blob,dur:r.dur,w:r.W,h:r.H}; }catch(e){ console.warn('video preview',e); return null; } }

  /* ---------- words on the Save sheet ---------- */
  function label(){ const all=every(), n=pages(all).length; return !n?'':all.length===1?'Save video':n===all.length?'Save '+n+' videos':''; }
  const keepTxt=$('teamKeep').parentNode.querySelector('.check-txt').firstChild, was={q:$('photosRow').textContent,k:keepTxt.data}; let said=false;
  function words(){ const all=every(), v=all.map(pg=>on(pg)).filter(l=>l.length), n=v.length, m=all.length-n; if($('saveFrame')) $('saveFrame').hidden=n>0; keepTxt.data=n?'Keep the photos and videos':was.k;
    if(n){ said=true; $('photosRow').textContent=(all.length>1?n+(n>1?' videos':' video')+(m?' + '+m+(m>1?' pictures':' picture'):'')+' · ':'')+'Full quality · '+clock(Math.max(...v.map(longest))); }
    else if(said&&all.length===1){ said=false; $('photosRow').textContent=was.q; } }

  if(!T.still){ document.addEventListener('visibilitychange',()=>live().forEach(run)); addEventListener('pagehide',()=>live().forEach(e=>e.pl.pause()));
    if('IntersectionObserver' in window) new IntersectionObserver(l=>{ seen=l[l.length-1].isIntersecting; if(seen) dirty(); }).observe(T.view);
    V().on('proxy',id=>P.forEach(e=>{ if(e.id===id) keep(e); })); }
  return {photoOf,addFile,twin:p=>({...p,vk:newKey()}),frame,sync,panel,badge,on,pages,job:pg=>job(pg),snap,make,toTeam,label,words,rest,get stats(){ return {cost,slow,drawn,playing:playing&&!rested,sound}; },_players:P}; }

window.StudioVideoPhotos={init};
})();
