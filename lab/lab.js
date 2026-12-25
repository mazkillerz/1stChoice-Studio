/* Lab home: the list of experiments and the boards kept on this device. */
(async function(){
const L=Studio.lab, esc=L.esc, $=id=>document.getElementById(id);
const pv=(w,h,m)=>{ m=m||30; const k=m/Math.max(w,h); return `width:${Math.max(5,Math.round(w*k))}px;height:${Math.max(5,Math.round(h*k))}px`; };
await Studio.useBrand();
if($('lockB')) $('lockB').onclick=()=>{ L.lock(); location.href='../index.html'; };
if(!$('boards')) return;   /* bsr-board: the boards list lives on tools/board.html (Board is a normal tool now) */
const ED=location.pathname.includes('/tools/')?'../lab/board.html':'board.html';
const boards=()=>L.store('lab:boards')||[];
function ago(t){ const s=(Date.now()-t)/1000; if(s<60) return 'just now'; if(s<3600) return Math.round(s/60)+' min ago'; if(s<86400) return Math.round(s/3600)+' h ago'; return new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'}); }
let bq='', bsort=L.store('lab:bsort')||'recent';
$('bSort').value=bsort; $('bSort').onchange=e=>{ bsort=e.target.value; L.store('lab:bsort',bsort); paint(); }; $('bQ').oninput=e=>{ bq=e.target.value.trim().toLowerCase(); paint(); };
/* bc-live: boards shared with the team have their own section (this device's copy when there is one, else the one in the cloud) */
let team=null, C=null;   // team = the team's shared boards, null = not known (signed out, no connection)
const here=b=>b.shared&&(!team||team.some(d=>d.id===b.shared));
async function loadTeam(){ try{ if(!L.cloud||!localStorage.getItem('studio-auth')&&!window.StudioCloud) return; C=await L.cloud(); if(C.session&&!await C.session()) return; team=(await C.designs(Studio.folders.brand().id)).filter(d=>d.tool==='board'&&d.shared_at); paint(); }catch(_){} }
const MORE='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>';
async function paintTeam(){ const own=boards().filter(here), rows=[...own.map(b=>{ const d=(team||[]).find(x=>x.id===b.shared)||{}; return {b,id:b.shared,name:d.name||b.name,by:d.author,at:Math.max(Date.parse(d.updated_at)||0,b.updated||0),thumb:d.thumb_path}; }),...(team||[]).filter(d=>!own.some(b=>b.shared===d.id)).map(d=>({id:d.id,name:d.name,by:d.author,at:Date.parse(d.updated_at)||0,thumb:d.thumb_path}))].filter(r=>!bq||(r.name||'').toLowerCase().includes(bq)).sort((a,b)=>b.at-a.at);
  $('teamSec').hidden=!rows.length; const el=$('teamBoards'); el.innerHTML=rows.map(r=>`<div class="bcard"><a href="${ED}?${r.b?'id='+encodeURIComponent(r.b.id):'design='+encodeURIComponent(r.id)}" class="b-link" style="text-decoration:none;color:inherit"><div class="b-th" data-tt="${esc(r.id)}"></div><div class="b-meta"><b dir="auto">${esc(r.name||'Untitled board')}</b><small dir="auto">${r.by?esc(r.by)+' · ':''}${ago(r.at||Date.now())}</small></div></a><button type="button" class="b-more" data-more="${esc(r.b?r.b.id:'')}" data-team="${esc(r.id)}" aria-label="More for ${esc(r.name||'board')}">${MORE}</button></div>`).join('');
  for(const r of rows){ let u=null; try{ u=r.thumb&&C?await C.fileUrl(r.thumb):null; }catch(_){} if(!u&&r.b) u=await L.idb.get('bthumb:'+r.b.id); const box=el.querySelector(`[data-tt="${CSS.escape(r.id)}"]`); if(u&&box){ const im=new Image(); im.alt=''; im.onerror=async()=>{ const t=r.b&&await L.idb.get('bthumb:'+r.b.id); im.onerror=null; if(t) im.src=t; else im.remove(); }; im.src=u; box.replaceChildren(im); } } }
/* the switch in a board's … sheet */
const swRow=on=>`<div class="act-list set-list"><button type="button" class="act-row set-row" id="shSw" role="switch" aria-checked="${on}"><span class="set-txt"><b>Share with team</b><small>${on?'Switch off and your copy stays with you. The team’s is put away, not deleted.':'Everyone on the team can open and change it.'}</small></span><span class="set-switch" aria-hidden="true"></span></button></div><p class="small status" id="shSt" role="status"></p>`;
function wireSw(d,b,id){ const s=d.querySelector('#shSw'); s.onclick=async()=>{ if(!id){ location.href=ED+'?id='+encodeURIComponent(b.id)+'&share=1'; return; }
    s.disabled=true; const st=d.querySelector('#shSt'); st.textContent='Switching off…';
    try{ C=C||await L.cloud(); if(!await L.ensureMember('Sign in to stop sharing this board.')){ st.textContent=''; s.disabled=false; return; } if(!b) await keepCopy(id); let by=null; try{ const W=window.StudioWho||await Studio.lazy('who'); by=W.author()||null; }catch(_){} await C.shareDesign(id,false,by);
      if(b){ const k='bshare:'+b.id, r=await L.idb.get(k), lk=await L.idb.get('blink:'+b.id); await L.idb.put(k,{...(r||{}),on:false,id,link:lk||null}); await L.idb.put('blink:'+b.id,null); const list=boards(), e=list.find(x=>x.id===b.id); if(e) delete e.shared; L.store('lab:boards',list); }
      if(team) team=team.filter(x=>x.id!==id); d.close(); paint(); }
    catch(e){ s.disabled=false; st.className='small status err'; st.textContent=e&&e.plain?e.message:L.saveText(e); } }; }
/* switching off a board this device doesn't have yet: a copy comes here first, so it stays with someone */
async function keepCopy(id){ const x=await C.getDesign(id), r=x.recipe||{}, imgs=r.imgs||[]; for(let i=0;i<imgs.length;i++) if(r.photoPaths&&r.photoPaths[i]&&!await L.idb.get('bimg:'+imgs[i])) await L.idb.put('bimg:'+imgs[i],await C.download(r.photoPaths[i]));
  await L.idb.put('board:d-'+id,JSON.stringify({...(r.doc||{nodes:[]}),name:x.name,imgs})); await L.idb.put('bshare:d-'+id,{on:false,id,link:null}); const list=boards().filter(b=>b.id!=='d-'+id); list.unshift({id:'d-'+id,name:x.name,created:Date.now(),updated:Date.now()}); L.store('lab:boards',list); }
/* /bc-live */
async function paint(){ paintTeam(); const all=boards().filter(b=>!here(b)); $('bTools').hidden=all.length<4; const el=$('boards');
  const list=all.filter(b=>!bq||(b.name||'').toLowerCase().includes(bq)).sort((a,b)=>bsort==='name'?(a.name||'').localeCompare(b.name||''):bsort==='old'?(a.created||0)-(b.created||0):(b.updated||0)-(a.updated||0));
  if(all.length&&!list.length){ el.innerHTML='<div class="b-empty">No boards match.</div>'; return; }
  if(!list.length){ el.innerHTML='<div class="calm-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12h8M12 8v8"/></svg><b>No boards yet</b><p>A free canvas where every piece stays editable.</p></div>'; return; }
  el.innerHTML=list.map(b=>`<div class="bcard"><a href="${ED}?id=${encodeURIComponent(b.id)}" class="b-link" style="text-decoration:none;color:inherit"><div class="b-th" data-th="${esc(b.id)}"></div><div class="b-meta"><b dir="auto">${esc(b.name||'Untitled board')}</b><small>${b.frames!=null?b.frames+' frame'+(b.frames===1?'':'s')+' · ':''}${ago(b.updated||b.created||Date.now())}</small></div></a><button type="button" class="b-more" data-more="${esc(b.id)}" aria-label="More for ${esc(b.name||'board')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg></button></div>`).join('');
  for(const b of list){ const t=await L.idb.get('bthumb:'+b.id); const box=el.querySelector(`[data-th="${CSS.escape(b.id)}"]`); if(t&&box) box.innerHTML=`<img src="${t}" alt="">`; } }
paint(); loadTeam();
$('newB').onclick=()=>{ const d=L.dialog(`<div class="dlg-body"><h3>New board</h3><p class="small">Start with one frame. You can add frames of any size later.</p>
  <div class="preset-grid">${BD.PRESETS.slice(0,8).map(p=>`<button type="button" class="preset" data-p="${p.id}"><span class="pv" style="${pv(p.w,p.h)}"></span><b>${esc(p.label)}</b><small>${p.w} × ${p.h}</small></button>`).join('')}</div>
  <span class="lbl" style="font:600 11px var(--sans);text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Or a template</span><div class="chips">${BD.TEMPLATES.map(t=>`<button type="button" class="chip" data-t="${t.id}">${esc(t.label)}</button>`).join('')}</div>
  <div class="dlg-actions"><button type="button" class="mini" id="nbNo">Cancel</button></div></div>`,'wide');
  d.querySelector('#nbNo').onclick=()=>d.close();
  d.addEventListener('click',e=>{ const p=e.target.closest('[data-p]'), t=e.target.closest('[data-t]'); if(p) location.href=ED+'?preset='+p.dataset.p; if(t) location.href=ED+'?template='+t.dataset.t; }); };
$('importB').onclick=()=>$('pickBoard').click();
$('pickBoard').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; sessionStorage.setItem('lab:import','1'); importFile(f); };
async function importFile(f){ try{ const d=JSON.parse(await f.text()); if(!d||!d.nodes) throw new Error('That is not a board file.'); const id=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4), map={};
    for(const [old,x] of Object.entries(d.files||{})){ const nid=Math.random().toString(36).slice(2,12); const blob=await (await fetch(x.data)).blob();
      if(old.startsWith('vid:')){ const m=await (await Studio.lazy('video-engine',{global:'StudioVideo'})).add(new File([blob],(x.name||'Video')+'.mp4',{type:x.type||'video/mp4'})); if('vid:'+m.id!==old) map[old]='vid:'+m.id; continue; }   // video everywhere
      await L.idb.put('bimg:'+nid,blob); map[old]=nid; }
    const swap=o=>{ const to=o.a&&o.a.imgId&&map[o.a.imgId]; if(to){ o.a.imgId=to; if(o.a.vid) o.a.vid={...o.a.vid,id:to.slice(4)}; } (o.k||[]).forEach(swap); }; d.nodes.forEach(swap); delete d.files; d.imgs=Object.values(map).filter(v=>!v.startsWith('vid:'));
    await L.idb.put('board:'+id,JSON.stringify(d)); const list=boards(); list.unshift({id,name:d.name||'Imported board',created:Date.now(),updated:Date.now()}); L.store('lab:boards',list); location.href=ED+'?id='+id; }
  catch(err){ const d=L.dialog(`<div class="dlg-body"><h3>Couldn't open it</h3><p class="small">${esc(err.message||'That file could not be read.')}</p><div class="dlg-actions"><button type="button" class="btn" id="ok">OK</button></div></div>`); d.querySelector('#ok').onclick=()=>d.close(); } }
const onMore=e=>{ const m=e.target.closest('[data-more]'); if(!m) return; const b=boards().find(x=>x.id===m.dataset.more), tid=m.dataset.team||null;
  if(!b){ if(!tid) return; const x=(team||[]).find(y=>y.id===tid)||{}, d=L.dialog(`<div class="dlg-body"><h3 dir="auto">${esc(x.name||'Board')}</h3>${swRow(true)}<button type="button" class="link" id="cl">Close</button></div>`); d.querySelector('#cl').onclick=()=>d.close(); wireSw(d,null,tid); return; }
  const d=L.dialog(`<div class="dlg-body"><h3 dir="auto">${esc(b.name||'Untitled board')}</h3><div class="inline"><input type="text" id="rn" dir="auto" maxlength="60" aria-label="Board name"><button type="button" class="mini solid" id="rnGo">Rename</button></div>${swRow(!!tid)}
    <div class="dlg-actions col"><button type="button" class="btn ghost" id="dup">Duplicate</button><button type="button" class="btn danger" id="del">Delete</button></div><button type="button" class="link" id="cl">Close</button></div>`);
  wireSw(d,b,tid); d.querySelector('#rn').value=b.name||''; d.querySelector('#cl').onclick=()=>d.close();
  d.querySelector('#rnGo').onclick=async()=>{ const v=d.querySelector('#rn').value.trim()||'Untitled board'; const list=boards(); const e2=list.find(x=>x.id===b.id); e2.name=v; L.store('lab:boards',list); const raw=await L.idb.get('board:'+b.id); if(raw){ const doc=JSON.parse(raw); doc.name=v; await L.idb.put('board:'+b.id,JSON.stringify(doc)); } d.close(); paint(); };
  d.querySelector('#dup').onclick=async()=>{ const raw=await L.idb.get('board:'+b.id); if(!raw) return; const doc=JSON.parse(raw), id=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4); doc.name=(b.name||'Board')+' copy'; await L.idb.put('board:'+id,JSON.stringify(doc)); const t=await L.idb.get('bthumb:'+b.id); if(t) await L.idb.put('bthumb:'+id,t); const list=boards(); list.unshift({id,name:doc.name,created:Date.now(),updated:Date.now(),frames:b.frames}); L.store('lab:boards',list); d.close(); paint(); };
  d.querySelector('#del').onclick=async ev=>{ const btn=ev.currentTarget; if(!btn.dataset.armed){ btn.dataset.armed='1'; btn.textContent='Tap again to delete for good'; return; }
    const raw=await L.idb.get('board:'+b.id); /* photos may be shared with a duplicate, so only remove ones no other board uses */
    const others=new Set(); for(const o of boards()){ if(o.id===b.id) continue; const r=await L.idb.get('board:'+o.id); if(r){ (JSON.parse(r).imgs||[]).forEach(x=>others.add(x)); } }
    if(raw){ for(const id of (JSON.parse(raw).imgs||[])) if(!others.has(id)) await L.idb.del('bimg:'+id); }
    await L.idb.del('board:'+b.id); await L.idb.del('bthumb:'+b.id); L.store('lab:boards',boards().filter(x=>x.id!==b.id)); d.close(); paint(); }; };
$('boards').addEventListener('click',onMore); $('teamBoards').addEventListener('click',onMore);
})();
