/* Studio service worker: makes the site installable and quick to open.
   - The app shell (pages, code, styles, brand kit) is cached so Studio opens even with a weak signal.
   - Code and pages are "network first": when online you always get the newest version.
   - Images (samples, thumbs, assets) are "cache first" and refreshed in the background.
   - Supabase (sign-in, saved designs, team photos) is NEVER cached: those requests go straight to the network.
   - Share target (Android, installed app): photos shared from the gallery arrive as a POST to ./share-target; they wait in
     IndexedDB ('studio' › 'files' › 'studio:shared', the same store studio.js uses) and the hub opens a "pick a tool" sheet. */
const VERSION='studio-v3-79-0';   // Studio 3.79.0
const SHELL=[
  './','index.html','manifest.webmanifest','whats-new.html','assets/whatsnew.css','assets/whatsnew.js','studio-notes/changelog.md','studio-notes/releases.md',
  'assets/studio.css','assets/studio.js','assets/search.css','assets/search.js','assets/back.js','assets/templates.css','assets/templates.js','assets/batch.js','assets/stickers.js','assets/welcome.css','assets/welcome.js','assets/savecheck.js','assets/savecheck.css','assets/cloud.js','assets/config.js','assets/vendor/supabase.js',
  'assets/icon.png','assets/icon-192.png','assets/icon-512.png','assets/icon-512-maskable.png','assets/studio-dragon-3x.png',
  'brands/brands.js','assets/render.js','tools/highlight-emoji.js','tools/create-stickers.js',
  'tools/new-place.html','tools/new-place.js','tools/photo-story.html','tools/photo-story.js',
  'tools/cinematic.html','tools/cinematic.js','tools/collage.html','tools/collage.js','tools/split.html','tools/split.js',
  'tools/restock.html','tools/restock.js','tools/offer.html','tools/offer.js',
  'tools/carousel.html','tools/carousel.js','tools/highlight.html','tools/highlight.js',
  'tools/create.html','tools/create.js','tools/create.css','tools/create-core.js','tools/create-lib.js','tools/create-templates.js','brands/1stchoice/brand.js',
  'tools/video.html','tools/video.js','tools/video.css','assets/reel.js','assets/reel-audio.js','assets/reel-export.js','assets/reel-project.js','assets/photo-shapes.js','assets/video-engine.js','assets/video-layers.js','assets/video-layers.css','assets/video-controls.js','assets/video-controls.css','assets/video-jobs.js','assets/video-jobs.css','assets/video-play.js','assets/video-play.css','assets/video-photos.js','assets/video-photos.css','lab/board-video.js','tools/video-tl.js','tools/video-ui.js',
  'lab/index.html','lab/lab.css','lab/lab.js','lab/board.html','lab/board.css','lab/board-lib.js','lab/board.js','lab/board-tools.js','lab/board-comp.js','lab/board-io.js','lab/board-ui.js','lab/board-panel.js','lab/board-dialogs.js','lab/board-flex.js','lab/board-stickers.js','lab/board-studio.js','lab/board-crop.js','lab/board-safe.js','lab/board-share.js','lab/board-live.js','assets/vendor/yjs/yjs.js','assets/image-layers.js','assets/image-layers.css','assets/image-layers-worker.js','tools/board.html','assets/thumbs/1stchoice/board.jpg','assets/thumbs/1stchoice/board-sm.jpg','assets/vendor/konva.min.js','assets/vendor/qrcode.js',
  'assets/fonts/ibm-plex-sans-arabic-400-arabic.woff2','assets/fonts/ibm-plex-sans-arabic-400-latin-ext.woff2','assets/fonts/ibm-plex-sans-arabic-400-latin.woff2','assets/fonts/ibm-plex-sans-arabic-500-arabic.woff2','assets/fonts/ibm-plex-sans-arabic-500-latin-ext.woff2','assets/fonts/ibm-plex-sans-arabic-500-latin.woff2','assets/fonts/ibm-plex-sans-arabic-600-arabic.woff2','assets/fonts/ibm-plex-sans-arabic-600-latin-ext.woff2','assets/fonts/ibm-plex-sans-arabic-600-latin.woff2','assets/fonts/fonts.css','brands/1stchoice/fonts/cairo-arabic.woff2','brands/1stchoice/fonts/cairo-latin-ext.woff2','brands/1stchoice/fonts/cairo-latin.woff2','brands/1stchoice/fonts/lalezar-400-arabic.woff2','brands/1stchoice/fonts/lalezar-400-latin-ext.woff2','brands/1stchoice/fonts/lalezar-400-latin.woff2','brands/1stchoice/fonts/modak-400-latin-ext.woff2','brands/1stchoice/fonts/modak-400-latin.woff2','brands/1stchoice/fonts/fonts.css','assets/who.js',
  'assets/teamassets.js','assets/teamassets.css','assets/cutout-pro.js','assets/cutout-pro-worker.js','assets/cutout-touch.js','assets/cutout-touch.css','assets/cutout-crop.js','assets/cutout-crop.css','assets/ideas.js','assets/ideas.css','assets/kpis.js','assets/kpis.css','assets/instagram.js','assets/series.js','assets/moveto.js','assets/tagfilter.js','assets/unfinished.js','assets/unfinished.css','assets/wip.js','assets/series.css','assets/cutout-ui.js','assets/cutout-ui.css',
  'assets/components.js','assets/rules.js','assets/rules.css','assets/calendar.js','assets/calendar.css','assets/feed.js','assets/feed.css','assets/remind.js','assets/brandkit.js','assets/brandkit.css','assets/brandkit-edit.js','assets/guide.js','assets/guide-print.js','assets/guide-print.css','assets/guide-pdf.js','assets/vendor/bidi/bidi.min.js','brands/1stchoice/guide.js','assets/captions.js','assets/captions.css','assets/phrasebook.js','assets/phrasebook.css','assets/review.js','assets/review.css','brands/1stchoice/packs/nd26/pack.js','tools/create-resize.js'
];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()));
});
/* 2.93.0: pictures, fonts, sounds and the cut-out model live in their own cache (MEDIA) that an update keeps. Before, every new version deleted
   them with the old code, so after each update the phone downloaded every thumbnail, sample photo, font and the ~15 MB cut-out model again.
   A picture that changes on the site is still refreshed: images are served from the cache and checked in the background. */
const MEDIA='studio-media-1';
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION&&k!==MEDIA).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  if(req.method==='POST'&&url.origin===self.location.origin&&url.pathname.endsWith('/share-target')){ e.respondWith(shareIn(req)); return; }
  if(req.method!=='GET') return;
  if(/supabase\.(co|in)$/.test(url.hostname)||url.pathname.includes('/auth/v1/')||url.pathname.includes('/rest/v1/')||url.pathname.includes('/storage/v1/')) return;   // never cached
  if(FONT_HOSTS.includes(url.hostname)){ e.respondWith(cacheFirst(req)); return; }
  if(url.origin!==self.location.origin) return;
  if(req.mode==='navigate'||/\.(html|js|css|json|webmanifest|md)$/.test(url.pathname)||url.pathname.endsWith('/')){ e.respondWith(networkFirst(req)); return; }
  if(/\.(png|jpe?g|webp|gif|svg|woff2?)$/.test(url.pathname)){ e.respondWith(cacheFirst(req,true)); return; }
  if(url.pathname.includes('/assets/vendor/cutout/')){ e.respondWith(cacheFirst(req)); return; }   // background-removal model + runtime (~15 MB): kept once fetched, never in the install shell
  if(/\.ttf$/.test(url.pathname)||url.pathname.includes('/assets/vendor/harfbuzz/')){ e.respondWith(cacheFirst(req)); return; }   // print fonts + text shaping for the brand guide's PDF: kept after the first export
  if(/\.(flac|mp3|wav|m4a)$/.test(url.pathname)){ e.respondWith(cacheFirst(req)); return; }   // reel sounds (Video editor): kept once fetched
});
async function networkFirst(req){
  const c=await caches.open(VERSION);
  try{
    /* 2.5.2: always ask GitHub whether the file changed (no-cache = a quick check, the file is downloaded only when it is new).
       Before, the phone's own 10-minute cache could keep serving the old version right after an update. */
    const fresh=req.mode==='navigate'?new Request(req.url,{cache:'no-cache',credentials:'same-origin',redirect:'follow'}):new Request(req,{cache:'no-cache'});
    const res=await fetch(fresh);
    if(res&&res.ok) c.put(req,res.clone());
    return res;
  }catch(err){
    const hit=await c.match(req)||await c.match(req,{ignoreSearch:true});
    if(hit) return hit;
    if(req.mode==='navigate'){ const home=await c.match('index.html'); if(home) return home; }
    throw err;
  }
}
async function cacheFirst(req,refresh){
  const c=await caches.open(MEDIA); const hit=await c.match(req)||await (await caches.open(VERSION)).match(req);   // the install shell's icons are in VERSION
  const net=fetch(req).then(res=>{ if(res&&(res.ok||res.type==='opaque')) c.put(req,res.clone()); return res; }).catch(()=>null);
  if(hit){ if(refresh) net; return hit; }
  const res=await net; if(res) return res; return Response.error();
}
/* photos shared from another app: keep up to 9 pictures, then open the hub (?shared=<count>) */
function idbPut(k,v){ return new Promise(res=>{ try{ const r=indexedDB.open('studio',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('files');
  r.onsuccess=()=>{ try{ const t=r.result.transaction('files','readwrite'); t.objectStore('files').put(v,k); t.oncomplete=()=>res(true); t.onerror=()=>res(false); }catch(_){ res(false); } };
  r.onerror=()=>res(false); }catch(_){ res(false); } }); }
async function shareIn(req){
  let files=[];
  try{ const fd=await req.formData(); files=fd.getAll('photos').filter(f=>f&&typeof f!=='string'&&f.size&&(/^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name||''))).slice(0,9); }catch(_){}
  const ok=files.length?await idbPut('studio:shared',{files,at:Date.now()}):false;
  return Response.redirect(new URL('index.html?shared='+(ok?files.length:0),self.registration.scope).href,303);
}

/* 2.11.0 reminders: tapping a reminder notification focuses Studio (or opens it) on Home. Added by the reminders builder; nothing else here changed. */
self.addEventListener('notificationclick',e=>{ e.notification.close(); const url=(e.notification.data&&e.notification.data.url)||self.registration.scope;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{ const c=cs.find(x=>x.url.indexOf(self.registration.scope)===0); if(c&&c.focus) return c.focus();   /* an open Studio just comes forward (never navigated away from a design being edited) */ return self.clients.openWindow(url); })); });
/* end reminders */
