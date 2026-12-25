/* Play a finished video, full screen (brand-agnostic): the one viewer behind every play badge (Saved, a design's menu, Peek, the calendar, the team's clips).
   StudioVideoPlay.open({path|url|id, poster, title, actions:[{label,href|run,main}]}) -> the dialog. path = a file of the team, id = a clip of the library.
   Plays with sound (it opens on a tap), loops; tap = pause, the thin line seeks, Back closes. Where the phone refuses to start it, a big play button waits. */
(function(){
'use strict';
const L=()=>window.Studio.lab, esc=s=>L().esc(String(s==null?'':s)), mmss=s=>Math.floor((s||0)/60)+':'+String(Math.floor((s||0)%60)).padStart(2,'0');
const PLAY='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
async function source(o){ if(o.url) return o.url; const C=await L().cloud(); if(o.path) return C.fileUrl(o.path);
  const u=await C.videoProxyUrl(o.id).catch(()=>null); if(u) return u; const V=window.StudioVideo||await window.Studio.lazy('video-engine',{global:'StudioVideo'}); return V.screenUrl(o.id); }
function open(o){ const acts=o.actions||[];
  const d=L().dialog(`<div class="vp-wrap"><div class="vp-top"><b class="vp-name" dir="auto">${esc(o.title||'')}</b><button type="button" class="vp-x" aria-label="Close">${L().ICON.close}</button></div>
    <div class="vp-stage" data-state="load"><video playsinline loop preload="auto"${o.poster?` poster="${esc(o.poster)}"`:''}></video><button type="button" class="vp-tap" aria-label="Pause"><i>${PLAY}</i></button><div class="vp-msg" role="status" hidden><p></p><button type="button" class="mini">Try again</button></div></div>
    <div class="vp-line"><input type="range" min="0" max="1000" step="1" value="0" aria-label="Place in the video" disabled><bdi class="vp-time">0:00</bdi></div>
    ${acts.length?`<div class="vp-acts">${acts.map((a,i)=>a.href?`<a class="${a.main?'btn':'mini'}" href="${esc(a.href)}">${esc(a.label)}</a>`:`<button type="button" class="${a.main?'btn':'mini'}" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>`:''}</div>`,'vp-dlg');
  const $=s=>d.querySelector(s), v=$('video'), st=$('.vp-stage'), tap=$('.vp-tap'), line=$('.vp-line input'), time=$('.vp-time'), msg=$('.vp-msg'); let shut=false, drag=false, was=false, raf=0;
  d.setAttribute('aria-label',o.title?'Video: '+o.title:'Video'); try{ v.load(); }catch(_){}   // still inside the tap: a phone lets this element start with sound later
  const state=s=>{ st.dataset.state=s; tap.setAttribute('aria-label',s==='play'?'Pause':'Play'); };
  const paint=()=>{ const D=v.duration||0; if(D&&!drag) line.value=Math.round(v.currentTime/D*1000); line.style.setProperty('--p',line.value/10+'%'); line.setAttribute('aria-valuetext',mmss(v.currentTime)); const t=mmss(v.currentTime)+(D?' / '+mmss(D):''); if(time.textContent!==t) time.textContent=t; };
  const tick=()=>{ paint(); if(!shut&&!v.paused) raf=requestAnimationFrame(tick); };
  const fail=()=>{ if(shut) return; state('fail'); msg.hidden=false; msg.querySelector('p').textContent=navigator.onLine===false?'You’re offline. The video needs a connection.':'The video didn’t open. Check your connection.'; };
  const play=()=>v.play().then(()=>true,e=>{ if(!shut&&!(e&&e.name==='AbortError')) state('pause'); return false; });
  const start=async()=>{ msg.hidden=true; state('load'); try{ const u=await source(o); if(shut) return; if(!u) throw 0; v.src=u; play(); }catch(_){ fail(); } };
  v.addEventListener('loadedmetadata',()=>{ line.disabled=false; paint(); }); v.addEventListener('playing',()=>{ state('play'); cancelAnimationFrame(raf); tick(); }); v.addEventListener('pause',()=>{ if(!drag&&st.dataset.state==='play') state('pause'); paint(); });
  v.addEventListener('waiting',()=>{ if(!v.paused&&!drag) state('load'); }); v.addEventListener('error',()=>{ if(v.getAttribute('src')) fail(); }); v.addEventListener('seeked',paint);
  tap.onclick=()=>{ if(st.dataset.state==='load'&&v.paused) return; if(v.paused) play(); else v.pause(); };
  line.addEventListener('input',()=>{ if(!drag){ drag=true; was=!v.paused; v.pause(); } if(v.duration) v.currentTime=Math.min(v.duration-.05,line.value/1000*v.duration); paint(); });
  line.addEventListener('change',()=>{ drag=false; if(was) play(); else state('pause'); });
  msg.querySelector('button').onclick=start; $('.vp-x').onclick=()=>d.close();
  d.addEventListener('click',e=>{ const b=e.target.closest('[data-act]'); if(b){ d.close(); acts[+b.dataset.act].run(); } });
  d.addEventListener('keydown',e=>{ if(e.key===' '&&!e.target.closest('button,a,input')){ e.preventDefault(); tap.click(); } });
  d.addEventListener('close',()=>{ shut=true; cancelAnimationFrame(raf); v.pause(); v.removeAttribute('src'); try{ v.load(); }catch(_){} });
  d.tabIndex=-1; d.focus({preventScroll:true}); start(); return d; }
window.StudioVideoPlay={open};
})();
