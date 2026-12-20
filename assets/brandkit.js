/* Brand kit page (read-only, lazy). Shows the active brand kit: logo, colours, fonts, approved words, assets, looks.
   Brand-agnostic: everything comes from the kit object passed in (o.brand). Sections only render when the kit has that data.
   Opened from Settings → Brand kit and hub search. Studio.lazy('brandkit',{css:1}).open({brand,dialog,esc,toast,fontsReady,normText}). */
(function(){
const KEYS={headlines:'Headlines',small:'Small lines',buttons:'Buttons',bio:'Map in bio',newPlace:'New place',cut:'Cut words',restock:'Restock',poll:'Poll',other:'Other',extra:'Extra'};
const SKIP={placeName:1,write:1};
const hex6=h=>/^#[0-9a-f]{6}$/i.test(h||'')?h.toUpperCase():(h||'');
/* 2.94.0: which text reads best on a colour (WCAG contrast), shown as an "Aa" on the swatch */
const lum=h=>{ const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const ratio=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const FOLD_WORDS=4;   // lines shown per word group before "Show all
function open(o){
  const B=o.brand, esc=o.esc, norm=o.normText||(s=>String(s||'').toLowerCase()), base=B.base||'';
  /* ---- data ---- */
  const pal=(B.palette&&B.palette.length?B.palette.map(p=>({name:p.name,hex:hex6(p.hex)})):Object.entries(B.colors||{}).map(([k,v])=>({name:k.charAt(0).toUpperCase()+k.slice(1),hex:hex6(v)}))).filter(p=>/^#[0-9A-F]{6}$/.test(p.hex));
  const fams=[], seenF={}; const addF=(f,l,w)=>{ if(f&&!seenF[f]){ seenF[f]=1; fams.push({family:f,label:l||f,wt:w||''}); } };
  const F=B.fonts||{}; (F.choices||[]).forEach(c=>addF(c.family,c.label,c.wt)); addF(F.display,F.display+' (headlines)'); addF(F.body,F.body+' (body)'); addF(F.latin,F.latin);
  const groups=[]; const P=B.phrases||{};
  Object.keys(P).forEach(k=>{ if(SKIP[k]) return; const l=[].concat(P[k]).filter(x=>typeof x==='string'&&x.trim()); if(l.length) groups.push({key:k,label:KEYS[k]||k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),lines:[...new Set(l)]}); });
  const sample=(P.headlines&&P.headlines[0])||(groups[0]&&groups[0].lines[0])||'';
  const assets=(B.assets||[]).filter(a=>a.file&&a.file!==B.logo);
  const looksRaw=(B.rules&&B.rules.looks)||{}; const looks=Object.keys(looksRaw).map(k=>{ const g=looksRaw[k].ground; const c=hex6((B.colors||{})[g]||g); return /^#[0-9A-F]{6}$/.test(c)?{name:looksRaw[k].name||k,hex:c}:null; }).filter(Boolean);
  const dark=(B.colors&&B.colors.night)||'#111';
  const sec=(id,h,body)=>`<section class="bk-sec" id="bk-${id}" aria-labelledby="bk-${id}-h"><h4 id="bk-${id}-h">${h}</h4>${body}</section>`;
  const word=t=>`<button type="button" class="bk-line" data-copy="${esc(t)}"><span dir="auto" class="bk-t">${esc(t)}</span><span class="bk-cp" aria-hidden="true">Copy</span></button>`;
  let h='';
  if(B.logo) h+=sec('logo','Logo',`<div class="bk-tiles"><div class="bk-tile bk-light"><img src="${esc(base+B.logo)}" alt="${esc(B.name||'Logo')} on light"></div><div class="bk-tile bk-dark" style="background:${esc(dark)}"><img src="${esc(base+B.logo)}" alt="${esc(B.name||'Logo')} on dark"></div></div>`);
  const ink=hex6((B.colors||{}).ink||'#111111');
  if(pal.length) h+=sec('colours','Colours',`<div class="bk-sw">${pal.map(p=>{ const w=ratio(p.hex,'#FFFFFF'), k=/^#[0-9A-F]{6}$/.test(ink)?ratio(p.hex,ink):0, onW=w>=k, r=Math.max(w,k);
    return `<button type="button" class="bk-swb" data-copy="${esc(p.hex)}" data-hex="${esc(p.hex)}" aria-label="${esc(p.name)} ${esc(p.hex)}, tap to copy"><i style="background:${esc(p.hex)}"><span class="bk-aa" style="color:${onW?'#FFFFFF':esc(ink)}" aria-hidden="true">Aa</span></i><b>${esc(p.name)}</b><small>${esc(p.hex)}</small><small class="bk-rd${r<4.5?' low':''}">${onW?'White':'Dark'} text${r<4.5?' · big only':''}</small></button>`; }).join('')}</div><p class="small bk-tip">Tap a colour to copy its code. "Aa" shows the text colour that reads best on it.</p>`);
  if(fams.length) h+=sec('fonts','Fonts',`<input type="text" class="bk-q bk-try" id="bkTry" dir="auto" autocomplete="off" spellcheck="false" aria-label="Try your words in every font" placeholder="Try your words">`+fams.map(f=>`<div class="bk-font"><div class="bk-fn" dir="auto" style="font-family:'${esc(f.family)}',system-ui,sans-serif;${f.wt?'font-weight:'+esc(f.wt)+';':''}">${esc(f.family)}</div><div class="bk-fl">${esc(f.label)}</div>${sample?`<div class="bk-fs bk-sample" dir="auto" data-sample="${esc(sample)}" style="font-family:'${esc(f.family)}',system-ui,sans-serif;${f.wt?'font-weight:'+esc(f.wt)+';':''}">${esc(sample)}</div>`:''}<div class="bk-fs bk-fa" dir="ltr" style="font-family:'${esc(f.family)}',system-ui,sans-serif;${f.wt?'font-weight:'+esc(f.wt)+';':''}">Aa Bb Cc 0123</div></div>`).join(''));
  if(groups.length) h+=sec('words','Approved words',`<input type="search" class="bk-q" id="bkQ" dir="auto" autocomplete="off" aria-label="Search the approved words" placeholder="Search words"><p class="small bk-count" id="bkCount" aria-live="polite"></p><div id="bkWords">${groups.map(g=>`<div class="bk-grp" data-g><h5>${esc(g.label)} <span class="bk-n"><bdi>${g.lines.length}</bdi></span></h5>${g.lines.map((t,i)=>word(t).replace('class="bk-line"',i>=FOLD_WORDS&&g.lines.length>FOLD_WORDS+1?'class="bk-line" data-fold':'class="bk-line"')).join('')}${g.lines.length>FOLD_WORDS+1?`<button type="button" class="bk-more" data-more>Show all <bdi>${g.lines.length}</bdi></button>`:''}</div>`).join('')}</div><p class="small bk-none" id="bkNone" hidden>No word matches.</p>`);
  if(assets.length){ const gm={}; assets.forEach(a=>{ (gm[a.group||'Assets']=gm[a.group||'Assets']||[]).push(a); });
    h+=sec('assets','Assets',Object.keys(gm).map((g,gi)=>`<div class="bk-grp"><button type="button" class="bk-gh" data-grp aria-expanded="${gi<2}"><span class="bk-gt" dir="auto">${esc(g)}</span><span class="bk-gp" aria-hidden="true">${gm[g].slice(0,3).map(a=>`<img loading="lazy" alt="" src="${esc(base+(a.prev||a.file))}">`).join('')}</span><span class="bk-n"><bdi>${gm[g].length}</bdi></span><span class="bk-gc" aria-hidden="true"></span></button><div class="bk-as"${gi<2?'':' hidden'}>${gm[g].map(a=>`<figure class="bk-a" data-aid="${esc(a.id||'')}"><img loading="lazy" src="${esc(base+(a.prev||a.file))}" alt="${esc(a.label||a.id)}"><figcaption>${esc(a.label||a.id)}</figcaption></figure>`).join('')}</div></div>`).join('')); }
  if(looks.length) h+=sec('looks','Looks',`<div class="bk-lk">${looks.map(l=>`<div class="bk-look"><i style="background:${esc(l.hex)}"></i><b>${esc(l.name)}</b></div>`).join('')}</div>`);
  /* 3.18.0: occasion packs, with their season and what is inside; "Templates" opens the pack's chip */
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], dm=s=>{ const p=String(s).split('-'), y=p.length>2?' '+p[0]:'', m=+p[p.length-2], d=+p[p.length-1]; return d+' '+MON[m-1]+y; };
  const when=pk=>{ const on=o.season&&o.season(pk), ds=[].concat(pk.dates||[]).filter(x=>x&&x.from&&x.to);
    if(on) return {on:true,t:'In season now'}; if(!ds.length) return {t:'Always on'};
    if(!Array.isArray(pk.dates)) return {t:'Every year, '+dm(ds[0].from)+' – '+dm(ds[0].to)};
    const n0=new Date(), today=n0.getFullYear()+'-'+String(n0.getMonth()+1).padStart(2,'0')+'-'+String(n0.getDate()).padStart(2,'0'), next=ds.filter(x=>x.to>=today).sort((a,b)=>a.from.localeCompare(b.from))[0];
    return {t:next?'Next: '+dm(next.from)+' – '+dm(next.to):'Season over'}; };
  const packs=(B.packList||[]).filter(pk=>pk&&pk.id);
  if(packs.length) h+=sec('packs','Occasion packs',`<div class="bk-packs">${packs.map(pk=>{ const w=when(pk), nt=(pk.templates||[]).length, na=(pk.assets||[]).filter(a=>!a.hidden).length, nr=(pk.reels||[]).length;
    const what=[nt?nt+' template'+(nt>1?'s':''):'',na?na+' picture'+(na>1?'s':''):'',nr?nr+' reel'+(nr>1?'s':''):''].filter(Boolean).join(' · ');
    return `<div class="bk-pack"><div class="bk-pt"><b dir="auto">${esc(pk.name||pk.id)}</b><span class="bk-pw${w.on?' on':''}">${esc(w.t)}</span>${what?`<span class="bk-pn">${esc(what)}</span>`:''}</div>${pk.templateCat&&pk.templateCat.id&&nt&&o.openPack?`<button type="button" class="mini" data-pack="${esc(pk.templateCat.id)}">Templates</button>`:''}</div>`; }).join('')}</div>`);
  /* 2.94.0: chips under the title jump to each section (the page is long: assets and words) */
  const jumps=[['logo','Logo'],['colours','Colours'],['fonts','Fonts'],['words','Words'],['assets','Assets'],['looks','Looks'],['packs','Packs']].filter(([id])=>h.includes('id="bk-'+id+'"'));
  const d=o.dialog(`<div class="dlg-body bk"><div class="lib-head"><h3 id="bkH">Brand kit</h3><button type="button" class="mini" data-x>Done</button></div>
    ${jumps.length>2?`<nav class="bk-jump" aria-label="Sections">${jumps.map(([id,l])=>`<button type="button" data-j="${id}">${l}</button>`).join('')}</nav>`:''}
    ${h||'<p class="small">This brand kit has nothing to show yet.</p>'}<p class="small bk-foot">Changes to the brand kit are made by the owner.</p></div>`,'bk-dlg');
  d.setAttribute('aria-labelledby','bkH'); d.tabIndex=-1; d.focus();
  d.querySelector('[data-x]').onclick=()=>d.close();
  /* tap to copy */
  const head=d.querySelector('.lib-head'), jb=d.querySelector('.bk-jump'); if(head) d.style.setProperty('--bkh',head.offsetHeight+'px');
  d.addEventListener('click',e=>{ const pb=e.target.closest('[data-pack]'); if(pb){ d.close(); o.openPack(pb.dataset.pack); } });
  d.addEventListener('click',e=>{ const j=e.target.closest('[data-j]'), m=e.target.closest('[data-more]'), g=e.target.closest('[data-grp]');
    if(j){ const t=d.querySelector('#bk-'+j.dataset.j); if(t){ const off=(head?head.offsetHeight:0)+(jb?jb.offsetHeight:0)+8, sc=[d,d.querySelector('.dlg-body')].find(x=>x&&x.scrollHeight>x.clientHeight+4)||d;
      sc.scrollTo({top:t.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop-off,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); } return; }
    if(m){ const gp=m.closest('[data-g]'); gp.dataset.open='1'; gp.querySelectorAll('[data-fold]').forEach(l=>l.removeAttribute('data-fold')); m.remove(); return; }
    if(g){ const on=g.getAttribute('aria-expanded')!=='true'; g.setAttribute('aria-expanded',String(on)); g.nextElementSibling.hidden=!on; } });
  /* try your words: every font sample shows what you type (empty = the kit's own sample line) */
  const tr=d.querySelector('#bkTry'); if(tr) tr.addEventListener('input',()=>{ const v=tr.value.trim(); d.querySelectorAll('.bk-sample').forEach(x=>{ x.textContent=v||x.dataset.sample; }); });
  d.addEventListener('click',async e=>{ const b=e.target.closest('[data-copy]'); if(!b) return; const t=b.dataset.copy;
    let done=false; try{ await navigator.clipboard.writeText(t); done=true; }catch(_){}
    if(!done){ try{ const ta=document.createElement('textarea'); ta.value=t; ta.style.cssText='position:fixed;opacity:0'; d.appendChild(ta); ta.select(); done=document.execCommand('copy'); ta.remove(); }catch(_){} }
    o.toast(done?'Copied '+t:'Could not copy. Press and hold the text instead.'); });
  /* search (Arabic variants through Studio.normText) */
  const q=d.querySelector('#bkQ');
  const total=groups.reduce((a,g)=>a+g.lines.length,0);
  if(q) q.addEventListener('input',()=>{ const n=norm(q.value).trim(); let any=0;
    d.querySelector('#bkWords').classList.toggle('searching',!!n);   /* while searching, every match shows (no folding) */
    d.querySelectorAll('#bkWords [data-g]').forEach(g=>{ let c=0; g.querySelectorAll('.bk-line').forEach(l=>{ const m=!n||norm(l.dataset.copy).includes(n); l.hidden=!m; if(m) c++; }); g.hidden=!c; any+=c; });
    d.querySelector('#bkNone').hidden=!!any; d.querySelector('#bkCount').textContent=n&&any?any+' of '+total+' match':''; });
  /* fonts: wait for them like other pages do, then repaint the samples */
  if(fams.length&&o.fontsReady) o.fontsReady(fams.map(f=>f.family),6000).catch(()=>{});
  /* bsr-search: opened on one asset (from the hub search): its group opens and it scrolls into view, marked for a moment */
  if(o.asset){ const f=[...d.querySelectorAll('.bk-a[data-aid]')].find(x=>x.dataset.aid===o.asset); if(f){ const as=f.closest('.bk-as'); if(as){ as.hidden=false; const gh=as.previousElementSibling; if(gh) gh.setAttribute('aria-expanded','true'); } f.classList.add('bk-hit'); setTimeout(()=>{ try{ f.scrollIntoView({block:'center'}); }catch(_){} },60); setTimeout(()=>f.classList.remove('bk-hit'),2400); } }
  return d;
}
window.StudioBrandkit={open};
})();
