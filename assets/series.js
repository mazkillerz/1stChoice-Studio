/* Studio content series (bsr-series, 3.57.0). Brand-agnostic. Lazy-loaded (Studio.lazy('series',{css:1})) the first time #series opens,
   or when Templates, Board, Calendar or Ideas ask for it.
   A series (a recurring kind of post) has a page: Make an episode, its Templates, its Asset kit, its History (every episode in order, with
   date and caption, so a topic is never repeated), what is Coming (calendar items + ideas of the series) and a Caption style.
   Data: C.seriesList / getSeries / saveSeries / archiveSeries / seriesItems / setSeries / seriesAddAsset / seriesCover / seriesTemplateFrom.
   StudioSeries.init(ctx) -> {show(id|null), refresh()}; ctx = {root, B, cloud, esc, haptic, icons, dialog, toast, nav, store, normText,
     member(), signIn(), designs(), openSeries(id), onBack(), toolPage(tool), toolName(tool), openPlan(view), planDesign(o)}.
   Other parts: list(brand) (cached in studio:series:<brand>), cached(brand), fillTemplatesRow(el,ctx), boardItems(brand,q),
   picker(o) (one optional row for the calendar sheet and the idea form), chip(sr) (a small chip on calendar items / idea cards). */
(function(){
'use strict';
const S=()=>window.Studio||{};
const ROOT=(document.currentScript&&document.currentScript.src||'').replace(/assets\/series\.js.*$/,'');
const esc0=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SVG=d=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const IC={series:SVG('<rect x="3" y="5" width="7" height="14" rx="2"/><rect x="14" y="5" width="7" height="14" rx="2"/><path d="M10 12h4"/>'),
  back:SVG('<path d="m15 18-6-6 6-6"/>'),plus:SVG('<path d="M12 5v14M5 12h14"/>'),more:SVG('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
  sort:SVG('<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>'),photo:SVG('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
  check:SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),cal:SVG('<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 10h18M8 2.5v4M16 2.5v4"/>'),bulb:SVG('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>')};
const KEY=b=>'studio:series:'+b;
const readCache=b=>{ try{ const v=JSON.parse(localStorage.getItem(KEY(b))||'null'); return Array.isArray(v)?v:[]; }catch(_){ return []; } };
const writeCache=(b,l)=>{ try{ localStorage.setItem(KEY(b),JSON.stringify((l||[]).map(s=>({id:s.id,brand:s.brand,name:s.name,cover_path:s.cover_path||null,cover_design:s.cover_design||null,folder:s.folder||null,sections:s.sections||[],asset_refs:s.asset_refs||[],caption:s.caption||{},sort:s.sort||0,archived_at:s.archived_at||null})))); }catch(_){} };
/* the topic of an episode: the design name after "·" ("Series · topic" → "topic"); a name without one is its own topic */
const topicOf=n=>{ const s=String(n||'').trim(), i=s.search(/[·•]/); return (i>=0?s.slice(i+1):s).trim(); };
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()), todayIso=()=>iso(new Date());
const dayText=v=>{ if(!v) return ''; const d=/^\d{4}-\d{2}-\d{2}$/.test(v)?new Date(v+'T12:00:00'):new Date(v); return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:d.getFullYear()!==new Date().getFullYear()?'numeric':undefined}); };
const firstLine=s=>String(s||'').split(/\r?\n/).find(l=>l.trim())||'';
/* close a sheet, then run fn once its Back step has gone (a dialog's close event comes a moment later; navigating before it lost the new address) */
const closeThen=(dl,fn)=>{ dl.addEventListener('close',()=>setTimeout(fn,0),{once:true}); dl.close(); };
async function cloud(){ const C=window.StudioCloud; if(C) return C; if(S().lab&&S().lab.cloud) return S().lab.cloud(); throw new Error('Not connected'); }
/* the series of a brand: the cached list at once (for search and Home), then the cloud's (cached again). Never throws: [] when offline. */
const inflight={};
function list(brand,o){ if(!brand) return Promise.resolve([]); if(inflight[brand]&&!(o&&o.fresh)) return inflight[brand];
  return inflight[brand]=(async()=>{ try{ const C=await cloud(); if(!C.seriesList) return readCache(brand); const l=await C.seriesList(brand); writeCache(brand,l); return l; }
    catch(_){ return readCache(brand); } finally{ setTimeout(()=>{ delete inflight[brand]; },1500); } })(); }
const cached=brand=>readCache(brand);
/* a picture for a series: its cover photo, else its cover design's picture, else its newest episode's */
async function coverUrls(C,series,designs){ const paths=[], want={};
  series.forEach(s=>{ let p=s.cover_path||null; if(!p&&s.cover_design){ const d=designs.find(x=>x.id===s.cover_design); p=d&&d.thumb_path; } if(!p){ const d=designs.find(x=>x.series_id===s.id); p=d&&d.thumb_path; } if(p){ want[s.id]=p; paths.push(p); } });
  let urls={}; try{ if(paths.length) urls=await C.fileUrls([...new Set(paths)]); }catch(_){}
  const out={}; Object.entries(want).forEach(([id,p])=>{ if(urls[p]) out[id]=urls[p]; }); return out; }

/* ---------- the hub: #series (every series) and #series/<id> (one series) ---------- */
function init(ctx){
  const root=ctx.root, B=ctx.B, esc=ctx.esc||esc0, hap=k=>{ try{ ctx.haptic&&ctx.haptic(k); }catch(_){} }, toast=m=>ctx.toast&&ctx.toast(m), dialog=ctx.dialog;
  const nrm=s=>(ctx.normText||(x=>String(x||'').toLowerCase().trim()))(s);
  let C=null, all=[], cur=null, items=null, order=(ctx.store&&ctx.store('studio:serOrder'))||'old', showArch=false, run=0;
  root.classList.add('ser-view');
  const head=(title,o)=>`<div class="sp-head ser-head"><button type="button" class="sp-back" data-ser-back aria-label="Back">${IC.back}</button>
    <div class="sp-title">${o&&o.cover?`<span class="ser-hcov">${o.cover}</span>`:''}<h1 tabindex="-1" dir="auto">${esc(title)}</h1></div>${o&&o.right||''}</div>`;
  async function ready(){ if(!C) C=await cloud(); return C; }
  const designsNow=async()=>{ try{ const d=ctx.designs&&ctx.designs(); if(d&&d.length) return d; }catch(_){} try{ return await (await ready()).designs(B.id); }catch(_){ return []; } };
  /* every series */
  async function showList(){ const my=++run; cur=null; items=null;
    root.innerHTML=head('Series',{right:`<button type="button" class="mini solid ser-new" data-ser-new>${IC.plus}<span>New series</span></button>`})+'<div class="ser-body" aria-busy="true"><div class="ser-list">'+[0,1].map(()=>'<div class="ser-card sk"></div>').join('')+'</div></div>';
    let l=cached(B.id); paintList(l,{});
    try{ await ready(); l=await C.seriesList(B.id,{all:true}); writeCache(B.id,l.filter(s=>!s.archived_at)); }catch(err){ if(my!==run) return; paintList(l,{},err); return; }
    if(my!==run) return; all=l; paintList(l,{});
    const ds=await designsNow(); if(my!==run) return; const urls=await coverUrls(C,l,ds); if(my!==run) return; paintList(l,urls,null,ds); }
  function paintList(l,urls,err,ds){ const body=root.querySelector('.ser-body'); if(!body) return; body.removeAttribute('aria-busy');
    const live=l.filter(s=>!s.archived_at), arch=l.filter(s=>s.archived_at), n=id=>(ds||[]).filter(d=>d.series_id===id&&d.kind!=='template').length, nt=s=>(ds||[]).filter(d=>d.series_id===s.id&&d.kind==='template').length+kits(s).length;
    const card=s=>`<button type="button" class="ser-card${s.archived_at?' arch':''}" data-ser-open="${esc(s.id)}"><span class="ser-cov">${urls[s.id]||(kits(s)[0]||{}).thumb?`<img alt="" loading="lazy" src="${esc(urls[s.id]||kits(s)[0].thumb)}">`:IC.series}</span><span class="ser-ct"><b dir="auto">${esc(s.name)}</b><small>${ds?(!n(s.id)&&nt(s)?nt(s)+(nt(s)===1?' template':' templates'):n(s.id)===1?'1 episode':n(s.id)+' episodes'):''}${s.archived_at?' · archived':''}</small></span></button>`;
    body.innerHTML=(err&&!l.length?`<p class="small ser-note">${esc(err.message||'Could not load the series. Check your connection.')}</p>`:'')
      +(live.length?`<div class="ser-list">${live.map(card).join('')}</div>`:(!err?`<div class="ser-empty">${IC.series}<p><b>No series yet</b><br>A series keeps a recurring post together: its templates, assets, past episodes and what is coming.</p><button type="button" class="btn" data-ser-new>New series</button></div>`:''))
      +(arch.length?`<button type="button" class="link ser-archl" data-ser-arch aria-expanded="${showArch}">Archived (${arch.length})</button>${showArch?`<div class="ser-list">${arch.map(card).join('')}</div>`:''}`:''); }
  /* one series */
  async function showPage(id){ const my=++run; await ready().catch(()=>{});
    let s=all.find(x=>x.id===id)||cached(B.id).find(x=>x.id===id)||null;
    if(!s&&C){ try{ s=await C.getSeries(id); }catch(_){} } if(my!==run) return;
    if(!s){ root.innerHTML=head('Series')+'<div class="ser-body"><p class="small ser-note">This series could not be found. It may not be on this phone yet: check your connection.</p></div>'; return; }
    cur=s; root.innerHTML=head(s.name,{right:`<button type="button" class="sp-back ser-menu" data-ser-menu aria-label="More for this series" aria-haspopup="dialog">${IC.more}</button>`})+`<div class="ser-body ser-page" aria-busy="true">
      <button type="button" class="btn ser-make" data-ser-make>${IC.plus}<span>Make an episode</span></button>${s.archived_at?'<p class="small ser-note">This series is archived. Its episodes and plans are kept.</p>':''}
      <div id="serSecs"><div class="ser-card sk"></div></div></div>`;
    list(B.id,{fresh:true}).then(l=>{ if(l&&l.length) all=l.concat(all.filter(x=>x.archived_at&&!l.some(y=>y.id===x.id))); });   // the cached list stays fresh (calendar + idea chips, search)
    try{ items=await C.seriesItems(B.id,id); }catch(err){ items={designs:[],calendar:[],ideas:[],err}; } if(my!==run) return; paintPage(); }
  const tpls=()=>(items&&items.designs||[]).filter(d=>d.kind==='template');
  const kits=s=>{ try{ return ctx.kitTemplates?ctx.kitTemplates(s||cur)||[]:[]; }catch(_){ return []; } };   /* bc-work: the brand kit's own templates of this series (brand.js `series`) */
  const eps=()=>(items&&items.designs||[]).filter(d=>d.kind!=='template');
  /* when an episode went out: the day of a posted calendar item that holds it, else the day it was made */
  const postedDay=d=>{ const it=(items.calendar||[]).find(c=>(c.design_ids||[]).includes(d.id)&&c.status==='posted'); return it?it.day:null; };
  function history(){ const ds=eps(), seen=new Set(ds.map(d=>d.id));
    const rows=ds.map(d=>({id:d.id,kind:'design',name:d.name,topic:topicOf(d.name),day:postedDay(d)||String(d.created_at||d.updated_at||'').slice(0,10),posted:!!postedDay(d),thumb:d.thumb_path,caption:firstLine(d.caption)||firstLine((items.calendar||[]).find(c=>(c.design_ids||[]).includes(d.id))?.caption),tool:d.tool}));
    (items.calendar||[]).filter(c=>c.status==='posted'&&!(c.design_ids||[]).some(x=>seen.has(x))).forEach(c=>rows.push({id:c.id,kind:'post',name:c.title||'Posted',topic:topicOf(c.title||''),day:c.day,posted:true,caption:firstLine(c.caption)}));
    rows.sort((a,b)=>String(a.day).localeCompare(String(b.day))); return order==='new'?rows.reverse():rows; }
  function coming(){ const t=todayIso();
    const cal=(items.calendar||[]).filter(c=>c.status!=='posted'&&String(c.day)>=t).map(c=>({kind:'cal',id:c.id,title:c.title||firstLine(c.caption)||'Planned post',day:c.day}));
    const ide=(items.ideas||[]).filter(i=>i.stage!=='posted'&&!i.calendar_id).map(i=>({kind:'idea',id:i.id,title:i.title||firstLine(i.note)||'Idea'}));
    return cal.concat(ide); }
  async function paintPage(){ const s=cur, box=root.querySelector('#serSecs'); if(!box||!s) return; root.querySelector('.ser-page').removeAttribute('aria-busy');
    const T=tpls(), KT=kits(), H=history(), K=coming(), groups=kitGroups(B), refs=s.asset_refs||[], secs=s.sections||[], cap=s.caption||{};
    const secLabel=k=>(groups.find(g=>g.key===k)||{label:k.replace(/^team:/,'')}).label;
    const kitAssets=refs.filter(r=>!/^team:/.test(r)).map(r=>(B.assets||[]).find(a=>a.id===r)).filter(Boolean);
    box.innerHTML=(items.err?`<p class="small ser-note">${esc(items.err.message||'Some of this series could not load.')}</p>`:'')
      +`<section class="ser-sec" aria-labelledby="serTH"><div class="ser-sh"><h2 id="serTH">Templates</h2><button type="button" class="link" data-ser-addtpl>Add</button></div>
        <div class="ser-row">${T.map(d=>`<button type="button" class="ser-tile" data-ser-tpl="${esc(d.id)}"><span class="ser-th" data-thumb="${esc(d.thumb_path||'')}"></span><span dir="auto">${esc(topicOf(d.name)||d.name)}</span></button>`).join('')+KT.map(k=>`<button type="button" class="ser-tile" data-ser-kt="${esc(k.id)}"><span class="ser-th"><img alt="" loading="lazy" src="${esc(k.thumb)}"></span><span dir="auto">${esc(k.title)}</span></button>`).join('')||`<p class="small">No template yet. Add one, or make one from an episode below.</p>`}</div></section>
      <section class="ser-sec" aria-labelledby="serKH"><div class="ser-sh"><h2 id="serKH">Asset kit</h2><button type="button" class="link" data-ser-kit>Edit</button></div>
        <div class="chips ser-kitc">${secs.map(k=>`<span class="chip on" dir="auto">${esc(secLabel(k))}</span>`).join('')}${kitAssets.map(a=>`<span class="chip on" dir="auto">${esc(a.label)}</span>`).join('')}${refs.filter(r=>/^team:/.test(r)).length?`<span class="chip on">${refs.filter(r=>/^team:/.test(r)).length} team pictures</span>`:''}</div>
        ${secs.length||refs.length?'':'<p class="small">Empty. Pick the asset sections this series needs, or add pictures from any editor with “Show all assets”.</p>'}</section>
      <section class="ser-sec" aria-labelledby="serHH"><div class="ser-sh"><h2 id="serHH">History <small>${H.length}</small></h2>${H.length>1?`<button type="button" class="link ser-ord" data-ser-order aria-label="Order: ${order==='new'?'newest first':'oldest first'}">${IC.sort}<span>${order==='new'?'Newest first':'Oldest first'}</span></button>`:''}<button type="button" class="link" data-ser-adddsg>Add</button></div>
        ${H.length?`<ol class="ser-hist">${H.map(h=>`<li class="ser-li"><button type="button" class="ser-ep" ${h.kind==='design'?`data-ser-ep="${esc(h.id)}" data-tool="${esc(h.tool||'')}"`:`data-ser-post="${esc(h.id)}"`}><span class="ser-th" data-thumb="${esc(h.thumb||'')}"></span><span class="ser-et"><b dir="auto">${esc(h.topic||h.name)}</b><small>${esc(dayText(h.day))}${h.posted?' · posted':''}</small>${h.caption?`<span class="ser-cap" dir="auto">${esc(h.caption)}</span>`:''}</span></button>${h.kind==='design'&&ctx.more?`<button type="button" class="ser-epm" data-ser-more="${esc(h.id)}" aria-label="More for ${esc(h.topic||h.name)}">${IC.more}</button>`:''}</li>`).join('')}</ol>`:'<p class="small">No episodes yet. Make the first one above.</p>'}</section>
      <section class="ser-sec" aria-labelledby="serCH"><div class="ser-sh"><h2 id="serCH">Coming</h2><button type="button" class="link" data-ser-plan>Plan one</button></div>
        ${K.length?`<ul class="ser-coming">${K.map(k=>`<li><button type="button" class="ser-cm" data-ser-cm="${k.kind}" data-id="${esc(k.id)}" data-day="${esc(k.day||'')}">${k.kind==='cal'?IC.cal:IC.bulb}<span dir="auto">${esc(k.title)}</span><small>${k.kind==='cal'?esc(dayText(k.day)):'Idea'}</small></button></li>`).join('')}</ul>`:'<p class="small">Nothing planned. Plan one, or pick this series on a calendar post or an idea.</p>'}</section>
      <section class="ser-sec" aria-labelledby="serPH"><div class="ser-sh"><h2 id="serPH">Caption style</h2><button type="button" class="link" data-ser-cap>${cap.format||(cap.hashtags||[]).length?'Edit':'Add'}</button></div>
        ${cap.format||(cap.hashtags||[]).length?`<p class="ser-capst" dir="auto">${esc(cap.format||'')}${(cap.hashtags||[]).length?`<br><span class="muted">${esc(cap.hashtags.join(' '))}</span>`:''}</p>`:'<p class="small">Optional. Each new episode starts with this caption; {topic} becomes the episode’s topic.</p>'}</section>`;
    thumbs(box); }
  async function thumbs(box){ const els=[...box.querySelectorAll('[data-thumb]')].filter(e=>e.dataset.thumb); if(!els.length) return;
    let u={}; try{ u=await C.fileUrls([...new Set(els.map(e=>e.dataset.thumb))]); }catch(_){}
    els.forEach(e=>{ const x=u[e.dataset.thumb]; if(x) e.innerHTML=`<img alt="" loading="lazy" src="${esc(x)}">`; }); }
  const signedIn=async()=>{ try{ if(ctx.member&&ctx.member()) return true; return ctx.signIn?!!(await ctx.signIn()):true; }catch(_){ return false; } };
  /* Make an episode: the series' only template opens in its editor with ?series; several → a small pick; none → the newest episode as a start */
  function openDesign(d,asSeries){ const href=ctx.toolPage(d.tool)+'?design='+encodeURIComponent(d.id)+(asSeries?'&series='+encodeURIComponent(cur.id):'');
    if(S().nav&&S().nav.go) S().nav.go(href); else location.href=href; }
  const openKit=k=>{ const href=k.href+(k.href.includes('?')?'&':'?')+'series='+encodeURIComponent(cur.id); if(S().nav&&S().nav.go) S().nav.go(href); else location.href=href; };
  function make(){ const T=tpls(), KT=kits(); hap('tick');
    if(KT.length){ if(!T.length&&KT.length===1) return openKit(KT[0]);
      return pickSheet('Which template?','',T.map(d=>({id:d.id,name:topicOf(d.name)||d.name,thumb:d.thumb_path,tool:d.tool})).concat(KT.map(k=>({id:k.id,name:k.title,src:k.thumb,kit:k}))),x=>x.kit?openKit(x.kit):openDesign(x,true)); }
    if(T.length===1) return openDesign(T[0],true);
    if(!T.length){ const e=eps()[0]; if(!e) return addTemplate(true);
      return pickSheet('Make an episode','This series has no template yet. Start from the last episode (it opens as it is: tap Save as new), or add a template.',[{id:e.id,name:e.name,thumb:e.thumb_path,tool:e.tool}],d=>openDesign(d,true),{label:'Add a template',run:()=>addTemplate(true)}); }
    pickSheet('Which template?','',T.map(d=>({id:d.id,name:topicOf(d.name)||d.name,thumb:d.thumb_path,tool:d.tool})),d=>openDesign(d,true)); }
  /* a sheet of pictures to pick one from */
  function pickSheet(title,note,list,onPick,extra){ const dl=dialog(`<div class="dlg-body ser-dlg"><div class="ser-dh"><h3 dir="auto">${esc(title)}</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div>${note?`<p class="small">${esc(note)}</p>`:''}
      <div class="ser-pick">${list.map((x,i)=>`<button type="button" class="ser-tile" data-i="${i}"><span class="ser-th" data-thumb="${esc(x.thumb||'')}">${x.src?`<img alt="" loading="lazy" src="${esc(x.src)}">`:''}</span><span dir="auto">${esc(x.name)}</span>${x.sub?`<small>${esc(x.sub)}</small>`:''}</button>`).join('')}</div>
      ${extra?`<button type="button" class="link" data-extra>${esc(extra.label)}</button>`:''}</div>`,'ser-dlgw');
    dl.addEventListener('click',e=>{ if(e.target.closest('[data-x]')){ dl.close(); return; } const b=e.target.closest('[data-i]'); if(b){ const x=list[+b.dataset.i]; closeThen(dl,()=>onPick(x)); return; } if(e.target.closest('[data-extra]')) closeThen(dl,()=>extra.run()); });
    thumbs(dl); return dl; }
  /* Add a template: a team template (it joins the series) or an episode made into a template (a copy; the episode stays) */
  async function addTemplate(thenMake){ if(!(await signedIn())) return; const ds=await designsNow();
    const free=ds.filter(d=>d.kind==='template'&&!d.series_id).slice(0,40), E=eps().slice(0,12);
    const list=[...E.map(d=>({id:d.id,name:topicOf(d.name)||d.name,sub:'Episode → template',thumb:d.thumb_path,tool:d.tool,ep:true})),...free.map(d=>({id:d.id,name:d.name,sub:'Team template',thumb:d.thumb_path,tool:d.tool}))];
    if(!list.length){ toast('No team templates yet. In any editor, Save → “Save as a team template”.'); return; }
    pickSheet('Add a template','A template opens as a new episode every time.',list,async x=>{ try{
        if(x.ep){ await C.seriesTemplateFrom(x.id,cur.id,cur.name+' · template'); toast('Template made from “'+x.name+'”.'); }
        else { await C.setSeries('design',x.id,cur.id); toast('“'+x.name+'” is a template of this series now.'); }
        items=await C.seriesItems(B.id,cur.id); paintPage(); if(thenMake&&tpls().length) make(); }catch(err){ toast(err.message||'Could not add it. Try again.'); } }); }
  /* bc-work: add saved designs (boards too) to this series: tap many, Add. 120 at most are drawn; the search finds the rest */
  async function addDesigns(){ if(!(await signedIn())) return; const s=cur, ds=(await designsNow()).filter(d=>d.kind!=='template'&&d.series_id!==s.id); if(!ds.length){ toast('Every saved design is in this series.'); return; }
    const pick=new Set(); let term='';
    const dl=dialog(`<div class="dlg-body ser-dlg"><div class="ser-dh"><h3>Add designs</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div><input type="search" data-q dir="auto" autocomplete="off" placeholder="Search" aria-label="Search designs"><div class="ser-pick"></div><button type="button" class="btn" data-go disabled>Add</button></div>`,'ser-dlgw'), box=dl.querySelector('.ser-pick'), go=dl.querySelector('[data-go]');
    const paint=()=>{ const l=ds.filter(d=>!term||nrm(d.name).includes(term)).slice(0,120); box.innerHTML=l.map(d=>`<button type="button" class="ser-tile" data-d="${esc(d.id)}" aria-pressed="${pick.has(d.id)}"><span class="ser-th" data-thumb="${esc(d.thumb_path||'')}"></span><span dir="auto">${esc(d.name)}</span></button>`).join('')||'<p class="small">No design with that name.</p>'; thumbs(box); };
    paint(); dl.querySelector('[data-q]').addEventListener('input',e=>{ term=nrm(e.target.value); paint(); });
    dl.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return dl.close(); const b=e.target.closest('[data-d]'); if(b){ const k=b.dataset.d; pick.has(k)?pick.delete(k):pick.add(k); b.setAttribute('aria-pressed',String(pick.has(k))); go.disabled=!pick.size; go.textContent=pick.size?'Add '+pick.size:'Add'; hap('tick'); return; }
      if(e.target.closest('[data-go]')){ const l=ds.filter(d=>pick.has(d.id)); closeThen(dl,()=>ctx.addTo(l,s)); } }); }
  /* Asset kit: the brand kit's asset groups + the team's asset folders, as chips */
  async function editKit(){ if(!(await signedIn())) return; const s=cur; let picked=new Set(s.sections||[]); const groups=await kitGroupsAll(B,C);
    const dl=dialog(`<div class="dlg-body ser-dlg"><div class="ser-dh"><h3>Asset kit</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div>
      <p class="small">Inside this series only these assets show (with “Show all assets” for the rest).</p><div class="chips ser-secs">${groups.map(g=>`<button type="button" class="chip" data-sec="${esc(g.key)}" aria-pressed="${picked.has(g.key)}" dir="auto">${esc(g.label)}</button>`).join('')}</div>
      ${(s.asset_refs||[]).length?`<button type="button" class="link" data-clear>Take out the ${(s.asset_refs||[]).length} pictures added one by one</button>`:''}
      <div class="status" role="status"></div><button type="button" class="btn" data-done>Save kit</button></div>`,'ser-dlgw');
    let clear=false;
    dl.addEventListener('click',async e=>{ if(e.target.closest('[data-x]')) return dl.close(); const c=e.target.closest('[data-sec]'); if(c){ const k=c.dataset.sec; picked.has(k)?picked.delete(k):picked.add(k); c.setAttribute('aria-pressed',String(picked.has(k))); hap('tick'); return; }
      if(e.target.closest('[data-clear]')){ clear=true; e.target.closest('[data-clear]').textContent='They come out when you save'; return; }
      if(e.target.closest('[data-done]')){ try{ cur=await C.saveSeries({id:s.id,sections:[...picked],...(clear?{asset_refs:[]}:{})}); upd(cur); dl.close(); paintPage(); toast('Kit saved.'); }catch(err){ dl.querySelector('.status').textContent=err.message||'Could not save. Try again.'; } } }); }
  async function editCaption(){ if(!(await signedIn())) return; const s=cur, cap=s.caption||{};
    const dl=dialog(`<form class="dlg-body ser-dlg" action="#"><div class="ser-dh"><h3>Caption style</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div>
      <label class="lbl" for="serCapF">Caption</label><textarea id="serCapF" class="cal-ta" rows="4" dir="auto" placeholder="Write the caption. {topic} becomes each episode’s topic.">${esc(cap.format||'')}</textarea>
      <button type="button" class="chip add" data-topic>${IC.plus}<span>{topic}</span></button>
      <label class="lbl" for="serCapH">Hashtags</label><input id="serCapH" type="text" dir="auto" autocomplete="off" placeholder="#one #two" value="${esc((cap.hashtags||[]).join(' '))}">
      <div class="status" role="status"></div><button type="submit" class="btn">Save caption style</button></form>`,'ser-dlgw');
    const f=dl.querySelector('#serCapF');
    dl.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) dl.close(); if(e.target.closest('[data-topic]')){ const a=f.selectionStart||f.value.length; f.value=f.value.slice(0,a)+'{topic}'+f.value.slice(f.selectionEnd||a); f.focus(); } });
    dl.querySelector('form').addEventListener('submit',async e=>{ e.preventDefault(); const tags=[...new Set((dl.querySelector('#serCapH').value.match(/#?[\p{L}\p{N}_]+/gu)||[]).map(t=>t.startsWith('#')?t:'#'+t))];
      try{ cur=await C.saveSeries({id:s.id,caption:{format:f.value.trim(),hashtags:tags}}); upd(cur); dl.close(); paintPage(); toast('Caption style saved.'); }catch(err){ dl.querySelector('.status').textContent=err.message||'Could not save. Try again.'; } }); }
  function upd(s){ const i=all.findIndex(x=>x.id===s.id); if(i>=0) all[i]=s; else all.push(s); writeCache(B.id,all.filter(x=>!x.archived_at)); }
  function menu(){ const s=cur; const dl=dialog(`<div class="dlg-body ser-dlg"><div class="ser-dh"><h3 dir="auto">${esc(s.name)}</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div><div class="act-list">
      <button type="button" class="act-row" data-a="edit">${IC.series}<span>Edit name, cover and folder</span></button>
      <button type="button" class="act-row" data-a="arch">${IC.check}<span>${s.archived_at?'Bring back':'Archive'}</span></button></div>
      <p class="small">Archive hides the series. Its episodes, templates and plans are kept.</p></div>`,'ser-dlgw');
    dl.addEventListener('click',async e=>{ if(e.target.closest('[data-x]')) return dl.close(); const a=e.target.closest('[data-a]'); if(!a) return;
      closeThen(dl,async()=>{ if(a.dataset.a==='edit') return newSeries(s);
        if(!(await signedIn())) return;
        try{ cur=await C.archiveSeries(s.id,!s.archived_at); upd(cur); toast(cur.archived_at?'Archived. Find it under Archived.':'It is back.'); if(cur.archived_at) ctx.onBack(); else paintPage(); }catch(err){ toast(err.message||'Could not change it. Try again.'); } }); }); }
  /* New series (and Edit): one sheet, four short steps: name → cover → asset sections → a template. Done. */
  async function newSeries(edit){ if(!(await signedIn())) return; await ready();
    const ds=await designsNow(), groups=await kitGroupsAll(B,C), F=(S().folders&&S().folders.foldersOf)?S().folders.foldersOf(B):[];
    let step=0, name=edit?edit.name:'', cover=edit?{design:edit.cover_design,path:edit.cover_path}:{}, coverBlob=null, secs=new Set(edit?edit.sections||[]:[]), tpl=null, folder=edit?edit.folder||'':'';
    const recent=ds.filter(d=>d.kind!=='template').slice(0,12), T=ds.filter(d=>d.kind==='template'&&!d.series_id).slice(0,24);
    const steps=edit?['name','cover','sections']:['name','cover','sections','template'];
    const dl=dialog(`<form class="dlg-body ser-dlg ser-new" action="#" novalidate><div class="ser-dh"><h3 id="serNH">${edit?'Edit series':'New series'}</h3><button type="button" class="cs-x" data-x aria-label="Close">×</button></div>
      <ol class="ser-steps" aria-hidden="true">${steps.map((x,i)=>`<li data-st="${i}"></li>`).join('')}</ol><div class="ser-stp"></div><div class="status" role="status"></div>
      <div class="ser-nav"><button type="button" class="link" data-prev hidden>Back</button><button type="submit" class="btn" data-next>Next</button></div></form>`,'ser-dlgw');
    const box=dl.querySelector('.ser-stp'), st=dl.querySelector('.status'), nx=dl.querySelector('[data-next]'), pv=dl.querySelector('[data-prev]');
    let urls={}; C.fileUrls([...new Set([...recent,...T].map(d=>d.thumb_path).filter(Boolean))]).then(u=>{ urls=u||{}; paint(); }).catch(()=>{});
    const th=p=>p&&urls[p]?`<img alt="" loading="lazy" src="${esc(urls[p])}">`:'';
    function paint(){ const k=steps[step]; st.textContent=''; pv.hidden=step===0; dl.querySelectorAll('[data-st]').forEach(l=>l.classList.toggle('on',+l.dataset.st<=step));
      nx.textContent=step===steps.length-1?(edit?'Save':'Done'):(k==='cover'&&!cover.design&&!coverBlob&&!cover.path)||(k==='sections'&&!secs.size)?'Skip':'Next';
      if(k==='name') box.innerHTML=`<label class="lbl" for="serName">Name</label><input id="serName" type="text" dir="auto" maxlength="60" autocomplete="off" placeholder="The series’ name" value="${esc(name)}">
        ${F.length?`<span class="lbl">Saved in</span><div class="chips ser-fold">${['',...F.map(f=>f.name)].map(f=>`<button type="button" class="chip" data-fold="${esc(f)}" aria-pressed="${f===folder}">${esc(f||'By size')}</button>`).join('')}</div>`:''}`;
      if(k==='cover') box.innerHTML=`<span class="lbl">Cover <span class="lbl-opt">optional</span></span><div class="ser-pick">
        <label class="ser-tile ser-photo"><input type="file" accept="image/*" data-file hidden><span class="ser-th">${coverBlob?`<img alt="" src="${esc(URL.createObjectURL(coverBlob))}">`:IC.photo}</span><span>A photo</span></label>
        ${recent.map(d=>`<button type="button" class="ser-tile" data-cov="${esc(d.id)}" aria-pressed="${cover.design===d.id}"><span class="ser-th">${th(d.thumb_path)}</span><span dir="auto">${esc(d.name)}</span></button>`).join('')}</div>`;
      if(k==='sections') box.innerHTML=`<span class="lbl">Asset sections <span class="lbl-opt">optional</span></span><p class="small">Only these show inside the series. You can add more later.</p><div class="chips ser-secs">${groups.map(g=>`<button type="button" class="chip" data-sec="${esc(g.key)}" aria-pressed="${secs.has(g.key)}" dir="auto">${esc(g.label)}</button>`).join('')||'<p class="small">This brand kit lists no asset sections.</p>'}</div>`;
      if(k==='template') box.innerHTML=`<span class="lbl">A template <span class="lbl-opt">optional</span></span><div class="ser-pick">${T.map(d=>`<button type="button" class="ser-tile" data-tpl="${esc(d.id)}" aria-pressed="${tpl===d.id}"><span class="ser-th">${th(d.thumb_path)}</span><span dir="auto">${esc(d.name)}</span></button>`).join('')}</div>
        <button type="button" class="link" data-later>Save one later</button>`;
      const i=box.querySelector('#serName'); if(i) requestAnimationFrame(()=>i.focus()); }
    paint();
    dl.addEventListener('click',e=>{ const t=e.target; if(t.closest('[data-x]')) return dl.close();
      let b=t.closest('[data-cov]'); if(b){ cover={design:cover.design===b.dataset.cov?null:b.dataset.cov}; coverBlob=null; hap('tick'); paint(); return; }
      b=t.closest('[data-sec]'); if(b){ const k=b.dataset.sec; secs.has(k)?secs.delete(k):secs.add(k); hap('tick'); paint(); return; }
      b=t.closest('[data-fold]'); if(b){ name=(box.querySelector('#serName')||{}).value||name; folder=b.dataset.fold; paint(); return; }
      b=t.closest('[data-tpl]'); if(b){ tpl=tpl===b.dataset.tpl?null:b.dataset.tpl; hap('tick'); paint(); return; }
      if(t.closest('[data-later]')){ tpl=null; finish(); return; }
      if(t.closest('[data-prev]')){ step=Math.max(0,step-1); paint(); } });
    dl.addEventListener('change',e=>{ if(e.target.matches('[data-file]')&&e.target.files[0]){ coverBlob=e.target.files[0]; cover={}; paint(); } });
    dl.querySelector('form').addEventListener('submit',e=>{ e.preventDefault();
      if(steps[step]==='name'){ name=(box.querySelector('#serName').value||'').replace(/\s+/g,' ').trim(); if(!name){ st.textContent='Give the series a name.'; box.querySelector('#serName').focus(); return; }
        if(all.concat(cached(B.id)).some(x=>x.id!==(edit&&edit.id)&&!x.archived_at&&nrm(x.name)===nrm(name))){ st.textContent='A series with this name is already there.'; return; } }
      if(step<steps.length-1){ step++; paint(); return; } finish(); });
    let busy=false;
    async function finish(){ if(busy) return; busy=true; nx.disabled=true; st.textContent='Saving…';
      try{ const row={brand:B.id,name,folder:folder||null,sections:[...secs]}; if(edit) row.id=edit.id; else row.sort=all.length+1;
        if(cover.design!==undefined||coverBlob){ row.cover_design=cover.design||null; row.cover_path=cover.path||null; }
        if(coverBlob){ row.id=row.id||(crypto.randomUUID?crypto.randomUUID():undefined); const small=await shrink(coverBlob); row.cover_path=await C.seriesCover(B.id,row.id,small); row.cover_design=null; }
        const s=await C.saveSeries(row); upd(s); if(tpl) await C.setSeries('design',tpl,s.id);
        hap('success'); toast(edit?'Saved.':'Series “'+s.name+'” is ready.');
        closeThen(dl,()=>{ if(edit){ cur=s; root.querySelector('h1').textContent=s.name; paintPage(); } else ctx.openSeries(s.id); }); }
      catch(err){ busy=false; nx.disabled=false; st.textContent=err.message||'Could not save. Try again.'; } } }
  function plan(){ const s=cur, cap=captionFor(s,'');
    if(ctx.planDesign) ctx.planDesign({title:s.name,caption:cap?[cap.caption,cap.tags.join(' ')].filter(Boolean).join('\n\n'):'',series_id:s.id}).then(it=>{ if(it){ C.seriesItems(B.id,s.id).then(x=>{ items=x; paintPage(); }).catch(()=>{}); } }); }
  /* taps */
  root.addEventListener('click',async e=>{ const t=e.target; let b;
    if(t.closest('[data-ser-back]')){ ctx.onBack(); return; }
    if(t.closest('[data-ser-new]')){ newSeries(); return; }
    if((b=t.closest('[data-ser-open]'))){ hap('tick'); ctx.openSeries(b.dataset.serOpen); return; }
    if(t.closest('[data-ser-arch]')){ showArch=!showArch; paintList(all,{}); coverUrls(C,all,await designsNow()).then(u=>paintList(all,u,null,ctx.designs&&ctx.designs())); return; }
    if(!cur) return;
    if(t.closest('[data-ser-make]')){ make(); return; }
    if(t.closest('[data-ser-adddsg]')){ addDesigns(); return; }
    if((b=t.closest('[data-ser-more]'))){ ctx.more(b.dataset.serMore,(items.designs||[]).find(d=>d.id===b.dataset.serMore)); return; }
    if((b=t.closest('[data-ser-kt]'))){ const k=kits().find(x=>x.id===b.dataset.serKt); if(k) openKit(k); return; }
    if(t.closest('[data-ser-menu]')){ menu(); return; }
    if((b=t.closest('[data-ser-tpl]'))){ const d=tpls().find(x=>x.id===b.dataset.serTpl); if(d) openDesign(d,true); return; }
    if((b=t.closest('[data-ser-ep]'))){ const d=eps().find(x=>x.id===b.dataset.serEp); if(d) openDesign(d,false); return; }
    if((b=t.closest('[data-ser-post]'))||(b=t.closest('[data-ser-cm]'))){ if(ctx.openPlan) ctx.openPlan(b.dataset.serCm==='idea'?'ideas':'calendar',{day:b.dataset.day||null,id:b.dataset.id||b.dataset.serPost}); return; }
    if(t.closest('[data-ser-order]')){ order=order==='new'?'old':'new'; if(ctx.store) ctx.store('studio:serOrder',order); paintPage(); return; }
    if(t.closest('[data-ser-addtpl]')){ addTemplate(); return; }
    if(t.closest('[data-ser-kit]')){ editKit(); return; }
    if(t.closest('[data-ser-cap]')){ editCaption(); return; }
    if(t.closest('[data-ser-plan]')){ plan(); return; } });
  const api={ show(id){ if(id) showPage(id); else showList(); const h=root.querySelector('h1'); if(h) h.focus({preventScroll:true}); }, refresh(){ if(cur) showPage(cur.id); else showList(); }, /* bc-work: read again without a flash */ reload(){ if(!cur||!C) return showList(); const my=++run, id=cur.id; C.seriesItems(B.id,id).then(x=>{ if(my===run&&cur&&cur.id===id){ items=x; paintPage(); } }).catch(()=>{}); }, get id(){ return cur&&cur.id; } };
  return api; }

/* a photo for the cover: at most 720 px wide, JPEG */
async function shrink(blob){ try{ const bm=await createImageBitmap(blob), k=Math.min(1,720/bm.width), c=document.createElement('canvas'); c.width=Math.round(bm.width*k); c.height=Math.round(bm.height*k);
  c.getContext('2d').drawImage(bm,0,0,c.width,c.height); return await new Promise(r=>c.toBlob(b=>r(b||blob),'image/jpeg',.86)); }catch(_){ return blob; } }
/* the asset sections a series can pick: the brand kit's asset groups (listed ones) + the team's asset folders ('team:<folder>') */
function kitGroups(B){ const seen=new Set(), out=[]; ((B&&B.assets)||[]).filter(a=>!a.hidden).forEach(a=>{ const g=a.group||'Brand'; if(!seen.has(g)){ seen.add(g); out.push({key:g,label:g}); } }); return out; }
async function kitGroupsAll(B,C){ const out=kitGroups(B); try{ if(C&&C.teamAssetsReady&&await C.teamAssetsReady()){ const rows=await C.teamAssets(B.id); const f=[...new Set(rows.map(r=>r.folder||''))];
  f.forEach(x=>out.push({key:'team:'+x,label:x?'Team · '+x:'Team pictures'})); } }catch(_){} return out; }
/* a series' caption for a new episode: {caption, tags} with {topic} filled in, or null */
function captionFor(s,name){ const c=s&&s.caption||{}, f=String(c.format||''), tags=Array.isArray(c.hashtags)?c.hashtags:[]; if(!f.trim()&&!tags.length) return null;
  return {caption:f.replace(/\{topic\}/gi,topicOf(name)).replace(/[ \t]+\n/g,'\n').trim(),tags:[...tags]}; }

/* ---------- Templates page: one row of series at the top (#tplSeries). ctx: {B, esc?, open(id)} ---------- */
async function fillTemplatesRow(el,ctx){ if(!el) return; ctx=ctx||{}; const B=ctx.B||(S().folders&&S().folders.brand&&S().folders.brand()); if(!B) return; const esc=ctx.esc||esc0;
  const open=id=>ctx.open?ctx.open(id):(location.href=ROOT+'index.html#series/'+encodeURIComponent(id));
  const paint=(l,urls)=>{ el.hidden=!l.length; el.classList.add('ser-tplrow');
    el.innerHTML=l.length?`<div class="ser-sh"><h2>Series</h2><a class="link" href="${ROOT}index.html#series" data-ser-all>All series</a></div><div class="ser-row">${l.map(s=>`<button type="button" class="ser-tile" data-ser-open="${esc(s.id)}"><span class="ser-th">${urls[s.id]?`<img alt="" loading="lazy" src="${esc(urls[s.id])}">`:IC.series}</span><span dir="auto">${esc(s.name)}</span></button>`).join('')}</div>`:''; };
  paint(cached(B.id),{});
  if(!el._serOn){ el._serOn=1; el.addEventListener('click',e=>{ const b=e.target.closest('[data-ser-open]'); if(b){ e.preventDefault(); open(b.dataset.serOpen); return; } const a=e.target.closest('[data-ser-all]'); if(a&&ctx.openAll){ e.preventDefault(); ctx.openAll(); } }); }
  const l=await list(B.id); let urls={}; try{ const C=await cloud(); const ds=ctx.designs?ctx.designs():[]; urls=await coverUrls(C,l,ds||[]); }catch(_){} paint(l,urls); }

/* ---------- Board (Add from Studio → Series tab): every series' templates, episodes and kit assets ---------- */
async function boardItems(brand,q){ const C=await cloud(), l=await list(brand), out=[], B=(S().folders&&S().folders.brand&&S().folders.brand())||null, n=s=>(S().normText||(x=>String(x||'').toLowerCase()))(s);
  for(const s of l){ let it={designs:[]}; try{ it=await C.seriesItems(brand,s.id); }catch(_){}
    it.designs.forEach(d=>out.push({name:d.kind==='template'?'Template · '+(topicOf(d.name)||d.name):topicOf(d.name)||d.name,series:s.name,thumbPath:d.thumb_path,design:d}));
    (s.asset_refs||[]).forEach(r=>{ if(/^team:/.test(r)) return; const a=B&&(B.assets||[]).find(x=>x.id===r); if(a) out.push({name:a.label,series:s.name,thumb:S().lab&&S().lab.assetPrevUrl?S().lab.assetPrevUrl(a):null,asset:a}); }); }
  const paths=[...new Set(out.map(x=>x.thumbPath).filter(Boolean))]; let urls={}; try{ if(paths.length) urls=await C.fileUrls(paths); }catch(_){}
  out.forEach(x=>{ if(x.thumbPath){ x.thumb=urls[x.thumbPath]||null; delete x.thumbPath; } });
  const k=n(q||''); return k?out.filter(x=>n(x.name+' '+x.series).includes(k)):out; }

/* ---------- Calendar sheet + idea form: one optional row of series chips. o: {brand, value, esc?, onChange(id|null)} -> {html, mount(el), value()} ---------- */
function picker(o){ let v=o.value||null; const esc=o.esc||esc0, l=()=>cached(o.brand);
  const html=()=>l().length?`<div class="field ser-pk"><span class="lbl" id="serPkL">Series <span class="lbl-opt muted">optional</span></span><div class="chips" role="group" aria-labelledby="serPkL">${l().map(s=>`<button type="button" class="chip" data-ser-pk="${esc(s.id)}" aria-pressed="${s.id===v}" dir="auto">${esc(s.name)}</button>`).join('')}</div></div>`:'';
  let el=null; const api={html,value:()=>v,mount(x){ el=x; if(!x) return api; x.addEventListener('click',e=>{ const b=e.target.closest('[data-ser-pk]'); if(!b||!x.contains(b)) return; v=v===b.dataset.serPk?null:b.dataset.serPk;
    x.querySelectorAll('[data-ser-pk]').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.serPk===v))); if(o.onChange) o.onChange(v); }); return api; }};
  return api; }
/* a small chip with the series' name (calendar items, idea cards) */
function chip(brand,id,esc){ if(!id) return ''; const s=cached(brand).find(x=>x.id===id); return s?`<span class="ser-chip" dir="auto">${(esc||esc0)(s.name)}</span>`:''; }

window.StudioSeries={init,list,cached,topicOf,captionFor,kitGroups,kitGroupsAll,fillTemplatesRow,boardItems,picker,chip,ICON:IC.series};
})();
