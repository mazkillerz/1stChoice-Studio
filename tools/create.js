/* Create: the page around the editor (create-core.js). The edit bar shows what you can do with what's selected;
   sheets hold the details (words, colour, font, size, arrange, photo, page). Add, Text, Photo, Templates, Layers, Save
   in the bottom bar. Templates (brand kit + team), drafts in Continue editing, saving like every tool (2× lossless PNG,
   team designs and team templates). Brand-agnostic: words, colours, fonts and pictures come from the brand kit. */
(function(){
const BD=window.BD, L=Studio.lab, U=BD.util, S=BD.S, CR=window.CR, esc=L.esc, $=id=>document.getElementById(id);
const {kind,isFrame,frames,items,fsize}=U;
const TOOL='create', TITLE='Create';
let B=null;
const st={ready:false,dirty:false,design:null,designAt:null,designSig:null,base:null,draftKey:null,blobs:new Map(),paths:new Map(),thumbT:0,capWarned:false,pickTarget:null,replaceTarget:null,leaving:false,saving:false};
const isPhone=()=>innerWidth<900;
/* a hidden frame taking pictures for Continue editing / Saved (assets/render.js, ?render=1): it opens the draft or design and
   never writes anything back, so the unfinished design stays exactly as it was */
const RENDER=new URLSearchParams(location.search).get('render')==='1';
const tick=ms=>new Promise(r=>setTimeout(r,ms||0));
const svg=(d,s)=>`<svg width="${s||20}" height="${s||20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I={
  check:svg('<path d="M20 6 9 17l-5-5"/>'),words:svg('<path d="M4 7V5h16v2"/><path d="M9 19h6"/><path d="M12 5v14"/>'),
  color:svg('<path d="M12 2.7s6 6.4 6 11.3a6 6 0 0 1-12 0c0-4.9 6-11.3 6-11.3z"/>'),font:svg('<path d="M4 20 10 4h1l6 16"/><path d="M6.5 14h8"/><path d="M17 20h4"/>'),
  size:svg('<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>'),arrange:svg('<rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2"/>'),
  dup:svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'),trash:svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 15h10l1-15"/>'),
  more:svg('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),crop:svg('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>'),
  video:svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 9.4v5.2l4.3-2.6z" fill="currentColor"/>'),
  photo:svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),swap:svg('<path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/>'),
  several:svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><path d="M15 5h4v4M5 15v4h4"/>'),all:svg('<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 3"/>'),
  page:svg('<rect x="5" y="2" width="14" height="20" rx="2"/>'),group:svg('<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="4 3"/><rect x="7" y="7" width="5" height="5" rx="1"/><rect x="12" y="12" width="5" height="5" rx="1"/>'),
  lock:svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),unlock:svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>'),
  eye:svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),eyeOff:svg('<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6"/>'),
  al:svg('<path d="M4 3v18"/><rect x="8" y="6" width="12" height="4" rx="1"/><rect x="8" y="14" width="7" height="4" rx="1"/>'),ahc:svg('<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>'),
  ar:svg('<path d="M20 3v18"/><rect x="4" y="6" width="12" height="4" rx="1"/><rect x="9" y="14" width="7" height="4" rx="1"/>'),at:svg('<path d="M3 4h18"/><rect x="6" y="8" width="4" height="12" rx="1"/><rect x="14" y="8" width="4" height="7" rx="1"/>'),
  avc:svg('<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>'),ab:svg('<path d="M3 20h18"/><rect x="6" y="4" width="4" height="12" rx="1"/><rect x="14" y="9" width="4" height="7" rx="1"/>'),
  front:svg('<rect x="8" y="8" width="13" height="13" rx="2" fill="currentColor" stroke="none"/><path d="M3 15V5a2 2 0 0 1 2-2h10"/>'),back:svg('<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M21 9v10a2 2 0 0 1-2 2H9"/>'),
  up:svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),down:svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),flip:svg('<path d="M12 3v18"/><path d="M8 7 3 12l5 5V7z"/><path d="M16 7l5 5-5 5V7z"/>'),
  dh:svg('<rect x="3" y="7" width="4" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><rect x="17" y="7" width="4" height="10" rx="1"/>'),dv:svg('<rect x="7" y="3" width="10" height="4" rx="1"/><rect x="7" y="10" width="10" height="4" rx="1"/><rect x="7" y="17" width="10" height="4" rx="1"/>'),
  text:svg('<path d="M4 7V5h16v2"/><path d="M12 5v14"/>'),shape:svg('<circle cx="8" cy="8" r="5"/><rect x="12" y="12" width="9" height="9" rx="2"/>'),img:svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
  line:svg('<path d="M4 20 20 4"/>'),grp:svg('<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="4 3"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),
  device:svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'),
  users:svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.3a6.5 6.5 0 0 1 3.5 5.7"/>'),
  bookmark:svg('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>')
};

/* ---------- toast + menu ---------- */
let toastT=0;
function toast(t,ms){ const el=$('crToast'); el.textContent=t; el.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{ el.hidden=true; },ms||3200); }
BD.toast=toast;
/* video everywhere: videos are ordinary photo layers with a player (assets/video-layers.js, loaded when a design has one) */
const VL=()=>window.StudioVideoLayers, isVid=n=>!!(n&&n.getAttr&&n.getAttr('vid')), hasVid=f=>!!VL()&&VL().hasVideo(f), vidPages=l=>l.filter(hasVid), isVidFile=f=>!!f&&(/^video\//.test(f.type||'')||(!f.type&&/\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name||'')));
const mmss=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0'), vidBusy=()=>!!(window.StudioVideoJobs&&StudioVideoJobs.busy());
BD.videoOpts={toast,busy:t=>BD.busy(t),still:RENDER,host:$('crMain'),ghost:(ctx,n)=>{ const c=ctx._context, w=n.width(), h=n.height(), r=Math.min(w,h)*.09; c.save(); StudioShapes.clip(c,n.getAttr('mask'),n.cornerRadius(),w,h); c.fillStyle='#d8d6d1'; c.fillRect(0,0,w,h); c.fillStyle='rgba(0,0,0,.4)'; c.beginPath(); c.moveTo(w/2-r*.8,h/2-r); c.lineTo(w/2+r,h/2); c.lineTo(w/2-r*.8,h/2+r); c.fill(); c.restore(); },fillSlot:(g,id,vid)=>CR.fillSlotWith(g,id,vid)};
async function addVideo(file,o){ let V; try{ BD.busy('Getting your video ready…'); V=await BD.videos(); }catch(_){ BD.busy(null); toast('Could not load the video tools. Check the connection.'); return null; } return V.addFile(file,o); }
function openMenu(anchor,entries){ const m=$('crMenuBox'); m.innerHTML=entries.map((e,i)=>e==='-'?'<div class="sep"></div>':e.head?`<div class="hd">${esc(e.head)}</div>`:`<button type="button" role="menuitem" data-i="${i}">${e.check!=null?(e.check?'✓ ':'<span style="width:12px;display:inline-block"></span>'):''}${esc(e.label)}</button>`).join('');
  const wasOpen=!m.hidden; m.hidden=false; if(!wasOpen) Studio.nav.push('crMenu',()=>{ m.hidden=true; });   /* r3-nav: Back closes the menu first */
  const r=anchor.getBoundingClientRect(), mr=m.getBoundingClientRect(); m.style.left=Math.max(8,Math.min(r.left,innerWidth-mr.width-8))+'px'; m.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-mr.height-8))+'px';
  m.onclick=e=>{ const b=e.target.closest('[data-i]'); if(!b) return; m.hidden=true; Studio.nav.drop('crMenu'); entries[+b.dataset.i].run(); };
  setTimeout(()=>document.addEventListener('pointerdown',function off(e){ if(!m.contains(e.target)){ m.hidden=true; Studio.nav.drop('crMenu'); document.removeEventListener('pointerdown',off,true); } },true),0); }

/* ---------- sheets: tool sheets (the page stays usable) and big ones (Templates, Save, Add) ---------- */
let sheet=null;   // {name,tool,onClose,sel}
function openSheet(name,title,html,opt){ opt=opt||{};
  /* 2.91.0 (keyboard + screen readers, as the tool pages): a sheet opened from the bar or the context bar takes focus on its title; closing it gives focus back */
  const ae=document.activeElement, from=sheet&&$('crSheet').contains(ae)?sheet.from:(ae&&ae.closest&&ae.closest('#crBar,#crCtx,.cr-top')?ae:null);
  closeSheet(true); sheet={name,tool:!!opt.tool,onClose:opt.onClose||null,sel:!!opt.sel,from};
  const el=$('crSheet'); el.classList.toggle('tool',!!opt.tool); el.classList.toggle('dock',!!opt.dock); el.dataset.name=name; $('crSheetT').textContent=title;
  /* a fresh body each time, so a sheet's click handlers never stay behind for the next sheet (1.31.0: they piled up, one Add tap added several) */
  const ob=$('crSheetB'), nb=ob.cloneNode(false); ob.replaceWith(nb); nb.innerHTML=html; el.hidden=false; $('crScrim').hidden=!!opt.tool; $('crSheetB').scrollTop=0;
  Studio.nav.push('crSheet',()=>{ if(st.saving&&sheet&&sheet.name==='save') return false; closeSheet(); });   /* r3-nav: Back closes the sheet (not while saving) */
  syncBar(); requestAnimationFrame(padForSheet); if(from) setTimeout(()=>{ if(sheet&&sheet.from===from&&!$('crSheet').contains(document.activeElement)) $('crSheetT').focus({preventScroll:true}); },60); return $('crSheetB'); }
function closeSheet(quiet){ if(!sheet) return; const s=sheet, had=$('crSheet').contains(document.activeElement); sheet=null; Studio.nav.drop('crSheet'); $('crSheet').hidden=true; $('crScrim').hidden=true; $('crSheetB').innerHTML=''; syncBar(); padForSheet(); if(had&&!quiet&&s.from&&s.from.isConnected&&!s.from.closest('[hidden]')) s.from.focus({preventScroll:true}); if(s.onClose&&!quiet) s.onClose(); }
/* the page moves up (phone) or left (computer) so a tool sheet never covers it */
function padForSheet(){ const el=$('crSheet'); if(!sheet||!sheet.tool||el.hidden){ BD.setPad({bottom:16,right:16}); return; }
  if(isPhone()){ const top=innerHeight-(parseFloat(getComputedStyle(el).bottom)||0)-el.offsetHeight, m=$('crMain').getBoundingClientRect(); BD.setPad({bottom:Math.max(16,m.bottom-top+12),right:16}); }   /* r6-editor: from the sheet's own box, not its sliding one */ else BD.setPad({bottom:16,right:420}); }
addEventListener('resize',()=>requestAnimationFrame(padForSheet));
$('crSheetX').onclick=()=>closeSheet();
/* r6-editor: swipe a sheet down by its header to close it, as on the tool pages */
{ const hd=document.querySelector('.cr-sh-head'); let y0=null, dy=0; const el=$('crSheet');
  hd.addEventListener('pointerdown',e=>{ if(innerWidth>=900||e.target.closest('button')) return; y0=e.clientY; dy=0; el.style.animation='none'; hd.setPointerCapture(e.pointerId); });
  hd.addEventListener('pointermove',e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); el.style.transform=`translateY(${dy}px)`; });
  const end=()=>{ if(y0==null) return; el.style.transform=''; el.style.animation=''; y0=null; if(dy>70&&!st.saving) closeSheet(); };
  hd.addEventListener('pointerup',end); hd.addEventListener('pointercancel',end); } $('crScrim').onclick=()=>{ if(!st.saving) closeSheet(); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&sheet&&!st.saving&&!BD.cropping()){ e.stopPropagation(); closeSheet(); } },true);
if(window.visualViewport){ const vv=visualViewport; const on=()=>{ const kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop)); document.body.classList.toggle('kb-open',kb>80); document.documentElement.style.setProperty('--kb',(kb>80?kb:0)+'px'); }; vv.addEventListener('resize',on); vv.addEventListener('scroll',on); }

/* ---------- bottom bar ---------- */
function syncBar(){ document.querySelectorAll('#crBar [data-cr]').forEach(b=>b.classList.toggle('on',!!sheet&&b.dataset.cr===sheet.name&&b.dataset.cr!=='save')); }
$('crBar').addEventListener('click',e=>{ const b=e.target.closest('[data-cr]'); if(!b) return; const k=b.dataset.cr;
  if(sheet&&sheet.name===k&&k!=='save'){ closeSheet(); return; }
  if(k==='add') openAdd(); if(k==='text') addText(); if(k==='photo') photoTapped(); if(k==='templates') openTemplates(); if(k==='layers') openLayers(); if(k==='save') openSave(); });

/* ---------- what's selected ---------- */
const sel=()=>S.sel.filter(n=>n.getStage());
const textsIn=n=>kind(n)==='text'?[n]:(n.find?n.find(c=>kind(c)==='text'):[]);
const isPhoto=n=>kind(n)==='image';
const isSlot=n=>CR.isSlot(n);
const pal=()=>(B.palette&&B.palette.length?B.palette:[{name:'White',hex:'#FFFFFF'},{name:'Ink',hex:'#111111'}]);
const hex6=v=>{ const k=Konva.Util.colorToRGBA(v||'#000'); return k?'#'+[k.r,k.g,k.b].map(x=>x.toString(16).padStart(2,'0')).join(''):'#000000'; };
function after(){ BD.main.batchDraw(); BD.tr.forceUpdate(); BD.paintUI(); }
function relayout(n){ CR.relayoutAround(n); after(); }
/* words stay on the page (1.47.0): words that sit right on a page keep their place while they change (centred words
   grow from their centre, right-aligned from their right edge, left-aligned from their left), and words wider than the
   page wrap at the page width (fitW = that width, so they un-wrap when they get shorter; a box someone sized keeps its width) */
const textBox=t=>{ const f=t.getParent(); return f&&isFrame(f)?U.prect(t,f):null; };
function fitText(t,r0){ const f=t.getParent(); if(!r0||!f||!isFrame(f)||t.rotation()||t.scaleX()!==1||t.scaleY()!==1) return;
  const W=fsize(f).w, M=Math.round(W*.06), a=t.align(), fw=t.getAttr('fitW');
  if(fw){ t.setAttr('fitW',undefined); if(Math.abs(t.width()-fw)<1){ t.width(undefined); t.setAttr('autoW',true); } }
  if(!t.getAttr('autoW')) return;
  /* the room it has without moving its anchor (the whole page width if that is too narrow) */
  let max=a==='right'?r0.x+r0.width-M:a==='left'?W-M-r0.x:2*Math.min(r0.x+r0.width/2-M,W-M-(r0.x+r0.width/2));
  if(max<W*.4) max=W-2*M; max=Math.round(max);
  t.width(undefined); if(t.width()>max){ t.wrap('word'); t.width(max); t.setAttr('autoW',false); t.setAttr('fitW',max); }
  const r=U.prect(t,f), dx=a==='right'?(r0.x+r0.width)-(r.x+r.width):a==='left'?r0.x-r.x:(r0.x+r0.width/2)-(r.x+r.width/2);
  const x=Math.max(0,Math.min(r.x+dx,W-r.width)); t.x(Math.round(t.x()+x-r.x)); }

/* the edit bar */
function cx(act,icon,label,o){ o=o||{}; return `<button type="button" class="cx${o.cls?' '+o.cls:''}" data-x="${act}"${o.pressed!=null?` aria-pressed="${!!o.pressed}"`:''} aria-label="${esc(o.aria||label)}">${icon}${label?`<span>${esc(label)}</span>`:''}</button>`; }
function paintCtx(){ const el=$('crCtx'), list=sel(); let h='';
  if(BD.cropping()){ el.innerHTML=`<span class="cx-info">Move or resize the picture, then Done</span>`; return; }
  if(!list.length){ const fs=frames(), i=fs.indexOf(BD.activeFrame());
    h=S.multi?`<span class="cx-info">Tap things to select them</span>`+cx('multi',I.several,'Done selecting',{pressed:true}):cx('page',I.page,fs.length>1?'Page '+(i+1)+' of '+fs.length:'Page')+cx('bg',I.color,'Background')+cx('multi',I.several,'Select several')+cx('all',I.all,'Select all'); }
  else if(list.length===1&&!S.multi){ const n=list[0], locked=U.isLocked(n);
    h=cx('done',I.check,'',{cls:'done',aria:'Done (deselect)'});
    if(locked) h+=`<span class="cx-info">Locked</span>`+cx('unlock',I.unlock,'Unlock');
    else { if(isSlot(n)) h+=n.getAttr('media')==='video'?cx('slot',I.video,'Add video'):cx('slot',I.photo,'Add photo');
      if(isVid(n)) h+=cx('video',I.video,'Video');
      if(textsIn(n).length) h+=cx('words',I.words,'Words');
      if(colorTargets(n).length) h+=cx('color',I.color,'Colour');
      if(CR.canSwap(n)) h+=cx('swap',I.swap,'Swap');
      if(textsIn(n).length) h+=cx('font',I.font,'Font');
      if(kind(n)==='asset'&&BD.hasAlpha(n)) h+=cx('sticker',I.img,'Sticker');
      if(isPhoto(n)) h+=cx('crop',I.crop,'Crop')+cx('replace',I.swap,'Replace')+(!isVid(n)&&BD.hasAlpha(n)?cx('sticker',I.img,'Sticker'):'')+(cutOn()&&!isVid(n)?cx('cutout',I.photo,'Cut out',{aria:'Remove background'}):'');
      h+=cx('size',I.size,'Size')+cx('arrange',I.arrange,'Arrange')+cx('dup',I.dup,'Duplicate')+cx('del',I.trash,'Delete',{cls:'danger'})+cx('more',I.more,'More'); } }
  else { h=cx('done',I.check,'',{cls:'done',aria:'Done (deselect)'})+`<span class="cx-info">${list.length} selected</span>`;
    if(S.multi) h+=cx('multi',I.several,'Done selecting',{pressed:true});
    if(list.some(n=>colorTargets(n).length)) h+=cx('color',I.color,'Colour'); if(list.some(n=>textsIn(n).length)) h+=cx('font',I.font,'Font');
    h+=cx('size',I.size,'Size')+cx('arrange',I.arrange,'Align')+(list.length>1?cx('group',I.group,'Group'):'')+cx('dup',I.dup,'Duplicate')+cx('del',I.trash,'Delete',{cls:'danger'})+cx('more',I.more,'More'); }
  el.innerHTML=h; }
$('crCtx').addEventListener('click',e=>{ const b=e.target.closest('[data-x]'); if(!b) return; const a=b.dataset.x, n=sel()[0];
  const run={done:()=>{ BD.setMulti(false); BD.select([]); },multi:()=>{ BD.setMulti(!S.multi); paintCtx(); if(S.multi) toast('Tap things to add or remove them.'); },all:()=>BD.selectAll(),
    page:()=>openPage(),bg:()=>openPageBg(),unlock:()=>BD.act.lock(false),slot:()=>pickInto(n),video:()=>openVideo(),words:()=>openWords(),color:()=>openColor(),font:()=>openFont(),
    crop:()=>startCrop(n),cutout:()=>cutRun(n),swap:()=>openSwap(),replace:()=>{ st.replaceTarget=n; $('crReplace').click(); },size:()=>openSize(),arrange:()=>openArrange(),dup:()=>BD.act.duplicate(),del:()=>BD.act.del(),
    sticker:()=>openSticker(),group:()=>BD.act.group(),more:()=>moreMenu(b)};
  if(run[a]) run[a](); });
function moreMenu(anchor){ const list=sel(), n=list[0]; const e=[];
  if(list.length===1&&isPhoto(n)) e.push({label:'Fill the page',run:()=>BD.act.fillPage(n)});
  if(list.length===1&&(isPhoto(n)||kind(n)==='asset')&&!isSlot(n)&&!isVid(n)) e.push({label:'Image to layers · Try it',run:()=>layersRun(n)});   /* bc-layers */
  if(list.some(x=>kind(x)==='group')) e.push({label:'Ungroup',run:()=>BD.act.ungroup()});
  if(list.length>1) e.push({label:'Group',run:()=>BD.act.group()});
  e.push({label:'Flip',run:()=>BD.act.flip()},{label:'Lock',run:()=>BD.act.lock(true)},{label:'Hide',run:()=>{ list.forEach(x=>BD.act.hide(x)); }});
  e.push('-',{label:S.multi?'Stop selecting several':'Select several',run:()=>{ BD.setMulti(!S.multi); paintCtx(); }},{label:'Select all on this page',run:()=>BD.selectAll()});
  openMenu(anchor,e); }
BD.on('select',()=>{ paintCtx(); if(sheet&&sheet.sel){ if(!sel().length) closeSheet(); else reopenSel(); } if(sheet&&sheet.name==='layers') paintLayerList(); });
BD.on('slot',n=>pickInto(n));
BD.on('select',()=>{ const l=sel(); if(l.length===1&&isVid(l[0])&&!BD.IMGS.get(l[0].getAttr('imgId'))) retryVid(l[0]); });
BD.on('dbl',n=>{ if(isSlot(n)) pickInto(n); else if(isPhoto(n)) startCrop(n); else if(textsIn(n).length) openWords(); });
BD.on('crop',()=>paintCtx());

/* ---------- property sheets ---------- */
let reopen=null;
function reopenSel(){ if(reopen) reopen(); }
function selSheet(name,title,html,fn){ reopen=fn; return openSheet(name,title,html,{tool:true,sel:true}); }

/* Words: every text in the selected thing */
function openWords(){ const list=sel(); if(!list.length) return; const texts=list.flatMap(textsIn); if(!texts.length) return;
  const body=selSheet('words','Words',texts.map((t,i)=>`${texts.length>1?`<label class="lbl" for="crW${i}">${esc(t.getAttr('label')||'Words '+(i+1))}</label>`:''}<textarea class="cr-words" id="crW${i}" data-i="${i}"${texts.length>1?'':' aria-label="Words"'} dir="auto" rows="${Math.min(4,Math.max(1,(t.text()||'').split('\n').length))}">${esc(t.text())}</textarea>`).join('')+'<p class="small">New line: Enter. Close with Done.</p>',openWords);
  body.querySelectorAll('textarea').forEach(ta=>{ const t=texts[+ta.dataset.i];
    ta.addEventListener('input',()=>{ const r0=textBox(t); t.text(ta.value||' '); BD.prepText(t); if(t.getAttr('autoW')) t.width(undefined); fitText(t,r0); relayout(t); });
    ta.addEventListener('change',()=>BD.changed()); });
  const first=body.querySelector('textarea'); if(first){ setTimeout(()=>{ first.focus({preventScroll:true}); if(first.value===CR.write()) first.select(); },60); } }

/* Colour: the parts of the selected thing that can take a colour */
const plainFill=(t,v)=>{ t.fill(v); if(t.getAttr('fillTex')||t.fillPriority()==='pattern'){ t.setAttr('fillTex',undefined); t.fillPriority('color'); t.fillPatternImage(null); } };
function texSwatches(key,cur){ const fills=(L.brandTextFills?L.brandTextFills():[]).filter(f=>L.brandAssets().some(a=>a.id===f.asset)); if(!fills.length) return '';
  return '<div class="cr-sws cr-tex">'+fills.map(f=>{ const a=L.brandAssets().find(x=>x.id===f.asset); return `<button type="button" class="cr-sw tex" style="--c:${f.color};background:${f.color} url('${esc(L.assetPrevUrl(a))}') center/cover" data-k="${key}" data-tex="${esc(f.id)}" aria-label="${esc(f.label)}" title="${esc(f.label)}" aria-pressed="${cur==='brand:'+f.asset}"></button>`; }).join('')+'</div>'; }
function colorTargets(n){ const k=kind(n), out=[];
  const add=(label,get,set,o)=>out.push(Object.assign({label,get,set},o||{}));
  if(CR.isEmoji(n)){ add('Emoji',()=>CR.emojiTint(n),v=>CR.setEmojiTint(n,v),{orig:true}); return out; }
  if(k==='text') add('Words',()=>n.fill(),v=>{ plainFill(n,v); if(n.getAttr('tfx')==='outline'||n.getAttr('tfx')==='glow') applyFx(n,n.getAttr('tfx')); },{tex:true,node:n});   // 3.3.0: the outline / glow follows the new colour
  else if(k==='rect'||k==='ellipse'||k==='path'){ add('Fill',()=>n.fill(),v=>n.fill(v||''),{none:true}); add('Outline',()=>n.stroke(),v=>{ n.stroke(v||''); if(v&&!n.strokeWidth()) n.strokeWidth(8); },{none:true,width:true,node:n}); }
  else if(k==='icon'||k==='line') add('Line',()=>n.stroke(),v=>{ n.stroke(v); if(n.getClassName()==='Arrow') n.fill(v); });
  else if(k==='group'){ const kids=n.find(c=>c.getClassName()!=='Group'); const bg=kids.filter(c=>c.getAttr('role')==='bg'), tx=kids.filter(c=>kind(c)==='text'), ic=kids.filter(c=>c.getAttr('role')==='icon'||kind(c)==='icon'||c.getAttr('iconId')==='pin-fill');
    const shapes=kids.filter(c=>['rect','ellipse','path'].includes(kind(c))&&!bg.includes(c)&&!ic.includes(c));
    const fillOf=c=>c.getAttr('iconId')==='pin-fill'||kind(c)!=='icon'?'fill':'stroke';
    if(bg.length&&!n.getAttr('slot')) add('Background',()=>bg[0].fill(),v=>bg.forEach(c=>c.fill(v)));
    if(tx.length) add('Words',()=>tx[0].fill(),v=>tx.forEach(c=>plainFill(c,v)));
    if(ic.length) add('Icon',()=>ic[0][fillOf(ic[0])](),v=>ic.forEach(c=>c[fillOf(c)](v)));
    if(shapes.length) add(bg.length?'Shapes':'Fill',()=>shapes[0].fill(),v=>shapes.forEach(c=>c.fill(v))); }
  return out; }
function swatches(key,cur,o){ o=o||{}; const c=String(cur||'').toLowerCase(); let hit=false;
  const sw=pal().map(p=>{ const on=!!c&&p.hex.toLowerCase()===c.slice(0,7); if(on) hit=true; return `<button type="button" class="cr-sw" style="--c:${p.hex}" data-k="${key}" data-c="${p.hex}" aria-label="${esc(p.name)}" title="${esc(p.name)}" aria-pressed="${on}"></button>`; }).join('');
  const rec=(L.recentColours?L.recentColours():[]).map(h=>{ const on=!hit&&!!c&&h.toLowerCase()===c.slice(0,7); if(on) hit=true; return `<button type="button" class="cr-sw recent" style="--c:${h}" data-k="${key}" data-c="${h}" aria-label="Recent colour ${h}" title="Recent ${h}" aria-pressed="${on}"></button>`; }).join('');
  return `<div class="cr-sws">${sw}${rec?'<span class="cr-sw-sep" aria-hidden="true"></span>'+rec:''}${o.none?`<button type="button" class="cr-sw none" data-k="${key}" data-c="" aria-label="None" title="None" aria-pressed="${!c}"></button>`:''}${o.orig?`<button type="button" class="cr-sw orig" data-k="${key}" data-c="" aria-label="Original colours" title="Original colours" aria-pressed="${!c}"></button>`:''}<label class="cr-sw custom" title="Custom colour"><input type="color" data-k="${key}" value="${hex6(cur||'#000000')}" aria-label="Custom colour"></label></div>`; }
function openColor(){ const list=sel(); if(!list.length) return; const first=list.find(n=>colorTargets(n).length); if(!first) return; const tg=colorTargets(first);
  const body=selSheet('color','Colour',tg.map((t,i)=>`<span class="lbl">${esc(t.label)}</span>${swatches(i,typeof t.get()==='string'?t.get():'',t)}${t.tex?texSwatches(i,t.node.getAttr('fillTex')):''}${t.width?`<div class="cr-row"><span class="lbl">Outline width</span><input type="range" min="0" max="60" step="1" value="${Math.round(t.node.strokeWidth()||0)}" data-sw="${i}"></div>`:''}`).join('')+(list.length>1?'<p class="small">Changes every selected thing that has this part.</p>':''),openColor);
  const apply=(i,v)=>{ const label=tg[i].label; list.forEach(n=>{ const t=colorTargets(n).find(x=>x.label===label)||(colorTargets(n).length===1?colorTargets(n)[0]:null); if(t) t.set(v); }); after(); };
  body.addEventListener('click',e=>{ const tb=e.target.closest('.cr-sw[data-tex]');
    if(tb){ const f=(L.brandTextFills()||[]).find(x=>x.id===tb.dataset.tex); if(!f) return;
      list.forEach(n=>{ const ts=kind(n)==='text'?[n]:[]; ts.forEach(t=>{ t.fill(f.color); t.setAttr('fillTex','brand:'+f.asset); t.fillPriority('pattern'); BD.prepText(t); }); }); after(); BD.changed();
      body.querySelectorAll('.cr-sw').forEach(x=>x.setAttribute('aria-pressed',String(x===tb))); return; }
    const b=e.target.closest('.cr-sw[data-c]'); if(!b) return; apply(+b.dataset.k,b.dataset.c); BD.changed(); body.querySelectorAll(`.cr-sw[data-k="${b.dataset.k}"]`).forEach(x=>x.setAttribute('aria-pressed',String(x===b))); });
  body.addEventListener('input',e=>{ const t=e.target; if(t.type==='color') apply(+t.dataset.k,t.value); if(t.dataset.sw!=null){ list.forEach(n=>{ if(n.strokeWidth&&kind(n)!=='group') n.strokeWidth(+t.value); }); after(); } });
  body.addEventListener('change',e=>{ if(e.target.type==='color'&&L.addRecentColour) L.addRecentColour(e.target.value); BD.changed(); }); }
function openPageBg(){ const f=BD.activeFrame(); if(!f) return; const bg=U.frameBg(f); reopen=null;
  const body=openSheet('pagebg','Page background',swatches(0,typeof bg.fill()==='string'?bg.fill():'#ffffff')+'<p class="small">White is the main look; Cream is the second look. Keep one look per design.</p>',{tool:true});
  body.addEventListener('click',e=>{ const b=e.target.closest('.cr-sw[data-c]'); if(!b) return; bg.fill(b.dataset.c||'#ffffff'); BD.main.batchDraw(); BD.changed(); body.querySelectorAll('.cr-sw[data-c]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); });
  body.addEventListener('input',e=>{ if(e.target.type==='color'){ bg.fill(e.target.value); BD.main.batchDraw(); } }); body.addEventListener('change',e=>{ if(e.target.type==='color'&&L.addRecentColour) L.addRecentColour(e.target.value); BD.changed(); }); }


/* 3.36.0 Sticker look (a picture with see-through parts): an outline in any colour and a soft shadow, kept on the picture (stk, stkShadow) */
function openSticker(){ const n=sel()[0]; if(!n||!BD.hasAlpha(n)) return; const o=n.getAttr('stk'), on=!!(o&&o.col&&o.w>0), sh=!!n.getAttr('stkShadow'), PAD=Studio.sticker.PAD;
  const tog=(id,v)=>`<div class="cr-seg" id="${id}" role="group">${[[false,'Off'],[true,'On']].map(([k,l])=>`<button type="button" data-v="${k}" aria-pressed="${v===k}">${l}</button>`).join('')}</div>`;
  const body=selSheet('sticker','Sticker',`<div class="cr-row"><span class="lbl" id="skOL">Outline</span>${tog('skO',on)}</div>
    ${on?`<span class="lbl">Outline colour</span>${swatches('o',o.col)}<div class="cr-row"><span class="lbl" id="skWL">Width</span><input type="range" id="skW" min="2" max="${PAD}" step="1" value="${Math.round(o.w||14)}" aria-labelledby="skWL"><output id="skWO">${Math.round(o.w||14)}</output></div>`:''}
    <div class="cr-row"><span class="lbl" id="skSL">Soft shadow</span>${tog('skS',sh)}</div>`,openSticker);
  const set=(a)=>{ if('stk' in a) n.setAttr('stk',a.stk); if('stkShadow' in a) n.setAttr('stkShadow',a.stkShadow); BD.prepPic(n); n.getLayer()&&n.getLayer().batchDraw(); BD.tr.forceUpdate(); };
  body.querySelector('#skO').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; const v=b.dataset.v==='true'; if(v===on) return;
    set({stk:v?{col:(o&&o.col)||'#ffffff',w:(o&&o.w)||14}:undefined}); BD.changed(); openSticker(); };
  body.querySelector('#skS').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; const v=b.dataset.v==='true'; if(v===sh) return; set({stkShadow:v?true:undefined}); BD.changed(); openSticker(); };
  body.addEventListener('click',e=>{ const b=e.target.closest('.cr-sw[data-c]'); if(!b||!b.dataset.c) return; set({stk:{col:b.dataset.c,w:(n.getAttr('stk')||{}).w||14}}); BD.changed(); body.querySelectorAll('.cr-sw[data-k="o"]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); });
  body.addEventListener('input',e=>{ const t=e.target; if(t.type==='color'&&t.dataset.k==='o') set({stk:{col:t.value,w:(n.getAttr('stk')||{}).w||14}}); if(t.id==='skW'){ set({stk:{col:(n.getAttr('stk')||{}).col||'#ffffff',w:+t.value}}); body.querySelector('#skWO').textContent=t.value; } });
  body.addEventListener('change',e=>{ if(e.target.type==='color'&&L.addRecentColour) L.addRecentColour(e.target.value); BD.changed(); }); }
/* Font */
const MORE=(L.MORE_FONTS||[]).map(f=>f.family);
/* 3.3.0 text effects: one tap for a shadow, an outline or a glow, sized from the text (kept in 'tfx', redone when the size changes).
   The outline is the colour that stands out from the words (dark words get a white one); it sits outside the letters, with a small
   soft shadow under it so it shows on a page of its own colour too. */
const TFX=[['none','None'],['shadow','Shadow'],['outline','Outline'],['glow','Glow']];
const fxOf=t=>t.getAttr('tfx')||'none';
function contrastOf(c){ const r=typeof c==='string'&&window.Konva&&Konva.Util.colorToRGBA(c); if(!r) return '#111111'; return (0.2126*r.r+0.7152*r.g+0.0722*r.b)>150?'#111111':'#ffffff'; }
function applyFx(t,id){ const fs=t.fontSize();
  t.setAttrs({tfx:id==='none'?undefined:id,shadowEnabled:false,shadowOn:undefined,shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,stroke:undefined,strokeWidth:0,fillAfterStrokeEnabled:false});
  if(id==='shadow') t.setAttrs({shadowEnabled:true,shadowOn:true,shadowColor:'rgba(0,0,0,0.38)',shadowOpacity:1,shadowBlur:Math.round(fs*.14),shadowOffsetY:Math.round(fs*.07)});
  if(id==='outline') t.setAttrs({stroke:contrastOf(t.fill()),strokeWidth:Math.max(2,Math.round(fs*.09)),fillAfterStrokeEnabled:true,lineJoin:'round',   // a small soft shadow under it, so a white outline still shows on a white page (sticker text)
    shadowEnabled:true,shadowOn:true,shadowColor:'rgba(0,0,0,0.28)',shadowOpacity:1,shadowBlur:Math.round(fs*.08),shadowOffsetY:Math.round(fs*.03)});
  if(id==='glow') t.setAttrs({shadowEnabled:true,shadowOn:true,shadowColor:typeof t.fill()==='string'?t.fill():'#ffffff',shadowOpacity:.9,shadowBlur:Math.round(fs*.4)}); }
function openFont(){ const list=sel(); const texts=list.flatMap(textsIn); if(!texts.length) return; const t=texts[0];
  const fams=[...L.brandFonts().map(f=>f.family),...MORE].filter((v,i,a)=>a.indexOf(v)===i); const one=list.length===1&&kind(list[0])==='text';
  const al=['right','center','left'];
  const body=selSheet('font','Font',`<div class="cr-row"><span class="lbl">Font</span><select class="cr-sel" id="fFam">${fams.map(f=>`<option ${f===t.fontFamily()?'selected':''}>${esc(f)}</option>`).join('')}${fams.includes(t.fontFamily())?'':`<option selected>${esc(t.fontFamily())}</option>`}</select></div>
    <div class="cr-row"><span class="lbl">Size</span><input type="range" id="fSize" min="12" max="400" step="1" value="${Math.round(t.fontSize())}"><output id="fSizeO">${Math.round(t.fontSize())}</output></div>
    <div class="cr-row"><span class="lbl">Weight</span><div class="cr-seg" id="fW">${[['400','Regular'],['600','Semi-bold'],['800','Bold']].map(([w,l])=>`<button type="button" data-w="${w}" aria-pressed="${(String(t.fontStyle()).match(/\d{3}/)||['400'])[0]===w}">${l}</button>`).join('')}</div></div>
    ${one?`<div class="cr-row"><span class="lbl">Align</span><div class="cr-seg" id="fAl">${al.map(a=>`<button type="button" data-a="${a}" aria-pressed="${t.align()===a}">${a==='center'?'Centre':a[0].toUpperCase()+a.slice(1)}</button>`).join('')}</div></div>
    <div class="cr-row"><span class="lbl">Line height</span><input type="range" id="fLH" min="0.8" max="2.2" step="0.05" value="${t.lineHeight()}"></div>
    <div class="cr-row"><span class="lbl">Spacing</span><input type="range" id="fLS" min="-10" max="60" step="1" value="${t.letterSpacing()||0}"></div>
    <span class="lbl">Background pill</span>${swatches('tbg',t.getAttr('tbg')||'',{none:true})}`:''}
    <div class="cr-row"><span class="lbl" id="fFxL">Effect</span><div class="cr-seg" id="fFx" role="group" aria-labelledby="fFxL">${TFX.map(([v,l])=>`<button type="button" data-fx="${v}" aria-pressed="${texts.every(x=>fxOf(x)===v)}">${l}</button>`).join('')}</div></div>
    <span class="lbl">Text styles</span><div class="cr-ts" id="fTS"></div>`,openFont);
  paintTS(body,texts);
  const base=texts.map(x=>x.fontSize()), k0=t.fontSize();
  const each=fn=>{ const r0=texts.map(textBox); texts.forEach(fn); texts.forEach((x,i)=>{ BD.prepText(x); if(x.getAttr('autoW')) x.width(undefined); fitText(x,r0[i]); CR.relayoutAround(x); }); after(); };
  body.querySelector('#fFam').onchange=async e=>{ const fam=e.target.value; await Promise.all(texts.map(x=>BD.ensureFont(fam,x.fontStyle()))); each(x=>x.fontFamily(fam)); BD.changed(); };
  body.querySelector('#fSize').oninput=e=>{ const v=+e.target.value; body.querySelector('#fSizeO').textContent=v; each((x,i)=>{ x.fontSize(Math.max(6,base[i]*v/k0)); if(x.getAttr('tfx')) applyFx(x,x.getAttr('tfx')); }); };
  body.querySelector('#fFx').onclick=e=>{ const b=e.target.closest('[data-fx]'); if(!b) return; each(x=>applyFx(x,b.dataset.fx)); body.querySelectorAll('#fFx button').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); BD.changed(); };
  body.querySelector('#fSize').onchange=()=>BD.changed();
  body.querySelector('#fW').onclick=async e=>{ const b=e.target.closest('[data-w]'); if(!b) return; await Promise.all(texts.map(x=>BD.ensureFont(x.fontFamily(),b.dataset.w))); each(x=>x.fontStyle(b.dataset.w==='400'?'normal':b.dataset.w)); body.querySelectorAll('#fW button').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); BD.changed(); };
  if(one){ body.querySelector('#fAl').onclick=e=>{ const b=e.target.closest('[data-a]'); if(!b) return; each(x=>x.align(b.dataset.a)); body.querySelectorAll('#fAl button').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); BD.changed(); };
    body.querySelector('#fLH').oninput=e=>each(x=>x.lineHeight(+e.target.value)); body.querySelector('#fLS').oninput=e=>each(x=>x.letterSpacing(+e.target.value));
    body.querySelectorAll('#fLH,#fLS').forEach(i=>i.onchange=()=>BD.changed());
    const pill=v=>each(x=>{ x.setAttr('tbg',v||undefined); x.setAttr('tbgR',v?Math.round(x.fontSize()*.5):undefined); x.padding(v?Math.round(x.fontSize()*.28):0); });
    body.addEventListener('click',e=>{ const b=e.target.closest('.cr-sw[data-c]'); if(!b) return; pill(b.dataset.c); BD.changed(); body.querySelectorAll('.cr-sw[data-k="tbg"]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); });
    body.addEventListener('input',e=>{ if(e.target.type==='color'&&e.target.dataset.k==='tbg') pill(e.target.value); }); } }

/* Text styles (1.31.0): the same short list as the tool pages' text panel (localStorage studio:textstyles, per device, up to 8,
   each {id,name,st,at}; st uses the tool pages' keys color, font, align, lh, ls, bg, op, plus wt when the weight is not the font's usual one).
   Tap one to put it on the selected text; Save this style adds one; ⋯ uses it on every text on the page or removes it. */
const TS_KEY='studio:textstyles', TS_MAX=8;
const tStyles=()=>{ const v=L.store(TS_KEY); return Array.isArray(v)?v.filter(x=>x&&x.id&&x.st&&typeof x.st==='object').slice(0,TS_MAX):[]; };
const setTStyles=v=>L.store(TS_KEY,v.length?v:null);
const styleKey=st=>JSON.stringify(Object.keys(st||{}).sort().map(k=>[k,st[k]]));
const fontOf=fam=>L.brandFonts().find(f=>f.family===fam)||(L.MORE_FONTS||[]).find(f=>f.family===fam)||null;
const usualWt=fam=>{ const f=fontOf(fam); return (f&&f.wt)||'400'; };
const wtOf=t=>(String(t.fontStyle()).match(/\d{3}/)||['400'])[0];
const topText=x=>U.isFrame(x.getParent());
function textStyleOf(t){ const st={}, fam=t.fontFamily(); if(typeof t.fill()==='string'&&t.fill()) st.color=t.fill(); if(t.getAttr('fillTex')) st.tex=t.getAttr('fillTex'); if(fam) st.font=fam;
  if(t.align()&&t.align()!=='center') st.align=t.align(); if(Math.abs(t.lineHeight()-1.2)>.001) st.lh=Math.round(t.lineHeight()*100)/100;
  if(t.letterSpacing()) st.ls=t.letterSpacing(); if(t.getAttr('tbg')) st.bg=t.getAttr('tbg'); if(t.opacity()<1) st.op=Math.round(t.opacity()*100)/100;
  if(wtOf(t)!==usualWt(fam)) st.wt=wtOf(t); if(t.getAttr('tfx')) st.fx=t.getAttr('tfx'); return st; }   // 3.3.0: the effect goes with a style
async function useTextStyle(texts,st){ const fam=st.font||null, wt=st.wt||(fam?usualWt(fam):null), fs=wt?(wt==='400'?'normal':wt):null;
  if(fam) await Promise.all(texts.map(x=>BD.ensureFont(fam,fs||x.fontStyle())));
  texts.forEach(x=>{ if(st.color) x.fill(st.color); if(st.tex){ x.setAttr('fillTex',st.tex); x.fillPriority('pattern'); } else if(st.color) plainFill(x,st.color); if(fam) x.fontFamily(fam); if(fs) x.fontStyle(fs); x.opacity(st.op!=null?st.op:1);
    if(topText(x)){ x.align(st.align||'center'); x.lineHeight(st.lh||1.2); x.letterSpacing(st.ls||0);
      const v=st.bg&&st.bg!=='none'?st.bg:null; x.setAttr('tbg',v||undefined); x.setAttr('tbgR',v?Math.round(x.fontSize()*.5):undefined); x.padding(v?Math.round(x.fontSize()*.28):0); }
    applyFx(x,st.fx||'none'); BD.prepText(x); if(x.getAttr('autoW')) x.width(undefined); CR.relayoutAround(x); });
  after(); BD.changed(); }
function paintTS(body,texts){ const el=body.querySelector('#fTS'); if(!el) return; const t=texts[0], cur=t?textStyleOf(t):{}, list=tStyles();
  el.innerHTML=list.map(x=>{ const on=Object.keys(x.st).length>0&&styleKey(x.st)===styleKey(cur);
    return `<span class="cr-tsc${on?' on':''}"><button type="button" class="cr-tsu" data-ts="${esc(x.id)}" aria-pressed="${on}" dir="auto"><i style="background:${esc(x.st.color||'currentColor')}" aria-hidden="true"></i><span${x.st.font?` style="font-family:'${esc(x.st.font)}'"`:''}>${esc(x.name)}</span></button><button type="button" class="cr-tsm" data-tsm="${esc(x.id)}" aria-label="Options for ${esc(x.name)}" title="Options">${I.more}</button></span>`; }).join('')
    +`<button type="button" class="link" id="fTSave">Save this style</button>`;
  if(el.dataset.wired) return; el.dataset.wired='1';
  el.addEventListener('click',async e=>{ const all=sel().flatMap(textsIn); if(!all.length) return;
    if(e.target.closest('#fTSave')){ const st=textStyleOf(all[0]), l=tStyles(), dup=l.find(x=>styleKey(x.st)===styleKey(st));
      if(dup){ toast('Already saved as “'+dup.name+'”.'); return; }
      if(l.length>=TS_MAX){ toast('You have '+TS_MAX+' styles. Remove one (⋯) to save a new one.'); return; }
      let k=1; const used=new Set(l.map(x=>x.name)); while(used.has('Style '+k)) k++;
      const x={id:'ts'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:'Style '+k,st,at:Date.now()};
      setTStyles([...l,x]); paintTS(body,all); toast('Saved as “'+x.name+'”. Tool pages have it too.'); return; }
    const m=e.target.closest('[data-tsm]'); if(m){ const x=tStyles().find(y=>y.id===m.dataset.tsm); if(!x) return;
      openMenu(m,[{head:x.name},{label:'Use on all text on this page',run:async()=>{ const f=BD.activeFrame(); const ts=f?f.find(n=>kind(n)==='text'):[]; await useTextStyle(ts,x.st); paintTS(body,sel().flatMap(textsIn)); toast('“'+x.name+'” is on '+ts.length+' texts. Tap undo to bring the old ones back.'); }},
        {label:'Remove',run:()=>{ setTStyles(tStyles().filter(y=>y.id!==x.id)); paintTS(body,sel().flatMap(textsIn)); toast('“'+x.name+'” removed.'); }}]); return; }
    const u=e.target.closest('[data-ts]'); if(!u) return; const x=tStyles().find(y=>y.id===u.dataset.ts); if(!x) return;
    await useTextStyle(all,x.st); paintTS(body,all); toast('“'+x.name+'” is on. Tap undo to bring the old look back.'); }); }

/* Video: trim, sound, loop (the shared panel, assets/video-controls.js) */
let vcm=null;
async function openVideo(){ const n=sel()[0]; if(!isVid(n)) return; const id=n.id();
  if(vcm&&vcm.id===id&&sheet&&sheet.name==='video'){ vcm.m.set(n.getAttr('vid')); return; }   // undo, or another change of the same video: the panel stays put
  const body=selSheet('video','Video','<div id="crVc"></div>',openVideo); let VC; try{ VC=await Studio.lazy('video-controls',{css:true,global:'StudioVideoControls'}); }catch(_){ toast('Could not load the video tools. Check the connection.'); return; }
  const host=body.querySelector('#crVc'); if(!host||!host.isConnected||!sheet||sheet.name!=='video') return; const now=()=>BD.main.findOne('#'+id), pl=()=>VL().handle(now()||n);
  vcm={id,m:VC.mount(host,{vid:n.getAttr('vid'),player:{get el(){ return pl().el; },hold:()=>pl().hold(),seek:t=>pl().seek(t),free:()=>pl().free(),hear:()=>pl().hear()},onChange:(v,o)=>{ if(now()) VL().handle(now()).set(v,o); }})}; requestAnimationFrame(padForSheet); }

/* Size: bigger / smaller, turn, see-through, corners */
function openSize(){ const list=sel().filter(n=>!U.isLocked(n)); if(!list.length) return; const n=list[0], f=BD.activeFrame();
  const corners=list.length===1&&(kind(n)==='rect'||isPhoto(n)||isSlot(n));
  const cr0=corners?(isSlot(n)?n.getAttr('slotR')||0:(Array.isArray(n.cornerRadius())?n.cornerRadius()[0]:n.cornerRadius()||0)):0;
  const shaped=corners&&kind(n)!=='rect', maskOf=()=>n.getAttr('mask')||(n.getAttr('mask')==null&&cornersNow()>0?'round':''), cornersNow=()=>isSlot(n)?n.getAttr('slotR')||0:(Array.isArray(n.cornerRadius())?n.cornerRadius()[0]:n.cornerRadius()||0);
  const body=selSheet('size','Size',`<div class="cr-row"><span class="lbl">Size</span><input type="range" id="sK" min="0.1" max="4" step="0.01" value="1"><output id="sKo">100%</output></div>
    <div class="cr-row"><span class="lbl">Turn</span><input type="range" id="sR" min="-180" max="180" step="1" value="${Math.round(n.rotation())}"><output id="sRo">${Math.round(n.rotation())}°</output></div>
    <div class="cr-row"><span class="lbl"></span><div class="cr-seg" id="sRb"><button type="button" data-r="-15">↺ 15°</button><button type="button" data-r="0">Straight</button><button type="button" data-r="15">↻ 15°</button></div></div>
    <div class="cr-row"><span class="lbl">Opacity</span><input type="range" id="sO" min="0.05" max="1" step="0.05" value="${n.opacity()}"></div>
    ${shaped?`<div class="cr-row cr-shapes"><span class="lbl" id="sMl">Shape</span><div class="cr-seg" id="sM" role="group" aria-labelledby="sMl">${StudioShapes.LIST.map(x=>`<button type="button" data-m="${x.id}" aria-label="${x.label}" title="${x.label}" aria-pressed="${maskOf()===x.id}">${StudioShapes.icon(x,26)}</button>`).join('')}</div></div>`:''}
    ${corners?`<div class="cr-row" id="sCr"${n.getAttr('mask')?' hidden':''}><span class="lbl">Corners</span><input type="range" id="sC" min="0" max="400" step="2" value="${Math.round(cr0)}"></div>`:''}`,openSize);
  let base;
  const snapBase=()=>{ base=list.map(x=>({x,r:U.prect(x,f),s:{x:x.scaleX(),y:x.scaleY()},fs:x.fontSize?x.fontSize():0,w:x.width(),h:x.height(),k:kind(x)})); }; snapBase();
  const centre=o=>{ const r=U.prect(o.x,f); o.x.x(o.x.x()+(o.r.x+o.r.width/2)-(r.x+r.width/2)); o.x.y(o.x.y()+(o.r.y+o.r.height/2)-(r.y+r.height/2)); };
  body.querySelector('#sK').oninput=e=>{ const k=+e.target.value; body.querySelector('#sKo').textContent=Math.round(k*100)+'%';
    base.forEach(o=>{ const x=o.x; if(o.k==='text'){ x.fontSize(Math.max(6,o.fs*k)); if(x.getAttr('autoW')) x.width(undefined); else x.width(o.w*k); } else if(o.k==='rect'||o.k==='image'){ x.width(Math.max(4,o.w*k)); x.height(Math.max(4,o.h*k)); if(o.k==='image') BD.applyCrop(x); } else x.scale({x:o.s.x*k,y:o.s.y*k}); centre(o); }); after(); };
  body.querySelector('#sR').oninput=e=>{ const v=+e.target.value; body.querySelector('#sRo').textContent=v+'°'; base.forEach(o=>{ o.x.rotation(v); centre(o); }); after(); };
  body.querySelector('#sRb').onclick=e=>{ const b=e.target.closest('[data-r]'); if(!b) return; const d=+b.dataset.r; base.forEach(o=>{ o.x.rotation(d===0?0:o.x.rotation()+d); centre(o); }); body.querySelector('#sR').value=Math.round(n.rotation()); body.querySelector('#sRo').textContent=Math.round(n.rotation())+'°'; after(); BD.changed(); snapBase(); };
  body.querySelector('#sO').oninput=e=>{ list.forEach(x=>x.opacity(+e.target.value)); after(); };
  const round=v=>{ if(isSlot(n)){ n.setAttr('slotR',v); const bg=n.findOne(c=>c.getAttr('role')==='bg'); if(bg) bg.cornerRadius(v); } else n.cornerRadius(v); };
  const markM=()=>body.querySelectorAll('#sM button').forEach(b=>b.setAttribute('aria-pressed',String(maskOf()===b.dataset.m)));
  if(corners) body.querySelector('#sC').oninput=e=>{ round(+e.target.value); if(shaped) markM(); after(); };
  if(shaped) body.querySelector('#sM').onclick=e=>{ const b=e.target.closest('[data-m]'); if(!b) return; const m=b.dataset.m, d=StudioShapes.of(m), slot=isSlot(n), w=slot?n.getAttr('slotW'):n.width(), h=slot?n.getAttr('slotH'):n.height(), mask=d&&d.d?m:undefined;
    n.setAttr('mask',mask); round(m==='round'?(mask?0:cornersNow()||Math.round(Math.min(w,h)*.1)):0);
    if(d&&d.sq&&Math.abs(w-h)>1){ const o=U.prect(n,f), q=Math.min(w,h); if(slot){ n.setAttrs({slotW:q,slotH:q}); const bg=n.findOne(c=>c.getAttr('role')==='bg'); if(bg) bg.setAttrs({width:q,height:q}); } else { n.setAttrs({width:q,height:q}); BD.applyCrop(n); } const r=U.prect(n,f); n.x(n.x()+o.x+o.width/2-r.x-r.width/2); n.y(n.y()+o.y+o.height/2-r.y-r.height/2); }
    if(slot) BD.laySlot(n); else BD.prepPic(n); body.querySelector('#sC').value=Math.round(cornersNow()); body.querySelector('#sCr').hidden=!!mask; markM(); after(); BD.changed(); snapBase(); requestAnimationFrame(padForSheet); };
  body.querySelectorAll('input').forEach(i=>i.addEventListener('change',()=>{ BD.changed(); snapBase(); if(i.id==='sK'){ i.value=1; body.querySelector('#sKo').textContent='100%'; } })); }

/* Arrange: layer order, align, spread out, flip */
/* 2.97.0: several things line up with each other or with the page (kept on this device); spread out across the page; the same gap */
const AL_KEY='studio:crAlignTo', alPage=()=>{ try{ return localStorage.getItem(AL_KEY)==='page'; }catch(_){ return false; } };
function openArrange(){ const list=sel(); if(!list.length) return; const many=list.length>1, page=many&&alPage(), free=list.filter(n=>!n.getAttr('locked')).length;
  const spread=page?list.length>1:list.length>2, g0=many?BD.act.gapNow(BD.act.gapBase()):0, gMax=Math.max(240,Math.ceil(g0/40)*40);
  const body=selSheet('arrange',many?'Align':'Arrange',`${many?`<div class="cr-row cr-alto"><span class="lbl" id="alToL">Line up with</span><div class="cr-seg" id="alTo" role="group" aria-labelledby="alToL"><button type="button" data-to="sel" aria-pressed="${!page}">Each other</button><button type="button" data-to="page" aria-pressed="${page}">The page</button></div></div>`:`<span class="lbl">On the page</span>`}
    <div class="cr-grid3">${[['left',I.al,'Left'],['hc',I.ahc,'Centre'],['right',I.ar,'Right'],['top',I.at,'Top'],['vc',I.avc,'Middle'],['bottom',I.ab,'Bottom']].map(([a,i,l])=>`<button type="button" class="cr-btn" data-al="${a}">${i}${l}</button>`).join('')}</div>
    ${spread?`<span class="lbl">${page?'Spread out across the page':'Spread out evenly'}</span><div class="cr-grid3"><button type="button" class="cr-btn" data-di="h">${I.dh}Across</button><button type="button" class="cr-btn" data-di="v">${I.dv}Down</button></div>`:''}
    ${many&&free>1?`<div class="cr-row cr-gap"><label class="lbl" for="alGap">Same gap</label><input type="range" id="alGap" min="0" max="${gMax}" step="4" value="${Math.max(0,g0)}"><output id="alGapO" for="alGap">${Math.max(0,g0)}</output></div>`:''}
    <span class="lbl">Layer order</span><div class="cr-grid4">${[['front',I.front,'To front'],['up',I.up,'Forward'],['down',I.down,'Backward'],['back',I.back,'To back']].map(([a,i,l])=>`<button type="button" class="cr-btn" data-or="${a}">${i}${l}</button>`).join('')}</div>
    <div class="cr-row"><button type="button" class="cr-btn" data-fl="1">${I.flip}Flip</button>${many?`<button type="button" class="cr-btn" data-gr="1">${I.group}Group</button>`:''}${list.some(n=>kind(n)==='group')?`<button type="button" class="cr-btn" data-ug="1">${I.group}Ungroup</button>`:''}</div>`,openArrange);
  body.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const d=b.dataset;
    if(d.to){ try{ localStorage.setItem(AL_KEY,d.to); }catch(_){} openArrange(); return; }
    if(d.al) BD.act.align(d.al,page); if(d.di) BD.act.distribute(d.di,page); if((d.al||d.di)&&gap){ gb=BD.act.gapBase(); const v=Math.max(0,BD.act.gapNow(gb)); if(v>+gap.max) gap.max=Math.ceil(v/40)*40; gap.value=v; gapO.textContent=v; } if(d.or) BD.act.order(d.or); if(d.fl) BD.act.flip(); if(d.gr) BD.act.group(); if(d.ug) BD.act.ungroup(); });
  const gap=body.querySelector('#alGap'), gapO=body.querySelector('#alGapO'); let gb=null;
  if(gap){ gap.addEventListener('input',()=>{ if(!gb) gb=BD.act.gapBase(); BD.act.gap(+gap.value,gb); gapO.textContent=gap.value; after(); });
    gap.addEventListener('change',()=>{ BD.changed(); gb=null; }); } }

/* Page: size, copy as, add, duplicate, move, delete */
const SIZES=[
  {id:'story',label:'Story',w:1080,h:1920,sub:'9:16'},
  {id:'post',label:'Post',w:1080,h:1350,sub:'4:5'},
  {id:'square',label:'Square',w:1080,h:1080,sub:'1:1'},
  {id:'carousel',label:'Carousel',w:1080,h:1350,pages:3,sub:'3 slides'},
  {id:'highlight',label:'Highlight',w:1080,h:1080,round:true,sub:'cover'}
];
const sizeOf=id=>SIZES.find(s=>s.id===id)||SIZES[0];
const pvStyle=(w,h,m)=>{ m=m||40; const k=m/Math.max(w,h); return `width:${Math.round(w*k)}px;height:${Math.round(h*k)}px`; };
function sizeRow(){ return `<div class="cr-sizes">${SIZES.map(s=>`<button type="button" class="cr-size" data-size="${s.id}"><span class="pv${s.round?' round':''}${s.pages?' multi':''}" style="${pvStyle(s.w,s.h,s.round?34:40)}"></span>${esc(s.label)}<small>${esc(s.sub)}</small></button>`).join('')}</div>`; }
function openPage(){ const f=BD.activeFrame(); if(!f) return; reopen=null; const fs=frames(), i=fs.indexOf(f), s=fsize(f);
  const body=openSheet('page','Page '+(i+1)+(fs.length>1?' of '+fs.length:''),`<span class="lbl">Make this page a… (${s.w}×${s.h} now)</span>
    <div class="cr-seg">${SIZES.filter(x=>!x.pages).map(x=>`<button type="button" data-rs="${x.id}" aria-pressed="${x.w===s.w&&x.h===s.h&&!!x.round===!!f.getAttr('round')}">${esc(x.label)}</button>`).join('')}</div>
    <span class="lbl">Resize to… (as a new page)</span><div class="cr-seg" id="pRz">${['story','post','square','highlight'].filter(x=>x!==rzCur(f)).map(x=>`<button type="button" data-rz="${x}">${({story:'Story',post:'Post',square:'Square',highlight:'Highlight'})[x]}</button>`).join('')}</div>
    <span class="lbl">Pages</span><div class="cr-seg"><button type="button" data-pg="add">${I.plus} Add a page</button><button type="button" data-pg="dup">${I.dup} Duplicate</button>${i>0?`<button type="button" data-pg="left">Move earlier</button>`:''}${i<fs.length-1?`<button type="button" data-pg="right">Move later</button>`:''}${fs.length>1?`<button type="button" data-pg="del" class="danger">Delete page</button>`:''}</div>
    ${pageColors(f).length?`<span class="lbl">Colours on this page</span><div class="cr-sws" id="pCols">${pageColors(f).slice(0,14).map(c=>`<button type="button" class="cr-sw" style="--c:${c.hex}" data-pc="${c.hex}" aria-label="Change ${c.hex} (${c.n} ${c.n===1?'part':'parts'})" title="${c.hex} · ${c.n} ${c.n===1?'part':'parts'}"></button>`).join('')}</div>`:''}
    ${pageFonts(f).length?`<span class="lbl">Fonts on this page</span><div class="act-list cr-pf" id="pFonts">${pageFonts(f).map(x=>`<button type="button" class="act-row" data-pf="${esc(x.fam)}"><span class="cr-pf-aa" style="font-family:'${esc(x.fam)}'" aria-hidden="true">Aa</span><span>${esc(x.fam)}</span><small>${x.n} ${x.n===1?'text':'texts'}</small></button>`).join('')}</div>`:''}
    <div class="cr-row"><label class="check"><input type="checkbox" id="pSafe" ${BD.showSafe?'checked':''}> Show the story safe zones</label></div>${Math.abs(s.w/s.h-9/16)<.01?`<div class="cr-row"><label class="check"><input type="checkbox" id="pIg" ${BD.showIg?'checked':''}> Show Instagram’s story frame</label></div>`:''}`,{tool:true});
  body.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const d=b.dataset;
    if(d.pc){ openPageCol(f,d.pc); return; }
    if(d.pf){ openPageFont(f,d.pf); return; }
    if(d.rs){ resizePage(f,sizeOf(d.rs)); openPage(); }
    if(d.rz) rzRun(f,d.rz);
    if(d.pg==='add'){ closeSheet(); addPage(); }
    if(d.pg==='dup'){ const c=copyPage(f); BD.showPage(c); paintPages(); closeSheet(); }
    if(d.pg==='left'||d.pg==='right'){ d.pg==='left'?f.moveDown():f.moveUp(); BD.changed(); BD.emitDoc(); paintPages(); openPage(); }
    if(d.pg==='del'){ if(!b.dataset.armed){ b.dataset.armed='1'; b.textContent='Tap again to delete'; return; } const next=fs[i+1]||fs[i-1]; f.destroy(); BD.showPage(next); BD.changed(); BD.emitDoc(); paintPages(); closeSheet(); } });
  body.querySelector('#pSafe').onchange=e=>{ BD.showSafe=e.target.checked; BD.paintUI(); };
  const pIg=body.querySelector('#pIg'); if(pIg) pIg.onchange=e=>{ BD.setIg(e.target.checked); toast(e.target.checked?'Story frame: on. Only on screen, never saved.':'Story frame: off.'); }; }
/* 2.52.0: Page colours. Every solid colour used on a page (background, fills, outlines, words; not photos, textures or emoji),
   most used first; tap one, pick a new colour, and every part of the page that had it changes at once (one undo step).
   Handy to turn a White design into the Cream look, or to try another accent. */
const cnorm=(()=>{ const x=document.createElement('canvas').getContext('2d'); return v=>{ if(typeof v!=='string'||!v.trim()) return null; x.fillStyle='#010203'; x.fillStyle=v; const o=x.fillStyle; return /^#[0-9a-f]{6}$/i.test(o)&&!(o==='#010203'&&v.toLowerCase()!=='#010203')?o.toUpperCase():null; }; })();
function colorSpots(f){ const out=[]; const bg=U.frameBg(f); if(bg) out.push({n:bg,p:'fill'});
  f.find(n=>n!==bg&&!n.getAttr('locked')).forEach(n=>{ const cl=n.getClassName(); if(cl==='Group'||cl==='Image'||CR.isEmoji&&CR.isEmoji(n)) return;
    if(typeof n.fill==='function'&&!(n.fillPriority&&n.fillPriority()!=='color')) out.push({n,p:'fill'});
    if(typeof n.stroke==='function'&&(n.strokeWidth?n.strokeWidth()>0:true)) out.push({n,p:'stroke'}); });
  return out.map(x=>({...x,c:cnorm(x.n[x.p]())})).filter(x=>x.c); }
function pageColors(f){ const m=new Map(); colorSpots(f).forEach(x=>m.set(x.c,(m.get(x.c)||0)+1)); return [...m].map(([hex,n])=>({hex,n})).sort((a,b)=>b.n-a.n); }
function openPageCol(f,hex){ let cur=hex, all=false; const fs=frames(), spotsP=colorSpots(f).filter(x=>x.c===hex), spotsA=fs.length>1?fs.flatMap(g=>colorSpots(g)).filter(x=>x.c===hex):spotsP, others=spotsA.filter(x=>!spotsP.includes(x)&&!spotsP.some(y=>y.n===x.n&&y.p===x.p));
  const nOn=()=>(all?spotsA:spotsP).length, msg=()=>`${nOn()} ${nOn()===1?'part':'parts'} ${all?'of all '+fs.length+' pages':'of this page'} use it. Pick the new colour:`;
  /* 2.72.0: All pages (with 2+ pages that share the colour): the change reaches every page at once, off by default */
  const body=openSheet('pagecol','Change this colour',`<p class="small cr-pc-from"><span class="cr-sw" style="--c:${hex}" aria-hidden="true"></span> <span id="pcMsg">${msg()}</span></p>${others.length?`<div class="cr-row"><label class="check"><input type="checkbox" id="pcAll"> On all ${fs.length} pages</label></div>`:''}${swatches(0,hex)}`,{tool:true,onClose:()=>openPage()});
  const paint=(list,v)=>list.forEach(x=>{ x.n[x.p](v); if(x.p==='fill'&&kind(x.n)==='text'&&BD.prepText) BD.prepText(x.n); });
  const set=v=>{ const nv=cnorm(v); if(!nv||nv===cur) return; paint(all?spotsA:spotsP,nv); cur=nv; BD.main.batchDraw(); };
  const pa=body.querySelector('#pcAll'); if(pa) pa.onchange=()=>{ all=pa.checked; if(cur!==hex){ paint(others,all?cur:hex); BD.main.batchDraw(); BD.changed(); } body.querySelector('#pcMsg').textContent=msg(); };
  body.addEventListener('click',e=>{ const b=e.target.closest('.cr-sw[data-c]'); if(!b||!b.dataset.c) return; set(b.dataset.c); BD.changed(); body.querySelectorAll('.cr-sw[data-c]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); });
  body.addEventListener('input',e=>{ if(e.target.type==='color') set(e.target.value); });
  body.addEventListener('change',e=>{ if(e.target.type==='color'){ if(L.addRecentColour) L.addRecentColour(e.target.value); BD.changed(); } }); }
/* 2.54.0: Page fonts. Each font used by the words on a page (in groups too), most used first; tap one and pick another:
   every text in that font changes at once, weights kept (one undo step). */
const pageTexts=f=>f.find(n=>kind(n)==='text'&&!n.getAttr('locked'));
function pageFonts(f){ const m=new Map(); pageTexts(f).forEach(t=>{ const k=t.fontFamily(); if(k) m.set(k,(m.get(k)||0)+1); }); return [...m].map(([fam,n])=>({fam,n})).sort((a,b)=>b.n-a.n); }
function openPageFont(f,fam){ let cur=fam, all=false; const fs=frames(), tsP=pageTexts(f).filter(t=>t.fontFamily()===fam), tsA=fs.length>1?fs.flatMap(g=>pageTexts(g)).filter(t=>t.fontFamily()===fam):tsP, others=tsA.filter(t=>!tsP.includes(t));
  const fams=[...L.brandFonts().map(x=>x.family),...MORE].filter((v,i,a)=>a.indexOf(v)===i); if(!fams.includes(fam)) fams.unshift(fam);
  const nOn=()=>(all?tsA:tsP).length, msg=()=>`${nOn()} ${nOn()===1?'text uses':'texts use'} <b>${esc(fam)}</b> ${all?'on all '+fs.length+' pages':'on this page'}. Pick the new font:`;
  /* 2.72.0: All pages, as Page colours */
  const body=openSheet('pagefont','Change this font',`<p class="small" id="pfMsg">${msg()}</p>${others.length?`<div class="cr-row"><label class="check"><input type="checkbox" id="pfAll"> On all ${fs.length} pages</label></div>`:''}<div class="act-list cr-pf" id="pfList">${fams.map(x=>`<button type="button" class="act-row" data-fam="${esc(x)}" aria-pressed="${x===fam}"><span class="cr-pf-aa" style="font-family:'${esc(x)}'" aria-hidden="true">Aa</span><span>${esc(x)}</span></button>`).join('')}</div>`,{tool:true,onClose:()=>openPage()});
  const apply=async(list,nf)=>{ if(!list.length) return; await Promise.all(list.map(t=>BD.ensureFont(nf,t.fontStyle()))); const r0=list.map(textBox); list.forEach((t,i)=>{ t.fontFamily(nf); BD.prepText(t); if(t.getAttr('autoW')) t.width(undefined); fitText(t,r0[i]); CR.relayoutAround(t); }); };   // the same box keeping as the Font sheet
  const pa=body.querySelector('#pfAll'); if(pa) pa.onchange=async()=>{ all=pa.checked; body.querySelector('#pfMsg').innerHTML=msg(); if(cur!==fam){ await apply(others,all?cur:fam); after(); BD.changed(); } };
  body.addEventListener('click',async e=>{ const b=e.target.closest('[data-fam]'); if(!b) return; const nf=b.dataset.fam; if(nf===cur) return;
    body.querySelectorAll('[data-fam]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    await apply(all?tsA:tsP,nf); cur=nf; after(); BD.changed(); }); }
/* one-tap resize (w2-resize): tools/create-resize.js, loaded when first used */
const rzCur=f=>f.getAttr('round')?'highlight':fsize(f).h>=1900?'story':fsize(f).h>=1300?'post':'square';
async function rzRun(f,id){ try{ if(!(BD.resize&&BD.resize.resizeTo)) await Studio.loadScript('create-resize.js');
    const c=BD.resize.resizeTo(f,id); if(!c) return; BD.showPage(c); touch(); BD.changed(); BD.emitDoc(); paintPages(); closeSheet(); toast('Resized to a '+BD.resize.FORMATS[id].label.toLowerCase()+' on a new page. The first one is untouched.'); }
  catch(err){ console.warn(err); toast('Could not resize that page.'); } }
function copyPage(f){ const c=BD.rebuild(BD.toObj(f),true); BD.main.add(c); c.zIndex(f.zIndex()+1); c.setAttr('label',(f.getAttr('label')||'Page')+' copy'); c.find('Image').forEach(n=>BD.applyFx(n)); BD.changed(); BD.emitDoc(); return c; }
/* a new size for a page: everything is scaled to fit and centred; a photo that filled the page fills it again */
function resizePage(f,sz){ const s=fsize(f), k=Math.min(sz.w/s.w,sz.h/s.h), ox=(sz.w-s.w*k)/2, oy=(sz.h-s.h*k)/2;
  items(f).forEach(n=>{ if(n.hasName('frame-bg')) return; const kd=kind(n), r=U.prect(n,f), full=kd==='image'&&Math.abs(r.x)<2&&Math.abs(r.y)<2&&Math.abs(r.width-s.w)<3&&Math.abs(r.height-s.h)<3;
    if(full){ n.setAttrs({x:0,y:0,width:sz.w,height:sz.h}); BD.applyCrop(n); return; }
    n.position({x:n.x()*k+ox,y:n.y()*k+oy});
    if(kd==='text'){ n.fontSize(n.fontSize()*k); if(!n.getAttr('autoW')) n.width(n.width()*k); n.padding(n.padding()*k); }
    else if(kd==='rect'||kd==='image'){ n.width(n.width()*k); n.height(n.height()*k); if(typeof n.cornerRadius()==='number') n.cornerRadius(n.cornerRadius()*k); if(kd==='image') BD.applyCrop(n); }
    else n.scale({x:n.scaleX()*k,y:n.scaleY()*k}); });
  BD.setFrameSize(f,sz.w,sz.h); f.setAttr('round',sz.round?1:undefined); BD.showPage(f); BD.changed(); BD.emitDoc(); }
function addPage(sz){ const cur=BD.activeFrame(), s=sz||(cur?fsize(cur):{w:1080,h:1920}); const f=BD.makeFrame(0,0,s.w,s.h,{label:'Page '+(frames().length+1),fill:cur&&!sz&&typeof U.frameBg(cur).fill()==='string'?U.frameBg(cur).fill():'#FFFFFF'});
  if(cur&&!sz&&cur.getAttr('round')) f.setAttr('round',1); if(cur) f.zIndex(cur.zIndex()+1); BD.showPage(f); touch(); BD.changed(); BD.emitDoc(); paintPages(); return f; }

/* ---------- pages strip ---------- */
function paintPages(){ const el=$('crPages'), fs=frames(); if(!st.ready||!fs.length){ el.innerHTML=''; return; } const cur=BD.activeFrame();
  el.innerHTML=(fs.length>1?fs.map((f,i)=>`<button type="button" class="cr-pg" data-pg="${f.id()}" aria-current="${f===cur}" aria-label="Page ${i+1}">${i+1}</button>`).join(''):'')+`<button type="button" class="cr-pg add" data-pg="+" aria-label="Add a page" title="Add a page">+</button>`; }
$('crPages').addEventListener('click',e=>{ const b=e.target.closest('[data-pg]'); if(!b) return; if(b.dataset.pg==='+'){ addPage(); return; } const f=BD.main.findOne('#'+b.dataset.pg); if(!f) return; if(f===BD.activeFrame()) openPage(); else BD.showPage(f); });
BD.on('page',()=>{ paintPages(); paintCtx(); if(sheet&&sheet.name==='layers') paintLayerList(); });
BD.on('doc',()=>{ paintPages(); if(sheet&&sheet.name==='layers') paintLayerList(); });

/* ---------- adding things ---------- */
async function addText(){ const f=BD.activeFrame(); if(!f) return; await BD.ensureFont(BD.displayFont(),'');
  const n=BD.make.text(CR.write(),{fontFamily:BD.displayFont(),fontSize:Math.round(fsize(f).w*.11),fill:CR.colors().ink}); BD.place(n); openWords(); }
function photoTapped(){ const n=sel()[0]; st.pickTarget=isSlot(n)?n:null; $('crPick').click(); }
function pickInto(slot){ st.pickTarget=slot; $('crPick').click(); }
/* photos and videos, from the picker, a drop or a paste: into the tapped spot, then the page's empty spots, else on the page */
async function addFiles(list){ const files=[...list].filter(f=>L.isPhotoFile(f)||isVidFile(f)); if(!files.length){ if(list.length) toast('That is not a photo or a video.'); return; }
  let target=st.pickTarget; st.pickTarget=null; const rest=[], shots=files.filter(f=>!isVidFile(f)).length, say=()=>shots&&BD.busy(shots>1?'Adding '+shots+' photos…':'Adding the photo…'); say();
  try{ for(const file of files){ const vid=isVidFile(file), slot=target&&target.getStage()?target:CR.emptySlot(BD.activeFrame(),vid?'video':''); target=null;
      if(vid){ await addVideo(file,{slot}); say(); continue; }
      if(slot){ try{ await CR.fillSlot(slot,file); }catch(_){ toast('Could not open '+(file.name||'that photo')+'.'); } } else rest.push(file); }
    if(rest.length) await BD.addPhotos(rest); }
  finally{ BD.busy(null); } }
for(const id of ['crPick','crPickV']) $(id).addEventListener('change',e=>{ const files=[...e.target.files]; e.target.value=''; addFiles(files); });
document.addEventListener('dragover',e=>{ if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
document.addEventListener('drop',e=>{ const f=e.dataTransfer&&[...e.dataTransfer.files]; if(!f||!f.length) return; e.preventDefault(); if(!st.ready||document.querySelector('dialog[open]')) return; const r=BD.wrap.getBoundingClientRect(), h=BD.hitAt({x:e.clientX-r.left,y:e.clientY-r.top}); st.pickTarget=h.node&&isSlot(h.node)?h.node:null; addFiles(f); });
document.addEventListener('paste',e=>{ const f=e.clipboardData&&[...e.clipboardData.files]; if(!f||!f.length||!st.ready||/^(INPUT|TEXTAREA)$/.test((e.target||{}).tagName||'')||document.querySelector('dialog[open]')) return; e.preventDefault(); const n=sel()[0]; st.pickTarget=isSlot(n)?n:null; addFiles(f); });
$('crReplace').addEventListener('change',async e=>{ const file=e.target.files[0]; e.target.value=''; const n=st.replaceTarget; st.replaceTarget=null; if(!file||!n||!n.getStage()) return; if(isVidFile(file)){ await addVideo(file,{replace:n}); return; }
  BD.busy('Replacing the photo…'); try{ const id=await BD.addPhotoFile(file), im=BD.IMGS.get(id), was=isVid(n); n.setAttrs({imgId:id,vid:undefined,cropZ:1,focX:.5,focY:.5}); if(was&&n.getAttr('label')==='Video') n.setAttr('label','Photo'); n.image(im.el); BD.applyCrop(n); if(was){ BD.prepPic(n); BD.select([n]); BD.emitDoc(); } BD.main.batchDraw(); BD.changed(); }catch(_){ toast('Could not open that photo.'); } finally{ BD.busy(null); } });
function startCrop(n){ if(!n) return; closeSheet(true); Studio.nav.drop('crCrop'); Studio.nav.push('crCrop',()=>{ $('crCrop').hidden=true; BD.endCrop(); }); BD.startCrop(n); $('crCrop').hidden=false; $('crCropZ').value=n.getAttr('cropZ')||1; paintCtx(); }
$('crCropZ').oninput=e=>BD.cropZoom(+e.target.value); BD.on('cropz',z=>{ $('crCropZ').value=z; });
$('crCropDone').onclick=()=>{ $('crCrop').hidden=true; Studio.nav.drop('crCrop'); BD.endCrop(); };
BD.on('crop',n=>{ if(!n){ $('crCrop').hidden=true; Studio.nav.drop('crCrop'); } });   // ended another way (Escape)

/* Add sheet Recent (2.90.0): localStorage studio:crAddRecent:<brand> = [{k,id}], newest first, up to 8; k is the tile's data attribute */
function addRecent(r){ const key='studio:crAddRecent:'+B.id; let l=[]; try{ l=JSON.parse(localStorage.getItem(key))||[]; }catch(_){}
  if(r){ l=[r].concat(l.filter(x=>!(x.k===r.k&&x.id===r.id))).slice(0,8); try{ localStorage.setItem(key,JSON.stringify(l)); }catch(_){} } return l; }
/* bsr-series (3.57.0): the series this design is made for (?series, or the opened design's own): its asset kit shows first in Add
   (Show all assets for the rest, "+ Add to this series" on each), and the Save sheet starts in its folder with its name as a tag */
let SER=null, serAll=false, serPick;   // bc-work: serPick = the Series picked in the Save sheet (undefined: not touched)
async function serLoad(){ const SS=Studio.series; if(!SS) return null; const id=SS.pending()||(st.design&&st.design.series_id)||null; if(!id||(SER&&SER.id===id)) return SER;
  const s=await SS.get(id); if(s){ SER=s; if(st.fp&&st.placeReset) st.placeReset(); } return SER; }
/* Add sheet: elements, brand pictures, shapes, lines, icons, emoji */
function openAdd(){ reopen=null; const SS=Studio.series, kit=!!(SER&&!serAll), as=L.listedAssets(), asShown=kit?as.filter(a=>SS.inKit(SER,a)):as;
  const els=CR.ELEMENTS.filter(e=>!e.when||e.when()).concat(CR.phraseEls());
  const shapeSvg=(d,stroke)=>`<svg viewBox="${stroke?'-6 -6 112 112':'0 0 100 100'}" aria-hidden="true"><path d="${d}" ${stroke?'fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"':'fill="currentColor"'}/></svg>`;
  const native={rect:'M8 8H92V92H8Z',rounded:'M30 8H70A22 22 0 0 1 92 30V70A22 22 0 0 1 70 92H30A22 22 0 0 1 8 70V30A22 22 0 0 1 30 8Z',ellipse:'M92 50A42 42 0 1 1 8 50A42 42 0 1 1 92 50Z',triangle:'M50 8L94 88H6Z',pentagon:'M50 6L94 38L77 90H23L6 38Z',hexagon:'M28 10H72L94 50L72 90H28L6 50Z',star:'M50 4L61 37H96L68 58L79 92L50 71L21 92L32 58L4 37H39Z',star8:'M50 2L60 26L84 16L74 40L98 50L74 60L84 84L60 74L50 98L40 74L16 84L26 60L2 50L26 40L16 16L40 26Z',ring:'M50 6A44 44 0 1 1 49.9 6ZM50 26A24 24 0 1 0 50.1 26Z',line:'M8 50H92',arrow:'M8 50H86M66 30L88 50L66 70'};
  /* r6-editor: the same panels as the tool pages, one scroll: Elements, then Assets (Team, the brand's groups, Shapes), then Lines and Icons, then Stickers (Drawn) and Emoji;
     the same tile classes (comp-tile, asset-tile, sticker-tile) and the same sheet geometry (it sits on the bar, the design stays above it) */
  const groups={}; asShown.forEach(a=>{ (groups[a.group||'Brand']=groups[a.group||'Brand']||[]).push(a); });
  const tile=(attr,img,label)=>`<button type="button" class="asset-tile" ${attr} title="${esc(label)}">${img}<span dir="auto">${esc(label)}</span></button>`;
  const body=openSheet('add','Add',`<div class="cr-jump">${[['els','Elements'],['assets','Assets'],['shapes','Shapes'],['lines','Lines'],['icons','Icons'],['stickers','Stickers'],['emoji','Emoji']].map(([i,l])=>`<button type="button" data-j="${i}">${l}</button>`).join('')}</div>
    <div class="cr-pv"><button type="button" class="cr-btn" data-photo="1">${I.photo} Photo</button><button type="button" class="cr-btn" data-video="1">${I.video} Video</button></div>
    <div class="cr-rec" id="crRec" hidden><span class="lbl">Recent</span><div class="cr-rec-row" id="crRecRow"></div></div>
    <span class="lbl" id="j-els">Elements</span><div class="comp-grid cr-els" data-fold="4" data-noun="elements">${els.map(e=>`<button type="button" class="comp-tile cr-el" data-el="${e.id}"><span class="im" data-prev="${e.id}"></span><span dir="auto">${esc(e.label)}</span></button>`).join('')}</div>
    ${SER?SS.kitBar(SER,serAll):''}<span class="lbl" id="j-assets">Team</span><div class="asset-grid"><button type="button" class="asset-tile" data-team="1">${I.plus}<span>Add or browse</span></button></div>
    ${Object.entries(groups).map(([g,list],gi)=>{ const open=gi<2;   /* 2.90.0: the first two groups open, the rest fold to one row each (tap to open) */
      return `<button type="button" class="cr-grp" data-grp aria-expanded="${open}"><span class="cr-grp-t" dir="auto">${esc(g)}</span><span class="cr-grp-p" aria-hidden="true">${list.slice(0,3).map(a=>`<img alt="" loading="lazy" src="${L.assetPrevUrl(a)}"${a.tint?' data-logo':''}>`).join('')}</span><span class="cr-grp-n"><bdi>${list.length}</bdi></span><span class="cr-grp-c" aria-hidden="true"></span></button><div class="asset-grid"${open?'':' hidden'}>${list.map(a=>{ const t=tile(`data-asset="${a.id}"`,`<img alt="" loading="lazy" src="${L.assetPrevUrl(a)}"${a.tint?' data-logo':''}>`,a.label); return SER&&serAll&&!SS.inKit(SER,a)?SS.wrap(t,a.id,a.label):t; }).join('')}</div>`; }).join('')}${kit&&!asShown.length?'<p class="small">This series has no assets yet. Tap Show all assets and add the ones it needs.</p>':''}
    <span class="lbl" id="j-shapes">Shapes</span><div class="asset-grid" data-fold="6" data-noun="shapes">${BD.SHAPES.map(s=>tile(`data-shape="${s.id}"`,shapeSvg(s.path||native[s.id]||native.rect),s.label)).join('')}</div>
    <span class="lbl" id="j-lines">Lines</span><div class="asset-grid">${BD.STROKES.map(s=>tile(`data-stroke="${s.id}"`,shapeSvg(s.path||native[s.id],true),s.label)).join('')}</div>
    <span class="lbl" id="j-icons">Icons</span><div class="cr-icons" data-fold="12" data-noun="icons">${CR.allIcons().map(i=>`<button type="button" data-icon="${i.id}" aria-label="${esc(i.id.replace(/-/g,' '))}" title="${esc(i.id.replace(/-/g,' '))}">${svg(`<path d="${i.d}"/>`,24)}</button>`).join('')}</div>
    <span class="lbl" id="j-stickers">Drawn</span><div class="sticker-grid cr-stk" id="crStk" data-fold="8" data-noun="drawn stickers">${CR.stickerTiles()}</div>
    <span class="lbl" id="j-emoji">Emoji</span><div class="sticker-grid cr-emo" id="crEmo" data-fold="8" data-noun="emoji">${CR.emojiTiles()}</div>
    <span class="lbl">Phone emoji</span><div class="cr-icons cr-kbd" data-fold="12" data-noun="phone emoji">${(Array.isArray(BD.EMOJI)?BD.EMOJI:String(BD.EMOJI||'').split(/\s+/)).filter(Boolean).map(e=>`<button type="button" data-emoji="${e}" aria-label="${e}">${e}</button>`).join('')}</div>
    <p class="small">These can look different on other phones.</p>`,{tool:true,dock:true});
  CR.stickersReady().then(()=>{ const a=body.querySelector('#crStk'), b=body.querySelector('#crEmo'); if(a&&!a.children.length) a.innerHTML=CR.stickerTiles(); if(b&&!b.children.length) b.innerHTML=CR.emojiTiles(); [a,b].forEach(fold); paintRecent(); });
  /* 2.90.0: long sections show their first rows and a "Show all N" button; Recent (per device) repeats the last things added, one tap */
  function fold(g){ if(!g||g.dataset.open) return; const cap=+g.dataset.fold, kids=[...g.children], n=kids.length; let m=g.nextElementSibling; if(m&&m.classList.contains('cr-more')) m.remove();
    if(n<=cap+2) return; kids.forEach((k,i)=>{ k.hidden=i>=cap; });
    g.insertAdjacentHTML('afterend',`<button type="button" class="cr-more" data-more>Show all <bdi>${n}</bdi> ${esc(g.dataset.noun||'')}</button>`); }
  function paintRecent(){ const row=body.querySelector('#crRecRow'); if(!row) return; const out=[];
    addRecent().forEach(r=>{ const t=body.querySelector(`.cr-sh-body [data-${r.k}="${CSS.escape(r.id)}"]:not(.cr-rec *)`)||body.querySelector(`[data-${r.k}="${CSS.escape(r.id)}"]:not(.cr-rec *)`); if(!t) return; const c=t.cloneNode(true); c.hidden=false; c.removeAttribute('id'); c.classList.add('cr-rec-t'); if(!c.getAttribute('aria-label')) c.setAttribute('aria-label',(t.textContent||t.title||r.id).trim()); out.push(c); });
    row.replaceChildren(...out); body.querySelector('#crRec').hidden=!out.length; }
  body.querySelectorAll('[data-fold]').forEach(fold); paintRecent();
  body.querySelectorAll('[data-prev]').forEach(sp=>{ const e=CR.element(sp.dataset.prev); if(e&&e.asset){ const a=as.find(x=>x.id===e.asset); if(a) sp.innerHTML=`<img alt="" src="${L.assetPrevUrl(a)}">`; return; } const u=CR.preview(sp.dataset.prev); if(u) sp.innerHTML=`<img alt="" src="${u}">`; });
  body.addEventListener('click',async e=>{ const b=e.target.closest('button'); if(!b) return; const d=b.dataset, f=BD.activeFrame(), w=f?fsize(f).w:1080, c=CR.colors();
    if(d.more!==undefined){ const g=b.previousElementSibling; g.dataset.open='1'; [...g.children].forEach(k=>{ k.hidden=false; }); b.remove(); return; }
    if(d.serAll!==undefined){ serAll=!serAll; openAdd(); requestAnimationFrame(()=>{ const t=document.querySelector('.ser-kitbar'); if(t) t.scrollIntoView({block:'nearest'}); }); return; }   // bsr-series
    if(d.serAdd&&SER){ b.disabled=true; if(await Studio.series.add(SER,d.serAdd,toast)){ b.remove(); } else b.disabled=false; return; }
    if(d.grp!==undefined){ const on=b.getAttribute('aria-expanded')!=='true'; b.setAttribute('aria-expanded',String(on)); b.nextElementSibling.hidden=!on; return; }
    if(d.j){ const t=body.querySelector('#j-'+d.j); if(t) body.scrollTo({top:t.offsetTop-56,behavior:'smooth'}); return; }
    if(d.photo){ closeSheet(); photoTapped(); return; }
    if(d.video){ closeSheet(); const n=sel()[0]; st.pickTarget=isSlot(n)?n:null; $('crPickV').click(); return; }
    if(d.team){ closeSheet();   /* r3-assets: a team asset comes in as an ordinary image layer (stored like any photo) */
      try{ const T=await Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}); T.open({brand:B.id,mode:'pick',video:true,onPick:async r=>{ if(r&&r.type==='video'){ BD.busy('Getting your video ready…'); try{ await (await BD.videos()).addId(r.vid.id); }catch(_){ toast('Could not add that video. Check your connection.'); } finally{ BD.busy(null); } return; } BD.busy('Adding the picture…'); try{ const blob=await T.blobOf(r); await BD.addPhotos([new File([blob],(r.name||'asset')+'.png',{type:'image/png'})]); }catch(_){ toast('Could not add that picture. Check your connection.'); } finally{ BD.busy(null); } }}); }catch(_){ toast('Team assets did not open.'); } return; }
    if(!(d.el||d.asset||d.shape||d.stroke||d.icon||d.emoji||d.sticker)) return;
    const k=['el','asset','shape','stroke','icon','sticker','emoji'].find(x=>d[x]); addRecent({k,id:d[k]});
    closeSheet(true);
    if(d.el) await CR.addElement(d.el);
    if(d.asset){ const a=as.find(x=>x.id===d.asset); if(a) await BD.addAsset(a); }
    if(d.shape){ const s=BD.SHAPES.find(x=>x.id===d.shape); BD.place(BD.make.shape(s,Math.round(w*.4),c.blob)); }
    if(d.stroke){ const s=BD.STROKES.find(x=>x.id===d.stroke); BD.place(BD.make.shape(Object.assign({stroke:!s.make},s),Math.round(w*.4),c.ink)); }
    if(d.icon){ const s=CR.iconDef(d.icon); BD.place(BD.make.icon(s,Math.round(w*.16),c.ink)); }
    if(d.sticker) await CR.addSticker(d.sticker);
    if(d.emoji){ BD.place(BD.make.text(d.emoji,{fontSize:Math.round(w*.16),fontFamily:'system-ui'})); } }); }

/* Swap: another sticker or emoji in the same place, size and turn (stays open to try a few; Done closes it) */
function openSwap(){ const n=sel()[0]; if(!CR.canSwap(n)) return; const cur=n.getAttr('stickerId')||'';
  const body=selSheet('swap','Swap',`<span class="lbl">Emoji</span><div class="sticker-grid cr-emo" id="crSwE">${CR.emojiTiles()}</div><span class="lbl">Stickers</span><div class="sticker-grid cr-stk" id="crSwS">${CR.stickerTiles()}</div>`,openSwap);
  const mark=()=>body.querySelectorAll('[data-sticker]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sticker===cur)));
  CR.stickersReady().then(()=>{ const a=body.querySelector('#crSwE'), b=body.querySelector('#crSwS'); if(a&&!a.children.length) a.innerHTML=CR.emojiTiles(); if(b&&!b.children.length) b.innerHTML=CR.stickerTiles(); mark(); });
  mark();
  body.addEventListener('click',async e=>{ const b=e.target.closest('[data-sticker]'); if(!b||b.dataset.sticker===cur) return; const m=sel()[0]; if(m) await CR.swapSticker(m,b.dataset.sticker); }); }

/* Layers: what's on this page, top first */
const kindIcon=n=>{ const k=kind(n); return k==='text'?I.text:isVid(n)?I.video:k==='image'||k==='asset'?I.img:k==='group'?I.grp:k==='line'||k==='icon'?I.line:I.shape; };
function openLayers(){ reopen=null; openSheet('layers','Layers',`<div class="cr-layers" id="crLy"></div><p class="small">Tap one to rename or move it.</p>`,{tool:true,dock:true}); paintLayerList(); }
/* the name box: kept on Enter, leaving it, or closing the sheet; an empty name goes back to the automatic one */
const lyKeep=inp=>{ const n=BD.main.findOne('#'+inp.closest('[data-id]').dataset.id); if(!n) return; const v=inp.value.trim();
  if(v===U.nameOf(n)||(!v&&!n.getAttr('label'))){ if(!v) inp.value=U.nameOf(n); return; } n.setAttr('label',v||undefined); BD.changed(); if(!v) inp.value=U.nameOf(n); };
$('crSheet').addEventListener('change',e=>{ if(e.target.id==='lyName') lyKeep(e.target); });
$('crSheet').addEventListener('keydown',e=>{ if(e.target.id!=='lyName') return; if(e.key==='Enter'){ e.preventDefault(); lyKeep(e.target); e.target.blur(); } else if(e.key==='Escape'){ e.stopPropagation(); paintLayerList(); } });
function paintLayerList(){ const el=$('crLy'); if(!el) return; const f=BD.activeFrame(); if(!f) return; const list=items(f).filter(n=>!n.hasName('frame-bg')).reverse();
  /* 3.12.0: the one chosen layer can be renamed in place and moved forward / backward right here */
  const one=S.sel.length===1?S.sel[0]:null;
  el.innerHTML=list.length?list.map((n,i)=>{ const on=S.sel.includes(n), lk=U.isLocked(n), vis=n.visible(), ed=n===one;
    return `<div class="cr-ly${vis?'':' hid'}${ed?' ed':''}" role="option" aria-selected="${on}" data-id="${n.id()}"><span class="kd">${kindIcon(n)}</span>${ed?`<input type="text" class="nm nm-in" id="lyName" dir="auto" maxlength="40" value="${esc(U.nameOf(n))}" aria-label="Layer name" enterkeyhint="done"><button type="button" class="ib" data-mv="up" aria-label="Move forward"${i===0?' disabled':''}>${I.up}</button><button type="button" class="ib" data-mv="down" aria-label="Move backward"${i===list.length-1?' disabled':''}>${I.down}</button>`:`<span class="nm" dir="auto">${esc(U.nameOf(n))}</span>`}<button type="button" class="ib" data-eye="${n.id()}" aria-pressed="${!vis}" aria-label="${vis?'Hide':'Show'}">${vis?I.eye:I.eyeOff}</button><button type="button" class="ib" data-lk="${n.id()}" aria-pressed="${lk}" aria-label="${lk?'Unlock':'Lock'}">${lk?I.lock:I.unlock}</button></div>`; }).join(''):'<div class="cr-empty">Nothing on this page yet. Add something with Add, Text or Photo.</div>'; }
$('crSheet').addEventListener('click',e=>{ const ly=$('crLy'); if(!ly||!ly.contains(e.target)) return; const nOf=id=>BD.main.findOne('#'+id);
  if(e.target.closest('#lyName')) return;   // typing a name never re-picks the row
  const mv=e.target.closest('[data-mv]'); if(mv){ if(!mv.disabled){ BD.act.order(mv.dataset.mv); paintLayerList(); const b=$('crLy').querySelector(`[data-mv="${mv.dataset.mv}"]:not(:disabled)`)||$('crLy').querySelector('[data-mv]:not(:disabled)'); if(b) b.focus({preventScroll:true}); } return; }
  const eye=e.target.closest('[data-eye]'), lk=e.target.closest('[data-lk]'), row=e.target.closest('[data-id]');
  if(eye){ const n=nOf(eye.dataset.eye); if(n){ BD.act.hide(n); paintLayerList(); } return; }
  if(lk){ const n=nOf(lk.dataset.lk); if(n){ n.setAttr('locked',U.isLocked(n)?undefined:true); if(U.isLocked(n)) BD.select(S.sel.filter(x=>x!==n)); BD.changed(); paintLayerList(); paintCtx(); } return; }
  if(row){ const n=nOf(row.dataset.id); if(!n||!n.visible()) return; if(S.multi) BD.select(S.sel.includes(n)?S.sel.filter(x=>x!==n):[...S.sel,n]); else BD.select([n]); paintLayerList(); } });

/* ---------- templates ---------- */
const TH=new Map(); let thumbChain=Promise.resolve();
const hash=t=>{ let h=5381; for(let i=0;i<t.length;i++) h=(h*33^t.charCodeAt(i))>>>0; return h.toString(36); };
const TPL_LOOK='p3';   // bump when the template drawing code (create-templates.js / create-lib.js) changes, so kept previews are redrawn
const thKey=def=>'cr:th:'+TPL_LOOK+':'+(B&&B.id)+':'+def.id+':'+hash(JSON.stringify(def));
/* template previews are drawn once, then kept on this phone (IndexedDB) so the start sheet opens instantly next time.
   A preview is only kept when the brand fonts had loaded, so an offline first visit never sticks with fallback letters. */
const fontsReady=()=>{ try{ const f=B&&B.fonts; return !f||[f.display,f.body].filter(Boolean).every(n=>document.fonts.check('40px "'+n+'"')); }catch(_){ return false; } };
function tplThumb(def){ if(TH.has(def.id)) return Promise.resolve(TH.get(def.id));
  if(def.layout==='doc'){ const u=L.ROOT+'assets/thumbs/'+B.id+'/tpl/'+def.id+'.jpg'; TH.set(def.id,u); return Promise.resolve(u); }   // a stored document ships its own picture: no need to load all its layers for a preview
  const p=thumbChain.then(async()=>{ if(TH.has(def.id)) return TH.get(def.id);
    let url=null; try{ url=await L.idb.get(thKey(def)); }catch(_){}
    if(url){ TH.set(def.id,url); return url; }
    await new Promise(r=>setTimeout(r,0));   // let the sheet paint and stay responsive between previews
    let made=[];
    try{ BD.previewOnly=true; made=await CR.buildTemplate(def.id,{at:{x:-200000,y:-200000}}).finally(()=>{ BD.previewOnly=false; }); made.forEach(f=>f.visible(false)); const f=made[0]; if(f){ const s=fsize(f), c=BD.renderFrame(f,260/s.w); url=c.toDataURL('image/jpeg',.82); c.width=c.height=0; } }catch(err){ console.warn(err); }
    made.forEach(f=>f.destroy()); BD.main.batchDraw(); TH.set(def.id,url); if(url&&fontsReady()) L.idb.put(thKey(def),url); return url; });
  thumbChain=p.catch(()=>{}); return p; }
/* template search: label, id, layout, size and words; Arabic is normalised (marks, alef/yaa/taa forms) so spellings match */
const TPL_SEARCH=`<div class="cr-tsearch"><input type="search" id="crTplQ" dir="auto" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search templates" aria-label="Search templates"><button type="button" class="cr-tclear" id="crTplClear" aria-label="Clear search" title="Clear" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
const normQ=t=>Studio.normText(String(t||'').replace(/[-_]+/g,' '));   // the hub search's matching, plus - and _ as spaces
/* bsr-tpl (3.55.0): Create's picker uses the same folders + tags as the Templates page (Studio.folders.tplPlace, tagSheet). A folder chip,
   the tags in Filter and the search words all narrow the list together. */
const tplPlaceOf=d=>Studio.folders.tplPlace(B,{cat:d.cat||(d.layout==='highlight'?'highlight':d.size==='post'?'post':'story'),catLabel:d.layout==='highlight'||d.cat==='highlight'?'Highlights':'',folder:d.folder,tags:d.tags,tool:'create',format:d.layout==='highlight'?'cover':d.size||'story'});
const tplPastTag=t=>{ const F=Studio.folders; if(F.pastMonthTag(t)) return true; const c=((B&&B.templateCats)||[]).find(x=>x&&x.label&&Studio.normText(x.label)===Studio.normText(t)), p=c&&(B.packList||[]).find(x=>x.templateCat&&x.templateCat.id===c.id);
  return !!(p&&[].concat(p.dates||[]).length&&!Studio.packSeason(p)); };
const tplFolderHtml=list=>{ const F=Studio.folders, n=new Map(); list.forEach(d=>{ const f=tplPlaceOf(d).folder; n.set(f,(n.get(f)||0)+1); });
  const fs=F.foldersOf(B).filter(f=>n.get(f.name)); if(fs.length<2) return '';
  return `<div class="chips sp-chips cr-folds" id="crFolds" role="group" aria-label="Folders"><button type="button" class="chip" data-fold="" aria-pressed="true">All <i>${list.length}</i></button>${fs.map(f=>`<button type="button" class="chip col" dir="auto" data-fold="${esc(f.name)}" aria-pressed="false"><span>${esc(f.name)}</span> <i>${n.get(f.name)}</i></button>`).join('')}</div>`; };
/* bc-hub: Filter (tags) and what is filtered */
const TPL_TAGS='<button type="button" class="tf-btn" id="crTags" aria-haspopup="dialog" hidden></button>', TPL_LINE='<div class="tf-line" id="crTagLine" hidden></div>';
function tplSearch(body,list){ const q=body.querySelector('#crTplQ'), clr=body.querySelector('#crTplClear'), none=body.querySelector('#crTplNone');
  const pl=new Map(list.map(d=>[d.id,tplPlaceOf(d)]));
  const hay=new Map(list.map(d=>[d.id,normQ([d.label,d.id,d.layout,d.size,pl.get(d.id).folder].concat(pl.get(d.id).tags,Object.values(d.words||{})).join(' '))]));
  let fold='', tags=[]; const fb=body.querySelector('#crFolds'), tb=body.querySelector('#crTags'), tl=body.querySelector('#crTagLine'), F=Studio.folders;
  const inF=()=>list.filter(d=>!fold||pl.get(d.id).folder===fold), tagsOf=l=>l.map(d=>pl.get(d.id).tags);
  const paintTags=()=>{ const l=tagsOf(inF()); tags=F.tagsIn(l,tags); F.tagUI(tb,tl,tags,l.some(t=>t.length)); };
  const openTags=()=>F.tagSheet({lists:tagsOf(inF()),picked:tags,isPast:tplPastTag,noun:'template',count:p=>inF().filter(d=>F.tagMatch(pl.get(d.id).tags,p)&&hit(d.id)).length,done:p=>{ tags=p; paintTags(); run(); tb.focus({preventScroll:true}); }});
  const toksOf=()=>q?normQ(q.value).split(/\s+/).filter(Boolean):[], hit=id=>toksOf().every(t=>(hay.get(id)||'').includes(t));
  const run=()=>{ const toks=toksOf(); let n=0;
    body.querySelectorAll('.cr-tw').forEach(w=>{ const b=w.querySelector('[data-tpl]'); if(!b) return; const id=b.dataset.tpl, p=pl.get(id)||{tags:[]}, h=hay.get(id)||'';
      const show=toks.every(t=>h.includes(t))&&(!fold||p.folder===fold)&&F.tagMatch(p.tags,tags); w.hidden=!show; if(show) n++; });
    if(none) none.hidden=n>0; if(clr) clr.hidden=!(q&&q.value); const rec=body.querySelector('#crRecent'); if(rec) rec.hidden=!!toks.length||!!fold||!!tags.length||!rec.querySelector('.cr-rec'); };
  if(fb) fb.addEventListener('click',e=>{ const c=e.target.closest('[data-fold]'); if(!c) return; e.stopPropagation(); fold=c.dataset.fold===fold?'':c.dataset.fold;
    fb.querySelectorAll('[data-fold]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.fold===fold))); paintTags(); run(); });
  tb.addEventListener('click',e=>{ e.stopPropagation(); openTags(); });
  tl.addEventListener('click',e=>{ e.stopPropagation(); if(e.target.closest('[data-tf-clear]')){ tags=[]; paintTags(); run(); } else if(e.target.closest('[data-tf-open]')) openTags(); });
  paintTags();
  if(q){ q.addEventListener('input',run); clr.addEventListener('click',e=>{ e.stopPropagation(); q.value=''; run(); q.focus(); }); } }
/* favourites + recently used: the same per-device lists as the hub's Templates page (ids 't:'+template id; assets/templates.js) */
const favKey=()=>'studio:tplFav:'+(B&&B.id), recKey=()=>'studio:tplRecent:'+(B&&B.id), RECENT_MAX=8;
const idList=k=>{ const v=L.store(k); return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x):[]; };
function idMark(k,id,on,max){ const l=idList(k).filter(x=>x!==id); if(on!==false) l.unshift(id); L.store(k,max?l.slice(0,max):l); }
const STAR='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6L12 17l-5.38 2.85 1.03-6L3.3 9.6l6-.9z"/></svg>';
const tplCard=(d,opt)=>{ const s=CR.templateSize(d), th=`<span class="th ${esc(d.size||'story')} loading">${s.pages>1?`<span class="n">${s.pages}</span>`:''}</span>`;
  if(opt.recent) return `<button type="button" class="cr-rec" data-rtpl="${esc(d.id)}" aria-label="${esc(d.label)}">${th}<span class="nm">${esc(d.label)}</span></button>`;
  const on=opt.favs.has('t:'+d.id);
  return `<div class="cr-tw"><button type="button" class="cr-tpl${opt.focus===d.id?' hl':''}" data-tpl="${esc(d.id)}">${th}<span class="nm">${esc(d.label)}</span></button><button type="button" class="cr-star" data-star="${esc(d.id)}" aria-pressed="${on}" aria-label="${esc('Favourite: '+d.label)}" title="${on?'Remove from favourites':'Add to favourites'}">${STAR}</button></div>`; };
async function openTemplates(opt){ opt=opt||{}; reopen=null; const start=!!opt.start, all=CR.templates();
  const favs=new Set(idList(favKey())), byId=new Map(all.map(d=>[d.id,d]));
  const list=all.filter(d=>favs.has('t:'+d.id)).concat(all.filter(d=>!favs.has('t:'+d.id)));   // favourites first
  const recent=recentRow(byId,null).filter(r=>r.d).map(r=>r.d);   // brand templates now; team ones fill in once paintTeam has them (#46)
  const body=openSheet('templates',start?'What are you making?':'Templates',
    `<span class="lbl">${start?'Start blank':'Add a blank page'}</span>${sizeRow()}
     ${recent.length?recentHtml(recent.map(d=>tplCard(d,{recent:true})).join('')):'<span id="crRecentAt" hidden></span>'}
     <span class="lbl">Templates</span><div class="cr-tfind">${list.length>=6?TPL_SEARCH:''}${TPL_TAGS}</div>${tplFolderHtml(list)}${TPL_LINE}${list.length?`<div class="cr-tpls">${list.map(d=>tplCard(d,{favs,focus:opt.focus})).join('')}</div><div class="cr-empty" id="crTplNone" hidden>No templates match</div>`:'<div class="cr-empty">This brand kit has no templates yet.</div>'}
     <span class="lbl">Team templates</span><div id="crTeamT"><div class="cr-empty">Looking…</div></div>`);
  body.addEventListener('click',async e=>{
    const sz=e.target.closest('[data-size]'), tp=e.target.closest('[data-tpl],[data-rtpl]'), tt=e.target.closest('[data-team],[data-rteam]'), si=e.target.closest('#crTeamSign'), rt=e.target.closest('#crTeamRetry'), sr=e.target.closest('[data-star],[data-tstar]');
    if(sr){ const id=sr.dataset.tstar?'team:'+sr.dataset.tstar:'t:'+sr.dataset.star, on=sr.getAttribute('aria-pressed')!=='true'; idMark(favKey(),id,on); sr.setAttribute('aria-pressed',String(on)); sr.title=on?'Remove from favourites':'Add to favourites'; return; }   // order changes the next time the sheet opens, nothing jumps now
    if(sz){ closeSheet(true); if(start||isBlank()) startBlank(sz.dataset.size); else addBlank(sz.dataset.size); }
    if(tp) chooseMode(mode=>applyTemplate(tp.dataset.tpl||tp.dataset.rtpl,mode));
    if(tt) chooseMode(mode=>applyTeam(tt.dataset.team||tt.dataset.rteam,mode));
    if(rt){ $('crTeamT').innerHTML='<div class="cr-empty">Looking…</div>'; paintTeam(byId); return; }
    if(si){ if(await L.ensureMember('Team templates are shared with the team. Sign in to see them.')) paintTeam(byId); } });
  tplSearch(body,list); if(opt.focus){ const f=body.querySelector(`[data-tpl="${CSS.escape(opt.focus)}"]`); if(f) setTimeout(()=>f.scrollIntoView({block:'center'}),60); }
  paintTeam(byId);
  for(const d of recent.concat(list.filter(d=>!recent.includes(d)))){ const url=await tplThumb(d); if(!sheet||sheet.name!=='templates') return;
    body.querySelectorAll(`[data-tpl="${CSS.escape(d.id)}"] .th,[data-rtpl="${CSS.escape(d.id)}"] .th`).forEach(th=>{ th.classList.remove('loading'); if(url&&!th.querySelector('img')) th.insertAdjacentHTML('afterbegin',`<img alt="" src="${url}">`); }); } }
/* Recently used: the newest 3 of the shared list ('t:' brand template, 'team:' team template), skipping ones that are gone.
   team=null before the team list has loaded: only brand templates then (a team id can't be checked yet) */
function recentRow(byId,team){ const out=[];
  for(const x of Studio.folders.tplRecent(24,B&&B.id)){ if(out.length>=3) break;   // bsr-tpl: the Templates page's Recent order
    if(x.startsWith('t:')){ const d=byId.get(x.slice(2)); if(d) out.push({d}); }
    else if(team&&x.startsWith('team:')){ const t=team.get(x.slice(5)); if(t) out.push({t}); } }
  return out; }
/* once the team templates are in: redraw the row in true order, keeping the thumbnails already drawn */
const recentHtml=cards=>`<div id="crRecent"><span class="lbl">Recently used</span><div class="cr-tpls cr-recent">${cards}</div></div>`;
function paintRecent(byId,team,urls){ if(!byId) return; const row=recentRow(byId,team);
  if(!row.some(r=>r.t)) return;   // no team template in the row: it stays as it is
  let box=$('crRecent'); if(!box){ const at=$('crRecentAt'); if(!at) return; at.insertAdjacentHTML('afterend',recentHtml('')); at.remove(); box=$('crRecent'); }
  box.querySelector('.cr-recent').innerHTML=row.map(r=>{ if(r.d){ const u=TH.get(r.d.id); return tplCard(r.d,{recent:true}).replace(' loading">',u?'"><img alt="" src="'+u+'">':' loading">'); }
    const t=r.t, u=urls[t.thumb_path]; return `<button type="button" class="cr-rec" data-rteam="${esc(t.id)}" aria-label="${esc(t.name)}"><span class="th">${u?`<img alt="" src="${u}">`:''}</span><span class="nm" dir="auto">${esc(t.name)}</span></button>`; }).join('');
  const q=$('crTplQ'); box.hidden=!!(q&&q.value.trim()); }
/* the team's list never leaves "Looking…" up for good (1.47.0): a slow or lost connection shows a message and Try again */
const TEAM_WAIT=12000;
const inTime=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),ms))]);
async function paintTeam(byId){ const box=$('crTeamT'); if(!box) return;
  try{ await inTime(paintTeamList(byId,box),TEAM_WAIT); }
  catch(err){ if(!$('crTeamT')) return; box.innerHTML=`<div class="cr-empty">${err&&err.message==='slow'?'Team templates are taking too long.':'Team templates could not load.'} Check the connection. <button type="button" class="link" id="crTeamRetry">Try again</button></div>`; } }
async function paintTeamList(byId,box){
  { const C=await L.cloud(); if(!(await C.session())||!(await C.isMember())){ box.innerHTML='<div class="cr-empty">Templates the team saves show here. <button type="button" class="link" id="crTeamSign">Sign in</button></div>'; return; }
    const all=(await C.designs(B.id)).filter(d=>d.tool===TOOL&&d.kind==='template'); if(!$('crTeamT')) return;
    if(!all.length){ box.innerHTML='<div class="cr-empty">No team templates yet. Make a design, then in Save choose “Save as a team template”.</div>'; return; }
    const urls=await C.fileUrls(all.map(d=>d.thumb_path)).catch(()=>({}));
    const favs=new Set(idList(favKey())), on=d=>favs.has('team:'+d.id), list=all.filter(on).concat(all.filter(d=>!on(d)));   // starred first, like the brand's templates
    paintRecent(byId,new Map(all.map(d=>[d.id,d])),urls);
    box.innerHTML=`<div class="cr-tpls">${list.map(d=>`<div class="cr-tw"><button type="button" class="cr-tpl" data-team="${esc(d.id)}"><span class="th">${urls[d.thumb_path]?`<img alt="" src="${urls[d.thumb_path]}">`:''}</span><span class="nm" dir="auto">${esc(d.name)}</span></button><button type="button" class="cr-star" data-tstar="${esc(d.id)}" aria-pressed="${on(d)}" aria-label="${esc('Favourite: '+d.name)}" title="${on(d)?'Remove from favourites':'Add to favourites'}">${STAR}</button></div>`).join('')}</div>`;
  } }
const isBlank=()=>frames().length<=1&&frames().every(f=>items(f).filter(n=>!n.hasName('frame-bg')).length===0);
function chooseMode(run){ if(isBlank()){ closeSheet(true); run('replace'); return; }
  const d=L.dialog(`<div class="dlg-body"><h3>Use this template</h3><p class="small">Add it after your pages, or start over with it.</p>
    <div class="dlg-actions col"><button type="button" class="btn" id="tmAdd">Add as new pages</button><button type="button" class="btn ghost" id="tmRep">Replace everything</button><button type="button" class="link" id="tmNo">Cancel</button></div></div>`);
  d.querySelector('#tmNo').onclick=()=>d.close(); d.querySelector('#tmAdd').onclick=()=>{ d.close(); closeSheet(true); run('add'); }; d.querySelector('#tmRep').onclick=()=>{ d.close(); closeSheet(true); run('replace'); }; }
function clearAll(){ BD.select([]); BD.main.destroyChildren(); BD.main.batchDraw(); }
async function applyTemplate(id,mode){ Studio.folders.tplUse('t:'+id,B&&B.id); BD.busy('Building the template…'); await thumbChain;
  try{ if(mode==='replace') clearAll(); const made=await CR.buildTemplate(id,{at:{x:0,y:0}}); afterBuild(made); }
  catch(err){ console.error(err); toast('Could not build that template.'); } finally{ BD.busy(null); } }
async function applyTeam(id,mode){ Studio.folders.tplUse('team:'+id,B&&B.id); BD.busy('Opening the team template…');
  try{ const C=await L.cloud(); const d=await C.getDesign(id); const doc=(d.recipe||{}).doc; if(!doc) throw new Error('empty'); if(mode==='replace') clearAll(); const made=await addDocNodes(doc); afterBuild(made); }
  catch(err){ console.error(err); toast('Could not open that template.'); } finally{ BD.busy(null); } }
async function addDocNodes(doc){ const ids=new Set(); (doc.nodes||[]).forEach(o=>BD.collectImgs(o,ids)); await Promise.all([...ids].map(BD.getImg));
  const nodes=(doc.nodes||[]).map(o=>BD.rebuild(o,true)); nodes.forEach(n=>BD.main.add(n)); BD.main.find('Image').forEach(n=>BD.applyFx(n)); await BD.fontsInDoc(); fixMissingPhotos(n=>!isVid(n)); fixMissingVideos(); return nodes.filter(isFrame); }
/* a video that did not come (weak signal) keeps its place: a tap tries again, and the design can't replace the team's copy meanwhile. Only one that is
   surely nowhere (not here, and the team answers it has none) becomes an empty video spot again. */
const lostVids=()=>BD.main.find(n=>isVid(n)&&!BD.IMGS.get(n.getAttr('imgId')));
async function fixMissingVideos(){ const l=lostVids(); if(!l.length||RENDER) return; const gone=new Set();
  try{ await BD.videos(); const C=await L.cloud(); for(const id of new Set(l.map(n=>n.getAttr('imgId')))) if(!await StudioVideo.here(id.slice(4))&&C.videoGet&&await C.checkMember()&&!await C.videoGet(id.slice(4))) gone.add(id); }catch(_){}
  if(gone.size){ fixMissingPhotos(n=>isVid(n)&&gone.has(n.getAttr('imgId'))); toast('A video is not here any more. Tap its spot to add it again.',5000); BD.emitDoc(); } else if(lostVids().length) toast('A video didn’t load. Tap it to try again.',5000); BD.main.batchDraw(); }
let retrying=false; async function retryVid(n){ if(retrying) return; retrying=true; BD.busy('Getting the video…'); try{ await BD.getImg(n.getAttr('imgId')); if(BD.IMGS.get(n.getAttr('imgId'))){ BD.main.find(isVid).forEach(k=>BD.applyFx(k)); BD.emitDoc(); } else await fixMissingVideos(); } finally{ BD.busy(null); retrying=false; BD.main.batchDraw(); } }
function fixMissingPhotos(only){ BD.main.find(n=>kind(n)==='image'&&(!only||only(n))&&!BD.IMGS.get(n.getAttr('imgId'))).forEach(n=>{ const g=CR.slotFromImage(n), p=n.getParent(), z=n.zIndex(); p.add(g); g.zIndex(z); n.destroy(); }); }
function afterBuild(made){ rulesSeen(); BD.showPage(made&&made.length?made[0]:frames()[0]); touch(); BD.changed(); BD.emitDoc(); paintPages(); }
function makePages(size){ const s=sizeOf(size), out=[]; for(let i=0;i<(s.pages||1);i++){ const f=BD.makeFrame(0,0,s.w,s.h,{label:s.pages?'Slide '+(frames().length+1):s.label,fill:'#FFFFFF'}); if(s.round) f.setAttr('round',1); out.push(f); } return out; }
function startBlank(size){ clearAll(); afterBuild(makePages(size)); }
function addBlank(size){ afterBuild(makePages(size)); }

/* ---------- drafts: kept on this phone, listed in Continue editing ---------- */
const DKEY=()=>L.draftBase(B.id,TOOL)+':'+S.id;
function touch(){ if(!st.ready||RENDER) return; st.dirty=true; st.imgSaved=false; setTimeout(guardSync,0);
  /* r6-resume: an opened saved design / template keeps a draft too: id 'd-<design id>' (always the same one, linked to the design); its own ?design= link stays */
  if(!S.id){ const n=st.design?0:L.listDrafts(B.id,TOOL).length; S.id=st.design?'d-'+st.design.id:U.uid(); if(!st.design) history.replaceState(null,'',location.pathname+'?draft='+S.id);
    if(n>=L.DRAFT_CAP&&!st.capWarned){ st.capWarned=true; toast('You have '+(n+1)+' unfinished designs on this '+L.devWord()+'. Remove old ones in Continue editing.',6000); } }
  BD.scheduleSave(); }
BD.onSaved=d=>{ if(!S.id||!st.dirty) return; const key=DKEY(); st.draftKey=key;
  if(st.design&&!designDirty()){ L.removeDraft(key); st.draftKey=null; S.id=null; st.dirty=false; return; }   // r6-resume: edited back to the saved version: nothing to keep
  const link=st.design?{id:st.design.id,name:st.design.name,kind:st.design.kind,collections:st.design.collections||[],at:st.designAt}:st.linkMeta;
  const idea=st.design?null:Studio.ideaPending(), post=st.design?null:Studio.postPending(), series=st.design||!Studio.series?null:Studio.series.pending();   // 2.48.0 / 2.56.0 / bsr-series: what it was made for
  if(L.store(key,{board:S.id,at:Date.now(),imgs:d.imgs||[],name:S.name,pages:frames().length,...(link?{link}:{}),...(idea?{idea}:{}),...(post?{post}:{}),...(series?{series}:{})})===null){ toast('This phone is out of room for drafts. Remove old ones in Continue editing.',6000); return; }
  clearTimeout(st.thumbT); st.thumbT=setTimeout(draftThumb,1200); };
async function draftThumb(){ const f=frames()[0]; if(!f||!st.draftKey) return; if(hasVid(f)) await VL().ready(f); if(!st.draftKey||!f.getStage()) return; try{ const s=fsize(f), c=BD.renderFrame(f,Math.min(1,400/s.h)); L.idb.put(st.draftKey+':thumb',c.toDataURL('image/jpeg',.72)); c.width=c.height=0; }catch(_){} }
function syncUndo(){ $('crUndo').disabled=!BD.canUndo(); $('crRedo').disabled=!BD.canRedo(); }
$('crUndo').onclick=()=>BD.undo(); $('crRedo').onclick=()=>BD.redo();
BD.on('history',syncUndo);
BD.on('changed',()=>{ syncUndo(); if(!st.ready) return; const n=S.sel[0]; if(n&&CR.relayoutAround(n)) after(); $('resumeBar').hidden=true; if(st.design) syncSaved(); touch(); });
BD.on('page',()=>{ if(st.ready&&S.id&&st.dirty) BD.scheduleSave(); });   // r6-resume: the page you are on is kept too

/* ---------- photos as files (for the team) ---------- */
/* 3.45.1 (the iPhone "Upload: No content provided" bug): a photo kept on this phone (IndexedDB 'bimg:') is no longer sent as it is:
   the save service reads its bytes first, and when they can't be read the photo is drawn again from the one on screen (redrawOf) */
async function blobOf(id){ let b=st.blobs.get(id); if(!b){ try{ b=await L.idb.get('bimg:'+id); }catch(_){} }
  if(b&&/^image\/(jpeg|png|webp)$/.test(b.type)) return b;
  return (await redrawOf(id,b&&b.type==='image/png'))||b||null; }
async function redrawOf(id,png){ const im=BD.IMGS.get(id); if(!im||!im.el) return null;
  const c=document.createElement('canvas'); c.width=im.w; c.height=im.h; c.getContext('2d').drawImage(im.el,0,0); const out=await L.canvasBlob(c,png?'image/png':'image/jpeg',.95); c.width=c.height=0; return out; }
const usedImgs=doc=>[...BD.collectImgs({k:doc.nodes||[]},new Set())].filter(id=>!/^(brand|vid):/.test(id)), usedVids=doc=>VL()?VL().used(doc):[];
function templateDoc(doc){ const swap=o=>{ (o.k||[]).forEach((k,i)=>{ if(k.c==='Image'&&k.a&&k.a.kind==='image'&&!String(k.a.imgId||'').startsWith('brand:')){ const n=BD.rebuild(k), g=CR.slotFromImage(n); o.k[i]=BD.toObj(g); n.destroy(); g.destroy(); } else swap(k); }); };
  doc=JSON.parse(JSON.stringify(doc)); swap({k:doc.nodes}); return doc; }
/* saved-versions (mega): the cover waits for every photo to decode and every font to load (it used to be drawn black over a photo that was still decoding) */
async function thumbReady(){ if(BD.settle) await BD.settle(); }   // 3.45.1: one wait for the cover and the full-size picture (create-core settle)
async function thumbBlob(tw){ await thumbReady(); const f=frames()[0]; const s=fsize(f), c=BD.renderFrame(f,(tw||360)/s.w); return L.canvasBlob(c,'image/jpeg',.85).finally(()=>{ c.width=c.height=0; }); }
function defaultName(){ const n=($('crName').value||'').trim(); if(n) return n; const d=new Date(); return TITLE+' – '+d.getDate()+' '+d.toLocaleString('en',{month:'short'}); }

/* ---------- saving to the team (designs and templates) ---------- */
/* one team save at a time: a second tap during a slow upload used to start a second NEW design (st.design was not set yet) */
let teamQ=Promise.resolve(), altMode=null, crRetry=null, crQueued=null;   // crRetry / crQueued: 2.65.0 save round
document.addEventListener('studio:outbox',e=>{ if(!crQueued||!B||!e.detail||e.detail.brand!==B.id||L.outboxList(B.id).some(x=>x.id===crQueued)) return; crQueued=null;
  const el=$('crSt'); if(el&&el.classList.contains('wait')) line('Saved to the team',true); });
const whoNow=()=>{ try{ return window.StudioWho&&StudioWho.author?StudioWho.author():undefined; }catch(_){ return undefined; } };
const isTplOpen=()=>!!st.design&&st.design.kind==='template', wantsNew=()=>!st.design||(altMode?altMode==='new':isTplOpen());
function teamSave(o){ const run=teamQ.then(()=>teamSave1(o)); teamQ=run.catch(()=>{}); return run; }
/* 2.4.0: the board's shape from its first frame (post 1080×1350, story, square), stored with the design so lists tell posts from stories */
function docFormat(doc){ try{ const f=(doc.nodes||[]).map(n=>n&&n.a).find(a=>a&&a.kind==='frame'); return f?Studio.fmtFromSize(+f.fw||+f.clipWidth,+f.fh||+f.clipHeight):null; }catch(_){ return null; } }
async function teamSave1(o){ o=o||{};
  /* r3-save → bsr-saved: the team needs a folder (an opened design keeps its own) */
  /* bsr-saved (3.50.0): one folder (always picked in the sheet) + optional tags */
  const folder=o.folder||(st.design&&(!o.asNew||o.keepCols)?st.design.folder:null);
  if(!folder) throw new Error('Pick a folder first.');
  const C=await L.cloud();
  /* 2.65.0 (save round): no signal on a device signed in to the team: go on, the save waits in the outbox */
  let mem; try{ mem=await L.ensureMember('Saved designs are shared with your team.'); }catch(e){ if(e&&e.offline&&C.signedInHere&&C.signedInHere()) mem=true; else throw e; }
  if(!mem) throw new Error('Not saved to the team: sign in first.');
  if(lostVids().length) throw Object.assign(new Error('A video hasn’t loaded yet. Tap it to try again, then save.'),{plain:true});
  let doc=JSON.parse(BD.docJson()); const sent=curJson(), imgs0=usedImgs(doc), vids0=usedVids(doc);   // sent: what goes to the team; a video takes a while, so the page may move on meanwhile
  /* an opened design whose photos were all removed is still that design: update it, not a new template */
  /* 2.5.0: a design without photos is still a design (it used to become a template, so every re-save made a new design).
     A template only from "Save as a team template", "Update the template", or "Keep the photos" switched off. */
  const tpl=o.kind==='template'||(o.keep===false&&imgs0.length+vids0.length>0);
  const kindOut=tpl?'template':'design';
  let asNew=!!o.asNew||!st.design||(st.design.kind!==kindOut);
  if(tpl) doc=templateDoc(doc);
  const imgs=tpl?[]:imgs0; let name=(o.name||'').trim()||(st.design&&!asNew?st.design.name:defaultName()), target=asNew?null:st.design.id;
  /* 2.5.3 (owner: "there's still a duplication issue"): a NEW design never silently gets the name of one already in Saved */
  if(asNew&&!tpl&&L.sameNameCheck){ const r=await L.sameNameCheck(C,B.id,TOOL,name,st.design&&st.design.id||crRetry,!!(o.asNew&&st.design),!st.design&&!($('crName').value||'').trim());
    if(r.mode==='cancel') throw new Error('Not saved.'); if(r.mode==='update'){ asNew=false; target=r.id; } else if(r.name) name=r.name; }
  const sameRow=!asNew&&!!st.design&&target===st.design.id;
  const photos=await Promise.all(imgs.map(async id=>{ const p=st.paths.get(id); if(p&&sameRow) return {path:p}; const b=await blobOf(id), png=!!b&&b.type==='image/png';
    return b?{blob:b,remake:()=>redrawOf(id,png)}:BD.IMGS.get(id)?{remake:()=>redrawOf(id)}:null; }));   // remake: 3.45.1
  /* the videos first (each once, full quality), then the small clip that plays in Saved; the design's row goes last */
  let play=o.play||null; if(!tpl&&vids0.length&&!play){ if(!C.videoSave) throw new Error('Videos can’t go to the team yet. Save it to your phone for now.'); const say=(t,p)=>{ if(o.onProgress) o.onProgress({text:t+(p>0&&p<1?' '+Math.round(p*100)+'%':'')+'…'}); }, V=window.StudioVideo;
    say('Sending your video'); await V.toTeam(vids0,{C,brand:B.id,author:whoNow(),onProgress:x=>say(x.step==='ready'?'Getting your video ready':x.n>1?'Sending video '+x.i+' of '+x.n:'Sending your video',x.pct)});
    const f=vidPages(frames())[0]; if(f) try{ play=o.play=await VL().playClip(f,{onProgress:p=>say('Making the preview',p)}); }catch(e){ console.warn('video preview',e); } }
  const F=Studio.folders, tags=F.cleanTags(o.tags||(st.design?st.design.tags:[])), sc=F.saveCols(B,folder,tags,st.design&&!asNew?st.design.legacy:[]), cols=sc.collections;
  /* 2.65.0: a new design keeps the id of a try that did not finish (never a copy); a save with no signal waits in the outbox */
  if(!target&&!crRetry) crRetry=L.newDesignId?L.newDesignId():null;
  /* 3.45.1: baseSig = the design's content when it was opened here: the save stops if someone else saved it since (asked below) */
  const sid=o.series!==undefined?o.series:SER&&(asNew||Studio.series.pending())?SER.id:undefined;   // bc-work: null takes it out, undefined leaves it
  const args={series_id:sid,id:target,newId:target?undefined:crRetry||undefined,brand:B.id,tool:TOOL,name,kind:kindOut,recipe:Studio.campaignStamp(TOOL,{v:1,kind:'board',doc,imgs,...(!tpl&&vids0.length&&sameRow&&st.prevPlay?{video:st.prevPlay}:{})}),photos,...(play?{play}:{}),thumb:await thumbBlob(),thumbRemake:()=>thumbBlob(240),collections:cols,tags,tagCols:sc.tagCols,author:whoNow(),format:docFormat(doc),baseSig:sameRow&&st.designSig||undefined,force:!!o.force,onProgress:o.onProgress};
  let id; try{ id=await L.teamSend(C,args); }   // 2.66.0: write-ahead (a save cut off by leaving is finished next time)
  catch(err){ if(err&&err.queued){ crQueued=args.id||args.newId; st.designSig=null; }
    if(err&&err.code==='conflict'&&L.conflictAsk){ const pick=await L.conflictAsk({name:st.design&&st.design.name||name,who:err.who,at:err.at});
      if(pick==='force') return teamSave1({...o,force:true}); if(pick==='copy') return teamSave1({...o,force:false,asNew:true,name:name+' (copy)'}); throw new Error('Not saved.'); }
    throw err; }
  crRetry=null;
  if(o.series===null){ SER=null; try{ sessionStorage.removeItem('studio:ser:'+location.pathname); }catch(_){} } serPick=undefined;
  if(tpl&&o.kind==='template'&&!st.design) return {id,name,kind:kindOut,folder,tags};   // a template saved from a draft: keep working on the draft
  /* the saved design read back; a read that fails does not make the save fail (it IS saved) */
  let fresh; try{ fresh=await C.getDesign(id); }catch(_){ fresh={recipe:{photoPaths:[]},updated_at:null,sig:null}; }
  (fresh.recipe.photoPaths||[]).forEach((p,i)=>{ if(p&&imgs[i]) st.paths.set(imgs[i],p); });
  for(const im of imgs){ if(!st.blobs.has(im)){ const b=await blobOf(im); if(b) st.blobs.set(im,b); } }
  { const dk=st.draftKey||(S.id?DKEY():null); if(dk) L.removeDraft(dk); st.draftKey=null; } S.id=null; st.dirty=false;   // the draft is gone even if it was never written yet (no copy left in Continue editing)
  st.design={id,name,kind:kindOut,series_id:sid!==undefined?sid:fresh.series_id||(st.design&&st.design.series_id)||null,collections:cols,folder,tags,legacy:fresh.collectionList?fresh.collectionList.filter(c=>!F.folderFor(B,c.name)):[]}; st.designAt=fresh.updated_at||null; st.designSig=fresh.sig||null; altMode=null; st.prevPlay=(fresh.recipe||{}).video||null; st.base=sent; history.replaceState(null,'',location.pathname+'?design='+id); syncSaved();
  if(curJson()!==sent){ touch(); BD.changed(); }   // changed while it was being sent: those changes stay here as unsaved, with their draft
  if(kindOut!=='template') Studio.ideaBack(id,C,toast);   // 2.43.0: made from an idea
  /* bsr-series: a new episode starts with the series' caption style ({topic} = the name after “·”) */
  if(SER&&asNew&&kindOut!=='template'&&C.setCaption&&!fresh.caption){ const cp=Studio.series.caption(SER,name); if(cp) try{ await C.setCaption(id,cp.caption||null,cp.tags.length?cp.tags:null); }catch(_){} }
  return {id,name,kind:kindOut,folder,tags}; }
const curJson=()=>{ const d=JSON.parse(BD.docJson()); delete d.name; return JSON.stringify(d); };
function markSaved(){ st.base=curJson(); }
const designDirty=()=>!!st.design&&st.base!=null&&curJson()!==st.base;
/* 2.5.0 (owner): the phone's Back on a changed saved design asks "Update or discard?" (our prompt) instead of the browser's "Leave site?".
   While the design has unsaved changes it holds one back-stack entry (Studio.nav); Back opens the prompt and stays on the page. */
let leaveGuard=false;
/* 2.5.2: a NEW design with edits not saved as a picture asks too (Save / Leave, kept in Continue editing / Discard) */
const draftUnsaved=()=>!st.design&&!RENDER&&!!S.id&&st.dirty&&!st.imgSaved;
const needAsk=()=>!RENDER&&(designDirty()||draftUnsaved()||vidBusy());
function guardSync(){ const d=needAsk(); if(d===leaveGuard||!Studio.nav) return; leaveGuard=d;
  if(d) Studio.nav.push('cr-leave',()=>{ leaveGuard=false; if(!needAsk()) return; const dl=leavePrompt(document.querySelector('.cr-back').href); if(dl) dl.addEventListener('close',()=>setTimeout(guardSync,400)); });
  else Studio.nav.drop('cr-leave'); }
function leaveDraftPrompt(href){ const d=L.dialog(`<div class="dlg-body"><h3>Leave this design?</h3><p class="small">It is not saved yet. If you leave, it stays in <b>Continue editing</b> on this ${L.devWord()}, so you can finish it later.</p>
    <div class="dlg-actions col"><button type="button" class="btn" id="lvSave">Save it now</button><button type="button" class="btn ghost" id="lvLeave">Leave, keep the draft</button><button type="button" class="link danger" id="lvDrop">Discard it</button><button type="button" class="link" id="lvKeep">Keep editing</button></div></div>`);
  d.querySelector('#lvKeep').onclick=()=>d.close();
  d.querySelector('#lvSave').onclick=()=>{ d.close(); setTimeout(openSave,260); };
  d.querySelector('#lvLeave').onclick=async()=>{ st.leaving=true; try{ if(S.id) await BD.saveNow(); }catch(_){} L.leaveTo(href); };
  d.querySelector('#lvDrop').onclick=()=>{ st.leaving=true; const k=st.draftKey||(S.id?DKEY():null); S.id=null; if(k) L.removeDraft(k); L.leaveTo(href); };
  return d; }
function syncSaved(){ guardSync(); $('crSaved').textContent=st.design?(designDirty()?'Not saved to the team':(st.design.kind==='template'?'Team template':'Saved to the team')):''; }
function leavePrompt(href){ if(vidBusy()){ StudioVideoJobs.ask().then(ok=>{ if(!ok){ guardSync(); return; } if(designDirty()||draftUnsaved()) leavePrompt(href); else { st.leaving=true; L.leaveTo(href); } }); return null; }
  if(!st.design) return leaveDraftPrompt(href); const d=L.dialog(`<div class="dlg-body"><h3 dir="auto">Save your changes to “${esc(st.design.name)}”?</h3><p class="small">You changed this saved design. Update it for the team, or leave it as it was.</p>
    <div class="status" id="lvSt" role="status"></div>
    <div class="dlg-actions col"><button type="button" class="btn" id="lvUpd">Update “${esc(st.design.name)}”</button><button type="button" class="btn ghost" id="lvDis">Discard changes</button><button type="button" class="link" id="lvLeave">Leave, keep my changes here</button><button type="button" class="link" id="lvKeep">Keep editing</button></div></div>`);
  d.querySelector('#lvKeep').onclick=()=>d.close();
  d.querySelector('#lvLeave').onclick=async()=>{ st.leaving=true; try{ if(S.id) await BD.saveNow(); }catch(_){} L.leaveTo(href); };   // r6-resume
  d.querySelector('#lvDis').onclick=()=>{ st.leaving=true; const k=st.draftKey||(S.id?DKEY():null); S.id=null; if(k) L.removeDraft(k); L.leaveTo(href); };   // r6-resume: Discard drops the draft too
  d.querySelector('#lvUpd').onclick=async()=>{ d.querySelectorAll('button').forEach(b=>b.disabled=true); d.querySelector('#lvSt').textContent='Updating…';
    try{ await teamSave({name:st.design.name,kind:st.design.kind,keepCols:true}); st.leaving=true; L.leaveTo(href); }
    catch(err){ if(err&&err.queued){ st.leaving=true; toast(err.message,4000); setTimeout(()=>L.leaveTo(href),900); return; }   // 3.45.1: kept on this phone, it goes by itself: leaving is safe
      d.querySelector('#lvSt').textContent=L.saveText?L.saveText(err):err.message; d.querySelectorAll('button').forEach(b=>b.disabled=false); } };  return d; }
document.querySelector('.cr-back').addEventListener('click',e=>{ if(needAsk()){ e.preventDefault(); leavePrompt(e.currentTarget.href); } else if(S.id) BD.saveNow(); });
addEventListener('beforeunload',e=>{ if(!st.leaving&&designDirty()){ e.preventDefault(); e.returnValue=''; } });
addEventListener('pagehide',()=>{ if(S.id) BD.saveNow(); });
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'&&S.id&&st.dirty) BD.saveNow(); });   // r6-resume: iOS often skips pagehide
/* r6-resume: this saved design (or template) has a draft on this device: its edits are put back at once, with one slim offer to go back to the saved version */
function draftOf(id){ return L.listDrafts(B.id,TOOL).find(x=>x.d.link&&x.d.link.id===id&&x.d.board); }
async function resumeDesign(id){ const x=draftOf(id); if(!x||!(await BD.openStored(x.d.board))) return; fixMissingVideos();
  st.dirty=true; st.draftKey=x.key; const newer=!!(st.designAt&&x.d.link.at&&String(st.designAt)!==String(x.d.link.at));
  $('resumeTxt').textContent=newer?'Your unsaved changes are back (the saved version was updated since)':'Your unsaved changes are back'; $('resumeBar').hidden=false; }
async function resumeUnlinked(id){ const x=draftOf(id); if(!x||!(await BD.openStored(x.d.board))) return; fixMissingVideos();   // the saved design did not open (offline, deleted): the edits are still here
  st.dirty=true; st.draftKey=x.key; st.linkMeta=x.d.link; toast('Your unsaved changes are back. The saved design could not be opened.',5000); }
$('resumeX').onclick=()=>{ $('resumeBar').hidden=true; };
$('resumeSaved').onclick=async()=>{ if(!st.design) return; st.leaving=true; try{ if(S.id) await BD.saveNow(); }catch(_){} location.replace(location.pathname+'?design='+encodeURIComponent(st.design.id)+'&saved=1'); };   // the draft stays in Continue editing until the person removes it
async function openDesign(id,ready){
  if(!(await L.ensureMember('This design is saved with the team. Sign in to open it.'))) return false;
  BD.busy('Opening the saved design…');
  try{ const C=await L.cloud(); const d=await C.getDesign(id); if(d.tool!==TOOL){ location.replace(L.toolPage(d.tool)+'?design='+id+(ready?'&go=1':'')); return 'away'; }
    const r=(await Studio.campaignRecipe(d))||{}, imgs=r.imgs||[], paths=r.photoPaths||[];   // campaigns (mega w2)
    if(JSON.stringify(r.doc||'').includes('"vid:')){ BD.busy('Getting the video…'); try{ await BD.videos(); if(C.videoGet) StudioVideo.useCloud(C); }catch(_){} }
    if(d.kind!=='template') await Promise.all(imgs.map(async(img,i)=>{ const p=paths[i]; if(!p) return; try{ const blob=await C.download(p); const el=await L.loadFile(blob); BD.IMGS.set(img,{el,w:el.width,h:el.height}); st.blobs.set(img,blob); st.paths.set(img,p); }catch(_){} }));
    clearAll(); await addDocNodes(r.doc||{nodes:[]}); S.id=null; S.name=d.name; S.imgs=new Set(imgs);
    BD.showPage(frames()[0]); BD.resetHistory();
    st.design={id:d.id,name:d.name,kind:d.kind,collections:d.collectionNames||[],series_id:d.series_id||null,...Studio.folders.designPlace(B,d)}; serLoad();   /* bsr-series */ st.designAt=d.updated_at||null; st.designSig=d.sig||null; st.prevPlay=r.video||null; markSaved();
    if(d.kind!=='template'&&!RENDER) setTimeout(()=>L.healCover&&L.healCover(C,d,thumbBlob),600);   // a blank cover is redrawn quietly (saved-versions, mega)
    if(ready&&d.kind!=='template'){ C.touchUsed&&C.touchUsed(id); st.openSaveAfter=true; }
    return true; }
  catch(err){ console.error(err); toast('Could not open that saved design.'); return false; }
  finally{ BD.busy(null); } }

/* ---------- Save sheet: to the phone (2× lossless PNG) and/or to the team ---------- */
/* rules (mega 2.3): the brand check in the Save sheet. A soft check: it runs after the sheet is open, never gates Save, and a clean
   design adds nothing (the host stays hidden). Engine + rule data: assets/rules.js and the brand kit's `rules` block. Adapter: Konva nodes -> items. */
const rulesBase=new Set(), RK=['text','rect','image','asset','sticker','ellipse','poly','star','ring','path','icon'];
function rulesSeen(){ frames().forEach(f=>f.find(n=>kind(n)==='text').forEach(n=>{ if(n.text()) rulesBase.add(n.text()); })); }   // words already on the page when it was opened or built from a template are not "new"
let rulesBookP=null, rulesLoad=null;
const rulesBook=()=>rulesBookP||(rulesBookP=Promise.race([(async()=>{ const C=await L.cloud(); if(!(await C.session())||!(await C.isMember())) return []; return ((await C.phrases(B.id))||[]).filter(x=>x.status==='approved').map(x=>x.line); })(),new Promise(r=>setTimeout(()=>r([]),1500))]).catch(()=>[]));
function rulesDesigns(approved){ if(!B||!B.rules) return []; const many=frames().length>1;
  return frames().map((f,pi)=>{ const s=fsize(f), fx=f.x(), fy=f.y(), grounds=[], bg=U.frameBg(f), ch=()=>BD.changed();
    if(bg&&typeof bg.fill()==='string') grounds.push(bg.fill());
    const items=f.find(n=>RK.includes(kind(n))&&n.isVisible()).map(n=>{ const r=U.wrect(n), k=kind(n), o={id:n.id(),x:r.x-fx,y:r.y-fy,w:r.width,h:r.height};
      if(k==='text'){ const sc=Math.abs(n.getAbsoluteScale().x)/(n.getStage()?n.getStage().scaleX():1), c=n.fill();
        return {...o,kind:'text',text:n.text(),size:n.fontSize()*sc,color:typeof c==='string'?c:null,api:{ move:dy=>{ const p=n.absolutePosition(), k=n.getStage().scaleX(); n.absolutePosition({x:p.x,y:p.y+dy*k}); ch(); }, scale:q=>{ n.fontSize(Math.round(n.fontSize()*q)); BD.prepText(n); ch(); }, setText:t=>{ n.text(t); BD.prepText(n); ch(); } }}; }
      if(k==='image') return {...o,kind:'photo'};
      if(k==='asset') return {...o,kind:'asset',assetId:String(n.getAttr('imgId')||'').replace(/^brand:/,'')};
      const fl=n.fill&&n.fill(); if(typeof fl==='string'&&n.opacity()>=.9){ if(r.width>=s.w*.85&&r.height>=s.h*.85) grounds.push(fl); return {...o,kind:'shape',fill:fl}; }
      return {...o,kind:'other'}; });
    return {format:s.h>=1900?'story':s.h>=1300?'post':'square',w:s.w,h:s.h,rules:B.rules,brand:B,approved:[...approved,...rulesBase],grounds,items,page:many?pi+1:0}; }); }
function rulesRun(){ const host=$('rulesHost'); if(!host) return;
  if(!window.StudioRules){ rulesLoad=rulesLoad||Studio.lazy('rules').catch(()=>{}); rulesLoad.then(()=>{ if(window.StudioRules&&$('rulesHost')===host) rulesRun(); }); return; }
  StudioRules.mount(host,{collect:async()=>rulesDesigns(await rulesBook()),scope:()=>st.design?st.design.id:'draft:'+(S.id||'new')}).run(); }

function fname(n,total,at){ const d=at||new Date(), z=x=>String(x).padStart(2,'0'); return (B.id+'-create').replace(/[^a-z0-9-]+/gi,'-')+'-'+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds())+(total>1?'-'+n:'')+'.png'; }
const saveWord=l=>{ const n=l.length, v=vidPages(l).length; return !v?(frames().length>1?'Save '+n+' pages':'Save image'):v<n?'Save':n>1?'Save '+n+' videos':'Save video'; };
function openSave(){ reopen=null; const fs=frames(); if(!fs.length){ toast('Add a page first.'); return; }
  const many=fs.length>1; altMode=null;
  const body=openSheet('save','Save',`<div class="cr-save" style="display:flex;flex-direction:column;gap:14px">
    ${many?`<div><span class="lbl">Pages</span><div class="cr-pagepick" id="crPP">${fs.map((f,i)=>`<label><input type="checkbox" data-f="${f.id()}" checked><img alt="" data-pth="${f.id()}">${i+1}</label>`).join('')}</div></div>`:''}
    <!-- r3-save --><div class="save-where"><span class="lbl" id="crWhereLbl">Save to</span>
      <div class="sw-seg" id="crWhere" role="radiogroup" aria-labelledby="crWhereLbl">
        <button type="button" class="sw-opt" role="radio" data-where="me" aria-checked="true"><span class="sw-ic">${I.device}</span><span class="sw-txt"><b>${matchMedia('(pointer:coarse)').matches?'My phone':'This device'}</b><small>${matchMedia('(pointer:coarse)').matches?'In your Photos':'In your downloads'}</small></span></button>
        <button type="button" class="sw-opt" role="radio" data-where="team" aria-checked="false"><span class="sw-ic">${I.users}</span><span class="sw-txt"><b>Phone + Team</b><small>Also in Saved</small></span></button>
      </div><input type="checkbox" id="crTeamOn" hidden></div>
    <div id="crTeamBox" class="team-box" hidden style="display:flex;flex-direction:column;gap:10px">
      <div class="tb-field"><label class="lbl" for="crTName">Name</label><input type="text" id="crTName" dir="auto" maxlength="80"></div>
      <div class="fp-host" id="crPlace"></div><!-- bsr-saved: one folder + optional tags -->
      <label class="check"><input type="checkbox" id="crKeep" checked> Keep the photos (off = a template)</label>
      ${st.design?'<label class="check"><input type="checkbox" id="crAsNew"> Save as a copy instead of updating</label>':''}
      <button type="button" class="mini" id="crTeamOnly">Only save to the team</button>
    </div>
    <div id="rulesHost" hidden></div><!-- rules (mega): the brand check lines; hidden = no height -->
    <button type="button" class="btn" id="crGo">${saveWord(fs)}</button>
    <p class="small" id="crQ">Full quality: ${fs.map(f=>fsize(f)).map(s=>s.w*2+'×'+s.h*2).filter((v,i,a)=>a.indexOf(v)===i).join(', ')} PNG, lossless.</p>
    <div class="cr-status" id="crSt" role="status" aria-live="polite"></div>
    <div class="cr-result" id="crRes" hidden></div>
    <div class="cr-team">
      ${st.design?'<button type="button" class="link" id="crAlt"></button>':''}
      <button type="button" class="link" id="crAsTpl">Save as a team template (no photos)</button>
      <button type="button" class="link" id="crPlan" hidden>Add to calendar</button>
      <a class="link" id="crSeeSaved" href="../index.html#saved" hidden>See it in Saved</a>
    </div></div>`);
  /* 2.5.0: the page pictures are drawn after the sheet has slid up, one per frame (drawing 7 at once blocked the slide-in) */
  if(many){ let k=0; const next=()=>{ if(k>=fs.length||!sheet||sheet.name!=='save') return; const f=fs[k++]; try{ const s=fsize(f), c=BD.renderFrame(f,112/s.w), im=body.querySelector(`[data-pth="${f.id()}"]`); if(im) im.src=c.toDataURL('image/jpeg',.7); c.width=c.height=0; }catch(_){} requestAnimationFrame(next); }; setTimeout(next,280); }
  const dj=JSON.parse(BD.docJson()), hasV=usedVids(dj).length>0, hasPhotos=hasV||usedImgs(dj).length>0; if(hasV) $('crKeep').nextSibling.textContent=usedImgs(dj).length?' Keep the photos and videos (off = a template)':' Keep the video (off = a template)'; $('crKeep').checked=hasPhotos; $('crKeep').disabled=!hasPhotos; if(st.design&&!isTplOpen()) $('crTeamOn').checked=true;   // r3-save: a new design starts on My phone; an opened saved design starts on Phone + Team (Update)
  if(hasV) $('crAsTpl').textContent='Save as a team template (no photos or videos)';
  $('crTName').value=st.design?st.design.name:defaultName();
  /* bsr-saved (3.50.0): the shared folder + tags picker; an opened design starts with its own, a new one by its shape (story / post) */
  const FO=Studio.folders, fmtNow=()=>docFormat(JSON.parse(BD.docJson()))||'story';
  const fp=FO.picker({B,ids:{cols:'crCols',hint:'crHint',tags:'crTags',tagIn:'crTagIn'},tool:TOOL,onChange:()=>{ if($('crGo')) syncT(); },
    onSeries:async id=>{ serPick=id; if(!id){ SER=null; return; } const s=await Studio.series.get(id); if(s&&serPick===id) SER=s; }});
  const placeReset=()=>{ const p=FO.placeStart(B,{design:st.design,asNew:wantsNew(),tool:TOOL,format:fmtNow()});
    if(SER&&wantsNew()){ if(SER.folder&&FO.foldersOf(B).some(f=>f.name===SER.folder)) p.folder=SER.folder; p.tags=FO.cleanTags([...p.tags,SER.name]); }   // bsr-series
    fp.set(p.folder,p.tags,st.design?st.design.tags:[]); fp.setSeries(serPick!==undefined?serPick:SER?SER.id:Studio.series.pending()||(st.design&&st.design.series_id)||null,serPick!==undefined); }; st.placeReset=placeReset;
  $('crPlace').innerHTML=fp.html(); st.fp=fp;
  const checked=()=>many?[...body.querySelectorAll('#crPP input:checked')].map(i=>BD.main.findOne('#'+i.dataset.f)).filter(Boolean):fs;
  const pngQ=$('crQ').textContent;
  const short=n=>{ n=String(n||''); return n.length>22?n.slice(0,21)+'…':n; };
  const needCol=()=>$('crTeamOn').checked&&!fp.folder();
  let syncing=false;
  const syncT=()=>{ if(syncing) return; syncing=true; try{ syncT1(); } finally{ syncing=false; } };
  const syncT1=()=>{ const on=$('crTeamOn').checked, d=st.design, nw=wantsNew(), upd=!!d&&!nw, f=fp.folder(); $('crTeamBox').hidden=!on;
    document.querySelectorAll('#crWhere [data-where]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.where===(on?'team':'me'))));
    if($('crAsNew')) $('crAsNew').checked=nw;
    if($('crAlt')) $('crAlt').textContent=nw?(isTplOpen()?'Update the template':'Update “'+short(d.name)+'”'):'Save as a copy';
    const l=checked(), nv=vidPages(l).length, np=l.length-nv; if(vidPages(fs).length) $('crQ').textContent=nv?(np||nv>1?nv+(nv>1?' videos':' video')+(np?' + '+np+(np>1?' pictures':' picture'):'')+' · ':'')+'Full quality · '+mmss(Math.max(...vidPages(l).map(f=>VL().pageLength(f)))):pngQ;
    $('crGo').textContent=!on?saveWord(l):!f?'Pick a folder':upd?'Update “'+short(d.name)+'”':'Save to “'+short(f)+'”';
    $('crGo').setAttribute('aria-disabled',String(needCol())); $('crGo').classList.toggle('is-need',needCol()); };
  const nudge=()=>{ syncT(); const c=$('crCols'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); setTimeout(()=>c.classList.remove('nudge'),1200); try{ navigator.vibrate&&navigator.vibrate(30); }catch(_){}
    try{ $('crHint').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }catch(_){} };
  /* choosing the team while signed out runs the sign-in; cancel = back to My phone */
  const setWhere=async w=>{ const sw=$('crTeamOn'); if(w!=='team'){ sw.checked=false; syncT(); return false; }
    sw.checked=false; if(!(await L.ensureMember('Saved designs are shared with your team.'))){ syncT(); return false; }
    sw.checked=true; syncT(); return true; };
  $('crWhere').addEventListener('click',e=>{ const b=e.target.closest('[data-where]'); if(b&&b.dataset.where!==($('crTeamOn').checked?'team':'me')) setWhere(b.dataset.where); });
  $('crTeamOn').onchange=syncT; if($('crAsNew')) $('crAsNew').onchange=()=>{ altMode=$('crAsNew').checked?'new':'upd'; syncT(); }; body.querySelectorAll('#crPP input').forEach(i=>i.onchange=syncT);
  /* "Update the template" (an opened team template) saves over the template itself; everything else follows the New / Update choice */
  const opts=()=>{ const o={name:$('crTName').value,keep:$('crKeep').disabled?undefined:$('crKeep').checked,asNew:!!st.design&&wantsNew(),folder:fp.folder(),tags:fp.tags(),series:fp.series(!st.design||wantsNew())};
    if(isTplOpen()&&!wantsNew()){ o.kind='template'; o.asNew=false; } return o; };
  const seen=()=>{ const el=$('crSeeSaved'); if(el) el.hidden=!st.design; planShow(); };
  /* 2.4.0: Add to calendar once something is saved (the team design is linked; its frame decides Post / Story) */
  const planShow=()=>{ const p=$('crPlan'); if(p) p.hidden=false; };
  $('crPlan').onclick=async()=>{ const p=$('crPlan'); p.disabled=true; try{ const fmt0=docFormat(JSON.parse(BD.docJson()))||'story', v1=frames().find(f=>f.find(n=>n.getAttr('vid')).length), z=v1&&fsize(v1), fmt=z&&Studio.planFormat?Studio.planFormat({tool:TOOL,format:fmt0,video:{w:z.w,h:z.h}}):fmt0, d=st.design, im=body.querySelector('#crRes img');
      const it=await Studio.planDesign(d?{id:d.id,name:d.name,tool:TOOL,format:fmt,thumb:im&&im.src||null,caption:d.caption||'',hashtags:d.hashtags||[]}:{title:$('crTName').value||defaultName(),format:fmt});
      if(it) p.textContent='On the calendar ✓'; }finally{ p.disabled=false; } };
  $('crGo').onclick=async()=>{ const list=checked(); if(needCol()){ nudge(); return; } if(!list.length){ line('Pick at least one page.'); return; } const team=!!($('crTeamOn')&&$('crTeamOn').checked); let h=null;
    if(vidPages(list).length){ if(team){ await runTeam(opts()); seen(); } if(await saveVideos(list,team)&&!team) closeSheet(); return; }   // the video is made while you carry on; the pill counts and hands it over
    await saveImages(list,team?{beforeShare:()=>{ h=startTeam(opts()); }}:null); planShow(); if(team){ await runTeam(opts(),h); seen(); } };
  if($('crAlt')) $('crAlt').onclick=async()=>{ altMode=wantsNew()?'upd':'new'; placeReset(); if(!(await setWhere('team'))) return; syncT(); $('crGo').click(); };
  /* 3.45.1 (double tap): a tap while a team save of this page runs (st.team) does nothing; a picture still finishing does not block it */
  $('crTeamOnly').onclick=()=>{ if(st.team) return; if(needCol()){ nudge(); return; } runTeam(opts()).then(seen); };
  $('crAsTpl').onclick=async()=>{ if(st.team||st.tplAsk) return; st.tplAsk=true; try{ if(!(await setWhere('team'))) return; if(needCol()){ nudge(); return; } } finally{ st.tplAsk=false; } await runTeam(Object.assign(opts(),{kind:'template',asNew:!(st.design&&st.design.kind==='template'),name:$('crTName').value})); seen(); };
  fp.mount($('crPlace')); placeReset(); if(st.vidMade) planShow();   // the sheet closes while a video is made: the calendar link is here the next time
  syncT(); rulesRun(); }
const CLOCK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
/* again (3.45.1): a Try again button after the words of a save that did not work */
function line(t,ok,spin,again){ const el=$('crSt'); if(!el) return; el.classList.toggle('ok',ok===true); el.classList.toggle('wait',ok==='wait'); el.innerHTML=t?(ok==='wait'?CLOCK:spin?'<span class="spin" aria-hidden="true"></span>':'')+'<span>'+esc(t)+'</span>'+(again?'<button type="button" class="btn ghost team-retry" id="crRetryBtn">Try again</button>':''):'';
  if(again){ const b=el.querySelector('#crRetryBtn'); if(b) b.onclick=()=>{ if(st.saving) return; again(); }; } }
/* 2.65.0: a team save can start early (side by side with the share sheet) and be shown later: startTeam() keeps its last progress */
function startTeam(o){ const h={last:null,show:null}; st.team=(st.team||0)+1; h.p=teamSave({...o,onProgress:x=>{ h.last=x; if(h.show) h.show(x); }}); h.p.catch(()=>{}).then(()=>{ st.team--; }); return h; }
async function runTeam(o,h){ st.saving=true; h=h||startTeam(o); const word=x=>x&&x.text?x.text:L.saveWord?L.saveWord(x):'Saving to the team…';
  h.show=x=>line(word(x),false,true); line(h.last?word(h.last):o.kind==='template'?'Saving the team template…':'Saving to the team…',false,true);
  try{ const r=await h.p; if(st.fp) st.fp.remember();
    line((r.kind==='template'?'Saved as a team template: “'+r.name+'”':'Saved to the team as “'+r.name+'”')+(r.folder?' in “'+r.folder+'”':''),true); L.celebrate&&L.celebrate(); }
  catch(err){ if(err&&err.queued) line(err.message,'wait');
    else { const t=L.saveText?L.saveText(err):(err&&err.message)||'Couldn’t save. Try again.'; line(t,false,false,/^(Not saved\.|Pick a folder)/.test(t)?null:()=>runTeam(o)); } }   // 3.45.1: plain words + Try again
  finally{ st.saving=false; } }
/* a design with a video: its pages are kept as they are now, then made one after the other in the background (assets/video-jobs.js) */
async function saveVideos(list,quiet){ if(st.saving) return false; st.saving=true; const btn=$('crGo'); if(btn) btn.disabled=true; if(!quiet) line('Getting your video ready…',false,true);
  try{ const J=await Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'}), stamp=new Date(), sig=BD.docJson(), jobs=[]; let total=0;
    for(const [i,f] of list.entries()){ const nm=fname(i+1,list.length,stamp); if(hasVid(f)){ const j=await VL().snapshot(f); jobs.push({j,name:nm.replace(/\.png$/,'.mp4'),d:j.dur}); total+=j.dur; } else jobs.push({file:new File([(await BD.exportFrame(f,{scale:2,type:'image/png'})).blob],nm,{type:'image/png'})}); }
    const log=(res,o)=>{ if(L.saveLog) L.saveLog({at:+stamp,tool:'create',job:'video',res,ms:Date.now()-stamp,pages:list.length,...(o||{})}); };
    const h=J.start({name:defaultName(),run:async(prog,signal)=>{ VL().rest(true); const files=[]; let done=0;
        try{ for(const x of jobs){ if(x.file){ files.push(x.file); continue; } const r=await x.j.run({signal,onProgress:(p,w)=>prog((done+p*x.d)/total,w)}); done+=x.d; x.r=r; files.push(new File([r.blob],x.name,{type:'video/mp4'})); } } finally{ VL().rest(false); }
        return {files}; },
      onDone:()=>{ const v=jobs.filter(x=>x.r); log('made',{size:v.map(x=>x.r.W+'×'+x.r.H+' '+Math.round(x.r.fps)+' fps').join(', '),kb:Math.round(v.reduce((a,x)=>a+x.r.blob.size,0)/1024)}); jobs.forEach(x=>x.j&&x.j.free()); st.vidMade=true; setTimeout(guardSync,0); },
      onSaved:()=>{ if(BD.docJson()===sig) st.imgSaved=true; setTimeout(guardSync,0); },onGone:()=>setTimeout(guardSync,0)});
    h.promise.catch(e=>{ if(e&&e.name==='AbortError') jobs.forEach(x=>x.j&&x.j.free()); else log('failed',{err:String(e&&e.message||e).slice(0,160)}); setTimeout(guardSync,0); }); setTimeout(guardSync,60); if(!quiet) line('');
    return true; }
  catch(err){ console.warn(err); line(err&&err.plain?err.message:'Could not get the video ready. Close other apps or tabs and try again.',false,false,()=>saveVideos(list,quiet)); return false; }
  finally{ st.saving=false; if(btn) btn.disabled=false; } }
async function saveImages(list,opt){ if(st.saving) return; st.saving=true; const btn=$('crGo'); if(btn) btn.disabled=true; const keep=S.sel.slice(); BD.select([],{quiet:true});
  const files=[], stamp=new Date(), sizes=[]; let low=false;
  const plog=(res,err)=>{ if(L.saveLog) L.saveLog({at:+stamp,tool:'create',job:'picture',res,ms:Date.now()-stamp,size:sizes.join(', ')||undefined,kb:files.length?Math.round(files.reduce((a,x)=>a+x.size,0)/1024):undefined,pages:list.length,err}); };   // 3.45.1: export size, for Settings → Save log
  try{ for(const [i,f] of list.entries()){ line((list.length>1?'Page '+(i+1)+' of '+list.length+': ':'')+'making the full-size PNG…',false,true); await tick(30);
      let r; try{ r=await BD.exportFrame(f,{scale:2,type:'image/png'}); }catch(e){ plog('failed','could not make the image'); throw e; }
      if(r.scale<2) low=true; const fs=BD.util.fsize(f); sizes.push(Math.round(fs.w*r.scale)+'×'+Math.round(fs.h*r.scale)); files.push(new File([r.blob],fname(i+1,list.length,stamp),{type:'image/png'})); }
    plog('made');
    const small=low?' This phone was low on memory, so '+(files.length>1?'some pages are':'it is')+' a little smaller. Close other tabs for full size.':'';
    const what=files.length>1?files.length+' pages':'Your design'; st.imgSaved=true; setTimeout(guardSync,0);   // 2.5.2: saved as a picture: leaving no longer asks
    if(opt&&opt.beforeShare) try{ opt.beforeShare(); }catch(_){}   // 2.65.0: the team save starts now, side by side with the share sheet
    if(matchMedia('(pointer:coarse)').matches){ const r=await L.shareFiles(files);
      if(r==='shared'){ line('Saved! Choose “Save Image” if you haven’t yet.'+small,true); showResult(files); L.celebrate&&L.celebrate(); return; }
      if(r==='cancelled'){ st.imgSaved=false; line('Not saved. Tap Save again when you are ready.'); showResult(files); return; }
      if(r==='needtap'){ line('Ready! Tap a picture below to save it.'+small,true); showResult(files,true); return; } }
    for(const f of files){ const url=URL.createObjectURL(f), a=document.createElement('a'); a.href=url; a.download=f.name; document.body.appendChild(a); a.click(); setTimeout(()=>{ a.remove(); URL.revokeObjectURL(url); },4000); await tick(250); }
    line(what+' saved to your downloads'+(files.length>1?', numbered in order.':'.')+small,true); showResult(files); L.celebrate&&L.celebrate(); }
  catch(err){ line(err.message||'Could not make the image. Close other apps or tabs and try again.'); }
  finally{ st.saving=false; if(btn) btn.disabled=false; BD.select(keep.filter(n=>n.getStage()),{quiet:true}); paintCtx(); } }
function showResult(files,tapToShare){ const el=$('crRes'); if(!el) return; el.hidden=false; el.innerHTML=files.map((f,i)=>`<img alt="Page ${i+1}" data-i="${i}" src="${URL.createObjectURL(f)}">`).join('');
  if(tapToShare) el.onclick=async e=>{ const im=e.target.closest('img'); if(im) await L.shareFiles([files[+im.dataset.i]]); }; }

/* ---------- design menu ---------- */
$('crMenu').onclick=e=>openMenu(e.currentTarget,[
  {label:'New design',run:()=>{ if(S.id) BD.saveNow(); location.href=location.pathname+'?new=1'; }},
  {label:'Templates',run:()=>openTemplates()},
  {label:'Save…',run:openSave},
  '-',{label:'This page…',run:openPage},{label:'Add a page',run:()=>addPage()},
  {label:'Story safe zones',check:!!BD.showSafe,run:()=>{ BD.showSafe=!BD.showSafe; BD.paintUI(); }},
  {label:'Story frame',check:!!BD.showIg,run:()=>{ BD.setIg(!BD.showIg); toast(BD.showIg?'Story frame: on. Only on screen, never saved.':'Story frame: off.'); }},
  {label:'Snap to guides',check:S.snap,run:()=>{ S.snap=!S.snap; toast('Snapping '+(S.snap?'on':'off')+'.'); }},
  {label:'All saved designs',run:()=>{ location.href=L.ROOT+'index.html#saved'; }}]);
$('crName').addEventListener('input',()=>{ S.name=$('crName').value.trim(); });
$('crName').addEventListener('change',()=>{ S.name=$('crName').value.trim(); if(st.design) syncSaved(); else if(st.ready){ touch(); BD.changed(); } });
$('crName').addEventListener('keydown',e=>{ if(e.key==='Enter') e.target.blur(); });
document.addEventListener('keydown',e=>{ if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='s'){ e.preventDefault(); openSave(); } },true);

/* ---------- Save pictures (Continue editing, Saved): assets/render.js opens ?draft=…&render=1 or ?design=…&render=1 in a
   hidden frame and takes each page from Studio.renderer, drawn by the same exportFrame() as the Save sheet (2× lossless PNG,
   stepping down to 1.5× / 1× only when memory runs out), so the pixels are the ones Save would make. ---------- */
async function startRender(draft,design){ let ok=false;
  try{ if(draft){ const x=L.listDrafts(B.id,TOOL).find(d=>d.id===draft); ok=!!(x&&x.d.board&&await BD.openStored(x.d.board)); }
    else if(design){ const r=await openDesign(design,false); ok=r===true&&!!st.design&&st.design.kind!=='template'; } }
  catch(err){ console.warn(err); ok=false; }
  S.id=null; st.ready=false; BD.select([],{quiet:true});   // no id: the editor can never save a draft from this frame
  const fs=frames(), s=fs[0]?fsize(fs[0]):{w:1080,h:1920};
  const lost=lostVids().length||(design&&!draft?[...(S.imgs||[])].filter(id=>!/^(brand|vid):/.test(id)&&!BD.IMGS.get(id)).length   // a team photo that did not download
    :BD.main.find(n=>kind(n)==='image'&&!BD.IMGS.get(n.getAttr('imgId'))).length);   // a photo no longer on this device
  Studio.renderer={ok:ok&&fs.length>0,missing:lost?['photo']:[],pages:fs.length,W:s.w,H:s.h,
    async page(pg,max){ const f=frames()[pg]; if(!f) return null; if(document.fonts&&document.fonts.ready) await document.fonts.ready;
      try{ const r=await BD.exportFrame(f,{scale:max&&max<2?max:2,type:'image/png'}); return {blob:r.blob,K:r.scale}; }catch(_){ return null; } },
    /* video everywhere: a page with a video also comes as its finished MP4; page() is then its cover picture */
    kind:pg=>hasVid(frames()[pg])?'video':'image',
    async video(pg,x){ const f=frames()[pg]; if(!f||!hasVid(f)) return null; const j=await VL().snapshot(f); try{ return await j.run(x); } finally{ j.free(); } }}; }

/* bsr-settings (3.51.0): Import a Claude Design board (`import`) and Moving stories (`motion`) were never used: archived with their files in
   _archive/create-import-and-motion (2026-12-19)/. A design made with a moving story keeps its enter/motion settings on its layers;
   they do nothing now, so it opens, edits and saves as a still picture. */

/* ---------- start ---------- */
(async function(){
  await BD.start(); B=BD.B; if(!RENDER&&L.outboxAuto) L.outboxAuto(B.id); BD.ICONS=CR.allIcons();   // 2.65.0: team saves kept on this device go out by themselves document.title=TITLE+' · Studio';
  const q=new URLSearchParams(location.search), draft=q.get('draft'), design=q.get('design'), tpl=q.get('tpl'), team=q.get('team'), size=q.get('size');
  let startWith=null;
  if(RENDER){ await startRender(draft,design); return; }
  if(Studio.series&&(Studio.series.pending()||q.get('series'))) serLoad();   // bsr-series
  /* r6-resume: a draft that belongs to a saved design opens through the design, so it stays linked and Save says Update */
  const dx=draft&&L.listDrafts(B.id,TOOL).find(d=>d.id===draft), dsg=design||(dx&&dx.d.link&&dx.d.link.id)||null;
  if(draft&&!(dsg&&!design)){ if(dx&&dx.d.board&&await BD.openStored(dx.d.board)){ fixMissingVideos(); st.dirty=true; st.draftKey=dx.key; if(dx.d.idea) Studio.ideaKeep(dx.d.idea); if(dx.d.post) Studio.postKeep(dx.d.post); if(dx.d.series&&Studio.series) Studio.series.keep(dx.d.series); } else toast('That unfinished design is no longer on this '+L.devWord()+'.'); }
  if(!S.id&&dsg){ const r=await openDesign(dsg,q.get('go')==='1'&&!!design); if(r==='away') return;
    if(q.get('saved')==='1') history.replaceState(null,'',location.pathname+'?design='+encodeURIComponent(dsg));
    else if(r===true&&!(q.get('go')==='1')) await resumeDesign(dsg);
    else if(!r) await resumeUnlinked(dsg); }
  if(!S.id&&!st.design){ history.replaceState(null,'',location.pathname); const f=BD.makeFrame(0,0,1080,1920,{label:'Story',fill:'#FFFFFF'}); BD.showPage(f); BD.resetHistory();
    if(tpl&&CR.templates().some(d=>d.id===tpl)) startWith=()=>applyTemplate(tpl,'replace');
    else if(team) startWith=()=>applyTeam(team,'replace');
    else if(size&&SIZES.some(s=>s.id===size)) startWith=()=>startBlank(size);
    else startWith=()=>openTemplates({start:true}); }
  $('crName').value=S.name||''; if(st.design) document.title=st.design.name+' · '+TITLE+' · Studio';
  st.ready=true; paintPages(); paintCtx(); syncUndo(); syncSaved();
  rulesSeen();
  if(startWith) await startWith();
  else if(tpl&&CR.templates().some(d=>d.id===tpl)) await openTemplates({focus:tpl});   // opened on a draft/design: show the picker on the asked-for template
  if(st.openSaveAfter) openSave();
  window.CRUI={teamSave,openSheet,closeSheet,openWords,openColor,openFont,openSize,openArrange,openLayers,openAdd,openPage,openSave,openTemplates,paintCtx,st};
})();
/* remove background (cutout mega 3.5): behind the `cutout` preview flag. A new image layer above the photo holds the cut-out
   (same place, size and turn); the photo is hidden, not deleted, so Undo or the eye in Layers brings it back. */
function cutOn(){ return true; }   /* bsr-settings: Remove background is part of Create for everyone (was the `cutout` preview) */
/* BSR Part 7: Cut out opens the shared Remove background sheet (assets/cutout-ui.js, the same as tool pages, the Board and Team assets).
   Done puts the cut-out in a new layer above the photo; on a cut-out layer the same button reopens the sheet with its settings. */
async function layersRun(n){ try{ await (await Studio.lazy('image-layers',{css:1,global:'StudioImageLayers'})).open(BD,n,{toast:m=>toast(m,4200)}); }catch(_){ toast('Could not load it. Check the connection.'); } }   /* bc-layers */
async function cutRun(n){
  if(!n||!n.getStage()) return;
  try{ const U=await Studio.lazy('cutout-ui',{css:1,global:'StudioCutoutUI'}); await U.cutLayer(BD,n,{toast:(m)=>toast(m,4200)}); }
  catch(_){ toast('Could not load it. Check the connection.'); }
}
})();
