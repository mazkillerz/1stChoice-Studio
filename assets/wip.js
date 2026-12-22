/* bc-work: tells the team what is unfinished on this device (table work_in_progress): name, tool, whose, a tiny picture. The draft itself
   stays here. Quiet: off the save path, only when something changed, every failure is silent, nothing at all before the migration.
   StudioWip.start({brand, list, cloud, idle}) once per page; list() → [{key,tool,name,at,link,thumb():Promise<dataURL>}]; sync() → Promise. */
(function(){
'use strict';
const MAX=40, day=()=>new Date().toISOString().slice(0,10), rd=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(_){ return null; } }, wr=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(_){} };
function device(){ let d=rd('studio:device'); if(!d){ d='d'+(crypto.randomUUID?crypto.randomUUID().replace(/-/g,'').slice(0,16):Math.random().toString(36).slice(2,14)); wr('studio:device',d); } return d; }
function deviceName(){ const u=navigator.userAgent||'', ios=/Macintosh/.test(u)&&navigator.maxTouchPoints>1; return /iPhone/.test(u)?'iPhone':/iPad/.test(u)||ios?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'a computer'; }
const who=()=>{ const w=rd('studio:who'); return String(w&&w.name||'').trim()||null; };
/* the draft's own preview, 160 px wide */
function tiny(src){ return new Promise(res=>{ if(!src) return res(null); const im=new Image(); im.onerror=()=>res(null); im.onload=()=>{ try{ const k=Math.min(1,160/im.width), c=document.createElement('canvas'); c.width=Math.max(1,Math.round(im.width*k)); c.height=Math.max(1,Math.round(im.height*k));
    const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height); const u=c.toDataURL('image/jpeg',.6); c.width=c.height=0; res(u.length<=60000?u:null); }catch(_){ res(null); } }; im.src=src; }); }
let o=null, running=null, off=false;
function sync(){ if(!o||off) return Promise.resolve(false); return running||(running=run().catch(()=>false).finally(()=>{ running=null; })); }
async function run(){
  if(navigator.onLine===false) return false; const C=await o.cloud(); if(!C.wipPut||!C.signedInHere||!C.signedInHere()) return false;
  const K='studio:wip:'+o.brand, was=rd(K)||{}, dev=device(), me=who(), old=was.who===me?was.rows||{}:{}, now={}, up=[];
  const items=(await o.list()).slice(0,MAX);
  for(const x of items){ const id=dev+':'+x.key, sig=x.at+'|'+x.name; now[id]=sig; if(old[id]===sig) continue; let th=null; try{ th=await tiny(await x.thumb()); }catch(_){}
    up.push({id,brand:o.brand,device:dev,device_name:deviceName(),author:me,tool:x.tool,name:String(x.name||'').slice(0,80),thumb:th,link_design:x.link||null,edited_at:new Date(x.at||Date.now()).toISOString(),seen_at:new Date().toISOString(),archived_at:null}); }
  const gone=Object.keys(was.rows||{}).filter(id=>!(id in now)), stale=was.seen!==day()&&Object.keys(now).length>up.length;
  if(!up.length&&!gone.length&&!stale) return false;
  let ok=true; if(up.length) ok=await C.wipPut(up); if(ok&&gone.length) ok=await C.wipDone(gone); if(ok&&stale) ok=await C.wipSeen(dev);
  if(ok===false){ off=true; return false; }   // the table is not there yet: nothing more on this page
  wr(K,{who:me,rows:now,seen:day()}); return true; }
function start(ctx){ if(o) return; o=ctx; if(!ctx.idle) sync();
  if(!ctx.idle) setInterval(()=>{ if(!document.hidden) (window.requestIdleCallback||(f=>setTimeout(f,0)))(()=>sync()); },90000);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) sync(); }); }
window.StudioWip={start,sync,device,deviceName};
})();
