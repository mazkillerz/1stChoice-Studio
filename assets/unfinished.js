/* bc-work: #unfinished, every unfinished piece of work: Mine (on this device: boards and designs; and what my other devices report) and
   Team (what teammates' devices report, plus designs in review). Lazy (Studio.lazy('unfinished',{css:1})).
   StudioUnfinished.init(ctx) → {show(), refresh()}. ctx = {root, esc, icons, dialog, toast, haptic, nav, ago, onBack,
   mine():[draft items], thumb(x):Promise, title(x), sub(x) (html), href(x), toolName(t), remove(list) → Promise<bool>, savePictures(list),
   canSave(x), toolIc(tool) (html), team():Promise<{rows,signedOut}>, reviews():[designs], designUrls(paths):Promise, designHref(d), me(), device(), signIn()} */
(function(){
'use strict';
function init(c){
  const root=c.root, esc=c.esc, I=c.icons; let tab='mine', sel=null, mine=[], rows=[], signedOut=false, loaded=false, run=0; const pics={};
  root.classList.add('uf-view');
  root.innerHTML=`<div class="sp-head uf-head"><button type="button" class="sp-back" data-uf-back aria-label="Back">${I.back}</button><div class="sp-title"><h1 tabindex="-1">Unfinished</h1><span class="sp-count"></span></div><button type="button" class="sp-sel" data-uf-sel hidden>Select</button></div>
    <div class="uf-tabs" role="group" aria-label="Whose">${[['mine','Mine'],['team','Team']].map(([k,l])=>`<button type="button" class="chip" data-uf-tab="${k}" aria-pressed="${k==='mine'}">${l} <i></i></button>`).join('')}</div>
    <div class="uf-list" role="list" aria-live="polite"></div>
    <div class="sel-bar uf-bar" role="toolbar" aria-label="Selected work" hidden><button type="button" class="sel-act" id="contSave">${I.download}<span>Save pictures</span></button><button type="button" class="sel-act danger" id="contRm">${I.trash}<span>Remove</span></button></div>`;
  const q=s=>root.querySelector(s), box=q('.uf-list'), bar=q('.uf-bar');
  const me=()=>String(c.me()||'').trim().toLowerCase(), isMe=n=>!!me()&&String(n||'').trim().toLowerCase()===me();
  const row=(id,href,title,who,sub,opt)=>`<div class="uf-row${sel&&sel.has(id)?' picked':''}" role="listitem" data-id="${esc(id)}">${href?`<a class="uf-open" href="${esc(href)}" draggable="false">`:'<button type="button" class="uf-open">'}<span class="uf-pic${opt&&opt.wide?' wide':''}" data-pic="${esc(id)}">${c.toolIc&&opt&&opt.tool?c.toolIc(opt.tool):''}${pics[id]?`<img alt="" src="${esc(pics[id])}">`:''}<span class="uf-tick" aria-hidden="true">${I.check}</span></span><span class="uf-tx"><b dir="auto">${esc(title)}</b><span class="uf-sub"><em class="uf-who${who==='Mine'?' me':''}" dir="auto">${esc(who)}</em> <bdi>${sub}</bdi></span></span>${href?'</a>':'</button>'}${opt&&opt.more?`<button type="button" class="uf-more" data-more="${esc(id)}" aria-label="More for ${esc(title)}">${I.more}</button>`:''}</div>`;
  /* both lists as one kind of item */
  function items(){ const M=mine.map(x=>({id:x.key,at:x.d.at||0,x,html:()=>row(x.key,c.href(x),c.title(x),'Mine',esc(c.toolName(x.tool))+' · '+c.sub(x),{more:1,wide:x.tool==='board',tool:x.tool})})), T=[];
    rows.forEach(r=>{ if(r.device===c.device()) return; const my=isMe(r.author), who=my?'Mine · '+(r.device_name||'another device'):r.author||r.device_name||'Team';
      (my?M:T).push({id:'w:'+r.id,at:+new Date(r.edited_at)||0,r,who,html:()=>{ if(r.thumb) pics['w:'+r.id]=r.thumb; return row('w:'+r.id,null,r.name||c.toolName(r.tool),who,esc(c.toolName(r.tool))+' · '+esc(c.ago(r.edited_at)),{wide:r.tool==='board',tool:r.tool}); }}); });
    c.reviews().forEach(d=>{ const my=isMe(d.author); (my?M:T).push({id:'d:'+d.id,at:+new Date(d.updated_at)||0,d,html:()=>row('d:'+d.id,c.designHref(d),d.name,my?'Mine':d.author||'Team',(d.review==='changes'?'Changes asked':'In review')+' · '+esc(c.ago(d.updated_at)),{tool:d.tool})}); });
    const by=(a,b)=>b.at-a.at; return {mine:M.sort(by),team:T.sort(by)}; }
  let shown=[];
  function paint(){ const L=items(); shown=L[tab]; root.querySelectorAll('[data-uf-tab]').forEach(b=>{ const k=b.dataset.ufTab; b.setAttribute('aria-pressed',String(k===tab)); b.querySelector('i').textContent=k==='team'&&!loaded&&!L.team.length?'':L[k].length; });
    const can=shown.some(i=>i.x), sb=q('[data-uf-sel]'); sb.hidden=!can; q('.sp-count').textContent=tab==='team'?'On their devices, or in review':'';
    box.innerHTML=shown.length?shown.map(i=>i.html()).join(''):`<div class="uf-empty">${tab==='mine'?`<div class="calm-empty">${I.pencil||''}<b>Nothing unfinished</b><p>A story you leave halfway waits here.</p>${c.onNew?'<button type="button" class="btn slim" data-uf-new>Start something</button>':''}</div>`:signedOut?'<p>Sign in to see your team’s work.</p><button type="button" class="btn slim" data-uf-in>Sign in</button>':loaded?'Nothing from the team.':'Loading…'}</div>`;
    sync(); fill(); }
  function sync(){ const on=!!sel, n=on?sel.size:0, sb=q('[data-uf-sel]'), can=shown.filter(i=>i.x); document.body.classList.toggle('selecting',on); root.classList.toggle('uf-sel',on); bar.hidden=!on;
    sb.textContent=on?(n&&n===can.length?'Clear':'Select all'):'Select'; sb.setAttribute('aria-pressed',String(on)); q('h1').textContent=on&&n?n+' selected':on?'Select':'Unfinished';
    const bk=q('[data-uf-back]'); bk.innerHTML=on?I.close:I.back; bk.setAttribute('aria-label',on?'Stop selecting':'Back');
    box.querySelectorAll('.uf-row').forEach(r=>{ const p=on&&sel.has(r.dataset.id), a=r.querySelector('.uf-open'); r.classList.toggle('picked',p); if(on){ a.setAttribute('aria-pressed',String(p)); a.setAttribute('role','button'); } else{ a.removeAttribute('aria-pressed'); a.removeAttribute('role'); } });
    bar.querySelectorAll('button').forEach(b=>{ b.disabled=!n; }); }
  async function fill(){ const put=(id,u)=>{ if(!u) return; pics[id]=u; const el=[...box.querySelectorAll('[data-pic]')].find(e=>e.dataset.pic===id); if(el&&!el.querySelector('img')) el.insertAdjacentHTML('beforeend',`<img alt="" src="${esc(u)}">`); };
    shown.filter(i=>i.x&&!pics[i.id]).forEach(i=>c.thumb(i.x).then(u=>put(i.id,u)).catch(()=>{}));
    const ds=shown.filter(i=>i.d&&!pics[i.id]&&i.d.thumb_path); if(ds.length) try{ const u=await c.designUrls(ds.map(i=>i.d.thumb_path)); ds.forEach(i=>put(i.id,u[i.d.thumb_path])); }catch(_){} }
  const picked=()=>shown.filter(i=>i.x&&sel&&sel.has(i.id)).map(i=>i.x);
  function endSel(back){ if(!sel) return; sel=null; if(!back) c.nav.drop('uf-sel'); sync(); }
  function toggle(id){ const i=shown.find(k=>k.id===id); if(!i||!i.x) return; sel.has(id)?sel.delete(id):sel.add(id); c.haptic('tick'); sync(); }
  async function remove(list){ if(await c.remove(list)) endSel(); refreshMine(); }
  function menu(i){ const x=i.x, bd=x.tool==='board';
    const d=c.dialog(`<div class="dlg-body design-sheet"><h3 dir="auto">${esc(c.title(x))}</h3><div class="act-list"><a class="act-row" href="${esc(c.href(x))}">${I.pencil}<span>Open</span></a>${c.canSave(x)?`<button type="button" class="act-row" data-a="save">${I.download}<span>Save picture</span></button>`:''}<button type="button" class="act-row${bd?'':' danger'}" data-a="rm">${bd?I.check:I.trash}<span>${bd?'Take off this list':'Remove'}</span></button></div><button type="button" class="link" data-a="x">Close</button></div>`,'design-dlg');
    d.addEventListener('click',e=>{ const a=e.target.closest('[data-a]'); if(!a) return; d.close(); if(a.dataset.a==='save') c.savePictures([x]); if(a.dataset.a==='rm') remove([x]); }); }
  /* a teammate's piece: the draft is on their device, so only the picture and where it is */
  function peek(i){ const r=i.r; const d=c.dialog(`<div class="dlg-body uf-peek">${r.thumb?`<img alt="" src="${esc(r.thumb)}">`:''}<h3 dir="auto">${esc(r.name||c.toolName(r.tool))}</h3><p class="small"><bdi>${esc(i.who)}</bdi> · ${esc(c.toolName(r.tool))} · ${esc(c.ago(r.edited_at))}</p><p class="small">Not saved to the team yet, so it opens only on that device${r.device_name?' ('+esc(r.device_name)+')':''}.</p>
      ${r.link_design?`<a class="btn" href="${esc(c.designHref({tool:r.tool,id:r.link_design}))}">Open the saved version</a>`:''}<button type="button" class="link" data-x>Close</button></div>`,'design-dlg'); d.querySelector('[data-x]').onclick=()=>d.close(); }
  root.addEventListener('click',e=>{ const t=e.target; let b;
    if(t.closest('[data-uf-back]')){ if(sel) endSel(); else c.onBack(); return; }
    if((b=t.closest('[data-uf-tab]'))){ if(sel) endSel(); tab=b.dataset.ufTab; c.haptic('tick'); paint(); return; }
    if(t.closest('[data-uf-sel]')){ const can=shown.filter(i=>i.x); if(!sel){ sel=new Set(); c.nav.push('uf-sel',()=>endSel(true)); } else if(sel.size===can.length) sel.clear(); else can.forEach(i=>sel.add(i.id)); c.haptic('tick'); sync(); return; }
    if(t.closest('[data-uf-new]')){ c.onNew(); return; }
    if(t.closest('[data-uf-in]')){ c.signIn().then(ok=>{ if(ok) load(); }); return; }
    if(t.closest('#contSave')){ c.savePictures(picked()); return; } if(t.closest('#contRm')){ remove(picked()); return; }
    if((b=t.closest('[data-more]'))){ const i=shown.find(k=>k.id===b.dataset.more); if(i) menu(i); return; }
    if((b=t.closest('.uf-open'))){ const id=b.closest('.uf-row').dataset.id; if(sel){ e.preventDefault(); toggle(id); return; } const i=shown.find(k=>k.id===id); if(i&&i.r) peek(i); } });
  function refreshMine(){ mine=c.mine(); if(sel) [...sel].forEach(id=>{ if(!mine.some(x=>x.key===id)) sel.delete(id); }); Object.keys(pics).forEach(k=>{ if(!/^[wd]:/.test(k)) delete pics[k]; }); paint(); }
  async function load(){ const my=++run; try{ const r=await c.team(); if(my!==run) return; rows=r.rows||[]; signedOut=!!r.signedOut; }catch(_){ if(my!==run) return; } loaded=true; if(!root.hidden) paint(); }
  return {show(){ refreshMine(); load(); const h=q('h1'); h.focus({preventScroll:true}); },refresh(){ refreshMine(); },leave(){ endSel(); }}; }
window.StudioUnfinished={init};
})();
