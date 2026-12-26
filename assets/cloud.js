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
const pathProg=new Map();   // videos: progress (and a stop) of ONE file, by its path, so a video going up in the background never moves the Save sheet's progress
function xhrFetch(url,init,m){ return new Promise((resolve,reject)=>{
  const own=pathProg.size?[...pathProg].find(([p])=>url.endsWith('/'+p)):null, prog=v=>{ const f=own?own[1].prog:upProg; if(f) try{ f(v); }catch(_){} };
  if(own&&own[1].signal&&own[1].signal.aborted){ const e=new Error('The upload was stopped'); e.name='AbortError'; reject(e); return; }
  const x=new XMLHttpRequest(); let last=Date.now(), sent=false, over=false;
  const end=()=>{ over=true; clearInterval(iv); document.removeEventListener('visibilitychange',vis); };
  const vis=()=>{ if(document.visibilityState==='visible') last=Math.max(last,Date.now()-STALL()+8000); };   // back from another app: 8 s to show it is still moving
  const iv=setInterval(()=>{ if(over||document.visibilityState==='hidden') return; if(Date.now()-last>(sent?REPLY():STALL())){ end(); try{ x.abort(); }catch(_){} const e=new Error('The upload stopped moving (timed out)'); e.name='AbortError'; e.stalled=true; reject(e); } },1000);
  document.addEventListener('visibilitychange',vis);
  try{ x.open(m,url,true); new Headers(init.headers||{}).forEach((v,k)=>{ try{ x.setRequestHeader(k,v); }catch(_){} }); x.responseType='blob'; }catch(e){ end(); reject(e); return; }
  if(x.upload){ x.upload.onprogress=e=>{ last=Date.now(); if(e.lengthComputable) prog(e.loaded/Math.max(1,e.total)); };
    x.upload.onload=()=>{ sent=true; last=Date.now(); prog(1); }; }
  x.onload=()=>{ if(over) return; end(); const h=new Headers();
    String(x.getAllResponseHeaders()||'').trim().split(/[\r\n]+/).forEach(l=>{ const i=l.indexOf(':'); if(i>0) try{ h.append(l.slice(0,i).trim(),l.slice(i+1).trim()); }catch(_){} });
    const st=x.status>=200&&x.status<=599?x.status:500; resolve(new Response(st===204||st===304?null:x.response,{status:st,statusText:x.statusText||'',headers:h})); };
  x.onerror=()=>{ if(over) return; end(); reject(new TypeError('Load failed')); };
  x.onabort=()=>{ if(over) return; end(); const e=new Error('The upload was stopped'); e.name='AbortError'; reject(e); };
  x.ontimeout=x.onerror;
  if(own&&own[1].signal) own[1].signal.addEventListener('abort',()=>{ try{ x.abort(); }catch(_){} },{once:true});
  try{ x.send(init.body); }catch(e){ end(); reject(e); }
}); }
/* is this error the connection (offline, or too slow), not the cloud saying no? */
const NET=/failed to fetch|networkerror|network request failed|load failed|err_internet|err_network|err_connection|err_name|abort|timed? ?out|fetch failed/i;
function netErr(e){ if(!e) return false; if(e.offline) return true; if(typeof navigator!=='undefined'&&navigator.onLine===false) return true;
  return e.name==='AuthRetryableFetchError'||NET.test(String(e.message||'')+' '+String(e.name||'')+' '+String(e.details||'')); }
const slowErr=e=>/abort|timed? ?out/i.test(String(e&&e.message||'')+' '+String(e&&e.name||''))&&!(typeof navigator!=='undefined'&&navigator.onLine===false);
/* errors read as plain words: "No connection…" instead of "Upload: TypeError: Failed to fetch" */
function fail(error,what){ if(!error) return;
  if(netErr(error)) throw mkErr(slowErr(error)?'slow':'net',error);
  /* a refusal by the database (22…, 23…: Studio sent something wrong) reads as plain words; the technical text stays in e.raw */
  if(/^2[23]/.test(String(error.code||''))){ console.warn(what,error); throw Object.assign(new Error('Could not save this. Nothing was lost: try again, or send a screenshot.'),{cause:error,raw:rawText(error)}); }
  const e=new Error((what?what+': ':'')+(error.message||String(error))); e.cause=error; throw e; }
/* 3.45.1 save rebuild: what a person reads when a save did not work. Never the technical text: that goes to the save log only
   (e.raw), shown in Settings → Check team saving. e.code says what happened; e.later = keep it on this device and send it later. */
function words(code){ const d=devWord(); return ({
  net:'No connection. Check your internet and try again.',
  slow:'The connection is too slow right now. Try again in a moment.',
  signin:'Your team sign-in ran out on this '+d+'. Sign in again to finish saving.',
  size:'This picture is too big to save. Use a smaller photo.',
  type:'This photo type can’t be saved here. Save it as a JPG and try again.',
  picture:'A photo in this design could not be read on this '+d+'. Add it again, then save.',
  cover:'The picture could not be made on this '+d+'. Close other apps or tabs and try again.',
  voice:'The voice note could not be read on this '+d+'. Record it again.',
  empty:'The picture did not leave this '+d+'. Try again.',
  verify:'The picture did not arrive in full. Try again.',
  busy:'The team storage is busy right now. Try again in a minute.',
  video:'The video could not be read on this '+d+'. Add it again, then save.',
  novideo:'Videos can’t be kept in the team yet. They switch on once the owner updates the database.',
  full:'The team storage is almost full, so this video was not sent. It stays on this '+d+'. See Settings.',
  conflict:'Someone else saved this design after you opened it.'})[code]||'Couldn’t save. Try again.'; }
const rawText=e=>{ try{ return (String(e&&(e.message||e.error)||e)+(e&&e.statusCode?' ['+e.statusCode+']':e&&e.status?' ['+e.status+']':'')).slice(0,200); }catch(_){ return '?'; } };
function mkErr(code,cause,x){ const e=new Error(words(code)); e.code=code; e.plain=true;
  if(cause){ e.cause=cause; e.raw=rawText(cause); const st=+(cause.statusCode||cause.status||0); if(st) e.status=st; }
  if(code==='net'||code==='slow') e.offline=true;
  if(code==='net'||code==='slow'||code==='busy'||code==='signin') e.later=true;
  return Object.assign(e,x||{}); }
/* what kind of failure an answer (or a thrown error) is */
function errKind(e){ if(!e) return ''; if(e.plain&&e.code) return e.code;
  if(netErr(e)) return 'net';
  const st=+(e.statusCode||e.status||0), m=(String(e.message||'')+' '+String(e.error||'')).toLowerCase();
  if(/no content provided/.test(m)) return 'empty';
  if(e instanceof SyntaxError||/unexpected token|json parse|not valid json/.test(m)) return 'busy';   // a reply that is not the cloud's (a gateway page)
  if(st===401||st===403||/jwt|expired|claim|signature|unauthori[sz]ed|not authenticated|row-level security|permission denied/.test(m)) return 'signin';
  if(st===413||/too large|exceeded the maximum|maximum allowed size|payload/.test(m)) return 'size';
  if(st===415||/mime|not supported|content.?type/.test(m)) return 'type';
  if(st>=500||st===429||st===408||/gateway|temporar|overload|rate limit|too many/.test(m)) return 'busy';
  return 'other'; }
/* any save error as plain words (keeps one that already is) */
function saveErr(error,code){ if(error&&error.plain&&!code) return error; const k=code||errKind(error)||'other'; return mkErr(k==='net'&&slowErr(error)?'slow':k,error); }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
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
  /* 3.50.0 (folders + tags): archived collections (the old month / style ones, kept, never deleted) are left out; a database from
     before the migration has no archived_at yet: every collection then */
  const q=s=>c.from('collections').select(s).eq('brand',brand);
  let r=await q('id,name,cover_design,created_at,updated_at,design_collections(design_id)').is('archived_at',null).order('name');
  if(r.error&&missing(r.error)) r=await q('id,name,cover_design,created_at,updated_at,design_collections(design_id)').order('name');
  const {data,error}=r; fail(error,'Collections');
  return data.map(r=>({id:r.id,name:r.name,cover:r.cover_design,created_at:r.created_at||null,count:(r.design_collections||[]).length,designs:(r.design_collections||[]).map(x=>x.design_id)}));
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
/* 3.45.1: a table reply's error carries the HTTP status (PostgREST leaves it on the reply), so a busy server (5xx) reads as "busy", not "other" */
/* 3.45.1 (C13): the cloud refused this sign-in even after it was renewed: forget it on this device, so the next step asks for the team
   password. A sign-in that still looks fine here but that the cloud refuses would otherwise never ask, and never save. */
async function deadSession(c){ memberCache=null; try{ await within(c.auth.signOut({scope:'local'}),5000,'sign-out'); }catch(_){} }
const pgErr=r=>{ const e=r&&r.error; if(e&&e.status==null&&r.status) try{ e.status=r.status; }catch(_){} return e||null; };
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
/* the small finished preview of a design with video (recipe.video={path,dur,w,h}); null = a picture */
const playOf=r=>r&&r.video&&typeof r.video==='object'&&typeof r.video.path==='string'?r.video:null;
async function designs(brand){
  const c=await client();
  const q=s=>c.from('designs').select(s).eq('brand',brand).order('updated_at',{ascending:false}), TAIL=',author,review,review_by,review_at,caption,hashtags,campaign_id,format,design_collections(collection_id)';
  /* 3.50.0: tags (a database from before the folders migration has no tags column: the same list without them) */
  let r=await q(DESIGN_COLS+',words:recipe->>words,video:recipe->video,tags,series_id,shared_at,archived_at'+TAIL);   /* bc-live: boards shared with the team */
  if(r.error&&missing(r.error)) r=await q(DESIGN_COLS+',words:recipe->>words,video:recipe->video,tags,series_id'+TAIL);   /* bsr-series: series_id (no column yet: the list without it) */
  if(r.error&&missing(r.error)) r=await q(DESIGN_COLS+',words:recipe->>words,video:recipe->video,tags'+TAIL);
  if(r.error&&missing(r.error)) r=await q(DESIGN_COLS+',words:recipe->>words,video:recipe->video'+TAIL);
  if(r.error) r=await q(DESIGN_COLS+TAIL);
  if(r.error&&missing(r.error)) r=await q(DESIGN_COLS+',design_collections(collection_id)');
  fail(r.error,'Saved designs');
  return r.data.filter(d=>!d.archived_at).map(d=>({review:null,caption:null,hashtags:null,author:null,campaign_id:null,format:null,series_id:null,...d,video:playOf({video:d.video}),tags:Array.isArray(d.tags)?d.tags:[],words:typeof d.words==='string'?d.words:'',collections:(d.design_collections||[]).map(x=>x.collection_id)}));
}
/* sig (3.45.1): the content as opened, taken before a shipped layout is read into the recipe (the save's conflict check compares it) */
async function getDesign(id){ const c=await client(); const {data,error}=await c.from('designs').select('*,design_collections(collection_id,collections(name,created_at))').eq('id',id).single(); fail(error,'Open design'); data.sig=recipeSig(data.recipe); await siteDoc(data.recipe); data.collectionNames=(data.design_collections||[]).map(x=>x.collections&&x.collections.name).filter(Boolean);
  data.collectionList=(data.design_collections||[]).map(x=>x.collections&&x.collections.name?{name:x.collections.name,created_at:x.collections.created_at||null}:null).filter(Boolean);   /* 3.50.0: an old month collection's year */ data.tags=Array.isArray(data.tags)?data.tags:[]; return data; }
/* 3.50.0: a design's tags (free words: a month, a style, a partner). A database from before the migration: refused in plain words */
async function setDesignTags(id,tags){ const c=await client(); const t=[...new Set((tags||[]).map(x=>String(x||'').replace(/\s+/g,' ').trim()).filter(Boolean))];
  const {error}=await c.from('designs').update({tags:t}).eq('id',id); if(error&&missing(error)) throw Object.assign(new Error('Tags switch on once the owner updates the database.'),{plain:true}); fail(error,'Tags'); return t; }
/* ---------- 3.45.1 save rebuild: every file that goes to the team ----------
   The iPhone bug (SAVE_AUDIT.md): Safari sends an EMPTY body (Content-Length 0) for a Blob that was read back from the phone's own
   storage (IndexedDB: Create's photos, drafts, the outbox) when it goes in an upload form, and the cloud answers "No content provided".
   So no upload sends a Blob as it is any more. prepare() reads the bytes into memory here, checks them (not empty, as long as the Blob
   says, a real JPEG / PNG / WebP / audio file by its first bytes, a type the bucket takes, under its size limit) and putFile() sends a
   FRESH in-memory copy of those bytes. A file that cannot be read is made again from the picture on screen when the caller can (remake). */
const MB=1048576, LIMIT=()=>+CFG.uploadMax||25*MB-65536;   // the bucket takes 25 MB a file
const TYPES=()=>CFG.uploadTypes||['image/jpeg','image/png','image/webp','audio/mp4','audio/mpeg','audio/webm','audio/aac','audio/ogg'];   // the bucket's list
/* the real type of a file, by its first bytes ('' = not one we know) */
function sniff(b){ if(!b||b.length<12) return ''; const at=(i,s)=>[...s].every((ch,k)=>b[i+k]===ch.charCodeAt(0));
  if(b[0]===0xFF&&b[1]===0xD8&&b[2]===0xFF) return 'image/jpeg';
  if(b[0]===0x89&&at(1,'PNG')) return 'image/png';
  if(at(0,'RIFF')&&at(8,'WEBP')) return 'image/webp';
  if(at(4,'ftyp')) return /^(hei|hev|mif|msf|avi)/.test(String.fromCharCode(b[8],b[9],b[10],b[11]))?'image/heic':'audio/mp4';
  if(b[0]===0x1A&&b[1]===0x45&&b[2]===0xDF&&b[3]===0xA3) return 'audio/webm';
  if(at(0,'OggS')) return 'audio/ogg';
  if(at(0,'ID3')) return 'audio/mpeg';
  if(b[0]===0xFF&&(b[1]&0xF6)===0xF0) return 'audio/aac';
  if(b[0]===0xFF&&(b[1]&0xE0)===0xE0) return 'audio/mpeg';
  if(at(0,'GIF8')) return 'image/gif';
  return ''; }
/* a video file by its first bytes ('' = not one). Its own check: sniff() reads every 'ftyp' that is not a photo as a voice note */
const VIDEO_TYPES=['video/mp4','video/quicktime','video/webm'];
function sniffVideo(b){ if(!b||b.length<12) return ''; const t=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
  if(t(4,4)==='ftyp'){ const br=t(8,4); return /^(M4A|M4B|hei|hev|mif|msf|avi)/.test(br)?'':br==='qt  '?'video/quicktime':'video/mp4'; }
  if(/^(moov|mdat|wide|free|skip)$/.test(t(4,4))) return 'video/quicktime';   // an old camera file without a type at the start
  return b[0]===0x1A&&b[1]===0x45&&b[2]===0xDF&&b[3]===0xA3?'video/webm':''; }
const within=(pr,ms,what)=>{ let t=0; return Promise.race([pr,new Promise((_,rej)=>{ t=setTimeout(()=>rej(new Error((what||'read')+' timed out')),ms); })]).finally(()=>clearTimeout(t)); };
/* the bytes of a Blob, three ways (Safari can fail one and not another); null when none gives all of them */
async function readBytes(blob,notes){
  const ways=[['buffer',()=>blob.arrayBuffer()],
    ['reader',()=>new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error||new Error('FileReader failed')); r.readAsArrayBuffer(blob); })],
    ['url',async()=>{ const u=URL.createObjectURL(blob); try{ return await (await fetch(u)).arrayBuffer(); } finally{ URL.revokeObjectURL(u); } }]];
  for(const [n,f] of ways){ try{ const ab=await within(Promise.resolve().then(f),20000,n); if(ab&&ab.byteLength>0&&(!blob.size||ab.byteLength===blob.size)) return ab; notes.push(n+' '+(ab?ab.byteLength:0)+'/'+blob.size); }
    catch(e){ notes.push(n+' '+String(e&&e.name||e).slice(0,40)); } }
  return null; }
const toBlobIn=(c,t,q)=>new Promise(r=>{ let done=0; const tm=setTimeout(()=>{ if(!done++) r(null); },20000); try{ c.toBlob(b=>{ if(!done++){ clearTimeout(tm); r(b); } },t,q); }catch(_){ clearTimeout(tm); r(null); } });
async function decodeImage(blob){ if(typeof createImageBitmap==='function'){ try{ return await createImageBitmap(blob); }catch(_){} }
  const u=URL.createObjectURL(blob); try{ const im=new Image(); im.src=u; await im.decode(); return im; } finally{ setTimeout(()=>URL.revokeObjectURL(u),1000); } }
/* a picture over the bucket's limit, made smaller until it fits (a JPEG first at the same size, then 85% steps; a PNG keeps its see-through ground) */
async function shrink(ab,type,notes){ let src=null; try{ src=await decodeImage(new Blob([ab],{type})); }catch(_){ return null; }
  const png=type==='image/png';
  try{ for(let k=png?.85:1,i=0;i<8;i++,k*=.85){ const w=Math.max(1,Math.round(src.width*k)), h=Math.max(1,Math.round(src.height*k)), c=document.createElement('canvas'); c.width=w; c.height=h;
      const x=c.getContext('2d'); if(!x) return null; x.drawImage(src,0,0,w,h); const b=await toBlobIn(c,png?'image/png':'image/jpeg',.9); c.width=c.height=0; if(!b) continue;
      const nb=await b.arrayBuffer(); if(nb.byteLength<=LIMIT()){ notes.push('made smaller '+Math.round(k*100)+'%'); return {bytes:nb,type:png?'image/png':'image/jpeg',size:nb.byteLength}; } } }
  finally{ try{ if(src&&src.close) src.close(); }catch(_){} }
  return null; }
/* prepare(file,{remake,what}) → {bytes,type,size,how}. file: a Blob/File, an ArrayBuffer, or an earlier {bytes,type} (the outbox).
   what: 'photo' | 'cover' | 'voice' | 'video' (the words when it fails; only 'video' takes a video file). Throws a plain error; nothing has been sent at that point. */
async function prepare(file,o){ o=o||{}; const notes=o.notes||[]; let bad='';
  const look=async(src,how)=>{
    if(!src) return null; let ab=null, said='';
    if(src instanceof ArrayBuffer) ab=src;
    else if(src.bytes instanceof ArrayBuffer){ ab=src.bytes; said=src.type||''; if(src.how) how=src.how; if(src.notes) notes.push(src.notes); }   // read before (the outbox): keeps how it was read
    else if(typeof Blob!=='undefined'&&src instanceof Blob){ said=src.type||''; if(!(src.size>0)){ notes.push(how+' empty'); return null; } ab=await readBytes(src,notes); }
    if(!ab||!ab.byteLength){ notes.push(how+' unreadable'); return null; }
    said=String(said).split(';')[0].trim().toLowerCase(); if(said==='image/jpg') said='image/jpeg'; if(said==='audio/x-m4a') said='audio/mp4';
    if(o.what==='video'){ const vt=sniffVideo(new Uint8Array(ab,0,Math.min(16,ab.byteLength)));
      if(!vt){ notes.push(how+' is not a video'); return null; } if(ab.byteLength>LIMIT()){ notes.push(how+' too big '+ab.byteLength); return null; }
      return {bytes:ab,type:vt,size:ab.byteLength,how}; }
    const seen=sniff(new Uint8Array(ab,0,Math.min(16,ab.byteLength))); let type=seen||said;
    if(/^image\//.test(type)||/^image\//.test(said)){ if(!/^image\/(jpeg|png|webp)$/.test(seen)){ notes.push(how+' is '+(seen||said||'?')); bad=bad||'type'; return null; } type=seen; }
    if(!TYPES().includes(type)){ notes.push(how+' type '+(type||'?')); bad=bad||'type'; return null; }
    if(ab.byteLength>LIMIT()){ if(/^image\//.test(type)){ const s=await shrink(ab,type,notes); if(s) return {...s,how:how+' smaller'}; } notes.push(how+' too big '+ab.byteLength); bad='size'; return null; }
    return {bytes:ab,type,size:ab.byteLength,how};
  };
  let out=await look(file,'file');
  if(!out&&o.remake){ let b=null; try{ b=await within(Promise.resolve().then(o.remake),30000,'remake'); }catch(e){ notes.push('remake '+String(e&&e.message||e).slice(0,40)); } out=await look(b,'remade'); }
  if(out){ if(notes.length) out.notes=notes.join('; '); return out; }
  throw mkErr(bad||(o.what==='cover'?'cover':o.what==='voice'?'voice':o.what==='video'?'video':'picture'),null,{notes:notes.join('; ')});
}
/* send prepared bytes as a fresh in-memory copy (never a Blob read back from the phone's storage). Up to 3 tries on a dropped connection,
   a stall or a busy server (1 s, then 3 s apart); a sign-in that ran out is renewed once; a file the cloud got empty is sent once more as
   raw bytes. o.trace (a list) gets one line per file for the save log. Resolves the path; throws a plain error. */
let rawOnly=false;
async function putFile(path,f,o){ o=o||{}; const c=await client(), t0=Date.now(); let error=null, renewed=false, raw=rawOnly, tries=0;
  for(let a=0;a<3;a++){
    if(o.signal&&o.signal.aborted) break;
    if(a){ if(o.onRetry) try{ o.onRetry(a+1); }catch(_){} await sleep(a===1?1000:3000); }
    if(typeof navigator!=='undefined'&&navigator.onLine===false){ error=error||Object.assign(new Error('offline'),{offline:true}); break; }
    tries++; const body=raw?f.bytes.slice(0):new Blob([f.bytes],{type:f.type});
    try{ ({error}=await c.storage.from(CFG.bucket).upload(path,body,{upsert:true,contentType:f.type,cacheControl:'31536000'})); }catch(e){ error=e; }
    if(!error) break;
    const k=errKind(error);
    if(k==='signin'&&!renewed){ renewed=true; try{ await within(c.auth.refreshSession(),15000,'sign-in'); }catch(_){} a--; continue; }
    if(k==='empty'&&!raw){ raw=true; a--; continue; }
    if(raw&&!rawOnly&&k==='net'){ error={message:'No content provided (raw: '+rawText(error)+')'}; break; }   // the second way failed too: never read as "offline" (it would wait forever)
    if(!(k==='net'||k==='busy')) break;
  }
  if(!error&&raw&&!rawOnly) rawOnly=true;   // this device needs raw bytes: the rest of this visit sends them that way
  if(o.trace) o.trace.push({f:String(path).split('/').pop(),kb:Math.round(f.size/1024),type:f.type,how:f.how||'',tries,raw:raw||undefined,ms:Date.now()-t0,ok:!error,err:error?rawText(error):undefined,notes:f.notes});
  if(error) throw saveErr(error);
  return path; }
/* the old entry point (covers, team assets, ideas, voice notes): any file in, checked and sent */
async function upload(path,src,o){ o=o||{}; const what=o.what||(/\/(thumb|prev)[^/]*$/.test(path)?'cover':/\.(m4a|webm|ogg|mp3|aac)$/.test(path)?'voice':'photo');
  const f=await prepare(src,{remake:o.remake,what}); return putFile(path,f,o); }
const extOf=t=>t==='image/png'?'.png':t==='image/webp'?'.webp':'.jpg';
/* the files of one folder with their size and age */
async function listFull(prefix){ const c=await client(); const {data,error}=await c.storage.from(CFG.bucket).list(prefix,{limit:1000}); if(error) throw saveErr(error);
  return (data||[]).filter(f=>f.id).map(f=>({path:prefix+f.name,size:f.metadata&&f.metadata.size!=null?+f.metadata.size:null,at:Date.parse(f.created_at||f.updated_at||'')||0})); }
/* the files really arrived, at full size (one listing of the folder); one that did not is sent once more. A listing that cannot be
   read for any reason but the connection does not stop the save (the upload itself said yes) */
async function confirmFiles(base,sent,resend){
  for(let round=0;round<2;round++){
    let list; try{ list=await listFull(base); }catch(e){ if(e&&e.offline) throw e; return 'unchecked'; }
    const have=new Map(list.map(f=>[f.path,f.size]));
    const bad=Object.keys(sent).filter(p=>!have.has(p)||(have.get(p)!=null&&have.get(p)!==sent[p].size));
    if(!bad.length) return round?'sent again':'ok';
    if(round) throw mkErr('verify',null,{raw:'missing or short: '+bad.map(p=>p.split('/').pop()).join(', ')});
    for(const p of bad) await resend(p,sent[p]);
  } }
/* a design's content, as a short fingerprint: someone else saved it when this changed (covers, reviews, captions don't change it) */
function recipeSig(r){ const s=JSON.stringify(r==null?null:r); let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); } return (h>>>0).toString(36)+'.'+s.length; }
/* 2.67.0 Settings → Check team saving: a small picture sent exactly the way a save sends a file, then removed. o.blob: the picture to send
   (3.45.1: Check team saving passes one read back from this device's storage, like a photo in a saved design). Resolves {ms,kb,kbps,how}. */
async function checkUpload(brand,o){ o=o||{}; let blob=o.blob||null;
  if(!blob){ const W=96, cv=document.createElement('canvas'); cv.width=cv.height=W; const x=cv.getContext('2d');
    for(let i=0;i<W;i+=8) for(let j=0;j<W;j+=8){ x.fillStyle='hsl('+((i*7+j*3)%360)+',60%,'+(40+(i+j)%40)+'%)'; x.fillRect(i,j,8,8); }
    blob=await toBlobIn(cv,'image/jpeg',.95); }
  const f=await prepare(blob,{what:'cover'}), path=(brand||'check')+'/_check/'+uid()+extOf(f.type), t=performance.now();
  await putFile(path,f,{trace:o.trace}); const ms=Math.round(performance.now()-t);
  let arrived='unchecked'; try{ const l=await listFull((brand||'check')+'/_check/'), hit=l.find(x=>x.path===path); arrived=!hit?'missing':hit.size==null||hit.size===f.size?'ok':'short'; }catch(_){}
  try{ await removeFiles([path]); }catch(_){}
  if(arrived==='missing'||arrived==='short') throw mkErr('verify',null,{raw:'check file '+arrived});
  return {ms,kb:Math.round(f.size/102.4)/10,kbps:Math.max(1,Math.round(f.size/1024/(ms/1000))),how:f.how,arrived}; }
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
/* 3.45.1: null when the versions could not be read: the caller then removes nothing (a version must never lose its pictures) */
async function versionFiles(designId){ try{ return (await versions(designId)).flatMap(v=>[v.thumb_path,(playOf(v.recipe)||{}).path,...(v.photo_paths||[])]).filter(Boolean); }catch(_){ return null; } }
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
  if(error||!(data||[]).length) return [];
  const a=await c.from('designs').select('id').in('id',data.map(x=>x.id)).not('archived_at','is',null); const off=new Set((a.data||[]).map(x=>x.id)); return data.filter(x=>!off.has(x.id)); }   /* bc-live: not one that was put away */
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
/* 3.45.1: every photo and the cover of a save, read and checked once (the outbox keeps these bytes, never Blobs: see prepare).
   photos [{blob,remake}|{bytes,type}|{path}|null] → [{bytes,type,size,how}|{path}|null], thumb the same (o.thumbRemake makes it again). */
async function prepareDesign(o){ const out={...o}; delete out.thumbRemake;
  if(o.photos){ out.photos=[]; for(const p of o.photos){ if(!p){ out.photos.push(null); continue; }
      const src=p.blob||(p.bytes?p:null); if(!src&&!p.remake){ out.photos.push(p.path?{path:p.path}:null); continue; }
      if(o.kind==='template'){ out.photos.push(null); continue; }
      const f=await prepare(src,{remake:p.remake,what:'photo'}); out.photos.push({bytes:f.bytes,type:f.type,size:f.size,how:f.how,notes:f.notes}); } }
  const t=await prepare(o.thumb,{remake:o.thumbRemake,what:'cover'}); out.thumb={bytes:t.bytes,type:t.type,size:t.size,how:t.how,notes:t.notes};
  /* o.play {blob,dur,w,h}: the small finished preview of a design with video. One that can't be read or is too big is left out: the design saves without it */
  if(o.play){ try{ const v=await prepare(o.play.blob||o.play,{what:'video'}); out.play={bytes:v.bytes,type:v.type,size:v.size,how:v.how,notes:v.notes,dur:o.play.dur,w:o.play.w,h:o.play.h}; }
    catch(_){ delete out.play; } }   // the preview it had stays
  return out; }
/* bc-live: writing a self-saving board only when the row is still the one it was compared with (updated_at), in one step on the server */
async function putIf(c,x,at,rev){ const r=await c.from('designs').update(x).eq('id',x.id).eq('updated_at',at).select('id'); if(r.error||(r.data||[]).length) return r;
  const now=await c.from('designs').select('rev:recipe->>rev').eq('id',x.id).maybeSingle(); if(now.error) return now;   // nothing written: my own earlier try got there, or someone else did
  return now.data&&now.data.rev===rev?{error:null,data:[{id:x.id}]}:{error:{code:'conflict',message:'changed'}}; }
/* a self-saving board keeps one version every o.versionGap ms, not one per save (20 are kept: they should cover days, not a minute) */
async function freshVersion(id,ms){ try{ const c=await client(); const {data}=await c.from('design_versions').select('created_at').eq('design_id',id).order('created_at',{ascending:false}).limit(1); return !!(data&&data[0]&&Date.now()-Date.parse(data[0].created_at)<ms); }catch(_){ return false; } }
async function saveDesign1(o){
  const c=await client(); const id=o.id||o.newId||uid(); const base=o.brand+'/'+id+'/';
  let rowSent=false;   // once the row was sent its files stay, even if the answer never came back (the row may be saved and point at them)
  const paths=[], fresh=[], sent={}; let verId=null, colErr=null, at=null;
  /* 2.59.0: o.onProgress({step:'photo'|'cover'|'video'|'check'|'design', i, n, pct, retry}) so the Save sheet can say how far it got */
  const tell=x=>{ if(o.onProgress) try{ o.onProgress(x); }catch(_){} };
  /* 3.45.1 (two people, one design): someone else saved this design after it was opened here (o.baseSig = its content then). Asked
     before anything is sent; "Update anyway" sends o.force. A save kept on this device and sent later always goes (o.force: the last
     save wins, and the one it replaces is kept in Versions). */
  if(o.id&&o.baseSig&&!o.force){ let r=await c.from('designs').select('recipe,author,updated_at').eq('id',id).maybeSingle();
    if(r.error&&missing(r.error)) r=await c.from('designs').select('recipe,updated_at').eq('id',id).maybeSingle();   // a database from before the author column
    if(r.error) throw saveErr(pgErr(r));
    if(r.data&&recipeSig(r.data.recipe)!==o.baseSig) throw mkErr('conflict',null,{who:r.data.author||null,at:r.data.updated_at||null}); }
  /* every file is read and checked before the first one is sent: a picture that cannot be read stops the save here, with nothing half done */
  const p2=await prepareDesign(o), rec={...p2.recipe}; if(!playOf(rec)||!rec.video.path.startsWith(base)) delete rec.video;   // the preview of another design (Save as new) is not this one's
  const send=async(path,f,x)=>{ tell({...x,pct:0}); upProg=v=>tell({...x,pct:v});
    try{ await putFile(path,f,{trace:o.trace,onRetry:n=>tell({...x,pct:0,retry:n})}); sent[path]=f; return path; } finally{ upProg=null; } };
  try{
    if(o.kind!=='template'){
      const list=p2.photos||[], todo=list.filter(p=>p&&p.bytes).length; let k=0;
      for(let i=0;i<list.length;i++){ const p=list[i];
        if(!p){ paths.push(null); continue; }
        if(!p.bytes){ if(p.path&&p.path.startsWith(base)){ paths.push(p.path); continue; } throw mkErr('picture',null,{raw:'no picture for photo '+i}); }
        const np=await send(base+'photo-'+i+'-'+uid().slice(0,8)+extOf(p.type),p,{step:'photo',i:++k,n:todo}); fresh.push(np); paths.push(np);
      }
    }
    const thumb=await send(base+'thumb-'+uid().slice(0,8)+extOf(p2.thumb.type),p2.thumb,{step:'cover'}); fresh.push(thumb);
    /* the play file: a failure here never stops the save (the design is kept, without its preview) */
    if(p2.play){ const v=p2.play, vp=base+'play-'+uid().slice(0,8)+(v.type==='video/webm'?'.webm':'.mp4');
      try{ await send(vp,v,{step:'video'}); delete sent[vp]; fresh.push(vp); await confirmFiles(base,{[vp]:v},(p,f)=>putFile(p,f,{trace:o.trace})); rec.video={path:vp,dur:v.dur||null,w:v.w||null,h:v.h||null}; }catch(_){} }
    /* the files are confirmed in the cloud (all there, at full size) BEFORE the design points at them */
    tell({step:'check'}); const conf=await confirmFiles(base,sent,(p,f)=>putFile(p,f,{trace:o.trace})); if(o.trace) o.trace.push({f:'arrived',ok:true,res:conf});
    tell({step:'design'});
    const row={id,brand:o.brand,tool:o.tool,name:o.name.trim(),kind:o.kind||'design',schema_version:o.recipe.v||1,recipe:{...rec,photoPaths:paths,words:recipeWords(o.recipe)},thumb_path:thumb,photo_paths:paths.filter(Boolean)};
    /* the design as it was is kept as a version first (a read that fails stops the save: an update never loses the one it replaces) */
    if(o.id){ let pr=await c.from('designs').select('id,name,recipe,thumb_path,photo_paths,author,updated_at').eq('id',id).maybeSingle();
      if(pr.error&&missing(pr.error)) pr=await c.from('designs').select('id,name,recipe,thumb_path,photo_paths').eq('id',id).maybeSingle();   // before the author column
      const prev=pr.data; if(pr.error) throw saveErr(pgErr(pr));
      /* bc-live: a board that saves itself (o.recipe.rev) never writes over a save it has not seen, not even one that came in while the files went up */
      if(prev&&o.recipe.rev&&o.baseSig&&!o.force){ if(recipeSig(prev.recipe)!==o.baseSig) throw mkErr('conflict',null,{who:prev.author||null}); at=prev.updated_at; }
      if(prev&&!(o.versionGap&&await freshVersion(id,o.versionGap))) verId=await keepAsVersion(prev,o.author); }
    const extra={}; if(o.author) extra.author=o.author; if(o.format) extra.format=o.format;   // format: a design's shape (2.4.0)
    if(Array.isArray(o.tags)) extra.tags=[...new Set(o.tags.map(x=>String(x||'').replace(/\s+/g,' ').trim()).filter(Boolean))];   // 3.50.0: tags
    if(o.series_id!==undefined) extra.series_id=o.series_id||null;   // bc-work: null takes it out of its series   /* bsr-series: an episode or a series template (kept when the column is missing: dropped below) */
    /* the row: tried up to 3 times when the connection drops or the server is busy (an upsert by id: safe to repeat, never a copy) */
    const put=x=>at?putIf(c,x,at,o.recipe.rev):c.from('designs').upsert(x);
    rowSent=true; let error=null, renewed=false, tagsOff=false;
    for(let a=0;a<3;a++){ if(a){ tell({step:'design',retry:a+1}); await sleep(a===1?1000:3000); }
      let r=await put({...row,...extra});
      if(r.error&&'series_id' in extra&&missing(r.error)){ delete extra.series_id; r=await put({...row,...extra}); }   /* bsr-series: no series_id column yet */
      if(r.error&&extra.tags&&missing(r.error)){ delete extra.tags; tagsOff=true; r=await put({...row,...extra}); }   // 3.50.0: no tags column yet: the rest as before
      if(r.error&&Object.keys(extra).length&&missing(r.error)){ if(extra.tags) tagsOff=true; r=await put(row); }   // a migration is not applied yet: save as before
      error=pgErr(r);
      if(error&&!renewed&&errKind(error)==='signin'){ renewed=true; try{ await within(c.auth.refreshSession(),15000,'sign-in'); }catch(_){} a--; continue; }   // a sign-in that ran out: renewed once
      if(!error||!(netErr(error)||errKind(error)==='busy')||(typeof navigator!=='undefined'&&navigator.onLine===false)) break; }   // a dropped answer or a busy server: try again
    if(error&&error.code==='conflict'){ rowSent=false; throw mkErr('conflict',null,{who:null}); }
    if(error) throw saveErr(error);
    // collections straight after the row (not after the slow tidy below), so they are in before anyone leaves the page
    /* 3.50.0: a database with no tags column yet keeps the tags as collections (o.tagCols), as before the folders: the migration turns them into tags */
    if(o.collections){ try{ await setDesignCollections(o.brand,id,tagsOff&&o.tagCols&&o.tagCols.length?[...new Set([...o.collections,...o.tagCols])]:o.collections); }catch(e){ colErr=e; } }
    if(verId) await pruneVersions(id);
    /* tidy: files in this design's folder that the new version and every kept version don't use, and that are older than 10 minutes
       (3.45.1: a save of the same design running on another phone right now is never tidied away). No list of versions = no tidy. */
    const vf=await versionFiles(id);
    if(vf){ const keep=new Set([...row.photo_paths,thumb,(rec.video||{}).path,...vf]), old=Date.now()-600000;
      try{ await removeFiles((await listFull(base)).filter(f=>!keep.has(f.path)&&f.at&&f.at<old).map(f=>f.path)); }catch(_){} }
  }catch(err){ if(errKind(err)==='signin') await deadSession(c);   // asked for again by the editor (ensureMember); the save waits on the phone
    if(!rowSent){ try{ await removeFiles(fresh); }catch(_){} if(verId){ try{ await c.from('design_versions').delete().eq('id',verId); }catch(_){} } } throw saveErr(err); }   // a failed save leaves nothing behind (unless the row may already be in)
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
  try{ const base=cur.brand+'/'+designId+'/', vf=await versionFiles(designId), old=Date.now()-600000;   // 3.45.1: no list of versions = no tidy; nothing younger than 10 minutes
    if(vf){ const keep=new Set([v.thumb_path,(playOf(v.recipe)||{}).path,(playOf(cur.recipe)||{}).path,...(v.photo_paths||[]),cur.thumb_path,...(cur.photo_paths||[]),...vf].filter(Boolean));
      await removeFiles((await listFull(base)).filter(f=>!keep.has(f.path)&&f.at&&f.at<old).map(f=>f.path)); } }catch(_){}
  return designId;
}
/* replace only the cover picture ("Redraw cover"); the recipe stays */
async function setThumb(designId,blob){
  const c=await client(); const {data:cur,error:e0}=await c.from('designs').select('brand,thumb_path,photo_paths').eq('id',designId).single(); fail(e0,'Cover');
  const np=await upload(cur.brand+'/'+designId+'/thumb-'+uid().slice(0,8)+'.jpg',blob);
  const {error}=await c.from('designs').update({thumb_path:np,updated_at:new Date().toISOString()}).eq('id',designId);
  if(error){ try{ await removeFiles([np]); }catch(_){} throw saveErr(error); }
  const vf=await versionFiles(designId), keep=new Set([np,...(cur.photo_paths||[]),...(vf||[])]);
  try{ if(vf&&cur.thumb_path&&!keep.has(cur.thumb_path)) await removeFiles([cur.thumb_path]); }catch(_){}   // 3.45.1: versions not read = the old cover stays
  return np;
}
async function renameDesign(id,name){ const c=await client(); const {error}=await c.from('designs').update({name:name.trim()}).eq('id',id); fail(error,'Rename'); }
async function touchUsed(id){ const c=await client(); await c.from('designs').update({used_at:new Date().toISOString()}).eq('id',id); }
/* Delete = the design row AND every image stored for it in Supabase (photos + preview). */
async function deleteDesign(id){
  const c=await client(); const {data,error:e0}=await c.from('designs').select('brand,photo_paths,thumb_path').eq('id',id).single(); fail(e0,'Delete');
  const base=data.brand+'/'+id+'/';
  const files=[...new Set([...(await listFolder(base)),...(await listFolder(base+'live/').catch(()=>[])),...(data.photo_paths||[]),data.thumb_path].filter(Boolean))];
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
  const recipe={...d.recipe,photoPaths}, pv=playOf(recipe); if(pv){ const np=await copy(pv.path); if(np) recipe.video={...pv,path:np}; else delete recipe.video; }
  const row={id:nid,brand:d.brand,tool:d.tool,name:newName||(d.name+' (copy)'),kind:d.kind,schema_version:d.schema_version,recipe,thumb_path:thumb,photo_paths:photoPaths.filter(Boolean)};
  let {error}=await c.from('designs').insert(d.tags.length?{...row,tags:d.tags}:row);   // 3.50.0: the copy keeps the tags
  if(error&&d.tags.length&&missing(error)) ({error}=await c.from('designs').insert(row));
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
  if(r.error&&'series_id' in row&&missing(r.error)){ delete row.series_id; r=await c.from('calendar_items').upsert(row).select().single(); }   /* bsr-series: no series_id column yet */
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
/* 3.45.1: o.id (made by the caller before the first try) so a second try fills the same row; every file goes through prepare/putFile */
async function saveTeamAsset(o){
  const c=await client(); const id=o.id||uid(), base=o.brand+'/assets/'+id+'/', fresh=[], sfx=o.v?'-'+o.v:'';
  try{
    const path=await upload(base+'full'+sfx+'.png',o.blob); fresh.push(path);
    let prev=null; if(o.prevBlob){ prev=await upload(base+'prev'+sfx+'.png',o.prevBlob); fresh.push(prev); }
    for(const x of o.extra||[]){ if(x&&x.name&&x.blob) fresh.push(await upload(base+x.name,x.blob)); }
    const row={id,brand:o.brand,name:String(o.name||'').trim(),tags:o.tags||[],folder:o.folder||null,path,prev_path:prev,w:o.w||null,h:o.h||null,cutout:!!o.cutout,author:o.author||null};
    const {data,error}=await c.from('team_assets').upsert(row).select().single(); if(error) throw saveErr(error); return data;
  }catch(err){ if(!(err&&err.later)){ try{ await removeFiles(fresh); }catch(_){} } throw saveErr(err); }   // kept for a later try: its files stay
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
    const {error}=await c.from('team_assets').update(p).eq('id',row.id); if(error) throw saveErr(error); return p;
  }catch(err){ try{ await removeFiles(fresh); }catch(_){} throw saveErr(err); }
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
    let {data,error}=await c.from('ideas').upsert(row).select().single();
    if(error&&'series_id' in row&&missing(error)){ delete row.series_id; ({data,error}=await c.from('ideas').upsert(row).select().single()); }   /* bsr-series: no series_id column yet */
    if(error){ if(missing(error)) throw new Error(IDEA_SWITCH); throw saveErr(error); }
    if(old.length){ try{ await removeFiles(old); }catch(_){} }
    return data;
  }catch(err){ try{ await removeFiles(fresh); }catch(_){} throw err&&err.message===IDEA_SWITCH?err:saveErr(err); }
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
  const c=await client(); const id=o.id||uid(); let path=null;   // o.id: 3.45.1, a second try fills the same reply
  try{
    if(o.audio){ const a=audioBlob(o.audio); path=await upload(o.brand+'/ideas/'+o.idea_id+'/notes/'+id+a.ext,a.blob); }
    const row={id,brand:o.brand,idea_id:o.idea_id,author:o.author||null,body:o.body||'',audio_path:path,audio_secs:path?(o.secs||null):null};
    const {data,error}=await c.from('idea_notes').upsert(row).select().single(); if(error){ if(missing(error)) throw new Error(IDEA_SWITCH); throw saveErr(error); } return data;
  }catch(err){ if(path){ try{ await removeFiles([path]); }catch(_){} } throw err&&err.message===IDEA_SWITCH?err:saveErr(err); }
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

/* ---------- bsr-series (3.57.0): content series (table series; series_id on designs, calendar_items, ideas).
   Every read gives []/null while the migration is not applied; every write says so in plain words. Archive, never delete. ---------- */
const SERIES_SWITCH='Series switch on once the owner updates the database.';
const seriesOff=e=>{ if(missing(e)) throw Object.assign(new Error(SERIES_SWITCH),{plain:true,missing:true}); };
async function seriesList(brand,o){ const c=await client(); let q=c.from('series').select('*').eq('brand',brand);
  if(!(o&&o.all)) q=q.is('archived_at',null);
  return rows(q.order('sort').order('created_at'),'Series'); }
async function getSeries(id){ const c=await client(); const {data,error}=await c.from('series').select('*').eq('id',id).maybeSingle(); if(missing(error)) return null; fail(error,'Series'); return data||null; }
/* 3.74.2: a part of a series that exists (its kit, its caption style) is an update: an upsert has to pass as a new row too, and one without brand and name is refused */
async function saveSeries(o){ const c=await client(); const part=!!o.id&&!(o.brand&&o.name), row={...o,updated_at:new Date().toISOString()}; if(!row.id) row.id=uid(); if(part) delete row.id;
  ['sections','asset_refs'].forEach(k=>{ if(k in row) row[k]=[...new Set((row[k]||[]).map(String).filter(Boolean))]; });
  const {data,error}=await (part?c.from('series').update(row).eq('id',o.id):c.from('series').upsert(row)).select().single(); seriesOff(error); fail(error,'Save series'); return data; }
async function archiveSeries(id,on){ const c=await client(); const {data,error}=await c.from('series').update({archived_at:on===false?null:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id).select().single(); seriesOff(error); fail(error,'Archive'); return data; }
/* one asset more in a series' kit (a brand asset id or 'team:<id>'); read first so two phones adding at once both keep theirs */
async function seriesAddAsset(id,ref){ const s=await getSeries(id); if(!s) throw Object.assign(new Error(SERIES_SWITCH),{plain:true}); const l=[...new Set([...(s.asset_refs||[]),String(ref)])];
  return saveSeries({id,asset_refs:l}); }
/* link a design, a calendar item or an idea to a series (null takes it out) */
const SERIES_TABLES={design:'designs',calendar:'calendar_items',idea:'ideas'};
async function setSeries(what,id,seriesId){ const t=SERIES_TABLES[what]; if(!t) throw new Error('Series: unknown '+what); const c=await client();
  const patch={series_id:seriesId||null}; if(t!=='designs') patch.updated_at=new Date().toISOString();
  const {error}=await c.from(t).update(patch).eq('id',id); seriesOff(error); fail(error,'Series'); }
/* everything of one series: designs (episodes + templates, newest first), calendar items (by day) and ideas */
async function seriesItems(brand,sid){ const c=await client();
  const dq=x=>c.from('designs').select(DESIGN_COLS+',caption,hashtags,format,video:recipe->video,tags,series_id'+x).eq('brand',brand).eq('series_id',sid).order('created_at',{ascending:false});
  let dr=await dq(',archived_at'); if(dr.error&&missing(dr.error)) dr=await dq(''); if(dr.data) dr.data=dr.data.filter(d=>!d.archived_at);   /* bc-live: not a board that was put away */
  if(dr.error&&missing(dr.error)) dr={data:[],error:null}; fail(dr.error,'Series');
  const cal=await rows(c.from('calendar_items').select('*').eq('brand',brand).eq('series_id',sid).order('day'),'Series');
  let ir=await c.from('ideas').select('*').eq('brand',brand).eq('series_id',sid).is('deleted_at',null).order('created_at',{ascending:false});
  if(ir.error&&missing(ir.error)) ir=await c.from('ideas').select('*').eq('brand',brand).eq('series_id',sid);
  return {designs:dr.data||[],calendar:cal,ideas:missing(ir.error)?[]:(fail(ir.error,'Series'),ir.data||[])}; }
/* a photo as a series' cover (bucket <brand>/series/<id>/cover-*.jpg); returns its path */
async function seriesCover(brand,sid,blob){ return upload(brand+'/series/'+sid+'/cover-'+uid().slice(0,8)+(blob&&blob.type==='image/png'?'.png':'.jpg'),blob,{what:'cover'}); }
/* a series template from an episode: a copy of the design as a team template of the series (the episode stays as it is) */
async function seriesTemplateFrom(designId,sid,name){ const nid=await duplicateDesign(designId,name); const c=await client();
  const {error}=await c.from('designs').update({kind:'template',series_id:sid}).eq('id',nid); if(error){ seriesOff(error); fail(error,'Series template'); } return nid; }
/* ---------- /bsr-series ---------- */
/* bc-work: what is unfinished on the team's devices (table work_in_progress, written by assets/wip.js). Before the migration: the list is
   null and every write answers false. Archived when finished, never deleted; rows of a device not seen for 30 days are left out. */
async function wipList(brand){ const c=await client(); const {data,error}=await c.from('work_in_progress').select('id,device,device_name,author,tool,name,thumb,link_design,edited_at').eq('brand',brand).is('archived_at',null).gte('seen_at',new Date(Date.now()-30*864e5).toISOString()).order('edited_at',{ascending:false}).limit(200);
  if(missing(error)) return null; fail(error,'Unfinished work'); if(!(data||[]).some(x=>x.link_design)) return data||[];
  const a=await c.from('designs').select('id').eq('brand',brand).not('archived_at','is',null), off=new Set((a.data||[]).map(x=>x.id)); return data.filter(x=>!off.has(x.link_design)); }   /* bc-live: not work on a board that was put away (no column yet: nothing is) */
const wipOk=e=>{ if(missing(e)) return false; fail(e,'Unfinished work'); return true; };
async function wipPut(l){ const c=await client(); return wipOk((await c.from('work_in_progress').upsert(l)).error); }
async function wipDone(ids){ const c=await client(); return wipOk((await c.from('work_in_progress').update({archived_at:new Date().toISOString()}).in('id',ids)).error); }
async function wipSeen(dev){ const c=await client(); return wipOk((await c.from('work_in_progress').update({seen_at:new Date().toISOString()}).eq('device',dev).is('archived_at',null)).error); }
/* ---------- videos (table videos, 20261225120000_videos.sql). The contract: studio-notes/video-engine.md ----------
   A video goes up once, as it is: cut in 20 MB pieces read one at a time (a long clip is never whole in memory), then the small copy and
   the poster, then the row, last, so a row always means "all of it is there". A second try skips the pieces that already arrived.
   Nothing here deletes a video (only half-sent pieces no video uses). Before the migration: lists are empty, reads are null and videoSave says so in plain words (code 'novideo'). */
const PART=20*MB, VID=/^v[a-z0-9]{12,}$/, vidRows=new Map();   // rows seen on this page: a design asks for the same video many times
const vidDir=(brand,id)=>brand+'/videos/'+id+'/', two=n=>String(n).padStart(2,'0');
const partPath=(r,i)=>vidDir(r.brand,r.id)+'orig-'+r.part_key+'-'+two(i)+'.part';
const vidKeep=r=>{ if(r) vidRows.set(r.id,r); return r||null; };
const gone=signal=>{ if(signal&&signal.aborted){ const e=new Error('Stopped'); e.name='AbortError'; throw e; } };
/* one answer about the videos table: an error in plain words, a missing table as code 'novideo' */
function vidFail(r,quiet){ const e=pgErr(r); if(!e) return false; if(missing(e)){ if(quiet) return true; throw mkErr('novideo',e); } throw saveErr(e); }
/* the original's bytes, told apart: size + first and last 64 KB. A copy that was made smaller comes out different on every device, so its
   pieces carry this key and two half-sent copies can never be joined into one broken file */
async function vidKey(blob){ let h=0x811c9dc5; for(const s of [blob.slice(0,65536),blob.slice(Math.max(0,blob.size-65536))]){ const ab=await readBytes(s,[]); if(!ab) throw mkErr('video'); for(const x of new Uint8Array(ab)){ h^=x; h=Math.imul(h,0x01000193); } }
  return blob.size.toString(36)+(h>>>0).toString(36).padStart(7,'0'); }
async function videoGet(id){ if(!VID.test(id||'')) return null; const hit=vidRows.get(id); if(hit) return hit; const c=await client(); const r=await c.from('videos').select('*').eq('id',id).maybeSingle(); return vidFail(r,true)?null:vidKeep(r.data); }
/* the brand's videos, newest first. {library:true}: only the ones kept as team assets; {archived:true}: the ones put away instead */
async function videoList(brand,o){ o=o||{}; const c=await client(); let q=c.from('videos').select('*').eq('brand',brand); if(o.library) q=q.eq('library',true);
  q=o.archived?q.not('archived_at','is',null):q.is('archived_at',null); const r=await q.order('created_at',{ascending:false}); return vidFail(r,true)?[]:(r.data||[]).map(vidKeep); }
async function vidPatch(id,p){ const c=await client(); const r=await c.from('videos').update({...p,updated_at:new Date().toISOString()}).eq('id',id).select('*').maybeSingle(); vidFail(r); if(!r.data) throw mkErr('other',null,{raw:'no video row '+id}); return vidKeep(r.data); }
const vidTags=t=>[...new Set((t||[]).map(x=>String(x||'').replace(/\s+/g,' ').trim()).filter(Boolean))];
/* in or out of the team's assets; name, tags and author only when given */
async function videoLibrary(id,on,x){ x=x||{}; const p={library:on!==false}; if(on!==false) p.archived_at=null; if(x.name!=null) p.name=String(x.name).trim(); if(x.tags) p.tags=vidTags(x.tags); if(x.author) p.author=x.author; return vidPatch(id,p); }
const videoArchive=id=>vidPatch(id,{archived_at:new Date().toISOString()});
const videoRestore=id=>vidPatch(id,{archived_at:null});
/* how much of the team storage is used. bytes null = not known (no connection, or the function is not there yet) */
async function storageUse(){ const limit=+CFG.storageLimit||1024*MB, none={bytes:null,videoBytes:null,videos:null,limit};
  try{ const c=await client(); const {data,error}=await c.rpc('studio_storage_use'); if(error||!data||typeof data!=='object'||data.bytes==null) return none;
    return {bytes:+data.bytes||0,videoBytes:+data.video_bytes||0,videos:+data.videos||0,limit}; }catch(_){ return none; } }
const vidBusy=new Map();   // one upload per video at a time on this page
/* resolves the row. meta {name,w,h,dur,fps,audio,reduced}; blob = what the team keeps (the original); proxy, poster: Blobs or null;
   library true (or {name,tags,author}): also a team asset. onProgress({pct,sent,total}); signal stops it (what arrived is kept for the next try) */
function videoSave(o){ const k=o&&o.id, was=vidBusy.get(k)||Promise.resolve(); const run=was.catch(()=>{}).then(()=>videoSave1(o)); vidBusy.set(k,run); const end=()=>{ if(vidBusy.get(k)===run) vidBusy.delete(k); }; run.then(end,end); return run; }
async function videoSave1(o){ const {id,brand,blob,signal}=o, m=o.meta||{}, lib=o.library?(typeof o.library==='object'?o.library:{}):null;
  if(!VID.test(id||'')||!brand) throw mkErr('video',null,{raw:'bad video id'});
  gone(signal); const c=await client(); vidRows.delete(id); let have; try{ have=await videoGet0(c,id); }catch(e){ throw saveErr(e); }
  const inLib=async row=>lib&&(!row.library||row.archived_at)?videoLibrary(id,true,{name:lib.name,tags:lib.tags,author:lib.author||o.author}):row;
  if(have) return inLib(have);
  if(!blob||!(blob.size>0)) throw mkErr('video',null,{raw:'no file'});
  const n=Math.ceil(blob.size/PART), dir=vidDir(brand,id), row={id,brand,part_key:await vidKey(blob)}, notes=[];
  const type=sniffVideo(new Uint8Array(await readBytes(blob.slice(0,16),notes)||new ArrayBuffer(0)))||String(blob.type||'').split(';')[0]||'video/mp4';
  const sizeOf=i=>Math.min(PART,blob.size-i*PART), there=new Map((await listFull(dir)).map(f=>[f.path,f.size])), todo=[];
  for(let i=0;i<n;i++) if(there.get(partPath(row,i))!==sizeOf(i)) todo.push(i);
  const left=todo.reduce((s,i)=>s+sizeOf(i),0)+((o.proxy&&o.proxy.size)||0)+((o.poster&&o.poster.size)||0), use=await storageUse();
  if(use.bytes!=null&&use.bytes+left>use.limit*.97) throw mkErr('full',null,{use});
  let done=blob.size-todo.reduce((s,i)=>s+sizeOf(i),0); const tell=x=>{ if(o.onProgress) try{ o.onProgress({pct:Math.min(1,(done+x)/blob.size),sent:Math.round(done+x),total:blob.size}); }catch(_){} };
  const put=async(path,f,prog)=>{ gone(signal); pathProg.set(path,{prog,signal}); try{ return await putFile(path,f,{trace:o.trace,signal}); }catch(e){ gone(signal); throw e; } finally{ pathProg.delete(path); } };
  const sendPart=async(i,prog)=>{ gone(signal); const ab=await readBytes(blob.slice(i*PART,i*PART+sizeOf(i)),notes); if(!ab||ab.byteLength!==sizeOf(i)) throw mkErr('video',null,{raw:notes.join('; ')});
    await put(partPath(row,i),{bytes:ab,type:'application/octet-stream',size:ab.byteLength,how:'part'},prog); };
  /* pieces of a half-sent other copy stay where they are: nothing in the videos folder is ever removed (owner's rule) */
  try{ tell(0);
    for(const i of todo){ await sendPart(i,v=>tell(v*sizeOf(i))); done+=sizeOf(i); tell(0); }
    /* the small copy and the poster: nice to have. One that can't be read is left out (the original plays instead); no connection stops here */
    const extra=async(b,name,what)=>{ if(!b) return null; let f; try{ f=await prepare(b,{what}); }catch(_){ return null; } const p=dir+name+(f.type==='video/webm'?'.webm':what==='video'?'.mp4':extOf(f.type));
      try{ await put(p,f); return p; }catch(e){ if(e.later||e.name==='AbortError') throw e; return null; } };
    const proxy=await extra(o.proxy,'proxy','video'), poster=await extra(o.poster,'poster','cover');
    const all={}; for(let i=0;i<n;i++) all[partPath(row,i)]={size:sizeOf(i),i};
    await confirmFiles(dir,all,(p,f)=>sendPart(f.i)); gone(signal);
    Object.assign(row,{name:(lib&&lib.name)||m.name||null,w:m.w||null,h:m.h||null,dur:m.dur||null,fps:m.fps||null,audio:!!m.audio,bytes:blob.size,parts:n,part_type:type,proxy_path:proxy,poster_path:poster,
      reduced:!!(m.reduced||o.reduced),library:!!lib,tags:vidTags(lib&&lib.tags),author:(lib&&lib.author)||o.author||null});
    for(let a=0;;a++){ const r=await c.from('videos').insert(row).select('*').maybeSingle();
      if(!r.error){ return vidKeep(r.data||row); }
      if(r.error.code==='23505'){ const x=await videoGet0(c,id); if(x) return inLib(x); }   // another phone got there first (or my own answer was lost): that one is the video
      const e=pgErr(r); if(missing(e)) throw mkErr('novideo',e); if(a>1||!(netErr(e)||errKind(e)==='busy')) throw saveErr(e); await sleep(a?3000:1000); }
  }catch(e){ if(e&&e.name==='AbortError'&&signal&&signal.aborted) throw e; const x=saveErr(e); if(x.code==='verify'||x.code==='empty') x.message=x.message.replace('picture','video'); throw x; } }
async function videoGet0(c,id){ const r=await c.from('videos').select('*').eq('id',id).maybeSingle(); vidFail(r); return vidKeep(r.data); }
async function videoProxyUrl(id){ const r=await videoGet(id); return r&&r.proxy_path?fileUrl(r.proxy_path):null; }
/* one file, read as it comes in: stops when nothing arrives for a while (not after a fixed time: a big piece on slow data takes long) */
async function pull(path,want,o){ let err=null;
  for(let a=0;a<3;a++){ gone(o.signal); if(a){ o.prog(0); await sleep(a===1?1000:3000); }
    const url=await fileUrl(path); if(!url){ err=new TypeError('Load failed'); continue; }
    const ac=new AbortController(), stop=()=>ac.abort(); let last=Date.now(); const iv=setInterval(()=>{ if(Date.now()-last>STALL()+5000) ac.abort(); },1000); if(o.signal) o.signal.addEventListener('abort',stop);
    try{ const res=await fetch(url,{signal:ac.signal}); if(!res.ok){ urlCache.delete(path); err=Object.assign(new Error('Video: '+res.status),{status:res.status}); if(res.status<500&&a) break; continue; }
      const chunks=[]; let got=0;
      if(res.body&&res.body.getReader){ const rd=res.body.getReader(); for(;;){ const {done,value}=await rd.read(); if(done) break; last=Date.now(); chunks.push(value); got+=value.length; o.prog(got); } }
      else { const ab=await res.arrayBuffer(); chunks.push(ab); got=ab.byteLength; o.prog(got); }
      if(want==null||got===want) return new Blob(chunks); err=Object.assign(new Error('Video: short '+got+'/'+want),{name:'TypeError'}); }
    catch(e){ gone(o.signal); err=e; }
    finally{ clearInterval(iv); if(o.signal) o.signal.removeEventListener('abort',stop); } }
  throw saveErr(err); }
async function videoProxy(id){ const r=await videoGet(id); if(!r||!r.proxy_path) return null; const b=await pull(r.proxy_path,null,{prog(){}}); return new Blob([b],{type:/\.webm$/.test(r.proxy_path)?'video/webm':'video/mp4'}); }
/* the original, its pieces joined again. null = the team does not have it */
async function videoOriginal(id,o){ o=o||{}; const r=await videoGet(id); if(!r) return null; const out=[]; let done=0;
  const tell=x=>{ if(o.onProgress) try{ o.onProgress({pct:Math.min(1,(done+x)/r.bytes),got:done+x,total:r.bytes}); }catch(_){} };
  for(let i=0;i<r.parts;i++){ const want=Math.min(PART,r.bytes-i*PART); out.push(await pull(partPath(r,i),want,{signal:o.signal,prog:tell})); done+=want; tell(0); }   // PART never changes: the pieces already stored are cut by it
  return new Blob(out,{type:r.part_type||'video/mp4'}); }
/* ---------- /videos ---------- */
window.StudioCloud={_lockSkips:()=>lockSkips,_rawOnly:()=>rawOnly,checkUpload,prepareFile:prepare,prepareDesign,putFile,plainError:saveErr,errWords:words,recipeSig,sniff,client,designsNamed,session,sessionState,signedInHere,netErr,user,isMember,checkMember,sendCode,verifyCode,signInTeam,signOut,onAuth,get teamEmail(){ return CFG.teamEmail; },members,addMember,removeMember,
  collections,ensureCollections,renameCollection,deleteCollection,setDesignCollections,setDesignTags,
  designs,getDesign,saveDesign,renameDesign,touchUsed,deleteDesign,duplicateDesign,fileUrl,fileUrls,download,
  designWords,versions,restoreVersion,setThumb,setReview,setCaption,calendar,saveCalendarItem,deleteCalendarItem,comments,addComment,resolveComment,phrases,suggestPhrase,setPhraseStatus,campaigns,saveCampaign,deleteCampaign,setCampaign,teamAssetsReady,teamAssets,saveTeamAsset,updateTeamAsset,updateTeamAssetPicture,removeTeamAsset,restoreTeamAsset,ideas,saveIdea,updateIdea,linkIdea,linkPost,deleteIdea,ideaNotes,addIdeaNote,archiveIdeaNote,restoreIdeaNote,archivedIdeas,archiveIdea,restoreIdea,markIdeaSeen,archiveIdeaVoice,kpiMonths,saveKpiMonth,setFormat,
  seriesList,getSeries,saveSeries,archiveSeries,seriesAddAsset,setSeries,seriesItems,seriesCover,seriesTemplateFrom/* bsr-series */,wipList,wipPut,wipDone,wipSeen/* bc-work */,
  videoSave,videoGet,videoList,videoLibrary,videoArchive,videoRestore,videoProxyUrl,videoProxy,videoOriginal,storageUse/* videos */};
/* bc-live: boards shared with the team (designs.shared_at / archived_at) and what live editing needs (lab/board-share.js, lab/board-live.js) */
const SHARE_SWITCH='Sharing switches on once the owner updates the database.';
const shareOff=e=>{ if(missing(e)) throw Object.assign(new Error(SHARE_SWITCH),{plain:true,missing:true}); };
async function shareReady(){ const c=await client(); const {error}=await c.from('designs').select('shared_at,archived_at').limit(1); shareOff(error); if(error) throw saveErr(error); return true; }
/* on: in the team's list. off: put away (never deleted), out of every list */
async function shareDesign(id,on,by){ const c=await client(), t=new Date().toISOString(); const {error}=await c.from('designs').update(on?{shared_at:t,archived_at:null,archived_by:null}:{shared_at:null,archived_at:t,archived_by:by||null}).eq('id',id); shareOff(error); if(error) throw saveErr(error); return true; }
/* a cheap look: did anything change since? */
async function designStamp(id){ const c=await client(); const {data,error}=await c.from('designs').select('updated_at,author,shared_at,archived_at,archived_by,rev:recipe->>rev').eq('id',id).maybeSingle(); shareOff(error); if(error) throw saveErr(error); return data; }
/* the Yjs updates of one board, oldest first, after row id `from` */
async function boardRows(design,from){ const c=await client(), out=[]; let last=from||0;
  for(;;){ const {data,error}=await c.from('board_updates').select('id,client,data').eq('design_id',design).gt('id',last).order('id').limit(500); if(error) throw missing(error)?Object.assign(new Error(SHARE_SWITCH),{missing:true}):saveErr(error); out.push(...data); if(data.length<500) return out; last=data[data.length-1].id; } }
async function boardAdd(design,o){ const c=await client(); const {data,error}=await c.from('board_updates').insert({design_id:design,client:o.client,author:o.author||null,data:o.data}).select('id').single(); if(error) throw saveErr(error); return data.id; }
async function boardSnap(design,known){ const c=await client(); if(known!=null){ const r=await c.from('board_snapshots').select('rev').eq('design_id',design).maybeSingle(); if(r.error) throw saveErr(r.error); if(r.data&&r.data.rev===known) return {rev:known,data:null}; }
  const {data,error}=await c.from('board_snapshots').select('rev,data').eq('design_id',design).maybeSingle(); if(error) throw saveErr(error); return data; }
/* put a snapshot in place of revision `was` (0 = there is none yet). false = someone else was first: nothing written */
async function boardSnapPut(design,was,data,by,base){ const c=await client();
  if(!was){ const {error}=await c.from('board_snapshots').insert({design_id:design,rev:1,data,author:by||null,base:base?base.doc:null,base_rev:base?base.rev:null}); if(error&&error.code==='23505') return false; if(error) throw saveErr(error); return true; }
  const r=await c.from('board_snapshots').update({rev:was+1,data,author:by||null,updated_at:new Date().toISOString()}).eq('design_id',design).eq('rev',was).select('rev'); if(r.error) throw saveErr(r.error); return !!(r.data||[]).length; }
/* the board as saved in designs the last time live editing and the saved design matched: what someone without live changed is worked out against it */
async function boardBase(design){ const c=await client(); const {data,error}=await c.from('board_snapshots').select('base,base_rev').eq('design_id',design).maybeSingle(); if(error) throw saveErr(error); return data; }
async function boardBasePut(design,rev,doc){ const c=await client(); const {error}=await c.from('board_snapshots').update({base:doc,base_rev:rev}).eq('design_id',design); if(error) throw saveErr(error); }
/* rows that a stored snapshot contains, by id (never "everything up to") */
async function boardRowsDone(ids){ const c=await client(); for(let i=0;i<ids.length;i+=100){ const {error}=await c.from('board_updates').delete().in('id',ids.slice(i,i+100)); if(error) throw saveErr(error); } }
/* a private Realtime channel (only team members get in: policies on realtime.messages) */
async function liveChannel(topic,key){ const c=await client(), s=await session(); if(s) c.realtime.setAuth(s.access_token); const ch=c.channel(topic,{config:{private:true,broadcast:{self:false,ack:false},presence:{key}}}); return {ch,close:()=>c.removeChannel(ch)}; }
Object.assign(window.StudioCloud,{shareReady,shareDesign,designStamp,boardRows,boardAdd,boardSnap,boardSnapPut,boardBase,boardBasePut,boardRowsDone,liveChannel,missing});
/* /bc-live */
/* ---------- brand guide (4.0): the team's own version of each section of the brand guidelines (tables brand_guide, brand_guide_versions).
   Before the migration: the list is [] with .off=true (Studio shows the starting guide, read only) and a save says so in plain words.
   The database keeps every earlier version by itself (a trigger); nothing is ever deleted. data null = back to the starting content. ---------- */
const GUIDE_SWITCH='Editing the brand kit switches on once the owner updates the database.';
const guideOff=e=>{ if(missing(e)) throw Object.assign(new Error(GUIDE_SWITCH),{plain:true,missing:true}); };
async function guideSections(brand){ const c=await client(); const {data,error}=await c.from('brand_guide').select('*').eq('brand',brand);
  if(error&&missing(error)) return Object.assign([],{off:true}); fail(error,'Brand kit'); return data||[]; }
/* o = {brand, section, data, by, was}: was = the updated_at of the version this edit started from (null = there was none). Someone saved in
   between → nothing is written: an error with code 'conflict' and the newer row. Save again with was = that row's updated_at to go on. */
async function guideSave(o){ const c=await client(), one=async()=>{ const r=await c.from('brand_guide').select('*').eq('brand',o.brand).eq('section',o.section).maybeSingle(); guideOff(r.error); if(r.error) throw saveErr(r.error); return r.data||null; };
  const clash=async()=>{ const row=await one(); throw Object.assign(new Error('Someone else changed this part after you opened it.'),{plain:true,code:'conflict',row}); };
  const v={data:o.data||null,updated_by:o.by||null};
  if(!o.was){ const {data,error}=await c.from('brand_guide').insert({brand:o.brand,section:o.section,...v}).select().single(); guideOff(error); if(error&&error.code==='23505') return clash(); if(error) throw saveErr(error); return data; }
  const {data,error}=await c.from('brand_guide').update(v).eq('brand',o.brand).eq('section',o.section).eq('updated_at',o.was).select(); guideOff(error); if(error) throw saveErr(error);
  return data&&data[0]||clash(); }
/* earlier versions of one section, newest first: [{id,data,updated_by,updated_at,replaced_at}] */
async function guideVersions(brand,section){ const c=await client(); return rows(c.from('brand_guide_versions').select('*').eq('brand',brand).eq('section',section).order('id',{ascending:false}).limit(60),'Brand kit'); }
Object.assign(window.StudioCloud,{guideSections,guideSave,guideVersions});
/* ---------- /brand guide ---------- */
})();
