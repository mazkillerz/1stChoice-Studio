/* Studio Templates library (brand-agnostic). A calm, Photos-style browser for templates: a header, category chips that stick to the top,
   and a grid of preview cards. The page hands in the data and helpers:
   StudioTemplates.init({root,folders,entries,onOpen,onBack,teamNote,esc,haptic,store,icons,favKey?,recent?,used?,tags?,isPast?}) -> {show(cat?),refresh(),cat,favs,recent}.
   bsr-tpl (3.55.0): the chips are the brand's fixed folders (the same as Saved): All + each folder that holds templates. Entry = {id,folder,
   tags[],team?,...}; the tags are in the Filter sheet (bc-hub; tags = Studio.folders: tagMatch, tagsIn, tagUI, tagSheet). Top of All:
   one Recent row (recent(): used + favourites, most used first), then a short section per folder.
   cat (show/restore/the getter) = 'Folder' or 'Folder\nTag\nTag…' ('all\nTag': every folder, one tag).
   Entry = {id,cat,catLabel?,title,sub,thumb,shape:'story'|'post'|'square'|'circle',href,badge?,keys?,video?,dur?} (catLabel: a chip of its own when cat is not a known one) (video: a play glyph on the preview; dur: seconds, shown as "Video · 10 s"). Uses only the tokens from studio.css; classes are tp-*.
   Favourites + Recently used (since 1.16.0): with favKey/recentKey each card gets a star, All starts with a Favourites section and a
   Recently used row (only when they have something), and a category puts its favourites first. Both are lists of entry ids kept by `store`
   (per device); StudioTemplates.mark(store,key,id,max) is the shared "put this id first" helper (Create's picker writes the same keys). */
(function(){
'use strict';
const AR={story:1.7778,post:1.25,square:1,circle:1};   /* height / width of each preview shape */
const KEY='studio:tplCat2', SHAPES=['story','post','square','circle'], MORE={id:'more',label:'More'}, RECENT_MAX=10;
/* a stored list of ids: always an array of strings, never throws */
const ids=(store,key)=>{ if(!store||!key) return []; try{ const v=store(key); return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x):[]; }catch(_){ return []; } };
/* put an id first in a stored list (dedupe, cap); on=false takes it out */
function mark(store,key,id,max,on){ if(!store||!key||!id) return []; const l=ids(store,key).filter(x=>x!==id); if(on!==false) l.unshift(String(id)); const out=max?l.slice(0,max):l; try{ store(key,out); }catch(_){} return out; }
const SVG=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
/* used when the page has no icon of its own */
const LENS='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const FB={back:SVG('<path d="m15 18-6-6 6-6"/>'),template:SVG('<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18"/><path d="M9 9v12"/>')};
const STAR='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6L12 17l-5.38 2.85 1.03-6L3.3 9.6l6-.9z"/></svg>';
/* a video template: a small play glyph on the preview, and "Video · 10 s" on the line under the title */
const PLAY='<span class="tp-vid" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg></span>';
const secs=e=>{ const n=Math.round(+e.dur); return e.video&&n>0?n:0; };
let cur=null;

function make(o){
  const root=o.root;
  const esc=o.esc||(s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const ic=k=>(o.icons&&o.icons[k])||FB[k]||'', hap=k=>{ try{ o.haptic&&o.haptic(k); }catch(_){} };
  const rd=()=>{ try{ const v=o.store&&o.store(KEY); return typeof v==='string'&&v?v:''; }catch(_){ return ''; } };
  const wr=v=>{ try{ o.store&&o.store(KEY,v); }catch(_){} };
  const reduce=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
  const ac=new AbortController(), on=(t,ev,fn,opt)=>t.addEventListener(ev,fn,Object.assign({signal:ac.signal},opt));
  /* folders (names); an older page may still hand in cats [{id,label}] with entries {cat} */
  const cats=[{id:'all',label:'All'}].concat(Array.isArray(o.folders)?o.folders.filter(Boolean).map(f=>({id:String(f),label:String(f)})):(Array.isArray(o.cats)?o.cats:[]).filter(c=>c&&c.id&&c.id!=='all').map(c=>({id:String(c.id),label:String(c.label==null?c.id:c.label)})));
  const split=v=>{ const p=String(v||'').split('\n'), r=p.slice(1).filter(Boolean); return {c:p[0]||'all',t:r.filter(x=>x[0]!=='?'),q:(r.find(x=>x[0]==='?')||'').slice(1)}; };   // a line that starts with ? is the search (3.67.0; for Back, never stored)
  let data=null, loading=false, loadId=0, cat=split(rd()).c, tags=split(rd()).t, find='', findT=0, shown=[], noteAct=null, swapT=0, say=0, allY=0;   /* allY: where All was scrolled to when a folder or tag was opened */
  const useFav=!!o.favKey, favs=()=>ids(o.store,o.favKey), recents=()=>{ try{ return o.recent?o.recent():ids(o.store,o.recentKey); }catch(_){ return []; } };
  const isPast=t=>{ try{ return !!(o.isPast&&o.isPast(t)); }catch(_){ return false; } };
  const T=o.tags||null, match=(e,p)=>!T||T.tagMatch(e.tags,p||tags);
  const isFav=id=>useFav&&favs().includes(id);
  /* the entries behind a list of ids, in that order (ids that no longer exist are skipped) */
  const pickIds=l=>{ if(!data) return []; const m=new Map(data.map(e=>[e.id,e])); return l.map(id=>m.get(id)).filter(Boolean); };
  /* favourites first, otherwise the brand kit's order */
  const favFirst=list=>{ if(!useFav) return list; const f=new Set(favs()); return list.filter(e=>f.has(e.id)).concat(list.filter(e=>!f.has(e.id))); };

  /* ---- the frame of the page; built once, the parts below are redrawn ---- */
  root.classList.add('tp');
  root.innerHTML=`<div class="tp-head"><div class="tp-in">
      <button type="button" class="tp-back" aria-label="Back to home">${ic('back')}</button><h1 class="tp-ttl">Templates</h1><button type="button" class="sp-find" data-find-open aria-label="Search templates" title="Search templates (/)" aria-expanded="false">${LENS}</button><button type="button" class="tf-btn" data-tf-open aria-haspopup="dialog" hidden></button>
    </div><div class="tp-in tp-find" role="search" hidden><div class="sp-find-row"><label class="sp-find-box"><span class="sr-only">Search templates</span>${LENS}<input type="search" dir="auto" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search templates"><button type="button" class="sp-find-clr" data-find-clr aria-label="Clear" hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></label><button type="button" class="link sp-find-x" data-find-x>Cancel</button></div></div></div>
    <div class="tp-bar"><div class="tp-chips" role="group" aria-label="Folders"></div></div>
    <div class="tp-in"><div class="tf-line" hidden></div><div class="tp-recentbox"></div><div class="tp-body"></div></div>
    <div class="tp-sr" role="status" aria-live="polite"></div>`;
  const q=s=>root.querySelector(s), ui={head:q('.tp-head'),bar:q('.tp-bar'),chips:q('.tp-chips'),fbtn:q('.tf-btn'),fline:q('.tf-line'),recent:q('.tp-recentbox'),body:q('.tp-body'),sr:q('.tp-sr'),fopen:q('[data-find-open]'),frow:q('.tp-find'),fin:q('.tp-find input'),fclr:q('[data-find-clr]')};
  /* 3.67.0: search in Templates: title, the line under it, folder, tags and the kit's extra words; every typed word must be there (Arabic folded like everywhere) */
  const norm=s=>{ const f=o.norm||(window.Studio&&Studio.normText); return f?f(String(s||'')):String(s||'').toLowerCase(); };
  const hit=e=>{ const w=norm(find).split(/\s+/).filter(Boolean); if(!w.length) return true; if(e._h==null) e._h=norm([e.title,e.sub,e.cat,(e.tags||[]).join(' '),e.keys,e.video?'video reel':''].filter(Boolean).join(' ')); return w.every(x=>e._h.includes(x)); };

  /* ---- data ---- */
  const normal=l=>(Array.isArray(l)?l:[]).filter(e=>e&&typeof e==='object').map(e=>Object.assign({},e,{cat:String(e.folder!=null?e.folder:e.cat!=null?e.cat:''),tags:Array.isArray(e.tags)?e.tags.map(String):[],shape:SHAPES.includes(e.shape)?e.shape:'story'}));
  const known=()=>new Set(cats.map(c=>c.id));
  function addCats(){}   // folders are fixed (the brand's list); an entry in a folder that is not listed shows under More in All
  const countOf=id=>!data?0:id==='all'?data.length:data.filter(e=>e.cat===id).length;
  const chipsNow=()=>cats.filter(c=>c.id==='all'||countOf(c.id)>0);
  const inCat=c0=>!data?[]:c0==='all'?data:data.filter(e=>e.cat===c0);
  const filtered=()=>curCat()!=='all'||!!tags.length||!!find.trim();
  const valid=id=>chipsNow().some(c=>c.id===id);
  const curCat=()=>!data||valid(cat)?cat:'all';
  const key=full=>[curCat(),...tags,...(full===true&&find.trim()?['?'+find.trim()]:[])].join('\n');
  const plural=n=>n+(n===1?' template':' templates');
  const note=()=>{ try{ const n=o.teamNote&&o.teamNote(); return n&&n.text?n:null; }catch(_){ return null; } };

  /* ---- drawing ---- */
  function card(e,i){
    const t=String(e.title==null?'':e.title), s=e.sub==null?'':String(e.sub), k=shown.push(e)-1;
    const img=e.thumb?`<img class="tp-img" src="${esc(e.thumb)}" alt="" loading="lazy" decoding="async" draggable="false">`:'';
    /* the badge sits on the line under the title, never on the preview (it used to cover the headline of post previews) */
    const badge=e.badge?`<span class="tp-badge">${esc(e.badge)}</span>`:'';
    const fav=useFav&&e.id!=null, on=fav&&isFav(String(e.id));
    const star=fav?`<button type="button" class="tp-star" data-fav="${esc(e.id)}" aria-pressed="${on}" aria-label="${esc('Favourite: '+t)}" title="${on?'Remove from favourites':'Add to favourites'}">${STAR}</button>`:'';
    const more=e.team&&o.more?`<button type="button" class="tp-more" data-more="${esc(e.id)}" aria-label="${esc('More for '+t)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>`:'';   // bc-work: a team template's menu (Move to, Rename…)
    /* dir="auto" on the text block: the title decides, so title and line below always start on the same side */
    return `<li class="tp-li${fav?' tp-fav':''}" role="listitem"${fav?` style="--ar:${AR[e.shape]||AR.story}"`:''}><a class="tp-card" href="${esc(e.href||'#')}" data-i="${k}" style="--i:${Math.min(i,14)}"><span class="tp-frame tp-${e.shape} ${e.thumb?'tp-wait':'tp-none'}"><span class="tp-ph" aria-hidden="true">${ic('template')}</span>${img}${e.video?PLAY:''}</span><span class="tp-tx" dir="auto"><span class="tp-t">${esc(t)}</span>${s||badge||e.video?`<span class="tp-s">${badge}${e.video?'Video'+(s||secs(e)?' · ':''):''}${esc(s)}${secs(e)?(s?' · ':'')+'<bdi>'+secs(e)+' s</bdi>':''}</span>`:''}</span></a>${star}${more}</li>`;
  }
  const grid=(list,peek)=>`<ul class="tp-grid${peek?' tp-peek':''}" role="list">${list.map(card).join('')}</ul>`;
  /* Recently used: one calm row of small previews, title only */
  function mini(e){
    const t=String(e.title==null?'':e.title), k=shown.push(e)-1;
    const img=e.thumb?`<img class="tp-img" src="${esc(e.thumb)}" alt="" loading="lazy" decoding="async" draggable="false">`:'';
    return `<li class="tp-li" role="listitem"><a class="tp-card tp-mini" href="${esc(e.href||'#')}" data-i="${k}" aria-label="${esc([t,e.video?'Video':'',e.sub].filter(Boolean).join(', '))}"><span class="tp-frame tp-${e.shape} ${e.thumb?'tp-wait':'tp-none'}"><span class="tp-ph" aria-hidden="true">${ic('template')}</span>${img}${e.video?PLAY:''}</span><span class="tp-mt" dir="auto">${esc(t)}</span></a></li>`;
  }
  const recentRow=list=>`<ul class="tp-recent" role="list">${list.map(mini).join('')}</ul>`;
  function noteHtml(n){
    noteAct=n.action&&n.action.run?n.action:null;
    return `<div class="tp-note"><p class="tp-nt" dir="auto">${esc(n.text)}</p>${n.action&&n.action.label?`<button type="button" class="mini tp-na">${esc(n.action.label)}</button>`:''}</div>`;
  }
  const emptyHtml=()=>`<div class="tp-empty"><span class="tp-ei" aria-hidden="true">${ic('template')}</span><p>No templates here yet.</p></div>`;
  const noneHtml=wide=>`<div class="tp-empty"><span class="tp-ei" aria-hidden="true">${LENS}</span><p dir="auto">No template for “${esc(find.trim())}”${wide?' here':''}.</p>${wide?'<button type="button" class="btn slim" data-find-all>Search all templates</button>':''}</div>`;
  const skeleton=()=>`<ul class="tp-grid" aria-hidden="true">${'<li class="tp-li"><span class="tp-frame tp-story tp-wait"></span><span class="tp-tx"><span class="tp-bone"></span><span class="tp-bone short"></span></span></li>'.repeat(6)}</ul>`;
  const PEEK=5;   // 2.83.0: cards per folder in All (the CSS shows whole rows: 4 on a phone, 3 or 5 on wider screens)
  const sec=(c,list,body,noCount,see)=>`<section class="tp-sec" data-cat="${esc(c.id)}"><div class="tp-hrow"><h2 class="tp-h"><span>${esc(c.label)}</span>${list.length&&!noCount?`<span class="tp-n">${list.length}</span>`:''}</h2>${see?`<button type="button" class="link tp-see" data-see="${esc(c.id)}" aria-label="See all ${list.length} ${esc(c.label)}">See all</button>`:''}</div>${body}</section>`;

  function drawChips(){
    const keep=ui.chips.scrollLeft, c0=curCat();
    ui.chips.removeAttribute('aria-busy');
    if(loading){ ui.chips.setAttribute('aria-busy','true'); ui.chips.innerHTML='<span class="tp-pill" style="width:72px"></span><span class="tp-pill" style="width:104px"></span><span class="tp-pill" style="width:96px"></span><span class="tp-pill" style="width:88px"></span>'; return; }
    ui.chips.innerHTML=chipsNow().map(c=>{ const n=countOf(c.id); return `<button type="button" class="tp-chip" data-id="${esc(c.id)}" aria-pressed="${c.id===c0}"><span class="tp-cl">${esc(c.label)}</span>${n?`<span class="tp-cn">${n}</span>`:''}</button>`; }).join('');
    ui.chips.scrollLeft=keep;
  }
  /* the Filter button and the line that says what is on; a tag nothing in the folder has goes */
  function drawTags(){
    if(loading||!data||!T){ if(T) T.tagUI(ui.fbtn,ui.fline,[],false); return; }
    const l=inCat(curCat()).map(e=>e.tags); tags=T.tagsIn(l,tags); T.tagUI(ui.fbtn,ui.fline,tags,l.some(x=>x.length));
  }
  function drawBody(anim){
    shown=[]; noteAct=null; const c0=curCat(); let html='', rec='';
    drawTags();
    ui.body.removeAttribute('aria-busy');
    if(filtered()) root.setAttribute('data-filtered',''); else root.removeAttribute('data-filtered');
    if(loading){ ui.body.setAttribute('aria-busy','true'); html=skeleton(); }
    else if(!filtered()){
      const kn=known(), groups=cats.filter(c=>c.id!=='all').map(c=>({c,list:favFirst(data.filter(e=>e.cat===c.id))}));
      const rest=data.filter(e=>!kn.has(e.cat)); if(rest.length) groups.push({c:MORE,list:rest});
      /* one Recent row: used + favourites, most used first; nothing when empty */
      const rl=pickIds(recents()).slice(0,RECENT_MAX); if(rl.length) rec=sec({id:'recent',label:'Recent'},rl,recentRow(rl),true);
      groups.forEach(({c,list})=>{
        /* 2.83.0: All shows the first few of each folder; "See all" opens the folder (Back returns here) */
        if(list.length>PEEK&&valid(c.id)) html+=sec(c,list,grid(list.slice(0,PEEK),true),false,true);
        else if(list.length) html+=sec(c,list,grid(list));
      });
      if(!data.some(e=>e.team)){ const n=note(); if(n) html+=sec({id:'team',label:'Team templates'},[],noteHtml(n)); }   // no team template yet: how to make one
      if(!data.length) html=emptyHtml()+html;
    } else {
      const c=cats.find(x=>x.id===c0)||{label:c0}, list=favFirst(inCat(c0).filter(e=>match(e)&&hit(e)));
      if(list.length) html=`<h2 class="tp-sr">${esc([c0==='all'?'':c.label,...tags].filter(Boolean).join(' · '))}</h2>`+grid(list);
      else html=find.trim()?noneHtml(c0!=='all'||!!tags.length):emptyHtml();
    }
    ui.recent.innerHTML=rec; ui.body.innerHTML=html;
    if(anim) ui.body.setAttribute('data-anim',''); else ui.body.removeAttribute('data-anim');
    root.querySelectorAll('.tp-recentbox .tp-img,.tp-body .tp-img').forEach(settle);
  }
  function paint(anim){
    drawChips(); drawBody(anim);
  }

  /* ---- images: shimmer until loaded, then fade in; a missing or failed picture becomes the placeholder icon ---- */
  function settle(img){ if(img.complete&&img.naturalWidth) good(img); else if(img.complete&&img.getAttribute('src')) bad(img); }
  function good(img){ const f=img.parentNode; if(f&&f.classList) f.classList.remove('tp-wait'); img.classList.add('on'); }
  function bad(img){ const f=img.parentNode; if(f&&f.classList){ f.classList.remove('tp-wait'); f.classList.add('tp-none'); } img.remove(); }
  on(root,'load',e=>{ if(e.target.classList&&e.target.classList.contains('tp-img')) good(e.target); },{capture:true});
  on(root,'error',e=>{ if(e.target.classList&&e.target.classList.contains('tp-img')) bad(e.target); },{capture:true});

  /* back from a template (the page comes back from the browser's cache): show the new Recently used row and stars */
  if(useFav) on(window,'pageshow',e=>{ if(e.persisted&&data&&!loading&&!root.hidden&&root.offsetParent!==null) drawBody(false); });

  /* ---- loading ---- */
  function load(anim){
    const id=++loadId; let r;
    try{ r=o.entries(); }catch(err){ console.error(err); r=[]; }
    const done=l=>{ if(id!==loadId) return; data=normal(l); addCats(); loading=false; paint(anim); };
    if(r&&typeof r.then==='function'){
      if(!data){ loading=true; paint(false); }   // first time: shimmer cards while they come; a refresh keeps what is on screen until the new list is there
      r.then(done,err=>{ console.error(err); if(id===loadId&&!data) done([]); });
    } else done(r);
  }

  /* ---- choosing a category ---- */
  /* once the chips are stuck to the top, go back up to where they start */
  function scroller(){
    for(let n=root.parentElement;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){ const y=getComputedStyle(n).overflowY; if((y==='auto'||y==='scroll')&&n.scrollHeight>n.clientHeight) return n; }
    return null;
  }
  function toTop(){
    const sc=scroller(), stick=parseFloat(getComputedStyle(ui.bar).top)||0;
    const d=ui.head.getBoundingClientRect().bottom-(sc?sc.getBoundingClientRect().top:0)-stick;   // negative once the chips are stuck
    if(d<-1) (sc||window).scrollBy({top:d,behavior:'instant'});
  }
  function markCat(){
    const c0=curCat();
    ui.chips.querySelectorAll('.tp-chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===c0)));
    const b=ui.chips.querySelector('.tp-chip[aria-pressed="true"]'); if(b&&b.scrollIntoView) b.scrollIntoView({block:'nearest',inline:'center',behavior:reduce()?'auto':'smooth'});
  }
  function announce(){
    const c0=curCat(), c=cats.find(x=>x.id===c0), n=inCat(c0).filter(e=>match(e)&&hit(e)).length; clearTimeout(say);
    say=setTimeout(()=>{ ui.sr.textContent=[c?c.label:'',...tags].filter(Boolean).join(' · ')+', '+plural(n); },300);
  }
  /* a quick cross-fade: the old cards fade out, the new ones fade in (no fade under reduced motion) */
  /* a category opened from All is its own Back step (o.nav = Studio.nav): Back shows All again, at the same place */
  const place=()=>{ const sc=scroller(); return sc?sc.scrollTop:(window.pageYOffset||0); };
  const goPlace=y=>{ const sc=scroller(), f=()=>{ if(sc) sc.scrollTop=y; else window.scrollTo(0,y); }; f(); requestAnimationFrame(f); };
  function backToAll(){ cat='all'; tags=[]; findOff(); wr('all'); markCat(); announce(); drawBody(false); const y=allY; allY=0; goPlace(y); }
  /* leaving the plain All page is one Back step; coming back to it drops that step */
  function navStep(wasAll){ if(!o.nav) return; if(wasAll&&filtered()&&!o.nav.has('tpl-cat')){ o.nav.push('tpl-cat',backToAll); } else if(!filtered()){ allY=0; o.nav.drop('tpl-cat'); } }
  function pick(id){
    if(!valid(id)) return;
    if(id===curCat()){ if(id==='all'&&tags.length) setTags([]); else toTop(); return; }   // All, tapped again: everything, tags off too
    const wasAll=!filtered(); if(wasAll) allY=place();
    cat=id; navStep(wasAll); wr(key()); markCat(); announce();
    const b=ui.body, swap=()=>{ drawBody(false); toTop(); };
    b.getAnimations&&b.getAnimations().forEach(a=>a.cancel());
    if(reduce()||!b.animate){ swap(); return; }
    b.animate([{opacity:1},{opacity:0}],{duration:70,easing:'ease-out',fill:'forwards'}).finished.then(()=>{
      b.getAnimations().forEach(a=>a.cancel()); swap(); b.animate([{opacity:0},{opacity:1}],{duration:120,easing:'ease-out'});
    },()=>{});
  }

  /* the tags chosen in the Filter sheet (or cleared on the line) filter the folder in view */
  function setTags(p){
    if(p.join('\n')===tags.join('\n')) return;
    const wasAll=!filtered(); if(wasAll) allY=place();
    tags=p; navStep(wasAll); wr(key()); announce(); drawBody(false); toTop();
  }
  function showFind(on){ ui.frow.hidden=!on; ui.fopen.hidden=on; ui.fopen.setAttribute('aria-expanded',String(on)); ui.fclr.hidden=!find; }
  function findOff(){ clearTimeout(findT); find=''; ui.fin.value=''; showFind(false); }
  function setFind(v){ if(v===find) return; const wasAll=!filtered(); if(wasAll) allY=place(); find=v; ui.fclr.hidden=!v; navStep(wasAll); announce(); drawBody(false); toTop(); }
  function openFind(){ showFind(true); ui.fin.focus({preventScroll:true}); goPlace(0); }
  function closeFind(){ clearTimeout(findT); setFind(''); findOff(); ui.fopen.focus({preventScroll:true}); }
  on(ui.fin,'input',()=>{ ui.fclr.hidden=!ui.fin.value; clearTimeout(findT); findT=setTimeout(()=>setFind(ui.fin.value),120); });
  on(ui.fin,'keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeFind(); } else if(e.key==='Enter'){ clearTimeout(findT); setFind(ui.fin.value); ui.fin.blur(); } });
  function openTags(){ if(!T||!data) return; const l=inCat(curCat());
    T.tagSheet({lists:l.map(e=>e.tags),picked:tags,isPast,noun:'template',count:p=>l.filter(e=>match(e,p)).length,done:p=>{ const go=()=>setTags(p); if(o.nav) o.nav.idle(go); else go(); ui.fbtn.focus({preventScroll:true}); }}); }
  /* ---- events ---- */
  on(root,'click',e=>{
    const t=e.target; if(!t.closest) return;
    if(t.closest('[data-tf-clear]')){ hap('tick'); setTags([]); return; }
    if(t.closest('[data-tf-open]')){ hap('tick'); openTags(); return; }
    if(t.closest('[data-find-open]')){ hap('tick'); openFind(); return; }
    if(t.closest('[data-find-x]')){ hap('tick'); closeFind(); return; }
    if(t.closest('[data-find-clr]')){ ui.fin.value=''; setFind(''); ui.fin.focus({preventScroll:true}); return; }
    if(t.closest('[data-find-all]')){ hap('tick'); cat='all'; tags=[]; wr('all'); markCat(); announce(); drawBody(false); return; }
    if(t.closest('.tp-back')){ hap('tick'); try{ o.onBack&&o.onBack(); }catch(err){ console.error(err); } return; }
    const chip=t.closest('.tp-chip'); if(chip){ hap('tick'); pick(chip.dataset.id); return; }
    const see=t.closest('.tp-see'); if(see){ hap('tick'); pick(see.dataset.see); return; }
    if(t.closest('.tp-na')){ if(noteAct){ hap('tick'); try{ noteAct.run(); }catch(err){ console.error(err); } } return; }
    const mr=t.closest('.tp-more'); if(mr){ e.preventDefault(); o.more(mr.dataset.more); return; }
    const st=t.closest('.tp-star'); if(st){ e.preventDefault(); toggleFav(st.dataset.fav,st); return; }
    const a=t.closest('.tp-card'); if(!a) return;
    const en=shown[+a.dataset.i]; if(!en) return;
    if(en.id!=null){ if(o.used){ try{ o.used(String(en.id)); }catch(_){} } else if(o.recentKey) mark(o.store,o.recentKey,String(en.id),RECENT_MAX); }   // opened, also in a new tab
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;   // let "open in a new tab" work
    hap('tick');
    let r; try{ r=o.onOpen&&o.onOpen(en,e); }catch(err){ console.error(err); }
    if(r===false) e.preventDefault();
  });

  /* star / unstar. In All the Favourites section changes above the card, so the page is scrolled to keep the tapped card where it was.
     In a category nothing moves now; favourites go first the next time it is drawn. */
  function toggleFav(id,btn){
    if(!useFav||!id) return; const on=!isFav(id); mark(o.store,o.favKey,id,0,on); hap('tick');
    const pin=()=>[...ui.body.querySelectorAll('.tp-star')].find(b=>b.dataset.fav===id);
    if(curCat()==='all'){
      const a=pin(), y0=a?a.getBoundingClientRect().top:null;
      drawBody(false);
      const b=pin(); if(b&&y0!=null){ const d=b.getBoundingClientRect().top-y0; if(Math.abs(d)>1){ const sc=scroller(); (sc||window).scrollBy({top:d,behavior:'instant'}); } }
      if(b&&btn&&btn.matches(':focus-visible')) b.focus({preventScroll:true});
    } else ui.body.querySelectorAll('.tp-star').forEach(b=>{ if(b.dataset.fav===id){ b.setAttribute('aria-pressed',String(on)); b.title=on?'Remove from favourites':'Add to favourites'; } });
    clearTimeout(say); ui.sr.textContent=on?'Added to favourites':'Removed from favourites';
  }

  return {
    get favs(){ return favs(); },
    get recent(){ return recents(); },
    show(c){
      if(typeof c==='string'&&c){ const v=split(c); if(!data||valid(v.c)){ cat=v.c; tags=v.t; wr(key()); } }
      if(!data&&!loading) load(true); else if(data){ paint(true); announce(); }
    },
    refresh(){ load(false); },
    get allY(){ return allY; },
    /* the page was reloaded or came back with a category open: put it back (layer: its history entry is the one we are on) */
    restore(c,y,layer){ if(typeof c==='string'&&c){ const v=split(c); cat=v.c; tags=v.t; if(v.q){ find=v.q; ui.fin.value=v.q; showFind(true); } wr(key()); } allY=+y||0; if(o.nav&&layer&&(cat!=='all'||tags.length||find)) o.nav.adopt('tpl-cat',backToAll); },
    get cat(){ return key(true); },
    find(){ if(ui.frow.hidden) openFind(); else ui.fin.focus(); },
    get tags(){ return tags; },
    destroy(){ ac.abort(); clearTimeout(say); loadId++; root.classList.remove('tp'); root.innerHTML=''; }
  };
}

window.StudioTemplates={
  init(o){ if(cur) cur.destroy(); cur=make(o); return cur; },
  mark
};
})();
