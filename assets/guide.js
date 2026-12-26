/* Studio brand guide (4.0): the data behind the Brand kit page, its editor and the PDF guideline. No screen of its own. Brand-agnostic.
   Lazy: Studio.lazy('guide') → window.StudioGuide. Contract and format: studio-notes/brand-guide.md.
   Starting content: brands/<id>/guide.js (Studio.registerGuide), named by the kit key `guide`. The team's edits: one row per section in the cloud
   (table brand_guide), kept on this device (localStorage studio:guide:<brand>) so the page opens at once and works offline.
   load({brand,cloud,fresh}) → {title,subtitle,cover,sections,edited,stamps,updatedAt,updatedBy,online,state}  (fresh: wait for the team's newest, up to 8 s)
     state: 'team' = read from the team just now · 'cache' = what this device has · 'signedout' · 'offline' · 'off' (the database has no table yet)
   onChange(fn(guide)) → stop()   ·   starting(id) → the section as it ships   ·   hexes(section) → its colours [{name,hex}]
   saveSection(section,{was,by}) / resetSection(id,{was}) → {was:<new stamp>, undo()}   (was = guide.stamps[id] when the edit began)
     a newer team version is never overwritten: an error with code 'conflict' and .row {data,updated_by,updated_at}; save again with was = .row.updated_at
   guide.news[id]: Studio has a newer original for a section the team changed · keepOurs(id): hide that hint on this device
   versions(id) → [{id,at,by,data}] newest first · restore(id,versionId)   ·   printable(guide) → a copy without drafts, hidden and empty blocks
   pic(ref,{brand,cloud,want:'screen'|'print',px}) → {url,w,h,alpha,source} | null */
(function(){
'use strict';
const S=()=>window.Studio||{}, L=()=>S().lab||{};
const COVER='_cover';   // the title page is edited like a section: {id:'_cover',title,subtitle,pics}
const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
const G={}, subs=new Set(); let last=null;
const KEY=b=>'studio:guide:'+b;
/* ---------- one gate for everything that did not ship with Studio (rows of the cloud, the copy on this device, earlier versions) ----------
   The page, the editor and the PDF only ever see what comes out of here: the right shapes, plain texts, real colours, weights and font names, and
   clean relative picture paths. Anything odd is left out (the database keeps it in the history); a part of a type this Studio does not know stays. */
const arr=v=>Array.isArray(v)?v:[], obj=v=>v&&typeof v==='object'&&!Array.isArray(v), word=v=>typeof v==='string'?v:typeof v==='number'&&isFinite(v)?String(v):'';
const ID=/^[\w.:-]{1,80}$/, okPath=v=>typeof v==='string'&&v.length<300&&/^[\p{L}\p{N}_-][\p{L}\p{N}_ .\/-]*\.(png|jpe?g|webp|gif|svg)$/iu.test(v)&&!/\.\.|\/\//.test(v), okHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const okFam=v=>typeof v==='string'&&/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,59}$/u.test(v), okWt=v=>/^\d{1,4}$/.test(String(v))&&+v>=1&&+v<=1000;
function cleanRef(r){ if(!obj(r)) return null; const o={}; ['asset','design','team'].forEach(k=>{ if(typeof r[k]==='string'&&ID.test(r[k])) o[k]=r[k]; }); ['file','path'].forEach(k=>{ if(okPath(r[k])) o[k]=r[k]; }); return Object.keys(o).length?o:null; }
const TEXT=['id','type','title','lead','subtitle','text','note','t','d','label','use','name','role','sample','say','not','why','line','look'], NUM=['ratio','print','screen','share','size','w','h','top','bottom'], FLAG=['ok','hide','draft','circle'], HEX=['hex','ground','tint'];
function cleanObj(x,plainItems){ const o={}; Object.keys(x).forEach(k=>{ const v=x[k];
    if(TEXT.includes(k)) o[k]=word(v); else if(NUM.includes(k)){ if(v!==''&&v!=null&&isFinite(+v)&&typeof v!=='object') o[k]=+v; } else if(FLAG.includes(k)) o[k]=v===true;
    else if(HEX.includes(k)){ if(okHex(v)) o[k]=v; else if(k==='hex') o[k]=''; } else if(k==='wt') o[k]=okWt(v)?v:''; else if(k==='family') o[k]=okFam(v)?v:''; else if(k==='kind'||k==='layout'){ if(typeof v==='string'&&/^[a-z]{1,20}$/.test(v)) o[k]=v; }
    else if(k==='pic') o[k]=cleanRef(v); else if(k==='pics') o[k]=arr(v).map(cleanRef).filter(Boolean); else if(k==='items') o[k]=arr(v).map(i=>typeof i==='string'?(plainItems?i:null):obj(i)?plainItems?word(i.t):cleanObj(i):null).filter(i=>i!=null); });
  FLAG.forEach(k=>{ if(k!=='ok'&&o[k]===false) delete o[k]; }); return o; }
const LISTS=['points','logos','misuse','colours','rules','fonts','scale','pictures','words','swaps','series','formats','checklist'], KNOWN=LISTS.concat('quote','text','clearspace','minsize');
function cleanBlock(b){ if(!obj(b)||typeof b.type!=='string') return null; if(obj(b._raw)&&KNOWN.includes(b.type)) b={...b._raw,type:b.type}; if(!KNOWN.includes(b.type)) return {...cleanObj({id:b.id,title:b.title,text:b.text,hide:b.hide}),type:b.type,_raw:b._raw||b};   // kept whole for a newer Studio, only its title and text are ever shown
  const o=cleanObj(b,b.type==='words'||b.type==='checklist'); if(LISTS.includes(b.type)&&!o.items) o.items=[]; return o; }
function cleanSection(d){ if(!obj(d)) return null; const o=cleanObj({id:d.id,title:d.title,lead:d.lead,subtitle:d.subtitle,hide:d.hide,draft:d.draft,...('pics' in d?{pics:d.pics}:{})}); ['title','lead','subtitle'].forEach(k=>{ if(!(k in d)) delete o[k]; }); if('blocks' in d||!('pics' in d)) o.blocks=arr(d.blocks).map(cleanBlock).filter(Boolean); if(typeof d._base==='string'&&/^[a-z0-9]{1,20}$/.test(d._base)) o._base=d._base; return o; }
function cleanRow(r){ if(!obj(r)||typeof r.section!=='string'||!/^[\w-]{1,60}$/.test(r.section)) return null; return {section:r.section,data:cleanSection(r.data),updated_by:word(r.updated_by)||null,updated_at:word(r.updated_at)||null}; }
const cleanRows=l=>arr(l).map(cleanRow).filter(Boolean);
const slot=id=>G[id]||(G[id]={id,base:null,rows:readCache(id),state:'cache',busy:null,rev:0});
function readCache(id){ try{ const v=JSON.parse(localStorage.getItem(KEY(id))||'null'); return cleanRows(v&&v.rows); }catch(_){ return []; } }
function writeCache(g){ try{ localStorage.setItem(KEY(g.id),JSON.stringify({at:Date.now(),rows:g.rows})); }catch(_){} if(S().guideColours) try{ S().guideColours(g.id,g.rows); }catch(_){} }
const kitOf=b=>b&&typeof b==='object'?b:(L().brand&&L().brand())||null;
async function cloudOf(c){ try{ if(typeof c==='function') return await c(); if(c) return c; if(window.StudioCloud) return window.StudioCloud; return L().cloud?await L().cloud():null; }catch(_){ return null; } }
const by=()=>{ try{ return (window.StudioWho&&StudioWho.author&&StudioWho.author())||(JSON.parse(localStorage.getItem('studio:who')||'{}').name||'').trim()||null; }catch(_){ return null; } };

/* ---------- the guide ---------- */
/* a brand kit with no guide yet: a small one made from the kit itself (logo, colours, fonts); it can be edited like any other */
function fromKit(B){ const C=B.colors||{}, F=B.fonts||{}, hex=v=>/^#[0-9a-f]{6}$/i.test(v||''), out=[], P=B.phrases||{}, line=[].concat(P.headlines||[],...Object.values(P)).find(x=>typeof x==='string'&&x.trim())||B.name||'';
  const logo=(B.assets||[]).find(a=>a.file===B.logo), lp=logo?{asset:logo.id}:B.logo?{file:B.logo}:null, night=hex(C.ink)?C.ink:'#111111';
  if(lp) out.push({id:'logo',title:'Logo',lead:'',blocks:[{id:'lo-1',type:'logos',items:[{pic:lp,label:'On light',ground:hex(C.paper)?C.paper:'#FFFFFF'},{pic:lp,label:'On dark',ground:night,tint:'#FFFFFF'}]}]});
  const pal=(B.palette&&B.palette.length?B.palette.filter(c=>!c.team):Object.entries(C).map(([k,v])=>({name:k.charAt(0).toUpperCase()+k.slice(1),hex:v}))).filter(c=>hex(c.hex)); if(pal.length) out.push({id:'colours',title:'Colours',lead:'',blocks:[{id:'co-1',type:'colours',items:pal.map(c=>({name:c.name,hex:c.hex}))}]});
  const seen={}, fonts=[]; const add=(f,l,w)=>{ if(f&&!seen[f]){ seen[f]=1; fonts.push({family:f,role:l||'',sample:line,wt:w||''}); } }; (F.choices||[]).forEach(c=>add(c.family,c.label===c.family?'':c.label,c.wt)); add(F.display,'Headlines'); add(F.body,'Text'); add(F.latin); if(fonts.length) out.push({id:'type',title:'Fonts',lead:'',blocks:[{id:'ty-1',type:'fonts',items:fonts}]});
  return {v:1,brand:B.id,title:'Brand guidelines',subtitle:B.name||'',sections:out}; }
async function base(B){ const g=slot(B.id); if(g.base) return g.base; if(!B.guide) return g.base=fromKit(B);
  if(!S().guideBase||!S().guideBase(B.id)) await S().loadScript((B.base||'')+B.guide);
  const x=S().guideBase&&S().guideBase(B.id); return x?(g.base=x):{sections:[]}; }
function compose(g){ const b=g.base||{sections:[]}, row={}; g.rows.forEach(r=>{ row[r.section]=r; });
  const out=copy({title:b.title||'Brand guidelines',subtitle:b.subtitle||'',cover:b.cover||null,picsAt:b.picsAt||null}), live=r=>r&&r.data&&typeof r.data==='object';
  out.sections=(b.sections||[]).map(s=>live(row[s.id])?{...copy(row[s.id].data),id:s.id}:copy(s));
  g.rows.forEach(r=>{ if(live(r)&&r.section!==COVER&&!(b.sections||[]).some(s=>s.id===r.section)) out.sections.push({...copy(r.data),id:r.section}); });
  if(live(row[COVER])){ const c=row[COVER].data; if(c.title) out.title=c.title; out.subtitle=c.subtitle||''; out.cover={...(out.cover||{}),pics:copy(c.pics||[])}; }
  out.edited={}; out.stamps={}; out.news={}; out.updatedAt=null; out.updatedBy=null;
  g.rows.forEach(r=>{ out.stamps[r.section]=r.updated_at; if(live(r)) out.edited[r.section]={by:r.updated_by||null,at:r.updated_at}; if(!out.updatedAt||String(r.updated_at)>String(out.updatedAt)){ out.updatedAt=r.updated_at; out.updatedBy=r.updated_by||null; } });
  (b.sections||[]).forEach(s=>{ const r=row[s.id], k=live(r)&&r.data._base; if(k&&k!==mark(s)&&seen(g.id,s.id)!==mark(s)) out.news[s.id]=true; });   // Studio brought a newer original since the team's edit began
  out.state=g.state; out.online=g.state==='team'; out.brand=g.id; return out; }
const tell=g=>{ const x=compose(g); subs.forEach(f=>{ try{ f(x); }catch(e){ console.warn(e); } }); };
/* rev: a save that happens while the team's rows are on their way makes that answer old, so it is not used */
function refresh(g,cloud){ if(g.busy) return g.busy;
  return g.busy=(async()=>{ const was=g.state, sig=JSON.stringify(g.rows), rev=g.rev; let changed=false;
    try{ const C=await cloudOf(cloud); if(!C||!C.guideSections) g.state='offline';
      else if(!(await C.session())) g.state='signedout';
      else { const l=await C.guideSections(g.id); if(g.rev!==rev) g.state='team'; else if(l.off) g.state='off'; else { g.state='team'; g.rows=cleanRows(l); changed=JSON.stringify(g.rows)!==sig; writeCache(g); } } }
    catch(_){ g.state='offline'; }
    g.busy=null; if(changed||was!==g.state) tell(g); })(); }
async function load(o){ o=o||{}; const B=kitOf(o.brand); if(!B) throw new Error('No brand kit'); const g=slot(B.id); last={brand:B,cloud:o.cloud}; g.cloud=o.cloud||g.cloud;
  await base(B); const p=refresh(g,g.cloud); let late=false; if(o.fresh) await Promise.race([p,new Promise(r=>setTimeout(()=>{ late=true; r(); },8000))]);
  const out=compose(g); if(late&&g.busy){ out.state='cache'; out.online=false; } return out; }
const onChange=fn=>{ subs.add(fn); return ()=>subs.delete(fn); };
const cur=()=>{ if(!last) throw new Error('Open the brand kit first.'); return slot(last.brand.id); };
const starting=id=>{ const g=cur(), b=g.base||{}; if(id===COVER) return {id:COVER,title:b.title||'',subtitle:b.subtitle||'',pics:copy(b.cover&&b.cover.pics||[])}; return copy((b.sections||[]).find(s=>s.id===id)||null); };

/* ---------- saving (one section at a time; the database keeps every earlier version) ---------- */
const plain=v=>Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k,x])=>k[0]!=='_'&&x!==undefined).map(([k,x])=>[k,plain(x)])):v;
const flat=v=>Array.isArray(v)?v.map(flat):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,flat(v[k])])):v;   // the database gives an object's keys back in its own order
/* a short mark of a section as it ships: kept with the team's version (_base), to notice when Studio brings a newer original */
function mark(s){ const t=JSON.stringify(flat(s||null)); let a=5381, b=52711; for(let i=0;i<t.length;i++){ const c=t.charCodeAt(i); a=(a*33^c)>>>0; b=(b*31^c)>>>0; } return a.toString(36)+b.toString(36); }
const SEEN=(b,id)=>'studio:guideSeen:'+b+':'+id, seen=(b,id)=>{ try{ return localStorage.getItem(SEEN(b,id)); }catch(_){ return null; } };
function keepOurs(id){ const g=cur(), s=((g.base||{}).sections||[]).find(x=>x.id===id); try{ localStorage.setItem(SEEN(g.id,id),mark(s)); }catch(_){} tell(g); }   // the hint goes on this device; the team's version stays as it is
const same=(a,b)=>JSON.stringify(flat(a||null))===JSON.stringify(flat(b||null));
async function write(id,data,o){ o=o||{}; const g=cur(), C=await cloudOf(g.cloud); if(!C||!C.guideSave) throw Object.assign(new Error('No connection. Check your internet and try again.'),{plain:true,code:'net'});
  const old=g.rows.find(r=>r.section===id), before=old?copy(old.data):null, was='was' in o?o.was||null:old?old.updated_at:null; let row;
  try{ row=await C.guideSave({brand:g.id,section:id,data,by:o.by||by(),was}); }
  catch(e){ if(e&&e.code==='conflict'&&e.row) e.row={...e.row,...cleanRow({...e.row,section:id})}; if(e&&e.code==='conflict'&&e.row&&same(plain(e.row.data),plain(data))) row=e.row;   // it was saved, only the answer got lost
    else { if(e&&e.code==='conflict'&&e.row) put(g,e.row,true); throw e; } }
  put(g,row); return {was:row.updated_at,undo:()=>write(id,before&&raw(before),{was:row.updated_at})}; }
function put(g,row){ g.rev++; const r=cleanRow(row), i=g.rows.findIndex(x=>x.section===r.section); if(i>=0) g.rows[i]=r; else g.rows.push(r); g.state='team'; writeCache(g); tell(g); }
/* a part made by a newer Studio goes back exactly as it was (_raw); _base stays the original the team first started from */
const whole=s=>({...s,blocks:s.blocks&&s.blocks.map(b=>b&&b._raw?{...b._raw,...(b.hide?{hide:true}:{hide:undefined})}:b)});
const saveSection=(s,o)=>{ const g=cur(), old=g.rows.find(r=>r.section===s.id), b0=old&&old.data?old.data._base:s.id===COVER?null:mark(((g.base||{}).sections||[]).find(x=>x.id===s.id)); return write(s.id,{...plain(whole(s)),id:s.id,...(b0?{_base:b0}:{})},o); };
const raw=d=>({...whole(d)});
const resetSection=(id,o)=>write(id,null,o);
async function versions(id){ const g=cur(), C=await cloudOf(g.cloud); if(!C||!C.guideVersions) return []; return (await C.guideVersions(g.id,id)).map(v=>({id:v.id,at:v.updated_at,by:word(v.updated_by)||null,data:cleanSection(v.data)})); }
async function restore(id,vid,o){ const v=(await versions(id)).find(x=>String(x.id)===String(vid)); if(!v) throw new Error('That version could not be read. Try again.'); return write(id,v.data&&raw(v.data),o); }

/* ---------- what a block holds ---------- */
const has=v=>typeof v==='string'?!!v.trim():v!=null;
const refOk=r=>!!(r&&(r.asset||r.file||r.design||r.team||r.path));
const ITEM={points:i=>has(i.t)||has(i.d),rules:i=>has(i.t),swaps:i=>has(i.say)||has(i.not),logos:i=>refOk(i.pic),pictures:i=>refOk(i.pic),misuse:i=>has(i.label),colours:i=>/^#[0-9a-f]{6}$/i.test(i.hex||''),fonts:i=>has(i.family),scale:i=>has(i.sample),
  words:i=>has(i),series:i=>has(i.name),formats:i=>+i.w>0&&+i.h>0,checklist:i=>has(i)};
function printable(guide){ const g=copy(guide); g.sections=arr(g.sections).map(cleanSection).filter(Boolean); if(g.cover) g.cover={...g.cover,pics:arr(g.cover.pics).map(cleanRef).filter(Boolean)};
  g.sections=g.sections.filter(s=>!s.draft&&!s.hide).map(s=>({...s,blocks:(s.blocks||[]).filter(b=>b&&!b.draft&&!b.hide).map(b=>{ if(!Array.isArray(b.items)) return b; const ok=ITEM[b.type]||(()=>true);
      return {...b,items:b.items.filter(i=>i!=null&&!i.draft&&!i.hide&&ok(i)).map(i=>Array.isArray(i.pics)?{...i,pics:i.pics.filter(refOk)}:i)}; })
    .filter(b=>Array.isArray(b.items)?b.items.length:refOk(b.pic)||has(b.text)||has(b.title))})).filter(s=>s.blocks.length);
  return g; }
const hexes=s=>{ const out=[]; ((s&&s.blocks)||[]).forEach(b=>{ if(b&&b.type==='colours'&&!b.hide) (b.items||[]).forEach(c=>{ if(c&&!c.hide&&/^#[0-9a-f]{6}$/i.test(c.hex||'')) out.push({name:String(c.name||c.hex),hex:c.hex.toUpperCase()}); }); }); return out; };

/* ---------- pictures ---------- */
const mem=new Map(), QN=2; let running=0; const queue=[];
const turn=fn=>new Promise((res,rej)=>{ const go=()=>{ running++; Promise.resolve().then(fn).then(res,rej).finally(()=>{ running--; const n=queue.shift(); if(n) n(); }); }; if(running<QN) go(); else queue.push(go); });
const loadImg=(src,cors)=>new Promise((res,rej)=>{ const i=new Image(); if(cors) i.crossOrigin='anonymous'; i.onload=()=>res(i); i.onerror=()=>rej(new Error('picture')); i.src=src; });
function seeThrough(img){ try{ const c=document.createElement('canvas'); c.width=c.height=24; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,24,24); const d=x.getImageData(0,0,24,24).data; for(let i=3;i<d.length;i+=4) if(d[i]<250) return true; }catch(_){} return false; }
const toBlob=(c,type,q)=>L().canvasBlob?L().canvasBlob(c,type,q):new Promise(r=>c.toBlob(r,type,q));
/* a picture no larger than it has to be: a page of full-size drawings would take hundreds of MB on a phone */
async function fit(url,px,o){ o=o||{}; const img=await loadImg(url), w=img.naturalWidth, h=img.naturalHeight, long=Math.max(w,h), alpha=/\.jpe?g($|\?)/i.test(url)||o.jpg?false:seeThrough(img);
  if(!px||long<=px*1.35) return {url,w,h,alpha,blob:null};
  const k=px/long, c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
  let src=img; if(k<.5&&L().stepDown) try{ src=L().stepDown(img,c.width,c.height); }catch(_){ src=img; }
  const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,c.width,c.height);
  const b=await toBlob(c,alpha?'image/png':'image/jpeg',.88); if(!b) return {url,w,h,alpha,blob:null};
  return {url:URL.createObjectURL(b),w:c.width,h:c.height,alpha,blob:b}; }
const step=px=>{ const n=+px||1200; return [320,640,1000,1600,2400,3200,4000].find(v=>v>=n)||4000; };
const idb=()=>L().idb||{get:async()=>null,put:async()=>null,del:async()=>null};
const urlOf=b=>URL.createObjectURL(b);
async function fromBlob(b,source,x){ const url=urlOf(b), i=await loadImg(url); return {url,w:i.naturalWidth,h:i.naturalHeight,alpha:/jpe?g/.test(b.type)?false:seeThrough(i),source,...(x||{})}; }

const shipped=(B,file,px,source)=>turn(async()=>{ const r=await fit(B.base+file,step(px)); return {url:r.url,w:r.w,h:r.h,alpha:r.alpha,source}; });
async function assetPic(B,id,o){ const a=(B.assets||[]).find(x=>x.id===id)||(B.aliases&&B.aliases[id]&&(B.assets||[]).find(x=>x.id===B.aliases[id])); if(!a||!a.file) return null;
  if(o.want!=='print'&&a.prev){ try{ const i=await loadImg(B.base+a.prev); if(Math.max(i.naturalWidth,i.naturalHeight)>=(+o.px||1200)*.9) return {url:B.base+a.prev,w:i.naturalWidth,h:i.naturalHeight,alpha:seeThrough(i),source:'asset'}; }catch(_){} }
  /* the guide's own middle-size copies (guide.js `views`): the original of a drawing or a can can be 1 to 6 MB, far too much for a page on a phone */
  const V=(slot(B.id).base||{}).views; if(o.want!=='print'&&V&&arr(V.ids).includes(a.id)&&(+o.px||1200)<=1000) try{ const u=B.base+V.dir+a.id+'.webp', i=await loadImg(u); return {url:u,w:i.naturalWidth,h:i.naturalHeight,alpha:seeThrough(i),source:'asset'}; }catch(_){}
  return shipped(B,a.file,o.px,'asset'); }

/* a team picture (or a file in the team's storage): the bytes stay on this device, so the page still shows it with no signal */
async function teamPic(B,ref,o){ const C=await cloudOf(o.cloud); let path=ref.path||null; const n=step(o.px), K=p=>'guide:pic:'+p+':'+n;
  if(ref.team&&C&&C.teamAssets){ try{ if(!teamPic.at||Date.now()-teamPic.at>60000||teamPic.b!==B.id){ teamPic.l=(await C.session())?C.teamAssets(B.id):Promise.resolve([]); teamPic.at=Date.now(); teamPic.b=B.id; } const r=(await teamPic.l).find(x=>x.id===ref.team); if(r) path=r.path; }catch(_){ teamPic.at=0; } }
  if(!path) return null;
  const kept=await idb().get(K(path)); if(kept) try{ return await fromBlob(kept,'team'); }catch(_){}
  if(!C||!C.download||!(await C.session())) return null;
  return turn(async()=>{ const u=urlOf(await C.download(path)), r=await fit(u,n); const b=r.blob||await (await fetch(u)).blob(); idb().put(K(path),b); return {url:r.url,w:r.w,h:r.h,alpha:r.alpha,source:'team'}; }); }

/* a saved design: drawn by Studio's own renderer (the same picture as Save), kept on this device until the design changes. Never writes to the design.
   On the page the shipped copy (or the design's cover) shows at once; the full picture is made when it is needed large. */
let dl=null;
async function designRow(B,C,id){ if(!dl||dl.b!==B.id||Date.now()-dl.at>60000) dl={b:B.id,at:Date.now(),l:C.designs(B.id).catch(()=>{ dl=null; return []; })}; return (await dl.l).find(d=>d.id===id||(id.length>=8&&d.id.startsWith(id)))||null; }
const RKEY=id=>'guide:design:'+id;
let drawing=Promise.resolve();
function drawDesign(row,px,ms){ const job=async()=>{ const have=await idb().get(RKEY(row.id)); if(have&&have.at===row.updated_at&&have.px>=px) return have.blob;
    const R=await S().lazy('render'), stop={now:false}; let t=0;
    const res=await Promise.race([R.design(row,stop,px>2000?2:1,null,{still:true}).catch(()=>null),new Promise(r=>{ t=setTimeout(()=>{ stop.now=true; r(null); },ms||45000); })]); clearTimeout(t);
    const p=res&&res.out&&res.out[0]; if(!p||!p.blob) return null;
    const u=urlOf(p.blob), r=await fit(u,px,{jpg:true}); let b=r.blob;
    if(!b){ const i=await loadImg(u), c=document.createElement('canvas'); c.width=i.naturalWidth; c.height=i.naturalHeight; c.getContext('2d').drawImage(i,0,0); b=await toBlob(c,'image/jpeg',.9); }
    URL.revokeObjectURL(u); if(b) idb().put(RKEY(row.id),{at:row.updated_at,px,blob:b}); return b; };
  return drawing=drawing.then(job,job); }   // one hidden page at a time
async function designPic(B,ref,o,guide){ const C=await cloudOf(o.cloud), px=step(o.px); let row=null; const file=ref.file;
  try{ if(C&&C.designs&&(await C.session())) row=await designRow(B,C,String(ref.design)); }catch(_){}
  const fresh=!row||!guide||!guide.picsAt||String(row.updated_at)<=String(guide.picsAt);   // the shipped copy is of the design as it is now
  if(row){ const have=await idb().get(RKEY(row.id)); if(have&&have.at===row.updated_at&&(have.px>=px||o.want!=='print'&&have.px>=px*.6)) return fromBlob(have.blob,'design');
    if(file&&fresh&&o.want==='print'){ const f=await shipped(B,file,o.px,'file').catch(()=>null); if(f&&Math.max(f.w,f.h)>=(+o.px||1200)*.9) return f; }   // already sharp enough: no need to draw it again
    if(o.want==='print'||px>1000){ const b=await drawDesign(row,px,o.ms); if(b) return fromBlob(b,'design'); }
    else if(!(file&&fresh)&&row.thumb_path){ const u=await C.fileUrl(row.thumb_path).catch(()=>null); if(u) try{ const i=await loadImg(u); return {url:u,w:i.naturalWidth,h:i.naturalHeight,alpha:false,source:'cover'}; }catch(_){} } }
  else if(!file){ const have=await findKept(ref.design); if(have) return fromBlob(have.blob,'design'); }
  return file?shipped(B,file,o.px,'file').catch(()=>null):null; }
const findKept=id=>String(id).length>8?idb().get(RKEY(id)):Promise.resolve(null);
async function pic(ref,o){ o=o||{}; ref=cleanRef(ref); if(!refOk(ref)) return null; const B=kitOf(o.brand); if(!B) return null; const g=slot(B.id); if(!o.cloud) o={...o,cloud:g.cloud};
  const k=B.id+JSON.stringify([ref.asset||'',ref.team||'',ref.design||'',ref.file||'',ref.path||'',o.want==='print'?1:0,step(o.px)]);
  if(!mem.has(k)){ const p=(ref.asset?assetPic(B,ref.asset,o):ref.design?designPic(B,ref,o,g.base):ref.team||ref.path?teamPic(B,ref,o):shipped(B,ref.file,o.px,'file')).then(r=>r||null,()=>null);
    mem.set(k,p); p.then(r=>{ if(!r||ref.design||ref.team) setTimeout(()=>mem.delete(k),r?60000:0); }); }
  return mem.get(k); }

window.StudioGuide={load,onChange,starting,keepOurs,saveSection,resetSection,versions,restore,printable,pic,hexes,refOk,same,COVER};
})();
