/* Studio: Instagram numbers (lazy module, StudioInstagram). Brand-agnostic.
   Talks to the Supabase edge function "instagram-sync" (status / connect / sync) and reads the tables it fills
   (ig_media, ig_daily; members can read, only the function writes). Nothing here ever sees the access token.
   Before the owner finishes the Meta setup (no function, no tables, not connected) every call returns null or a plain
   message, so Goals keeps working with hand-typed numbers.
   API (C = StudioCloud):
     status(C,brand)          -> {connected, username, last_sync_at, last_full_sync_at, token_days, last_error, ready} | null
     connect(C,brand,token)   -> {ok:true, status} | {ok:false, message}
     syncNow(C,brand)         -> {ok:true, status} | {ok:false, message}
     months(C,brand,from,to)  -> {'YYYY-MM':{post,story,reel,likes,saves,comments,shares,followers}} | null
       post counts posts + carousels; likes/saves/comments/shares = the month's posts and reels; followers = the last daily
       count of the month. The month's reach (unique accounts) comes from kpi_months, which the function fills. */
(function(){
'use strict';
const FN='instagram-sync';
const SETUP='Instagram is not switched on in Studio yet. The steps are in SETUP_INSTAGRAM.md.';
const OFFLINE='Could not reach Studio’s server. Check your internet and try again.';
const pad=n=>(n<10?'0':'')+n;
const mkey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
const shift=(k,n)=>{ const d=new Date(+k.slice(0,4),+k.slice(5,7)-1+n,1); return mkey(d); };

/* one call to the function; always resolves: {ok:true,data} or {ok:false,missing?,message} */
async function call(C,body){
  let c; try{ c=await C.client(); }catch(_){ return {ok:false,message:OFFLINE}; }
  if(!c||!c.functions||typeof c.functions.invoke!=='function') return {ok:false,missing:true,message:SETUP};
  try{
    const {data,error}=await c.functions.invoke(FN,{body});
    if(error){
      const st=error.context&&error.context.status;
      if(st===404||/not\s*found|relay|FunctionsRelayError/i.test(String(error.name||'')+' '+String(error.message||''))) return {ok:false,missing:true,message:SETUP};
      if(st===401) return {ok:false,message:'Sign in to your team first.'};
      return {ok:false,message:/fetch|network|Failed/i.test(String(error.message||''))?OFFLINE:'Instagram did not answer. Try again in a moment.'};
    }
    let d=data; if(typeof d==='string'){ try{ d=JSON.parse(d); }catch(_){ d=null; } }
    if(!d||typeof d!=='object') return {ok:false,message:'Instagram did not answer. Try again in a moment.'};
    if(d.ok===false) return {ok:false,kind:d.kind||'',missing:d.kind==='setup',message:String(d.message||'Instagram did not answer. Try again in a moment.')};
    return {ok:true,data:d};
  }catch(_){ return {ok:false,message:OFFLINE}; }
}
const slim=d=>d?{connected:!!d.connected,ready:d.ready!==false,username:d.username||null,last_sync_at:d.last_sync_at||null,last_full_sync_at:d.last_full_sync_at||null,
  token_days:d.token_days==null?null:+d.token_days,last_error:d.last_error||null}:null;

async function status(C,brand){ const r=await call(C,{action:'status',brand}); return r.ok?slim(r.data):null; }
async function connect(C,brand,token){
  const t=String(token||'').trim(); if(t.length<20) return {ok:false,message:'Paste the whole token. It is a long line of letters and numbers.'};
  const r=await call(C,{action:'connect',brand,token:t}); if(!r.ok) return r;
  const s=slim(r.data); return s&&s.connected?{ok:true,status:s,first:r.data.first||null}:{ok:false,message:'Instagram did not connect. Make a new token and try again.'};
}
async function syncNow(C,brand){ const r=await call(C,{action:'sync',brand}); if(!r.ok) return r; return {ok:true,status:slim(r.data.status||null),result:r.data}; }

/* all rows of a query, 1000 at a time (the API's page size) */
async function every(q){ const out=[]; for(let i=0;i<20;i++){ const {data,error}=await q().range(i*1000,i*1000+999); if(error) throw error; out.push(...(data||[])); if(!data||data.length<1000) break; } return out; }
async function months(C,brand,from,to){
  let c; try{ c=await C.client(); }catch(_){ return null; } if(!c||typeof c.from!=='function') return null;
  const start=new Date(+from.slice(0,4),+from.slice(5,7)-1,1), end=new Date(+to.slice(0,4),+to.slice(5,7),1);
  try{
    const [media,days]=await Promise.all([
      every(()=>c.from('ig_media').select('kind,posted_at,likes,comments,saves,shares').eq('brand',brand).gte('posted_at',start.toISOString()).lt('posted_at',end.toISOString()).order('posted_at')),
      every(()=>c.from('ig_daily').select('day,followers').eq('brand',brand).gte('day',from+'-01').lt('day',shift(to,1)+'-01').order('day'))]);
    if(!media.length&&!days.length) return null;
    const out={}; for(let k=from;k<=to;k=shift(k,1)) out[k]={post:0,story:0,reel:0,likes:null,saves:null,comments:null,shares:null,followers:null};
    const add=(o,key,v)=>{ if(v==null||!isFinite(+v)) return; o[key]=(o[key]||0)+(+v); };
    media.forEach(m=>{ const k=mkey(new Date(m.posted_at)), o=out[k]; if(!o) return;
      const kind=m.kind==='story'||m.kind==='reel'?m.kind:'post'; o[kind]++;
      if(kind!=='story'){ add(o,'likes',m.likes); add(o,'comments',m.comments); add(o,'saves',m.saves); add(o,'shares',m.shares); } });
    days.forEach(d=>{ const o=out[String(d.day).slice(0,7)]; if(o&&d.followers!=null) o.followers=+d.followers; });   /* ordered by day: the last one wins */
    return out;
  }catch(_){ return null; }   /* tables not there yet, or offline: Goals keeps its hand-typed numbers */
}

window.StudioInstagram={status,connect,syncNow,months};
})();
