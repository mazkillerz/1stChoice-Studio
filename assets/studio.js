/* Studio engine (brand-agnostic).
   A tool page calls Studio.tool({...}) with a draw(h, o) function.
   The engine builds the steps (photos, style, words), the live preview, free text layers
   (drag, tap to edit, resize, recolour, add your own text), photo dragging/zooming, and saving.
   Everything brand-specific (logo, fonts, colours, wording, example photos) comes from the active brand kit. */
(function(){
let W=1080,H=1920;      // story size; a tool can ask for another (cfg.size), e.g. 1080×1350 for a feed carousel
const MANY=5;          // word lists longer than this show a "More…" button (8 until 2.50.0: three rows of phrases became two)
const EXPORT_SCALE=2;   // saved stories are 2160×3840 so they stay sharp when zoomed; Instagram scales them down cleanly
const PHOTO_MAX_PX=12e6; // a photo is kept at full quality up to 12 megapixels (every iPhone/Android main camera photo);
                         // bigger ones (48/50/200 MP modes) are shrunk once, carefully, so phones never run out of memory
/* canvas letter spacing (Chrome, Edge, Safari 18+); the control is hidden where it isn't supported */
const LS_OK=(()=>{ try{ return 'letterSpacing' in document.createElement('canvas').getContext('2d'); }catch(_){ return false; } })();
const PIN=new Path2D("M128 16a88.1 88.1 0 0 0-88 88c0 75.3 80 132.17 83.41 134.55a8 8 0 0 0 9.18 0C136 236.17 216 179.3 216 104a88.1 88.1 0 0 0-88-88Zm0 56a32 32 0 1 1-32 32a32 32 0 0 1 32-32Z");
/* Studio's version: semantic (fix = 0.1.1, feature = 0.2.0). The What's New page (whats-new.html) shows the notes from studio-notes/changelog.md. */
const VERSION='3.79.0';
const ROOT=(document.currentScript&&document.currentScript.src)?document.currentScript.src.replace(/assets\/studio\.js.*$/,''):'../';
const BRANDS={};
/* installable app: the service worker caches the app shell (never Supabase calls) */
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){ window.addEventListener('load',()=>{ navigator.serviceWorker.register(ROOT+'sw.js',{updateViaCache:'none'}).then(r=>{ try{ r.update(); }catch(_){}
    /* 2.93.0: a page left open (an installed app in the background) checks for a new version when it comes back, at most every 30 minutes */
    let at=Date.now(); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&Date.now()-at>30*60e3){ at=Date.now(); try{ r.update(); }catch(_){} } }); }).catch(()=>{}); });   /* 2.5.2: the newest sw.js every visit */
  /* 2.93.0: a new version took over while this page was open (not the first install): pages that listen (Home) offer a Reload */
  const hadSW=!!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(hadSW) window.dispatchEvent(new CustomEvent('studio:updated')); }); }
let installEvt=null; window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e; document.dispatchEvent(new Event('studio:installable')); });
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let BRAND=null, LOGO=null, LOGO_LIGHT=null, wipOn=false;

/* ---------- small utilities ---------- */
function load(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
/* option buttons sit in an even grid: no lone button stretched across a row (4 → 2×2, 8 → 4×2) */
/* five options: 3 + 2, the second row filling the width (never one option alone on a row) */
const segOdd=(opts,cols)=>!cols&&opts.length===5?' seg-32':'';
/* 2.70.0 Simplify: a choice row with 2-3 short plain words (no icons, swatches, sections or fold) sits on one row with its name */
function segInline(f){ if(f.type!=='seg'||f.cols||f.fold||!Array.isArray(f.options)) return false; const o=f.options; return o.length>=2&&o.length<=3&&!o.some(x=>x.ic||x.g||x.sec||x.sw)&&o.reduce((n,x)=>n+String(x.l||'').length,0)<=18&&o.every(x=>String(x.l||'').length<=8); }
function segCols(opts){ const n=opts.length, max=opts.some(o=>o.ic)?3:4; if(n<=max) return n; if(n>6&&n%4===0) return 4; /* 8 styles: two short rows, not four tall ones */ return n%max===0?max:(n%(max-1)===0?max-1:max); }
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}
/* lazy modules (simplify w3): lazy('review',{css:1}) loads assets/<name>.js (and <name>.css) once and resolves its global (StudioReview).
   One place for what each feature used to do by hand; a failed load is forgotten so the next tap retries. Studio.lazy / Studio.loadScript are for tools. */
const LAZY={};
function lazyCss(name){ if(!document.getElementById('lz-'+name)){ const l=document.createElement('link'); l.id='lz-'+name; l.rel='stylesheet'; l.href=ROOT+'assets/'+name+'.css'; document.head.appendChild(l); } }
function lazy(name,o){ o=o||{}; const g=o.global||'Studio'+name.replace(/(^|-)(\w)/g,(m,a,c)=>c.toUpperCase());
  if(o.css) lazyCss(name);
  if(window[g]) return Promise.resolve(window[g]);
  return LAZY[name]||(LAZY[name]=loadScript(ROOT+'assets/'+name+'.js').then(()=>window[g],e=>{ delete LAZY[name]; throw e; })); }
/* 2.18.0 swipe tabs (Plan page, Home's Today): a tab bar with an underline that follows the finger, over a horizontal scroll-snap track
   of panes. Native scrolling does the swipe (smooth on every phone); the underline is placed from the track's scroll position each frame.
   swipeTabs({bar,track,onChange(i,how)}) -> {go(i,smooth), index()}. how: 'swipe' (a finger settled on a pane) or 'tap'. */
function swipeTabs(o){
  const bar=o.bar, track=o.track, ind=bar.querySelector('.st-ind'), tabs=[...bar.querySelectorAll('.st-tab')], panes=()=>[...track.children];
  let cur=-1, shown=-1, raf=0, settleT=0, geo=null, aiming=-1;
  const W=()=>track.clientWidth||1, clamp=i=>Math.max(0,Math.min(tabs.length-1,i));
  const measure=()=>{ const b=bar.getBoundingClientRect(); geo=tabs.map(t=>{ const l=t.querySelector('.st-l')||t, r=l.getBoundingClientRect(); return {x:r.left-b.left,w:r.width}; }); };
  function paint(f){ if(!ind) return; if(!geo||!geo[0].w) measure(); if(!geo[0].w) return; f=Math.max(0,Math.min(tabs.length-1,f)); const a=Math.floor(f), b2=Math.min(tabs.length-1,a+1), t=f-a, A=geo[a], Bq=geo[b2];
    const x=A.x+(Bq.x-A.x)*t, w=A.w+(Bq.w-A.w)*t; ind.style.width=w+'px'; ind.style.transform='translateX('+x+'px)'; }
  function mark(i){ if(i===shown) return; shown=i; tabs.forEach((t,k)=>{ const on=k===i; t.setAttribute('aria-selected',String(on)); t.tabIndex=on?0:-1; }); }
  function settle(){ const i=clamp(Math.round(track.scrollLeft/W())); if(aiming>=0&&i!==aiming) return; aiming=-1; paint(i); mark(i);
    panes().forEach((p,k)=>{ p.inert=k!==i; });
    if(i!==cur){ cur=i; o.onChange&&o.onChange(i,'swipe'); } }
  track.addEventListener('scroll',()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; const f=track.scrollLeft/W(); paint(f); if(aiming<0) mark(clamp(Math.round(f))); }); clearTimeout(settleT); settleT=setTimeout(settle,120); },{passive:true});
  if('onscrollend' in window) track.addEventListener('scrollend',()=>{ clearTimeout(settleT); settle(); });
  /* a touch on a pane that is still sliding in makes it live at once (inert is only for panes off screen) */
  track.addEventListener('pointerdown',()=>{ aiming=-1; panes().forEach(p=>{ p.inert=false; }); },{passive:true});
  function go(i,smooth){ i=clamp(i); const was=cur; cur=i; mark(i); panes().forEach((p,k)=>{ p.inert=k!==i; });
    const left=i*W(); if(Math.abs(track.scrollLeft-left)<1){ paint(i); return; }
    if(smooth){ aiming=i; track.scrollTo({left,behavior:'smooth'}); } else { aiming=-1; track.scrollTo({left,behavior:'instant'}); paint(i); }
    if(was!==i&&o.onChange) o.onChange(i,'tap'); }
  bar.addEventListener('keydown',e=>{ const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(!d) return; e.preventDefault(); const n=clamp(cur+d); tabs[n].focus(); tabs[n].click(); });
  addEventListener('resize',()=>{ geo=null; if(cur>=0){ track.scrollTo({left:cur*W(),behavior:'instant'}); paint(cur); } });
  if(window.ResizeObserver) new ResizeObserver(()=>{ geo=null; if(cur>=0&&track.clientWidth){ if(Math.abs(track.scrollLeft-cur*W())>1) track.scrollTo({left:cur*W(),behavior:'instant'}); paint(cur); } }).observe(track);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ geo=null; if(cur>=0) paint(cur); });
  return {go, index:()=>Math.max(0,cur)};
}
const whoLib=()=>lazy('who');   // StudioWho, loaded
/* HEIC/HEIF (iPhone photos): most browsers can't open them, so a HEIC reader (assets/vendor/heic-to.js) is
   loaded the first time someone picks one. Safari opens them itself, so it's only used when needed. */
const isHeic=f=>!!f&&(/^image\/hei[cf]/i.test(f.type||'')||/\.(heic|heif)$/i.test(f.name||''));
const isPhotoFile=f=>!!f&&(/^image\//.test(f.type||'')||isHeic(f));
async function decodeHeic(file){ if(!window.HeicTo) await loadScript(ROOT+'assets/vendor/heic-to.js'); const fn=typeof window.HeicTo==='function'?window.HeicTo:window.HeicTo.heicTo; return await fn({blob:file,type:'bitmap'}); }
async function loadFile(file){
  let src=null;
  try{ src=await createImageBitmap(file,{imageOrientation:'from-image'}); }catch(_){}
  if(!src&&isHeic(file)) src=await decodeHeic(file);          // full resolution, turned the right way
  if(!src) src=await load(URL.createObjectURL(file));
  const px=src.width*src.height;
  if(px<=PHOTO_MAX_PX) return src;                       // normal photos: untouched, full quality
  const k=Math.sqrt(PHOTO_MAX_PX/px), tw=Math.floor(src.width*k), th=Math.floor(src.height*k);
  const out=stepDown(src,tw,th);                         // huge photos: one careful high-quality shrink
  if(src.close) src.close();
  return out;
}
/* High-quality shrink: halve step by step, then one final resize. Avoids the jagged/blurry result of a single big jump. */
function stepDown(im,tw,th){
  let cur=im, cw=im.width, ch=im.height;
  while(cw/2>=tw&&ch/2>=th){ const c=document.createElement('canvas'); c.width=Math.round(cw/2); c.height=Math.round(ch/2); const x=c.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(cur,0,0,c.width,c.height); if(cur!==im) cur.width=cur.height=0; cur=c; cw=c.width; ch=c.height; }
  const out=document.createElement('canvas'); out.width=tw; out.height=th; const o=out.getContext('2d'); o.imageSmoothingEnabled=true; o.imageSmoothingQuality='high'; o.drawImage(cur,0,0,tw,th);
  if(cur!==im) cur.width=cur.height=0;
  return out;
}
/* Speed: the live preview draws a lighter copy of big photos and cut-outs (made once, max 2000px).
   Saving always uses the full-size original, so quality is unchanged. */
const PREV=new WeakMap(), PREV_MAX=2000;
function prev(im){
  if(!im||Math.max(im.width,im.height)<=PREV_MAX) return im;
  let c=PREV.get(im); if(c) return c;
  const k=PREV_MAX/Math.max(im.width,im.height); c=stepDown(im,Math.round(im.width*k),Math.round(im.height*k)); PREV.set(im,c); return c;
}
function rr(ctx,x,y,w,h,r){r=typeof r==='number'?[r,r,r,r]:(r||[0,0,0,0]);const [a,b,c,d]=r.map(v=>Math.max(0,Math.min(v,w/2,h/2)));ctx.moveTo(x+a,y);ctx.lineTo(x+w-b,y);ctx.quadraticCurveTo(x+w,y,x+w,y+b);ctx.lineTo(x+w,y+h-c);ctx.quadraticCurveTo(x+w,y+h,x+w-c,y+h);ctx.lineTo(x+d,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-d);ctx.lineTo(x,y+a);ctx.quadraticCurveTo(x,y,x+a,y);ctx.closePath();}
/* text matching shared by the hub search and Create's template search: lower case, no harakat / tatweel / Quranic marks,
   one form of alef, yeh, teh marbuta, waw and kaf, Arabic digits as 0-9, one space between words.
   normMap(s).m[i] = where normalised character i came from in s (so a match can be highlighted in the original). */
const AR_FOLD={'\u0623':'\u0627','\u0625':'\u0627','\u0622':'\u0627','\u0671':'\u0627','\u0629':'\u0647','\u0649':'\u064A','\u06CC':'\u064A','\u0626':'\u064A','\u0624':'\u0648','\u06A9':'\u0643'};
const AR_MARK=/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/, AR_DIG='\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9';
function normMap(s){
  s=String(s==null?'':s); let n='', m=[];
  for(let i=0;i<s.length;i++){
    const c=s[i]; if(AR_MARK.test(c)) continue;
    if(/\s/.test(c)){ if(n&&n[n.length-1]!==' '){ n+=' '; m.push(i); } continue; }
    for(const ch of c.toLowerCase()){ const d=AR_DIG.indexOf(ch); n+=d>=0?String(d%10):(AR_FOLD[ch]||ch); m.push(i); }
  }
  if(n.endsWith(' ')){ n=n.slice(0,-1); m.pop(); }
  return {n,m};
}
const normText=s=>normMap(s).n;
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function store(k,v){try{ if(v===undefined) return JSON.parse(localStorage.getItem(k)||'null'); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,JSON.stringify(v)); return true; }catch(_){ return null; }}
/* preview flags (mega): new features that wait for the owner's OK ship off by default, per device.
   FLAGS lists them (engine words only); Settings → Previews switches them; ?flag-<id>=1|0 sets one from a link.
   Code asks Studio.flags.on(id). A feature the owner approves leaves FLAGS and stops asking. */
const FLAGS=[
  /* Settings shows Previews (and search its "Try preview" rows) only while this has one */
  {id:'live',label:'Work on a board together',sub:'On a shared board, see each other\u2019s changes as they happen'},   /* bc-live */
];   /* 2.5.2: 'look' (New look and motion) is the default now (owner) */   /* 2.5.0: 'stock' (Live stock in Restock) archived on the owner's word: _archive/live-stock (2026-11-12)/ */
const CUT_ICON='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="10" r="2.5"/><path d="M7.5 17.5c.8-2.4 2.5-3.5 4.5-3.5s3.7 1.1 4.5 3.5"/></svg>';   /* cutout (mega) */
/* bsr-settings (3.51.0): the owner made Team workflow (reviews, captions, phrasebook) and Remove background part of Studio, so they are on
   for everyone (an old check still asking gets true); Import a Claude Design board and Moving stories are archived:
   _archive/create-import-and-motion (2026-12-19)/ */
const FLAGS_ON=['team','cutout'];
const flags={
  list:()=>FLAGS.map(f=>({...f,on:flags.on(f.id)})),
  on(id){ if(FLAGS_ON.includes(id)) return true; try{ return localStorage.getItem('studio:flag:'+id)==='1'; }catch(_){ return false; } },
  set(id,on){ try{ if(on) localStorage.setItem('studio:flag:'+id,'1'); else localStorage.removeItem('studio:flag:'+id); }catch(_){} document.dispatchEvent(new CustomEvent('studio:flag',{detail:{id,on:!!on}})); }
};
try{ new URLSearchParams(location.search).forEach((v,k)=>{ const m=k.match(/^flag-([\w-]+)$/); if(m&&FLAGS.some(f=>f.id===m[1])) flags.set(m[1],v!=='0'); }); }catch(_){}
try{ ['team','import','motion','cutout'].forEach(id=>localStorage.removeItem('studio:flag:'+id)); }catch(_){}   /* bsr-settings: the four previews are gone (two on for everyone, two archived) */
try{ delete document.documentElement.dataset.next; localStorage.removeItem('studio:flag:next'); localStorage.removeItem('studio:flag:look'); localStorage.removeItem('studio:flag:stock'); localStorage.removeItem('studio:flag:home2'); Object.keys(localStorage).filter(k=>k.startsWith('studio:stock:')).forEach(k=>localStorage.removeItem(k)); }catch(_){}   /* 2.4.0: the New Studio look preview is archived (its best parts are in the main design) */

/* bsr-settings (3.51.0): Settings → App → Look: Auto (follow the device), Light or Dark, per device. The CSS already has [data-theme] */
const THEME_KEY='studio:theme';
const themeGet=()=>{ try{ const v=localStorage.getItem(THEME_KEY); return v==='light'||v==='dark'?v:'auto'; }catch(_){ return 'auto'; } };
function themeApply(){ const v=themeGet(), r=document.documentElement; if(v==='auto') delete r.dataset.theme; else r.dataset.theme=v;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{ if(!m.dataset.c) m.dataset.c=m.content; m.content=v==='auto'?m.dataset.c:(v==='dark'?'#121110':'#f5f4f1'); }); }
function themeSet(v){ try{ if(v==='light'||v==='dark') localStorage.setItem(THEME_KEY,v); else localStorage.removeItem(THEME_KEY); }catch(_){} themeApply(); }
themeApply(); if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',themeApply,{once:true});
/* a design's shape (2.4.0): the stored format wins (Create posts are 1080×1350), else what its tool makes. 'post'|'story'|'square'|'cover' */
const fmtFromSize=(w,h)=>!w||!h?null:w===h?'square':h/w<1.5?'post':'story';
const shapeOf=d=>!d?null:(d.format&&/^(post|story|square|cover)$/.test(d.format))?d.format:d.tool==='highlight'?'cover':d.tool==='carousel'?'post':'story';
/* video everywhere (hub): a design with video has d.video {path,dur,w,h} = its small finished video. One badge (.vbadge), one viewer (assets/video-play.js).
   vidBadge(d,{sm}) → '' without one; sm = only the mark, for small pictures. playVideo(o) opens the viewer. planFormat(d) = what the calendar offers first:
   Reel for a tall video, else the design's shape (only a suggestion: a choice always wins). */
const PLAY_MARK='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
const vidLen=s=>{ s=Math.max(1,Math.round(+s||0)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
let vidWarm=0;
function vidBadge(d,o){ const v=d&&d.video; if(!v||!(v.path||v.id)) return ''; const sm=o&&o.sm, l=+v.dur>0?vidLen(v.dur):'';
  if(!vidWarm) vidWarm=setTimeout(()=>lazy('video-play',{css:1}).catch(()=>{}),1500);   // ready before the first tap: a phone starts sound only close to it
  return `<span class="vbadge${sm?' sm':''}">${PLAY_MARK}${sm||!l?'':'<bdi>'+l+'</bdi>'}<span class="sr-only">Video${sm&&l?' '+l:''}</span></span>`; }
async function playVideo(o){ return (await lazy('video-play',{css:1})).open(o); }
const planFormat=d=>d&&d.video&&d.video.w>0&&d.video.h/d.video.w>1.6?'reel':shapeOf(d);
/* ---------- bsr-saved (3.50.0): fixed main folders + free tags ----------
   A design sits in exactly ONE folder (the brand kit's `folders`, fixed: no making, renaming or deleting them in Studio) and may carry
   tags (a month, a style, a partner). Storage: a folder is a collection with the folder's name, tags are designs.tags. Designs from
   before the migration still show right: an old collection that matches a folder (`match`) is that folder, every other one becomes
   tags ("November · Omani cat" → "November 2026", "Omani cat"). One picker for every Save sheet (tool pages, Create, Video). */
const FOLDERS_DEFAULT=[{id:'stories',name:'Stories',formats:['story','cover']},{id:'posts',name:'Posts',formats:['post','square']}];
const MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const foldersOf=B=>Array.isArray(B&&B.folders)&&B.folders.length?B.folders:FOLDERS_DEFAULT;
const fmtFolder=f=>!!(f&&f.formats&&f.formats.length);   // a folder chosen by a design's shape (Stories, Posts)
const oneOf=s=>normText(s).replace(/s$/,'');   // "Restocks" = "Restock", "Stories" = "Storie" both ways
function folderFor(B,name){ const n=oneOf(name); if(!n) return null; return foldersOf(B).find(f=>oneOf(f.name)===n||(f.match||[]).some(m=>oneOf(m)===n))||null; }
function cleanTags(l){ const seen=new Set(), out=[]; (l||[]).forEach(t=>{ t=String(t==null?'':t).replace(/\s+/g,' ').trim().slice(0,40); const k=normText(t); if(t&&k&&!seen.has(k)){ seen.add(k); out.push(t); } }); return out; }
const monthIdx=p=>{ const n=String(p||'').trim().toLowerCase(); return n.length<3?-1:MONTHS_EN.findIndex(m=>m.toLowerCase()===n||m.slice(0,3).toLowerCase()===n); };
const monthTag=dt=>{ const d=dt?new Date(dt):new Date(); return MONTHS_EN[d.getMonth()]+' '+d.getFullYear(); };
const isMonthTag=t=>{ const m=/^([A-Za-z]+)\s+(\d{4})$/.exec(String(t||'').trim()); return !!m&&monthIdx(m[1])>=0; };
/* a month tag ("November 2026") whose month has ended: it folds into "Past" */
function pastMonthTag(t,now){ const m=/^([A-Za-z]+)\s+(\d{4})$/.exec(String(t||'').trim()); if(!m) return false; const i=monthIdx(m[1]); if(i<0) return false;
  const n=now||new Date(); return +m[2]<n.getFullYear()||(+m[2]===n.getFullYear()&&i<n.getMonth()); }
/* an old collection's name as tags; a month gets the year the collection was made */
const colTags=(name,year)=>cleanTags(String(name||'').split(/\s*[·•|]\s*/).map(p=>{ const i=monthIdx(p); return i>=0?MONTHS_EN[i]+' '+(year||new Date().getFullYear()):p; }));
/* the folder a NEW design starts in: its tool's folder (Restock), else its shape's (story → Stories, post → Posts), else the first */
function folderGuess(B,tool,format){ const F=foldersOf(B); return (F.find(f=>(f.tools||[]).includes(tool))||F.find(f=>(f.formats||[]).includes(format))||F.find(fmtFolder)||F[0]).name; }
/* where a design sits: {folder, tags}. cols = its collections [{name,created_at}]. Several folders (before the migration): the brand's
   first specific folder (Restock, Occasions…) wins, then Stories / Posts; the specific folders that lost become tags (nothing is lost). */
function placeOf(B,d,cols){ const F=foldersOf(B), hits=new Set(), tags=[...((d&&d.tags)||[])];
  (cols||[]).forEach(c=>{ if(!c||!c.name) return; const f=folderFor(B,c.name); if(f) hits.add(f); else tags.push(...colTags(c.name,c.created_at?new Date(c.created_at).getFullYear():d&&d.created_at?new Date(d.created_at).getFullYear():null)); });
  const own=F.find(f=>!fmtFolder(f)&&hits.has(f))||F.find(f=>fmtFolder(f)&&hits.has(f));
  hits.forEach(f=>{ if(f!==own&&!fmtFolder(f)) tags.push(f.name); });
  return {folder:own?own.name:folderGuess(B,d&&d.tool,shapeOf(d)),tags:cleanTags(tags)}; }
/* the old collections of a design that are not folders (before the migration they hold its tags: a save keeps them linked) */
const legacyCols=(B,names)=>(names||[]).filter(n=>n&&!folderFor(B,n));
const TAGS_KEY=(b,t)=>'studio:lastTags:'+b+':'+t;
/* the folder + tags picker of every Save sheet. o: {B, ids:{cols,hint,tags,tagIn}, folder, tags, own (the opened design's tags),
   tool, onChange, only:'tags' (no folder and series rows), onSeries(id|null)}. Returns {html, mount(root), folder(), tags(), set(folder,tags), remember()}
   bc-work: + an optional Series row, closed (one chip) until tapped: series(isNew) = the id, null (none), or undefined = leave it
   alone (an update where nobody touched it, so a move made on another phone is never undone). setSeries(id, picked). The list is the one kept on this device (studio:series:<brand>). */
const seriesKept=b=>{ const l=store('studio:series:'+b); return (Array.isArray(l)?l:[]).filter(x=>x&&x.id&&x.name&&!x.archived_at); };
async function seriesFresh(b){ const C=await cloud(); if(!C.seriesList) return seriesKept(b); const l=await C.seriesList(b);
  if(Array.isArray(l)) store('studio:series:'+b,l.map(x=>({id:x.id,brand:x.brand,name:x.name,cover_path:x.cover_path||null,cover_design:x.cover_design||null,folder:x.folder||null,sections:x.sections||[],asset_refs:x.asset_refs||[],caption:x.caption||{},sort:x.sort||0}))); return seriesKept(b); }
function folderPicker(o){
  const B=o.B, F=foldersOf(B), I=o.ids; let folder=o.folder||F[0].name, picked=cleanTags(o.tags), root=null, typing=false, sid=null, serOpen=false, serTouch=false;
  const own=cleanTags(o.own||[]), recent=()=>{ const r=store(TAGS_KEY(B.id,o.tool)); return Array.isArray(r)?r:[]; };
  const typed=()=>{ const i=root&&root.querySelector('#'+I.tagIn); return i?i.value.trim():''; };
  const tagsNow=()=>cleanTags([...picked,typed()]);
  const sugg=()=>cleanTags([monthTag(),...own,...recent()]).filter(t=>!picked.some(p=>normText(p)===normText(t))&&!(pastMonthTag(t)&&!own.includes(t))).slice(0,5);
  const html=()=>`<div class="tb-field"${o.only?' hidden':''}><span class="lbl" id="${I.cols}Lbl">Folder</span><div class="chips tb-cols fp-folders" id="${I.cols}" role="radiogroup" aria-labelledby="${I.cols}Lbl"></div></div>
    <div class="tb-field fp-tagbox"><span class="lbl" id="${I.tags}Lbl">Tags <span class="lbl-opt">optional</span></span><div class="chips fp-tags" id="${I.tags}" role="group" aria-labelledby="${I.tags}Lbl"></div>
      <div class="inline fp-newrow" hidden><input type="text" id="${I.tagIn}" dir="auto" maxlength="40" placeholder="Type a tag, e.g. a partner" aria-label="New tag" enterkeyhint="done" autocomplete="off"><button type="button" class="mini fp-tagadd">Add</button></div>
      <small class="tb-hint" id="${I.hint}" dir="auto" role="status" aria-live="polite"${o.only?' hidden':''}></small></div>
    ${o.only?'':`<div class="tb-field fp-ser" hidden><span class="lbl" id="${I.cols}SerL">Series <span class="lbl-opt">optional</span></span><div class="chips fp-sers" role="group" aria-labelledby="${I.cols}SerL"></div></div>`}`;
  /* bc-work: closed = one chip with what is picked; open = No series + every series */
  function paintSer(){ const box=root&&root.querySelector('.fp-ser'); if(!box) return; const l=seriesKept(B.id), cur=l.find(x=>x.id===sid); box.hidden=!l.length&&!sid;
    box.querySelector('.fp-sers').innerHTML=!serOpen?`<button type="button" class="chip fp-serbtn${sid?' on':''}" dir="auto" data-seropen aria-expanded="false">${sid?ICON.check:''}<span>${esc(cur?cur.name:sid?'In a series':'None')}</span>${ICON.next}</button>`
      :[{id:'',name:'None'},...l].map(x=>`<button type="button" class="chip" dir="auto" data-ser="${esc(x.id)}" aria-pressed="${(x.id||null)===sid}">${(x.id||null)===sid?ICON.check:''}<span>${esc(x.name)}</span></button>`).join(''); }
  function paint(){ if(!root) return; paintSer(); const fb=root.querySelector('#'+I.cols), tb=root.querySelector('#'+I.tags); if(!fb||!tb) return;
    fb.innerHTML=F.map(f=>{ const on=f.name===folder; return `<button type="button" class="chip col-pick" role="radio" dir="auto" data-col="${esc(f.name)}" aria-checked="${on}" aria-pressed="${on}" tabindex="${on?0:-1}">${on?ICON.check:''}<span>${esc(f.name)}</span></button>`; }).join('');
    tb.innerHTML=picked.map(t=>`<button type="button" class="chip fp-tag on" dir="auto" data-tag="${esc(t)}" aria-pressed="true" aria-label="Tag ${esc(t)}, tap to take it off">${ICON.check}<span>${esc(t)}</span></button>`).join('')
      +sugg().map(t=>`<button type="button" class="chip fp-tag" dir="auto" data-tag="${esc(t)}" aria-pressed="false" aria-label="Add the tag ${esc(t)}">${ICON.plus}<span>${esc(t)}</span></button>`).join('')
      +`<button type="button" class="chip add fp-addtag" aria-expanded="${typing}">${ICON.plus}<span>Tag</span></button>`;
    const row=root.querySelector('.fp-newrow'); if(row) row.hidden=!typing;
    const t=tagsNow(), h=root.querySelector('#'+I.hint);
    if(h){ h.textContent='It goes in “'+folder+'”'+(t.length?' · tagged '+t.map(x=>'“'+x+'”').join(', '):'')+'.'; h.classList.toggle('sr-only',!typing); }   /* bc-calm: the picked chips say it already; read out always, shown while a new tag is typed (it counts without Add) */
    if(o.onChange) o.onChange(); }
  function mount(r){ root=r; if(r._fpOff) r._fpOff(); const ac=new AbortController(), on={signal:ac.signal}; r._fpOff=()=>ac.abort();   // a picker made again on the same box takes over its taps
    if(!o.only&&!Array.isArray(store('studio:series:'+B.id))) cloud().then(C=>C.signedInHere&&C.signedInHere()?seriesFresh(B.id):null).then(l=>{ if(l) paintSer(); }).catch(()=>{});   // a device that never opened Home yet
    r.addEventListener('click',e=>{ const so=e.target.closest('[data-seropen]'), sc=e.target.closest('.fp-sers [data-ser]');
      if(so){ serOpen=true; haptic('tick'); paintSer(); const f=root.querySelector('.fp-sers [aria-pressed="true"]'); if(f) f.focus(); return; }
      if(sc){ sid=sc.dataset.ser||null; serOpen=false; serTouch=true; haptic('tick'); paintSer(); const f=root.querySelector('[data-seropen]'); if(f) f.focus(); if(o.onSeries) o.onSeries(sid); return; }
      const fc=e.target.closest('[data-col]'); if(fc&&r.contains(fc)&&fc.closest('#'+I.cols)){ folder=fc.dataset.col; haptic('tick'); paint(); return; }
      const tc=e.target.closest('[data-tag]'); if(tc&&tc.closest('#'+I.tags)){ const t=tc.dataset.tag, k=normText(t); picked=picked.some(p=>normText(p)===k)?picked.filter(p=>normText(p)!==k):[...picked,t]; haptic('tick'); paint(); return; }
      if(e.target.closest('.fp-addtag')){ typing=!typing; paint(); if(typing){ const i=r.querySelector('#'+I.tagIn); if(i) i.focus(); } return; }
      if(e.target.closest('.fp-tagadd')) addTyped(); },on);
    r.addEventListener('keydown',e=>{ if(e.target.id===I.tagIn&&e.key==='Enter'){ e.preventDefault(); addTyped(); }
      const fc=e.target.closest&&e.target.closest('#'+I.cols+' [data-col]'); if(fc&&/^Arrow/.test(e.key)){ e.preventDefault(); const l=F.map(f=>f.name), i=l.indexOf(folder), rtl=getComputedStyle(fc).direction==='rtl', fw=e.key==='ArrowDown'||e.key===(rtl?'ArrowLeft':'ArrowRight');
        folder=l[(i+(fw?1:l.length-1))%l.length]; paint(); const b=r.querySelector('#'+I.cols+' [aria-checked="true"]'); if(b) b.focus(); } },on);
    r.addEventListener('input',e=>{ if(e.target.id===I.tagIn){ const h=r.querySelector('#'+I.hint), t=tagsNow(); if(h) h.textContent='It goes in “'+folder+'”'+(t.length?' · tagged '+t.map(x=>'“'+x+'”').join(', '):'')+'.'; } },on);
    paint(); return api; }
  function addTyped(){ const v=typed(); if(v){ picked=cleanTags([...picked,v]); const i=root.querySelector('#'+I.tagIn); if(i) i.value=''; } typing=false; paint(); }
  const api={html,mount,paint,folder:()=>folder,tags:tagsNow,series:isNew=>serTouch?sid:isNew?sid||undefined:undefined,setSeries(id,picked){ sid=id||null; serOpen=false; serTouch=!!picked; paintSer(); },
    set(f,t,ownT){ if(f&&F.some(x=>x.name===f)) folder=f; if(t) picked=cleanTags(t); if(ownT) own.splice(0,own.length,...cleanTags(ownT)); paint(); },
    /* after a save: the typed tag is now a picked one, and the tags are remembered for this tool (suggested next time) */
    remember(){ const t=tagsNow(); picked=t; const i=root&&root.querySelector('#'+I.tagIn); if(i) i.value=''; typing=false;
      store(TAGS_KEY(B.id,o.tool),cleanTags([...t.filter(x=>!isMonthTag(x)),...recent()]).slice(0,6)); paint(); }};
  return api; }
/* the start of a save's place: an opened design keeps its own folder + tags; a template opened as a new design keeps its folder and its
   tags that are not a month, plus this month; a new design: the folder by its tool / shape, tagged with this month */
function placeStart(B,{design,asNew,tool,format}){
  if(design&&!asNew) return {folder:design.folder||folderGuess(B,tool,format),tags:design.tags||[]};
  if(design) return {folder:design.folder||folderGuess(B,tool,format),tags:cleanTags([...(design.tags||[]).filter(t=>!isMonthTag(t)),monthTag()])};
  return {folder:folderGuess(B,tool,format),tags:[monthTag()]}; }
/* a design as the editors keep it: its folder, tags and the old collections that hold tags (list = [{name,created_at}]) */
function designPlace(B,d){ const list=d.collectionList||(d.collectionNames||[]).map(n=>({name:n})), p=placeOf(B,d,list);
  return {folder:p.folder,tags:p.tags,legacy:list.filter(c=>!folderFor(B,c.name))}; }
/* what a save links: the folder, plus (only before the migration, when old collections still hold tags) each old collection whose tags
   are all still on the design; tagCols = the tags no old collection holds (kept as collections while the database has no tags column) */
function saveCols(B,folder,tags,legacy){ const tk=new Set(cleanTags(tags).map(normText)), cov=new Set();
  const keep=(legacy||[]).filter(c=>{ const t=colTags(c.name,c.created_at?new Date(c.created_at).getFullYear():null); if(!t.every(x=>tk.has(normText(x)))) return false; t.forEach(x=>cov.add(normText(x))); return true; });
  return {collections:[folder,...keep.map(c=>c.name)],tagCols:cleanTags(tags).filter(t=>!cov.has(normText(t)))}; }
const FOLD={brand:()=>BRAND,designPlace,saveCols,foldersOf,folderFor,folderGuess,placeOf,placeStart,cleanTags,colTags,monthTag,isMonthTag,pastMonthTag,legacyCols,picker:folderPicker,seriesKept,seriesFresh};
/* ---------- /bsr-saved ---------- */
/* ---------- bsr-tpl (3.55.0): shared by Saved, Templates and Create's template picker ---------- */
const MONTH_KEY=t=>{ const m=/^([A-Za-z]+)\s+(\d{4})$/.exec(String(t||'')); return m?+m[2]*12+monthIdx(m[1]):0; };
const TAG_ICON='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.6 2.6 21 11a2 2 0 0 1 0 2.8L13.8 21a2 2 0 0 1-2.8 0L2.6 12.6A2 2 0 0 1 2 11.2V4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 1.4.6z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';
/* bc-hub: tags are chosen in one Filter sheet (assets/tagfilter.js, lazy), many at once. tagMatch: any of the chosen months AND any of the
   other chosen tags. tagsIn: the chosen tags some item in the lists still has. tagUI paints the Filter button (badge) and the line that says
   what is filtered. tagSheet opens the sheet. */
function tagMatch(tags,pick){ if(!pick||!pick.length) return true; const has=new Set((tags||[]).map(normText)), m=pick.filter(isMonthTag), r=pick.filter(t=>!isMonthTag(t)); return [m,r].every(g=>!g.length||g.some(t=>has.has(normText(t)))); }
function tagsIn(lists,pick){ if(!pick||!pick.length) return []; const s=new Set(); (lists||[]).forEach(l=>(l||[]).forEach(t=>s.add(normText(t)))); return pick.filter(t=>s.has(normText(t))); }
function tagUI(btn,line,pick,any){ const n=pick.length;
  if(btn){ btn.hidden=!any; btn.innerHTML=ICON.filter+'<span>Filter</span>'+(n?`<i class="tf-n">${n}</i>`:''); btn.setAttribute('aria-label',n?'Filter by tag, '+n+' on':'Filter by tag'); btn.classList.toggle('on',!!n); }
  if(line){ line.hidden=!n||!any; line.innerHTML=n?`<button type="button" class="tf-what" data-tf-open aria-label="Change the filter: ${esc(pick.join(', '))}">${TAG_ICON}<span>${pick.map(t=>`<bdi>${esc(t)}</bdi>`).join(' · ')}</span></button><button type="button" class="tf-x" data-tf-clear aria-label="Clear the filter" title="Clear the filter">${ICON.close}</button>`:''; } }
function tagSheet(o){ return lazy('tagfilter').then(T=>T.open(Object.assign({isPast:t=>pastMonthTag(t),dialog,esc,haptic,icons:ICON,normText,isMonth:isMonthTag,monthKey:MONTH_KEY},o)),()=>{ if(o.fail) o.fail(); }); }
/* where a brand template sits: its own `folder`, else its category's folder (kit templateCats[].folder, or a category named like a
   folder: restock, story, post), else by tool / shape. A category that is not a folder (a season, a pack, Highlights) becomes a tag. */
function tplPlace(B,o){ o=o||{}; const c=((B&&B.templateCats)||[]).find(x=>x&&x.id===o.cat);
  const f=(o.folder&&folderFor(B,o.folder))||(c&&c.folder&&folderFor(B,c.folder))||(o.cat&&folderFor(B,o.cat))||null;
  const lbl=o.catLabel||(c&&c.label)||'', tags=[...(o.tags||[])]; if(lbl&&!folderFor(B,lbl)) tags.push(lbl);
  return {folder:f?f.name:folderGuess(B,o.tool,o.format),tags:cleanTags(tags)}; }
/* Recent templates (per phone and brand): used + favourites, most used first, then the latest. Ids: 'p:' preset, 't:' Create
   template, 'team:' team template, 'r:' reel. tplUse(id) counts one use (Templates page, search, Create's picker). */
const TPL_K=(k,b)=>'studio:tpl'+k+':'+(b||(BRAND&&BRAND.id)||'');
const idsAt=k=>{ const v=store(k); return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x):[]; };
function tplUse(id,b){ if(!id) return; id=String(id); store(TPL_K('Recent',b),[id,...idsAt(TPL_K('Recent',b)).filter(x=>x!==id)].slice(0,24));
  const n=store(TPL_K('Uses',b)), m=n&&typeof n==='object'&&!Array.isArray(n)?n:{}; m[id]=(+m[id]||0)+1; store(TPL_K('Uses',b),m); }
function tplRecent(max,b){ const r=idsAt(TPL_K('Recent',b)), f=idsAt(TPL_K('Fav',b)), n=store(TPL_K('Uses',b))||{}, at=id=>{ const i=r.indexOf(id); return i<0?r.length+f.indexOf(id):i; };
  return [...new Set([...r,...f])].sort((x,y)=>(+n[y]||0)-(+n[x]||0)||at(x)-at(y)).slice(0,max||10); }
Object.assign(FOLD,{tagMatch,tagsIn,tagUI,tagSheet,tplPlace,tplUse,tplRecent});
/* ---------- /bsr-tpl ---------- */
/* ---------- tools (for the hub and for opening saved designs) ---------- */
/* the hub lists tools in this order, under their group's heading: the most used first */
const TOOL_GROUPS={story:'Stories',post:'Posts and covers',free:'Make anything'};
/* what a tool makes, for the Saved page's quick filters (an Offer is a story-sized picture) */
const TOOLS={
  'restock':{title:'Restock',blurb:'The cans, back in stock',quick:'Photos of the cans',queue:true,qi:1,group:'story',type:'story',keys:'available again stock flavours button'},
  'photo-story':{title:'Photo story',blurb:'One tall photo, full screen',quick:'Tall photos',queue:true,qi:2,group:'story',type:'story',keys:'picture single headline logo'},
  'collage':{title:'Collage',blurb:'2 to 9 photos in a grid',quick:'2 to 9 photos',multi:true,qi:3,group:'story',type:'story',keys:'grid mosaic several pictures scattered prints'},
  'new-place':{title:'New place',blurb:'A new sale point',quick:'A photo of the new place',group:'story',type:'story',keys:'shop store location map opening place name pin'},
  'split':{title:'Two-photo split',blurb:'Close-up on top, wide below',group:'story',type:'story',keys:'two pictures half words cut'},
  'cinematic':{title:'Cinematic bars',blurb:'Wide photo, black bars',quick:'A wide photo, shown whole',group:'story',type:'story',keys:'film movie wide letterbox whole text'},
  'offer':{title:'Offer',blurb:'Discount tiles and dates',quick:'A product photo for the offer',group:'post',type:'story',keys:'sale deal promo price percent product photo button'},
  'carousel':{title:'Carousel',blurb:'Slides with page dots',quick:'Up to 10 photos',multi:true,max:10,qi:4,group:'post',type:'post',keys:'slides swipe feed post 1080×1350 several'},
  'highlight':{title:'Highlight covers',blurb:'Round, for your profile',quick:'Up to 12 photos',multi:true,max:12,qi:5,group:'post',type:'highlight',keys:'circle icons profile story icon word photo'},
  'create':{title:'Create',blurb:'From a template or blank',group:'free',type:'free',keys:'design blank free templates canvas element pages'},
  'video':{title:'Video editor',blurb:'Reels: words, sound, MP4',group:'free',type:'video',keys:'reel reels video coded change save mp4 movie animation motion sound music audio mixer edit'},
  'board':{title:'Board',blurb:'A free canvas',group:'free',type:'free',keys:'canvas figma canva free frames artboard layers print mm pdf svg whiteboard moodboard'}   /* bsr-board */
};
/* bc-hub: one line icon per tool, the one source for every list of tools (Home, All tools, +, search, unfinished work): a 24 box, one
   stroke width. The soft accent behind it comes from the CSS (.tl-ic[data-tool]). */
const TOOL_ICONS={
  'restock':'<ellipse cx="12" cy="4.4" rx="4.6" ry="1.5"/><path d="M7.4 4.4 6 7.3v10.6l1.5 2.7c2.7 1 6.3 1 9 0l1.5-2.7V7.3l-1.4-2.9"/><path d="M6 7.3c3.7 1.3 8.3 1.3 12 0"/><path d="M6 17.6c3.7 1.3 8.3 1.3 12 0"/>',
  'photo-story':'<rect x="5" y="2.5" width="14" height="19" rx="3"/><circle cx="14.5" cy="8" r="1.6"/><path d="m5.2 17.5 4.3-4.6 3.2 3.2 1.8-1.7 4.3 4"/>',
  'collage':'<rect x="3" y="3" width="8" height="10.5" rx="1.8"/><rect x="14" y="3" width="7" height="6" rx="1.8"/><rect x="14" y="12" width="7" height="9" rx="1.8"/><rect x="3" y="16.5" width="8" height="4.5" rx="1.8"/>',
  'new-place':'<path d="M12 21.5s7-6.2 7-11.7a7 7 0 0 0-14 0c0 5.5 7 11.7 7 11.7z"/><circle cx="12" cy="9.7" r="2.5"/>',
  'split':'<rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M2.5 12h19"/>',
  'cinematic':'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M2.5 8.5h19M2.5 15.5h19"/>',
  'offer':'<path d="M11.5 3H5a2 2 0 0 0-2 2v6.5a2 2 0 0 0 .6 1.4l7.7 7.7a2 2 0 0 0 2.8 0l6.5-6.5a2 2 0 0 0 0-2.8l-7.7-7.7a2 2 0 0 0-1.4-.6z"/><circle cx="7.8" cy="7.8" r="1.3"/><path d="m11 15.5 4.5-4.5"/>',
  'carousel':'<rect x="6.5" y="3" width="11" height="14" rx="2.5"/><path d="M2.5 6v8M21.5 6v8"/><path d="M9 21h.01M12 21h.01M15 21h.01"/>',
  'highlight':'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/>',
  'create':'<path d="M12.5 4H6a2.5 2.5 0 0 0-2.5 2.5V18A2.5 2.5 0 0 0 6 20.5h11.5A2.5 2.5 0 0 0 20 18v-6.5"/><path d="M18 3.2a2 2 0 0 1 2.8 2.8l-8.3 8.3-3.7.9.9-3.7z"/>',
  'video':'<rect x="2.5" y="4.5" width="19" height="15" rx="4"/><path d="m10 8.8 5.2 3.2-5.2 3.2z"/>',
  'board':'<path d="M2.5 3.5h19"/><path d="M4.5 3.5v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-10"/><path d="M12 15.5v2M8 21.5l4-4 4 4"/>',
  'series':'<rect x="3.5" y="10" width="17" height="11" rx="2.5"/><path d="M6 6.5h12M8.5 3h7"/>',   /* not a tool: Home's Series button */
  'all':'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><path d="M17 13.5v7M13.5 17h7"/>'
};
const toolIc=id=>`<span class="tl-ic" data-tool="${id}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${TOOL_ICONS[id]||TOOL_ICONS.create}</svg></span>`;
const toolPage=id=>ROOT+'tools/'+id+'.html';
/* campaigns were retired (r6-saved, archive/campaigns): these stay so callers keep working and return the recipe unchanged */
async function campaignRecipe(d){ return d&&d.recipe; }
const campaignStamp=(tool,r)=>r;

/* ---------- Pinned tools: the home page shows only the tools pinned on this device; All tools has every tool.
   Kept on the device (localStorage), not with the team login, so each phone has its own home. A new device starts with Restock;
   a device that used Studio before pins came keeps its Start-from-a-photo tools, so those stay one tap away. ---------- */
const PINS_KEY='studio:pins', DEFAULT_PINS=['restock'];
function usedBefore(){ try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i)||''; if(k.startsWith('studio:')&&!/^studio:(look|pins|recentSearches|welcome|tileTipN)$/.test(k)) return true; } }catch(_){} return false; }
function getPins(){ let p=store(PINS_KEY);
  if(!Array.isArray(p)){ p=usedBefore()?Object.keys(TOOLS).filter(id=>TOOLS[id].quick&&TOOLS[id].qi<=3):DEFAULT_PINS; store(PINS_KEY,p); }
  return p.filter(id=>TOOLS[id]); }
/* pins keep the order you set: a new pin goes last; in All tools the pinned tools sit on top and you drag them into order (since 1.5.0) */
function setPin(id,on){ const p=getPins().filter(t=>t!==id); if(on) p.push(id); store(PINS_KEY,p); return !!on; }
function movePin(id,to){ const p=getPins(), i=p.indexOf(id); if(i<0) return p; to=Math.max(0,Math.min(p.length-1,to)); if(to!==i){ p.splice(i,1); p.splice(to,0,id); store(PINS_KEY,p); store('studio:pinsManual',1); } return p; }
/* bsr-home (3.54.0): Home's tiles put your regulars first: pinned tools by how often they are opened on this device (studio:toolUse),
   until you drag them into your own order in All tools (studio:pinsManual), which then always wins */
const toolUse=()=>store('studio:toolUse')||{};
function useTool(id){ const u=toolUse(); u[id]=(u[id]||0)+1; store('studio:toolUse',u); }
function homePins(){ const p=getPins(); if(store('studio:pinsManual')) return p; const u=toolUse(); return p.map((id,i)=>[id,i]).sort((a,b)=>(u[b[0]]||0)-(u[a[0]]||0)||a[1]-b[1]).map(x=>x[0]); }

/* ---------- the look: motion, soft depth and one bold accent (the "fresh look", the default for everyone since 0.7.0) ---------- */
const fresh=()=>true;
/* smooth page changes: pages fade into each other where the browser can (cross-page view transitions: each page's <head> opts in
   with @view-transition, it has to be in the HTML); elsewhere the new page fades in */
(function(){ try{ localStorage.removeItem('studio:look'); }catch(_){}   // the old per-device preview switch
  document.documentElement.classList.toggle('no-vt',!('onpagereveal' in window));
  /* r6: a page change cut short (Back while the fade still runs) rejects the transition's promises; that is fine, never an error */
  const quiet=e=>{ const t=e.viewTransition; if(t){ t.ready&&t.ready.catch(()=>{}); t.finished&&t.finished.catch(()=>{}); t.updateCallbackDone&&t.updateCallbackDone.catch(()=>{}); } };
  addEventListener('pagereveal',quiet); addEventListener('pageswap',quiet); })();
/* haptics: a short buzz on Android; on iPhone (iOS 18+) the system switch tick, which is the only haptic Safari allows */
let hapEl=null;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
/* bsr-settings (3.51.0): Settings → App → Haptics, per device (on unless switched off) */
const hapticsOn=()=>{ try{ return localStorage.getItem('studio:haptics')!=='0'; }catch(_){ return true; } };
const hapticsSet=on=>{ try{ if(on) localStorage.removeItem('studio:haptics'); else localStorage.setItem('studio:haptics','0'); }catch(_){} };
function haptic(kind){
  if(!hapticsOn()) return;
  try{ if(navigator.vibrate){ navigator.vibrate(kind==='success'?[12,70,22]:kind==='warn'?[30,60,30]:8); return; } }catch(_){}
  if(!isIOS()) return;
  if(!hapEl){ hapEl=document.createElement('label'); hapEl.setAttribute('aria-hidden','true'); hapEl.style.cssText='position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'; hapEl.innerHTML='<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(hapEl); }
  hapEl.click(); if(kind==='success') setTimeout(()=>hapEl&&hapEl.click(),110); }
/* a satisfying "saved": a check that pops over the preview with a soft ring, plus a haptic */
function celebrate(){ haptic('success');
  const host=document.querySelector('.phone')||document.querySelector('.cr-stage')||document.body, b=document.createElement('div');
  b.className='save-burst'+(host===document.body?' fixed':''); { const w=host===document.body?innerWidth:host.clientWidth, h=host===document.body?innerHeight:host.clientHeight; b.style.setProperty('--sb',Math.round(Math.max(56,Math.min(104,Math.min(w,h)*.6)))+'px'); }   /* 2.4.0: sized to the preview, so the tick is always a circle */ b.setAttribute('aria-hidden','true'); b.innerHTML='<span class="sb-ring"></span><span class="sb-dot"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>';
  host.appendChild(b); setTimeout(()=>b.remove(),1500); }

/* ---------- fonts: the brand's fonts first (used by default), then a hand-picked list ---------- */
const MORE_FONTS=[
  {family:'Tajawal',wt:'800',w:'500;800'},{family:'Almarai',wt:'800',w:'400;800'},{family:'Changa',wt:'800',w:'500;800'},
  {family:'El Messiri',wt:'700',w:'600;700'},{family:'Reem Kufi',wt:'700',w:'500;700'},{family:'Noto Kufi Arabic',wt:'800',w:'600;800'},
  {family:'Readex Pro',wt:'700',w:'500;700'},{family:'Marhey',wt:'700',w:'500;700'},{family:'Lemonada',wt:'700',w:'500;700'},{family:'Amiri',wt:'700',w:'400;700'}
];
function brandFonts(){ const f=BRAND.fonts; return f.choices||[{family:f.display,wt:''},{family:f.body,wt:'800'}]; }
function fontInfo(fam){ return brandFonts().find(x=>x.family===fam)||MORE_FONTS.find(x=>x.family===fam)||null; }
/* A Google Fonts <link> must be in before document.fonts.load() can find its font: until then load() finds no font face,
   resolves at once with nothing, and the drawing quietly uses a fallback font (1.41.0: a Save on a busy device came out with
   the headline in the system font). fontLink() marks the link when it has loaded or failed; sheetIn() waits for that. */
function fontLink(href,key,val){ const l=document.createElement('link'); l.rel='stylesheet'; l.dataset[key]=val; l.href=href;
  const end=()=>{ l.dataset.in='1'; }; l.addEventListener('load',end,{once:true}); l.addEventListener('error',end,{once:true}); document.head.appendChild(l); return l; }
function sheetIn(link,ms){ return new Promise(r=>{ if(!link||link.dataset.in) return r(); try{ if(link.sheet) return r(); }catch(_){ return r(); }
  const t=setTimeout(r,ms); const end=()=>{ clearTimeout(t); r(); }; link.addEventListener('load',end,{once:true}); link.addEventListener('error',end,{once:true}); }); }
/* before a picture is drawn for keeps (Save, Save pictures): every font stylesheet in, then every face of the families it uses
   loaded, then nothing still loading. One 12 s cap for all three steps, so an offline device still saves (with whatever fonts it has). */
async function fontsReady(fams,ms){ const end=Date.now()+(ms||12000), left=()=>Math.max(0,end-Date.now()), cap=p=>Promise.race([p,new Promise(r=>setTimeout(r,left()))]), bare=f=>String(f||'').replace(/["']/g,'').trim();
  try{
    await cap(Promise.all([...document.querySelectorAll('link[data-brand-fonts],link[data-font]')].map(l=>sheetIn(l,left()))));
    const want=new Set([...fams].map(bare).filter(Boolean));
    await cap(Promise.all([...document.fonts].filter(f=>want.has(bare(f.family))&&f.status!=='loaded').map(f=>f.load().catch(()=>{}))));
    if(document.fonts.ready) await cap(document.fonts.ready);
  }catch(_){}
}
/* saved-versions (mega): covers. A cover that is missing, or one flat colour (the old thumb filled black before a photo had decoded), is redrawn
   the next time the design opens: coverFlat(blob) tells, healCover(C,d,make) redraws and stores it quietly with C.setThumb when the new picture is not flat itself. */
async function coverFlat(blob){
  if(!blob) return true;
  try{ const bm=await createImageBitmap(blob), c=document.createElement('canvas'); c.width=24; c.height=32; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(bm,0,0,24,32); if(bm.close) bm.close();
    const dd=x.getImageData(0,0,24,32).data; let mn=255,mx=0; for(let i=0;i<dd.length;i+=4){ const l=dd[i]*.3+dd[i+1]*.59+dd[i+2]*.11; if(l<mn) mn=l; if(l>mx) mx=l; } c.width=c.height=0; return mx-mn<14; }
  catch(_){ return true; }   // it does not even decode: a broken cover
}
async function healCover(C,d,make){
  try{ if(!C||!C.setThumb||!d) return false; let old=null; if(d.thumb_path){ try{ old=await C.download(d.thumb_path); }catch(_){} }
    if(old&&!(await coverFlat(old))) return false;
    const nb=await make(); if(!nb||await coverFlat(nb)) return false; await C.setThumb(d.id,nb); return true; }
  catch(_){ return false; }
}
/* 2.5.3 (owner: "there's still a duplication issue"): before a save makes a NEW design, look for a saved design of this tool with the
   same name. An explicit "Save as a copy" quietly gets a "(copy)" name; any other new save asks: update the saved one, keep both, or cancel.
   Returns {mode:'new'|'update'|'cancel', id?, name?}. exceptId: the design open now (its own name is not a clash for an update). */
async function sameNameCheck(C,brand,tool,name,exceptId,explicitCopy,auto){
  if(!C||!C.designsNamed||!String(name||'').trim()) return {mode:'new'};
  const named=async n=>{ try{ return await C.designsNamed(brand,tool,n); }catch(_){ return []; } };
  const copyName=async()=>{ let c=name+' (copy)', k=2; while(k<30&&(await named(c)).length) c=name+' (copy '+(k++)+')'; return c; };
  const all=await named(name);
  if(explicitCopy) return all.length?{mode:'new',name:await copyName()}:{mode:'new'};
  /* 2.13.0 (team: three shops in a row each asked "already in Saved"): an automatic name nobody typed ("Restock – 15 Nov") is not a
     clash the person chose, so a new design quietly takes the next free number: "Restock – 15 Nov · 2", "· 3"… A typed name still asks. */
  if(auto&&all.some(x=>x.id!==exceptId)){ let k=2, c=name+' · 2'; while(k<60&&(await named(c)).length) c=name+' · '+(++k); return {mode:'new',name:c}; }
  const same=all.filter(x=>x.id!==exceptId); if(!same.length) return {mode:'new'};
  return await new Promise(res=>{ let v={mode:'cancel'};
    const d=dialog(`<div class="dlg-body"><h3 dir="auto">“${esc(name)}” is already in Saved</h3><p class="small">Update that saved design with this one, or keep both?</p>
      <div class="dlg-actions col"><button type="button" class="btn" id="snUpd">Update the saved one</button><button type="button" class="btn ghost" id="snNew">Keep both</button><button type="button" class="link" id="snNo">Cancel</button></div></div>`);
    d.querySelector('#snUpd').onclick=()=>{ v={mode:'update',id:same[0].id}; d.close(); };
    d.querySelector('#snNew').onclick=async()=>{ v={mode:'new',name:await copyName()}; d.close(); };
    d.querySelector('#snNo').onclick=()=>d.close();
    d.addEventListener('close',()=>res(v)); }); }
const FONT_READY=new Set();
async function ensureFont(fam){
  if(!fam||FONT_READY.has(fam)) return; const f=MORE_FONTS.find(x=>x.family===fam);
  if(f&&!document.querySelector(`link[data-font="${fam}"]`)) fontLink('https://fonts.googleapis.com/css2?family='+encodeURIComponent(fam).replace(/%20/g,'+')+':wght@'+f.w+'&display=swap','font',fam);
  const info=fontInfo(fam)||{wt:''}, sample=BRAND&&BRAND.lang==='ar'?'نص عربي':'Text';
  const loads=async()=>{ await sheetIn(document.querySelector(`link[data-font="${fam}"]`)||document.querySelector('link[data-brand-fonts]'),5000);   // the stylesheet first
    await document.fonts.load((info.wt?info.wt+' ':'')+'64px "'+fam+'"',sample); };
  try{ await Promise.race([loads(),new Promise(r=>setTimeout(r,5000))]); }catch(_){}
  FONT_READY.add(fam);
}

/* ---------- icons (inline SVG, follow the text colour) ---------- */
const svg=(d,w)=>`<svg width="${w||22}" height="${w||22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CAL_SVG='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 10h18"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/></svg>';
const IDEA_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/></svg>';
const GOAL_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>';
const ICON={
  cloudok:svg('<path d="M17.5 19H7a5 5 0 1 1 1.1-9.9A6 6 0 0 1 19.6 11 4 4 0 0 1 17.5 19z"/><path d="m9.5 14 2 2 3.5-4"/>'),   // 2.67.0 Check team saving
  camera:svg('<path d="M14.5 4h-5L7.5 6.5H5A2 2 0 0 0 3 8.5v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2.5z"/><circle cx="12" cy="13" r="3.5"/>'),
  undo:svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redo:svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
  photo:svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),
  text:svg('<path d="M4 7V5h16v2"/><path d="M9 19h6"/><path d="M12 5v14"/>'),
  style:svg('<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a6 6 0 0 0 6-6c0-4.9-4.5-8.6-10-8.6z"/>'),
  layers:svg('<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>'),
  download:svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  share:svg('<path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
  device:svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',20),
  users:svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.3a6.5 6.5 0 0 1 3.5 5.7"/>',20),
  bookmark:svg('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',20),
  check:svg('<path d="M20 6 9 17l-5-5"/>',24),
  bell:svg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  rotate:svg('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>',20),
  size:svg('<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',20),
  drop:svg('<path d="M12 2.7s6 6.4 6 11.3a6 6 0 0 1-12 0c0-4.9 6-11.3 6-11.3z"/>',20),
  font:svg('<path d="M4 20 10 4h1l6 16"/><path d="M6.5 14h8"/><path d="M17 20h4"/>',20),
  grid:svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',20),
  more:svg('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',20),
  igframe:svg('<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M5 6.5h14"/><path d="M8 18h6"/><circle cx="8" cy="4.3" r=".6" fill="currentColor"/>'),
  repeat:svg('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
  magnet:svg('<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>',18),
  plus:svg('<path d="M12 5v14M5 12h14"/>'),
  shapes:svg('<circle cx="7.5" cy="7.5" r="4.5"/><rect x="12" y="12" width="9" height="9" rx="2"/>',20),
  back:svg('<path d="m15 18-6-6 6-6"/>'),
  close:svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  next:svg('<path d="m9 18 6-6-6-6"/>'),
  trash:svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 15h10l1-15"/>',20),
  search:svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',20),
  star:svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',22),
  starFill:'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  clock:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',18),
  sparkle:svg('<path d="M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z"/><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/>',20),
  template:svg('<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18"/><path d="M9 9v12"/>',20),
  user:svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',20),
  crown:svg('<path d="M3 7l4 4 5-6 5 6 4-4-2 11H5z"/><path d="M5 21h14"/>',20),   /* 2.15.0: I'm the owner (it shared Experimental's flask) */
  flag:svg('<path d="M5 22V4"/><path d="M5 4h12l-2 4 2 4H5"/>',20),   /* 2.15.0: Previews (it shared What's new's sparkle) */
  idcard:svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0"/><path d="M15 10h3M15 14h3"/>',20),   /* 2.10.0: Who's using (it shared Sign in's icon) */
  look:svg('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',20),
  lab:svg('<path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',20),
  install:svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 7v7"/><path d="m9 11 3 3 3-3"/>',20),
  home:svg('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  folder:svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',18),
  paint:svg('<rect x="2" y="2" width="16" height="6" rx="2"/><path d="M10 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="8" y="16" width="4" height="6" rx="1"/>',20),
  copy:svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',20),
  pencil:svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',20),
  list:svg('<rect x="3" y="4" width="5" height="5" rx="1"/><path d="M11 6.5h10"/><rect x="3" y="15" width="5" height="5" rx="1"/><path d="M11 17.5h10"/>',20),
  move:svg('<path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/>',20),
  grip:svg('<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',22),
  filter:svg('<path d="M4 6.5h16"/><path d="M7 12h10"/><path d="M10 17.5h4"/>',18),   /* bc-hub */
  sort:svg('<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',18),
  up:svg('<path d="m18 15-6-6-6 6"/>',22), down:svg('<path d="m6 9 6 6 6-6"/>',22),
  flip:svg('<path d="m3 7 5 5-5 5V7"/><path d="m21 7-5 5 5 5V7"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/>',20),
  centerX:svg('<path d="M12 2v20"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="7" y="14" width="10" height="4" rx="1"/>',20),
  centerY:svg('<path d="M2 12h20"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="7" width="4" height="10" rx="1"/>',20),
  settings:svg('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  play:svg('<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',20),
  swap:svg('<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',18),
  shuffle:svg('<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h2a4 4 0 0 0 3.3-1.7l5.4-8.6A4 4 0 0 1 16 6h6"/><path d="M2 6h2a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6a4 4 0 0 1-3.3-1.8l-.4-.4"/>',18)
};

/* ---------- assets: brand files (logo, can cut-outs, stickers) from the brand kit + built-in shapes ----------
   Shapes are drawn in a 200×200 box (or the size given) so they stay sharp at any size and take any brand colour. */
const SHAPES=[
  {id:'shape:panel',label:'Rounded panel',w:860,h:900,free:true,radius:56,color:'panel',path(c,w,h,r){ rr(c,0,0,w,h,r); }},
  {id:'shape:rect',label:'Rectangle',w:400,h:300,free:true,radius:0,path(c,w,h,r){ rr(c,0,0,w,h,r); }},
  {id:'shape:organic',label:'Blob',w:600,h:520,color:'blob',path(c){ c.moveTo(318,12); c.bezierCurveTo(452,0,588,92,598,236); c.bezierCurveTo(608,372,520,506,360,516); c.bezierCurveTo(214,526,40,470,8,326); c.bezierCurveTo(-22,186,120,24,318,12); c.closePath(); }},
  {id:'shape:circle',label:'Circle',w:200,h:200,path(c){ c.arc(100,100,100,0,Math.PI*2); }},
  {id:'shape:blob',label:'Soft box',w:240,h:200,radius:70,path(c,w,h,r){ rr(c,0,0,240,200,r); }},
  {id:'shape:badge',label:'Badge',w:200,h:200,path(c){ for(let i=0;i<32;i++){ const a=i/32*Math.PI*2-Math.PI/2, r=i%2?86:100; c.lineTo(100+Math.cos(a)*r,100+Math.sin(a)*r); } c.closePath(); }},
  {id:'shape:ring',label:'Ring',w:200,h:200,path(c){ c.arc(100,100,100,0,Math.PI*2); c.moveTo(184,100); c.arc(100,100,84,0,Math.PI*2,true); }},
  {id:'shape:arrow',label:'Arrow',w:240,h:120,path(c){ c.moveTo(0,46); c.lineTo(160,46); c.lineTo(160,8); c.lineTo(240,60); c.lineTo(160,112); c.lineTo(160,74); c.lineTo(0,74); c.closePath(); }},
  {id:'shape:underline',label:'Underline',w:300,h:40,line:14,path(c){ c.moveTo(6,30); c.quadraticCurveTo(150,-6,294,24); }},
  {id:'shape:sparkle',label:'Sparkle',w:200,h:200,path(c){ c.moveTo(100,0); c.quadraticCurveTo(112,88,200,100); c.quadraticCurveTo(112,112,100,200); c.quadraticCurveTo(88,112,0,100); c.quadraticCurveTo(88,88,100,0); c.closePath(); }},
  {id:'shape:line',label:'Line',w:300,h:12,radius:6,path(c,w,h,r){ rr(c,0,0,300,12,r); }}
];
/* draw a shape filling a w×h box: fill colour ('none' = no fill), optional outline colour + width, corner radius */
function drawShape(c,a,w,h,fill,o){
  o=o||{}; const r=o.r!=null?o.r:(a.radius||0);
  if(a.draw){ c.save(); c.scale(w/a.w,h/a.h); a.draw(c,fill&&fill!=='none'?fill:(a.emoji?null:'#000')); c.restore(); return; }   // a sticker (assets/stickers.js); an emoji with no colour keeps its own
  c.save(); c.beginPath();
  if(a.free) a.path(c,w,h,r); else { c.scale(w/a.w,h/a.h); a.path(c,a.w,a.h,r); }
  c.restore();
  if(a.line){ c.lineWidth=a.line*w/a.w; c.lineCap='round'; c.strokeStyle=fill&&fill!=='none'?fill:'#000'; c.stroke(); return; }
  if(fill&&fill!=='none'){ c.fillStyle=fill; c.fill(); }
  if(o.stroke&&o.sw>0){ c.lineWidth=o.sw; c.lineJoin='round'; c.strokeStyle=o.stroke; c.stroke(); }
}
const ASSET_IMG=new Map();   // ref -> {img} | {missing:true} | Promise
function brandAssets(){ return (BRAND&&BRAND.assets)||[]; }
function brandTextFills(){ return (BRAND&&BRAND.textFills)||[]; }
function listedAssets(){ return brandAssets().filter(a=>!a.hidden); }   // hidden: loads by id (template backgrounds) but is never offered in a picker
const stickerList=()=>window.STUDIO_STICKERS||[];   // assets/stickers.js, loaded by tool()
/* Emoji stickers' shapes (tools/highlight-emoji.js, ~20 KB) load only when needed (1.33.0): the Sticker sheet opens (or the
   Layers sheet, so it is ready by the tap), or a design, draft or undo step has an emoji sticker. Highlight covers load the file
   themselves. Save and the hidden render frame wait for it through assetsHD(), so a picture never misses an emoji. */
let EMOJI_P=null;
const hasEmojiStickers=()=>stickerList().some(s=>s.emoji);
const usesEmoji=pages=>(pages||[]).some(pp=>(pp&&pp.extras||[]).some(x=>/^sticker:emoji-/.test(x&&x.ref||'')));
function emojiStickers(){
  if(hasEmojiStickers()) return Promise.resolve(true);
  if(!EMOJI_P) EMOJI_P=(window.HL_EMOJI?Promise.resolve():loadScript(ROOT+'tools/highlight-emoji.js'))
    .then(()=>{ if(window.addEmojiStickers) window.addEmojiStickers(); return hasEmojiStickers(); },()=>{ EMOJI_P=null; return false; });
  return EMOJI_P;
}
/* r3-assets: team assets (pictures the team added) are layers with ref 'team:<id>'. A layer also keeps path + name, so a design opens
   even after the row is removed from the library; opening a draft/design/render registers them here before anything draws. */
const TEAM_ASSETS=new Map();
function teamDef(ref,path,name,prevPath){ if(!ref||!path||!String(ref).startsWith('team:')) return null; const old=TEAM_ASSETS.get(ref);
  if(!old||old.path!==path||(name&&old.label!==name)){ TEAM_ASSETS.set(ref,{id:ref,label:name||(old&&old.label)||'Team asset',group:'Team',team:true,file:path,path,prevPath:prevPath||(old&&old.prevPath)||path.replace(/full(-[a-z0-9]+)?\.png$/i,'prev$1.png')}); } return TEAM_ASSETS.get(ref); }
/* 3.23.0: a team asset's picture can be edited later; each picture has its own files (full-<v>.png), and its layers a ref with the version
   (team:<id>~<v>), so a design keeps the picture it was made with and two versions never share a cached image. Pictures from before keep team:<id>. */
function teamRef(r){ const m=/full-([a-z0-9]+)\.png$/i.exec(r&&r.path||''); return 'team:'+(r&&r.id)+(m?'~'+m[1]:''); }
const teamImg=async p=>{ const C=await cloud(); const b=await C.download(p); if(!b) throw new Error('missing'); const u=URL.createObjectURL(b); try{ return await load(u); } finally{ setTimeout(()=>URL.revokeObjectURL(u),30000); } };   // a blob URL is never cross-origin, so the canvas stays clean
function assetDef(ref){ return (TEAM_ASSETS.get(ref))||SHAPES.find(x=>x.id===ref)||(String(ref).startsWith('sticker:')&&stickerList().find(x=>x.id===ref))||brandAssets().find(x=>x.id===ref)||(BRAND&&BRAND.aliases&&BRAND.aliases[ref]&&brandAssets().find(x=>x.id===BRAND.aliases[ref]))||null; }
function assetUrl(a){ return BRAND.base+a.file; }
function assetPrevUrl(a){ return BRAND.base+(a.prev||a.file); }   // light copy for tiles and previews (falls back to the HD file)
function loadAsset(ref){
  let hit=ASSET_IMG.get(ref); if(hit&&hit.missing&&hit.retry&&Date.now()>hit.retry){ ASSET_IMG.delete(ref); hit=null; }
  if(hit) return hit.then?hit:Promise.resolve(hit);
  const a=assetDef(ref); if(!a||!a.file){ return Promise.resolve(null); }
  const T=!!a.team, ld=T?teamImg:load, hdSrc=T?a.path:assetUrl(a), pvSrc=T?a.prevPath:assetPrevUrl(a), hasPrev=T?!!a.prevPath:a.prev;
  const hd=()=>ld(hdSrc).then(img=>{ const v={img,hd:true}; ASSET_IMG.set(ref,v); return v; }).catch(()=>{ const v={missing:true}; if(T) v.retry=Date.now()+8000; ASSET_IMG.set(ref,v); return v; });   // a team file that was offline is tried again by the next load, a few seconds later
  /* a light copy first (a.prev) so the can shows at once; the HD file loads behind it and takes over. Saving waits for it. */
  const p=hasPrev?ld(pvSrc).then(img=>{ const v={img,hd:false}; ASSET_IMG.set(ref,v);
      ASSET_HD.set(ref,hd().then(h=>{ if(h&&h.missing) ASSET_IMG.set(ref,v); else if(onAssetLoad) onAssetLoad(); return h; })); return v; }).catch(hd):hd();
  ASSET_IMG.set(ref,p); return p;
}
const ASSET_HD=new Map();   // ref -> promise of the HD file (only for assets that have a light copy)
const assetsHD=()=>Promise.all([...ASSET_HD.values(),EMOJI_P]);   // + the emoji shapes, while they load
/* 2.69.0: the same wait with words ("Getting the HD pictures · 1 of 2…") and a limit; resolves false when they have not all arrived in time */
const HD_WAIT=()=>+(window.STUDIO_HD_WAIT||60000);
async function hdWait(say){ const list=[...ASSET_HD.values()]; let got=0; const n=list.length;
  const tell=()=>say(n>1&&got<n?'Getting the HD pictures · '+got+' of '+n+'…':'Getting the HD pictures…'); tell();
  list.forEach(p=>Promise.resolve(p).then(()=>{ got++; tell(); },()=>{ got++; tell(); }));
  let t=0; const all=Promise.all([...list,EMOJI_P]).then(()=>true,()=>true);
  const r=await Promise.race([all,new Promise(res=>{ t=setTimeout(()=>res(false),HD_WAIT()); })]); clearTimeout(t); return r; }
const TINTS=new Map();
/* 3.27.0: a team picture in one colour (a partner's black or white logo, an icon) can take any colour on the design, like the brand logo.
   Judged once per picture from a small copy: nearly all of its solid pixels share one colour (edges and see-through pixels don't count). */
const MONO=new WeakMap();
function monoOf(im){
  if(!im||!im.width) return false; if(MONO.has(im)) return MONO.get(im);
  let r=false;
  try{ const k=Math.min(1,128/Math.max(im.width,im.height)), w=Math.max(1,Math.round(im.width*k)), h=Math.max(1,Math.round(im.height*k));
    const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,w,h);
    const d=x.getImageData(0,0,w,h).data; c.width=c.height=0; let n=0,mr=0,mg=0,mb=0;
    for(let i=0;i<d.length;i+=4) if(d[i+3]>=200){ n++; mr+=d[i]; mg+=d[i+1]; mb+=d[i+2]; }
    if(n>=24){ mr/=n; mg/=n; mb/=n; let near=0;
      for(let i=0;i<d.length;i+=4) if(d[i+3]>=200){ const a=d[i]-mr,b=d[i+1]-mg,e=d[i+2]-mb; if(a*a+b*b+e*e<=48*48) near++; }
      r=near/n>=.94; }
  }catch(_){ r=false; }
  MONO.set(im,r); return r;
}
function tinted(img,color){ const key=color; let m=TINTS.get(img); if(!m){ m={}; TINTS.set(img,m); } if(m[key]) return m[key];
  const c=document.createElement('canvas'); c.width=img.width; c.height=img.height; const x=c.getContext('2d'); x.drawImage(img,0,0); x.globalCompositeOperation='source-in'; x.fillStyle=color; x.fillRect(0,0,c.width,c.height); return m[key]=c; }

/* ---------- small IndexedDB store for draft photos (they're too big for localStorage) ---------- */
const idb={
  db:null,
  open(){ if(this.db) return this.db; this.db=new Promise((res,rej)=>{ const r=indexedDB.open('studio',1); r.onupgradeneeded=()=>r.result.createObjectStore('files'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); return this.db; },
  /* 3.47.0: a write the phone refuses (storage full: the transaction ABORTS, it never "errors") or a store that never answers (an
     iPhone bug) used to leave the caller waiting for ever; now it gives null after 15 s at most, and lastErr says why (full() = no room) */
  lastErr:'',
  async tx(mode,fn,ms){ let tm=0; try{ const db=await Promise.race([this.open(),new Promise((_,rej)=>{ tm=setTimeout(()=>rej(new Error('IndexedDB did not open')),8000); })]); clearTimeout(tm);
      return await new Promise((res,rej)=>{ const t=db.transaction('files',mode), s=t.objectStore('files'); const q=fn(s); tm=setTimeout(()=>rej(new Error('IndexedDB timed out')),ms||15000);
        t.oncomplete=()=>{ clearTimeout(tm); this.lastErr=''; res(q&&q.result); }; t.onerror=()=>{ clearTimeout(tm); rej(t.error); }; t.onabort=()=>{ clearTimeout(tm); rej(t.error||new Error('aborted')); }; }); }
    catch(e){ clearTimeout(tm); this.lastErr=String(e&&(e.name||e.message)||e); if(/did not open/.test(this.lastErr)) this.db=null; return null; } },
  full(){ return /quota/i.test(this.lastErr); },
  get(k){ return this.tx('readonly',s=>s.get(k)); }, put(k,v,ms){ return this.tx('readwrite',s=>s.put(v,k),ms); }, del(k){ return this.tx('readwrite',s=>s.delete(k)); }
};

/* ---------- drafts: unfinished stories kept on this phone, a LIST per tool ----------
   Each draft: localStorage 'studio:draft:<brand>:<tool>:<id>' = {json,keys,at,pfx}; its photos in IndexedDB under
   '<pfx>:<photo key>' (pfx = the draft's own key; drafts moved from the old single slot keep their old prefix) and its
   preview under '<key>:thumb'. A draft is only ever removed by the person (✕ in Continue editing) or after a team save. */
/* the word for this device in messages: "phone" on a phone, "device" on a computer or tablet (1.23.0; a computer is not a phone) */
function devWord(){ return matchMedia('(pointer:coarse)').matches&&matchMedia('(max-width: 820px)').matches?'phone':'device'; }
const DRAFT_CAP=20;   // more than this per tool: a warning (never silent loss)
const draftBase=(brand,tool)=>'studio:draft:'+brand+':'+tool;
function migrateDraft(brand,tool){
  const old=draftBase(brand,tool), d=store(old); if(!d) return;
  if(d.json){ const key=old+':m'+(d.at||Date.now()).toString(36); if(!store(key)&&store(key,{...d,pfx:d.pfx||old})===null) return; }   // no room: keep the old slot
  store(old,null);
}
function listDrafts(brand,tool){
  migrateDraft(brand,tool); const pre=draftBase(brand,tool)+':', out=[];
  try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(!k||!k.startsWith(pre)) continue; const id=k.slice(pre.length); if(!id||id.includes(':')) continue; const d=store(k); if(d&&(d.json||d.board||d.video)) out.push({key:k,id,tool,d}); } }catch(_){}
  return out.sort((a,b)=>(b.d.at||0)-(a.d.at||0));
}
function removeDraft(key){ const d=store(key); if(d){ const pfx=d.pfx||key; (d.keys||[]).forEach(k=>{ if(k) idb.del(pfx+':'+k); });
    if(d.board){ idb.del('board:'+d.board); idb.del('bthumb:'+d.board); (d.imgs||[]).forEach(i=>idb.del('bimg:'+i)); } }   // a Create draft: its canvas and photos
  idb.del(key+':thumb'); store(key,null); }
/* share files with the phone's share sheet: 'shared' | 'cancelled' | 'needtap' (needs a fresh tap) | false (not possible) */
/* 3.74.1: Chrome (Android too) refuses to share more than 10 files or 50 MB at once, with the same error as "that needs a tap": asking for another tap
   went round in circles. Those go to the downloads (false), and so do files refused a second time, after the tap that was asked for. iPhone has no such limit. */
const chromium=()=>!!navigator.userAgentData||/Chrome\//.test(navigator.userAgent), shareFits=files=>!chromium()||(files.length<=10&&files.reduce((n,f)=>n+f.size,0)<50*1048576);
/* files to the downloads, one by one; the addresses stay good for a while: Chrome may first ask "download several files?" */
async function downloadFiles(files){ for(const [i,f] of files.entries()){ if(i) await new Promise(r=>setTimeout(r,matchMedia('(pointer:coarse)').matches?600:250)); const u=URL.createObjectURL(f), a=document.createElement('a'); a.href=u; a.download=f.name; document.body.appendChild(a); a.click(); setTimeout(()=>{ a.remove(); URL.revokeObjectURL(u); },300000); } }
const downNote=n=>'In your '+devWord()+'’s downloads.'+(n>1&&matchMedia('(pointer:coarse)').matches?' If it asks to download several files, tap Allow.':'');
const refused=new WeakSet();
async function shareFiles(files){
  if(!(navigator.canShare&&navigator.canShare({files}))||!shareFits(files)) return false;
  try{ await navigator.share({files}); return 'shared'; }
  catch(err){ if(err&&err.name==='AbortError') return 'cancelled'; if(err&&err.name==='NotAllowedError'&&!refused.has(files[0])){ refused.add(files[0]); return 'needtap'; } return false; }
}
/* bc-work: an unfinished BOARD = a board on this device with something on it that is not in Saved, or was changed since it was saved there.
   The Board keeps the list (localStorage 'lab:boards'), the document (idb 'board:<id>') and its saved design (idb 'blink:<id>', whose `body` is
   the fingerprint of what was saved). checkBoards() reads only the boards that changed since last time and remembers the answer in
   studio:boardchk = {id:{u:updated, open:0|1, link, sig}}; boardDrafts() lists from it at once. Taking a board off the list (studio:boardoff =
   {id:sig}) never touches the board: it is back when its content changes.
   bc-live: a board shared with the team saves itself, so it is never unfinished; the copy that stays when sharing ends (bshare:<id>, body) only is
   once it changes. */
const boardList=()=>(store('lab:boards')||[]).filter(b=>b&&b.id);
function boardSig(doc){ const t=JSON.stringify((doc&&doc.nodes)||[]); let h=0x811c9dc5; for(let i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=Math.imul(h,0x01000193); } return (h>>>0).toString(36)+'.'+t.length; }
async function checkBoards(){ const was=store('studio:boardchk')||{}, now={}; let ch=false;
  for(const b of boardList()){ const w=was[b.id]; if(w&&w.u===b.updated&&(w.s||null)===(b.shared||null)){ now[b.id]=w; continue; } ch=true;
    let open=0, sig='', link=null; try{ const raw=await idb.get('board:'+b.id); if(raw){ const doc=JSON.parse(raw), n=(doc.nodes||[]).reduce((k,o)=>k+(o&&o.a&&o.a.kind==='frame'?(o.k||[]).filter(x=>!(x&&x.a&&x.a.name==='frame-bg')).length:1),0);
        sig=boardSig(doc); const l=await idb.get('blink:'+b.id); link=l&&l.id||null; const sh=l?null:await idb.get('bshare:'+b.id); open=n>0&&!b.shared&&(l?!!l.body&&l.body!==sig:!(sh&&!sh.on&&sh.body===sig))?1:0; } }catch(_){}
    now[b.id]={u:b.updated,open,sig,link,...(b.shared?{s:b.shared}:{})}; }
  if(!ch&&Object.keys(was).length===Object.keys(now).length) return false; store('studio:boardchk',now); return true; }
function boardDrafts(){ const k=store('studio:boardchk')||{}, off=store('studio:boardoff')||{};
  return boardList().filter(b=>k[b.id]&&k[b.id].open&&off[b.id]!==k[b.id].sig).map(b=>({key:'board:'+b.id,id:b.id,tool:'board',d:{at:b.updated||b.created||0,name:b.name||'Untitled board',...(k[b.id].link?{link:{id:k[b.id].link,name:b.name}}:{})}})); }
function boardOff(id,on){ const o=store('studio:boardoff')||{}; if(on) o[id]=((store('studio:boardchk')||{})[id]||{}).sig||''; else delete o[id]; store('studio:boardoff',o); }
/* everything unfinished on this device, newest first */
const allUnfinished=brand=>Object.keys(TOOLS).flatMap(id=>listDrafts(brand,id)).concat(boardDrafts()).sort((a,b)=>(b.d.at||0)-(a.d.at||0));
/* its name: the saved design's it changes, else the name it was given (Create, Video, Board), else the tool's */
const draftName=x=>x.tool==='board'?x.d.name:x.d.link&&x.d.link.name?String(x.d.link.name):(x.tool==='video'||x.tool==='create')&&x.d.name?String(x.d.name):TOOLS[x.tool].title;
/* the team sees what is in progress here (assets/wip.js): started a while after the page, never on the save path. On the Board only when the page is left */
function wipStart(){ const RQ=new URLSearchParams(location.search); if(RQ.get('render')==='1'||window.top!==window) return; const bd=/\/lab\/board\.html/.test(location.pathname);
  setTimeout(()=>{ cloud().then(C=>{ if(!C.wipPut||!C.signedInHere||!C.signedInHere()) return; return lazy('wip').then(W=>W.start({brand:BRAND.id,cloud,idle:bd,
    list:async()=>{ await checkBoards(); return allUnfinished(BRAND.id).map(x=>({key:x.key.replace('studio:draft:'+BRAND.id+':',''),tool:x.tool,name:draftName(x),at:x.d.at,link:x.d.link&&/^[0-9a-f-]{36}$/i.test(x.d.link.id)?x.d.link.id:null,thumb:()=>draftThumbUrl(x)})); }})); }).catch(()=>{}); },8000); }
async function draftThumbUrl(x){ if(x.tool==='board') return await idb.get('bthumb:'+x.id)||null; return x.d.thumb||await idb.get(x.key+':thumb')||null; }

/* ---------- cloud (team saved designs) ---------- */
let CLOUD_P=null;
async function cloud(){
  if(window.StudioCloud) return window.StudioCloud;
  /* 2.26.0 faststart: config.js and cloud.js load side by side (one wait, not two), and a second caller shares the first call's load */
  if(!CLOUD_P) CLOUD_P=Promise.all([window.STUDIO_CONFIG?0:loadScript(ROOT+'assets/config.js'),window.StudioCloud?0:loadScript(ROOT+'assets/cloud.js')]).then(()=>window.StudioCloud,e=>{ CLOUD_P=null; throw e; });
  return CLOUD_P;
}
/* One sign-in dialog for every page. Resolves true once the person is signed in AND on the team. */
/* scroll lock: while a pop-up, sheet or menu is open, the page behind it stays still (it used to scroll along with the pop-up's list).
   Several can be open at once (a confirm over a sheet), so each one holds its own key. */
const LOCKS=new Set();
function lockScroll(key,on){ if(on) LOCKS.add(key); else LOCKS.delete(key); document.documentElement.classList.toggle('scroll-lock',LOCKS.size>0); }
/* r3-nav: ONE back stack for every layer (dialogs, tool sheets, menus, select mode, search). Each open layer holds one history entry
   (same URL); Back (the phone gesture or Studio.nav.back()) pops the top entry and its onBack() closes that layer. A layer that closes
   itself (Done, Cancel, d.close()) calls drop(key), and the matching history step is taken back quietly. History steps are done one
   at a time (a back waits for its popstate), so closing one layer and opening the next in the same tick stays correct. onBack may
   return false to stay open (busy dialog, save running): the entry is put back. */
const NAV=(()=>{
  const stack=[], waiters=[]; let want=0, flight=null, pushQ=0, tmr=0, keepSearch=location.search;
  const rs=history.replaceState.bind(history), ps=history.pushState.bind(history);
  try{ history.replaceState=function(s,t,u){ if(u!=null){ try{ keepSearch=new URL(u,location.href).search; }catch(_){} } return rs(s,t,u); }; }catch(_){}
  /* a layer's history steps must never move the page: the browser's own scroll restore is off while a layer is open (it put Saved back at
     the top when a menu closed), and the place is put back by hand after a quiet step back */
  let hold=false;   /* r6-nav: the hub restores its own scroll place, so the browser's restore stays off there */
  const manual=on=>{ try{ history.scrollRestoration=on||hold?'manual':'auto'; }catch(_){} };
  const settle=()=>{ if(!stack.length&&!want&&!flight&&!pushQ) setTimeout(()=>{ if(!stack.length&&!want&&!flight&&!pushQ) manual(false); },80); };
  let keepXY=null;
  const doPush=()=>{ manual(true); try{ ps(Object.assign({},history.state,{nav:stack.length}),''); }catch(_){} manual(true); };
  /* the page may have changed its own address (draft / design id) while a layer was open: keep that when the layer's entry goes */
  const fixUrl=()=>{ if(location.search!==keepSearch){ try{ rs(history.state,'',location.pathname+keepSearch+location.hash); }catch(_){} } };
  function quiet(){ return !want&&!flight&&!pushQ; }
  function runWaiters(){ if(quiet()) waiters.splice(0).forEach(f=>{ try{ f(); }catch(_){} }); }
  /* the page is leaving (a link was tapped in the layer that just closed): never step back now, a history step would cancel that page load */
  let leaving=false; addEventListener('beforeunload',()=>{ leaving=true; setTimeout(()=>{ leaving=false; if(want&&!flight&&!tmr) tmr=setTimeout(flush,0); },1500); }); addEventListener('pageshow',()=>{ leaving=false; });
  function flush(){ clearTimeout(tmr); tmr=0; if(leaving){ waiters.splice(0).forEach(f=>{ try{ f(); }catch(_){} }); return; } if(flight||!want){ runWaiters(); return; } const n=want; want=0; keepXY=[scrollX,scrollY]; manual(true); flight=setTimeout(landed,400); try{ history.go(-n); }catch(_){ landed(); } }
  function landed(){ if(!flight) return; clearTimeout(flight); flight=null; fixUrl(); manual(true); if(keepXY){ const [x,y]=keepXY; keepXY=null; if(scrollX!==x||scrollY!==y) scrollTo(x,y); } settle(); while(pushQ>0){ pushQ--; doPush(); } if(want) flush(); else runWaiters(); }
  function push(key,onBack){
    stack.push({key,onBack});
    if(want>0) want--;   // a step is still waiting to go back: that same entry serves this layer
    else if(flight) pushQ++;
    else doPush();
  }
  function drop(key){
    const i=stack.findIndex(e=>e.key===key); const last=stack.map(e=>e.key).lastIndexOf(key);
    if(i<0) return new Promise(r=>idle(r));
    stack.splice(last,1);
    if(pushQ>0) pushQ--; else want++;
    if(!tmr&&!flight) tmr=setTimeout(flush,250);   // not at once: a link tapped in the layer that just closed must start loading first (beforeunload then holds this step)
    return new Promise(r=>waiters.push(r));
  }
  function idle(fn){ if(quiet()){ fn(); return; } waiters.push(fn); if(!flight) flush(); }
  addEventListener('popstate',()=>{
    if(flight){ landed(); return; }
    if(want>0){ want--; return; }   // Back landed on an entry that was already given up
    const top=stack.pop();
    if(!top){ if(history.state&&history.state.nav) try{ history.back(); }catch(_){} return; }   // reloaded with a layer open: never a dead Back
    let r; try{ r=top.onBack(); }catch(_){}
    if(r===false){ stack.push(top); doPush(); } else fixUrl(); settle();
    if(stack.length===0&&history.state&&history.state.nav===undefined) runWaiters();
  });
  /* r6-nav: adopt = a layer whose history entry is already there (the page was reloaded or came back to it); exit = the page is about to
     step back over its layers' entries on purpose, so none of them may react (returns how many there are) */
  function adopt(key,onBack){ if(!stack.some(e=>e.key===key)) stack.push({key,onBack}); }
  function exit(){ const n=stack.length+want; stack.length=0; want=0; leaving=true; return n; }
  /* r6-nav: step back over the layers above the first one in `keep` (all of them when omitted), closing each as Back would, then resolve.
     Used before the hub follows a link while a menu or sheet is open, so Back from that page lands on the hub and not on the sheet's entry. */
  function unwind(keep){ const out=[]; while(stack.length&&!(keep||[]).includes(stack[stack.length-1].key)) out.push(stack.pop());
    if(!out.length) return Promise.resolve();
    out.forEach(l=>{ try{ l.onBack(); }catch(_){} });
    return new Promise(res=>{ waiters.push(res); keepXY=[scrollX,scrollY]; manual(true); flight=setTimeout(landed,400); try{ history.go(-out.length); }catch(_){ landed(); } }); }
  const go=(href,keep)=>idle(()=>{ unwind(keep).then(()=>{ location.href=href; }); });
  return {push,drop,idle,adopt,exit,unwind,go,has:k=>stack.some(e=>e.key===k),quiet,hold:()=>{ hold=true; manual(true); },back(){ if(stack.length) try{ history.back(); }catch(_){} },depth:()=>stack.length,top:()=>stack.length?stack[stack.length-1].key:null};
})();
/* 3.71.0: on a phone a pop-up that sits at the bottom has the same handle as a tool's sheets, and a pull down on its top part closes it like
   Cancel (leave() may refuse: busy, or a dialog that asks first). Fields and rows that scroll sideways keep their own touch; a tap on a button is still a tap. */
function sheetPull(d,leave){ if(innerWidth>560||d.offsetTop<20||d.offsetWidth<innerWidth-2) return; d.classList.add('dlg-sheet');
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches; let st=null;
  const set=(y,ms)=>{ d.style.transition=ms&&!still?`transform ${ms}ms cubic-bezier(.32,.72,0,1)`:'none'; d.style.transform=y?`translateY(${y}px)`:''; };
  d.addEventListener('touchstart',e=>{ st=null; if(e.touches.length!==1) return; const t=e.touches[0], el=e.target;
    if(t.clientY-d.getBoundingClientRect().top>84||d.scrollTop>0||(el.closest&&el.closest('input,textarea,select,canvas,[role="slider"],[draggable="true"]'))) return;
    st={x:t.clientX,y:t.clientY,at:e.timeStamp,dy:0,on:false}; },{passive:true});
  d.addEventListener('touchmove',e=>{ if(!st) return; const t=e.touches[0], dx=t.clientX-st.x, dy=t.clientY-st.y;
    if(!st.on){ if(Math.abs(dx)>8&&Math.abs(dx)>dy){ st=null; return; } if(dy<6) return; st.on=true; d.style.animation='none'; }
    if(e.cancelable) e.preventDefault(); st.dy=Math.max(0,dy); set(st.dy); },{passive:false});
  const end=e=>{ const s=st; st=null; if(!s||!s.on) return; const fast=s.dy>36&&s.dy/Math.max(1,e.timeStamp-s.at)>.55;
    if(e.type==='touchcancel'||!(s.dy>110||fast)){ set(0,260); return; }
    haptic('tick'); set(d.offsetHeight,200); setTimeout(()=>{ if(leave()===false) set(0,260); },still?0:170); };
  d.addEventListener('touchend',end); d.addEventListener('touchcancel',end); }
function dialog(html,cls){ const d=document.createElement('dialog'); d.className='dlg '+(cls||''); d.innerHTML=html; document.body.appendChild(d); d.addEventListener('close',()=>{ lockScroll(d,false); NAV.drop(d); setTimeout(()=>d.remove(),50); }); d.showModal(); lockScroll(d,true);
  /* r3-nav: Back closes it like Cancel (a busy dialog, or one whose cancel is refused, stays) */
  const leave=()=>{ const btns=[...d.querySelectorAll('button')].filter(b=>!b.hidden); if(btns.length&&btns.every(b=>b.disabled)) return false;
    const ev=new Event('cancel',{cancelable:true}); d.dispatchEvent(ev); if(ev.defaultPrevented) return false; d.close(); };
  NAV.push(d,leave); sheetPull(d,leave);
  /* tapping the dimmed area outside closes it like Cancel; not while it's busy (buttons disabled = saving, deleting, signing in) */
  let downOutside=false;
  d.addEventListener('pointerdown',e=>{ downOutside=e.target===d&&outside(e); });
  d.addEventListener('click',e=>{ if(!downOutside||e.target!==d||!outside(e)) return; downOutside=false;
    leave(); });
  function outside(e){ const r=d.getBoundingClientRect(); return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom; }
  return d; }
/* r6-nav: leaving a page by its Back link goes ONE step back in history (the screen, collection, tab and scroll it came from, which the hub
   restores), not to a new copy of Home. Layers' own history entries are stepped over; no history (a deep link, a new tab) goes to the hub. */
const absHref=h=>{ try{ return new URL(h,location.href).href; }catch(_){ return String(h); } };
function goBack(fb){ NAV.idle(()=>{ const B=window.StudioBack; if(B&&B.canBack()){ NAV.exit(); const st=history.state, n=st&&st.nav>0?st.nav|0:0; B.go(fb,n); } else location.href=B?B.target(fb):fb; }); }   /* r6: step over the layer entries that are really in history (state.nav), not the ones the stack still lists: one too many skipped a page */
/* where the leave prompts (Leave, Discard, Update) go: a Back link or the plain hub address is a step back, anything else a normal link */
function leaveTo(href){ const u=absHref(href); if(u===absHref(ROOT+'index.html')||[...document.querySelectorAll('a[data-back]')].some(a=>a.href===u)) goBack(href); else location.href=href; }
/* ---------- 2.4.0: Add to calendar from anywhere (the Save sheet, a design's menu, an idea). One fast sheet in assets/calendar.js:
   day (this week first), optional time, Post / Story / Reel, optional caption. Resolves with the saved calendar item, or null. ---------- */
const PLAN_VIEWS=['calendar','ideas','goals'];
/* ---------- team outbox (2.62.0, save round) ----------
   A team save that could not reach the team (no signal, too slow, the phone left the page) is kept on this device: its whole save
   (photos, cover, recipe, collections) in IndexedDB 'outbox:<design id>', a short list in localStorage 'studio:outbox:<brand>' =
   [{id,tool,name,at,update,err?,tries?}]. It is sent by itself when the connection is back (page start, 'online', back to the front).
   A new design has its id before the first try, so sending it later (or tapping Save again) fills the same row: never a copy.
   Any later save of the same design that reaches the team drops the kept one (outboxDrop), so an older copy never overwrites a newer one. */
const OBX=b=>'studio:outbox:'+b;
function outboxList(brand){ try{ return JSON.parse(localStorage.getItem(OBX(brand))||'[]')||[]; }catch(_){ return []; } }
function outboxSetList(brand,l){ try{ if(l.length) localStorage.setItem(OBX(brand),JSON.stringify(l)); else localStorage.removeItem(OBX(brand)); }catch(_){}
  try{ document.dispatchEvent(new CustomEvent('studio:outbox',{detail:{brand,n:l.length}})); }catch(_){} }
/* 3.47.0 save rebuild: the outbox keeps the BYTES of every photo and cover (read and checked once by StudioCloud.prepareDesign), never
   Blobs: Safari sends a Blob read back from IndexedDB as an EMPTY file (SAVE_AUDIT.md). Entries kept by older versions (Blobs) are read
   into bytes when they are sent. Functions and the save's progress line never go in (they can't be stored). */
function obxClean(o){ const k={...o}; ['onProgress','trace','thumbRemake','_again'].forEach(x=>delete k[x]);
  if(Array.isArray(k.photos)) k.photos=k.photos.map(p=>{ if(!p) return null; const q={...p}; delete q.remake; return q; }); return k; }
/* the phone's storage is full: say so once per page, in words, with where to make room (drafts are never removed by Studio) */
let roomSaid=false;
function roomWarn(){ if(roomSaid) return; roomSaid=true; try{ localStorage.removeItem('studio:urls'); }catch(_){}
  planToast('This '+devWord()+' is out of room for Studio. Remove old drafts in Continue editing so saves can wait here safely.'); }
async function outboxPut(o){ const id=o.id||o.newId; if(!id||!o.brand) return false; const keep=obxClean(o);
  let ok=await idb.put('outbox:'+id,keep);
  if(!ok&&idb.full()){ try{ localStorage.removeItem('studio:urls'); }catch(_){} ok=await idb.put('outbox:'+id,keep); if(!ok) roomWarn(); }
  if(!ok) return false;
  const l=outboxList(o.brand).filter(x=>x.id!==id); l.unshift({id,tool:o.tool,name:o.name,at:Date.now(),update:!!o.id}); outboxSetList(o.brand,l); return true; }
function outboxDrop(brand,id){ const l=outboxList(brand); if(!l.some(x=>x.id===id)) return; outboxSetList(brand,l.filter(x=>x.id!==id)); idb.del('outbox:'+id); }
/* 2.66.0: write-ahead. Every team save is put in the outbox BEFORE it is sent and taken out when the team has it, so a save cut off by
   leaving the page (closing Safari, the phone killing the tab) is finished by the next page that opens. While a page is sending, it marks
   its entries with a heartbeat (beat, every 5 s); other pages leave an entry alone while its beat is fresh, so one save is never sent
   twice at the same time (two saves of one design at once could tidy away each other's photos). */
const obxLive=new Set(); let obxBeatT=0;
const obxFresh=x=>!!x&&!!x.beat&&Date.now()-x.beat<15000;
function obxBeat(brand){ clearInterval(obxBeatT); if(!obxLive.size) return; const tick=()=>{ const l=outboxList(brand); let ch=false; l.forEach(x=>{ if(obxLive.has(x.id)){ x.beat=Date.now(); ch=true; } }); if(ch) try{ localStorage.setItem(OBX(brand),JSON.stringify(l)); }catch(_){} };
  tick(); obxBeatT=setInterval(tick,5000); }
/* 3.47.0: this device, browser and how Studio runs (Safari tab or Home Screen app), for the save log */
function devInfo(){ try{ const u=navigator.userAgent||'', ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);
  const v=(/OS (\d+)[_.](\d+)/.exec(u)||[]).slice(1,3).join('.'), and=/Android (\d+)/.exec(u), sv=(/Version\/([\d.]+)/.exec(u)||[])[1], cv=(/(?:Chrome|CriOS)\/(\d+)/.exec(u)||[])[1];
  const br=/CriOS|Chrome/.test(u)&&!/Edg/.test(u)?'Chrome '+(cv||''):/FxiOS|Firefox/.test(u)?'Firefox':/Safari/.test(u)?'Safari '+(sv||''):'browser';
  return (ios?(/iPad/.test(u)?'iPad':'iPhone')+' iOS '+(v||'?'):and?'Android '+and[1]:/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'Other')+' · '+br.trim()+' · '+(standalone()?'Home Screen app':'browser tab'); }catch(_){ return '?'; } }
/* 2.67.0: the last team saves on this device (Settings → Check team saving shows them and copies them into its report). 3.47.0: 30 kept,
   each with the device, every file (size, type, how it was read, tries, time, answer) and the error as it really was (raw) */
function saveLog(x){ try{ const l=JSON.parse(localStorage.getItem('studio:savelog')||'[]'); l.unshift({dev:devInfo(),...x}); localStorage.setItem('studio:savelog',JSON.stringify(l.slice(0,30))); }catch(_){} }
const errRaw=e=>{ if(!e) return undefined; const c=e.cause||e; return String(e.raw||c.raw||(c.plain?'':(c.message||c))||'').slice(0,200)||undefined; };
/* 3.47.0: Studio asks the browser once to keep its storage (drafts, the outbox) safe from "clear old website data" (Safari privacy) */
let persistAsked=false, persisted=null;
function keepRoom(){ if(persistAsked) return; persistAsked=true; try{ const S=navigator.storage; if(!S||!S.persist) return; S.persisted().then(p=>{ persisted=p; if(!p) return S.persist().then(r=>{ persisted=r; }); }).catch(()=>{}); }catch(_){} }
/* 3.47.0: one save per design at a time on this page: a second tap, or the outbox sending the same design, waits for the first */
const sendLocks=new Map();
function designLock(key,fn){ if(!key) return Promise.resolve().then(fn); const prev=sendLocks.get(key)||Promise.resolve(); const run=prev.catch(()=>{}).then(fn); sendLocks.set(key,run);
  const done=()=>{ if(sendLocks.get(key)===run) sendLocks.delete(key); }; run.then(done,done); return run; }
/* the words when a save is kept on this device to finish later */
function keptWords(err){ const d=devWord(), c=err&&err.code;
  if(c==='signin') return 'Saved on this '+d+'. Sign in to the team again and it finishes saving.';
  if(c==='busy') return 'Saved on this '+d+'. The team storage is busy; it goes to the team by itself in a moment.';
  return 'Saved on this '+d+'. It goes to the team by itself when you’re back online.'; }
/* any error of a team save as plain words for the Save sheet (the technical text only goes to the save log) */
function saveText(err){ if(!err) return 'Couldn’t save. Try again.'; const m=String(err.message||'');
  if(err.plain||err.queued) return m;
  if(err.offline||err instanceof TypeError||/failed to fetch|network|load failed|timed? ?out/i.test(m)) return 'No connection. Check your internet and try again.';
  if(!m||/^[A-Z][\w ]{2,30}: |error|exception|undefined|null|\bjwt\b|row-level|violates|duplicate key|PGRST|[{}[\]<>]/i.test(m)) return 'Couldn’t save. Try again.';
  return m; }
/* send one team save. 3.47.0 (save rebuild): one shared way for every tool: the bytes are read and checked first, the save is kept
   on this device before it is sent (write-ahead), sent (files, then a check that they arrived, then the design), and logged.
   A connection that drops, a busy team storage or a sign-in that ran out keep it here and throw {queued:true} with words for the
   Save sheet; a sign-in that ran out asks for the team password once and then finishes the same save. */
function teamSend(C,args){ return designLock(args.id||args.newId,()=>teamSendNow(C,args)); }
async function teamSendNow(C,args){ const t0=Date.now(), op=args.onProgress, trace=[]; let step='';
  args={...args,trace,onProgress:x=>{ step=x&&x.step?x.step+(x.n>1?' '+x.i+'/'+x.n:'')+(x.retry?' try '+x.retry:'')+(x.pct!=null?' '+Math.round(x.pct*100)+'%':''):step; if(op) op(x); }};
  keepRoom();
  const log=(res,err)=>args.noQueue&&!err?0:saveLog({at:t0,tool:args.tool||'',job:args.id?'update':'new',res,ms:Date.now()-t0,step,err:err?saveText(err).slice(0,160):undefined,code:err&&(err.code||(err.cause&&err.cause.code))||undefined,raw:errRaw(err),files:trace.slice(0,12),online:navigator.onLine!==false,persist:persisted==null?undefined:persisted});
  try{ const out=await teamSend1(C,args); log(args.id?'updated':'saved'); return out; }
  catch(e){
    if(e&&e.queued&&e.signin&&!args._again){ log('kept on device (sign-in ran out)',e.cause);
      let ok=false; try{ ok=await ensureMember('Your team sign-in ran out on this '+devWord()+'. Sign in to finish saving.'); }catch(_){}
      if(!ok) obxNeedSignIn(args.brand,true);   // "Not now": Home says Sign in until it is sent
      if(ok){ trace.length=0; const t1=Date.now(); try{ const out=await teamSend1(C,{...args,_again:true,force:true}); saveLog({at:t1,tool:args.tool||'',job:'after sign-in',res:args.id?'updated':'saved',ms:Date.now()-t1,files:trace.slice(0,12),online:true}); return out; }
        catch(e2){ saveLog({at:t1,tool:args.tool||'',job:'after sign-in',res:e2&&e2.queued?'kept on device':'failed',ms:Date.now()-t1,err:saveText(e2).slice(0,160),code:e2&&(e2.code||(e2.cause&&e2.cause.code))||undefined,raw:errRaw(e2),files:trace.slice(0,12)}); throw e2; } }
      throw e; }
    log(e&&e.queued?'kept on device':'failed',e&&e.queued?e.cause:e); throw e; } }
async function teamSend1(C,args){ const id=args.id||args.newId, brand=args.brand; let ahead=false;
  /* 3.47.0: the bytes first: a picture that can't be read stops here, before anything is kept or sent (the design stays in the editor) */
  if(C.prepareDesign) args=await C.prepareDesign(args);
  if(id&&!args.noQueue){ ahead=!!(await outboxPut(args)); if(ahead){ obxLive.add(id); obxBeat(brand); } }
  try{ const out=await C.saveDesign(args); outboxDrop(brand,id); if(out&&out!==id) outboxDrop(brand,out); return out; }
  catch(err){ if(err&&(err.offline||err.later)&&!args.noQueue&&(ahead||await outboxPut(args))){   /* noQueue (bc-live): a shared board saves itself again when it can; a kept save would go over the team's newer one */
      const e=new Error(keptWords(err)); e.queued=true; e.cause=err; e.signin=err.code==='signin'; e.code='kept'; throw e; }
    if(ahead) outboxDrop(brand,id); throw err; }
  finally{ if(id){ obxLive.delete(id); const l=outboxList(brand), r=l.find(x=>x.id===id); if(r&&r.beat){ delete r.beat; outboxSetList(brand,l); } obxBeat(brand); } } }
let obxBusy=null;
/* 3.47.0: saves kept here because the team sign-in ran out: Home and the Save sheet ask to sign in (studio:outbox:signin:<brand>) */
const OBX_SIGN=b=>'studio:outbox:signin:'+b;
function obxNeedSignIn(brand,on){ try{ const was=!!localStorage.getItem(OBX_SIGN(brand)); if(on) localStorage.setItem(OBX_SIGN(brand),'1'); else localStorage.removeItem(OBX_SIGN(brand));
  if(was!==!!on) document.dispatchEvent(new CustomEvent('studio:outbox',{detail:{brand,n:outboxList(brand).length}})); }catch(_){} }   // Home repaints its bar
const obxSignInWanted=brand=>{ try{ return !!localStorage.getItem(OBX_SIGN(brand))&&outboxList(brand).length>0; }catch(_){ return false; } };
/* send what is waiting; resolves to the number sent. A connection error stops the run (the rest waits); any other error is kept on the row.
   3.47.0: each one through the same one-at-a-time lock as a save from the editor, sent as it was kept (force: the last save wins; the
   version it replaces stays in Versions), and logged like any save. */
function outboxFlush(brand,o){ if(obxBusy) return obxBusy; if(!outboxWaiting(brand).length||navigator.onLine===false) return Promise.resolve(0);
  return obxBusy=(async()=>{ let sent=0;
    try{ const C=await cloud(); if(!(await C.session())||!(await (C.checkMember||C.isMember)())){ obxNeedSignIn(brand,true); return 0; }
      obxNeedSignIn(brand,false);
      const todo=outboxList(brand).filter(m=>!obxLive.has(m.id)&&!obxFresh(m)); let k=0;   // not being sent by this page, or by another one right now
      for(const m of todo){ k++;
        const r=await designLock(m.id,async()=>{
          const x=await idb.get('outbox:'+m.id); if(!x){ if(!idb.lastErr) outboxDrop(brand,m.id); return 'gone'; }   // a store that could not be read is not "gone"
          if(o&&o.onItem) try{ o.onItem(k,todo.length,m.name||'Your design'); }catch(_){}   // 2.86.0: "Sending 2 of 3"
          const t0=Date.now(), trace=[]; obxLive.add(m.id); obxBeat(brand);
          try{ await C.saveDesign({...x,force:true,trace,onProgress:o&&o.onProgress}); outboxDrop(brand,m.id);
            saveLog({at:t0,tool:x.tool||m.tool||'',job:'from the outbox',res:x.id?'updated':'saved',ms:Date.now()-t0,files:trace.slice(0,12),online:true}); return 'sent'; }
          catch(e){ saveLog({at:t0,tool:x.tool||m.tool||'',job:'from the outbox',res:'not sent',ms:Date.now()-t0,err:saveText(e).slice(0,160),code:e&&e.code||undefined,raw:errRaw(e),files:trace.slice(0,12),online:navigator.onLine!==false});
            if(e&&e.code==='signin'){ obxNeedSignIn(brand,true); return 'stop'; }
            if(e&&e.offline) return 'stop';
            const l=outboxList(brand); const row=l.find(y=>y.id===m.id); if(row){ row.err=saveText(e).slice(0,160); row.tries=(row.tries||0)+1; outboxSetList(brand,l); }
            return e&&e.later?'stop':'failed'; }
          finally{ obxLive.delete(m.id); obxBeat(brand); } });
        if(r==='sent'){ sent++; if(!(o&&o.quiet)) ((o&&o.toast)||planToast)('“'+(m.name||'Your design')+'” is now saved to the team.'); }
        else if(r==='stop') break; } }
    catch(_){}
    finally{ obxBusy=null; } if(sent&&o&&o.onSent) try{ o.onSent(sent); }catch(_){} return sent; })(); }
/* every page calls this once with its brand: sends what is waiting a moment after start, when the connection comes back, and when the app comes back to the front */
const outboxWaiting=brand=>outboxList(brand).filter(x=>!obxLive.has(x.id)&&!obxFresh(x));   // 2.66.0: what is really waiting (not being sent right now)
function outboxAuto(brand,o){ if(!brand) return; let again=0;
  const go=()=>{ clearTimeout(again); if(document.hidden) return; if(outboxWaiting(brand).length) outboxFlush(brand,o);
    else if(outboxList(brand).some(x=>!obxLive.has(x.id)&&obxFresh(x))) again=setTimeout(go,16000); };   // another page was sending it a moment ago: look again once its beat is old
  setTimeout(go,2500); window.addEventListener('online',()=>setTimeout(go,800)); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') setTimeout(go,1200); });
  document.addEventListener('studio:signedin',()=>setTimeout(go,600)); }   // 3.47.0: signed in again: what waited for it goes now
function planToast(msg){ let t=document.getElementById('planToast'); if(!t){ t=document.createElement('div'); t.id='planToast'; t.className='toast'; t.setAttribute('role','status'); document.body.appendChild(t); }
  t.textContent=msg; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),2600); }
async function planDesign(o){ o=o||{};
  try{
    if(!(await ensureMember('The calendar is shared with your team.'))) return null;
    const Cal=await lazy('calendar',{css:1}), C=await cloud();
    return await Cal.quick({brand:BRAND&&BRAND.id||o.brand,cloud:C,dialog,esc,icons:ICON,haptic,toast:o.toast||planToast,
      who:()=>{ try{ return window.StudioWho?StudioWho.author():(JSON.parse(localStorage.getItem('studio:who')||'{}').name||'').trim()||null; }catch(_){ return null; } },
      design:o.id?{id:o.id,name:o.name,tool:o.tool,video:o.video||null,thumb_path:o.thumb_path,thumb:o.thumb,caption:o.caption,hashtags:o.hashtags}:null,
      format:o.format==='post'||o.format==='square'||o.format==='cover'?'post':o.format==='reel'?'reel':o.format?'story':null,caption:o.caption||'',title:o.title||'',day:o.day||null,series_id:o.series_id||null/* bsr-series */});
  }catch(err){ (o.toast||planToast)('Could not open the calendar: '+(err&&err.message||err)); return null; }
}
/* ---------- 2.43.0: Make the design from an idea. A maker opened with ?idea=<id> remembers the idea for this tab (the page soon
   rewrites its own address); the first team save links the new design to the idea and moves the idea to In progress.
   A fresh visit without ?idea forgets it, a reload or Back keeps it (so a draft continued after a reload still links). ---------- */
const IDEA_KEY='studio:idea:'+location.pathname;
try{ const q=new URLSearchParams(location.search).get('idea'), nav=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type;
  if(q&&/^[\w-]{1,64}$/.test(q)) sessionStorage.setItem(IDEA_KEY,q); else if(nav!=='reload'&&nav!=='back_forward') sessionStorage.removeItem(IDEA_KEY); }catch(_){}
const ideaPending=()=>{ try{ return sessionStorage.getItem(IDEA_KEY); }catch(_){ return null; } };
/* 2.48.0: a draft keeps the idea it was made for (record field `idea`), so a design continued later from Continue editing,
   after the tab was closed, still links back. Opening such a draft puts the idea back for this tab (never over another one). */
const ideaKeep=id=>{ try{ if(id&&/^[\w-]{1,64}$/.test(id)&&!sessionStorage.getItem(IDEA_KEY)) sessionStorage.setItem(IDEA_KEY,id); }catch(_){} };
/* 2.56.0: Make the design from a planned post: the same per-tab memory with ?post=<calendar item id>; the first team save puts
   the new design on the post (never over another design). Drafts keep it like the idea (record field `post`). */
const POST_KEY='studio:post:'+location.pathname;
try{ const q=new URLSearchParams(location.search).get('post'), nav=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type;
  if(q&&/^[\w-]{1,64}$/.test(q)) sessionStorage.setItem(POST_KEY,q); else if(nav!=='reload'&&nav!=='back_forward') sessionStorage.removeItem(POST_KEY); }catch(_){}
const postPending=()=>{ try{ return sessionStorage.getItem(POST_KEY); }catch(_){ return null; } };
const postKeep=id=>{ try{ if(id&&/^[\w-]{1,64}$/.test(id)&&!sessionStorage.getItem(POST_KEY)) sessionStorage.setItem(POST_KEY,id); }catch(_){} };
async function postBack(designId,C,toast){ const id=postPending(); if(!id||!designId||!C||!C.linkPost) return null;
  try{ sessionStorage.removeItem(POST_KEY); }catch(_){}
  try{ const r=await C.linkPost(id,designId); if(r) (toast||planToast)('Added to the planned post'+(r.day?' on '+new Date(r.day+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):'')+'.'); return r; }
  catch(_){ try{ sessionStorage.setItem(POST_KEY,id); }catch(_){} return null; } }
async function ideaBack(designId,C,toast){ postBack(designId,C,toast); const id=ideaPending(); if(!id||!designId||!C||!C.linkIdea) return null;
  try{ sessionStorage.removeItem(IDEA_KEY); }catch(_){}
  try{ const r=await C.linkIdea(id,designId); if(r) (toast||planToast)('Linked to the idea “'+(String(r.title||'').trim()||'Idea')+'”.'); return r; }
  catch(_){ try{ sessionStorage.setItem(IDEA_KEY,id); }catch(_){} return null; } }   // offline: try again on the next save
/* ---------- bsr-series (3.57.0): an editor opened with ?series=<id> (Make an episode) keeps the series for this tab, like ?idea; a draft
   keeps it too (record field `series`). The editor then shows the series' asset kit first and pre-fills the Save sheet (folder, tag, caption).
   A design that already belongs to a series (series_id) does the same without ?series. ---------- */
const SER_KEY='studio:ser:'+location.pathname;
try{ const q=new URLSearchParams(location.search).get('series'), nav=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type;
  if(q&&/^[\w-]{1,64}$/.test(q)) sessionStorage.setItem(SER_KEY,q); else if(nav!=='reload'&&nav!=='back_forward'&&!new URLSearchParams(location.search).get('draft')) sessionStorage.removeItem(SER_KEY); }catch(_){}
const seriesPending=()=>{ try{ return sessionStorage.getItem(SER_KEY); }catch(_){ return null; } };
const seriesKeep=id=>{ try{ if(id&&/^[\w-]{1,64}$/.test(id)&&!sessionStorage.getItem(SER_KEY)) sessionStorage.setItem(SER_KEY,id); }catch(_){} };
/* the series row: the cached list first (works offline), then the cloud's */
async function seriesGet(id){ if(!id) return null; let s=null; try{ s=(store('studio:series:'+(BRAND&&BRAND.id))||[]).find(x=>x.id===id)||null; }catch(_){}
  try{ const C=await cloud(); if(C.getSeries){ const f=await C.getSeries(id); if(f) s=f; } }catch(_){} return s; }
const serTopic=n=>{ const t=String(n||'').trim(), i=t.search(/[·•]/); return (i>=0?t.slice(i+1):t).trim(); };
function serCaption(sr,name){ const c=sr&&sr.caption||{}, f=String(c.format||''), tags=Array.isArray(c.hashtags)?c.hashtags:[]; if(!f.trim()&&!tags.length) return null;
  return {caption:f.replace(/\{topic\}/gi,serTopic(name)).replace(/[ \t]+\n/g,'\n').trim(),tags:[...tags]}; }
/* is a brand asset / a team asset row in the series' kit (its sections, or added one by one)? */
const serInKit=(sr,a)=>!sr||(sr.sections||[]).includes(a.group||'Brand')||(sr.asset_refs||[]).includes(a.id);
const serInKitTeam=(sr,r)=>!sr||(sr.sections||[]).includes('team:'+(r.folder||''))||(sr.asset_refs||[]).includes('team:'+r.id);
/* one asset more in the kit (from "+ Add to this series") */
async function serAddAsset(sr,ref,toast){ try{ const C=await cloud(); const f=await C.seriesAddAsset(sr.id,ref); sr.asset_refs=f.asset_refs||[...(sr.asset_refs||[]),ref]; (toast||planToast)('Added to “'+sr.name+'”.'); return true; }
  catch(err){ (toast||planToast)(err&&err.plain?err.message:'Could not add it. Check your connection.'); return false; } }
/* the bar above the Asset sheet: the kit's name and Show all assets / Only this series */
const serKitBar=(sr,all)=>`<div class="ser-kitbar"><span dir="auto">${all?'All assets':'“'+esc(sr.name)+'” kit'}</span><button type="button" class="mini" data-ser-all aria-pressed="${!!all}">${all?'Only this series':'Show all assets'}</button></div>`;
/* a tile outside the kit (all mode) with a quick "+ Add to this series" next to it */
const serWrap=(tile,ref,label)=>`<span class="ser-tw">${tile}<button type="button" class="ser-add" data-ser-add="${esc(ref)}" aria-label="Add ${esc(label)} to this series" title="Add to this series">${ICON.plus}</button></span>`;
const SERIES={pending:seriesPending,keep:seriesKeep,get:seriesGet,topic:serTopic,caption:serCaption,inKit:serInKit,inKitTeam:serInKitTeam,add:serAddAsset,kitBar:serKitBar,wrap:serWrap};
/* ---------- /bsr-series ---------- */
async function ensureMember(reason){
  const C=await cloud();
  /* 2.59.0: a check that could not reach the team (slow or no signal) says so; it used to read as "not signed in" and asked for the password */
  if(await C.session()){ let m=false; try{ m=await (C.checkMember||C.isMember)(); }
    catch(e){ if(!/jwt|expired|claim|signature|unauthori[sz]ed|not authenticated/i.test(String(e&&e.message||''))) throw e; }   // 3.47.0: a sign-in the cloud refuses asks again
    if(m) return true; }
  /* one shared team login: only the team password is asked, once per phone; it then stays signed in */
  return new Promise(resolve=>{
    const d=dialog(`<form method="dialog" class="dlg-body" action="#">
      <h3>Team sign in</h3><p class="small">${esc(reason||'Saved designs are shared with the team.')}</p>
      <input type="email" name="username" autocomplete="username" value="${esc(C.teamEmail||'')}" hidden readonly>
      <div class="field"><label class="lbl" for="siPass">Team password</label>
        <div class="inline"><input type="password" id="siPass" name="password" autocomplete="current-password" required><button type="button" class="mini" id="siShow" aria-pressed="false">Show</button></div></div>
      <span class="small">${esc(signInNote())}</span>
      <div class="status" id="siStatus" role="status"></div>
      <div class="dlg-actions"><button type="button" class="mini" id="siCancel">Not now</button><button type="submit" class="btn" id="siGo">Sign in</button></div>
    </form>`);
    const $=id=>d.querySelector('#'+id);
    $('siCancel').onclick=()=>{ d.close(); resolve(false); };
    $('siShow').onclick=()=>{ const p=$('siPass'), on=p.type==='password'; p.type=on?'text':'password'; $('siShow').textContent=on?'Hide':'Show'; $('siShow').setAttribute('aria-pressed',String(on)); };
    d.addEventListener('cancel',()=>resolve(false));
    d.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault(); $('siGo').disabled=true; $('siStatus').textContent='Checking…';
      try{ await C.signInTeam($('siPass').value);
        if(await C.isMember()){ d.close(); resolve(true); try{ document.dispatchEvent(new CustomEvent('studio:signedin')); }catch(_){} }   // 3.47.0: saves that waited for the sign-in go now
        else { $('siStatus').textContent='This login is not on the team list.'; await C.signOut(); }
      }catch(err){ $('siStatus').textContent=saveText(err); }
      $('siGo').disabled=false;
    });
    setTimeout(()=>$('siPass').focus(),50);
  });
}
/* 3.47.0 (C15): a Home Screen app keeps its own sign-in, apart from Safari: the sign-in says which one this is */
function signInNote(){ const d=devWord(), ios=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||(/Macintosh/.test(navigator.userAgent||'')&&navigator.maxTouchPoints>1);
  if(standalone()) return 'Studio on your Home Screen keeps its own sign-in, apart from the browser. Sign in here once and it stays signed in.';
  if(ios) return 'You stay signed in in Safari on this '+d+'. Studio on your Home Screen signs in on its own, once.';
  return 'You stay signed in on this '+d+'. Tip: add Studio to your home screen so it never forgets.'; }
/* 2.59.0: one line for how far a team save got ("Sending photo 1 of 2 · 40%"), shared by the tool pages, Create and Video */
function saveWord(x){ if(!x) return 'Saving to the team…'; const pc=x.pct>0&&x.pct<1?' · '+Math.round(x.pct*100)+'%':'';
  if(x.text) return x.text;   /* video */
  if(x.retry) return 'The connection dropped. Trying again ('+x.retry+' of 3)…';   // 3.47.0
  if(x.step==='photo') return (x.n>1?'Sending photo '+x.i+' of '+x.n:'Sending the photo')+pc+'…';
  if(x.step==='cover') return 'Sending the cover'+pc+'…'; if(x.step==='video') return 'Sending the video'+pc+'…'; if(x.step==='check') return 'Checking it arrived…'; if(x.step==='resume') return 'The connection was cut off. Trying again…'; return 'Saving to the team…'; }
const newDesignId=()=>(crypto.randomUUID?crypto.randomUUID():'x'+Date.now().toString(36)+Math.random().toString(36).slice(2));
/* 2.59.0: Safari can run out of picture memory and then never answers toBlob: give up after 20 s (null = "could not make it").
   3.47.0: toBlob that gives nothing (or an empty file) is tried once more the other way (toDataURL), for a canvas up to the size of a
   1× story (2.1 MP: covers, Ideas pictures, the last export size). A bigger one gives null and the save steps down a size instead:
   toDataURL needs several times the memory, and a phone that is out of picture memory could close the page. Still nothing = null */
async function canvasBlob(c,type,q){ let b=await new Promise(r=>{ let done=false; const t=setTimeout(()=>{ if(!done){ done=true; r(null); } },20000);
    try{ c.toBlob(b=>{ if(!done){ done=true; clearTimeout(t); r(b); } },type,q); }catch(_){ done=true; clearTimeout(t); r(null); } });
  if(b&&b.size>0) return b;
  if(!(c.width*c.height<=2.1e6)) return null;
  try{ const u=c.toDataURL(type,q), i=u.indexOf(','); if(i>0&&u.length>i+64){ const t=(/^data:([^;,]+)/.exec(u)||[])[1]||type, bin=atob(u.slice(i+1)), a=new Uint8Array(bin.length); for(let k=0;k<bin.length;k++) a[k]=bin.charCodeAt(k); b=new Blob([a],{type:t}); } }catch(_){ b=null; }
  return b&&b.size>0?b:null; }
/* 3.47.0 (two people, one design): someone else saved the design after it was opened here. Resolves 'force' (Update anyway: the other
   one stays in Versions), 'copy' (Save as a copy: both stay) or 'cancel'. */
function conflictAsk(o){ o=o||{}; return new Promise(res=>{ const who=String(o.who||'').trim(), ago=o.at?agoWords(o.at):'';
  const d=dialog(`<div class="dlg-body"><h3>Someone else saved it</h3><p class="small" dir="auto">${esc('“'+(o.name||'This design')+'” was saved'+(who?' by '+who:' by someone else')+(ago?' '+ago:'')+', after you opened it. Update anyway replaces their version (theirs stays in Versions). Save as a copy keeps both.')}</p>
    <div class="dlg-actions"><button type="button" class="mini" data-c="cancel">Cancel</button><button type="button" class="mini" data-c="copy">Save as a copy</button><button type="button" class="btn" data-c="force">Update anyway</button></div></div>`);
  let done=false; const end=v=>{ if(done) return; done=true; try{ d.close(); }catch(_){} res(v); };
  d.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>end(b.dataset.c)); d.addEventListener('cancel',()=>end('cancel')); d.addEventListener('close',()=>end('cancel')); }); }
function agoWords(at){ const m=Math.round((Date.now()-Date.parse(at))/60000); if(!(m>=0)) return ''; if(m<1) return 'just now'; if(m<60) return m+' min ago'; const h=Math.round(m/60); if(h<24) return h+(h===1?' hour':' hours')+' ago'; const dd=Math.round(h/24); return dd+(dd===1?' day':' days')+' ago'; }

/* ---------- brands ---------- */
function registerBrand(b){ BRANDS[b.id]=b; }
/* occasion packs (w2-packs, mega): brands/<id>/packs/<pack>/pack.js calls Studio.registerPack({...}); the kit lists them (packs:['nd26']).
   useBrand() loads them and merges assets, textFills, create templates, template chips, palette add-ons and reels into the brand, so every
   consumer reads them exactly as if they were written in brand.js. aliases = {oldAssetId:newAssetId} keeps saved designs working after a rename. */
const PACKS={};
function registerPack(p){ if(p&&p.id) PACKS[p.id]=p; }
function packLocalYmd(now){ const d=now||new Date(), z=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()); }
/* the season a pack is in today ("2026" = it started in 2026), or '' when it is out of season. dates: {from:'MM-DD',to:'MM-DD'} (may wrap the new year)
   or a list of full ranges [{from:'2027-02-10',to:'2027-03-12'}] for occasions that move every year */
function packSeason(p,now){
  const ymd=packLocalYmd(now), y=+ymd.slice(0,4), list=[].concat((p&&p.dates)||[]);
  for(const d of list){ if(!d||!d.from||!d.to) continue;
    if(String(d.from).length>5) { if(ymd>=d.from&&ymd<=d.to) return String(d.from).slice(0,4); continue; }
    const f=y+'-'+d.from, t=y+'-'+d.to;
    if(f<=t){ if(ymd>=f&&ymd<=t) return String(y); }
    else { if(ymd>=f) return String(y); if(ymd<=t) return String(y-1); } }
  return '';
}
async function loadPacks(B){
  if(B._packsDone) return; B._packsDone=true; B.packList=[]; B.aliases=B.aliases||{};
  /* 2.26.0 faststart: every pack file is fetched at once (they used to load one after the other), then merged in the brand's order */
  const ids=(B.packs||[]), got=await Promise.all(ids.map(id=>PACKS[id]?1:loadScript(ROOT+'brands/'+B.id+'/packs/'+id+'/pack.js').then(()=>1,()=>0)));
  for(let i=0;i<ids.length;i++){ const id=ids[i]; if(!got[i]) continue;
    const p=PACKS[id]; if(!p) continue; B.packList.push(p);
    B.assets=(B.assets||[]).concat(p.assets||[]);
    B.textFills=(B.textFills||[]).concat(p.textFills||[]);
    if(p.templates&&p.templates.length){ B.create=B.create||{}; B.create.templates=(B.create.templates||[]).concat(p.templates); }
    if(p.templateCat&&p.templateCat.id) B.templateCats=(B.templateCats||[]).concat([p.templateCat]);
    if(p.palette&&p.palette.length){ const have=new Set((B.palette||[]).map(c=>c.id)); B.palette=(B.palette||[]).concat(p.palette.filter(c=>!have.has(c.id))); }
    if(p.reels&&p.reels.length) B.reels=(B.reels||[]).concat(p.reels);
    Object.assign(B.aliases,p.aliases||{});
  }
}
/* brand guide (4.0): brands/<id>/guide.js calls Studio.registerGuide({...}) (loaded only when the Brand kit page opens; assets/guide.js reads it).
   Colours the team adds in the guide join every colour picker, after the kit's own, from the copy on this device (studio:guide:<brand>, like the
   phrasebook). Only ever added: the kit's colours stay as they are, and designs keep their own hex. */
const GUIDES={};
function registerGuide(g){ if(g&&g.brand) GUIDES[g.brand]=g; }
const GU_KEY=id=>'studio:guide:'+id;
function guRows(id){ try{ const v=JSON.parse(localStorage.getItem(GU_KEY(id))); return v&&Array.isArray(v.rows)?v:{at:0,rows:[]}; }catch(_){ return {at:0,rows:[]}; } }
function guMerge(B,rows){ if(!B||!B.palette||!B.palette.length) return; const own=B.palette.filter(c=>!c.team), have=new Set(own.map(c=>String(c.hex).toUpperCase())), add=[];
  const list=v=>Array.isArray(v)?v:[];   // rows come from the cloud or this device: any odd shape is skipped, it may never stop a page
  list(rows).forEach(r=>list(r&&r.data&&r.data.blocks).forEach(b=>{ if(!b||b.type!=='colours'||b.hide) return; list(b.items).forEach(c=>{ const hex=normHex(c&&c.hex); if(!hex||c.hide||hex==='none'||have.has(hex)) return; have.add(hex); add.push({id:'team-'+hex.slice(1).toLowerCase(),name:String(c.name||hex),hex,team:true}); }); }));
  if(!add.length&&own.length===B.palette.length) return; B.palette.splice(0,B.palette.length,...own,...add); }
/* the team's edits made on another phone: asked for at most every 6 hours (the Brand kit page itself always asks) */
function guRefresh(B){ if(!B.guide||navigator.onLine===false||Date.now()-guRows(B.id).at<216e5) return;
  (async()=>{ try{ const C=await cloud(); if(!C||!C.guideSections||!(C.signedInHere?C.signedInHere():true)||!(await C.session())) return; const l=await C.guideSections(B.id), rows=l.map(r=>({section:r.section,data:r.data||null,updated_by:r.updated_by||null,updated_at:r.updated_at}));
    try{ localStorage.setItem(GU_KEY(B.id),JSON.stringify({at:Date.now(),rows})); }catch(_){} guMerge(B,rows); }catch(_){} })(); }
function brandId(){ const list=Studio.brandList||[]; const saved=store('studio:brand'); return list.includes(saved)?saved:(list[0]||null); }
/* phrasebook (mega): approved team lines join the brand's built-in phrases at brand load, from a cache (localStorage 'studio:phrases:<brand>'),
   so every picker reads them with no wait and offline. The brand kit's phraseCats maps each category to the phrase keys it joins.
   With no approved rows nothing changes. assets/phrasebook.js is the screen (flag "team"). */
const PH_KEY=id=>'studio:phrases:'+id;
function phCache(id){ try{ const r=JSON.parse(localStorage.getItem(PH_KEY(id))); return Array.isArray(r)?r:[]; }catch(_){ return []; } }
function phMerge(B,rows){
  if(!B.phrases) return;
  if(!B._phBase){ B._phBase={}; Object.keys(B.phrases).forEach(k=>{ B._phBase[k]=Array.isArray(B.phrases[k])?B.phrases[k].slice():B.phrases[k]; }); }
  Object.keys(B.phrases).forEach(k=>{ if(k in B._phBase) B.phrases[k]=Array.isArray(B._phBase[k])?B._phBase[k].slice():B._phBase[k]; else delete B.phrases[k]; });
  const ok=(rows||[]).filter(r=>r&&r.status==='approved'&&String(r.line||'').trim());
  B._phRows=ok.map(r=>({id:r.id,line:String(r.line).trim(),category:r.category||'other',author:r.author||null}));
  B._phRows.forEach(r=>{ const c=(B.phraseCats||[]).find(x=>x.id===r.category); (c&&c.keys||[]).forEach(k=>{
    const base=B._phBase[k]; if(base!==undefined&&!Array.isArray(base)) return;
    const cur=B.phrases[k]||(B.phrases[k]=[]); if(!cur.includes(r.line)) cur.push(r.line); }); });
}
let phBusy=null;
/* refresh the cache when signed in (bsr-settings: the phrasebook is part of Studio for everyone now) */
function phRefresh(B){
  if(phBusy) return; if(navigator.onLine===false) return;
  phBusy=(async()=>{ try{ const C=await cloud(); if(!C||!C.phrases||!(await C.session())) return;
    const rows=await C.phrases(B.id); try{ localStorage.setItem(PH_KEY(B.id),JSON.stringify(rows)); }catch(_){} phMerge(B,rows); try{ document.dispatchEvent(new CustomEvent('studio:phrases')); }catch(_){} }catch(_){} phBusy=null; })();
}
/* every approved line: the built-in phrases (all text values) plus the team's approved rows */
function phrasesApproved(detail){
  const B=BRAND; if(!B||!B.phrases) return [];
  const base=B._phBase||B.phrases, out=[], seen=new Set(), add=(line,cat,builtIn)=>{ line=String(line||'').trim(); if(!line||seen.has(line)) return; seen.add(line); out.push(detail?{line,category:cat,builtIn}:line); };
  Object.keys(base).forEach(k=>[].concat(base[k]).forEach(l=>{ if(typeof l==='string') add(l,k,true); }));
  (B._phRows||[]).forEach(r=>add(r.line,r.category,false));
  return out;
}
async function useBrand(id,opt){
  id=id||brandId(); if(!BRANDS[id]) await loadScript(ROOT+'brands/'+id+'/brand.js');
  BRAND=BRANDS[id]; BRAND.base=ROOT+'brands/'+id+'/';
  /* 2.26.0 faststart: asked for before the packs load, so the font file travels while they do */
  if(BRAND.fonts&&(BRAND.fonts.css||BRAND.fonts.google)&&!document.querySelector('link[data-brand-fonts]')){
    fontLink(BRAND.fonts.css?BRAND.base+BRAND.fonts.css:'https://fonts.googleapis.com/css2?'+BRAND.fonts.google+'&display=swap','brandFonts','1');
  }
  await loadPacks(BRAND);   // occasion packs (w2-packs): merged before any tool reads assets or templates
  phMerge(BRAND,phCache(id)); setTimeout(()=>{ phRefresh(BRAND); guRefresh(BRAND); },600); try{ guMerge(BRAND,guRows(id).rows); }catch(e){ console.warn('guide colours',e); }   // phrasebook (mega): approved team lines from the cache; refreshed in the background
  /* brand fonts (w1-fonts, mega): the kit's own local fonts.css when it has one, Google only as the fallback for a kit without it */
  document.documentElement.style.setProperty('--display','"'+BRAND.fonts.display+'",system-ui,sans-serif');
  Object.entries(BRAND.colors||{}).forEach(([k,v])=>document.documentElement.style.setProperty('--b-'+k,v));   // brand colours for style swatches
  document.documentElement.style.setProperty('--brand-sans','"'+BRAND.fonts.body+'",system-ui,sans-serif');   // the interface keeps its own font (--sans)
  if(!wipOn){ wipOn=true; wipStart(); }   // bc-work
  document.querySelectorAll('[data-brand-logo]').forEach(i=>{i.src=BRAND.base+BRAND.logo;i.alt=BRAND.name;});
  document.querySelectorAll('[data-brand-name]').forEach(e=>{e.textContent=BRAND.name;});
  const ic=document.querySelector('link[rel=icon]'); if(ic&&BRAND.icon) ic.href=BRAND.base+BRAND.icon;
  LOGO=await load(BRAND.base+BRAND.logo);
  const c=document.createElement('canvas'); c.width=LOGO.width; c.height=LOGO.height; const x=c.getContext('2d');
  x.drawImage(LOGO,0,0); x.globalCompositeOperation='source-in'; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); LOGO_LIGHT=c;
  const D=BRAND.fonts.display, B=BRAND.fonts.body, sample=BRAND.lang==='ar'?'نص عربي':'Sample';
  const brandLoads=async()=>{ await sheetIn(document.querySelector('link[data-brand-fonts]'),4000);   // the stylesheet first (see sheetIn)
    await Promise.all([document.fonts.load('120px "'+D+'"',sample),document.fonts.load('800 40px "'+B+'"',sample),document.fonts.load('600 40px "'+B+'"',sample)]); };
  /* the hub draws no brand-font canvases: it never waits (1.43.0: waiting held Home and Saved up to 4 s on a slow connection) */
  if(!(opt&&opt.noFontWait)){ try{ await Promise.race([brandLoads(),new Promise(r=>setTimeout(r,4000))]); }catch(_){} }
  return BRAND;
}

/* tokens (mega w1) — Studio.tokens(format): the brand's design tokens (brand.tokens) merged over neutral engine defaults.
   format: 'story'|'post'|'square'|'highlight' (default 'story'). Returns {format,w,h,type:{headline,sub,body,small},space,radius,shadow,safe}.
   Studio.tokens.raw() = the brand's tokens block as written. Read-only copies: change a brand's look in its brand.js. */
const TOK_DEFAULT={
  formats:{story:[1080,1920],post:[1080,1350],square:[1080,1080],highlight:[1080,1920]},
  type:{headline:{size:120,lh:1.2,font:'display',wt:''},sub:{size:46,lh:1.2,font:'body',wt:''},body:{size:40,lh:1.2,font:'body',wt:''},small:{size:34,lh:1.2,font:'body',wt:''}},
  space:[8,16,24,32,48,64,80],
  radius:{sm:16,md:32,lg:48,pill:999},
  shadow:{soft:{blur:24,y:2,color:'rgba(0,0,0,.45)'},lift:{blur:48,y:16,color:'rgba(0,0,0,.3)'}},
  safe:{story:{top:250,bottom:300,side:72},post:{top:0,bottom:0,side:72},square:{top:0,bottom:0,side:72},highlight:{top:0,bottom:0,side:0}}
};
const tokMerge=(a,b)=>{ if(Array.isArray(b)) return b.slice(); if(!b||typeof b!=='object') return b===undefined?a:b; const o={...(a&&typeof a==='object'&&!Array.isArray(a)?a:{})}; Object.keys(b).forEach(k=>{ o[k]=tokMerge(o[k],b[k]); }); return o; };
function tokens(format){
  const raw=(BRAND&&BRAND.tokens)||{}, f=format&&(TOK_DEFAULT.formats[format]||(raw.formats||{})[format])?format:'story', all=tokMerge(TOK_DEFAULT,raw), size=all.formats[f];
  const typ=raw.type&&raw.type[f]?tokMerge(TOK_DEFAULT.type,raw.type[f]):TOK_DEFAULT.type, safe=all.safe[f]||all.safe.story;
  return JSON.parse(JSON.stringify({format:f,w:size[0],h:size[1],type:typ,space:all.space,radius:all.radius,shadow:all.shadow,safe}));
}
tokens.raw=()=>JSON.parse(JSON.stringify((BRAND&&BRAND.tokens)||{}));
const tokFormat=(w,h)=>h>=1900?'story':h>=1300?'post':'square';   // the format a canvas belongs to (a highlight cover is drawn on the story canvas)

/* Halve a big photo step by step down to the size it is drawn at, so saved stories stay sharp. */
/* Only used while saving; emptied right after so phones get their memory back. */
let SHARP=new Map();
function sharp(im,tw,th){
  tw=Math.round(tw); th=Math.round(th);
  if(im.width<=tw*1.02||im.height<=th*1.02) return im;   // never enlarge: the photo is drawn from its own pixels
  const key=tw+'x'+th; let cache=SHARP.get(im); if(!cache){cache={};SHARP.set(im,cache);} if(cache[key]) return cache[key];
  return cache[key]=stepDown(im,tw,th);
}
function freeSharp(){ SHARP.forEach(c=>Object.values(c).forEach(cv=>{cv.width=cv.height=0;})); SHARP=new Map(); STKX.forEach(m=>m.forEach(c=>{c.width=c.height=0;})); STKX=new Map(); }

/* ---------- 3.26.0 sticker look: an outline around a cut-out (any colour; width in the layer's own units) and a soft shadow.
   The outline is the picture's shape grown by a true distance (an exact distance map, Felzenszwalb), so thin parts and holes stay
   round. In the preview the distance map is kept per picture, so dragging the width only re-colours it; saving builds it again at
   the saved size (freed with the sharp copies). A layer without an outline or a shadow draws exactly as before. ---------- */
const STK=new WeakMap(), STK_PAD=40;   // STK_PAD: the widest outline the slider gives, in the layer's own units
let STKX=new Map();                    // the saved picture's outlines, emptied by freeSharp()
function stkEdt1(f,n,d,v,z){
  let k=0; v[0]=0; z[0]=-1e20; z[1]=1e20;
  for(let q=1;q<n;q++){ let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);
    while(s<=z[k]){ k--; s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]); }
    k++; v[k]=q; z[k]=s; z[k+1]=1e20; }
  k=0; for(let q=0;q<n;q++){ while(z[k+1]<q) k++; const r=q-v[k]; d[q]=r*r+f[v[k]]; }
}
/* squared distance from every cell to the nearest cell of the picture (alpha ≥ 50%), in place */
function stkEdt(f,w,h){
  const n=Math.max(w,h), t=new Float64Array(n), d=new Float64Array(n), v=new Int32Array(n), z=new Float64Array(n+1);
  for(let x=0;x<w;x++){ for(let y=0;y<h;y++) t[y]=f[y*w+x]; stkEdt1(t,h,d,v,z); for(let y=0;y<h;y++) f[y*w+x]=d[y]; }
  for(let y=0;y<h;y++){ const o=y*w; for(let x=0;x<w;x++) t[x]=f[o+x]; stkEdt1(t,w,d,v,z); for(let x=0;x<w;x++) f[o+x]=d[x]; }
}
function stkField(src,w,hh,pad,q){
  const gw=Math.max(1,Math.ceil((w+2*pad)*q)), gh=Math.max(1,Math.ceil((hh+2*pad)*q));
  const c=document.createElement('canvas'); c.width=gw; c.height=gh; const x=c.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(src,pad*q,pad*q,w*q,hh*q);
  const a=x.getImageData(0,0,gw,gh).data; c.width=c.height=0;
  const f=new Float32Array(gw*gh); for(let i=0,j=3;i<f.length;i++,j+=4) f[i]=a[j]>=128?0:1e10;
  stkEdt(f,gw,gh); return {f,gw,gh,q,pad};
}
let STK_RGB=null;
function stkRgb(col){ const x=STK_RGB||(STK_RGB=document.createElement('canvas').getContext('2d')); x.fillStyle='#000'; x.fillStyle=String(col||'#fff'); const v=x.fillStyle;
  if(v[0]==='#') return [1,3,5].map(i=>parseInt(v.slice(i,i+2),16)); const m=v.match(/[\d.]+/g)||[0,0,0]; return [+m[0],+m[1],+m[2]]; }
/* the outline: a solid shape where the distance is ≤ r (soft over its last pixel) */
function stkPaint(fld,r,col){
  const {f,gw,gh,q}=fld, c=document.createElement('canvas'); c.width=gw; c.height=gh; const x=c.getContext('2d');
  const img=x.createImageData(gw,gh), p=img.data, R=r*q+.5, lim=(R+1)*(R+1), [cr,cg,cb]=stkRgb(col);
  for(let i=0,j=0;i<f.length;i++,j+=4){ const dd=f[i]; if(dd>=lim) continue; const a=R-Math.sqrt(dd); if(a<=0) continue; p[j]=cr; p[j+1]=cg; p[j+2]=cb; p[j+3]=a>=1?255:Math.round(a*255); }
  x.putImageData(img,0,0); return c;
}
/* pixels per unit for the outline: the drawn size, in √2 steps in the preview (a pinch rarely rebuilds it), never more than ~1.2M
   cells in the preview and ~4M when saving (a flat colour scaled up a little still has a clean edge) */
function stkQ(px,w,hh,pad,preview){ let q=px; if(preview) q=Math.pow(2,Math.ceil(Math.log2(Math.max(q,1/64))*2)/2);
  return Math.max(1/64,Math.min(q,Math.sqrt((preview?1.2e6:4e6)/((w+2*pad)*(hh+2*pad))))); }
let STK_N=0;   // distance maps built (the tests read it: two copies of one picture must not rebuild each other's every frame)
const stkCap=(m,n)=>{ while(m.size>n){ const k0=m.keys().next().value, v=m.get(k0); m.delete(k0); (v.cvs||new Map([[0,v]])).forEach(c=>{ c.width=c.height=0; }); } };
function stkBack(src,w,hh,r,col,px,preview){
  if(preview){ let m=STK.get(src); if(!m){ m=new Map(); STK.set(src,m); }   // per picture: one map per drawn size, one outline per width + colour
    const fk=w+'|'+hh, q=stkQ(px,w,hh,STK_PAD,true); let e=m.get(fk);
    if(!e||e.fld.q<q){ if(e) e.cvs.forEach(c=>{ c.width=c.height=0; }); e={fld:stkField(src,w,hh,STK_PAD,q),cvs:new Map()}; STK_N++; }   // a smaller drawing reuses a finer map
    m.delete(fk); m.set(fk,e); stkCap(m,4);
    const pk=r+'|'+col; let cv=e.cvs.get(pk); if(!cv) cv=stkPaint(e.fld,r,col); e.cvs.delete(pk); e.cvs.set(pk,cv); stkCap(e.cvs,4);
    return {cv,pad:STK_PAD}; }
  const pad=Math.ceil(r)+1, q=stkQ(px,w,hh,pad,false), key=w+'|'+hh+'|'+r+'|'+col+'|'+q;
  let m=STKX.get(src); if(!m){ m=new Map(); STKX.set(src,m); }
  if(!m.has(key)){ m.set(key,stkPaint(stkField(src,w,hh,pad,q),r,col)); STK_N++; }
  return {cv:m.get(key),pad};
}
/* 3.39.0 a shape or drawn sticker with the soft shadow: drawn whole on its own canvas at the output size, then put down once with the
   same shadow as the sticker look (stickerDraw), so a stroke and its fill cast one shadow, not two overlapping ones */
function shapeShadow(ctx,a,w,hh,fill,so,px){
  const m=Math.max(w,hh), sp=Math.ceil((so&&so.stroke&&so.sw>0?+so.sw:0)+4), cw=Math.max(1,Math.ceil((w+2*sp)*px)), ch=Math.max(1,Math.ceil((hh+2*sp)*px));
  const c=document.createElement('canvas'); c.width=cw; c.height=ch; const x=c.getContext('2d'); x.scale(cw/(w+2*sp),ch/(hh+2*sp)); x.translate(sp,sp); drawShape(x,a,w,hh,fill,so);
  ctx.save(); ctx.shadowColor='rgba(0,0,0,.34)'; ctx.shadowBlur=Math.min(160,m*.035*px); ctx.shadowOffsetX=0; ctx.shadowOffsetY=m*.014*px;
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high'; ctx.drawImage(c,-sp,-sp,w+2*sp,hh+2*sp); ctx.restore(); c.width=c.height=0; }
/* draw a picture with its sticker look inside a layer box (0,0)-(w+2r,hh+2r); px = output pixels per unit (k × scale) */
let STK_TMP=null;
function stickerDraw(ctx,o){
  const {src,pic,w,hh,r,px}=o, back=o.col&&r>0?stkBack(src,w,hh,r,o.col,px,o.preview):null;
  const shade=c=>{ if(!o.shadow) return; const m=Math.max(w,hh)+2*r; c.shadowColor='rgba(0,0,0,.34)'; c.shadowBlur=Math.min(160,m*.035*px); c.shadowOffsetX=0; c.shadowOffsetY=m*.014*px; };
  ctx.save(); ctx.translate(r,r);
  if(back&&ctx.globalAlpha<1){   // see-through layer: put the outline and the picture together first, so the outline never shows through
    const P=back.pad, cw=Math.max(1,Math.ceil((w+2*P)*px)), ch=Math.max(1,Math.ceil((hh+2*P)*px));
    const c=STK_TMP||(STK_TMP=document.createElement('canvas')); if(c.width<cw||c.height<ch){ c.width=Math.max(c.width,cw); c.height=Math.max(c.height,ch); }
    const x=c.getContext('2d'); x.clearRect(0,0,cw,ch); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
    x.drawImage(back.cv,0,0,cw,ch); x.drawImage(pic,P*px,P*px,w*px,hh*px);
    shade(ctx); ctx.drawImage(c,0,0,cw,ch,-P,-P,cw/px,ch/px);
    if(!o.preview){ c.width=c.height=0; STK_TMP=null; }
  } else if(back){ ctx.save(); shade(ctx); ctx.drawImage(back.cv,-back.pad,-back.pad,w+2*back.pad,hh+2*back.pad); ctx.restore(); ctx.drawImage(pic,0,0,w,hh); }
  else { shade(ctx); ctx.drawImage(pic,0,0,w,hh); }
  ctx.restore();
}

/* ---------- photo looks: a few calm colour moods for a photo, drawn as blend layers over it (same result at any size,
   so the saved 2160×3840 picture matches the preview). fx = {look:'warm', light:-1…1}; kept per photo in the design. ---------- */
const PHOTO_LOOKS=[
  {id:'',label:'Original',ops:[]},
  {id:'bright',label:'Bright',ops:[['soft-light','#ffffff',.5],['screen','#ffffff',.08]]},
  {id:'warm',label:'Warm',ops:[['soft-light','#ffa75a',.38],['multiply','#fff2e0',.45]]},
  {id:'cool',label:'Cool',ops:[['soft-light','#4d94ff',.4],['multiply','#eef4ff',.4]]},
  {id:'vivid',label:'Vivid',ops:[['saturation','hsl(0,100%,50%)',.3],['soft-light','#ffffff',.18]]},
  {id:'mono',label:'B&W',ops:[['saturation','#808080',1],['soft-light','#000000',.15]]},
  {id:'soft',label:'Soft',ops:[['saturation','#808080',.3],['screen','#4a3b30',.35]]}
];
function photoFx(ctx,fx,x,y,w,h){
  if(!fx) return; const L=PHOTO_LOOKS.find(l=>l.id===(fx.look||''))||PHOTO_LOOKS[0], v=+fx.light||0;
  const ops=L.ops.slice(); if(v>0) ops.push(['soft-light','#ffffff',v*.6],['screen','#ffffff',v*.08]); if(v<0) ops.push(['soft-light','#000000',-v*.55],['source-over','#000000',-v*.1]);
  if(!ops.length) return;
  ctx.save(); ops.forEach(([m,c,a])=>{ ctx.globalCompositeOperation=m; ctx.globalAlpha=a; ctx.fillStyle=c; ctx.fillRect(x,y,w,h); }); ctx.restore();
}
const hasFx=fx=>!!fx&&(!!fx.look||!!+fx.light);
/* 2.76.0: the Light value that brings a photo's middle brightness near the middle (-0.4 … +0.8, steps of 0.05; null if unreadable) */
function autoLight(im){ try{ const n=48, c=document.createElement('canvas'); c.width=c.height=n; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,n,n);
  const d=x.getImageData(0,0,n,n).data, L=[]; for(let i=0;i<d.length;i+=4) L.push((.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255); L.sort((a,b)=>a-b);
  const k=Math.floor(L.length*.02), mid=L.slice(k,L.length-k), m=mid.reduce((a,b)=>a+b,0)/mid.length;
  let v=(.5-m)*2.2; v=Math.max(-.4,Math.min(.8,v)); v=Math.round(v*20)/20; return Math.abs(v)<.1?0:v; }catch(e){ return null; } }

/* ---------- drawing helpers handed to each tool ----------
   Every text, button, place line and logo is a LAYER with an id. The tool says where it goes by default;
   the person can then drag it, resize it, recolour it or hide it, and the change is kept as an offset. */
let onAssetLoad=null;
/* Flip (mirror left to right): only for pictures, stickers and shapes. Words are never mirrored: text, buttons, the logo
   (a tinted asset) and any brand asset marked noFlip:true keep their way round even if a recipe says flip. */
const canFlip=b=>!!b&&(b.kind==='asset'||b.kind==='sticker'||b.kind==='shape')&&!b.noFlip;
/* Backgrounds (1.21.0): a calm, tone-on-tone finish over a solid ground (whatever colour the style or the person picked), so
   it suits any brand and any colour. Drawn in story units, so the preview and a 2× save look the same. 'plain' (or nothing,
   as in every older design) draws nothing extra: those designs stay pixel for pixel the same. Not a layer. */
const gIc=(k,inner)=>`<svg width="30" height="46" viewBox="0 0 30 46" aria-hidden="true"><defs><clipPath id="gfxc-${k}"><rect x="1" y="1" width="28" height="44" rx="3.5"/></clipPath></defs><g clip-path="url(#gfxc-${k})">${inner}</g><rect x=".5" y=".5" width="29" height="45" rx="4" fill="none" stroke="currentColor" opacity=".35"/></svg>`;
const GRAIN_IC=[[4,6],[11,4],[20,8],[25,13],[7,15],[15,12],[22,20],[3,24],[12,22],[18,28],[26,27],[6,33],[14,36],[22,35],[9,41],[19,42],[25,40],[4,11],[16,18],[10,29]];
const GROUNDS=[
  {v:'plain',l:'Plain',ic:gIc('plain','')},
  {v:'fade',l:'Fade',ic:gIc('fade','<defs><linearGradient id="gfxf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".55"/></linearGradient></defs><rect width="30" height="46" fill="url(#gfxf)"/>')},
  {v:'glow',l:'Glow',ic:gIc('glow','<defs><radialGradient id="gfxg" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".6"/></radialGradient></defs><rect width="30" height="46" fill="url(#gfxg)"/>')},
  {v:'dots',l:'Dots',ic:gIc('dots',Array.from({length:30},(_,i)=>`<circle cx="${3.5+(i%5)*5.75}" cy="${4+Math.floor(i/5)*7.6}" r="1.3" fill="currentColor" opacity=".7"/>`).join(''))},
  {v:'lines',l:'Lines',ic:gIc('lines',Array.from({length:12},(_,i)=>`<path d="M${-46+i*7.5} 46 L${i*7.5} 0" stroke="currentColor" stroke-width="1.4" opacity=".55"/>`).join(''))},
  {v:'grain',l:'Grain',ic:gIc('grain',GRAIN_IC.map(([x,y])=>`<rect x="${x}" y="${y}" width="1.6" height="1.6" fill="currentColor" opacity=".75"/>`).join(''))},
  /* r3-backgrounds: more finishes, in three groups (g) for the picker; the six above keep drawing exactly as before */
  {v:'sweep',l:'Sweep',ic:gIc('sweep','<defs><linearGradient id="gfxw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".05"/><stop offset="1" stop-color="currentColor" stop-opacity=".6"/></linearGradient></defs><rect width="30" height="46" fill="url(#gfxw)"/>')},
  {v:'spot',l:'Spot',ic:gIc('spot','<defs><radialGradient id="gfxs" cx=".5" cy=".46" r=".6"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset=".45" stop-color="currentColor" stop-opacity=".12"/><stop offset="1" stop-color="currentColor" stop-opacity=".65"/></radialGradient></defs><rect width="30" height="46" fill="url(#gfxs)"/>')},
  {v:'mesh',l:'Mesh',ic:gIc('mesh','<defs><radialGradient id="gfxm1"><stop offset="0" stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient><radialGradient id="gfxm2"><stop offset="0" stop-color="currentColor" stop-opacity=".4"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="4" cy="8" r="20" fill="url(#gfxm1)"/><circle cx="29" cy="24" r="18" fill="url(#gfxm2)"/><circle cx="7" cy="42" r="19" fill="url(#gfxm1)"/>')},
  {v:'grid',l:'Grid',ic:gIc('grid',Array.from({length:6},(_,i)=>`<path d="M${3+i*5.2} 0V46" stroke="currentColor" stroke-width="1" opacity=".5"/>`).join('')+Array.from({length:9},(_,i)=>`<path d="M0 ${3+i*5.2}H30" stroke="currentColor" stroke-width="1" opacity=".5"/>`).join(''))},
  {v:'waves',l:'Waves',ic:gIc('waves',Array.from({length:6},(_,i)=>`<path d="M-2 ${6+i*7.5} q4.5 -4 8.5 0 t8.5 0 t8.5 0 t8.5 0" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".6"/>`).join(''))},
  {v:'rings',l:'Rings',ic:gIc('rings',[9,17,25,33,41,49].map(r=>`<circle cx="0" cy="46" r="${r}" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".6"/>`).join(''))},
  {v:'paper',l:'Paper',ic:gIc('paper',Array.from({length:16},(_,i)=>{ const x=3+(i*11)%25, y=3+(i*17)%40; return `<path d="M${x} ${y} q3 -1.4 6 ${(i%3)-1}" fill="none" stroke="currentColor" stroke-width=".9" opacity=".6"/>`; }).join(''))},
  {v:'linen',l:'Linen',ic:gIc('linen',Array.from({length:12},(_,i)=>`<path d="M0 ${2+i*3.9}H30" stroke="currentColor" stroke-width=".9" opacity=".45"/>`).join('')+Array.from({length:8},(_,i)=>`<path d="M${2+i*3.9} 0V46" stroke="currentColor" stroke-width=".9" opacity=".45"/>`).join(''))}
];
const GROUND_GROUPS=[['Gradients',['fade','glow','sweep','spot','mesh']],['Patterns',['dots','lines','grid','waves','rings']],['Textures',['grain','paper','linen']]];
GROUNDS.forEach(g=>{ const gr=GROUND_GROUPS.find(x=>x[1].includes(g.v)); if(gr) g.g=gr[0]; });
const GROUND_K={soft:.6,medium:1,strong:1.6};   // Strength: Medium is exactly the original drawing
const mkRand=seed=>{ let s=seed; return ()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
let DITHER=null;   // a tiny seeded noise tile that breaks up banding in the soft gradients
const ditherTile=()=>{ if(DITHER) return DITHER; const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'), im=x.createImageData(128,128), r=mkRand(77031);
  for(let i=0;i<128*128;i++){ const v=r()<.5?0:255; im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v; im.data[i*4+3]=Math.round(3+r()*4); } x.putImageData(im,0,0); return DITHER=c; };
const dither=(ctx,W,H)=>{ try{ const p=ctx.createPattern(ditherTile(),'repeat'); ctx.save(); ctx.fillStyle=p; ctx.fillRect(0,0,W,H); ctx.restore(); }catch(_){} };
const PAPER=(()=>{ const r=mkRand(20261111); return Array.from({length:2600},()=>[r(),r(),r()*Math.PI*2,14+r()*30,(r()-.5)*.9,r()]); })();   // x, y, angle, length, bend, tone
const GRAIN=(()=>{ let s=20261029; const r=()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  return Array.from({length:9000},()=>[r(),r(),r()]); })();   // the same speckles every time: a design reopens exactly as it was
function groundFx(ctx,kind,color,W,H,strength){   /* r3-backgrounds: strength = soft | medium | strong (nothing = medium) */
  if(!kind||kind==='plain'||!GROUNDS.some(g=>g.v===kind)) return;
  const dk=!isLight(color), tone=dk?'255,255,255':'0,0,0', k=GROUND_K[strength]||1, m=x=>k===1?x:Math.min(1,+(x*k).toFixed(4)), a=(l,d)=>`rgba(${tone},${m(dk?d:l)})`;
  ctx.save();
  if(kind==='fade'){   // light grounds deepen toward the bottom; dark grounds lift toward the top
    const g=ctx.createLinearGradient(0,0,0,H);
    if(dk){ g.addColorStop(0,a(0,.11)); g.addColorStop(.75,a(0,0)); } else { g.addColorStop(.15,a(0,0)); g.addColorStop(1,a(.14,0)); }
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  } else if(kind==='glow'){   // a soft light high up, gently darker at the edges
    const g=ctx.createRadialGradient(W/2,H*.3,0,W/2,H*.3,H*.82);
    g.addColorStop(0,`rgba(255,255,255,${m(dk?.13:.55)})`); g.addColorStop(.38,`rgba(255,255,255,${m(dk?.04:0)})`); g.addColorStop(1,`rgba(0,0,0,${m(dk?.2:.15)})`);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  } else if(kind==='dots'){
    const sp=40; ctx.fillStyle=a(.09,.1); ctx.beginPath();
    for(let y=sp/2,row=0;y<H;y+=sp,row++) for(let x=(row%2?sp:sp/2);x<W+sp;x+=sp){ ctx.moveTo(x+3.2,y); ctx.arc(x,y,3.2,0,Math.PI*2); }
    ctx.fill();
  } else if(kind==='lines'){
    const sp=46; ctx.strokeStyle=a(.075,.085); ctx.lineWidth=3; ctx.beginPath();
    for(let x=-H;x<W+sp;x+=sp){ ctx.moveTo(x,H); ctx.lineTo(x+H,0); }
    ctx.stroke();
  } else if(kind==='grain'){   // paper-like speckles: mostly the ground's shadow tone, a few light ones
    ctx.fillStyle=a(.085,.09); ctx.beginPath(); GRAIN.forEach(([x,y,z],i)=>{ if(i%3) ctx.rect(x*W,y*H,1.6+z*1.6,1.6+z*1.6); }); ctx.fill();
    ctx.fillStyle=dk?`rgba(0,0,0,${m(.18)})`:`rgba(255,255,255,${m(.5)})`; ctx.beginPath(); GRAIN.forEach(([x,y,z],i)=>{ if(!(i%3)) ctx.rect(x*W,y*H,1.6+z*1.6,1.6+z*1.6); }); ctx.fill();

  } else if(kind==='sweep'){   // a soft diagonal: light one corner, shade the other
    const g=ctx.createLinearGradient(0,0,W,H);
    g.addColorStop(0,`rgba(255,255,255,${m(dk?.1:.5)})`); g.addColorStop(.5,`rgba(255,255,255,0)`); g.addColorStop(1,`rgba(0,0,0,${m(dk?.26:.13)})`);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H); dither(ctx,W,H);
  } else if(kind==='spot'){   // a pool of light in the middle, a quiet vignette round it
    const g=ctx.createRadialGradient(W/2,H*.46,0,W/2,H*.46,H*.66);
    g.addColorStop(0,`rgba(255,255,255,${m(dk?.12:.6)})`); g.addColorStop(.4,`rgba(255,255,255,${m(dk?.03:.12)})`); g.addColorStop(1,`rgba(0,0,0,${m(dk?.34:.18)})`);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H); dither(ctx,W,H);
  } else if(kind==='mesh'){   // three big soft blobs: light, shade, light
    [[.1,.1,.95,255,dk?.1:.55],[1,.52,.9,0,dk?.3:.12],[.12,.95,.85,255,dk?.08:.4],[.9,.05,.6,0,dk?.2:.07]].forEach(([x,y,r,c,al])=>{
      const g=ctx.createRadialGradient(x*W,y*H,0,x*W,y*H,r*H*.72); g.addColorStop(0,`rgba(${c},${c},${c},${m(al)})`); g.addColorStop(1,`rgba(${c},${c},${c},0)`);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H); });
    dither(ctx,W,H);
  } else if(kind==='grid'){   // a fine square grid
    const sp=60; ctx.fillStyle=a(.065,.075);
    for(let x=sp/2;x<W;x+=sp) ctx.fillRect(x-1,0,2,H);
    for(let y=sp/2;y<H;y+=sp) ctx.fillRect(0,y-1,W,2);
  } else if(kind==='waves'){   // calm wavy lines
    ctx.strokeStyle=a(.07,.08); ctx.lineWidth=3; ctx.lineJoin='round'; ctx.beginPath();
    for(let y=-20;y<H+60;y+=56){ ctx.moveTo(-10,y); for(let x=-10;x<=W+10;x+=10) ctx.lineTo(x,y+Math.sin(x/W*Math.PI*4+y*.004)*22); }
    ctx.stroke();
  } else if(kind==='rings'){   // wide arcs rising from the bottom-left corner, fading as they go
    const R=Math.hypot(W,H);
    for(let r=130,i=0;r<R;r+=110,i++){ ctx.strokeStyle=a(.085*(1-r/R*.75),.1*(1-r/R*.75)); ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,H,r,-Math.PI/2,0); ctx.stroke(); }
  } else if(kind==='paper'){   // fine fibres and a faint shade at the edges
    ctx.lineWidth=1.6; ctx.lineCap='round';
    [[a(.075,.08),i=>i%4],[dk?'rgba(0,0,0,'+m(.2)+')':'rgba(255,255,255,'+m(.55)+')',i=>!(i%4)]].forEach(([c,t],j)=>{ ctx.strokeStyle=c; ctx.beginPath();
      PAPER.forEach(([x,y,an,len,bend],i)=>{ if(!t(i)) return; const x0=x*W,y0=y*H,dx=Math.cos(an)*len,dy=Math.sin(an)*len; ctx.moveTo(x0,y0); ctx.quadraticCurveTo(x0+dx/2-dy*bend,y0+dy/2+dx*bend,x0+dx,y0+dy); }); ctx.stroke(); });
    const g=ctx.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,H*.85); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${m(dk?.2:.07)})`); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  } else if(kind==='linen'){   // woven cross-hatch: threads over and under
    const sp=6;
    for(let y=0,i=0;y<H;y+=sp,i++){ ctx.fillStyle=a(i%3?.03:.05,i%3?.035:.06); ctx.fillRect(0,y,W,2.4); }
    for(let x=0,i=0;x<W;x+=sp,i++){ ctx.fillStyle=a(i%3?.03:.05,i%3?.035:.06); ctx.fillRect(x,0,2.4,H); }
    ctx.fillStyle=dk?'rgba(0,0,0,'+m(.1)+')':'rgba(255,255,255,'+m(.3)+')';
    for(let y=0,i=0;y<H;y+=sp*2,i++) for(let x=(i%2)*sp;x<W;x+=sp*2) ctx.fillRect(x+1,y+1,sp-2,sp-2);
  }
  ctx.restore();
}
/* the Background picker a tool puts in its Style sheet: Studio.groundField({style:[...]}) (when = the styles that have a ground) */
const groundField=(when,label)=>({id:'gfx',type:'seg',in:'style',label:label||'Background',default:'plain',cols:3,...(when?{when}:{}),options:GROUNDS.map(({v,l,ic,g})=>({v,l,ic,g})),
  /* r3-backgrounds: the Strength choice rides along as a second field (shown once a finish is chosen) */
  more:[{id:'gfxs',type:'seg',in:'style',label:'Strength',default:'medium',cols:3,when:{...(when||{}),field:'gfx',is:GROUNDS.filter(g=>g.v!=='plain').map(g=>g.v)},options:[{v:'soft',l:'Soft'},{v:'medium',l:'Medium'},{v:'strong',l:'Strong'}]}]});
const BLURS=new WeakMap();   // photo -> blurred tiny copies for h.backdrop
let pieceTap=null;   /* bsr-board: set by Studio.renderer.pieces() while it cuts a page into Board layers */
/* video: a photo box can hold a video (p.vid; p.img is its poster at the video's shape, so every measure works as for a photo). VIDF gives the
   frame to draw now: the playing one in the preview, the exporter's in an export; null = the poster (covers, thumbnails, Board pieces). */
let VIDF=null, VBLUR=null, VGROUND=null;
const isVidFile=f=>!!f&&(/^video\//.test(f.type||'')||(!f.type&&/\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name||'')));
/* a patterned ground costs most of a frame: painted once, then copied 1:1 (the same pixels) while a video plays or is made */
function vidGround(ctx,color,kind,strength,scale){ const w=Math.round(W*scale), hh=Math.round(H*scale), key=[color,kind,strength,w,hh].join('|');
  if(!VGROUND||VGROUND.key!==key){ const c=VGROUND?VGROUND.c:document.createElement('canvas'); c.width=w; c.height=hh; const x=c.getContext('2d'); x.scale(scale,scale); x.fillStyle=color; x.fillRect(0,0,W,H); groundFx(x,kind,color,W,H,strength); VGROUND={key,c}; }
  ctx.drawImage(VGROUND.c,0,0,W,H); }
let framePass=false;   // set by renderPage() while it draws a frame-only PNG (see the end of makeHelpers)
function makeHelpers(ctx,S,preview,reg,scale,off,perPage){
  off=off||0;   // first photo of the current page (carousels)
  const ix=(i,opt)=>opt&&opt.page!=null?opt.page*(perPage||1)+i:off+i;   // opt.page: a photo from another slide (panoramas)
  const B=BRAND, C=B.colors, dir=B.dir||'ltr';
  const L=id=>S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false});
  function fitSize(text,size,weight,family,maxW){ let s=size; for(;;){ ctx.font=(weight?weight+' ':'')+s+'px "'+family+'"'; if(ctx.measureText(text).width<=maxW||s<=24) return s; s-=2; } }
  function box(m,size){ return {a:m.actualBoundingBoxAscent||size*.75, d:m.actualBoundingBoxDescent||size*.25}; }
  /* place a layer: compute its default box, apply the person's offset/scale, draw it, remember it for picking */
  function layer(id,label,bx,draw,opt){
    const l=L(id); const cx=bx.x+bx.w/2+l.dx, cy=bx.y+bx.h/2+l.dy, k=l.k;
    if(l.hidden){ reg.push({id,label,hidden:true,...opt}); return; }
    if(pieceTap) pieceTap.cut();   /* bsr-board */
    const rot=(l.rot||0)*Math.PI/180;   // rotation in degrees, around the layer's centre
    const fl=l.flip&&canFlip(opt)?-1:1;   // flip: mirrored in the layer's own frame, so it turns the same way after
    ctx.save(); if(l.op!=null&&l.op<1) ctx.globalAlpha*=Math.max(0,l.op); ctx.translate(cx,cy); if(rot) ctx.rotate(rot); ctx.scale(k*fl,k); ctx.translate(-bx.w/2,-bx.h/2); draw(l.color); ctx.restore();
    const rw=bx.w*k, rh=bx.h*k, c=Math.abs(Math.cos(rot)), s=Math.abs(Math.sin(rot)), ew=rw*c+rh*s, eh=rw*s+rh*c;   // box around the turned layer
    reg.push({id,label,x:cx-ew/2,y:cy-eh/2,w:ew,h:eh,cx,cy,rw,rh,rot,...opt});
    if(pieceTap) pieceTap.layer({...reg[reg.length-1],k,flip:fl<0,color:l.color||null});   /* bsr-board */
  }
  const h={W,H,ctx,rr,brand:B,C,dir,isLight,glyph,   /* components (mega w2): h.glyph for Studio.comp */
    get tok(){ return tokens(tokFormat(W,H)); },   // tokens (mega w1): the brand's design tokens for this canvas, read-only
    phrase(key){ return (B.phrases&&B.phrases[key])||''; },
    /* fill the whole story with a ground colour and its Background finish (groundFx); kind 'plain' = just the colour */
    ground(color,kind,strength){ (reg.grounds||(reg.grounds=[])).push(color); if(VIDF&&kind&&kind!=='plain'){ vidGround(ctx,color,kind,strength,scale); return; }/* video */ ctx.fillStyle=color; ctx.fillRect(0,0,W,H); groundFx(ctx,kind,color,W,H,strength); },
    photoAspect(i,opt){const p=S.photos[ix(i,opt)];return p&&p.img?p.img.width/p.img.height:1.5;},
    photo(i,x,y,w,hh,opt){
      opt=opt||{}; const p=S.photos[ix(i,opt)], rot=(opt.rot||0)*Math.PI/180;   // rot: degrees, around the box centre
      if(pieceTap){ pieceTap.cut(); pieceTap.photo({i:ix(i,opt),p,x,y,w,h:hh,r:opt.r||0,rot:opt.rot||0,mode:opt.mode||'cover'}); }   /* bsr-board */
      ctx.save(); if(rot){ ctx.translate(x+w/2,y+hh/2); ctx.rotate(rot); ctx.translate(-x-w/2,-y-hh/2); } ctx.beginPath(); rr(ctx,x,y,w,hh,opt.r||0); ctx.clip();
      if(p&&p.img&&!pieceTap){
        const im=p.img, mode=opt.mode||'cover';
        const base=mode==='contain'?Math.min(w/im.width,hh/im.height):Math.max(w/im.width,hh/im.height);
        const sc=base*(mode==='contain'?1:p.zoom), dw=im.width*sc, dh=im.height*sc;
        const mx=Math.max(0,(dw-w)/2), my=Math.max(0,(dh-hh)/2);
        p.ox=Math.max(-mx,Math.min(mx,p.ox)); p.oy=Math.max(-my,Math.min(my,p.oy));
        ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
        if(p.flip){ ctx.translate(2*(x+w/2+p.ox),0); ctx.scale(-1,1); }   // Flip (1.33.0): mirrored around the photo's own centre, so dragging still moves it the same way
        const vf=p.vid&&VIDF?VIDF(p,ix(i,opt)):null;   /* video */
        if(vf) vf.draw(ctx,0,0,vf.w,vf.h,x+w/2+p.ox-dw/2,y+hh/2+p.oy-dh/2,dw,dh);
        else ctx.drawImage(preview?prev(im):sharp(im,dw*scale,dh*scale),x+w/2+p.ox-dw/2,y+hh/2+p.oy-dh/2,dw,dh);
        if(hasFx(p.fx)) photoFx(ctx,p.fx,x+w/2+p.ox-dw/2,y+hh/2+p.oy-dh/2,dw,dh);
      } else if(preview&&!pieceTap){
        ctx.fillStyle='#d8d6d1'; ctx.fillRect(x,y,w,hh); ctx.fillStyle='#8b8882'; ctx.font='800 '+Math.max(28,Math.min(56,w/8))+'px "'+B.fonts.body+'"'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('+',x+w/2,y+hh/2);
      }
      ctx.restore();
      /* opt.pad: the frame drawn around the photo counts as the photo for taps and drops (a Collage border) */
      const pad=Math.max(0,opt.pad||0);
      if(rot){ const c=Math.abs(Math.cos(rot)), sn=Math.abs(Math.sin(rot)), ew=w*c+hh*sn, eh=w*sn+hh*c; reg.push({photo:ix(i,opt),x:x+w/2-ew/2,y:y+hh/2-eh/2,w:ew,h:eh,mode:opt.mode||'cover',pad}); }
      else reg.push({photo:ix(i,opt),x,y,w,h:hh,mode:opt.mode||'cover',pad});
    },
    /* the same photo, soft-blurred and dimmed, as a backdrop (a wide photo shown whole on top of it). The blur is a tiny copy
       scaled up, so it looks the same on every phone (Safari has no canvas blur filter) and at any save size. Not a layer. */
    backdrop(i,x,y,w,hh,opt){
      opt=opt||{}; const p=S.photos[ix(i,opt)];
      if(!p||!p.img){ if(preview){ ctx.fillStyle='#d8d6d1'; ctx.fillRect(x,y,w,hh); } return; }
      const sw=Math.max(8,Math.round(w/(opt.blur||28))), sh=Math.max(8,Math.round(hh/(opt.blur||28)));
      const vf=p.vid&&VIDF?VIDF(p,ix(i,opt)):null;   /* video: the backdrop moves too, never kept */
      let m=vf?{}:BLURS.get(p.img); if(!m){ m={}; BLURS.set(p.img,m); } const key=sw+'x'+sh;
      if(vf){ if(!VBLUR) VBLUR=[0,1].map(()=>document.createElement('canvas')); const [mid,c]=VBLUR, k=Math.max(sw/vf.w,sh/vf.h)*4, dw=vf.w*k, dh=vf.h*k; mid.width=sw*4; mid.height=sh*4; c.width=sw; c.height=sh;
        const mx=mid.getContext('2d'); mx.imageSmoothingQuality='high'; vf.draw(mx,0,0,vf.w,vf.h,(mid.width-dw)/2,(mid.height-dh)/2,dw,dh); const cx=c.getContext('2d'); cx.imageSmoothingQuality='high'; cx.drawImage(mid,0,0,sw,sh); m[key]=c; }
      if(!m[key]){ const im=prev(p.img), k=Math.max(sw/im.width,sh/im.height), mid=document.createElement('canvas'), c=document.createElement('canvas');
        mid.width=sw*4; mid.height=sh*4; const mx=mid.getContext('2d'); mx.imageSmoothingQuality='high'; mx.drawImage(im,(mid.width-im.width*k*4)/2,(mid.height-im.height*k*4)/2,im.width*k*4,im.height*k*4);
        c.width=sw; c.height=sh; const cx=c.getContext('2d'); cx.imageSmoothingQuality='high'; cx.drawImage(mid,0,0,sw,sh); mid.width=mid.height=0; m[key]=c; }
      ctx.save(); ctx.beginPath(); rr(ctx,x,y,w,hh,opt.r||0); ctx.clip(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
      if(p.flip){ ctx.translate(2*x+w,0); ctx.scale(-1,1); }   // a flipped photo's backdrop is flipped too
      const pad=Math.max(w,hh)*.06; ctx.drawImage(m[key],x-pad,y-pad,w+pad*2,hh+pad*2);   // a little bigger: no soft edge at the border
      if(hasFx(p.fx)) photoFx(ctx,p.fx,x,y,w,hh);
      if(opt.dim) { ctx.fillStyle='rgba(0,0,0,'+opt.dim+')'; ctx.fillRect(x,y,w,hh); }
      ctx.restore();
    },
    logoH(w){return w*LOGO.height/LOGO.width;},
    /* logo layer; tone 'dark' or 'light' */
    logo(x,y,w,tone,id){
      id=id||'logo'; const hh=h.logoH(w);
      layer(id,'Logo',{x,y,w,h:hh},color=>{ if(color&&color[0]==='#'){ ctx.drawImage(tinted(LOGO,color),0,0,w,hh); return; } const t=color?(color==='light'?'light':'dark'):tone; ctx.drawImage(t==='light'?LOGO_LIGHT:LOGO,0,0,w,hh); },{kind:'logo'});
      return L(id).hidden?0:hh;
    },
    measure(str,o){o=o||{}; const fam=o.font==='display'?B.fonts.display:B.fonts.body; const size=fitSize(str,o.size||40,o.weight||'',fam,o.maxW||936); const m=ctx.measureText(str), b=box(m,size); return {w:m.width,h:b.a+b.d,size};},
    /* text layer; align 'center' | 'start' | 'end' relative to x (start = right side in Arabic) */
    text(id,label,str,x,y,o){
      o=o||{}; if(!str) { reg.push({id,label,empty:true}); return 0; }
      const l=L(id), ff=l.font&&fontInfo(l.font);
      const fam=ff?ff.family:(o.font==='display'?B.fonts.display:B.fonts.body), wt=ff?ff.wt:(o.weight||'');
      const lines=String(str).split('\n'), ls=LS_OK&&l.ls?l.ls:0;   // ls: letter spacing in px (only where the browser supports it)
      const setLS=v=>{ if(LS_OK) ctx.letterSpacing=(v||0)+'px'; };
      setLS(ls);
      const size=Math.min(...lines.map(t=>fitSize(t||' ',o.size||40,wt,fam,o.maxW||936)));
      ctx.font=(wt?wt+' ':'')+size+'px "'+fam+'"';
      const ms=lines.map(t=>ctx.measureText(t||' ')), b=box(ms[0],size), bl=box(ms[ms.length-1],size);
      setLS(0);
      const adv=size*(l.lh||1.2), tw=Math.ceil(Math.max(...ms.map(m=>m.width))), th=Math.ceil(b.a+(lines.length-1)*adv+bl.d);
      const al=o.align||'center'; const rightish=(al==='start'&&dir==='rtl')||(al==='end'&&dir!=='rtl');
      const lineAl=l.align||(al==='center'?'center':rightish?'right':'left');
      const pill=l.bg&&l.bg!=='none'?l.bg:null, px=pill?Math.round(size*.5):0, py=pill?Math.round(size*.28):0;
      const bx=al==='center'?x-tw/2:(rightish?x-tw:x);
      const shadow=l.shadow!=null?l.shadow:o.shadow;
      layer(id,label,{x:bx-px,y:y-py,w:tw+px*2,h:th+py*2},color=>{
        if(pill){ ctx.fillStyle=pill; ctx.beginPath(); rr(ctx,0,0,tw+px*2,th+py*2,lines.length>1?size*.5:(th+py*2)/2); ctx.fill(); }
        ctx.font=(wt?wt+' ':'')+size+'px "'+fam+'"'; ctx.direction=dir; ctx.textAlign='left'; ctx.textBaseline='alphabetic'; ctx.fillStyle=color||o.color||C.ink; setLS(ls);
        if(shadow){ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=24;ctx.shadowOffsetY=2;}
        lines.forEach((t,i)=>{ const w=ms[i].width, lx=lineAl==='center'?(tw-w)/2:lineAl==='right'?tw-w:0; ctx.fillText(t,px+lx,py+b.a+i*adv); });
        setLS(0);
      },{kind:'text',typ:true,shadow:!!o.shadow,txt:str,tsize:size,tcolor:l.color||o.color||C.ink,tbg:pill,tfam:fam,twt:wt,tal:lineAl,tlh:l.lh||1.2,tls:ls,tsh:!!shadow,tpx:px,tpy:py,tlines:lines.length});   /* bsr-board: tfam… so Board rebuilds it as real text */   /* rules (mega): what the brand check reads */
      return l.hidden?0:th;
    },
    /* rounded button layer (drawn by Studio.comp.pill, assets/components.js: the brand's pill radius token) */
    pill(id,label,str,cx,y,o){
      o=o||{}; if(!str){ reg.push({id,label,empty:true}); return 0; } str=String(str).replace(/\n/g,' ');
      const ff=L(id).font&&fontInfo(L(id).font), pf=ff?((ff.wt?ff.wt+' ':'')+(o.size||36)+'px "'+ff.family+'"'):('800 '+(o.size||36)+'px "'+B.fonts.body+'"');
      const K=Studio.comp.pill, po={...o,fontCss:pf}, g=K.geom(h,str,po);
      layer(id,label,{x:cx-g.w/2,y,w:g.w,h:g.h},color=>K.paint(h,str,po,g,0,0,color),{kind:'pill'});
      return L(id).hidden?0:g.h;
    },
    /* place name with a map pin centred on the letters */
    pin(id,label,str,cx,y,o){
      o=o||{}; if(!str){ reg.push({id,label,empty:true}); return 0; } str=String(str).replace(/\n/g,' ');
      const ff=L(id).font&&fontInfo(L(id).font), fam=ff?ff.family:B.fonts.body, pw8=ff?ff.wt:'800';
      const fs=fitSize(str,o.size||44,pw8,fam,o.maxW||860), m=ctx.measureText(str), b=box(m,fs);
      const pinH=Math.round(fs*.9), kk=pinH/224, pinW=o.icon&&o.icon!=='pin'?pinH:176*kk, gap=14, tw=Math.ceil(m.width), tot=tw+gap+pinW, th=Math.ceil(b.a+b.d);
      layer(id,label,{x:cx-tot/2,y,w:tot,h:th},color=>{
        ctx.font=(pw8?pw8+' ':'')+fs+'px "'+fam+'"'; ctx.direction=dir; ctx.textBaseline='alphabetic'; ctx.textAlign='left'; ctx.fillStyle=color||o.color||C.muted;
        const textX=dir==='rtl'?0:pinW+gap, pinX=dir==='rtl'?tw+gap:0;
        ctx.fillText(str,textX,b.a);
        const mid=b.a-(b.a-b.d)/2; if(o.icon&&o.icon!=='pin'){ glyph(ctx,o.icon,pinX,mid-pinH/2,pinH,ctx.fillStyle); return; } ctx.translate(pinX-40*kk,mid-pinH/2-16*kk); ctx.scale(kk,kk); ctx.fill(PIN);
      },{kind:'text',txt:str,tsize:fs,tcolor:L(id).color||o.color||C.muted,noun:true});   /* rules (mega): a place name is never asked for approval */
      return L(id).hidden?0:th;
    },
    /* an asset layer (brand file or shape) placed by its centre */
    asset(x){
      if(x.path) teamDef(x.ref,x.path,x.name);
      const a=assetDef(x.ref); if(!a){ reg.push({id:x.id,label:'Asset',empty:true}); return; }
      if(a.file){
        const got=ASSET_IMG.get(x.ref);
        if(!got||got.then){ loadAsset(x.ref).then(()=>{ if(preview&&onAssetLoad) onAssetLoad(); }); reg.push({id:x.id,label:a.label,empty:true}); return; }
        if(got.missing){ reg.push({id:x.id,label:a.label,empty:true}); return; }
        const im=got.img, hh=x.w*im.height/im.width;
        const ol=x.stroke&&x.sw>0?x.stroke:null, r=ol?Math.min(STK_PAD,+x.sw):0, shd=!!L(x.id).shadow;   // 3.26.0 sticker look: the box grows by the outline
        layer(x.id,a.label,{x:x.x-x.w/2-r,y:x.y-hh/2-r,w:x.w+2*r,h:hh+2*r},color=>{
          const k=L(x.id).k; const c=color||x.color; const base=preview?prev(im):im;
          let src=(a.tint||a.team)&&c?tinted(base,c):base;   // 3.27.0: a one-colour team picture takes a colour too
          ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
          const pic=preview?src:sharp(src,x.w*k*scale,hh*k*scale);
          if(ol||shd) stickerDraw(ctx,{src,pic,w:x.w,hh,r,col:ol,shadow:shd,px:k*scale,preview});
          else ctx.drawImage(pic,0,0,x.w,hh);
        },{kind:'asset',noFlip:!!(a.tint||a.noFlip),aid:x.ref});
      } else {
        const sw=x.w, sh=a.free&&x.h?x.h:x.w*a.h/a.w;
        const shd=!!L(x.id).shadow&&!a.line;   // 3.39.0: shapes and drawn stickers take the soft shadow too (drawn whole first, so a stroked shape casts one shadow)
        layer(x.id,a.label,{x:x.x-sw/2,y:x.y-sh/2,w:sw,h:sh},color=>{ const fill=color||x.color||(a.emoji?null:C.ink), so={r:x.r,stroke:x.stroke,sw:x.sw};
          if(!shd){ drawShape(ctx,a,sw,sh,fill,so); return; }
          shapeShadow(ctx,a,sw,sh,fill,so,L(x.id).k*scale); },{kind:a.sticker?'sticker':'asset',aid:x.ref,shape:!a.sticker&&!a.emoji&&!a.line,fillc:L(x.id).color||x.color||C.ink});
      }
    },
    /* numbers in the brand's digits (Arabic brands write ٢٠٪, not 20%) */
    digits(str){ str=String(str??''); if(B.digits!=='arabic') return str; return str.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]).replace(/%/g,'٪').replace(/,/g,'،'); },
    /* a row of small pills (e.g. flavours) as one layer; items: [{text,bg,fg,line}] */
    tags(id,label,items,cx,y,o){
      o=o||{}; items=(items||[]).filter(t=>t&&t.text); if(!items.length){ reg.push({id,label,empty:true}); return 0; }
      const tf=L(id).font&&fontInfo(L(id).font), size=o.size||34, ph=o.h||70, pad=o.pad||56, gap=o.gap||18, font=tf?(tf.wt?tf.wt+' ':'')+size+'px "'+tf.family+'"':'800 '+size+'px "'+B.fonts.body+'"';
      ctx.font=font; const ws=items.map(t=>Math.ceil(ctx.measureText(t.text).width)+pad), tot=ws.reduce((a,b)=>a+b,0)+gap*(items.length-1), b0=box(ctx.measureText(items[0].text),size);
      layer(id,label,{x:cx-tot/2,y,w:tot,h:ph},color=>{
        let x=0; const order=dir==='rtl'?items.map((t,i)=>i).reverse():items.map((t,i)=>i);
        order.forEach(i=>{ const t=items[i], w=ws[i]; Studio.comp.pillPath(h,x,0,w,ph);
          if(t.line){ ctx.lineWidth=4; ctx.strokeStyle=color||t.line; ctx.stroke(); } else { ctx.fillStyle=color||t.bg||C.ink; ctx.fill(); }
          ctx.font=font; ctx.direction=dir; ctx.textAlign='center'; ctx.textBaseline='alphabetic'; ctx.fillStyle=t.line?(color||t.fg||t.line):color?(isLight(color)?C.ink:C.paper):(t.fg||C.paper); ctx.fillText(t.text,x+w/2,ph/2+(b0.a-b0.d)/2); x+=w+gap; });
      },{kind:'text'});
      return L(id).hidden?0:ph;
    },
    /* a custom layer drawn by the tool: draw(ctx,color) works in a box from (0,0) to (w,h) */
    block(id,label,x,y,w,hh,draw,kind){ layer(id,label,{x,y,w,h:hh},color=>draw(ctx,color),{kind:kind||'text'}); return L(id).hidden?0:hh; },
    /* an offer tile: a small top line and a big line (numbers in the brand's digits) on a rounded tile */
    tile(id,label,small,big,cx,y,o){
      o=o||{}; small=h.digits(small||''); big=h.digits(big||''); if(!small&&!big){ reg.push({id,label,empty:true}); return 0; }
      const tw=o.w||400, th=o.h||260, tf=L(id).font&&fontInfo(L(id).font);
      layer(id,label,{x:cx-tw/2,y,w:tw,h:th},color=>{
        const bg=color||o.bg||C.ink, dk=!isLight(bg);
        Studio.comp.tile(h,{w:tw,h:th,small,big,bg,smallColor:o.smallColor||(dk?(C.cream||C.paper):C.ink),bigColor:o.bigColor||(dk?(C.accent||C.paper):C.ink),family:tf?tf.family:null,wt:tf&&tf.wt});
      },{kind:'pill'});
      return L(id).hidden?0:th;
    },
    /* page dots for carousels: n dots, i = current. Always left to right, like Instagram's own swipe. */
    dots(n,i,cx,y,color,dim){ if(n<2) return; const r=9, g=26, tot=(n-1)*g; for(let k=0;k<n;k++){ const kk=k; ctx.beginPath(); ctx.arc(cx-tot/2+kk*g,y,k===i?r:r*.72,0,Math.PI*2); ctx.fillStyle=k===i?color:dim; ctx.fill(); } },
    shade(y0,y1,a0,a1){const g=ctx.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'rgba(0,0,0,'+a0+')');g.addColorStop(1,'rgba(0,0,0,'+a1+')');ctx.fillStyle=g;ctx.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0));}
  };
  /* "Save the frame only": no photo pixels, so the photo window stays see-through. photoAspect still reads the photo, so the
     window is the same size as in the story */
  if(framePass){ h.photo=()=>{}; h.backdrop=()=>{}; }
  return h;
}
/* small icons drawn on the canvas in a size×size box: 'pin' (map pin), 'insta' (Instagram) */
function glyph(c,kind,x,y,size,color){
  c.save(); c.translate(x,y);
  if(kind==='insta'){ const k=size/24; c.scale(k,k); c.strokeStyle=color; c.fillStyle=color; c.lineWidth=2.2; c.beginPath(); rr(c,2.5,2.5,19,19,5.5); c.stroke(); c.beginPath(); c.arc(12,12,4.4,0,Math.PI*2); c.stroke(); c.beginPath(); c.arc(17.4,6.6,1.3,0,Math.PI*2); c.fill(); }
  else { const k=size/224; c.translate((size-176*k)/2-40*k,-16*k); c.scale(k,k); c.fillStyle=color; c.fill(PIN); }
  c.restore();
}
/* ---------- one brand palette for every colour picker (text, pills, shapes, backgrounds, collage gaps) ----------
   key: what the picker sets; cur: the current colour ('' = Auto/Original, 'none' = no colour, or #hex);
   opt.auto: label of the "use the default" swatch (omit for none); opt.none: offer "None" (no fill / no outline). */
function brandPalette(){ const C=BRAND.colors; return BRAND.palette&&BRAND.palette.length?BRAND.palette:[['White',C.paper],['Ink',C.ink],['Gold',C.accent],['Cream',C.cream],['Grey',C.muted]].filter(x=>x[1]).map(([name,hex])=>({name,hex})); }
const normHex=v=>{ v=String(v||'').trim(); if(!v) return ''; if(v==='none') return v; if(v[0]!=='#') v='#'+v; if(/^#[0-9a-f]{3}$/i.test(v)) v='#'+v.slice(1).split('').map(c=>c+c).join(''); return /^#[0-9a-f]{6}$/i.test(v)?v.toUpperCase():null; };
/* recent colours: the last custom colours picked (not already brand swatches), kept on this phone per brand */
const RECENT_N=6;
function recentColours(){ const pal=brandPalette().map(p=>p.hex.toUpperCase()); return (store('studio:recent-colours:'+(BRAND&&BRAND.id))||[]).filter(h=>!pal.includes(h)).slice(0,RECENT_N); }
function addRecentColour(hex){ hex=normHex(hex); if(!hex||hex==='none'||!BRAND) return; if(brandPalette().some(p=>p.hex.toUpperCase()===hex)) return;
  const k='studio:recent-colours:'+BRAND.id; store(k,[hex,...(store(k)||[]).filter(h=>h!==hex)].slice(0,RECENT_N)); }
const PAL_FOLD=5;
function palettePicker(key,cur,opt){
  opt=opt||{}; cur=cur==null?'':String(cur); const pal=brandPalette(), up=cur.toUpperCase(), custom=cur&&cur!=='none'&&!pal.some(p=>p.hex.toUpperCase()===up);
  /* 2.50.0 (Simplify): opt.fold (the sheets' colour fields) shows Auto + the first PAL_FOLD colours + More colours on one row;
     the rest (and recent, custom, #hex) open with it. A chosen colour further down always stays visible. */
  const fold=!!opt.fold&&pal.length>PAL_FOLD; let n=0;
  const b=(v,name,bg,inner,x)=>`<button type="button" class="sw-btn${x?' sw-x':''}" data-c="${esc(v)}" aria-pressed="${String(v===''?cur==='':v==='none'?cur==='none':!custom&&v.toUpperCase()===up)}" aria-label="${esc(name)}" title="${esc(name)}"${bg?` style="background:${bg}"`:''}>${inner||''}</button>`;
  const rec=recentColours(), recHit=custom&&rec.includes(up);
  return `<div class="pal${fold?' pal-fold':''}" data-pal="${esc(key)}" role="group">${opt.auto?b('',opt.auto,'','A'):''}${opt.none?b('none','None','','<i class="sw-none" aria-hidden="true"></i>'):''}${pal.map((p,i)=>b(p.hex,p.name,p.hex,'',fold&&i>=PAL_FOLD)).join('')}`
    +(fold?`<button type="button" class="sw-btn sw-more" data-palmore aria-expanded="false" aria-label="More colours" title="More colours"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg></button>`:'')
    +(rec.length?`<span class="sw-sep" aria-hidden="true"></span>`+rec.map(h=>`<button type="button" class="sw-btn sw-recent" data-c="${h}" aria-pressed="${String(recHit&&h===up)}" aria-label="Recent colour ${h}" title="Recent ${h}" style="background:${h}"></button>`).join(''):'')
    +`<label class="sw-btn sw-custom" title="Custom colour" aria-pressed="${custom}"${custom?` style="background:${esc(cur)}"`:''}><span class="sr-only">Custom colour</span><input type="color" data-cpick value="${custom?esc(cur):'#888888'}"></label>`
    +`<input type="text" class="hex" dir="ltr" data-chex maxlength="7" placeholder="#hex" aria-label="Custom colour (hex)" value="${custom?esc(cur):''}" spellcheck="false" autocomplete="off"></div>`;
}
/* one listener for every palette on the page: onPick(key,value) with value '' | 'none' | #HEX */
function wirePalettes(root,onPick){
  root.addEventListener('click',e=>{ const m=e.target.closest('[data-pal] [data-palmore]'); if(m){ const p=m.closest('[data-pal]'); p.classList.add('open'); m.setAttribute('aria-expanded','true'); const nx=p.querySelector('.sw-x'); if(nx) nx.focus({preventScroll:true}); return; }
    const b=e.target.closest('[data-pal] [data-c]'); if(!b) return; onPick(b.closest('[data-pal]').dataset.pal,b.dataset.c); });
  root.addEventListener('input',e=>{ const t=e.target, pal=t.closest&&t.closest('[data-pal]'); if(!pal) return;
    if(t.matches('[data-cpick]')){ const v=normHex(t.value); pal.querySelector('[data-chex]').value=v; onPick(pal.dataset.pal,v); }
    else if(t.matches('[data-chex]')){ const v=normHex(t.value); if(v&&v!=='none'){ pal.querySelector('[data-cpick]').value=v; onPick(pal.dataset.pal,v); } } });
  root.addEventListener('change',e=>{ const t=e.target; if(t.closest&&t.closest('[data-pal]')&&t.matches('[data-cpick],[data-chex]')) addRecentColour(t.value); });
}
/* refresh which swatch is pressed without rebuilding (so an open colour picker isn't closed) */
function syncPalette(el,cur){ if(!el) return; cur=cur==null?'':String(cur); const up=cur.toUpperCase(); let hit=false;
  el.querySelectorAll('[data-c]').forEach(b=>{ const v=b.dataset.c, on=v===''?cur==='':v==='none'?cur==='none':v.toUpperCase()===up; if(on) hit=true; b.setAttribute('aria-pressed',String(on)); });
  const cu=el.querySelector('.sw-custom'), custom=!hit&&!!cur; cu.setAttribute('aria-pressed',String(custom)); cu.style.background=custom?cur:'';
  const hx=el.querySelector('[data-chex]'); if(custom&&document.activeElement!==hx) hx.value=cur; const cp=el.querySelector('[data-cpick]'); if(custom&&document.activeElement!==cp) cp.value=cur; }
function isLight(hex){ const m=/^#?([0-9a-f]{6})$/i.exec(hex||''); if(!m) return false; const n=parseInt(m[1],16); return ((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000>150; }

/* ---------- the tool page ---------- */
async function tool(cfg){
  const app=document.getElementById('app');
  app.innerHTML='<p class="hint" style="width:100%">Loading…</p>';
  if(/access_token|refresh_token|error_description/.test(location.hash)) cloud().then(c=>c.client());   // finishing an email sign-in link
  /* stickers load alongside the brand; the emoji stickers' shapes only when needed (emojiStickers()) */
  const stickersReady=window.STUDIO_STICKERS?Promise.resolve(true):loadScript(ROOT+'assets/stickers.js').then(()=>true,()=>false);
  const B=await useBrand();
  if(new URLSearchParams(location.search).get('render')!=='1') outboxAuto(B.id);   // 2.62.0: team saves kept on this device go out by themselves
  const hasStickers=await stickersReady;
  if(!Studio.comp) await loadScript(ROOT+'assets/components.js');   // shared design components (mega w2)
  const opts=v=>typeof v==='function'?v(B):v;
  const clone=o=>JSON.parse(JSON.stringify(o));
  const fields=(cfg.fields||[]).flatMap(f=>f.more?[f,...f.more.map(x=>({...x,global:f.global}))]:[f]).map(f=>({...f,options:opts(f.options),default:opts(f.default)}));   // r3-backgrounds: f.more = fields that ride along
  if(cfg.size){ W=cfg.size.w; H=cfg.size.h; }
  const PG=cfg.pages||null;   // carousels: {min,max,start}
  const PN=Object.assign({one:'slide',many:'slides',set:'carousel'},cfg.pageNoun||{}), UC=t=>t.charAt(0).toUpperCase()+t.slice(1);   // what a page is called: a carousel's slide, a highlight cover
  const perPage=cfg.photos.max||cfg.photos.count||1, minPhotos=cfg.photos.min||cfg.photos.count||1;
  const nPhotos=PG?PG.max*perPage:perPage;
  /* state. A story is one page; a carousel has several. values / layers / extras always mean "the page you're on". */
  const S={style:cfg.styles?cfg.styles[0].id:null,count:cfg.photos.count||cfg.photos.min||1,active:0,photos:[],P:[],page:0,sel:null};
  ['values','layers','extras'].forEach(k=>Object.defineProperty(S,k,{get(){ return S.P[S.page][k]; },set(v){ S.P[S.page][k]=v; },enumerable:false}));
  for(let i=0;i<nPhotos;i++) S.photos.push({img:null,zoom:1,ox:0,oy:0,sample:true});
  const today=()=>new Date(), iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
  function fieldDefault(f,pg){
    const d=f.pageDefault?f.pageDefault(pg):f.default;
    if(f.type==='chips') return {pick:d??f.options[0],own:''};
    if(f.type==='seg') return d??f.options[0].v;
    if(f.type==='toggle') return d!==false;
    if(f.type==='multi') return {picks:clone(d??f.options.map(o=>o.v)),own:''};
    if(f.type==='tiles') return clone(d||[{small:'',big:''}]);
    if(f.type==='place') return d||'bottom-center';
    if(f.type==='note') return null;
    if(f.type==='range') return d??f.min??0;
    if(f.type==='color') return d??null;
    if(f.type==='dates'){ const t=today(); return {on:f.on!==false,from:iso(t),to:iso(new Date(t.getTime()+6*864e5))}; }
    return {text:d||'',on:f.on!==false};
  }
  function newPage(pg){ const v={}; fields.forEach(f=>{ v[f.id]=f.global&&S.P&&S.P.length?clone(S.P[0].values[f.id]):fieldDefault(f,pg); }); return {values:v,layers:{},extras:[]}; }
  S.P.push(newPage(0)); if(PG) for(let i=1;i<(PG.start||PG.min);i++) S.P.push(newPage(i));
  const KEY='studio:'+B.id+':'+cfg.id;
  const saved=store(KEY); if(saved){ if(saved.style&&cfg.styles&&cfg.styles.some(s=>s.id===saved.style))S.style=saved.style; if(saved.count&&!PG)S.count=Math.min(perPage,Math.max(minPhotos,saved.count)); if(!PG) Object.keys(saved.values||{}).forEach(k=>{ const f=fields.find(x=>x.id===k); if(f&&f.type!=='dates') S.values[k]=saved.values[k]; }); }
  /* settings marked global (carousel "All slides") are the same on every slide */
  function syncGlobals(){ if(!PG) return; fields.forEach(f=>{ if(f.global) S.P.forEach((pp,i)=>{ if(i!==S.page) pp.values[f.id]=clone(S.values[f.id]); }); }); }
  const remember=()=>{ syncGlobals(); store(KEY,PG?{style:S.style}:{style:S.style,count:S.count,values:S.values}); };

  /* ---- page ----
     Phone: the preview fills the screen, one bottom bar (Photo, Words, Style, Layers, Save) opens bottom sheets over it.
     Desktop: the same sheets show as cards beside the preview. One DOM, the CSS decides. */
  /* 2.55.0 (Simplify): a preview-only guide (frame:true, a toggle) is not a row in a sheet: the top bar's frame button switches it */
  const frameF=fields.find(f=>f.frame&&f.type==='toggle')||null;
  const wordFields=fields.filter(f=>f.in!=='style'&&!f.frame), styleFields=fields.filter(f=>f.in==='style'&&!f.frame);
  const hasStyle=!!(cfg.styles||styleFields.length), hasWords=!!wordFields.length;
  const sheetHead=(id,title,n,done)=>`<header class="sheet-head"><span class="grab" aria-hidden="true"></span><h2 id="h-${id}">${n?`<span class="num">${n}</span>`:''}${esc(title)}</h2>${done!==false?`<button type="button" class="done" data-close="${id}">Done</button>`:''}</header>`;
  let step=1;
  const nav=document.querySelector('nav.top');
  if(nav){ nav.classList.add('tool-top');
    nav.insertAdjacentHTML('beforeend',`<span class="ttl" aria-hidden="true">${esc(cfg.title)}</span><div class="top-actions"><button type="button" class="icon-btn snap-btn" id="snapBtn" aria-pressed="false" aria-label="Snap to guides" title="Snap to guides">${ICON.magnet}<span aria-hidden="true">Snap</span></button>${H===1920||(cfg.fields||[]).some(f=>f.frame)?`<button type="button" class="icon-btn frame-btn" id="frameBtn" aria-pressed="false" aria-label="${esc(cfg.frameLabel||'Story frame')}" title="${esc(cfg.frameTip||'Story frame: see what Instagram covers')}">${ICON.igframe}</button>`:''}<button type="button" class="icon-btn" id="undo" aria-label="Undo" title="Undo" disabled>${ICON.undo}</button><button type="button" class="icon-btn" id="redo" aria-label="Redo" title="Redo" disabled>${ICON.redo}</button></div>`); }
  const PICK=cfg.noVideo?'image/*,.heic,.heif':'image/*,video/*,.heic,.heif';   /* video */
  let html=`<h1 class="page-title">${esc(cfg.title)}</h1>
  <div class="stage" id="stage">
    <div class="banner slim-bar queue-bar" id="queueBar" role="region" aria-label="Photos still waiting" hidden><span class="slim-txt" id="queueTxt">Photos still waiting</span><span class="banner-btns"><button type="button" class="mini solid" id="queueGo">Continue</button><button type="button" class="icon-btn" id="queueClear" aria-label="Clear the waiting photos" title="Clear the waiting photos">${ICON.close}</button></span></div><div class="banner slim-bar resume-bar" id="resumeBar" role="region" aria-label="Unsaved changes" hidden><span class="slim-txt" id="resumeTxt" dir="auto">Your unsaved changes are back</span><span class="banner-btns"><button type="button" class="mini" id="resumeSaved">Saved version</button><button type="button" class="icon-btn" id="resumeX" aria-label="Close" title="Close">${ICON.close}</button></span></div><div class="banner slim-bar" id="draftBar" role="region" aria-label="Unfinished story" hidden><span class="slim-txt" id="draftTxt">Unfinished story here</span><span class="banner-btns"><button type="button" class="mini solid" id="draftGo">Continue</button><button type="button" class="icon-btn" id="draftFresh" aria-label="Start fresh" title="Start fresh">${ICON.close}</button></span></div><div class="banner slim-bar last-bar" id="lastBar" role="region" aria-label="Your last layout" hidden><span class="slim-txt" id="lastTxt">Same layout as last time?</span><span class="banner-btns"><button type="button" class="mini solid" id="lastGo">Use it</button><button type="button" class="icon-btn" id="lastNo" aria-label="Not now" title="Not now">${ICON.close}</button></span></div>
    <div class="phone" id="phone" style="--ar:${W}/${H};--arn:${(W/H).toFixed(4)}"><canvas class="view" id="view" width="${W}" height="${H}" tabindex="0" aria-label="Preview. Drag text or photos to move them; tap text to edit it."></canvas><div class="drop" id="drop" hidden>Drop the photo here</div>${H===1920?`<div class="ig-frame" id="igFrame" hidden aria-hidden="true"><div class="igf-top"><i class="igf-bars"><b></b><b></b><b></b></i><i class="igf-who"><b class="igf-av"></b><b class="igf-nm"></b><b class="igf-x"></b></i></div><div class="igf-bot"><i class="igf-msg">Send message</i><b class="igf-ic"></b><b class="igf-ic"></b></div><i class="igf-safe"></i></div>`:''}<div class="ready-pop" id="readyBar" role="status" hidden><span class="rp-ic" aria-hidden="true">${ICON.check}</span><span class="rp-txt"><b id="readyTxt">Your photo is in</b><span id="readySub">Tap Save when it looks good</span></span><button type="button" class="rp-skip" id="readySkip" hidden>Skip</button></div></div>
    <button type="button" class="cta-photo" id="ctaPhoto" hidden>${ICON.plus}<span>Add your photo</span></button>
    <div class="pager" id="pager" hidden></div>
    <div class="hint" id="hint">${esc(cfg.sampleNote||'Example photos. Add yours in Photo.')}</div>
    <section class="sheet insp" id="sh-insp" data-sheet="insp" aria-labelledby="inspName">
      <div class="insp-bar">
        <h2 id="inspName" class="insp-name">Text</h2>
        <div class="insp-tabs" role="group" aria-label="Edit this layer">
          <button type="button" class="itab" data-part="text" aria-pressed="false">${ICON.text}<span>Edit</span></button>
          <button type="button" class="itab" data-part="size" aria-pressed="false">${ICON.size}<span>Size</span></button>
          <button type="button" class="itab" data-part="move" aria-pressed="false">${ICON.move}<span>Move</span></button>
          <button type="button" class="itab" data-part="color" aria-pressed="false">${ICON.drop}<span>Colour</span></button>
          <button type="button" class="itab" data-part="font" aria-pressed="false">${ICON.font}<span>Font</span></button>
          <button type="button" class="itab" data-part="more" aria-pressed="false">${ICON.more}<span>More</span></button>
        </div>
        <button type="button" class="done icon" id="inspClose" aria-label="Done">${ICON.check}</button>
      </div>
      <div class="insp-parts">
        <div class="insp-part" data-part="text"><textarea id="inspText" rows="1" dir="${B.dir||'ltr'}" aria-label="Edit text"></textarea><span class="small" id="inspTextHint">New line: Enter. Done: ✓</span></div>
        <div class="insp-part insp-col" data-part="size"><div class="insp-row"><label class="lbl" for="inspSize">Size</label><input type="range" id="inspSize" min="0.4" max="2.5" step="0.01" value="1"></div>
          <div class="insp-row" id="inspWH" hidden><label class="lbl" for="inspW">Width</label><input type="range" id="inspW" min="40" max="${W}" step="2"><label class="lbl" for="inspH">Height</label><input type="range" id="inspH" min="40" max="${H}" step="2"></div></div>
        <div class="insp-part insp-col" data-part="move"><div class="insp-row move-row"><div class="nudge" role="group" aria-label="Nudge"><button type="button" class="nb" data-nudge="-1,0" aria-label="Nudge left">${ICON.back}</button><button type="button" class="nb" data-nudge="0,-1" aria-label="Nudge up">${ICON.up}</button><button type="button" class="nb" data-nudge="0,1" aria-label="Nudge down">${ICON.down}</button><button type="button" class="nb" data-nudge="1,0" aria-label="Nudge right">${ICON.next}</button></div>
          <div class="nudge" role="group" aria-label="Line up"><button type="button" class="nb wide" id="inspCenter" title="Centre across">${ICON.centerX}<span>Centre</span></button><button type="button" class="nb wide" id="inspMiddle" title="Middle, top to bottom">${ICON.centerY}<span>Middle</span></button></div></div>
          <div class="insp-row"><label class="lbl" for="inspRot">Rotate</label><input type="range" id="inspRot" min="-180" max="180" step="1" value="0"><output id="inspRotOut" for="inspRot">0°</output>
          <div class="insp-row btns rot-btns"><button type="button" class="mini" data-rot="-15" aria-label="Turn left 15 degrees">↺ 15°</button><button type="button" class="mini" data-rot="0">Straight</button><button type="button" class="mini" data-rot="15" aria-label="Turn right 15 degrees">↻ 15°</button><button type="button" class="mini" id="inspFlip" aria-pressed="false" title="Mirror left to right" hidden>${ICON.flip}<span>Flip</span></button></div></div></div>
        <div class="insp-part insp-col" data-part="font"><div class="insp-row" id="inspFontRow"><label class="lbl" for="inspFont">Font</label><select id="inspFont" class="sel"></select></div>
          <div id="inspType">
          <div class="insp-row"><span class="lbl">Align</span><div class="row tight" role="group" aria-label="Align lines" id="inspAlign">${(B.dir==='rtl'?['right','center','left']:['left','center','right']).map(a=>`<button type="button" class="seg" data-align="${a}" aria-pressed="false">${a==='center'?'Centre':a[0].toUpperCase()+a.slice(1)}</button>`).join('')}</div></div>
          <div class="insp-row"><label class="lbl" for="inspLH">Line height</label><input type="range" id="inspLH" min="0.8" max="2" step="0.05" value="1.2"></div>
          <div class="insp-row" id="inspLSRow"${LS_OK?'':' hidden'}><label class="lbl" for="inspLS">Spacing</label><input type="range" id="inspLS" min="-6" max="40" step="1" value="0"></div>
          <label class="check"><input type="checkbox" id="inspShadow"> Soft shadow</label>
          <label class="check"><input type="checkbox" id="inspPill"> Background pill</label><div id="inspPillPal"></div></div></div>
        <div class="insp-part insp-col" data-part="color"><div id="inspColors" role="group" aria-label="Colour"></div>
          <div id="inspShape" hidden><span class="lbl">Outline</span><div id="inspStroke"></div><div class="insp-row" id="inspSWRow"><label class="lbl" for="inspSW">Outline width</label><input type="range" id="inspSW" min="0" max="40" step="1" value="0"></div>
            <div class="insp-row" id="inspRRow"><label class="lbl" for="inspR">Corners</label><input type="range" id="inspR" min="0" max="300" step="2" value="0"></div>
            <label class="check" id="inspAShRow" hidden><input type="checkbox" id="inspAShadow"> Soft shadow</label></div>
          <div class="insp-row"><label class="lbl" for="inspOp">Opacity</label><input type="range" id="inspOp" min="0.05" max="1" step="0.05" value="1"></div></div>
        <div class="insp-part insp-col" data-part="more"><div class="insp-row btns"><button type="button" class="mini" id="inspReset">Reset</button><button type="button" class="mini" id="inspHide">Hide</button><button type="button" class="mini" id="inspDup" hidden>Duplicate</button><button type="button" class="mini danger" id="inspDelete" hidden>Delete</button></div>
          <div class="insp-row btns" id="inspStyleRow"><button type="button" class="mini" id="inspCopyStyle">${ICON.copy}<span>Copy style</span></button><button type="button" class="mini" id="inspSaveStyle">${ICON.bookmark}<span>Save this style</span></button><button type="button" class="mini" id="inspPasteStyle" hidden>${ICON.paint}<span>Paste style</span></button><button type="button" class="mini" id="inspPasteAll" hidden>${ICON.paint}<span>Paste on all text</span></button></div>
          <div class="tstyles" id="inspTStyles"><div class="ts-wrap" id="tsWrap" hidden><span class="lbl" id="tsLbl">Text styles</span><div class="ts-list" id="tsList" role="group" aria-labelledby="tsLbl"></div></div></div>
          <div class="insp-row btns" id="inspOrder" hidden><button type="button" class="mini" id="inspBack">Send back</button><button type="button" class="mini" id="inspFwd">Bring forward</button></div></div>
      </div>
    </section>
    <section class="sheet" id="sh-assets" data-sheet="assets" aria-labelledby="h-assets">${sheetHead('assets','Add an asset')}<div class="sheet-body" id="assetList"></div></section>
    <section class="sheet" id="sh-comps" data-sheet="comps" aria-labelledby="h-comps">${sheetHead('comps','Add an element')}<div class="sheet-body"><div class="comp-grid" id="compList"></div></div></section>
    ${hasStickers?`<section class="sheet" id="sh-stickers" data-sheet="stickers" aria-labelledby="h-stickers">${sheetHead('stickers','Add a sticker')}<div class="sheet-body"><div class="sticker-grid" id="stickerList"></div><p class="small">An emoji keeps its own colours until you pick one.</p></div></section>`:''}
  </div>
  <form class="panel" id="form" autocomplete="off">
  <div class="banner" id="designBar" hidden></div>
  <section class="sheet" id="sh-photo" data-sheet="photo" aria-labelledby="h-photo">${sheetHead('photo',nPhotos>1&&!cfg.pages?'Photos':'Photo',step++)}<div class="sheet-body">`;
  if(cfg.photos.min&&cfg.photos.max>cfg.photos.min){
    html+=`<span class="lbl">How many photos</span><div class="row seg-grid" style="--c:${segCols(Array(cfg.photos.max-cfg.photos.min+1).fill({}))}" role="group" aria-label="How many photos">`;
    for(let k=cfg.photos.min;k<=cfg.photos.max;k++) html+=`<button type="button" class="seg" data-count="${k}" aria-pressed="false">${k}</button>`;
    html+=`</div>`;
  }
  html+=`<div class="slots" id="slots"></div><div class="swap-row" id="swapRow" hidden><button type="button" class="mini" id="swapBtn" aria-pressed="false">${ICON.swap}<span>Swap two</span></button><button type="button" class="mini" id="shuffleBtn">${ICON.shuffle}<span>Shuffle</span></button></div><div class="small" id="photoTip" hidden>Drag the photo in the preview to move it.</div>
  ${`<div class="photo-flip cut-row" id="cutRow" hidden><button type="button" class="mini" id="photoCut">${CUT_ICON}<span>Remove background</span></button><span class="small cut-note" id="cutNote" role="status" aria-live="polite"></span></div>`}
  <div class="field" id="zoomRow" hidden><label class="lbl" for="zoom">Zoom</label><input type="range" id="zoom" min="1" max="3" step="0.01" value="1"><button type="button" class="link" id="fitBtn">Reset photo</button></div>
  <div class="photo-flip" id="flipRow" hidden><button type="button" class="mini" id="photoFlip" aria-pressed="false">${ICON.flip}<span>Flip</span></button></div>
  ${cfg.noLook?'':`<div class="field look-row" id="lookRow" hidden><span class="lbl" id="lookLbl">Photo look</span><div class="looks" id="looks" role="group" aria-labelledby="lookLbl">${PHOTO_LOOKS.map(l=>`<button type="button" class="look" data-look="${l.id}" aria-pressed="false"><canvas width="112" height="112" aria-hidden="true"></canvas><span>${esc(l.label)}</span></button>`).join('')}</div>
    <div class="insp-row light-row"><label class="lbl" for="light">Light</label><input type="range" id="light" min="-1" max="1" step="0.05" value="0"><output id="lightOut" for="light">0</output><button type="button" class="mini light-auto" id="lightAuto" title="Set the light for this photo">Auto</button></div>
    <button type="button" class="link" id="lookAll" hidden>Use this look on every photo</button></div>`}</div></section>`;
  if(hasStyle) html+=`<section class="sheet" id="sh-style" data-sheet="style" aria-labelledby="h-style">${sheetHead('style','Style',step++)}<div class="sheet-body">${styleFields.some(f=>f.lead)?'<div data-fields="lead" class="field fields"></div>':''}${cfg.stylesTitle?`<h3 class="fgroup">${esc(cfg.stylesTitle)}</h3>`:''}${cfg.styles?`<div class="row seg-grid${segOdd(cfg.styles)}" style="--c:${segCols(cfg.styles.map(x=>({ic:x.swatch})))}" role="group" aria-label="Style" id="styles">${cfg.styles.map(s=>`<button type="button" class="seg" data-style="${s.id}" aria-pressed="false">${s.swatch||''}${esc(s.label)}</button>`).join('')}</div>`:''}<div data-fields="style" class="field fields"></div></div></section>`;
  if(hasWords) html+=`<section class="sheet" id="sh-words" data-sheet="words" aria-labelledby="h-words">${sheetHead('words','Words',step++)}<div class="sheet-body"><div data-fields="words" class="field fields"></div><div class="small">Tap any text in the preview to edit it.</div></div></section>`;
  html+=`<section class="sheet" id="sh-layers" data-sheet="layers" aria-labelledby="h-layers">${sheetHead('layers','Layers')}<div class="sheet-body">
    <div class="add-row"><button type="button" class="mini" id="addText">${ICON.text} Text</button><button type="button" class="mini" id="addComp" aria-controls="sh-comps">${ICON.plus} Element</button><button type="button" class="mini" id="addAsset" aria-controls="sh-assets">${ICON.shapes} Asset</button>${hasStickers?`<button type="button" class="mini" id="addSticker" aria-controls="sh-stickers">${ICON.sparkle} Sticker</button>`:''}</div>
    <ul id="layerList" class="layer-list" role="list" aria-label="Layers, top first"></ul>
    <button type="button" class="link reset-layout" id="resetLayout">${ICON.undo} Put everything back where it started</button></div></section>
  <div class="save-dock" id="saveDock" hidden><div><button type="button" class="btn" id="dockSave"></button></div></div>
  <section class="sheet save-sheet" id="sh-save" data-sheet="save" aria-labelledby="h-save">${sheetHead('save','Save')}<div class="sheet-body">
    <div class="progress" id="progress" hidden><div class="progress-bar" role="progressbar" aria-label="Saving" aria-valuemin="0" aria-valuemax="100" id="progressRole"><i id="progressBar"></i></div><span id="progressTxt">Making a full-quality copy…</span><button type="button" class="link save-cancel" id="saveCancel" hidden>Cancel</button></div>
    <div class="done-box" id="doneBox" role="status" aria-live="polite" hidden><span class="done-ic" aria-hidden="true">${ICON.check}</span><div><b id="doneTitle">Saved!</b><span id="doneTxt"></span></div></div>
    <button type="button" class="btn queue-next" id="queueNext" hidden><span id="queueNextTxt">Next photo</span>${ICON.next}</button>
    <div class="result" id="result" hidden><img id="resultImg" alt="Your finished image"><button type="button" class="btn ghost" id="shareAgain" hidden>${ICON.share}<span>Save to Photos</span></button><span class="small" id="resultNote">Press and hold the image (or right-click) to save it.</span></div>
    <div class="team-status" id="teamStatus" role="status" aria-live="polite" hidden></div>
    <div class="save-opts" id="saveOpts">
      <!-- r3-save --><div class="save-where" id="saveWhereBox"><span class="lbl" id="saveWhereLbl">Save to</span>
        <div class="sw-seg" id="saveWhere" role="radiogroup" aria-labelledby="saveWhereLbl">
          <button type="button" class="sw-opt" role="radio" data-where="me" aria-checked="true"><span class="sw-ic">${ICON.device}</span><span class="sw-txt"><b>${devWord()==='phone'?'My phone':'This device'}</b><small>${devWord()==='phone'?'In your Photos':'In your downloads'}</small></span></button>
          <button type="button" class="sw-opt" role="radio" data-where="team" aria-checked="false"><span class="sw-ic">${ICON.users}</span><span class="sw-txt"><b>Phone + Team</b><small>Also in Saved</small></span></button>
        </div>
        <input type="checkbox" id="teamOn" hidden></div>
      <div class="team-box" id="teamBox" hidden>
        <div class="tb-field"><label class="lbl" for="teamName">Name</label><input type="text" id="teamName" dir="auto" maxlength="80" placeholder="Name, e.g. Restock – Al Khoud" enterkeyhint="done"></div>
        <div class="fp-host" id="teamPlace"></div><!-- bsr-saved: one folder + optional tags (folderPicker) -->
        <button type="button" class="link team-more" id="teamMore" aria-expanded="false" aria-controls="teamMoreBox">More options</button>
        <div class="team-more-box" id="teamMoreBox" hidden>
          <label class="check"><input type="checkbox" id="teamKeep"><span class="check-txt">Keep the photos<span class="small">Off: layout and words only</span></span></label>
          <label class="check" id="teamAsNewRow" hidden><input type="checkbox" id="teamAsNew"> Save as a copy instead of updating</label>
        </div>
      </div>
    </div>
    <div id="rulesHost" hidden></div><!-- rules (mega): the brand check lines; hidden = no height -->
    <div class="save-foot"><button type="button" class="btn" id="save">${ICON.download}<span id="saveTxt">Save</span></button></div>
    <label class="check q-auto" id="qAutoRow" hidden><input type="checkbox" id="qAuto"><span class="check-txt" id="qAutoTxt">Then open the next photo</span></label><!-- 2.96.0 -->
    <p class="small save-note" id="photosRow">Full quality${cfg.pages?', one picture per '+PN.one:''}.</p>
    <button type="button" class="link" id="saveAlt" hidden></button>
    <button type="button" class="link" id="alsoTeam" hidden>Also save to the team…</button>
    <button type="button" class="link" id="teamOnly">Only save to the team (no picture)</button>
    <button type="button" class="link save-plan" id="savePlan" hidden>${CAL_SVG}<span>Add to calendar</span></button><!-- 2.4.0 -->
    <a class="link" id="seeSaved" href="${ROOT}index.html#saved" hidden>See it in Saved</a>
    <button type="button" class="link rv-save" id="rvSend" hidden>Send for review</button><!-- review (mega) -->
    ${cfg.pages?'<button type="button" class="link" id="saveThis">Save this '+PN.one+' only</button>':''}
    ${cfg.frameOnly?'<button type="button" class="link" id="saveFrame">Save the frame only (see-through PNG)</button>':''}
    <div class="status" id="status" role="status" aria-live="polite"></div>
  </div></section>
  </form>
  <nav class="bar" id="bar" aria-label="Editor">
    <button type="button" class="tab" data-open="photo" aria-controls="sh-photo" aria-expanded="false">${ICON.photo}<span>Photo</span></button>
    ${hasWords?`<button type="button" class="tab" data-open="words" aria-controls="sh-words" aria-expanded="false">${ICON.text}<span>Words</span></button>`:''}
    ${hasStyle?`<button type="button" class="tab" data-open="style" aria-controls="sh-style" aria-expanded="false">${ICON.style}<span>${hasWords?'Style':'Layout'}</span></button>`:''}
    <button type="button" class="tab" data-open="layers" aria-controls="sh-layers" aria-expanded="false">${ICON.layers}<span>Layers</span></button>
    <button type="button" class="tab save" id="barSave">${ICON.download}<span>Save</span></button>
  </nav>
  <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
  <input type="file" id="pick" accept="${PICK}" hidden aria-hidden="true" tabindex="-1">`;
  app.innerHTML=html; app.classList.add('tool'); document.body.classList.add('tool-page');
  const $=id=>document.getElementById(id);
  const view=$('view'), vctx=view.getContext('2d');

  /* ---- sheets + bottom bar (phone) / cards (desktop) ---- */
  const phoneUI=matchMedia('(max-width: 820px)');
  const isPhone=()=>phoneUI.matches;
  let openName=null;
  /* r3-nav: sheets and the back stack. One history entry for the open sheet; a sheet opened from Layers (a picker, or the layer bar for
     what was just added or tapped) is a child: a second entry, and Done / swipe / Escape / Back return to Layers. Tab switches and
     picker -> layer bar swaps replace the sheet without a new entry. */
  let parentName=null, sheetNavN=0;
  const CHILD_SHEETS={assets:1,comps:1,stickers:1,insp:1};
  function syncSheetNav(depth){
    while(sheetNavN<depth){ const k=++sheetNavN; NAV.push('sheet'+k,()=>sheetBack(k)); }
    while(sheetNavN>depth){ NAV.drop('sheet'+sheetNavN); sheetNavN--; }
  }
  function sheetBack(k){ if(k===1&&openName==='save'&&typeof saving!=='undefined'&&saving) return false;   // a save is running: keep its sheet
    sheetNavN=k-1; closeSheet(); }
  const sheetEl=n=>$('sh-'+n);
  function openSheet(n,opt){
    const el=sheetEl(n); if(!el) return;
    if(!isPhone()){   // desktop: cards are always there; bring this one into view
      if(n==='assets'||n==='comps'||n==='stickers'||n==='insp') el.classList.add('active');
      if(!(opt&&opt.quiet)) el.scrollIntoView({block:el.offsetHeight>innerHeight*.8?'start':'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      return;
    }
    if(openName&&openName!==n){ sheetEl(openName)?.classList.remove('open');
      if(CHILD_SHEETS[n]&&openName==='layers') parentName='layers';
      else if(!(n==='insp'&&parentName&&CHILD_SHEETS[openName])) parentName=null; }
    else if(!openName) parentName=null;
    syncSheetNav(parentName?2:1);
    openName=n; el.classList.add('open'); el.removeAttribute('inert'); document.body.classList.add('sheet-open');
    if(n==='photo'&&VP) VP.panel(true);   /* video */
    if(n==='layers'){ paintLayers(); if(hasStickers) emojiStickers(); }   // the emoji stickers start loading before the Sticker tap
    el.querySelectorAll('.gsegs .grow').forEach(r=>{ const b=r.querySelector('[aria-pressed="true"]'); if(b) r.scrollLeft=Math.max(0,b.offsetLeft-r.offsetLeft-48); });   // 2.10.0: the chosen finish is in view
    document.querySelectorAll('#bar [data-open]').forEach(b=>{ const on=b.dataset.open===n; b.setAttribute('aria-expanded',String(on)); b.classList.toggle('on',on); });
    fit();
  }
  /* move focus into a sheet opened from the bar (screen readers land on its title), and back to the bar on close */
  function focusSheet(n){ const h=sheetEl(n)?.querySelector('h2'); if(h){ h.setAttribute('tabindex','-1'); setTimeout(()=>h.focus({preventScroll:true}),60); } }
  function closeSheet(n,opt){
    if(!isPhone()){ if(n==='assets'||n==='comps'||n==='stickers'||n==='insp') sheetEl(n)?.classList.remove('active'); return; }
    if(n&&n!==openName) return; if(!openName) return;
    const back=!(opt&&opt.all)&&parentName?parentName:null;   // r3-nav: a child goes back to the sheet it came from
    const el=sheetEl(openName); el.classList.remove('open'); el.setAttribute('inert',''); el.style.transform='';
    if(openName==='insp'&&S.sel){ S.sel=null; render(); }
    const was=openName; openName=null; document.body.classList.remove('sheet-open');
    if(back){ openSheet(back); return; }
    parentName=null; syncSheetNav(0);
    if(el.contains(document.activeElement)){ const tab=document.querySelector(`#bar [data-open="${was}"]`); if(tab) tab.focus({preventScroll:true}); else view.focus({preventScroll:true}); }
    document.querySelectorAll('#bar [data-open]').forEach(b=>{ b.setAttribute('aria-expanded','false'); b.classList.remove('on'); });
    fit();
  }
  function syncSheetMode(){
    document.querySelectorAll('.sheet').forEach(el=>{ if(isPhone()&&!el.classList.contains('open')) el.setAttribute('inert',''); else el.removeAttribute('inert'); });
    if(!isPhone()){ openName=null; parentName=null; syncSheetNav(0); document.body.classList.remove('sheet-open'); document.querySelectorAll('.sheet.open').forEach(el=>el.classList.remove('open')); }
    fit();
  }
  phoneUI.addEventListener('change',syncSheetMode);
  /* tapping the space around the preview closes the open panel too */
  $('stage').addEventListener('click',e=>{ if(isPhone()&&openName&&(e.target===$('stage')||e.target.classList.contains('phone'))) closeSheet(undefined,{all:true}); });
  $('bar').addEventListener('click',e=>{
    const t=e.target.closest('[data-open]'); if(t){ const n=t.dataset.open; if(openName===n) closeSheet(); else { if(S.sel&&n!=='insp'){ S.sel=null; render(); } openSheet(n); focusSheet(n); } return; }
    if(e.target.closest('#barSave')) saveTapped();
  });
  document.addEventListener('click',e=>{ const c=e.target.closest('[data-close]'); if(c) closeSheet(c.dataset.close); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&openName&&!document.querySelector('dialog[open]')) closeSheet(); });
  /* swipe a sheet down by its header to close it */
  document.querySelectorAll('.sheet-head').forEach(hd=>{
    let y0=null, el=null, dy=0;
    hd.addEventListener('pointerdown',e=>{ if(!isPhone()||e.target.closest('button')) return; el=hd.closest('.sheet'); y0=e.clientY; dy=0; el.classList.add('dragging'); hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove',e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); el.style.transform=`translateY(${dy}px)`; });
    const end=()=>{ if(y0==null) return; el.classList.remove('dragging'); el.style.transform=''; if(dy>70) closeSheet(); y0=null; };
    hd.addEventListener('pointerup',end); hd.addEventListener('pointercancel',end);
  });
  /* fit the preview into the space left between the top bar and the open sheet (or the bottom bar) */
  function fit(){
    const ph=$('phone'), stage=$('stage');
    if(!isPhone()){ ph.style.width=ph.style.height=''; stage.style.removeProperty('--stage-bottom'); return; }
    const bar=$('bar').getBoundingClientRect(), kb=+(document.documentElement.style.getPropertyValue('--kb').replace('px','')||0);
    let bottom=kb>0?innerHeight-kb:bar.top;
    if(openName){ const el=sheetEl(openName); bottom=Math.min(bottom,bottom-el.offsetHeight); }
    const top=(document.querySelector('nav.top')?.getBoundingClientRect().bottom||0);
    stage.classList.remove('tight');
    const pagerH=$('pager').hidden?0:$('pager').offsetHeight+6, ctaH=($('ctaPhoto').hidden||openName)?0:$('ctaPhoto').offsetHeight+6;
    stage.style.setProperty('--stage-top',top+'px'); stage.style.setProperty('--stage-bottom',Math.max(0,innerHeight-bottom)+'px');
    /* 1.43.0: a tall sheet on a short phone left no room for the slide strip and the preview, which slid under the top bar:
       the strip steps aside until the sheet closes, and the preview never asks for more room than there is */
    let room=bottom-top-16-ctaH-pagerH;
    if(openName&&pagerH&&room<96){ stage.classList.add('tight'); room+=pagerH; }
    const availH=Math.max(72,room), availW=innerWidth-24;
    let h=availH, w=h*W/H; if(w>availW){ w=availW; h=w*H/W; }
    ph.style.width=Math.floor(w)+'px'; ph.style.height=Math.floor(h)+'px';
  }
  addEventListener('resize',()=>fit());
  if(window.ResizeObserver){ const ro=new ResizeObserver(()=>{ if(openName) fit(); }); document.querySelectorAll('.sheet').forEach(el=>ro.observe(el)); }
  /* the on-screen keyboard: keep the open sheet just above it */
  if(window.visualViewport){ const vv=window.visualViewport; const onVV=()=>{ const kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop)); document.documentElement.style.setProperty('--kb',(kb>80?kb:0)+'px'); document.body.classList.toggle('kb-open',kb>80); fit(); }; vv.addEventListener('resize',onVV); vv.addEventListener('scroll',onVV); }
  let toastT=0;
  function toast(t,ms){ const el=$('toast'); if(!t){ el.hidden=true; return; } el.textContent=t; el.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{ el.hidden=true; },ms||3800); }

  /* ---- words ---- */
  const fieldBoxes=[...document.querySelectorAll('[data-fields]')];
  fieldBoxes.forEach(box=>{
    let list=box.dataset.fields==='style'?styleFields.filter(f=>!f.lead):box.dataset.fields==='lead'?styleFields.filter(f=>f.lead):wordFields;   // lead: fields that open the Style sheet, above the styles (e.g. This slide)
    /* 2.95.0 Simplify: fields marked adv (rarely changed: borders, corners, guides) sit after the others behind "More settings", closed until opened
       once on this device for this tool (localStorage studio:adv:<tool>); a field shown there still works and saves exactly as before */
    const adv=list.filter(f=>f.adv&&f.type!=='note'), advOpen=(()=>{ try{ return localStorage.getItem('studio:adv:'+cfg.id)==='1'; }catch(_){ return false; } })();
    if(adv.length) list=list.filter(f=>!adv.includes(f)).concat([{id:'__adv',type:'__adv'}],adv);
    box.innerHTML=list.map(f=>{
      if(f.type==='__adv') return `<button type="button" class="adv-btn" data-adv aria-expanded="${advOpen}">More settings <span class="adv-n">${adv.map(x=>esc(x.label)).join(', ')}</span></button><div class="adv-box"${advOpen?'':' hidden'}>`;
      let inner;
      if(f.type==='chips') inner=`<span class="lbl">${esc(f.label)}</span><div class="chips" role="group" aria-label="${esc(f.label)}" data-f="${f.id}">${f.options.map((o,i)=>`<button type="button" class="chip${i>=MANY?' extra':''}" data-v="${esc(o)}" aria-pressed="false" dir="${B.dir||'ltr'}">${esc(o)}</button>`).join('')}${f.options.length>MANY?'<button type="button" class="chip en" data-more="1" aria-expanded="false">More…</button>':''}<button type="button" class="chip en" data-own="1" aria-pressed="false">Write my own</button>${f.none?'<button type="button" class="chip en" data-none="1" aria-pressed="false">None</button>':''}</div><input type="text" dir="${B.dir||'ltr'}" data-ownfor="${f.id}" placeholder="${esc(B.phrases.write||'')}" aria-label="Your own ${esc(f.label)}" hidden>`;
      else if(f.type==='seg'&&f.options.some(o=>o.g)){ const sb=o=>`<button type="button" class="seg has-ic" data-v="${o.v}" aria-pressed="false"><span class="seg-ic" aria-hidden="true">${o.ic}</span>${esc(o.l)}</button>`, grp=[...new Set(f.options.filter(o=>o.g).map(o=>o.g))];   /* r3-backgrounds: choices in labelled sideways rows, the first (no group) alone */
        /* 2.10.0 (Simplify): one sideways row (Plain, then each group after its small label) instead of four rows: the Style sheet is ~230px shorter */
        inner=`<span class="lbl">${esc(f.label)}</span><div class="gsegs" role="group" aria-label="${esc(f.label)}" data-seg="${f.id}"><div class="grow">${f.options.filter(o=>!o.g).map(sb).join('')}${grp.map(gn=>`<span class="gl" aria-hidden="true">${esc(gn)}</span>${f.options.filter(o=>o.g===gn).map(sb).join('')}`).join('')}</div></div>`; }
      else if(f.type==='seg'){ const fold=f.fold&&f.options.length>f.fold+1?f.fold:0;   /* 2.45.0 Simplify: fold:N shows the first N choices and "More …" (opens by itself when the chosen one is further down); 2.47.0: an option's sec names its section, a small heading across the grid */
        inner=`<span class="lbl">${esc(f.label)}</span><div class="row seg-grid${segOdd(f.options,f.cols)}${fold?' folded':''}" style="--c:${f.cols||segCols(f.options)}" role="group" aria-label="${esc(f.label)}" data-seg="${f.id}">${f.options.map((o,i)=>`${o.sec&&(!i||f.options[i-1].sec!==o.sec)?`<span class="seg-sec${fold&&i>=fold?' xtra':''}" aria-hidden="true">${esc(o.sec)}</span>`:''}<button type="button" class="seg${o.ic?' has-ic':''}${fold&&i>=fold?' xtra':''}" data-v="${o.v}" aria-pressed="false">${o.ic?`<span class="seg-ic" aria-hidden="true">${o.ic}</span>`:''}${esc(o.l)}</button>`).join('')}</div>${fold?`<button type="button" class="link seg-more" data-segmore="${f.id}">More ${esc(f.foldNoun||'choices')} (${f.options.length-fold})</button>`:''}`; }
      else if(f.type==='toggle') inner=`<label class="check"><input type="checkbox" data-toggle="${f.id}"> ${esc(f.label)}</label>`;
      else if(f.type==='multi') inner=`<span class="lbl">${esc(f.label)}</span><div class="chips" role="group" aria-label="${esc(f.label)}" data-mf="${f.id}">${f.options.map(o=>`<button type="button" class="chip" data-v="${esc(o.v)}" aria-pressed="false" dir="auto">${esc(o.l)}</button>`).join('')}</div>`;
      else if(f.type==='tiles') inner=`<span class="lbl">${esc(f.label)}</span><div class="tiles-ed" data-tiles="${f.id}"></div><button type="button" class="mini" data-addtile="${f.id}">${ICON.plus} ${esc(f.addLabel||'Add one')}</button>${f.hint?`<span class="small">${esc(f.hint)}</span>`:''}`;
      else if(f.type==='place'){ const rtl=(B.dir||'ltr')==='rtl', cols=f.cols===false?['center']:(rtl?['end','center','start']:['start','center','end']), side=c=>c==='center'?'centre':((c==='start')!==rtl?'left':'right');
        inner=`<span class="lbl">${esc(f.label)}<output data-pout="${f.id}"></output></span><div class="place-pick${f.cols===false?' one':''}" role="group" aria-label="${esc(f.label)}" data-place="${f.id}">${['top','middle','bottom'].map(r=>cols.map(c=>`<button type="button" class="pp" data-v="${r}-${c}" aria-pressed="false" aria-label="${r==='middle'?'Middle':r[0].toUpperCase()+r.slice(1)}${f.cols===false?'':', '+side(c)}"><i></i></button>`).join('')).join('')}</div>`; }
      else if(f.type==='dates') inner=`<label class="check"><input type="checkbox" data-don="${f.id}"> ${esc(f.label)}</label><div class="row dates-ed"><label class="field"><span class="lbl">From</span><input type="date" data-date="${f.id}:from"></label><label class="field"><span class="lbl">To</span><input type="date" data-date="${f.id}:to"></label></div>`;
      else if(f.type==='note') inner=`<h3 class="fgroup">${esc(f.label)}</h3>`;
      else if(f.type==='range') inner=`<label class="lbl" for="r_${f.id}">${esc(f.label)} <output data-rout="${f.id}"></output></label><input type="range" id="r_${f.id}" data-range="${f.id}" min="${f.min??0}" max="${f.max??100}" step="${f.step??1}">`;
      else if(f.type==='color') inner=`<span class="lbl">${esc(f.label)}</span>`+palettePicker('f:'+f.id,null,{auto:f.auto||'Auto',fold:true});
      else inner=(f.toggle?`<label class="check"><input type="checkbox" data-on="${f.id}"> ${esc(f.label)}</label>`:`<label class="lbl" for="t_${f.id}">${esc(f.label)}</label>`)+`<input type="text" dir="${B.dir||'ltr'}" id="t_${f.id}" data-text="${f.id}" placeholder="${esc(opts(f.placeholder)||'')}" ${f.toggle?`aria-label="${esc(f.label)}"`:''}>`;
      return `<div class="field${f.type==='range'?' f-range':''}${f.type==='place'?' f-place':''}${segInline(f)?' f-inline':''}" data-fw="${f.id}">${inner}</div>`;   // 2.70.0 Simplify: the place pad and short choice rows sit on one row with their name too   // 2.55.0: a slider sits on one row with its name
    }).join('')+(adv.length?'</div>':'');
    box.addEventListener('click',e=>{
      const ab=e.target.closest('[data-adv]'); if(ab){ const on=ab.getAttribute('aria-expanded')!=='true'; ab.setAttribute('aria-expanded',String(on)); ab.nextElementSibling.hidden=!on; try{ localStorage.setItem('studio:adv:'+cfg.id,on?'1':'0'); }catch(_){} fit(); return; }
      const more=e.target.closest('[data-more]'); if(more){ const g=more.parentNode, open=g.classList.toggle('open'); more.setAttribute('aria-expanded',String(open)); more.textContent=open?'Less':'More…'; return; }
      const b=e.target.closest('[data-f] .chip'); if(b){ const id=b.parentNode.dataset.f, v=S.values[id];   // single-choice words only (flavours are [data-mf], below)
        if(b.dataset.own){ if(v.pick!=='__own'&&!v.own) v.own=value(id); v.pick='__own'; syncUI(); const inp=document.querySelector(`[data-ownfor="${id}"]`); inp.focus(); }
        else if(b.dataset.none) v.pick='__none'; else v.pick=b.dataset.v;
        if(S.layers[id]) S.layers[id].hidden=false;
        syncUI(); remember(); render(); return; }
      const sm=e.target.closest('[data-segmore]'); if(sm){ segUnfold(sm.dataset.segmore,true); return; }
      const s=e.target.closest('[data-seg] .seg'); if(s){ S.values[s.closest('[data-seg]').dataset.seg]=s.dataset.v; syncUI(); remember(); render(); return; }
      const pp=e.target.closest('[data-place] .pp'); if(pp){ S.values[pp.parentNode.dataset.place]=pp.dataset.v; syncUI(); remember(); render(); return; }
      const m=e.target.closest('[data-mf] .chip'); if(m){ const id=m.parentNode.dataset.mf, v=S.values[id], k=v.picks.indexOf(m.dataset.v); if(k>=0) v.picks.splice(k,1); else v.picks.push(m.dataset.v); if(S.layers[id]) S.layers[id].hidden=false; syncUI(); remember(); render(); return; }
      const at=e.target.closest('[data-addtile]'); if(at){ const f=fields.find(x=>x.id===at.dataset.addtile), v=S.values[f.id]; if(v.length<(f.max||3)){ v.push({small:'',big:''}); syncUI(); render(); const ins=document.querySelectorAll(`[data-tiles="${f.id}"] input`); if(ins.length) ins[ins.length-2].focus(); } return; }
      const rt=e.target.closest('[data-rmtile]'); if(rt){ const [id,i]=rt.dataset.rmtile.split(':'); S.values[id].splice(+i,1); syncUI(); render(); return; }
    });
    box.addEventListener('input',e=>{ const t=e.target;
      if(t.dataset.ownfor) S.values[t.dataset.ownfor].own=t.value; else if(t.dataset.text) S.values[t.dataset.text].text=t.value;
      else if(t.dataset.tile){ const [id,i,k]=t.dataset.tile.split(':'); S.values[id][+i][k]=t.value; }
      else if(t.dataset.date){ const [id,k]=t.dataset.date.split(':'); if(t.value) S.values[id][k]=t.value; }
      else if(t.dataset.range){ S.values[t.dataset.range]=+t.value; const o=document.querySelector(`[data-rout="${t.dataset.range}"]`); if(o) o.textContent=t.value+(fields.find(x=>x.id===t.dataset.range).unit||''); fields.forEach(f=>{ if(f.when&&f.when.field===t.dataset.range){ const fw=document.querySelector(`[data-fw="${f.id}"]`); if(fw) fw.hidden=!whenOk(f); } }); }
      else return;
      remember(); render(); syncInspector(); });
    wirePalettes(box,(key,v)=>{ if(!key.startsWith('f:')) return; S.values[key.slice(2)]=v||null; syncUI(); remember(); render(); });
    box.addEventListener('change',e=>{ const t=e.target; if(t.dataset.on) S.values[t.dataset.on].on=t.checked; if(t.dataset.toggle) S.values[t.dataset.toggle]=t.checked; if(t.dataset.don) S.values[t.dataset.don].on=t.checked; syncUI(); remember(); render(); });
  });
  function value(id){
    const v=S.values[id]; const f=fields.find(x=>x.id===id); if(!f) return '';
    if(f.type==='chips'){ if(v.pick==='__none') return ''; return String(v.pick==='__own'?v.own:v.pick).trim(); }
    if(f.type==='seg'||f.type==='toggle'||f.type==='place'||f.type==='range'||f.type==='color') return v;
    if(f.type==='multi') return f.options.filter(o=>v.picks.includes(o.v)).map(o=>o.l);
    if(f.type==='tiles') return v.filter(t=>String(t.small||'').trim()||String(t.big||'').trim()).map(t=>({small:String(t.small||'').trim(),big:String(t.big||'').trim()}));
    if(f.type==='dates') return v.on?dateRange(v.from,v.to):'';
    if(f.toggle&&!v.on) return ''; return String(v.text||'').trim();
  }
  /* "10 – 15 October" in the brand's language (Arabic month names and digits for an Arabic brand) */
  function dateRange(a,b){
    try{ const loc=(B.locale||B.lang||'en'), A=new Date(a+'T12:00'), Z=new Date((b||a)+'T12:00'); if(isNaN(A)) return '';
      const day=d=>new Intl.DateTimeFormat(loc,{day:'numeric'}).format(d), mon=d=>new Intl.DateTimeFormat(loc,{month:'long'}).format(d);
      if(!b||a===b) return day(A)+' '+mon(A);
      return A.getMonth()===Z.getMonth()?day(A)+' – '+day(Z)+' '+mon(Z):day(A)+' '+mon(A)+' – '+day(Z)+' '+mon(Z);
    }catch(_){ return ''; } }
  const whenOk=f=>!f.when||((f.when.count==null||f.when.count===S.count)&&(f.when.style==null||[].concat(f.when.style).includes(S.style))&&(!f.when.field||((f.when.is===undefined||[].concat(f.when.is).includes(S.values[f.when.field]))&&(f.when.not===undefined||![].concat(f.when.not).includes(S.values[f.when.field])))));
  function paintTiles(f){
    const box=document.querySelector(`[data-tiles="${f.id}"]`), v=S.values[f.id], sig=S.page+':'+v.length;
    if(box.dataset.sig!==sig){ box.dataset.sig=sig;
      box.innerHTML=v.map((t,i)=>`<div class="tile-row"><input type="text" dir="auto" data-tile="${f.id}:${i}:small" aria-label="${esc(f.smallLabel||'Top line')} ${i+1}" placeholder="${esc(f.smallLabel||'Top line')}"><input type="text" dir="auto" data-tile="${f.id}:${i}:big" class="big" aria-label="${esc(f.bigLabel||'Big line')} ${i+1}" placeholder="${esc(f.bigLabel||'Big line')}"><button type="button" class="mini icon" data-rmtile="${f.id}:${i}" aria-label="Remove ${i+1}" ${v.length<2?'disabled':''}>${ICON.trash}</button></div>`).join(''); }
    box.querySelectorAll('[data-tile]').forEach(inp=>{ const [,i,k]=inp.dataset.tile.split(':'); const val=v[+i][k]||''; if(inp.value!==val&&document.activeElement!==inp) inp.value=val; });
    const add=document.querySelector(`[data-addtile="${f.id}"]`); if(add) add.hidden=v.length>=(f.max||3);
  }
  /* set a word field's text from the inspector (switches a chips field to "Write my own") */
  function setValue(id,text){
    const f=fields.find(x=>x.id===id); if(!f) return; const v=S.values[id];
    if(f.type==='chips'){ v.pick='__own'; v.own=text; } else { v.text=text; if(f.toggle) v.on=true; }
    syncUI(); remember();
  }

  /* ---- style, photo count ---- */
  if(cfg.styles) $('styles').addEventListener('click',e=>{const b=e.target.closest('[data-style]');if(!b)return;S.style=b.dataset.style;S.photos.forEach(p=>{p.ox=0;p.oy=0;});syncUI();remember();render();});
  document.querySelectorAll('[data-count]').forEach(b=>b.addEventListener('click',()=>{S.count=+b.dataset.count;S.active=Math.min(S.active,S.count-1);syncUI();remember();render();}));

  /* ---- photo slots ---- */
  /* how many photos this slide takes (a carousel's slide type decides: words-only takes none, two-photo takes two) */
  function pagePhotoCount(pg){ if(!PG||!cfg.pagePhotos) return noPhotoStyle()?0:S.count; return withPage(pg,()=>cfg.pagePhotos(value,{page:pg,pageValue})); }
  /* a style that uses no photo (e.g. Restock with the brand's can cut-outs): no photo boxes, nothing to add before Save */
  function noPhotoStyle(){ return !PG&&!!cfg.photosFor&&!cfg.photosFor({style:S.style,value,count:S.count}); }
  /* a photo arrived while the style uses none: switch to the tool's photo style so it shows */
  function photoStyleNow(){ if(!noPhotoStyle()||!cfg.photoStyle) return; S.style=cfg.photoStyle; remember(); }
  const slotCount=()=>pagePhotoCount(S.page);
  function slotsUI(){
    let s=''; const off=photoOffset(), n=slotCount();
    for(let j=0;j<n;j++){ const i=off+j, p=S.photos[i], real=p.img&&!p.sample;
      s+=`<label class="slot${real?' has':''}${i===S.active&&n>1?' active':''}" data-slot="${i}">${real?`<img alt=""${p.flip?' class="flip"':''} src="${p.thumb}">${p.vid&&VP&&!p.lost?VP.badge(p):''}`:'<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'}<span>${real?'Change':p.want==='video'?'Add video':(n>1?'Photo '+(j+1):'Add photo')}</span><input type="file" accept="${PICK}" data-file="${i}" aria-label="${real?(p.vid?'Change video':'Change photo'):p.want==='video'?'Add video':'Add photo'}${n>1?' '+(j+1):''}"></label>`; }
    let realN=0; for(let j=0;j<n;j++){ const p=S.photos[off+j]; if(p&&p.img&&!p.sample) realN++; }
    $('swapRow').hidden=realN<2;
    $('slots').innerHTML=n?s:PG?'<p class="small">This '+PN.one+' has no photo. Change it in Style → This '+PN.one+'.</p>'
      :`<div class="no-photo"><p class="small">${esc(cfg.noPhotoNote||'This style needs no photo. Tap Save when it looks good.')}</p>${cfg.photoStyle?'<button type="button" class="mini" id="usePhotoStyle">'+ICON.photo+' Use a photo instead</button>':''}</div>`;
  }
  $('slots').addEventListener('click',e=>{ if(!e.target.closest('#usePhotoStyle')) return; S.style=cfg.photoStyle; remember(); syncUI(); render(); pickPhoto(nextEmpty()); });
  $('slots').addEventListener('change',e=>{const t=e.target; if(t.dataset.file!=null){ setPhoto(+t.dataset.file,t.files&&t.files[0]); t.value=''; }});
  /* Swap two: tap one photo box, then another, and they change places (easier to find than hold-and-drag) */
  let swapFrom=null;
  const swapMode=on=>{ swapFrom=null; $('swapBtn').setAttribute('aria-pressed',String(!!on)); $('slots').classList.toggle('swapping',!!on); $('slots').querySelectorAll('.slot').forEach(x=>x.classList.remove('pick')); if(on) status('Tap the two photos to swap.',2600); };
  $('swapBtn').addEventListener('click',()=>swapMode($('swapBtn').getAttribute('aria-pressed')!=='true'));
  $('slots').addEventListener('click',e=>{ if($('swapBtn').getAttribute('aria-pressed')!=='true') return; const l=e.target.closest('.slot.has'); e.preventDefault(); e.stopPropagation(); if(!l) return;
    const i=+l.dataset.slot; if(swapFrom==null){ swapFrom=i; l.classList.add('pick'); haptic('tick'); return; }
    if(i!==swapFrom){ swapPhotos(swapFrom,i); haptic('tick'); } swapMode(false); },true);
  $('shuffleBtn').addEventListener('click',()=>{ const off=photoOffset(), idx=[]; for(let j=0;j<slotCount();j++){ const k=off+j, p=S.photos[k]; if(p&&p.img&&!p.sample) idx.push(k); }
    if(idx.length<2) return; swapMode(false); const ph=idx.map(k=>S.photos[k]); let order;
    do{ order=ph.slice(); for(let a=order.length-1;a>0;a--){ const b=Math.floor(Math.random()*(a+1)); [order[a],order[b]]=[order[b],order[a]]; } }while(order.every((p,a)=>p===ph[a]));
    idx.forEach((k,a)=>{ S.photos[k]=order[a]; order[a].ox=0; order[a].oy=0; order[a].zoom=1; }); haptic('tick'); syncUI(); render(); status('Shuffled. Tap again for another mix; Undo goes back.',2600); });
  $('slots').addEventListener('click',e=>{ if(slotDrag&&slotDrag.used){ e.preventDefault(); e.stopPropagation(); slotDrag=null; return; } const l=e.target.closest('[data-slot]'); if(l){S.active=+l.dataset.slot; syncZoom();}},true);
  /* in the Photo sheet: hold a photo box, drag it onto another box, let go = swap */
  let slotDrag=null;
  $('slots').addEventListener('pointerdown',e=>{ const sl=e.target.closest('.slot.has'); if(!sl||slotCount()<2) return; const i=+sl.dataset.slot;
    slotDrag={i,x:e.clientX,y:e.clientY,el:sl,on:false,timer:setTimeout(()=>{ if(slotDrag){ slotDrag.on=true; sl.classList.add('lift'); if(navigator.vibrate) navigator.vibrate(10); } },380)}; });
  $('slots').addEventListener('pointermove',e=>{ if(!slotDrag) return; const dx=e.clientX-slotDrag.x, dy=e.clientY-slotDrag.y;
    if(!slotDrag.on){ if(Math.hypot(dx,dy)>8){ clearTimeout(slotDrag.timer); slotDrag=null; } return; }
    slotDrag.el.style.transform=`translate(${dx}px,${dy}px) scale(1.05)`; const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.slot');
    $('slots').querySelectorAll('.slot').forEach(x=>x.classList.toggle('drop-here',x===over&&x!==slotDrag.el)); });
  $('slots').addEventListener('touchmove',e=>{ if(slotDrag&&slotDrag.on) e.preventDefault(); },{passive:false});
  $('slots').addEventListener('pointerup',e=>{ if(!slotDrag) return; clearTimeout(slotDrag.timer); const d=slotDrag; d.el.classList.remove('lift'); d.el.style.transform='';
    $('slots').querySelectorAll('.drop-here').forEach(x=>x.classList.remove('drop-here'));
    if(d.on){ d.used=true; e.preventDefault(); const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.slot'); if(over&&+over.dataset.slot!==d.i) swapPhotos(d.i,+over.dataset.slot); setTimeout(()=>{ if(slotDrag===d) slotDrag=null; },400); }
    else slotDrag=null; });
  $('slots').addEventListener('pointercancel',()=>{ if(slotDrag){ clearTimeout(slotDrag.timer); slotDrag.el.classList.remove('lift'); slotDrag.el.style.transform=''; slotDrag=null; } });
  $('slots').addEventListener('contextmenu',e=>{ if(e.target.closest('.slot')) e.preventDefault(); });
  /* ---- video: the parts that need the video tools are in assets/video-photos.js, loaded with the first video ---- */
  let VP=null, vpP=null, VIDX=null, ticking=false;   // VIDX: the exporter's frames, only while it draws one
  const vidTools=()=>vpP||(vpP=Promise.all([lazy('video-engine',{global:'StudioVideo'}),lazy('video-photos',{css:1,global:'StudioVideoPhotos'})]).then(([,X])=>VP=X.init({S,W,H,view,host:$('phone'),still:RENDER,tool:cfg.id,
    reg:()=>reg,busy:()=>!!raf,isPhone,shown:()=>!isPhone()||openName==='photo',used:photoUsed,many:()=>slotCount()>1,pages:pageCount,withPage,draw,clone,render,commit:scheduleCommit,status,toast,freeSharp,
    source:f=>{ VIDX=f; },tick(){ ticking=true; try{ draw(vctx,true); } finally{ ticking=false; } },
    changed(){ slotsUI(); if(PG) refreshThumbs(); }, words:()=>{ if(!saving) syncSaveOpts(); },
    put(i,p){ const fx=S.photos[i]&&S.photos[i].fx; photoStyleNow(); S.photos[i]={...p,...(fx?{fx}:{})}; S.active=i; $('result').hidden=true; if(PG) refreshThumbs(); syncUI(); render(); }})).catch(e=>{ vpP=null; throw e; }));
  const hasVid=()=>!!VP&&S.photos.some((p,i)=>p.vid&&photoUsed(i));
  /* a video that did not come (weak signal) keeps its box and its place in the recipe: a grey stand-in in its shape, a tap tries again, and the design
     can't replace the team's copy meanwhile. Only one that is surely nowhere (not here, and the team answers it has none) becomes an empty box again. */
  const vidLostN=()=>S.photos.filter((p,i)=>p.lost&&photoUsed(i)).length, VID_WAIT='A video hasn’t loaded yet. Tap it to try again, then save.';
  function vidGhost(v){ const k=Math.min(1,1080/Math.min(v.w||1080,v.h||1920)), c=document.createElement('canvas'), w=c.width=Math.max(1,Math.round((v.w||1080)*k)), h=c.height=Math.max(1,Math.round((v.h||1920)*k)), x=c.getContext('2d'), q=Math.min(w,h)*.09;
    x.fillStyle='#d8d6d1'; x.fillRect(0,0,w,h); x.fillStyle='rgba(0,0,0,.4)'; x.beginPath(); x.moveTo(w/2-q*.8,h/2-q); x.lineTo(w/2+q,h/2); x.lineTo(w/2-q*.8,h/2+q); x.fill(); return {img:c,zoom:1,ox:0,oy:0,sample:false,thumb:c.toDataURL('image/jpeg',.5),vid:{...v},lost:true}; }
  const vidGone=async id=>{ try{ const C=await cloud(); return !!window.StudioVideo&&!await StudioVideo.here(id)&&!!C.videoGet&&!!await (C.checkMember||C.isMember)()&&!await C.videoGet(id); }catch(_){ return false; } };
  async function vidLoad(v){ try{ await vidTools(); return await VP.photoOf(v); }catch(e){ console.warn('video',e); return await vidGone(v.id)?{img:null,zoom:1,ox:0,oy:0,sample:true,want:'video'}:vidGhost(v); } }
  /* the videos of a recipe as photo objects, in slots (a draft, a saved design) */
  async function vidSlots(r,slots){ for(const [i,p] of (r.photos||[]).entries()) if(p&&p.vid) slots[i]=await vidLoad(p.vid); }
  function vidSay(){ if(RENDER) return; if(vidLostN()) toast('A video didn’t load. Tap it to try again.',6000); else if(S.photos.some((p,i)=>p.want==='video'&&!p.img&&photoUsed(i))) toast('A video is not here any more. Tap its box to add it again.',6000); }
  let vidTrying=false; async function vidRetry(i){ const p=S.photos[i]; if(!p||!p.lost||vidTrying) return; vidTrying=true; status('Getting the video…',60000);
    try{ const x=await vidLoad(p.vid); status(''); if(!x.lost) [S.photos,...hist.stack.map(h=>h.photos)].forEach(l=>l.forEach((q,k)=>{ if(!q.lost||q.vid.id!==p.vid.id) return;   // undo steps too: none brings the stand-in back
        if(x.want){ if(l===S.photos) l[k]={...x}; } else { const v=q.vid; Object.assign(q,x,{zoom:q.zoom,ox:q.ox,oy:q.oy,vid:v,vk:q.vk||x.vk}); delete q.lost; } }));
      syncUI(); if(PG) refreshThumbs(); draw(vctx,true); syncSaveOpts(); if(x.want) scheduleCommit(); if(x.lost||x.want) vidSay(); }
    finally{ vidTrying=false; } }
  async function setPhoto(i,file){
    if(isVidFile(file)){ if(cfg.noVideo){ status('This one takes pictures only. Pick a photo.'); return; } status('Getting your video ready…',60000);
      try{ await vidTools(); }catch(_){ status('Could not load the video tools. Check the connection.'); return; } return VP.addFile(i,file); }
    if(!isPhotoFile(file)){ status('That is not a photo. Try a JPG, PNG or HEIC.'); return; }
    if(isHeic(file)) status('Opening your iPhone photo…',10000);
    try{
      const img=await loadFile(file); photoStyleNow();
      const tc=document.createElement('canvas'), tk=240/Math.max(img.width,img.height); tc.width=Math.round(img.width*tk); tc.height=Math.round(img.height*tk); tc.getContext('2d').drawImage(img,0,0,tc.width,tc.height);
      const fx=S.photos[i]&&S.photos[i].fx;
      S.photos[i]={img,zoom:1,ox:0,oy:0,sample:false,thumb:tc.toDataURL('image/jpeg',.7),file,key:'p'+Date.now().toString(36)+i,...(fx?{fx}:{})};
      S.active=i; $('result').hidden=true; status(''); if(PG) refreshThumbs();
      syncUI(); render();
    }catch(_){ status(isHeic(file)?'That iPhone photo could not be opened. Try sharing it as a JPG.':'That photo could not be opened. Try a JPG or PNG.'); }
  }
  /* one picker for the preview and the "Add your photo" button; several photos fill the empty boxes in order */
  let pickAt=0;
  function pickPhoto(i){ pickAt=i; const p=$('pick'); p.multiple=!!PG||slotCount()>1; p.click(); }
  function slotTargets(i){ const off=photoOffset(), t=[i]; for(let j=0;j<slotCount();j++){ const k=off+j, p=S.photos[k]; if(k!==i&&(!p.img||p.sample)) t.push(k); } return t; }
  $('pick').addEventListener('change',e=>{ const off=photoOffset(), at=pickAt>=off&&pickAt<off+slotCount()?pickAt:nextEmpty(), fs=[...(e.target.files||[])], t=slotCount()?slotTargets(at):[];
    fs.slice(0,t.length).forEach((f,k)=>setPhoto(t[k],f));
    /* carousels: more photos than this slide takes fill the next slides, adding slides if needed */
    if(PG&&fs.length>t.length){ let pg=S.page; for(const f of fs.slice(t.length)){ pg++; while(pg<S.P.length&&!pagePhotoCount(pg)) pg++; if(pg>=S.P.length){ if(S.P.length>=PG.max) break; insertPage(S.P.length,newPage(S.P.length)); pg=S.P.length-1; } setPhoto(pg*perPage,f); }
      paintPager(); status(fs.length+' photos added across the '+PN.many+'.'); }
    e.target.value=''; });
  $('ctaPhoto').addEventListener('click',()=>pickPhoto(nextEmpty()));
  function syncCta(){ const n=slotCount(); $('pick').multiple=!!PG||n>1; const off=photoOffset(); let any=false; for(let i=0;i<n;i++){ const p=S.photos[off+i]; if(!p||!p.img||p.sample) any=true; } const was=$('ctaPhoto').hidden; $('ctaPhoto').hidden=!any; if(was!==!any) fit(); $('ctaPhoto').querySelector('span').textContent=S.photos[off]&&S.photos[off].want==='video'?'Add your video':cfg.noVideo?(n>1||PG?'Add your photos':'Add your photo'):n>1||PG?'Add photos or videos':'Add a photo or video';
    const real=S.photos.some((p,i)=>photoUsed(i)&&p.img&&!p.sample);
    $('hint').textContent=noPhotoStyle()?(cfg.noPhotoHint||'No photo needed. Tap a word to change it.'):real?'Drag text or photos to move them. Tap text to edit it.':(cfg.sampleNote||'Example photos. Add yours in Photo.'); }
  function nextEmpty(){ const off=photoOffset(); for(let j=0;j<slotCount();j++){ const p=S.photos[off+j]; if(p.sample||!p.img) return off+j; } return S.active; }
  document.addEventListener('paste',e=>{ if(e.target&&e.target.tagName==='INPUT') return; const it=[...(e.clipboardData?.items||[])].find(x=>x.type.startsWith('image/')); if(it) setPhoto(nextEmpty(),it.getAsFile());});
  let dd=0;
  document.addEventListener('dragenter',e=>{if([...(e.dataTransfer?.types||[])].includes('Files')){dd++;$('drop').hidden=false;}});
  document.addEventListener('dragleave',()=>{dd=Math.max(0,dd-1);if(!dd)$('drop').hidden=true;});
  document.addEventListener('dragover',e=>e.preventDefault());
  document.addEventListener('drop',e=>{e.preventDefault();dd=0;$('drop').hidden=true;const fs=[...(e.dataTransfer?.files||[])].filter(f=>isPhotoFile(f)||(!cfg.noVideo&&isVidFile(f)));const t=slotTargets(nextEmpty());fs.slice(0,t.length).forEach((f,k)=>setPhoto(t[k],f));});

  /* ---- syncing the controls with the state ---- */
  /* 2.45.0: open a folded choice grid (fold:N) for good: on "More …", or when the chosen choice sits in the folded part */
  function segUnfold(id,force){ document.querySelectorAll(`[data-seg="${id}"].folded`).forEach(g=>{ if(!force&&!g.querySelector('.xtra[aria-pressed="true"]')) return; g.classList.remove('folded'); const m=g.parentElement&&g.parentElement.querySelector(`[data-segmore="${id}"]`); if(m) m.hidden=true;
    if(force){ const x=g.querySelector('.xtra'); if(x) try{ x.focus({preventScroll:true}); }catch(_){} } }); }
  function syncUI(){
    document.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.style===S.style)));
    document.querySelectorAll('[data-count]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.count===S.count)));
    fields.forEach(f=>{
      const v=S.values[f.id]; const fw=document.querySelector(`[data-fw="${f.id}"]`); if(fw) fw.hidden=!whenOk(f);
      if(f.type==='chips'){
        document.querySelectorAll(`[data-f="${f.id}"] .chip`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.own?v.pick==='__own':b.dataset.none?v.pick==='__none':v.pick===b.dataset.v)));
        const inp=document.querySelector(`[data-ownfor="${f.id}"]`); inp.hidden=v.pick!=='__own'; if(inp.value!==v.own&&document.activeElement!==inp) inp.value=v.own;
      } else if(f.type==='seg'){ document.querySelectorAll(`[data-seg="${f.id}"] .seg`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===(v===undefined&&f.default!=null?f.default:v)))); if(f.fold) segUnfold(f.id); }   /* r3-backgrounds: an older design without the value shows its default */
      else if(f.type==='toggle'){ const tg=document.querySelector(`[data-toggle="${f.id}"]`); if(tg) tg.checked=!!v; else if(f.frame&&$('frameBtn')) $('frameBtn').setAttribute('aria-pressed',String(!!v)); }
      else if(f.type==='multi') document.querySelectorAll(`[data-mf="${f.id}"] .chip`).forEach(b=>b.setAttribute('aria-pressed',String(v.picks.includes(b.dataset.v))));
      else if(f.type==='tiles') paintTiles(f);
      else if(f.type==='note'){}
      else if(f.type==='range'){ const r=document.querySelector(`[data-range="${f.id}"]`); if(document.activeElement!==r) r.value=v; document.querySelector(`[data-rout="${f.id}"]`).textContent=v+(f.unit||''); }
      else if(f.type==='color') syncPalette(document.querySelector(`[data-pal="f:${f.id}"]`),v);
      else if(f.type==='place'){ const cur=String(v).includes('-')?v:v+'-start'; let on=null; document.querySelectorAll(`[data-place="${f.id}"] .pp`).forEach(b=>{ const p=b.dataset.v===cur||(f.cols===false&&b.dataset.v.split('-')[0]===cur.split('-')[0]); b.setAttribute('aria-pressed',String(p)); if(p) on=b; }); const po=document.querySelector(`[data-pout="${f.id}"]`); if(po) po.textContent=on?on.getAttribute('aria-label').replace(', ',' · '):''; }
      else if(f.type==='dates'){ document.querySelector(`[data-don="${f.id}"]`).checked=v.on; document.querySelectorAll(`[data-date^="${f.id}:"]`).forEach(inp=>{ const k=inp.dataset.date.split(':')[1]; inp.value=v[k]; inp.disabled=!v.on; }); }
      else { const t=document.querySelector(`[data-text="${f.id}"]`); if(t.value!==v.text&&document.activeElement!==t) t.value=v.text; if(f.toggle){const c=document.querySelector(`[data-on="${f.id}"]`);c.checked=v.on;t.disabled=!v.on;} }
    });
    slotsUI(); syncZoom(); syncCta();
  }
  /* whole photos (contain) can't zoom, so the slider hides for them */
  function syncZoom(){ const p=S.photos[S.active], real=p&&p.img&&!p.sample, box=reg.find(r=>r.photo===S.active); $('zoomRow').hidden=!real||cfg.noZoom||!!(box&&box.mode==='contain'); if(p) $('zoom').value=p.zoom; document.querySelectorAll('.slot').forEach(l=>l.classList.toggle('active',+l.dataset.slot===S.active&&slotCount()>1)); syncFlip(); syncLook(); }
  /* Flip (1.33.0): mirrors the chosen photo left to right in its box; p.flip is kept in the recipe only when on */
  function syncFlip(){ const p=S.photos[S.active], real=!!(p&&p.img&&!p.sample&&photoUsed(S.active)); if($('cutRow')) syncCut(real&&!p.vid); if(VP){ VP.panel(); $('photoTip').textContent='Drag the '+(real&&p.vid?'video':'photo')+' in the preview to move it.'; $('fitBtn').textContent=real&&p.vid?'Reset video':'Reset photo'; }/* video */ $('photoTip').hidden=!real; $('flipRow').hidden=!real; $('photoFlip').setAttribute('aria-pressed',String(real&&!!p.flip)); $('looks')?.classList.toggle('flip',real&&!!p.flip); }
  /* remove background (BSR Part 7): the shared sheet (assets/cutout-ui.js, the same as Create, the Board and Team assets); it runs Auto at
     once, so Done is one tap. The photo before the cut-out is kept (p.cutPrev) with the sheet's settings (p.cutEdit), so the button turns
     into Edit cut-out and reopens the sheet where it was left; Original + Done puts the photo back. Undo works as for any photo change. */
  const cutNote=t=>{ const n=$('cutNote'); if(n) n.textContent=t||''; };
  const cutWarm=()=>{ try{ return localStorage.getItem('studio:cutout:ready')==='1'; }catch(_){ return false; } };
  let cutOpen=false;
  function syncCut(real){ const row=$('cutRow'); row.hidden=!real; if(!real) return; const b=$('photoCut'), p=S.photos[S.active], ed=!!(p&&p.cutout&&p.cutPrev), sp=b.querySelector('span');
    b.disabled=cutOpen; b.hidden=false; if(sp) sp.textContent=ed?'Edit cut-out':'Remove background';
    cutNote(p&&p.cutout?(ed?'Background removed. Tap to fix an edge or bring it back.':'Background removed. Undo brings it back.'):(cutWarm()?'':'First time only: this downloads about 15 MB, then it works offline.')); }
  function cutThumb(c){ const tc=document.createElement('canvas'), tk=240/Math.max(c.width,c.height); tc.width=Math.max(1,Math.round(c.width*tk)); tc.height=Math.max(1,Math.round(c.height*tk)); tc.getContext('2d').drawImage(c,0,0,tc.width,tc.height); return tc.toDataURL('image/png'); }
  if($('photoCut')) $('photoCut').addEventListener('click',async()=>{ const i=S.active, p=S.photos[i]; if(!p||!p.img||p.sample||cutOpen) return;
    let U; try{ U=await lazy('cutout-ui',{css:1,global:'StudioCutoutUI'}); }catch(_){ cutNote('Could not load it. Check the connection.'); return; }
    const why=U.supported(); if(why){ cutNote(why); return; }
    haptic('tick'); cutOpen=true; syncFlip();
    const prev=p.cutPrev||{img:p.img,thumb:p.thumb,file:p.file,key:p.key,path:p.path};   /* path: a saved design's photo; a cut-out is a new picture, so it is uploaded again */
    await U.open(prev.img,{title:p.cutPrev?'Edit cut-out':'Remove background',settings:p.cutPrev?p.cutEdit:null,toast,
      onCancel:()=>{ cutOpen=false; if($('photoCut')) syncFlip(); },
      onDone:(c,meta)=>{ cutOpen=false; if(S.photos[i]!==p){ if($('photoCut')) syncFlip(); return; }
        if(!meta.cut){ if(p.cutPrev){ const q={...p,...prev}; delete q.cutout; delete q.cutPrev; delete q.cutEdit; S.photos[i]=q; slotsUI(); syncUI(); render(); toast('The photo is back.'); } if($('photoCut')) syncFlip(); return; }
        S.photos[i]={...p,img:c,thumb:cutThumb(c),file:null,path:undefined,key:'p'+Date.now().toString(36)+i,cutout:true,cutPrev:prev,cutEdit:meta.settings};
        slotsUI(); syncUI(); render(); toast('Background removed. Tap undo to bring it back.'); if($('photoCut')) syncFlip(); } });
    if(!document.querySelector('dialog.cu-dlg[open]')){ cutOpen=false; syncFlip(); } });
  $('photoFlip').addEventListener('click',()=>{ const p=S.photos[S.active]; if(!p||!p.img||p.sample) return; if(p.flip) delete p.flip; else p.flip=true; haptic('tick'); slotsUI(); syncFlip(); render(); });
  /* the photo look row: shown for a real photo; its mood buttons are drawn from that photo with the same blend layers */
  const lightTxt=v=>{ v=Math.round((+v||0)*100); return v>0?'+'+v:String(v); };
  let lookFor=null;
  function syncLook(){ const row=$('lookRow'); if(!row) return; const p=S.photos[S.active], real=!!(p&&p.img&&!p.sample&&photoUsed(S.active)); row.hidden=!real; if(!real) return;
    const fx=p.fx||{}; row.querySelectorAll('.look').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.look===(fx.look||''))));
    if(document.activeElement!==$('light')) $('light').value=fx.light||0; $('lightOut').textContent=lightTxt(fx.light); $('lookAll').hidden=slotCount()<2;
    if(lookFor===p.img) return; lookFor=p.img; const im=prev(p.img);
    row.querySelectorAll('.look').forEach(b=>{ const c=b.querySelector('canvas'), x=c.getContext('2d'), k=Math.max(112/im.width,112/im.height); x.clearRect(0,0,112,112); x.drawImage(im,56-im.width*k/2,56-im.height*k/2,im.width*k,im.height*k); photoFx(x,{look:b.dataset.look},0,0,112,112); }); }
  const status=(t,ms)=>{ $('status').textContent=t; if(isPhone()&&openName!=='save') toast(t,ms); else if(!t) toast(''); };

  /* ---- drawing ---- */
  let reg=[], raf=0;
  function drawExtras(h){
    S.extras.forEach(x=>{
      if(x.type==='asset') h.asset(x);
      else if(x.type==='comp') drawComp(h,x);
      else h.text(x.id,'Your text',x.text,W/2,x.y,{font:x.font,weight:x.font==='display'?'':'800',size:x.size,color:x.color,shadow:x.shadow});
    });
  }
  function draw(ctx,preview,scale,thumb){
    const r=[]; ctx.save(); if(scale) ctx.scale(scale,scale); ctx.clearRect(0,0,W,H);
    const h=makeHelpers(ctx,S,preview,r,scale||1,photoOffset(),perPage);
    const vf0=VIDF; VIDF=!VP||thumb?null:preview?VP.frame:VIDX;   /* video */
    try{ cfg.draw(h,{style:S.style,count:S.count,value,preview:preview&&!thumb,page:S.page,pages:S.P.length,pageValue,pagePhotos:pagePhotoCount}); drawExtras(h); } finally{ VIDF=vf0; }
    if(thumb){ ctx.restore(); return r; }
    if(preview&&S.sel){ const b=r.find(x=>x.id===S.sel&&!x.hidden&&!x.empty); if(b){ ctx.save(); ctx.lineWidth=4; ctx.setLineDash([16,10]); ctx.strokeStyle='#3d6bff'; if(b.rot){ ctx.translate(b.cx,b.cy); ctx.rotate(b.rot); ctx.strokeRect(-b.rw/2-12,-b.rh/2-12,b.rw+24,b.rh+24); } else ctx.strokeRect(b.x-12,b.y-12,b.w+24,b.h+24); ctx.restore(); } }
    if(preview&&dragging) drawGuides(ctx);
    if(preview&&lift&&lift.on){ ctx.save(); r.forEach(b=>{ if(b.photo===lift.i){ ctx.fillStyle='rgba(255,255,255,.35)'; ctx.fillRect(b.x,b.y,b.w,b.h); ctx.setLineDash([18,12]); ctx.lineWidth=6; ctx.strokeStyle='rgba(61,107,255,.9)'; ctx.strokeRect(b.x+3,b.y+3,b.w-6,b.h-6); }
      if(b.photo!=null&&b.photo===lift.over){ ctx.setLineDash([]); ctx.lineWidth=12; ctx.strokeStyle='#3d6bff'; ctx.strokeRect(b.x+6,b.y+6,b.w-12,b.h-12); } }); ctx.restore(); }
    ctx.restore(); if(preview&&!ticking){ const had=!S.sel||reg.some(x=>x.id===S.sel&&!x.empty); reg=r; paintLayers(); if(!had&&r.some(x=>x.id===S.sel&&!x.empty)) syncInspector(); if(VP) VP.sync(); }   // a just-added layer: its edit bar can now show every tab
  }
  /* ---- alignment guides: while dragging, the story's safe zones show and snap lines appear ---- */
  const SAFE=cfg.safe||(H===1920?{top:250,bottom:300}:null);
  function drawGuides(ctx){
    ctx.save();
    if(SAFE){ ctx.fillStyle='rgba(255,45,135,.10)'; ctx.fillRect(0,0,W,SAFE.top); ctx.fillRect(0,H-SAFE.bottom,W,SAFE.bottom);
      ctx.setLineDash([14,10]); ctx.lineWidth=2; ctx.strokeStyle='rgba(255,45,135,.55)'; ctx.beginPath(); ctx.moveTo(0,SAFE.top); ctx.lineTo(W,SAFE.top); ctx.moveTo(0,H-SAFE.bottom); ctx.lineTo(W,H-SAFE.bottom); ctx.stroke(); ctx.setLineDash([]); }
    guides.forEach(g=>{ ctx.strokeStyle=g.kind==='canvas'?'rgba(61,107,255,.95)':g.kind==='safe'?'rgba(255,45,135,.95)':'rgba(255,140,0,.95)'; ctx.lineWidth=3; ctx.beginPath();
      if(g.axis==='x'){ ctx.moveTo(g.v,0); ctx.lineTo(g.v,H); } else { ctx.moveTo(0,g.v); ctx.lineTo(W,g.v); } ctx.stroke(); });
    ctx.restore();
  }
  /* snap targets: canvas edges + centre, safe-zone lines, and the edges + centres of every other visible layer */
  function snapTargets(skip){
    const xs=[{v:0,kind:'canvas'},{v:W/2,kind:'canvas'},{v:W,kind:'canvas'}], ys=[{v:0,kind:'canvas'},{v:H/2,kind:'canvas'},{v:H,kind:'canvas'}];
    if(SAFE){ ys.push({v:SAFE.top,kind:'safe'},{v:H-SAFE.bottom,kind:'safe'}); }
    reg.forEach(b=>{ if(!b.id||b.id===skip||b.hidden||b.empty) return; xs.push({v:b.x+b.w/2,kind:'layer'}); ys.push({v:b.y+b.h/2,kind:'layer'}); });
    return {xs,ys};
  }
  /* best snap for one axis: the box's start/centre/end against the targets, within tol canvas px */
  function snapAxis(a,len,targets,tol){
    let best=null; [a,a+len/2,a+len].forEach(p=>targets.forEach(t=>{ const d=t.v-p; if(Math.abs(d)<=tol&&(!best||Math.abs(d)<Math.abs(best.d))) best={d,v:t.v,kind:t.kind}; }));
    return best;
  }
  const markSel=()=>{ const on=!!S.sel; if(document.body.classList.contains('has-layer')!==on) document.body.classList.toggle('has-layer',on); };   /* 3.68.0: Snap shows on a phone only while a layer is chosen */
  function render(){ markSel(); if(raf) return; raf=requestAnimationFrame(()=>{raf=0;draw(vctx,true);}); scheduleCommit(); scheduleThumb(); if(!isPhone()&&B.rules) rulesLater(900); }

  /* ---- the design "recipe": everything needed to rebuild this story (saving, drafts, undo) ---- */
  function recipe(){
    /* v2 keeps every page; page 1's values/layers/extras are also written at the top so older readers still work */
    const p0=S.P[0];
    return {v:2,tool:cfg.id,brand:B.id,style:S.style,count:S.count,pp:perPage,page:S.page,values:clone(p0.values),layers:clone(p0.layers),extras:clone(p0.extras),
      ...(PG?{pages:clone(S.P)}:{}),
      photos:S.photos.map(p=>({zoom:+p.zoom.toFixed(4),ox:Math.round(p.ox*10)/10,oy:Math.round(p.oy*10)/10,has:!!(p.img&&!p.sample),...(hasFx(p.fx)?{fx:{look:p.fx.look||'',light:+p.fx.light||0}}:{}),...(p.flip?{flip:true}:{}),...(p.vid?{vid:p.vid}:p.want&&!(p.img&&!p.sample)?{want:p.want}:{})}))};   /* video: vid; want = an empty box made for a video */
  }
  /* slots: optional photo objects to put in each slot (null = keep what's there) */
  function applyRecipe(r,slots){
    if(r.style&&(!cfg.styles||cfg.styles.some(s=>s.id===r.style))) S.style=r.style;
    if(r.count) S.count=Math.min(perPage,Math.max(minPhotos,r.count));
    const pages=(PG&&r.pages&&r.pages.length?r.pages:[{values:r.values,layers:r.layers,extras:r.extras}]).slice(0,PG?PG.max:1);
    S.P=pages.map((pp,i)=>{ const np=newPage(i); Object.keys(pp.values||{}).forEach(k=>{ if(k in np.values) np.values[k]=clone(pp.values[k]); }); np.layers=clone(pp.layers||{}); np.extras=clone(pp.extras||[]); if(pp.name) np.name=String(pp.name).slice(0,16); return np; });
    S.page=Math.min(S.P.length-1,Math.max(0,r.page||0));
    if(usesEmoji(S.P)&&!hasEmojiStickers()) emojiStickers().then(ok=>{ if(ok) render(); });   // an emoji sticker in it: load its shapes, then draw again
    S.P.forEach(pp=>{ extraN=pp.extras.reduce((m,x)=>Math.max(m,+(String(x.id).replace(/\D/g,''))||0),extraN); }); assetN=Math.max(assetN,extraN);
    /* older carousels kept 1 photo per slide; map them onto today's layout */
    const oldPP=PG?(r.pp||1):perPage; if(oldPP!==perPage){ const map=i=>Math.floor(i/oldPP)*perPage+i%oldPP, rp2=[], sl2=[]; (r.photos||[]).forEach((x,i)=>{ rp2[map(i)]=x; }); if(slots) slots.forEach((x,i)=>{ if(x) sl2[map(i)]=x; }); r={...r,photos:rp2}; slots=slots?sl2:slots; }
    (r.photos||[]).forEach((rp,i)=>{ if(!S.photos[i]||!rp) return; if(slots&&slots[i]) S.photos[i]={...slots[i]}; Object.assign(S.photos[i],{zoom:rp.zoom||1,ox:rp.ox||0,oy:rp.oy||0}); if(hasFx(rp.fx)) S.photos[i].fx={...rp.fx}; else delete S.photos[i].fx; if(rp.flip) S.photos[i].flip=true; else delete S.photos[i].flip;
      const q=S.photos[i]; if(rp.vid&&q.vid&&q.vid.id===rp.vid.id) q.vid={...rp.vid}; if(rp.want) q.want=rp.want; else if(!(slots&&slots[i]&&slots[i].want)) delete q.want; });   /* video */
    S.sel=null;
  }
  function famsOf(r){ const fams=new Set(); (r.pages||[r]).forEach(pp=>Object.values(pp.layers||{}).forEach(l=>{ if(l&&l.font) fams.add(l.font); })); return fams; }
  /* Save and the render frame wait for every font the design draws with (see fontsReady), so the picture never uses a fallback */
  const saveFonts=()=>fontsReady([B.fonts&&B.fonts.display,B.fonts&&B.fonts.body,...famsOf(recipe())]);
  async function fontsOf(r){ const fams=famsOf(r), pages=r.pages||[r];
    await Promise.all([...fams].map(ensureFont)); await Promise.all(pages.flatMap(pp=>(pp.extras||[]).filter(x=>x.type==='asset').map(x=>{ teamDef(x.ref,x.path,x.name); return loadAsset(x.ref); }))); }

  /* ---- undo / redo: a snapshot after every pause in editing ---- */
  const hist={stack:[],i:-1,timer:0,ready:false};
  function snap(){ return {json:JSON.stringify(recipe()),photos:S.photos.map(p=>({...p}))}; }
  function same(a,b){ return a&&b&&a.json===b.json&&a.photos.every((p,i)=>p.img===b.photos[i].img||(!!p.vid&&!!b.photos[i].vid)); }   // video: the poster may follow later; the recipe says which video
  function scheduleCommit(){ if(!hist.ready) return; clearTimeout(hist.timer); hist.timer=setTimeout(()=>{ hist.timer=0; commit(); },450); }
  function commit(){
    if(pts.size) return scheduleCommit();                      // still dragging
    const s=snap(); if(same(s,hist.stack[hist.i])) return;
    hist.stack=hist.stack.slice(0,hist.i+1); hist.stack.push(s); if(hist.stack.length>80) hist.stack.shift(); hist.i=hist.stack.length-1;
    syncUndo(); saveDraft(s); designChanged();
  }
  function designChanged(){ quickReady=false; setTimeout(guardSync,0); if(saving) return;
    if($('teamOnly').dataset.off==='1'&&design){ resetSaveSheet(); return; }   // 2.5.0: an edit after a team save: the card (computer) is back on Phone + Team, Update “name” (it used to fall back to My phone, so the next Save made only a picture)
    if(imgDone){ imgDone=false; syncSaveOpts(); } }   // an edit after saving: the next Save makes a new picture
  /* Undo / Redo keep the chosen layer chosen when it is still there (1.21.0: before, the layer bar stayed open on a layer that
     was no longer chosen, so its buttons did nothing); a layer that the step removed closes the bar instead */
  function restore(s){ const keep=S.sel, pg=S.page;
    applyRecipe(JSON.parse(s.json),s.photos); syncUI(); paintPager(); draw(vctx,true);
    if(keep&&S.page===pg&&reg.some(x=>x.id===keep)){ S.sel=keep; draw(vctx,true); }
    else if(keep&&openName==='insp') closeSheet('insp');
    syncInspector(); syncUndo(); saveDraft(s); designChanged(); }
  function flush(){ if(hist.timer){ clearTimeout(hist.timer); hist.timer=0; if(!pts.size) commit(); } }   // record an edit made just before Undo
  function undo(){ flush(); if(hist.i>0){ hist.i--; restore(hist.stack[hist.i]); } }
  function redo(){ flush(); if(hist.i<hist.stack.length-1){ hist.i++; restore(hist.stack[hist.i]); } }
  function syncUndo(){ $('undo').disabled=hist.i<=0; $('redo').disabled=hist.i>=hist.stack.length-1; }
  function startHistory(){ hist.stack=[snap()]; hist.i=0; hist.ready=true; syncUndo(); }

  /* ---- drafts: every unfinished story is kept on this phone (photos included), as a list per tool ----
     This page writes to one draft (draftId). It gets an id on the first change, so "Start fresh" never touches older drafts. */
  const DBASE=draftBase(B.id,cfg.id); let linkMeta=null, designAt=null, designSig=null, draftDropped=false, draftId=null, draftPfx=null, draftTimer=0, draftNext=null, draftSeq=0, dirty=false, capWarned=false;   // draftNext: the snapshot waiting to be written
  const DKEY=()=>DBASE+':'+draftId;
  const RENDER=new URLSearchParams(location.search).get('render')==='1';   // a hidden frame taking pictures (assets/render.js): it never writes a draft
  function saveDraft(s){
    if(!hist.ready||RENDER||draftDropped) return;   // draftDropped: Discard it, while leaving
    /* r6-resume: an opened saved design / template keeps a draft too (id 'd-<design id>', so it is always the same one and stays linked to the design).
       Edited back to exactly the saved version: nothing to keep, the draft goes. */
    if(design&&baseJson!==null&&curJson()===baseJson){ if(draftId) clearDraft(); return; }
    if(hist.i>0){ dirty=true; $('resumeBar').hidden=true; } if(!dirty) return;
    if(!draftId){ const n=design?0:listDrafts(B.id,cfg.id).length; draftId=design?'d-'+design.id:Date.now().toString(36)+Math.random().toString(36).slice(2,5); draftPfx=DKEY();
      $('draftBar').hidden=true; if(!design) history.replaceState(null,'',location.pathname+'?draft='+draftId);   // a reload continues this same draft (a design's own link already does)
      if(n>=DRAFT_CAP&&!capWarned){ capWarned=true; toast('You have '+(n+1)+' unfinished '+cfg.title+' stories on this '+devWord()+'. Remove old ones in Continue editing.',6000); } }
    draftNext=s; clearTimeout(draftTimer); draftTimer=setTimeout(()=>writeDraft(false),800);
  }
  /* the write itself: the photos first, then the record that points at them. now=true (the page is being left, 1.13.0): the
     record goes first, at once, so a story left within the 800 ms is still in Continue editing; its photos follow. */
  async function writeDraft(now){
    const s=draftNext, seq=++draftSeq; draftNext=null; clearTimeout(draftTimer); draftTimer=0;
    if(!s||!draftId) return;   // saved to the team meanwhile (clearDraft)
    const key=DKEY(), pfx=draftPfx||key, ph=S.photos.slice(), keys=ph.map(p=>p.img&&!p.sample&&p.key?p.key:null), paths=ph.map(p=>p.path||null);
    const link=design?{id:design.id,name:design.name,kind:design.kind,collections:design.collections||[],at:designAt}:linkMeta;   // r6-resume
    const record=()=>{ const old=store(key), thumb=draftThumb(); if(thumb) idb.put(key+':thumb',thumb);
      const idea=design?null:ideaPending(), post=design?null:postPending(), series=design?null:seriesPending();   // bsr-series
      if(store(key,{json:s.json,keys,at:Date.now(),pfx,...(link?{link,paths}:{}),...(idea?{idea}:{}),...(post?{post}:{}),...(series?{series}:{})})===null){ toast('This '+devWord()+' is out of room for drafts. Remove old ones in Continue editing.',6000); return; }
      if(old&&old.keys) old.keys.forEach(k=>{ if(k&&!keys.includes(k)) idb.del(pfx+':'+k); }); };
    if(now) record();
    for(const p of ph){ if(p.img&&!p.sample&&p.key&&p.draftSaved!==pfx){ const blob=await photoBlob(p); if(blob){ await idb.put(pfx+':'+p.key,blob); p.draftSaved=pfx; } } }
    if(!now&&seq===draftSeq&&draftId&&key===DKEY()) record();   // a newer write started meanwhile: it has the newer story
  }
  /* leaving the page (or the phone hiding it) with an edit not written yet: write it now, not lost to the 800 ms wait */
  function draftNow(){ flush(); if(draftNext) writeDraft(true); }
  addEventListener('pagehide',draftNow); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') draftNow(); });
  function draftThumb(){ try{ const c=document.createElement('canvas'), k=400/H; c.width=Math.round(W*k); c.height=400; const ctx=c.getContext('2d'); const sel=S.sel; S.sel=null; ctx.fillStyle='#000'; ctx.fillRect(0,0,c.width,c.height); withPage(0,()=>draw(ctx,true,k,true)); S.sel=sel; return c.toDataURL('image/jpeg',.7); }catch(_){ return null; } }
  /* the draft this page was writing is done (saved to the team): only that one goes */
  function clearDraft(){ clearTimeout(draftTimer); draftNext=null; if(draftId) removeDraft(DKEY()); draftId=null; draftPfx=null; dirty=false; }
  async function loadDraft(x){
    const d=x.d, pfx=d.pfx||x.key, slots=[];
    for(let i=0;i<(d.keys||[]).length;i++){ const k=d.keys[i]; if(!k) continue; const blob=await idb.get(pfx+':'+k); if(blob){ try{ slots[i]=await photoFromBlob(blob,k,true); }catch(_){ continue; }   /* a photo the phone can no longer read is skipped; the rest of the draft still opens */ slots[i].draftSaved=pfx; if(design&&d.paths&&d.paths[i]){ slots[i].path=d.paths[i]; slots[i].changed=false; } } }   // r6-resume: a photo that is already in the team keeps its file
    const r=JSON.parse(d.json); await vidSlots(r,slots);/* video */ await fontsOf(r); applyRecipe(r,slots); vidSay();
    draftId=x.id; draftPfx=pfx; dirty=true; if(!design) linkMeta=d.link||null; if(!design&&d.idea) ideaKeep(d.idea); if(!design&&d.post) postKeep(d.post); if(!design&&d.series){ seriesKeep(d.series); serLoad(); }
    if(!design&&!d.link&&new URLSearchParams(location.search).get('draft')!==x.id) history.replaceState(null,'',location.pathname+'?draft='+x.id);
  }
  async function photoFromBlob(blob,key,draftSaved){
    const img=await loadFile(blob); const tc=document.createElement('canvas'), tk=240/Math.max(img.width,img.height); tc.width=Math.round(img.width*tk); tc.height=Math.round(img.height*tk); tc.getContext('2d').drawImage(img,0,0,tc.width,tc.height);
    return {img,zoom:1,ox:0,oy:0,sample:false,thumb:tc.toDataURL('image/jpeg',.7),file:blob,key:key||('p'+Math.random().toString(36).slice(2,9)),draftSaved:!!draftSaved};
  }
  /* the photo as a file: the original when we still have it at full size, otherwise a high-quality JPEG */
  async function photoBlob(p){
    if(p.file&&!(p.img instanceof HTMLCanvasElement)&&/^image\/(jpeg|png|webp)$/.test(p.file.type)) return p.file;
    return imgBlob(p);
  }
  /* the photo drawn again from the picture on screen (3.47.0: also the way back when the kept file can't be read, e.g. after a reload on iPhone) */
  async function imgBlob(p){ const c=document.createElement('canvas'); c.width=p.img.width; c.height=p.img.height; c.getContext('2d').drawImage(p.img,0,0);
    const b=p.cutout?await canvasBlob(c,'image/png'):await canvasBlob(c,'image/jpeg',.95); c.width=c.height=0; return b; }   // a cut-out keeps its see-through ground (PNG)

  /* ---- saved designs (shared with the team) ---- */
  const RENDER_FRAME=new URLSearchParams(location.search).get('render')==='1';
  let design=null;   // {id,name,kind,collections}
  function showDesignBar(){
    const bar=$('designBar'); syncSaveOpts(); if(!design){ bar.hidden=true; return; }
    bar.hidden=false;
    bar.innerHTML=`<span><span class="small">${design.kind==='template'?'Template':'Saved design'}</span><br><b>${esc(design.name)}</b></span><span class="banner-btns"><a class="mini" href="${ROOT}index.html#saved">All saved</a></span>`;
  }
  /* saved-versions (mega): the cover waits for every photo to be decoded and every font to load, so it is never black or in a fallback font */
  async function thumbReady(){
    await Promise.race([Promise.all(S.photos.map(p=>p&&p.img&&typeof p.img.decode==='function'?p.img.decode().catch(()=>{}):null)),new Promise(r=>setTimeout(r,4000))]);   // 2.59.0: Safari's decode() can stay silent
    await saveFonts();
  }
  async function thumbBlob(tw){
    await thumbReady(); tw=tw||360;
    const k=tw/W, c=document.createElement('canvas'); c.width=tw; c.height=Math.round(H*k); const ctx=c.getContext('2d'); const sel=S.sel; S.sel=null;
    ctx.fillStyle='#000'; ctx.fillRect(0,0,c.width,c.height); try{ withPage(0,()=>draw(ctx,true,k,true)); } finally { S.sel=sel; } return canvasBlob(c,'image/jpeg',.85);
  }
  /* ---- saving to the team: one function used by the Save sheet, "Only save to the team" and the leave prompt ---- */
  /* bsr-saved (3.50.0): the folder + tags picker (one folder, required and always picked; tags optional, suggested) */
  const fmtNow=()=>cfg.id==='highlight'?'cover':fmtFromSize(W,H);
  let fp=null;
  /* bsr-series: the series this design is made for (?series, or the opened design's own) */
  let SER=null, serAll=false, serCap=null, serPick;   /* bc-work: serPick = the Series picked in the Save sheet (undefined: not touched) */
  async function serLoad(){ const id=seriesPending()||(design&&design.series_id)||null; if(!id||(SER&&SER.id===id)) return SER; const s=await seriesGet(id); if(s){ SER=s; if(fp) placeReset(); if($('assetList')&&$('assetList').isConnected&&openName==='assets') paintAssets(); } return SER; }
  if(seriesPending()) serLoad();
  function place(){ if(!fp){ fp=folderPicker({B,ids:{cols:'teamCols',hint:'teamColsHint',tags:'teamTags',tagIn:'teamTagIn'},tool:cfg.id,onChange:()=>{ if(fp) $('saveTxt').textContent=mainLabel(); },
        onSeries:async id=>{ serPick=id; if(!id){ SER=null; return; } const s=await seriesGet(id); if(s&&serPick===id){ SER=s; serCapFill(); } }});
      $('teamPlace').innerHTML=fp.html(); fp.mount($('teamPlace')); placeReset(); } return fp; }
  function placeReset(){ const p=placeStart(B,{design,asNew:wantsNew(),tool:cfg.id,format:fmtNow()});
    if(SER&&wantsNew()){ if(SER.folder&&foldersOf(B).some(f=>f.name===SER.folder)) p.folder=SER.folder; p.tags=cleanTags([...p.tags,SER.name]);   /* bsr-series: its folder + its name as a tag */
      serCapFill(); }
    place().set(p.folder,p.tags,design?design.tags:[]); fp.setSeries(serPick!==undefined?serPick:SER?SER.id:seriesPending()||(design&&design.series_id)||null,serPick!==undefined); }
  function serCapFill(){ if(!SER||!wantsNew()||capHas()) return; const c=serCaption(SER,($('teamName')&&$('teamName').value)||''); if(c){ capSt={caption:c.caption,tags:c.tags,dirty:true}; serCap=c.caption; if(capEd) capEd.set(capSt.caption,capSt.tags); capSum(); } }
  const hasPhotosNow=()=>S.photos.some((p,i)=>photoUsed(i)&&p.img&&!p.sample);
  function defaultName(){ const d=new Date(); return cfg.title+' – '+d.getDate()+' '+d.toLocaleString('en',{month:'short'}); }
  /* who (mega): the name for the design's author; the first save on a device asks once (never in automated browsers) */
  const whoName=()=>{ try{ return (JSON.parse(localStorage.getItem('studio:who'))||{}).name||null; }catch(_){ return null; } };
  async function whoOnce(){ try{ if(whoName()||store('studio:who:asked')||navigator.webdriver) return; store('studio:who:asked','1'); const W=await whoLib(); await W.ask({brand:B.id}); }catch(_){} }
  const whoNow=()=>whoName()||undefined;
  /* saved-versions (mega): one team save at a time (a second tap during a slow upload used to start a second NEW design, because the
     first had not set `design` yet); a save waits for a design that is still opening; a design that did not open is never replaced by a copy */
  let teamQ=Promise.resolve(), designOpen=Promise.resolve(), designLost=false, altMode=null, retryNew=null, queuedId=null;   // retryNew: 2.61.0, queuedId: 2.62.0
  /* 2.62.0: the kept save went out while this page is open: the Save sheet says so */
  document.addEventListener('studio:outbox',e=>{ if(!queuedId||!e.detail||e.detail.brand!==B.id||outboxList(B.id).some(x=>x.id===queuedId)) return; queuedId=null;
    if($('teamStatus').classList.contains('wait')){ teamLine('Saved to the team',true); syncSaveOpts(); } });
  let teamBusy=0;   // team saves still running: leaving the page now would cut them off half way (the collection link used to be lost)
  function teamSave(o){ teamBusy++; const run=teamQ.then(()=>teamSave1(o)); teamQ=run.catch(()=>{}).then(()=>{ teamBusy--; }); return run; }
  async function teamSave1(o){
    o=o||{}; await designOpen;
    /* r3-save: the team needs a collection: a new design, or an update of one that has none, is refused here too (the leave prompt may keep a legacy design as it is) */
    const folder=o.folder||(design&&!o.asNew?design.folder:null)||(o.keepCols&&design?design.folder:null);
    if(!folder) throw new Error('Pick a folder first.');
    const C=await cloud();
    /* 2.62.0: no signal on a device that is signed in to the team: go on, the save is kept in the outbox and sent (after a fresh team check) later */
    let mem; try{ mem=await ensureMember('Saved designs are shared with your team.'); }catch(e){ if(e&&e.offline&&C.signedInHere&&C.signedInHere()) mem=true; else throw e; }
    if(!mem) throw new Error('Not saved to the team: sign in first.');
    await whoOnce();
    if(!design&&designLost&&!o.asNew) throw new Error('That saved design did not open, so saving now would make a copy. Reload the page to open it first.');
    let asNew=!!o.asNew||!design, name=(o.name||'').trim()||(design?design.name:defaultName()), target=asNew?null:design.id;
    if(asNew&&!(o.keep===false&&hasPhotosNow())){ const r=await sameNameCheck(C,B.id,cfg.id,name,design&&design.id||retryNew,!!(o.asNew&&design),!design&&name===defaultName());   // 2.5.3: no silent second design with the same name
      if(r.mode==='cancel') throw new Error('Not saved.'); if(r.mode==='update'){ asNew=false; target=r.id; } else if(r.name) name=r.name; }
    const sameRow=!asNew&&!!design&&target===design.id;
    /* 2.5.0 (owner: "re-saving makes a second design"): a design with no photos of its own used to be stored as a TEMPLATE, and saving
       a template again always made a new design. Now only "Keep the photos" switched off (or updating an opened template) makes a template. */
    const photosNow=hasPhotosNow(); if(vidLostN()&&!(photosNow&&o.keep===false)) throw Object.assign(new Error(VID_WAIT),{plain:true});   /* video */
    const keep=(o.keep!=null?o.keep:(design?design.kind!=='template'||asNew:true))&&photosNow, r=recipe(), sent=recJson(), ph=S.photos.slice(), used=ph.map((p,i)=>photoUsed(i)), sentJson=()=>sent+'|'+ph.map(p=>p.path||p.key||'').join(',');   // sent: what goes to the team; a video takes a while, so the design may move on meanwhile
    const kindOut=(photosNow&&o.keep===false)||(!asNew&&isTpl())?'template':'design';
    /* video: the videos go first (each once, full quality), then the small clip that plays in Saved; the design's row goes last. A template keeps an empty box for a video */
    if(kindOut==='template') r.photos.forEach(p=>{ if(p.vid){ delete p.vid; p.want='video'; } });
    let play=null, thumb=null; if(keep&&hasVid()){ if(sameRow&&design.play) r.video=design.play;   // no new clip: the one it had stays
      thumb=await thumbBlob(); play=await VP.toTeam({C,brand:B.id,author:whoNow(),say:t=>{ if(o.onProgress) o.onProgress({text:t}); }}); }
    const photos=keep?await Promise.all(ph.map(async(p,i)=>{ if(!used[i]||!p.img||p.sample||p.vid) return null; if(p.path&&!p.changed&&sameRow) return {path:p.path}; return {blob:await photoBlob(p),remake:()=>imgBlob(p)}; })):[];   // remake: 3.47.0
    const tags=cleanTags(o.tags||(design?design.tags:[])), sc=saveCols(B,folder,tags,design&&!asNew?design.legacy:[]), cols=sc.collections;
    if(!thumb) thumb=await thumbBlob();
    /* 2.61.0: a new design keeps the id of a try that did not finish, so tapping Save again updates that row instead of making a copy */
    if(!target&&!retryNew) retryNew=newDesignId();
    /* 3.47.0: baseSig = the design's content when it was opened here: the save stops if someone else saved it since (asked below) */
    if(serCap!=null&&SER&&capSt.caption===serCap){ const c=serCaption(SER,name); if(c){ capSt={caption:c.caption,tags:capSt.tags,dirty:true}; serCap=c.caption; capSum(); } }   /* bsr-series: {topic} = the name saved */
    const sid=o.series!==undefined?o.series:SER&&(asNew||seriesPending())?SER.id:undefined;   /* bc-work: the Save sheet's Series (null takes it out; undefined leaves it) */
    const args={series_id:sid,id:target,newId:target?undefined:retryNew,brand:B.id,tool:cfg.id,name,kind:kindOut,recipe:campaignStamp(cfg.id,r),photos,...(play?{play}:{}),thumb,thumbRemake:()=>thumbBlob(240),collections:cols,tags,tagCols:sc.tagCols,author:whoNow(),format:fmtNow(),baseSig:sameRow&&designSig||undefined,force:!!o.force,onProgress:x=>{ if(o.onProgress) o.onProgress(x); }};
    let id; try{ id=await teamSend(C,args); }   // 2.62.0 outbox, 2.66.0 write-ahead
    catch(err){ if(err&&err.queued){ baseJson=sentJson(); guardSync(); queuedId=args.id||args.newId; designSig=null; }   // kept: its content is not known here until it is sent
      if(err&&err.code==='conflict'){ const pick=await conflictAsk({name:design&&design.name||name,who:err.who,at:err.at});
        if(pick==='force') return teamSave1({...o,force:true}); if(pick==='copy') return teamSave1({...o,force:false,asNew:true,keep:o.keep,name:name+' (copy)'}); throw new Error('Not saved.'); }
      throw err; }
    retryNew=null;
    /* the saved design read back (its photo paths, collections, content); a read that fails does not make the save fail: it IS saved */
    let fresh; try{ fresh=await C.getDesign(id); }catch(_){ fresh={id,name,recipe:{photoPaths:[]},collectionNames:cols,updated_at:null,sig:null}; }
    const paths=fresh.recipe.photoPaths||[]; paths.forEach((p,i)=>{ if(p&&ph[i]) [ph[i],...S.photos.filter(q=>q.key&&q.key===ph[i].key)].forEach(q=>{ q.path=p; q.changed=false; }); });
    /* the collections are checked on the saved design itself: any that did not go in are tried once more */
    const lacks=()=>{ const have=new Set((fresh.collectionNames||[]).map(n=>String(n).trim())); return cols.map(n=>String(n).trim()).filter(n=>n&&!have.has(n)); };
    let colMiss=lacks();
    if(colMiss.length){ try{ await C.setDesignCollections(B.id,id,cols); fresh=await C.getDesign(id); colMiss=lacks(); }catch(_){} }
    if(o.series===null){ SER=null; try{ sessionStorage.removeItem(SER_KEY); }catch(_){} }
    serPick=undefined; design={id,name,kind:kindOut,series_id:sid!==undefined?sid:fresh.series_id||(design&&design.series_id)||null,collections:colMiss.length?(fresh.collectionNames||[]):cols,folder,tags,legacy:fresh.collectionList?fresh.collectionList.filter(c=>!folderFor(B,c.name)):(design&&design.legacy||[])}; altMode=null; designLost=false;
    designAt=fresh.updated_at||null; designSig=fresh.sig||null; design.play=(fresh.recipe||{}).video||null; showDesignBar(); clearDraft(); baseJson=sentJson(); guardSync();
    if(curJson()!==baseJson){ dirty=true; saveDraft(snap()); }   // changed while it was being sent: those changes stay here as unsaved, with their draft
    await capSave(C,id,asNew);   // captions (mega)
    ideaBack(id,C);   // 2.43.0: made from an idea
    history.replaceState(null,'',location.pathname+'?design='+id);
    if(colMiss.length){ const e=new Error('Saved to the team, but not added to '+colMiss.map(n=>'“'+n+'”').join(', ')+'. Check the connection and tap Save again.'); e.partial=true; throw e; }
    return {name,folder,tags};
  }
  /* the Save sheet: one small sheet, ready to go. The name is filled in, the collection is the one you used last, and
     "Save to the team" is on when this phone is signed in to the team (for a new design: a design opened from Saved is only
     updated in the team when you switch it on, so nobody overwrites a team design by accident). One tap on Save makes the picture and adds it to the team;
     every detail can still be changed first. */
  let imgDone=false;   // the picture as it is now is already in Photos: the team switch then only adds it to the team
  let quickReady=false;   // just started from a photo on the home page and nothing edited yet (since 2.4.1 Save still opens the Save sheet first: owner's rule)
  /* several photos from Quick start in a one-photo tool (Restock, Photo story): a story from each, one after the other (1.6.0).
     The words and the look stay; Save, then Next photo brings in the next one as a new story, ready to save in one tap. */
  const QUEUE=!PG&&!!(TOOLS[cfg.id]&&TOOLS[cfg.id].queue); let queue=[], qPos=0, qTotal=0, qSaved=false, qCarry=0;   // qCarry: photos from an earlier row added after the new ones (1.48.0)
  const QA_KEY='studio:qAuto', qAutoOn=()=>{ try{ return localStorage.getItem(QA_KEY)!=='0'; }catch(_){ return true; } }; let savedNow=false;   // 2.96.0: save then the next photo
  let teamMember=null;   // is this phone signed in to the team? null = not checked yet (checked quietly after the page loads)
  /* true / false, or null when it could not be checked (no connection): never cache a failed check as "not on the team" (1.46.0) */
  async function checkTeam(){ if(teamMember!==null) return teamMember;
    try{ const C=await cloud(); if(!(await C.session())) return teamMember=false; teamMember=!!(await (C.checkMember||C.isMember)()); }catch(_){ return null; } return teamMember; }
  /* saved-versions (mega): with a saved design open, the main button reads Update “name” and "Save as new" sits under it; a team template
     opened from Templates starts as a NEW design, with "Update the template" as the other choice. altMode is the person's choice (null = the default). */
  const isTpl=()=>!!design&&design.kind==='template', wantsNew=()=>!design||(altMode?altMode==='new':isTpl());
  const short=n=>{ n=String(n||''); return n.length>22?n.slice(0,21)+'…':n; };
  /* bsr-saved: a folder is always picked (the design's own, or one by its tool / shape), so the team never waits on a choice */
  const needCol=()=>$('teamOn').checked&&!place().folder();
  const where=()=>$('teamOn').checked?'team':'me';
  function mainLabel(){
    const on=$('teamOn').checked, upd=!!design&&!wantsNew(), nm=short(design&&design.name), f=fp?fp.folder():'';
    if(!on) return imgDone?'Save again':saveAllLabel();
    if(!f) return 'Pick a folder';
    if(imgDone) return upd?'Update “'+nm+'”':'Add to “'+short(f)+'”';
    return upd?'Update “'+nm+'”':'Save to “'+short(f)+'”'; }
  function syncSaveOpts(){
    const on=$('teamOn').checked;
    $('teamBox').hidden=!on;
    document.querySelectorAll('#saveWhere [data-where]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.where===where())));
    $('saveWhereBox').hidden=imgDone;   // after a picture: "Also save to the team…" is the way in
    const upd=!!design&&!wantsNew(), nm=short(design&&design.name);
    $('teamAsNewRow').hidden=!design; $('teamAsNew').checked=!!design&&wantsNew();
    const alt=$('saveAlt'); alt.hidden=!design||imgDone; alt.textContent=!design?'':wantsNew()?(isTpl()?'Update the template':'Update “'+nm+'”'):'Save as a copy';
    if(document.activeElement!==$('teamName')&&!$('teamName').dataset.touched) $('teamName').value=design?design.name:defaultName();
    $('teamKeep').checked=$('teamKeep').dataset.touched?$('teamKeep').checked:(design?design.kind!=='template'||wantsNew():true); $('teamKeep').disabled=!hasPhotosNow();
    if(on) place(); const need=needCol();
    $('saveTxt').textContent=mainLabel();
    $('save').setAttribute('aria-disabled',String(need)); $('save').classList.toggle('is-need',need);
    const teamDone=$('teamOnly').dataset.off==='1';
    $('photosRow').hidden=imgDone; $('teamOnly').hidden=imgDone||teamDone||!on;   // only offered once Phone + Team is chosen
    $('alsoTeam').hidden=!imgDone||on||teamDone; $('seeSaved').hidden=!teamDone||$('teamStatus').classList.contains('wait');   // 2.62.0: a save still waiting to go is not in Saved yet
    $('savePlan').hidden=!(imgDone||teamDone);   // 2.4.0: once something is saved, one tap puts it on the calendar
    syncSaveAll(); if(VP) VP.words();   /* video */
  }
  /* the place picked for this save: an opened design's own folder + tags; a new one (or a template used as a start) by placeStart */
  function pickDefaultCols(){ if(fp) placeReset(); }
  store('studio:teamSave',null);   // forget the old remembered setting
  $('teamOn').checked=false;
  let whereP=Promise.resolve();
  async function teamChanged(){ const sw=$('teamOn'); sw.dataset.touched='1';
    if(!sw.checked){ syncSaveOpts(); return; }
    const m=await checkTeam();
    if(m===null){ try{ const C=await cloud(); if(C.signedInHere&&C.signedInHere()){ syncSaveOpts(); return; } }catch(_){} }   // offline but signed in here: keep it on; the team save says if it fails
    if(!m){ sw.checked=false; syncSaveOpts();   // signed out: sign in first; cancel = back to My phone
      const ok=await ensureMember('Saved designs are shared with your team.'); teamMember=ok;
      if(ok){ sw.checked=true; } }
    syncSaveOpts(); }
  $('teamOn').addEventListener('change',()=>{ whereP=teamChanged(); });
  /* r3-save: the Save to control. Resolves to true when the team is chosen (signed in) */
  async function setWhere(w){ const sw=$('teamOn'); sw.checked=w==='team'; sw.dispatchEvent(new Event('change')); await whereP;
    if(sw.checked&&isPhone()) requestAnimationFrame(()=>{ try{ $('save').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }catch(_){} });   // 2.4.1: the collections and the Save button both in view
    return sw.checked; }
  $('saveWhere').addEventListener('click',e=>{ const b=e.target.closest('[data-where]'); if(!b||b.dataset.where===where()) return; haptic('tick'); setWhere(b.dataset.where); });
  $('saveWhere').addEventListener('keydown',e=>{ if(!/^Arrow/.test(e.key)) return; e.preventDefault(); const w=where()==='me'?'team':'me'; setWhere(w).then(()=>{ const b=$('saveWhere').querySelector('[data-where="'+where()+'"]'); if(b) b.focus(); }); });
  function nudgeCols(){ const c=$('teamCols'); if(!c) return; c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); setTimeout(()=>c.classList.remove('nudge'),1200);
    haptic('warn'); try{ c.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }catch(_){} }
  $('teamName').addEventListener('input',e=>{ e.target.dataset.touched='1'; });
  $('teamName').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); e.target.blur(); } });
  $('teamKeep').addEventListener('change',e=>{ e.target.dataset.touched='1'; });
  $('teamAsNew').addEventListener('change',e=>{ altMode=e.target.checked?'new':'upd'; syncSaveOpts(); });
  $('saveAlt').addEventListener('click',async()=>{ altMode=wantsNew()?'upd':'new'; pickDefaultCols(); if(!(await setWhere('team'))){ syncSaveOpts(); return; } syncSaveOpts(); doSave(); });   // r3-save: "Update the template" keeps the template's own folder + tags
  $('teamMore').addEventListener('click',()=>{ const open=$('teamMoreBox').hidden; $('teamMoreBox').hidden=!open; $('teamMore').setAttribute('aria-expanded',String(open)); $('teamMore').textContent=open?'Fewer options':'More options'; });
  function teamOpts(){ const p=place(); return {name:$('teamName').value,keep:$('teamKeep').checked,asNew:!!design&&wantsNew(),folder:p.folder(),tags:p.tags(),series:p.series(!design||wantsNew())}; }
  function teamLine(t,ok){ const el=$('teamStatus'); el.hidden=!t; el.classList.toggle('ok',ok===true); el.classList.toggle('wait',ok==='wait'); el.innerHTML=t?(ok==='wait'?ICON.clock:ok?ICON.check:'<span class="spin" aria-hidden="true"></span>')+'<span>'+esc(t)+'</span>':''; capDoneSync(); }   // captions (mega)
  /* a team save that failed: our own messages as they are; a dropped connection in words, never the browser's "Failed to fetch".
     3.47.0: every other reason in plain words too (saveText), never the technical text (that is in the save log) */
  const teamErr=err=>{ const t=saveText(err); return /^No connection/.test(t)&&!(err&&err.queued)?'Not saved to the team: no connection. Check it and try again.':t; };
  /* 3.47.0: after a team save that did not work, one Try again under the message (the same as tapping the main button again) */
  function teamRetry(on){ let b=document.getElementById('teamRetry'); if(!on){ if(b) b.hidden=true; return; }
    if(!b){ b=document.createElement('button'); b.type='button'; b.className='btn ghost team-retry'; b.id='teamRetry'; b.textContent='Try again'; $('status').after(b);
      b.addEventListener('click',()=>{ b.hidden=true; haptic('tick'); const m=$('save'); if(m&&!m.hidden) m.click(); else runTeamSave(true); }); }
    b.hidden=false; }
  /* true when it saved; on a failure the switch stays on, so the next tap of the button tries the team again (1.41.0) */
  async function runTeamSave(afterPicture){
    if(needCol()){ nudgeCols(); return false; }
    teamLine('Saving to the team…'); status(''); teamRetry(false);   // an earlier failure's message goes
    try{ const r=await teamSave({...teamOpts(),onProgress:x=>teamLine(saveWord(x))}); if(fp) fp.remember();
      teamLine('Saved to the team as “'+r.name+'” in “'+r.folder+'”',true); if(!afterPicture) celebrate(); rvSaved(); return true; }
    catch(err){ if(err&&err.queued){ teamLine(err.message,'wait'); return true; }   // 2.62.0: kept on the phone, sent by itself later
      teamLine(''); status(teamErr(err)); if(err&&err.partial) syncSaveOpts(); else if(!/^Not saved\.$/.test(String(err&&err.message))) teamRetry(true); return false; }
  }

  /* captions (mega 4.3, preview flag "team"): a collapsed Caption row in the team part of the Save sheet (caption + hashtags, phrase chips,
     Copy), "Copy caption" after Save. A team save stores them with C.setCaption; until then they stay on this phone with the draft.
     Assets: assets/captions.js + captions.css (lazy). Flag off: none of this exists. */
  var capSt={caption:'',tags:[],dirty:false}, capEd=null, capCopyBtn=null;
  const CAP_KEY='studio:cap:'+B.id+':'+cfg.id;
  const capHas=()=>!!String(capSt.caption||'').trim()||capSt.tags.length>0;
  const capLib=()=>lazy('captions',{css:1});
  function capSum(){ const el=document.getElementById('capSum'); if(!el) return; const f=String(capSt.caption||'').split(/\r?\n/).find(l=>l.trim()); el.textContent=f?f.trim():capSt.tags.length?capSt.tags.join(' '):'Add a caption and hashtags'; el.dir='auto'; }
  function capDoneSync(){ if(!capCopyBtn) return; const tl=$('teamStatus'); capCopyBtn.hidden=!(capHas()&&(!$('doneBox').hidden||(!tl.hidden&&tl.classList.contains('ok')))); }
  function capLoad(d){ capSt={caption:d.caption||'',tags:Array.isArray(d.hashtags)?d.hashtags.slice():[],dirty:false}; if(capEd) capEd.set(capSt.caption,capSt.tags); capSum(); capDoneSync(); }
  async function capSave(C,id,asNew){ if(!(capSt.dirty||(asNew&&capHas()))) return;
    try{ await C.setCaption(id,capSt.caption.trim()?capSt.caption:null,capSt.tags.length?capSt.tags:null); capSt.dirty=false; try{ localStorage.removeItem(CAP_KEY); }catch(_){} }
    catch(err){ status('Saved, but the caption did not save: '+(err&&err.message||err)); } }
  {   /* captions: always on (bsr-settings) */
    try{ const dr=JSON.parse(localStorage.getItem(CAP_KEY)||'null'); if(dr&&(dr.caption||(dr.tags||[]).length)) capSt={caption:dr.caption||'',tags:dr.tags||[],dirty:true}; }catch(_){}
    capLib().catch(()=>{});   // the stylesheet is needed for the row; the script is small
    const wrap=document.createElement('div'); wrap.className='tb-field cap-wrap';
    wrap.innerHTML=`<button type="button" class="cap-open" id="capOpen" aria-expanded="false" aria-controls="capBox"><span>Caption</span><small id="capSum"></small>${ICON.next}</button><div class="cap-box" id="capBox" hidden></div>`;
    $('teamMore').before(wrap); capSum();
    capCopyBtn=document.createElement('button'); capCopyBtn.type='button'; capCopyBtn.className='link cap-done'; capCopyBtn.id='capCopy'; capCopyBtn.textContent='Copy caption'; capCopyBtn.hidden=true;
    $('doneBox').after(capCopyBtn);
    capCopyBtn.addEventListener('click',async()=>{ const L=await capLib(); L.copy(capSt.caption,capSt.tags,toast); });
    $('capOpen').addEventListener('click',async()=>{ const box=$('capBox'), open=box.hidden; box.hidden=!open; $('capOpen').setAttribute('aria-expanded',String(open)); if(!open||capEd) return;
      const L=await capLib();
      capEd=L.editor(box,{brand:B,root:ROOT,caption:capSt.caption,tags:capSt.tags,toast,poolLoad:()=>cloud().then(C=>L.pool(C,B.id)),
        onChange:(c,t)=>{ capSt={caption:c,tags:t,dirty:true}; capSum(); capDoneSync(); try{ localStorage.setItem(CAP_KEY,JSON.stringify({caption:c,tags:t})); }catch(_){} }}); });
  }
  /* /captions (mega) */
  /* review (mega): after a team save the Save sheet offers "Send for review" (only with the "team" preview on) */
  function rvSaved(){ const b=$('rvSend'); if(!b||!design) return; b.hidden=false; b.disabled=false; b.textContent='Send for review'; }
  if($('rvSend')) $('rvSend').addEventListener('click',async()=>{ const b=$('rvSend'); if(!design) return; b.disabled=true;
    try{ const R=await lazy('review',{css:1});
      await R.send({brand:B.id,cloud,ask:whoLib},design.id); b.textContent='Sent for review'; }
    catch(err){ b.disabled=false; status(teamErr(err)); } });
  /* r3-save: "Only save to the team" and "Also save to the team…" choose Team first; a collection is still required */
  $('teamOnly').addEventListener('click',async()=>{ if(!(await setWhere('team'))) return; if(needCol()){ nudgeCols(); return; } runTeamSave(); });
  /* 2.4.0: Add to calendar from the Save sheet: the saved team design is linked (its shape picks Post / Story); a phone-only save plans a post without a design */
  $('savePlan').addEventListener('click',async()=>{ const b=$('savePlan'); b.disabled=true; haptic('tick');
    try{ let thumb=null; try{ thumb=$('resultImg').src||null; }catch(_){}
      const fmt=cfg.id==='highlight'?'post':fmtFromSize(W,H);
      const item=await planDesign(design?{id:design.id,name:design.name,tool:cfg.id,format:fmt,thumb,caption:design.caption||'',hashtags:design.hashtags||[],toast}:{title:defaultName(),format:fmt,toast});
      if(item){ b.querySelector('span').textContent='On the calendar ✓'; } }
    finally{ b.disabled=false; } });
  $('alsoTeam').addEventListener('click',async()=>{ imgDone=false; if(!(await setWhere('team'))){ imgDone=true; syncSaveOpts(); return; } imgDone=true; syncSaveOpts(); if(needCol()) nudgeCols(); });

  /* ---- a saved design you're editing: changes are tracked so leaving can ask Update / Discard ---- */
  let baseJson=null;
  const recJson=()=>{ const r=recipe(); delete r.page; return JSON.stringify(r); }, curJson=()=>recJson()+'|'+S.photos.map(p=>p.path||p.key||'').join(',');
  function markSaved(){ baseJson=curJson(); guardSync(); }
  /* 2.5.0 (owner): the phone's Back on a changed saved design opens the Update / Discard prompt, not the browser's "Leave site?" */
  let leaveGuard=false;
  /* 2.5.2 (owner: "make it work across everything, e.g. a photo story"): a NEW story with edits not saved as a picture asks too
     (Save / Leave, kept in Continue editing / Discard). A saved design asks Update / Discard as before. */
  const draftUnsaved=()=>!design&&!RENDER_FRAME&&!!draftId&&dirty&&!imgDone;
  const vidBusy=()=>!!(window.StudioVideoJobs&&StudioVideoJobs.busy());   /* video: one is being made */
  const needAsk=()=>!RENDER_FRAME&&(designDirty()||draftUnsaved()||vidBusy());
  function guardSync(){ const d=needAsk(); if(d===leaveGuard) return; leaveGuard=d;
    if(d) NAV.push('tool-leave',()=>{ leaveGuard=false; if(!needAsk()) return; const dl=leavePrompt(ROOT+'index.html'); if(dl) dl.addEventListener('close',()=>setTimeout(guardSync,400)); });
    else NAV.drop('tool-leave'); }
  const designDirty=()=>!!design&&baseJson!==null&&curJson()!==baseJson;
  function leavePrompt(href){
    if(vidBusy()){ StudioVideoJobs.ask().then(ok=>{ if(!ok){ guardSync(); return; } if(designDirty()||draftUnsaved()) leavePrompt(href); else { leaving=true; leaveTo(href); } }); return null; }
    if(!design) return leaveDraftPrompt(href);
    const d=dialog(`<div class="dlg-body"><h3 dir="auto">Save your changes to “${esc(design.name)}”?</h3><p class="small">You changed this saved design. Update it for the team, or leave it as it was. Your changes can stay on this ${devWord()} too.</p>
      <div class="status" id="lvSt" role="status"></div>
      <div class="dlg-actions col"><button type="button" class="btn" id="lvUpd">Update “${esc(design.name)}”</button><button type="button" class="btn ghost" id="lvDis">Discard changes</button><button type="button" class="link" id="lvLeave">Leave, keep my changes here</button><button type="button" class="link" id="lvKeep">Keep editing</button></div></div>`);
    d.querySelector('#lvKeep').onclick=()=>d.close();
    d.querySelector('#lvLeave').onclick=()=>{ draftNow(); leaving=true; leaveTo(href); };   /* r6-resume: the edits stay in Continue editing and come back when this design is opened */
    d.querySelector('#lvDis').onclick=()=>{ draftDropped=true; clearDraft(); baseJson=curJson(); leaving=true; leaveTo(href); };
    d.querySelector('#lvUpd').onclick=async()=>{ d.querySelectorAll('button').forEach(b=>b.disabled=true); d.querySelector('#lvSt').textContent='Updating…';
      try{ await teamSave({name:design.name,keepCols:true}); leaving=true; leaveTo(href); }
      catch(err){ if(err&&err.queued){ leaving=true; toast(err.message,4000); setTimeout(()=>leaveTo(href),900); return; }   // 3.47.0: kept on this phone, it goes by itself: leaving is safe
        d.querySelector('#lvSt').textContent=teamErr(err); d.querySelectorAll('button').forEach(b=>b.disabled=false); } };
    return d;
  }
  function leaveDraftPrompt(href){
    const d=dialog(`<div class="dlg-body"><h3>Leave this ${esc(cfg.pages?'design':'story')}?</h3><p class="small">It is not saved yet. If you leave, it stays in <b>Continue editing</b> on this ${devWord()}, so you can finish it later.</p>
      <div class="dlg-actions col"><button type="button" class="btn" id="lvSave">Save it now</button><button type="button" class="btn ghost" id="lvLeave">Leave, keep the draft</button><button type="button" class="link danger" id="lvDrop">Discard it</button><button type="button" class="link" id="lvKeep">Keep editing</button></div></div>`);
    d.querySelector('#lvKeep').onclick=()=>d.close();
    d.querySelector('#lvSave').onclick=()=>{ d.close(); setTimeout(()=>{ if(isPhone()){ resetSaveSheet(); openSheet('save'); focusSheet('save'); } else { const c=$('save'); if(c){ c.scrollIntoView({block:'center',behavior:'smooth'}); c.focus({preventScroll:true}); } } },260); };
    d.querySelector('#lvLeave').onclick=()=>{ draftNow(); leaving=true; leaveTo(href); };
    d.querySelector('#lvDrop').onclick=()=>{ draftDropped=true; clearDraft(); leaving=true; leaveTo(href); };
    return d;
  }
  let leaving=false;
  /* a link tapped while the team save is still running waits for it (a few seconds), then goes */
  let waitingLeave=false;
  document.addEventListener('click',e=>{ const a=e.target.closest&&e.target.closest('a[href]'); if(!a||!teamBusy||e.defaultPrevented||a.target==='_blank'||a.hasAttribute('download')) return;
    if(a.getAttribute('href').startsWith('#')) return;
    e.preventDefault(); e.stopImmediatePropagation(); if(waitingLeave) return; waitingLeave=true;
    toast('Still saving to the team… one moment'); const href=a.href;
    teamQ.then(()=>{ waitingLeave=false; if(designDirty()){ leavePrompt(href); return; } leaving=true; leaveTo(href); }); },true);
  document.querySelectorAll('nav.top a').forEach(a=>a.addEventListener('click',e=>{ if(needAsk()){ e.preventDefault(); leavePrompt(a.href); } }));
  addEventListener('beforeunload',e=>{ if(teamBusy||(!leaving&&designDirty())){ e.preventDefault(); e.returnValue=''; } });
  /* r6-resume: this saved design (or template) has a draft on this device: its edits are put back at once, with one slim offer to go back to the saved version */
  async function resumeDesign(d){
    const x=listDrafts(B.id,cfg.id).find(y=>y.d.link&&y.d.link.id===d.id); if(!x) return;
    try{ await loadDraft(x); }catch(_){ return; }
    const newer=!!(d.updated_at&&x.d.link.at&&String(d.updated_at)!==String(x.d.link.at));
    $('resumeTxt').textContent=newer?'Your unsaved changes are back (the saved version was updated since)':'Your unsaved changes are back'; $('resumeBar').hidden=false; designChanged(); }
  async function openDesign(id,ready){
    status('Opening the saved design…');
    if(!(await ensureMember('This design is saved with the team. Sign in to open it.'))){ status(''); return false; }
    const C=await cloud(); const d=await C.getDesign(id); const r=await campaignRecipe(d);   // campaigns (mega w2)
    if(d.tool!==cfg.id){ location.replace(toolPage(d.tool)+'?design='+id+(ready?'&go=1':'')); return false; }
    const slots=[];
    if(d.kind!=='template') await Promise.all((r.photoPaths||[]).map(async(p,i)=>{ if(!p) return; try{ const ph=await photoFromBlob(await C.download(p)); ph.path=p; ph.changed=false; slots[i]=ph; }catch(_){ } }));
    if(d.kind!=='template') await vidSlots(r,slots);/* video */ await fontsOf(r); applyRecipe(r,slots);
    design={id:d.id,name:d.name,kind:d.kind,collections:d.collectionNames,series_id:d.series_id||null,play:(d.recipe||{}).video||null,...designPlace(B,d)}; serLoad(); designAt=d.updated_at||null; designSig=d.sig||null; if(!isTpl()) $('teamOn').checked=true; pickDefaultCols(); showDesignBar();   /* r3-save: an opened design starts on Phone + Team */ status(''); markSaved(); capLoad(d);   // captions (mega)
    if(!ready&&!RENDER_FRAME&&new URLSearchParams(location.search).get('saved')!=='1') await resumeDesign(d); vidSay();   // r6-resume: unsaved edits from this device come back
    if(d.kind!=='template'&&!RENDER_FRAME) healCover(C,d,thumbBlob);   // a blank cover is redrawn quietly (saved-versions, mega)
    if(ready&&d.kind!=='template'){
      const dl=dialog(`<div class="dlg-body"><h3>${esc(d.name)}</h3><p class="small">Ready to save, exactly as it was.</p>
        <div class="dlg-actions"><button type="button" class="mini" id="rdEdit">Edit first</button><button type="button" class="btn" id="rdSave">Save story</button></div></div>`);
      dl.querySelector('#rdEdit').onclick=()=>dl.close();
      dl.querySelector('#rdSave').onclick=()=>{ dl.close(); C.touchUsed(id); if(isPhone()){ resetSaveSheet(); openSheet('save'); focusSheet('save'); } else save(true); };   // 2.4.1: choose where it goes first
    }
    return true;
  }

  /* ---- selecting and editing layers ---- */
  const extra=id=>S.extras.find(x=>x.id===id);
  const textExtra=id=>{ const x=extra(id); return x&&!x.type?x:null; };   // "Add text" layers (they keep their own size)
  function layerText(id){ const x=extra(id); if(x) return x.type==='asset'||(x.type==='comp'&&x.text==null)?null:x.text; const f=fields.find(f=>f.id===id); if(!f) return null; const t=value(id); return typeof t==='string'?t:null; }
  let inspPart=null;   // phone: which one control of the layer bar is open (none = slim bar only)
  function select(id){
    if(id!==S.sel) inspPart=null;
    S.sel=id; syncInspector(); render();
    if(id) openSheet('insp',{quiet:true}); else if(openName==='insp') closeSheet('insp'); else if(!isPhone()) closeSheet('insp');
  }
  function syncInspector(){
    const id=S.sel, b=reg.find(x=>x.id===id); if(!id) return;
    const l=S.layers[id]||{k:1,color:null,hidden:false}; const t=layerText(id), x=extra(id);
    $('inspName').textContent=x?(x.type==='asset'?((assetDef(x.ref)||{}).label||'Asset'):x.type==='comp'?(COMP(x.comp)||{}).label||'Element':'Your text'):(b&&b.label)||'Layer';
    const ti=$('inspText'); if(t!==null&&document.activeElement!==ti) ti.value=t;
    const isAsset=!!(x&&x.type==='asset'), ad=isAsset&&assetDef(x.ref);
    $('inspSize').min=x&&x.type?'0.2':'0.4'; $('inspSize').max=x&&x.type?'4':'2.5';
    $('inspSize').value=x&&!x.type?x.size/60:l.k;
    $('inspHide').textContent=l.hidden?'Show':'Hide'; $('inspDelete').hidden=!x; $('inspDup').hidden=!x; $('inspOrder').hidden=!x;
    if(x){ const i=S.extras.indexOf(x); $('inspBack').disabled=i<=0; $('inspFwd').disabled=i>=S.extras.length-1; }
    const C=B.colors, kind=b&&b.kind, isShape=isAsset&&ad&&!ad.file, plain=isShape&&!!(ad.line||ad.sticker), comp=x&&x.type==='comp'?COMP(x.comp):null;
    /* colour: the brand palette (+ Custom) for everything that can take a colour; photos and cut-outs keep theirs */
    const canColor=!(isAsset&&ad&&ad.file&&!ad.tint&&!monoTeam(x,ad,l));
    const cur=x&&!x.type?x.color:isShape?(l.color||x.color):l.color;
    const palOpen=!!$('inspColors').querySelector('.pal-fold.open')&&$('inspColors').dataset.for===id;   /* 2.75.0: folded like the sheets; stays open while the same layer is edited */
    $('inspColors').dataset.for=id;
    $('inspColors').innerHTML=canColor?`<span class="lbl">${isShape&&!ad.sticker?'Fill':kind==='pill'&&!comp?'Button colour':'Colour'}</span>`+palettePicker('col',cur,{auto:x&&!x.type?null:isShape?(ad.emoji?'Original':null):(isAsset?'Original':'Auto'),none:isShape&&!plain,fold:true}):'';
    if(palOpen){ const pp=$('inspColors').querySelector('.pal-fold'); if(pp){ pp.classList.add('open'); const m=pp.querySelector('[data-palmore]'); if(m) m.setAttribute('aria-expanded','true'); } }
    const stk=isAsset&&!!ad&&!!ad.file;   // 3.26.0: a cut-out or a picture logo takes an outline and a soft shadow (the sticker look)
    $('inspShape').hidden=!(isShape&&!plain)&&!stk; $('inspAShRow').hidden=!stk&&!(isShape&&!plain);   /* 3.39.0: shapes take the soft shadow too */
    if((isShape&&!plain)||stk){ if(!$('inspStroke').firstChild||$('inspStroke').dataset.for!==id){ $('inspStroke').innerHTML=palettePicker('stroke',x.stroke||'none',{none:true,fold:true}); $('inspStroke').dataset.for=id; } else syncPalette($('inspStroke').firstChild,x.stroke||'none');
      if(document.activeElement!==$('inspSW')) $('inspSW').value=x.sw||0; $('inspRRow').hidden=stk||ad.radius==null; if(!stk&&document.activeElement!==$('inspR')) $('inspR').value=x.r!=null?x.r:ad.radius||0;
      $('inspAShadow').checked=!!l.shadow; }
    if(document.activeElement!==$('inspOp')) $('inspOp').value=l.op!=null?l.op:1;
    $('inspWH').hidden=!(isShape&&ad.free); if(isShape&&ad.free){ $('inspW').value=x.w; $('inspH').value=x.h||Math.round(x.w*ad.h/ad.w); }
    const textish=kind==='text'||kind==='pill';
    $('inspFontRow').hidden=!textish;
    if(textish){
      const opt=f=>`<option value="${esc(f.family)}" style="font-family:'${esc(f.family)}'">${esc(f.label||f.family)}</option>`;
      const html=`<option value="">Brand font (default)</option><optgroup label="${esc(B.name)} fonts">${brandFonts().map(opt).join('')}</optgroup><optgroup label="More fonts">${MORE_FONTS.map(opt).join('')}</optgroup>`;
      if($('inspFont').dataset.built!=='1'){ $('inspFont').innerHTML=html; $('inspFont').dataset.built='1'; }
      $('inspFont').value=l.font||'';
    }
    /* line options (align, line height, spacing, shadow, background pill): plain text layers only */
    const typ=kind==='text'&&b&&b.typ; $('inspType').hidden=!typ;
    if(typ){ const al=l.align||''; document.querySelectorAll('#inspAlign [data-align]').forEach(bt=>bt.setAttribute('aria-pressed',String(bt.dataset.align===al)));
      if(document.activeElement!==$('inspLH')) $('inspLH').value=l.lh||1.2; if(document.activeElement!==$('inspLS')) $('inspLS').value=l.ls||0;
      $('inspShadow').checked=l.shadow!=null?!!l.shadow:!!b.shadow; const pill=!!(l.bg&&l.bg!=='none'); $('inspPill').checked=pill;
      if($('inspPillPal').dataset.for!==id||!$('inspPillPal').firstChild){ $('inspPillPal').innerHTML=palettePicker('pill',l.bg||C.ink,{fold:true}); $('inspPillPal').dataset.for=id; } else syncPalette($('inspPillPal').firstChild,l.bg||C.ink);
      $('inspPillPal').hidden=!pill; }
    $('inspPasteStyle').hidden=!copiedStyle(); $('inspPasteAll').hidden=!copiedStyle()||allText().length<2;
    $('inspTStyles').hidden=!textish; $('inspSaveStyle').hidden=!textish; if(textish) paintStyles(id);   // Save this style sits beside Copy style (1.35.0: one row less)
    $('inspTextHint').hidden=!(t!==null&&!oneLine(id));
    const has={text:t!==null,size:true,move:true,color:true,font:textish,more:true};
    const fb=$('inspFlip'); fb.hidden=!canFlip(b); fb.setAttribute('aria-pressed',String(!!l.flip&&canFlip(b)));
    const rot=l.rot||0; if(document.activeElement!==$('inspRot')) $('inspRot').value=rot; $('inspRotOut').textContent=Math.round(rot)+'°';
    if(inspPart&&!has[inspPart]) inspPart=null;
    document.querySelectorAll('#sh-insp .itab').forEach(tb=>{ tb.hidden=!has[tb.dataset.part]; tb.setAttribute('aria-pressed',String(tb.dataset.part===inspPart)); });
    document.querySelectorAll('#sh-insp .insp-part').forEach(pt=>{ pt.classList.toggle('on',pt.dataset.part===inspPart); pt.hidden=!has[pt.dataset.part]; });
    autoGrow();
  }
  $('inspClose').addEventListener('click',()=>select(null));
  document.querySelector('#sh-insp .insp-tabs').addEventListener('click',e=>{ const tb=e.target.closest('.itab'); if(!tb) return; inspPart=inspPart===tb.dataset.part?null:tb.dataset.part; syncInspector();
    if(inspPart==='text') setTimeout(()=>{ $('inspText').focus(); },30); });
  $('inspRot').addEventListener('input',e=>{ if(S.sel) setRot(S.sel,snapRot(+e.target.value)); });
  $('inspFlip').addEventListener('click',()=>{ const id=S.sel, b=reg.find(r=>r.id===id&&!r.hidden&&!r.empty); if(!id||!canFlip(b)) return; const l=LL(id); if(l.flip) delete l.flip; else l.flip=true; haptic('tick'); syncInspector(); render(); });
  document.querySelector('#sh-insp .rot-btns').addEventListener('click',e=>{ const b=e.target.closest('[data-rot]'); if(!b||!S.sel) return; const d=+b.dataset.rot, cur=(S.layers[S.sel]||{}).rot||0; setRot(S.sel,d?Math.round((cur+d)/15)*15:0); });
  /* the text box grows with its lines; Enter makes a new line (one-line layers: Enter = done) */
  function autoGrow(){ const t=$('inspText'); t.style.height='auto'; t.style.height=Math.min(160,t.scrollHeight+2)+'px'; }
  $('inspText').addEventListener('keydown',e=>{ if(e.key!=='Enter') return; if(oneLine(S.sel)||e.ctrlKey||e.metaKey){ e.preventDefault(); e.target.blur(); } });
  const LL=id=>S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false});
  /* 3.27.0: a team picture in one colour (or one already given a colour) shows the Colour row; full-colour pictures keep theirs */
  function monoTeam(x,ad,l){ if(!ad||!ad.team) return false; if(l&&l.color) return true; const got=ASSET_IMG.get(x.ref); return !!(got&&got.img&&monoOf(got.img)); }
  const setL=(k,v)=>{ const id=S.sel; if(!id) return; const l=LL(id); if(v==null) delete l[k]; else l[k]=v; syncInspector(); render(); };
  $('inspAlign').addEventListener('click',e=>{ const b=e.target.closest('[data-align]'); if(b) setL('align',(S.layers[S.sel]||{}).align===b.dataset.align?null:b.dataset.align); });
  $('inspLH').addEventListener('input',e=>setL('lh',+e.target.value===1.2?null:+e.target.value));
  $('inspLS').addEventListener('input',e=>setL('ls',+e.target.value||null));
  $('inspShadow').addEventListener('change',e=>setL('shadow',e.target.checked));
  $('inspPill').addEventListener('change',e=>setL('bg',e.target.checked?B.colors.ink:null));
  $('inspOp').addEventListener('input',e=>setL('op',+e.target.value>=1?null:+e.target.value));
  $('inspSW').addEventListener('input',e=>{ const x=extra(S.sel); if(!x) return; x.sw=+e.target.value; if(x.sw&&!x.stroke) x.stroke=stkFile(x)?B.colors.paper||'#ffffff':B.colors.ink; syncInspector(); render(); });
  $('inspAShadow').addEventListener('change',e=>setL('shadow',e.target.checked||null));
  /* a cut-out's first outline: white (the brand's paper) and about 2% of its size, like a sticker */
  const stkFile=x=>{ const a=x&&x.type==='asset'&&assetDef(x.ref); return !!(a&&a.file); };
  const stkWidth=x=>{ const got=ASSET_IMG.get(x.ref), im=got&&got.img, hh=im?x.w*im.height/im.width:x.w; return Math.max(6,Math.min(STK_PAD,Math.round(Math.max(x.w,hh)*.02))); };
  $('inspR').addEventListener('input',e=>{ const x=extra(S.sel); if(x){ x.r=+e.target.value; render(); } });
  $('inspW').addEventListener('input',e=>{ const x=extra(S.sel), a=x&&assetDef(x.ref); if(!a) return; if(!x.h) x.h=Math.round(x.w*a.h/a.w); x.w=+e.target.value; render(); });
  $('inspH').addEventListener('input',e=>{ const x=extra(S.sel); if(x){ x.h=+e.target.value; render(); } });
  /* every colour in the layer bar comes from the same palette picker */
  wirePalettes($('sh-insp'),(key,v)=>{ const id=S.sel; if(!id) return; const x=extra(id);
    if(key==='col'){ const tx=textExtra(id); if(tx){ tx.color=v||B.colors.paper; tx.shadow=!(v&&!isLight(v)); } else LL(id).color=v||null; }
    else if(key==='stroke'&&x){ x.stroke=v==='none'?null:v; if(x.stroke&&!x.sw) x.sw=stkFile(x)?stkWidth(x):6; }
    else if(key==='pill') LL(id).bg=v||B.colors.ink;
    syncInspector(); render(); });
  $('inspFont').addEventListener('change',async e=>{ const id=S.sel; if(!id) return; const fam=e.target.value||null; const l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false});
    if(fam){ status('Loading font…'); await ensureFont(fam); status(''); } l.font=fam; render(); });
  let snapOn=!!store('studio:snap');   // off unless you turn it on; remembered on this phone
  const syncSnap=()=>{ $('snapBtn').setAttribute('aria-pressed',String(snapOn)); $('snapBtn').title=snapOn?'Snap to guides: on':'Snap to guides: off'; };
  /* 2.49.0: Story frame. Instagram's top bar (progress, name) and reply bar laid over a story's preview, per device
     (studio:igframe). A page overlay only: never drawn into a saved picture. Same heights as the safe-zone guides (SAFE). */
  if($('frameBtn')&&frameF){ $('frameBtn').setAttribute('aria-pressed',String(!!S.values[frameF.id]));
    $('frameBtn').addEventListener('click',()=>{ const v=!S.values[frameF.id]; S.values[frameF.id]=v; syncUI(); remember(); render(); status((cfg.frameLabel||'Guide')+': '+(v?'on':'off')+'. Only in the preview, never saved.',2000); }); }
  else if($('frameBtn')){ let fr=store('studio:igframe')===1;
    const syncFrame=()=>{ $('frameBtn').setAttribute('aria-pressed',String(fr)); $('igFrame').hidden=!fr; };
    syncFrame(); $('frameBtn').addEventListener('click',()=>{ fr=!fr; store('studio:igframe',fr?1:null); syncFrame(); status(fr?'Story frame: on. The shaded parts sit under Instagram’s bars.':'Story frame: off',2200); }); }
  syncSnap(); $('snapBtn').addEventListener('click',()=>{ snapOn=!snapOn; store('studio:snap',snapOn?1:null); syncSnap(); status(snapOn?'Snap to guides: on':'Snap to guides: off',1500); });
  $('undo').addEventListener('click',undo); $('redo').addEventListener('click',redo);
  document.addEventListener('keydown',e=>{ if(!(e.ctrlKey||e.metaKey)||e.altKey) return; const t=e.target; if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT')) return;
    const k=e.key.toLowerCase(); if(k==='z'&&!e.shiftKey){ e.preventDefault(); undo(); } else if((k==='z'&&e.shiftKey)||k==='y'){ e.preventDefault(); redo(); } });
  /* Start fresh = a new story; the unfinished ones stay in Continue editing */
  /* 2.6.0 Same as last time (see the offer at the end of tool()) */
  const LAST_KEY='studio:last:'+B.id+':'+cfg.id;
  /* paged tools (2.7.0): only the fields shared by every page come along (each cover or slide keeps its own words), and the first
     photo's look stands for all of them; page 1's layout goes onto every page when it is used */
  const lastVals=v=>{ const o={}; fields.forEach(f=>{ if(f.type!=='dates'&&f.type!=='note'&&(!PG||f.global)&&v&&f.id in v) o[f.id]=clone(v[f.id]); }); return o; };
  const fxOf=p=>p&&hasFx(p.fx)?{look:p.fx.look||'',light:+p.fx.light||0}:null;
  function nowLayout(){ const p0=S.P[0]; return {style:S.style,values:lastVals(p0.values),layers:clone(p0.layers||{}),extras:clone(p0.extras||[]),fx:PG?[fxOf(S.photos[0])]:S.photos.map(fxOf)}; }
  const LDEF={dx:0,dy:0,k:1,color:null,hidden:false,rot:0,flip:false};
  const realLayers=ls=>{ const o={}; Object.keys(ls||{}).sort().forEach(id=>{ const l={}; Object.keys(ls[id]||{}).sort().forEach(k=>{ const v=ls[id][k]; if(v!==undefined&&!(k in LDEF&&(LDEF[k]===v||(v==null&&LDEF[k]==null)))) l[k]=v; }); if(Object.keys(l).length) o[id]=l; }); return o; };   // a layer nobody touched is not a layout
  const layoutSig=L=>JSON.stringify([L.style,L.values,realLayers(L.layers),L.extras,(L.fx||[]).map(x=>x||0)]);
  function keepLast(){ if(RENDER||!hist.ready) return; const L=nowLayout(), plain=!Object.keys(realLayers(L.layers)).length&&!L.extras.length&&!L.fx.some(Boolean);
    store(LAST_KEY,plain?null:{v:1,at:Date.now(),name:design&&design.name||'',...L}); }   // nothing moved or added: the remembered words and look are enough
  function lastLayout(){ const L=store(LAST_KEY); return L&&L.v===1&&L.layers?L:null; }
  async function useLast(){ const L=lastLayout(); $('lastBar').hidden=true; if(!L) return;
    const cur=recipe(), r={...cur,style:L.style||cur.style,values:{...cur.values,...lastVals(L.values)},layers:clone(L.layers),extras:clone(L.extras||[]),
      photos:cur.photos.map((p,i)=>{ const fx=L.fx&&L.fx[PG?0:i]; const o={...p}; delete o.fx; return fx?{...o,fx}:o; })};
    if(PG) r.pages=(cur.pages||[]).map((pp,i)=>{ const g={...pp,values:{...pp.values,...lastVals(L.values)},layers:clone(L.layers),extras:clone(L.extras||[])};
      if(i) g.extras.forEach(x=>{ const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const nid=(x.type==='asset'?'asset':x.type==='comp'?'comp':'extra')+n; if(g.layers[x.id]){ g.layers[nid]=g.layers[x.id]; delete g.layers[x.id]; } x.id=nid; });   // added pieces get their own ids per page, as Duplicate does
      return g; });
    applyRecipe(r); await fontsOf(r); syncUI(); syncInspector(); paintPager(); remember(); render(); status('Your last layout is in. Undo to go back.',3500); }
  $('lastGo').addEventListener('click',()=>{ useLast(); });
  $('lastNo').addEventListener('click',()=>{ $('lastBar').hidden=true; });
  $('resumeX').addEventListener('click',()=>{ $('resumeBar').hidden=true; });
  $('resumeSaved').addEventListener('click',()=>{ if(!design) return; draftNow(); leaving=true; location.replace(location.pathname+'?design='+encodeURIComponent(design.id)+'&saved=1'); });   // r6-resume: the draft stays in Continue editing until the person removes it
  $('draftFresh').addEventListener('click',()=>{ $('draftBar').hidden=true; status('Your other story is kept on Home.',3000); });
  /* Continue opens the story the banner counted, not a newer blank one (1.48.0) */
  $('draftGo').addEventListener('click',async()=>{ $('draftBar').hidden=true; $('lastBar').hidden=true; const x=listDrafts(B.id,cfg.id).find(realDraft); if(x){ try{ await loadDraft(x); }catch(_){ status('That unfinished story could not be opened.',3500); return; } syncUI(); syncInspector(); paintPager(); draw(vctx,true); startHistory(); } });
  $('inspText').addEventListener('input',e=>{ const id=S.sel, x=extra(id); if(x) x.text=e.target.value; else setValue(id,e.target.value); autoGrow(); render(); });
  $('inspSize').addEventListener('input',e=>{ const id=S.sel, x=textExtra(id); if(x) x.size=Math.round(+e.target.value*60); else { (S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1})).k=+e.target.value; } render(); });
  $('inspCenter').addEventListener('click',()=>{ const id=S.sel, b=reg.find(r=>r.id===id); if(!b||b.hidden) return; const l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1}); l.dx+=W/2-(b.x+b.w/2); render(); });
  $('inspMiddle').addEventListener('click',()=>{ const id=S.sel, b=reg.find(r=>r.id===id); if(!b||b.hidden) return; LL(id).dy+=H/2-(b.y+b.h/2); render(); });
  /* nudge: one tap = a small step; hold to keep moving (faster after a moment) */
  { let rep=0, n=0; const step=(dx,dy)=>{ const id=S.sel; if(!id) return; const l=LL(id), k=n>12?24:8; l.dx+=dx*k; l.dy+=dy*k; n++; render(); };
    const stop=()=>{ clearTimeout(rep); rep=0; n=0; };
    const nb=e=>e.target.closest('[data-nudge]'), dir=b=>b.dataset.nudge.split(',').map(Number);
    const box=$('sh-insp');
    box.addEventListener('pointerdown',e=>{ const b=nb(e); if(!b) return; e.preventDefault(); stop(); const [dx,dy]=dir(b); step(dx,dy); haptic('tick'); const go=()=>{ step(dx,dy); rep=setTimeout(go,70); }; rep=setTimeout(go,380); });
    ['pointerup','pointercancel','pointerleave'].forEach(t=>box.addEventListener(t,e=>{ if(rep&&(t!=='pointerleave'||nb(e))) stop(); }));
    box.addEventListener('click',e=>{ const b=nb(e); if(b&&e.detail===0){ const [dx,dy]=dir(b); step(dx,dy); n=0; } });   // keyboard
    box.addEventListener('contextmenu',e=>{ if(nb(e)) e.preventDefault(); }); }
  /* ---- copy style / paste style: the look of one layer (colour, font, line options, shadow, pill, opacity, outline) onto another.
     Kept on this device, so a look copied in one story can be pasted in the next one. Size, place and rotation stay as they are. ---- */
  const STYLE_KEY='studio:style';
  const copiedStyle=()=>{ const st=store(STYLE_KEY); return st&&typeof st==='object'?st:null; };
  function styleOf(id){
    const l=S.layers[id]||{}, x=extra(id), tx=textExtra(id), ad=x&&x.type==='asset'&&assetDef(x.ref), st={};
    const color=tx?tx.color:ad&&!ad.file?(l.color||x.color):l.color; if(color) st.color=color;
    ['font','align','lh','ls','bg','op'].forEach(k=>{ if(l[k]!=null) st[k]=l[k]; });
    const b=reg.find(r=>r.id===id), sh=l.shadow!=null?l.shadow:tx?tx.shadow:b&&b.typ?b.shadow:null; if(sh!=null) st.shadow=!!sh;
    if(ad&&!ad.file&&!ad.line&&!ad.sticker){ if(x.stroke){ st.stroke=x.stroke; st.sw=x.sw||6; } if(x.r!=null) st.r=x.r; }
    if(ad&&ad.file&&x.stroke&&x.sw>0){ st.stroke=x.stroke; st.sw=x.sw; }   // 3.26.0: a cut-out's outline
    return st;
  }
  async function pasteStyle(id,st){
    const b=reg.find(r=>r.id===id), l=LL(id), x=extra(id), tx=textExtra(id), ad=x&&x.type==='asset'&&assetDef(x.ref);
    const kind=b&&b.kind, textish=kind==='text'||kind==='pill', typ=kind==='text'&&b&&b.typ, shape=ad&&!ad.file, canColor=!(ad&&ad.file&&!ad.tint&&!monoTeam(x,ad,l));
    if(canColor){ if(tx){ if(st.color) tx.color=st.color; } else if(shape){ if(st.color) l.color=st.color; } else if(st.color) l.color=st.color; else l.color=null; }
    if(textish){ if(st.font){ status('Loading font…'); await ensureFont(st.font); status(''); } if(st.font) l.font=st.font; else delete l.font; }
    if(typ){ ['align','lh','ls','bg'].forEach(k=>{ if(st[k]!=null) l[k]=st[k]; else delete l[k]; }); if(st.shadow!=null){ l.shadow=st.shadow; if(tx) tx.shadow=st.shadow; } }
    if(st.op!=null) l.op=st.op; else delete l.op;
    if(shape&&!ad.line&&!ad.sticker){ x.stroke=st.stroke||null; x.sw=st.stroke?st.sw||6:0; if(st.r!=null&&ad.radius!=null) x.r=st.r; }
    if(ad&&ad.file){ x.stroke=st.stroke||null; if(st.stroke) x.sw=Math.min(STK_PAD,st.sw||6); if(st.shadow) l.shadow=true; else delete l.shadow; }   // 3.26.0: the sticker look
  }
  $('inspCopyStyle').addEventListener('click',()=>{ const id=S.sel; if(!id) return; store(STYLE_KEY,styleOf(id)); haptic('tick'); syncInspector(); status('Style copied. Tap another layer, then More → Paste style.',2600); });
  $('inspPasteStyle').addEventListener('click',async()=>{ const id=S.sel, st=copiedStyle(); if(!id||!st) return; await pasteStyle(id,st); haptic('tick'); syncInspector(); render(); status('Style pasted. Tap undo to bring the old one back.',2600); });
  /* Paste on all text: the copied look on every line of words at once (one undo step) */
  const allText=()=>reg.filter(r=>r.kind==='text'&&r.typ&&!r.empty&&!r.hidden).map(r=>r.id);
  async function pasteAll(st){ const ids=allText(); if(!ids.length) return 0; flush();
    if(st.font){ status('Loading font…'); await ensureFont(st.font); status(''); }
    for(const id of ids) await pasteStyle(id,st);
    haptic('tick'); syncInspector(); render(); return ids.length; }
  $('inspPasteAll').addEventListener('click',async()=>{ const st=copiedStyle(); if(!st) return; const n=await pasteAll(st); if(n) status(`Style pasted on ${n} texts. Tap undo to bring the old ones back.`,2600); });
  /* ---- text styles (1.19.0): a short list of named looks kept on this device. Save this style adds one (auto-named, renamable),
     tap one to put it on the chosen layer, its ⋯ menu renames it, puts it on all text or removes it. ---- */
  const TS_KEY='studio:textstyles', TS_MAX=8;
  const tStyles=()=>{ const v=store(TS_KEY); return Array.isArray(v)?v.filter(x=>x&&x.id&&x.st&&typeof x.st==='object').slice(0,TS_MAX):[]; };
  const setTStyles=v=>{ store(TS_KEY,v.length?v:null); };
  const styleKey=st=>JSON.stringify(Object.keys(st||{}).sort().map(k=>[k,st[k]]));
  function paintStyles(id){
    const list=tStyles(), cur=id?styleKey(styleOf(id)):'';
    $('tsWrap').hidden=!list.length; $('inspTStyles').hidden=!list.length;   // nothing saved yet: no empty block (Save this style is on the Copy style row)
    $('tsList').innerHTML=list.map(t=>{ const f=t.st.font&&fontInfo(t.st.font), on=styleKey(t.st)===cur;
      return `<span class="ts-chip${on?' on':''}"><button type="button" class="ts-use" data-ts="${esc(t.id)}" aria-pressed="${on}" dir="auto"><i class="ts-dot" style="background:${esc(t.st.color||'currentColor')}" aria-hidden="true"></i><span class="ts-name"${f?` style="font-family:'${esc(f.family)}'"`:''}>${esc(t.name)}</span></button><button type="button" class="ts-more" data-tsmore="${esc(t.id)}" aria-label="Options for ${esc(t.name)}">${ICON.more}</button></span>`; }).join('');
  }
  const nextName=list=>{ let n=1; const used=new Set(list.map(t=>t.name)); while(used.has('Style '+n)) n++; return 'Style '+n; };
  $('inspSaveStyle').addEventListener('click',()=>{ const id=S.sel; if(!id) return; const st=styleOf(id), list=tStyles(), k=styleKey(st);
    const dup=list.find(t=>styleKey(t.st)===k); if(dup){ status(`Already saved as “${dup.name}”.`,2200); return; }
    if(list.length>=TS_MAX){ status(`You have ${TS_MAX} styles. Remove one to save a new one.`,2600); return; }
    const t={id:'ts'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:nextName(list),st,at:Date.now()};
    setTStyles([...list,t]); haptic('tick'); paintStyles(id); status(`Saved as “${t.name}”. Tap ⋯ to rename it.`,2600); });
  $('tsList').addEventListener('click',async e=>{
    const m=e.target.closest('[data-tsmore]'); if(m){ styleMenu(m.dataset.tsmore); return; }
    const u=e.target.closest('[data-ts]'); if(!u) return; const id=S.sel, t=tStyles().find(x=>x.id===u.dataset.ts); if(!id||!t) return;
    flush(); await pasteStyle(id,t.st); haptic('tick'); syncInspector(); render(); status(`“${t.name}” is on. Tap undo to bring the old look back.`,2600); });
  function styleMenu(tid){ const t=tStyles().find(x=>x.id===tid); if(!t) return;
    const d=dialog(`<form method="dialog" class="dlg-body ts-dlg"><h3>Text style</h3><label class="lbl" for="tsName">Name</label><input type="text" id="tsName" dir="auto" maxlength="24" autocomplete="off">
      <div class="act-list">${allText().length?`<button type="button" class="act-row" data-tsact="all">${ICON.paint}<span>Use on all text</span></button>`:''}<button type="button" class="act-row danger" data-tsact="del">${ICON.trash}<span>Remove</span></button></div>
      <div class="dlg-actions"><button type="button" class="mini" id="tsX">Cancel</button><button type="submit" class="btn">Done</button></div></form>`,'ts-menu');
    const inp=d.querySelector('#tsName'); inp.value=t.name; d.tabIndex=-1; d.focus();
    d.querySelector('#tsX').onclick=()=>d.close();
    d.querySelector('form').onsubmit=e=>{ e.preventDefault(); const name=inp.value.trim().slice(0,24); if(name&&name!==t.name){ setTStyles(tStyles().map(x=>x.id===tid?{...x,name}:x)); } d.close(); paintStyles(S.sel); };
    d.querySelector('.act-list').addEventListener('click',async e=>{ const b=e.target.closest('[data-tsact]'); if(!b) return; d.close();
      if(b.dataset.tsact==='del'){ setTStyles(tStyles().filter(x=>x.id!==tid)); paintStyles(S.sel); status(`“${t.name}” removed.`,2000); }
      else { const n=await pasteAll(t.st); if(n) status(`“${t.name}” is on ${n} texts. Tap undo to bring the old ones back.`,2600); } }); }
  $('inspReset').addEventListener('click',()=>{ const id=S.sel, x=textExtra(id); if(x){ x.size=60; } S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false}; syncInspector(); render(); });
  $('inspHide').addEventListener('click',()=>{ const id=S.sel; const l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1}); l.hidden=!l.hidden; syncInspector(); render(); });
  $('inspDelete').addEventListener('click',()=>{ S.extras=S.extras.filter(x=>x.id!==S.sel); delete S.layers[S.sel]; select(null); });
  /* duplicate an added layer: same look, a little lower */
  $('inspDup').addEventListener('click',()=>{ const x=extra(S.sel); if(!x) return; const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const c=clone(x); c.id=(x.type==='asset'?'asset':x.type==='comp'?'comp':'extra')+n;
    const l=S.layers[x.id]; S.layers[c.id]=l?{...clone(l),dy:(l.dy||0)+60}:{dx:0,dy:60,k:1,color:null,hidden:false}; S.extras.splice(S.extras.indexOf(x)+1,0,c); select(c.id); });
  let extraN=0;
  $('addText').addEventListener('click',()=>{
    const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const id='extra'+n;
    // new text starts in the middle, light with a soft shadow so it reads on photos; change colour in the panel
    S.extras.push({id,text:B.phrases.write||'Text',font:'display',size:72,color:B.colors.paper,shadow:true,y:H/2-60+(S.extras.length%4)*90});
    select(id); inspPart='text'; syncInspector(); setTimeout(()=>{ $('inspText').focus(); $('inspText').select(); },30);
  });
  /* ---- elements: every piece a tool has (button, place line, flavour pills, offer tile, dates, small line, logo,
     "map in bio" pill, Instagram handle) can be added to ANY tool as a normal layer. Words come from the brand kit. ---- */
  const COMPS=[
    {id:'button',label:'Button',oneLine:true,text:()=>(B.phrases.buttons||[])[0]||B.phrases.write||'Button'},
    {id:'bio',label:'Map in bio',oneLine:true,text:()=>B.phrases.bio||(B.phrases.buttons||[])[0]||'Map in bio'},
    {id:'place',label:'Place + pin',oneLine:true,text:()=>B.phrases.placeName||'Place'},
    {id:'flavours',label:'Flavour pills',when:()=>(B.flavours||[]).length},
    {id:'tile',label:'Offer tile',text:()=>'×3\n20%'},
    {id:'dates',label:'Dates line',oneLine:true,text:()=>dateRange(iso(today()),iso(new Date(Date.now()+6*864e5)))},
    {id:'small',label:'Small line',text:()=>(B.phrases.small||[])[0]||B.phrases.write||'Text'},
    {id:'handle',label:'Instagram handle',oneLine:true,when:()=>!!B.handle,text:()=>B.handle},
    {id:'logo',label:'Logo',asset:'logo'}
  ];
  function COMP(id){ return COMPS.find(c=>c.id===id)||null; }
  function drawComp(h,x){
    const c=COMP(x.comp); if(!c){ return; } const C=B.colors, t=x.text, id=x.id, lb=c.label;
    if(x.comp==='button') h.pill(id,lb,t,x.x,x.y-38);
    else if(x.comp==='bio') Studio.comp.bio(h,{id,label:lb,text:t,cx:x.x,y:x.y-38});
    else if(x.comp==='place') h.pin(id,lb,t,x.x,x.y-22,{color:C.muted});
    else if(x.comp==='handle') Studio.comp.handle(h,{id,label:lb,text:t,cx:x.x,y:x.y-22,color:C.ink});
    else if(x.comp==='flavours') h.tags(id,lb,(B.flavours||[]).map(f=>({text:f.name,bg:f.bg,fg:f.fg})),x.x,x.y-36,{size:36,h:72});
    else if(x.comp==='tile'){ const ln=String(t||'').split('\n'); h.tile(id,lb,ln.length>1?ln[0]:'',ln.length>1?ln.slice(1).join(' '):ln[0],x.x,x.y-130); }
    else if(x.comp==='dates') h.text(id,lb,t,x.x,x.y-22,{weight:'800',size:40,color:C.muted,maxW:960});
    else if(x.comp==='small') h.text(id,lb,t,x.x,x.y-20,{weight:'800',size:38,color:C.muted,maxW:960});
  }
  /* the Element sheet shows each one drawn for real, small */
  function paintComps(){
    const list=COMPS.filter(c=>!c.when||c.when());
    $('compList').innerHTML=list.map(c=>`<button type="button" class="comp-tile" data-comp="${c.id}"><canvas width="540" height="240" aria-hidden="true"></canvas><span>${esc(c.label)}</span></button>`).join('');
    list.forEach(c=>{ const cv=$('compList').querySelector(`[data-comp="${c.id}"] canvas`), cx=cv.getContext('2d'); cx.scale(.75,.75);   // a 720×320 window onto the story
      if(c.asset){ const hh=LOGO.height/LOGO.width*380; cx.drawImage(LOGO,170,160-hh/2,380,hh); return; }
      const fake={layers:{},photos:[]}, hh=makeHelpers(cx,fake,true,[],.75,0,1); drawComp(hh,{id:'p',comp:c.id,text:c.text?c.text():null,x:360,y:160}); });
  }
  function addComp(cid){
    const c=COMP(cid); if(!c) return; if(!isPhone()) closeSheet('comps');   /* r3-nav: on a phone the layer bar replaces the picker */
    if(c.asset) return addAsset(c.asset);
    const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const id='comp'+n;
    S.extras.push({id,type:'comp',comp:cid,text:c.text?c.text():null,x:W/2,y:H/2+(S.extras.length%4)*90});
    select(id);
  }
  $('addComp').addEventListener('click',()=>{ paintComps(); openSheet('comps'); });
  $('compList').addEventListener('click',e=>{ const t=e.target.closest('[data-comp]'); if(t) addComp(t.dataset.comp); });
  const oneLine=id=>{ const b=reg.find(r=>r.id===id), x=extra(id); if(x&&x.type==='comp'){ const c=COMP(x.comp); return !c||!!c.oneLine; } return !!(b&&b.kind!=='text'); };

  /* ---- assets library: brand files (logo, cans, stickers) and shapes, added as movable layers ---- */
  function assetThumb(a){
    if(a.file) return `<img alt="" src="${esc(assetPrevUrl(a))}"${a.tint?' data-logo':''} loading="lazy" onerror="this.closest('button').classList.add('missing');this.remove()">`;
    const c=document.createElement('canvas'), k=56/Math.max(a.w,a.h); c.width=Math.ceil(a.w*k)+4; c.height=Math.ceil(a.h*k)+4; const x=c.getContext('2d'); x.translate(2,2); x.scale(k,k); drawShape(x,a,a.w,a.h,getComputedStyle(document.body).color||'#111');
    return `<img alt="" src="${c.toDataURL()}">`;
  }
  /* r3-assets: the Team group (the team's own pictures) fills in after the brand assets, which paint at once */
  let teamPaint=0; const teamRowById=new Map();   /* 3.23.0: the rows shown in the Team group, by id (a tile adds the picture it shows) */
  async function paintTeamGroup(){
    const host=$('assetTeam'); if(!host) return; const my=++teamPaint, quiet=()=>teamPaint!==my||!host.isConnected;
    const tile=(r,u)=>`<button type="button" class="asset-tile" data-team="${esc(r.id)}" title="${esc(r.name)}"><img alt="" src="${esc(u||'')}"><span dir="auto">${esc(r.name)}</span></button>`;
    const browse=`<button type="button" class="asset-tile" data-team-browse>${ICON.plus}<span>Add or browse</span></button>`;
    try{ const m=await checkTeam(); if(quiet()||m===null) return;
      if(!m){ host.innerHTML='<button type="button" class="link" data-team-signin>Team assets: sign in</button>'; return; }
      const C=await cloud(); if(!(await C.teamAssetsReady())){ if(!quiet()) host.innerHTML=`<span class="lbl">Team</span><div class="asset-grid">${browse}</div>`; return; }
      const rows=(await C.teamAssets(B.id)).filter(r=>!SER||serAll||serInKitTeam(SER,r)).slice(0,SER&&!serAll?24:6), urls=rows.length?await C.fileUrls(rows.map(r=>r.prev_path||r.path)):{}; if(quiet()) return;   /* bsr-series: the kit's team pictures */
      rows.forEach(r=>{ teamDef(teamRef(r),r.path,r.name,r.prev_path); teamRowById.set(String(r.id),r); });
      host.innerHTML=`<span class="lbl">Team</span><div class="asset-grid">${rows.map(r=>SER&&serAll&&!serInKitTeam(SER,r)?serWrap(tile(r,urls[r.prev_path||r.path]),'team:'+r.id,r.name):tile(r,urls[r.prev_path||r.path])).join('')}${browse}</div>`;
    }catch(_){ if(!quiet()) host.innerHTML=''; }
  }
  function addTeamAsset(r){ const ref=teamRef(r); teamDef(ref,r.path,r.name,r.prev_path); return addAsset(ref); }
  /* 3.37.0: several team pictures at once (Select in the library from a design): side by side across the middle, the same height
     (about 600 units, smaller when the row would not fit 86% of the width), one undo step; the last one is chosen */
  async function addTeamMany(rows){
    const got=[]; for(const r of rows){ const ref=teamRef(r); const a=teamDef(ref,r.path,r.name,r.prev_path); const im=await loadAsset(ref); if(!a||!im||im.missing||!ASSET_IMG.get(ref)) continue; const i=ASSET_IMG.get(ref).img; got.push({r,ref,ar:(i.width||1)/(i.height||1)}); }
    if(!got.length){ status('Those pictures could not be loaded. Check your connection.'); return; }
    const gap=40, avail=W*.86, sumAr=got.reduce((t,g)=>t+g.ar,0), hh=Math.min(600,(avail-gap*(got.length-1))/sumAr);
    let x=W/2-(sumAr*hh+gap*(got.length-1))/2, last=null;
    for(const g of got){ const w=Math.round(g.ar*hh), n=Math.max(assetN,extraN)+1; assetN=extraN=n; const id='asset'+n;
      S.extras.push({id,type:'asset',ref:g.ref,path:g.r.path,name:g.r.name,w,x:Math.round(x+w/2),y:H/2,color:null}); x+=w+gap; last=id; }
    if(!isPhone()) closeSheet('assets'); select(last);
    status('Added '+got.length+' pictures.');
  }
  function paintAssets(){
    /* bsr-series: inside a series only its kit shows (Shapes stay), with Show all assets; then every other asset has "+ Add to this series" */
    const kit=SER&&!serAll, groups={}; listedAssets().filter(a=>!kit||serInKit(SER,a)).forEach(a=>{ (groups[a.group||'Brand']=groups[a.group||'Brand']||[]).push(a); }); groups.Shapes=SHAPES;
    const aTile=a=>`<button type="button" class="asset-tile" data-asset="${esc(a.id)}" title="${esc(a.file?a.label+' ('+a.file+')':a.label)}">${assetThumb(a)}<span>${esc(a.label)}</span><i class="miss-note">Not added yet</i></button>`;
    $('assetList').innerHTML=(SER?serKitBar(SER,serAll):'')+'<div id="assetTeam" class="asset-team"></div>'+Object.entries(groups).map(([g,list])=>`<span class="lbl">${esc(g)}</span><div class="asset-grid">${list.map(a=>SER&&serAll&&a.file&&!serInKit(SER,a)?serWrap(aTile(a),a.id,a.label):aTile(a)).join('')}</div>`).join('')
      +(kit&&!Object.keys(groups).some(g=>g!=='Shapes')?'<p class="small">This series has no assets yet. Tap Show all assets and add the ones it needs.</p>':'')
      +(listedAssets().length?'':'<p class="small">This brand kit lists no asset files yet.</p>');
    paintTeamGroup();
  }
  let assetN=0;
  async function addAsset(ref){
    const a=assetDef(ref); if(!a) return;
    if(a.file){ const got=await loadAsset(ref); if(!got||got.missing){ status('“'+a.label+'” is not in the brand kit yet ('+a.file+').'); return; } }
    /* starting size: logo 320 wide; photos/cut-outs about 700 tall (so a pair of cans starts big enough), never wider than 960 */
    let w=a.w0; if(!w){ if(a.file){ const im=ASSET_IMG.get(ref).img; w=a.tint||a.group==='Logo'?320:Math.min(960,Math.round(700*im.width/im.height)); } else w=a.free?a.w:a.w>a.h*2?420:260; }
    const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const id='asset'+n;
    const ch=a.free?a.h:undefined; S.extras.push({id,type:'asset',ref,...(a.team?{path:a.path,name:a.label}:{}),w,...(ch?{h:ch}:{}),x:W/2,y:H/2+(S.extras.length%4)*60,color:a.file||a.emoji?null:((a.color&&B.colors[a.color])||B.colors.ink)});
    if(!isPhone()) closeSheet('assets'); select(id);   // r3-nav
  }
  $('addAsset').addEventListener('click',()=>{ paintAssets(); openSheet('assets'); });
  $('assetList').addEventListener('click',async e=>{   /* bsr-series: Show all / Only this series, + Add to this series */
    if(e.target.closest('[data-ser-all]')){ serAll=!serAll; haptic('tick'); paintAssets(); return; }
    const sa=e.target.closest('[data-ser-add]'); if(sa&&SER){ sa.disabled=true; if(await serAddAsset(SER,sa.dataset.serAdd,status)){ const w=sa.closest('.ser-tw'); if(w) w.replaceWith(...[...w.children].filter(x=>x!==sa)); } else sa.disabled=false; return; }
    const t=e.target.closest('[data-asset]'); if(t){ addAsset(t.dataset.asset); return; }
    /* r3-assets */
    const tm=e.target.closest('[data-team]'); if(tm){ const r=teamRowById.get(tm.dataset.team); if(r) addTeamAsset(r); else addAsset('team:'+tm.dataset.team); return; }
    if(e.target.closest('[data-team-signin]')){ if(await ensureMember('Team assets are shared with the team. Sign in to use them.')){ teamMember=true; paintTeamGroup(); } return; }
    if(e.target.closest('[data-team-browse]')){ try{ const T=await lazy('teamassets',{css:1,global:'StudioTeamAssets'}); const lib=await T.open({brand:B.id,mode:'pick',onPick:addTeamAsset,onPickMany:addTeamMany}); if(lib&&lib.addEventListener) lib.addEventListener('close',()=>paintTeamGroup());   /* a picture added in the library shows in the Team group at once */ }catch(_){ status('Team assets did not open. Check your connection.'); } } });
  if(hasStickers){   /* stickers (assets/stickers.js): a sheet of previews; each one is added as a normal shape layer */
    /* the emoji shapes: started on press (and by the Layers sheet on a phone); the sheet opens with them, or after 1.5 s without */
    $('addSticker').addEventListener('pointerdown',()=>emojiStickers());
    $('addSticker').addEventListener('click',async()=>{ const late=emojiStickers().then(ok=>{ if(ok) paintStickers($('stickerList')); });
      if(!hasEmojiStickers()) await Promise.race([late,new Promise(r=>setTimeout(r,1500))]);
      paintStickers($('stickerList')); openSheet('stickers'); });
    $('stickerList').addEventListener('click',e=>{ const t=e.target.closest('[data-sticker]'); if(t){ if(!isPhone()) closeSheet('stickers'); addAsset(t.dataset.sticker); } }); }
  function moveExtra(d){ const x=extra(S.sel); if(!x) return; const i=S.extras.indexOf(x), j=i+d; if(j<0||j>=S.extras.length) return; S.extras.splice(i,1); S.extras.splice(j,0,x); syncInspector(); render(); }
  $('inspBack').addEventListener('click',()=>moveExtra(-1)); $('inspFwd').addEventListener('click',()=>moveExtra(1));
  onAssetLoad=()=>render();

  $('resetLayout').addEventListener('click',()=>{ S.layers={}; S.photos.forEach(p=>{p.ox=0;p.oy=0;p.zoom=1;delete p.flip;}); slotsUI(); syncZoom(); syncInspector(); render(); toast('Layout reset. Tap undo to bring it back.'); });

  /* ---- layers panel: every text, button and logo, top first; tap to select, eye to hide/show ---- */
  const EYE='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  const KIND={text:'Text',pill:'Button',logo:'Logo',asset:'Asset',sticker:'Sticker'};
  let layersSig='';
  function paintLayers(){
    if(isPhone()&&openName!=='layers'){ layersSig=''; return; }   // only keep the list up to date while it's on screen
    const seen=new Set(), items=[];
    for(let j=reg.length-1;j>=0;j--){ const b=reg[j]; if(!b.id||b.empty||seen.has(b.id)) continue; seen.add(b.id); items.push(b); }
    const rows=items.map(b=>{ const t=layerText(b.id), x=extra(b.id); return {id:b.id,name:x&&!x.type?'Your text':b.label||KIND[b.kind]||'Layer',kind:KIND[b.kind]||'',text:t&&t!==b.label?t:'',hidden:!!b.hidden,sel:S.sel===b.id}; });
    const sig=JSON.stringify(rows); if(sig===layersSig) return; layersSig=sig;
    $('layerList').innerHTML=rows.length?rows.map(r=>`<li class="lyr${r.sel?' sel':''}${r.hidden?' off':''}"><button type="button" class="lyr-pick" data-pick="${esc(r.id)}" aria-current="${r.sel}"><b>${esc(r.name)}</b>${r.text?`<span dir="auto">${esc(r.text)}</span>`:(r.kind&&r.kind!==r.name?`<span>${esc(r.kind)}</span>`:'')}</button><button type="button" class="lyr-eye" data-eye="${esc(r.id)}" aria-pressed="${!r.hidden}" aria-label="${r.hidden?'Show':'Hide'} ${esc(r.name)}" title="${r.hidden?'Show':'Hide'}">${r.hidden?EYE_OFF:EYE}</button></li>`).join(''):'<li class="small">No layers yet.</li>';
  }
  $('layerList').addEventListener('click',e=>{
    const eye=e.target.closest('[data-eye]'); if(eye){ const id=eye.dataset.eye, l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false}); l.hidden=!l.hidden; if(S.sel===id) syncInspector(); render(); return; }
    const pk=e.target.closest('[data-pick]'); if(pk){ const id=pk.dataset.pick; select(S.sel===id?null:id); }
  });

  /* ---- pointer: drag layers or photos, pinch to resize/zoom, tap text to edit ---- */
  let guides=[], dragging=false; const pts=new Map(); let st=null, target=null, moved=false;
  function toCanvas(e){ const r=view.getBoundingClientRect(), k=W/r.width; return {x:(e.clientX-r.left)*k,y:(e.clientY-r.top)*k,k}; }
  const inBox=(pt,b)=>{ const d=b.pad||0; return pt.x>=b.x-d&&pt.x<=b.x+b.w+d&&pt.y>=b.y-d&&pt.y<=b.y+b.h+d; };   // a photo plus its frame
  function hit(pt){
    for(let j=reg.length-1;j>=0;j--){ const b=reg[j]; if(b.id&&!b.hidden&&!b.empty){ const pad=24;
      if(b.rot){ const dx=pt.x-b.cx, dy=pt.y-b.cy, c=Math.cos(-b.rot), s=Math.sin(-b.rot), lx=dx*c-dy*s, ly=dx*s+dy*c; if(Math.abs(lx)<=b.rw/2+pad&&Math.abs(ly)<=b.rh/2+pad) return {layer:b.id}; }
      else if(pt.x>=b.x-pad&&pt.x<=b.x+b.w+pad&&pt.y>=b.y-pad&&pt.y<=b.y+b.h+pad) return {layer:b.id}; } }
    for(let j=reg.length-1;j>=0;j--){ const b=reg[j]; if(b.photo!=null&&inBox(pt,b)) return {photo:b.photo,mode:b.mode}; }
    return null;
  }
  /* carousels: swipe sideways starting near the left or right edge of the preview to change slide */
  let swipe=null;
  view.addEventListener('pointerdown',e=>{ if(!PG||pts.size) return; const pt=toCanvas(e); const h0=hit(pt); if(h0&&h0.layer) return;
    if(pt.x<W*.09||pt.x>W*.91){ swipe={x:e.clientX,y:e.clientY,id:e.pointerId}; e.stopImmediatePropagation(); view.setPointerCapture(e.pointerId); } },true);
  view.addEventListener('pointermove',e=>{ if(swipe&&e.pointerId===swipe.id) e.stopImmediatePropagation(); },true);
  view.addEventListener('pointerup',e=>{ if(!swipe||e.pointerId!==swipe.id) return; e.stopImmediatePropagation(); const dx=e.clientX-swipe.x, dy=e.clientY-swipe.y; swipe=null;
    if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)) goPage(S.page+(dx<0?1:-1)); },true);
  view.addEventListener('pointercancel',()=>{ swipe=null; },true);
  /* keepSel: a layer was selected when this touch began somewhere else. A second finger then pinches / twists
     that layer (wherever the fingers are); a one-finger tap elsewhere deselects it as before. */
  let keepSel=null;
  view.addEventListener('pointerdown',e=>{
    const pt=toCanvas(e);
    if(pts.size){   // another finger joins
      if(keepSel&&(!target||!target.layer)){ if(lift) endLift(); target={layer:keepSel}; moved=true; }
      if(!target) return;
      view.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); snapshot(); return;
    }
    target=hit(pt); moved=false; keepSel=S.sel&&!(target&&target.layer===S.sel)?S.sel:null;
    if(!target&&!keepSel){ select(null); if(openName&&openName!=='insp') closeSheet(undefined,{all:true}); return; }   // tapping an empty spot closes the open panel
    if(target&&target.photo!=null){ const p=S.photos[target.photo];
      if(!p.img||p.sample){ S.active=target.photo; target.pick=true; }   // an empty photo box opens the picker when you lift your finger
      else { S.active=target.photo; syncZoom();
        /* more than one photo: hold a photo to lift it, then drop it on another to swap (Collage photos can't pan, so a plain drag lifts them) */
        if(slotCount()>1){ const i=target.photo; lift={i,on:false,instant:target.mode==='contain',x:e.clientX,y:e.clientY};
          if(!lift.instant) lift.timer=setTimeout(()=>{ if(lift&&!lift.on&&!moved&&pts.size===1) startLift(lift.x,lift.y); },380); } } }
    view.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    snapshot(); view.classList.add('dragging');
  });
  function snapshot(){
    if(!target) return;
    if(target.layer){ const id=target.layer, x=extra(id), l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false}); const b=reg.find(r=>r.id===id&&!r.hidden&&!r.empty); st={dx:l.dx,dy:l.dy,k:l.k,rot:l.rot||0,size:x?x.size:0,box:b?{x:b.x,y:b.y,w:b.w,h:b.h}:null,snap:snapTargets(id),pts:new Map(pts)}; }
    else { const p=S.photos[target.photo]; st={ox:p.ox,oy:p.oy,zoom:p.zoom,pts:new Map(pts)}; }
  }
  /* rotation in degrees, kept between -180 and 180; within 4° of 0/90/180 it settles there */
  function normRot(r){ r=((r+180)%360+360)%360-180; return Math.round(r*10)/10; }
  function snapRot(r){ r=normRot(r); for(const t of [-180,-90,0,90,180]) if(Math.abs(r-t)<4) return t===-180?180:t; return r; }
  function setRot(id,r){ const l=S.layers[id]||(S.layers[id]={dx:0,dy:0,k:1,color:null,hidden:false}); l.rot=normRot(r); if(!l.rot) delete l.rot; syncInspector(); render(); }
  /* ---- swapping photos: lift one, drop it on another ---- */
  let lift=null;
  function photoAt(pt){ for(let j=reg.length-1;j>=0;j--){ const b=reg[j]; if(b.photo!=null&&inBox(pt,b)) return b.photo; } return null; }
  function startLift(cx,cy){ if(!lift) return; lift.on=true; const p=S.photos[lift.i]; if(navigator.vibrate) navigator.vibrate(10);
    const g=document.createElement('img'); g.className='lift-ghost'; g.src=p.thumb||''; g.alt=''; document.body.appendChild(g); lift.ghost=g; moveGhost(cx,cy); view.classList.add('lifting'); render(); }
  function moveGhost(cx,cy){ if(lift&&lift.ghost) lift.ghost.style.transform=`translate(${cx-44}px,${cy-44}px)`; }
  function endLift(){ if(!lift) return; clearTimeout(lift.timer); if(lift.ghost) lift.ghost.remove(); view.classList.remove('lifting'); const l=lift; lift=null;
    if(l.on&&l.over!=null&&l.over!==l.i) swapPhotos(l.i,l.over); else if(l.on) render(); return l.on; }
  function swapPhotos(i,j){ const a=S.photos[i], b=S.photos[j]; S.photos[i]=b; S.photos[j]=a; [a,b].forEach(p=>{ if(p){ p.ox=0; p.oy=0; p.zoom=1; } }); S.active=j; syncUI(); render(); status('Photos swapped. Undo puts them back.',2500); }
  view.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId)||!st||!target) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const k=W/view.getBoundingClientRect().width;
    if(lift){ if(pts.size>1){ endLift(); }
      else if(lift.on){ moveGhost(e.clientX,e.clientY); const j=photoAt(toCanvas(e)); const over=j!=null&&j!==lift.i?j:null; if(over!==lift.over){ lift.over=over; render(); } return; }
      else if(Math.hypot(e.clientX-lift.x,e.clientY-lift.y)>8){ if(lift.instant){ moved=true; startLift(e.clientX,e.clientY); return; } clearTimeout(lift.timer); lift=null; } }
    if(pts.size===1&&st.pts.size===1){
      const p0=[...st.pts.values()][0], ddx=(e.clientX-p0.x)*k, ddy=(e.clientY-p0.y)*k;
      if(Math.hypot(ddx,ddy)>8) moved=true; if(!moved) return;
      if(target.layer){ const l=S.layers[target.layer]; let mx=ddx, my=ddy; guides=[]; dragging=true; document.body.classList.add('dragging-layer');
        /* snap on: a gentle pull within 6px of a line. Snap off: lines still show when you're within 2px, nothing moves you. */
        if(st.box){ const tol=(snapOn?6:2)*k, sx=snapAxis(st.box.x+mx,st.box.w,st.snap.xs,tol), sy=snapAxis(st.box.y+my,st.box.h,st.snap.ys,tol);
          if(sx){ if(snapOn) mx+=sx.d; guides.push({axis:'x',v:sx.v,kind:sx.kind}); } if(sy){ if(snapOn) my+=sy.d; guides.push({axis:'y',v:sy.v,kind:sy.kind}); } }
        l.dx=st.dx+mx; l.dy=st.dy+my;
        if(!S.sel||S.sel!==target.layer) select(target.layer);
      } else if(target.photo!=null&&!target.pick){ if(keepSel){ keepSel=null; select(null); } if(target.mode==='cover'){ const p=S.photos[target.photo]; p.ox=st.ox+ddx; p.oy=st.oy+ddy; } }
    } else if(pts.size>=2&&st.pts.size>=2){
      moved=true; const a=[...pts.values()], c=[...st.pts.values()]; const r=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/(Math.hypot(c[0].x-c[1].x,c[0].y-c[1].y)||1);
      if(target.layer){ const x=extra(target.layer); if(x&&!x.type) x.size=Math.max(20,Math.min(220,st.size*r)); else S.layers[target.layer].k=Math.max(x?.2:.4,Math.min(x?4:2.5,st.k*r));
        /* two-finger twist turns the layer; it settles on straight and right angles when close */
        const ang=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI; let rot=st.rot+ang(a[0],a[1])-ang(c[0],c[1]); S.layers[target.layer].rot=snapRot(rot); syncInspector(); }
      else if(target.mode==='cover'&&!target.pick){ const p=S.photos[target.photo]; p.zoom=Math.max(1,Math.min(3,st.zoom*r)); $('zoom').value=p.zoom; }
    }
    render();
  });
  function endPtr(e){
    pts.delete(e.pointerId);
    if(lift&&!pts.size){ if(endLift()) moved=true; }
    if(!pts.size){
      view.classList.remove('dragging'); guides=[]; dragging=false; document.body.classList.remove('dragging-layer');
      if(target&&target.layer&&!moved){ const already=S.sel===target.layer; select(target.layer); if(already&&layerText(target.layer)!==null){ inspPart='text'; syncInspector(); setTimeout(()=>$('inspText').focus(),30); } }
      else if(!moved&&(!target||!target.layer)){ if(S.sel) select(null); if(!target&&openName&&openName!=='insp') closeSheet(undefined,{all:true}); if(target&&target.pick) pickPhoto(target.photo); else if(target&&target.photo!=null&&S.photos[target.photo].lost) vidRetry(target.photo);/* video */ }
      keepSel=null;
      target=null; st=null; render();
    } else snapshot();
  }
  view.addEventListener('pointerup',endPtr); view.addEventListener('pointercancel',endPtr);
  view.addEventListener('wheel',e=>{ const t=hit(toCanvas(e)); if(!t) return; e.preventDefault();
    if(t.layer){ const x=extra(t.layer); if(x&&!x.type) x.size=Math.max(20,Math.min(220,x.size*(1-e.deltaY*.0015))); else { const l=S.layers[t.layer]||(S.layers[t.layer]={dx:0,dy:0,k:1}); l.k=Math.max(x?.2:.4,Math.min(x?4:2.5,l.k*(1-e.deltaY*.0015))); } if(S.sel!==t.layer) select(t.layer); else syncInspector(); }
    else if(t.mode==='cover'){ const p=S.photos[t.photo]; if(!p.img||p.sample) return; p.zoom=Math.max(1,Math.min(3,p.zoom-e.deltaY*.0015)); S.active=t.photo; syncZoom(); }
    render(); },{passive:false});
  view.addEventListener('keydown',e=>{ if(!S.sel) return; const l=S.layers[S.sel]||(S.layers[S.sel]={dx:0,dy:0,k:1}); const st=e.shiftKey?20:4; const m={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key]; if(m){ e.preventDefault(); l.dx+=m[0]; l.dy+=m[1]; render(); }
    else if(e.key==='['||e.key===']'){ e.preventDefault(); setRot(S.sel,(l.rot||0)+(e.key===']'?1:-1)*(e.shiftKey?15:1)); } else if(e.key==='Escape') select(null); });
  $('zoom').addEventListener('input',e=>{const p=S.photos[S.active]; if(p){p.zoom=+e.target.value;render();}});
  $('fitBtn').addEventListener('click',()=>{const p=S.photos[S.active]; if(p){p.zoom=1;p.ox=0;p.oy=0;$('zoom').value=1;render();}});
  /* photo look: tap a mood, nudge the light; "every photo" copies it to the other boxes (collages) */
  if($('lookRow')){
    const setFx=(i,fx)=>{ const p=S.photos[i]; if(!p) return; if(hasFx(fx)) p.fx=fx; else delete p.fx; };
    const realAt=i=>{ const p=S.photos[i]; return p&&p.img&&!p.sample?p:null; };
    $('looks').addEventListener('click',e=>{ const b=e.target.closest('[data-look]'), p=realAt(S.active); if(!b||!p) return; setFx(S.active,{look:b.dataset.look,light:(p.fx&&p.fx.light)||0}); haptic('tick'); syncLook(); render(); });
    $('light').addEventListener('input',e=>{ const p=realAt(S.active); if(!p) return; setFx(S.active,{look:(p.fx&&p.fx.look)||'',light:+e.target.value}); $('lightOut').textContent=lightTxt(+e.target.value); render(); });
    /* 2.76.0: Auto light. Measures the photo (its mean brightness on a 48×48 copy, the darkest and brightest 2% left out) and
       sets Light so a dim shop photo comes up and a burnt one comes down. Only the Light value changes: saved designs keep
       {look, light} as before and the slider shows what it chose. */
    $('lightAuto').addEventListener('click',()=>{ const p=realAt(S.active); if(!p) return; const v=autoLight(p.img);
      if(v==null){ status('Could not read this photo.',2000); return; }
      setFx(S.active,{look:(p.fx&&p.fx.look)||'',light:v}); haptic('tick'); syncLook(); render();
      status(v?'Light set to '+lightTxt(v)+' for this photo.':'This photo’s light already looks right.',2200); });
    $('lookAll').addEventListener('click',()=>{ const p=realAt(S.active); if(!p) return; const off=photoOffset(); let n=0;
      for(let j=0;j<slotCount();j++){ const k=off+j; if(k!==S.active&&realAt(k)){ setFx(k,p.fx?{...p.fx}:null); n++; } }
      render(); status(n?'Every photo has this look now.':'Add more photos first.',2200); });
  }
  $('form').addEventListener('submit',e=>e.preventDefault());

  /* ---- saving: full-quality lossless PNG (2x, stepping down to 1.5x / 1x only if the phone runs out of memory) ---- */
  let downloads=null; const inClaude=!!(window.claude&&window.claude.use);
  if(inClaude) window.claude.use('downloads').then(d=>{downloads=d;}).catch(()=>{});
  function fname(ext,kind,n,at){ const d=at||new Date(), z=x=>String(x).padStart(2,'0'); return (B.id+'-'+(kind||cfg.fileName||'story')).replace(/[^a-z0-9-]+/gi,'-')+'-'+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds())+(n?'-'+n:'')+'.'+ext; }
  function progress(pct,txt){ $('progress').hidden=pct==null; if(pct!=null){ $('progressBar').style.width=Math.round(pct*100)+'%'; $('progressRole').setAttribute('aria-valuenow',String(Math.round(pct*100))); if(txt) $('progressTxt').textContent=txt; } }
  function done(title,txt){ $('doneBox').hidden=!title; if(title){ $('doneTitle').textContent=title; $('doneTxt').textContent=txt||''; } capDoneSync(); }   // capDoneSync: captions (mega)
  /* Save all pages (1.9.0): paged tools save every page in one go, named <design>-01.png, -02.png… (the design's name, else the
     tool and the time); a phone gets one share sheet with all of them, a computer one ZIP (assets/batch.js). Cancel stops before anything is saved. */
  function saveAllLabel(){ if(hasVid()){ const t=VP.label(); if(t) return t; }/* video */ return !PG?'Save to '+(devWord()==='phone'?'my phone':'this device'):pageCount()>1?'Save all '+pageCount()+' '+PN.many:'Save '+PN.one; }
  function syncSaveAll(){ if(!PG) return; if(!saving) $('saveThis').hidden=pageCount()<2||$('save').hidden; if(!imgDone&&!$('teamOn').checked) $('saveTxt').textContent=saveAllLabel();
    const zipped=!inClaude&&!matchMedia('(pointer:coarse)').matches&&!isPhone();   // a computer gets one ZIP (see save())
    $('photosRow').textContent=pageCount()>1?(zipped?'All '+pageCount()+' '+PN.many+', full quality, in one ZIP.':'All '+pageCount()+' '+PN.many+', full quality, one picture each.'):'Full quality.'; }
  function batchBase(stamp){ const n=(design?design.name:($('teamName').dataset.touched?$('teamName').value:'')).trim().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,60);
    return n||fname('x',null,0,stamp).replace(/\.x$/,''); }
  /* one page at size K → PNG blob, or null when the phone ran out of room. Save and Save pictures from Saved (render mode) both use it */
  async function renderPage(pg,K,withPhotos,mid){
    const c=document.createElement('canvas'); c.width=Math.round(W*K); c.height=Math.round(H*K);
    const ctx=c.getContext('2d'); if(!ctx) return null;
    try{
      framePass=!withPhotos; try{ withPage(pg,()=>draw(ctx,false,K)); } finally{ framePass=false; }
      if(withPhotos){ ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalCompositeOperation='destination-over'; ctx.fillStyle='#000'; ctx.fillRect(0,0,c.width,c.height); ctx.restore(); }
      if(mid) mid();
      const b=await canvasBlob(c,'image/png');
      return b&&b.size>1000?b:null;               // a tiny/empty blob means the phone ran out of room
    }catch(_){ return null; }
    finally{ freeSharp(); c.width=c.height=0; }
  }
  let lastFiles=null, saving=false, cancelSave=false;
  $('saveCancel').addEventListener('click',()=>{ cancelSave=true; $('saveCancel').disabled=true; $('progressTxt').textContent='Stopping…'; });
  async function save(withPhotos,only,opt){
    if(saving) return; saving=true; cancelSave=false; syncQueue();
    const sel=S.sel; S.sel=null;
    openSheet('save'); $('result').hidden=true; $('shareAgain').hidden=true; done(null); status('');
    $('save').disabled=true; $('barSave').disabled=true;
    /* saving uses the HD can cut-outs, never the light preview copies. 2.69.0 (save round): counted, and never a wait without end:
       after HD_WAIT with a picture still missing the save stops with words (on slow data an iPhone could sit here for minutes) */
    if(!(await hdWait(t=>progress(.02,t)))){ progress(null); status('The HD pictures did not arrive on this '+devWord()+'. Check the connection, then tap Save again.'); saving=false; $('save').disabled=false; $('barSave').disabled=false; S.sel=sel; syncQueue(); if(opt&&opt.onStop) try{ opt.onStop(); }catch(_){} return 'stopped'; }
    await saveFonts();   // and the real fonts, never a fallback that is still standing in for one
    const type='image/png', ext='png', list=only!=null?[only]:[...Array(pageCount()).keys()], pages=list.length, files=[], stamp=new Date(); let used=EXPORT_SCALE;
    const base=PG?batchBase(stamp):'', z2=n=>String(n).padStart(2,'0');
    $('saveCancel').hidden=pages<2; $('saveCancel').disabled=false;
    const stopped=()=>{ if(!cancelSave) return false; progress(null); done(null); status('Stopped. Nothing was saved.',3500); return true; };
    try{
      for(const [li,pg] of list.entries()){
        if(stopped()) return 'cancelled';
        const tag=pages>1?'Saving '+(li+1)+' of '+pages+'…':'';
        progress((li+.1)/pages,tag||'Drawing at full size…'); await new Promise(r=>setTimeout(r,30));
        /* PNG = lossless: no JPEG blur or colour smudging on text, edges and photos. Same on iPhone and Android. */
        const renderAt=K=>renderPage(pg,K,withPhotos,()=>progress((li+.55)/pages,tag||'Making the PNG…'));
        /* Full size first. Only if a phone truly can't, step down a little (never straight to small), and say so. */
        let blob=null;
        for(const K of [EXPORT_SCALE,1.5,1]){ if(K>used) continue; blob=await renderAt(K); if(blob){ used=K; break; } }
        if(!blob){ saveLog({at:+stamp,tool:cfg.id,job:'picture',res:'failed',ms:Date.now()-stamp,err:'could not make the image',size:W+'×'+H+' at 1×, 1.5×, 2×'}); progress(null); status('Your '+(matchMedia('(pointer:coarse)').matches&&isPhone()?'phone':'device')+' could not make the image. Close other apps or tabs and try again.'); return; }
        files.push(new File([blob],PG&&withPhotos?base+'-'+z2(pg+1)+'.'+ext:fname(ext,withPhotos?null:'frame',PG?pg+1:0,stamp),{type}));
      }
      if(stopped()) return 'cancelled';
      $('saveCancel').hidden=true;
      progress(1,'Done');
      saveLog({at:+stamp,tool:cfg.id,job:'picture',res:'made',ms:Date.now()-stamp,size:Math.round(W*used)+'×'+Math.round(H*used),scale:used,kb:Math.round(files.reduce((a,f)=>a+f.size,0)/1024),pages});   // 3.47.0: the export size, for Settings → Save log
      const dev=matchMedia('(pointer:coarse)').matches&&isPhone()?'phone':'device';   // a computer is not a phone (1.13.0)
      const small=used<EXPORT_SCALE?' This '+dev+' was low on memory, so it is a little smaller ('+Math.round(W*used)+'×'+Math.round(H*used)+'). Close other tabs for full size.':'';
      const what=pages>1?files.length+' '+PN.many:(withPhotos?'Your story':'The frame');
      lastFiles=files;
      if(opt&&opt.beforeShare) try{ opt.beforeShare(); }catch(_){}   // 2.60.0: the team upload starts now, while the share sheet is open
      if(downloads){ try{ for(const f of files) await downloads.save({filename:f.name,data:f}); finish(what+' saved.',small); return; }catch(err){ if(err&&err.code==='declined'){ progress(null); status('Not saved.'); return; } } }
      const touch=matchMedia('(pointer:coarse)').matches;
      if(!inClaude&&touch){
        const r=await shareFiles(files);
        if(r==='shared'){ finish('Saved!','Choose “Save Image” if you haven’t yet.'+(small?'':' '+what+' '+(pages>1?'are':'is')+' full quality.')+small); return; }   // 3.47.0: never "full quality" next to "a little smaller"
        if(r==='cancelled'){ progress(null); done(null); status('Not saved. Tap Save again when you are ready.'); showResult(files,true); return; }
        if(r==='needtap'){ progress(null); showResult(files,true); finish('Ready!','Tap “Save to Photos” to put it in your photos.'+small,true); return; }
      }
      /* a computer: several pages come as one ZIP (browsers stop a page that downloads many files at once); one by one if the ZIP can't be made */
      if(!inClaude&&!touch&&!isPhone()&&files.length>1){ let zip=null; try{ progress(1,'Packing '+files.length+' '+PN.many+' into one ZIP…'); zip=await (await lazy('batch')).zip(files,stamp); }catch(_){ zip=null; }
        if(zip){ const name=base+'.zip', url=URL.createObjectURL(zip), a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ a.remove(); URL.revokeObjectURL(url); },4000);
          showResult(files,false); finish('Saved!','Your '+files.length+' '+PN.many+' are in your downloads in one ZIP ('+name+'), numbered in order.'+small); return; } }
      if(!inClaude) await downloadFiles(files);
      showResult(files,false);
      finish(inClaude?'Ready!':'Saved!',(inClaude?'Your image is ready below.':(pages>1?'Your '+PN.many+' are in your downloads, numbered in order.'+(touch?' If it asks to download several files, tap Allow.':''):'Your story is in your downloads.'))+small);
    } finally { saving=false; cancelSave=false; $('saveCancel').hidden=true; $('save').disabled=false; $('barSave').disabled=false; S.sel=sel&&reg.some(r=>r.id===sel)?sel:null; render(); }
  }
  function finish(title,txt,keepBar){ keepLast(); $('lastBar').hidden=true; if(!keepBar){ savedNow=true; setTimeout(()=>progress(null),400); celebrate(); if(qTotal){ qSaved=true; keepQueue(); if(!queue.length) txt='That was the last of your '+qTotal+' photos. '+(txt||''); } } done(title,txt); imgDone=true; guardSync(); }
  function showResult(files,offerShare){
    const url=URL.createObjectURL(files[0]); $('resultImg').src=url; $('result').hidden=false;
    $('shareAgain').hidden=!offerShare; $('resultNote').hidden=offerShare;
  }
  $('shareAgain').addEventListener('click',async()=>{ if(!lastFiles) return; const r=await shareFiles(lastFiles); if(r===false){ await downloadFiles(lastFiles); done('Saved!',downNote(lastFiles.length)); $('shareAgain').hidden=true; if(qTotal){ qSaved=true; syncQueue(); } return; } if(r==='shared'){ done('Saved!','Your '+(lastFiles.length>1?PN.many+' are':'story is')+' ready to post.'); $('shareAgain').hidden=true; celebrate(); if(qTotal){ qSaved=true; syncQueue(); } } });
  /* the photos still waiting are kept on this phone (IndexedDB), so leaving the tool, or the phone reloading the page after the
     share sheet, never drops them (1.8.0). The photos are written once ({files,total}); the place in the row is a small record
     beside them ({pos,saved,draft,design}) that changes as you go. Both go once the last photo is in, or with Clear. */
  const QK=queueKey(B.id,cfg.id), QPOS=QK+':pos';
  function keepFiles(){ if(QUEUE&&queue.length) return idb.put(QK,{files:queue.slice(),total:qTotal,at:Date.now()}); }
  function keepQueue(){ if(!QUEUE||!qTotal) return; if(!queue.length) return dropQueue();
    idb.put(QPOS,{pos:qPos,saved:qSaved,draft:draftId,design:design&&design.id||null,at:Date.now()}); }
  function dropQueue(){ idb.del(QK); idb.del(QPOS); }
  /* the photos still waiting: "Next photo (2 of 3)" once this one is saved; before that, a quieter "Skip to photo 2 of 3"
     (the same word as the ready note's Skip, which does the same thing) */
  function syncQueue(){ keepQueue(); const b=$('queueNext'), on=QUEUE&&queue.length>0&&!saving; b.hidden=!on; $('save').classList.toggle('ghost',on&&qSaved);   // Next is the main step now: Save again goes quiet
    const qa=$('qAutoRow'); qa.hidden=!on||qSaved; if(on&&!qSaved){ $('qAuto').checked=qAutoOn(); $('qAutoTxt').textContent='Then open photo '+(qPos+1)+' of '+qTotal; }   // 2.96.0: one tap saves and moves on
    if(!on) return;
    b.className='btn queue-next'+(qSaved?'':' ghost'); $('queueNextTxt').textContent=qSaved?'Next photo ('+(qPos+1)+' of '+qTotal+')':'Skip to photo '+(qPos+1)+' of '+qTotal; }
  function queueNote(){ const last=qPos===qTotal; return [last?'Last photo: '+qPos+' of '+qTotal:'Photo '+qPos+' of '+qTotal+' is in',
    qPos===1?(qCarry?'And '+(qCarry===1?'1 photo':qCarry+' photos')+' from before':isPhone()?'Tap Save for the next one':'Save it for the next one'):'Same words and look']; }   // one line next to Skip, even on a 360px phone
  /* 2.96.0 (several shops): with "Then open photo N of T" on (the default, kept per device), a finished save opens the next photo by
     itself, so each shop is bar Save + Save. The story before stays in Continue editing, and the switch off brings back Next photo. */
  $('qAuto').addEventListener('change',e=>{ try{ localStorage.setItem(QA_KEY,e.target.checked?'1':'0'); }catch(_){} });
  function autoNext(){ if(!(QUEUE&&queue.length&&savedNow&&qSaved&&qAutoOn())) return; const at=qPos;
    setTimeout(()=>{ if(qPos===at&&qSaved&&!saving&&queue.length) nextInQueue(true); },900); }
  async function nextInQueue(auto){ const f=queue.shift(); if(!f) return syncQueue();
    qPos++; qSaved=false; $('queueNext').hidden=true; $('queueBar').hidden=true; hideReady(true);
    retryNew=null; if(design){ design=null; baseJson=null; showDesignBar(); }   // the story before went to the team: this one is a new design
    if(draftNext) writeDraft(true); draftId=null; draftPfx=null; dirty=false;   // a new unfinished story of its own; the one before stays as it was (its last edit written now)
    history.replaceState(null,'',location.pathname); delete $('teamName').dataset.touched;
    if(isPhone()) closeSheet('save');
    await setPhoto(photoOffset(),f);
    resetSaveSheet(); startHistory(); dirty=true; saveDraft(hist.stack[0]);
    quickReady=true; { const n=queueNote(); if(auto===true) n[1]='The one before is saved'; showReady(false,...n); } syncQueue(); }
  $('queueNext').addEventListener('click',()=>nextInQueue());
  /* Skip on the ready note: the next photo without saving this one (it stays in Continue editing), same as the Save sheet's Skip */
  $('readySkip').addEventListener('click',()=>{ haptic('tick'); nextInQueue(); });
  /* coming back to the tool with photos still waiting: "2 photos still waiting" with Clear / Continue */
  async function keptQueue(){ if(!QUEUE) return null; const w=await idb.get(QK); if(!w||!w.files||!w.files.length) return null;
    const m=(await idb.get(QPOS))||{pos:1}, left=w.files.slice(Math.max(0,(m.pos||1)-1));
    if(!left.length){ dropQueue(); return null; } return {total:w.total||left.length+1,m,left}; }
  function offerQueue(k){ const n=k.left.length; $('queueTxt').textContent=n===1?'1 photo still waiting':n+' photos still waiting';
    $('draftBar').hidden=true; $('queueBar').hidden=false; }
  function takeQueue(k){ queue=k.left.slice(); qTotal=k.total; qPos=Math.max(1,k.m.pos||1); }
  async function continueQueue(k){ $('queueBar').hidden=true; $('draftBar').hidden=true; $('lastBar').hidden=true; takeQueue(k);   // the story it opens is the unfinished one: no second banner (1.22.0)
    const x=!k.m.saved&&k.m.draft&&listDrafts(B.id,cfg.id).find(d=>d.id===k.m.draft);
    if(x&&!design&&draftId!==x.id){ await loadDraft(x); syncUI(); syncInspector(); paintPager(); draw(vctx,true); startHistory(); }   // the story you were on, not saved yet: back to it first
    if(x){ qSaved=false; quickReady=true; showReady(false,...queueNote()); syncQueue(); return; }   // as when it first came in: Save in one tap
    qSaved=true; await nextInQueue(); }
  let kept=null;
  $('queueGo').addEventListener('click',()=>{ haptic('tick'); if(kept) continueQueue(kept); });
  $('queueClear').addEventListener('click',()=>{ $('queueBar').hidden=true; dropQueue(); queue=[]; qTotal=0; qPos=0; qSaved=false; qCarry=0; kept=null; syncQueue();
    status(devWord()==='phone'?'The waiting photos are cleared here. They are still in your phone’s photos.':'The waiting photos are cleared here. Your photo files are not touched.',3500); });
  function missingPhotos(){ const miss=[]; const off=photoOffset(); for(let pg=0;pg<pageCount();pg++){ const n=pagePhotoCount(pg); if(!n) continue; const o=cfg.pages?pg*perPage:off; for(let i=0;i<n;i++){ const p=S.photos[o+i]; if(!p||!p.img||p.sample||p.lost) miss.push(cfg.pages?pg+1:i+1); } } return [...new Set(miss)]; }
  /* Save on the bar (phone) opens the small Save sheet, ready to go; Save in it (or Save on the bar again) saves */
  function saveTapped(){
    if(quickReady&&!design){ quickReady=false; hideReady(true); }   // 2.4.1 (owner): no one-tap save any more; the Save sheet asks My phone or Phone + Team first
    if(!isPhone()||openName==='save'){ doSave(); return; }
    resetSaveSheet(); openSheet('save'); focusSheet('save'); haptic('tick');
  }
  /* rules (mega 2.3): the brand check in the Save sheet. A soft check: it runs after the sheet is open, never gates or delays Save,
     and a clean design adds nothing (the host stays hidden). Engine + rule data: assets/rules.js, the brand kit's `rules` block. */
  let rulesM=null, rulesT=0, rulesBookP=null;
  const rulesBook=()=>rulesBookP||(rulesBookP=Promise.race([checkTeam().then(m=>m&&cloud()).then(c=>c?c.phrases(B.id):[]).then(r=>(r||[]).filter(x=>x.status==='approved').map(x=>x.line)),new Promise(r=>setTimeout(()=>r([]),1500))]).catch(()=>[]));   // approved team phrasebook rows, asked once
  function rulesDesign(approved){ if(!B.rules) return null;
    const items=reg.filter(r=>!r.empty&&!r.hidden&&(r.photo!=null||r.id)).map(r=>{ const o={x:r.x,y:r.y,w:r.w,h:r.h,id:r.id};
      if(r.photo!=null) return {...o,kind:'photo',id:'photo'+r.photo};
      if(r.kind==='text'&&r.txt){ const id=r.id, raw=layerText(id), k=(S.layers[id]||{}).k||1;
        return {...o,kind:'text',text:r.txt,size:r.tsize*k,color:r.tcolor,bg:r.tbg,noun:r.noun,api:{ move:dy=>{ LL(id).dy+=dy; render(); }, scale:f=>{ LL(id).k=(LL(id).k||1)*f; render(); },
          setText:raw===r.txt?(t=>{ const x=extra(id); if(x&&!x.type) x.text=t; else setValue(id,t); if(S.sel===id) syncInspector(); render(); }):null }}; }
      if(r.kind==='asset'||r.kind==='sticker') return {...o,kind:r.shape?'shape':'asset',assetId:r.aid,fill:r.shape?r.fillc:null};
      return {...o,kind:'other'}; });
    return {format:tokFormat(W,H),w:W,h:H,rules:B.rules,brand:B,approved,grounds:reg.grounds||[],items}; }
  const rulesScope=()=>design?design.id:'draft:'+(draftId||'new');
  function rulesRun(){ if(!window.StudioRules&&!rulesLoading) (rulesLoading=lazy('rules').catch(()=>{})).then(()=>rulesRun()); else if(window.StudioRules&&$('rulesHost')){ if(!rulesM) rulesM=StudioRules.mount($('rulesHost'),{collect:async()=>rulesDesign(await rulesBook()),scope:rulesScope}); rulesM.run(); } }
  let rulesLoading=null;
  const rulesLater=ms=>{ clearTimeout(rulesT); rulesT=setTimeout(()=>{ if(!window.StudioRules||StudioRules.enabled()) rulesRun(); },ms); };
  function resetSaveSheet(){ rulesRun(); imgDone=false; { const sp=$('savePlan'); if(sp) sp.querySelector('span').textContent='Add to calendar'; } if($('rvSend')) $('rvSend').hidden=true; delete $('teamOn').dataset.touched; altMode=null;
    $('teamOn').checked=!!design&&!isTpl();   // r3-save: a new design always starts on My phone; one opened from Saved starts on Phone + Team (so an edit is never only a picture)
    pickDefaultCols(); $('saveOpts').hidden=false; $('teamOnly').dataset.off=''; if(PG) $('saveThis').hidden=false; $('save').hidden=false; $('result').hidden=true; done(null); progress(null); teamLine(''); teamRetry(false); syncSaveOpts(); syncQueue(); }
  async function doSave(only){
    hideReady();
    if(vidLostN()){ status(VID_WAIT); return; }   /* video */
    const miss=only!=null?(missingPhotos().includes(only+1)?[only+1]:[]):missingPhotos();
    if(miss.length&&!cfg.allowSamples){
      openSheet('photo');
      status(cfg.pages?'Add a photo to '+PN.one+' '+miss.join(', ')+' first.':S.count===1?'Add your photo first.':'Add photo '+miss.join(', ')+' first.');
      return;
    }
    let team=$('teamOn').checked;
    if(team&&needCol()){ nudgeCols(); return; }   // r3-save: the team needs a collection first
    /* the picture is already in Photos: the switch is on, so this tap only adds it to the team */
    if(imgDone&&team&&only==null){ $('save').disabled=true; const ok=await runTeamSave(); $('save').disabled=false; if(ok){ $('teamOn').checked=false; $('teamOnly').dataset.off='1'; } syncSaveOpts(); return; }
    if(hasVid()){ const l=only!=null?[only]:[...Array(pageCount()).keys()]; if(VP.pages(l).length) return saveVideos(l,team); }   /* video */
    /* the image first (phones only allow the share sheet straight after a tap), the team save right after */
    imgDone=false; savedNow=false; $('saveOpts').hidden=true; $('teamOnly').hidden=true; $('save').hidden=true; if(PG) $('saveThis').hidden=true;
    /* 2.60.0 (save round): the team save starts as soon as the picture is made, side by side with the share sheet (it used to wait until
       the sheet closed, so on an iPhone it often had not started before the person went on to Instagram) */
    let teamP=null;
    const r=await save(true,only,team?{beforeShare:()=>{ teamP=runTeamSave(true); }}:null);
    if((r==='cancelled'||r==='stopped')&&!teamP){ $('save').hidden=false; $('saveOpts').hidden=false; syncSaveOpts(); syncQueue(); return; }
    let teamOk=!team;
    if(team&&await (teamP||runTeamSave(imgDone))){ teamOk=true; $('teamOn').checked=false; $('teamOnly').dataset.off='1'; }
    $('save').hidden=false; if(PG) $('saveThis').hidden=false; $('saveOpts').hidden=false; syncSaveOpts(); syncQueue();
    if(teamOk) autoNext();
  }
  /* video: the pages are kept as they are now, then made in the background (assets/video-jobs.js): you can go on editing. Pages without a video are the usual PNG. */
  async function saveVideos(list,team){
    if(saving) return; saving=true; syncQueue(); const sel=S.sel; S.sel=null; openSheet('save'); done(null); status(''); $('result').hidden=true; const was=JSON.stringify(recipe());
    const lock=on=>{ ['save','barSave'].forEach(k=>{ $(k).disabled=on; }); $('saveOpts').hidden=on; $('save').hidden=on; if(PG) $('saveThis').hidden=on; if(on) $('teamOnly').hidden=true; }; lock(true); progress(.04,'Getting your video ready…'); let made=null, teamOk=!team;
    try{ if(!(await hdWait(t=>progress(.04,t)))){ status('The HD pictures did not arrive on this '+devWord()+'. Check the connection, then tap Save again.'); return; } await saveFonts();
      const stamp=new Date(), base=PG?batchBase(stamp):'', z2=n=>String(n).padStart(2,'0');
      made=await VP.make(list,{name:design?design.name:$('teamName').dataset.touched&&$('teamName').value||defaultName(),stamp,sizes:[EXPORT_SCALE,1.5,1],page:renderPage,fileName:(pg,ext)=>PG?base+'-'+z2(pg+1)+'.'+ext:fname(ext,null,0,stamp),saveLog,onSaved(){ if(JSON.stringify(recipe())===was){ imgDone=true; syncSaveOpts(); } setTimeout(guardSync,0); },onEnd:()=>setTimeout(guardSync,0)});
      progress(null); if(team) teamOk=await runTeamSave(true);
      made.start(); savedNow=true; keepLast(); $('lastBar').hidden=true; if(qTotal){ qSaved=true; keepQueue(); }
      if(team&&teamOk){ $('teamOn').checked=false; $('teamOnly').dataset.off='1'; } }
    catch(e){ console.warn(e); if(made) made.free(); status(e&&e.plain?e.message:'Could not get the video ready. Close other apps or tabs and try again.'); return; }
    finally{ saving=false; progress(null); lock(false); S.sel=sel&&reg.some(r=>r.id===sel)?sel:null; syncSaveOpts(); syncQueue(); render(); setTimeout(guardSync,60); }
    if(!team&&isPhone()&&!queue.length) closeSheet('save'); if(teamOk) autoNext();
  }
  $('save').addEventListener('click',()=>doSave());
  /* computer (1.15.0): the dock repeats the Save button while the Save card is out of sight; a click brings the card up
     (so its progress and tick show) and saves. It copies the button's words and state, so there is still one Save. */
  { const dock=$('saveDock'), dk=$('dockSave'), sv=$('save'); let seen=true;
    const sync=()=>{ dk.innerHTML=sv.innerHTML.replace(/\sid="[^"]*"/g,''); dk.disabled=sv.disabled; dk.className=sv.className; dk.setAttribute('aria-disabled',sv.getAttribute('aria-disabled')||'false'); dock.hidden=seen||sv.hidden||!$('sh-save').offsetParent; };
    new MutationObserver(sync).observe(sv,{attributes:true,childList:true,subtree:true,characterData:true});
    if('IntersectionObserver' in window) new IntersectionObserver(es=>{ seen=es[0].isIntersecting; sync(); }).observe(sv); else seen=true;
    const bring=()=>$('sh-save').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'end'});
    let fromDock=false;   // the page can grow while it saves: bring the card up again when the tick shows
    new MutationObserver(()=>{ if(fromDock&&!$('doneBox').hidden){ fromDock=false; bring(); } }).observe($('doneBox'),{attributes:true,attributeFilter:['hidden']});
    dk.addEventListener('click',()=>{ fromDock=true; bring(); sv.click(); });
    sync(); }
  /* Quick start: a small "Your photo is in" note over the bottom of the preview. It fades by itself after about 3 seconds;
     a swipe down or a tap on it or on the photo hides it sooner, and so does any tab or edit. It never stays over the design.
     Save stays where it always is (the bar on a phone, the Save card on a computer); until the first edit it saves in one tap. */
  let readyT=0;
  function hideReady(now){ const r=$('readyBar'); clearTimeout(readyT); if(r.hidden) return;
    if(now||matchMedia('(prefers-reduced-motion: reduce)').matches){ r.hidden=true; r.classList.remove('out'); r.style.transform=''; return; }
    r.classList.add('out'); setTimeout(()=>{ if(r.classList.contains('out')){ r.hidden=true; r.classList.remove('out'); r.style.transform=''; r.style.opacity=''; } },280); }
  function showReady(many,txt,sub){ const r=$('readyBar'); $('readyTxt').textContent=txt||(many?'Your photos are in':'Your photo is in');
    $('readySub').textContent=sub||(isPhone()?'Tap Save when it looks good':'Save it when it looks good');
    const skip=QUEUE&&qTotal>0&&queue.length>0; $('readySkip').hidden=!skip; r.classList.toggle('has-skip',skip); if(skip){ $('readySkip').setAttribute('aria-label','Skip to photo '+(qPos+1)+' of '+qTotal); $('readySkip').title='Skip to photo '+(qPos+1)+' of '+qTotal+' without saving this one'; }   // a photo is waiting: Skip goes straight to it
    r.classList.remove('out'); r.style.transform=''; r.style.opacity=''; r.hidden=false; clearTimeout(readyT); readyT=setTimeout(()=>hideReady(),skip?4000:3200);
    const sv=$('barSave'); sv.classList.remove('nudge'); void sv.offsetWidth; sv.classList.add('nudge'); setTimeout(()=>sv.classList.remove('nudge'),2600); }   // a soft pulse on Save: the note points at it
  { const r=$('readyBar'); let y0=null, dy=0;
    r.addEventListener('pointerdown',e=>{ if(e.target.closest('#readySkip')){ clearTimeout(readyT); return; } y0=e.clientY; dy=0; clearTimeout(readyT); try{ r.setPointerCapture(e.pointerId); }catch(_){} });
    r.addEventListener('pointermove',e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); r.style.transform=`translateY(${dy}px)`; r.style.opacity=String(Math.max(.2,1-dy/90)); });
    const end=()=>{ if(y0==null) return; y0=null; if(dy>24||dy<6){ r.style.transform=`translateY(${Math.max(dy,0)}px)`; hideReady(); } else { r.style.transform=''; r.style.opacity=''; readyT=setTimeout(()=>hideReady(),1500); } };
    r.addEventListener('pointerup',end); r.addEventListener('pointercancel',end); }
  $('phone').addEventListener('pointerdown',e=>{ if(!e.target.closest('#readyBar')) hideReady(); },true);   // a tap on the photo (the note handles its own taps)
  $('bar').addEventListener('click',e=>{ if(e.target.closest('.tab')&&!e.target.closest('#barSave')) hideReady(); });
  document.addEventListener('input',()=>{ hideReady(); });   // they started editing (desktop has no tab bar)
  if(PG) $('saveThis').addEventListener('click',()=>doSave(S.page));
  if(cfg.frameOnly) $('saveFrame').addEventListener('click',()=>save(false));
  /* pages (carousels): one page for ordinary stories */
  function pageCount(){ return S.P.length; }
  function withPage(pg,fn){ const keep=S.page; S.page=pg; try{ return fn(); } finally{ S.page=keep; } }
  function photoOffset(){ return PG?S.page*perPage:0; }
  /* ---- slides (carousels): a filmstrip of real previews. Tap = open, long-press = menu, long-press + drag = reorder ---- */
  const blankPhoto=()=>({img:null,zoom:1,ox:0,oy:0,sample:true});
  const TH_W=60, TH_H=Math.round(TH_W*H/W);
  function paintPager(){
    if(!PG) return; const n=S.P.length, el=$('pager'); el.hidden=false;
    el.innerHTML=`<div class="strip" id="strip" role="group" aria-label="${UC(PN.many)}. Long-press a ${PN.one} for options or to move it.">${S.P.map((_,i)=>`<button type="button" class="sthumb" data-pg="${i}" aria-current="${i===S.page}" aria-label="${UC(PN.one)} ${i+1}"><canvas width="${TH_W*2}" height="${TH_H*2}"></canvas><span>${i+1}</span></button>`).join('')}<button type="button" class="sadd" data-pg="add" aria-label="Add a ${PN.one}" ${n>=PG.max?'disabled':''}>${ICON.plus}</button></div>
      <button type="button" class="mini icon sall" data-pg="all" aria-label="See all ${PN.many}" title="See all ${PN.many}">${ICON.grid}</button>`;
    S.P.forEach((_,i)=>drawThumb(i));
    const cur=el.querySelector('.sthumb[aria-current="true"]'); if(cur) cur.scrollIntoView({block:'nearest',inline:'nearest'});
    fit(); syncSaveAll();
  }
  function drawThumb(i,canvas){
    const c=canvas||$('pager').querySelector(`.sthumb[data-pg="${i}"] canvas`); if(!c) return; const x=c.getContext('2d');
    x.fillStyle='#000'; x.fillRect(0,0,c.width,c.height); const keep=S.sel; S.sel=null; withPage(i,()=>draw(x,true,c.width/W,true)); S.sel=keep;
  }
  let allT=0; function refreshThumbs(){ clearTimeout(allT); allT=setTimeout(()=>S.P.forEach((_,i)=>drawThumb(i)),300); }
  let thumbT=0; function scheduleThumb(){ if(!PG) return; clearTimeout(thumbT); thumbT=setTimeout(()=>drawThumb(S.page),220); }
  function goPage(n){ n=Math.max(0,Math.min(S.P.length-1,n)); S.page=n; S.sel=null; S.active=photoOffset(); if(openName==='insp') closeSheet('insp'); syncUI(); syncInspector();
    $('pager').querySelectorAll('.sthumb').forEach(b=>b.setAttribute('aria-current',String(+b.dataset.pg===n))); const cur=$('pager').querySelector('.sthumb[aria-current="true"]'); if(cur) cur.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'}); render(); }
  function insertPage(at,page,photos){ S.P.splice(at,0,page); S.photos.splice(at*perPage,0,...(photos||Array.from({length:perPage},blankPhoto))); S.photos.length=nPhotos; for(let i=0;i<nPhotos;i++) if(!S.photos[i]) S.photos[i]=blankPhoto(); }
  /* Quick start in a paged tool (Carousel, Highlight covers): one photo per page, as many pages as photos (within the tool's min and max);
     a page whose type takes no photo switches to cfg.quickKind (an icon cover becomes a photo cover) */
  async function quickPages(fs){ const n=Math.max(PG.min,Math.min(PG.max,fs.length));
    while(S.P.length<n) insertPage(S.P.length,newPage(S.P.length));
    while(S.P.length>n) removePage(S.P.length-1);
    for(let pg=0;pg<Math.min(n,fs.length);pg++){
      if(!pagePhotoCount(pg)&&cfg.quickKind&&S.P[pg].values.kind!==undefined) S.P[pg].values.kind=cfg.quickKind;
      if(pagePhotoCount(pg)) await setPhoto(pg*perPage,fs[pg]); }
    paintPager(); goPage(0); render(); }
  function removePage(at){ S.P.splice(at,1); S.photos.splice(at*perPage,perPage); while(S.photos.length<nPhotos) S.photos.push(blankPhoto()); }
  function movePage(from,to){ if(to<0||to>=S.P.length||from===to) return; const pg=S.P[from], ph=S.photos.slice(from*perPage,from*perPage+perPage); removePage(from); insertPage(to,pg,ph); S.page=to; paintPager(); goPage(to); }
  function dupPage(at){ if(S.P.length>=PG.max) return status('A '+PN.set+' can have up to '+PG.max+' '+PN.many+'.'); const pg=clone(S.P[at]); pg.extras.forEach(x=>{ const n=Math.max(assetN,extraN)+1; assetN=extraN=n; const nid=(x.type==='asset'?'asset':x.type==='comp'?'comp':'extra')+n; if(pg.layers[x.id]){ pg.layers[nid]=pg.layers[x.id]; delete pg.layers[x.id]; } x.id=nid; });
    insertPage(at+1,pg,S.photos.slice(at*perPage,at*perPage+perPage).map(p=>p.vid&&VP?VP.twin(p):{...p})); paintPager(); goPage(at+1); status(UC(PN.one)+' '+(at+1)+' duplicated.'); }
  function deletePage(at){ if(S.P.length<=PG.min) return status('A '+PN.set+' needs at least '+PG.min+' '+(PG.min===1?PN.one:PN.many)+'.'); removePage(at); paintPager(); goPage(Math.min(at,S.P.length-1)); status(UC(PN.one)+' deleted. Undo brings it back.'); }
  /* add a slide: pick its type (or duplicate this one); panoramas add 2 or 3 slides that share one wide photo */
  function addMenu(){
    if(!(cfg.slideKinds||[]).length){ if(S.P.length>=PG.max) return; const at=S.page+1; insertPage(at,newPage(at)); paintPager(); goPage(at); return status(UC(PN.one)+' '+(at+1)+' added.'); }   // one kind of page: add it straight away
    const kinds=(cfg.slideKinds||[]).filter(k=>S.P.length+(k.slides||1)<=PG.max);
    const d=dialog(`<div class="dlg-body"><h3>Add a ${PN.one}</h3><div class="kind-grid">${kinds.map(k=>`<button type="button" class="kind" data-kind="${k.v}" data-n="${k.slides||1}">${k.ic||''}<b>${esc(k.l)}</b>${k.d?`<span>${esc(k.d)}</span>`:''}</button>`).join('')}</div>
      <div class="dlg-actions"><button type="button" class="mini" data-dup="1">Duplicate this ${PN.one}</button><button type="button" class="mini" data-x="1">Cancel</button></div></div>`);
    d.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return d.close(); if(e.target.closest('[data-dup]')){ d.close(); return dupPage(S.page); }
      const k=e.target.closest('[data-kind]'); if(!k) return; d.close(); let at=S.page+1; const n=+k.dataset.n;
      for(let j=0;j<n;j++){ const pg=newPage(at+j); if(pg.values.kind!==undefined) pg.values.kind=k.dataset.kind; if(cfg.slideDefaults) cfg.slideDefaults(k.dataset.kind,pg.values,B); insertPage(at+j,pg); }
      paintPager(); goPage(at); status(n>1?n+' panorama slides added. Add one wide photo to the first.':UC(PN.one)+' '+(at+1)+' added.'); });
  }
  function slideMenu(i){
    const d=dialog(`<div class="dlg-body"><h3>${UC(PN.one)} ${i+1}</h3><div class="menu-list">
      <button type="button" class="mini" data-a="open">Open</button><button type="button" class="mini" data-a="dup" ${S.P.length>=PG.max?'disabled':''}>Duplicate</button>
      <button type="button" class="mini" data-a="left" ${i===0?'disabled':''}>Move left</button><button type="button" class="mini" data-a="right" ${i>=S.P.length-1?'disabled':''}>Move right</button>
      <button type="button" class="mini danger" data-a="del" ${S.P.length<=PG.min?'disabled':''}>Delete</button></div><button type="button" class="link" data-a="x">Close</button></div>`);
    d.addEventListener('click',e=>{ const b=e.target.closest('[data-a]'); if(!b||b.disabled) return; d.close(); const a=b.dataset.a;
      if(a==='open') goPage(i); else if(a==='dup') dupPage(i); else if(a==='left') movePage(i,i-1); else if(a==='right') movePage(i,i+1); else if(a==='del') deletePage(i); });
  }
  /* 2.57.0: a tool with seeAll:'circles' (Highlight covers) shows its set as a profile would: a mock profile header and each page
     cropped to the circle Instagram shows (centre, diameter = the width). Tap a circle to open that page. */
  const scHint=(pp,i)=>{ const w=pp.values&&pp.values.word; return (w&&typeof w==='object'?w.text:typeof w==='string'?w:'')||'Name'; };
  function seeCircles(){
    const n=S.P.length, d=dialog(`<div class="dlg-body sa-dlg sc-prof"><h3>On your profile</h3><p class="small">How the ${PN.set} looks on Instagram. Tap a ${PN.one} to open it, or a name to type it.</p>
      <div class="sc-head" aria-hidden="true"><i class="sc-av"></i><i class="sc-stats"><b></b><b></b><b></b></i></div><i class="sc-bio" aria-hidden="true"><b></b><b></b></i>
      <div class="sc-row">${S.P.map((pp,i)=>`<div class="sc-cell"><button type="button" class="sc-hl" data-i="${i}" aria-label="Open ${PN.one} ${i+1}"><span class="sc-ring"><canvas width="160" height="160"></canvas></span></button><input type="text" class="sc-name" data-ni="${i}" dir="auto" maxlength="16" enterkeyhint="done" autocomplete="off" spellcheck="false" value="${esc(pp.name||'')}" placeholder="${esc(scHint(pp,i))}" aria-label="Name under ${PN.one} ${i+1}"></div>`).join('')}</div>
      <button type="button" class="link" data-x>Close</button></div>`);
    d.querySelectorAll('.sc-hl canvas').forEach((c,i)=>{ const x=c.getContext('2d'), k=c.width/W; x.fillStyle='#000'; x.fillRect(0,0,c.width,c.height); x.save(); x.beginPath(); x.arc(c.width/2,c.height/2,c.width/2,0,Math.PI*2); x.clip(); x.translate(0,-(H-W)/2*k);
      const keep=S.sel; S.sel=null; withPage(i,()=>draw(x,true,k,true)); S.sel=keep; x.restore(); });
    d.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return d.close(); const b=e.target.closest('[data-i]'); if(b){ d.close(); goPage(+b.dataset.i); } });
    /* 2.77.0: the names under the circles (Instagram shows a highlight's name there). Typed here, kept with the design
       (page.name), never drawn into a cover. */
    d.addEventListener('input',e=>{ const t=e.target.closest('[data-ni]'); if(!t) return; const pp=S.P[+t.dataset.ni]; if(!pp) return; const v=t.value.replace(/\s+/g,' ').slice(0,16); if(v.trim()) pp.name=v; else delete pp.name; render(); });
    d.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.closest('[data-ni]')){ e.preventDefault(); e.target.blur(); } });
    return n;
  }
  function seeAll(){ if(cfg.seeAll==='circles') return seeCircles();
    const d=dialog(`<div class="dlg-body sa-dlg"><h3>All ${PN.many}</h3><p class="small">How the ${PN.set} flows. Tap a ${PN.one} to open it.</p><div class="sa-row">${S.P.map((_,i)=>`<button type="button" class="sa-slide" data-i="${i}" aria-label="Open ${PN.one} ${i+1}"><canvas width="${Math.round(W/4)}" height="${Math.round(H/4)}"></canvas><span>${i+1}</span></button>`).join('')}</div><button type="button" class="btn slim" data-x="1">Close</button></div>`,'wide');
    d.querySelectorAll('.sa-slide canvas').forEach((c,i)=>drawThumb(i,c));
    d.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return d.close(); const b=e.target.closest('[data-i]'); if(b){ d.close(); goPage(+b.dataset.i); } });
  }
  if(PG){
    const el=$('pager'); let press=null;
    el.addEventListener('click',e=>{ if(press&&press.used){ press=null; return; } const b=e.target.closest('[data-pg]'); if(!b||b.disabled) return; const a=b.dataset.pg;
      if(a==='add') addMenu(); else if(a==='all') seeAll(); else goPage(+a); });
    /* long-press a slide: hold still = menu; hold then drag sideways = move it */
    el.addEventListener('pointerdown',e=>{ const b=e.target.closest('.sthumb'); if(!b) return; const i=+b.dataset.pg;
      press={i,x:e.clientX,y:e.clientY,b,long:false,drag:false,used:false,timer:setTimeout(()=>{ press.long=true; b.classList.add('lift'); if(navigator.vibrate) navigator.vibrate(8); },380)}; });
    el.addEventListener('pointermove',e=>{ if(!press) return; const dx=e.clientX-press.x, dy=e.clientY-press.y;
      if(!press.long){ if(Math.hypot(dx,dy)>8){ clearTimeout(press.timer); press=null; } return; }
      press.drag=true; press.b.style.transform=`translateX(${dx}px) scale(1.06)`;
      const over=document.elementFromPoint(e.clientX,press.b.getBoundingClientRect().top+10)?.closest('.sthumb'); el.querySelectorAll('.sthumb').forEach(t=>t.classList.toggle('drop-here',t===over&&t!==press.b)); });
    el.addEventListener('touchmove',e=>{ if(press&&press.long) e.preventDefault(); },{passive:false});   // while moving a slide, the strip doesn't scroll
    const end=e=>{ if(!press) return; clearTimeout(press.timer); const p=press; p.b.classList.remove('lift'); p.b.style.transform=''; el.querySelectorAll('.drop-here').forEach(t=>t.classList.remove('drop-here'));
      if(p.long){ p.used=true; e.preventDefault(); if(p.drag){ const over=document.elementFromPoint(e.clientX,p.b.getBoundingClientRect().top+10)?.closest('.sthumb'); if(over&&+over.dataset.pg!==p.i) movePage(p.i,+over.dataset.pg); } else slideMenu(p.i); press=p; setTimeout(()=>{ if(press===p) press=null; },50); }
      else press=null; };
    el.addEventListener('pointerup',end); el.addEventListener('pointercancel',()=>{ if(press){ clearTimeout(press.timer); press.b.classList.remove('lift'); press.b.style.transform=''; press=null; } });
    el.addEventListener('contextmenu',e=>{ if(e.target.closest('.sthumb')) e.preventDefault(); });
  }
  function photoUsed(i){ if(!PG) return i<pagePhotoCount(0); const pg=Math.floor(i/perPage); return pg<S.P.length&&i%perPage<pagePhotoCount(pg); }
  function pageValue(pg,id){ return withPage(pg,()=>value(id)); }

  /* ---- start with the brand's example photos so the tool shows what it makes ---- */
  const names=(B.samples&&B.samples[cfg.id])||[];
  const imgs=await Promise.all(names.map(n=>load(B.base+'samples/'+n+'.jpg').catch(()=>null)));
  imgs.forEach((img,i)=>{ const k=PG?i*perPage:i; if(img&&S.photos[k]) S.photos[k]={img,zoom:1,ox:0,oy:0,sample:true}; });
  /* a tool with more photo boxes than example photos (Collage up to 9) shows the examples again, in turn */
  const got=imgs.filter(Boolean); if(!PG&&got.length) for(let i=got.length;i<nPhotos;i++) if(S.photos[i]&&!S.photos[i].img) S.photos[i]={img:got[i%got.length],zoom:1,ox:0,oy:0,sample:true};
  syncUI(); draw(vctx,true);

  /* ---- a template from the library (?preset=…): the brand kit's preset sets the style, photo count and words, as a new story ---- */
  function applyPreset(id){
    const pr=(B.presets||[]).find(x=>x.id===id&&x.tool===cfg.id); if(!pr) return false;
    if(pr.style&&cfg.styles&&cfg.styles.some(s=>s.id===pr.style)) S.style=pr.style;
    if(pr.count&&!PG) S.count=Math.min(perPage,Math.max(minPhotos,pr.count));
    Object.entries(pr.values||{}).forEach(([k,v])=>{ const f=fields.find(x=>x.id===k); if(!f) return;
      if(f.type==='chips') S.values[k]=v==null||v===''?{pick:'__none',own:''}:f.options.includes(v)?{pick:v,own:''}:{pick:'__own',own:String(v)};
      else if(f.type==='multi') S.values[k]={picks:[].concat(v),own:''};
      else if(!f.type||f.type==='text') S.values[k]=v===false?{...fieldDefault(f,0),on:false}:{text:String(v),on:true};
      else S.values[k]=clone(v); });
    syncGlobals(); remember(); return true;
  }
  /* ---- then: a saved design (?design=…), a draft (?draft=1 from the hub), a template (?preset=…), or offer the unfinished story ---- */
  const q=new URLSearchParams(location.search), drafts=listDrafts(B.id,cfg.id), want=q.get('draft');
  /* a draft with something in it: a photo, or words/look that differ from the tool as it opens (an edit undone and left is not one) */
  function realDraft(x){ return (x.d.keys||[]).some(Boolean)||x.d.json!==JSON.stringify(recipe()); }
  try{
    /* r6-resume: a draft that belongs to a saved design opens through the design (so it stays linked and Save says Update) */
    const wantX=want&&!RENDER?(want==='1'?drafts[0]:drafts.find(d=>d.id===want)):null, dsgId=q.get('design')||(wantX&&wantX.d.link&&wantX.d.link.id)||null;
    if(dsgId){ const op=openDesign(dsgId,q.get('go')==='1'&&!!q.get('design')); designOpen=op.then(ok=>{ if(!ok&&!design) designLost=true; },()=>{ designLost=true; }); const ok=await op;
      if(q.get('saved')==='1') history.replaceState(null,'',location.pathname+'?design='+encodeURIComponent(dsgId));
      const fb=!ok&&!design&&!RENDER&&listDrafts(B.id,cfg.id).find(y=>y.d.link&&y.d.link.id===dsgId);
      if(fb){ await loadDraft(fb); status('Your unsaved changes are back. The saved design could not be opened: reload to try again before saving.',6000); } }   // offline or deleted: the edits are still here
    else if(q.get('preset')){ if(!applyPreset(q.get('preset'))) status('That template is not in this brand kit any more.'); history.replaceState(null,'',location.pathname+(q.get('quick')==='1'?'?quick=1':'')); }
    else if(want){ const x=want==='1'?drafts[0]:drafts.find(d=>d.id===want); if(x) await loadDraft(x); else { history.replaceState(null,'',location.pathname); if(want!=='1') status('That unfinished story is no longer on this '+devWord()+'.'); } }
    else if(q.get('quick')!=='1'){ const real=drafts.filter(realDraft);
      if(real.length){ $('draftTxt').innerHTML=real.length>1?`${real.length} unfinished · <a href="${ROOT}index.html#continueSec">See all</a>`:'Unfinished story here'; $('draftBar').hidden=false; } }
  }catch(err){ status(err.message||'Could not open that.'); }
  syncUI(); paintPager(); fit(); draw(vctx,true); startHistory(); pickDefaultCols(); syncSaveOpts();
  /* r3-save: nothing turns the team on by itself any more; the person chooses on the Save sheet */
  /* photos still waiting from an earlier visit (1.8.0): the page reloaded on the story you were on (after the share sheet, or
     with ?draft=) picks the row up again as it was; anything else (a fresh visit, ?queue=1 from Home) offers or continues it */
  if(QUEUE&&q.get('quick')!=='1'&&!RENDER){ const k=await keptQueue();   // a hidden render frame leaves the waiting photos alone
    if(k){ kept=k;
      const dsg=q.get('design'), here=dsg?dsg===k.m.design:want&&want!=='1'&&!k.m.saved&&(!k.m.draft||k.m.draft===want);
      if(here){ takeQueue(k); qSaved=!!dsg; if(qSaved) offerQueue(k); else { quickReady=true; showReady(false,...queueNote()); } syncQueue(); }
      else if(q.get('queue')==='1'){ history.replaceState(null,'',location.pathname); await continueQueue(k); }
      else offerQueue(k); } }
  /* Quick start (hub): the photos picked on the home page wait in IndexedDB; put them in, as a new draft */
  if(q.get('quick')==='1'){ const qk=quickKey(B.id,cfg.id), fs=await idb.get(qk); idb.del(qk); history.replaceState(null,'',location.pathname);
    if(fs&&fs.length){ photoStyleNow(); if(!PG&&cfg.photos.max){ S.count=Math.min(perPage,Math.max(minPhotos,fs.length)); syncUI(); }
      if(PG) await quickPages(fs);
      else { const t=slotTargets(nextEmpty()); for(let i=0;i<Math.min(fs.length,t.length);i++) await setPhoto(t[i],fs[i]);
        /* the extra photos wait in a row; photos still waiting from an earlier row come after them, so Next photo reaches them
           here instead of a trip back to Home (1.48.0; before, a new row replaced them and one photo hid them until later) */
        if(QUEUE&&slotCount()===1){ const old=await keptQueue(), more=fs.slice(1,QUEUE_MAX), carry=old?old.left:[];
          if(more.length||carry.length){ queue=more.concat(carry); qCarry=carry.length; qTotal=queue.length+1; qPos=1; qSaved=false; await keepFiles(); keepQueue(); } } }
      flush(); if(draftNext) writeDraft(false);   // the picked photos go into the draft now, not after the 800 ms wait: leaving at once keeps them (1.48.0)
      quickReady=true; if(qTotal) showReady(false,...queueNote()); else showReady(fs.length>1); syncQueue(); }
    else status('That photo did not come through. Tap Add a photo or video.'); }
  /* a style that needs no photo, opened fresh: ready as it is, so Save works in one tap (like Quick start) until the first edit */
  else if(noPhotoStyle()&&!design&&!draftId) quickReady=true;
  /* 2.6.0 Same as last time: the layout of the last picture saved here (moved or edited words, stickers, logos, photo looks)
     is kept per tool; a fresh story offers it once, with the new photo. Words and look alone are remembered already (KEY), so
     the banner shows only when the last layout really differs. Paged tools too since 2.7.0; never on a saved design, draft or template. */
  if(!RENDER&&!design&&!want&&!q.get('preset')&&$('draftBar').hidden&&$('queueBar').hidden){ const L=lastLayout();
    if(L&&layoutSig(L)!==layoutSig(nowLayout())){ $('lastTxt').textContent=L.name?'Same layout as “'+L.name+'”?':'Same layout as last time?'; $('lastBar').hidden=false; } }
  /* Save pictures from Saved (1.18.0): assets/render.js opens this page in a hidden frame with ?design=…&render=1 and takes
     each page's picture from here, drawn by the same renderPage() as Save, so the pixels are the same as opening it and saving */
  if(q.get('render')==='1') Studio.renderer={ok:design?design.kind!=='template':!!draftId,missing:cfg.allowSamples?(vidLostN()?[1]:[]):missingPhotos(),pages:pageCount(),W,H,
    async page(pg,max){ await assetsHD(); await saveFonts();   // the same waits as Save
      for(const K of [EXPORT_SCALE,1.5,1]){ if(max&&K>max) continue; const blob=await renderPage(pg,K,true); if(blob) return {blob,K}; } return null; },   // the same steps down as Save
    /* video: a page with a video also comes as its finished MP4; page() is then its cover picture */
    kind:pg=>hasVid()&&VP.pages([pg]).length?'video':'image',
    async video(pg,x){ if(!hasVid()||!VP.pages([pg]).length) return null; await assetsHD(); await saveFonts(); return VP.job(pg).run(x); }};
  /* bsr-board: Board's "Add from Studio" rebuilds this design as Board layers. pieces(pg,K) draws page pg once and cuts it in drawing
     order: the tool's own drawing between two layers is one picture ('pic'), every photo is its file + crop ('photo', not drawn), every
     layer is its own see-through picture with its box ('layer'; a text layer also gives its words, font, size and colour). */
  if(Studio.renderer) Studio.renderer.pieces=async function(pg,K){ await assetsHD(); await saveFonts(); K=K||2;
    const c=document.createElement('canvas'); c.width=Math.round(W*K); c.height=Math.round(H*K); const cx=c.getContext('2d'); if(!cx) return null;
    const t=document.createElement('canvas'); t.width=108; t.height=192; const tx=t.getContext('2d',{willReadFrequently:true}), out=[];
    const blank=()=>{ tx.clearRect(0,0,108,192); tx.drawImage(c,0,0,108,192); const d=tx.getImageData(0,0,108,192).data; for(let i=3;i<d.length;i+=4) if(d[i]>1) return false; return true; };
    const copy=b=>{ let x=0,y=0,w=c.width,h=c.height; if(b){ const pad=40*K; x=Math.max(0,Math.floor(b.x*K-pad)); y=Math.max(0,Math.floor(b.y*K-pad)); w=Math.min(c.width,Math.ceil((b.x+b.w)*K+pad))-x; h=Math.min(c.height,Math.ceil((b.y+b.h)*K+pad))-y; }
      if(w<1||h<1) return null; const o=document.createElement('canvas'); o.width=w; o.height=h; o.getContext('2d').drawImage(c,x,y,w,h,0,0,w,h); return {cv:o,x:x/K,y:y/K,w:w/K,h:h/K}; };
    const clear=()=>{ cx.save(); cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,c.width,c.height); cx.restore(); };
    pieceTap={ cut(){ if(!blank()) out.push({type:'pic',...copy(null)}); clear(); },
      layer(r){ const g=blank()?null:copy(r); if(g) out.push({type:'layer',r:{...r},...g}); clear(); },
      photo(x){ out.push({type:'photo',...x}); } };
    try{ withPage(pg,()=>draw(cx,false,K)); pieceTap.cut(); } finally{ pieceTap=null; freeSharp(); c.width=c.height=0; }
    for(const x of out){
      if(x.cv){ x.blob=await canvasBlob(x.cv,'image/png'); x.cv.width=x.cv.height=0; delete x.cv; }
      if(x.type==='photo'){ const p=x.p; delete x.p; if(!p||!p.img) continue; const im=p.img, iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
        const pc=document.createElement('canvas'); pc.width=iw; pc.height=ih; const px=pc.getContext('2d'); px.drawImage(im,0,0,iw,ih); if(hasFx(p.fx)) photoFx(px,p.fx,0,0,iw,ih);
        Object.assign(x,{...(p.vid&&!p.lost?{vid:{...p.vid}}:{}),iw,ih,zoom:p.zoom||1,ox:p.ox||0,oy:p.oy||0,flip:!!p.flip,blob:await canvasBlob(pc,'image/jpeg',.95)}); pc.width=pc.height=0; } }
    return {W,H,pages:pageCount(),list:out}; };
  Studio.debug={S,reg:()=>reg,recipe,render,stkBuilds:()=>STK_N,syncUI:()=>syncUI(),draftId:()=>draftId,rulesDesign:a=>rulesDesign(a||[]),teamSave:o=>teamSave(o)};   /* r3-save: teamSave for the engine-guard test */   // used by the automated tests
  // web fonts can finish after the first drawing: draw again so the preview uses the right font
  if(document.fonts&&document.fonts.addEventListener) document.fonts.addEventListener('loadingdone',()=>render());
}

/* ---------- Quick start: the hub hands photos to a tool through IndexedDB (too big for the URL) ---------- */
const quickKey=(brand,tool)=>'studio:quick:'+brand+':'+tool;
/* several photos in a row (queue tools): the photos still waiting, kept so leaving or a reload never drops them (1.8.0) */
const queueKey=(brand,tool)=>'studio:queue:'+brand+':'+tool;
/* how many photos a Quick start keeps: up to the tool's max (Collage 9, Carousel 10, Highlight covers 12);
   a one-photo tool with queue (Restock, Photo story) takes up to 10 and makes a story from each, one after the other (1.6.0) */
const QUEUE_MAX=10;
const quickMax=id=>TOOLS[id].multi?(TOOLS[id].max||9):TOOLS[id].queue?QUEUE_MAX:1;
/* ---------- home: continue editing, saved designs + collections, tools ---------- */
/* a day as Studio writes it in names: "24 Oct" (with the year when it is not this year); never the phone's 10/24/2026 */
function dayTag(t){ const d=new Date(t); return d.getDate()+' '+d.toLocaleString('en',{month:'short'})+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''); }
function ago(t){ const s=(Date.now()-new Date(t).getTime())/1000; if(s<60) return 'just now'; if(s<3600) return Math.round(s/60)+' min ago'; if(s<86400) return Math.round(s/3600)+' h ago'; if(s<86400*7) return Math.round(s/86400)+' d ago'; return dayTag(t); }
async function home(){
  const firstRun=!store('studio:welcome')&&!usedBefore();   // a device that never used Studio (checked before anything is stored)
  cloud().catch(()=>{});   /* 2.26.0 faststart: config.js + cloud.js travel while the brand kit loads (the Calendar row waits for them) */
  const B=await useBrand(null,{noFontWait:true}); const $=id=>document.getElementById(id);
  outboxAuto(B.id,{onSent:()=>loadSaved(true)});   // 2.62.0: team saves kept on this device go out by themselves
  /* 2.63.0: Home's "N designs waiting to go to the team" bar (placeholder #obxBar in index.html): Send now, and a sheet with each one */
  let obxSending=false;
  function obxPaint(){ const bar=$('obxBar'); if(!bar) return; const l=outboxWaiting(B.id); bar.hidden=!l.length; if(!l.length) return;
    const n=l.length, bad=l.some(x=>x.err), sign=obxSignInWanted(B.id);   // 3.47.0: kept because the team sign-in ran out
    $('obxTitle').textContent=(n===1?'1 design':n+' designs')+' not sent yet';
    if(!obxSending) $('obxSub').textContent=sign?'The team sign-in ran out on this '+devWord()+'. Sign in and '+(n===1?'it goes':'they go')+' to the team.':bad?'The team has not taken '+(n===1?'it':'one')+'. Tap to see why.':navigator.onLine===false?(n===1?'It goes':'They go')+' to the team when the connection is back.':(n===1?'It goes':'They go')+' to the team by '+(n===1?'itself':'themselves')+', or tap Send now.';
    $('obxGo').disabled=obxSending; $('obxGo').textContent=obxSending?'Sending…':sign?'Sign in':'Send now'; }
  async function obxSend(){ if(obxSending) return;
    if(obxSignInWanted(B.id)){ let ok=false; try{ ok=await ensureMember('Sign in to the team to send what is waiting on this '+devWord()+'.'); }catch(_){} if(!ok) return; obxNeedSignIn(B.id,false); }
    obxSending=true; obxPaint(); $('obxSub').textContent='Sending…';
    let pre='';   // 2.86.0: which one is going, when there are several
    const n=await outboxFlush(B.id,{onItem:(k,t,name)=>{ pre=t>1?'Sending '+k+' of '+t+': “'+name+'”':'Sending “'+name+'”'; $('obxSub').textContent=pre+'…'; },onProgress:x=>{ const w=saveWord(x); $('obxSub').textContent=pre?pre+' · '+w.replace(/^Sending (the )?/,'').replace(/^Saving to the team…$/,'saving…'):w; },onSent:()=>loadSaved(true)});
    obxSending=false; obxPaint(); const left=outboxList(B.id).length;
    if(left) planToast(n?n+' sent. '+left+' still waiting.':navigator.onLine===false?'Still no connection. It stays on this '+devWord()+'.':'It could not be sent yet. It stays on this '+devWord()+'.'); haptic&&haptic(left?'warn':'success'); }
  function obxDetails(){ const l=outboxList(B.id); if(!l.length) return;
    const when=t=>{ const m=Math.round((Date.now()-t)/60000); return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'; };
    const d=dialog(`<div class="dlg-body obx-dlg"><h3>Waiting to go to the team</h3><p class="small">These were saved on this ${devWord()} while the team could not be reached. They go by themselves when the connection is back.</p>
      <ul class="obx-list">${l.map(x=>`<li data-obx="${esc(x.id)}"><span class="obx-n"><b dir="auto">${esc(x.name||'Untitled')}</b><span class="small">${esc((TOOLS[x.tool]&&TOOLS[x.tool].title)||x.tool||'')} · <bdi>${when(x.at)}</bdi>${x.update?' · update':''}</span>${x.err?`<span class="small obx-err">${esc(x.err)}</span>`:''}</span><button type="button" class="link danger" data-obxdel="${esc(x.id)}">Remove</button></li>`).join('')}</ul>
      <div class="dlg-actions"><button type="button" class="mini" id="obxClose">Done</button><button type="button" class="btn" id="obxSendAll">Send now</button></div></div>`);
    d.querySelector('#obxClose').onclick=()=>d.close();
    d.querySelector('#obxSendAll').onclick=()=>{ d.close(); obxSend(); };
    d.querySelectorAll('[data-obxdel]').forEach(b=>b.onclick=()=>{ const id=b.dataset.obxdel, it=outboxList(B.id).find(x=>x.id===id); if(!it) return;
      const c=dialog(`<div class="dlg-body"><h3>Remove “${esc(it.name||'Untitled')}” from this ${devWord()}?</h3><p class="small">It has not reached the team, so the team will not get it. Its draft stays in Continue editing on this ${devWord()}.</p>
        <div class="dlg-actions"><button type="button" class="mini" id="obxNo">Keep it</button><button type="button" class="btn danger" id="obxYes">Remove</button></div></div>`);
      c.querySelector('#obxNo').onclick=()=>c.close();
      c.querySelector('#obxYes').onclick=()=>{ outboxDrop(B.id,id); c.close(); d.close(); if(outboxList(B.id).length) setTimeout(obxDetails,300); }; }); }
  /* 2.68.0: the same designs as cards at the top of Saved ("Not sent yet"), with the cover kept on this device; a tap opens the sheet above */
  const obxUrls=new Map();
  async function obxCards(){ const box=$('svWait'); if(!box) return; const l=outboxWaiting(B.id); box.hidden=!l.length;
    for(const [id,u] of obxUrls) if(!l.some(x=>x.id===id)){ URL.revokeObjectURL(u); obxUrls.delete(id); }
    if(!l.length){ $('svWaitGrid').innerHTML=''; return; }
    for(const x of l) if(!obxUrls.has(x.id)){ try{ const r=await idb.get('outbox:'+x.id); if(r&&r.thumb instanceof Blob&&r.thumb.size) obxUrls.set(x.id,URL.createObjectURL(r.thumb)); }catch(_){} }
    $('svWaitH').textContent=(l.length===1?'1 design':l.length+' designs')+' not sent yet';
    $('svWaitGrid').innerHTML=l.map(x=>{ const u=obxUrls.get(x.id), tn=(TOOLS[x.tool]&&TOOLS[x.tool].title)||x.tool||'';
      return `<div class="sv-card sv-pending" data-obxcard="${esc(x.id)}"><button type="button" class="sv-open" aria-label="${esc(x.name||'Untitled')}, ${esc(tn)}, not sent to the team yet. Tap to send or remove."><span class="sv-thumb">${u?`<img src="${u}" alt="" draggable="false">`:''}<em class="sv-badge sv-wait-b">${ICON.clock||''}${x.err?'Not taken':'Not sent yet'}</em></span><span class="sv-txt" dir="auto"><b class="nm2">${esc(x.name||'Untitled')}</b><span>${esc(tn)}${x.err?' · tap to see why':''}</span></span></button></div>`; }).join(''); }
  if($('svWait')){ obxCards(); document.addEventListener('studio:outbox',obxCards); $('svWaitGrid').addEventListener('click',e=>{ if(e.target.closest('[data-obxcard]')){ haptic&&haptic('tick'); obxDetails(); } }); }
  if($('obxBar')){ obxPaint(); document.addEventListener('studio:outbox',obxPaint); window.addEventListener('online',obxPaint); window.addEventListener('offline',obxPaint);
    $('obxGo').addEventListener('click',obxSend); $('obxInfo').addEventListener('click',obxDetails); }
  const NX=null;   /* 2.4.0: the New Studio look preview was archived (_archive/next-preview); kept as null so old hooks read as off */
  /* saved designs + account: declared first because the search can read them before the team list has loaded */
  let all=[], cols=[], filter='all', tagF=[], findQ='', me=null, member=false, owner=false, loading=null, loadedFor=undefined, C=null, cloudNote='', loadRun=0, slowT=0;   // cloudNote: the offline / slow note on show (1.46.0)
  const SORTS={recent:'Recent',oldest:'Oldest',name:'Name A to Z'};
  let sortBy=SORTS[store('studio:savedSort')]?store('studio:savedSort'):'recent', loaded=false;
  let sel=null, shown=[];   // sel: the designs ticked in select mode (null = not selecting); shown: the Saved page's list right now
  const urls={}, urlAt={}, toolName=t=>(TOOLS[t]||{}).title||t, colName=id=>(cols.find(c=>c.id===id)||{}).name||'';
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hubToast=(msg,undo,label,ms)=>{   /* label: the button's word (default Undo; 2.88.0); ms: how long it stays (default 5 s; 2.93.0) */
    let t=document.getElementById('hubToast'); if(!t){ t=document.createElement('div'); t.id='hubToast'; t.className='toast'; t.setAttribute('role','status'); }
    /* 3.34.0: with a sheet open (a modal dialog) everything behind it is inert, so the toast and its Undo live in the top sheet */
    const host=[...document.querySelectorAll('dialog[open]')].filter(x=>{ try{ return x.matches(':modal'); }catch(_){ return true; } }).pop()||document.body;
    if(t.parentNode!==host) host.appendChild(t);
    t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button type="button" class="toast-btn">'+esc(label||'Undo')+'</button>':''}`; t.hidden=false; t.style.pointerEvents='auto';
    clearTimeout(t._h); t._h=setTimeout(()=>{ t.hidden=true; },ms||5000); if(undo) t.querySelector('button').onclick=()=>{ t.hidden=true; undo(); }; };
  window.addEventListener('studio:updated',()=>hubToast('Studio has been updated.',()=>location.reload(),'Reload',15000));   /* 2.93.0 */
  /* Your tools: only the tools pinned on this device, each a small tile with its icon; every tool is in All tools */
  const quickTools=()=>Object.entries(TOOLS).filter(([,t])=>t.quick).sort((a,b)=>(a[1].qi||9)-(b[1].qi||9));
  /* a photo-first tool (Restock, Photo story, Collage) has a camera button on its row: one tap opens the phone's camera or photos,
     then the tool opens with the photo in. The file input sits inside the label, so the picker opens straight away. */
  const quickInput=(id,t)=>`<input type="file" class="sr-only" accept="image/*,.heic,.heif" data-quick="${id}"${t.multi||t.queue?' multiple':''}>`;
  /* "2 waiting" (1.13.0): photos waiting in that tool's row (queue tools), counted by queueWaiting() below; calm, not a button */
  const waitN={}, waitTag=id=>waitN[id]?`<em class="wait-tag" title="${waitN[id]===1?'1 photo':waitN[id]+' photos'} still waiting">${waitN[id]}<span class="wt-w"> waiting</span></em>`:'';
  const rowHref=id=>toolPage(id)+(waitN[id]?'?queue=1':'');   // 1.22.0: a row with photos waiting continues them in one tap
  function paintWaitTags(){ document.querySelectorAll('.tool-item[data-id],.lib-row[data-id]').forEach(row=>{ const b=row.querySelector('.ttxt b,.tile-ic'); if(!b) return; const old=b.querySelector('.wait-tag'), h=waitTag(row.dataset.id);
    if(old) old.remove(); if(h) b.insertAdjacentHTML('beforeend',h);
    const go=row.querySelector('a.tool-row,a.lib-open'); if(go) go.setAttribute('href',rowHref(row.dataset.id)); }); }
  /* bsr-home (3.54.0): a tool is a small tile (its icon, the name under it). A photo-first tool keeps its camera: press and hold
     the tile (or its context menu / the camera that shows when the tile is focused with a keyboard) opens Quick start */
  const TIP_VISITS=5, tipSeen=(+store('studio:tileTipN')||0)+1; if(tipSeen<=TIP_VISITS+1) store('studio:tileTipN',tipSeen);   /* 3.62.0: the hold tip leaves by itself after five visits */
  const toolRow=(id,t,i)=>`<div class="tool-item${t.quick?' has-cam':''}" data-id="${id}" style="--i:${i}"><a class="tool-row tool-tile" href="${rowHref(id)}"${t.quick?` aria-describedby="tileTipSr"`:''}><span class="tile-ic">${toolIc(id)}${waitTag(id)}</span><span class="tile-name">${esc(t.title)}</span></a>${t.quick?`<label class="row-cam tile-cam" title="${esc(t.title)} from a photo"><span class="sr-only">${esc(t.title)} from a photo</span>${ICON.camera}${quickInput(id,t)}</label>`:''}</div>`;
  function paintTools(){
    const pins=homePins(), n=Object.keys(TOOLS).length;
    $('toolGrid').innerHTML=(pins.length?pins.map((id,i)=>toolRow(id,TOOLS[id],i)).join(''):'<p class="pin-empty">No tools pinned yet. Tap the star on one in <b>All tools</b>.</p>')+'<span class="sr-only" id="tileTipSr">Press and hold to start from a photo</span>';
    $('allToolsSub').textContent=pins.length>=n?'All '+n+' tools are pinned':n+' tools · tap a star to pin one here';
    const tip=$('tileTip'); if(tip) tip.hidden=!!store('studio:tileTip')||tipSeen>TIP_VISITS||!pins.some(id=>TOOLS[id].quick);
  }
  /* the Quick start sheet a long press opens: take or pick a photo (the label holds the file input, so one tap opens the picker), or open the tool */
  let qsAt=0;
  function openQuick(id){ const t=TOOLS[id]; if(!t||!t.quick||Date.now()-qsAt<900) return; qsAt=Date.now(); haptic('tick');
    if(!store('studio:tileTip')){ store('studio:tileTip',1); const tip=$('tileTip'); if(tip) tip.hidden=true; }
    const d=dialog(`<div class="fab-menu qs-menu"><p class="fab-h" id="qsH">${esc(t.title)}</p><label class="fab-item" style="--i:2"><span class="fi-ic">${ICON.camera}</span><span class="fi-txt"><b>From ${t.multi||t.queue?'photos':'a photo'}</b><span>${esc(t.quick)}</span></span>${quickInput(id,t)}</label><a class="fab-item" href="${rowHref(id)}" style="--i:1"><span class="fi-ic">${ICON.next}</span><span class="fi-txt"><b>Open ${esc(t.title)}</b><span>${esc(t.blurb)}</span></span></a></div><button type="button" class="fab fab-x" aria-label="Close">${ICON.plus}</button>`,'fab-dlg qs-dlg');
    d.setAttribute('aria-labelledby','qsH'); d.dataset.quick=id;
    d.querySelector('.fab-x').onclick=()=>d.close(); d.addEventListener('click',e=>{ if(e.target===d) d.close(); });
    d.querySelector('a.fab-item').addEventListener('click',()=>useTool(id)); }
  { const grid=$('toolGrid'); let lp=null;
    const end=()=>{ if(lp){ clearTimeout(lp.t); lp=null; } };
    grid.addEventListener('pointerdown',e=>{ const a=e.target.closest('a.tool-tile'), it=a&&a.closest('.tool-item.has-cam'); if(!it||e.button>0) return; end();
      lp={x:e.clientX,y:e.clientY,fired:false,t:setTimeout(()=>{ if(!lp) return; lp.fired=true; a.dataset.held='1'; openQuick(it.dataset.id); },480)}; });
    grid.addEventListener('pointermove',e=>{ if(lp&&!lp.fired&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10) end(); });
    ['pointerup','pointercancel','pointerleave'].forEach(k=>grid.addEventListener(k,()=>{ if(lp&&!lp.fired) end(); else lp=null; }));
    grid.addEventListener('click',e=>{ const a=e.target.closest('a.tool-tile'); if(!a) return; if(a.dataset.held){ delete a.dataset.held; e.preventDefault(); return; } const it=a.closest('.tool-item'); if(it) useTool(it.dataset.id); });
    /* Android's long press and the keyboard's context-menu key: the same Quick start, never the browser's link menu */
    grid.addEventListener('contextmenu',e=>{ const it=e.target.closest('.tool-item.has-cam'); if(!it) return; e.preventDefault(); end(); openQuick(it.dataset.id); }); }
  paintTools();
  /* 2.21.0: the tools grid view is gone; Home's tools are always a list (an old stored choice is forgotten) */
  try{ localStorage.removeItem('studio:toolsView'); }catch(_){}
  /* a photo picked in any Quick start button (home or search) goes to its tool through IndexedDB */
  document.addEventListener('change',async e=>{ const inp=e.target, id=inp&&inp.dataset&&inp.dataset.quick; if(!id||!TOOLS[id]) return; const fs=[...(inp.files||[])]; inp.value=''; if(!fs.length) return;
    const lbl=inp.closest('label'); if(lbl) lbl.classList.add('busy');
    const ok=await idb.put(quickKey(B.id,id),fs.slice(0,quickMax(id)));
    if(ok===null&&!(await idb.get(quickKey(B.id,id)))){ if(lbl) lbl.classList.remove('busy'); hubToast('That photo could not be opened here. Open the tool and add it there.'); return; }
    store('studio:lastQuick',id);
    if(window.StudioSearch) await StudioSearch.close();   // picked from the search: let it close (and its Back entry go) first
    location.href=toolPage(id)+'?quick=1'; });
  addEventListener('pageshow',()=>document.querySelectorAll('label.busy').forEach(l=>l.classList.remove('busy')));   // back button from the tool
  /* All tools: every tool in its group, with a star to pin or unpin it (this device only) */
  const pinBtn=id=>{ const on=getPins().includes(id), t=esc(TOOLS[id].title); return `<button type="button" class="pin-btn" data-pin="${id}" aria-pressed="${on}" aria-label="${on?'Unpin '+t+' from home':'Pin '+t+' to home'}">${on?ICON.starFill:ICON.star}</button>`; };
  function togglePin(id,fromSearch){ const on=setPin(id,!getPins().includes(id));
    paintTools(); paintLib(id); if(!fromSearch){ haptic('tick'); if(window.StudioSearch) StudioSearch.refresh(); } return on; }   // the search updates its own star
  /* All tools: the pinned tools first ("On your home", in their home order, each with a drag handle), then every other tool
     in its group. Press and drag the handle to change the order on the home screen; on a keyboard the arrow keys move it. */
  /* a tool that starts from photos gets the Home row's camera here too (pinned ones have it on Home): one tap to pick, like Home */
  const libCam=(id,t)=>`<label class="row-cam lib-cam" title="${esc(t.title)} from ${t.multi||t.queue?'photos':'a photo'}"><span class="sr-only">${esc(t.title)} from ${t.multi||t.queue?'photos':'a photo'}</span>${ICON.camera}${quickInput(id,t)}</label>`;
  const libRow=(id,t,pinned,i,n)=>`<div class="lib-row${pinned?' pinned':''}" data-id="${id}"><a class="lib-open" href="${rowHref(id)}">${toolIc(id)}<span class="ttxt"><b>${esc(t.title)}${waitTag(id)}</b><span>${esc(t.blurb)}</span></span></a>${t.quick&&!pinned?libCam(id,t):''}${pinBtn(id)}${pinned?`<button type="button" class="drag-h" data-drag="${id}" aria-label="Move ${esc(t.title)}: place ${i+1} of ${n}. Drag, or use the arrow keys." aria-describedby="libPinHint">${ICON.grip}</button>`:''}</div>`;
  function libHtml(){ const pins=getPins(); let last=null, h='';
    if(pins.length) h+=`<h4 class="tgroup" id="libPinH">On your home</h4>${pins.length>1?'<p class="lib-hint" id="libPinHint">Drag the dots to change the order.</p>':''}<div class="lib-pins" role="group" aria-labelledby="libPinH">${pins.map((id,i)=>libRow(id,TOOLS[id],true,i,pins.length)).join('')}</div>`;
    Object.entries(TOOLS).filter(([id])=>!pins.includes(id)).forEach(([id,t])=>{ if(t.group!==last&&TOOL_GROUPS[last=t.group]) h+=`<h4 class="tgroup">${esc(TOOL_GROUPS[t.group])}</h4>`; h+=libRow(id,t,false); });
    return h; }
  /* redraw the open sheet; the star you tapped (or the handle you moved) keeps focus, the star does its little pop */
  function paintLib(popId,focusSel){ const box=document.querySelector('dialog[open] .lib-list'); if(!box) return;
    const had=popId&&document.activeElement&&document.activeElement.closest&&document.activeElement.closest(`[data-pin="${popId}"]`);
    box.innerHTML=libHtml();
    if(popId){ const b=box.querySelector(`[data-pin="${popId}"]`); if(b){ b.classList.add('pop'); if(had) b.focus({preventScroll:true}); } }
    if(focusSel) box.querySelector(focusSel)?.focus({preventScroll:true}); }
  function pinsChanged(){ haptic('tick'); paintTools(); if(window.StudioSearch) StudioSearch.refresh(); }
  function openLibrary(){
    const d=dialog(`<div class="dlg-body lib"><div class="lib-head"><h3>All tools</h3><button type="button" class="mini" id="libDone">Done</button></div><p class="small">Tap a star to pin a tool to Home.</p><div class="lib-list">${libHtml()}</div></div>`,'lib-dlg');
    const list=d.querySelector('.lib-list');
    d.querySelector('#libDone').onclick=()=>d.close();
    list.addEventListener('click',e=>{ const b=e.target.closest('[data-pin]'); if(b) togglePin(b.dataset.pin); const o=e.target.closest('a.lib-open'); if(o) useTool(o.closest('.lib-row').dataset.id); });
    list.addEventListener('keydown',e=>{ const h=e.target.closest('[data-drag]'); if(!h||!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault();
      const id=h.dataset.drag, i=getPins().indexOf(id), to=i+(e.key==='ArrowUp'?-1:1); if(to<0||to>=getPins().length) return;
      movePin(id,to); pinsChanged(); paintLib(null,`[data-drag="${id}"]`); });
    /* drag: the row follows the finger; the others slide out of the way; letting go puts it in its new place */
    let drag=null;
    list.addEventListener('pointerdown',e=>{ const h=e.target.closest('[data-drag]'); if(!h||e.button>0) return; e.preventDefault();
      const row=h.closest('.lib-row'), rows=[...list.querySelectorAll('.lib-pins .lib-row')], from=rows.indexOf(row);
      const tops=rows.map(r=>r.getBoundingClientRect().top), step=rows.length>1?tops[1]-tops[0]:row.offsetHeight;
      drag={id:h.dataset.drag,row,rows,from,to:from,y:e.clientY,cy:e.clientY,s0:d.scrollTop,step,pid:e.pointerId,moved:false};
      try{ h.setPointerCapture(e.pointerId); }catch(_){}
      row.classList.add('dragging'); list.classList.add('sorting'); haptic('tick'); edgeScroll(); });
    /* 1.46.0: with many pinned tools the list is taller than the sheet: holding a row near the sheet's top or bottom edge scrolls it */
    function edgeScroll(){ if(!drag) return; const r=d.getBoundingClientRect(), E=64, y=drag.cy;
      const v=y<r.top+E?-Math.ceil((r.top+E-y)/5):y>r.bottom-E?Math.ceil((y-(r.bottom-E))/5):0;
      if(v){ const was=d.scrollTop; d.scrollTop+=Math.max(-16,Math.min(16,v)); if(d.scrollTop!==was) place(); }
      requestAnimationFrame(edgeScroll); }
    list.addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.pid) return; drag.cy=e.clientY; place(); });
    function place(){ if(!drag) return;
      const dy=drag.cy-drag.y+(d.scrollTop-drag.s0); if(Math.abs(dy)>3) drag.moved=true;
      const n=drag.rows.length, min=-drag.from*drag.step, max=(n-1-drag.from)*drag.step, y=Math.max(min-12,Math.min(max+12,dy));
      drag.row.style.transform=`translateY(${y}px)`;
      const to=Math.max(0,Math.min(n-1,drag.from+Math.round(y/drag.step)));
      if(to!==drag.to){ drag.to=to; haptic('tick');
        drag.rows.forEach((r,i)=>{ if(r===drag.row) return; const shift=drag.from<to&&i>drag.from&&i<=to?-drag.step:drag.from>to&&i<drag.from&&i>=to?drag.step:0; r.style.transform=shift?`translateY(${shift}px)`:''; }); } }
    const drop=e=>{ if(!drag||e.pointerId!==drag.pid) return; const g=drag; drag=null; list.classList.remove('sorting');
      if(g.to!==g.from){ movePin(g.id,g.to); pinsChanged(); paintLib(null,null); }
      else { g.rows.forEach(r=>{ r.style.transform=''; }); g.row.classList.remove('dragging'); } };
    list.addEventListener('pointerup',drop); list.addEventListener('pointercancel',drop);
    list.addEventListener('lostpointercapture',drop);
  }
  $('allTools').onclick=openLibrary; $('allTools').querySelector('.tile-ic').innerHTML=toolIc('all');
  /* bc-hub: Series has one door on Home, next to the tools (its row on Templates is gone) */
  { const sb=$('serBtn'); if(sb){ sb.innerHTML=toolIc('series')+'<span>Series</span>'; sb.onclick=e=>{ if(e.metaKey||e.ctrlKey||e.shiftKey) return; e.preventDefault(); haptic('tick'); openSeries(null); }; } }
  /* the + button (bottom corner, in thumb reach): start from a photo, or a new design */
  /* the photo-first tool used last on this device gets a small "Last time" tag (the order never changes) */
  const lastTag=id=>store('studio:lastQuick')===id?' <em class="fi-tag">Last time</em>':'';
  function openNew(){
    if(PLAN_ON&&!planView.hidden&&curView()==='ideas'){ haptic('tick'); newIdea('text'); return; }   /* r6-ideas: on the Ideas tab the + opens New idea directly */
    if(PLAN_ON&&!planView.hidden&&curView()==='calendar'&&calApi&&calApi.newPost){ haptic('tick'); if(calApi.newPost()) return; }   /* r6: on the Calendar tab the + plans a post */
    const q=quickTools().filter(([,t])=>(t.qi||9)<=3), fab=$('fab');   // the three photo tools; Carousel and Highlight covers are in All tools
    const d=dialog(`<div class="fab-menu"><p class="fab-h" id="fabH">Start from a photo</p>${q.map(([id,t],i)=>`<label class="fab-item" style="--i:${q.length-i+1}">${toolIc(id)}<span class="fi-txt"><b>${esc(t.title)}${lastTag(id)}</b><span>${esc(t.quick)}</span></span>${quickInput(id,t)}</label>`).join('')}<span class="fab-sep" aria-hidden="true"></span>${PLAN_ON?`<button type="button" class="fab-item" data-new-idea style="--i:2"><span class="fi-ic new">${IDEA_SVG}</span><span class="fi-txt"><b>New idea</b><span>Text, link, picture or voice</span></span></button>`:''}${TOOLS.create?`<a class="fab-item" href="${toolPage('create')}" style="--i:1"><span class="fi-ic new">${ICON.plus}</span><span class="fi-txt"><b>New design</b><span>Blank page</span></span></a>`:''}<button type="button" class="fab-more" data-fab-more style="--i:0">More tools ›</button></div><button type="button" class="fab fab-x" aria-label="Close">${ICON.plus}</button>`,'fab-dlg');
    d.setAttribute('aria-labelledby','fabH'); fab.setAttribute('aria-expanded','true'); haptic('tick');
    d.querySelector('.fab-x').onclick=()=>d.close();
    d.querySelector('[data-fab-more]').onclick=()=>{ d.close(); openLibrary(); };
    { const ni=d.querySelector('[data-new-idea]'); if(ni) ni.addEventListener('click',()=>d.close()); }
    d.addEventListener('click',e=>{ if(e.target===d) d.close(); });   // the clear space around the menu
    d.addEventListener('close',()=>fab.setAttribute('aria-expanded','false'));
  }
  $('fab').onclick=openNew;
  /* photos shared from the phone's gallery (Share → Studio, installed app on Android): sw.js keeps them in IndexedDB and
     opens the hub with ?shared=<n>; the same menu as + asks which tool to start, then hands them over like Quick start */
  async function openShared(n){
    history.replaceState(null,'',location.pathname+location.hash);
    const got=n>0?await idb.get('studio:shared'):null, fs=got&&got.files||[];
    if(!fs.length){ hubToast('That photo did not come through. Share it again, or tap + to pick it.'); return; }
    const q=quickTools().filter(([,t])=>t.qi), urls=fs.slice(0,4).map(f=>{ try{ return URL.createObjectURL(f); }catch(_){ return ''; } });   // the five photo tools; Offer's, New place's and Cinematic's cameras are in All tools
    const many=fs.length>1, use=t=>!many?t.quick:t.multi?'Uses '+(fs.length>(t.max||9)?'the first ':'all ')+Math.min(fs.length,t.max||9)+' photos':t.queue?'A story from each, '+Math.min(fs.length,QUEUE_MAX)+' in a row':'Uses the first photo';
    const d=dialog(`<div class="fab-menu share-menu"><div class="share-head"><span class="share-pics" aria-hidden="true">${urls.map((u,i)=>u?`<img alt="" src="${u}" style="--i:${i}" onerror="this.remove()">`:'').join('')}</span><span class="fi-txt"><b id="shareH">${many?fs.length+' photos are in':'Your photo is in'}</b><span>Pick what to make</span></span></div>${q.map(([id,t],i)=>`<button type="button" class="fab-item" data-share="${id}" style="--i:${q.length-i}">${toolIc(id)}<span class="fi-txt"><b>${esc(t.title)}${lastTag(id)}</b><span>${esc(use(t))}</span></span></button>`).join('')}<span class="fab-sep" aria-hidden="true"></span><button type="button" class="fab-item" data-share-asset style="--i:0"><span class="fi-ic">${ICON.photo}</span><span class="fi-txt"><b>Team assets</b><span>${many?'Logos or cut-outs for the team':'A logo or cut-out for the team'}</span></span></button></div><button type="button" class="fab fab-x" aria-label="Close">${ICON.plus}</button>`,'fab-dlg share-dlg');
    d.setAttribute('aria-labelledby','shareH'); d.tabIndex=-1; d.focus(); haptic('tick');   // no focus ring on the first choice
    d.querySelector('.fab-x').onclick=()=>d.close();
    let picked=false;   // closed without a choice: the photo waits on Home as "Your photo is in" (1.48.0: before, only after a reload)
    d.addEventListener('close',()=>{ setTimeout(()=>urls.forEach(u=>u&&URL.revokeObjectURL(u)),400); if(!picked) setTimeout(sharedWaiting,60); });
    d.querySelector('.share-menu').addEventListener('click',async e=>{ const b=e.target.closest('[data-share]'); if(!b) return; const id=b.dataset.share;
      b.classList.add('busy'); picked=true;
      const ok=await idb.put(quickKey(B.id,id),fs.slice(0,quickMax(id)));
      if(ok===null&&!(await idb.get(quickKey(B.id,id)))){ b.classList.remove('busy'); picked=false; hubToast('That photo could not be opened here. Open the tool and add it there.'); return; }
      idb.del('studio:shared'); store('studio:lastQuick',id);
      location.href=toolPage(id)+'?quick=1'; });
    /* 3.24.0: or keep it for the team: the library opens straight on the add flow; the photo is used up only once something
       was added, so closing the library without adding brings back the "Your photo is in" row */
    d.querySelector('[data-share-asset]').addEventListener('click',async()=>{ picked=true; d.close(); let n=0;
      try{ (await lazy('teamassets',{css:1,global:'StudioTeamAssets'})).open({brand:B.id,mode:'manage',video:true,files:fs,
        onAdded:r=>{ n+=r.length; idb.del('studio:shared'); },onClose:()=>{ if(!n) sharedWaiting(); }}); }
      catch(_){ sharedWaiting(); hubToast('Team assets did not open. Check your connection.'); } });
  }
  { const sh=new URLSearchParams(location.search).get('shared'); if(sh!==null) openShared(+sh||0); else sharedWaiting(); }
  /* a shared photo whose pick-a-tool sheet was closed without a choice stays in IndexedDB: Home offers it again (1.3.0) */
  async function sharedWaiting(){ const bar=$('sharedBar'); if(!bar) return;
    const got=await idb.get('studio:shared'), fs=got&&got.files||[]; if(!fs.length){ bar.hidden=true; return; }
    let u=''; try{ u=URL.createObjectURL(fs[0]); }catch(_){}
    const pic=$('sharedPic'); if(u) pic.src=u; else pic.parentElement.hidden=true;
    $('sharedTxt').textContent=fs.length>1?fs.length+' photos are in':'Your photo is in';
    bar.hidden=false;
    $('sharedGo').onclick=()=>{ bar.hidden=true; if(u) URL.revokeObjectURL(u); openShared(fs.length); };
    $('sharedX').onclick=()=>{ bar.hidden=true; idb.del('studio:shared'); if(u) URL.revokeObjectURL(u); hubToast('Forgot the shared photo.'); }; }
  /* photos still waiting in Restock or Photo story (several shops in a row, left before the last one): a row like the shared
     photo's, "2 photos still waiting", Continue opens the tool on the next one; ✕ clears them (1.8.0) */
  let qwSeq=0;   // read again when you come back to Home (1.48.0): the rows are swapped in once read, so two reads never double them
  async function queueWaiting(){ const seq=++qwSeq, found=[];
    for(const [id,t] of Object.entries(TOOLS).filter(([,t])=>t.queue).reverse()){
      const k=queueKey(B.id,id), w=await idb.get(k); if(!w||!w.files||!w.files.length) continue;
      const m=(await idb.get(k+':pos'))||{pos:1}, left=w.files.slice(Math.max(0,(m.pos||1)-1)); if(!left.length){ idb.del(k); idb.del(k+':pos'); continue; }
      found.push([id,t,k,left]); }
    if(seq!==qwSeq) return;
    document.querySelectorAll('.queue-wait').forEach(e=>{ const i=e.querySelector('img'); if(i&&i.src.startsWith('blob:')) URL.revokeObjectURL(i.src); e.remove(); });
    Object.keys(waitN).forEach(id=>{ waitN[id]=0; });
    for(const [id,t,k,left] of found){
      waitN[id]=left.length;
      let u=''; try{ u=URL.createObjectURL(left[0]); }catch(_){}
      const n=left.length, el=document.createElement('div'); el.className='install shared-wait queue-wait'; el.setAttribute('role','region'); el.setAttribute('aria-label','Photos still waiting for '+t.title); el.dataset.queue=id;
      el.innerHTML=`<a class="qw-go" href="${toolPage(id)}?queue=1"><span class="install-ic" aria-hidden="true">${u?`<img alt="" src="${u}">`:''}</span><span class="install-txt"><b>${n===1?'1 photo still waiting':n+' photos still waiting'}</b><span>${esc(t.title)} · tap to continue</span></span><span class="qw-chev" aria-hidden="true">${ICON.next}</span></a><button type="button" class="mini icon" aria-label="Clear the ${n===1?'photo':n+' photos'} waiting for ${esc(t.title)}">✕</button>`;
      el.querySelector('button').onclick=()=>{ el.remove(); idb.del(k); idb.del(k+':pos'); waitN[id]=0; paintWaitTags(); if(u) URL.revokeObjectURL(u); hubToast(devWord()==='phone'?'Cleared. The photos are still in your phone’s photos.':'Cleared. Your photo files are not touched.'); };
      const at=$('sharedBar'); if(at) at.after(el); else { const h=document.querySelector('header'); if(h) h.after(el); } }
    paintWaitTags(); }
  queueWaiting();
  /* What's New: a dot on the button until this version's notes have been opened */
  const wn=$('wnBtn'); if(wn){ const fresh=store('studio:seenVersion')!==VERSION; wn.classList.toggle('has-new',fresh); wn.setAttribute('aria-label',fresh?"What's new (new update)":"What's new"); }
  const fv=$('footVer'); if(fv) fv.textContent='Studio '+VERSION;
  const ft=$('footDev'); if(ft) ft.textContent=devWord();
  /* a friendly line above the title, by the time of day on this phone */
  document.body.classList.add('hub-first'); setTimeout(()=>document.body.classList.remove('hub-first'),1500);   /* 2.5.0: the look preview's rise-in runs once, when Studio opens */
  const hello=$('hello'); if(hello){ const hr=new Date().getHours(); hello.textContent=hr>=5&&hr<12?'Good morning':hr>=12&&hr<17?'Good afternoon':'Good evening';
    const dt=document.createElement('span'); dt.className='hello-date'; dt.textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'}); hello.append(dt); }
  /* two places: Home, and the Saved page (#saved: its own history entry, so the phone's Back button returns home).
     The bottom bar (phone) lights the one you're on; its highlight is sized from the tab itself, so icon and label sit in its middle. */
  const tabs=[...document.querySelectorAll('.hubbar a')], pill=document.querySelector('.hubbar .pill');
  /* three places since 1.0.0: Home, Templates (#templates) and Saved (#saved); each page has its own Back entry */
  const VIEWS={home:'homeView',templates:'templatesView',saved:'saved'};
  /* calendar (mega): a fourth page, only with the "team" preview on; its section is made here so with the flag off nothing is added */
  if(!$('calendarView')){   /* calendar: permanent since 2.2.0 (was the team preview) */ const s=document.createElement('section'); s.id='calendarView'; s.className='cal-view'; s.setAttribute('aria-label','Calendar'); s.hidden=true; $('templatesView').after(s); VIEWS.calendar='calendarView'; }
  /* bsr-series (3.57.0): #series (every series) and #series/<id> (one series), a page like Templates; drawn by assets/series.js (lazy) */
  if(!$('seriesView')){ const s=document.createElement('section'); s.id='seriesView'; s.setAttribute('role','main'); s.setAttribute('aria-label','Series'); s.hidden=true; $('templatesView').after(s); VIEWS.series='seriesView'; }
  /* bc-work: #unfinished, every unfinished piece of work (assets/unfinished.js, lazy) */
  let ufApi=null, ufReady=false;
  if(!$('unfinishedView')){ const s=document.createElement('section'); s.id='unfinishedView'; s.setAttribute('role','main'); s.setAttribute('aria-label','Unfinished work'); s.hidden=true; $('templatesView').after(s); VIEWS.unfinished='unfinishedView'; }
  /* 4.0 brand kit: #brand, the brand guidelines + the working parts of the kit (assets/brandkit.js, lazy), a page like Series */
  let bkApi=null, bkWant=null;
  if(!$('brandView')){ const s=document.createElement('section'); s.id='brandView'; s.setAttribute('role','main'); s.setAttribute('aria-label','Brand kit'); s.hidden=true; $('templatesView').after(s); VIEWS.brand='brandView'; }
  /* 2.4.0 Plan (preview flag "plan"): Ideas (#ideas) and Goals (#goals) sit next to the calendar, one tab strip on top of the three */
  const PLAN_ON=true;   /* 2.4.1: Ideas and Goals are permanent (owner); was the preview flag "plan" */
  try{ localStorage.removeItem('studio:flag:plan'); }catch(_){}
  if(PLAN_ON) [['ideas','Ideas'],['goals','Goals']].forEach(([v,l])=>{ if($(v+'View')) return; const s=document.createElement('section'); s.id=v+'View'; s.className='cal-view plan-view '+v+'-view'; s.setAttribute('aria-label',l); s.hidden=true; $('calendarView').after(s); VIEWS[v]=v+'View'; });
  /* 2.18.0 (owner): Calendar · Ideas · Goals are one page with swipeable tabs at the top (like a profile's tabs). The three pages are panes
     side by side in one scroll-snap track (#planView): swipe or tap a tab, an underline follows the finger, and every pane stays drawn,
     so switching is instant and old text never sits on top of new. The floating tab strip above the bar is gone. */
  const PLAN_ORDER=['calendar','ideas','goals'];
  const planView=(()=>{ const sh=document.createElement('section'); sh.id='planView'; sh.className='plan-shell'; sh.hidden=true; sh.setAttribute('aria-label','Plan');
    sh.innerHTML=`<header class="pv-head"><button type="button" class="sp-back pv-back" aria-label="Back to home">${ICON.back||'‹'}</button><div class="st-bar pv-tabs" role="tablist" aria-label="Plan">${[['calendar','Calendar'],['ideas','Ideas'],['goals','Goals']].map(([k,l])=>`<button type="button" class="st-tab pv-tab" role="tab" id="pvt-${k}" aria-controls="${k}View" aria-selected="false" tabindex="-1" data-plan-tab="${k}"><span class="st-l">${l}</span></button>`).join('')}<i class="st-ind" aria-hidden="true"></i></div></header><div class="st-track pv-track"></div>`;
    const tr=sh.querySelector('.pv-track'); PLAN_ORDER.forEach(k=>{ const el=$(k+'View'); if(!el) return; el.hidden=false; el.classList.add('st-pane','pv-pane'); el.setAttribute('role','tabpanel'); el.setAttribute('aria-labelledby','pvt-'+k); el.tabIndex=-1; tr.appendChild(el); });
    $('templatesView').after(sh); return sh; })();
  const planTabsUi=swipeTabs({bar:planView.querySelector('.pv-tabs'),track:planView.querySelector('.pv-track'),onChange:(i,how)=>{ if(how!=='swipe') return; const v=PLAN_ORDER[i]; haptic('tick'); planShown(v); }});
  planView.querySelector('.pv-back').onclick=()=>goHome();
  const curView=()=>!$('saved').hidden?'saved':$('templatesView')&&!$('templatesView').hidden?'templates':!$('seriesView').hidden?'series':!$('unfinishedView').hidden?'unfinished':!$('brandView').hidden?'brand':!planView.hidden?PLAN_ORDER[planTabsUi.index()]:'home';
  const onSaved=()=>curView()==='saved';
  const hashView=()=>location.hash==='#saved'?'saved':/^#series(\/|$)/.test(location.hash)?'series':location.hash==='#unfinished'?'unfinished':/^#brand(\/|$)/.test(location.hash)?'brand':location.hash==='#templates'&&$('templatesView')?'templates':location.hash==='#calendar'&&$('calendarView')?'calendar':location.hash==='#ideas'&&$('ideasView')?'ideas':location.hash==='#goals'&&$('goalsView')?'goals':'home';
  function setTab(v){ if(PLAN_VIEWS.includes(v)||v==='unfinished'||v==='brand') v='home';   // the Plan pages (calendar, ideas, goals) sit under Home
    tabs.forEach(a=>a.setAttribute('aria-current',String(a.dataset.tab===v)));
    const on=tabs.find(a=>a.dataset.tab===v); if(on&&pill&&on.offsetWidth) placePill(on); }
  /* 2.5.2 (owner: the highlight "goes outside of the box and back"): no springy overshoot any more. The highlight stretches toward the
     new tab (its leading edge first), then the trailing edge catches up, like a drop of liquid; it never leaves its slot's box. */
  let pillAt=null, pillT=0;
  function placePill(on){ const x=on.offsetLeft, w=on.offsetWidth, y=on.offsetTop, h=on.offsetHeight;
    const set=(px,pw,tr)=>{ pill.style.transition=tr; pill.style.width=pw+'px'; pill.style.height=h+'px'; pill.style.transform=`translate(${px}px,${y}px)`; };
    clearTimeout(pillT);
    if(!pillAt||reduce()||Math.abs(pillAt.x-x)<1){ set(x,w,'none'); void pill.offsetWidth; pill.style.transition=''; pillAt={x,w}; return; }
    const a=pillAt, L=Math.min(a.x,x), R=Math.max(a.x+a.w,x+w), E='cubic-bezier(.4,0,.2,1)';
    set(L,R-L,`transform .2s ${E},width .2s ${E}`);
    pillT=setTimeout(()=>set(x,w,'transform .26s cubic-bezier(.2,.8,.2,1),width .26s cubic-bezier(.2,.8,.2,1)'),170);
    pillAt={x,w}; }
  addEventListener('resize',()=>{ pillAt=null; const on=tabs.find(a=>a.getAttribute('aria-current')==='true'); if(on&&pill) placePill(on); });
  /* ---------- r6-nav: the hub remembers where you are (view, Templates category, Saved collection, scroll) so Back from a design, a tool or a page
     lands on exactly that. Opening a collection in Templates or Saved is its own Back step (full list first, then Home). ---------- */
  const HUBKEEP=['sv-col','tpl-cat'];
  let svAllY=0, restoring=false, snapT=0;
  const hubSnap=()=>{ const v=curView(), s={v,y:Math.round(scrollY)}; if(v!=='home') s.hy=Math.round(homeY);
    if(filter!=='all') s.f=filter; if(tagF.length) s.t=tagF; if(svAllY) s.fy=Math.round(svAllY);
    if(typeof tplApi!=='undefined'&&tplApi){ s.tp=tplApi.cat; s.ty=Math.round(tplApi.allY||0); }
    if(PLAN_VIEWS.includes(v)){ const p=$(v+'View'); s.py=p?Math.round(p.scrollTop):0; } return s; };
  const snapKey=()=>'studio:hub:'+(location.hash||'#');
  function saveSnap(){ if(restoring) return; const s=hubSnap();
    try{ sessionStorage.setItem(snapKey(),JSON.stringify(s)); sessionStorage.setItem('studio:view',location.hash||''); }catch(_){}
    if(NAV.quiet()){ try{ history.replaceState(Object.assign({},history.state,{hub:s}),''); }catch(_){} } }
  const snapSoon=()=>{ if(!snapT) snapT=setTimeout(()=>{ snapT=0; saveSnap(); },200); };
  addEventListener('scroll',snapSoon,{passive:true,capture:true}); addEventListener('pagehide',saveSnap);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) saveSnap(); });
  /* put the scroll place back once the content has drawn: keep trying for up to 1.5 s, and give up the moment the person touches the page */
  function restoreScroll(s){ const tgt=PLAN_VIEWS.includes(s.v)?$(s.v+'View'):null, want=(tgt?s.py:s.y)||0; if(!(want>0)) return;
    restoring=true; let stable=0, touched=false; const t0=performance.now(), evs=['touchstart','wheel','keydown','pointerdown'], stop=()=>{ touched=true; };
    evs.forEach(ev=>addEventListener(ev,stop,{once:true,passive:true,capture:true}));
    const at=()=>tgt?tgt.scrollTop:scrollY, max=()=>tgt?tgt.scrollHeight-tgt.clientHeight:document.documentElement.scrollHeight-innerHeight;
    const done=()=>{ restoring=false; evs.forEach(ev=>removeEventListener(ev,stop,true)); saveSnap(); };
    const step=()=>{ if(touched) return done();
      if(max()>=want-1){ if(tgt) tgt.scrollTop=want; else scrollTo(0,want); stable=Math.abs(at()-want)<2?stable+1:0; if(stable>=20) return done(); }
      if(performance.now()-t0>1500){ const m=Math.min(want,Math.max(0,max())); if(tgt) tgt.scrollTop=m; else scrollTo(0,m); return done(); }
      requestAnimationFrame(step); };
    requestAnimationFrame(step); }
  /* a collection chosen on Saved: its own history entry. Back (phone or the top-left button) shows the full list again at the same place. */
  function svColBack(){ filter='all'; tagF=[]; paintPage(); const y=svAllY; svAllY=0; scrollTo(0,y); requestAnimationFrame(()=>scrollTo(0,y)); }
  /* bsr-saved: f = the folder ('all' or 'f:<name>'), t = the tags chosen (a tag, a list, null = every tag); a folder or a tag chosen is one Back step */
  function setFilter(f,t){ t=t===undefined?tagF:[].concat(t||[]); if(f===filter&&t.join('\n')===tagF.join('\n')) return; const was=filter==='all'&&!tagF.length; filter=f; tagF=t; const now=filter==='all'&&!tagF.length;
    if(was&&!now){ svAllY=scrollY; NAV.push('sv-col',svColBack); } else if(!was&&now){ svAllY=0; NAV.drop('sv-col'); }
    paintPage(); }
  /* leaving the page for another tab: the entries of an open collection go quietly, so the tab's own Back entry is the one on top */
  function dropViewLayers(){ if(NAV.has('sv-col')){ filter='all'; tagF=[]; svAllY=0; NAV.drop('sv-col'); } if(NAV.has('tpl-cat')) NAV.drop('tpl-cat'); }
  /* a link tapped while a menu or sheet is open: close them first (in step), then go; so Back from the page lands on the hub itself */
  document.addEventListener('click',e=>{ if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    const a=e.target.closest&&e.target.closest('a[href]'); if(!a||a.target||a.hasAttribute('download')||a.origin!==location.origin||(a.pathname===location.pathname&&a.hash)) return;
    if(!NAV.depth()||HUBKEEP.includes(NAV.top())) return; e.preventDefault(); NAV.go(a.href,HUBKEEP); });   /* bubble phase: a handler that already took the click (press and hold, search) wins */
  let homeY=0;
  /* bc-hub: a header is part of the page until something scrolls under it; then it gets a soft veil that fades out (never a hard edge) */
  function veil(){ const b=document.querySelector('.tp-bar'); document.body.toggleAttribute('data-scrolled',scrollY>2);
    if(b&&b.offsetParent) b.toggleAttribute('data-stuck',scrollY>2&&b.getBoundingClientRect().top<=(parseFloat(getComputedStyle(b).top)||0)+1); }
  { let q=0; addEventListener('scroll',()=>{ if(!q) q=requestAnimationFrame(()=>{ q=0; veil(); }); },{passive:true}); }
  function showView(v){ const was=curView(); setTab(v); if(v!=='saved'&&sel) endSelect(true); if(v===was) return;
    if(was==='saved') closeFind(true);
    if(was==='home') homeY=scrollY;
    if(was==='unfinished'&&ufApi) ufApi.leave();
    Object.entries(VIEWS).forEach(([k,id])=>{ if(PLAN_VIEWS.includes(k)) return; const el=$(id); if(el) el.hidden=k!==v; });
    const plan=PLAN_VIEWS.includes(v); planView.hidden=!plan; if(plan) planTabsUi.go(PLAN_ORDER.indexOf(v),PLAN_VIEWS.includes(was)&&!reduce());
    document.body.classList.toggle('on-saved',v==='saved'); document.body.classList.toggle('on-templates',v==='templates'); document.body.classList.toggle('on-series',v==='series'); document.body.classList.toggle('on-unfinished',v==='unfinished'); document.body.classList.toggle('on-brand',v==='brand'); document.body.classList.toggle('on-calendar',v==='calendar'); document.body.classList.toggle('on-plan',PLAN_VIEWS.includes(v));
    window.scrollTo({top:v==='home'?homeY:0,behavior:'instant'});
    if(v==='saved'){ paintPage(); const h=$('savedH'); h.setAttribute('tabindex','-1'); h.focus({preventScroll:true}); }
    if(v==='templates') showTemplates();
    if(v==='series') showSeries();   /* bsr-series */
    if(v==='brand') showBrand();   /* 4.0 */
    if(v==='unfinished'&&ufReady) showUnfinished();   /* bc-work */
    snapSoon();
    veil(); if(plan){ planWarm(v); return planShow(v); } }
  const planShow=v=>v==='calendar'?showCalendar():v==='ideas'?showIdeas():showGoals();
  /* a swipe settled on another pane: the address follows (Back still lands on Home) and that pane refreshes (no redraw if nothing changed) */
  function planShown(v){ if(v==='calendar') calToday=false; document.body.classList.toggle('on-calendar',v==='calendar'); NAV.idle(()=>{ try{ history.replaceState({sp:1},'','#'+v); }catch(_){} }); planShow(v); }
  /* keep all three panes ready: once the plan page is open, the other two are drawn in the background (one after the other, when idle) */
  let planWarmed=false;
  function planWarm(first){ if(planWarmed) return; planWarmed=true; const rest=PLAN_ORDER.filter(k=>k!==first), idle=window.requestIdleCallback||(f=>setTimeout(f,300));
    const next=()=>{ const k=rest.shift(); if(!k) return; idle(()=>{ Promise.resolve(planShow(k)).catch(()=>{}).then(next); },{timeout:1200}); };
    setTimeout(next,350); }
  /* from Home a page gets its own Back entry; going from one page to the other replaces it, so Back always lands on Home */
  function openView(v){ if(curView()===v) return; dropViewLayers(); NAV.idle(()=>{ try{ if(curView()!=='home'&&history.state&&history.state.sp) history.replaceState({sp:1},'','#'+v); else history.pushState({sp:1},'','#'+v); }catch(_){} showView(v); }); }   /* r3-nav: after any layer's step has gone */
  function openSaved(){ openView('saved'); }
  function goHome(){ if(curView()==='home'){ window.scrollTo({top:0,behavior:reduce()?'auto':'smooth'}); return; }
    if(sel) endSelect(true);   // r3-nav
    dropViewLayers();   /* r6-nav */
    NAV.idle(()=>{ if(history.state&&history.state.sp) history.back(); else { try{ history.replaceState(null,'',location.pathname+location.search); }catch(_){} showView('home'); } }); }
  addEventListener('popstate',()=>{ const want=hashView(); if(want!==curView()) showView(want); else if(want==='series'&&serApi&&(serIdNow()||null)!==(serApi.id||null)) showSeries(); });   /* bsr-series: list ↔ one series */
  tabs.forEach(a=>a.addEventListener('click',e=>{ e.preventDefault(); haptic('tick'); if(a.dataset.tab==='home') goHome(); else openView(a.dataset.tab); }));
  document.addEventListener('click',e=>{ const a=e.target.closest('[data-see-all]'); if(a){ e.preventDefault(); openSaved(); } });
  $('savedBack').onclick=()=>{ if(sel) return endSelect(); if(NAV.has('sv-col')) return NAV.back(); goHome(); };   /* r6-nav: from a collection, Back is the full list first */
  /* ---------- Templates (assets/templates.js): every ready-made start in one place, by kind, with real previews.
     Tool presets (brand kit `presets`: a tool with a style and words), Create templates (brand kit `create.templates`) and the
     team's own templates (Saved designs of kind "template"). A tap starts it at once. Previews: assets/thumbs/<brand>/tpl/<id>.jpg ---------- */
  /* 3.33.0: an occasion whose dates have passed (National Day in December) goes after the everyday groups; in season it stays first.
     A pack with no dates (always loaded) keeps its place. */
  const catPack=id=>((B&&B.packList)||[]).find(p=>p.templateCat&&p.templateCat.id===id);
  const offSeason=c=>{ const p=catPack(c.id); return !!(p&&[].concat(p.dates||[]).length&&!packSeason(p)); };
  const PACK_CATS=((B&&B.templateCats)||[]).filter(c=>c&&c.id&&c.label);
  /* bsr-tpl (3.55.0): Templates uses Saved's fixed folders as its chips; categories that are not folders (packs, seasons, Highlights,
     Reels, old style collections) are tags (Filter). A pack out of season is a Past tag. */
  const TPL_LBL={highlight:'Highlights',reels:'Reels'};
  const tplPastTags=()=>new Set(PACK_CATS.filter(offSeason).map(c=>normText(c.label)));
  const tplIsPast=t=>pastMonthTag(t)||tplPastTags().has(normText(t));
  const fmtOfShape=sh=>sh==='circle'?'cover':sh==='post'?'post':sh==='square'?'square':'story';
  const tplAt=o=>tplPlace(B,Object.assign({catLabel:TPL_LBL[o.cat]},o));
  /* a pack's category (the occasion banner, the brand kit) → the All page filtered by that pack's tag */
  const tplCatWant=cat=>{ const c=PACK_CATS.find(x=>x.id===cat); return c?'all\n'+c.label:cat; };
  const tplMore=id=>{ const d=all.find(x=>'team:'+x.id===id); if(d) designSheet(d); };   /* bc-work: ⋯ on a team template's card */
  const tplThumb=id=>`${ROOT}assets/thumbs/${B.id}/tpl/${id}.jpg`;
  const toolShape=t=>t==='highlight'?'circle':t==='carousel'?'post':'story';
  const TPL_SIZE={story:'Story',post:'Post',square:'Square'};
  /* Reels (brand kit `reels`): video templates the Video editor opens. Title, line and length come from each reel.json, fetched the
     first time Templates opens and kept in memory; a reel whose file will not load is left out without a message. */
  const reelIds=()=>((B.reels||[]).map(r=>r&&r.id).filter(Boolean));
  const reelMeta={};
  const reelBase=id=>`${ROOT}brands/${B.id}/reels/${encodeURIComponent(id)}/`;
  const reelHuman=id=>{ const w=String(id).replace(/[-_]+/g,' ').trim(); return w.charAt(0).toUpperCase()+w.slice(1); };
  function loadReels(){
    return Promise.all(reelIds().filter(id=>!(id in reelMeta)).map(id=>fetch(reelBase(id)+'reel.json').then(r=>r.ok?r.json():null).catch(()=>null).then(m=>{ reelMeta[id]=m&&m.title?m:null; })));
  }
  const reelDur=m=>{ const n=Math.round(+(m&&m.duration)); return n>0?n:0; };
  function reelEntries(){
    return reelIds().filter(id=>reelMeta[id]).map(id=>{ const m=reelMeta[id];
      return {id:'r:'+id,...tplAt({cat:'reels',folder:m.folder,tool:'video',format:'story'}),title:m.title,sub:String(m.sub||'').replace(/\s*·\s*\d+(?:\.\d+)?\s*s\s*$/,''),dur:reelDur(m),video:true,thumb:tplThumb('reel-'+id),shape:'story',href:toolPage('video')+'?reel='+encodeURIComponent(id),keys:'reel reels video template'}; });
  }
  function tplKit(){   /* the brand kit's own templates (no team ones) */
    const out=[];
    (B.presets||[]).forEach(p=>{ if(!TOOLS[p.tool]) return; const sh=p.shape||toolShape(p.tool); out.push({id:'p:'+p.id,...tplAt({cat:p.cat||'story',folder:p.folder,tags:p.tags,tool:p.tool,format:fmtOfShape(sh)}),title:p.label,sub:p.sub||TOOLS[p.tool].title,thumb:tplThumb(p.id),shape:p.shape||toolShape(p.tool),href:toolPage(p.tool)+'?preset='+encodeURIComponent(p.id),badge:p.badge||'',keys:TOOLS[p.tool].title}); });
    if(TOOLS.create) ((B.create&&B.create.templates)||[]).forEach(d=>{ const hl=d.layout==='highlight';
      out.push({id:'t:'+d.id,...tplAt({cat:d.cat||(hl?'highlight':d.size==='post'?'post':'story'),folder:d.folder,tags:d.tags,tool:'create',format:hl?'cover':d.size||'story'}),title:d.label,sub:d.sub||(hl?'Cover':TPL_SIZE[d.size]||'Story')+(d.pages>1?' · '+d.pages+' pages':'')+' · Create',thumb:tplThumb(d.id),shape:hl?'circle':d.size==='post'?'post':d.size==='square'?'square':'story',href:toolPage('create')+'?tpl='+encodeURIComponent(d.id),badge:d.badge||''}); });
    return out; }
  function tplEntries(){ const out=tplKit();
    const team=()=>all.filter(d=>d.kind==='template').map(d=>{ const p=pl(d);   // bsr-tpl: its folder + tags, like Saved
      return {id:'team:'+d.id,team:true,folder:p.folder,tags:p.tags,title:d.name,sub:toolName(d.tool),thumb:urls[d.thumb_path]||null,shape:toolShape(d.tool),href:toolPage(d.tool)+'?design='+encodeURIComponent(d.id)}; });
    /* 2.32.3: team templates left Saved in 2.32.0, so nothing signed their covers any more; sign them here before the list is built */
    const need=[...new Set(all.filter(d=>d.kind==='template'&&d.thumb_path&&!urls[d.thumb_path]).map(d=>d.thumb_path))];
    const covers=need.length?getCloud().then(c=>c.fileUrls(need)).then(u=>{ Object.assign(urls,u||{}); Object.keys(u||{}).forEach(k=>{ urlAt[k]=Date.now(); }); }).catch(()=>{}):null;
    if(TOOLS.video&&reelIds().length) return Promise.all([loadReels(),covers]).then(()=>out.concat(reelEntries(),team()));
    return covers?covers.then(()=>out.concat(team())):out.concat(team()); }
  /* ---------- calendar (mega): content calendar behind the "team" preview (assets/calendar.js + calendar.css, lazy). Home gets one quiet
     row (the way in; "Posting today: <title>" when something is due today); the page is #calendar; search lists it. ---------- */
  let calApi=null, calToday=false, calReady=false, calPend=false;   // calReady: Home has finished setting up (a #calendar link opens after it)
  async function showCalendar(){
    const root=$('calendarView'); if(!root) return; if(!calReady){ calPend=true; return; }
    const today=calToday; calToday=false;
    try{
      await calLib();
      calApi.show({today});
    }catch(_){ root.innerHTML='<div class="sv-note" style="margin:16px"><div class="sn-txt"><b>The calendar did not open</b><p>Check your connection and try again.</p></div><button type="button" class="btn slim" id="calRetry">Try again</button></div>'; const r=root.querySelector('#calRetry'); if(r) r.onclick=showCalendar; }
  }
  /* the calendar module, started once (the calendar page and Home's Post button share it) */
  async function calLib(){
    const Cal=await lazy('calendar',{css:1}), root=$('calendarView');
    if(!calApi) calApi=Cal.init({openIdea:PLAN_ON?id=>openIdea(id):null,ideaIcon:IDEA_SVG,root,brand:B.id,tabs:'',shell:true,esc,haptic,store,icons:ICON,dialog,toast:hubToast,onBack:()=>goHome(),onPosted:()=>{ calHome(); },makeHref:(t,qs)=>TOOLS[t]?toolPage(t)+'?'+qs:null,
        cloud:getCloud, member:async()=>{ if(!loaded||!member){ await loadSaved(); } return member; }, signIn:async()=>{ const ok=await ensureMember(); if(ok) loadSaved(true); return ok; },
        netDown:e=>netDown(e), who:{author:()=>window.StudioWho?StudioWho.author():(whoRead().name||'').trim()||null,ask:   /* who.js may still be loading: read the stored name meanwhile, or a fast save lost its author */ async o2=>(await whoLib()).ask(o2)}});
    if(window.StudioWho===undefined) whoLib().catch(()=>{});
    return calApi;
  }
  const calOpen=today=>{ calToday=!!today; if(curView()==='calendar'){ showCalendar(); } else openView('calendar'); };
  /* 2.5.0 speed: the Calendar row and the Ideas / Goals chips are already in index.html as placeholders (no jump when they fill in),
     the last numbers paint at once from this device (studio:home:plan:<brand>), and ONE parallel fetch (this month's calendar, ideas,
     goals) refreshes them; it starts as soon as the team sign-in is known, next to the saved designs, not after them. */
  const PLANK='studio:home:plan:'+B.id; let planRun=null;
  const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  function calRowEl(){
    let row=$('calRow'); if(!row){ const at=$('homeView').querySelector('.hub-sec'); if(!at) return null; row=document.createElement('section'); row.id='calRow'; row.className='hub-sec cal-home'; row.setAttribute('aria-label','Calendar'); at.before(row); }   /* first thing on Home (2.2.0) */
    if(!row.dataset.wired){ row.dataset.wired='1'; row.addEventListener('click',e=>{ const pb=e.target.closest('.cal-home-post'); if(pb){ haptic('tick'); if(pb.dataset.make) makeNowHome(pb.dataset.id,pb.dataset.day); else postNowHome(pb.dataset.id,pb.dataset.day); return; } if(e.target.closest('.cal-home-row')){ haptic('tick'); calOpen(true); } }); }
    return row; }
  /* swap one piece only when it changed, with a soft fade (never a jump: the box keeps its size) */
  /* compared by the HTML it was made from (data-h), never by outerHTML: the fade class made every refresh look "changed", so the row faded again and again (owner: "the calendar flickers") */
  const swapIn=(old,html,where,parent)=>{ if(old&&old.dataset.h===html) return; const t=document.createElement('div'); t.innerHTML=html; const el=t.firstElementChild; el.dataset.h=html;
    const fade=old&&!old.classList.contains('hs-skel')?false:!reduce();   // only the first fill (placeholder → content) fades; later changes just change
    if(old) old.replaceWith(el); else parent.insertAdjacentElement(where,el);
    if(fade&&old){ el.classList.add('hs-in'); el.addEventListener('animationend',()=>el.classList.remove('hs-in'),{once:true}); } };
  function paintCalRow(row,list){ const t=list&&list[0], more=list&&list.length>1?(list.length-1)+' more':'';   /* 3.62.0: the title has its own line and direction; time and count sit under it (mixed on one line, an Arabic title scrambled the count) */
    swapIn(row.querySelector('.cal-home-row'),`<button type="button" class="cal-home-row${t?' today':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 10h18"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/></svg><span class="ch-txt"><b dir="auto">${t?esc(t.title||'Untitled'):'Calendar'}</b>${t?'<small>'+['Posting today',t.at?'<bdi>'+esc(nxTime(t.at))+'</bdi>':'',more].filter(Boolean).join(' · ')+'</small>':''}</span></button>`,'afterbegin',row);
    /* 2.8.0: Post now, when today's next item has a design: a quiet outlined pill at the row's end (the row itself still opens the calendar) */
    const rb=row.querySelector('.cal-home-row'), pill=row.querySelector('.cal-home-post'), want=t&&t.id&&(t.dz||t.status!=='posted'), mk=want&&!t.dz;   // 2.84.0: no design yet → Make
    if(rb&&rb.parentElement===row){ const ln=document.createElement('div'); ln.className='cal-home-line'; rb.before(ln); ln.appendChild(rb); }   // the row button and its pill share one box, so the pill sits inside the button's edges
    row.classList.toggle('has-post',!!want); row.classList.toggle('has-make',!!mk);
    if(!want){ if(pill) pill.remove(); }
    else{ const h=mk?`<button type="button" class="cal-home-post cal-home-make" data-make="1" data-id="${esc(t.id)}" data-day="${esc(t.day||'')}" aria-label="Make the design: ${esc(t.title||'Untitled')}">${ICON.pencil||ICON.plus}<span>Make</span></button>`
        :`<button type="button" class="cal-home-post" data-id="${esc(t.id)}" data-day="${esc(t.day||'')}" aria-label="Post now: ${esc(t.title||'Untitled')}">${ICON.share}<span>Post</span></button>`;
      if(!pill||pill.dataset.h!==h){ const tp=document.createElement('div'); tp.innerHTML=h; const el=tp.firstElementChild; el.dataset.h=h; if(pill) pill.replaceWith(el); else if(rb) rb.after(el); } } }
  async function makeNowHome(id,day){ try{ await calLib(); await window.StudioCalendar.makeNow({id,day}); }catch(_){ hubToast('Could not open Make. Check your connection and try again.'); } }   /* 2.84.0 */
  async function postNowHome(id,day){ try{ await calLib(); await window.StudioCalendar.postNow({id,day}); }catch(_){ hubToast('Could not open Post now. Check your connection and try again.'); } }
  /* r6: "2 new" when teammates added ideas I have not opened, else "4 ideas" (not posted yet) */
  const ideaLine=c=>c.ideaNew?'<bdi>'+c.ideaNew+'</bdi> new':c.ideaN?'<bdi>'+c.ideaN+'</bdi> idea'+(c.ideaN===1?'':'s'):'';
  function paintMini(row,ideaTxt,goal){ if(!PLAN_ON) return; let mini=row.querySelector('.plan-mini'); if(!mini){ mini=document.createElement('div'); mini.className='plan-mini'; row.appendChild(mini); }
    mini.removeAttribute('aria-hidden');   /* 2.91.0: the loading skeleton is hidden from screen readers; the filled buttons are not */
    /* 2.5.0 (owner: no sideways scroll): three equal tiles that always fit; the count sits on a small second line */
    const html=`<button type="button" class="plan-chip" data-plan-go="ideas">${IDEA_SVG}<span class="pc-t"><b>Ideas</b>${ideaTxt?`<em>${ideaTxt}</em>`:''}</span></button><button type="button" class="plan-chip" data-plan-go="goals">${GOAL_SVG}<span class="pc-t"><b>Goals</b>${goal?`<em><bdi>${goal}</bdi></em>`:''}</span></button>`;
    if(mini.dataset.h===html) return; mini.dataset.h=html; mini.innerHTML=html; }
  /* 2.11.0 reminders (assets/remind.js, lazy): only while Settings → "Remind me about planned posts" is on (per device, off by default) */
  const remindOn=()=>{ try{ return localStorage.getItem('studio:remind')==='1'; }catch(_){ return false; } };
  let remindToday=null;
  async function remindSync(today){ if(today) remindToday=today; if(!remindOn()||!remindToday) return;
    try{ (await lazy('remind')).sync({items:remindToday,brand:B.id,brandName:B.name||'Studio',esc,time:nxTime,url:location.href.split('#')[0].split('?')[0],post:postNowHome}); }catch(_){} }
  const remindSub=()=>{ let blocked=false; try{ blocked='Notification' in window&&Notification.permission==='denied'; }catch(_){} return remindOn()&&blocked?'Notifications are blocked in the browser. You still get the badge and notes in Studio.':'A note before today’s planned posts'; };
  async function remindSet(on){ try{ if(on) localStorage.setItem('studio:remind','1'); else localStorage.removeItem('studio:remind'); }catch(_){}
    if(on){ try{ if(!navigator.webdriver&&'Notification' in window&&Notification.permission==='default') await Notification.requestPermission(); }catch(_){} remindSync(); }
    else{ try{ if(window.StudioRemind) window.StudioRemind.off(); else if(navigator.clearAppBadge) navigator.clearAppBadge().catch(()=>{}); }catch(_){} } }
  async function calHome(){
    if(!$('homeView')) return; const row=calRowEl(); if(!row) return;
    const now=new Date(), k=dayKey(now), m=k.slice(0,7);
    if(!row.dataset.painted){ row.dataset.painted='1'; const c=store(PLANK)||{};   // the last numbers, at once
      paintCalRow(row,c.day===k?c.today:null); paintMini(row,ideaLine(c),c.month===m?c.goal||'':''); row.classList.remove('is-skel'); }
    if(!member) return;
    if(planRun) return planRun;
    planRun=(async()=>{ try{
      const Cl=C||await getCloud(); if(!Cl||!Cl.calendar) return;
      const last=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(), safe=p=>p?p.catch(()=>null):Promise.resolve(null);
      const [cal,ids,km]=await Promise.all([safe(Cl.calendar(B.id,{from:m+'-01',to:m+'-'+String(last).padStart(2,'0')})),PLAN_ON&&Cl.ideas?safe(Cl.ideas(B.id)):null,PLAN_ON&&Cl.kpiMonths?safe(Cl.kpiMonths(B.id,m,m)):null]);
      const c=store(PLANK)||{};
      if(cal){ const today=cal.filter(x=>x.day===k&&x.status!=='posted').sort((p,q)=>(p.at||'99').localeCompare(q.at||'99')).map(x=>({id:x.id,day:x.day,dz:(x.design_ids||[]).length?1:0,title:x.title,at:x.at,f:x.format||null}));   /* 2.21.0 home2: f = format */ paintCalRow(row,today); c.day=k; c.today=today.slice(0,5); remindSync(today); }
      if(ids){ const me=String(whoRead().name||'').trim().toLowerCase(), open=ids.filter(x=>x.stage!=='posted');   /* r6 (owner): the Ideas tile says something, like Goals does */
        c.ideaN=open.length; c.ideaNew=open.filter(x=>'seen_at' in x&&x.seen_at==null&&String(x.author||'').trim().toLowerCase()!==me).length; delete c.inbox; delete c.ideas; }
      if(km&&cal){ const t=km[0]&&km[0].targets||{}, posted=cal.filter(x=>x.status==='posted'), keyK=['post','story','reel'].find(q=>+t[q]>0);
        c.goal=keyK?posted.filter(x=>(x.format||'post')===keyK).length+'/'+t[keyK]+' '+(keyK==='story'?'stories':keyK+'s'):''; c.month=m; }
      paintMini(row,ideaLine(c),c.month===m?c.goal||'':''); store(PLANK,c);
    }catch(_){} finally{ setTimeout(()=>{ planRun=null; },0); } })();
    return planRun;
  }

  /* ---------- 2.4.0 Plan (flag "plan"): Ideas board (assets/ideas.js) and monthly Goals (assets/kpis.js), lazy like the calendar.
     Both get the same context: cloud, member, dialogs, the saved designs, a design picker and Add to calendar. ---------- */
  document.addEventListener('click',e=>{ const b=e.target.closest('[data-plan-tab],[data-plan-go]'); if(!b||!PLAN_ON) return; const v=b.dataset.planTab||b.dataset.planGo; if(v===curView()) return; haptic('tick');
    if(b.dataset.planTab&&PLAN_VIEWS.includes(curView())) return planSwitch(v);
    if(v==='calendar') calOpen(false); else openView(v); });
  /* 2.5.0: Calendar ↔ Ideas ↔ Goals glide: the tab pill slides to the new tab and the page slides in from the side it lives on
     (View Transitions where the phone has them, a CSS slide otherwise; none with reduced motion). The new page has up to 700 ms to draw. */
  /* 2.18.0: a tab tap slides the track to that pane (the underline rides along); no View Transition, so nothing is snapshotted on top */
  function planSwitch(v){ planTabsUi.go(PLAN_ORDER.indexOf(v),!reduce()); planShown(v); }
  /* 2.23.0: ideas with something new for me (new idea, or replies by others since I last opened it) put a small count on the Ideas tab */
  const planUnread=n=>{ const t=$('pvt-ideas'); if(!t) return; let b=t.querySelector('.st-badge'); if(!n){ if(b) b.remove(); return; } if(!b){ b=document.createElement('em'); b.className='st-badge'; t.appendChild(b); } b.textContent=n>9?'9+':String(n); b.setAttribute('aria-label',n+' with something new'); };
  const planCtx=(v)=>({root:$(v+'View'),brand:B.id,esc,haptic,store,icons:ICON,dialog,toast:hubToast,onBack:()=>goHome(),tabs:'',shell:true,onUnread:planUnread,
    cloud:getCloud, member:async()=>{ if(!loaded||!member){ await loadSaved(); } return member; }, signIn:async()=>{ const ok=await ensureMember(); if(ok) loadSaved(true); return ok; },
    netDown:e=>netDown(e), who:{author:()=>window.StudioWho?StudioWho.author():(whoRead().name||'').trim()||null},
    designs:async()=>{ if(!loaded) await loadSaved(); return all; }, shapeOf,
    thumbs:async ps=>{ ps=[...new Set((ps||[]).filter(Boolean))]; const need=ps.filter(p=>!urls[p]); if(need.length){ try{ const c=await getCloud(); Object.assign(urls,await c.fileUrls(need)); }catch(_){} } const o={}; ps.forEach(p=>{ if(urls[p]) o[p]=urls[p]; }); return o; },
    pickDesign:async o2=>{ const Cal=await lazy('calendar',{css:1}); const c=await getCloud(); if(!loaded) await loadSaved(); return Cal.pick({brand:B.id,cloud:c,dialog,esc,icons:ICON,designs:all,urls,...(o2||{})}); },
    plan:o2=>planDesign(o2), makeHref:(t,qs)=>TOOLS[t]?toolPage(t)+'?'+qs:null, designHref:d=>toolPage(d.tool)+'?design='+encodeURIComponent(d.id), toolName});
  let ideasApi=null, goalsApi=null;
  async function ideasLib(){ lazyCss('calendar'); const I=await lazy('ideas',{css:1}); if(!ideasApi) ideasApi=I.init(planCtx('ideas')); return ideasApi; }
  async function goalsLib(){ lazyCss('calendar'); const K=await lazy('kpis',{css:1}); if(!goalsApi) goalsApi=K.init(planCtx('goals')); return goalsApi; }
  const planFail=(root,fn,what)=>{ root.innerHTML=`<div class="sv-note" style="margin:16px"><div class="sn-txt"><b>${what} did not open</b><p>Check your connection and try again.</p></div><button type="button" class="btn slim" data-plan-retry>Try again</button></div>`; root.querySelector('[data-plan-retry]').onclick=fn; };
  async function showIdeas(){ const root=$('ideasView'); if(!root) return; if(!calReady){ calPend=true; return; } try{ (await ideasLib()).show(); }catch(_){ planFail(root,showIdeas,'Ideas'); } }
  async function showGoals(){ const root=$('goalsView'); if(!root) return; if(!calReady){ calPend=true; return; } try{ (await goalsLib()).show(); }catch(_){ planFail(root,showGoals,'Goals'); } }
  /* quick capture from anywhere on the hub: the + menu, search, Home's Ideas button. mode: 'text' | 'voice' | 'image' | 'link' */
  /* 2.24.0: search opens an idea's sheet, or the calendar on that day's week */
  async function openIdea(id){ if(curView()!=='ideas') openView('ideas'); try{ const a=await ideasLib(); if(a&&a.open) a.open(id); }catch(_){} }
  async function openCalDay(day){ if(curView()!=='calendar') openView('calendar'); try{ await calLib(); if(calApi&&calApi.show) setTimeout(()=>calApi.show({day}),60); }catch(_){} }
  async function newIdea(mode,text){ try{ (await ideasLib()).capture({mode:mode||'text',text}); }catch(err){ hubToast('Ideas did not open: '+(err.message||err)); } }
  document.addEventListener('click',e=>{ if(e.target.closest('[data-new-idea]')){ e.preventDefault(); haptic('tick'); newIdea('text'); } });

  /* ---------- review (mega): approvals and comments behind the "team" preview (assets/review.js + review.css, lazy). Hooks: svCard chip, paint(),
     the design menu rows, and the Save sheet's "Send for review". With the flag off none of it runs and nothing is added. ---------- */
  const RV_LABEL={in_review:'In review',approved:'Approved',changes:'Changes asked'};
  const rvChip=d=>d.review&&RV_LABEL[d.review]?`<em class="rv-chip st-${d.review}" title="${esc(RV_LABEL[d.review]+(d.review_by?' · '+d.review_by:''))}">${RV_LABEL[d.review]}</em>`:'';
  const rvWho=()=>{ try{ const r=JSON.parse(localStorage.getItem('studio:who')); return {name:String((r&&r.name)||'').trim(),owner:!!(r&&r.owner)}; }catch(_){ return {name:'',owner:false}; } };
  const rvLib=()=>lazy('review',{css:1});
  lazyCss('review');   // the chips and Home row need the styles before the script
  const rvCtx=()=>({brand:B.id,cloud:getCloud,esc,haptic,dialog,toast:hubToast,ago,designs:()=>all,ask:whoLib,
    thumb:async p=>{ if(!p) return null; if(urls[p]) return urls[p]; const c=await getCloud(); const u=await c.fileUrl(p); if(u) urls[p]=u; return u; },
    refresh:()=>{ paint(); loadSaved(true); }});
  const rvRows=(dsg,row)=>dsg.kind==='template'?'':(dsg.review==='in_review'?'':row('rvsend',ICON.send||ICON.check,dsg.review==='changes'?'Send for review again':'Send for review'))+row('rvcom',ICON.more,'Comments');
  async function rvAct(act,dsg){ try{ const R=await rvLib(); if(act==='rvcom') R.openDesign(rvCtx(),dsg); else{ await R.send(rvCtx(),dsg.id); hubToast('Sent “'+dsg.name+'” for review.'); } }catch(err){ hubToast('Could not do that: '+(err.message||err)); } }
  function rvHome(){
    if(!$('homeView')||!loaded||!member) return;
    let row=$('rvRow'); const at=$('savedRow'); if(!at) return;
    const me=rvWho(), waiting=me.owner?all.filter(d=>d.review==='in_review').length:0;
    const notes=me.name?all.filter(d=>d.author===me.name&&(d.review==='approved'||d.review==='changes')&&d.review_by&&d.review_by!==me.name&&String(store('studio:rvSeen:'+d.id))!==d.review+'|'+d.review_at).slice(0,2):[];
    if(!row&&!waiting&&!notes.length) return;   // nothing to show: nothing is added
    if(!row){ row=document.createElement('section'); row.id='rvRow'; row.className='hub-sec rv-home'; row.setAttribute('aria-label','Reviews'); at.after(row);
      row.addEventListener('click',async e=>{ const n=e.target.closest('[data-rv]'); if(!n) return; haptic('tick'); const k=n.dataset.rv;
        if(k==='queue'){ try{ (await rvLib()).queue(rvCtx()); }catch(_){} return; }
        const d=all.find(x=>x.id===n.dataset.id); if(!d) return; store('studio:rvSeen:'+d.id,d.review+'|'+d.review_at);
        if(k==='read'){ try{ (await rvLib()).openDesign(rvCtx(),d); }catch(_){} } rvHome(); }); }
    const tick='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    row.hidden=!waiting&&!notes.length;
    row.innerHTML=(waiting?`<button type="button" class="rv-home-row" data-rv="queue">${tick}<span class="ch-txt"><b><bdi>${waiting}</bdi> waiting for your review</b></span></button>`:'')
      +notes.map(d=>`<div class="rv-note st-${d.review}"><button type="button" class="rv-nt" data-rv="read" data-id="${esc(d.id)}" dir="auto">${d.review==='approved'?'Your design “'+esc(d.name)+'” was approved by '+esc(d.review_by):esc(d.review_by)+' asked for changes on “'+esc(d.name)+'”'}</button><button type="button" class="rv-nx" data-rv="dismiss" data-id="${esc(d.id)}" aria-label="Dismiss">×</button></div>`).join('');
  }
  let tplApi=null;
  function tplGo(w){ tplWant=w; openView('templates'); if(tplApi){ tplWant=null; tplApi.show(w); } }
  let tplWant=null;   /* a category asked for before the Templates code had loaded (the occasion banner), shown once it is in */
  function showTemplates(){
    if(!$('templatesView')) return;
    if(!window.StudioTemplates){ lazy('templates',{css:1}).then(()=>{ if(curView()==='templates') showTemplates(); },()=>{}); return; }   /* 2.26.0 faststart: code + styles load the first time the tab opens */
    /* favourites + recently used, per device and brand; Create's template picker reads and writes the same two lists ('t:'+template id) */
    if(!tplApi) tplApi=StudioTemplates.init({root:$('templatesView'),folders:foldersOf(B).map(f=>f.name),isPast:tplIsPast,tags:FOLD,recent:()=>tplRecent(10,B.id),used:id=>tplUse(id,B.id),entries:tplEntries,more:tplMore,esc,haptic,store,icons:ICON,favKey:'studio:tplFav:'+B.id,
      onBack:()=>{ if(NAV.has('tpl-cat')) NAV.back(); else goHome(); },nav:NAV,   /* r6-nav: from a category, Back is the full list first */
      teamNote:()=>member?{text:'No team templates yet. Save a design with “Keep the photos” off to make one.'}
                        :{text:'Templates your team saves show here.',action:{label:'Sign in',run:()=>$('acct').click()}}});
    const want=tplWant; tplWant=null; if(want&&typeof want==='object'){ tplApi.restore(want.cat,want.y,want.layer); tplApi.show(); } else if(want) tplApi.show(want); else tplApi.show(); const h=$('templatesView').querySelector('h1'); if(h){ h.setAttribute('tabindex','-1'); h.focus({preventScroll:true}); } }
  /* ---------- bsr-series (3.57.0): the Series pages. openSeries(id) opens one (its own Back step); null = every series ---------- */
  let serApi=null;
  const serIdNow=()=>{ const m=/^#series\/(.+)$/.exec(location.hash); try{ return m?decodeURIComponent(m[1]):null; }catch(_){ return null; } };
  function showSeries(){ const root=$('seriesView'); if(!root) return;
    lazy('series',{css:1}).then(S=>{ if(curView()!=='series') return;
      if(!serApi) serApi=S.init({root,B,esc,haptic,icons:ICON,dialog,toast:hubToast,nav:NAV,store,normText,toolPage,toolName,
        member:()=>member,signIn:async()=>{ const ok=await ensureMember('Series are shared with your team.'); if(ok) loadSaved(true); return ok; },
        designs:()=>all,openSeries,kitTemplates:kitSeries,more:(id,row)=>{ const d=all.find(x=>x.id===id)||row; if(d) designSheet(d); },addTo:seriesAdd,onBack:()=>goHome(),planDesign:o=>planDesign(o),
        openPlan:(v,o)=>{ if(v==='ideas'&&o&&o.id) openIdea(o.id); else if(o&&o.day) openCalDay(o.day); else openView(v); }});
      serApi.show(serIdNow()); },()=>{ root.innerHTML='<div class="sv-note" style="margin:16px"><div class="sn-txt"><b>Series did not open</b><p>Check your connection and try again.</p></div></div>'; }); }
  /* bc-work: the brand kit's own templates of a series: brand.js `series:[{match:[names], packs:[pack ids], tags:[template tags]}]` */
  function kitSeries(x0){ const m=(B.series||[]).filter(x=>x&&(x.match||[]).some(k=>normText(k)===normText(x0.name))); if(!m.length) return [];
    const ids=new Set(m.flatMap(x=>x.packs||[]).flatMap(p=>((B.packList||[]).find(k=>k.id===p)||{}).templates||[]).map(t=>'t:'+t.id)), tg=m.flatMap(x=>x.tags||[]).map(normText);
    return tplKit().filter(e=>ids.has(e.id)||(e.tags||[]).some(t=>tg.includes(normText(t)))); }
  /* add designs to a series from its page, with Undo (each goes back to the series it was in) */
  async function seriesAdd(list,s){ const was=[]; let k=0; try{ for(const d of list){ was.push([d,d.series_id||null]); await C.setSeries('design',d.id,s.id); k++; } }
    catch(err){ hubToast((k?k+' added, then: ':'')+(err.message||'Could not add it. Try again.')); await placeChanged(); return; }
    hubToast('Added '+(k===1?'“'+list[0].name+'”':plural(k,'design'))+' to “'+s.name+'”.',async()=>{ try{ for(const [d,o] of was) await C.setSeries('design',d.id,o); hubToast('Put back.'); }catch(err){ hubToast(err.message||'Could not put it back.'); } placeChanged(); });
    await placeChanged(); }
  function openSeries(id){ const h='#series'+(id?'/'+encodeURIComponent(id):''); if(location.hash===h) return; dropViewLayers();
    NAV.idle(()=>{ try{ if(curView()==='home'||curView()==='series'||!(history.state&&history.state.sp)) history.pushState({sp:1},'',h); else history.replaceState({sp:1},'',h); }catch(_){} if(curView()==='series') showSeries(); else showView('series'); }); }
  /* the list of series kept on this device (studio:series:<brand>): Calendar and Ideas show a series chip from it, search reads it */
  setTimeout(()=>{ seriesFresh(B.id).catch(()=>{}); },1500);
  /* ---------- /bsr-series ---------- */
  /* occasion banner (w2-packs, mega): a quiet card under the search while a pack is in season; dismissed per pack and season on this device */
  (function(){
    const hero=document.querySelector('#homeView .hero'); if(!hero||!(B.packList||[]).length) return;
    const p=B.packList.find(x=>x.banner&&x.banner.title&&packSeason(x)&&!store('studio:packBanner:'+B.id+':'+x.id+':'+packSeason(x))); if(!p) return;
    const key='studio:packBanner:'+B.id+':'+p.id+':'+packSeason(p), cat=(p.templateCat&&p.templateCat.id)||'all';
    const el=document.createElement('section'); el.className='pack-banner'; el.id='packBanner'; el.setAttribute('aria-label',p.banner.title);
    el.innerHTML=`<div class="pb-txt"><b>${esc(p.banner.title)}</b>${p.banner.sub?`<span>${esc(p.banner.sub)}</span>`:''}</div><button type="button" class="mini pb-go">Open templates</button><button type="button" class="pb-x" aria-label="Dismiss ${esc(p.banner.title)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    hero.after(el);
    el.querySelector('.pb-go').onclick=()=>{ haptic('tick'); tplGo(tplCatWant(cat)); };
    el.querySelector('.pb-x').onclick=()=>{ haptic('tick'); store(key,1); el.remove(); };
  })();
  addEventListener('resize',()=>setTab(curView()));
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>setTab(curView()));
  /* r6-nav: coming back to the hub (Back, or a reload): the view comes from the address; the rest from the memory kept in this history entry */
  NAV.hold();
  const snap0=(()=>{ let r=history.state&&history.state.hub;
    /* bc-hub: after a reload the copy written as the page closed is the newest (a filter chosen without scrolling is not in history.state yet) */
    try{ const nt=performance.getEntriesByType('navigation')[0], how=nt&&nt.type; if(how==='reload'||!r&&how==='back_forward') r=JSON.parse(sessionStorage.getItem(snapKey())||'null')||r; }catch(_){}
    return r&&typeof r==='object'&&r.v===hashView()?r:null; })();
  if(snap0){ const layer=!!(history.state&&history.state.nav>=1);   // the entry of an open collection is the one we are on
    if(snap0.hy) homeY=snap0.hy;
    if((snap0.f||snap0.t)&&layer&&snap0.v==='saved'){ filter=snap0.f||'all'; tagF=[].concat(snap0.t||[]); svAllY=snap0.fy||0; NAV.adopt('sv-col',svColBack); }
    if(snap0.tp&&snap0.v==='templates') tplWant={cat:snap0.tp,y:snap0.ty||0,layer}; }
  if(hashView()!=='home') showView(hashView()); else requestAnimationFrame(()=>setTab('home'));
  if(snap0) restoreScroll(snap0);
  $('savedRowList').innerHTML=skel(4);   // placeholders until the team's designs arrive

  /* install hint: Android/desktop Chrome get a real Install button; iPhone gets the Share → Add to Home Screen steps */
  (function(){
    const bar=$('installBar'); if(!bar||standalone()||store('studio:installHidden')) return;
    const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const showPrompt=()=>{ bar.hidden=false; $('installGo').hidden=false; if(/android/i.test(navigator.userAgent)) $('installTxt').innerHTML='<b>Install Studio</b><span>Open it like an app, and share photos to it from your gallery.</span>'; };
    if(installEvt) showPrompt(); document.addEventListener('studio:installable',showPrompt);
    if(ios){ bar.hidden=false; $('installGo').hidden=true; $('installTxt').innerHTML='<b>Install Studio</b><span>Tap <svg class="ios-share" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> Share, then <b>Add to Home Screen</b>.</span>'; }
    $('installGo').onclick=async()=>{ if(!installEvt) return; installEvt.prompt(); const r=await installEvt.userChoice.catch(()=>null); installEvt=null; if(r&&r.outcome==='accepted') bar.hidden=true; };
    $('installX').onclick=()=>{ bar.hidden=true; store('studio:installHidden',1); };
    window.addEventListener('appinstalled',()=>{ bar.hidden=true; });
  })();

  /* continue editing: every unfinished story kept on this phone, newest first (several per tool) */
  const allDrafts=()=>allUnfinished(B.id);   /* bc-work: + unfinished boards */
  let cont=allDrafts();
  /* a calendar time as "7 pm" / "9:30 am" (Home's Calendar row; from the archived preview) */
  const nxTime=t=>{ const m=/^(\d{1,2}):(\d{2})/.exec(String(t||'')); if(!m) return ''; const h=+m[1]; return ((h%12)||12)+(m[2]==='00'?'':':'+m[2])+(h>=12?' pm':' am'); };
  function paintJump(){}   /* 2.4.0: the preview's Jump back in row was not kept */
  const thumbs={}, tk=x=>x.key+'@'+(x.d.at||0);   // a preview per edit: a story edited since shows its new picture
  /* a Video editor draft has its own name (default "Video"); the other tools show the tool's name */
  /* r6-resume: a draft of a saved design / template is titled with its name and opens through the design; a Create draft shows the name it was given */
  const draftTitle=draftName;
  const draftHref=x=>x.tool==='board'?ROOT+'lab/board.html?id='+encodeURIComponent(x.id):x.d.link&&x.d.link.id?toolPage(x.tool)+'?design='+encodeURIComponent(x.d.link.id):toolPage(x.tool)+'?draft='+encodeURIComponent(x.id);
  /* 2.48.0: a draft made for an idea says which one (title from the Ideas page's last data on this device) */
  const ideaTitleOf=id=>{ if(!id) return ''; try{ const pi=store('studio:plan:ideas:'+B.id), x=((pi&&pi.items)||[]).find(i=>i&&i.id===id&&!i.deleted_at); return x?String(x.title||String(x.note||'').split('\n')[0]||'').trim():''; }catch(_){ return ''; } };
  const draftSub=x=>{ const it=!x.d.link&&ideaTitleOf(x.d.idea); return (x.d.link?'Unsaved changes · ':'')+(it?'For “'+esc(it.length>28?it.slice(0,27)+'…':it)+'” · ':'')+'<bdi>'+ago(x.d.at)+'</bdi>'; };
  let teamN=0;   /* bc-work: teammates' unfinished work (counted quietly): See all shows even when this device has none */
  const CONT_MAX=12;   // the newest ones on Home, the rest under See all
  function paintCont(){
    const every=cont.filter(x=>!x.gone), list=every.slice(0,CONT_MAX);
    $('continueSec').hidden=!every.length&&!teamN; $('continueList').hidden=!list.length; $('continueH').textContent=list.length?'Continue editing':'Team’s unfinished work'; $('contN').textContent=every.length+teamN||'';
    if(ufApi&&curView()==='unfinished') ufApi.refresh();
    const per={}; every.forEach(x=>{ per[x.tool]=(per[x.tool]||0)+1; });
    const many=Object.entries(per).filter(([,n])=>n>=DRAFT_CAP).map(([t,n])=>n+' '+TOOLS[t].title);
    const note=$('contNote')||(()=>{ const p=document.createElement('p'); p.id='contNote'; p.className='small cont-note'; $('continueList').before(p); return p; })();
    note.hidden=!many.length; note.textContent=many.length?'Lots of unfinished stories ('+many.join(', ')+'). Remove the ones you don’t need under See all.':'';
    $('continueList').innerHTML=list.map(x=>`<div class="ccard" data-draft="${esc(x.key)}"><a href="${draftHref(x)}" class="rlink"><span class="cthumb">${toolIc(x.tool)}${thumbs[tk(x)]?`<img alt="" src="${thumbs[tk(x)]}">`:''}</span><span class="rtxt"><b dir="auto">${esc(draftTitle(x))}</b><span dir="auto">${draftSub(x)}</span></span></a><button type="button" class="rx" data-rm="${esc(x.key)}" aria-label="${x.tool==='board'?'Take this board off the list':'Remove this '+esc(TOOLS[x.tool].title)+' story from Continue editing'}">✕</button></div>`).join('');
    list.forEach(x=>{ const t=tk(x); if(thumbs[t]!==undefined) return; thumbs[t]=null; draftThumbUrl(x).then(u=>{ if(!u) return; thumbs[t]=u; const c=document.querySelector(`.ccard[data-draft="${CSS.escape(x.key)}"] .cthumb`); if(c&&!c.querySelector('img')) c.insertAdjacentHTML('beforeend',`<img alt="" src="${u}">`); paintJump(); }); });
    paintJump();
  }
  /* remove an unfinished story: only after you confirm; its photos are deleted from this phone */
  $('continueList').addEventListener('click',e=>{ const b=e.target.closest('[data-rm]'); if(!b) return; const x=cont.find(c=>c.key===b.dataset.rm); if(x) dropWork([x]); });
  /* boards only leave the list (Undo brings them back; the board stays on the Board page); drafts are deleted, after a yes. Resolves true when done */
  function dropWork(list){ const bd=list.filter(x=>x.tool==='board'), dr=list.filter(x=>x.tool!=='board'), one=dr.length===1&&dr[0];
    const go=()=>{ bd.forEach(x=>boardOff(x.id,true)); dr.forEach(x=>removeDraft(x.key)); list.forEach(x=>{ x.gone=true; }); paintCont();
      hubToast(!dr.length?(bd.length===1?'Off the list. The board is still in Board.':'Off the list. The boards are still in Board.'):(list.length===1?TOOLS[one.tool].title+' story removed.':list.length+' removed.'),dr.length?null:()=>{ bd.forEach(x=>{ boardOff(x.id,false); x.gone=false; }); paintCont(); }); return true; };
    if(!dr.length) return Promise.resolve(go());
    return new Promise(res=>{ let yes=false; const d=dialog(`<div class="dlg-body">${one&&thumbs[tk(one)]?`<img class="cf-thumb" src="${thumbs[tk(one)]}" alt="">`:''}<h3>${one?'Remove this unfinished '+esc(TOOLS[one.tool].title)+' story?':'Remove these '+dr.length+' unfinished stories?'}</h3><p class="small">${one?'Edited '+esc(ago(one.d.at))+'. It and its photos are':'They and their photos are'} deleted from this ${devWord()}. This can't be undone.${bd.length?' Boards stay in Board.':''}</p>
      <div class="dlg-actions"><button type="button" class="mini" id="rmNo">Keep ${one?'it':'them'}</button><button type="button" class="btn danger" id="rmYes">Remove</button></div></div>`);
      d.addEventListener('close',()=>{ res(yes); }); d.querySelector('#rmNo').onclick=()=>d.close(); d.querySelector('#rmYes').onclick=()=>{ yes=true; go(); d.close(); }; }); }
  if(cont.length) paintCont();
  checkBoards().then(ch=>{ if(ch) refreshLocal(); }).catch(()=>{});
  $('contAll').addEventListener('click',e=>{ e.preventDefault(); haptic('tick'); openView('unfinished'); });
  /* the page of every unfinished work (assets/unfinished.js) */
  const teamWork=async()=>{ const c=await getCloud(); if(!c.signedInHere||!c.signedInHere()) return {rows:[],signedOut:true}; if(!loaded) await loadSaved(); return {rows:c.wipList?await c.wipList(B.id)||[]:[],signedOut:!member}; };
  const devId=()=>store('studio:device')||'';
  setTimeout(()=>{ teamWork().then(r=>{ const me=String(whoRead().name||'').trim().toLowerCase(), n=r.rows.filter(x=>x.device!==devId()&&(!me||String(x.author||'').trim().toLowerCase()!==me)).length; if(n!==teamN){ teamN=n; paintCont(); } }).catch(()=>{}); },2500);
  function showUnfinished(){ const root=$('unfinishedView'); lazy('unfinished',{css:1}).then(U=>{ if(curView()!=='unfinished') return;
      if(!ufApi) ufApi=U.init({root,esc,toolIc,icons:ICON,dialog,toast:hubToast,haptic,nav:NAV,ago,onBack:()=>goHome(),onNew:()=>$('fab').click(),mine:()=>cont.filter(x=>!x.gone),thumb:draftThumbUrl,title:draftTitle,sub:draftSub,href:draftHref,toolName,remove:dropWork,savePictures:contPics,
        canSave:x=>x.tool!=='video'&&x.tool!=='board',team:teamWork,reviews:()=>all.filter(d=>d.kind!=='template'&&(d.review==='in_review'||d.review==='changes')),designUrls:async p=>(await getCloud()).fileUrls(p),designHref:d=>toolPage(d.tool)+'?design='+encodeURIComponent(d.id),me:()=>whoRead().name,device:devId,
        signIn:async()=>{ const ok=await ensureMember(); if(ok) await loadSaved(true); return ok; }});
      ufApi.show(); },()=>{ root.innerHTML='<div class="sv-note" style="margin:16px"><div class="sn-txt"><b>This did not open</b><p>Check your connection and try again.</p></div></div>'; }); }
  /* back on Home with the phone's Back button (the page comes back as it was left) or from another tab: the unfinished stories
     and the photos still waiting are read again, so a story just left is here and a row just finished is gone (1.48.0) */
  let homeHidden=false;
  const refreshLocal=()=>{ const now=allDrafts(), same=now.length===cont.filter(x=>!x.gone).length&&now.every((x,i)=>{ const c=cont.filter(y=>!y.gone)[i]; return c&&c.key===x.key&&c.d.at===x.d.at; });
    if(!same){ cont=now; paintCont(); } queueWaiting(); };
  const refreshAll=()=>{ refreshLocal(); checkBoards().then(ch=>{ if(ch) refreshLocal(); }).catch(()=>{}); };
  /* 2.26.0 Today stays fresh: back in Studio after a while (another app, the phone asleep, Back from a tool), Home's Calendar row / Today
     and the Plan tab on screen fetch again (at most once a minute); pieces only change if their content changed (swapIn / lastSig), so nothing flickers */
  let freshAt=Date.now();
  const refreshPlan=()=>{ if(Date.now()-freshAt<60000||navigator.onLine===false) return; freshAt=Date.now();
    try{ if(curView()==='home'&&typeof calHome==='function') calHome(); else if(PLAN_VIEWS.includes(curView())) planShow(curView()); }catch(_){} };
  addEventListener('pageshow',e=>{ if(e.persisted){ refreshAll(); refreshPlan(); } });
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') homeHidden=true; else if(homeHidden){ homeHidden=false; refreshAll(); refreshPlan(); } });
  /* Save pictures of every unfinished story (1.23.0): the same hidden-frame renderer as Saved (assets/render.js), opened with
     ?draft=<id>&render=1, so each picture is the one Save would make. Drafts stay in Continue editing. Create drafts too (1.37.0):
     Create has its own render=1 mode with the same Studio.renderer hook. Afterwards (1.32.0) the Saved! dialog offers to remove the stories
     whose pictures were saved (#41): one confirm, never by itself, never the skipped ones, and not one edited since it was drawn. */
  async function contPics(work){ haptic('tick');   /* bc-work: the picked ones on the Unfinished page */
    const list=work.map((x,i)=>({tool:x.tool,id:x.id,key:x.key,at:x.d.at,draft:true,name:draftTitle(x),label:draftTitle(x)+' ('+ago(x.d.at)+')',
      skip:x.tool==='board'?'is a board: open it to export':x.tool==='video'?'is a video: open it to save the MP4':x.d.json||x.d.board?'':'could not be opened'}));
    if(!list.length) return;
    let R; try{ R=await lazy('render'); }catch(_){ hubToast('Could not start saving. Check your connection and try again.'); return; }
    const max=R.MAX; if(list.length>max) hubToast('Saving the newest '+max+'.');
    const one=n=>n===1, dev=devWord();
    const offer={label:n=>one(n)?'Remove it from Continue editing':'Remove these '+n+' from Continue editing',
      title:n=>one(n)?'Remove this story from Continue editing?':'Remove these '+n+' stories from Continue editing?',
      note:n=>(one(n)?'Its picture is saved. The unfinished story and its photos are':'Their pictures are saved. The unfinished stories and their photos are')+' deleted from this '+dev+'. This can’t be undone.',
      yes:'Remove', no:n=>one(n)?'Keep it':'Keep them', run:items=>{ let n=0;
        items.forEach(it=>{ const x=cont.find(c=>c.key===it.key), now=store(it.key);
          if(!x||x.gone||!now||now.at!==it.at) return;   // edited in another tab since: keep it
          x.gone=true; removeDraft(x.key); n++; });
        paintCont(); haptic('tick'); hubToast(n?(one(n)?'1 story':n+' stories')+' removed from Continue editing.':'Nothing removed: those stories changed since.'); }};
    await R.saveDesigns(list.slice(0,max),{toast:hubToast,drafts:true,offer}); }

  /* ---------- first-run welcome (assets/welcome.js): three short swipes (the main tools, pins and search, saving). Once per device,
     only on a device that never used Studio; Settings → Welcome tour (or ?welcome=1) shows it again. ---------- */
  const WKEY='studio:welcome';
  function openSaveCheck(){ return lazy('savecheck',{css:1,global:'StudioSaveCheck'}).then(S=>S.open({brand:B.id,cloud,dialog,esc,devWord,version:VERSION,idb,waiting:()=>outboxWaiting(B.id)}),e=>hubToast('Could not open the check: '+(e&&e.message||e))); }   /* 2.67.0 */
  function openWelcome(){ return lazy('welcome',{css:1}).then(openWelcome2,()=>null); }   /* 2.26.0 faststart: loaded when the tour is first shown */
  function openWelcome2(){ if(!window.StudioWelcome) return Promise.resolve(null);
    const tools=quickTools().slice(0,3).map(([id,t])=>({id,title:t.title,blurb:t.quick,thumb:`${ROOT}assets/thumbs/${B.id}/${id}.jpg`}));
    const ph=B.phrases||{}, ar=(ph.restock||ph.headlines||[])[0];   // the mock search shows a tool name, then a phrase in the brand's language
    return StudioWelcome.open({tools,icons:ICON,lockScroll,haptic,queries:[tools[0]?tools[0].title:'Restock',ar||(tools[1]?tools[1].title:'Search')]}).then(r=>{ store(WKEY,'seen'); return r; }); }
  { const qs=new URLSearchParams(location.search);
    if(qs.get('welcome')==='1'){ history.replaceState(null,'',location.pathname+location.hash); setTimeout(openWelcome,300); }
    else if(firstRun&&!navigator.webdriver&&!qs.has('shared')&&!location.hash) setTimeout(openWelcome,450);   // (automated tests open it on purpose)
    else if(!firstRun&&!store(WKEY)) store(WKEY,'old'); }

  /* ---------- Settings (the gear at the top): the few things you can change, in one short list ---------- */
  /* who (mega): the name on saved designs (assets/who.js, loaded the first time it is needed) */
  const whoRead=()=>{ try{ return JSON.parse(localStorage.getItem('studio:who'))||{}; }catch(_){ return {}; } };
    const rulesOn=()=>{ try{ return localStorage.getItem('studio:rulesOff')!=='1'; }catch(_){ return true; } };   // rules (mega): Settings → Brand check
  /* phrasebook (mega): the screen is assets/phrasebook.js (lazy, preview flag "team") */
  async function pbOpen(){ try{ (await lazy('phrasebook',{css:1})).open({brand:B,cloud:getCloud,dialog,esc,haptic,who:whoLib,onChange:rows=>{ try{ localStorage.setItem('studio:phrases:'+B.id,JSON.stringify(rows)); }catch(_){} phMerge(B,rows); }}); }catch(_){ const d=dialog('<div class="dlg-body"><h3>The phrasebook did not open</h3><p class="small">Check your connection and try again.</p><div class="dlg-actions"><button type="button" class="btn" data-x>OK</button></div></div>'); d.querySelector('[data-x]').onclick=()=>d.close(); } }
  /* r3-assets: the team's asset library from the hub (Settings and search), in manage mode */
  async function taOpen(){ try{ (await lazy('teamassets',{css:1,global:'StudioTeamAssets'})).open({brand:B.id,mode:'manage',video:true}); }catch(_){ hubToast('Team assets did not open. Check your connection.'); } }
/* 4.0: the Brand kit is a page of the hub (#brand). bkOpen(id) opens it on one asset (hub search), bkOpen({sec}) on one section */
  function bkOpen(w){ bkWant=typeof w==='string'?{asset:w}:w&&w.sec?{sec:w.sec}:null; if(curView()==='brand'){ showBrand(); return; }
    /* the sheet or search it was opened from gives its Back step back first (its close event comes a moment later), or that step would leave the page again */
    let n=0; const go=()=>NAV.top()&&!HUBKEEP.includes(NAV.top())&&n++<40?setTimeout(go,15):NAV.idle(()=>openView('brand')); go(); }
  function showBrand(){ const root=$('brandView'); if(!root) return;
    lazy('brandkit',{css:1}).then(K=>{ if(curView()!=='brand') return; const want=bkWant; bkWant=null;
      if(!bkApi) bkApi=K.init({root,brand:B,cloud:getCloud,esc,haptic,icons:ICON,dialog,toast:hubToast,nav:NAV,fontsReady,normText,season:p=>packSeason(p),openPack:cat=>tplGo(tplCatWant(cat)),back:()=>goHome(),
        member:async()=>{ if(!loaded||!member){ try{ await loadSaved(); }catch(_){} } return member; }, signIn:async()=>{ const ok=await ensureMember('The brand kit is edited with your team.'); if(ok) loadSaved(true); return ok; },
        who:whoLib, phrasebook:pbOpen, teamAssets:taOpen, pickDesign:async o2=>{ const Cal=await lazy('calendar',{css:1}), c=await getCloud(); if(!loaded) await loadSaved(); return Cal.pick({brand:B.id,cloud:c,dialog,esc,icons:ICON,designs:all.filter(d=>d.kind!=='template'),urls,...(o2||{})}); }});
      bkApi.show(want||{}); },()=>planFail(root,showBrand,'The brand kit')); }
  /* bsr-settings (3.51.0): Settings is four groups, one tap deep (Brand · Team · App · About) and the account line on top. Each group
     opens its own sheet over Settings; "‹ Settings" (or the phone's Back) goes back to it. Previews shows only while FLAGS has one. */
  const setRow=(act,ic,title,sub,end)=>`<button type="button" class="act-row set-row" data-set="${act}">${ic}<span class="set-txt"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span>${end?`<span class="set-end">${end}</span>`:''}</button>`;
  const setSwitch=(act,ic,title,sub,on)=>`<button type="button" class="act-row set-row" data-set="${act}" role="switch" aria-checked="${!!on}">${ic}<span class="set-txt"><b>${title}</b><small>${sub}</small></span><span class="set-switch" aria-hidden="true"></span></button>`;
  const wnNew=()=>store('studio:seenVersion')!==VERSION?'<b class="set-new">New</b>':'';
  const SET_GROUPS={
    brand:{title:'Brand',ic:()=>ICON.paint,sub:'Kit, assets, check, phrasebook'},
    team:{title:'Team',ic:()=>ICON.users,sub:'Your name, login, members'},
    app:{title:'App',ic:()=>ICON.device,sub:'Look, reminders, storage'},
    about:{title:'About',ic:()=>ICON.sparkle,sub:'What’s new, tour, feedback'}};
  function setGroupHtml(g){ const who=whoRead();
    if(g==='brand') return setRow('brandkit',ICON.paint,'Brand kit','Guidelines, logo, colours, words, PDF')
      +setRow('teamassets',ICON.photo,'Team assets','Logos, cut-outs and videos')
      +setSwitch('rules',ICON.check,'Brand check','Quiet warnings before you save',rulesOn())
      +setRow('phrases',ICON.text||ICON.sparkle,'Phrasebook','Approved lines, suggest a new one');
    if(g==='team') return (me?setRow('account',ICON.user,'Account',esc((C&&me.email===C.teamEmail?'Team login':me.email||'Signed in')+' · sign out')):setRow('account',ICON.user,'Sign in','Your team’s designs'))
      +setRow('who',ICON.idcard,'Who’s using Studio',who.name?esc(who.name):'Not set yet · goes on saved designs','Change')
      +setSwitch('owner',ICON.crown,'I’m the owner','Shows the owner’s buttons',who.owner)
      +(member?'<div class="set-members" id="setMembers" aria-live="polite"></div>':'');
    if(g==='app') return `<div class="act-row set-row set-theme" role="group" aria-labelledby="setThemeL">${ICON.look||ICON.paint}<span class="set-txt"><b id="setThemeL">Look</b></span></div>
      <div class="seg-row set-seg" role="radiogroup" aria-labelledby="setThemeL">${[['auto','Auto'],['light','Light'],['dark','Dark']].map(([v,l])=>`<button type="button" class="seg" role="radio" data-theme-pick="${v}" aria-checked="${themeGet()===v}">${l}</button>`).join('')}</div>`
      +setSwitch('remind',ICON.bell,'Remind me about planned posts',esc(remindSub()),remindOn())
      +setSwitch('haptics',ICON.device,'Haptics','A small buzz on taps',hapticsOn())
      +setRow('savecheck',ICON.cloudok,'Check team saving','Tests the sign-in and an upload')
      +(standalone()?'':setRow('install',ICON.install,'Install Studio','Opens like an app'))
      +(member?teamStoreRow():'')   /* ve-cloud */
      +`<div class="act-row set-row set-info" id="setStore">${ICON.folder||ICON.device}<span class="set-txt"><b>Storage on this ${devWord()}</b><small id="setStoreSub">Unfinished stories and pins stay here</small></span></div>`;
    if(g==='about') return setRow('new',ICON.sparkle,'What’s new','',wnNew())
      +setRow('welcome',ICON.play,'Welcome tour','A quick intro')
      +(PLAN_ON?setRow('feedback',IDEA_SVG,'Send feedback','A note for the team, in Ideas'):'')
      +(FLAGS.length?setRow('previews',ICON.flag,'Previews','New features to try',flags.list().filter(f=>f.on).length?flags.list().filter(f=>f.on).length+' on':'Off'):'')
      +setRow('lab',ICON.lab,'Experimental','For testing (passcode)')
      +`<p class="small set-foot">Studio ${esc(VERSION)}</p>`;
    return ''; }
  /* ---------- ve-cloud: team storage (C.storageUse): a row in Settings → App, a small sheet, and one quiet line on Home from 75% full.
     Home asks at most once a day per device, when it is idle; the last answer is kept in studio:teamStore:<brand> {at,bytes,videoBytes,videos,limit} */
  const TS_KEY='studio:teamStore:'+B.id, TS_NOTE='studio:teamStoreNote:'+B.id, TS_WARN=75, TS_MIN=80*1048576;   // a one-minute video is about 80 MB
  const TS_IC=svg('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',20);
  const tsSize=b=>b>=1073741824?(Math.round(b/107374182.4)/10)+' GB':b>0&&b<1048576?'Under 1 MB':Math.round(b/1048576)+' MB', tsPct=u=>Math.min(100,Math.floor(u.bytes/u.limit*100));
  const tsLine=u=>tsPct(u)+'% full', tsLast=()=>{ const u=store(TS_KEY); return u&&u.bytes!=null&&u.limit?u:null; };
  const tsBar=(u,h)=>{ const p=u?tsPct(u):0; return `<span class="ts-bar" aria-hidden="true" style="display:block;height:${h}px;margin-top:6px;border-radius:99px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:${u?Math.max(2,p):0}%;border-radius:inherit;background:var(${p>=TS_WARN?'--danger':'--accent'})"></i></span>`; };
  const tsInner=u=>`<b>Team storage</b><small${u&&tsPct(u)>=TS_WARN?' style="color:var(--danger)"':''}>${u?tsLine(u):'Checking…'}</small>${tsBar(u,4)}`;
  const teamStoreRow=()=>`<button type="button" class="act-row set-row" data-set="teamstore">${TS_IC}<span class="set-txt">${tsInner(tsLast())}</span></button>`;
  async function tsAsk(){ let u=null; try{ await getCloud(); u=C.storageUse?await C.storageUse():null; }catch(_){} const ok=u&&u.bytes!=null;
    store(TS_KEY,{...(ok?u:tsLast()||{}),at:Date.now()}); return ok?u:null; }
  function tsFill(row){ tsAsk().then(u=>{ if(!row||!row.isConnected) return; const t=row.querySelector('.set-txt'); if(u) t.innerHTML=tsInner(u); else if(!tsLast()) t.querySelector('small').textContent=navigator.onLine===false?'No connection':'Could not check now'; }); }
  function openTeamStore(){ const body=u=>{ if(!u) return '<p>Could not check now. Try again in a moment.</p>'; const n=Math.max(0,Math.floor((u.limit*.97-u.bytes)/TS_MIN));
      return `<p style="margin:0"><b>${tsSize(u.bytes)} of ${tsSize(u.limit)} used</b></p>${tsBar(u,8)}
        <p style="margin:var(--sp-3) 0 0">Videos use ${tsSize(u.videoBytes||0)}. ${n?'There is room for about '+n+' more one-minute video'+(n===1?'':'s')+'.':'There is no room for another one-minute video.'}</p>
        <p class="small" style="margin:var(--sp-2) 0 0">Nothing is ever deleted. When it gets close to full, Studio warns you here.</p>`; };
    const d=dialog(`<div class="dlg-body"><h3 id="tsH">Team storage</h3><div data-ts aria-live="polite">${tsLast()?body(tsLast()):'<p>Checking…</p>'}</div><div class="dlg-actions"><button type="button" class="btn" data-x>Done</button></div></div>`,'ts-dlg');
    d.setAttribute('aria-labelledby','tsH'); d.querySelector('[data-x]').onclick=()=>d.close();
    tsAsk().then(u=>{ if(d.isConnected&&(u||!tsLast())) d.querySelector('[data-ts]').innerHTML=body(u); }); return d; }
  /* Home: one slim line, dismissed per 5% step on this device */
  function tsNote(){ const old=$('storeNote'), hero=document.querySelector('#homeView .hero'), u=tsLast(), p=u?tsPct(u):0, step=Math.floor(p/5)*5; if(old) old.remove();
    if(!hero||p<TS_WARN||step<=(+store(TS_NOTE)||0)) return;
    const el=document.createElement('section'); el.className='pack-banner'; el.id='storeNote'; el.setAttribute('aria-label','Team storage'); el.style.flexWrap='nowrap'; el.style.paddingBlock='0';
    el.innerHTML=`<button type="button" class="pb-txt" style="border:0;background:none;padding:12px 0;min-height:48px;justify-content:center;color:inherit;font:500 var(--fs-m) var(--sans);text-align:start;cursor:pointer">Team storage is ${p}% full. See Settings.</button><button type="button" class="pb-x" aria-label="Dismiss">${ICON.close}</button>`;
    hero.after(el); el.querySelector('.pb-txt').onclick=()=>{ haptic('tick'); openTeamStore(); }; el.querySelector('.pb-x').onclick=()=>{ haptic('tick'); store(TS_NOTE,step); el.remove(); }; }
  setTimeout(()=>(window.requestIdleCallback||(f=>setTimeout(f,300)))(async()=>{ try{ await loading; }catch(_){} const u=store(TS_KEY);
    if(!member||!C||navigator.onLine===false||(u&&Date.now()-u.at<864e5)) return; if(await tsAsk()) tsNote(); }),4000);
  /* ---------- /ve-cloud ---------- */
  function openSettings(){
    const acc=me?setRow('account',ICON.user,'Account',esc((C&&me.email===C.teamEmail?'Team login':me.email||'Signed in')+' · sign out')):setRow('account',ICON.user,'Sign in','Your team’s designs');
    const d=dialog(`<div class="dlg-body set"><div class="lib-head"><h3 id="setH">Settings</h3><button type="button" class="mini" data-x>Done</button></div>
      <div class="act-list set-list">${acc}</div>
      <div class="act-list set-list set-groups">${Object.entries(SET_GROUPS).map(([k,g])=>setRow('g:'+k,g.ic(),g.title,g.sub,k==='about'?wnNew():'')).join('')}</div>
      <p class="small set-foot">Studio ${esc(VERSION)}</p></div>`,'set-dlg');
    d.setAttribute('aria-labelledby','setH'); d.tabIndex=-1; d.focus();
    d.querySelector('[data-x]').onclick=()=>d.close();
    d.querySelector('.set').addEventListener('click',e=>{ const b=e.target.closest('[data-set]'); if(!b) return; const a=b.dataset.set; haptic('tick');
      if(a.startsWith('g:')){ openSetGroup(a.slice(2),d); return; }
      d.close(); if(a==='account') $('acct').click(); });
    return d;
  }
  /* one group's sheet, on top of Settings (from = the Settings sheet, or nothing when opened from the search) */
  function openSetGroup(g,from){ const G=SET_GROUPS[g]; if(!G) return;
    const d=dialog(`<div class="dlg-body set"><div class="lib-head set-sub-head"><button type="button" class="mini set-back" data-back aria-label="Back to Settings">${ICON.back||'‹'}<span>Settings</span></button><h3 id="setGH">${G.title}</h3></div>
      <div class="act-list set-list">${setGroupHtml(g)}</div></div>`,'set-dlg set-sub');
    d.dataset.group=g; d.setAttribute('aria-labelledby','setGH'); d.tabIndex=-1; d.focus();
    /* "‹ Settings": back to the Settings list (opened from the search there was none: it opens now) */
    d.querySelector('[data-back]').onclick=()=>{ haptic('tick'); d.close(); if(!(from&&from.isConnected&&from.open)) NAV.idle(()=>openSettings()); };
    const all=()=>{ d.close(); if(from&&from.isConnected&&from.open) from.close(); };   // an action that opens its own page or sheet: both sheets go
    if(g==='app'&&navigator.storage&&navigator.storage.estimate) navigator.storage.estimate().then(s=>{ const el=d.querySelector('#setStoreSub'); if(!el||!s||!s.usage) return; const mb=s.usage/1048576; el.textContent=(mb<1?'Under 1 MB':Math.round(mb)+' MB')+' used · unfinished stories and pins stay here'; },()=>{});
    if(g==='app') tsFill(d.querySelector('[data-set="teamstore"]'));   /* ve-cloud */
    if(g==='team'&&member&&C&&C.members) C.members().then(m=>{ const box=d.querySelector('#setMembers'); if(!box||!m||!m.length) return;
      box.innerHTML=`<h4 class="set-gl">On the team (${m.length})</h4><ul class="set-team">${m.map(x=>`<li><span dir="auto">${esc(x.name||x.email.split('@')[0])}</span><small>${x.role==='owner'?'Owner':'Member'}</small></li>`).join('')}</ul>${owner?'<p class="small">Add or remove people in Account.</p>':''}`; },()=>{});
    d.querySelector('.set-list').addEventListener('click',e=>{
      const tp=e.target.closest('[data-theme-pick]'); if(tp){ haptic('tick'); themeSet(tp.dataset.themePick); d.querySelectorAll('[data-theme-pick]').forEach(x=>x.setAttribute('aria-checked',String(x===tp))); return; }
      const b=e.target.closest('[data-set]'); if(!b) return; const a=b.dataset.set; haptic('tick');
      if(a==='who'){ whoLib().then(W=>W.ask({user:true})).then(()=>{ const w=whoRead(), sm=b.querySelector('small'); if(sm&&d.isConnected) sm.textContent=w.name||'Not set yet · goes on saved designs'; }); return; }
      if(a==='owner'){ whoLib().then(W=>W.setOwner(b.getAttribute('aria-checked')!=='true')).then(()=>{ if(d.isConnected) b.setAttribute('aria-checked',String(!!whoRead().owner)); }); return; }
      if(a==='rules'){ const on=b.getAttribute('aria-checked')!=='true'; try{ if(on) localStorage.removeItem('studio:rulesOff'); else localStorage.setItem('studio:rulesOff','1'); }catch(_){} b.setAttribute('aria-checked',String(on)); return; }   /* rules (mega): per device */
      if(a==='remind'){ const on=b.getAttribute('aria-checked')!=='true'; b.setAttribute('aria-checked',String(on)); remindSet(on).then(()=>{ const sm=b.querySelector('small'); if(sm&&d.isConnected) sm.textContent=remindSub(); }); return; }   /* 2.11.0 */
      if(a==='haptics'){ const on=b.getAttribute('aria-checked')!=='true'; hapticsSet(on); b.setAttribute('aria-checked',String(on)); if(on) haptic('tick'); return; }
      if(a==='previews'){ openPreviews(b); return; }
      if(a==='teamstore'){ openTeamStore(); return; }   /* ve-cloud */
      if(a==='new') d.addEventListener('close',()=>NAV.idle(()=>{ location.href=ROOT+'whats-new.html'; }),{once:true});   /* r6-nav: after the sheets' own history steps, so Back lands on the hub */
      all();
      if(a==='account') $('acct').click(); else if(a==='welcome') openWelcome(); else if(a==='savecheck') openSaveCheck(); else if(a==='lab') openLab(); else if(a==='phrases') pbOpen(); else if(a==='teamassets') taOpen(); else if(a==='brandkit') bkOpen();
      else if(a==='feedback') NAV.idle(()=>newIdea('text','Feedback: '));
      else if(a==='install') searchActions().find(x=>x.id==='act:install').run(); });
    return d;
  }
  /* Settings → About → Previews (mega): one switch per preview flag; the row is there only while FLAGS has one */
  function openPreviews(from){
    const d=dialog(`<div class="dlg-body set"><div class="lib-head"><h3 id="prvH">Previews</h3><button type="button" class="mini" data-x>Done</button></div>
      <p class="small">New features that wait for the owner’s OK. They are off until you switch them on, on this ${devWord()} only.</p>
      <div class="act-list set-list">${flags.list().map(f=>`<button type="button" class="act-row set-row" data-flag="${f.id}" role="switch" aria-checked="${f.on}">${ICON.sparkle}<span class="set-txt"><b>${esc(f.label)}</b><small>${esc(f.sub)}</small></span><span class="set-switch" aria-hidden="true"></span></button>`).join('')}</div></div>`,'set-dlg');
    d.setAttribute('aria-labelledby','prvH'); d.tabIndex=-1; d.focus();
    d.querySelector('[data-x]').onclick=()=>d.close();
    d.querySelector('.set-list').addEventListener('click',e=>{ const b=e.target.closest('[data-flag]'); if(!b) return; haptic('tick'); const on=b.getAttribute('aria-checked')!=='true'; flags.set(b.dataset.flag,on); b.setAttribute('aria-checked',String(on));
      if(from&&from.isConnected){ const n=flags.list().filter(f=>f.on).length; from.querySelector('.set-end').textContent=n?n+' on':'Off'; } });
  }
  if($('setBtn')) $('setBtn').onclick=openSettings;

  /* ---------- universal search (assets/search.js): tools, templates, saved designs, unfinished stories, settings and actions ---------- */
  const goSaved=()=>openSaved();
  const tplSize={story:'Story',post:'Post',square:'Square'};
  /* a template opened from search counts as Recently used, the same list as the Templates page and Create's picker */
  const tplUsed=id=>tplUse(id,B.id);   /* bsr-tpl: one use counted (Recent row: most used first) */
  let tq=null;   // saved-design thumbnails are asked for in one batch
  const thumbFor=p=>{ if(!p||!C) return Promise.resolve(null); if(urls[p]) return Promise.resolve(urls[p]);
    if(!tq){ const q=tq={paths:new Set()}; q.p=new Promise(r=>setTimeout(async()=>{ tq=null; try{ Object.assign(urls,await C.fileUrls([...q.paths])); }catch(_){} r(); },30)); }
    tq.paths.add(p); return tq.p.then(()=>urls[p]||null); };
  /* bsr-search: series names (window.StudioSeries when loaded, else the list kept on this device: works offline, degrades to none) */
  const serList=()=>{ let l=null; try{ l=window.StudioSeries&&StudioSeries.cached?StudioSeries.cached(B.id):store('studio:series:'+B.id); }catch(_){} return Array.isArray(l)?l:[]; };
  const serName=id=>{ if(!id) return ''; const x=serList().find(s=>s&&s.id===id); return x?x.name:''; };
  const SER_SVG=toolIc('series');   /* bc-hub: the same icon as Home's Series button */
  /* team assets: read once per sign-in when the search first needs them (then the search refreshes) */
  let taList=null, taAsk=false;
  const taRows=()=>{ if(!taList&&!taAsk&&member&&C&&C.teamAssets){ taAsk=true; Promise.resolve().then(async()=>{ if(C.teamAssetsReady&&!(await C.teamAssetsReady())) return []; return C.teamAssets(B.id); }).then(l=>{ taList=Array.isArray(l)?l:[]; if(taList.length&&window.StudioSearch) StudioSearch.refresh(); },()=>{ taAsk=false; }); } return member&&taList?taList:[]; };
  /* every row of the four Settings sheets, so "dark", "haptics" or "brand check" open the right sheet */
  const SET_ROWS={brand:[['Brand check','rules warnings check before saving brand rules']],
    team:[['Who’s using Studio','name author my name who'],['I’m the owner','owner only buttons'],['On the team','members people teammates list']],
    app:[['Look','dark mode light mode theme appearance night auto'],['Haptics','vibration vibrate buzz tap feedback'],['Storage on this '+devWord(),'storage space memory data used']],
    about:[['Studio version','version about '+VERSION]]};
  function searchEntries(){
    const pins=getPins(), out=[];
    Object.entries(TOOLS).forEach(([id,t])=>out.push({kind:'tool',id:'tool:'+id,title:t.title,sub:t.blurb,keys:[TOOL_GROUPS[t.group],t.quick,t.keys].filter(Boolean).join(' '),icon:toolIc(id),href:toolPage(id),pinned:pins.includes(id),togglePin:()=>togglePin(id,true)}));
    cont.filter(x=>!x.gone).forEach(x=>out.push({kind:'draft',id:'draft:'+x.key,title:draftTitle(x),sub:(x.d.link?'Unsaved changes · ':'Unfinished · ')+ago(x.d.at),keys:'continue unfinished draft editing',thumb:thumbs[x.key]||null,icon:ICON.text,href:draftHref(x)}));
    /* bc-hub: a template is found by its tags too, and each tag opens Templates filtered by it */
    const kt=new Map(tplKit().map(e=>[e.id,e.tags||[]])), tagOf=id=>({fields:[['tag',kt.get(id)||[]]]});
    { const n=new Map(); [...kt.values(),...all.filter(d=>d.kind==='template').map(d=>pl(d).tags)].forEach(l=>l.forEach(t=>{ const k=normText(t), e=n.get(k)||{t,n:0}; e.n++; n.set(k,e); }));
      n.forEach(e=>out.push({kind:'template',id:'ttag:'+normText(e.t),title:e.t,sub:'Tag · '+e.n+' template'+(e.n===1?'':'s'),keys:'tag',icon:TAG_SVG,badge:'Tag',run:()=>tplGo('all\n'+e.t)})); }
    if(TOOLS.create) ((B.create&&B.create.templates)||[]).forEach(d=>out.push({kind:'template',...tagOf('t:'+d.id),id:'tpl:'+d.id,title:d.label,sub:'Template · '+(tplSize[d.size]||'Story')+(d.pages>1?' · '+d.pages+' pages':''),keys:['template create',d.size||'story',d.cat,d.keys].concat(Object.values(d.words||{})).filter(Boolean).join(' '),thumb:tplThumb(d.id),shape:d.layout==='highlight'?'circle':d.size==='post'?'post':d.size==='square'?'square':'story',icon:ICON.template,href:toolPage('create')+'?tpl='+encodeURIComponent(d.id),opened:()=>tplUsed('t:'+d.id)}));
    if(TOOLS.video) reelIds().forEach(id=>{ const m=reelMeta[id]; if(m===null) return; const d=reelDur(m);   // (m is undefined until Templates has been opened: the name then comes from the folder name)
      out.push({kind:'template',id:'reel:'+id,title:m?m.title:reelHuman(id),sub:'Template · Video'+(d?' · '+d+' s':''),keys:'reel reels video template '+id.replace(/[-_]+/g,' '),thumb:tplThumb('reel-'+id),shape:'story',icon:ICON.template,href:toolPage('video')+'?reel='+encodeURIComponent(id),opened:()=>tplUsed('r:'+id)}); });
    (B.presets||[]).forEach(p=>{ if(TOOLS[p.tool]) out.push({kind:'template',...tagOf('p:'+p.id),id:'pre:'+p.id,title:p.label,sub:'Template · '+TOOLS[p.tool].title,keys:'template '+TOOLS[p.tool].title+' '+(p.cat||''),thumb:tplThumb(p.id),shape:p.shape||toolShape(p.tool),icon:ICON.template,href:toolPage(p.tool)+'?preset='+encodeURIComponent(p.id),opened:()=>tplUsed('p:'+p.id)}); });
    all.forEach(d=>out.push(designEntry(d)));
    /* 2.24.0: ideas and planned posts, from the Plan pages' last data on this device (studio:plan:ideas / studio:plan:cal) */
    try{ const pi=store('studio:plan:ideas:'+B.id), TY={reel:'Reel',post:'Post',story:'Story',giveaway:'Giveaway',other:'Other'}, ST={inbox:'Idea',idea:'Idea',planned:'Planned',progress:'In progress',posted:'Posted'};
      const notes={}, voice={}; ((pi&&pi.notes)||[]).forEach(n=>{ if(n&&n.body&&!n.deleted_at){ const o=n.audio_path?voice:notes; (o[n.idea_id]=o[n.idea_id]||[]).push(n.body); } });   /* bsr-search: a voice note is found by its words (its title), never by its sound */
      ((pi&&pi.items)||[]).filter(x=>x&&x.id&&!x.deleted_at&&!x._pending).forEach(x=>out.push({kind:'plan',id:'idea:'+x.id,title:x.title||String(x.note||'').split('\n')[0]||'Untitled idea',sub:'Idea · '+(TY[x.type]||'Post')+' · '+(ST[x.stage]||'Idea')+(x.audio_path?' · Voice note':''),fields:[['note',x.note],['voice',voice[x.id]],['reply',notes[x.id]],['series',serName(x.series_id)]],keys:['idea ideas',TY[x.type],ST[x.stage],x.audio_path?'voice note':'',x.link,x.author].filter(Boolean).join(' '),at:+new Date(x.updated_at||x.created_at||0),icon:IDEA_SVG,run:()=>openIdea(x.id)}));
      const pc=store('studio:plan:cal:'+B.id), today=dayKey(new Date());
      ((pc&&pc.items)||[]).filter(x=>x&&x.id&&x.day).sort((a,b)=>Math.abs(new Date(a.day)-new Date(today))-Math.abs(new Date(b.day)-new Date(today))).slice(0,150).forEach(x=>{ const d=new Date(x.day+'T12:00:00');
        out.push({kind:'plan',id:'post:'+x.id,title:x.title||'Untitled post',sub:'Calendar · '+d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+(x.at?' · '+nxTime(x.at):'')+(x.status==='posted'?' · Posted':''),fields:[['caption',x.caption],['hashtags',x.hashtags],['series',serName(x.series_id)],['date',d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})]],keys:['calendar planned post',x.format,x.status].filter(Boolean).join(' '),icon:ICON.clock,run:()=>openCalDay(x.day)}); }); }catch(_){}
    /* bsr-search: series (window.StudioSeries, else the list kept on this device), brand kit + team assets */
    serList().filter(x=>x&&x.id&&x.name&&!x.archived_at).forEach(x=>{ const c=x.caption||{}, n=all.filter(d=>d.series_id===x.id&&d.kind!=='template').length;
      out.push({kind:'series',id:'series:'+x.id,title:x.name,sub:'Series'+(x.folder?' · '+x.folder:'')+(n?' · '+n+' episode'+(n===1?'':'s'):''),fields:[['folder',x.folder],['caption',c.format],['hashtags',c.hashtags]],keys:'series episode recurring',icon:SER_SVG,run:()=>openSeries(x.id)}); });
    (B.assets||[]).filter(a=>a&&a.id&&a.file).forEach(a=>out.push({kind:'asset',id:'asset:'+a.id,title:a.label||a.id,sub:'Brand kit · '+(a.group||'Assets'),fields:[['group',a.group]],keys:'asset picture brand kit '+a.id.replace(/[-_]+/g,' '),thumb:(B.base||'')+(a.prev||a.file),icon:ICON.photo,run:()=>bkOpen(a.id)}));
    taRows().forEach(r=>out.push({kind:'asset',id:'ta:'+r.id,title:r.name||'Team picture',sub:'Team assets'+(r.folder?' · '+r.folder:''),fields:[['folder',r.folder],['tag',r.tags]],keys:'asset picture team assets cut out',thumb:urls[r.prev_path||r.path]||null,thumbAsync:()=>thumbFor(r.prev_path||r.path),icon:ICON.photo,run:taOpen}));
    /* bsr-saved: the folders and the tags of Saved (a tap opens Saved filtered by it) */
    { const sv=savedOnly(), fc=new Map(), tc=new Map(); sv.forEach(d=>{ const p=pl(d); fc.set(p.folder,(fc.get(p.folder)||0)+1); p.tags.forEach(t=>{ const k=normText(t), e=tc.get(k)||{t,n:0}; e.n++; tc.set(k,e); }); });
      foldersOf(B).forEach(f=>{ const n=fc.get(f.name); if(n) out.push({kind:'design',id:'fold:'+f.id,title:f.name,sub:'Folder · '+n+' design'+(n===1?'':'s'),keys:'folder collection '+(f.match||[]).join(' '),icon:ICON.folder,badge:'Folder',run:()=>{ goSaved(); setFilter('f:'+f.name,null); }}); });
      tc.forEach(e=>out.push({kind:'design',id:'tag:'+normText(e.t),title:e.t,sub:'Tag · '+e.n+' design'+(e.n===1?'':'s'),keys:'tag',icon:TAG_SVG,badge:'Tag',run:()=>{ goSaved(); setFilter('all',e.t); }})); }
    return out.concat(searchActions());
  }
  function designEntry(d){ const p=pl(d), cn=[p.folder,...p.tags], tpl=d.kind==='template', sn=serName(d.series_id);
    /* bsr-search: matched by name, folder, tags, series, caption, hashtags and the words on the design (each shown as the reason) */
    return {kind:tpl?'template':'design',id:'design:'+d.id,title:d.name,sub:(tpl?'Team template · ':'')+toolName(d.tool)+(cn.length?' · '+cn.join(', '):'')+' · '+ago(d.updated_at),
      fields:[['folder',p.folder],['tag',p.tags],['series',sn],['caption',d.caption],['hashtags',d.hashtags],['words',d.words]],keys:toolName(d.tool)+(tpl?' team template':' saved design')+(d.author?' '+d.author:''),at:tpl?0:lastUse(d),
      thumb:urls[d.thumb_path]||null,thumbAsync:()=>thumbFor(d.thumb_path),mark:vidBadge(d,{sm:1}),icon:ICON.bookmark,run:()=>designSheet(d)}; }
  /* 2.79.0: the empty search shows the last designs the team opened or changed; a search with no result offers what to do next */
  const searchRecent=()=>all.filter(d=>d.kind!=='template').sort((a,b)=>lastUse(b)-lastUse(a)).slice(0,4).map(d=>Object.assign(designEntry(d),{id:'design:'+d.id,sub:toolName(d.tool)+' · '+ago(lastUse(d))}));
  function searchNone(q){ const t=q.trim(), a=[];
    if(PLAN_ON&&t.length>=3) a.push({kind:'action',id:'none:idea',title:'Save “'+t+'” as a new idea',sub:'It goes to Ideas',icon:IDEA_SVG,run:()=>newIdea('text',t)});
    if(TOOLS.create) a.push({kind:'action',id:'none:create',title:'Start a new design',sub:'Pick a template in Create',icon:ICON.plus,href:toolPage('create')});
    a.push({kind:'action',id:'none:tpl',title:'Browse templates',sub:'Ready-made stories, posts and covers',icon:ICON.template,run:()=>openView('templates')});
    return a; }
  function searchActions(){ const a=[];
    flags.list().forEach(f=>a.push({kind:'action',id:'act:flag-'+f.id,title:(f.on?'Turn off preview: ':'Try preview: ')+f.label,sub:f.sub,keys:'preview try beta new feature '+f.label+' '+f.sub,icon:ICON.sparkle,run:()=>{ flags.set(f.id,!f.on); location.reload(); }}));
    a.push({kind:'setting',id:'act:phrasebook',title:'Phrasebook',sub:'Approved lines, suggest a new one',keys:'phrasebook phrases words lines suggest approve arabic wording',icon:ICON.text||ICON.sparkle,run:pbOpen});
    a.push({kind:'setting',id:'act:remind',title:remindOn()?'Turn off post reminders':'Turn on post reminders',sub:'A badge and a note before today’s planned posts',keys:'remind reminders reminder notification notify badge planned posts calendar alert',icon:ICON.bell,run:()=>{ remindSet(!remindOn()).then(()=>hubToast(remindOn()?'Post reminders are on':'Post reminders are off')); }});   /* 2.11.0 */
    if(member) a.push({kind:'setting',id:'act:teamstore',title:'Team storage',sub:'How much room is left for videos',keys:'storage space room full videos used limit gb mb',icon:TS_IC,run:()=>openTeamStore()});   /* ve-cloud */
    a.push({kind:'setting',id:'act:savecheck',title:'Check team saving',sub:'Test the sign-in and a tiny upload; copy a report',keys:'check test team saving save upload cloud not saving stuck loading problem report debug iphone save log no content provided',icon:ICON.cloudok,run:()=>openSaveCheck()});   /* 2.67.0 */
    a.push({kind:'action',id:'act:all-tools',title:'All tools',sub:'Pin or unpin tools on your home screen',keys:'pin unpin star favourite favorite library tools home',icon:ICON.grid,run:openLibrary});
    a.push({kind:'setting',id:'act:brand-kit',title:'Brand kit',sub:'Guidelines, logo, colours, words, PDF',keys:'brand kit guide guidelines guideline brand book pdf export colours colors hex fonts typography logo cat art style cans tone voice series examples words phrases approved assets looks palette',icon:ICON.paint,run:()=>bkOpen()});   /* brandpage */
    a.push({kind:'setting',id:'act:team-assets',title:'Team assets',sub:'Logos and cut-outs shared with the team',keys:'team assets logo asset library cut out cutout remove background partner shared add picture',icon:ICON.photo,run:taOpen});   /* r3-assets */
    a.push({kind:'action',id:'act:saved',title:'Saved designs',sub:member?'Your team’s saved designs':'Sign in to see your team’s designs',keys:'saved team designs library',icon:ICON.bookmark,run:goSaved});
    a.push(me?{kind:'setting',id:'act:account',title:'Account',sub:(C&&me.email===C.teamEmail?'Team login':me.email||'Signed in')+' · sign out',keys:'account sign out log out logout team members',icon:ICON.user,run:()=>$('acct').click()}
             :{kind:'setting',id:'act:signin',title:'Sign in',sub:'Your team’s designs',keys:'sign in log in login account team password saved designs',icon:ICON.user,run:()=>$('acct').click()});
    a.push({kind:'setting',id:'act:new',title:'What’s new',sub:'Studio '+VERSION+' · every update',keys:"what's new whats news update updates changelog version release notes",icon:ICON.sparkle,href:ROOT+'whats-new.html'});
    if(!standalone()) a.push({kind:'setting',id:'act:install',title:'Install Studio',sub:'Open it from your home screen like an app',keys:'install app home screen add shortcut',icon:ICON.install,run:()=>{ if(installEvt){ installEvt.prompt(); return; }
      const d=dialog(`<div class="dlg-body"><h3>Install Studio</h3><p class="small">${isIOS()?'Tap the Share button, then <b>Add to Home Screen</b>.':'Open the browser menu (⋮) and choose <b>Install app</b> or <b>Add to Home screen</b>.'}</p><div class="dlg-actions"><button type="button" class="btn" data-x>OK</button></div></div>`); d.querySelector('[data-x]').onclick=()=>d.close(); }});
    a.push({kind:'action',id:'act:templates',title:'Templates',sub:'Ready-made stories, posts and covers',keys:'templates ready made start restock story post highlight cover library',icon:ICON.template,run:()=>openView('templates')});
    if(PLAN_ON){ a.push({kind:'action',id:'act:new-idea',title:'New idea',sub:'Type it, paste a link, a picture or a voice note',keys:'idea ideas new capture note voice record reel post story giveaway inbox',icon:IDEA_SVG,run:()=>newIdea('text')});
      a.push({kind:'action',id:'act:ideas',title:'Ideas board',sub:'Every marketing idea, from first note to posted',keys:'ideas board inbox kanban reel post story giveaway',icon:IDEA_SVG,run:()=>openView('ideas')});
      a.push({kind:'action',id:'act:goals',title:'Monthly goals',sub:'Targets for posts, stories, reels and your numbers',keys:'goals kpi kpis targets month monthly reach likes saves followers growth',icon:GOAL_SVG,run:()=>openView('goals')}); }
    if($('calendarView')) a.push({kind:'action',id:'act:calendar',title:'Calendar',sub:'Plan and see your team’s posts',keys:'calendar content plan schedule posting posted week month',icon:ICON.clock,run:()=>calOpen(true)});
    a.push({kind:'setting',id:'act:settings',title:'Settings',sub:'Brand, Team, App and About',keys:'settings preferences options account gear',icon:ICON.settings,run:openSettings});
    /* bsr-settings: each Settings group straight from the search (its sheet's ‹ Settings opens the list) */
    const SK={brand:'brand settings brand kit fonts colours colors logo logos brand check rules warnings phrasebook team assets',team:'team settings members people who name owner login sign in account teammates',app:'app settings look theme appearance dark mode light mode night haptics vibration vibrate buzz storage space reminders save log debug check saving install',about:'about version what\'s new whats new welcome tour feedback experimental lab help'};
    Object.entries(SET_GROUPS).forEach(([k,g])=>a.push({kind:'setting',id:'act:set-'+k,title:g.title+' settings',sub:g.sub,keys:SK[k],icon:g.ic(),run:()=>openSetGroup(k)}));
    Object.entries(SET_ROWS).forEach(([k,l])=>l.forEach(([t,w])=>a.push({kind:'setting',id:'set:'+k+':'+normText(t),title:t,sub:'Settings › '+SET_GROUPS[k].title,keys:w,icon:SET_GROUPS[k].ic(),run:()=>openSetGroup(k)})));   /* bsr-search */
    if(PLAN_ON) a.push({kind:'setting',id:'act:feedback',title:'Send feedback',sub:'A note for the team, in Ideas',keys:'feedback suggestion bug problem report idea note',icon:IDEA_SVG,run:()=>newIdea('text','Feedback: ')});
    a.push({kind:'setting',id:'act:welcome',title:'Welcome tour',sub:'The quick intro to Studio',keys:'welcome tour intro introduction help how onboarding tutorial guide start',icon:ICON.play,run:openWelcome});
    a.push({kind:'setting',id:'act:lab',title:'Experimental',sub:'New things being tested (passcode)',keys:'experimental lab labs board beta passcode test',icon:ICON.lab,run:openLab});
    return a; }
  function searchShortcuts(){ const pins=getPins(), q=quickTools(), first=q.find(([id])=>pins.includes(id))||q[0], s=[];
    if(first) s.push({kind:'tool',id:'sc:quick',title:first[1].title+' from a photo',sub:first[1].quick,icon:ICON.camera,quick:{tool:first[0],multi:!!(first[1].multi||first[1].queue)}});
    const last=cont.filter(x=>!x.gone)[0]; if(last) s.push({kind:'draft',id:'sc:cont',title:'Continue '+(last.d.link&&last.d.link.name?last.d.link.name:TOOLS[last.tool].title),sub:ago(last.d.at),icon:ICON.text,href:draftHref(last)});
    s.push({kind:'action',id:'sc:all',title:'All tools',icon:ICON.grid,run:openLibrary});
    s.push({kind:'action',id:'sc:tpl',title:'Templates',icon:ICON.template,run:()=>openView('templates')});
    s.push({kind:'action',id:'sc:saved',title:'Saved designs',icon:ICON.bookmark,run:goSaved});
    if(PLAN_ON) s.push({kind:'action',id:'sc:cal',title:'Calendar',icon:CAL_SVG,run:()=>openView('calendar')},{kind:'action',id:'sc:ideas',title:'Ideas',icon:IDEA_SVG,run:()=>openView('ideas')});   /* 3.65.0: always six, so the grid has no hole; What's new has its own button on Home */
    else s.push({kind:'action',id:'sc:new',title:'What’s new',icon:ICON.sparkle,href:ROOT+'whats-new.html'});
    return s.slice(0,6); }
  if(window.StudioSearch&&$('uq')) StudioSearch.init({input:$('uq'),root:$('uSearch'),panel:$('usPanel'),cancel:$('usCancel'),esc,store,icons:ICON,entries:searchEntries,shortcuts:searchShortcuts,recent:searchRecent,none:searchNone,haptic});

  /* ---------- Saved designs: the latest in a row on the home page (See all), and the Saved page: a picture grid with quick
     filters by type and collection. Tap a design to open it; press and hold (or ⋯, or right-click) for Duplicate, Rename, Delete… ---------- */
  /* the cloud's code ships with the app (sw.js), but a first visit with no signal may not have it: Home still works, Saved says so */
  async function getCloud(){ if(C) return C; try{ const c=await cloud(); await c.client(); C=c; }catch(_){ throw Object.assign(new Error('No connection. Check your internet and try again.'),{offline:true}); }
    C.onAuth(authChanged); return C; }
  try{ await getCloud(); if(C.signedInHere&&C.signedInHere()) tsNote(); }catch(_){}   /* ve-cloud: from the last answer kept here */
  async function refreshAccount(){
    const st=C.sessionState?await C.sessionState():{session:await C.session()}; me=st.session&&st.session.user;
    if(!me&&st.offline) throw Object.assign(new Error(st.slow?'The connection is too slow right now. Try again in a moment.':'No connection. Check your internet and try again.'),{offline:true});   // the sign-in is kept; it only could not be refreshed
    $('acct').textContent=me?(me.email===C.teamEmail?'Team':(me.email||'Account')):'Sign in'; $('acct').classList.toggle('on',!!me);
    member=!!(me&&await (C.checkMember||C.isMember)());   // checkMember throws when offline, so no signal never reads as "not on the team"
    owner=false; if(member){ try{ const m=await C.members(); owner=m.some(x=>x.email===(me.email||'').toLowerCase()&&x.role==='owner'); }catch(_){} }
    return member;
  }
  /* load once at a time; sign-in events for the same person don't reload (that used to redraw the list under your finger) */
  function loadSaved(force){ if(loading&&!force) return loading; loading=doLoad().finally(()=>{ loading=null; }); return loading; }
  function skel(n){ return Array.from({length:n},()=>'<div class="sv-card sv-skel" aria-hidden="true"><span class="sv-open"><span class="sv-thumb"></span><span class="sv-txt"><span class="sv-line"></span><span class="sv-line short"></span></span></span></div>').join(''); }
  /* a friendly note for empty, signed-out and error states: icon, title, one line, an optional button */
  const note=(ic,title,text,btn)=>`<div class="sv-note"><span class="sn-ic" aria-hidden="true">${ic}</span><div class="sn-txt"><b>${title}</b><p>${text}</p></div>${btn||''}</div>`;
  /* no signal or a slow cloud (1.46.0): a calm note with Try again on Home and Saved, never a blank row or a skeleton that never ends.
     A list already on screen stays (a toast says it could not refresh); when the phone is back online it loads again by itself. */
  const OFF_IC=svg('<path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/>');
  const SLOW_MS=8000, againBtn='<button type="button" class="btn slim" data-reload>Try again</button>';
  const netDown=e=>!!e&&(!!e.offline||navigator.onLine===false||!!(C&&C.netErr&&C.netErr(e)));
  const offNote=()=>note(OFF_IC,'You’re offline','You can still make and save pictures. Your team’s designs come back when you’re online.',againBtn);
  const slowNote=()=>note(ICON.clock,'Still loading…','The connection is slow. Your team’s designs show as soon as they arrive.',againBtn);
  function showNote(h){ cloudNote=h; endSelect(true); closeFind(true);
    $('savedRowList').innerHTML=h; $('savedCount').textContent=''; $('spCount').textContent='';
    $('colChips').hidden=$('tagBtn').hidden=$('tagLine').hidden=$('sortBtn').hidden=$('findBtn').hidden=$('savedTip').hidden=$('selBtn').hidden=true; $('savedGrid').innerHTML=''; $('savedEmpty').hidden=false; $('savedEmpty').innerHTML=h; }
  const showing=()=>loaded&&member&&all.length>0;   // a list of designs is on screen
  async function doLoad(){
    const run=++loadRun; clearTimeout(slowT);
    let signedIn=true; try{ signedIn=!C||!C.signedInHere||C.signedInHere(); }catch(_){}
    if(!showing()&&signedIn){ cloudNote=''; $('savedRowList').innerHTML=skel(4); $('savedGrid').innerHTML=skel(6); $('savedEmpty').hidden=true; }
    slowT=setTimeout(()=>{ if(run===loadRun&&!showing()) showNote(slowNote()); },SLOW_MS);
    try{
      if(navigator.onLine===false) throw Object.assign(new Error('No connection. Check your internet and try again.'),{offline:true});
      await getCloud();
      const member=await refreshAccount(); if(run!==loadRun) return; loadedFor=me?me.id:null;
      if(!member){ all=[]; cols=[]; loaded=true; cloudNote=''; if(window.StudioSearch) StudioSearch.refresh(); signedOut(); return; }
      if(!all.length&&!cloudNote){ $('savedRowList').innerHTML=skel(4); $('savedGrid').innerHTML=skel(6); $('savedEmpty').hidden=true; }
      calHome();   // 2.5.0: the Plan row loads next to the designs, not after them
      const got=await Promise.all([C.designs(B.id),C.collections(B.id)]); if(run!==loadRun) return;   // a newer load (Try again) took over
      [all,cols]=got; cloudNote=''; loaded=true; paint(); keepSaved();
      fillWords(run);   // 2.53.0
    }catch(err){ if(run!==loadRun) return;
      const net=netDown(err), slow=net&&/slow/i.test(err.message||'');
      if(showing()){ hubToast(net?(slow?'The connection is slow. These are your designs from before.':'You’re offline. These are your designs from before.'):'Could not refresh the saved designs: '+(err.message||err)); return; }
      loaded=false; showNote(net?(slow?slowNote():offNote()):note(ICON.rotate,'Could not load the saved designs',esc(err.message||String(err)),againBtn));
    }finally{ if(run===loadRun) clearTimeout(slowT); }
  }
  addEventListener('online',()=>{ if(cloudNote) loadSaved(true); });   // back online: load again without a tap
  function signedOut(){
    const h=me?note(ICON.user,'Not on the team yet','Ask the owner to add this email to the team.'):note(ICON.bookmark,'Your team’s designs live here','Sign in to see them.','<button type="button" class="link" data-signin>Sign in</button>');
    showNote(h); cloudNote=''; keptClear();
  }
  document.addEventListener('click',async e=>{ if(e.target.closest('[data-signin]')){ if(await ensureMember()) loadSaved(true); } else if(e.target.closest('[data-reload]')) loadSaved(true); });
  const lastUse=d=>Math.max(+new Date(d.used_at||0),+new Date(d.updated_at||0));
  const svSec=t=>{ const n=new Date(), d0=new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime(), day=864e5, d=new Date(t);
    if(t>=d0-6*day) return 'This week';   /* days would leave half-empty rows in a 3-column grid */
    if(d.getFullYear()===n.getFullYear()&&d.getMonth()===n.getMonth()) return 'Earlier this month';
    return d.toLocaleDateString('en-GB',d.getFullYear()===n.getFullYear()?{month:'long'}:{month:'long',year:'numeric'}); };
  /* the name on a card: an automatic name ("Restock – 24 Oct") shows only "Restock" when its date is the day under it anyway,
     so the name fits on one line (1.6.0); the full name stays in the menu, Peek, search and the tooltip */
  const cardName=d=>{ const m=/^(.+) – (\d{1,2} [A-Z][a-z]{2})$/.exec(d.name||''); return m&&m[1]===toolName(d.tool)&&m[2]===dayTag(lastUse(d)).replace(/ \d{4}$/,'')?m[1]:d.name; };
  function thumbImg(d){ const u=urls[d.thumb_path]; return `<img alt="" decoding="async" draggable="false" data-path="${esc(d.thumb_path||'')}"${u?` src="${u}"`:''}>`; }
  function fillThumbs(list){ const need=list.map(d=>d.thumb_path).filter(p=>p&&!urls[p]); const apply=()=>document.querySelectorAll('img[data-path]').forEach(i=>{ const u=urls[i.dataset.path]; if(u&&i.getAttribute('src')!==u) i.src=u; });
    if(!need.length) return apply(); C.fileUrls(need).then(u=>{ Object.assign(urls,u); Object.keys(u).forEach(k=>{ urlAt[k]=Date.now(); }); keepSaved(); apply(); }).catch(()=>{}); }   // no signal: the cards keep their grey frames
  /* 2.32.0 (owner, 16 Nov 2026): team templates live in Templates only. Saved shows designs; a template reaches Saved only when
     someone opens it, changes it and saves it as a design. A collection that holds only templates is a Templates chip (tplCols),
     never a Saved chip; a collection with designs in it shows in Saved with its designs counted. Search still finds templates. */
  const savedOnly=()=>all.filter(d=>d.kind!=='template');
  /* bsr-saved (3.50.0): every design's folder and tags (worked out once per list; old collections map into folders + tags) */
  const plMemo=new WeakMap(), colOf=id=>cols.find(c=>c.id===id);
  function pl(d){ const k=(d.collections||[]).join('\n')+'\t'+(d.tags||[]).join('\n')+'\t'+(d.format||'')+'\t'+d.tool; const m=plMemo.get(d);
    if(m&&m.k===k&&m.c===cols) return m.p; const p=placeOf(B,d,(d.collections||[]).map(colOf).filter(Boolean)); plMemo.set(d,{k,c:cols,p}); return p; }
  const hasTag=(d,t)=>{ const k=normText(t); return pl(d).tags.some(x=>normText(x)===k); };
  const TAG_SVG=svg('<path d="M12.6 2.6 21 11a2 2 0 0 1 0 2.8L13.8 21a2 2 0 0 1-2.8 0L2.6 12.6A2 2 0 0 1 2 11.2V4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 1.4.6z"/><circle cx="7.5" cy="7.5" r="1.5"/>',16);
  const monthKey=t=>{ const m=/^([A-Za-z]+)\s+(\d{4})$/.exec(t); return m?+m[2]*12+MONTHS_EN.findIndex(x=>x.toLowerCase()===m[1].toLowerCase()||x.slice(0,3).toLowerCase()===m[1].toLowerCase()):0; };
  const tplOnlyCol=id=>{ let t=0; for(const d of all){ if(!d.collections.includes(id)) continue; if(d.kind!=='template') return false; t++; } return t>0; };
  const svCard=(d,i,page)=>svCardOld(d,i,page);   /* page: the Saved page's cards also name their first collection (2.4.0) */
  const svPlay=d=>{ const b=vidBadge(d); return b?`<button type="button" class="sv-play" data-vplay="${esc(d.id)}" aria-label="Play ${esc(d.name)}">${b}</button>`:''; };   /* video everywhere: beside the link, over the picture's free corner */
  const playDesign=d=>playVideo({path:d.video.path,poster:urls[d.thumb_path]||'',title:d.name,actions:[{label:d.kind==='template'?'Use template':'Open',href:toolPage(d.tool)+'?design='+encodeURIComponent(d.id),main:true}]}).catch(()=>hubToast('The video did not open. Check your connection.'));
  document.addEventListener('click',e=>{ const b=e.target.closest('[data-vplay]'), d=b&&all.find(x=>x.id===b.dataset.vplay); if(d&&d.video){ e.preventDefault(); haptic('tick'); playDesign(d); } });
  const svCardOld=(d,i,page)=>{ const tpl=d.kind==='template';
    return `<div class="sv-card${sel&&sel.has(d.id)?' picked':''}" data-id="${esc(d.id)}" style="--i:${Math.min(i,12)}"><a class="sv-open" href="${toolPage(d.tool)}?design=${encodeURIComponent(d.id)}" draggable="false" aria-label="${esc(d.name)}, ${esc(toolName(d.tool))}${tpl?', template':''}. Press and hold for more."><span class="sv-thumb">${thumbImg(d)}${tpl?'<em class="sv-badge">Template</em>':''}${rvChip(d)}<span class="sv-check" aria-hidden="true">${ICON.check}</span></span><span class="sv-txt" dir="auto"><b class="nm2" title="${esc(d.name)}">${esc(cardName(d))}</b>${page?findSnip(d):''}<span><bdi>${esc(ago(lastUse(d)))}</bdi>${(()=>{ if(!page) return ''; const p=pl(d), c=filter==='all'?p.folder:p.tags.find(t=>!isMonthTag(t)&&(!tagF||normText(t)!==normText(tagF))); return c?`<span class="sv-colw"> · <bdi class="sv-col">${esc(c)}</bdi></span>`:''; })()}</span></span></a>${svPlay(d)}<button type="button" class="sv-more" data-dmore="${esc(d.id)}" aria-label="More for ${esc(d.name)}">${ICON.more}</button></div>`; };
  const emptyNote=note(ICON.bookmark,'Nothing saved yet','Save in any tool and it shows here, for the whole team.','<button type="button" class="btn slim" data-new>Make a design</button>');
  function paint(){ if(window.StudioSearch) StudioSearch.refresh(); paintRow(); paintPage(); paintJump(); rvHome();   /* review (mega) hook */ if(tplApi&&curView()==='templates') tplApi.refresh(); }
  /* home: the latest designs in one row, and See all */
  function paintRow(){
    if(!loaded||!member) return;
    const pool=savedOnly(), recent=[...pool].sort((a,b)=>lastUse(b)-lastUse(a)).slice(0,10);
    $('savedCount').textContent=pool.length?String(pool.length):'';
    $('savedRowList').innerHTML=recent.length?recent.map(svCard).join('')+(pool.length>recent.length?`<a class="sv-all" href="#saved" data-see-all><span>${ICON.next}</span>See all ${pool.length}</a>`:''):emptyNote;
    fillThumbs(recent);
  }
  /* the Saved page: one row of folder chips (All first, then the brand's fixed folders that hold designs), a slim tag row under it
     (bsr-saved 3.50.0; month tags of months that have ended fold into one "Past" chip), the sort button, a grid of pictures */
  function paintPage(){
    if(!loaded){ if(!cloudNote&&(member||!me)) $('savedGrid').innerHTML=skel(6); return; }   // a note (offline, slow) stays
    if(!member) return;
    const all=savedOnly();   // 2.32.0: templates stay in Templates (see savedOnly)
    const has=!!all.length, fc=new Map(); all.forEach(d=>{ const f=pl(d).folder; fc.set(f,(fc.get(f)||0)+1); });
    const F=foldersOf(B).filter(f=>fc.get(f.name));
    if(filter!=='all'&&!F.some(f=>'f:'+f.name===filter)){ filter='all'; if(!tagF.length){ svAllY=0; NAV.drop('sv-col'); } }   /* r6-nav */
    $('sortLbl').textContent=sortBy==='name'?'A to Z':SORTS[sortBy]; $('sortBtn').setAttribute('aria-label','Sort: '+SORTS[sortBy]); $('sortBtn').hidden=!has||!!sel;
    $('colChips').hidden=!has||!F.length;
    $('colChips').innerHTML=`<button type="button" class="chip" data-f="all" aria-pressed="${filter==='all'}">All <i>${all.length}</i></button>`+F.map(f=>`<button type="button" class="chip col" dir="auto" data-f="f:${esc(f.name)}" aria-pressed="${filter==='f:'+f.name}">${ICON.folder}<span>${esc(f.name)}</span> <i>${fc.get(f.name)}</i></button>`).join('');
    { const box=$('colChips'), keep=()=>{ const on=box.querySelector('[aria-pressed="true"]'); if(!on||box.hidden) return; const br=box.getBoundingClientRect(), r=on.getBoundingClientRect();   // the chosen folder stays in view
      if(r.right>br.right-36) box.scrollLeft+=r.right-br.right+36; else if(r.left<br.left+8) box.scrollLeft-=br.left+8-r.left; };
      keep(); clearTimeout(box._keep); box._keep=setTimeout(keep,450); }
    const inF=filter==='all'?all:all.filter(d=>'f:'+pl(d).folder===filter);
    /* bc-hub: the tags sit in the Filter sheet; the line under the row says what is on */
    const tl=inF.map(d=>pl(d).tags), kept=tagsIn(tl,tagF);
    if(kept.length!==tagF.length){ tagF=kept; if(!tagF.length&&filter==='all'){ svAllY=0; NAV.drop('sv-col'); } }
    tagUI($('tagBtn'),$('tagLine'),tagF,has&&tl.some(t=>t.length)); if(sel) $('tagBtn').hidden=true;
    const list=inF.filter(d=>tagMatch(pl(d).tags,tagF)&&findHit(d));
    list.sort(sortBy==='name'?(a,b)=>a.name.localeCompare(b.name):sortBy==='oldest'?(a,b)=>lastUse(a)-lastUse(b):(a,b)=>lastUse(b)-lastUse(a));
    $('findBtn').hidden=!has||!!sel||!$('findRow').hidden;
    $('spCount').textContent=has?(list.length===all.length?all.length+' design'+(all.length===1?'':'s'):list.length+' of '+all.length):'';
    $('savedTip').hidden=!has||!list.length||list.length>=6||!!findQ;   // a few designs: a tip under them, so the page isn't bare
    shown=list; $('selBtn').hidden=!has;
    if(sel){ const ids=new Set(list.map(d=>d.id)); [...sel].forEach(id=>{ if(!ids.has(id)) sel.delete(id); }); }   // only what you can see stays ticked
    if(!has){ endSelect(true); $('savedGrid').innerHTML=''; $('savedEmpty').hidden=false; $('savedEmpty').innerHTML=emptyNote; return; }
    $('savedEmpty').hidden=!!list.length; if(!list.length) $('savedEmpty').innerHTML=findQ
      ?note(ICON.search,'No saved design matches “'+esc(findQ.trim())+'”','Try part of the name, a folder, a tag, or a time such as last month.','<button type="button" class="btn slim ghost" data-clearfind>Clear search</button>')
      :note(ICON.search,'No saved design matches that','Try another folder or tag.','<button type="button" class="btn slim ghost" data-showall>Show all</button>');
    /* 2.78.0: sections by time (This week, Earlier this month, then each month) when sorted by time and there are
       6+ designs in 2+ sections; a small heading across the grid, the cards keep their order and their index */
    const secs=sortBy!=='name'&&list.length>=6?list.map(d=>svSec(lastUse(d))):null, many=secs&&new Set(secs).size>1;
    $('savedGrid').innerHTML=list.map((d,i)=>(many&&(!i||secs[i]!==secs[i-1])?`<h3 class="sv-sec"${!i?' data-first':''}>${esc(secs[i])}</h3>`:'')+svCard(d,i,true)).join('');
    fillThumbs(list); paintSel();
  }
  /* Sort: a small sheet in Studio's style (not the browser's list), a tick on the choice; picking one closes it */
  /* instant Saved (2.4.0, from the archived preview): the last list is kept on this device per brand (names, tools, collections,
     picture paths, times; picture links only while fresh), so Home and Saved paint at once and then refresh quietly */
  const KEPT='studio:saved:kept:'+B.id, KEPT_FRESH=40*60e3;
  function keepSaved(){ if(!loaded||!member) return; clearTimeout(keepSaved.t); keepSaved.t=setTimeout(()=>{ try{
    const keys=['id','name','tool','kind','format','thumb_path','updated_at','used_at','created_at','collections','tags','author','review','review_by','review_at','campaign_id','caption','hashtags','video'], u={}, now=Date.now();
    all.slice(0,80).forEach(d=>{ if(d.thumb_path&&urls[d.thumb_path]&&now-(urlAt[d.thumb_path]||0)<KEPT_FRESH) u[d.thumb_path]=[urls[d.thumb_path],urlAt[d.thumb_path]]; });
    localStorage.setItem(KEPT,JSON.stringify({at:now,all:all.map(d=>{ const o={}; keys.forEach(k=>{ if(d[k]!==undefined) o[k]=d[k]; }); return o; }),cols:cols.map(c=>({id:c.id,name:c.name,count:c.count,cover_design:c.cover_design,created_at:c.created_at||null})),u})); }catch(_){} },500); }
  function keptLoad(){ try{ const r=JSON.parse(localStorage.getItem(KEPT)||'null'); if(!r||!Array.isArray(r.all)||!r.all.length) return null; const now=Date.now();
    Object.entries(r.u||{}).forEach(([k,v])=>{ if(Array.isArray(v)&&now-v[1]<KEPT_FRESH){ urls[k]=v[0]; urlAt[k]=v[1]; } });
    return {all:r.all.map(d=>({review:null,caption:null,hashtags:null,author:null,campaign_id:null,format:null,collections:[],tags:[],...d})),cols:r.cols||[]}; }catch(_){ return null; } }
  function keptClear(){ try{ localStorage.removeItem(KEPT); localStorage.removeItem('studio:next:saved:'+B.id); }catch(_){} }
  $('sortBtn').addEventListener('click',()=>{ const btn=$('sortBtn'); haptic('tick');
    const d=dialog(`<div class="dlg-body sort-sheet"><h3 id="sortH">Sort by</h3><div class="sort-opts" role="radiogroup" aria-labelledby="sortH">${Object.entries(SORTS).map(([k,l])=>`<button type="button" class="sort-opt" role="radio" data-sort="${k}" aria-checked="${k===sortBy}"><span>${l}</span>${ICON.check}</button>`).join('')}</div></div>`,'sort-dlg');
    btn.setAttribute('aria-expanded','true'); d.setAttribute('aria-labelledby','sortH');
    d.querySelector('.sort-opt[aria-checked="true"]').focus({preventScroll:true});
    d.querySelector('.sort-opts').addEventListener('click',e=>{ const o=e.target.closest('[data-sort]'); if(!o) return;
      sortBy=o.dataset.sort; store('studio:savedSort',sortBy); haptic('tick'); d.close(); paintPage(); });
    d.querySelector('.sort-opts').addEventListener('keydown',e=>{ if(!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const o=[...d.querySelectorAll('.sort-opt')], i=o.indexOf(document.activeElement); o[(i+(e.key==='ArrowDown'?1:o.length-1))%o.length].focus(); });
    d.addEventListener('close',()=>{ btn.setAttribute('aria-expanded','false'); }); });
  $('colChips').addEventListener('click',e=>{ const b=e.target.closest('[data-f]'); if(b){ if(b.dataset.f==='all'&&filter==='all') setFilter('all',[]); else setFilter(b.dataset.f==='all'||filter===b.dataset.f?'all':b.dataset.f); haptic('tick'); } });   // tap a folder again: All; All again: tags off too
  /* bc-hub: Filter opens the sheet of tags; the line under it opens it too, its ✕ clears */
  function openTags(){ haptic('tick'); const inF=savedOnly().filter(d=>filter==='all'||'f:'+pl(d).folder===filter), btn=$('tagBtn');
    tagSheet({lists:inF.map(d=>pl(d).tags),picked:tagF,noun:'design',count:p=>inF.filter(d=>tagMatch(pl(d).tags,p)&&findHit(d)).length,done:p=>{ NAV.idle(()=>setFilter(filter,p)); btn.focus({preventScroll:true}); },fail:()=>hubToast('The filter did not open. Check your connection.')}); }
  $('tagBtn').addEventListener('click',openTags);
  $('tagLine').addEventListener('click',e=>{ if(e.target.closest('[data-tf-clear]')){ haptic('tick'); setFilter(filter,null); } else if(e.target.closest('[data-tf-open]')) openTags(); });
  $('savedEmpty').addEventListener('click',e=>{ if(e.target.closest('[data-showall]')){ setFilter('all',null); } else if(e.target.closest('[data-clearfind]')) setFind('',true); });
  /* Search on the Saved page (1.27.0): the magnifier opens a box under the title; every word typed must match the design's name,
     its tool or one of its collections (Arabic folded like the hub search), or a day word (1.32.0, below). It works inside the chosen collection and sort;
     Cancel, Escape or leaving the page clears it. */
  /* Day words (1.32.0): "today", "yesterday" and "this week" (today and the 6 days before) match a design by the day it was
     last used, the date the sort uses. The brand kit can add words in its own language (B.findDates={today:[…],yesterday:[…],
     week:[…]}), folded like the rest. A design whose name has the word still matches by name ("Today's offer"). */
  /* 3.11.0: also "last week" (7 to 13 days ago), "this month", "last month" and month names ("October", "Oct": the last 12 months) */
  const DAY_WORDS={today:['today'],yesterday:['yesterday'],week:['this week'],lastweek:['last week'],month:['this month'],lastmonth:['last month']};
  const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
  let dayWords=null;
  const getDayWords=()=>dayWords||(dayWords=[...Object.entries(DAY_WORDS).flatMap(([k,l])=>[...l,...(((B.findDates||{})[k])||[])].map(w=>[k,normText(w)])),
      ...MONTHS.flatMap((m,i)=>[...new Set([m,m.slice(0,3),...((((B.findDates||{}).months)||[])[i]?[].concat(B.findDates.months[i]):[])])].map(w=>['m:'+i,normText(w)]))]
    .filter(([,w])=>w).sort((a,b)=>b[1].length-a[1].length));
  function onDay(d,k){ const t=lastUse(d), day=new Date(); day.setHours(0,0,0,0);
    const back=n=>{ const x=new Date(day); x.setDate(x.getDate()-n); return +x; };
    if(k.startsWith('m:')){ const x=new Date(t); return x.getMonth()===+k.slice(2)&&t>=back(365); }
    const m0=new Date(day.getFullYear(),day.getMonth(),1), m1=new Date(day.getFullYear(),day.getMonth()-1,1);
    return k==='today'?t>=+day:k==='yesterday'?t>=back(1)&&t<+day:k==='lastweek'?t>=back(13)&&t<back(6):k==='month'?t>=+m0:k==='lastmonth'?t>=+m1&&t<+m0:t>=back(6); }
  /* 3.11.0: a design found by the words inside it (not its name, tool or collection) shows those words under its name, so you see why */
  function findSnip(d){ if(!findQ.trim()||!d.words) return '';
    let q=' '+normText(findQ)+' '; for(const [,w] of getDayWords()) q=q.split(' '+w+' ').join(' ');
    const own=normText([d.name,toolName(d.tool),pl(d).folder,...pl(d).tags,...(d.author?[d.author]:[])].join(' ')), ws=q.split(' ').filter(w=>w&&!own.includes(w));
    if(!ws.length) return ''; const M=normMap(d.words), i=M.n.indexOf(ws[0]); if(i<0) return '';
    const raw=String(d.words), a=M.m[i], z=M.m[Math.min(M.m.length-1,i+ws[0].length-1)]+1, from=Math.max(0,raw.lastIndexOf(' ',a)+1), to=Math.min(raw.length,(raw.indexOf(' ',z+24)+1||raw.length+1)-1);   /* start at the word itself: a narrow card always shows the match */
    return `<span class="sv-hit" dir="auto">${from>0?'…':''}${esc(raw.slice(from,a))}<mark>${esc(raw.slice(a,z))}</mark>${esc(raw.slice(z,to))}${to<raw.length?'…':''}</span>`; }
  /* 2.53.0: designs saved before 2.16.0 have no words in the list; this device works them out from their recipes in the background
     (20 at a time, up to 120 per load), keeps them in studio:words:<brand> by updated_at, and Saved / hub search then find them by
     the words inside. Read-only: nothing goes back to the cloud. */
  async function fillWords(run){ if(!C||!C.designWords) return; const WK='studio:words:'+B.id, cache=store(WK)||{}; let hit=false;
    const fresh=d=>cache[d.id]&&cache[d.id].u===d.updated_at;
    all.forEach(d=>{ if(!d.words&&fresh(d)){ d.words=cache[d.id].w; hit=true; } });
    const need=all.filter(d=>!d.words&&!fresh(d)).map(d=>d.id).slice(0,120);
    for(let i=0;i<need.length;i+=20){ if(run!==loadRun) return; let got; try{ got=await C.designWords(need.slice(i,i+20)); }catch(_){ break; } if(run!==loadRun) return;
      all.forEach(d=>{ if(d.id in got){ cache[d.id]={u:d.updated_at,w:got[d.id]}; if(got[d.id]){ d.words=got[d.id]; hit=true; } } }); }
    const ids=new Set(all.map(d=>d.id)); Object.keys(cache).forEach(k=>{ if(!ids.has(k)) delete cache[k]; }); store(WK,cache);
    if(hit){ keepSaved(); if(window.StudioSearch) StudioSearch.refresh(); if(findQ.trim()) paintPage(); } }
  function findHit(d){ if(!findQ.trim()) return true;
    const hay=normText([d.name,toolName(d.tool),pl(d).folder,...pl(d).tags,...(d.author?[d.author]:[]),serName(d.series_id),d.caption||'',d.words||''].join(' '));   /* bsr-search: + series and caption */
    let q=' '+normText(findQ)+' ';
    for(const [k,w] of getDayWords()) while(q.includes(' '+w+' ')){ if(!hay.includes(w)&&!onDay(d,k)) return false; q=q.replace(' '+w+' ',' '); }
    const ws=q.split(' ').filter(Boolean); return ws.every(w=>hay.includes(w))||!!(window.StudioSearch&&StudioSearch.hitText&&StudioSearch.hitText(hay,ws)); }   /* bsr-search: the hub's matcher forgives a small typo */
  function setFind(v,focus){ findQ=v; const i=$('findIn'); if(i.value!==v) i.value=v; $('findClr').hidden=!v; paintPage(); if(focus) i.focus({preventScroll:true}); }
  function openFind(){ haptic('tick'); $('findRow').hidden=false; $('findBtn').hidden=true; $('findBtn').setAttribute('aria-expanded','true'); $('findIn').focus({preventScroll:true}); }
  function closeFind(quiet){ const was=!$('findRow').hidden||findQ; $('findRow').hidden=true; $('findBtn').setAttribute('aria-expanded','false'); $('findIn').value=''; $('findClr').hidden=true; findQ='';
    if(!quiet&&was){ paintPage(); $('findBtn').focus({preventScroll:true}); } }
  $('findBtn').addEventListener('click',openFind);
  $('findIn').addEventListener('input',e=>setFind(e.target.value));
  $('findIn').addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeFind(); } else if(e.key==='Enter'){ e.preventDefault(); e.target.blur(); } });
  $('findClr').addEventListener('click',()=>{ haptic('tick'); setFind('',true); });
  $('findX').addEventListener('click',()=>closeFind());
  /* bsr-saved: folders are fixed (the brand kit), so there is no Rename / Delete menu on a folder any more */
  /* "Make a design" (empty Saved): the + menu */
  document.addEventListener('click',e=>{ if(e.target.closest('[data-new]')) $('fab').click(); });
  /* a small menu under a button: arrow keys move, Escape / a tap outside / scrolling closes it, focus goes back to the button */
  function popMenu(btn,items){
    const old=document.querySelector('.pop-menu'); if(old){ if(old._close) old._close(false); else old.remove(); }
    const m=document.createElement('div'); m.className='pop-menu'; m.setAttribute('role','menu'); m.setAttribute('aria-label',btn.getAttribute('aria-label')||'Options');
    m.innerHTML=items.map(it=>`<button type="button" role="menuitem" class="pm-item${it.danger?' danger':''}" id="${it.id}">${it.icon}<span>${esc(it.label)}</span></button>`).join('');
    document.body.appendChild(m);
    const r=btn.getBoundingClientRect(), w=m.offsetWidth, h=m.offsetHeight, rtl=getComputedStyle(btn).direction==='rtl';
    const x=Math.max(8,Math.min(innerWidth-w-8,rtl?r.left:r.right-w)); let y=r.bottom+8; if(y+h>innerHeight-8) y=Math.max(8,r.top-h-8);
    m.style.left=x+'px'; m.style.top=y+'px'; m.style.transformOrigin=`${rtl?'left':'right'} ${y<r.top?'bottom':'top'}`;
    btn.setAttribute('aria-expanded','true');
    const btns=[...m.querySelectorAll('[role=menuitem]')];
    NAV.push(m,()=>close(true));   // r3-nav: Back closes the menu first
    const close=back=>{ m.remove(); NAV.drop(m); btn.setAttribute('aria-expanded','false'); removeEventListener('pointerdown',out,true); removeEventListener('scroll',shut,true); removeEventListener('resize',shut); document.removeEventListener('keydown',key,true); if(back&&btn.isConnected) btn.focus({preventScroll:true}); };
    m._close=close;
    const out=e=>{ if(!m.contains(e.target)&&!btn.contains(e.target)) close(false); };
    const shut=e=>{ if(!e||!m.contains(e.target)) close(false); };
    const key=e=>{ const i=btns.indexOf(document.activeElement);
      if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); close(true); }
      else if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); btns[(i+(e.key==='ArrowDown'?1:btns.length-1))%btns.length].focus(); }
      else if(e.key==='Tab') close(false); };
    btn.addEventListener('click',function again(e){ if(m.isConnected){ e.stopImmediatePropagation(); close(true); } btn.removeEventListener('click',again,true); },{capture:true,once:true});
    addEventListener('pointerdown',out,true); addEventListener('scroll',shut,true); addEventListener('resize',shut); document.addEventListener('keydown',key,true);
    m.addEventListener('click',e=>{ const b=e.target.closest('[role=menuitem]'); if(!b) return; const it=items.find(x=>x.id===b.id); close(false); if(it) it.run(); });
    btns[0].focus({preventScroll:true});
  }
  /* Select (Saved page): tick several designs, then put them in a collection, take them out of the one you're looking at,
     or delete them, in one go. The bottom bar swaps for the actions; ✕, Escape, Back or leaving the page stops selecting. */
  const plural=(n,w)=>n+' '+w+(n===1?'':'s');
  function startSelect(id,keep){ sel=new Set(id?[id]:[]); document.body.classList.add('selecting'); $('selBar').hidden=false; haptic('tick');
    NAV.push('select',()=>endSelect(false,true));   // r3-nav: Back ends select first
    if(keep) paintSel(); else paintPage(); }   // keep: the grid stays as it is (a finger is still on one of its cards)
  function endSelect(quiet,fromBack){ if(!sel) return; sel=null; document.body.classList.remove('selecting'); $('selBar').hidden=true;
    if(!fromBack) NAV.drop('select');   // drop the select step from history, so Back goes home next
    if(quiet) paintSel(); else paintPage(); }
  function paintSel(){
    const on=!!sel, n=on?sel.size:0, back=$('savedBack');
    $('savedH').textContent=on?(n?n+' selected':'Select designs'):'Saved designs';
    if(on) $('spCount').textContent=n?'Tap more, or pick what to do below':'Tap the designs you want';
    back.innerHTML=on?ICON.close:ICON.back; back.setAttribute('aria-label',on?'Stop selecting':'Back to home');
    const sb=$('selBtn'), every=on&&shown.length&&n===shown.length;
    sb.textContent=on?(every?'Clear':'Select all'):'Select'; sb.setAttribute('aria-pressed',String(on));
    $('sortBtn').hidden=on||!all.length; if(on) $('tagBtn').hidden=$('tagLine').hidden=true; $('findBtn').hidden=on||!all.length||!$('findRow').hidden;
    document.querySelectorAll('#savedGrid .sv-card').forEach(c=>{ const p=on&&sel.has(c.dataset.id), a=c.querySelector('.sv-open');
      c.classList.toggle('picked',p); if(on){ a.setAttribute('role','checkbox'); a.setAttribute('aria-checked',String(p)); } else { a.removeAttribute('role'); a.removeAttribute('aria-checked'); } });
    $('selCol').setAttribute('aria-label','Move to a folder or series'); $('selOut').setAttribute('aria-label','Add a tag');
    ['selCol','selOut','selSave','selDel'].forEach(id=>$(id).disabled=!n);
  }
  /* Save pictures (1.18.0): each selected design's picture at full quality, in one share sheet (phone) or one ZIP (computer).
     assets/render.js draws them in hidden frames of their tools, with the same code as Save. The button sits before Delete. */
  { const b=document.createElement('button'); b.type='button'; b.className='sel-act'; b.id='selSave'; b.disabled=true; b.innerHTML=ICON.download+'<span>Save pictures</span>';
    $('selBar').insertBefore(b,$('selDel'));
    b.addEventListener('click',async()=>{ const list=picked(); if(!list.length) return; haptic('tick');
      let R; try{ R=await lazy('render'); }catch(_){ hubToast('Could not start saving. Check your connection and try again.'); return; }
      await R.saveDesigns(list,{toast:hubToast,done:()=>{ if(sel) endSelect(true); }}); }); }
  function toggleSel(id){ if(!sel) return; sel.has(id)?sel.delete(id):sel.add(id); haptic('tick'); paintSel(); }
  $('selBtn').addEventListener('click',()=>{ if(!sel) return startSelect();
    if(shown.length&&sel.size===shown.length) sel.clear(); else shown.forEach(d=>sel.add(d.id)); haptic('tick'); paintSel(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&sel&&!document.querySelector('dialog[open],.pop-menu')){ e.preventDefault(); endSelect(); } });
  /* "/" on a computer jumps into search, like many web apps: Saved → its own search, Home → the Studio search. Never while typing or with a pop-up open */
  document.addEventListener('keydown',e=>{ if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey) return; const t=e.target;
    if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||document.querySelector('dialog[open],.pop-menu')) return;
    if(!$('saved').hidden){ if($('findBtn').hidden&&$('findRow').hidden) return; e.preventDefault(); if($('findRow').hidden) openFind(); else $('findIn').focus(); }
    else if(curView()==='templates'&&tplApi&&tplApi.find){ e.preventDefault(); tplApi.find(); }
    else if(!$('homeView').hidden){ e.preventDefault(); $('uq').focus(); } });
  const picked=()=>all.filter(d=>sel&&sel.has(d.id));
  /* run one call per design, with a running count; stops at the first error and says how far it got */
  async function eachDesign(list,st,verb,fn){ for(let i=0;i<list.length;i++){ st(verb+' '+(i+1)+' of '+list.length+'…'); await fn(list[i]); } }
  $('selDel').addEventListener('click',()=>{ const list=picked(); if(!list.length) return; const one=list.length===1;
    const cf=dialog(`<div class="dlg-body"><h3 dir="auto">Delete ${one?'“'+esc(list[0].name)+'”':plural(list.length,'design')}?</h3>
      <p class="small">This removes ${one?'the design and all its images':'these designs and all their images'} from Studio for the whole team. It can't be undone.</p>
      <div class="status" id="cfSt" role="status"></div>
      <div class="dlg-actions"><button type="button" class="mini" id="cfNo">Cancel</button><button type="button" class="btn danger" id="cfYes">Delete${one?'':' '+list.length}</button></div></div>`);
    const st=t=>{ cf.querySelector('#cfSt').textContent=t; };
    cf.querySelector('#cfNo').onclick=()=>cf.close();
    cf.querySelector('#cfYes').onclick=async()=>{ cf.querySelectorAll('button').forEach(x=>x.disabled=true); let done=0;
      try{ await eachDesign(list,st,'Deleting',async d=>{ await C.deleteDesign(d.id); done++; }); cf.close(); endSelect(true);
        all=all.filter(x=>!list.includes(x)); paint(); hubToast(one?'“'+list[0].name+'” deleted.':plural(list.length,'design')+' deleted.'); loadSaved(true); }
      catch(err){ st((done?plural(done,'design')+' deleted, then: ':'')+err.message); cf.querySelectorAll('button').forEach(x=>x.disabled=false); if(done) loadSaved(true); } }; });
  /* bsr-saved (3.50.0): put a design in a folder with these tags. Its old collections that still hold tags (before the migration) stay
     linked; a database with no tags column yet keeps a new tag as a collection, like a save does (saveCols) */
  async function applyPlace(d,folder,tags){ const legacy=(d.collections||[]).map(colOf).filter(c=>c&&!folderFor(B,c.name)), sc=saveCols(B,folder,tags,legacy);
    let names=sc.collections, ok=true;
    try{ d.tags=await C.setDesignTags(d.id,cleanTags(tags)); }catch(e){ if(e&&e.plain) ok=false; else throw e; }
    if(!ok) names=[...new Set([...names,...sc.tagCols])];
    const now=(d.collections||[]).map(colName).filter(Boolean);
    if(names.length!==now.length||names.some(n=>!now.includes(n))) await C.setDesignCollections(B.id,d.id,names); }
  /* bc-work: Move to… (assets/moveto.js): folder or series, one design or many, with Undo. Used by the design menu, the select bar, a series
     page and Templates' team cards */
  async function moveTo(list){ list=list.filter(Boolean); if(!list.length) return false;
    let M; try{ M=await lazy('moveto'); if(!loaded) await loadSaved(); }catch(_){ hubToast('Could not open that. Check your connection and try again.'); return false; }
    return M.open(list,{esc,icons:ICON,dialog,toast:hubToast,haptic,folders:foldersOf(B).map(f=>f.name),series:seriesKept(B.id),folderOf:d=>pl(d).folder,
      toFolder:(d,f)=>applyPlace(d,f,pl(d).tags),toSeries:(d,id)=>C.setSeries('design',d.id,id),
      snap:d=>({cols:(d.collections||[]).map(colName).filter(Boolean),tags:[...(d.tags||[])],series:d.series_id||null}),
      restore:async(d,w)=>{ await C.setDesignCollections(B.id,d.id,w.cols); try{ await C.setDesignTags(d.id,w.tags); }catch(e){ if(!(e&&e.plain)) throw e; }
        const now=all.find(x=>x.id===d.id)||d; if((now.series_id||null)!==w.series) await C.setSeries('design',d.id,w.series); },
      done:()=>placeChanged()}); }
  /* a design moved: the lists are read again, and an open series page with them */
  function placeChanged(){ return loadSaved(true).then(()=>{ if(serApi&&curView()==='series') serApi.reload(); }); }
  $('selCol').addEventListener('click',async()=>{ const list=picked(); if(list.length&&await moveTo(list)) endSelect(true); });
  /* Select → Tag: type a tag or tap one the team already uses; it is added to each (their folders stay) */
  $('selOut').addEventListener('click',()=>{ const list=picked(); if(!list.length) return;
    const known=new Map(); savedOnly().forEach(x=>pl(x).tags.forEach(t=>{ if(!pastMonthTag(t)) known.set(normText(t),t); })); known.set(normText(monthTag()),monthTag());
    const opts=[...known.values()].slice(0,12); let pick='';
    const d=dialog(`<div class="dlg-body"><h3 id="stH">Add a tag to ${plural(list.length,'design')}</h3><div class="chips" id="stChips"></div>
      <div class="inline"><input type="text" id="stNew" dir="auto" placeholder="Type a tag, e.g. a partner" maxlength="40" aria-label="New tag" enterkeyhint="done" autocomplete="off"></div>
      <div class="status" id="stSt" role="status"></div>
      <div class="dlg-actions"><button type="button" class="mini" id="stX">Cancel</button><button type="button" class="btn" id="stGo">Add</button></div></div>`);
    const chips=d.querySelector('#stChips'), inp=d.querySelector('#stNew'), go=d.querySelector('#stGo'), st=t=>{ d.querySelector('#stSt').textContent=t; };
    const draw=()=>{ chips.innerHTML=opts.map(t=>`<button type="button" class="chip" dir="auto" data-n="${esc(t)}" aria-pressed="${!inp.value.trim()&&pick===t}">${esc(t)}</button>`).join('');
      const name=cleanTags([inp.value.trim()||pick])[0]||''; go.disabled=!name; go.textContent=name?'Tag “'+name+'”':'Add'; };
    chips.onclick=e=>{ const c=e.target.closest('[data-n]'); if(!c) return; pick=c.dataset.n; inp.value=''; haptic('tick'); draw(); };
    inp.addEventListener('input',draw); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); go.click(); } });
    d.querySelector('#stX').onclick=()=>d.close();
    go.onclick=async()=>{ const name=cleanTags([inp.value.trim()||pick])[0]; if(!name) return; d.querySelectorAll('button,input').forEach(x=>x.disabled=true);
      try{ await eachDesign(list,st,'Tagging',async x=>{ if(!hasTag(x,name)) await applyPlace(x,pl(x).folder,[...pl(x).tags,name]); });
        d.close(); endSelect(true); hubToast('Tagged '+plural(list.length,'design')+' “'+name+'”.'); loadSaved(true); }
      catch(err){ st(err.message); d.querySelectorAll('button,input').forEach(x=>x.disabled=false); draw(); loadSaved(true); } };
    draw(); });

  /* press and hold a saved design (phones), right-click or ⋯ (computers): its actions. A short tap opens it. */
  let lp=null;
  const designOf=el=>{ const c=el&&el.closest('.sv-card'); return c?all.find(x=>x.id===c.dataset.id):null; };
  const cancelLp=()=>{ if(lp&&!lp.fired){ clearTimeout(lp.t); lp.a.classList.remove('pressing'); lp=null; } };
  document.addEventListener('pointerdown',e=>{ cancelLp(); lp=null; const a=e.target.closest('.sv-open'); if(!a||e.button>0||sel) return; const d=designOf(a); if(!d) return;
    a.classList.add('pressing'); const me2={x:e.clientX,y:e.clientY,a,fired:false}; me2.t=setTimeout(()=>{ me2.fired=true; a.classList.remove('pressing'); haptic('tick'); designSheet(d); },480); lp=me2; });
  document.addEventListener('pointermove',e=>{ if(lp&&!lp.fired&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10) cancelLp(); },{passive:true});
  document.addEventListener('pointerup',cancelLp); document.addEventListener('pointercancel',cancelLp);
  addEventListener('scroll',()=>{ if(lp) cancelLp(); },{passive:true,capture:true});
  document.addEventListener('keydown',()=>{ lp=null; });
  document.addEventListener('click',e=>{
    const a=e.target.closest('.sv-open'); if(a&&lp&&lp.fired){ e.preventDefault(); lp=null; return; }
    if(a&&sel){ e.preventDefault(); e.stopPropagation(); const c=a.closest('.sv-card'); if(c) toggleSel(c.dataset.id); return; }
    const m=e.target.closest('[data-dmore]'); if(m){ const d=all.find(x=>x.id===m.dataset.dmore); if(d) designSheet(d); } },true);
  document.addEventListener('contextmenu',e=>{ const a=e.target.closest('.sv-open'); if(!a) return; e.preventDefault(); if(lp&&lp.fired||sel) return; cancelLp(); const d=designOf(a); if(d&&!document.querySelector('dialog[open]')) designSheet(d); });

  /* Swipe to select (1.39.0), like Photos: drag across designs to tick (or untick) every design between the first one and the
     one under the finger or mouse; going back unticks again. In select mode: a mouse drag, or a finger that starts sideways (a
     finger that starts up or down still scrolls). Outside it: press and hold a design, then drag. While a swipe runs the page
     never scrolls by itself, except slowly near the top or bottom edge so a long run can go on. */
  let sw0=null, sw=null, swEat=false, swRaf=0;
  const cardAt=(x,y)=>{ for(const el of document.elementsFromPoint(x,y)){ const c=el.closest&&el.closest('#savedGrid .sv-card'); if(c) return c; }
    /* in a gap between designs: the nearest one, so a finger between two columns or rows keeps the run going */
    const g=$('savedGrid').getBoundingClientRect(); if(x<g.left||x>g.right||y<g.top-12||y>g.bottom+12) return null; let best=null, bd=1e9;
    for(const c of $('savedGrid').querySelectorAll('.sv-card')){ const r=c.getBoundingClientRect(), d=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom)); if(d<bd){ bd=d; best=c; } }
    return bd<=24?best:null; };
  function swPaint(){ if(!sw||!sel) return; const c=cardAt(sw.x,sw.y), i=c?shown.findIndex(d=>d.id===c.dataset.id):-1; if(i>=0) sw.cur=i;
    const lo=Math.min(sw.from,sw.cur), hi=Math.max(sw.from,sw.cur); let n=0;
    shown.forEach((d,j)=>{ const want=j>=lo&&j<=hi?sw.add:sw.before.has(d.id); if(want!==sel.has(d.id)){ want?sel.add(d.id):sel.delete(d.id); n++; } });
    if(n){ haptic('tick'); paintSel(); } }
  function swEdge(){ swRaf=0; if(!sw) return; const top=64, bot=Math.min(innerHeight,($('selBar').hidden?innerHeight:$('selBar').getBoundingClientRect().top))-24;
    const v=sw.y<top?-Math.ceil((top-sw.y)/4):sw.y>bot?Math.ceil((sw.y-bot)/4):0;
    if(v){ scrollBy(0,Math.max(-16,Math.min(16,v))); swPaint(); swRaf=requestAnimationFrame(swEdge); } }
  function swBegin(id){ const i=shown.findIndex(d=>d.id===id); if(i<0||!sel) return; cancelLp();
    sw={from:i,cur:i,add:sw0.hold||!sel.has(id),before:new Set(sel),x:sw0.x,y:sw0.y,pid:sw0.pid}; sw0=null; document.body.classList.add('swiping'); swPaint(); }
  function swEnd(){ sw0=null; if(!sw) return; sw=null; cancelAnimationFrame(swRaf); swRaf=0; document.body.classList.remove('swiping'); swEat=true; setTimeout(()=>{ swEat=false; },400); }
  document.addEventListener('pointerdown',e=>{ swEnd(); swEat=false; const a=e.target.closest('#savedGrid .sv-open'); if(!a||e.button>0||!e.isPrimary) return;
    sw0={x:e.clientX,y:e.clientY,id:a.closest('.sv-card').dataset.id,touch:e.pointerType!=='mouse',pid:e.pointerId,hold:false}; });
  document.addEventListener('pointermove',e=>{
    if(sw){ if(e.pointerId!==sw.pid) return; sw.x=e.clientX; sw.y=e.clientY; swPaint(); if(!swRaf) swRaf=requestAnimationFrame(swEdge); return; }
    if(!sw0||e.pointerId!==sw0.pid) return; const dx=e.clientX-sw0.x, dy=e.clientY-sw0.y, far=Math.hypot(dx,dy);
    if(!sel){   // press and hold, then drag: close the design's menu and start selecting from that design
      if(lp&&lp.fired&&sw0.touch&&far>12){ const dl=document.querySelector('dialog[open]'); if(dl) dl.close(); sw0.hold=true; startSelect(sw0.id,true); swBegin(sw0.id); }
      else if(far>12&&!(lp&&lp.fired)) sw0=null;
      return; }
    if(!sw0.touch){ if(far>6) swBegin(sw0.id); return; }
    if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)) swBegin(sw0.id); else if(Math.abs(dy)>8) sw0=null; },{passive:true});
  document.addEventListener('pointerup',swEnd); document.addEventListener('pointercancel',swEnd);
  /* a swipe in progress (or a held design about to become one) keeps the page still; a plain up-down finger scrolls as always */
  document.addEventListener('touchmove',e=>{ if(sw||(sw0&&!sel&&lp&&lp.fired)) e.preventDefault(); },{passive:false});
  addEventListener('click',e=>{ if(swEat&&e.target.closest&&e.target.closest('#savedGrid')){ swEat=false; e.preventDefault(); e.stopPropagation(); } },true);
  /* saved-versions (mega): every update keeps the one before it; Restore puts one back (and keeps the current as a version, so nothing is lost) */
  const relTime=t=>{ try{ const s=(new Date(t).getTime()-Date.now())/1000, f=new Intl.RelativeTimeFormat(document.documentElement.lang||undefined,{numeric:'auto'});
      const a=Math.abs(s); return a<60?f.format(0,'second'):a<3600?f.format(Math.round(s/60),'minute'):a<86400?f.format(Math.round(s/3600),'hour'):f.format(Math.round(s/86400),'day'); }catch(_){ return ago(t); } };
  /* captions (mega 4.3): a design's menu gets Caption (edit + Copy) and, when it has one, Copy caption (assets/captions.js, flag "team") */
  const capRows=(dsg,row)=>row('cap',ICON.pencil,'Caption')+((dsg.caption||(dsg.hashtags||[]).length)?row('capcopy',ICON.copy,'Copy caption'):'');
  async function capSheet(act,dsg,P,st,d){
    try{ const L=await lazy('captions',{css:1});
      if(act==='capcopy'){ L.copy(dsg.caption,dsg.hashtags,hubToast); return; }
      P.innerHTML='<div class="cap-box"><div id="capEdHost"></div><button type="button" class="mini solid" id="capSaveBtn">Save caption</button></div>';
      const ed=L.editor(P.querySelector('#capEdHost'),{brand:B,root:ROOT,caption:dsg.caption||'',tags:dsg.hashtags||[],toast:hubToast,poolLoad:()=>L.pool(C,B.id)});
      P.querySelector('#capSaveBtn').onclick=async()=>{ const v=ed.get(); try{ await C.setCaption(dsg.id,v.caption.trim()?v.caption:null,v.tags.length?v.tags:null); dsg.caption=v.caption.trim()?v.caption:null; dsg.hashtags=v.tags.length?v.tags:null; d.close(); hubToast('Caption saved.'); }catch(err){ st(err.message||'Could not save the caption.'); } };
    }catch(err){ st('The caption editor did not open. Check your connection.'); }
  }
  async function versionsSheet(dsg){
    const d=dialog(`<div class="dlg-body design-sheet"><h3 dir="auto">Versions of “${esc(dsg.name)}”</h3><p class="small">Restoring one keeps the current one too.</p>
      <div class="act-list ver-list" id="vList" aria-busy="true"><p class="small">Loading…</p></div><div class="status" id="vSt" role="status"></div><button type="button" class="link" id="vClose">Close</button></div>`,'design-dlg ver-dlg');
    d.querySelector('#vClose').onclick=()=>d.close(); const L2=d.querySelector('#vList'), st=t=>{ d.querySelector('#vSt').textContent=t; };
    let list=[]; try{ list=await C.versions(dsg.id)||[]; }catch(err){ L2.removeAttribute('aria-busy'); L2.innerHTML=''; st(err.message||'Could not load the versions.'); return; }
    L2.removeAttribute('aria-busy');
    if(!list.length){ L2.innerHTML='<p class="small">No earlier versions yet.</p>'; return; }
    const urls2=await (C.fileUrls?C.fileUrls(list.map(v=>v.thumb_path).filter(Boolean)).catch(()=>({})):{});
    L2.innerHTML=list.map(v=>`<div class="act-row ver-row" data-v="${esc(v.id)}"><span class="ver-pic">${urls2[v.thumb_path]?`<img src="${urls2[v.thumb_path]}" alt="">`:''}</span><span class="ver-txt" dir="auto"><b>${esc(v.name||dsg.name)}</b><span class="small">${v.author?esc(v.author)+' · ':''}<bdi>${esc(relTime(v.created_at))}</bdi></span></span><button type="button" class="mini" data-restore="${esc(v.id)}">Restore</button></div>`).join('');
    L2.onclick=ev=>{ const b=ev.target.closest('[data-restore]'); if(!b) return; const v=list.find(x=>x.id===b.dataset.restore); if(!v) return;
      const cf=dialog(`<div class="dlg-body"><h3 dir="auto">Restore this version?</h3><p class="small">“${esc(dsg.name)}” goes back to how it was <bdi>${esc(relTime(v.created_at))}</bdi>. The current one is kept as a version.</p><div class="status" id="rsSt" role="status"></div>
        <div class="dlg-actions"><button type="button" class="mini" id="rsNo">Cancel</button><button type="button" class="btn" id="rsYes">Restore</button></div></div>`);
      cf.querySelector('#rsNo').onclick=()=>cf.close();
      cf.querySelector('#rsYes').onclick=async()=>{ cf.querySelectorAll('button').forEach(x=>x.disabled=true); cf.querySelector('#rsSt').textContent='Restoring…';
        try{ await C.restoreVersion(dsg.id,v.id,(window.StudioWho&&StudioWho.author&&StudioWho.author())||undefined); cf.close(); d.close(); hubToast('Restored “'+dsg.name+'”.'); loadSaved(true); }
        catch(err){ cf.querySelector('#rsSt').textContent=err.message||'Could not restore.'; cf.querySelectorAll('button').forEach(x=>x.disabled=false); } }; };
  }
  function designSheet(dsg){
    try{
      const page=toolPage(dsg.tool), place0=pl(dsg), url=urls[dsg.thumb_path], tpl=dsg.kind==='template', open=page+'?design='+encodeURIComponent(dsg.id);
      const row=(act,ic,label,cls)=>`<button type="button" class="act-row${cls?' '+cls:''}" data-act="${act}">${ic}<span>${label}</span>${act==='team'||act==='more'?ICON.next:''}</button>`;
      /* team rows (mega): with the "team" preview on, Caption, Send for review and Comments live behind one Team row (a second list in the same sheet),
         so the menu stays short; each feature adds its rows here and nothing else changes with the flag off */
      const teamRows=capRows(dsg,row)+rvRows(dsg,row);
      /* 3.65.0: the two repairs nobody needs daily sit behind More, so the menu fits a phone and Delete is on screen */
      const rare=(C.versions?row('ver',ICON.clock,'Versions'):'')+(!tpl&&C.setThumb?row('cover',ICON.rotate,'Redraw cover'):'');
      /* 2.4.0 (from the archived preview): a big picture, the name and one line, four big actions; the other rows follow */
      const d=dialog(`<div class="dlg-body design-sheet ds-sheet">
      <button type="button" class="ds-peek ds-hero" aria-label="${dsg.video?'Play the video':'See it big'}">${dsg.video?'<span class="vb-wrap">':''}${url?`<img src="${url}" alt="">`:'<span class="ds-ph"></span>'}${dsg.video?vidBadge(dsg)+'</span>':''}</button>
      <div class="ds-txt" dir="auto"><h3>${esc(dsg.name)}</h3><p class="small"><bdi>${esc(toolName(dsg.tool))}${tpl?' · template':''}</bdi>${place0.folder&&place0.folder!==toolName(dsg.tool)?' · <bdi>'+esc(place0.folder)+'</bdi>':''}${serName(dsg.series_id)?' · <bdi>'+esc(serName(dsg.series_id))+'</bdi>':''}${place0.tags.length?' · '+esc(place0.tags.join(', ')):''} · <bdi>${esc(ago(dsg.updated_at))}</bdi></p></div>
      <div id="dsLists"><div class="ds-bigs" role="group" aria-label="Actions"><a class="ds-big go" href="${open}" autofocus><span>${ICON.pencil}</span>${tpl?'Use':'Open'}</a>${tpl?'':`${dsg.video&&dsg.tool!=='video'?`<button type="button" class="ds-big" data-act="savevid"><span>${ICON.download}</span>Save video</button>`:`<a class="ds-big" href="${open}&go=1"><span>${ICON.download}</span>Save ${dsg.tool==='video'?'video':'picture'}</a>`}<button type="button" class="ds-big" data-act="plan"><span>${CAL_SVG}</span>Calendar</button>`}<button type="button" class="ds-big" data-act="move"><span>${ICON.folder}</span>Move to</button>${tpl?`<button type="button" class="ds-big" data-act="dup"><span>${ICON.copy}</span>Duplicate</button>`:''}</div>
      <div class="act-list" id="dsMain">${row('rename',ICON.pencil,'Rename')}${row('tags',TAG_ICON,'Tags')}${tpl?'':row('dup',ICON.copy,'Duplicate')}${onSaved()?row('sel',ICON.check,'Select more'):''}${teamRows?row('team',ICON.user,'Team'):''}${rare?row('more',ICON.more,'More'):''}${row('del',ICON.trash,'Delete','danger')}</div>
      ${rare?`<div class="act-list" id="dsMore" hidden>${row('moreback',ICON.back,'Back')}${rare}</div>`:''}
      ${teamRows?`<div class="act-list" id="dsTeam" hidden>${row('teamback',ICON.back,'Back')}${teamRows}</div>`:''}</div>
      <div class="ds-panel" id="dsPanel"></div><div class="status" id="dsSt" role="status"></div>
      <button type="button" class="link" id="dsClose">Close</button></div>`,'design-dlg');
      if(!url) C.fileUrl(dsg.thumb_path).then(u=>{ if(u){ urls[dsg.thumb_path]=u; const ph=d.querySelector('.ds-ph'); if(ph) ph.outerHTML=`<img src="${u}" alt="">`; } }).catch(()=>{});
    const P=d.querySelector('#dsPanel'), st=t=>{ d.querySelector('#dsSt').textContent=t; };
    d.querySelector('#dsClose').onclick=()=>d.close();
    d.querySelector('.ds-peek').onclick=()=>{ if(dsg.video){ playDesign(dsg); return; } d.close(); peek(dsg); };
    d.querySelector('#dsLists').addEventListener('click',async ev=>{
      const b=ev.target.closest('[data-act]'); if(!b) return; const act=b.dataset.act; st('');
      if(/^(team|more)(back)?$/.test(act)){ const k=act.replace('back',''), t=k===act, sub=k==='team'?'#dsTeam':'#dsMore'; d.querySelector('#dsMain').hidden=t; d.querySelector(sub).hidden=!t; (d.querySelector(t?sub+' [data-act]':'#dsMain [data-act="'+k+'"]')||{focus(){}}).focus(); return; }
      d.querySelectorAll('.act-row').forEach(x=>x.classList.toggle('on',x===b&&(act==='rename'||act==='tags')));
      if(act==='move'){ d.close(); moveTo([dsg]); return; }   /* bc-work */
      if(act==='rename'){ P.innerHTML=`<div class="inline"><label class="sr-only" for="rn">New name</label><input type="text" id="rn" dir="auto" maxlength="80"><button type="button" class="mini solid" id="rnGo">Save</button></div>`; const i=P.querySelector('#rn'); i.value=dsg.name; i.focus(); i.select();
        const go=async()=>{ const v=i.value.trim(); if(!v) return; try{ await C.renameDesign(dsg.id,v); dsg.name=v; d.close(); paint(); hubToast('Renamed to “'+v+'”.'); loadSaved(true); }catch(err){ st(err.message); } };
        P.querySelector('#rnGo').onclick=go; i.addEventListener('keydown',e2=>{ if(e2.key==='Enter'){ e2.preventDefault(); go(); } }); }
      if(act==='rvsend'||act==='rvcom'){ d.close(); rvAct(act,dsg); return; }   /* review (mega) hook */
      if(act==='savevid'){ d.close(); try{ await (await lazy('render')).saveDesigns([dsg],{toast:hubToast}); }catch(_){ hubToast('Could not start saving. Check your connection and try again.'); } return; }   /* video everywhere: made in the background, Saved stays usable */
      if(act==='sel'){ d.close(); startSelect(dsg.id); return; }
      /* saved-versions (mega): Redraw cover (the design is drawn in the hidden render frame, the cover is stored) and Versions */
      if(act==='cover'){ st('Redrawing the cover…'); b.disabled=true;
        try{ const r=await (await lazy('render')).design({id:dsg.id,tool:dsg.tool,video:dsg.video},{now:false},1,null,{still:true});
          if(!r||r.error||!r.out||!r.out[0]) throw new Error(r&&r.error?'That design '+r.error+'.':'Could not draw it.');
          const bm=await createImageBitmap(r.out[0].blob), k=360/bm.width, cv=document.createElement('canvas'); cv.width=360; cv.height=Math.round(bm.height*k); const cx=cv.getContext('2d'); cx.drawImage(bm,0,0,cv.width,cv.height); if(bm.close) bm.close();
          const blob=await canvasBlob(cv,'image/jpeg',.85); cv.width=cv.height=0; await C.setThumb(dsg.id,blob);
          delete urls[dsg.thumb_path]; d.close(); hubToast('Cover redrawn.'); loadSaved(true); }
        catch(err){ st(err.message||'Could not redraw the cover.'); b.disabled=false; } return; }
      if(act==='ver'){ d.close(); versionsSheet(dsg); return; }
      if(act==='cap'||act==='capcopy'){ capSheet(act,dsg,P,st,d); return; }   // captions (mega)
      if(act==='plan'){ d.close(); planDesign({...dsg,format:planFormat(dsg),thumb:urls[dsg.thumb_path]||null,toast:hubToast}); return; }   /* 2.4.0: Add to calendar */
      if(act==='dup'){ st('Copying…'); b.disabled=true; try{ await C.duplicateDesign(dsg.id); d.close(); hubToast('Copied “'+dsg.name+'”.'); loadSaved(true); }catch(err){ st(err.message); b.disabled=false; } }
      /* bc-work: Tags alone (the folder and the series are in Move to) */
      if(act==='tags'){ const fp2=folderPicker({B,only:'tags',ids:{cols:'dsCols',hint:'dsColsHint',tags:'dsTags',tagIn:'dsTagIn'},tool:dsg.tool,folder:place0.folder,tags:place0.tags,own:place0.tags});
        P.innerHTML=`<div class="fp-host ds-place">${fp2.html()}</div><button type="button" class="btn slim" id="tagsGo">Save tags</button>`; fp2.mount(P.querySelector('.ds-place')); P.scrollIntoView({block:'nearest'});
        P.querySelector('#tagsGo').onclick=async ev2=>{ const go=ev2.currentTarget; go.disabled=true; st('Saving…');
          try{ const t=fp2.tags(); await applyPlace(dsg,place0.folder,t); d.close(); hubToast(t.length?'Tagged '+t.map(x=>'“'+x+'”').join(', ')+'.':'No tags now.'); placeChanged(); }catch(err){ st(err.message); go.disabled=false; } }; }
      if(act==='del'){
        const cf=dialog(`<div class="dlg-body"><h3 dir="auto">Delete “${esc(dsg.name)}”?</h3>
          <p class="small">It is removed for the whole team, with its pictures. It can't be undone.</p>
          <div class="status" id="cfSt" role="status"></div>
          <div class="dlg-actions"><button type="button" class="mini" id="cfNo">Cancel</button><button type="button" class="btn danger" id="cfYes">Delete</button></div></div>`);
        cf.querySelector('#cfNo').onclick=()=>cf.close();
        cf.querySelector('#cfYes').onclick=async()=>{ cf.querySelectorAll('button').forEach(x=>x.disabled=true); cf.querySelector('#cfSt').textContent='Deleting the design and its images…';
          try{ await C.deleteDesign(dsg.id); cf.close(); d.close(); all=all.filter(x=>x.id!==dsg.id); paint(); hubToast('“'+dsg.name+'” deleted.'); loadSaved(true); }
          catch(err){ cf.querySelector('#cfSt').textContent=err.message; cf.querySelectorAll('button').forEach(x=>x.disabled=false); } };
      }
    });
    }catch(err){ hubToast('Could not open that design: '+(err.message||err)); }
  }

  /* Peek (1.3.0): a saved design big, swipe (or the arrows) to the one next to it in the same list; Open or More from here.
     The list is the cards shown around it right now (Saved with its filter, or the Saved row on Home). */
  function peek(dsg){
    const card=[...document.querySelectorAll('.sv-card[data-id]')].find(c=>c.dataset.id===dsg.id&&c.offsetParent);
    const ids=card?[...card.parentElement.querySelectorAll('.sv-card[data-id]')].map(c=>c.dataset.id):[dsg.id];
    const list=ids.map(id=>all.find(x=>x.id===id)).filter(Boolean); let i=Math.max(0,list.findIndex(x=>x.id===dsg.id)); if(!list.length) list.push(dsg);
    const d=dialog(`<div class="pk-wrap"><button type="button" class="pk-x" aria-label="Close">${ICON.close}</button>
      <div class="pk-stage"><img class="pk-img" alt=""><button type="button" class="pk-nav prev" aria-label="Previous design">${ICON.back}</button><button type="button" class="pk-nav next" aria-label="Next design">${ICON.next}</button></div>
      <div class="pk-info" dir="auto"><b class="pk-name"></b><span class="pk-sub small"></span></div>
      <div class="pk-acts"><button type="button" class="mini" data-pk="more">${ICON.more}<span>More</span></button><a class="btn" data-pk="open">Open</a></div></div>`,'peek-dlg');
    const img=d.querySelector('.pk-img');
    /* video everywhere: a design with video plays silently over its picture; a tap plays it with sound */
    let vid=null; const pkPlace=()=>{ if(vid) Object.assign(vid.style,{left:img.offsetLeft+'px',top:img.offsetTop+'px',width:img.offsetWidth+'px',height:img.offsetHeight+'px'}); };
    const pkOff=()=>{ if(vid){ vid.pause(); vid.removeAttribute('src'); vid.remove(); vid=null; } };
    const pkVid=async x=>{ pkOff(); if(!x.video||reduce()) return; const v=vid=document.createElement('video'); v.className='pk-vid'; v.muted=v.loop=v.playsInline=true; v.style.opacity=0; v.addEventListener('playing',async()=>{ await Promise.all(img.getAnimations().map(x=>x.finished)).catch(()=>{}); if(vid===v){ pkPlace(); v.style.opacity=1; } }); img.after(v);
      try{ const src=await C.fileUrl(x.video.path); if(vid!==v||!src) return; v.src=src; await v.play(); }catch(_){ if(vid===v) pkOff(); } };
    img.addEventListener('load',pkPlace); addEventListener('resize',pkPlace); d.addEventListener('close',()=>{ pkOff(); removeEventListener('resize',pkPlace); });
    const show=dir=>{ const x=list[i], u=urls[x.thumb_path], tpl=x.kind==='template';
      d.querySelector('.pk-name').textContent=x.name;
      d.querySelector('.pk-sub').innerHTML=`<bdi>${esc(toolName(x.tool))}${tpl?' · template':''} · ${esc(ago(x.updated_at))}</bdi>${list.length>1?` · <bdi>${i+1} of ${list.length}</bdi>`:''}`;
      const a=d.querySelector('[data-pk="open"]'); a.href=toolPage(x.tool)+'?design='+encodeURIComponent(x.id); a.textContent=tpl?'Use template':'Open';
      d.querySelector('.prev').disabled=i===0; d.querySelector('.next').disabled=i===list.length-1;
      img.classList.remove('in-l','in-r'); void img.offsetWidth; if(dir) img.classList.add(dir>0?'in-r':'in-l');
      pkVid(x);
      if(u) img.src=u; else { img.removeAttribute('src'); if(x.thumb_path) C.fileUrl(x.thumb_path).then(v=>{ if(v){ urls[x.thumb_path]=v; if(list[i]===x) img.src=v; } }).catch(()=>{}); } };
    const go=n=>{ const j=i+n; if(j<0||j>=list.length) return; i=j; haptic('tick'); show(n); };
    d.querySelector('.pk-x').onclick=()=>d.close();
    d.querySelector('.prev').onclick=()=>go(-1); d.querySelector('.next').onclick=()=>go(1);
    d.querySelector('[data-pk="more"]').onclick=()=>{ const x=list[i]; d.close(); designSheet(x); };
    d.addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ e.preventDefault(); go((e.key==='ArrowRight')!==(document.dir==='rtl')?1:-1); } });
    /* swipe: left = next, right = previous (the picture follows the finger a little) */
    const st=d.querySelector('.pk-stage'); let x0=null,y0=0;
    st.addEventListener('pointerdown',e=>{ if(e.target.closest('button')) return; x0=e.clientX; y0=e.clientY; });
    st.addEventListener('pointermove',e=>{ if(x0===null) return; const dx=e.clientX-x0; if(Math.abs(dx)>Math.abs(e.clientY-y0)){ img.style.transform=`translateX(${dx*.4}px)`; if(vid) vid.style.transform=img.style.transform; } });
    const up=e=>{ if(x0===null) return; const dx=e.clientX-x0, dy=e.clientY-y0; x0=null; img.style.transform=''; if(vid) vid.style.transform=''; if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)) go(dx<0?1:-1); else if(Math.hypot(dx,dy)<8&&list[i].video) playDesign(list[i]); };
    st.addEventListener('pointerup',up); st.addEventListener('pointercancel',()=>{ x0=null; img.style.transform=''; if(vid) vid.style.transform=''; });
    d.tabIndex=-1; d.focus({preventScroll:true}); show(0);   // focus on the sheet, so no ring on a button it opened with
  }

  /* account menu: who's signed in, team (owner), sign out */
  $('acct').addEventListener('click',async()=>{
    if(!me){ await ensureMember(); loadSaved(true); return; }
    const d=dialog(`<div class="dlg-body"><h3>Account</h3><p class="small">${me.email===C.teamEmail?'Signed in with the team login. You stay signed in on this '+devWord()+' until you sign out.':'Signed in as<br><b>'+esc(me.email||'')+'</b>'}</p>
      <div id="teamBox"></div><div class="dlg-actions"><button type="button" class="mini" id="acSignOut">Sign out</button><button type="button" class="btn" id="acClose">Done</button></div></div>`);
    d.querySelector('#acClose').onclick=()=>d.close();
    d.querySelector('#acSignOut').onclick=async ev=>{ const b=ev.currentTarget; if(!b.dataset.armed){ b.dataset.armed='1'; b.textContent='Tap again to sign out'; return; } await C.signOut(); keptClear(); d.close(); loadSaved(true); };
    if(owner){ const box=d.querySelector('#teamBox');
      const drawTeam=async()=>{ let m; try{ m=await C.members(); }catch(err){ box.innerHTML=`<div class="status" role="status">${esc(err.message||String(err))}</div>`; return; } box.innerHTML=`<span class="lbl">Team</span><ul class="team">${m.map(x=>`<li><span>${esc(x.name||'')} <span class="small">${esc(x.email)}</span></span>${x.role==='owner'?'<span class="small">owner</span>':`<button type="button" class="mini danger" data-rm="${esc(x.email)}">Remove</button>`}</li>`).join('')}</ul>
        <form class="inline" id="addForm"><input type="email" id="addEmail" placeholder="Add a teammate's email" required><button type="submit" class="mini solid">Add</button></form><div class="status" id="tmSt"></div>`;
        box.querySelector('#addForm').onsubmit=async e=>{ e.preventDefault(); try{ await C.addMember(box.querySelector('#addEmail').value); drawTeam(); }catch(err){ box.querySelector('#tmSt').textContent=err.message; } };
        box.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{ try{ await C.removeMember(b.dataset.rm); drawTeam(); }catch(err){ box.querySelector('#tmSt').textContent=err.message; } }); };
      drawTeam(); }
  });
  function authChanged(ev,sess){ const uid=sess&&sess.user?sess.user.id:null; if(ev==='SIGNED_OUT'||(ev==='SIGNED_IN'&&loadedFor!==undefined&&uid!==loadedFor)) loadSaved(true); }
  /* Experimental area (lab/): hidden behind a passcode so unfinished experiments stay out of the way.
     The code only hides the area; it is not security. Unlocking is remembered on this device. */
  const LAB_CODE='6790';
  function openLab(){
    if(store('studio:lab')==='1'){ location.href=ROOT+'lab/index.html'; return; }
    const d=dialog(`<form method="dialog" class="dlg-body lab-gate" action="#"><h3>Experimental</h3>
      <p class="small">A space for testing new things before they join the studio. Enter the passcode.</p>
      <input type="password" id="labCode" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="Passcode" aria-label="Passcode" class="code-in">
      <div class="status" id="labSt" role="status"></div>
      <div class="dlg-actions"><button type="button" class="mini" id="labNo">Cancel</button><button type="submit" class="btn" id="labGo">Enter</button></div></form>`);
    const i=d.querySelector('#labCode'); setTimeout(()=>i.focus(),50);
    d.querySelector('#labNo').onclick=()=>d.close();
    d.querySelector('form').onsubmit=e=>{ e.preventDefault();
      if(i.value.trim()===LAB_CODE){ store('studio:lab','1'); location.href=ROOT+'lab/index.html'; }
      else{ d.querySelector('#labSt').textContent='That passcode is not right.'; i.value=''; i.focus(); const f=d.querySelector('form'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); } };
  }
  if(location.hash==='#lab') setTimeout(openLab,200);
  { const k=keptLoad(); if(k){ all=k.all; cols=k.cols; member=true; loaded=true; paint(); } }   /* instant Saved: the last list paints at once, then loadSaved() refreshes it */
  loadSaved();
  /* 2.18.0: the Plan page's code loads in the background once Home is up, so Calendar / Ideas / Goals open at once */
  setTimeout(()=>{ (window.requestIdleCallback||(f=>setTimeout(f,0)))(()=>{ ['calendar','ideas','kpis'].forEach(n=>lazy(n,{css:1}).catch(()=>{})); },{timeout:4000}); },2500);
  /* 2.93.0 offline: once per device (and again when the list changes), the brand's sample photos are fetched quietly while Home is idle, so every
     tool opens with its example picture with no connection. The service worker keeps them in its media cache, which updates no longer clear.
     Skipped with Data Saver on, offline, or before the service worker controls the page. localStorage studio:warm:<brand> = the list. */
  setTimeout(()=>{ try{ const sw=navigator.serviceWorker&&navigator.serviceWorker.controller, save=navigator.connection&&navigator.connection.saveData; if(!sw||save||!navigator.onLine) return;
    const list=[...new Set(Object.values(B.samples||{}).flat())].sort(), sig=list.join(','), key='studio:warm:'+B.id; if(!list.length||localStorage.getItem(key)===sig) return;
    (window.requestIdleCallback||(f=>setTimeout(f,0)))(async()=>{ let ok=0; for(const n of list){ try{ const r=await fetch(B.base+'samples/'+n+'.jpg',{priority:'low'}); if(r.ok) ok++; }catch(_){ } }
      if(ok===list.length) try{ localStorage.setItem(key,sig); }catch(_){} },{timeout:8000}); }catch(_){} },6000);
  calReady=true; calHome(); if(calPend){ const v=curView(); if(v==='calendar') showCalendar(); else if(v==='ideas') showIdeas(); else if(v==='goals') showGoals(); }
  ufReady=true; if(curView()==='unfinished') showUnfinished();   /* last: opened by its address it asked for the team's list before Home was ready, and said "Nothing from the team" */
}

/* helpers shared with the experimental area (lab/) so it reuses the same photo loading, fonts and dialogs */
const lab={assetDef,teamRef,saveWord,teamSend,saveText,conflictAsk,devInfo,saveLog,designLock,obxSignInWanted,outboxWaiting,outboxPut,outboxDrop,outboxList,outboxFlush,outboxAuto,newDesignId,boardSig,wipStart,goBack,leaveTo,coverFlat,healCover,sameNameCheck,ROOT,assetPrevUrl,recentColours,addRecentColour,loadFile,isPhotoFile,isHeic,dialog,store,idb,esc,canvasBlob,stepDown,MORE_FONTS,ensureFont,fontInfo,brandFonts,brandAssets,brandTextFills,listedAssets,assetUrl,SHAPES,
  cloud,ensureMember,shareFiles,downloadFiles,downNote,draftBase,listDrafts,removeDraft,DRAFT_CAP,devWord,TOOLS,toolPage,ICON,brandPalette,haptic,celebrate,fresh,lockScroll,getPins,setPin,movePin,
  brand:()=>BRAND, logo:()=>LOGO, unlocked:()=>store('studio:lab')==='1', lock:()=>store('studio:lab',null)};
window.Studio={folders:FOLD/* bsr-saved */,series:SERIES/* bsr-series */,sticker:{draw:stickerDraw,PAD:STK_PAD}/* 3.36.0 */,goBack,leaveTo,ideaBack,ideaPending,ideaKeep,postPending,postKeep,shapeOf,vidBadge,vidLen,playVideo,planFormat/* video everywhere */,fmtFromSize,planDesign,nav:NAV,lazy,loadScript,campaignRecipe,campaignStamp,version:VERSION,phrasesApproved,tool,home,registerBrand,registerGuide,guideBase:id=>GUIDES[id]||null,guideColours:(id,rows)=>{ try{ guMerge(BRANDS[id],rows); }catch(_){} },registerPack,packSeason,useBrand,tokens,flags,lab,normText,normMap,groundField,brandList:window.Studio&&window.Studio.brandList||[],W,H};
})();
