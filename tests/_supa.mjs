/* A fake Supabase server for tests that run the REAL assets/cloud.js (not tests/fakecloud.js): auth, PostgREST tables and storage,
   in memory, through Playwright routes. Used by the save-round suites (2.59.0+) to reproduce what phones do to a team save:
   uploads that stall, a sign-in lock held by a frozen tab, slow replies, a dropped connection.
   supa(ctx,{stall, fail, slow}) → api: api.db (tables), api.files (path → bytes), api.log (requests), api.mode (change knobs live).
   Knobs: mode.stallUploads = number of uploads that never answer (then normal), mode.failUploads = number that fail at the network,
   mode.slowMs = delay before every reply, mode.offline = every request fails, mode.loseRowReply = design rows stored but their answer cut off. seedAuth(page) puts a signed-in team session in localStorage.
   3.45.1 (save rebuild): storage answers like the real bucket: a multipart upload is parsed, an empty body or file part is refused with
   400 "No content provided" (what the partner's iPhone got), the bucket's types (415) and 25 MB limit (413) are checked, and a listing
   gives each file's size and time (the save checks that every file arrived before it writes the design). api.meta[path] = {size,type,at,bytes};
   api.uploads = every upload as received ({path,ct,len,size,type,status}). More knobs: mode.expired = n requests answered 401 "JWT expired"
   (uploads and design rows), mode.failRows = n design-row writes refused (500), mode.dropFiles = n uploads answered OK but not stored,
   mode.failPath = a pattern: uploads to a path that matches are refused, mode.noVideo = the database before the videos migration, mode.usedBytes = what studio_storage_use says, mode.noGuide = the database before the brand guide migration,
   mode.cut = n uploads stored short (half the bytes), mode.refreshDown = the sign-in can't be renewed (a new sign-in with the password works), mode.jwtDead = the cloud refuses this sign-in everywhere (and its renewal) until someone signs in with the password. IOS_EMPTY_UPLOADS (an init script) copies Safari's bug in Chromium. */
export const SUPA=/https:\/\/[a-z0-9]+\.supabase\.co\//;
export function seedSession(){
  const now=Math.floor(Date.now()/1000);
  return JSON.stringify({access_token:'test-token',token_type:'bearer',expires_in:3600*24*30,expires_at:now+3600*24*30,refresh_token:'test-refresh',
    user:{id:'00000000-0000-0000-0000-000000000001',aud:'authenticated',role:'authenticated',email:'team@1stchoice.cloud',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}});
}
const uid=()=>Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,10);
/* the bucket as it is set up in Supabase (studio: private, 25 MB, these types) */
const BUCKET_TYPES=['image/png','image/jpeg','image/webp','audio/mp4','audio/mpeg','audio/webm','audio/aac','audio/ogg','video/mp4','video/quicktime','video/webm','application/octet-stream'], BUCKET_MAX=25*1024*1024;
/* a multipart/form-data body as parts: [{name, filename, type, body}] */
function multipart(buf,ct){ const mm=/boundary=(?:"([^"]+)"|([^;]+))/i.exec(ct||''); if(!mm) return null; const bd=Buffer.from('--'+(mm[1]||mm[2]).trim()), parts=[];
  let i=buf.indexOf(bd);
  while(i>=0){ let s0=i+bd.length; if(buf[s0]===45&&buf[s0+1]===45) break; if(buf[s0]===13&&buf[s0+1]===10) s0+=2;
    const he=buf.indexOf('\r\n\r\n',s0); if(he<0) break; const head=buf.subarray(s0,he).toString('latin1'), next=buf.indexOf(bd,he+4); if(next<0) break;
    let end=next; if(buf[end-2]===13&&buf[end-1]===10) end-=2;
    parts.push({name:(/name="([^"]*)"/i.exec(head)||[])[1],filename:(/filename="([^"]*)"/i.exec(head)||[])[1],type:((/content-type:\s*([^\r\n]+)/i.exec(head)||[])[1]||'').trim(),body:buf.subarray(he+4,end)});
    i=next; }
  return parts; }
/* Safari on iPhone (the 3.45.1 root cause, SAVE_AUDIT.md): a Blob that came out of IndexedDB is backed by a file, and Safari sends it in
   an upload as an EMPTY body, so Supabase answers 400 "No content provided". This copies it in Chromium: every Blob read from IndexedDB,
   and every Blob or File made or sliced from one, is marked, and an XHR or fetch whose body is (or whose FormData holds) a marked Blob is
   sent with no body. {unreadable:true} also makes a marked Blob's bytes unreadable (Safari's "WebKitBlobResource error 1", when the file
   behind it is gone), while a picture already on screen stays; {all:true} empties every multipart upload, marked or not (to test the
   raw-bytes way). Use: ctx.addInitScript(IOS_EMPTY_UPLOADS,{unreadable,all}). window.__iosEmptied
   counts the uploads it emptied. */
export const IOS_EMPTY_UPLOADS=(o)=>{ o=o||{};
  const marked=new WeakSet(), fdMarked=new WeakSet(), urls=new Set(); window.__iosEmptied=0; window.__iosIsMarked=b=>marked.has(b);
  const B=window.Blob, F=window.File;
  const mark=(v,d)=>{ if(!v||d>5||typeof v!=='object') return; if(v instanceof B){ marked.add(v); return; } if(v instanceof ArrayBuffer||ArrayBuffer.isView(v)) return;
    if(Array.isArray(v)){ v.forEach(x=>mark(x,d+1)); return; } for(const k of Object.keys(v)) mark(v[k],d+1); };
  for(const [proto,prop] of [[IDBRequest.prototype,'result'],[IDBCursorWithValue.prototype,'value']]){ const ds=Object.getOwnPropertyDescriptor(proto,prop);
    Object.defineProperty(proto,prop,{configurable:true,enumerable:ds.enumerable,get(){ const v=ds.get.call(this); try{ mark(v,0); }catch(_){} return v; }}); }
  const from=parts=>{ try{ return !!parts&&Array.from(parts).some(x=>x instanceof B&&marked.has(x)); }catch(_){ return false; } };
  window.Blob=new Proxy(B,{construct(t,a,nt){ const r=Reflect.construct(t,a,nt); if(from(a[0])) marked.add(r); return r; }});
  window.File=new Proxy(F,{construct(t,a,nt){ const r=Reflect.construct(t,a,nt); if(from(a[0])) marked.add(r); return r; }});
  const sl=B.prototype.slice; B.prototype.slice=function(...a){ const r=sl.apply(this,a); if(marked.has(this)) marked.add(r); return r; };
  for(const k of ['append','set']){ const f0=FormData.prototype[k]; FormData.prototype[k]=function(n,v,...r){ if(v instanceof B&&marked.has(v)) fdMarked.add(this); return f0.call(this,n,v,...r); }; }
  const bad=b=>!!b&&((b instanceof B&&marked.has(b))||(b instanceof FormData&&(fdMarked.has(b)||o.all)));   // o.all: every multipart upload goes empty
  const send=XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send=function(b){ if(bad(b)){ window.__iosEmptied++; return send.call(this,null); } return send.call(this,b); };
  const ft=window.fetch;
  window.fetch=function(input,init){ if(init&&bad(init.body)){ window.__iosEmptied++; init={...init,body:null}; }
    if(o.unreadable&&typeof input==='string'&&urls.has(input)) return Promise.reject(new TypeError('Load failed'));
    return ft.call(this,input,init); };
  const cu=URL.createObjectURL; URL.createObjectURL=function(b){ const u=cu.call(URL,b); if(b instanceof B&&marked.has(b)) urls.add(u); return u; };
  if(o.unreadable){ const no=()=>new DOMException('The operation couldn’t be completed. (WebKitBlobResource error 1.)','NotReadableError');
    for(const k of ['arrayBuffer','text','bytes']){ const f0=B.prototype[k]; if(f0) B.prototype[k]=function(){ return marked.has(this)?Promise.reject(no()):f0.call(this); }; }
    for(const k of ['readAsArrayBuffer','readAsDataURL','readAsText','readAsBinaryString']){ const f0=FileReader.prototype[k]; if(!f0) continue;
      FileReader.prototype[k]=function(b,...r){ if(b instanceof B&&marked.has(b)){ const me=this; setTimeout(()=>{ try{ Object.defineProperty(me,'error',{value:no(),configurable:true}); }catch(_){} me.dispatchEvent(new ProgressEvent('error')); me.dispatchEvent(new ProgressEvent('loadend')); },5); return; } return f0.call(this,b,...r); }; } }
};
/* bc-live: supa(ctx2,{with:api}) = a second phone on the same cloud. Realtime is faked too, at the wire (Phoenix messages over the socket the real supabase-js
   opens): private channels, broadcast, presence. Knobs: rt.drop(msg,to) → true loses a broadcast, rt.delay(msg) → ms (different delays reorder them),
   rt.down = nobody can connect, rt.kick() closes every socket, rt.log = every message, rt.deny = the channel is refused. mode.noShare = the database before the board migration. */
function realtime(){ const rt={socks:new Set(),pres:{},log:[],drop:null,delay:null,down:false,deny:false,joined:[],n:0};
  const out=(s,topic,event,payload,ref=null)=>{ try{ s.ws.send(JSON.stringify({topic,event,payload,ref})); }catch(_){} };
  const others=(topic,me)=>[...rt.socks].filter(s=>s!==me&&s.topics.has(topic));
  const leave=(s,topic)=>{ const p=(rt.pres[topic]||{}), mine=s.keys[topic]; s.topics.delete(topic); if(mine&&p[mine]){ const was=p[mine]; delete p[mine]; for(const x of others(topic,s)) out(x,topic,'presence_diff',{joins:{},leaves:{[mine]:was}}); } };
  rt.gone=s=>{ [...s.topics].forEach(t=>leave(s,t)); rt.socks.delete(s); };
  rt.kick=async f=>{ for(const s of [...rt.socks]) if(!f||f(s)){ rt.gone(s); try{ await s.ws.close({code:1001}); }catch(_){} } };
  rt.open=(ws,ctx)=>{ if(rt.down||ctx.__off){ ws.close({code:1011}); return; } const s={ws,ctx,topics:new Set(),keys:{}}; rt.socks.add(s); ws.onClose(()=>rt.gone(s));
    ws.onMessage(raw=>{ let m; try{ m=JSON.parse(raw); }catch(_){ return; } const {topic,event,payload,ref}=m, ok=()=>out(s,topic,'phx_reply',{status:'ok',response:{}},ref); if(ctx.__off) return;
      if(topic==='phoenix'||event==='access_token') return event==='access_token'?undefined:ok();
      if(event==='phx_join'){ const c=payload&&payload.config||{}; rt.joined.push({topic,private:!!c.private,token:payload.access_token}); if(rt.deny||!c.private||!payload.access_token) return out(s,topic,'phx_reply',{status:'error',response:{reason:'Unauthorized: You do not have permissions to read from this Channel topic'}},ref);
        s.topics.add(topic); s.keys[topic]=c.presence&&c.presence.key||String(++rt.n); ok(); out(s,topic,'presence_state',rt.pres[topic]||{}); return; }
      if(event==='phx_leave'){ leave(s,topic); return ok(); } if(!s.topics.has(topic)) return;
      if(event==='presence'){ const p=rt.pres[topic]=rt.pres[topic]||{}, k=s.keys[topic], was=p[k]; if(payload.event==='track'){ p[k]={metas:[{...payload.payload,phx_ref:String(++rt.n)}]}; for(const x of [s,...others(topic,s)]) out(x,topic,'presence_diff',{joins:{[k]:p[k]},leaves:was?{[k]:was}:{}}); } return ok(); }
      if(event==='broadcast'){ rt.log.push({at:Date.now(),event:payload.event,size:raw.length,payload:payload.payload}); for(const x of others(topic,s)){ if(rt.drop&&rt.drop(payload,x)) continue; const d=rt.delay?rt.delay(payload):0; if(d) setTimeout(()=>out(x,topic,'broadcast',payload),d); else out(x,topic,'broadcast',payload); } } }); };
  return rt; }
export async function supa(ctx,o={}){
  let last=0; const stamp=()=>{ last=Math.max(Date.now(),last+1); return new Date(last).toISOString(); };
  const api=o.with||{db:{designs:[],collections:[],design_collections:[],design_versions:[],team_members:[]},files:{},meta:{},uploads:[],log:[],rt:realtime(),mode:{stallUploads:0,failUploads:0,loseRowReply:0,slowMs:0,offline:false,expired:0,failRows:0,dropFiles:0,cut:0,...o},pending:[]};
  const T=n=>(api.db[n]=api.db[n]||[]);
  const filt=(rows,q)=>{ for(const [k,v] of q){ if(['select','order','limit','on_conflict','offset'].includes(k)) continue;
      const m=/^(eq|neq|is|in|not|gt)\.(.*)$/.exec(v); if(!m) continue; const [,op,val]=m;
      if(op==='eq') rows=rows.filter(r=>String(r[k])===val); else if(op==='neq') rows=rows.filter(r=>String(r[k])!==val);
      else if(op==='is') rows=rows.filter(r=>val==='null'?r[k]==null:String(r[k])===val);
      else if(op==='in'){ const l=val.replace(/^\(|\)$/g,'').split(',').map(x=>x.replace(/^"|"$/g,'')); rows=rows.filter(r=>l.includes(String(r[k]))); }
      else if(op==='gt') rows=rows.filter(r=>+r[k]>+val);
      else if(op==='not'&&val==='is.null') rows=rows.filter(r=>r[k]!=null);
      else if(op==='not'){ const mm=/^in\.\((.*)\)$/.exec(val); if(mm){ const l=mm[1].split(','); rows=rows.filter(r=>!l.includes(String(r[k]))); } } }
    return rows; };
  const enrich=(table,r)=>{ if(table!=='designs') return r; r={...r,rev:r.recipe&&r.recipe.rev||null,video:r.recipe&&r.recipe.video||null}; const links=T('design_collections').filter(x=>x.design_id===r.id);
    return {...r,design_collections:links.map(x=>({collection_id:x.collection_id,collections:{name:(T('collections').find(c=>c.id===x.collection_id)||{}).name}}))}; };
  const json=(route,status,body,headers={})=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-expose-headers':'*',...headers},body:body===undefined?'':JSON.stringify(body)});
  await ctx.routeWebSocket(/supabase\.co\/realtime\//,ws=>api.rt.open(ws,ctx));
  await ctx.route(SUPA,async route=>{
    const req=route.request(), url=new URL(req.url()), m=req.method(), p=url.pathname; api.log.push(m+' '+p);
    if(m==='OPTIONS') return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(api.mode.offline||ctx.__off) return route.abort('internetdisconnected');
    if(api.mode.slowMs) await new Promise(r=>setTimeout(r,api.mode.slowMs));
    if(api.mode.jwtDead&&!p.startsWith('/auth/v1/')) return p.startsWith('/storage/')?json(route,400,{statusCode:'403',error:'Unauthorized',message:'"exp" claim timestamp check failed'}):json(route,401,{code:'PGRST301',message:'JWT expired'});   // until a new sign-in with the password
    if(p.startsWith('/storage/v1/object/')){
      const rest=p.slice('/storage/v1/object/'.length);
      if(rest.startsWith('list/')){ const body=req.postDataJSON()||{}; let pre=String(body.prefix||''); if(pre&&!pre.endsWith('/')) pre+='/'; const seen=new Set(), out=[];
        for(const k of Object.keys(api.files)){ if(!k.startsWith(pre)) continue; const r=k.slice(pre.length), i=r.indexOf('/');
          if(i>=0){ const d=r.slice(0,i); if(!seen.has(d)){ seen.add(d); out.push({name:d,id:null,updated_at:null,created_at:null,last_accessed_at:null,metadata:null}); } continue; }
          const m0=api.meta[k]||{}, at=new Date(m0.at||Date.now()).toISOString();
          out.push({name:r,id:uid(),updated_at:at,created_at:at,last_accessed_at:at,metadata:{size:m0.size!=null?m0.size:api.files[k],mimetype:m0.type||'image/jpeg',cacheControl:'max-age=31536000'}}); }
        return json(route,200,out.slice(+body.offset||0,(+body.offset||0)+(+body.limit||100))); }
      if(m==='POST'&&rest.startsWith('sign/')){ const body=req.postDataJSON()||{}; if(body.paths) return json(route,200,body.paths.map(x=>({path:x,signedURL:'/object/sign/'+x+'?t=1',error:null}))); return json(route,200,{signedURL:'/object/'+rest+'?t=1'}); }
      if(m==='DELETE'){ const body=req.postDataJSON()||{}; (body.prefixes||[]).forEach(x=>{ for(const k of [x.replace(/^[^/]+\//,''),x]){ delete api.files[k]; delete api.meta[k]; } }); return json(route,200,[]); }
      if(m==='POST'||m==='PUT'){
        if(api.mode.stallUploads>0){ api.mode.stallUploads--; api.pending.push(route); return; }   // never answered: the page has to give up by itself
        if(api.mode.failUploads>0){ api.mode.failUploads--; return route.abort('connectionreset'); }
        const path=decodeURIComponent(rest.replace(/^[^/]+\//,'')), buf=req.postDataBuffer()||Buffer.alloc(0), ct=req.headers()['content-type']||'';
        if(api.mode.failPath&&api.mode.failPath.test(path)) return json(route,400,{statusCode:'400',error:'refused',message:'refused by the test'});
        let bytes=buf, type=ct.split(';')[0].trim().toLowerCase();
        if(/^multipart\/form-data/i.test(ct)){ const f=(multipart(buf,ct)||[]).find(x=>x.filename!=null||x.name===''); bytes=f?f.body:Buffer.alloc(0); type=(f&&f.type||'').toLowerCase(); }
        const up={path,ct:ct.split(';')[0],len:buf.length,size:bytes.length,type}; api.uploads.push(up);
        const no=(st,body)=>{ up.status=st; return json(route,st,body); };
        if(api.mode.expired>0){ api.mode.expired--; return no(400,{statusCode:'403',error:'Unauthorized',message:'"exp" claim timestamp check failed'}); }
        if(!buf.length||!bytes.length) return no(400,{statusCode:'400',error:'InvalidRequest',message:'No content provided'});
        if(!BUCKET_TYPES.includes(type)) return no(400,{statusCode:'415',error:'invalid_mime_type',message:'mime type '+(type||'(none)')+' is not supported'});
        if(bytes.length>BUCKET_MAX) return no(400,{statusCode:'413',error:'Payload too large',message:'The object exceeded the maximum allowed size'});
        up.status=200;
        if(api.mode.dropFiles>0){ api.mode.dropFiles--; return json(route,200,{Key:rest,Id:uid()}); }   // said yes, but it is not there
        let keep=bytes; if(api.mode.cut>0){ api.mode.cut--; keep=bytes.subarray(0,Math.floor(bytes.length/2)); }
        api.files[path]=keep.length; api.meta[path]={size:keep.length,type,at:Date.now(),bytes:Buffer.from(keep)}; return json(route,200,{Key:rest,Id:uid()}); }
      if(m==='GET'){ const k=decodeURIComponent(rest.replace(/^(sign|public|authenticated)\//,'').replace(/^[^/]+\//,'')), f=api.meta[k];
        if(f&&f.bytes) return route.fulfill({status:200,contentType:f.type,headers:{'access-control-allow-origin':'*'},body:f.bytes});
        return route.fulfill({status:200,contentType:'image/jpeg',headers:{'access-control-allow-origin':'*'},body:Buffer.from([0xff,0xd8,0xff,0xd9])}); }
    }
    if(p.startsWith('/auth/v1/')){
      if(p.endsWith('/token')){ const grant=url.searchParams.get('grant_type'); if(grant==='password') api.mode.jwtDead=false;
        if((api.mode.refreshDown||api.mode.jwtDead)&&grant==='refresh_token') return json(route,400,{code:'refresh_token_not_found',error:'invalid_grant',error_description:'Invalid Refresh Token: Refresh Token Not Found',msg:'Invalid Refresh Token: Refresh Token Not Found'});
        return json(route,200,JSON.parse(seedSession())); }
      if(p.endsWith('/user')) return json(route,200,JSON.parse(seedSession()).user);
      if(p.endsWith('/logout')) return json(route,204);
      return json(route,200,{});
    }
    if(p==='/rest/v1/rpc/studio_storage_use'){ if(api.mode.noVideo) return json(route,404,{code:'PGRST202',message:'Could not find the function public.studio_storage_use without parameters in the schema cache'});
      const l=Object.entries(api.meta), sum=x=>x.reduce((s,[,v])=>s+(v.size||0),0); return json(route,200,{bytes:api.mode.usedBytes!=null?api.mode.usedBytes:sum(l),video_bytes:sum(l.filter(([k])=>/^[^/]+\/videos\/|\/play-[^/]*$/.test(k))),videos:T('videos').length}); }
    if(p.startsWith('/rest/v1/rpc/')) return json(route,200,true);
    if(p.startsWith('/rest/v1/')){
      const table=p.slice('/rest/v1/'.length), q=[...url.searchParams.entries()], acc=req.headers()['accept']||'', single=/vnd\.pgrst\.object/.test(acc), prefer=req.headers()['prefer']||'';
      const sel=url.searchParams.get('select')||'', old=api.mode.noBoard&&/^board_/.test(table)||api.mode.noShare&&(/^board_/.test(table)||(table==='designs'&&/shared_at|archived_at/.test(sel+JSON.stringify(q)+(req.postData()||'').slice(0,400)))); if(old) return json(route,400,/^board_/.test(table)?{code:'42P01',message:'relation does not exist'}:{code:'42703',message:'column designs.shared_at does not exist'});
      if(table==='videos'&&api.mode.noVideo) return json(route,404,{code:'PGRST205',message:"Could not find the table 'public.videos' in the schema cache"});
      if(table==='videos'&&m==='POST'){ const r0=req.postDataJSON(); if(T(table).some(r=>r.id===r0.id)) return json(route,409,{code:'23505',message:'duplicate key value violates unique constraint'}); const r={archived_at:null,...r0,created_at:stamp()}; T(table).push(r); return json(route,201,single?r:[r]); }
      /* brand guide (4.0): unique brand + section, the trigger's history, the rights (no delete, history read only) */
      if(/^brand_guide/.test(table)){ if(api.mode.noGuide) return json(route,404,{code:'PGRST205',message:"Could not find the table 'public."+table+"' in the schema cache"});
        const deny=m==='DELETE'||(table!=='brand_guide'&&m!=='GET'&&m!=='HEAD'); if(deny) return json(route,403,{code:'42501',message:'permission denied for table '+table});
        if(m==='POST'){ const b=req.postDataJSON(), r0=Array.isArray(b)?b[0]:b; if(!r0.brand||!r0.section) return json(route,400,{code:'23502',message:'null value in column "brand" violates not-null constraint'}); if(T(table).some(r=>r.brand===r0.brand&&r.section===r0.section)) return json(route,409,{code:'23505',message:'duplicate key value violates unique constraint'});
          const at=stamp(), r={id:uid(),...r0,created_at:at,updated_at:at}; T(table).push(r); return json(route,201,single?r:[r]); }
        if(m==='PATCH'){ const b=req.postDataJSON()||{}, hit=filt(T(table),q); hit.forEach(r=>{ if('data' in b&&JSON.stringify(b.data)===JSON.stringify(r.data)) return; T('brand_guide_versions').push({id:T('brand_guide_versions').length+1,brand:r.brand,section:r.section,data:r.data,updated_by:r.updated_by,updated_at:r.updated_at,replaced_at:stamp()}); Object.assign(r,b,{updated_at:stamp()}); }); return json(route,200,single?hit[0]:hit); }
        let rs=filt(T(table).slice(),q); if(/\.desc/.test(url.searchParams.get('order')||'')) rs.sort((a,b)=>b.id-a.id); return single?rs.length===1?json(route,200,rs[0]):json(route,406,{code:'PGRST116',message:'JSON object requested, multiple (or no) rows returned'}):json(route,200,rs); }
      if(m==='GET'||m==='HEAD'){ let rows=filt(T(table).slice(),q).map(r=>enrich(table,r)); const by=(url.searchParams.get('order')||'').split('.'), lim=+url.searchParams.get('limit')||0; if(by[0]&&/^board_|^design/.test(table)) rows.sort((a,b)=>{ const x=a[by[0]], y=b[by[0]], c=x<y?-1:x>y?1:0; return by[1]==='desc'?-c:c; }); if(lim) rows=rows.slice(0,lim);
        if(single){ if(rows.length!==1) return json(route,406,{code:'PGRST116',message:'JSON object requested, multiple (or no) rows returned'}); return json(route,200,rows[0]); }
        return json(route,200,rows); }
      if((m==='POST'||m==='PATCH')&&table==='designs'){
        if(api.mode.expired>0){ api.mode.expired--; return json(route,401,{code:'PGRST301',message:'JWT expired'}); }
        if(api.mode.failRows>0){ api.mode.failRows--; return json(route,500,{code:'XX000',message:'internal error'}); } }
      if(m==='POST'&&table==='board_snapshots'&&T(table).some(r=>r.design_id===(req.postDataJSON()||{}).design_id)) return json(route,409,{code:'23505',message:'duplicate key value violates unique constraint'});
      if(m==='POST'&&table==='board_updates'){ if(api.mode.failBoard>0){ api.mode.failBoard--; return route.abort('connectionreset'); } const r={id:(api.seq=(api.seq||0)+1),created_at:stamp(),...req.postDataJSON()}; T(table).push(r); return json(route,201,single?r:[r]); }
      if(m==='POST'){ let body=req.postDataJSON(); const list=Array.isArray(body)?body:[body];
        /* like the real database: an upsert without a required column is refused, even when the row exists */
        const need={series:['brand','name'],calendar_items:['brand','day'],ideas:['brand'],kpi_months:['brand','month'],team_assets:['brand','name','path'],collections:['brand','name'],phrases:['brand','line']}[table]||[], miss=need.find(k=>list.some(r=>r[k]==null)); if(miss) return json(route,400,{code:'23502',message:'null value in column "'+miss+'" of relation "'+table+'" violates not-null constraint'}); const conflict=(url.searchParams.get('on_conflict')||'id').split(','); const out=[];
        for(const r0 of list){ const r={...r0}; if(!r.id) r.id=uid(); if(table==='designs'||table==='design_versions') r.updated_at=r.created_at=stamp();
          const t=T(table), i=t.findIndex(x=>conflict.every(c=>x[c]!=null&&String(x[c])===String(r[c])));
          if(i>=0){ if(!/ignore-duplicates/.test(prefer)) t[i]={...t[i],...r0,id:t[i].id,updated_at:stamp()}; out.push(t[i]); } else { t.push(r); out.push(r); } }
        if(table==='designs'&&api.mode.loseRowReply>0){ api.mode.loseRowReply--; return route.abort('connectionreset'); }   // stored, but the answer never arrives
        if(/return=representation/.test(prefer)) return json(route,201,single?out[0]:out); return json(route,201); }
      if(m==='PATCH'){ const body=req.postDataJSON()||{}; const rows=filt(T(table),q); rows.forEach(r=>{ Object.assign(r,body); if(table==='designs') r.updated_at=stamp(); }); return json(route,200,single?rows[0]:rows); }
      if(m==='DELETE'){ const rows=filt(T(table),q); api.db[table]=T(table).filter(r=>!rows.includes(r)); return json(route,200,[]); }
    }
    return json(route,404,{message:'not faked: '+m+' '+p});
  });
  return api;
}
/* a page that runs the real cloud.js: blocks the fakecloud swap other suites do, seeds the sign-in, and lets the test set config knobs */
export async function realCloudPage(ctx,{config={}}={}){
  await ctx.addInitScript(([sess,cfg])=>{ try{ localStorage.setItem('studio-auth',sess); localStorage.setItem('studio:who',JSON.stringify({name:'Tester'})); localStorage.setItem('studio:who:asked','1'); }catch(_){}
    window.__cfgExtra=cfg; },[seedSession(),config]);
  await ctx.route(/assets\/config\.js/,async r=>{ const res=await r.fetch(); let body=await res.text(); body+='\nObject.assign(window.STUDIO_CONFIG,window.__cfgExtra||{});'; r.fulfill({response:res,body,contentType:'application/javascript'}); });
}
