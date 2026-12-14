/* Studio cloud: team sign-in, saved designs, collections and their photos (Supabase).
   Brand-agnostic: every row carries the brand id. Loaded lazily the first time it's needed. */
(function(){
/* 2.59.0: config.js and this file load side by side and run in the order they ARRIVE, so the settings are read when used, not when this
   file runs (if this file came first, every save failed for the whole visit). */
const CFG=new Proxy({},{get:(_,k)=>(window.STUDIO_CONFIG||{})[k]});
const ROOT=(document.currentScript&&document.currentScript.src)?document.currentScript.src.replace(/assets\/cloud\.js.*$/,''):'../';
let sb=null, memberCache=null;
/* a cover shipped with the site (planned content): 'site:<path from the site root>'. It is never in the bucket, so it is
   read with a plain fetch, kept on duplicate, and never removed; a re-save replaces it with a normal bucket cover. */
const SHIPPED=p=>typeof p==='string'&&p.startsWith('site:'), siteUrl=p=>ROOT+p.slice(5);

function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}
async function client(){
  if(sb) return sb;
  if(!window.supabase) await loadScript(ROOT+'assets/vendor/supabase.js');
  /* Stay signed in: the session is kept in this browser and refreshed automatically, with no expiry on our side.
     It only ends on "Sign out" or if the phone clears the site's data. */
  sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'studio-auth',storage:window.localStorage,lock:safeLock},global:{fetch:timedFetch}});
  sb.auth.onAuthStateChange(()=>{memberCache=null;});
  // when the app comes back to the front (phones pause background tabs), refresh the session right away
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') sb.auth.startAutoRefresh(); else sb.auth.stopAutoRefresh(); });
  return sb;
}
/* 2.59.0 (owner: "on iPhone it's loading, then nothing happens"): the sign-in library guards the saved sign-in with a lock shared by every
   Studio tab (navigator.locks) and waited for it FOREVER. Safari freezes tabs in the background, and a frozen tab that was refreshing the
   sign-in keeps the lock, so every save in the open tab waited without end. Now a lock that is not free within a few seconds is skipped
   and the work runs under this tab's own lock (one job at a time in this tab, like before). A busy check (wait 0) still reads as busy. */
const LOCK_WAIT=()=>+CFG.lockMs||4000; let tabQ=Promise.resolve();
function tabLock(fn){ const run=tabQ.then(()=>fn(),()=>fn()); tabQ=run.then(()=>{},()=>{}); return run; }
function busyErr(name){ const e=new Error('Lock "'+name+'" is busy'); e.isAcquireTimeout=true; return e; }
async function safeLock(name,wait,fn){
  const L=typeof navigator!=='undefined'&&navigator.locks&&navigator.locks.request?navigator.locks:null;
  if(!L) return tabLock(fn);
  if(wait===0) return L.request(name,{mode:'exclusive',ifAvailable:true},async lk=>{ if(!lk) throw busyErr(name); return await fn(); });
  const lim=Date.now()<stuckTill?300:LOCK_WAIT();   // it was stuck a moment ago: don't wait the full time again
  const ac=new AbortController(), t=setTimeout(()=>ac.abort(),wait>0?Math.min(wait,lim):lim);
  let got=false;
  try{ return await L.request(name,{mode:'exclusive',signal:ac.signal},async()=>{ got=true; clearTimeout(t); return await fn(); }); }
  catch(e){ clearTimeout(t); if(got||!(e&&e.name==='AbortError')) throw e; lockSkips++; stuckTill=Date.now()+60000; return tabLock(fn); }   // another tab holds it (maybe frozen): go on in this tab
}
let lockSkips=0, stuckTill=0;
/* a slow or missing connection (1.46.0): a request that hangs is stopped after a while, so the page can say so and offer
   Try again instead of a spinner that never ends. Photo uploads have no limit (a big photo on slow data takes time). */
function timedFetch(input,init){ init=init||{}; const url=String(input&&input.url||input), m=String(init.method||'GET').toUpperCase();
  if(!init.signal&&(m==='POST'||m==='PUT')&&url.includes('/storage/v1/object/')&&!/\/object\/(copy|move|list|sign)\b/.test(url)&&typeof XMLHttpRequest!=='undefined') return xhrFetch(url,init,m);
  if(init.signal) return fetch(input,init);
  const ac=new AbortController(), t=setTimeout(()=>ac.abort(),url.includes('/storage/v1/')?90000:20000);
  return fetch(input,{...init,signal:ac.signal}).finally(()=>clearTimeout(t)); }
/* 2.59.0: a photo upload is sent with XMLHttpRequest (fetch can't tell how far an upload got). It can now take as long as it needs while
   bytes keep moving, but an upload that STOPS moving (Safari parks a page's uploads when the share sheet or another app takes over, the
   signal drops) is stopped after STALL_MS and tried again, instead of a spinner that never ends. Progress goes to upProg (the Save sheet). */
const STALL=()=>+CFG.stallMs||25000, REPLY=()=>+CFG.replyMs||45000; let upProg=null;
function xhrFetch(url,init,m){ return new Promise((resolve,reject)=>{
  const x=new XMLHttpRequest(); let last=Date.now(), sent=false, over=false;
  const end=()=>{ over=true; clearInterval(iv); document.removeEventListener('visibilitychange',vis); };
  const vis=()=>{ if(document.visibilityState==='visible') last=Math.max(last,Date.now()-STALL()+8000); };   // back from another app: 8 s to show it is still moving
  const iv=setInterval(()=>{ if(over||document.visibilityState==='hidden') return; if(Date.now()-last>(sent?REPLY():STALL())){ end(); try{ x.abort(); }catch(_){} const e=new Error('The upload stopped moving (timed out)'); e.name='AbortError'; e.stalled=true; reject(e); } },1000);
  document.addEventListener('visibilitychange',vis);
  try{ x.open(m,url,true); new Headers(init.headers||{}).forEach((v,k)=>{ try{ x.setRequestHeader(k,v); }catch(_){} }); x.responseType='blob'; }catch(e){ end(); reject(e); return; }
  if(x.upload){ x.upload.onprogress=e=>{ last=Date.now(); if(e.lengthComputable&&upProg) try{ upProg(e.loaded/Math.max(1,e.total)); }catch(_){} };
    x.upload.onload=()=>{ sent=true; last=Date.now(); if(upProg) try{ upProg(1); }catch(_){} }; }
  x.onload=()=>{ if(over) return; end(); const h=new Headers();
    String(x.getAllResponseHeaders()||'').trim().split(/[\r\n]+/).forEach(l=>{ const i=l.indexOf(':'); if(i>0) try{ h.append(l.slice(0,i).trim(),l.slice(i+1).trim()); }catch(_){} });
    const st=x.status>=200&&x.status<=599?x.status:500; resolve(new Response(st===204||st===304?null:x.response,{status:st,statusText:x.statusText||'',headers:h})); };
  x.onerror=()=>{ if(over) return; end(); reject(new TypeError('Load failed')); };
  x.onabort=()=>{ if(over) return; end(); const e=new Error('The upload was stopped'); e.name='AbortError'; reject(e); };
  x.ontimeout=x.onerror;
  try{ x.send(init.body); }catch(e){ end(); reject(e); }
}); }
/* is this error the connection (offline, or too slow), not the cloud saying no? */
const NET=/failed to fetch|networkerror|network request failed|load failed|err_internet|err_network|err_connection|err_name|abort|timed? ?out|fetch failed/i;
function netErr(e){ if(!e) return false; if(e.offline) return true; if(typeof navigator!=='undefined'&&navigator.onLine===false) return true;
  return e.name==='AuthRetryableFetchError'||NET.test(String(e.message||'')+' '+String(e.name||'')+' '+String(e.details||'')); }
const slowErr=e=>/abort|timed? ?out/i.test(String(e&&e.message||'')+' '+String(e&&e.name||''))&&!(typeof navigator!=='undefined'&&navigator.onLine===false);
/* errors read as plain words: "No connection…" instead of "Upload: TypeError: Failed to fetch" */
function fail(error,what){ if(!error) return;
  if(netErr(error)){ const e=new Error(slowErr(error)?'The connection is too slow right now. Try again in a moment.':'No connection. Check your internet and try again.'); e.offline=true; e.cause=error; throw e; }
  const e=new Error((what?what+': ':'')+(error.message||String(error))); e.cause=error; throw e; }
const uid=()=>(crypto.randomUUID?crypto.randomUUID():'x'+Date.now().toString(36)+Math.random().toString(36).slice(2));

/* ---------- account ---------- */
/* 2.59.0: never wait without end for the saved sign-in (20 s, then "the connection is too slow") */
function deadline(pr,ms,what){ let t=0; return Promise.race([pr,new Promise((_,rej)=>{ t=setTimeout(()=>{ const e=new Error((what||'The team')+' did not answer (timed out)'); e.name='AbortError'; rej(e); },ms); })]).finally(()=>clearTimeout(t)); }
async function session(){ const c=await client(); let r; try{ r=await deadline(c.auth.getSession(),20000,'Sign-in'); }catch(e){ fail(e); } return r.data.session||null; }
/* the session and why there is none: a sign-in that could not be refreshed because the phone is offline is not "signed out" */
/* an old sign-in that cannot be refreshed with no signal makes getSession wait a long time (45 s+): stop waiting after 12 s */
async function sessionState(){ const c=await client(); let late=0;
  const r=await Promise.race([c.auth.getSession(),new Promise(res=>{ late=setTimeout(()=>res({timedOut:true}),12000); })]); clearTimeout(late);
  if(r.timedOut) return {session:null,error:null,offline:true,slow:navigator.onLine!==false};
  const {data,error}=r; return {session:data&&data.session||null,error:error||null,offline:!!(error&&netErr(error)),slow:!!(error&&slowErr(error))}; }
/* a sign-in is kept in this browser (it may still need the network to refresh) */
function signedInHere(){ try{ return !!localStorage.getItem('studio-auth'); }catch(_){ return false; } }
async function user(){ const s=await session(); return s?s.user:null; }
async function isMember(){
  if(memberCache!==null) return memberCache;
  const c=await client(); if(!(await session())) return memberCache=false;
  const {data,error}=await c.rpc('am_i_team_member'); if(error) return false;
  return memberCache=!!data;
}
/* like isMember, but a failed check (offline, slow) throws instead of reading as "not on the team" */
async function checkMember(){
  if(memberCache!==null) return memberCache;
  const c=await client(); if(!(await session())) return memberCache=false;
  const {data,error}=await c.rpc('am_i_team_member'); fail(error,'Team');
  return memberCache=!!data;
}
async function sendCode(email){
  const c=await client();
  const {error}=await c.auth.signInWithOtp({email:email.trim().toLowerCase(),options:{shouldCreateUser:true,emailRedirectTo:location.href.split('#')[0]}});
  fail(error,'Could not send the email');
}
async function verifyCode(email,code){
  const c=await client();
  const {error}=await c.auth.verifyOtp({email:email.trim().toLowerCase(),token:String(code).trim(),type:'email'});
  fail(error,'That code did not work'); memberCache=null;
}
/* the one shared team login: people only type the team password */
async function signInTeam(password){
  const c=await client();
  const {error}=await c.auth.signInWithPassword({email:CFG.teamEmail,password});
  if(error){ if(netErr(error)) fail(error); throw new Error(/invalid/i.test(error.message)?'Wrong password. Try again.':error.message); }
  memberCache=null;
}
async function signOut(){ const c=await client(); await c.auth.signOut({scope:'local'}); memberCache=null; urlForget(); }
function onAuth(fn){ client().then(c=>c.auth.onAuthStateChange((ev,s)=>fn(ev,s))); }

/* ---------- team (the owner adds people) ---------- */
async function members(){ const c=await client(); const {data,error}=await c.from('team_members').select('email,name,role,added_at').order('added_at'); fail(error,'Team'); return data; }
async function addMember(email,name){ const c=await client(); const {error}=await c.from('team_members').insert({email:email.trim().toLowerCase(),name:name||null,role:'member'}); fail(error,'Could not add'); }
async function removeMember(email){ const c=await client(); const {error}=await c.from('team_members').delete().eq('email',email); fail(error,'Could not remove'); }

/* ---------- collections ---------- */
async function collections(brand){
  const c=await client();
  const {data,error}=await c.from('collections').select('id,name,cover_design,updated_at,design_collections(design_id)').eq('brand',brand).order('name');
  fail(error,'Collections');
  return data.map(r=>({id:r.id,name:r.name,cover:r.cover_design,count:(r.design_collections||[]).length,designs:(r.design_collections||[]).map(x=>x.design_id)}));
}
async function ensureCollections(brand,names){
  const c=await client(); names=[...new Set((names||[]).map(n=>String(n).trim()).filter(Boolean))]; if(!names.length) return [];
  const {error}=await c.from('collections').upsert(names.map(name=>({brand,name})),{onConflict:'brand,name',ignoreDuplicates:true}); fail(error,'Collections');
  const {data,error:e2}=await c.from('collections').select('id,name').eq('brand',brand).in('name',names); fail(e2,'Collections');
  return data;
}
async function renameCollection(id,name){ const c=await client(); const {error}=await c.from('collections').update({name:name.trim()}).eq('id',id); fail(error,'Rename'); }
async function deleteCollection(id){ const c=await client(); const {error}=await c.from('collections').delete().eq('id',id); fail(error,'Delete'); }
/* put a design in exactly these collections. New links go in first and old ones come out after, so a save that is cut off
   half way (the phone left the page, the signal dropped) never leaves the design in no collection at all. Returns the names linked. */
async function setDesignCollections(brand,designId,names){
  const c=await client(); const cols=await ensureCollections(brand,names);
  if(cols.length){ const {error}=await c.from('design_collections').upsert(cols.map(x=>({design_id:designId,collection_id:x.id})),{onConflict:'design_id,collection_id',ignoreDuplicates:true}); fail(error,'Collections'); }
  let del=c.from('design_collections').delete().eq('design_id',designId);
  if(cols.length) del=del.not('collection_id','in','('+cols.map(x=>x.id).join(',')+')');
  const {error:e1}=await del; fail(e1,'Collections');
  // a collection without a cover takes this design's picture
  for(const col of cols){ await c.from('collections').update({cover_design:designId}).eq('id',col.id).is('cover_design',null); }
  return cols.map(x=>x.name);
}

/* ---------- designs ---------- */
/* a table or column the migration has not created yet (Postgres 42P01 / 42703, PostgREST PGRST204 / PGRST205): older data keeps working */
function missing(e){ return !!e&&(['42P01','42703','PGRST204','PGRST205'].includes(e.code)||/could not find|does not exist|schema cache/i.test(String(e.message||''))); }
const DESIGN_COLS='id,tool,name,kind,thumb_path,updated_at,used_at,created_at';
/* 2.16.0: the visible words of a design (tool text fields, text layers, Create text nodes, Video texts), stored as recipe.words so Saved
   search can find them without loading every recipe. Plain text, whitespace collapsed, at most 400 characters. */
function recipeWords(r){ const out=new Set(); const skip={photoPaths:1,imgs:1,media:1,docSite:1};
  const walk=(n,d)=>{ if(!n||typeof n!=='object'||d>14) return; if(Array.isArray(n)){ n.forEach(x=>walk(x,d+1)); return; } if(n.on===false) return;
    for(const k in n){ const v=n[k]; if(skip[k]) continue; if((k==='text'||k==='value')&&typeof v==='string'){ const t=v.replace(/\s+/g,' ').trim(); if(t) out.add(t); } else walk(v,d+1); } };
  walk(r,0); return [...out].join(' ').slice(0,400).trim(); }
/* 2.53.0: the words of designs saved before 2.16.0 (no recipe.words yet), worked out on this device from their recipe;
   read-only, nothing is written back. Up to 20 ids per call; a missing design or an error gives {}. */
async function designWords(ids){ ids=(ids||[]).slice(0,20); if(!ids.length) return {}; const c=await client();
  const r=await c.from('designs').select('id,recipe').in('id',ids); if(r.error) return {};
  const o={}; (r.data||[]).forEach(d=>{ o[d.id]=(d.recipe&&(d.recipe.words||recipeWords(d.recipe)))||''; }); return o; }
async function designs(brand){
  const c=await client();
  let r=await c.from('designs').select(DESIGN_COLS+',words:recipe->>words,author,review,review_by,review_at,caption,hashtags,campaign_id,format,design_collections(collection_id)').eq('brand',brand).order('updated_at',{ascending:false});
  if(r.error) r=await c.from('designs').select(DESIGN_COLS+',author,review,review_by,review_at,caption,hashtags,campaign_id,format,design_collections(collection_id)').eq('brand',brand).order('updated_at',{ascending:false});
  if(r.error&&missing(r.error)) r=await c.from('designs').select(DESIGN_COLS+',design_collections(collection_id)').eq('brand',brand).order('updated_at',{ascending:false});
  fail(r.error,'Saved designs');
  return r.data.map(d=>({review:null,caption:null,hashtags:null,author:null,campaign_id:null,format:null,...d,words:typeof d.words==='string'?d.words:'',collections:(d.design_collections||[]).map(x=>x.collection_id)}));
}
async function getDesign(id){ const c=await client(); const {data,error}=await c.from('designs').select('*,design_collections(collection_id,collections(name))').eq('id',id).single(); fail(error,'Open design'); await siteDoc(data.recipe); data.collectionNames=(data.design_collections||[]).map(x=>x.collections&&x.collections.name).filter(Boolean); return data; }
/* 2.59.0: an upload that the connection cut off (or that stopped moving) is tried once more by itself before the save gives up (upsert: safe to repeat) */
async function upload(path,blob){
  if(!blob||!(blob.size>0)) throw new Error('The picture could not be made on this '+devWord()+'. Close other apps or tabs and try again.');
  const c=await client(); let error=null;
  for(let a=0;a<2;a++){ try{ ({error}=await c.storage.from(CFG.bucket).upload(path,blob,{upsert:true,contentType:blob.type||'image/jpeg',cacheControl:'31536000'})); }catch(e){ error=e; } if(!error||!netErr(error)||(typeof navigator!=='undefined'&&navigator.onLine===false)) break; }
  fail(error,'Upload'); return path; }
/* 2.67.0 Settings → Check team saving: a tiny picture sent the same way a save sends its cover, then removed. Resolves {ms,kbps}. */
async function checkUpload(brand){ const W=96, cv=document.createElement('canvas'); cv.width=cv.height=W; const x=cv.getContext('2d');
  for(let i=0;i<W;i+=8) for(let j=0;j<W;j+=8){ x.fillStyle='hsl('+((i*7+j*3)%360)+',60%,'+(40+(i+j)%40)+'%)'; x.fillRect(i,j,8,8); }
  const blob=await new Promise(r=>{ try{ cv.toBlob(b=>r(b),'image/jpeg',.95); }catch(_){ r(null); } setTimeout(()=>r(null),8000); });
  const path=(brand||'check')+'/_check/'+uid()+'.jpg', t=performance.now(); await upload(path,blob); const ms=Math.round(performance.now()-t);
  try{ await removeFiles([path]); }catch(_){}
  return {ms,kb:Math.round(blob.size/102.4)/10,kbps:Math.max(1,Math.round(blob.size/1024/(ms/1000)))}; }
const devWord=()=>{ try{ return matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700?'phone':'device'; }catch(_){ return 'device'; } };
/* planned content: a recipe may name its layout as a file shipped with the site (docSite) instead of carrying it; it is read here,
   so every tool gets a normal recipe.doc, and the first save stores the layout in the row like any other design. */
async function siteDoc(r){ if(!r||r.doc||!r.docSite) return; try{ const res=await fetch(ROOT+r.docSite); if(res.ok) r.doc=await res.json(); }catch(_){} }
async function removeFiles(paths){ paths=(paths||[]).filter(p=>p&&!SHIPPED(p)); if(!paths.length) return; const c=await client(); const {error}=await c.storage.from(CFG.bucket).remove(paths); fail(error,'Remove images'); }
/* every file stored for one design lives in <brand>/<design id>/ */
async function listFolder(prefix){ const c=await client(); const {data,error}=await c.storage.from(CFG.bucket).list(prefix,{limit:1000}); fail(error,'Images'); return (data||[]).filter(f=>f.id).map(f=>prefix+f.name); }
/* 2.92.0: signed picture links are kept on this device for their life (50 of their 60 minutes), not just for one page. A new link each visit is a
   new address, so the browser could never reuse a cover it already had: every return to Home downloaded every cover again. Now the same
   link comes back and the picture comes from the browser's cache. localStorage studio:urls = {path:[url,until]}, up to URL_MAX, cleared on Sign out. */
const URL_KEY='studio:urls', URL_MAX=400, urlCache=new Map();
try{ const o=JSON.parse(localStorage.getItem(URL_KEY)||'{}'), now=Date.now(); Object.entries(o).forEach(([p,[url,until]])=>{ if(until>now+60e3) urlCache.set(p,{url,until}); }); }catch(_){}
let urlSaveT=0;
function urlKeep(path,url){ urlCache.set(path,{url,until:Date.now()+50*60*1000});
  clearTimeout(urlSaveT); urlSaveT=setTimeout(()=>{ try{ const now=Date.now(), l=[...urlCache].filter(([,h])=>h.until>now).sort((a,b)=>b[1].until-a[1].until).slice(0,URL_MAX);
    localStorage.setItem(URL_KEY,JSON.stringify(Object.fromEntries(l.map(([p,h])=>[p,[h.url,h.until]])))); }catch(_){} },300); }
function urlForget(){ urlCache.clear(); clearTimeout(urlSaveT); try{ localStorage.removeItem(URL_KEY); }catch(_){} }
async function fileUrl(path){
  if(!path) return null; if(SHIPPED(path)) return siteUrl(path); const hit=urlCache.get(path); if(hit&&hit.until>Date.now()) return hit.url;
  const c=await client(); const {data,error}=await c.storage.from(CFG.bucket).createSignedUrl(path,3600); if(error) return null;
  urlKeep(path,data.signedUrl); return data.signedUrl;
}
async function fileUrls(paths){
  const site={}; paths.filter(SHIPPED).forEach(p=>{ site[p]=siteUrl(p); }); paths=[...new Set(paths.filter(p=>p&&!SHIPPED(p)))]; const need=paths.filter(p=>!(urlCache.get(p)&&urlCache.get(p).until>Date.now()));
  if(need.length){ const c=await client(); const {data}=await c.storage.from(CFG.bucket).createSignedUrls(need,3600); (data||[]).forEach(r=>{ if(r.signedUrl) urlKeep(r.path,r.signedUrl); }); }
  const out={...site}; paths.forEach(p=>{ const h=urlCache.get(p); if(h) out[p]=h.url; }); return out;
}
async function download(path){ if(SHIPPED(path)){ const r=await fetch(siteUrl(path)); if(!r.ok) throw new Error('Photo: '+r.status); return r.blob(); } const c=await client(); const {data,error}=await c.storage.from(CFG.bucket).download(path); fail(error,'Photo'); return data; }

const VERSION_CAP=20;
const VCOLS='id,design_id,name,recipe,thumb_path,photo_paths,author,created_at';
/* the saved versions of one design, newest first ([] until the migration has been applied) */
async function versions(designId){
  const c=await client(); const {data,error}=await c.from('design_versions').select(VCOLS).eq('design_id',designId).order('created_at',{ascending:false});
  if(missing(error)) return []; fail(error,'Versions'); return data||[];
}
/* keep the newest VERSION_CAP versions; the older rows go first, then (by the caller's tidy) their files */
async function pruneVersions(designId){
  const c=await client(); const {data,error}=await c.from('design_versions').select('id').eq('design_id',designId).order('created_at',{ascending:false});
  if(error) return; const old=(data||[]).slice(VERSION_CAP).map(x=>x.id);
  if(old.length) await c.from('design_versions').delete().in('id',old);
}
async function versionFiles(designId){ try{ return (await versions(designId)).flatMap(v=>[v.thumb_path,...(v.photo_paths||[])]).filter(Boolean); }catch(_){ return []; } }
async function keepAsVersion(prev,author){
  const c=await client();
  const {data,error}=await c.from('design_versions').insert({design_id:prev.id,name:prev.name,recipe:prev.recipe,thumb_path:prev.thumb_path,photo_paths:prev.photo_paths||[],author:prev.author||author||null}).select('id').single();
  if(missing(error)) return null; fail(error,'Save design'); return data.id;
}
/* save (new or update). photos: [{blob}|{path}|null] in slot order; kind 'template' keeps no photos. */
/* Images go to Supabase ONLY here, when someone taps Save design: the photos actually used in the story
   (unchanged ones are not uploaded again) plus one small preview. Drafts never leave the phone.
   An update keeps the row it replaces as a version (design_versions, newest 20) and its files stay. */
/* 2.5.3 (owner: "there's still a duplication issue"): saved designs of this tool with exactly this name (not templates), newest first.
   Create and the tool pages ask before a NEW save makes a second design with the same name. */
async function designsNamed(brand,tool,name){ const c=await client(); const n=String(name||'').trim(); if(!n) return [];
  const {data,error}=await c.from('designs').select('id,name,kind,updated_at').eq('brand',brand).eq('tool',tool).eq('name',n).neq('kind','template').order('updated_at',{ascending:false}).limit(5);
  return error?[]:(data||[]); }
/* 2.61.0 (save round): a save that the connection cut off is tried once more by itself when the page was in the background during it
   (Safari drops a page's connections when the share sheet's Instagram or the lock screen takes over) — after the page is back and online.
   A new design gets its id BEFORE the first try (o.newId, or one made here), so a second try updates the same row: never a copy. */
async function saveDesign(o){
  o={...o}; if(!o.id&&!o.newId) o.newId=uid();
  let hid=document.visibilityState==='hidden'; const mark=()=>{ if(document.visibilityState==='hidden') hid=true; };
  document.addEventListener('visibilitychange',mark);
  try{ return await saveDesign1(o); }
  catch(err){ if(!(err&&err.offline)||!hid) throw err;
    if(o.onProgress) try{ o.onProgress({step:'resume'}); }catch(_){}
    await backAndOnline(120000); return await saveDesign1(o); }
  finally{ document.removeEventListener('visibilitychange',mark); }
}
/* resolves once the page is visible and online (or after ms) */
function backAndOnline(ms){ return new Promise(res=>{ const ok=()=>document.visibilityState==='visible'&&navigator.onLine!==false;
  if(ok()) return setTimeout(res,400); const t=setTimeout(done,ms); function done(){ clearTimeout(t); document.removeEventListener('visibilitychange',chk); window.removeEventListener('online',chk); setTimeout(res,600); }
  function chk(){ if(ok()) done(); } document.addEventListener('visibilitychange',chk); window.addEventListener('online',chk); }); }
async function saveDesign1(o){
  const c=await client(); const id=o.id||o.newId||uid(); const base=o.brand+'/'+id+'/';
  let rowSent=false;   // once the row was sent its files stay, even if the answer never came back (the row may be saved and point at them)
  const paths=[], fresh=[]; let verId=null, colErr=null;
  /* 2.59.0: o.onProgress({step:'photo'|'cover'|'design', i, n, pct}) so the Save sheet can say how far it got */
  const tell=x=>{ if(o.onProgress) try{ o.onProgress(x); }catch(_){} };
  const send=async(path,blob,x)=>{ tell({...x,pct:0}); upProg=f=>tell({...x,pct:f}); try{ return await upload(path,blob); } finally{ upProg=null; } };
  try{
    if(o.kind!=='template'){
      const todo=(o.photos||[]).filter(p=>p&&!(p.path&&!p.blob&&p.path.startsWith(base))).length; let k=0;
      for(let i=0;i<(o.photos||[]).length;i++){ const p=o.photos[i];
        if(!p){ paths.push(null); continue; }
        if(p.path&&!p.blob&&p.path.startsWith(base)){ paths.push(p.path); continue; }
        if(!p.blob) throw new Error('A photo could not be read on this '+devWord()+'. Add it again and save.');
        const np=await send(base+'photo-'+i+'-'+uid().slice(0,8)+(p.blob.type==='image/png'?'.png':'.jpg'),p.blob,{step:'photo',i:++k,n:todo}); fresh.push(np); paths.push(np);
      }
    }
    const thumb=await send(base+'thumb-'+uid().slice(0,8)+'.jpg',o.thumb,{step:'cover'}); fresh.push(thumb); tell({step:'design'});
    const row={id,brand:o.brand,tool:o.tool,name:o.name.trim(),kind:o.kind||'design',schema_version:o.recipe.v||1,recipe:{...o.recipe,photoPaths:paths,words:recipeWords(o.recipe)},thumb_path:thumb,photo_paths:paths.filter(Boolean)};
    if(o.id){ const {data:prev}=await c.from('designs').select('id,name,recipe,thumb_path,photo_paths,author').eq('id',id).maybeSingle();
      if(prev) verId=await keepAsVersion(prev,o.author); }
    const extra={}; if(o.author) extra.author=o.author; if(o.format) extra.format=o.format;   // format: a design's shape (2.4.0)
    rowSent=true; let {error}=await c.from('designs').upsert({...row,...extra});
    if(error&&Object.keys(extra).length&&missing(error)) ({error}=await c.from('designs').upsert(row));   // a migration is not applied yet: save as before   // the migration is not applied yet: save as before
    fail(error,'Save design');
    // collections straight after the row (not after the slow tidy below), so they are in before anyone leaves the page
    if(o.collections){ try{ await setDesignCollections(o.brand,id,o.collections); }catch(e){ colErr=e; } }
    if(verId) await pruneVersions(id);
    // tidy: anything left in this design's folder that the new version (and every kept version) doesn't use is removed
    const keep=new Set([...row.photo_paths,thumb,...(await versionFiles(id))]);
    try{ await removeFiles((await listFolder(base)).filter(p=>!keep.has(p))); }catch(_){}
  }catch(err){ if(!rowSent){ try{ await removeFiles(fresh); }catch(_){} if(verId){ try{ await c.from('design_versions').delete().eq('id',verId); }catch(_){} } } throw err; }   // a failed save leaves nothing behind (unless the row may already be in)
  if(colErr) console.warn('Collections not linked yet',colErr);   // the editor checks the saved design and tries again
  return id;
}
/* put an older version back; the state it replaces is kept as a new version first, so nothing is lost */
async function restoreVersion(designId,versionId,author){
  const c=await client();
  const {data:v,error:e1}=await c.from('design_versions').select(VCOLS).eq('id',versionId).eq('design_id',designId).single(); fail(e1,'Restore');
  const {data:cur,error:e2}=await c.from('designs').select('id,brand,name,recipe,thumb_path,photo_paths,author').eq('id',designId).single(); fail(e2,'Restore');
  await keepAsVersion(cur,author);
  const patch={recipe:v.recipe,thumb_path:v.thumb_path,photo_paths:v.photo_paths||[],updated_at:new Date().toISOString()};
  if(author){ const r=await c.from('designs').update({...patch,author}).eq('id',designId); if(r.error&&missing(r.error)) ({error:r.error}=await c.from('designs').update(patch).eq('id',designId)); fail(r.error,'Restore'); }
  else { const {error}=await c.from('designs').update(patch).eq('id',designId); fail(error,'Restore'); }
  await pruneVersions(designId);
  try{ const base=cur.brand+'/'+designId+'/'; const keep=new Set([v.thumb_path,...(v.photo_paths||[]),cur.thumb_path,...(cur.photo_paths||[]),...(await versionFiles(designId))].filter(Boolean));
    await removeFiles((await listFolder(base)).filter(p=>!keep.has(p))); }catch(_){}
  return designId;
}
/* replace only the cover picture ("Redraw cover"); the recipe stays */
async function setThumb(designId,blob){
  const c=await client(); const {data:cur,error:e0}=await c.from('designs').select('brand,thumb_path,photo_paths').eq('id',designId).single(); fail(e0,'Cover');
  const np=await upload(cur.brand+'/'+designId+'/thumb-'+uid().slice(0,8)+'.jpg',blob);
  const {error}=await c.from('designs').update({thumb_path:np,updated_at:new Date().toISOString()}).eq('id',designId);
  if(error){ try{ await removeFiles([np]); }catch(_){} fail(error,'Cover'); }
  const keep=new Set([np,...(cur.photo_paths||[]),...(await versionFiles(designId))]);
  try{ if(cur.thumb_path&&!keep.has(cur.thumb_path)) await removeFiles([cur.thumb_path]); }catch(_){}
  return np;
}
async function renameDesign(id,name){ const c=await client(); const {error}=await c.from('designs').update({name:name.trim()}).eq('id',id); fail(error,'Rename'); }
async function touchUsed(id){ const c=await client(); await c.from('designs').update({used_at:new Date().toISOString()}).eq('id',id); }
/* Delete = the design row AND every image stored for it in Supabase (photos + preview). */
async function deleteDesign(id){
  const c=await client(); const {data,error:e0}=await c.from('designs').select('brand,photo_paths,thumb_path').eq('id',id).single(); fail(e0,'Delete');
  const base=data.brand+'/'+id+'/';
  const files=[...new Set([...(await listFolder(base)),...(data.photo_paths||[]),data.thumb_path].filter(Boolean))];
  await removeFiles(files);
  const {error}=await c.from('collections').update({cover_design:null}).eq('cover_design',id); fail(error,'Delete');
  const {error:e2}=await c.from('designs').delete().eq('id',id); fail(e2,'Delete');
  const left=await listFolder(base).catch(()=>[]); if(left.length) await removeFiles(left);
  return files.length;
}
async function duplicateDesign(id,newName){
  const c=await client(); const d=await getDesign(id); const nid=uid(); const base=d.brand+'/'+nid+'/';
  const copy=async p=>{ if(!p) return null; if(SHIPPED(p)) return p; const np=base+p.split('/').pop(); const {error}=await c.storage.from(CFG.bucket).copy(p,np); return error?null:np; };
  const photoPaths=[]; for(const p of (d.recipe.photoPaths||[])) photoPaths.push(await copy(p));
  const thumb=await copy(d.thumb_path);
  const recipe={...d.recipe,photoPaths};
  const {error}=await c.from('designs').insert({id:nid,brand:d.brand,tool:d.tool,name:newName||(d.name+' (copy)'),kind:d.kind,schema_version:d.schema_version,recipe,thumb_path:thumb,photo_paths:photoPaths.filter(Boolean)});
  fail(error,'Duplicate'); if(d.collectionNames.length) await setDesignCollections(d.brand,nid,d.collectionNames); return nid;
}

/* ---------- review, caption (columns on designs; they need the migration) ---------- */
async function setReview(id,status,by){
  const c=await client(); const {error}=await c.from('designs').update({review:status||null,review_by:status?(by||null):null,review_at:status?new Date().toISOString():null}).eq('id',id); fail(error,'Review');
}
async function setCaption(id,caption,hashtags){
  const c=await client(); const {error}=await c.from('designs').update({caption:caption==null?null:String(caption),hashtags:hashtags||null}).eq('id',id); fail(error,'Caption');
}

/* ---------- Wave 2 rows: calendar, comments, phrases, campaigns (reads give [] until the migration is applied) ---------- */
async function rows(q,what){ const {data,error}=await q; if(missing(error)) return []; fail(error,what); return data||[]; }
async function calendar(brand,range){
  const c=await client(); let q=c.from('calendar_items').select('*').eq('brand',brand); range=range||{};
  if(range.from) q=q.gte('day',range.from); if(range.to) q=q.lte('day',range.to);
  return rows(q.order('day').order('at',{nullsFirst:true}),'Calendar');
}
async function saveCalendarItem(item){
  const c=await client(); const row={...item,updated_at:new Date().toISOString()}; if(!row.id) row.id=uid();
  let r=await c.from('calendar_items').upsert(row).select().single();
  if(r.error&&'format' in row&&missing(r.error)){ const {format,...rest}=row; r=await c.from('calendar_items').upsert(rest).select().single(); }   // the format column is not there yet: save without it
  fail(r.error,'Save to calendar'); return r.data;
}
async function deleteCalendarItem(id){ const c=await client(); const {error}=await c.from('calendar_items').delete().eq('id',id); fail(error,'Delete'); }
async function comments(designId){ const c=await client(); return rows(c.from('comments').select('*').eq('design_id',designId).order('created_at'),'Comments'); }
async function addComment(o){
  const c=await client(); const row={design_id:o.design_id,author:o.author||null,text:String(o.text||'').trim(),x:o.x==null?null:o.x,y:o.y==null?null:o.y};
  const {data,error}=await c.from('comments').insert(row).select().single(); fail(error,'Comment'); return data;
}
async function resolveComment(id,on){ const c=await client(); const {error}=await c.from('comments').update({resolved:on!==false}).eq('id',id); fail(error,'Comment'); }
async function phrases(brand){ const c=await client(); return rows(c.from('phrases').select('*').eq('brand',brand).order('created_at',{ascending:false}),'Phrases'); }
async function suggestPhrase(o){
  const c=await client(); const {data,error}=await c.from('phrases').insert({brand:o.brand,line:String(o.line||'').trim(),category:o.category||null,author:o.author||null,status:'suggested'}).select().single(); fail(error,'Suggest'); return data;
}
async function setPhraseStatus(id,status,by,line){
  const c=await client(); const patch={status,approved_by:status==='suggested'?null:(by||null),updated_at:new Date().toISOString()}; if(line!=null) patch.line=String(line).trim();
  const {error}=await c.from('phrases').update(patch).eq('id',id); fail(error,'Phrase');
}
async function campaigns(brand){ const c=await client(); return rows(c.from('campaigns').select('*').eq('brand',brand).order('updated_at',{ascending:false}),'Campaigns'); }
async function saveCampaign(camp){
  const c=await client(); const row={...camp,updated_at:new Date().toISOString()}; if(!row.id) row.id=uid();
  const {data,error}=await c.from('campaigns').upsert(row).select().single(); fail(error,'Save campaign'); return data;
}
async function deleteCampaign(id){ const c=await client(); const {error}=await c.from('campaigns').delete().eq('id',id); fail(error,'Delete'); }

/* campaigns (mega w2): which campaign a design belongs to (saveDesign does not pass campaign_id through) */
async function setCampaign(designId,campaignId){ const c=await client(); const {error}=await c.from('designs').update({campaign_id:campaignId||null}).eq('id',designId); fail(error,'Campaign'); }

/* ---------- r3-assets: team assets (table team_assets; every call is safe while the table is missing) ---------- */
let taReady=false;
async function teamAssetsReady(){
  if(taReady) return true; const c=await client(); const {error}=await c.from('team_assets').select('id').limit(1);
  if(error){ if(missing(error)) return false; fail(error,'Team assets'); return false; }
  return taReady=true;
}
async function teamAssets(brand){ const c=await client(); return rows(c.from('team_assets').select('*').eq('brand',brand).order('created_at',{ascending:false}),'Team assets'); }
/* 3.23.0: with o.v the files are versioned (full-<v>.png, prev-<v>.png) and o.extra = [{name,blob}] go in the same folder
   (the original picture and the cut-out's settings, so the picture can be edited later); without o.v the names are as before */
async function saveTeamAsset(o){
  const c=await client(); const id=uid(), base=o.brand+'/assets/'+id+'/', fresh=[], sfx=o.v?'-'+o.v:'';
  try{
    const path=await upload(base+'full'+sfx+'.png',o.blob); fresh.push(path);
    let prev=null; if(o.prevBlob){ prev=await upload(base+'prev'+sfx+'.png',o.prevBlob); fresh.push(prev); }
    for(const x of o.extra||[]){ if(x&&x.name&&x.blob) fresh.push(await upload(base+x.name,x.blob)); }
    const row={id,brand:o.brand,name:String(o.name||'').trim(),tags:o.tags||[],folder:o.folder||null,path,prev_path:prev,w:o.w||null,h:o.h||null,cutout:!!o.cutout,author:o.author||null};
    const {data,error}=await c.from('team_assets').insert(row).select().single(); fail(error,'Add team asset'); return data;
  }catch(err){ try{ await removeFiles(fresh); }catch(_){} throw err; }
}
async function updateTeamAsset(id,patch){
  const c=await client(); const p={updated_at:new Date().toISOString()}; ['name','tags','folder'].forEach(k=>{ if(patch&&k in patch) p[k]=patch[k]; });
  const {error}=await c.from('team_assets').update(p).eq('id',id); fail(error,'Team asset');
}
/* 3.23.0 Edit picture: new files next to the old ones (full-<v>.png, prev-<v>.png, o.extra), then the row points at them.
   The old files stay, so designs made before keep the picture they were made with. Returns the changed fields. */
async function updateTeamAssetPicture(row,o){
  const c=await client(), base=String(row.path||'').replace(/[^/]*$/,''), v=o.v||Date.now().toString(36), fresh=[];
  if(!base) throw new Error('Team asset: no folder');
  try{
    const path=await upload(base+'full-'+v+'.png',o.blob); fresh.push(path);
    let prev=null; if(o.prevBlob){ prev=await upload(base+'prev-'+v+'.png',o.prevBlob); fresh.push(prev); }
    for(const x of o.extra||[]){ if(x&&x.name&&x.blob) fresh.push(await upload(base+x.name,x.blob)); }
    const p={path,prev_path:prev,w:o.w||null,h:o.h||null,cutout:!!o.cutout,updated_at:new Date().toISOString()};
    const {error}=await c.from('team_assets').update(p).eq('id',row.id); fail(error,'Team asset'); return p;
  }catch(err){ try{ await removeFiles(fresh); }catch(_){} throw err; }
}
/* removes the ROW only: the files stay, so designs that used the asset keep opening */
/* 3.31.0 Undo after Remove: the same row goes back (files were never removed) */
async function restoreTeamAsset(row){ const c=await client(); const {data,error}=await c.from('team_assets').upsert({...Object.fromEntries(['id','brand','name','tags','folder','path','prev_path','w','h','cutout','author','created_at'].filter(k=>k in row).map(k=>[k,row[k]])),updated_at:new Date().toISOString()}).select().single(); fail(error,'Team asset'); return data; }
async function removeTeamAsset(id){ const c=await client(); const {error}=await c.from('team_assets').delete().eq('id',id); fail(error,'Team asset'); }

/* ---------- 2.4.0 Plan round: ideas, monthly KPIs (tables ideas, kpi_months; reads give [] while a table is missing) ---------- */
const IDEA_SWITCH='This switches on once the owner updates the database.';
/* a missing table/column makes reads give [] and writes a friendly message (the migration 20261115120000_ideas_thread is not applied yet) */
function ideaFail(error,what){ if(missing(error)) throw new Error(IDEA_SWITCH); fail(error,what); }
const audioExt=t=>t.includes('mp4')||t.includes('aac')?'.m4a':t.includes('ogg')?'.ogg':t.includes('mpeg')?'.mp3':'.webm';
const audioBlob=o=>{ const t=(o.type||'audio/webm').split(';')[0]; return {type:t,ext:audioExt(t),blob:o.type&&o.type!==t?new Blob([o],{type:t}):o}; };
/* the board's ideas, without the archived ones (deleted_at); while that column is missing every row shows */
async function ideas(brand){ const c=await client(); const q=()=>c.from('ideas').select('*').eq('brand',brand).order('sort').order('created_at',{ascending:false});
  let r=await q().is('deleted_at',null); if(r.error&&missing(r.error)) r=await q();
  if(missing(r.error)) return []; fail(r.error,'Ideas'); return r.data||[]; }
/* save (new or update). o.image / o.audio: a Blob to upload now (replaces the stored file; the old one is removed after the row is saved) */
async function saveIdea(o){
  const c=await client(); const id=o.id||uid(), base=o.brand+'/ideas/'+id+'/', fresh=[], old=[];
  const row={...o}; delete row.image; delete row.audio; row.id=id; row.updated_at=new Date().toISOString();
  try{
    if(o.image){ const ext=o.image.type==='image/png'?'.png':o.image.type==='image/webp'?'.webp':'.jpg'; const p=await upload(base+'pic-'+uid().slice(0,8)+ext,o.image); fresh.push(p); if(o.image_path_old) old.push(o.image_path_old); row.image_path=p; }
    if(o.audio){ const a=audioBlob(o.audio); const p=await upload(base+'voice-'+uid().slice(0,8)+a.ext,a.blob); fresh.push(p); if(o.audio_path_old) old.push(o.audio_path_old); row.audio_path=p; }
    delete row.image_path_old; delete row.audio_path_old;
    const {data,error}=await c.from('ideas').upsert(row).select().single(); fail(error,'Save idea');
    if(old.length){ try{ await removeFiles(old); }catch(_){} }
    return data;
  }catch(err){ try{ await removeFiles(fresh); }catch(_){} throw err; }
}
async function updateIdea(id,patch){ const c=await client(); const {data,error}=await c.from('ideas').update({...patch,updated_at:new Date().toISOString()}).eq('id',id).select().single(); fail(error,'Idea'); return data; }
/* the discussion on an idea: text and voice replies (table idea_notes). Archived ones (deleted_at) are hidden, never removed. */
/* 2.43.0: a design made from an idea links back: the idea gets the design (unless it already has another) and moves from Idea/Planned to In progress */
async function linkIdea(id,designId){ const c=await client(); const {data:cur,error:e0}=await c.from('ideas').select('id,title,stage,design_id').eq('id',id).maybeSingle(); fail(e0,'Idea');
  if(!cur||(cur.design_id&&cur.design_id!==designId)) return null; const patch={design_id:designId}; if(cur.stage==='idea'||cur.stage==='planned'||cur.stage==='inbox') patch.stage='progress';
  return updateIdea(id,patch); }
/* 2.56.0: a design made from a planned post goes onto that post, unless it already has another design */
async function linkPost(id,designId){ const c=await client(); const {data:cur,error:e0}=await c.from('calendar_items').select('id,day,design_ids').eq('id',id).maybeSingle(); fail(e0,'Calendar');
  if(!cur||((cur.design_ids||[]).length&&!(cur.design_ids||[]).includes(designId))) return null;
  const {data,error}=await c.from('calendar_items').update({design_ids:[designId],updated_at:new Date().toISOString()}).eq('id',id).select().single(); fail(error,'Calendar'); return data; }
async function ideaNotes(brand){ const c=await client(); return rows(c.from('idea_notes').select('*').eq('brand',brand).is('deleted_at',null).order('created_at'),'Replies'); }
async function addIdeaNote(o){
  const c=await client(); const id=uid(); let path=null;
  try{
    if(o.audio){ const a=audioBlob(o.audio); path=await upload(o.brand+'/ideas/'+o.idea_id+'/notes/'+id+a.ext,a.blob); }
    const row={id,brand:o.brand,idea_id:o.idea_id,author:o.author||null,body:o.body||'',audio_path:path,audio_secs:path?(o.secs||null):null};
    const {data,error}=await c.from('idea_notes').insert(row).select().single(); ideaFail(error,'Reply'); return data;
  }catch(err){ if(path){ try{ await removeFiles([path]); }catch(_){} } throw err; }
}
async function setIdeaFlag(table,id,patch,what){ const c=await client(); const {data,error}=await c.from(table).update(patch).eq('id',id).select().single(); ideaFail(error,what); return data; }
const archivedBy=by=>({deleted_at:new Date().toISOString(),deleted_by:by||null}), restoredRow={deleted_at:null,deleted_by:null};
const archiveIdeaNote=(id,by)=>setIdeaFlag('idea_notes',id,archivedBy(by),'Archive');
const restoreIdeaNote=id=>setIdeaFlag('idea_notes',id,restoredRow,'Restore');
const archiveIdea=(id,by)=>setIdeaFlag('ideas',id,archivedBy(by),'Archive');
const restoreIdea=id=>setIdeaFlag('ideas',id,restoredRow,'Restore');
async function archivedIdeas(brand){ const c=await client(), q=t=>c.from(t).select('*').eq('brand',brand).not('deleted_at','is',null).order('deleted_at',{ascending:false});
  return {ideas:await rows(q('ideas'),'Archive'),notes:await rows(q('idea_notes'),'Archive')}; }
/* first opened by someone else: sets seen_at / seen_by only while empty; quiet while the column is missing */
async function markIdeaSeen(id,by){ const c=await client(); const {error}=await c.from('ideas').update({seen_at:new Date().toISOString(),seen_by:by||null}).eq('id',id).is('seen_at',null); if(error&&!missing(error)) fail(error,'Idea'); }
/* the idea's own voice note moves into an archived reply (nothing leaves storage), then the idea's audio fields are cleared */
async function archiveIdeaVoice(ideaId,by){
  const c=await client(); const {data:it,error:e0}=await c.from('ideas').select('brand,author,audio_path,audio_secs,created_at').eq('id',ideaId).maybeSingle(); fail(e0,'Idea'); if(!it||!it.audio_path) return null;
  const {error}=await c.from('idea_notes').insert({brand:it.brand,idea_id:ideaId,author:it.author||null,body:'',audio_path:it.audio_path,audio_secs:it.audio_secs||null,created_at:it.created_at,...archivedBy(by)}); ideaFail(error,'Archive');
  const {data,error:e2}=await c.from('ideas').update({audio_path:null,audio_secs:null,updated_at:new Date().toISOString()}).eq('id',ideaId).select().single(); fail(e2,'Idea'); return data;
}
/* "delete" now only archives: the row and its files stay, and Archive can restore them */
const deleteIdea=(id,by)=>archiveIdea(id,by);
async function kpiMonths(brand,from,to){ const c=await client(); let q=c.from('kpi_months').select('*').eq('brand',brand); if(from) q=q.gte('month',from); if(to) q=q.lte('month',to); return rows(q.order('month'),'Goals'); }
async function saveKpiMonth(o){ const c=await client(); const row={...o,updated_at:new Date().toISOString()}; delete row.id;
  const {data,error}=await c.from('kpi_months').upsert(row,{onConflict:'brand,month'}).select().single(); fail(error,'Save goals'); return data; }
/* a design's shape (post / story / square / cover), stored since 2.4.0 so lists can tell posts from stories without the recipe */
async function setFormat(id,format){ const c=await client(); const {error}=await c.from('designs').update({format}).eq('id',id); if(missing(error)) return; fail(error,'Format'); }

window.StudioCloud={_lockSkips:()=>lockSkips,checkUpload,client,designsNamed,session,sessionState,signedInHere,netErr,user,isMember,checkMember,sendCode,verifyCode,signInTeam,signOut,onAuth,get teamEmail(){ return CFG.teamEmail; },members,addMember,removeMember,
  collections,ensureCollections,renameCollection,deleteCollection,setDesignCollections,
  designs,getDesign,saveDesign,renameDesign,touchUsed,deleteDesign,duplicateDesign,fileUrl,fileUrls,download,
  designWords,versions,restoreVersion,setThumb,setReview,setCaption,calendar,saveCalendarItem,deleteCalendarItem,comments,addComment,resolveComment,phrases,suggestPhrase,setPhraseStatus,campaigns,saveCampaign,deleteCampaign,setCampaign,teamAssetsReady,teamAssets,saveTeamAsset,updateTeamAsset,updateTeamAssetPicture,removeTeamAsset,restoreTeamAsset,ideas,saveIdea,updateIdea,linkIdea,linkPost,deleteIdea,ideaNotes,addIdeaNote,archiveIdeaNote,restoreIdeaNote,archivedIdeas,archiveIdea,restoreIdea,markIdeaSeen,archiveIdeaVoice,kpiMonths,saveKpiMonth,setFormat};
})();
