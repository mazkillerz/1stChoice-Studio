/* bc-hub: the Filter sheet (every tag, many at once) of Saved, Templates and Create's template picker. Lazy (Studio.folders.tagSheet).
   StudioTagfilter.open({lists:[tags of each item], picked:[], isPast?(t), count(picked) -> n, noun, dialog, esc, haptic, icons, normText, isMonth(t), monthKey(t), done(picked)})
   Order: months (newest first), then the rest A to Z, then Arabic; ended ones under Past. Closing in any way keeps the choice (done runs once). */
(function(){
'use strict';
const AR=/[\u0600-\u06ff]/;
/* {now:[{t,n}], past:[{t,n}]}: the tags of a list of tag arrays, in the sheet's order */
function order(lists,o){ const m=new Map();
  (lists||[]).forEach(l=>(l||[]).forEach(t=>{ const k=o.normText(t); if(!k) return; const e=m.get(k)||{t,n:0}; e.n++; m.set(k,e); }));
  const by=(a,b)=>o.monthKey(b.t)-o.monthKey(a.t)||AR.test(a.t)-AR.test(b.t)||a.t.localeCompare(b.t,AR.test(a.t)?'ar':'en',{sensitivity:'base',numeric:true}), l=[...m.values()].sort(by);
  return {now:l.filter(x=>!o.isPast(x.t)),past:l.filter(x=>o.isPast(x.t))}; }
function open(o){
  const esc=o.esc, nk=o.normText; let pick=[...(o.picked||[])]; const has=t=>pick.some(x=>nk(x)===nk(t)), L=order(o.lists,o);
  const chip=x=>`<button type="button" class="chip tf-chip" dir="auto" data-t="${esc(x.t)}" aria-pressed="${has(x.t)}"><span>${esc(x.t)}</span> <i>${x.n}</i></button>`;
  const mo=L.now.filter(x=>o.isMonth(x.t)), rest=L.now.filter(x=>!o.isMonth(x.t)), row=l=>l.length?`<div class="chips tf-row">${l.map(chip).join('')}</div>`:'';
  const d=o.dialog(`<div class="dlg-body tf-sheet"><div class="tf-head"><h3 id="tfH">Filter</h3><button type="button" class="link" data-clear>Clear</button></div><div class="tf-list">${row(mo)}${row(rest)}${L.past.length?`<details class="tf-past"${L.past.some(x=>has(x.t))||!L.now.length?' open':''}><summary>Past <i>${L.past.length}</i></summary>${row(L.past)}</details>`:''}</div><button type="button" class="btn" data-ok></button></div>`,'tf-dlg');
  d.setAttribute('aria-labelledby','tfH');
  const sync=()=>{ d.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',String(has(b.dataset.t)))); d.querySelector('[data-clear]').hidden=!pick.length; const n=o.count(pick); d.querySelector('[data-ok]').textContent='Show '+n+' '+o.noun+(n===1?'':'s'); };
  d.addEventListener('click',e=>{ const b=e.target.closest('[data-t]'); e.stopPropagation();
    if(b){ const t=b.dataset.t; pick=has(t)?pick.filter(x=>nk(x)!==nk(t)):[...pick,t]; o.haptic('tick'); sync(); return; }
    if(e.target.closest('[data-clear]')){ pick=[]; o.haptic('tick'); sync(); d.querySelector('[data-ok]').focus({preventScroll:true}); return; }
    if(e.target.closest('[data-ok]')) d.close(); });
  d.addEventListener('close',()=>o.done(pick),{once:true});
  sync(); return d; }
window.StudioTagfilter={open,order};
})();
