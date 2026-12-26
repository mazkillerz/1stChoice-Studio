/* Test double for assets/cloud.js: same API, keeps designs + photos in this browser (localStorage). */
(function(){
const K='fakecloud', db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);});
const toBlob=async u=>(await fetch(u)).blob();
const uid=()=>'d'+Math.random().toString(36).slice(2,10);
const me={email:'team@1stchoice.cloud'};
const CAP=20, vlist=(d,id)=>(d.versions||[]).filter(v=>v.design_id===id);
function keepVersion(d,x,author){ d.versions=d.versions||[]; d.versions.push({id:'v'+uid(),design_id:x.id,name:x.name,recipe:x.recipe,thumb_path:x.thumb_path,photo_paths:(x.recipe&&x.recipe.photoPaths||[]).filter(Boolean),author:x.author||author||null,created_at:new Date().toISOString()});
  const mine=vlist(d,x.id); mine.slice(0,Math.max(0,mine.length-CAP)).forEach(v=>{ d.versions.splice(d.versions.indexOf(v),1); }); }
/* files of this design that neither the design nor a kept version points at are dropped (like the real tidy step) */
function tidy(d,id){ const x=d.designs[id], keep=new Set([x.thumb_path,...(x.recipe.photoPaths||[])]); vlist(d,id).forEach(v=>{ keep.add(v.thumb_path); (v.photo_paths||[]).forEach(p=>keep.add(p)); });
  Object.keys(d.files).forEach(p=>{ if(p.startsWith(x.brand+'/'+id+'/')&&!keep.has(p)) delete d.files[p]; }); }
const tbl=(d,n)=>(d[n]=d[n]||[]), now=()=>new Date().toISOString();
const upsertRow=(d,n,r)=>{ const t=tbl(d,n); const i=t.findIndex(x=>x.id===r.id); const row={...(i>=0?t[i]:{created_at:now()}),...r,updated_at:now()}; if(i>=0) t[i]=row; else t.push(row); return row; };
function recipeWords(r){ const out=new Set(); const skip={photoPaths:1,imgs:1,media:1,docSite:1};
  const walk=(n,d)=>{ if(!n||typeof n!=='object'||d>14) return; if(Array.isArray(n)){ n.forEach(x=>walk(x,d+1)); return; } if(n.on===false) return;
    for(const k in n){ const v=n[k]; if(skip[k]) continue; if((k==='text'||k==='value')&&typeof v==='string'){ const t=v.replace(/\s+/g,' ').trim(); if(t) out.add(t); } else walk(v,d+1); } };
  walk(r,0); return [...out].join(' ').slice(0,400).trim(); }
window.StudioCloud={
  teamEmail:'team@1stchoice.cloud',
  client:async()=>({}), session:async()=>({user:me}), user:async()=>me, isMember:async()=>true, signInTeam:async()=>{}, signOut:async()=>{}, onAuth(){},
  members:async()=>[{email:me.email,role:'member'}],
  collections:async brand=>Object.values(db().cols).filter(c=>c.brand===brand&&!c.archived_at).map(c=>({id:c.id,name:c.name,created_at:c.created_at||null,count:Object.values(db().designs).filter(d=>(d.cols||[]).includes(c.name)).length,designs:[]})),   /* 3.50.0: archived ones left out */
  async saveDesign(o){ const d=db(); const id=o.id||o.newId||uid(); const paths=[]; const prev=o.id&&d.designs[o.id]||null;
    for(let i=0;i<(o.photos||[]).length;i++){ const p=o.photos[i]; if(!p){paths.push(null);continue;} if(p.path&&!p.blob){paths.push(p.path);continue;} const path=o.brand+'/'+id+'/photo-'+i+'-'+uid()+'.jpg'; d.files[path]=await toData(p.blob); paths.push(path); }
    if(prev) keepVersion(d,prev,o.author);   /* an update keeps the row it replaces as a version (newest 20) */
    const thumb=o.brand+'/'+id+'/'+(prev?'thumb-'+uid()+'.jpg':'thumb.jpg'); d.files[thumb]=await toData(o.thumb);
    const extra={}; if(prev) ['review','review_by','review_at','caption','hashtags','campaign_id','author'].forEach(k=>{ if(prev[k]!==undefined) extra[k]=prev[k]; }); if(o.author) extra.author=o.author; if(o.format) extra.format=o.format;
    const notags=localStorage.getItem('fakecloud-notags')==='1';   /* 3.50.0: fakecloud-notags=1 = a database from before the folders migration (no tags column) */
    if(Array.isArray(o.tags)&&!notags) extra.tags=[...new Set(o.tags.map(x=>String(x||'').trim()).filter(Boolean))]; else if(prev) extra.tags=prev.tags||[];
    const linkCols=notags&&o.tagCols&&o.tagCols.length?[...new Set([...(o.collections||[]),...o.tagCols])]:(o.collections||[]);
    d.designs[id]={tags:[],...extra,id,brand:o.brand,tool:o.tool,name:o.name,kind:o.kind,recipe:{...o.recipe,photoPaths:paths,words:recipeWords(o.recipe)},thumb_path:thumb,cols:linkCols,updated_at:new Date().toISOString()};
    if(prev) tidy(d,id);
    linkCols.forEach(n=>{ d.cols[n]=d.cols[n]||{id:n,name:n,brand:o.brand,created_at:new Date().toISOString()}; }); put(d); return id; },
  async designsNamed(brand,tool,name){ const n=String(name||'').trim(); return Object.values(db().designs).filter(d=>d.brand===brand&&d.tool===tool&&d.kind!=='template'&&String(d.name).trim()===n).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).map(d=>({id:d.id,name:d.name,kind:d.kind,updated_at:d.updated_at})); },
  async getDesign(id){ const x=db().designs[id]; if(!x) throw new Error('not found'); return {tags:[],...x,collectionNames:x.cols,collectionList:(x.cols||[]).map(n=>({name:n,created_at:(db().cols[n]||{}).created_at||null}))}; },
  async designWords(ids){ const all=db().designs, o={}; const walk=(n,out,d)=>{ if(!n||typeof n!=='object'||d>14) return; if(Array.isArray(n)){ n.forEach(x=>walk(x,out,d+1)); return; } if(n.on===false) return; for(const k in n){ const v=n[k]; if({photoPaths:1,imgs:1,media:1,docSite:1}[k]) continue; if((k==='text'||k==='value')&&typeof v==='string'){ const t=v.replace(/\s+/g,' ').trim(); if(t) out.add(t); } else walk(v,out,d+1); } };
    if(localStorage.getItem('fakecloud-wordcalls')!==null) localStorage.setItem('fakecloud-wordcalls',String(+localStorage.getItem('fakecloud-wordcalls')+1));
    (ids||[]).slice(0,20).forEach(id=>{ const d=all[id]; if(!d) return; const out=new Set(); walk(d.recipe,out,0); o[id]=(d.recipe&&d.recipe.words)||[...out].join(' ').slice(0,400).trim(); }); return o; },
  async designs(brand){ return Object.values(db().designs).filter(d=>d.brand===brand).map(d=>({...d,tags:d.tags||[],words:(d.recipe&&d.recipe.words)||'',collections:[...(d.cols||[])]})); },
  async download(path){ return toBlob(db().files[path]); },
  async fileUrl(p){ return db().files[p]||null; }, async fileUrls(ps){ const f=db().files, o={}; ps.forEach(p=>{ if(f[p]) o[p]=f[p]; }); return o; },
  touchUsed:async()=>{},
  /* the Saved page's actions really change the stored data (collection ids are the collection names here) */
  async renameDesign(id,name){ const d=db(); if(d.designs[id]){ d.designs[id].name=name.trim(); d.designs[id].updated_at=new Date().toISOString(); put(d); } },
  async deleteDesign(id){ const d=db(), x=d.designs[id]; if(!x) return 0; Object.keys(d.files).forEach(p=>{ if(p.startsWith(x.brand+'/'+id+'/')) delete d.files[p]; }); delete d.designs[id]; d.versions=(d.versions||[]).filter(v=>v.design_id!==id); d.comments=(d.comments||[]).filter(c=>c.design_id!==id); put(d); return 1; },
  async duplicateDesign(id,newName){ const d=db(), x=d.designs[id]; if(!x) throw new Error('not found'); const nid=uid(), thumb=x.brand+'/'+nid+'/thumb.jpg'; d.files[thumb]=d.files[x.thumb_path];
    d.designs[nid]={...x,id:nid,name:newName||(x.name+' (copy)'),thumb_path:thumb,cols:[...(x.cols||[])],tags:[...(x.tags||[])],updated_at:new Date().toISOString()}; put(d); return nid; },
  async setDesignTags(id,tags){ if(localStorage.getItem('fakecloud-notags')==='1') throw Object.assign(new Error('Tags switch on once the owner updates the database.'),{plain:true}); const d=db(); if(!d.designs[id]) return []; const t=[...new Set((tags||[]).map(x=>String(x||'').trim()).filter(Boolean))]; d.designs[id].tags=t; put(d); return t; },   /* 3.50.0 */
  async setDesignCollections(brand,id,names){ const d=db(); if(!d.designs[id]) return; d.designs[id].cols=[...names]; names.forEach(n=>{ if(!d.cols[n]) d.cols[n]={id:n,name:n,brand,created_at:new Date().toISOString()}; }); put(d); },
  async renameCollection(id,name){ const d=db(), c=d.cols[id]; if(!c) return; const n=name.trim(); delete d.cols[id]; d.cols[n]={...c,id:n,name:n}; Object.values(d.designs).forEach(x=>{ x.cols=(x.cols||[]).map(v=>v===id?n:v); }); put(d); },
  async deleteCollection(id){ const d=db(); delete d.cols[id]; Object.values(d.designs).forEach(x=>{ x.cols=(x.cols||[]).filter(v=>v!==id); }); put(d); },
  /* ---- versions (newest first), restore, cover ---- */
  async versions(id){ return vlist(db(),id).slice().reverse(); },
  async restoreVersion(id,vid,author){ const d=db(), x=d.designs[id], v=(d.versions||[]).find(q=>q.id===vid&&q.design_id===id); if(!x||!v) throw new Error('Restore: not found');
    keepVersion(d,x,author); d.designs[id]={...x,recipe:v.recipe,thumb_path:v.thumb_path,updated_at:now(),...(author?{author}:{})}; tidy(d,id); put(d); return id; },
  async setThumb(id,blob){ const d=db(), x=d.designs[id]; if(!x) throw new Error('Cover: not found'); const np=x.brand+'/'+id+'/thumb-'+uid()+'.jpg'; d.files[np]=await toData(blob); x.thumb_path=np; x.updated_at=now(); tidy(d,id); put(d); return np; },
  async setReview(id,status,by){ const d=db(), x=d.designs[id]; if(!x) return; x.review=status||null; x.review_by=status?(by||null):null; x.review_at=status?now():null; put(d); },
  async setCaption(id,caption,hashtags){ const d=db(), x=d.designs[id]; if(!x) return; x.caption=caption==null?null:String(caption); x.hashtags=hashtags||null; put(d); },
  /* ---- calendar, comments, phrases, campaigns ---- */
  async calendar(brand,r){ r=r||{}; return tbl(db(),'calendar').filter(x=>x.brand===brand&&(!r.from||x.day>=r.from)&&(!r.to||x.day<=r.to)).sort((a,b)=>(a.day+(a.at||'')).localeCompare(b.day+(b.at||''))); },
  async linkPost(id,designId){ const d=db(); const it=(d.calendar||[]).find(x=>x.id===id); if(!it||((it.design_ids||[]).length&&!it.design_ids.includes(designId))) return null; it.design_ids=[designId]; it.updated_at=new Date().toISOString(); put(d); return {...it}; },
  async saveCalendarItem(item){ const d=db(); const row=upsertRow(d,'calendar',{status:'draft',hashtags:[],design_ids:[],...item,id:item.id||uid()}); put(d); return row; },
  async deleteCalendarItem(id){ const d=db(); d.calendar=tbl(d,'calendar').filter(x=>x.id!==id); put(d); },
  async comments(id){ return tbl(db(),'comments').filter(c=>c.design_id===id); },
  async addComment(o){ const d=db(); const row={id:'c'+uid(),design_id:o.design_id,author:o.author||null,text:String(o.text||'').trim(),x:o.x==null?null:o.x,y:o.y==null?null:o.y,resolved:false,created_at:now()}; tbl(d,'comments').push(row); put(d); return row; },
  async resolveComment(id,on){ const d=db(); const c=tbl(d,'comments').find(x=>x.id===id); if(c){ c.resolved=on!==false; put(d); } },
  async phrases(brand){ return tbl(db(),'phrases').filter(x=>x.brand===brand).slice().reverse(); },
  async suggestPhrase(o){ const d=db(); const row=upsertRow(d,'phrases',{id:'p'+uid(),brand:o.brand,line:String(o.line||'').trim(),category:o.category||null,author:o.author||null,status:'suggested',approved_by:null}); put(d); return row; },
  async setPhraseStatus(id,status,by,line){ const d=db(); const x=tbl(d,'phrases').find(q=>q.id===id); if(!x) return; x.status=status; x.approved_by=status==='suggested'?null:(by||null); if(line!=null) x.line=String(line).trim(); x.updated_at=now(); put(d); },
  async campaigns(brand){ return tbl(db(),'campaigns').filter(x=>x.brand===brand).slice().reverse(); },
  async saveCampaign(c){ const d=db(); const row=upsertRow(d,'campaigns',{words:{},...c,id:c.id||'k'+uid()}); put(d); return row; },
  async deleteCampaign(id){ const d=db(); d.campaigns=tbl(d,'campaigns').filter(x=>x.id!==id); Object.values(d.designs).forEach(x=>{ if(x.campaign_id===id) x.campaign_id=null; }); d.calendar=tbl(d,'calendar').map(x=>x.campaign_id===id?{...x,campaign_id:null}:x); put(d); }
};
/* campaigns (mega w2) */
window.StudioCloud.checkUpload=async()=>{ if(localStorage.getItem('fakecloud-checkfail')) throw new Error('Upload: the server said no'); return {ms:42,kb:1.4,kbps:33}; };   // 2.67.0 Check team saving
window.StudioCloud.setCampaign=async(designId,campaignId)=>{ const d=db(); if(d.designs[designId]){ d.designs[designId].campaign_id=campaignId||null; put(d); } };
})();
/* r3-assets: team assets (flag localStorage fakecloud-noassets=1 simulates the missing table) */
(function(){
const C=window.StudioCloud, K='fakecloud';
const db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const off=()=>localStorage.getItem('fakecloud-noassets')==='1';
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);});
const tbl=d=>(d.team_assets=d.team_assets||[]);
/* localStorage fakecloud-signedout=1: this phone is not signed in to the team */
{ const out=()=>localStorage.getItem('fakecloud-signedout')==='1', se=C.session, mem=C.isMember;
  C.session=async()=>out()?null:se(); C.isMember=async()=>out()?false:mem(); C.checkMember=async()=>out()?false:C.isMember();   /* asks the current isMember, so a suite that swaps it is followed */ }
C.teamAssetsReady=async()=>!off();
C.teamAssets=async brand=>off()?[]:tbl(db()).filter(x=>x.brand===brand).slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
C.saveTeamAsset=async o=>{ const d=db(); const id='ta'+Math.random().toString(36).slice(2,10), base=o.brand+'/assets/'+id+'/', sfx=o.v?'-'+o.v:'';   /* 3.23.0: o.v = versioned names, o.extra = more files */
  d.files[base+'full'+sfx+'.png']=await toData(o.blob); if(o.prevBlob) d.files[base+'prev'+sfx+'.png']=await toData(o.prevBlob);
  for(const x of o.extra||[]){ if(x&&x.name&&x.blob) d.files[base+x.name]=await toData(x.blob); }
  const row={id,brand:o.brand,name:String(o.name||'').trim(),tags:o.tags||[],folder:o.folder||null,path:base+'full'+sfx+'.png',prev_path:o.prevBlob?base+'prev'+sfx+'.png':null,w:o.w||null,h:o.h||null,cutout:!!o.cutout,author:o.author||null,created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  tbl(d).push(row); put(d); return row; };
C.updateTeamAsset=async(id,patch)=>{ const d=db(), r=tbl(d).find(x=>x.id===id); if(!r) return; ['name','tags','folder'].forEach(k=>{ if(patch&&k in patch) r[k]=patch[k]; }); r.updated_at=new Date().toISOString(); put(d); };
C.updateTeamAssetPicture=async(row,o)=>{ const d=db(), r=tbl(d).find(x=>x.id===row.id), base=String(row.path||'').replace(/[^/]*$/,''), v=o.v||Date.now().toString(36);   /* 3.23.0 Edit picture: new files, the old ones stay */
  if(localStorage.getItem('fakecloud-assetfail')==='1') throw new Error('Team asset: offline');
  const p={path:base+'full-'+v+'.png',prev_path:o.prevBlob?base+'prev-'+v+'.png':null,w:o.w||null,h:o.h||null,cutout:!!o.cutout,updated_at:new Date().toISOString()};
  d.files[p.path]=await toData(o.blob); if(o.prevBlob) d.files[p.prev_path]=await toData(o.prevBlob); for(const x of o.extra||[]){ if(x&&x.name&&x.blob) d.files[base+x.name]=await toData(x.blob); }
  if(r) Object.assign(r,p); put(d); return p; };
C.restoreTeamAsset=async row=>{ const d=db(); d.team_assets=tbl(d).filter(x=>x.id!==row.id); const r={...row,updated_at:new Date().toISOString()}; tbl(d).push(r); put(d); return r; };
C.removeTeamAsset=async id=>{ const d=db(); d.team_assets=tbl(d).filter(x=>x.id!==id); put(d); };
})();
/* 2.4.0 Plan round: ideas, monthly KPIs, design format (localStorage fakecloud-noplan=1 simulates the missing tables) */
(function(){
const C=window.StudioCloud, K='fakecloud';
const db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const off=()=>localStorage.getItem('fakecloud-noplan')==='1', now=()=>new Date().toISOString();
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);});
const t=(d,n)=>(d[n]=d[n]||[]), uid=()=>'i'+Math.random().toString(36).slice(2,10);
const nothread=()=>localStorage.getItem('fakecloud-nothread')==='1', SW='This switches on once the owner updates the database.';
C.ideas=async brand=>off()?[]:t(db(),'ideas').filter(x=>x.brand===brand&&!x.deleted_at).slice().sort((a,b)=>(a.sort-b.sort)||String(b.created_at).localeCompare(String(a.created_at)));
C.saveIdea=async o=>{ if(off()) throw new Error('Save idea: the ideas table is not there yet'); const d=db(); const id=o.id||uid(); const row={title:'',note:'',type:'post',stage:'idea',sort:0,...o,id}; delete row.image; delete row.audio; delete row.image_path_old; delete row.audio_path_old;
  if(o.image){ const p=o.brand+'/ideas/'+id+'/pic-'+uid()+'.jpg'; d.files[p]=await toData(o.image); row.image_path=p; }
  if(o.audio){ const p=o.brand+'/ideas/'+id+'/voice-'+uid()+'.webm'; d.files[p]=await toData(o.audio); row.audio_path=p; }
  const L=t(d,'ideas'), i=L.findIndex(x=>x.id===id); const fresh=nothread()?{}:{seen_at:null,seen_by:null,deleted_at:null,deleted_by:null}; const full={...(i>=0?L[i]:{created_at:now(),...fresh}),...row,updated_at:now()}; if(i>=0) L[i]=full; else L.push(full); put(d); return full; };
C.updateIdea=async(id,patch)=>{ const d=db(), r=t(d,'ideas').find(x=>x.id===id); if(!r) throw new Error('Idea: not found'); Object.assign(r,patch,{updated_at:now()}); put(d); return r; };
const gate=()=>{ if(off()||nothread()) throw new Error(SW); };
C.ideaNotes=async brand=>off()||nothread()?[]:t(db(),'idea_notes').filter(x=>x.brand===brand&&!x.deleted_at).slice().sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
C.addIdeaNote=async o=>{ gate(); const d=db(), id=uid(); let p=null; if(o.audio){ const ty=(o.audio.type||'audio/webm').split(';')[0]; p=o.brand+'/ideas/'+o.idea_id+'/notes/'+id+(ty.includes('mp4')?'.m4a':'.webm'); d.files[p]=await toData(o.audio); }
  const row={id,brand:o.brand,idea_id:o.idea_id,author:o.author||null,body:o.body||'',audio_path:p,audio_secs:p?(o.secs||null):null,created_at:now(),deleted_at:null,deleted_by:null}; t(d,'idea_notes').push(row); put(d); return row; };
const flag=(n,id,p)=>{ gate(); const d=db(), r=t(d,n).find(x=>x.id===id); if(!r) throw new Error('Not found'); Object.assign(r,p); put(d); return r; };
C.archiveIdeaNote=async(id,by)=>flag('idea_notes',id,{deleted_at:now(),deleted_by:by||null});
C.restoreIdeaNote=async id=>flag('idea_notes',id,{deleted_at:null,deleted_by:null});
C.linkIdea=async(id,designId)=>{ const d=db(), r=t(d,'ideas').find(x=>x.id===id); if(!r||(r.design_id&&r.design_id!==designId)) return null; r.design_id=designId; if(['idea','planned','inbox'].includes(r.stage)) r.stage='progress'; r.updated_at=now(); put(d); return r; };
C.archiveIdea=async(id,by)=>flag('ideas',id,{deleted_at:now(),deleted_by:by||null});
C.restoreIdea=async id=>flag('ideas',id,{deleted_at:null,deleted_by:null});
C.deleteIdea=async(id,by)=>C.archiveIdea(id,by);
C.archivedIdeas=async brand=>off()||nothread()?{ideas:[],notes:[]}:{ideas:t(db(),'ideas').filter(x=>x.brand===brand&&x.deleted_at).sort((a,b)=>String(b.deleted_at).localeCompare(String(a.deleted_at))),notes:t(db(),'idea_notes').filter(x=>x.brand===brand&&x.deleted_at).sort((a,b)=>String(b.deleted_at).localeCompare(String(a.deleted_at)))};
C.markIdeaSeen=async(id,by)=>{ if(off()||nothread()) return; const d=db(), r=t(d,'ideas').find(x=>x.id===id); if(r&&r.seen_at===null){ r.seen_at=now(); r.seen_by=by||null; put(d); } };
C.archiveIdeaVoice=async(id,by)=>{ gate(); const d=db(), r=t(d,'ideas').find(x=>x.id===id); if(!r||!r.audio_path) return null;
  t(d,'idea_notes').push({id:uid(),brand:r.brand,idea_id:id,author:r.author||null,body:'',audio_path:r.audio_path,audio_secs:r.audio_secs||null,created_at:r.created_at,deleted_at:now(),deleted_by:by||null});
  r.audio_path=null; r.audio_secs=null; r.updated_at=now(); put(d); return r; };
C.kpiMonths=async(brand,from,to)=>off()?[]:t(db(),'kpi_months').filter(x=>x.brand===brand&&(!from||x.month>=from)&&(!to||x.month<=to)).sort((a,b)=>a.month.localeCompare(b.month));
C.saveKpiMonth=async o=>{ if(off()) throw new Error('Save goals: the table is not there yet'); const d=db(), L=t(d,'kpi_months'), i=L.findIndex(x=>x.brand===o.brand&&x.month===o.month); const row={targets:{},engagement:{},note:'',...(i>=0?L[i]:{id:uid()}),...o,updated_at:now()}; if(i>=0) L[i]=row; else L.push(row); put(d); return row; };
C.setFormat=async(id,format)=>{ const d=db(); if(d.designs[id]){ d.designs[id].format=format; put(d); } };
})();
/* bsr-insta (3.52.0): Instagram for Goals. C.client() gets functions.invoke('instagram-sync') and from() for ig_media / ig_daily.
   localStorage fakecloud-noig=1: the function and tables are not there yet (before the owner's Meta setup).
   Seed db.ig_account [{brand,ig_user_id,username,last_sync_at,...}], db.ig_media, db.ig_daily to look connected.
   Connect with the token 'badtoken-xxxxxxxxxxxxxxxx' fails with a plain message; any other token of 20+ characters connects. */
(function(){
const C=window.StudioCloud, K='fakecloud';
const db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const off=()=>localStorage.getItem('fakecloud-noig')==='1', t=(d,n)=>(d[n]=d[n]||[]), now=()=>new Date().toISOString();
function query(name){
  const f=[]; let ord=null, rng=null, one=false;
  const q={select(){ return q; }, eq(k,v){ f.push(r=>r[k]===v); return q; }, gte(k,v){ f.push(r=>String(r[k])>=String(v)); return q; }, lt(k,v){ f.push(r=>String(r[k])<String(v)); return q; },
    lte(k,v){ f.push(r=>String(r[k])<=String(v)); return q; }, in(k,vs){ f.push(r=>(vs||[]).includes(r[k])); return q; },
    order(k,o){ ord=[k,!(o&&o.ascending===false)]; return q; }, range(a,b){ rng=[a,b]; return q; }, maybeSingle(){ one=true; return q; },
    then(res,rej){ return Promise.resolve().then(()=>{
      if(off()) return {data:null,error:{message:'relation "public.'+name+'" does not exist',code:'42P01'}};
      let rows=t(db(),name).filter(r=>f.every(fn=>fn(r)));
      if(ord) rows.sort((a,b)=>(String(a[ord[0]])<String(b[ord[0]])?-1:String(a[ord[0]])>String(b[ord[0]])?1:0)*(ord[1]?1:-1));
      if(rng) rows=rows.slice(rng[0],rng[1]+1);
      return {data:one?(rows[0]||null):rows,error:null}; }).then(res,rej); } };
  return q;
}
function status(brand){ const a=t(db(),'ig_account').find(x=>x.brand===brand);
  return {ok:true,ready:true,connected:!!(a&&a.ig_user_id),username:a&&a.username||null,last_sync_at:a&&a.last_sync_at||null,last_full_sync_at:a&&a.last_full_sync_at||null,
    token_days:a&&a.token_days!=null?a.token_days:52,last_error:a&&a.last_error||null}; }
async function invoke(name,o){
  const b=(o&&o.body)||{}; if(localStorage.getItem('fakecloud-igcalls')!==null) localStorage.setItem('fakecloud-igcalls',localStorage.getItem('fakecloud-igcalls')+','+b.action);
  if(off()||name!=='instagram-sync') return {data:null,error:{name:'FunctionsHttpError',message:'Edge Function returned a non-2xx status code',context:{status:404}}};
  await new Promise(r=>setTimeout(r,+(localStorage.getItem('fakecloud-igdelay')||60)));
  const d=db(), L=t(d,'ig_account');
  if(b.action==='status') return {data:status(b.brand),error:null};
  if(b.action==='connect'){ if(/^badtoken/.test(String(b.token||''))) return {data:{ok:false,kind:'token',message:'This token did not work (it may have ended). Make a new one in Graph API Explorer and paste it again.'},error:null};
    const i=L.findIndex(x=>x.brand===b.brand), row={brand:b.brand,ig_user_id:'1784',page_id:'1001',username:'brandaccount',connected_at:now(),last_sync_at:now(),last_full_sync_at:now(),last_error:null};
    if(i>=0) L[i]={...L[i],...row}; else L.push(row); put(d); return {data:{...status(b.brand),first:{ok:true,media:0,months:[]}},error:null}; }
  if(b.action==='sync'){ const a=L.find(x=>x.brand===b.brand); if(!a||!a.ig_user_id) return {data:{ok:false,kind:'notconnected',message:'Instagram is not connected yet. The owner connects it in Goals.'},error:null};
    if(localStorage.getItem('fakecloud-igsyncfail')==='1') return {data:{ok:false,kind:'rate',message:'Instagram is busy right now. Studio tries again later by itself.'},error:null};
    a.last_sync_at=now(); a.last_full_sync_at=now(); put(d); return {data:{ok:true,media:0,months:[],status:status(b.brand)},error:null}; }
  return {data:{ok:false,message:'Unknown action.'},error:null};
}
const base=C.client;
C.client=async()=>{ const c=await base(); return Object.assign(c||{},{functions:{invoke},from:query}); };
})();
/* bsr-series (3.57.0): series + series_id on designs / calendar / ideas. localStorage fakecloud-noseries=1: the migration is not applied
   (reads give []/null, writes refuse in plain words, series_id is not stored). Seed db.series [{id,brand,name,...}] to start with some. */
(function(){
const C=window.StudioCloud, K='fakecloud';
const db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const off=()=>localStorage.getItem('fakecloud-noseries')==='1', t=(d,n)=>(d[n]=d[n]||[]), now=()=>new Date().toISOString(), uid=()=>'s'+Math.random().toString(36).slice(2,10);
const SW=()=>Object.assign(new Error('Series switch on once the owner updates the database.'),{plain:true,missing:true});
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);});
C.seriesList=async(brand,o)=>off()?[]:t(db(),'series').filter(s=>s.brand===brand&&(o&&o.all||!s.archived_at)).sort((a,b)=>(a.sort||0)-(b.sort||0)||String(a.created_at).localeCompare(String(b.created_at)));
C.getSeries=async id=>off()?null:(t(db(),'series').find(s=>s.id===id)||null);
C.saveSeries=async o=>{ if(off()) throw SW(); const d=db(), L=t(d,'series'), id=o.id||uid(), i=L.findIndex(s=>s.id===id);
  const row={sections:[],asset_refs:[],caption:{},sort:0,cover_path:null,cover_design:null,folder:null,archived_at:null,created_at:now(),...(i>=0?L[i]:{}),...o,id,updated_at:now()};
  ['sections','asset_refs'].forEach(k=>{ row[k]=[...new Set((row[k]||[]).map(String).filter(Boolean))]; });
  if(i>=0) L[i]=row; else L.push(row); put(d); return {...row}; };
C.archiveSeries=async(id,on)=>{ if(off()) throw SW(); return C.saveSeries({id,archived_at:on===false?null:now()}); };
C.seriesAddAsset=async(id,ref)=>{ const s=await C.getSeries(id); if(!s) throw SW(); return C.saveSeries({id,asset_refs:[...(s.asset_refs||[]),String(ref)]}); };
C.setSeries=async(what,id,sid)=>{ if(off()) throw SW(); const d=db(); const r=what==='design'?d.designs[id]:t(d,what==='calendar'?'calendar':'ideas').find(x=>x.id===id); if(r){ r.series_id=sid||null; put(d); } };
C.seriesItems=async(brand,sid)=>{ if(off()) return {designs:[],calendar:[],ideas:[]}; const d=db();
  return {designs:Object.values(d.designs).filter(x=>x.brand===brand&&x.series_id===sid).map(x=>({...x,tags:x.tags||[]})).sort((a,b)=>String(b.created_at||b.updated_at).localeCompare(String(a.created_at||a.updated_at))),
    calendar:t(d,'calendar').filter(x=>x.brand===brand&&x.series_id===sid).sort((a,b)=>String(a.day).localeCompare(String(b.day))),
    ideas:t(d,'ideas').filter(x=>x.brand===brand&&x.series_id===sid&&!x.deleted_at)}; };
C.seriesCover=async(brand,sid,blob)=>{ const d=db(), p=brand+'/series/'+sid+'/cover-'+uid()+'.jpg'; d.files[p]=await toData(blob); put(d); return p; };
C.seriesTemplateFrom=async(designId,sid,name)=>{ if(off()) throw SW(); const nid=await C.duplicateDesign(designId,name); const d=db(); Object.assign(d.designs[nid],{kind:'template',series_id:sid}); put(d); return nid; };
/* saveDesign keeps series_id (o.series_id, else the design's own); created_at for history order */
const save=C.saveDesign;
C.saveDesign=async o=>{ const before=o.id&&db().designs[o.id]; const id=await save(o); const d=db(), x=d.designs[id];
  if(x){ x.created_at=before&&before.created_at||x.created_at||now(); const sid=off()?null:o.series_id!==undefined?o.series_id||null:before&&before.series_id||null; if(sid) x.series_id=sid; else delete x.series_id; put(d); }
  if(localStorage.getItem('fakecloud-savecalls')!==null){ const l=JSON.parse(localStorage.getItem('fakecloud-savecalls')||'[]'); l.push({id,name:o.name,tags:o.tags,collections:o.collections,series_id:o.series_id||null,kind:o.kind}); localStorage.setItem('fakecloud-savecalls',JSON.stringify(l)); }
  return id; };
/* calendar items + ideas keep series_id (a database without the column drops it, like the real one) */
const sci=C.saveCalendarItem; C.saveCalendarItem=async item=>{ if(off()&&item&&'series_id' in item){ item={...item}; delete item.series_id; } return sci(item); };
const sid0=C.saveIdea; C.saveIdea=async o=>{ if(off()&&o&&'series_id' in o){ o={...o}; delete o.series_id; } return sid0(o); };
})();
/* bc-work: work_in_progress (table db.wip). localStorage fakecloud-nowip=1: the migration is not applied (list null, writes false).
   signedInHere: true here unless fakecloud-out=1. */
(function(){
const C=window.StudioCloud, K='fakecloud', db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
if(!C.signedInHere) C.signedInHere=()=>localStorage.getItem('fakecloud-out')!=='1';
const off=()=>localStorage.getItem('fakecloud-nowip')==='1', now=()=>new Date().toISOString(), t=d=>(d.wip=d.wip||[]);
C.wipList=async brand=>off()?null:t(db()).filter(x=>x.brand===brand&&!x.archived_at).sort((a,b)=>String(b.edited_at).localeCompare(String(a.edited_at)));
C.wipPut=async l=>{ if(off()) return false; const d=db(), T=t(d); l.forEach(r=>{ const i=T.findIndex(x=>x.id===r.id); if(i>=0) T[i]={...T[i],...r}; else T.push({...r}); }); put(d); return true; };
C.wipDone=async ids=>{ if(off()) return false; const d=db(); t(d).forEach(x=>{ if(ids.includes(x.id)) x.archived_at=now(); }); put(d); return true; };
C.wipSeen=async dev=>{ if(off()) return false; const d=db(); t(d).forEach(x=>{ if(x.device===dev) x.seen_at=now(); }); put(d); return true; };
})();
/* videos: table db.videos, their files in IndexedDB 'fakecloud-files' (too big for localStorage), also the play files of designs.
   localStorage fakecloud-novideo=1: the migration is not applied (lists [], reads null, videoSave refuses with code 'novideo', storageUse bytes null).
   fakecloud-storage=<bytes>: how much storage is used (else what the videos here add up to); fakecloud-videodelay=<ms>: a slow upload;
   fakecloud-videocalls='[]': videoSave ids are added to it. */
(function(){
const C=window.StudioCloud, K='fakecloud', db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d));
const off=()=>localStorage.getItem('fakecloud-novideo')==='1', now=()=>new Date().toISOString(), t=d=>(d.videos=d.videos||[]), GB=1073741824;
const err=(code,m)=>Object.assign(new Error(m),{plain:true,code}), NOV=()=>err('novideo','Videos can’t be kept in the team yet. They switch on once the owner updates the database.');
let op=null; const idb=()=>op=op||new Promise((res,rej)=>{ const r=indexedDB.open('fakecloud-files',1); r.onupgradeneeded=()=>r.result.createObjectStore('f'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
const file=async(m,...a)=>{ const d=await idb(); return new Promise((res,rej)=>{ const q=d.transaction('f',m==='get'?'readonly':'readwrite').objectStore('f')[m](...a); q.onsuccess=()=>res(q.result||null); q.onerror=()=>rej(q.error); }); };
const urls={}, isVid=p=>/\/videos\/|\/play-/.test(p||''), urlOf=async p=>{ if(urls[p]) return urls[p]; const b=await file('get',p); return b?urls[p]=URL.createObjectURL(b):null; };
{ const u=C.fileUrl, us=C.fileUrls, dl=C.download; C.fileUrl=async p=>isVid(p)?urlOf(p):u(p); C.fileUrls=async ps=>{ const o=await us(ps); for(const p of ps) if(isVid(p)){ const x=await urlOf(p); if(x) o[p]=x; } return o; }; C.download=async p=>isVid(p)?file('get',p):dl(p); }
const patch=(id,p)=>{ if(off()) throw NOV(); const d=db(), r=t(d).find(x=>x.id===id); if(!r) throw err('other','Couldn’t save. Try again.'); Object.assign(r,p,{updated_at:now()}); put(d); return {...r}; };
C.videoGet=async id=>off()?null:t(db()).find(x=>x.id===id)||null;
C.videoList=async(brand,o)=>off()?[]:t(db()).filter(x=>x.brand===brand&&(!(o&&o.library)||x.library)&&(o&&o.archived?!!x.archived_at:!x.archived_at)).reverse();
C.videoLibrary=async(id,on,x)=>{ x=x||{}; const p={library:on!==false}; if(on!==false) p.archived_at=null; if(x.name!=null) p.name=String(x.name).trim(); if(x.tags) p.tags=x.tags; if(x.author) p.author=x.author; return patch(id,p); };
C.videoArchive=async id=>patch(id,{archived_at:now()}); C.videoRestore=async id=>patch(id,{archived_at:null});
C.storageUse=async()=>{ if(off()) return {bytes:null,videoBytes:null,videos:null,limit:GB}; const l=t(db()), v=l.reduce((s,x)=>s+(x.bytes||0),0), set=localStorage.getItem('fakecloud-storage'); return {bytes:set!=null?+set:v,videoBytes:v,videos:l.length,limit:GB}; };
C.videoSave=async o=>{ if(off()) throw NOV(); const lib=o.library?(typeof o.library==='object'?o.library:{}):null, m=o.meta||{};
  if(localStorage.getItem('fakecloud-videocalls')!==null) localStorage.setItem('fakecloud-videocalls',JSON.stringify([...JSON.parse(localStorage.getItem('fakecloud-videocalls')||'[]'),o.id]));
  const have=await C.videoGet(o.id); if(have) return lib&&(!have.library||have.archived_at)?C.videoLibrary(o.id,true,lib):have;
  const u=await C.storageUse(); if(u.bytes+o.blob.size>u.limit*.97) throw err('full','The team storage is almost full, so this video was not sent. It stays on this device. See Settings.');
  const dir=o.brand+'/videos/'+o.id+'/', T=o.blob.size, wait=+(localStorage.getItem('fakecloud-videodelay')||0);
  for(let i=1;i<=4;i++){ if(wait) await new Promise(r=>setTimeout(r,wait/4)); if(o.signal&&o.signal.aborted) throw Object.assign(new Error('Stopped'),{name:'AbortError'}); if(o.onProgress) o.onProgress({pct:i/4,sent:T*i/4,total:T}); }
  await file('put',o.blob,dir+'orig'); if(o.proxy) await file('put',o.proxy,dir+'proxy.mp4'); if(o.poster) await file('put',o.poster,dir+'poster.jpg');
  const d=db(), row={id:o.id,brand:o.brand,name:lib&&lib.name||m.name||null,w:m.w||null,h:m.h||null,dur:m.dur||null,fps:m.fps||null,audio:!!m.audio,bytes:T,parts:Math.ceil(T/20971520),part_key:'fake',part_type:o.blob.type||'video/mp4',
    proxy_path:o.proxy?dir+'proxy.mp4':null,poster_path:o.poster?dir+'poster.jpg':null,reduced:!!(m.reduced||o.reduced),library:!!lib,tags:lib&&lib.tags||[],author:(lib&&lib.author)||o.author||null,archived_at:null,created_at:now(),updated_at:now()};
  t(d).push(row); put(d); return {...row}; };
C.videoProxyUrl=async id=>{ const r=await C.videoGet(id); return r&&r.proxy_path?urlOf(r.proxy_path):null; };
C.videoProxy=async id=>{ const r=await C.videoGet(id); return r&&r.proxy_path?file('get',r.proxy_path):null; };
C.videoOriginal=async(id,o)=>{ const r=await C.videoGet(id); if(!r) return null; if(o&&o.onProgress) o.onProgress({pct:1,got:r.bytes,total:r.bytes}); return file('get',r.brand+'/videos/'+id+'/orig'); };
/* designs: o.play {blob,dur,w,h} becomes recipe.video={path,dur,w,h}, listed as d.video, copied by Duplicate */
const save=C.saveDesign, dup=C.duplicateDesign, list=C.designs;
C.saveDesign=async o=>{ const id=await save(o); const base=o.brand+'/'+id+'/', had=o.recipe&&o.recipe.video; if(!o.play&&!had) return id; let v=!o.play&&had&&String(had.path||'').startsWith(base)?had:null;
  if(o.play&&o.play.blob&&localStorage.getItem('fakecloud-playfail')!=='1'){ const p=base+'play-'+Math.random().toString(36).slice(2,10)+'.mp4'; await file('put',o.play.blob,p); v={path:p,dur:o.play.dur||null,w:o.play.w||null,h:o.play.h||null}; }
  const d=db(), r=d.designs[id].recipe; if(v) r.video=v; else delete r.video; put(d); return id; };
C.duplicateDesign=async(id,n)=>{ const nid=await dup(id,n), d=db(), x=d.designs[nid], v=x&&x.recipe&&x.recipe.video; if(v&&v.path){ const p=x.brand+'/'+nid+'/'+v.path.split('/').pop(), b=await file('get',v.path); x.recipe={...x.recipe}; if(b){ await file('put',b,p); x.recipe.video={...v,path:p}; } else delete x.recipe.video; put(d); } return nid; };
C.designs=async b=>(await list(b)).map(d=>({...d,video:d.recipe&&d.recipe.video||null}));
if(C.seriesItems){ const si=C.seriesItems; C.seriesItems=async(...a)=>{ const r=await si(...a); r.designs=(r.designs||[]).map(d=>({...d,video:d.recipe&&d.recipe.video||null})); return r; }; }
})();
/* brand guide (4.0): localStorage fakecloud-noguide=1: the migration is not applied. fakecloud-guidefail=1: a save fails at the network. Seed db.brand_guide [{brand,section,data,updated_by,updated_at}]. */
(function(){
const C=window.StudioCloud, K='fakecloud', db=()=>JSON.parse(localStorage.getItem(K)||'{"designs":{},"files":{},"cols":{}}'), put=d=>localStorage.setItem(K,JSON.stringify(d)), t=(d,n)=>(d[n]=d[n]||[]);
const off=()=>localStorage.getItem('fakecloud-noguide')==='1', net=()=>{ if(navigator.onLine===false||localStorage.getItem('fakecloud-guidefail')==='1') throw Object.assign(new Error('No connection. Check your internet and try again.'),{plain:true,code:'net',offline:true}); };
let last=0; const stamp=()=>{ last=Math.max(Date.now(),last+1); return new Date(last).toISOString(); };
C.guideSections=async brand=>{ net(); return off()?Object.assign([],{off:true}):t(db(),'brand_guide').filter(r=>r.brand===brand); };
C.guideSave=async o=>{ net(); if(off()) throw Object.assign(new Error('Editing the brand kit switches on once the owner updates the database.'),{plain:true,missing:true});
  const d=db(), L=t(d,'brand_guide'), r=L.find(x=>x.brand===o.brand&&x.section===o.section), v={data:o.data||null,updated_by:o.by||null};
  if((r&&r.updated_at||null)!==(o.was||null)) throw Object.assign(new Error('Someone else changed this part after you opened it.'),{plain:true,code:'conflict',row:r||null});
  if(!r){ const n={id:'g'+Math.random().toString(36).slice(2),brand:o.brand,section:o.section,...v,created_at:stamp()}; n.updated_at=n.created_at; L.push(n); put(d); return {...n}; }
  if(JSON.stringify(r.data)===JSON.stringify(v.data)) return {...r};
  const V=t(d,'brand_guide_versions'); V.push({id:V.length+1,brand:r.brand,section:r.section,data:r.data,updated_by:r.updated_by,updated_at:r.updated_at,replaced_at:stamp()}); Object.assign(r,v,{updated_at:stamp()}); put(d); return {...r}; };
C.guideVersions=async(brand,section)=>{ net(); return off()?[]:t(db(),'brand_guide_versions').filter(r=>r.brand===brand&&r.section===section).reverse(); };
})();
