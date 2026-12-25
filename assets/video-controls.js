/* The one panel for a video's trim, sound and loop (brand-agnostic): Create, the Board and the story tools mount it. It knows nothing about the page it sits in.
   StudioVideoControls.mount(host,{vid, player, onChange(vid,{live}), onReplace?}) → {set(vid), destroy()}
     player: what shows the video while you trim: el (<video> or null), playing, hold() pause for a drag, seek(t), free() carry on, hear() sound may play now (a tap started it).
             The engine's own player works too (pause / play / sound stand in for hold / free / hear).
     onChange: live = while the finger is down; the last call of a change has live false. */
(function(){
'use strict';
const MIN=.5, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), V=()=>window.StudioVideo;
const svg=d=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ON=svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.4 6a8.5 8.5 0 0 1 0 12"/>'), OFF=svg('<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>');
/* iPhone: a page can't change how loud a video plays, only whether it does */
let fixed=null; const fixedVolume=()=>{ if(fixed==null){ const v=document.createElement('video'); try{ v.volume=.5; }catch(_){} fixed=v.volume!==.5; } return fixed; };
function mount(host,o){ let v={...o.vid}, dead=false; const p=o.player||{}, LIM=V()?V().LIMITS.dur:60, D=Math.max(.1,v.dur||1);
  const hold=()=>p.hold?p.hold():p.pause&&p.pause(), free=()=>p.free?p.free():p.play&&p.play(), hear=()=>p.hear?p.hear():p.sound&&p.sound(true), seek=t=>{ if(p.seek) try{ p.seek(t); }catch(_){} };
  const tell=live=>{ if(o.onChange) o.onChange({...v},{live:!!live}); };
  host.innerHTML=`<div class="vc"><div class="vc-top"><b data-len></b>of ${D.toFixed(1)} s</div>
    <div class="vc-strip"><div class="vc-film"></div><i class="vc-dim" data-l></i><i class="vc-dim" data-r></i><i class="vc-win"></i><i class="vc-head"></i>
      <button type="button" class="vc-h" data-h="in" role="slider" aria-label="Start" aria-orientation="horizontal"></button><button type="button" class="vc-h" data-h="out" role="slider" aria-label="End" aria-orientation="horizontal"></button></div>
    ${v.audio?`<div class="vc-row"><button type="button" class="vc-snd" data-snd aria-label="Sound"></button><input type="range" min="0" max="100" step="1" data-vol aria-label="Volume"><output data-vo></output></div>${fixedVolume()?'<p class="vc-note">You’ll hear the new volume in the saved video.</p>':''}`:''}
    <div class="vc-row"><button type="button" class="vc-loop" role="switch" data-loop><span>Loop</span><span class="vc-sw" aria-hidden="true"></span></button>${v.audio?'':'<span class="vc-none">No sound in this video</span>'}${o.onReplace?'<button type="button" class="vc-rep" data-rep>Replace</button>':''}</div></div>`;
  const $=s=>host.querySelector(s), strip=$('.vc-strip'), H={in:$('[data-h="in"]'),out:$('[data-h="out"]')}, head=$('.vc-head'), pc=t=>clamp(t/D,0,1)*100+'%';
  const paint=()=>{ const a=v.in, b=v.out; $('[data-len]').textContent=(Math.round((b-a)*10)/10).toFixed(1)+' s'; $('[data-l]').style.cssText='left:0;width:'+pc(a); $('[data-r]').style.cssText='right:0;left:'+pc(b);
    $('.vc-win').style.cssText=`left:${pc(a)};right:${100-parseFloat(pc(b))}%`; H.in.style.left=pc(a); H.out.style.left=pc(b);
    for(const [k,x,lo,hi] of [['in',a,Math.max(0,b-LIM),b-MIN],['out',b,a+MIN,Math.min(D,a+LIM)]]){ const h=H[k]; h.setAttribute('aria-valuemin',lo.toFixed(1)); h.setAttribute('aria-valuemax',hi.toFixed(1)); h.setAttribute('aria-valuenow',x.toFixed(1)); h.setAttribute('aria-valuetext',x.toFixed(1)+' seconds'); }
    const s=$('[data-snd]'); if(s){ const on=!v.mute&&v.vol!==0; s.innerHTML=on?ON:OFF; s.setAttribute('aria-pressed',String(on)); const n=Math.round((on?v.vol==null?1:v.vol:0)*100); $('[data-vol]').value=n; $('[data-vo]').textContent=on?n+'%':'Off'; }
    $('[data-loop]').setAttribute('aria-checked',String(v.loop!==false)); };
  /* moving an end: at least half a second stays, at most 60 */
  const put=(k,t)=>{ t=Math.round(t*100)/100; if(k==='in') v.in=clamp(t,Math.max(0,v.out-LIM),Math.max(0,v.out-MIN)); else v.out=clamp(t,Math.min(D,v.in+MIN),Math.min(D,v.in+LIM)); return k==='in'?v.in:Math.max(v.in,v.out-.04); };
  const timeAt=e=>{ const r=strip.getBoundingClientRect(); return clamp((e.clientX-r.left)/r.width,0,1)*D; };
  let d=null, look=null;
  strip.addEventListener('pointerdown',e=>{ if(d||e.button>0) return; e.preventDefault(); const h=e.target.closest('.vc-h'), k=h?h.dataset.h:'look'; d={k,id:e.pointerId,off:h?timeAt(e)-v[k]:0,moved:false}; if(h) h.focus({preventScroll:true}); strip.setPointerCapture(e.pointerId); hold(); look=k==='look'?clamp(timeAt(e),v.in,v.out-.04):k==='in'?v.in:v.out-.04; seek(look); });
  strip.addEventListener('pointermove',e=>{ if(!d||e.pointerId!==d.id) return; const t=timeAt(e)-d.off; if(d.k==='look') look=clamp(t,v.in,v.out-.04); else { look=put(d.k,t); d.moved=true; paint(); tell(true); } seek(look); });
  const end=e=>{ if(!d||e.pointerId!==d.id) return; const x=d; d=null; look=null; if(x.moved) tell(false); free(); };
  strip.addEventListener('pointerup',end); strip.addEventListener('pointercancel',end);
  let keyT=0; for(const k of ['in','out']) H[k].addEventListener('keydown',e=>{ const s=e.shiftKey?1:.1, m={ArrowLeft:-s,ArrowDown:-s,ArrowRight:s,ArrowUp:s,PageDown:-1,PageUp:1,Home:-1e9,End:1e9}[e.key]; if(!m) return; e.preventDefault(); e.stopPropagation(); if(!keyT) hold(); look=put(k,v[k]+m); paint(); tell(true); seek(look); clearTimeout(keyT); keyT=setTimeout(()=>{ keyT=0; look=null; tell(false); free(); },700); });
  if(v.audio){ $('[data-snd]').onclick=()=>{ const on=!v.mute&&v.vol!==0; v.mute=on; if(!on&&!v.vol) v.vol=1; paint(); tell(false); if(!on) hear(); };
    $('[data-vol]').oninput=e=>{ v.vol=+e.target.value/100; v.mute=v.vol===0; paint(); tell(true); if(v.vol) hear(); }; $('[data-vol]').onchange=()=>tell(false); }
  $('[data-loop]').onclick=()=>{ v.loop=v.loop===false; paint(); tell(false); };
  if(o.onReplace) $('[data-rep]').onclick=()=>o.onReplace();
  paint();
  const film=$('.vc-film'), r=strip.getBoundingClientRect(), n=clamp(Math.round((r.width||300)/(52*clamp((v.w||9)/(v.h||16),.5,1.4))),5,12);
  /* the strip fills from the left while it reads; what is not there yet shows the picture before it */
  film.innerHTML='<canvas width="1" height="1"></canvas>'.repeat(n); const cell=(i,c)=>{ if(!dead&&film.children[i]) for(let k=i;k<n;k++){ const x=film.children[k]; if(k>i&&x.dataset.own) break; x.width=c.width; x.height=c.height; x.getContext('2d').drawImage(c,0,0); if(k===i) x.dataset.own=1; x.style.opacity=k===i?1:.35; } };
  if(p.el&&p.el.readyState>=2&&p.el.videoWidth){ const c=document.createElement('canvas'), q=104/p.el.videoHeight; c.height=104; c.width=Math.max(1,Math.round(p.el.videoWidth*q)); try{ c.getContext('2d').drawImage(p.el,0,0,c.width,104); cell(0,c); delete film.children[0].dataset.own; film.children[0].style.opacity=.35; }catch(_){} }
  if(V()) V().thumbs(v.id,n,104,cell).then(l=>l.forEach((c,i)=>cell(i,c))).catch(()=>{});
  const go=()=>{ if(dead) return; if(!host.isConnected){ api.destroy(); return; } const t=look!=null?look:p.el?p.el.currentTime:v.in; head.style.left=pc(clamp(t,v.in,v.out)); requestAnimationFrame(go); }; requestAnimationFrame(go);
  const api={set(x){ v={...x}; paint(); },get vid(){ return {...v}; },destroy(){ if(dead) return; dead=true; clearTimeout(keyT); if(keyT||d) free(); }}; return api; }
window.StudioVideoControls={mount};
})();
