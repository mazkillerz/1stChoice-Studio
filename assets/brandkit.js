/* Brand kit page (4.0: #brand on the hub; it was a pop-up). Lazy: Studio.lazy('brandkit',{css:1}) → StudioBrandkit.init(ctx) → {show({asset,sec})}.
   Brand-agnostic. Top to bottom: the brand guidelines (assets/guide.js: cover, then one section per topic, a specimen for every block type), then
   the working parts of the kit from brand.js: approved words (search, tap to copy), assets by group, occasion packs. A brand without a guide gets one made from its kit.
   Editing: Edit on every section (assets/brandkit-edit.js, signed-in team only). Export PDF: assets/guide-pdf.js (StudioGuidePdf.export).
   ctx = {root,brand,cloud,esc,haptic,icons,dialog,toast,nav,fontsReady,normText,season,openPack,back,member,signIn,who,phrasebook,teamAssets,pickDesign} */
(function(){
'use strict';
const KEYS={headlines:'Headlines',small:'Small lines',buttons:'Buttons',bio:'Map in bio',newPlace:'New place',cut:'Cut words',restock:'Restock',poll:'Poll',other:'Other',extra:'Extra'}, SKIP={placeName:1,write:1};
const FOLD_WORDS=4;   // lines shown per word group before "Show all"
const S=()=>window.Studio||{}, L=()=>S().lab||{};
const svg=(d,n)=>`<svg viewBox="0 0 24 24" width="${n||20}" height="${n||20}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={ok:svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>',16),no:svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',16),edit:svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',16),pdf:svg('<path d="M12 4v11M7.5 11 12 15.5 16.5 11"/><path d="M5 19.5h14"/>',18),pic:svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',24)};
const isHex=h=>/^#[0-9a-f]{6}$/i.test(h||''), rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>{ const c=rgb(h).map(v=>v/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const ratio=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const onColour=(hex,ink)=>ratio(hex,'#FFFFFF')>=ratio(hex,ink)?'#FFFFFF':ink;
const arabic=t=>/[\u0600-\u06FF]/.test(t||'');
const dateText=at=>{ const d=new Date(at); return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); };

function init(ctx){
  const root=ctx.root, B=ctx.brand, esc=ctx.esc, hap=k=>{ try{ ctx.haptic&&ctx.haptic(k||'tick'); }catch(_){} }, norm=ctx.normText||(s=>String(s||'').toLowerCase());
  const F=B.fonts||{}, C0=B.colors||{}, INK=isHex(C0.ink)?C0.ink:'#111111', PANEL=isHex(C0.panel)?C0.panel:'#F4F4F2', PAPER=isHex(C0.paper)?C0.paper:'#FFFFFF';
  const fam=(...l)=>[...new Set(l.filter(Boolean))].map(f=>`'${String(f).replace(/['"\\]/g,'')}'`).concat('system-ui','sans-serif').join(',');
  const attrFam=(f,wt)=>`font-family:${esc(fam(f))};${wt?'font-weight:'+esc(String(wt))+';':''}`;
  let G=null, guide=null, shown={}, built=false, stopChange=null, spy=null, busy=false;
  root.classList.add('bk'); root.style.setProperty('--bk-d',fam(F.latin,F.display)); root.style.setProperty('--bk-ar',fam(F.display,F.latin)); root.style.setProperty('--bk-tile',PAPER); root.style.setProperty('--bk-panel',PANEL); root.style.setProperty('--bk-ink',INK); root.style.setProperty('--bk-paper',PAPER);

  /* ---------- pictures: a calm box of the right shape, filled when it comes near the screen ---------- */
  const picBox=(ref,o)=>{ o=o||{}; return `<span class="bk-pic ${o.cls||''}" data-px="${o.px||640}" data-ref="${esc(JSON.stringify(ref||null))}"${o.tint?` data-tint="${esc(o.tint)}"`:''} data-alt="${esc(o.alt||'')}"${o.style?` style="${o.style}"`:''}></span>`; };
  let io=null;
  /* a one-colour picture: its shape as a mask over the colour (made with the DOM, so an address can never become markup) */
  function tinted(r,colour,alt){ const i=document.createElement('i'), m='url("'+String(r.url).replace(/["\\\n]/g,c=>encodeURIComponent(c))+'") center/contain no-repeat'; i.setAttribute('role','img'); i.setAttribute('aria-label',alt||''); i.style.aspectRatio=r.w+'/'+r.h; i.style.background=isHex(colour)?colour:INK; i.style.setProperty('-webkit-mask',m); i.style.setProperty('mask',m); return i; }
  async function fill(el){ if(el.dataset.on) return; el.dataset.on='1'; let ref=null; try{ ref=JSON.parse(el.dataset.ref); }catch(_){}
    const dpr=Math.min(3,window.devicePixelRatio||1), px=Math.round(Math.max(+el.dataset.px||640,Math.max(el.clientWidth,el.clientHeight)*dpr*.9));
    const r=ref&&G?await G.pic(ref,{brand:B,cloud:ctx.cloud,want:'screen',px:Math.min(px,1000)}).catch(()=>null):null;
    if(!el.isConnected) return;
    if(!r){ el.classList.add('none'); el.innerHTML=`<span class="bk-nopic">${IC.pic}<small>Picture coming</small></span>`; return; }
    el.style.setProperty('--ar',(r.w/r.h).toFixed(4)); el.classList.add('on',r.alpha?'cut':'full');
    if(el.dataset.tint&&r.alpha) el.replaceChildren(tinted(r,el.dataset.tint,el.dataset.alt));
    else el.innerHTML=`<img alt="${esc(el.dataset.alt)}" decoding="async" src="${esc(r.url)}" width="${r.w}" height="${r.h}">`; }
  function watch(box){ const l=box.querySelectorAll('.bk-pic:not([data-on])'); if(typeof IntersectionObserver!=='function'){ l.forEach(fill); return; }
    if(!io) io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ io.unobserve(e.target); fill(e.target); } }),{rootMargin:'600px 0px'}); l.forEach(x=>io.observe(x)); }

  /* ---------- one specimen per block type ---------- */
  const T=(t,x)=>t?`<span dir="auto"${x||''}>${esc(t)}</span>`:'';
  const need=(what,at)=>`<div class="bk-need"><b>Needs your words</b>${what?`<span dir="auto">${esc(what)}</span>`:''}<button type="button" class="mini" data-edit-at="${esc(at)}">Write it</button></div>`;
  const line=t=>`<button type="button" class="bk-line" data-copy="${esc(t)}"><span dir="auto" class="bk-t">${esc(t)}</span><span class="bk-cp" aria-hidden="true">Copy</span></button>`;
  const mark=ok=>`<i class="bk-mk ${ok?'ok':'no'}" aria-hidden="true">${ok?IC.ok:IC.no}</i>`;
  const live=b=>(b.items||[]).map((x,i)=>[x,i]).filter(([x])=>x!=null&&!(x&&x.hide));
  const R={
    quote:b=>`<figure class="bk-quote"><blockquote dir="auto">${esc(b.text||'')}</blockquote>${b.note?`<figcaption dir="auto">${esc(b.note)}</figcaption>`:''}</figure>`,
    text:b=>b.text?`<p class="bk-p" dir="auto">${esc(b.text)}</p>`:'',
    points:b=>`<ul class="bk-points">${live(b).map(([i])=>`<li><b dir="auto">${esc(i.t||'')}</b>${T(i.d)}</li>`).join('')}</ul>`,
    logos:b=>`<div class="bk-logos n${Math.min(3,live(b).length)}">${live(b).map(([i])=>{ const g=isHex(i.ground)?i.ground:PAPER; return `<figure class="bk-logo"><button type="button" class="bk-ltile" style="background:${esc(g)}" data-view="${esc(JSON.stringify(i.pic||null))}" data-ground="${esc(g)}"${i.tint?` data-tint="${esc(i.tint)}"`:''} data-label="${esc(i.label||'')}" data-note="${esc(i.note||'')}">${picBox(i.pic,{px:700,alt:i.label||B.name||'Logo',tint:i.tint,cls:'p-logo'})}</button><figcaption><b dir="auto">${esc(i.label||'')}</b>${T(i.note)}</figcaption></figure>`; }).join('')}</div>`,
    clearspace:b=>`<div class="bk-stage bk-clear" style="background:${esc(PAPER)}" data-clear="${+b.ratio||.5}"><div class="bk-zone"><div class="bk-zin">${picBox(b.pic,{px:900,alt:B.name||'Logo',cls:'p-logo'})}</div><em class="t">x</em><em class="b">x</em><em class="l">x</em><em class="r">x</em></div></div>${b.text?`<p class="bk-p" dir="auto">${esc(b.text)}</p>`:''}`,
    minsize:b=>`<div class="bk-mins">${[b.print?[b.print+' mm','In print',b.print+'mm']:null,b.screen?[b.screen+' px','On screen',b.screen+'px']:null].filter(Boolean).map(([v,l,w])=>`<div class="bk-stage bk-min" style="background:${esc(PAPER)}"><div style="width:${esc(w)}">${picBox(b.pic,{px:500,alt:B.name||'Logo',cls:'p-logo'})}<span class="bk-rule"></span></div><p><b><bdi>${esc(v)}</bdi></b> <span>${l}</span></p></div>`).join('')}</div>${b.text?`<p class="bk-p" dir="auto">${esc(b.text)}</p>`:''}`,
    misuse:b=>`<ul class="bk-mis">${live(b).map(([i])=>`<li><span class="bk-mt k-${esc(i.kind||'')}" style="background-color:${esc(PAPER)}" aria-hidden="true">${i.kind==='crowd'?'<s></s><s></s>':''}${picBox(b.pic,{px:500,cls:'p-logo',tint:i.kind==='recolour'?'#E0218A':''})}${i.kind==='crowd'?'<s></s><s></s>':''}</span><span class="bk-ml">${mark(false)}${T(i.label)}</span></li>`).join('')}</ul>`,
    colours:b=>{ const l=live(b).map(([i])=>i).filter(i=>isHex(i.hex)), sh=l.filter(i=>+i.share>0);
      return (sh.length>1?`<div class="bk-share" role="img" aria-label="${esc(sh.map(i=>i.name+' '+i.share+'%').join(', '))}">${sh.map(i=>`<i style="flex:${+i.share} 1 0;background:${esc(i.hex)};color:${onColour(i.hex,INK)}">${+i.share>=10?`<bdi>${+i.share}%</bdi>`:''}</i>`).join('')}</div>`:'')
        +`<div class="bk-sw n${Math.min(4,l.length)}">${l.map(i=>{ const hx=i.hex.toUpperCase(), c=onColour(hx,INK), r=ratio(hx,c); return `<div class="bk-card"><button type="button" class="bk-swb" data-copy="${hx}" data-hex="${hx}" aria-label="${esc(i.name||'')} ${hx}, tap to copy"><i style="background:${hx};color:${c}"><span class="bk-aa" aria-hidden="true">Aa</span><span class="bk-rd">${c==='#FFFFFF'?'White':'Dark'} words${r<4.5?', big only':''}</span></i><b dir="auto">${esc(i.name||hx)}</b><small class="bk-hx">${hx}</small></button><button type="button" class="bk-rgb" data-copy="${rgb(hx).join(', ')}" aria-label="${esc(i.name||'')} RGB ${rgb(hx).join(' ')}, tap to copy"><small>RGB <bdi>${rgb(hx).join(' ')}</bdi></small></button>${i.use?`<p dir="auto">${esc(i.use)}</p>`:''}</div>`; }).join('')}</div>`; },
    rules:b=>{ const l=live(b).map(([i])=>i), col=ok=>{ const x=l.filter(i=>!!i.ok===ok); return x.length?`<div class="bk-rl ${ok?'ok':'no'}"><h4>${ok?'Do':'Don’t'}</h4><ul>${x.map(i=>`<li>${mark(ok)}<span dir="auto">${esc(i.t||'')}</span></li>`).join('')}</ul></div>`:''; }; return `<div class="bk-rules">${col(true)}${col(false)}</div>`; },
    fonts:b=>`<div class="bk-fonts">${live(b).map(([i])=>{ const ar=arabic(i.sample); return `<div class="bk-font"><div class="bk-fs bk-sample" dir="auto" data-sample="${esc(i.sample||i.family)}" style="${attrFam(i.family,i.wt)}">${esc(i.sample||i.family)}</div><div class="bk-fa" dir="${ar?'rtl':'ltr'}" style="${attrFam(i.family,i.wt)}">${ar?'أ ب ت ث ج ح خ د ١٢٣':'Aa Bb Cc Dd 0123'}</div><div class="bk-fm"><b class="bk-fn" data-fam="${esc(i.family)}">${esc(i.family)}</b>${i.role?`<span class="bk-fl" dir="auto">${esc(i.role)}</span>`:''}</div>${i.use?`<p dir="auto">${esc(i.use)}</p>`:''}</div>`; }).join('')}</div>`,
    scale:b=>`<div class="bk-scale">${live(b).map(([i])=>`<div class="bk-sz"><div class="bk-szs" dir="auto" style="${attrFam(i.family,i.wt)}--s:${Math.max(10,Math.min(400,+i.size||40))}">${esc(i.sample||'')}</div><div class="bk-szm"><b dir="auto">${esc(i.label||'')}</b><span><bdi>${esc(String(i.size||''))}</bdi> · <bdi>${esc(i.family||'')}</bdi></span></div></div>`).join('')}</div>`,
    pictures:b=>`${b.text?`<p class="bk-p" dir="auto">${esc(b.text)}</p>`:''}<div class="bk-pics l-${esc(b.layout||'grid')} n${Math.min(6,live(b).length)}">${live(b).map(([i],k)=>i.draft?need(i.label,'item:'+k):`<figure><button type="button" class="bk-shot" data-view="${esc(JSON.stringify(i.pic||null))}" data-label="${esc(i.label||'')}" data-note="${esc(i.note||'')}">${picBox(i.pic,{px:b.layout==='hero'?1000:520,alt:i.label||''})}</button>${i.label||i.note?`<figcaption>${i.label?`<b dir="auto">${esc(i.label)}</b>`:''}${i.note?isHex(i.note)?`<span class="bk-dot"><i style="background:${esc(i.note)}"></i><bdi>${esc(i.note.toUpperCase())}</bdi></span>`:T(i.note):''}</figcaption>`:''}</figure>`).join('')}</div>`,
    words:b=>`<div class="bk-say">${live(b).map(([t])=>line(typeof t==='string'?t:t.t||'')).join('')}</div>`,
    swaps:b=>`<ul class="bk-swaps">${live(b).map(([i])=>`<li><span class="bk-s1">${mark(true)}<small>Say</small><b dir="auto">${esc(i.say||'')}</b></span><span class="bk-s2">${mark(false)}<small>Not</small><b dir="auto">${esc(i.not||'')}</b></span>${i.why?`<p dir="auto">${esc(i.why)}</p>`:''}</li>`).join('')}</ul>`,
    series:b=>live(b).map(([i,k])=>`<article class="bk-ser"><h4 dir="auto">${esc(i.name||'')}</h4>${i.draft?need('What it is about, how it looks, a few pictures.','item:'+k):`${i.line?`<p class="bk-p" dir="auto">${esc(i.line)}</p>`:''}${(i.pics||[]).length?`<div class="bk-pics l-strip n${Math.min(4,i.pics.length)}">${i.pics.map(p=>`<figure><button type="button" class="bk-shot" data-view="${esc(JSON.stringify(p))}" data-label="${esc(i.name||'')}">${picBox(p,{px:480,alt:i.name||''})}</button></figure>`).join('')}</div>`:''}${i.look?`<p class="bk-look"><b>The look</b> ${T(i.look)}</p>`:''}`}</article>`).join(''),
    formats:b=>`<div class="bk-fmts">${live(b).map(([i])=>{ const w=+i.w||1080, h=+i.h||1080, pc=v=>(+v/h*100).toFixed(2)+'%'; return `<div class="bk-fmt"><div class="bk-fd" style="aspect-ratio:${w}/${h}" aria-hidden="true">${i.circle?'<i class="c"></i>':`${i.top?`<i class="z t" style="height:${pc(i.top)}"><bdi>${+i.top}</bdi></i>`:''}${i.bottom?`<i class="z b" style="height:${pc(i.bottom)}"><bdi>${+i.bottom}</bdi></i>`:''}`}</div><div><b dir="auto">${esc(i.name||'')}</b><span class="bk-fz"><bdi>${w} × ${h}</bdi></span>${i.note?`<p dir="auto">${esc(i.note)}</p>`:''}</div></div>`; }).join('')}</div>`,
    checklist:b=>`<ul class="bk-check">${live(b).map(([t])=>`<li>${mark(true)}${T(typeof t==='string'?t:t.t||'')}</li>`).join('')}</ul>`
  };
  const block=(b,k)=>{ if(!b||b.hide) return ''; const f=R[b.type], t=b.title?`<h3 dir="auto">${esc(b.title)}</h3>`:'';
    const inner=b.draft?need('',''):f?f(b):b.text?R.text(b):'<p class="small">This part needs a newer Studio. Close Studio and open it again.</p>';
    return inner||t?`<div class="bk-block b-${esc(b.type||'')}" data-block="${k}">${t}${inner}</div>`:''; };
  const editBtn=(id,label)=>`<button type="button" class="mini bk-edit" data-edit="${esc(id)}" aria-label="Edit ${esc(label)}">${IC.edit}<span>Edit</span></button>`;
  function section(s,n,o){ o=o||{}; const kids=(s.blocks||[]).map(block).join('');
    return `<div class="bk-sh"><span class="bk-no" aria-hidden="true">${String(n).padStart(2,'0')}</span><h2 id="bk-${esc(s.id)}-h" dir="auto">${esc(s.title||'')}</h2>${o.still?'':editBtn(s.id,s.title||'this part')}</div>${s.lead?`<p class="bk-lead" dir="auto">${esc(s.lead)}</p>`:''}${!o.still&&guide.news[s.id]?`<p class="bk-news small"><span>Studio has a newer original for this part.</span><button type="button" class="link" data-news="${esc(s.id)}">See it</button></p>`:''}${s.draft?need('',''):kids}${o.still?'':extras(s)}`; }
  /* what Studio adds to a section by itself: try your words, the fonts and colours that are in the pickers but not in the guide */
  const addsTo=type=>((guide.sections.find(s=>(s.blocks||[]).some(b=>b&&b.type===type&&!b.hide))||{}).id);
  function kitFonts(){ const out=[], seen={}; const add=(f,l,w)=>{ if(f&&!seen[f]){ seen[f]=1; out.push({family:f,label:l||f,wt:w||''}); } }; (F.choices||[]).forEach(c=>add(c.family,c.label,c.wt)); add(F.display); add(F.body); add(F.latin); return out; }
  function extras(s){ let h=''; const blocks=(s.blocks||[]).filter(b=>b&&!b.hide), used=t=>new Set(guide.sections.flatMap(x=>(x.blocks||[]).filter(b=>b&&b.type===t&&!b.hide).flatMap(b=>b.items||[])).map(i=>String(i&&(i.family||i.hex)||'').toUpperCase()));
    if(s.id===addsTo('fonts')){ const u=used('fonts'), P=B.phrases||{}, sm=(P.headlines&&[].concat(P.headlines)[0])||B.name||'', more=kitFonts().filter(f=>!u.has(f.family.toUpperCase()));
      h+=`<div class="bk-block bk-tryb"><h3>Try your words</h3><input type="text" class="bk-q bk-try" id="bkTry" dir="auto" autocomplete="off" spellcheck="false" aria-label="Try your words in every font" placeholder="Type here to see every font">${more.length?`<details class="bk-more-f"><summary>${more.length} more in Studio</summary><div class="bk-fonts">${more.map(f=>`<div class="bk-font"><div class="bk-fs bk-sample" dir="auto" data-sample="${esc(sm)}" style="${attrFam(f.family,f.wt)}">${esc(sm)}</div><div class="bk-fm"><b class="bk-fn" data-fam="${esc(f.family)}">${esc(f.family)}</b></div></div>`).join('')}</div></details>`:''}</div>`; }
    if(s.id===addsTo('colours')){ const u=used('colours'), more=(B.palette||[]).filter(p=>isHex(p.hex)&&!u.has(p.hex.toUpperCase())); if(more.length) h+=`<div class="bk-block"><h3>Also in Studio</h3>${R.colours({items:more.map(p=>({name:p.name,hex:p.hex}))})}</div>`; }
    return h; }

  /* ---------- the working parts of the kit (brand.js) ---------- */
  const groups=()=>{ const P=B.phrases||{}, out=[]; Object.keys(P).forEach(k=>{ if(SKIP[k]) return; const l=[].concat(P[k]).filter(x=>typeof x==='string'&&x.trim()); if(l.length) out.push({label:KEYS[k]||k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),lines:[...new Set(l)]}); }); return out; };
  const work=(id,title,lead,body,right)=>`<section class="bk-sec bk-work" id="bk-${id}" aria-labelledby="bk-${id}-h"><div class="bk-sh"><h2 id="bk-${id}-h">${title}</h2>${right||''}</div>${lead?`<p class="bk-lead">${lead}</p>`:''}${body}</section>`;
  function wordsHtml(){ const g0=groups(); if(!g0.length) return ''; return work('words','Approved words','Tap a line to copy it.',`<input type="search" class="bk-q" id="bkQ" dir="auto" autocomplete="off" aria-label="Search the approved words" placeholder="Search words"><p class="small bk-count" id="bkCount" aria-live="polite"></p><div id="bkWords">${g0.map(g=>{ const f=g.lines.length>FOLD_WORDS+1; return `<div class="bk-grp" data-g><h3>${esc(g.label)} <span class="bk-n"><bdi>${g.lines.length}</bdi></span></h3>${g.lines.map((t,i)=>f&&i>=FOLD_WORDS?line(t).replace('class="bk-line"','class="bk-line" data-fold'):line(t)).join('')}${f?`<button type="button" class="bk-more" data-more>Show all <bdi>${g.lines.length}</bdi></button>`:''}</div>`; }).join('')}</div><p class="small bk-none" id="bkNone" hidden>No word matches.</p>`,
    ctx.phrasebook?'<button type="button" class="mini bk-side" data-phrasebook>Phrasebook</button>':''); }
  function assetsHtml(){ const l=(B.assets||[]).filter(a=>a.file&&!a.hidden), gm={}; if(!l.length) return ''; l.forEach(a=>{ (gm[a.group||'Assets']=gm[a.group||'Assets']||[]).push(a); }); const src=a=>esc((B.base||'')+(a.prev||a.file));
    return work('assets','Assets','Tap a picture to see it large or save it.',Object.keys(gm).map((g,gi)=>`<div class="bk-grp"><button type="button" class="bk-gh" data-grp aria-expanded="${gi<2}"><span class="bk-gt" dir="auto">${esc(g)}</span><span class="bk-gp" aria-hidden="true">${gm[g].slice(0,3).map(a=>`<img loading="lazy" alt="" src="${src(a)}">`).join('')}</span><span class="bk-n"><bdi>${gm[g].length}</bdi></span><span class="bk-gc" aria-hidden="true"></span></button><div class="bk-as"${gi<2?'':' hidden'}>${gm[g].map(a=>`<button type="button" class="bk-a" data-aid="${esc(a.id||'')}" data-view="${esc(JSON.stringify({asset:a.id}))}" data-label="${esc(a.label||a.id)}"><img loading="lazy" src="${src(a)}" alt=""><span dir="auto">${esc(a.label||a.id)}</span></button>`).join('')}</div></div>`).join(''),
      ctx.teamAssets?'<button type="button" class="mini bk-side" data-team-assets>Team assets</button>':''); }
  /* 3.18.0: occasion packs, with their season and what is inside; "Templates" opens the pack's chip */
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], dm=s=>{ const p=String(s).split('-'), y=p.length>2?' '+p[0]:'', m=+p[p.length-2], d=+p[p.length-1]; return d+' '+MON[m-1]+y; };
  const when=pk=>{ const on=ctx.season&&ctx.season(pk), ds=[].concat(pk.dates||[]).filter(x=>x&&x.from&&x.to);
    if(on) return {on:true,t:'In season now'}; if(!ds.length) return {t:'Always on'};
    if(!Array.isArray(pk.dates)) return {t:'Every year, '+dm(ds[0].from)+' – '+dm(ds[0].to)};
    const n0=new Date(), today=n0.getFullYear()+'-'+String(n0.getMonth()+1).padStart(2,'0')+'-'+String(n0.getDate()).padStart(2,'0'), next=ds.filter(x=>x.to>=today).sort((a,b)=>a.from.localeCompare(b.from))[0];
    return {t:next?'Next: '+dm(next.from)+' – '+dm(next.to):'Season over'}; };
  function packsHtml(){ const packs=(B.packList||[]).filter(pk=>pk&&pk.id); if(!packs.length) return '';
    return work('packs','Occasion packs','Ready pictures and templates for a season.',`<div class="bk-packs">${packs.map(pk=>{ const w=when(pk), nt=(pk.templates||[]).length, na=(pk.assets||[]).filter(a=>!a.hidden).length, nr=(pk.reels||[]).length, n=(k,s)=>k?k+' '+s+(k>1?'s':''):'';
      const what=[n(nt,'template'),n(na,'picture'),n(nr,'reel')].filter(Boolean).join(' · ');
      return `<div class="bk-pack"><div class="bk-pt"><b dir="auto">${esc(pk.name||pk.id)}</b><span class="bk-pw${w.on?' on':''}">${esc(w.t)}</span>${what?`<span class="bk-pn">${esc(what)}</span>`:''}</div>${pk.templateCat&&pk.templateCat.id&&nt&&ctx.openPack?`<button type="button" class="mini" data-pack="${esc(pk.templateCat.id)}">Templates</button>`:''}</div>`; }).join('')}</div>`); }

  /* ---------- the page ---------- */
  function coverHtml(){ const pics=((guide.cover&&guide.cover.pics)||[]).slice(0,3), upd=guide.updatedAt?'Updated '+dateText(guide.updatedAt)+(guide.updatedBy?' by '+guide.updatedBy:''):'';
    return `<div class="bk-cv${pics.length?'':' solo'}"><div class="bk-cvt">${B.logo?`<img class="bk-cvl" src="${esc((B.base||'')+B.logo)}" alt="${esc(B.name||'Logo')}">`:''}<h1 dir="auto" tabindex="-1">${esc(guide.title)}</h1>${guide.subtitle?`<p dir="auto">${esc(guide.subtitle)}</p>`:''}${upd?`<small dir="auto">${esc(upd)}</small>`:''}</div>${pics.length?`<div class="bk-cvp">${pics.map(p=>picBox(p,{px:900,cls:'p-cv'})).join('')}</div>`:''}</div>${editBtn(G.COVER,'the cover')}`; }
  const NOTE={signedout:'Sign in to edit this page.',offline:'No connection. This is the copy on this device.',off:'Editing switches on once the owner updates the database.'};
  const canEdit=()=>guide&&guide.state==='team';
  function paintState(){ root.classList.toggle('can-edit',canEdit()); const n=root.querySelector('.bk-state'); if(!n) return; const t=NOTE[guide.state]||''; n.hidden=!t; n.innerHTML=t?`<span>${t}</span>${guide.state==='signedout'?'<button type="button" class="link" data-bk-signin>Sign in</button>':''}`:''; }
  function paint(force){
    const secs=guide.sections.filter(s=>!s.hide), sig=x=>JSON.stringify(x);
    if(!built||force){ built=true; shown={};
      root.innerHTML=`<div class="sp-head bk-head"><button type="button" class="sp-back" data-back aria-label="Back">${ctx.icons&&ctx.icons.back||'‹'}</button><div class="sp-title"><b class="bk-name">Brand kit</b></div><button type="button" class="mini solid bk-pdf" data-pdf>${IC.pdf}<span>Export PDF</span></button></div>
        <header class="bk-cover"></header><p class="bk-state small" role="status" hidden></p><div class="bk-jw"><nav class="bk-jump" aria-label="Sections"></nav></div><div class="bk-guide"></div><div class="bk-tools">${wordsHtml()}${assetsHtml()}${packsHtml()}</div>`; }
    const cv=sig([guide.title,guide.subtitle,guide.cover,guide.updatedAt]); if(shown._cv!==cv){ shown._cv=cv; const h=root.querySelector('.bk-cover'); h.innerHTML=coverHtml(); watch(h); }
    /* only the sections that changed are drawn again, so the page never jumps when the team's version arrives */
    const box=root.querySelector('.bk-guide'), mix=sig([addsTo('fonts'),addsTo('colours'),(B.palette||[]).length]); [...box.children].forEach(el=>{ if(!secs.some(s=>'bk-'+s.id===el.id)) el.remove(); });
    secs.forEach((s,i)=>{ const k=sig([s,i,mix,!!guide.news[s.id]]); let el=[...box.children].find(x=>x.id==='bk-'+s.id); if(!el){ el=document.createElement('section'); el.className='bk-sec'; el.id='bk-'+s.id; el.setAttribute('aria-labelledby','bk-'+s.id+'-h'); }
      if(box.children[i]!==el) box.insertBefore(el,box.children[i]||null); if(shown[s.id]===k) return; shown[s.id]=k; el.innerHTML=section(s,i+1); measure(el); watch(el); });
    const jumps=secs.map(s=>[s.id,s.title]).concat([['words','Approved words'],['assets','Assets'],['packs','Packs']].filter(([id])=>root.querySelector('.bk-tools #bk-'+id))), nav=root.querySelector('.bk-jump'), js=sig(jumps);
    if(shown._j!==js){ shown._j=js; nav.innerHTML=jumps.map(([id,l])=>`<button type="button" class="chip" data-j="${esc(id)}" dir="auto">${esc(l)}</button>`).join(''); }
    paintState(); spyOn();
    const fams=[...new Set(guide.sections.flatMap(s=>(s.blocks||[]).flatMap(b=>Array.isArray(b&&b.items)?b.items.map(i=>i&&i.family):[])).concat(F.latin,F.display).filter(Boolean))]; if(ctx.fontsReady) ctx.fontsReady(fams,8000).catch(()=>{});
  }
  /* clear space drawn to measure: the room around the logo = ratio × the height of the logo picture */
  function measure(box){ box.querySelectorAll('[data-clear]').forEach(el=>{ const p=el.querySelector('.bk-pic'), z=el.querySelector('.bk-zone'), r=+el.dataset.clear; const set=()=>{ const ar=parseFloat(p.style.getPropertyValue('--ar'))||5, k=r/ar; z.style.setProperty('--pad',(k/(1+2*k)*100).toFixed(3)+'%'); };
      set(); new MutationObserver(set).observe(p,{attributes:true,attributeFilter:['style']}); }); }
  /* the chip of the section on screen is marked and kept in view */
  function topGap(){ const h=root.querySelector('.bk-head'), j=root.querySelector('.bk-jump'); return (h?h.offsetHeight:0)+(j?j.offsetHeight:0); }
  function spyOn(){ if(spy) return; let q=0; spy=()=>{ if(!q) q=requestAnimationFrame(()=>{ q=0; if(root.hidden) return; const y=topGap()+24; let id=null; root.querySelectorAll('.bk-sec').forEach(s=>{ if(s.getBoundingClientRect().top<=y) id=s.id.slice(3); });
      if(innerHeight+scrollY>=document.documentElement.scrollHeight-4){ const l=root.querySelectorAll('.bk-sec'); if(l.length&&scrollY>0) id=l[l.length-1].id.slice(3); }
      const nav=root.querySelector('.bk-jump'), hd=root.querySelector('.bk-head'); if(nav&&hd) root.classList.toggle('bk-stuck',nav.getBoundingClientRect().top<=hd.offsetHeight+1); if(!nav||nav.dataset.at===(id||'')) return; nav.dataset.at=id||''; nav.querySelectorAll('[data-j]').forEach(b=>{ const on=b.dataset.j===id; if(on) b.setAttribute('aria-current','true'); else b.removeAttribute('aria-current'); if(on) nav.scrollTo({left:b.offsetLeft-(nav.clientWidth-b.offsetWidth)/2,behavior:'smooth'}); }); }); };
    addEventListener('scroll',spy,{passive:true}); spy(); }
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* pictures above can still be loading (their boxes keep their shape, so the place is right the first time); looked at once more after the move */
function goTo(id,smooth){ const t=[...root.querySelectorAll('.bk-sec')].find(x=>x.id==='bk-'+id); if(!t) return; const y=()=>Math.max(0,Math.min(t.getBoundingClientRect().top+scrollY-topGap()-8,document.documentElement.scrollHeight-innerHeight)), glide=smooth&&!still(), far=y()-scrollY;
    if(glide&&Math.abs(far)>innerHeight*1.5) window.scrollTo({top:y()-Math.sign(far)*innerHeight*.6,behavior:'instant'});   // the page is long: glide only the last bit
    window.scrollTo({top:y(),behavior:glide?'smooth':'instant'}); let was=-1, mine=true; const fix=()=>{ if(!mine) return; if(scrollY!==was){ was=scrollY; setTimeout(fix,120); return; } if(Math.abs(y()-was)>4&&Math.abs(y()-was)<innerHeight) window.scrollTo({top:y(),behavior:'instant'}); }; const stop=()=>{ mine=false; }; addEventListener('touchstart',stop,{once:true,passive:true}); addEventListener('wheel',stop,{once:true,passive:true}); setTimeout(fix,300); }

  async function copyText(t){ let done=false; try{ await navigator.clipboard.writeText(t); done=true; }catch(_){}
    if(!done){ try{ const ta=document.createElement('textarea'); ta.value=t; ta.style.cssText='position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); done=document.execCommand('copy'); ta.remove(); }catch(_){} }
    hap(); ctx.toast(done?'Copied '+t:'Could not copy. Press and hold the text instead.'); }

  /* a picture large, with Save */
  function view(b){ let ref=null; try{ ref=JSON.parse(b.dataset.view); }catch(_){} if(!ref) return; hap(); const label=b.dataset.label||'', note=b.dataset.note||'', ground=b.dataset.ground||PAPER, tint=b.dataset.tint||'';
    const d=ctx.dialog(`<div class="dlg-body bk-v"><div class="lib-head"><h3 id="bkVH" dir="auto">${esc(label||'Picture')}</h3><button type="button" class="mini" data-x>Done</button></div><div class="bk-vp" style="background:${esc(ground)}"><span class="bk-vl small" role="status">Loading…</span></div>${note&&!isHex(note)?`<p dir="auto">${esc(note)}</p>`:''}<button type="button" class="btn" data-save disabled>Getting the full size…</button></div>`,'bk-vdlg');
    d.setAttribute('aria-labelledby','bkVH'); d.querySelector('[data-x]').onclick=()=>d.close(); const box=d.querySelector('.bk-vp'), save=d.querySelector('[data-save]');
    const put=r=>{ if(!d.isConnected||!r) return; if(tint&&r.alpha) box.replaceChildren(tinted(r,tint,label)); else box.innerHTML=`<img alt="${esc(label)}" src="${esc(r.url)}">`; box.classList.toggle('full',!r.alpha); };
    (async()=>{ const small=G.pic(ref,{brand:B,cloud:ctx.cloud,want:'screen',px:900}).then(r=>{ put(r); return r; }), big=await G.pic(ref,{brand:B,cloud:ctx.cloud,want:'print',px:2400})||await small; if(!d.isConnected) return;
      if(!big){ box.innerHTML='<span class="bk-vl small">This picture could not be loaded. Check your connection.</span>'; save.hidden=true; return; } put(big); save.disabled=false; save.textContent='Save picture';
      save.onclick=async()=>{ save.disabled=true; try{ let bl=await (await fetch(big.url)).blob();
          if(tint&&big.alpha){ const im=await new Promise((s,j)=>{ const i=new Image(); i.onload=()=>s(i); i.onerror=j; i.src=big.url; }), c=document.createElement('canvas'); c.width=big.w; c.height=big.h; const x=c.getContext('2d'); x.drawImage(im,0,0); x.globalCompositeOperation='source-in'; x.fillStyle=tint; x.fillRect(0,0,c.width,c.height); bl=await L().canvasBlob(c,'image/png'); }
          const ext=(bl.type.split('/')[1]||'png').replace('jpeg','jpg'), f=new File([bl],(String(label||B.name||'picture').trim().replace(/[^\p{L}\p{N}]+/gu,'-')||'picture')+'.'+ext,{type:bl.type}); const r=matchMedia('(pointer:coarse)').matches?await L().shareFiles([f]):false;
          if(r===false){ await L().downloadFiles([f]); ctx.toast(L().downNote(1)); } }catch(_){ ctx.toast('Could not save it. Try again.'); } save.disabled=false; }; })(); }

  /* ---------- Export PDF ---------- */
  async function exportPdf(){ if(busy) return; busy=true; hap(); const ac=new AbortController(); let done=false, lock=null;
    const d=ctx.dialog(`<div class="dlg-body bk-x"><h3 id="bkXH">Making your PDF</h3><div class="progress" data-prog><div class="progress-bar" role="progressbar" aria-label="Making the PDF" aria-valuemin="0" aria-valuemax="100"><i></i></div><span data-txt>Getting the pictures ready…</span></div><p class="small" data-note role="status">Keep Studio open. It takes a moment.</p><div class="dlg-actions"><button type="button" class="mini" data-cancel>Cancel</button><button type="button" class="btn" data-go hidden>Save PDF</button></div></div>`,'bk-xdlg');
    d.setAttribute('aria-labelledby','bkXH'); const q=s=>d.querySelector(s), bar=q('.progress-bar'), H=q('h3'), note=q('[data-note]'), go=q('[data-go]'), no=q('[data-cancel]');
    const prog=(f,i)=>{ if(done) return; const p=i||{}, n=+p.page||0, N=+p.pages||0, k=Math.max(0,Math.min(1,+f||0)); bar.setAttribute('aria-valuenow',String(Math.round(k*100))); bar.querySelector('i').style.width=Math.round(k*100)+'%'; q('[data-txt]').textContent=p.step==='finish'?'Almost done…':n&&N?`Making page ${n} of ${N}…`:'Getting the pictures ready…'; };
    const ask=e=>{ if(!done){ e.preventDefault(); e.returnValue=''; } }; addEventListener('beforeunload',ask); try{ lock=await navigator.wakeLock.request('screen'); }catch(_){}
    const free=()=>{ busy=false; removeEventListener('beforeunload',ask); if(lock) lock.release().catch(()=>{}); lock=null; };
    d.addEventListener('close',()=>{ if(!done){ ac.abort(); ctx.toast('Stopped. No PDF was made.'); } free(); }); no.onclick=()=>d.close();
    const fin=(title,text)=>{ done=true; free(); q('[data-prog]').hidden=true; H.textContent=title; note.textContent=text; no.textContent='Close'; };
    try{ const P=await S().lazy('guide-pdf'); const fresh=await G.load({brand:B,cloud:ctx.cloud,fresh:true}); if(ac.signal.aborted) return;
      const r=await P.export({brand:B,cloud:ctx.cloud,guide:G.printable(fresh),onProgress:prog,signal:ac.signal}); if(ac.signal.aborted||!d.isConnected) return; if(!r||!r.blob) throw new Error('empty');
      const f=new File([r.blob],r.name||(B.id||'brand')+'-brand-guidelines.pdf',{type:'application/pdf'}), size=f.size>1048576?(f.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(f.size/1024))+' KB', about=(r.pages?r.pages+' pages, ':'')+size+'.'+(fresh.state==='team'?'':' Made from the copy on this device.');
      const touch=matchMedia('(pointer:coarse)').matches, down=async()=>{ await L().downloadFiles([f]); fin('Saved!',about+' '+L().downNote(1)); go.hidden=false; go.textContent='Save again'; };
      /* iPhone: a share sheet needs a fresh tap after a long job, so the finished PDF waits for one */
      const save=async()=>{ go.disabled=true; const s=touch?await L().shareFiles([f]):false; go.disabled=false; if(s===false) return down(); if(s==='shared'){ fin('Saved!',about); go.textContent='Save again'; if(L().celebrate) L().celebrate(); } else fin('Your PDF is ready',about+(s==='cancelled'?' Not saved yet.':'')+' Tap Save PDF.'); go.hidden=false; };
      go.onclick=()=>{ hap(); save(); };
      if(touch){ fin('Your PDF is ready',about+' Tap Save PDF.'); go.hidden=false; go.focus({preventScroll:true}); } else await down();
    }catch(e){ if(ac.signal.aborted||(e&&e.name==='AbortError')||!d.isConnected) return; console.warn('pdf',e); fin('The PDF was not made',e&&e.plain?e.message:navigator.onLine===false?'No connection. Check your internet and try again.':'Close other apps or tabs and try again.'); go.hidden=false; go.textContent='Try again'; go.onclick=()=>{ d.addEventListener('close',()=>setTimeout(exportPdf,60),{once:true}); d.close(); }; } }

  /* ---------- editing ---------- */
  let opening=false;   // a second tap while the editor loads would open two
  async function edit(id,at,news){ if(opening||document.querySelector('.bke-dlg[open]')) return; opening=true; try{ await edit2(id,at,news); } finally{ opening=false; } }
  async function edit2(id,at,news){ hap(); if(!canEdit()){ if(guide.state==='signedout'){ if(await ctx.signIn()) await G.load({brand:B,cloud:ctx.cloud,fresh:true}); } if(!canEdit()){ ctx.toast(NOTE[guide.state]||'One moment, checking with the team…'); return; } }
    let E; try{ E=await S().lazy('brandkit-edit'); }catch(_){ ctx.toast('The editor did not open. Check your connection.'); return; }
    E[news?'news':'open']({ctx,G,guide,id,at,kitFonts:kitFonts(),preview:s=>{ const w=document.createElement('div'); w.className='bk bk-prev'; w.setAttribute('style',root.getAttribute('style')||''); w.innerHTML=section(s,Math.max(1,guide.sections.findIndex(x=>x.id===s.id)+1),{still:true}); measure(w); w.querySelectorAll('.bk-pic').forEach(x=>{ setTimeout(()=>fill(x),0); }); return w; },
      saved:()=>{ if(id!==G.COVER) setTimeout(()=>{ const t=[...root.querySelectorAll('.bk-sec')].find(x=>x.id==='bk-'+id), r=t&&t.getBoundingClientRect(); if(r&&(r.bottom<topGap()||r.top>innerHeight)) goTo(id); },50); }}); }

  root.addEventListener('click',e=>{ const c=s=>e.target.closest(s); let b;
    if(c('[data-back]')){ ctx.back(); return; } if(c('[data-pdf]')){ exportPdf(); return; } if(c('[data-bk-signin]')){ Promise.resolve(ctx.signIn()).then(ok=>{ if(ok) G.load({brand:B,cloud:ctx.cloud}); }); return; }
    if(b=c('[data-news]')){ edit(b.dataset.news,null,true); return; }
    if(b=c('[data-edit]')){ edit(b.dataset.edit); return; }
    if(b=c('[data-edit-at]')){ const sec=b.closest('.bk-sec').id.slice(3), bl=b.closest('[data-block]'); edit(sec,{block:bl?+bl.dataset.block:0,item:/^item:/.test(b.dataset.editAt)?+b.dataset.editAt.slice(5):null}); return; }
    if(b=c('[data-j]')){ hap(); goTo(b.dataset.j,true); return; } if(c('[data-phrasebook]')){ hap(); ctx.phrasebook(); return; } if(c('[data-team-assets]')){ hap(); ctx.teamAssets(); return; }
    if(b=c('[data-pack]')){ hap(); ctx.openPack(b.dataset.pack); return; } if(b=c('[data-copy]')){ copyText(b.dataset.copy); return; } if(b=c('[data-view]')){ view(b); return; }
    if(b=c('[data-more]')){ const gp=b.closest('[data-g]'); gp.querySelectorAll('[data-fold]').forEach(l=>l.removeAttribute('data-fold')); b.remove(); return; }
    if(b=c('[data-grp]')){ const on=b.getAttribute('aria-expanded')!=='true'; b.setAttribute('aria-expanded',String(on)); b.nextElementSibling.hidden=!on; } });
  root.addEventListener('input',e=>{ const t=e.target;
    if(t.id==='bkTry'){ const v=t.value.trim(); root.querySelectorAll('.bk-sample').forEach(x=>{ x.textContent=v||x.dataset.sample; }); return; }
    if(t.id!=='bkQ') return; const n=norm(t.value).trim(); let any=0, total=0; root.querySelector('#bkWords').classList.toggle('searching',!!n);   /* while searching, every match shows (no folding) */
    root.querySelectorAll('#bkWords [data-g]').forEach(g=>{ let k=0; g.querySelectorAll('.bk-line').forEach(l=>{ total++; const m=!n||norm(l.dataset.copy).includes(n); l.hidden=!m; if(m) k++; }); g.hidden=!k; any+=k; });
    root.querySelector('#bkNone').hidden=!!any; root.querySelector('#bkCount').textContent=n&&any?any+' of '+total+' match':''; });
  /* the phrasebook joined new lines to the kit's words */
  document.addEventListener('studio:phrases',()=>{ const w=root.querySelector('#bk-words'), q=root.querySelector('#bkQ'); if(w&&!(q&&q.value)&&!w.querySelector('[data-more]:focus')) w.outerHTML=wordsHtml(); });

  function hit(id){ const f=[...root.querySelectorAll('.bk-a[data-aid]')].find(x=>x.dataset.aid===id); if(!f){ const a=(B.assets||[]).find(x=>x.id===id); if(a) view({dataset:{view:JSON.stringify({asset:id}),label:a.label||id}}); return; } const as=f.closest('.bk-as'); as.hidden=false; as.previousElementSibling.setAttribute('aria-expanded','true'); f.classList.add('bk-hit'); setTimeout(()=>f.scrollIntoView({block:'center'}),60); setTimeout(()=>f.scrollIntoView({block:'center'}),420); setTimeout(()=>f.classList.remove('bk-hit'),2600); }
  async function show(w){ w=w||{};
    if(!guide) root.innerHTML='<div class="bk-wait" aria-busy="true"><div class="bk-cover sk"></div><div class="sk l"></div><div class="sk"></div></div>';
    try{ G=await S().lazy('guide'); guide=await G.load({brand:B,cloud:ctx.cloud}); }
    catch(_){ root.innerHTML='<div class="sv-note" style="margin:16px"><div class="sn-txt"><b>The brand kit did not open</b><p>Check your connection and try again.</p></div><button type="button" class="btn slim" data-again>Try again</button></div>'; root.querySelector('[data-again]').onclick=()=>show(w); return; }
    if(!stopChange) stopChange=G.onChange(g=>{ if(g.brand!==B.id) return; guide=g; if(built) paint(); });
    paint(); if(w.asset) hit(w.asset); else if(w.sec) goTo(w.sec); else if(scrollY<4){ const h=root.querySelector('h1'); if(h) h.focus({preventScroll:true}); } }
  return {show};
}
window.StudioBrandkit={init};
})();
