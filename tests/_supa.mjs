/* A fake Supabase server for tests that run the REAL assets/cloud.js (not tests/fakecloud.js): auth, PostgREST tables and storage,
   in memory, through Playwright routes. Used by the save-round suites (2.59.0+) to reproduce what phones do to a team save:
   uploads that stall, a sign-in lock held by a frozen tab, slow replies, a dropped connection.
   supa(ctx,{stall, fail, slow}) → api: api.db (tables), api.files (path → bytes), api.log (requests), api.mode (change knobs live).
   Knobs: mode.stallUploads = number of uploads that never answer (then normal), mode.failUploads = number that fail at the network,
   mode.slowMs = delay before every reply, mode.offline = every request fails, mode.loseRowReply = design rows stored but their answer cut off. seedAuth(page) puts a signed-in team session in localStorage. */
export const SUPA=/https:\/\/[a-z0-9]+\.supabase\.co\//;
export function seedSession(){
  const now=Math.floor(Date.now()/1000);
  return JSON.stringify({access_token:'test-token',token_type:'bearer',expires_in:3600*24*30,expires_at:now+3600*24*30,refresh_token:'test-refresh',
    user:{id:'00000000-0000-0000-0000-000000000001',aud:'authenticated',role:'authenticated',email:'team@1stchoice.cloud',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}});
}
const uid=()=>Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,10);
export async function supa(ctx,o={}){
  const api={db:{designs:[],collections:[],design_collections:[],design_versions:[],team_members:[]},files:{},log:[],mode:{stallUploads:0,failUploads:0,loseRowReply:0,slowMs:0,offline:false,...o},pending:[]};
  const T=n=>(api.db[n]=api.db[n]||[]);
  const filt=(rows,q)=>{ for(const [k,v] of q){ if(['select','order','limit','on_conflict','offset'].includes(k)) continue;
      const m=/^(eq|neq|is|in|not)\.(.*)$/.exec(v); if(!m) continue; const [,op,val]=m;
      if(op==='eq') rows=rows.filter(r=>String(r[k])===val); else if(op==='neq') rows=rows.filter(r=>String(r[k])!==val);
      else if(op==='is') rows=rows.filter(r=>val==='null'?r[k]==null:String(r[k])===val);
      else if(op==='in'){ const l=val.replace(/^\(|\)$/g,'').split(',').map(x=>x.replace(/^"|"$/g,'')); rows=rows.filter(r=>l.includes(String(r[k]))); }
      else if(op==='not'){ const mm=/^in\.\((.*)\)$/.exec(val); if(mm){ const l=mm[1].split(','); rows=rows.filter(r=>!l.includes(String(r[k]))); } } }
    return rows; };
  const enrich=(table,r)=>{ if(table!=='designs') return r; const links=T('design_collections').filter(x=>x.design_id===r.id);
    return {...r,design_collections:links.map(x=>({collection_id:x.collection_id,collections:{name:(T('collections').find(c=>c.id===x.collection_id)||{}).name}}))}; };
  const json=(route,status,body,headers={})=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-expose-headers':'*',...headers},body:body===undefined?'':JSON.stringify(body)});
  await ctx.route(SUPA,async route=>{
    const req=route.request(), url=new URL(req.url()), m=req.method(), p=url.pathname; api.log.push(m+' '+p);
    if(m==='OPTIONS') return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(api.mode.offline) return route.abort('internetdisconnected');
    if(api.mode.slowMs) await new Promise(r=>setTimeout(r,api.mode.slowMs));
    if(p.startsWith('/storage/v1/object/')){
      const rest=p.slice('/storage/v1/object/'.length);
      if(rest.startsWith('list/')) return json(route,200,[]);
      if(rest.startsWith('sign/')){ const body=req.postDataJSON()||{}; if(body.paths) return json(route,200,body.paths.map(x=>({path:x,signedURL:'/object/sign/'+x+'?t=1',error:null}))); return json(route,200,{signedURL:'/object/sign/x?t=1'}); }
      if(m==='DELETE'){ const body=req.postDataJSON()||{}; (body.prefixes||[]).forEach(x=>{ delete api.files[x.replace(/^[^/]+\//,'')]; delete api.files[x]; }); return json(route,200,[]); }
      if(m==='POST'||m==='PUT'){
        if(api.mode.stallUploads>0){ api.mode.stallUploads--; api.pending.push(route); return; }   // never answered: the page has to give up by itself
        if(api.mode.failUploads>0){ api.mode.failUploads--; return route.abort('connectionreset'); }
        const path=decodeURIComponent(rest.replace(/^[^/]+\//,'')); api.files[path]=(req.postDataBuffer()||Buffer.alloc(0)).length; return json(route,200,{Key:rest,Id:uid()}); }
      if(m==='GET'){ return route.fulfill({status:200,contentType:'image/jpeg',body:Buffer.from([0xff,0xd8,0xff,0xd9])}); }
    }
    if(p.startsWith('/auth/v1/')){
      if(p.endsWith('/token')) return json(route,200,JSON.parse(seedSession()));
      if(p.endsWith('/user')) return json(route,200,JSON.parse(seedSession()).user);
      if(p.endsWith('/logout')) return json(route,204);
      return json(route,200,{});
    }
    if(p.startsWith('/rest/v1/rpc/')) return json(route,200,true);
    if(p.startsWith('/rest/v1/')){
      const table=p.slice('/rest/v1/'.length), q=[...url.searchParams.entries()], acc=req.headers()['accept']||'', single=/vnd\.pgrst\.object/.test(acc), prefer=req.headers()['prefer']||'';
      if(m==='GET'||m==='HEAD'){ let rows=filt(T(table).slice(),q).map(r=>enrich(table,r));
        if(single){ if(rows.length!==1) return json(route,406,{code:'PGRST116',message:'JSON object requested, multiple (or no) rows returned'}); return json(route,200,rows[0]); }
        return json(route,200,rows); }
      if(m==='POST'){ let body=req.postDataJSON(); const list=Array.isArray(body)?body:[body]; const conflict=(url.searchParams.get('on_conflict')||'id').split(','); const out=[];
        for(const r0 of list){ const r={...r0}; if(!r.id) r.id=uid(); if(table==='designs'||table==='design_versions') r.updated_at=r.created_at=new Date().toISOString();
          const t=T(table), i=t.findIndex(x=>conflict.every(c=>x[c]!=null&&String(x[c])===String(r[c])));
          if(i>=0){ if(!/ignore-duplicates/.test(prefer)) t[i]={...t[i],...r0,id:t[i].id,updated_at:new Date().toISOString()}; out.push(t[i]); } else { t.push(r); out.push(r); } }
        if(table==='designs'&&api.mode.loseRowReply>0){ api.mode.loseRowReply--; return route.abort('connectionreset'); }   // stored, but the answer never arrives
        if(/return=representation/.test(prefer)) return json(route,201,single?out[0]:out); return json(route,201); }
      if(m==='PATCH'){ const body=req.postDataJSON()||{}; const rows=filt(T(table),q); rows.forEach(r=>Object.assign(r,body)); return json(route,200,single?rows[0]:rows); }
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
