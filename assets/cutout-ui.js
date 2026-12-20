/* Remove background: ONE sheet for all of Studio (Big System Round, Part 7). Brand-agnostic.
   Lazy: Studio.lazy('cutout-ui',{css:1,global:'StudioCutoutUI'}). The look lives in cutout-ui.css (the Team assets library loads it too).
   The same screen everywhere: a tool page's photo, a Create / Board image layer, and Team assets (add + Edit picture mount it inline).

   StudioCutoutUI.open(source,{title?, mode?:'logo'|'photo'|'keep', settings?, onDone(canvas,meta), onCancel?}) -> Promise<dialog|null>
     source = HTMLImageElement | HTMLCanvasElement | ImageBitmap | Blob/File. A full-screen sheet opens and runs Auto at once
     (it picks Photo or Logo by looking at the picture), so one tap on Done keeps the result.
     onDone(canvas, meta): canvas = the cut-out at the source's size (long side up to 4096), transparent ground, NOT trimmed
       (so it drops into the same place). meta = {cut:bool (false = the user chose Original: nothing to change), mode, settings}.
     settings = meta.settings of an earlier run on the same source: the sheet reopens with that mode, Strength, taps, picked colours
       and Touch up strokes ("Edit cut-out"). Back (Studio.nav), Escape and Cancel close it without a change (onCancel).
   StudioCutoutUI.cutLayer(BD,node,{toast}) -> the Create / Board flow on an image layer: the cut-out goes in a new layer above the
     photo (same place, size and crop), the photo is hidden (not deleted, Undo brings it back). On a cut-out layer it reopens the
     sheet with its settings ("Edit cut-out"); Original puts the photo back in that layer. Layer attrs: cutSrc (the photo's imgId), cutEdit.
   StudioCutoutUI.isCut(node) -> true for a layer made by cutLayer.
   StudioCutoutUI.supported() -> '' or a short reason.  StudioCutoutUI.firstNote() -> the first-time download note ('' once it has run).
   Building blocks (Team assets): state(o), prepare(c,src), mount(host,c,o) -> {render,recompute,destroy}, settings(c,orig), restore(c,ed),
     scaled(src,long), fullSize(c,src). A state c holds the picture (base, whole, file), the choices (mode, tol, holes, spots, shadow, picks,
     strokes, geo) and the results (raw = the remover's canvas, src, full = src + strokes, result = full trimmed for the preview). */
(function(){
'use strict';
const L=()=>(window.Studio&&window.Studio.lab)||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=n=>((L().ICON||{})[n])||'';
const MAX_LONG=2048, OUT_LONG=4096, MB='15 MB';
const GROUNDS=[['checker','Checker'],['white','White'],['black','Black'],['mid','Colour']];
const SVG=p=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const BRUSH=SVG('<path d="M18.4 2.6a2.2 2.2 0 0 1 3 3L12 15l-4 1 1-4Z"/><path d="M6 19c-1.7 0-3-1.3-3-3"/>');
const CROP=SVG('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>');
const PIPETTE=SVG('<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z"/>');
const EYE=SVG('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>');
const MODES=[['keep','Original'],['photo','Photo'],['logo','Logo']];

async function proMod(){ try{ return window.StudioCutoutPro||await window.Studio.lazy('cutout-pro'); }catch(_){ return null; } }
async function touchMod(){ try{ return window.StudioCutoutTouch||await window.Studio.lazy('cutout-touch',{css:1}); }catch(_){ return null; } }
async function cropMod(){ try{ return window.StudioCutoutCrop||await window.Studio.lazy('cutout-crop',{css:1}); }catch(_){ return null; } }
function supported(){
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined') return 'This browser cannot do it yet.';
  try{ const c=new OffscreenCanvas(1,1); if(!c.getContext('2d')) return 'This browser cannot do it yet.'; }catch(_){ return 'This browser cannot do it yet.'; }
  return '';
}
const warmed=()=>{ try{ return localStorage.getItem('studio:cutout:ready')==='1'; }catch(_){ return false; } };
const firstNote=()=>warmed()?'':'First time only: this downloads about '+MB+', then it works offline.';

/* a canvas copy, long side <= long (step-down for big shrinks keeps it sharp) */
function scaled(src,long){ const w=src.naturalWidth||src.width, h=src.naturalHeight||src.height, k=Math.min(1,long/Math.max(w,h));
  const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
  const x=c.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  if(k<0.5&&L().stepDown){ try{ const s=L().stepDown(src,c.width,c.height); x.drawImage(s,0,0,c.width,c.height); return c; }catch(_){} }
  x.drawImage(src,0,0,c.width,c.height); return c; }

/* ---------- state ---------- */
const newKey=()=>'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function state(o){ return Object.assign({file:null,key:newKey(),name:'',mode:'keep',tol:50,holes:false,spots:[],shadow:true,info:null,miss:false,strokes:[],picks:[],picking:false,raw:null,src:null,full:null,result:null,token:0,analysis:null,busy:true,ground:'checker',dirty:false,whole:null,geo:null},o||{}); }
/* the picture in, the remover loaded, Auto's choice made (unless a mode was already chosen) */
async function prepare(c,src){
  c.base=c.whole=scaled(src,MAX_LONG);
  const P=await proMod(); c.P=P;
  try{ c.analysis=P?await P.analyse(c.base):null; }catch(_){ c.analysis=null; }
  const s=c.analysis&&c.analysis.suggest; c.fresh=!P?'keep':(s==='logo'||s==='photo')?s:'keep';
  if(!c.modeSet) c.mode=c.fresh;
  return c;
}
/* the choices as data (kept with a team asset in edit-<v>.png, or by a page for Edit cut-out); strokes are in the base picture's px */
const settings=(c,orig)=>({v:1,...(orig?{orig}:{}),w:c.base.width,h:c.base.height,mode:c.mode,tol:c.tol,holes:c.holes||false,spots:c.spots.map(q=>({at:q.at,clear:!!q.clear})),shadow:c.shadow!==false,picks:c.picks.map(q=>({rgb:q.rgb,at:q.at})),strokes:c.strokes,at:new Date().toISOString()});
function restore(c,ed){ if(!ed) return c; const k=ed.w>0?c.base.width/ed.w:1, arr=v=>Array.isArray(v)?v:[], num=(v,d)=>Number.isFinite(+v)?+v:d, T=window.StudioCutoutTouch;
  c.mode=ed.mode==='logo'||ed.mode==='photo'?(c.P?ed.mode:'keep'):'keep'; c.modeSet=true; c.tol=Math.max(0,Math.min(100,num(ed.tol,50))); c.holes=ed.holes==='all'||ed.holes===true?ed.holes:false;
  c.spots=arr(ed.spots).filter(q=>q&&Array.isArray(q.at)).slice(-24).map(q=>({at:[num(q.at[0],0),num(q.at[1],0)],clear:!!q.clear})); c.shadow=ed.shadow!==false;
  c.picks=arr(ed.picks).filter(q=>q&&Array.isArray(q.rgb)&&Array.isArray(q.at)).slice(0,3).map(q=>({rgb:q.rgb.slice(0,3).map(Number),at:[num(q.at[0],0),num(q.at[1],0)]}));
  let st=T?T.valid(ed.strokes):arr(ed.strokes); if(Math.abs(k-1)>1e-6) st=st.map(x=>({m:x.m,s:x.s*k,p:x.p.map(n=>n*k)})); c.strokes=st; return c; }
const isCutState=c=>c.mode!=='keep'||c.strokes.some(x=>x.m==='e');
/* the result at the source's own size: the remover works at <= 2048 px; a bigger photo keeps its sharp inside (the original pixels where
   the cut-out is solid) and takes the cut-out's clean edge, scaled up smoothly. Long side capped at 4096. */
function fullSize(c,src){ const r=c.full||c.src||c.base; if(!src) return r;
  const sw=src.naturalWidth||src.width, sh=src.naturalHeight||src.height, k=Math.min(1,OUT_LONG/Math.max(sw,sh)), W=Math.round(sw*k), H=Math.round(sh*k);
  if(c.geo&&(c.geo.r||c.geo.x||c.geo.y||c.geo.w!==1||c.geo.h!==1)) return r;   /* cropped: the crop already cut the picture again */
  if(W<=r.width+1||Math.abs(W/H-r.width/r.height)>.01) return r;
  const o=document.createElement('canvas'); o.width=W; o.height=H; const x=o.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(r,0,0,W,H);
  /* solid core: alpha 255 in the cut-out, then 1 px in, so the edge stays the cut-out's own */
  const m=document.createElement('canvas'); m.width=r.width; m.height=r.height; const mx=m.getContext('2d'); mx.drawImage(r,0,0); const md=mx.getImageData(0,0,r.width,r.height), d=md.data, w=r.width, h=r.height, a=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++) a[i]=d[i*4+3]===255?1:0;
  for(let y=0;y<h;y++) for(let xx=0;xx<w;xx++){ const i=y*w+xx; const core=a[i]&&(xx===0||a[i-1])&&(xx===w-1||a[i+1])&&(y===0||a[i-w])&&(y===h-1||a[i+w]); d[i*4]=d[i*4+1]=d[i*4+2]=0; d[i*4+3]=core?255:0; }
  mx.putImageData(md,0,0);
  const s=document.createElement('canvas'); s.width=W; s.height=H; const sx=s.getContext('2d'); sx.imageSmoothingQuality='high'; sx.drawImage(m,0,0,W,H); sx.globalCompositeOperation='source-in'; sx.drawImage(src,0,0,W,H);
  x.drawImage(s,0,0); m.width=m.height=0; s.width=s.height=0; o.info=r.info; return o; }

/* ---------- the sheet's body: one mount per picture (Team assets mounts it in its add overlay; open() in its own dialog) ----------
   o = {ok:'Done'|'Next'|'Save', title, onOk(c), onCancel?(), toast(msg), crop:true, legacy note via c.legacy}.
   Ids are shared with Team assets' tests: #taPrev, #taNext, #taTol, #taTouch, #taPick, .ta-seg [data-mode], #taProg … */
function mount(host,c,o){
  o=o||{}; let dead=false, recT=0; const outer=host.parentElement||host, Lab=L();
  const $=s=>host.querySelector(s), live=()=>!dead&&host.isConnected;
  const toast=m=>{ if(o.toast) o.toast(m); };
  const touched=()=>{ c.dirty=true; };
  function render(){
    const hasP=!!c.P, an=c.analysis||{}, auto=!c.modeSet&&c.fresh&&c.fresh!=='keep';
    const note=!hasP?'The background remover is not available right now. You can still use the picture as it is.':an.hasAlpha&&c.mode==='keep'?'This picture already has a see-through background.':'';
    host.innerHTML=`<div class="ta-bar"><button type="button" class="ta-x" data-addback aria-label="Close">${ic('close')}</button><h3 id="taAH">${esc(o.title||'Background')}</h3><span class="small ta-add-count"></span>${o.crop!==false?`<button type="button" class="link ta-cropbtn" id="taCrop" title="Crop or rotate">${CROP}<span>Crop</span></button>`:''}</div>
      <div class="ta-add-body"><div class="ta-stage" data-ground="${c.ground}"><canvas id="taPrev" aria-label="Preview of the picture"></canvas><button type="button" class="cu-cmp" id="cuCmp" aria-label="Hold to see the original" title="Hold to see the original" aria-pressed="false"${c.mode==='keep'?' hidden':''}>${EYE}<span>Before</span></button></div>
      <div class="ta-grounds" role="group" aria-label="Preview ground">${GROUNDS.map(([k,l])=>`<button type="button" class="ta-gr" data-g="${k}" data-ground="${k}" aria-pressed="${c.ground===k}" aria-label="${l}"><i></i></button>`).join('')}</div>
      <div class="ta-seg" role="group" aria-label="Background">${MODES.map(([k,l])=>`<button type="button" data-mode="${k}" aria-pressed="${c.mode===k}"${!hasP&&k!=='keep'?' disabled':''}>${l}${auto&&c.fresh===k?'<small class="cu-auto">Auto</small>':''}</button>`).join('')}</div>
      ${c.legacy?'<p class="small ta-legacy">The original picture was not kept for this asset, so you edit the cut-out itself.</p>':''}
      <div class="ta-opts" id="taOpts"></div>
      <p class="small ta-prog" id="taProg" role="status" aria-live="polite">${esc(note)}</p></div>
      <div class="ta-add-foot"><button type="button" class="link" data-addback>Cancel</button><button type="button" class="btn slim" id="taNext" disabled>${esc(o.ok||'Done')}</button></div>`;
    if(o.onRender) o.onRender(); paintOpts(); syncPick(); recompute(true);
  }
  const pickHint=()=>!c.picking?'':c.picks.length>=3?'Up to 3 colours. Remove one to pick another.':'Tap the background on the picture.';
  /* the pick is the colour under the tap, from the picture itself (a 5x5 average, so grain does not matter) */
  function pickAt(fx,fy){ const b=c.base, w=b.width, h=b.height, x0=Math.min(w-1,Math.max(0,Math.round(fx*(w-1)))), y0=Math.min(h-1,Math.max(0,Math.round(fy*(h-1)))), a=Math.max(0,x0-2), t=Math.max(0,y0-2), bw=Math.min(w,x0+3)-a, bh=Math.min(h,y0+3)-t;
    const d=b.getContext('2d').getImageData(a,t,bw,bh).data; let r=0,g=0,bl=0,n=0; for(let i=0;i<d.length;i+=4){ if(d[i+3]<128) continue; r+=d[i]; g+=d[i+1]; bl+=d[i+2]; n++; } if(!n) return null; return {rgb:[Math.round(r/n),Math.round(g/n),Math.round(bl/n)],at:[+fx.toFixed(4),+fy.toFixed(4)]}; }
  /* one row for the hand tools (Pick the background in Logo, Touch up everywhere); the edit count and Undo all wrap after them */
  function toolsRow(pick){ const n=c.strokes.length; return `<div class="ta-pickrow ta-touchrow ta-tools">${pick?`<button type="button" class="link ta-pick" id="taPick" aria-pressed="${c.picking}">${PIPETTE}<span>Pick the background</span></button>`:''}<button type="button" class="link ta-pick" id="taTouch">${BRUSH}<span>Touch up</span></button>${n?`<span class="ta-touchst"><span class="small ta-touchn">${n===1?'1 edit':n+' edits'}</span><button type="button" class="link" id="taTouchReset">Undo all</button></span>`:''}</div>`; }
  const strength=()=>`<label class="ta-row"><span class="lbl">Strength</span><input type="range" id="taTol" min="0" max="100" step="1" value="${c.tol}" aria-label="Strength"></label>`;
  function paintOpts(){ const el=$('#taOpts'); if(!el) return;
    el.innerHTML=c.mode==='logo'?`<div class="ta-inrow" id="taIn" hidden></div>${strength()}${toolsRow(true)}
      <p class="small ta-pickhint" id="taPickHint" aria-live="polite">${esc(pickHint())}</p>
      <div class="ta-swrow" id="taSw">${c.picks.map((q,i)=>`<span class="ta-swatch"><i style="background:rgb(${q.rgb.join(',')})"></i><button type="button" data-unpick="${i}" aria-label="Remove this colour">${ic('close')}</button></span>`).join('')}${c.picks.length?'<button type="button" class="link" id="taPickReset">Reset</button>':''}</div>
      <label class="ta-row ta-sw" id="taShRow" hidden><span>Keep the soft shadow<small class="small">It stays see-through under the picture</small></span><input type="checkbox" class="switch" id="taShadow" role="switch" ${c.shadow?'checked':''}></label>`
      :c.mode==='photo'?`<div class="ta-inrow" id="taIn" hidden></div>${strength()}
      <p class="small">For people, products and busy backgrounds. More strength trims the edge closer.</p>${toolsRow(false)}`
      :`<p class="small">${o.keepNote||'The picture stays exactly as it is.'}</p>${toolsRow(false)}`;
    const cmp=$('#cuCmp'); if(cmp) cmp.hidden=c.mode==='keep'&&!c.strokes.length;
    syncInfo(); }
  function derive(){ if(!c.src) return; const T=window.StudioCutoutTouch, cut=c.mode!=='keep'&&!!c.P;
    c.full=c.strokes.length&&T?T.apply(c.src,c.base,c.strokes):c.src;
    c.result=cut?(c.picking?c.full:c.P.trim(c.full,8)):(c.P&&(c.strokes.length||(c.analysis&&c.analysis.hasAlpha))?c.P.trim(c.full,8):c.full); }
  /* Touch up: an Erase / Restore brush (assets/cutout-touch.js), size slider, two fingers to zoom and move; its strokes replay on every new cut-out */
  async function openTouch(){ if(c.busy||!c.src||c.touching) return; const T=await touchMod();
    if(!live()) return; if(!T){ toast('Touch up could not open. Check your connection and try again.'); return; }
    if(c.picking){ c.picking=false; syncPick(); }
    const box=document.createElement('div'); box.className='ta-touch-host'; outer.appendChild(box);
    const end=()=>{ c.touching=null; box.remove(); const b=$('#taTouch'); if(b) b.focus({preventScroll:true}); };
    c.touching=T.open({host:box,base:c.base,src:c.src,strokes:c.strokes,ground:c.ground,
      onDone:s=>{ if(JSON.stringify(s)!==JSON.stringify(c.strokes)) c.dirty=true; c.strokes=s; end(); derive(); drawPrev(); paintOpts(); },onCancel:end}); }
  /* Crop: the frame and the turn are chosen on the whole picture; Done cuts the picture again from the full-size file, so a small
     logo in a big photo keeps its sharpness. Taps, picked colours and Touch up strokes move with the picture; what falls outside goes. */
  async function openCrop(){ if(!c.whole||c.touching||c.cropping||c.cutting||c.saving) return;
    const K=await cropMod(); if(!live()||c.touching||c.cropping) return; if(!K){ toast('Crop could not open. Check your connection and try again.'); return; }
    if(c.picking){ c.picking=false; paintOpts(); syncPick(); if(c.raw){ derive(); drawPrev(); } }
    const box=document.createElement('div'); box.className='ta-touch-host'; outer.appendChild(box);
    const end=()=>{ c.cropping=null; box.remove(); const b=$('#taCrop'); if(b) b.focus({preventScroll:true}); };
    c.cropping=K.open({host:box,src:c.whole,geo:c.geo,onDone:g=>{ end(); cropTo(g); },onCancel:end}); }
  async function cropTo(g){ const K=window.StudioCutoutCrop; if(!K||!live()) return; const g0=c.geo||{r:0,x:0,y:0,w:1,h:1};
    c.cutting=true; c.busy=true; ++c.token; clearTimeout(recT);
    const nx=$('#taNext'), pr=$('#taProg'); if(nx) nx.disabled=true; if(pr) pr.textContent='Cropping…';
    let src=null, base=null;
    try{ if(c.file) src=await (Lab.loadFile?Lab.loadFile(c.file):createImageBitmap(c.file)); else if(c.orig) src=c.orig; }catch(_){ src=null; }
    try{ base=K.render(src&&src.width?src:c.whole,g,MAX_LONG); }catch(_){ try{ base=K.render(c.whole,g,MAX_LONG); }catch(__){ base=null; } }
    try{ if(c.file&&src&&src.close) src.close(); }catch(_){}
    if(!live()) return;
    if(!base){ c.cutting=false; c.busy=false; if(pr) pr.textContent='The picture could not be cropped. Try again.'; if(nx) nx.disabled=!c.result; return; }
    const m=K.map(g0,g), inn=q=>q[0]>-1e-3&&q[0]<1+1e-3&&q[1]>-1e-3&&q[1]<1+1e-3, cl=v=>+Math.min(1,Math.max(0,v)).toFixed(5);
    const ow=c.base.width, oh=c.base.height, nw=base.width, nh=base.height;
    c.spots=c.spots.map(q=>({at:m(q.at[0],q.at[1]),clear:q.clear})).filter(q=>inn(q.at)).map(q=>({at:[cl(q.at[0]),cl(q.at[1])],clear:q.clear}));
    c.picks=c.picks.map(q=>({rgb:q.rgb,at:m(q.at[0],q.at[1])})).filter(q=>inn(q.at)).map(q=>({rgb:q.rgb,at:[cl(q.at[0]),cl(q.at[1])]}));
    if(c.strokes.length){ const a=m(0,0), b=m(1,0), k=Math.hypot((b[0]-a[0])*nw,(b[1]-a[1])*nh)/ow;
      c.strokes=c.strokes.map(st=>{ const p=[]; for(let i=0;i<st.p.length;i+=2){ const q=m(st.p[i]/ow,st.p[i+1]/oh); p.push(+(q[0]*nw).toFixed(1),+(q[1]*nh).toFixed(1)); } return {m:st.m,s:+(st.s*k).toFixed(2),p}; })
        .filter(st=>{ const r=st.s/2; for(let i=0;i<st.p.length;i+=2){ if(st.p[i]>-r&&st.p[i]<nw+r&&st.p[i+1]>-r&&st.p[i+1]<nh+r) return true; } return false; }); }
    c.geo=g; c.base=base; c.recrop=true; c.dirty=true; c.key=newKey();
    c.raw=null; c.src=base; c.full=base; c.result=null; c.info=null; c.miss=false; c.tapped=false;
    try{ c.analysis=c.P?await c.P.analyse(base):null; }catch(_){ c.analysis=null; }
    if(!live()) return; c.cutting=false;
    if(!c.modeSet&&c.P){ const s=c.analysis&&c.analysis.suggest; c.mode=s==='logo'||s==='photo'?s:'keep'; c.fresh=c.mode; c.tol=50; }   /* nothing chosen yet: the suggestion for the cropped picture */
    render(); }
  /* keep the inside: what is inside the outline stays; a tap on an inside area clears it (or keeps it again) */
  function syncInfo(){ const el=$('#taIn'), st=$('.ta-stage'), i=c.info, n=i?(i.inside||0)+(i.cleared||0):0, cl=i?i.cleared||0:0;
    /* the shadow switch only when there is a real shadow (more than 0.3% of the picture), or while it is off */
    const sh=$('#taShRow'); if(sh) sh.hidden=!(c.mode==='logo'&&(!c.shadow||i&&(i.shadow||0)>.003*c.base.width*c.base.height));
    if(st) st.dataset.tap=c.mode!=='keep'&&!c.picking&&n?'1':'0';
    if(!el) return; if(c.mode==='keep'||!i||(!n&&!c.miss)){ el.hidden=true; el.innerHTML=''; return; }
    const txt=c.miss?'Tap a closed area inside the picture, like the middle of an O.'
      :!cl?(n===1?'The inside area stays. Tap it to clear it.':'Inside areas stay. Tap one on the picture to clear it.')
      :cl===n?(n===1?'The inside area is cleared. Tap it to keep it.':'All '+n+' inside areas are cleared. Tap one to keep it.')
      :cl+' of '+n+' inside areas cleared. Tap one to change it.';
    const all=n>=2?(cl?'<button type="button" class="link" data-inall="keep">Keep all</button>':'<button type="button" class="link" data-inall="clear">Clear all</button>'):'';
    el.hidden=false; el.innerHTML=`<p class="small" id="taInHint" aria-live="polite">${esc(txt)}</p>${all}`; }
  /* the tap lands on the trimmed preview: map it back to the full picture through the trim box */
  function tapInside(e,cv){ const res=c.result, raw=c.raw; if(!res||!raw) return; const r=cv.getBoundingClientRect(), bx=res.box||{x:0,y:0,w:res.width,h:res.height};
    const W=raw.width, H=raw.height, x=Math.min(W-1,Math.max(0,Math.floor(bx.x+(e.clientX-r.left)/r.width*bx.w))), y=Math.min(H-1,Math.max(0,Math.floor(bx.y+(e.clientY-r.top)/r.height*bx.h)));
    const a=raw.getContext('2d').getImageData(x,y,1,1).data[3];
    c.spots.push({at:[+(x/Math.max(1,W-1)).toFixed(5),+(y/Math.max(1,H-1)).toFixed(5)],clear:a>=128}); if(c.spots.length>24) c.spots.shift(); c.tapped=true; c.dirty=true;
    const st=$('.ta-stage'); if(st){ const sr=st.getBoundingClientRect(), dot=document.createElement('span'); dot.className='ta-tapdot'; dot.style.left=(e.clientX-sr.left)+'px'; dot.style.top=(e.clientY-sr.top)+'px'; st.appendChild(dot); setTimeout(()=>dot.remove(),600); }
    recompute(true); }
  function syncPick(){ const st=$('.ta-stage'); if(st) st.dataset.picking=c.picking?'1':'0'; }
  let before=false;
  function drawPrev(){ const cv=$('#taPrev'); if(!cv) return; const r=before?c.base:c.result; if(!r) return; const k=Math.min(1,900/Math.max(r.width,r.height)); cv.width=Math.max(1,Math.round(r.width*k)); cv.height=Math.max(1,Math.round(r.height*k)); const x=cv.getContext('2d'); x.clearRect(0,0,cv.width,cv.height); x.imageSmoothingQuality='high'; x.drawImage(r,0,0,cv.width,cv.height); }
  function recompute(now){
    clearTimeout(recT); const go=async()=>{ if(!live()) return; const tok=++c.token; c.busy=true; const nx=$('#taNext'), pr=$('#taProg'); if(nx) nx.disabled=true;
      try{ let res;
        if(c.mode==='keep'||!c.P) res=c.base;
        else{ if(pr) pr.textContent=c.mode==='photo'?(warmed()?'Working on the edges…':firstNote()):'Cutting out…';
          res=await c.P.run(c.base,{mode:c.mode,tolerance:c.tol,holes:c.holes,key:c.key,...(c.spots.length?{spots:c.spots.slice()}:{}),...(c.mode==='logo'&&!c.shadow?{shadow:false}:{}),...(c.mode==='logo'&&c.picks.length?{ground:c.picks.map(q=>q.rgb),seeds:c.picks.map(q=>q.at)}:{}),onProgress:t=>{ if(live()&&c.token===tok){ const p=$('#taProg'); if(p) p.textContent=t; } }}); }
        if(!live()||c.token!==tok) return;
        c.raw=c.mode==='keep'||!c.P?null:res; c.src=res; derive();
        c.info=c.raw&&c.raw.info||null; const hits=c.info&&c.info.spots; c.miss=false;
        if(Array.isArray(hits)&&hits.length===c.spots.length){ c.miss=!!c.tapped&&!hits[hits.length-1]; c.spots=c.spots.filter((_,k)=>hits[k]); } c.tapped=false;
        if(pr) pr.textContent=c.analysis&&c.analysis.hasAlpha&&c.mode==='keep'&&!c.legacy?'This picture already has a see-through background.':!c.modeSet&&c.mode!=='keep'&&c.mode===c.fresh?'Auto picked '+(c.mode==='logo'?'Logo':'Photo')+'. Tap Touch up to fix an edge by hand.':'';
        c.busy=false; drawPrev(); syncInfo(); if(nx) nx.disabled=false; if(o.onReady) o.onReady(c);
      }catch(err){ if(!live()||c.token!==tok) return; c.mode='keep'; c.raw=null; c.src=c.base; c.info=null; c.spots=[]; derive(); c.busy=false; paintOpts(); host.querySelectorAll('.ta-seg [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode==='keep')));
        if(pr) pr.textContent='The background could not be removed here, so the picture stays as it is.'; drawPrev(); if(nx) nx.disabled=false; } };
    if(now) go(); else recT=setTimeout(go,240);
  }
  /* events: scoped to this sheet (a tap inside Touch up or Crop never reaches them: those views sit outside `host`) */
  const onClick=e=>{ if(dead) return; const t=e.target; let b;
    if(t.closest('[data-addback]')){ if(o.onCancel){ e.stopPropagation(); o.onCancel(); } return; }
    if(t.closest('#taNext')){ if(!c.busy&&c.result){ if(c.picking){ c.picking=false; derive(); } if(o.onOk) o.onOk(c); } return; }
    if(b=t.closest('.ta-seg [data-mode]')){ if(b.disabled) return; if(c.mode!==b.dataset.mode) touched(); c.mode=b.dataset.mode; c.modeSet=true; c.tol=50; c.picks=[]; c.picking=false; c.spots=[]; c.holes=false; c.info=null; c.miss=false;
      syncPick(); host.querySelectorAll('.ta-seg [data-mode]').forEach(x=>{ x.setAttribute('aria-pressed',String(x===b)); const a=x.querySelector('.cu-auto'); if(a) a.remove(); }); paintOpts(); recompute(true); return; }
    if(b=t.closest('[data-g]')){ c.ground=b.dataset.g; const st=$('.ta-stage'); if(st) st.dataset.ground=c.ground; host.querySelectorAll('[data-g]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); return; }
    if(t.closest('#taPick')){ c.picking=!c.picking; paintOpts(); syncPick(); if(c.mode==='logo'&&c.raw){ derive(); drawPrev(); } return; }
    if(t.closest('#taTouch')){ openTouch(); return; }
    if(t.closest('#taCrop')){ openCrop(); return; }
    if(t.closest('#cuCmp')) return;
    if(t.closest('#taTouchReset')){ touched(); c.strokes=[]; derive(); drawPrev(); paintOpts(); return; }
    if(b=t.closest('[data-inall]')){ touched(); c.holes=b.dataset.inall==='clear'?'all':false; c.spots=[]; c.miss=false; recompute(true); return; }
    if(t.id==='taPrev'&&!c.picking&&c.mode!=='keep'&&!c.busy&&c.info&&((c.info.inside||0)+(c.info.cleared||0))){ tapInside(e,t); return; }
    if(t.closest('#taPickReset')){ touched(); c.picks=[]; c.picking=false; paintOpts(); syncPick(); recompute(true); return; }
    if(b=t.closest('[data-unpick]')){ touched(); c.picks.splice(+b.dataset.unpick,1); paintOpts(); recompute(true); return; }
    if(t.id==='taPrev'&&c.picking&&c.mode==='logo'){ if(c.picks.length>=3){ const h=$('#taPickHint'); if(h) h.textContent=pickHint(); return; }
      const r=t.getBoundingClientRect(), q=pickAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height); if(q){ touched(); c.picks.push(q); paintOpts(); const sw=$('#taSw'); if(sw&&sw.scrollIntoView) sw.scrollIntoView({block:'nearest'}); recompute(true); } return; } };
  const onInput=e=>{ if(!dead&&e.target.id==='taTol'){ touched(); c.tol=+e.target.value; recompute(false); } };
  const onChange=e=>{ if(!dead&&e.target.id==='taShadow'){ touched(); c.shadow=e.target.checked; recompute(true); } };
  /* Before / after: hold the eye on the preview to see the original picture */
  const hold=on=>{ if(before===on) return; before=on; const b=$('#cuCmp'); if(b) b.setAttribute('aria-pressed',String(on)); drawPrev(); };
  const onDown=e=>{ if(!dead&&e.target.closest('#cuCmp')){ e.preventDefault(); hold(true); } };
  const onUp=()=>{ if(before) hold(false); };
  const onKey=e=>{ if(!dead&&e.target.closest&&e.target.closest('#cuCmp')&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); hold(e.type==='keydown'); } };
  host.addEventListener('click',onClick); host.addEventListener('input',onInput); host.addEventListener('change',onChange);
  host.addEventListener('pointerdown',onDown); ['pointerup','pointercancel','pointerleave'].forEach(n=>host.addEventListener(n,onUp,true)); host.addEventListener('keydown',onKey); host.addEventListener('keyup',onKey);
  function destroy(){ if(dead) return; dead=true; clearTimeout(recT); host.removeEventListener('click',onClick); host.removeEventListener('input',onInput); host.removeEventListener('change',onChange);
    host.removeEventListener('pointerdown',onDown); ['pointerup','pointercancel','pointerleave'].forEach(n=>host.removeEventListener(n,onUp,true)); host.removeEventListener('keydown',onKey); host.removeEventListener('keyup',onKey); }
  render();
  return {render,recompute,destroy,derive,drawPrev,get dead(){ return dead; }};
}

/* ---------- the sheet on its own (tool pages, Create, the Board) ---------- */
let opening=false;
async function open(source,o){
  o=o||{}; const Lab=L(); if(opening||!source) return null;
  const why=supported(); if(why){ if(o.toast) o.toast(why); return null; }
  opening=true;
  const dlg=Lab.dialog||(h=>{ const d=document.createElement('dialog'); d.className='dlg'; d.innerHTML=h; document.body.appendChild(d); d.addEventListener('close',()=>setTimeout(()=>d.remove(),50)); d.showModal(); return d; });
  const title=o.title||(o.settings?'Edit cut-out':'Remove background');
  const d=dlg(`<div class="ta-add cu-sheet"><div class="ta-add-in"><div class="ta-bar"><button type="button" class="ta-x" data-addback aria-label="Close">${ic('close')}</button><h3 id="taAH">${esc(title)}</h3></div><div class="ta-add-body"><div class="ta-stage"><p class="small">Opening picture…</p></div></div></div></div>`,'ta-full cu-dlg');
  d.setAttribute('aria-labelledby','taAH');
  const host=d.querySelector('.ta-add-in'), c=state({file:source instanceof Blob?source:null}); let ctl=null, done=false, src=null;
  const toast=m=>{ d.querySelectorAll('.ta-toast').forEach(x=>x.remove()); const t=document.createElement('div'); t.className='ta-toast'; t.setAttribute('role','status'); t.textContent=m; d.querySelector('.cu-sheet').appendChild(t); setTimeout(()=>t.remove(),3200); };
  const close=()=>{ try{ d.close(); }catch(_){} };
  d.addEventListener('cancel',e=>{ if(c.cropping){ e.preventDefault(); c.cropping.close(true); return; } if(c.touching){ e.preventDefault(); c.touching.close(true); return; } if(c.saving) e.preventDefault(); });
  d.addEventListener('close',()=>{ opening=false; if(ctl) ctl.destroy(); if(!done){ done=true; if(o.onCancel) try{ o.onCancel(); }catch(_){} } });
  d.addEventListener('click',e=>{ if(!ctl&&e.target.closest('[data-addback]')) close(); });
  try{
    src=source instanceof Blob?await (Lab.loadFile?Lab.loadFile(source):createImageBitmap(source)):source;
    c.orig=src;
    if(o.mode==='logo'||o.mode==='photo'||o.mode==='keep'){ c.mode=o.mode; c.modeSet=true; }
    await prepare(c,src);
    if(o.settings){ if(o.settings.strokes&&o.settings.strokes.length) await touchMod(); restore(c,o.settings); }
  }catch(_){ if(d.open){ toast('That picture could not be opened.'); setTimeout(close,1200); } return d; }
  if(!d.open) return d;
  ctl=mount(host,c,{title,ok:o.ok||'Done',toast,crop:o.crop!==false,keepNote:'Nothing is removed: the picture stays as it is.',
    onCancel:close,
    onOk:async()=>{ if(c.saving||done) return; c.saving=true; const nx=host.querySelector('#taNext'); if(nx) nx.disabled=true;
      let out=null; try{ out=isCutState(c)?fullSize(c,src):null; }catch(_){ out=c.full; }
      const meta={cut:isCutState(c),mode:c.mode,settings:settings(c)};
      done=true; close(); if(o.onDone) try{ await o.onDone(out||c.full||c.base,meta); }catch(_){} }});
  return d;
}

/* ---------- Create and the Board: an image layer ---------- */
const isCut=n=>!!(n&&n.getAttr&&n.getAttr('cutEdit'));
let layerBusy=false;
async function cutLayer(BD,n,o){
  o=o||{}; const toast=o.toast||(()=>{}); if(layerBusy||!n||!n.getStage||!n.getStage()) return;
  const editing=isCut(n), srcId=editing?(n.getAttr('cutSrc')||n.getAttr('imgId')):n.getAttr('imgId');
  let im=BD.IMGS.get(srcId), set=editing?n.getAttr('cutEdit'):null;
  if(!im){ im=BD.IMGS.get(n.getAttr('imgId')); set=null; }
  if(!im||!im.el){ toast('Could not open that photo.'); return; }
  layerBusy=true;
  const L0=L(), blobOf=cv=>L0.canvasBlob?L0.canvasBlob(cv,'image/png'):new Promise(r=>cv.toBlob(r,'image/png'));
  await open(im.el,{title:editing?'Edit cut-out':'Remove background',settings:set,toast,
    onCancel:()=>{ layerBusy=false; },
    onDone:async(cv,meta)=>{
      try{
        if(!n.getStage()) return;
        if(editing&&!meta.cut){   /* Original: the photo goes back into this layer */
          n.setAttrs({imgId:srcId}); n.setAttr('cutEdit',undefined); n.setAttr('cutSrc',undefined); n.setAttr('label',String(n.getAttr('label')||'Photo').replace(/ cut-out$/,'')); n.image(im.el); BD.applyCrop(n); BD.main.batchDraw(); BD.changed(); toast('The photo is back.'); return; }
        if(!meta.cut) return;
        if(BD.busy) BD.busy('Removing the background…');
        const blob=await blobOf(cv); cv.width=cv.height=0; if(!blob) throw new Error('png');
        const id=await BD.addPhotoFile(new File([blob],'cutout.png',{type:'image/png'})), nim=BD.IMGS.get(id);
        if(editing){ n.setAttrs({imgId:id,cutEdit:meta.settings}); n.image(nim.el); BD.applyCrop(n); BD.select([n]); BD.main.batchDraw(); BD.changed(); toast('Cut-out updated.'); return; }
        const par=n.getParent(), m=BD.rebuild(BD.toObj(n),true); par.add(m); m.zIndex(Math.min(par.children.length-1,n.zIndex()+1));
        m.setAttrs({imgId:id,cutSrc:srcId,cutEdit:meta.settings,label:(n.getAttr('label')||'Photo')+' cut-out'}); m.image(nim.el); BD.applyCrop(m);
        n.visible(false); BD.select([m]); BD.main.batchDraw(); BD.changed();
        toast('Background removed. The photo is hidden under it; Undo brings it back.');
      }catch(_){ toast('That did not work. Try another photo.'); }
      finally{ layerBusy=false; if(BD.busy) BD.busy(null); } }});
  if(!document.querySelector('dialog.cu-dlg[open]')) layerBusy=false;
}

window.StudioCutoutUI={open,cutLayer,isCut,supported,firstNote,sizeLabel:MB,state,prepare,mount,settings,restore,scaled,fullSize,isCutState};
})();
