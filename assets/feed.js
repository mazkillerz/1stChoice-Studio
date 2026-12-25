/* Feed preview (2.9.0, brand-agnostic): the Calendar's third view. A phone-shaped 3-column grid like an Instagram profile (tiles 3:4, 2px gaps,
   newest top-left) of the posts and reels from 60 days back to 90 days ahead, so planned ones sit above posted ones like they will on the profile.
   assets/calendar.js hands in what it already has (items, designs, thumb urls); this file only builds the HTML (taps are handled by the calendar: data-open opens the edit sheet).
   2.44.0: planned tiles can be moved: press and hold one (a computer: just drag it) onto another planned tile and the two swap their day and time (drag(), the calendar saves). */
(function(){
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const DAYS_BACK=60, DAYS_AHEAD=90;
function range(base){ base=base||new Date(); const t=new Date(base.getFullYear(),base.getMonth(),base.getDate());
  return [new Date(t.getFullYear(),t.getMonth(),t.getDate()-DAYS_BACK),new Date(t.getFullYear(),t.getMonth(),t.getDate()+DAYS_AHEAD)]; }
/* posts and reels (not stories, not the read-only old log), newest first */
function pick(items,fmtOf){ const [a,b]=range(), lo=iso(a), hi=iso(b);
  return items.filter(x=>!x.legacy&&x.day>=lo&&x.day<=hi&&fmtOf(x)!=='story')
    .sort((p,q)=>((q.day+' '+(q.at||'00:00')).localeCompare(p.day+' '+(p.at||'00:00')))||String(q.id).localeCompare(String(p.id))); }
function html(c){ const list=pick(c.items,c.fmtOf);
  if(!list.length) return `<div class="feed-empty"><b>Nothing planned for your feed yet</b><p>Add a post or a reel and it shows up here, like on your profile.</p><button type="button" class="btn slim" data-add="${c.todayIso}">${c.plus||''}<span>Add a post</span></button></div>`;
  const tile=it=>{ const d=(it.design_ids||[]).map(c.designOf).find(Boolean), posted=it.status==='posted', f=c.fmtOf(it);
    const pic=d&&d.thumb_path?`<img alt="" draggable="false" decoding="async" data-path="${c.esc(d.thumb_path)}"${c.urls[d.thumb_path]?` src="${c.urls[d.thumb_path]}"`:''}>`:`<span class="ft-title" dir="auto">${c.esc(it.title||'Untitled')}</span>`;
    return `<button type="button" class="feed-tile${posted?' posted':' planned'}${d&&d.thumb_path?' has-pic':''}" data-open="${c.esc(it.id)}" data-id="${c.esc(it.id)}" aria-label="${c.esc((it.title||'Untitled')+', '+(posted?'posted':'planned')+' '+c.dayLabel(it.day))}">${pic}${f==='reel'?`<span class="ft-fmt" aria-hidden="true">${(c.fmtIcon&&c.fmtIcon('reel'))||''}</span>`:''}${posted?'':`<span class="feed-badge"><bdi>${c.esc(c.dayLabel(it.day))}</bdi></span>`}${d&&d.thumb_path&&c.badge?c.badge(d):''}</button>`; };
  const nPlan=list.filter(x=>x.status!=='posted').length, coarse=(()=>{ try{ return matchMedia('(pointer:coarse)').matches; }catch(_){ return false; } })();
  const hint=nPlan>1?`<p class="feed-hint">${coarse?'Press and hold a planned post, then drag it onto another to swap their days.':'Drag a planned post onto another to swap their days.'}</p>`:'';
  return `<div class="feed">${hint}<div class="feed-grid">${list.map(tile).join('')}</div></div>`; }
/* 2.44.0: move planned posts. Touch: press and hold a planned tile (320 ms) to lift it, then slide; a mouse: drag at once.
   Let go over another planned tile and o.swap(a,b) runs (the calendar swaps the two days and saves). Posted tiles never move or take a drop.
   One set of listeners per root; while a tile is lifted, page scroll and the Plan tab swipe are held (touchmove preventDefault). */
function drag(root,o){
  if(root.__feedDrag){ root.__feedDrag.o=o; return; } const S={o}; root.__feedDrag=S;
  let src=null, tgt=null, sx=0, sy=0, hold=0, on=false, pid=null, eat=false;
  const planned=el=>el&&el.closest?el.closest('.feed-tile.planned[data-id]'):null, buzz=k=>{ try{ S.o.haptic&&S.o.haptic(k); }catch(_){} };
  function reset(){ clearTimeout(hold); hold=0; if(src){ src.classList.remove('ft-lift'); src.style.transform=''; } if(tgt) tgt.classList.remove('ft-drop'); root.classList.remove('feed-dragging'); src=tgt=null; on=false; pid=null; }
  function lift(){ if(!src) return; on=true; src.classList.add('ft-lift'); root.classList.add('feed-dragging'); buzz('tick'); }
  root.addEventListener('touchmove',e=>{ if(on) e.preventDefault(); },{passive:false});
  root.addEventListener('pointerdown',e=>{ if(e.button>0||src) return; const t=planned(e.target); if(!t||root.querySelectorAll('.feed-tile.planned').length<2) return;
    src=t; sx=e.clientX; sy=e.clientY; pid=e.pointerId; if(e.pointerType!=='mouse') hold=setTimeout(lift,320); });
  root.addEventListener('pointermove',e=>{ if(!src||e.pointerId!==pid) return; const dx=e.clientX-sx, dy=e.clientY-sy;
    if(!on){ if(Math.hypot(dx,dy)<=8) return; if(e.pointerType==='mouse') lift(); else { reset(); return; } }
    e.preventDefault(); src.style.transform='translate('+dx+'px,'+dy+'px) scale(1.06)';
    src.style.pointerEvents='none'; const under=planned(document.elementFromPoint(e.clientX,e.clientY)); src.style.pointerEvents='';
    const n=under&&under!==src?under:null; if(n!==tgt){ if(tgt) tgt.classList.remove('ft-drop'); tgt=n; if(tgt){ tgt.classList.add('ft-drop'); buzz('tick'); } } });
  const end=e=>{ if(!src||(e&&e.pointerId!==pid)) return; const a=src.dataset.id, b=tgt&&tgt.dataset.id, was=on; reset();
    if(was){ eat=true; setTimeout(()=>{ eat=false; },450); if(b) S.o.swap(a,b); } };
  root.addEventListener('pointerup',end); root.addEventListener('pointercancel',e=>{ if(on) end(e); else reset(); });
  root.addEventListener('click',e=>{ if(eat&&e.target.closest&&e.target.closest('.feed-tile')){ e.stopPropagation(); e.preventDefault(); eat=false; } },true);
  root.addEventListener('contextmenu',e=>{ if(planned(e.target)) e.preventDefault(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&on) reset(); });
}
window.StudioFeed={ html, range, pick, drag, DAYS_BACK, DAYS_AHEAD };
})();
