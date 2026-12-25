/* Studio universal search (brand-agnostic). One field on the home page finds tools, templates, saved designs,
   unfinished stories and actions. The page hands in the data and helpers: StudioSearch.init({input,root,panel,cancel,esc,store,icons,entries,shortcuts,recent,none,haptic}).
   Phone: opening makes a full-screen layer (one history entry, so Back closes it). Desktop: a dropdown card under the field. */
(function(){
'use strict';
const KEY='studio:recentSearches', MAX_RECENT=6;
/* bsr-search (3.58.0): results grouped by type in one stable order; kind -> heading and how many rows show before "Show all N" */
const GROUPS=[['design','Designs',5],['template','Templates',5],['series','Series',3],['plan','Ideas & plan',4],['asset','Assets',4],['setting','Settings',4],['tool','Tools',4],['action','Actions',4]];
const ALIAS={draft:'design'};
/* what each indexed field weighs and how it is named when it is the reason a row matched (no name: never shown as the reason) */
const FIELD={title:[100,''],tag:[62,'tag'],folder:[60,'folder'],series:[60,'series'],group:[55,'in'],voice:[50,'voice note'],words:[42,'on the design'],caption:[40,'caption'],hashtags:[40,'hashtag'],note:[38,'note'],reply:[36,'reply'],date:[34,'date'],sub:[30,''],keys:[22,'']};
const LONG={words:1,caption:1,note:1,reply:1,voice:1,hashtags:1};
/* Arabic-aware matching (marks, letter forms, Arabic digits) comes from the engine, so Create's template search matches the same way */
const nmap=s=>Studio.normMap(s), norm=s=>Studio.normText(s);
/* our own clear button (the browser's native one jumps onto the magnifier when the text is Arabic): a soft disc with a small x */
const X_ICON='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" fill-opacity=".16" stroke="none"/><path d="M15.5 8.5 8.5 15.5"/><path d="m8.5 8.5 7 7"/></svg>';
const thumbs=new Map(), pending=new Set();   // saved-design thumbnails resolved so far (kept across re-inits)
let cur=null, stats={build:0,query:0,entries:0};
/* ---- the matcher (bsr-search): one index per data change, then each keystroke only looks things up ----
   Text is folded by Studio.normText (Arabic marks and letter forms, case, Arabic digits); punctuation becomes a space at the same place
   (so "من الآخر؟" holds the word "الاخر" and a match still maps back to the original letters). A query word matches a word of an entry
   exactly, at its start, inside it (2+ letters), or with a small typo (Damerau-Levenshtein ≤1 for 4–7 letters, ≤2 for 8+). Every query word
   must match somewhere; a multi-word query found as one phrase scores extra. */
const PUNCT=/[^\p{L}\p{N}\s]/gu;
const clean=n=>n.replace(PUNCT,' ');
const toks=c=>c.split(' ').filter(Boolean);
/* optimal string alignment distance, stopping once it is over k */
function dl(a,b,k){
  const n=a.length, m=b.length; if(Math.abs(n-m)>k) return k+1;
  let p2=null, p1=new Array(m+1), c=new Array(m+1); for(let j=0;j<=m;j++) p1[j]=j;
  for(let i=1;i<=n;i++){ c[0]=i; let lo=c[0];
    for(let j=1;j<=m;j++){ const cost=a[i-1]===b[j-1]?0:1; let v=Math.min(p1[j]+1,c[j-1]+1,p1[j-1]+cost);
      if(p2&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) v=Math.min(v,p2[j-2]+1); c[j]=v; if(v<lo) lo=v; }
    if(lo>k) return k+1; const t=p2||new Array(m+1); p2=p1; p1=c; c=t; }
  return p1[m];
}
const typoK=L=>L>=8?2:L>=4?1:0;
/* how a query word matches one word: 4 exact, 3 start, 2 inside, 1 typo, 0 not */
function wordHit(t,v){ if(v===t) return 4; if(v.startsWith(t)) return 3; const L=t.length; if(L>=2&&v.includes(t)) return 2;
  const k=typoK(L); if(!k) return 0; if(Math.abs(v.length-L)<=k&&dl(t,v,k)<=k) return 1;
  if(L>=5&&v.length>L+k&&dl(t,v.slice(0,L),k)<=k) return 1; return 0; }
const QF=[0,.35,.6,.85,1];
const NC=new Map();   // folded text by raw text, kept across rebuilds (a refresh only folds what is new)
function buildIndex(list){
  const t0=performance.now(), items=[], vocab=new Set();
  (list||[]).forEach((e,i)=>{ if(!e||!e.title) return; const F=[];
    const add=(k,raw)=>{ if(raw==null) return; raw=Array.isArray(raw)?raw.filter(Boolean).join(' '):String(raw); if(!raw.trim()) return;
      let z=NC.get(raw); if(!z){ const tk=toks(clean(Studio.normText(raw))); z={c:tk.join(' '),tk}; if(NC.size>30000) NC.clear(); NC.set(raw,z); }
      if(!z.tk.length) return; z.tk.forEach(x=>vocab.add(x)); const fd=FIELD[k]||FIELD.keys; F.push({k,w:fd[0],l:fd[1],raw,c:z.c,tk:z.tk}); };
    add('title',e.title); (e.fields||[]).forEach(f=>f&&add(f[0],f[1])); add('sub',e.sub); add('keys',e.keys);
    items.push({e,i,F,tn:F.length&&F[0].k==='title'?F[0].c:''}); });
  return {items,vocab:[...vocab],cache:new Map(),ms:performance.now()-t0};
}
function query(ix,q){
  const t0=performance.now(), nq=toks(clean(Studio.normText(q))).join(' '); if(!nq) return null;
  const qt=[...new Set(nq.split(' '))];
  /* per query word: every word in the index it matches, and how well (kept until the data changes) */
  const tm=qt.map(t=>{ let m=ix.cache.get(t); if(m) return m; m=new Map(); for(const v of ix.vocab){ const h=wordHit(t,v); if(h>1) m.set(v,h); else if(h) (m.typo||(m.typo=[])).push(v); }
    if(!m.size&&m.typo) m.typo.forEach(v=>m.set(v,1));   // a small typo only counts when the word is found nowhere as typed ("restok", not "dark" → "park")
    ix.cache.set(t,m); return m; });
  const out=[];
  for(const it of ix.items){
    let sc=0, why=null, whyS=0, tMarks=[], fail=false;
    const hits=[];
    for(let qi=0;qi<qt.length;qi++){ const m=tm[qi]; let best=0, bf=null, bv=null, bh=0;
      for(const f of it.F){ for(const v of f.tk){ const h=m.get(v); if(!h) continue; const s=f.w*QF[h]; if(s>best){ best=s; bf=f; bv=v; bh=h; } } }
      if(!best){ fail=true; break; }
      sc+=best; const mk=bh===1?bv:qt[qi]; hits.push({f:bf,mk,h:bh});
      if(bf.k==='title') tMarks.push(mk);
    }
    if(fail) continue;
    let phraseF=null;
    if(qt.length>1) for(const f of it.F){ if((' '+f.c+' ').includes(' '+nq+' ')||f.c.includes(nq)){ if(!phraseF||f.w>phraseF.w) phraseF=f; } }
    if(phraseF){ sc+=phraseF.w*qt.length*.5; if(phraseF.k==='title') tMarks=[nq]; }
    if(it.tn===nq) sc+=1000; else if(it.tn.startsWith(nq)) sc+=500; else if((' '+it.tn).includes(' '+nq)) sc+=150;
    /* why it matched: the strongest field that has a name, when the name itself did not match */
    if(!tMarks.length){
      if(phraseF&&phraseF.l) why={f:phraseF,marks:[nq]};
      else hits.forEach(x=>{ if(x.f.l){ const s=x.f.w*QF[x.h]; if(s>whyS){ whyS=s; why={f:x.f,marks:hits.filter(y=>y.f===x.f).map(y=>y.mk)}; } } });
    }
    out.push({e:it.e,i:it.i,sc,tMarks,why,typo:hits.some(x=>x.h===1)});
  }
  out.sort((a,b)=>b.sc-a.sc||(+b.e.at||0)-(+a.e.at||0)||a.i-b.i);
  const groups={}; out.forEach(x=>{ let k=ALIAS[x.e.kind]||x.e.kind; if(!GROUPS.some(g=>g[0]===k)) k='action'; (groups[k]||(groups[k]=[])).push(x); });
  return {nq,words:qt,groups,total:out.length,ms:performance.now()-t0};
}
/* Saved's own find and other lists: does normalised text hold every query word (inside a word, or with a small typo)? */
function hitText(hay,words){ const n=clean(String(hay||'')), tk=toks(n);
  return (words||[]).filter(Boolean).every(w=>n.includes(w)||(typoK(w.length)&&tk.some(v=>wordHit(w,v)===1))); }

function make(cfg){
  const {input,root,panel,cancel}=cfg;
  const esc=cfg.esc||(s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const ic=k=>(cfg.icons&&cfg.icons[k])||'', hap=k=>{ try{ cfg.haptic&&cfg.haptic(k); }catch(_){} };
  const rd=()=>{ try{ const a=cfg.store(KEY); return Array.isArray(a)?a.filter(x=>typeof x==='string'&&x):[]; }catch(_){ return []; } };
  const wr=a=>{ try{ cfg.store(KEY,a&&a.length?a:null); }catch(_){} };
  const phone=()=>matchMedia('(max-width:820px)').matches;
  const ac=new AbortController(), on=(t,ev,fn,o)=>t.addEventListener(ev,fn,Object.assign({signal:ac.signal},o));
  const status=document.createElement('div'); status.className='sr-only'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite'); root.appendChild(status);
  let isOpen=false, pushed=false, popRes=null, popT=0, closing=null, kb=-1, shown=[], view='', raf=0, stT=0, spacer=null, going=false;
  const expanded=new Set();
  panel.addEventListener('error',e=>{ if(e.target.tagName==='IMG') e.target.remove(); },true);   // bc-hub: a picture that is not there leaves a plain box, not the broken-picture mark
  input.setAttribute('role','combobox'); input.setAttribute('aria-autocomplete','list'); input.setAttribute('aria-controls',panel.id||(panel.id='usPanel')); input.setAttribute('aria-expanded','false');
  /* clear button: inside the field, right after the input; shown only while there is text */
  if(input.parentNode) input.parentNode.querySelectorAll(':scope>.us-x').forEach(x=>x.remove());
  const xb=document.createElement('button'); xb.type='button'; xb.className='us-x'; xb.hidden=true; xb.setAttribute('aria-label','Clear search'); xb.innerHTML=X_ICON; input.after(xb);
  /* the "/" key, shown quietly at the end of the empty field on a computer (it jumps into this search); CSS hides it on touch, while typing and when focused */
  if(input.parentNode) input.parentNode.querySelectorAll(':scope>.us-kbd').forEach(x=>x.remove());
  const kbd=document.createElement('kbd'); kbd.className='us-kbd'; kbd.textContent='/'; kbd.title='Press / to search'; kbd.setAttribute('aria-hidden','true'); xb.after(kbd);
  input.setAttribute('aria-keyshortcuts','/');
  const syncX=()=>{ xb.hidden=!input.value; };
  syncX();

  /* ---- searching: the index is made once per data change (open, refresh), each keystroke only queries it ---- */
  let ix=null, dirty=true;
  function index(){ if(dirty||!ix){ let all=[]; try{ all=cfg.entries()||[]; }catch(_){} ix=buildIndex(all); dirty=false; stats.build=ix.ms; stats.entries=ix.items.length; } return ix; }
  function search(q){ if(!toks(clean(norm(q))).length) return null; const r=query(index(),q); stats.query=r?r.ms:0; return r; }
  /* wrap the matched parts of a text in <mark> (found on the folded text, mapped back so diacritics and punctuation don't break it) */
  function hl(raw,words){
    const {n,m}=nmap(raw), c=clean(n), r=[];
    (words||[]).forEach(w=>{ if(!w) return; let i=c.indexOf(w); while(i>=0){ r.push([m[i],m[i+w.length-1]+1]); i=c.indexOf(w,i+w.length); if(r.length>12) break; } });
    if(!r.length) return esc(raw);
    r.sort((a,b)=>a[0]-b[0]); const mg=[r[0].slice()];
    r.slice(1).forEach(x=>{ const l=mg[mg.length-1]; if(x[0]<=l[1]||!raw.slice(l[1],x[0]).trim()) l[1]=Math.max(l[1],x[1]); else mg.push(x.slice()); });   // overlapping or only spaces between: one mark
    let o='', p=0; mg.forEach(([a,b])=>{ o+=esc(raw.slice(p,a))+'<mark>'+esc(raw.slice(a,b))+'</mark>'; p=b; });
    return o+esc(raw.slice(p));
  }
  /* why a row matched when its name didn't: "tag: December 2026", "on the design: …من الآخر؟…" (a short window around the match) */
  function whyHtml(w){ const f=w.f, raw=f.raw; let s=raw;
    if(LONG[f.k]&&raw.length>56){ const M=nmap(raw), c=clean(M.n), i=c.indexOf(w.marks[0]);
      if(i>=0){ const a=M.m[i]; let from=Math.max(0,raw.lastIndexOf(' ',Math.max(0,a-16))+1); if(a-from>22) from=a; const to=Math.min(raw.length,from+56); s=(from>0?'…':'')+raw.slice(from,to).trim()+(to<raw.length?'…':''); }
      else s=raw.slice(0,56)+'…'; }
    return `<span class="us-s us-why"><span class="us-wl">${esc(f.l)}:</span> <bdi>${hl(s,w.marks)}</bdi></span>`; }

  /* ---- drawing ---- */
  /* saved designs bring their preview later: fill every matching box when it arrives */
  function want(e){
    if(!e.id||thumbs.has(e.id)||pending.has(e.id)) return; pending.add(e.id);
    Promise.resolve().then(()=>e.thumbAsync()).catch(()=>null).then(u=>{
      pending.delete(e.id); thumbs.set(e.id,u||null); if(!u) return;
      panel.querySelectorAll(`[data-tid="${CSS.escape(e.id)}"]`).forEach(el=>{ if(!el.querySelector('img')) el.insertAdjacentHTML('afterbegin',`<img src="${esc(u)}" alt="" decoding="async">`); });
    });
  }
  const starLabel=e=>(e.pinned?'Unpin ':'Pin ')+e.title+(e.pinned?' from home':' to home');
  /* one result row (or shortcut tile): link, button or photo-picker label, plus a pin star for tools */
  function item(e,i,words,tile,pri,why){
    const tag=e.quick?'label':e.href?'a':'button', title=String(e.title||'');
    const attr=tag==='a'?` href="${esc(e.href)}"`:tag==='button'?' type="button"':'';
    const lead=e.quick?`<input type="file" class="sr-only" accept="image/*,.heic,.heif" data-quick="${esc(e.quick.tool)}"${e.quick.multi?' multiple':''}>`:'';
    let pic;
    if(tile) pic=`<span class="us-ic" aria-hidden="true">${e.icon||(e.quick?ic('camera'):ic('next'))}</span>`;
    else if(e.thumb||e.thumbAsync){
      const u=e.thumb||thumbs.get(e.id);
      pic=`<span class="us-th"${e.shape&&e.shape!=='story'?` data-shape="${esc(e.shape)}"`:''} data-tid="${esc(e.id||'')}" aria-hidden="true">${u?`<img src="${esc(u)}" alt="" decoding="async">`:''}${e.mark||''}</span>`;
      if(!u&&e.thumbAsync) want(e);
    } else pic=`<span class="us-ic" aria-hidden="true">${e.icon||''}</span>`;
    const sub=tile?'':why?whyHtml(why):e.sub?`<span class="us-s">${esc(e.sub)}</span>`:'', badge=!tile&&e.badge?`<span class="us-badge">${esc(e.badge)}</span>`:'';
    const end=tile?'':e.quick?`<span class="us-end" aria-hidden="true">${ic('camera')}</span>`:e.togglePin?'':`<span class="us-end go" aria-hidden="true">${ic('next')}</span>`;
    const an=i<8, d=`style="--d:${i*15}ms"`;   // the first 8 fade in one after another
    /* direction: the wrapper (.us-item, or the tile itself) has dir="auto" and the first text it meets is the title, so thumbnail, text, badge, chevron and star all follow the title's direction */
    const row=`<${tag} class="us-row${tile?' us-tile'+(pri?' pri':'')+(an?' us-anim':''):''}"${tile?' dir="auto"':''}${tile&&an?' '+d:''} id="us-r${i}" data-i="${i}"${attr}>${lead}${pic}<span class="us-tx"><span class="us-t">${tile?esc(title):hl(title,words)}</span>${sub}</span>${badge}${end}</${tag}>`;
    if(tile) return row;
    const star=e.togglePin?`<button type="button" class="us-star" data-star="${i}" aria-pressed="${!!e.pinned}" aria-label="${esc(starLabel(e))}">${e.pinned?ic('starFill'):ic('star')}</button>`:'';
    return `<div class="us-item${an?' us-anim':''}" dir="auto"${an?' '+d:''}>${row}${star}</div>`;
  }
  function idleHtml(){
    const rec=rd(); let h='';
    if(rec.length) h+=`<section class="us-sec"><div class="us-hrow"><h2 class="us-h">Recent searches</h2><button type="button" class="link us-clear" data-clear>Clear</button></div><div class="chips us-chips">${rec.map(r=>`<button type="button" class="chip us-chip" data-q="${esc(r)}"><span class="us-ci" aria-hidden="true">${ic('clock')}</span><span dir="auto">${esc(r)}</span></button>`).join('')}</div></section>`;
    let sc=[]; try{ sc=cfg.shortcuts()||[]; }catch(_){}
    if(sc.length) h+=`<section class="us-sec"><h2 class="us-h">Shortcuts</h2><div class="us-tiles">${sc.map((e,j)=>{ shown.push(e); return item(e,shown.length-1,[],true,j===0); }).join('')}</div></section>`;
    let rc=[]; try{ rc=(cfg.recent&&cfg.recent())||[]; }catch(_){}   // 2.79.0: the last designs the team opened or changed
    if(rc.length) h+=`<section class="us-sec" data-k="recent"><h2 class="us-h">Recent designs</h2>${rc.map(e=>{ shown.push(e); return item(e,shown.length-1,[]); }).join('')}</section>`;
    return h;
  }
  function emptyHtml(q){
    let t=''; try{ const e=(cfg.entries()||[]).find(x=>x.kind==='tool'); t=e?String(e.title):''; }catch(_){}
    let nx=[]; try{ nx=(cfg.none&&cfg.none(q))||[]; }catch(_){}   // 2.79.0: what to do instead
    return `<div class="us-empty"><b>Nothing found for “<bdi>${esc(q.trim())}</bdi>”.</b><p>Try a tool name${t?`, like ${esc(t)},`:''} or a saved design’s name.</p></div>`
      +(nx.length?`<section class="us-sec" data-k="none"><h2 class="us-h">Instead</h2>${nx.map(e=>{ shown.push(e); return item(e,shown.length-1,[]); }).join('')}</section>`:'');
  }
  function render(o){
    o=o||{}; const q=input.value, res=search(q); let html=''; shown=[];
    const v=res?(res.total?'res':'none'):'idle';
    if(!res) html=idleHtml();
    else if(!res.total) html=emptyHtml(q);
    /* a group holding a row whose name is the query (or starts with it) comes first, so "brand kit" puts the Brand kit page above the assets inside it; the rest keep their order */
    else GROUPS.map((g,j)=>{ const l=res.groups[g[0]]; return {g,j,b:l&&l.length&&l[0].sc>=500?l[0].sc:0}; }).sort((x,y)=>y.b-x.b||x.j-y.j).map(x=>x.g).forEach(([k,label,lim])=>{
      const g=res.groups[k]; if(!g||!g.length) return;
      const list=expanded.has(k)?g:g.slice(0,lim), more=g.length-list.length;
      html+=`<section class="us-sec" data-k="${k}"><h2 class="us-h">${label}</h2>${list.map(x=>{ shown.push(x.e); return item(x.e,shown.length-1,x.tMarks,false,false,x.why); }).join('')}${more>0?`<button type="button" class="mini us-more" data-more="${k}">Show all ${g.length}</button>`:''}</section>`;
    });
    const top=o.keep?panel.scrollTop:0;
    if(v!==view) panel.setAttribute('data-anim',''); else panel.removeAttribute('data-anim');   // rows only fade in when the view changes, not on every keystroke
    view=v; panel.innerHTML=html; panel.scrollTop=top; kb=-1; input.removeAttribute('aria-activedescendant');
    clearTimeout(stT); stT=setTimeout(()=>{ status.textContent=res?(res.total?(res.total===1?'1 result':res.total+' results'):'No results'):''; },400);
  }
  const schedule=()=>{ clearTimeout(raf); raf=setTimeout(()=>{ raf=0; if(isOpen) render(); },80); };   // ~80 ms after the last key

  /* ---- open / close ---- */
  /* keep the layer on the visible part of the screen when the phone keyboard is up */
  function sync(){ const v=window.visualViewport; if(!v||!isOpen||!phone()) return; root.style.setProperty('--us-top',v.offsetTop+'px'); root.style.setProperty('--us-h',v.height+'px'); }
  function open(q){
    const was=isOpen;
    if(!was){
      isOpen=true;
      if(phone()){
        spacer=document.createElement('div'); spacer.className='us-spacer'; const cs=getComputedStyle(root); spacer.style.height=(root.offsetHeight+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0))+'px'; root.after(spacer);   // the page behind doesn't jump
        if(!pushed){ try{ if(window.Studio&&Studio.nav) Studio.nav.push('search',()=>{ pushed=false; hide(); }); else history.pushState({us:1},''); pushed=true; }catch(_){} }   /* r3-nav */
      }
      root.classList.add('on'); document.body.classList.add('us-open'); panel.hidden=false; cancel.hidden=false; input.setAttribute('aria-expanded','true'); sync();
    }
    if(!was) dirty=true;
    if(q!=null){ input.value=q; syncX(); }
    if(!was||q!=null) render();
    if(!was&&!(q&&q.trim())) (window.requestIdleCallback||(f=>setTimeout(f,60)))(()=>{ if(isOpen&&!input.value.trim()) index(); });   // the index is ready before the first letter
    if(document.activeElement!==input) input.focus({preventScroll:true});
  }
  /* hide everything now; the panel's contents stay so a picked photo's file input is still attached while the page reads it */
  function hide(){
    isOpen=false; root.classList.remove('on'); document.body.classList.remove('us-open'); panel.hidden=true; cancel.hidden=true;
    root.style.removeProperty('--us-top'); root.style.removeProperty('--us-h'); if(spacer){ spacer.remove(); spacer=null; }
    input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); input.value=''; syncX(); kb=-1; view=''; status.textContent='';
    if(phone()) input.blur();
  }
  function finishPop(){ clearTimeout(popT); const r=popRes; popRes=null; if(r) r(); }
  /* resolves once the history entry we pushed is gone (or after 300 ms), so a navigation right after it is clean */
  function close(){
    if(!isOpen) return closing||Promise.resolve();
    hide();
    if(!pushed) return Promise.resolve();
    pushed=false;
    if(window.Studio&&Studio.nav){ closing=Studio.nav.drop('search').then(()=>{ closing=null; }); return closing; }   // r3-nav
    closing=new Promise(res=>{ popRes=res; popT=setTimeout(finishPop,300); try{ history.back(); }catch(_){ finishPop(); } }).then(()=>{ closing=null; });
    return closing;
  }

  /* ---- keyboard ---- */
  function setKb(i){
    const rows=[...panel.querySelectorAll('.us-row')]; if(!rows.length) return;
    rows.forEach(r=>{ r.classList.remove('kb'); r.removeAttribute('aria-selected'); });
    kb=(i+rows.length)%rows.length; const r=rows[kb]; r.classList.add('kb'); r.setAttribute('aria-selected','true'); input.setAttribute('aria-activedescendant',r.id); r.scrollIntoView({block:'nearest'});
  }

  /* ---- events ---- */
  on(input,'focus',()=>{ if(!isOpen) open(); });
  on(input,'click',()=>{ if(!isOpen) open(); });
  on(input,'input',()=>{ syncX(); if(!isOpen) open(); else schedule(); });
  /* the clear button never takes focus from the field (the phone keyboard stays up) and never closes the layer */
  on(xb,'pointerdown',e=>e.preventDefault());
  on(xb,'mousedown',e=>e.preventDefault());
  on(xb,'click',e=>{ e.preventDefault(); input.value=''; input.dispatchEvent(new Event('input',{bubbles:true})); syncX(); input.focus({preventScroll:true}); });
  on(cancel,'click',()=>{ close(); });
  on(root,'keydown',e=>{
    if(e.isComposing) return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      if(e.target!==input&&!(e.target.closest&&e.target.closest('.us-row'))) return;
      e.preventDefault(); if(!isOpen){ open(); return; } setKb(kb<0?(e.key==='ArrowDown'?0:-1):kb+(e.key==='ArrowDown'?1:-1));
    } else if(e.key==='Enter'&&e.target===input&&isOpen){
      e.preventDefault(); const rows=panel.querySelectorAll('.us-row'), r=kb>=0?rows[kb]:(norm(input.value)?rows[0]:null); if(r) r.click();
    }
  });
  on(document,'keydown',e=>{ if(e.key==='Escape'&&isOpen){ e.preventDefault(); close(); } });
  on(document,'pointerdown',e=>{ if(isOpen&&!phone()&&!root.contains(e.target)) close(); });
  on(root,'focusout',e=>{ if(isOpen&&!phone()&&e.relatedTarget&&!root.contains(e.relatedTarget)) close(); });
  on(window,'popstate',()=>{ if(window.Studio&&Studio.nav) return; if(popRes){ finishPop(); return; } if(isOpen&&pushed){ pushed=false; hide(); } });   // Android Back closes the search
  on(window,'pageshow',e=>{ if(!e.persisted) return; pushed=false; finishPop(); if(isOpen) hide(); else{ input.value=''; syncX(); } });   // restored from the back/forward cache: start clean
  if(window.visualViewport){ on(window.visualViewport,'resize',sync); on(window.visualViewport,'scroll',sync); }
  /* a photo picked from a quick row: the page's own listener does the work, we just get out of the way */
  on(panel,'change',e=>{ if(e.target.matches&&e.target.matches('input[data-quick]')) close(); });
  on(panel,'error',e=>{ if(e.target.tagName==='IMG') e.target.remove(); },true);
  on(panel,'animationend',e=>{ if(e.target.classList&&e.target.classList.contains('us-star')) e.target.classList.remove('pop'); },true);
  function remember(){ const q=input.value.trim().replace(/\s+/g,' '); if(!q) return; const n=norm(q); wr([q,...rd().filter(x=>norm(x)!==n)].slice(0,MAX_RECENT)); }
  on(panel,'click',async e=>{
    const t=e.target; if(!t.closest) return;
    if(t.closest('input[data-quick]')) return;   // the click a label passes on to its file input
    const star=t.closest('.us-star');
    if(star){
      const en=shown[+star.dataset.star]; if(!en||!en.togglePin) return;
      let now; try{ now=!!en.togglePin(); }catch(_){ return; }
      en.pinned=now; star.setAttribute('aria-pressed',String(now)); star.setAttribute('aria-label',starLabel(en)); star.innerHTML=now?ic('starFill'):ic('star');
      star.classList.remove('pop'); void star.offsetWidth; star.classList.add('pop'); hap('tick'); return;
    }
    const chip=t.closest('[data-q]');
    if(chip){ input.value=chip.dataset.q; syncX(); input.focus({preventScroll:true}); render(); return; }
    if(t.closest('[data-clear]')){ wr(null); render(); input.focus({preventScroll:true}); return; }
    const more=t.closest('[data-more]');
    if(more){
      const k=more.dataset.more, lim=(GROUPS.find(g=>g[0]===k)||[])[2]||0; expanded.add(k); render({keep:true});
      const first=panel.querySelector(`.us-sec[data-k="${k}"] .us-item:nth-of-type(${lim+1}) .us-row`); if(first&&first.focus) first.focus({preventScroll:true});
      return;
    }
    const row=t.closest('.us-row'); if(!row) return;
    const en=shown[+row.dataset.i]; if(!en) return;
    remember();
    if(en.quick) return;   // the label opens the photo picker itself
    if(en.opened){ try{ en.opened(); }catch(_){} }   // e.g. a template counts as Recently used (also when opened in a new tab)
    if(en.href){
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;   // let "open in new tab" work
      e.preventDefault(); if(going) return; going=true; await close(); location.href=en.href; setTimeout(()=>{ going=false; },1500); return;
    }
    if(en.run){ e.preventDefault(); if(going) return; going=true; await close(); going=false; try{ en.run(); }catch(err){ console.error(err); } }
  });

  return {
    open, close, refresh(){ dirty=true; if(isOpen) render({keep:true}); },
    destroy(){ ac.abort(); status.remove(); xb.remove(); if(isOpen) hide(); input.removeAttribute('aria-controls'); input.removeAttribute('aria-expanded'); input.removeAttribute('role'); input.removeAttribute('aria-autocomplete'); }
  };
}

window.StudioSearch={
  init(cfg){ if(cur) cur.destroy(); cur=make(cfg); return cur; },
  refresh(){ if(cur) cur.refresh(); },
  /* bsr-search: the matcher for other lists (Saved's find), and timings for the tests */
  buildIndex, query, hitText, wordHit, stats:()=>Object.assign({},stats),
  open(q){ if(cur) cur.open(q); },
  close(){ return cur?cur.close():Promise.resolve(); }
};
})();
