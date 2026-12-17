/* Team assets (Studio 2.3.0): the library of pictures the whole team adds (a partner's logo, a cut-out) and the add flow.
   Brand-agnostic. Lazy: Studio.lazy('teamassets',{css:1}) -> window.StudioTeamAssets.
   StudioTeamAssets.open({brand?,mode:'pick'|'manage',onPick(row),onPickMany?(rows),onClose?}) opens the full-screen library.
   StudioTeamAssets.blobOf(row) -> Promise<Blob> (the HD picture), StudioTeamAssets.recent(brand,n) -> Promise<{rows,urls}|null> (null = not available).
   A row is {id,brand,name,tags[],folder,path,prev_path,w,h,cutout,author,created_at}. Files: <brand>/assets/<id>/full.png + prev.png;
   since 3.23.0 full-<v>.png + prev-<v>.png + orig-<v>.jpg|png (the original) + edit-<v>.png (the cut-out's settings), and Edit picture
   writes a new full/prev/edit with a new <v> (the old files stay, so designs made before keep their picture).
   The background remover is assets/cutout-pro.js (StudioCutoutPro), loaded only when someone adds a picture. */
(function(){
'use strict';
const L=()=>(window.Studio&&window.Studio.lab)||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nrm=s=>window.Studio&&window.Studio.normText?window.Studio.normText(String(s||'')):String(s||'').toLowerCase();
const ic=n=>((L().ICON||{})[n])||'';
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(_){} return null; };
const MAX_LONG=2048, PREV_LONG=256, MAX_BYTES=25*1024*1024;
const GROUNDS=[['checker','Checker'],['white','White'],['black','Black'],['mid','Colour']];
const SORTS=[['new','Newest'],['name','Name A–Z'],['used','Most used on this device']];

/* ---------- small helpers ---------- */
const cleanName=f=>String(f||'').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_\-.]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
/* 3.24.0: a camera or chat app's file name (IMG_2041, IMG-20261210-WA0003, Screenshot 2026-12-10 at 10.22, 1000012345) is no
   name for the team's library: the Details step starts empty and asks for one instead */
const CAMERA_NAME=/^(?:img|image|dsc|dscn|dcim|pxl|photo|picture|pic|screenshot|screen shot|whatsapp image|unnamed|download|mmexport|received|fb img|snapchat|telegram)?(?:\s*(?:\d+|\(\d+\)|wa\d+|at|am|pm))*\s*$/i;
const autoName=f=>{ const n=cleanName(f); return CAMERA_NAME.test(n)?'':n; };
const fine=()=>{ try{ return matchMedia('(pointer:fine)').matches; }catch(_){ return false; } };
const cleanTags=a=>{ const seen=new Set(), out=[]; (a||[]).forEach(t=>{ t=String(t||'').replace(/\s+/g,' ').trim().slice(0,30); const k=nrm(t); if(t&&!seen.has(k)){ seen.add(k); out.push(t); } }); return out.slice(0,12); };
/* 3.45.1: Studio's canvasBlob when it is there (gives up after 20 s and tries toDataURL: Safari can stay silent when it is short of memory) */
const toBlob=(c,type,q)=>{ const S=window.Studio&&Studio.lab; return S&&S.canvasBlob?S.canvasBlob(c,type||'image/png',q):new Promise(r=>c.toBlob(r,type||'image/png',q)); };
const newAssetId=()=>(crypto.randomUUID?crypto.randomUUID():'a'+Date.now().toString(36)+Math.random().toString(36).slice(2));
function scaled(src,long){ const w=src.naturalWidth||src.width, h=src.naturalHeight||src.height, k=Math.min(1,long/Math.max(w,h));
  const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
  const x=c.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  if(k<0.5&&L().stepDown){ try{ const s=L().stepDown(src,c.width,c.height); x.drawImage(s,0,0,c.width,c.height); return c; }catch(_){} }
  x.drawImage(src,0,0,c.width,c.height); return c; }
const usesKey=b=>'studio:ta:uses:'+b;
const usesOf=b=>{ try{ return JSON.parse(ls(usesKey(b))||'{}')||{}; }catch(_){ return {}; } };
const bump=(b,id)=>{ const u=usesOf(b); u[id]=(u[id]||0)+1; ls(usesKey(b),JSON.stringify(u)); };
async function authorName(){ try{ const W=window.StudioWho||await window.Studio.lazy('who'); return (W&&W.author&&W.author())||null; }catch(_){ return null; } }
async function cutoutPro(){ try{ return window.StudioCutoutPro||await window.Studio.lazy('cutout-pro'); }catch(_){ return null; } }
async function cloud(){ return L().cloud?await L().cloud():window.StudioCloud; }
async function blobOf(row){ const C=await cloud(); return C.download(row.path); }
async function recent(brand,n){
  try{ const C=await cloud(); if(!C.teamAssetsReady||!(await C.session())||!(await C.isMember())||!(await C.teamAssetsReady())) return null;
    const rows=(await C.teamAssets(brand)).slice(0,n||6); const urls=rows.length?await C.fileUrls(rows.map(r=>r.prev_path||r.path)):{}; return {rows,urls}; }catch(_){ return null; } }

/* ---------- 3.23.0: a cut-out's settings travel with the asset, so its picture can be edited later ----------
   They are kept in a 1x1 PNG (edit-<v>.png) as a zTXt text chunk (tEXt where CompressionStream is missing), because the team's
   storage takes pictures only: {v:1, orig:<file name in the asset's folder>, w,h (the original's size), mode, tol, holes, spots,
   shadow, picks, strokes, at}. Strokes are in the original's pixels (assets/cutout-touch.js). */
const EDIT_KEY='studio-edit', PNG_SIG=[137,80,78,71,13,10,26,10];
const CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
const crc32=u=>{ let c=0xFFFFFFFF; for(let i=0;i<u.length;i++) c=CRC[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
async function zlib(u8,inflate){ const S=inflate?DecompressionStream:CompressionStream; return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new S('deflate'))).arrayBuffer()); }
async function editPng(obj){
  const one=document.createElement('canvas'); one.width=one.height=1; const png=new Uint8Array(await (await toBlob(one)).arrayBuffer());
  const enc=new TextEncoder(), z=typeof CompressionStream==='function', json=enc.encode(JSON.stringify(obj)), data=z?await zlib(json):json, kw=enc.encode(EDIT_KEY);
  const pre=kw.length+(z?2:1), body=new Uint8Array(pre+data.length); body.set(kw,0); body.set(data,pre);   /* keyword, NUL, (method 0), text */
  const ch=new Uint8Array(12+body.length), dv=new DataView(ch.buffer); dv.setUint32(0,body.length); ch.set(enc.encode(z?'zTXt':'tEXt'),4); ch.set(body,8); dv.setUint32(8+body.length,crc32(ch.subarray(4,8+body.length)));
  const at=png.length-12, out=new Uint8Array(png.length+ch.length); out.set(png.subarray(0,at),0); out.set(ch,at); out.set(png.subarray(at),at+ch.length);   /* before IEND */
  return new Blob([out],{type:'image/png'}); }
async function readEdit(blob){
  const u=new Uint8Array(await blob.arrayBuffer()), dv=new DataView(u.buffer,u.byteOffset,u.byteLength), dec=new TextDecoder(); if(PNG_SIG.some((b,i)=>u[i]!==b)) return null;
  for(let p=8;p+12<=u.length;){ const len=dv.getUint32(p), type=dec.decode(u.subarray(p+4,p+8));
    if(type==='zTXt'||type==='tEXt'){ const b=u.subarray(p+8,p+8+len), nul=b.indexOf(0);
      if(nul>0&&dec.decode(b.subarray(0,nul))===EDIT_KEY){ let t=b.subarray(nul+(type==='zTXt'?2:1)); if(type==='zTXt'){ if(typeof DecompressionStream!=='function') return null; t=await zlib(t,true); }
        const o=JSON.parse(dec.decode(t)); return o&&o.v===1?o:null; } }
    if(type==='IEND') break; p+=12+len; }
  return null; }
const BRUSH='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.4 2.6a2.2 2.2 0 0 1 3 3L12 15l-4 1 1-4Z"/><path d="M6 19c-1.7 0-3-1.3-3-3"/></svg>';
async function touchMod(){ try{ return window.StudioCutoutTouch||await window.Studio.lazy('cutout-touch',{css:1}); }catch(_){ return null; } }
/* 3.29.0 crop and rotate before the background goes (assets/cutout-crop.js) */
const CROP='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>';
async function cropMod(){ try{ return window.StudioCutoutCrop||await window.Studio.lazy('cutout-crop',{css:1}); }catch(_){ return null; } }

/* ---------- tag editor + folder picker (used by the add flow and the edit sheet) ---------- */
function tagEditor(host,initial,suggest){
  let tags=cleanTags(initial);
  host.innerHTML=`<div class="ta-tags"><div class="ta-tagrow"></div><input type="text" class="ta-taginp" dir="auto" autocomplete="off" enterkeyhint="done" placeholder="Type a tag, press Enter" aria-label="Add a tag"></div><div class="ta-sugg chips" role="group" aria-label="Tags already used"></div>`;
  const row=host.querySelector('.ta-tagrow'), inp=host.querySelector('.ta-taginp'), sg=host.querySelector('.ta-sugg');
  const paint=()=>{ row.innerHTML=tags.map((t,i)=>`<span class="ta-tag" dir="auto">${esc(t)}<button type="button" data-rm="${i}" aria-label="Remove tag ${esc(t)}">${ic('close')}</button></span>`).join('');
    const have=new Set(tags.map(nrm)); const list=(suggest||[]).filter(t=>!have.has(nrm(t))).slice(0,8);
    sg.innerHTML=list.map(t=>`<button type="button" class="chip sm" data-sg="${esc(t)}" dir="auto">+ ${esc(t)}</button>`).join(''); sg.hidden=!list.length; };
  const add=v=>{ tags=cleanTags([...tags,...String(v).split(/[,،\n]/)]); inp.value=''; paint(); };
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===','||e.key==='،'){ e.preventDefault(); if(inp.value.trim()) add(inp.value); } else if(e.key==='Backspace'&&!inp.value&&tags.length){ tags.pop(); paint(); } });
  inp.addEventListener('input',()=>{ if(/[,،]/.test(inp.value)) add(inp.value); });
  inp.addEventListener('blur',()=>{ if(inp.value.trim()) add(inp.value); });
  host.addEventListener('click',e=>{ const r=e.target.closest('[data-rm]'), s=e.target.closest('[data-sg]'); if(r){ tags.splice(+r.dataset.rm,1); paint(); } else if(s){ add(s.dataset.sg); } });
  paint();
  return {get:()=>{ if(inp.value.trim()) add(inp.value); return tags.slice(); }};
}
function folderPicker(host,folders,initial){
  let cur=initial||'', list=[...new Set(folders.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  if(cur&&!list.includes(cur)) list.push(cur);
  host.innerHTML='<div class="chips ta-fchips" role="group" aria-label="Folder"></div><div class="ta-newf" hidden><input type="text" dir="auto" maxlength="30" autocomplete="off" placeholder="Folder name" aria-label="New folder name"></div>';
  const chips=host.querySelector('.ta-fchips'), nf=host.querySelector('.ta-newf'), inp=nf.querySelector('input'); let creating=false;
  const paint=()=>{ chips.innerHTML=`<button type="button" class="chip" data-f="" aria-pressed="${!creating&&!cur}">No folder</button>`+list.map(f=>`<button type="button" class="chip" data-f="${esc(f)}" aria-pressed="${!creating&&cur===f}" dir="auto">${esc(f)}</button>`).join('')+`<button type="button" class="chip add" data-new aria-pressed="${creating}">${ic('plus')}New folder</button>`; nf.hidden=!creating; };
  chips.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.hasAttribute('data-new')){ creating=true; paint(); inp.focus(); } else { creating=false; cur=b.dataset.f; paint(); } });
  paint();
  return {get:()=>creating?(inp.value.replace(/\s+/g,' ').trim().slice(0,30)||cur):cur};
}

/* ---------- 3.28.0: is this picture already in the library? ----------
   A fingerprint of a cut-out's 256 px preview (the PNG every asset has): a 64-bit difference hash of it on mid grey (its outline and
   inside), its aspect and the mean colour of its solid pixels, as "hash|aspect|rrggbb". Same aspect (within 6%), hash within 6 bits
   and colour within 48 = the same picture (a black and a white version of a logo are two pictures). The library's fingerprints are
   kept per preview file on this device (studio:ta:fp:<brand>); only previews with the same shape are ever fetched to make one. */
const FP_BITS=6, FP_ASPECT=.06, FP_COLOUR=48;
const fpKey=b=>'studio:ta:fp:'+b;
const fpStore=b=>{ try{ return JSON.parse(ls(fpKey(b))||'{}')||{}; }catch(_){ return {}; } };
function fpSave(b,m){ const k=Object.keys(m); if(k.length>400) k.slice(0,k.length-400).forEach(x=>delete m[x]); ls(fpKey(b),JSON.stringify(m)); }
function fingerprint(src){
  const w=src.width||src.naturalWidth, h=src.height||src.naturalHeight; if(!w||!h) return null;
  const s=document.createElement('canvas'); s.width=36; s.height=32; const x=s.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(src,0,0,36,32);
  const raw=x.getImageData(0,0,36,32).data; let n=0,R=0,G=0,Bl=0; for(let i=0;i<raw.length;i+=4) if(raw[i+3]>=128){ n++; R+=raw[i]; G+=raw[i+1]; Bl+=raw[i+2]; }
  const g=document.createElement('canvas'); g.width=9; g.height=8; const y=g.getContext('2d',{willReadFrequently:true});
  y.fillStyle='#808080'; y.fillRect(0,0,9,8); y.imageSmoothingEnabled=true; y.imageSmoothingQuality='high'; y.drawImage(s,0,0,9,8);
  const d=y.getImageData(0,0,9,8).data, L=i=>.299*d[i]+.587*d[i+1]+.114*d[i+2]; let hex='';
  for(let r=0;r<8;r++){ let v=0; for(let c=0;c<8;c++){ const i=(r*9+c)*4; v=v*2+(L(i)>L(i+4)?1:0); } hex+=v.toString(16).padStart(2,'0'); }
  const col=n?[R/n,G/n,Bl/n].map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''):'';
  return hex+'|'+(w/h).toFixed(3)+'|'+col;
}
/* how far apart two fingerprints are (bits of the hash), or Infinity when the shape or colour says they are different pictures */
function fpDist(a,b){ if(!a||!b) return Infinity; const [ha,ra,ca]=a.split('|'), [hb,rb,cb]=b.split('|');
  if(!(+rb>0)||Math.abs(+ra/+rb-1)>FP_ASPECT) return Infinity;
  if(ca||cb){ if(!ca||!cb) return Infinity; const p=t=>[0,2,4].map(i=>parseInt(t.substr(i,2),16)), u=p(ca), v=p(cb); if(Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])>FP_COLOUR) return Infinity; }
  let bits=0; for(let i=0;i<16;i+=2){ let x=parseInt(ha.substr(i,2),16)^parseInt(hb.substr(i,2),16); while(x){ bits+=x&1; x>>=1; } }
  return bits; }
const plural=(n,w)=>n+' '+w+(n===1?'':'s');

/* ---------- the library ---------- */
async function open(o){
  o=o||{}; const Lab=L(), brandObj=Lab.brand&&Lab.brand(), brand=o.brand||(brandObj&&brandObj.id)||'brand', mode=o.mode==='pick'?'pick':'manage';
  const dlg=Lab.dialog||(h=>{ const d=document.createElement('dialog'); d.className='dlg'; d.innerHTML=h; document.body.appendChild(d); d.showModal(); return d; });
  let rows=[], status='loading', q='', folder='', sort=ls('studio:ta:sort')||'new', selected=null, C=null, urls={}, busyAdd=false;
  let chosen=null;   /* 3.28.0: a Set of ids while selecting several, else null */
  let pend=o.files&&o.files.length?[...o.files]:null;   /* 3.24.0: pictures handed over (shared from another app): the add flow starts once the library is in */
  if(!SORTS.some(s=>s[0]===sort)) sort='new';
  const d=dlg(`<div class="ta-wrap">
    <div class="ta-top"><div class="ta-bar"><button type="button" class="ta-x" data-back aria-label="Back">${ic('back')}</button><h3 id="taTitle">Team assets</h3><button type="button" class="btn slim ta-addbtn" data-add>${ic('plus')}<span>Add</span></button></div>
      <label class="ta-search"><span class="sr-only">Search team assets</span>${ic('search')}<input type="search" id="taQ" dir="auto" autocomplete="off" placeholder="Search by name or tag" enterkeyhint="search"></label>
      <div class="ta-filters"><div class="chips ta-chips" id="taChips" role="group" aria-label="Folder"></div><button type="button" class="link ta-sort" data-sort aria-haspopup="dialog">${ic('sort')}<span id="taSortL">Newest</span></button><button type="button" class="link ta-selbtn" data-select aria-pressed="false" hidden>Select</button></div></div>
    <div class="ta-body" id="taBody" aria-live="polite"></div>
    <div class="ta-selbar" id="taSelBar" role="toolbar" aria-label="Selected assets" hidden>${mode==='pick'&&o.onPickMany?`<button type="button" class="ta-selact ta-seladd" data-seladd disabled>${ic('plus')}<span id="taAddN">Add</span></button>`:''}<button type="button" class="ta-selact" data-selfolder disabled>${ic('folder')}<span>Folder</span></button><button type="button" class="ta-selact ta-danger" data-selrm disabled>${ic('trash')}<span>Remove</span></button></div>
    <input type="file" id="taFile" accept="image/*" multiple hidden>
    <div class="ta-add" id="taAdd" hidden></div>
    <div class="ta-drop" aria-hidden="true"><span class="ta-drop-in">${ic('plus')}<b>Drop to add for the team</b></span></div></div>`,'ta-dlg ta-full');
  d.setAttribute('aria-labelledby','taTitle'); const $=s=>d.querySelector(s);
  const toast=(m,undo)=>{ document.querySelectorAll('.ta-toast').forEach(x=>x.remove()); const t=document.createElement('div'); t.className='ta-toast'; t.setAttribute('role','status'); const sp=document.createElement('span'); sp.textContent=m; t.appendChild(sp);
    /* 3.31.0: Undo after Remove (5 s) */
    if(undo){ const b=document.createElement('button'); b.type='button'; b.className='toast-btn'; b.textContent='Undo'; b.onclick=()=>{ t.remove(); undo(); }; t.appendChild(b); t.classList.add('has-btn'); }
    $('.ta-wrap').appendChild(t); setTimeout(()=>t.remove(),undo?5000:3800); };
  /* puts removed rows back (same ids and files, so nothing that points at them changes) */
  const undoRemove=list=>async()=>{ let back=0; for(const r of list){ try{ const n=await C.restoreTeamAsset(r); rows=rows.filter(x=>x.id!==r.id); rows.push(n||r); back++; }catch(_){} }
    rows.sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))); if(rows.length&&status==='empty') status='ok'; paint();
    toast(back===list.length?(back>1?'Put '+back+' assets back.':'Put back in the library.'):'Could not put '+(list.length-back)+' back. Try again.'); };

  /* previews load in batches as tiles scroll into view (signed links, like the calendar's design picker) */
  const pending=new Set(); let ft=0;
  const fill=()=>d.querySelectorAll('img[data-path]').forEach(im=>{ const u=urls[im.dataset.path]; if(u&&im.getAttribute('src')!==u){ im.src=u; } });
  const flush=()=>{ ft=0; const need=[...pending].filter(p=>!urls[p]); pending.clear(); if(!need.length||!C) return fill(); C.fileUrls(need).then(u=>{ Object.assign(urls,u); fill(); }).catch(()=>{}); };
  const io=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>es.forEach(en=>{ if(!en.isIntersecting) return; const im=en.target; io.unobserve(im); const p=im.dataset.path; if(urls[p]) im.src=urls[p]; else if(p){ pending.add(p); clearTimeout(ft); ft=setTimeout(flush,40); } }),{root:d,rootMargin:'400px 0px'}):null;
  const watchImgs=()=>d.querySelectorAll('#taBody img[data-path]').forEach(im=>{ if(im.getAttribute('src')) return; if(io) io.observe(im); else{ pending.add(im.dataset.path); clearTimeout(ft); ft=setTimeout(flush,40); } });

  const folders=()=>[...new Set(rows.map(r=>r.folder).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const allTags=()=>{ const n={}; rows.forEach(r=>(r.tags||[]).forEach(t=>{ n[t]=(n[t]||0)+1; })); return Object.keys(n).sort((a,b)=>n[b]-n[a]||a.localeCompare(b)); };
  const hay=r=>nrm([r.name,(r.tags||[]).join(' '),r.folder||''].join(' '));
  function shown(){ const nq=nrm(q).trim(); let list=rows.filter(r=>(!folder||r.folder===folder)&&(!nq||hay(r).includes(nq)));
    if(sort==='name') list=list.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base'}));
    else if(sort==='used'){ const u=usesOf(brand); list=list.slice().sort((a,b)=>(u[b.id]||0)-(u[a.id]||0)||String(b.created_at).localeCompare(String(a.created_at))); }
    return list; }
  function paintChips(){ const fs=folders(); if(folder&&!fs.includes(folder)) folder='';
    $('#taChips').innerHTML=`<button type="button" class="chip" data-folder="" aria-pressed="${!folder}">All</button>`+fs.map(f=>`<button type="button" class="chip" data-folder="${esc(f)}" aria-pressed="${folder===f}" dir="auto">${esc(f)}</button>`).join('');
    $('#taChips').hidden=!fs.length; const sl=(SORTS.find(s=>s[0]===sort)||SORTS[0])[1].replace(' on this device',''); $('#taSortL').textContent=sl; $('[data-sort]').title='Sort: '+sl; }
  function msg(icon,title,text,btns){ return `<div class="ta-note"><div class="ta-note-ic">${ic(icon)}</div><b>${esc(title)}</b><p>${esc(text)}</p>${btns||''}</div>`; }
  function paint(){
    const body=$('#taBody'); const live=status==='ok'; if(!live) dropSel();
    $('.ta-addbtn').hidden=!live;   /* r6: an empty library has one Add (in the note), not two */ $('.ta-search').hidden=!live; $('.ta-filters').hidden=!live; syncSel();
    if(status==='loading'){ body.innerHTML='<div class="ta-grid ta-skel" aria-label="Loading">'+'<div class="ta-sk"></div>'.repeat(9)+'</div>'; return; }
    if(status==='signedout'){ body.innerHTML=pend?msg('user','Sign in to add it for the team','Your picture waits here until you sign in.','<button type="button" class="btn slim" data-signin>Sign in</button>'):msg('user','Sign in to see the team’s assets','Everything the team adds is shared here.','<button type="button" class="btn slim" data-signin>Sign in</button>'); return; }
    if(status==='off'){ body.innerHTML=msg('lab','Team assets are switched on by the owner once','Ask them to approve it. Nothing is lost, and the brand assets keep working.'); return; }
    if(status==='offline'){ body.innerHTML=msg('clock','No connection','Team assets need the internet to load.','<button type="button" class="btn slim" data-retry>Try again</button>'); return; }
    if(status==='empty'){ body.innerHTML=msg('photo','No team assets yet','Add a logo or a cut-out and everyone on the team can use it.'+(fine()?' You can also drop or paste pictures here.':''),'<button type="button" class="btn slim" data-add>'+ic('plus')+'<span>Add</span></button>'); return; }
    paintChips(); const list=shown(); syncSel();
    if(!list.length){ body.innerHTML=`<p class="small ta-none">No assets match. Clear the search or pick All.</p>`; return; }
    body.innerHTML='<div class="ta-grid">'+list.map(r=>`<div class="ta-tile${selected===r.id?' sel':''}${chosen&&chosen.has(r.id)?' picked':''}" data-id="${esc(r.id)}"><button type="button" class="ta-pic" data-tile="${esc(r.id)}" aria-label="${esc(chosen?r.name:(mode==='pick'?'Use ':'Details for ')+r.name)}"${chosen?` role="checkbox" aria-checked="${chosen.has(r.id)}"`:''}><img alt="" decoding="async" data-path="${esc(r.prev_path||r.path)}"${urls[r.prev_path||r.path]?` src="${esc(urls[r.prev_path||r.path])}"`:''}><i class="ta-check" aria-hidden="true">${ic('check')}</i></button><span class="ta-cap"><span class="ta-capt"><b class="ta-nm" dir="auto">${esc(r.name)}</b><small class="ta-tg" dir="auto">${esc((r.tags||[]).join(' · '))||'&nbsp;'}</small></span><button type="button" class="ta-more" data-more="${esc(r.id)}" aria-label="Options for ${esc(r.name)}">${ic('more')}</button></span></div>`).join('')+'</div>';
    watchImgs(); if(selected){ const t=body.querySelector('.ta-tile.sel'); if(t&&t.scrollIntoView) t.scrollIntoView({block:'nearest'}); } }
  /* 3.28.0: select several, like Saved: the title counts, ✕ stops, Select all / Clear, and the bar's Folder and Remove act on all of them */
  function syncSel(){ const on=!!chosen, n=on?chosen.size:0, live=status==='ok', back=$('.ta-top .ta-bar [data-back]');
    if(back.dataset.on!==String(on)){ back.dataset.on=String(on); back.innerHTML=ic(on?'close':'back'); back.setAttribute('aria-label',on?'Stop selecting':'Back'); }
    $('#taTitle').textContent=on?(n?n+' selected':'Select assets'):'Team assets';
    const sb=$('[data-select]'), list=on?shown():[], every=on&&list.length>0&&list.every(r=>chosen.has(r.id));
    sb.textContent=on?(every?'Clear':'Select all'):'Select'; sb.setAttribute('aria-pressed',String(on)); sb.hidden=!live||(!on&&rows.length<2);
    $('[data-sort]').hidden=on; if(on) $('.ta-addbtn').hidden=true;
    $('#taSelBar').hidden=!on; $('#taSelBar').querySelectorAll('button').forEach(x=>{ x.disabled=!n; });
    /* 3.37.0: from a design, the selection goes in together (up to PICK_MAX side by side) */
    const an=$('#taAddN'); if(an){ an.textContent=n>PICK_MAX?'Up to '+PICK_MAX:n?'Add '+n:'Add'; if(n>PICK_MAX) $('[data-seladd]').disabled=true; } }
  function syncTiles(){ d.querySelectorAll('#taBody .ta-tile').forEach(t=>{ const p=!!chosen&&chosen.has(t.dataset.id), b=t.querySelector('.ta-pic'); t.classList.toggle('picked',p); if(chosen) b.setAttribute('aria-checked',String(p)); }); syncSel(); }
  function startSel(){ if(chosen||status!=='ok') return; chosen=new Set(); selected=null; d.classList.add('ta-selecting'); const N=window.Studio&&window.Studio.nav; if(N) N.push('ta-select',()=>{ endSel(true); }); paint(); }
  function endSel(fromBack){ if(!chosen) return; chosen=null; d.classList.remove('ta-selecting'); const N=window.Studio&&window.Studio.nav; if(!fromBack&&N) N.drop('ta-select'); if(d.open) paint(); }
  function dropSel(){ if(!chosen) return; chosen=null; d.classList.remove('ta-selecting'); const N=window.Studio&&window.Studio.nav; if(N) N.drop('ta-select'); }   /* without a repaint (the library is closing or emptied) */
  function toggleSel(id){ if(!chosen) return; chosen.has(id)?chosen.delete(id):chosen.add(id); try{ navigator.vibrate&&navigator.vibrate(6); }catch(_){} syncTiles(); }
  const PICK_MAX=6;
  const pickedRows=()=>rows.filter(r=>chosen&&chosen.has(r.id));
  /* one call per asset with a running count; stops at the first error and says how far it got */
  async function eachAsset(list,pr,verb,fn){ let done=0; for(const r of list){ pr.textContent=verb+' '+(done+1)+' of '+list.length+'…'; await fn(r); done++; } return done; }
  function moveSheet(){ const list=pickedRows(); if(!list.length) return; const f0=list[0].folder||'', same=list.every(r=>(r.folder||'')===f0);
    const m=dlg(`<div class="dlg-body ta-move"><h3 id="taMH">Move ${plural(list.length,'asset')} to</h3><div id="taMF"></div><p class="small ta-prog" id="taMProg" role="status" aria-live="polite"></p><div class="dlg-actions"><button type="button" class="mini" data-cancel>Cancel</button><button type="button" class="btn" id="taMGo">Move</button></div></div>`,'ta-move-dlg');
    m.setAttribute('aria-labelledby','taMH'); const M=s=>m.querySelector(s), fp=folderPicker(M('#taMF'),folders(),same?f0:'');
    M('[data-cancel]').onclick=()=>m.close();
    M('#taMGo').onclick=async()=>{ const to=fp.get()||null, go=M('#taMGo'), pr=M('#taMProg'); go.disabled=true; let done=0;
      try{ done=await eachAsset(list,pr,'Moving',async r=>{ if((r.folder||null)!==to){ await C.updateTeamAsset(r.id,{folder:to}); r.folder=to; } });
        if(to) ls('studio:ta:folder',to); m.close(); endSel(); toast(to?'Moved '+plural(done,'asset')+' to “'+to+'”.':'Took '+plural(done,'asset')+' out of their folders.');
      }catch(_){ const n=list.filter(r=>(r.folder||null)===to).length; go.disabled=false; pr.textContent=(n?'Moved '+n+' of '+list.length+'. ':'')+'Check your connection and try again.'; paint(); } };
  }
  function removeMany(){ const list=pickedRows(); if(!list.length) return; const one=list.length===1;
    const c=dlg(`<div class="dlg-body"><h3 id="taRH" dir="auto">Remove ${one?'“'+esc(list[0].name)+'”':list.length+' assets'}?</h3><p class="small">Designs that already use ${one?'it keep it':'them keep them'}.</p><p class="small ta-prog" id="taRProg" role="status" aria-live="polite"></p><div class="dlg-actions"><button type="button" class="mini" data-no>Cancel</button><button type="button" class="btn danger" data-yes>Remove</button></div></div>`,'ta-rm-dlg');
    c.setAttribute('aria-labelledby','taRH'); c.querySelector('[data-no]').onclick=()=>c.close();
    c.querySelector('[data-yes]').onclick=async()=>{ const b=c.querySelector('[data-yes]'), pr=c.querySelector('#taRProg'); b.disabled=true; let gone=0;
      try{ await eachAsset(list,pr,'Removing',async r=>{ await C.removeTeamAsset(r.id); rows=rows.filter(x=>x.id!==r.id); if(chosen) chosen.delete(r.id); gone++; });
        if(!rows.length) status='empty'; c.close(); endSel(); paint(); toast(gone>1?'Removed '+gone+' assets from the library.':'Removed from the library.',C.restoreTeamAsset?undoRemove(list):null);
      }catch(_){ if(!rows.length) status='empty'; b.disabled=false; pr.textContent=(gone?'Removed '+gone+' of '+list.length+'. ':'')+'Check your connection and try again.'; paint(); } };
  }

  async function load(){
    status='loading'; paint();
    try{ C=await cloud(); const R=C.checkMember||C.isMember;
      if(!(await C.session())||!(await R.call(C))){ status='signedout'; paint(); return; }
      if(!(await C.teamAssetsReady())){ status='off'; paint(); return; }
      rows=await C.teamAssets(brand); status=rows.length?'ok':'empty'; paint();
      if(pend){ const f=pend; pend=null; startFiles(f); }
    }catch(e){ status=(C&&C.netErr&&C.netErr(e))||/network|fetch|abort|timeout|offline/i.test(String(e&&e.message))?'offline':'offline'; paint(); }
  }

  /* ---- an asset's details: rename, tags, folder, remove ---- */
  function editSheet(r){
    const e=dlg(`<form class="dlg-body ta-edit" method="dialog"><h3 id="taEH">Edit asset</h3>
      <div class="ta-edit-top"><span class="ta-thumb"><img alt="" src="${esc(urls[r.prev_path||r.path]||'')}"></span><div class="field"><label class="lbl" for="taEN">Name</label><input type="text" id="taEN" dir="auto" maxlength="60" value="${esc(r.name)}" required autocomplete="off"></div></div>
      <div class="ta-pickrow ta-editrow"><button type="button" class="link ta-pick" data-editpic>${ic('photo')}<span>Edit picture</span></button></div>
      <div class="field"><span class="lbl">Folder</span><div id="taEF"></div></div>
      <div class="field"><span class="lbl">Tags</span><div id="taET"></div></div>
      ${r.author?`<p class="small">Added by ${esc(r.author)}</p>`:''}
      <div class="dlg-actions"><button type="button" class="mini" data-cancel>Cancel</button><button type="submit" class="btn" id="taES">Save</button></div>
      <button type="button" class="link ta-remove" data-remove>Remove from library</button></form>`,'ta-edit-dlg');
    e.setAttribute('aria-labelledby','taEH'); const E=s=>e.querySelector(s);
    const fp=folderPicker(E('#taEF'),folders(),r.folder||''), tg=tagEditor(E('#taET'),r.tags,allTags());
    E('[data-cancel]').onclick=()=>e.close();
    E('form').addEventListener('submit',async ev=>{ ev.preventDefault(); const name=E('#taEN').value.replace(/\s+/g,' ').trim(); if(!name){ E('#taEN').focus(); return; }
      const patch={name,tags:tg.get(),folder:fp.get()||null}; E('#taES').disabled=true;
      try{ await C.updateTeamAsset(r.id,patch); Object.assign(r,patch); e.close(); paint(); }catch(_){ E('#taES').disabled=false; toast('Could not save. Check your connection and try again.'); } });
    E('[data-remove]').onclick=()=>confirmRemove(r,e);
    E('[data-editpic]').onclick=()=>{ e.close(); editPicture(r); };
  }
  function confirmRemove(r,parent){
    const c=dlg(`<div class="dlg-body"><h3 id="taRH">Remove “${esc(r.name)}”?</h3><p class="small">Designs that already use it keep it.</p><div class="dlg-actions"><button type="button" class="mini" data-no>Cancel</button><button type="button" class="btn danger" data-yes>Remove</button></div></div>`);
    c.setAttribute('aria-labelledby','taRH'); c.querySelector('[data-no]').onclick=()=>c.close();
    c.querySelector('[data-yes]').onclick=async()=>{ const b=c.querySelector('[data-yes]'); b.disabled=true;
      try{ await C.removeTeamAsset(r.id); rows=rows.filter(x=>x.id!==r.id); if(!rows.length) status='empty'; c.close(); if(parent) parent.close(); paint(); toast('Removed from the library.',C.restoreTeamAsset?undoRemove([r]):null); }catch(_){ b.disabled=false; toast('Could not remove it. Try again.'); } };
  }
  function sortSheet(){
    const s=dlg(`<div class="dlg-body ta-sortsheet"><h3 id="taSH">Sort by</h3><div class="ta-sortlist" role="group" aria-labelledby="taSH">${SORTS.map(([k,l])=>`<button type="button" class="chip ta-sortopt" data-s="${k}" aria-pressed="${sort===k}">${esc(l)}</button>`).join('')}</div></div>`,'ta-sort-dlg');
    s.setAttribute('aria-labelledby','taSH');
    s.addEventListener('click',e=>{ const b=e.target.closest('[data-s]'); if(!b) return; sort=b.dataset.s; ls('studio:ta:sort',sort); s.close(); paint(); });
  }

  /* ---- the add flow: pick pictures -> background -> details -> upload (one overlay, no page jumps) ---- */
  const A=$('#taAdd'); let queue=[], qi=0, qTotal=0, cur=null, added=[], recomputeT=0, adding=false;
  const closeAdd=()=>{ A.hidden=true; A.innerHTML=''; cur=null; queue=[]; adding=false; d.classList.remove('ta-adding'); };
  const newCur=o=>Object.assign({file:null,key:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),name:'',mode:'keep',tol:50,holes:false,spots:[],shadow:true,info:null,miss:false,strokes:[],picks:[],picking:false,raw:null,src:null,full:null,result:null,token:0,analysis:null,busy:true,ground:'checker',dirty:false,whole:null,geo:null},o);
  const touched=()=>{ if(cur) cur.dirty=true; };   /* Edit picture saves only when something changed */
  const cutFlag=c=>c.mode!=='keep'||!!(c.analysis&&c.analysis.hasAlpha)||c.strokes.some(x=>x.m==='e');
  async function startFiles(files){
    files=[...files].filter(f=>f&&(/^image\//.test(f.type||'')||(Lab.isHeic&&Lab.isHeic(f)))); if(!files.length){ toast('Pick a picture file.'); return; }
    const ok=[]; files.forEach(f=>{ if(f.size>MAX_BYTES) toast('“'+(f.name||'That picture')+'” is over 25 MB. Try a smaller copy.'); else ok.push(f); });
    if(!ok.length) return;
    if(chosen) endSel();
    if(adding){ queue.push(...ok); qTotal+=ok.length; paintAddHead(); return; }
    queue=ok.slice(); qi=0; qTotal=ok.length; added=[]; adding=true; A.hidden=false; d.classList.add('ta-adding'); nextItem();
  }
  function paintAddHead(){ const t=A.querySelector('.ta-add-count'); if(t) t.textContent=qTotal>1?(qi+1)+' of '+qTotal:''; }
  async function nextItem(){
    if(qi>=queue.length){ finishAll(); return; }
    const f=queue[qi]; cur=newCur({file:f,name:autoName(f.name)});
    A.innerHTML=`<div class="ta-add-in"><div class="ta-bar"><button type="button" class="ta-x" data-addback aria-label="Close">${ic('close')}</button><h3 id="taAH">Add asset</h3><span class="small ta-add-count"></span></div><div class="ta-add-body"><div class="ta-stage"><p class="small">Opening picture…</p></div></div></div>`;
    paintAddHead();
    try{
      const src=await (Lab.loadFile?Lab.loadFile(f):createImageBitmap(f)); cur.base=cur.whole=scaled(src,MAX_LONG); if(src.close) src.close();   /* whole = the uncropped picture, for Crop */
      const P=await cutoutPro(); cur.P=P;
      try{ cur.analysis=P?await P.analyse(cur.base):null; }catch(_){ cur.analysis=null; }
      const s=cur.analysis&&cur.analysis.suggest; cur.mode=!P?'keep':(s==='logo'||s==='photo')?s:'keep';
      cur.fresh=cur.mode;
    }catch(_){ toast('That picture could not be opened.'); qi++; if(qi>=queue.length&&!added.length){ closeAdd(); return; } nextItem(); return; }
    bgStep();
  }
  function bgStep(){
    const c=cur, hasP=!!c.P, an=c.analysis||{};
    const note=!hasP?'The background remover is not available right now. You can still add the picture as it is.':an.hasAlpha?'This picture already has a see-through background.':'';
    A.querySelector('.ta-add-in').innerHTML=`<div class="ta-bar"><button type="button" class="ta-x" data-addback aria-label="Close">${ic('close')}</button><h3 id="taAH">${c.edit?'Edit picture':'Background'}</h3><span class="small ta-add-count"></span><button type="button" class="link ta-cropbtn" id="taCrop" title="Crop or rotate">${CROP}<span>Crop</span></button></div>
      <div class="ta-add-body"><div class="ta-stage" data-ground="${c.ground}"><canvas id="taPrev" aria-label="Preview of the picture"></canvas></div>
      <div class="ta-grounds" role="group" aria-label="Preview ground">${GROUNDS.map(([k,l])=>`<button type="button" class="ta-gr" data-g="${k}" data-ground="${k}" aria-pressed="${c.ground===k}" aria-label="${l}"><i></i></button>`).join('')}</div>
      <div class="ta-seg" role="group" aria-label="Background">${[['keep','Keep'],['logo','Logo'],['photo','Photo']].map(([k,l])=>`<button type="button" data-mode="${k}" aria-pressed="${c.mode===k}"${!hasP&&k!=='keep'?' disabled':''}>${l}</button>`).join('')}</div>
      ${c.legacy?'<p class="small ta-legacy">The original picture was not kept for this asset, so you edit the cut-out itself.</p>':''}
      <div class="ta-opts" id="taOpts"></div>
      <p class="small ta-prog" id="taProg" role="status" aria-live="polite">${esc(note)}</p></div>
      <div class="ta-add-foot"><button type="button" class="link" data-addback>Cancel</button><button type="button" class="btn slim" id="taNext" disabled>${c.edit?'Save':'Next'}</button></div>`;
    paintAddHead(); paintOpts(); syncPick(); recompute(true);
  }
  const PIPETTE='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z"/></svg>';
  const pickHint=()=>!cur||!cur.picking?'':cur.picks.length>=3?'Up to 3 colours. Remove one to pick another.':'Tap the background on the picture.';
  /* the pick is the colour under the tap, from the picture itself (a 5x5 average, so grain does not matter) */
  function pickAt(c,fx,fy){ const b=c.base, w=b.width, h=b.height, x0=Math.min(w-1,Math.max(0,Math.round(fx*(w-1)))), y0=Math.min(h-1,Math.max(0,Math.round(fy*(h-1)))), a=Math.max(0,x0-2), t=Math.max(0,y0-2), bw=Math.min(w,x0+3)-a, bh=Math.min(h,y0+3)-t;
    const d=b.getContext('2d').getImageData(a,t,bw,bh).data; let r=0,g=0,bl=0,n=0; for(let i=0;i<d.length;i+=4){ if(d[i+3]<128) continue; r+=d[i]; g+=d[i+1]; bl+=d[i+2]; n++; } if(!n) return null; return {rgb:[Math.round(r/n),Math.round(g/n),Math.round(bl/n)],at:[+fx.toFixed(4),+fy.toFixed(4)]}; }
  function paintOpts(){ const c=cur, host=A.querySelector('#taOpts'); if(!host) return;
    host.innerHTML=c.mode==='logo'?`<div class="ta-inrow" id="taIn" hidden></div>
      <label class="ta-row"><span class="lbl">Strength</span><input type="range" id="taTol" min="0" max="100" step="1" value="${c.tol}" aria-label="Strength"></label>
      ${toolsRow(true)}
      <p class="small ta-pickhint" id="taPickHint" aria-live="polite">${esc(pickHint())}</p>
      <div class="ta-swrow" id="taSw">${c.picks.map((q,i)=>`<span class="ta-swatch"><i style="background:rgb(${q.rgb.join(',')})"></i><button type="button" data-unpick="${i}" aria-label="Remove this colour">${ic('close')}</button></span>`).join('')}${c.picks.length?'<button type="button" class="link" id="taPickReset">Reset</button>':''}</div>
      <label class="ta-row ta-sw" id="taShRow" hidden><span>Keep the soft shadow<small class="small">It stays see-through under the picture</small></span><input type="checkbox" class="switch" id="taShadow" role="switch" ${c.shadow?'checked':''}></label>`
      :c.mode==='photo'?`<div class="ta-inrow" id="taIn" hidden></div>
      <label class="ta-row"><span class="lbl">Strength</span><input type="range" id="taTol" min="0" max="100" step="1" value="${c.tol}" aria-label="Strength"></label>
      <p class="small">Best for a product or a person on a busy background. More strength trims the edge closer.</p>${toolsRow(false)}`:`<p class="small">${c.edit?'The picture stays exactly as it is.':'The picture is added exactly as it is.'}</p>${toolsRow(false)}`;
    syncInfo(); }
  /* 3.21.0 touch up: an Erase / Restore brush (assets/cutout-touch.js); its strokes replay on every new cut-out */
  /* 3.25.0: one row for the hand tools (Pick the background in Logo, Touch up everywhere); the edit count and Undo all wrap after them */
  function toolsRow(pick){ const c=cur, n=c.strokes.length; return `<div class="ta-pickrow ta-touchrow ta-tools">${pick?`<button type="button" class="link ta-pick" id="taPick" aria-pressed="${c.picking}">${PIPETTE}<span>Pick the background</span></button>`:''}<button type="button" class="link ta-pick" id="taTouch">${BRUSH}<span>Touch up</span></button>${n?`<span class="ta-touchst"><span class="small ta-touchn">${n===1?'1 edit':n+' edits'}</span><button type="button" class="link" id="taTouchReset">Undo all</button></span>`:''}</div>`; }
  function derive(){ const c=cur; if(!c||!c.src) return; const T=window.StudioCutoutTouch, cut=c.mode!=='keep'&&!!c.P;
    c.full=c.strokes.length&&T?T.apply(c.src,c.base,c.strokes):c.src;
    c.result=cut?(c.picking?c.full:c.P.trim(c.full,8)):(c.P&&(c.strokes.length||(c.analysis&&c.analysis.hasAlpha))?c.P.trim(c.full,8):c.full); }
  async function openTouch(){ const c=cur; if(!c||c.busy||!c.src||c.touching) return; let T=null;
    T=await touchMod();
    if(cur!==c) return; if(!T){ toast('Touch up could not open. Check your connection and try again.'); return; }
    if(c.picking){ c.picking=false; syncPick(); }
    const box=document.createElement('div'); box.className='ta-touch-host'; A.appendChild(box);
    const end=()=>{ c.touching=null; box.remove(); const b=A.querySelector('#taTouch'); if(b) b.focus({preventScroll:true}); };
    c.touching=T.open({host:box,base:c.base,src:c.src,strokes:c.strokes,ground:c.ground,
      onDone:s=>{ if(JSON.stringify(s)!==JSON.stringify(c.strokes)) c.dirty=true; c.strokes=s; end(); derive(); drawPrev(); paintOpts(); },onCancel:end}); }
  /* 3.29.0 Crop: the frame and the turn are chosen on the whole picture; Done cuts the picture again from the full-size file, so a small
     logo in a big photo keeps its sharpness. Taps, picked colours and Touch up strokes move with the picture; what falls outside goes. */
  async function openCrop(){ const c=cur; if(!c||!c.whole||c.touching||c.cropping||c.cutting||c.saving) return;
    const K=await cropMod(); if(cur!==c||c.touching||c.cropping) return; if(!K){ toast('Crop could not open. Check your connection and try again.'); return; }
    if(c.picking){ c.picking=false; paintOpts(); syncPick(); if(c.raw){ applyResult(); drawPrev(); } }
    const box=document.createElement('div'); box.className='ta-touch-host'; A.appendChild(box);
    const end=()=>{ c.cropping=null; box.remove(); const b=A.querySelector('#taCrop'); if(b) b.focus({preventScroll:true}); };
    c.cropping=K.open({host:box,src:c.whole,geo:c.geo,onDone:g=>{ end(); cropTo(c,g); },onCancel:end}); }
  async function cropTo(c,g){ const K=window.StudioCutoutCrop; if(!K||cur!==c) return; const g0=c.geo||{r:0,x:0,y:0,w:1,h:1};
    c.cutting=true; c.busy=true; ++c.token; clearTimeout(recomputeT);
    const nx=A.querySelector('#taNext'), pr=A.querySelector('#taProg'); if(nx) nx.disabled=true; if(pr) pr.textContent='Cropping…';
    let src=null, base=null;
    try{ if(c.file) src=await (Lab.loadFile?Lab.loadFile(c.file):createImageBitmap(c.file)); }catch(_){ src=null; }
    try{ base=K.render(src&&src.width?src:c.whole,g,MAX_LONG); }catch(_){ try{ base=K.render(c.whole,g,MAX_LONG); }catch(__){ base=null; } }
    try{ if(src&&src.close) src.close(); }catch(_){}
    if(cur!==c) return;
    if(!base){ c.cutting=false; c.busy=false; if(pr) pr.textContent='The picture could not be cropped. Try again.'; if(nx) nx.disabled=!c.result; return; }
    const m=K.map(g0,g), inn=q=>q[0]>-1e-3&&q[0]<1+1e-3&&q[1]>-1e-3&&q[1]<1+1e-3, cl=v=>+Math.min(1,Math.max(0,v)).toFixed(5);
    const ow=c.base.width, oh=c.base.height, nw=base.width, nh=base.height;
    c.spots=c.spots.map(q=>({at:m(q.at[0],q.at[1]),clear:q.clear})).filter(q=>inn(q.at)).map(q=>({at:[cl(q.at[0]),cl(q.at[1])],clear:q.clear}));
    c.picks=c.picks.map(q=>({rgb:q.rgb,at:m(q.at[0],q.at[1])})).filter(q=>inn(q.at)).map(q=>({rgb:q.rgb,at:[cl(q.at[0]),cl(q.at[1])]}));
    if(c.strokes.length){ const a=m(0,0), b=m(1,0), k=Math.hypot((b[0]-a[0])*nw,(b[1]-a[1])*nh)/ow;
      c.strokes=c.strokes.map(st=>{ const p=[]; for(let i=0;i<st.p.length;i+=2){ const q=m(st.p[i]/ow,st.p[i+1]/oh); p.push(+(q[0]*nw).toFixed(1),+(q[1]*nh).toFixed(1)); } return {m:st.m,s:+(st.s*k).toFixed(2),p}; })
        .filter(st=>{ const r=st.s/2; for(let i=0;i<st.p.length;i+=2){ if(st.p[i]>-r&&st.p[i]<nw+r&&st.p[i+1]>-r&&st.p[i+1]<nh+r) return true; } return false; }); }
    c.geo=g; c.base=base; c.recrop=true; c.dirty=true; c.key='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    c.raw=null; c.src=base; c.full=base; c.result=null; c.info=null; c.miss=false; c.tapped=false;
    try{ c.analysis=c.P?await c.P.analyse(base):null; }catch(_){ c.analysis=null; }
    if(cur!==c) return; c.cutting=false;
    if(!c.modeSet&&c.P){ const s=c.analysis&&c.analysis.suggest; c.mode=s==='logo'||s==='photo'?s:'keep'; c.fresh=c.mode; c.tol=50; }   /* nothing chosen yet: the suggestion for the cropped picture */
    bgStep(); }
  /* 3.20.0 keep the inside: what is inside the outline stays; a tap on an inside area clears it (or keeps it again) */
  function syncInfo(){ const c=cur, el=A.querySelector('#taIn'), st=A.querySelector('.ta-stage'); if(!c) return; const i=c.info, n=i?(i.inside||0)+(i.cleared||0):0, cl=i?i.cleared||0:0;
    /* the shadow switch only when there is a real shadow (more than 0.3% of the picture), or while it is off */
    const sh=A.querySelector('#taShRow'); if(sh) sh.hidden=!(c.mode==='logo'&&(!c.shadow||i&&(i.shadow||0)>.003*c.base.width*c.base.height));
    if(st) st.dataset.tap=c.mode!=='keep'&&!c.picking&&n?'1':'0';
    if(!el) return; if(c.mode==='keep'||!i||(!n&&!c.miss)){ el.hidden=true; el.innerHTML=''; return; }
    const txt=c.miss?'Tap a closed area inside the picture, like the middle of an O.'
      :!cl?(n===1?'The inside area stays. Tap it to clear it.':'Inside areas stay. Tap one on the picture to clear it.')
      :cl===n?(n===1?'The inside area is cleared. Tap it to keep it.':'All '+n+' inside areas are cleared. Tap one to keep it.')
      :cl+' of '+n+' inside areas cleared. Tap one to change it.';
    const all=n>=2?(cl?'<button type="button" class="link" data-inall="keep">Keep all</button>':'<button type="button" class="link" data-inall="clear">Clear all</button>'):'';
    el.hidden=false; el.innerHTML=`<p class="small" id="taInHint" aria-live="polite">${esc(txt)}</p>${all}`; }
  /* the tap lands on the trimmed preview: map it back to the full picture through the trim box */
  function tapInside(e,cv){ const c=cur, res=c.result, raw=c.raw; if(!res||!raw) return; const r=cv.getBoundingClientRect(), bx=res.box||{x:0,y:0,w:res.width,h:res.height};
    const W=raw.width, H=raw.height, x=Math.min(W-1,Math.max(0,Math.floor(bx.x+(e.clientX-r.left)/r.width*bx.w))), y=Math.min(H-1,Math.max(0,Math.floor(bx.y+(e.clientY-r.top)/r.height*bx.h)));
    const a=raw.getContext('2d').getImageData(x,y,1,1).data[3];
    c.spots.push({at:[+(x/Math.max(1,W-1)).toFixed(5),+(y/Math.max(1,H-1)).toFixed(5)],clear:a>=128}); if(c.spots.length>24) c.spots.shift(); c.tapped=true; c.dirty=true;
    const st=A.querySelector('.ta-stage'); if(st){ const sr=st.getBoundingClientRect(), dot=document.createElement('span'); dot.className='ta-tapdot'; dot.style.left=(e.clientX-sr.left)+'px'; dot.style.top=(e.clientY-sr.top)+'px'; st.appendChild(dot); setTimeout(()=>dot.remove(),600); }
    recompute(true); }
  function syncPick(){ const st=A.querySelector('.ta-stage'); if(st) st.dataset.picking=cur&&cur.picking?'1':'0'; }
  function applyResult(){ if(cur&&cur.raw) derive(); }
  function drawPrev(){ const cv=A.querySelector('#taPrev'); if(!cv||!cur.result) return; const r=cur.result, k=Math.min(1,900/Math.max(r.width,r.height)); cv.width=Math.max(1,Math.round(r.width*k)); cv.height=Math.max(1,Math.round(r.height*k)); const x=cv.getContext('2d'); x.clearRect(0,0,cv.width,cv.height); x.imageSmoothingQuality='high'; x.drawImage(r,0,0,cv.width,cv.height); }
  async function recompute(now){
    const c=cur; clearTimeout(recomputeT); const go=async()=>{ const tok=++c.token; c.busy=true; const nx=A.querySelector('#taNext'), pr=A.querySelector('#taProg'); if(nx) nx.disabled=true;
      try{ let res;
        if(c.mode==='keep'||!c.P){ res=c.base; if(pr&&!(c.analysis&&c.analysis.hasAlpha)&&!c.P) {} }
        else{ if(pr) pr.textContent=c.mode==='photo'?'Working on the edges…':'Cutting out…';
          res=await c.P.run(c.base,{mode:c.mode,tolerance:c.tol,holes:c.holes,key:c.key,...(c.spots.length?{spots:c.spots.slice()}:{}),...(c.mode==='logo'&&!c.shadow?{shadow:false}:{}),...(c.mode==='logo'&&c.picks.length?{ground:c.picks.map(q=>q.rgb),seeds:c.picks.map(q=>q.at)}:{}),onProgress:t=>{ if(cur===c&&c.token===tok){ const p=A.querySelector('#taProg'); if(p) p.textContent=t; } }}); }
        if(cur!==c||c.token!==tok) return;
        c.raw=c.mode==='keep'||!c.P?null:res; c.src=res; derive();
        c.info=c.raw&&c.raw.info||null; const hits=c.info&&c.info.spots; c.miss=false;
        if(Array.isArray(hits)&&hits.length===c.spots.length){ c.miss=!!c.tapped&&!hits[hits.length-1]; c.spots=c.spots.filter((_,k)=>hits[k]); } c.tapped=false;
        if(pr) pr.textContent=c.analysis&&c.analysis.hasAlpha&&c.mode==='keep'&&!c.legacy?'This picture already has a see-through background.':''; c.busy=false; drawPrev(); syncInfo(); if(nx) nx.disabled=false;
      }catch(err){ if(cur!==c||c.token!==tok) return; c.mode='keep'; c.raw=null; c.src=c.base; c.info=null; c.spots=[]; derive(); c.busy=false; paintOpts(); A.querySelectorAll('.ta-seg [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode==='keep')));
        if(pr) pr.textContent='The background could not be removed here, so the picture stays as it is.'; drawPrev(); if(nx) nx.disabled=false; } };
    if(now) go(); else recomputeT=setTimeout(go,240);
  }
  function detailsStep(){
    const c=cur, last=ls('studio:ta:folder')||'', def=c.fresh==='logo'&&c.mode==='logo'?'Logos':(last||''), fs=folders(); if(def&&!fs.includes(def)) fs.push(def);
    A.querySelector('.ta-add-in').innerHTML=`<div class="ta-bar"><button type="button" class="ta-x" data-stepback aria-label="Back">${ic('back')}</button><h3 id="taAH">Details</h3><span class="small ta-add-count"></span></div>
      <div class="ta-add-body"><div class="ta-edit-top"><span class="ta-thumb big"><canvas id="taThumb"></canvas></span><div class="field"><label class="lbl" for="taAN">Name</label><input type="text" id="taAN" dir="auto" maxlength="60" required autocomplete="off" placeholder="Give it a name" value="${esc(c.name)}"></div></div>
      <div class="ta-dup" id="taDup" role="status" hidden></div>
      <div class="field"><span class="lbl">Folder</span><div id="taAF"></div></div>
      <div class="field"><span class="lbl">Tags <span class="lbl-opt">optional</span></span><div id="taAT"></div></div>
      <p class="small ta-prog" id="taProg" role="status" aria-live="polite"></p></div>
      <div class="ta-add-foot"><button type="button" class="link" data-addback>Cancel</button><button type="button" class="btn slim" id="taGo">Add for the team</button></div>`;
    paintAddHead(); const cv=A.querySelector('#taThumb'), r=c.result, k=Math.min(1,160/Math.max(r.width,r.height)); cv.width=Math.round(r.width*k)||1; cv.height=Math.round(r.height*k)||1; cv.getContext('2d').drawImage(r,0,0,cv.width,cv.height);
    c.fp=folderPicker(A.querySelector('#taAF'),fs,def); c.tg=tagEditor(A.querySelector('#taAT'),[],allTags());
    if(!c.name){ const n=A.querySelector('#taAN'); if(n) setTimeout(()=>{ if(n.isConnected&&!n.value) n.focus({preventScroll:true}); },80); }   /* a camera name (IMG_2041) was not kept: name it first */
    checkDup(c);
  }
  /* 3.28.0: already in the library? Compared with the library's fingerprints (see fingerprint()); a hint, never a block */
  let fpMap=null; const fps=()=>fpMap||(fpMap=fpStore(brand));
  async function libFps(aspect,budget){ const m=fps(), near=r=>!(r.w>0&&r.h>0)||Math.abs((r.w/r.h)/aspect-1)<=FP_ASPECT;
    const need=rows.filter(r=>near(r)&&!m[r.prev_path||r.path]).slice(0,24); let i=0, got=0;
    const one=async()=>{ while(i<need.length){ const r=need[i++]; try{ const bm=await createImageBitmap(await C.download(r.prev_path||r.path)); const f=fingerprint(bm); if(bm.close) bm.close(); if(f){ m[r.prev_path||r.path]=f; got++; } }catch(_){} } };
    if(need.length&&C&&C.download) await Promise.race([Promise.all([one(),one(),one()]),new Promise(r=>setTimeout(r,budget))]);
    if(got) fpSave(brand,m); return m; }
  async function checkDup(c){
    const host=A.querySelector('#taDup'); if(!host||c.edit) return; let hit=null;
    try{ c.print=fingerprint(scaled(c.result,PREV_LONG));   /* the same pixels as the preview that upload() stores (c.fp is the folder picker) */
      if(c.print&&rows.length){ const m=await libFps(c.result.width/c.result.height,8000); let best=Infinity;
        rows.forEach(r=>{ const g=fpDist(c.print,m[r.prev_path||r.path]); if(g<best){ best=g; hit=r; } }); if(best>FP_BITS) hit=null; } }catch(_){ hit=null; }
    if(cur!==c||!host.isConnected) return;
    host.dataset.dup=hit?hit.id:'none'; if(!hit){ host.hidden=true; return; }
    const pth=hit.prev_path||hit.path, lbl=qTotal>1?'Skip this one':mode==='pick'?'Use that one':'Show it';
    host.innerHTML=`<span class="ta-thumb"><img alt="" src="${esc(urls[pth]||'')}"></span><span class="ta-dup-t"><b>Already in the library?</b><span class="small" dir="auto">“${esc(hit.name)}” looks the same.</span></span><button type="button" class="link ta-dupuse" data-dupuse="${esc(hit.id)}">${lbl}</button>`;
    host.hidden=false;
    if(!urls[pth]&&C) C.fileUrls([pth]).then(u=>{ Object.assign(urls,u); const im=host.querySelector('img'); if(im&&u[pth]) im.src=u[pth]; }).catch(()=>{});
  }
  async function upload(){
    const c=cur, name=A.querySelector('#taAN').value.replace(/\s+/g,' ').trim(), go=A.querySelector('#taGo'), pr=A.querySelector('#taProg');
    if(!name){ A.querySelector('#taAN').focus(); pr.textContent='Give it a name first.'; return; }
    go.disabled=true; pr.textContent='Adding…'; const fol=c.fp.get()||null, tags=c.tg.get();
    try{
      const r=c.result, blob=await toBlob(r), prevBlob=await toBlob(scaled(r,PREV_LONG)); if(!blob) throw new Error('png');
      const v=Date.now().toString(36), extra=await keepOriginal(c,v);
      c.assetId=c.assetId||newAssetId();   // 3.45.1: one id for every try of this picture: Add again never makes a second asset
      const row=await C.saveTeamAsset({id:c.assetId,brand,name,tags,folder:fol,blob,prevBlob,w:r.width,h:r.height,cutout:cutFlag(c),author:await authorName(),v,extra});
      if(fol) ls('studio:ta:folder',fol);
      if(c.print){ fps()[row.prev_path||row.path]=c.print; fpSave(brand,fps()); }   /* 3.28.0: a second copy in the same batch is found too */
      rows.unshift(row); added.push(row); status='ok'; selected=row.id; folder=''; q=''; $('#taQ').value=''; try{ Object.assign(urls,await C.fileUrls([row.prev_path||row.path])); }catch(_){}
      qi++; paint(); if(qi<queue.length) nextItem(); else finishAll();
    }catch(e){ go.disabled=false; pr.textContent=e&&e.plain&&!e.offline?e.message:'Could not add it. Check your connection and try again.'; }   // 3.45.1: the real reason in words
  }
  /* 3.23.0: the original (at the size the remover used: a photo as JPEG, anything else as PNG) and the settings go with the asset */
  async function keepOriginal(c,v){ try{
    const f=c.file, jpg=!(c.analysis&&c.analysis.hasAlpha)&&(/jpe?g|heic|heif/i.test(f&&f.type||'')||!!(f&&Lab.isHeic&&Lab.isHeic(f)));
    const name='orig-'+v+(jpg?'.jpg':'.png'), ob=await toBlob(c.base,jpg?'image/jpeg':'image/png',jpg?.95:undefined); if(!ob) return [];
    return [{name,blob:ob},{name:'edit-'+v+'.png',blob:await editPng(editData(c,name))}];
  }catch(_){ return []; } }
  const editData=(c,orig)=>({v:1,orig,w:c.base.width,h:c.base.height,mode:c.mode,tol:c.tol,holes:c.holes||false,spots:c.spots.map(q=>({at:q.at,clear:!!q.clear})),shadow:c.shadow!==false,picks:c.picks.map(q=>({rgb:q.rgb,at:q.at})),strokes:c.strokes,at:new Date().toISOString()});
  function restoreEdit(c,ed){ const k=ed.w>0?c.base.width/ed.w:1, arr=v=>Array.isArray(v)?v:[], num=(v,d)=>Number.isFinite(+v)?+v:d, T=window.StudioCutoutTouch;
    c.mode=ed.mode==='logo'||ed.mode==='photo'?(c.P?ed.mode:'keep'):'keep'; c.tol=Math.max(0,Math.min(100,num(ed.tol,50))); c.holes=ed.holes==='all'||ed.holes===true?ed.holes:false;
    c.spots=arr(ed.spots).filter(q=>q&&Array.isArray(q.at)).slice(-24).map(q=>({at:[num(q.at[0],0),num(q.at[1],0)],clear:!!q.clear})); c.shadow=ed.shadow!==false;
    c.picks=arr(ed.picks).filter(q=>q&&Array.isArray(q.rgb)&&Array.isArray(q.at)).slice(0,3).map(q=>({rgb:q.rgb.slice(0,3).map(Number),at:[num(q.at[0],0),num(q.at[1],0)]}));
    let st=T?T.valid(ed.strokes):[]; if(Math.abs(k-1)>1e-6) st=st.map(x=>({m:x.m,s:x.s*k,p:x.p.map(n=>n*k)})); c.strokes=st; }
  /* 3.23.0 Edit picture: the add flow's Background step on an asset that is already in the library. It starts from the kept original
     and settings (assets added before 3.23.0 start from their cut-out), and Save writes new files; the old ones stay for older designs. */
  const isNet=e=>!!(e&&(e.offline||(C&&C.netErr&&C.netErr(e))))||(typeof navigator!=='undefined'&&navigator.onLine===false);
  async function editPicture(r){
    if(adding||!C||!r) return;
    queue=[]; qi=0; qTotal=0; added=[]; adding=true; A.hidden=false; d.classList.add('ta-adding');
    const c=cur=newCur({edit:r,name:r.name});
    A.innerHTML=`<div class="ta-add-in"><div class="ta-bar"><button type="button" class="ta-x" data-addback aria-label="Close">${ic('close')}</button><h3 id="taAH">Edit picture</h3><span class="small ta-add-count"></span></div><div class="ta-add-body"><div class="ta-stage"><p class="small">Opening picture…</p></div></div></div>`;
    try{
      const dir=String(r.path).replace(/[^/]*$/,''), m=/full-([a-z0-9]+)\.png$/i.exec(r.path); let ed=null;
      if(m){ try{ ed=await readEdit(await C.download(dir+'edit-'+m[1]+'.png')); }catch(e){ if(isNet(e)) throw e; ed=null; } }
      if(cur!==c) return;
      const blob=await C.download(ed&&ed.orig?dir+ed.orig:r.path); if(cur!==c) return; if(!blob) throw new Error('missing');
      c.file=new File([blob],'picture.'+(/jpe?g/i.test(blob.type||'')?'jpg':'png'),{type:blob.type||'image/png'}); c.modeSet=true;
      const src=await (Lab.loadFile?Lab.loadFile(c.file):createImageBitmap(blob));
      c.base=c.whole=scaled(src,MAX_LONG); if(src.close) src.close();
      const P=await cutoutPro(); c.P=P; try{ c.analysis=P?await P.analyse(c.base):null; }catch(_){ c.analysis=null; }
      if(ed&&Array.isArray(ed.strokes)&&ed.strokes.length) await touchMod();
      if(ed){ c.origName=String(ed.orig||'').replace(/^.*\//,'')||null; restoreEdit(c,ed); } else c.legacy=true;
    }catch(_){ if(cur===c){ closeAdd(); toast('The picture could not be opened. Check your connection and try again.'); } return; }
    if(cur!==c) return; bgStep();
  }
  async function saveEdit(){
    const c=cur; if(!c||!c.edit||c.saving||c.busy||!c.result) return; const r=c.edit;
    if(c.picking){ c.picking=false; applyResult(); }
    if(!c.dirty){ closeAdd(); return; }   /* nothing changed: nothing to upload */
    const nx=A.querySelector('#taNext'), pr=A.querySelector('#taProg'); c.saving=true; if(nx) nx.disabled=true; if(pr) pr.textContent='Saving…';
    try{
      const res=c.result, v=Date.now().toString(36), blob=await toBlob(res), prevBlob=await toBlob(scaled(res,PREV_LONG)); if(!blob) throw new Error('png');
      const orig=c.origName||String(r.path).replace(/^.*\//,''), extra=[];   /* before 3.23.0: the old cut-out stands for the original from now on */
      if(c.recrop) extra.push(...await keepOriginal(c,v));   /* 3.29.0: a new crop is a new original (the old one stays for older designs) */
      if(!extra.length) try{ extra.push({name:'edit-'+v+'.png',blob:await editPng(editData(c,orig))}); }catch(_){}
      const p=await C.updateTeamAssetPicture(r,{v,blob,prevBlob,w:res.width,h:res.height,cutout:cutFlag(c),extra});
      Object.assign(r,p); try{ Object.assign(urls,await C.fileUrls([r.prev_path||r.path])); }catch(_){}
      if(cur===c) closeAdd(); selected=r.id; if(status==='ok') paint(); toast('Picture saved. Designs made before keep the old one.');
    }catch(e){ c.saving=false; if(cur===c){ const n=A.querySelector('#taNext'), q=A.querySelector('#taProg'); if(n) n.disabled=false; if(q) q.textContent=e&&e.plain&&!e.offline?e.message:'Could not save. Check your connection and try again.'; } }
  }
  function finishAll(){
    const last=added[added.length-1];
    if(added.length&&o.onAdded){ try{ o.onAdded(added.slice()); }catch(_){} }
    if(mode==='pick'&&last&&added.length===1){ closeAdd(); finishPick(last); return; }   /* 3.25.0: added from a design = used in it, no extra tap */
    if(mode==='pick'&&last){ adding=true; A.querySelector('.ta-add-in').innerHTML=`<div class="ta-bar"><span style="width:44px"></span><h3 id="taAH">Added</h3><span style="width:44px"></span></div><div class="ta-add-body ta-done"><div class="ta-thumb big"><img alt="" src="${esc(urls[last.prev_path||last.path]||'')}"></div><b dir="auto">${esc(last.name)}</b><p class="small">${added.length>1?added.length+' assets are now':'It is now'} in the team library.</p></div><div class="ta-add-foot"><button type="button" class="link" data-addback>Back to library</button><button type="button" class="btn slim" data-usenow>Use it now</button></div>`; A.hidden=false; return; }
    closeAdd(); if(added.length) toast(added.length>1?added.length+' assets added for the team.':'Added for the team.');
  }
  const finishPick=r=>{ bump(brand,r.id); d.close(); if(o.onPick) o.onPick(r); };
  const finishMany=list=>{ list.forEach(r=>bump(brand,r.id)); d.close(); if(list.length===1&&o.onPick) o.onPick(list[0]); else o.onPickMany(list); };

  /* ---- events ---- */
  d.addEventListener('click',e=>{ const t=e.target; let b;
    if(t.closest('[data-back]')){ if(chosen&&A.hidden){ endSel(); return; } d.close(); return; }
    if(t.closest('[data-select]')){ if(!chosen){ startSel(); return; } const list=shown(); if(list.length&&list.every(r=>chosen.has(r.id))) list.forEach(r=>chosen.delete(r.id)); else list.forEach(r=>chosen.add(r.id)); syncTiles(); return; }
    if(t.closest('[data-seladd]')){ const list=pickedRows(); if(list.length&&list.length<=PICK_MAX&&o.onPickMany) finishMany(list); return; }
    if(t.closest('[data-selfolder]')){ moveSheet(); return; }
    if(t.closest('[data-selrm]')){ removeMany(); return; }
    if(b=t.closest('[data-dupuse]')){ const r=rows.find(x=>x.id===b.dataset.dupuse); if(!r) return;
      if(qTotal>1){ qi++; if(qi<queue.length) nextItem(); else finishAll(); return; }   /* several pictures: skip this one, go on */
      if(mode==='pick'){ closeAdd(); finishPick(r); return; }   /* from a design: use the one already there */
      closeAdd(); selected=r.id; folder=''; q=''; $('#taQ').value=''; paint(); return; }   /* the library: show it */
    if(t.closest('[data-add]')){ if(status==='off'||status==='signedout'||status==='offline') return; $('#taFile').value=''; $('#taFile').click(); return; }
    if(t.closest('[data-signin]')){ (Lab.ensureMember?Lab.ensureMember('Sign in to see the team’s assets and add your own.'):Promise.resolve(false)).then(ok=>{ if(ok) load(); }); return; }
    if(t.closest('[data-retry]')){ load(); return; }
    if(t.closest('[data-sort]')){ sortSheet(); return; }
    if(b=t.closest('[data-folder]')){ folder=b.dataset.folder; paint(); return; }
    if(b=t.closest('[data-more]')){ if(chosen){ toggleSel(b.dataset.more); return; } const r=rows.find(x=>x.id===b.dataset.more); if(r) editSheet(r); return; }
    if(b=t.closest('[data-tile]')){ if(chosen){ toggleSel(b.dataset.tile); return; } const r=rows.find(x=>x.id===b.dataset.tile); if(!r) return; if(mode==='pick') finishPick(r); else editSheet(r); return; }
    /* add flow */
    if(t.closest('[data-addback]')){ if(adding&&qi>=queue.length&&added.length){ closeAdd(); return; } closeAdd(); return; }
    if(t.closest('[data-usenow]')){ const r=added[added.length-1]; closeAdd(); if(r) finishPick(r); return; }
    if(t.closest('[data-stepback]')){ bgStep(); return; }
    if(b=t.closest('.ta-seg [data-mode]')){ if(b.disabled) return; if(cur.mode!==b.dataset.mode) touched(); cur.mode=b.dataset.mode; cur.modeSet=true;   /* scoped: a tap inside Touch up must never switch the mode (3.23.0 fix) */ cur.tol=50; cur.picks=[]; cur.picking=false; cur.spots=[]; cur.holes=false; cur.info=null; cur.miss=false; syncPick(); A.querySelectorAll('.ta-seg [data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); paintOpts(); recompute(true); return; }
    if(b=t.closest('[data-g]')){ cur.ground=b.dataset.g; A.querySelector('.ta-stage').dataset.ground=cur.ground; A.querySelectorAll('[data-g]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); return; }
    if(t.closest('#taPick')){ cur.picking=!cur.picking; paintOpts(); syncPick(); if(cur.mode==='logo'&&cur.raw){ applyResult(); drawPrev(); } return; }
    if(t.closest('#taTouch')){ openTouch(); return; }
    if(t.closest('#taCrop')){ openCrop(); return; }
    if(t.closest('#taTouchReset')){ touched(); cur.strokes=[]; derive(); drawPrev(); paintOpts(); return; }
    if(b=t.closest('[data-inall]')){ touched(); cur.holes=b.dataset.inall==='clear'?'all':false; cur.spots=[]; cur.miss=false; recompute(true); return; }
    if(t.id==='taPrev'&&cur&&!cur.picking&&cur.mode!=='keep'&&!cur.busy&&cur.info&&((cur.info.inside||0)+(cur.info.cleared||0))){ tapInside(e,t); return; }
    if(t.closest('#taPickReset')){ touched(); cur.picks=[]; cur.picking=false; paintOpts(); syncPick(); recompute(true); return; }
    if(b=t.closest('[data-unpick]')){ touched(); cur.picks.splice(+b.dataset.unpick,1); paintOpts(); recompute(true); return; }
    if(t.id==='taPrev'&&cur&&cur.picking&&cur.mode==='logo'){ if(cur.picks.length>=3){ const h=A.querySelector('#taPickHint'); if(h) h.textContent=pickHint(); return; }
      const r=t.getBoundingClientRect(), q=pickAt(cur,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height); if(q){ touched(); cur.picks.push(q); paintOpts(); const sw=A.querySelector('#taSw'); if(sw&&sw.scrollIntoView) sw.scrollIntoView({block:'nearest'}); recompute(true); } return; }
    if(t.closest('#taNext')){ if(cur.edit){ saveEdit(); return; } if(!cur.busy&&cur.result){ if(cur.picking){ cur.picking=false; applyResult(); } detailsStep(); } return; }
    if(t.closest('#taGo')){ upload(); return; } });
  d.addEventListener('input',e=>{ const t=e.target;
    if(t.id==='taQ'){ q=t.value; paint(); }
    else if(t.id==='taAN'&&cur){ cur.name=t.value; }
    else if(t.id==='taTol'){ touched(); cur.tol=+t.value; recompute(false); } });
  d.addEventListener('change',e=>{ if(e.target.id==='taShadow'){ touched(); cur.shadow=e.target.checked; recompute(true); } else if(e.target.id==='taFile') startFiles(e.target.files); });
  /* press and hold a tile opens its details (pick mode: a tap picks) */
  let hold=0, held=false; d.addEventListener('pointerdown',e=>{ const b=e.target.closest('[data-tile]'); if(!b||mode!=='pick'||chosen) return; held=false; hold=setTimeout(()=>{ held=true; const r=rows.find(x=>x.id===b.dataset.tile); if(r){ try{ navigator.vibrate&&navigator.vibrate(8); }catch(_){} editSheet(r); } },550); });
  ['pointerup','pointercancel','pointerleave'].forEach(n=>d.addEventListener(n,()=>clearTimeout(hold)));
  d.addEventListener('click',e=>{ if(held&&e.target.closest('[data-tile]')){ held=false; e.stopImmediatePropagation(); e.preventDefault(); } },true);
  const onPaste=e=>{ if(!d.isConnected||adding&&A.querySelector('#taAN')||cur&&cur.edit) return; const fs=[...(e.clipboardData&&e.clipboardData.files||[])].filter(f=>/^image\//.test(f.type)); if(fs.length&&(status==='ok'||status==='empty')){ e.preventDefault(); startFiles(fs); } };
  document.addEventListener('paste',onPaste);
  /* 3.24.0: drop pictures on the library (a computer) to add them, like paste; a dropped file never opens in the browser instead */
  const dropOK=()=>(status==='ok'||status==='empty')&&!(cur&&(cur.edit||cur.touching||cur.cropping));
  const hasFiles=e=>!!(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'));
  let dragN=0; const dragOff=()=>{ dragN=0; d.classList.remove('ta-dragging'); };
  d.addEventListener('dragenter',e=>{ if(!hasFiles(e)) return; e.preventDefault(); dragN++; if(dropOK()) d.classList.add('ta-dragging'); });
  d.addEventListener('dragover',e=>{ if(!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect=dropOK()?'copy':'none'; });
  d.addEventListener('dragleave',e=>{ if(!hasFiles(e)) return; if(--dragN<=0) dragOff(); });
  d.addEventListener('drop',e=>{ if(!hasFiles(e)) return; e.preventDefault(); dragOff(); if(dropOK()) startFiles(e.dataTransfer.files); });
  d.addEventListener('cancel',e=>{ if(cur&&cur.cropping){ e.preventDefault(); cur.cropping.close(true); return; } if(cur&&cur.touching){ e.preventDefault(); cur.touching.close(true); return; } if(!A.hidden){ e.preventDefault(); closeAdd(); return; } if(chosen){ e.preventDefault(); endSel(); } });
  d.addEventListener('close',()=>{ dropSel(); document.removeEventListener('paste',onPaste); if(io) io.disconnect(); clearTimeout(recomputeT); clearTimeout(hold); if(o.onClose) o.onClose(); });
  paint(); load();
  return d;
}
window.StudioTeamAssets={open,blobOf,recent};
})();
