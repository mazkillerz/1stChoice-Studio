/* Board ↔ Studio (Big System Round, Part 4, 3.53.0).
   Add from Studio: a saved design, a template (the brand kit's or the team's), a brand or team asset, or a series item drops onto
   the board as real layers, not a flat picture:
   - Create and Board designs/templates (recipe.doc, the same Konva document both editors use): every node is rebuilt here
     (text stays text, photos stay photos, shapes stay shapes); their team photos are downloaded and kept on this device.
   - Brand kit templates: built by Create's own template code in a hidden frame (tools/create.html?render=1), then read as a document.
   - Tool-page designs (Restock, Photo story, Collage, Offer, Carousel, Highlight…): the tool page opens in a hidden frame
     (?design=<id>&render=1) and Studio.renderer.pieces() cuts each page in drawing order: every photo becomes a photo layer
     (same crop), every text layer real text (same words, font, size, colour), every other layer (logo, sticker, button, pin…)
     its own picture in place, and the tool's drawn background a locked picture.
   Save: the board goes to Saved designs as tool 'board' (recipe {v:1,kind:'board',doc,imgs}, like Create) through the one save
   service (Studio.lab.teamSend + C.saveDesign), with ONE folder (brand kit `folders`) and optional tags (the month suggested).
   Saved opens it back here (tools/board.html?design=<id> → lab/board.html), and Save pictures from Saved renders it (render=1). */
(function(){
const L=Studio.lab, U=BD.util, S=BD.S, esc=L.esc;
const ST=BD.studio={};
const toast=(t,ms)=>BD.UI&&BD.UI.toast?BD.UI.toast(t,ms):BD.toast(t);
const busy=t=>BD.busy(t);
const brandId=()=>(BD.B&&BD.B.id)||'';
const norm=s=>{ try{ return (Studio.normText||L.normText)(String(s||'')); }catch(_){ return String(s||'').toLowerCase(); } };
const own=async b=>b?new Blob([await b.arrayBuffer()],{type:b.type||'image/png'}):null;   // a Blob made in a hidden frame, copied into this page
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const plain=m=>{ const e=new Error(m); e.plain=true; return e; };

/* ---------- where added pages go: into an empty first frame, else to the right of everything ---------- */
function blankFrame(){ const top=U.items(BD.main); if(top.length!==1||!U.isFrame(top[0])) return null; return U.items(top[0]).length?null:top[0]; }
function spot(){ const fs=U.items(BD.main).filter(n=>n.visible()); if(!fs.length) return {x:0,y:0}; const r=U.unionRect(fs); return {x:Math.round(r.x+r.width+120),y:Math.round(r.y)}; }
function settle(nodes,at,blank){ const r=U.unionRect(nodes); if(r){ const dx=at.x-r.x, dy=at.y-r.y; nodes.forEach(n=>{ n.x(n.x()+dx); n.y(n.y()+dy); }); }
  if(blank&&nodes.some(U.isFrame)) blank.destroy(); }
async function fonts(nodes){ const fams=new Set(); nodes.forEach(n=>(n.find?n.find('Text'):[]).concat(n.getClassName&&n.getClassName()==='Text'?[n]:[]).forEach(t=>fams.add(t.fontFamily()+'|'+t.fontStyle())));
  await Promise.all([...fams].map(k=>{ const [f,s]=k.split('|'); return BD.ensureFont(f,s==='normal'?'':s); })); BD.main.find('Text').forEach(t=>{ if(t._setTextData) t._setTextData(); }); }
async function done(nodes,what){ nodes.forEach(n=>{ (n.find?n.find('Image'):[]).forEach(i=>BD.applyFx(i)); }); await fonts(nodes);
  BD.main.batchDraw(); BD.paintUI(); const fs=nodes.filter(U.isFrame); BD.select(fs.length?[fs[0]]:nodes); BD.changed(); BD.emitDoc();
  const r=U.unionRect(nodes); if(r) BD.view.fitRect(r,48); toast(what+' added. Every piece can be edited.',3600); return nodes; }

/* ---------- a Konva document (Create or Board) ---------- */
async function importDoc(doc,blobs,what){ doc=JSON.parse(JSON.stringify(doc||{nodes:[]})); const map={};
  for(const [id,b] of blobs||[]){ if(!b) continue; try{ map[id]=await BD.addPhotoFile(new File([b],'photo',{type:b.type||'image/jpeg'})); }catch(_){} }
  const swap=o=>{ if(o&&o.a){ if(o.a.imgId&&map[o.a.imgId]) o.a.imgId=map[o.a.imgId]; if(o.a.fillTex&&map[o.a.fillTex]) o.a.fillTex=map[o.a.fillTex]; } ((o&&o.k)||[]).forEach(swap); };
  (doc.nodes||[]).forEach(swap);
  const ids=new Set(); (doc.nodes||[]).forEach(o=>BD.collectImgs(o,ids)); await Promise.all([...ids].map(id=>BD.getImg(id)));
  const blank=blankFrame(), at=blank?{x:blank.x(),y:blank.y()}:spot();
  const nodes=(doc.nodes||[]).map(o=>BD.rebuild(o,true)); nodes.forEach(n=>BD.main.add(n));
  nodes.filter(U.isFrame).forEach(f=>{ f.visible(true); const bg=U.frameBg(f); if(bg) bg.moveToBottom(); });
  settle(nodes,at,blank); named(blank,what); return done(nodes,what); }
ST.importDoc=importDoc;
/* a new, empty board takes the name of the first design put in it */
function named(blank,what){ if(!blank||(S.name&&S.name!=='Untitled board')) return; S.name=String(what||'').replace(/^“|”$/g,'').slice(0,60)||S.name; const n=document.getElementById('bName'); if(n) n.value=S.name; document.title=S.name+' · Board'; BD.scheduleSave(); }

/* ---------- a hidden page of Studio (a tool, or Create for brand templates) ---------- */
function hidden(url,ready){ return new Promise((res,rej)=>{ const f=document.createElement('iframe'); f.setAttribute('aria-hidden','true'); f.tabIndex=-1; f.title='';
  f.style.cssText='position:fixed;left:-12000px;top:0;width:430px;height:900px;border:0;opacity:0;pointer-events:none'; f.src=url; document.body.appendChild(f); const t0=Date.now();
  const tick=()=>{ let w=null; try{ w=f.contentWindow; if(w&&ready(w)) return res({f,w}); }catch(_){}
    if(Date.now()-t0>40000){ f.remove(); return rej(new Error('timeout')); } setTimeout(tick,150); };
  tick(); }); }

/* ---------- a tool-page design, cut into layers ---------- */
const rotTL=(cx,cy,w,h,deg)=>{ const a=deg*Math.PI/180, c=Math.cos(a), s=Math.sin(a); return {x:cx+(-w/2)*c-(-h/2)*s,y:cy+(-w/2)*s+(-h/2)*c}; };
async function picNode(blob,x,y,w,h,label,lock){ const id=await BD.addPhotoFile(new File([blob],'piece.png',{type:'image/png'})); const n=BD.make.image(id,w,h);
  n.setAttrs({x,y,label,stretch:true}); BD.applyCrop(n); if(lock) n.setAttr('locked',true); return n; }
async function photoNode(x){ let vid=null; if(x.vid) try{ const im=await BD.getImg('vid:'+x.vid.id); if(im){ vid=x.vid; x.iw=im.w; x.ih=im.h; } }catch(_){}   /* video everywhere: a tool page's video stays a video */
  if(!x.blob&&!vid){ const r=BD.obj('Rect',{kind:'rect',width:x.w,height:x.h,fill:'#d8d6d1',cornerRadius:x.r||0,label:'Photo spot'}); place(r,x); return r; }
  const id=vid?'vid:'+vid.id:await BD.addPhotoFile(new File([x.blob],'photo.jpg',{type:x.blob.type||'image/jpeg'})); let n;
  if(x.mode==='contain'){ const k=Math.min(x.w/x.iw,x.h/x.ih), w=x.iw*k, h=x.ih*k; n=BD.make.image(id,w,h); n.setAttrs({label:'Photo'}); place(n,{...x,x:x.x+(x.w-w)/2,y:x.y+(x.h-h)/2,w,h}); }
  else { const base=Math.max(x.w/x.iw,x.h/x.ih), sc=base*(x.zoom||1), dw=x.iw*sc, dh=x.ih*sc, mx=Math.max(0,(dw-x.w)/2), my=Math.max(0,(dh-x.h)/2);
    const ox=Math.max(-mx,Math.min(mx,x.ox||0)), oy=Math.max(-my,Math.min(my,x.oy||0)), cw=x.w/sc, ch=x.h/sc;
    const left=(dw/2-x.w/2-ox)/sc, top=(dh/2-x.h/2-oy)/sc;
    n=BD.make.image(id,x.w,x.h); n.setAttrs({label:'Photo',cropZ:x.zoom||1,focX:x.iw-cw>.5?Math.max(0,Math.min(1,left/(x.iw-cw))):.5,focY:x.ih-ch>.5?Math.max(0,Math.min(1,top/(x.ih-ch))):.5,cornerRadius:x.r||0});
    if(x.flip) n.setAttr('focX',1-n.getAttr('focX'));
    BD.applyCrop(n); place(n,x); if(x.flip){ n.scaleX(-1); const p=rotTL(x.x+x.w/2,x.y+x.h/2,-x.w,x.h,x.rot||0); n.x(p.x); n.y(p.y); } }
  if(vid){ n.setAttrs({vid:{...vid},label:'Video'}); BD.prepPic(n); }
  return n; }
function place(n,x){ const w=x.w, h=x.h; if(x.rot){ const p=rotTL(x.x+w/2,x.y+h/2,w,h,x.rot); n.setAttrs({x:p.x,y:p.y,rotation:x.rot}); } else n.setAttrs({x:x.x,y:x.y}); }
async function textNode(r){ const k=r.k||1, size=r.tsize*k, wt=r.twt?String(r.twt):'';
  await BD.ensureFont(r.tfam,wt);
  const n=BD.make.text(String(r.txt),{fontFamily:r.tfam,fontStyle:wt||'normal',fontSize:size,fill:r.tcolor||'#161210',align:r.tal||'center',lineHeight:r.tlh||1.2,label:r.label||'Text'});
  if(r.tls) n.letterSpacing(r.tls*k);
  if(r.tsh) n.setAttrs({shadowEnabled:true,shadowColor:'rgba(0,0,0,.45)',shadowBlur:24*k,shadowOffsetX:0,shadowOffsetY:2*k,shadowOpacity:1});
  if(r.tbg){ n.setAttrs({tbg:r.tbg,tbgR:(r.tlines||1)>1?size*.5:9999,padding:Math.round((r.tpy||0)*k)}); }
  BD.prepText(n); if(n._setTextData) n._setTextData();
  const w=n.width(), h=n.height(), deg=(r.rot||0)*180/Math.PI, p=rotTL(r.cx,r.cy,w,h,deg); n.setAttrs({x:p.x,y:p.y,rotation:deg}); return n; }
async function toolFrame(P,name,pg){ const f=BD.makeFrame(0,0,P.W,P.H,{label:P.pages>1?name+' '+(pg+1):name}); let bgN=0;
  for(const x of P.list){ let n=null;
    try{ if(x.type==='pic'&&x.blob) n=await picNode(await own(x.blob),x.x,x.y,x.w,x.h,bgN++?'Tool drawing':'Background',true);
      else if(x.type==='photo'){ if(x.blob) x.blob=await own(x.blob); n=await photoNode(x); }
      else if(x.type==='layer'){ const r=x.r||{};
        if(r.typ&&r.txt&&r.tfam&&r.tsize) n=await textNode(r);
        else if(x.blob) n=await picNode(await own(x.blob),x.x,x.y,x.w,x.h,r.label||'Layer',false); } }
    catch(err){ console.warn(err); }
    if(n) f.add(n); }
  const bg=U.frameBg(f); if(bg) bg.moveToBottom(); return f; }
async function importTool(d){ const url=L.toolPage(d.tool)+'?design='+encodeURIComponent(d.id)+'&render=1';
  const {f,w}=await hidden(url,w=>w.Studio&&w.Studio.renderer);
  try{ const R=w.Studio.renderer; if(!R.pieces) throw plain('This kind of design can\u2019t be taken apart yet.');
    const blank=blankFrame(), at=blank?{x:blank.x(),y:blank.y()}:spot(), made=[];
    for(let pg=0;pg<(R.pages||1);pg++){ busy('Taking apart “'+d.name+'”'+(R.pages>1?' · '+(pg+1)+' of '+R.pages:'')+'…'); const P=await R.pieces(pg,2); if(P) made.push(await toolFrame(P,d.name||'Design',pg)); }
    let gx=0; made.forEach(m=>{ m.x(gx); m.y(0); gx+=U.fsize(m).w+120; });
    settle(made,at,blank); named(blank,d.name); return done(made,'“'+(d.name||'Design')+'”'); }
  finally{ f.remove(); } }

/* ---------- the entry points ---------- */
ST.addDesign=async function(d){
  if(!(await L.ensureMember('Saved designs are shared with your team. Sign in to add them.'))) return null;
  busy('Adding “'+(d.name||'design')+'”…');
  try{ const C=await L.cloud(); const full=await C.getDesign(d.id); const r=full.recipe||{};
    if(r.doc){ const blobs=new Map();
      if(full.kind!=='template') await Promise.all((r.imgs||[]).map(async(img,i)=>{ const p=(r.photoPaths||[])[i]; if(!p) return; try{ blobs.set(img,await own(await C.download(p))); }catch(_){} }));
      return await importDoc(r.doc,blobs,'“'+(full.name||'Design')+'”'); }
    return await importTool(full); }
  catch(err){ console.warn(err); toast(err&&err.plain?err.message:'Could not add that design. Check your connection and try again.',4200); return null; }
  finally{ busy(null); } };
ST.addBrandTemplate=async function(def){ busy('Building “'+def.label+'”…');
  let fr=null; try{ fr=await hidden(L.ROOT+'tools/create.html?render=1',w=>w.CR&&w.CR.buildTemplate&&w.BD&&w.BD.B&&w.Studio&&w.Studio.renderer); const w=fr.w;
    await w.CR.buildTemplate(def.id,{at:{x:0,y:0}}); if(w.BD.settle) await w.BD.settle();
    const doc=JSON.parse(w.BD.docJson()), ids=new Set(), blobs=new Map(); (doc.nodes||[]).forEach(o=>BD.collectImgs(o,ids));
    for(const id of ids){ if(/^(brand|team|vid):/.test(id)) continue; const im=w.BD.IMGS.get(id); if(!im||!im.el) continue;
      const c=document.createElement('canvas'); c.width=im.w; c.height=im.h; c.getContext('2d').drawImage(im.el,0,0); blobs.set(id,await L.canvasBlob(c,'image/png')); c.width=c.height=0; }
    return await importDoc(doc,blobs,'“'+def.label+'”'); }
  catch(err){ console.warn(err); toast('Could not build that template. Check your connection and try again.',4200); return null; }
  finally{ if(fr) fr.f.remove(); busy(null); } };
/* Part 8 hook: a series page or picker hands Board an item: {design:<row>} | {template:<brand template def>} | {asset:<brand asset>} | {team:<team asset row>} */
BD.addSeriesItem=async function(it){ if(!it) return null; if(it.design) return ST.addDesign(it.design); if(it.template) return ST.addBrandTemplate(it.template);
  if(it.asset) return BD.addAsset(it.asset); if(it.team) return BD.addTeamAsset(it.team); return null; };

/* ---------- Add from Studio sheet ---------- */
const FOLD=24;
const thumbOk=src=>`<img alt="" loading="lazy" decoding="async" src="${esc(src)}" onerror="this.remove()">`;
const brandTpls=()=>((BD.B&&BD.B.create&&BD.B.create.templates)||[]);
const tplThumb=def=>L.ROOT+'assets/thumbs/'+brandId()+'/tpl/'+def.id+'.jpg';
let lastTab='saved';
ST.open=function(tab){ const series=!!(window.StudioSeries&&StudioSeries.boardItems);
  const tabs=[['saved','Saved'],['templates','Templates'],['assets','Assets']].concat(series?[['series','Series']]:[]);
  if(!tabs.some(t=>t[0]===(tab||lastTab))) tab='saved';
  const d=L.dialog(`<div class="dlg-body bs-add"><div class="bs-head"><h3>Add from Studio</h3><button type="button" class="mini" id="bsClose">Done</button></div>
    <div class="bs-tabs" role="tablist" aria-label="What to add">${tabs.map(([id,l])=>`<button type="button" role="tab" data-bst="${id}" aria-selected="false">${l}</button>`).join('')}</div>
    <label class="add-search bs-q"><span class="sr-only">Search</span><input type="search" id="bsQ" placeholder="Search" autocomplete="off" dir="auto" enterkeyhint="search"></label>
    <div class="bs-chips chips" id="bsChips" hidden></div>
    <div class="bs-list" id="bsList" role="tabpanel"></div></div>`,'wide bs-dlg');
  d.tabIndex=-1; d.focus();   // not the first button (a ring on Done) and not the search box (the phone keyboard)
  const $=s=>d.querySelector(s); let cur=null, q='', folder='', more=false, rows=null, urls={};
  $('#bsClose').onclick=()=>d.close();
  const pick=async fn=>{ d.close(); await sleep(60); await fn(); };
  async function team(){ if(rows) return rows; const C=await L.cloud(); if(!(await C.session())||!(await (C.isMember||C.checkMember)())) return rows=null;
    rows=(await C.designs(brandId())).filter(x=>x.tool!=='video'); rows.sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
    try{ urls=await C.fileUrls(rows.map(x=>x.thumb_path).filter(Boolean)); }catch(_){ urls={}; } return rows; }
  const card=(attr,name,sub,src)=>`<button type="button" class="bs-card" ${attr}><span class="bs-th">${src?thumbOk(src):''}</span><span class="bs-nm" dir="auto">${esc(name)}</span>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
  const signIn=`<div class="b-empty">Sign in to see the team’s designs. <button type="button" class="link" id="bsSign">Sign in</button></div>`;
  const folders=()=>((BD.B&&BD.B.folders)||[]).map(f=>f.name);
  const hit=x=>!q||norm([x.name,(x.collections||[]).join(' '),(x.tags||[]).join(' '),x.words||'',x.label||'',x.sub||''].join(' ')).includes(q);
  const fold=(list,html)=>{ const show=more?list:list.slice(0,FOLD); return html(show)+(list.length>show.length?`<button type="button" class="link bs-more" id="bsMore">Show ${list.length-show.length} more</button>`:''); };
  async function paint(){ const box=$('#bsList'), chips=$('#bsChips'); chips.hidden=true;
    if(cur==='saved'){ box.innerHTML='<div class="bs-wait">Loading…</div>'; let r=null; try{ r=await team(); }catch(_){ box.innerHTML='<div class="b-empty">Could not reach the team. Check your connection.</div>'; return; }
      if(cur!=='saved') return; if(!r){ box.innerHTML=signIn; return; }
      const fs=folders(); if(fs.length){ chips.hidden=false; chips.innerHTML=['',...fs].map(n=>`<button type="button" class="chip" data-bsf="${esc(n)}" aria-pressed="${folder===n}">${esc(n||'All')}</button>`).join(''); }
      const list=r.filter(x=>x.kind!=='template'&&hit(x)&&(!folder||(x.collections||[]).includes(folder)));
      box.innerHTML=list.length?fold(list,l=>`<div class="bs-grid">${l.map(x=>card(`data-bsd="${esc(x.id)}"`,x.name||'Untitled',(x.collections||[]).find(n=>folders().includes(n))||'',urls[x.thumb_path])).join('')}</div>`):`<div class="b-empty">${q||folder?'Nothing matches.':'No saved designs yet.'}</div>`; }
    else if(cur==='templates'){ const bt=brandTpls().filter(hit); let tt=null; box.innerHTML='<div class="bs-wait">Loading…</div>';
      try{ const r=await team(); tt=r?r.filter(x=>x.kind==='template'&&hit(x)):null; }catch(_){ tt=null; } if(cur!=='templates') return;
      box.innerHTML=(tt&&tt.length?`<span class="lbl">Team templates</span><div class="bs-grid">${tt.slice(0,more?999:12).map(x=>card(`data-bsd="${esc(x.id)}"`,x.name||'Template','',urls[x.thumb_path])).join('')}</div>`:'')
        +(bt.length?`<span class="lbl">Brand templates</span>`+fold(bt,l=>`<div class="bs-grid">${l.map(t=>card(`data-bsb="${esc(t.id)}"`,t.label,t.sub||'',tplThumb(t))).join('')}</div>`):'')
        +(!bt.length&&!(tt&&tt.length)?`<div class="b-empty">${q?'Nothing matches.':'No templates yet.'}</div>`:'')+(tt===null&&!q?signIn:''); }
    else if(cur==='assets'){ const as=L.listedAssets().filter(a=>hit({name:a.label,label:a.group||''}));
      const ph=(BD.B&&BD.B.phrases)||{}, words=[...(ph.headlines||[]),...(ph.buttons||[])].filter((v,i,a)=>v&&a.indexOf(v)===i&&hit({name:v})).slice(0,more?60:14);
      box.innerHTML=`<button type="button" class="btn ghost bs-teamA" id="bsTeamA">Team assets…</button>`
        +(words.length?`<span class="lbl">Approved wording</span><div class="chips bs-words" dir="auto">${words.map(p=>`<button type="button" class="chip" data-bsw="${esc(p)}" dir="auto">${esc(p)}</button>`).join('')}</div>`:'')
        +(as.length?`<span class="lbl">Brand kit</span>`+fold(as,l=>`<div class="bs-grid bs-assets">${l.map(a=>card(`data-bsa="${esc(a.id)}"`,a.label,'',L.assetUrl(a))).join('')}</div>`):`<div class="b-empty">Nothing matches.</div>`); }
    else if(cur==='series'){ box.innerHTML='<div class="bs-wait">Loading…</div>'; let items=[]; try{ items=await StudioSeries.boardItems(brandId(),q)||[]; }catch(_){ items=[]; } if(cur!=='series') return;
      d._series=items; box.innerHTML=items.length?`<div class="bs-grid">${items.map((x,i)=>card(`data-bss="${i}"`,x.name||'Item',x.series||'',x.thumb)).join('')}</div>`:'<div class="b-empty">Nothing in your series yet.</div>'; }
    const m=$('#bsMore'); if(m) m.onclick=()=>{ more=true; paint(); };
    const si=$('#bsSign'); if(si) si.onclick=async()=>{ if(await L.ensureMember('Saved designs are shared with your team.')){ rows=null; paint(); } }; }
  function show(t){ cur=lastTab=t; more=false; d.querySelectorAll('[data-bst]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.bst===t))); paint(); }
  d.addEventListener('click',e=>{ const t=e.target.closest('[data-bst]'); if(t){ show(t.dataset.bst); return; }
    const fo=e.target.closest('[data-bsf]'); if(fo){ folder=fo.dataset.bsf; paint(); return; }
    const a=e.target.closest('[data-bsd]'); if(a){ const x=(rows||[]).find(r=>r.id===a.dataset.bsd); if(x) pick(()=>ST.addDesign(x)); return; }
    const b=e.target.closest('[data-bsb]'); if(b){ const def=brandTpls().find(t=>t.id===b.dataset.bsb); if(def) pick(()=>ST.addBrandTemplate(def)); return; }
    const s=e.target.closest('[data-bsa]'); if(s){ const as=L.listedAssets().find(x=>x.id===s.dataset.bsa); if(as) pick(()=>BD.addAsset(as)); return; }
    const sr=e.target.closest('[data-bss]'); if(sr){ const it=(d._series||[])[+sr.dataset.bss]; if(it) pick(()=>BD.addSeriesItem(it)); return; }
    const wd=e.target.closest('[data-bsw]'); if(wd){ const p=wd.dataset.bsw; pick(async()=>BD.UI.addItem({dataset:{phrase:p}})); return; }
    if(e.target.closest('#bsTeamA')){ d.close(); setTimeout(()=>BD.UI.teamAssets(),60); } });
  let qt=0; $('#bsQ').addEventListener('input',e=>{ clearTimeout(qt); qt=setTimeout(()=>{ q=norm(e.target.value.trim()); more=false; paint(); },120); });
  show(tab||lastTab); return d; };

/* ---------- Save: to Saved designs, one folder + optional tags ---------- */
const bodySig=()=>L.boardSig(JSON.parse(BD.docJson()));   // bc-work: what is on the board now; link.body = what was saved (changed since = unfinished)
const LINK=id=>'blink:'+id;   // the saved design this board is (kept on this device with the board)
ST.link=null;
async function loadLink(){ ST.link=S.id?(await L.idb.get(LINK(S.id)))||null:null; paintSave(); return ST.link; }
async function keepLink(v){ ST.link=v; if(S.id) await L.idb.put(LINK(S.id),v); paintSave(); }
BD.on('opened',()=>{ const now=bodySig(); loadLink().then(l=>{ if(l&&!l.body){ l.body=now; keepLink(l); } }); });
{ const tb=document.getElementById('teamB'); if(tb) tb.onclick=()=>ST.openSave(); }
function paintSave(){ const b=document.getElementById('teamB'); if(b){ b.title=ST.link?'Update “'+ST.link.name+'” in Saved designs':'Save to Saved designs'; b.setAttribute('aria-label',b.title); } }
const monthTag=(t)=>{ const d=t?new Date(t):new Date(); return d.toLocaleString('en-GB',{month:'long'})+' '+d.getFullYear(); };
const RECENT='studio:board:tags';
function recentTags(){ try{ return JSON.parse(localStorage.getItem(RECENT)||'[]'); }catch(_){ return []; } }
function rememberTags(t){ try{ const l=[...t,...recentTags().filter(x=>!t.some(y=>norm(y)===norm(x)))].slice(0,12); localStorage.setItem(RECENT,JSON.stringify(l)); }catch(_){} }
function firstFrame(){ return U.frames()[0]||null; }
function formatOf(){ const f=firstFrame(); if(!f) return null; const s=U.fsize(f); try{ return Studio.fmtFromSize(Math.round(s.w),Math.round(s.h)); }catch(_){ return null; } }
function folderList(){ const fs=(BD.B&&BD.B.folders)||[]; return fs.map(f=>f.name); }
function guessFolder(){ const fs=(BD.B&&BD.B.folders)||[], fmt=formatOf(); const by=id=>(fs.find(f=>f.id===id)||{}).name;
  return (fmt==='story'||fmt==='reel'?by('stories'):fmt?by('posts'):null)||''; }
async function blobOf(id){ let b=null; try{ b=await L.idb.get('bimg:'+id); }catch(_){} if(b&&/^image\/(jpeg|png|webp)$/.test(b.type)) return b; return (await redraw(id,b&&b.type==='image/png'))||b||null; }
async function redraw(id,png){ const im=BD.IMGS.get(id)||await BD.getImg(id); if(!im||!im.el) return null; const c=document.createElement('canvas'); c.width=im.w; c.height=im.h; c.getContext('2d').drawImage(im.el,0,0);
  const out=await L.canvasBlob(c,png?'image/png':'image/jpeg',.95); c.width=c.height=0; return out; }
async function thumb(tw){ const r=await BD.io.cover(tw||360); return r?r.blob:null; }   /* board-io.js: the first frame, or the whole board when there is none */
const who=()=>{ try{ return window.StudioWho&&StudioWho.author?StudioWho.author():(JSON.parse(localStorage.getItem('studio:who')||'{}').name||'').trim()||undefined; }catch(_){ return undefined; } };   /* bc-live: who.js is only loaded where a name is asked for, so a board was saved without one */
let retryId=null, saving=false;
async function teamSave(o){ const C=await L.cloud();
  let mem; try{ mem=await L.ensureMember('Saved designs go to the team, so anyone on the team can find and reuse them.'); }catch(e){ if(e&&e.offline&&C.signedInHere&&C.signedInHere()) mem=true; else throw e; }
  if(!mem) throw plain('Not saved to the team: sign in first.');
  if(BD.editing()) BD.commitEdit(); await BD.saveNow();
  const doc=JSON.parse(BD.docJson()), body=L.boardSig(doc); doc.name=o.name;
  const imgs=[...BD.collectImgs({k:doc.nodes||[]},new Set())].filter(id=>!/^(brand|team|vid):/.test(String(id)));
  const link=ST.link; let asNew=!!o.asNew||!link, target=asNew?null:link.id, name=o.name;
  if(asNew&&L.sameNameCheck){ const r=await L.sameNameCheck(C,brandId(),'board',name,retryId,!!(o.asNew&&link),false);
    if(r.mode==='cancel') throw plain('Not saved.'); if(r.mode==='update'){ asNew=false; target=r.id; } else if(r.name) name=r.name; }
  const same=!asNew&&!!link&&target===link.id;
  const photos=await Promise.all(imgs.map(async id=>{ const p=same&&link.paths&&link.paths[id]; if(p) return {path:p}; const b=await blobOf(id), png=!!b&&b.type==='image/png';
    return b?{blob:b,remake:()=>redraw(id,png)}:BD.IMGS.get(id)?{remake:()=>redraw(id)}:null; }));
  /* the videos first (each once, full quality), then the small clip that plays in Saved */
  let play=o.play||null; if(!play&&BD.hasVid(BD.main)){ await BD.videos(); const say=(t,p)=>{ if(o.onProgress) o.onProgress({text:t+(p>0&&p<1?' '+Math.round(p*100)+'%':'')+'…'}); }; say('Sending your video');
    await BD.video.toTeam(C,{brand:brandId(),author:who(),onProgress:x=>say(x.step==='ready'?'Getting your video ready':x.n>1?'Sending video '+x.i+' of '+x.n:'Sending your video',x.pct)}); play=o.play=await BD.video.play(p=>say('Making the preview',p)); }
  if(!target&&!retryId) retryId=L.newDesignId?L.newDesignId():null;
  const args={series_id:o.series,id:target||undefined,newId:target?undefined:retryId||undefined,brand:brandId(),tool:'board',name,kind:'design',recipe:{v:1,kind:'board',doc,imgs},photos,...(play?{play}:{}),
    thumb:await thumb(),thumbRemake:()=>thumb(240),collections:[o.folder],tags:o.tags,author:who(),format:formatOf()||undefined,baseSig:same&&link.sig||undefined,force:!!o.force,onProgress:o.onProgress};
  let id; try{ id=await L.teamSend(C,args); }
  catch(err){ if(err&&err.code==='conflict'&&L.conflictAsk){ const p=await L.conflictAsk({name:link&&link.name||name,who:err.who,at:err.at});
      if(p==='force') return teamSave({...o,force:true}); if(p==='copy') return teamSave({...o,force:false,asNew:true,name:name+' (copy)'}); throw plain('Not saved.'); }
    throw err; }
  retryId=null;
  let fresh; try{ fresh=await C.getDesign(id); }catch(_){ fresh={recipe:{photoPaths:[]},sig:null}; }
  const paths={}; ((fresh.recipe&&fresh.recipe.photoPaths)||[]).forEach((p,i)=>{ if(p&&imgs[i]) paths[imgs[i]]=p; });
  await keepLink({id,name,series_id:o.series!==undefined?o.series:fresh.series_id||null,folder:o.folder,tags:o.tags,sig:fresh.sig||null,paths,body});
  if(S.name!==name){ S.name=name; const n=document.getElementById('bName'); if(n) n.value=name; BD.scheduleSave(); }
  rememberTags(o.tags); return {id,name}; }
ST.teamSave=teamSave;
ST.kit={loadLink,keepLink,blobOf,redraw,thumb,formatOf,guessFolder,folderList,who,brandId};   /* bc-live: what board-share.js needs to save a shared board by itself */
ST.openSave=async function(){ if(saving) return; await loadLink(); const link=ST.link, fs=folderList();
  const tags=link?[...(link.tags||[])]:[monthTag()]; let folder=link&&link.folder&&fs.includes(link.folder)?link.folder:guessFolder();
  const nm=link?link.name:(S.name&&S.name!=='Untitled board'?S.name:'');
  const d=L.dialog(`<form method="dialog" class="dlg-body bs-save" action="#"><h3>${link?'Update in Saved designs':'Save to Saved designs'}</h3>
    ${link?'<p class="small">Saves over “'+esc(link.name)+'”. The last version stays in Versions.</p>':''}
    <div class="field"><label class="lbl" for="bsName">Name</label><input type="text" id="bsName" maxlength="80" dir="auto" autocomplete="off" placeholder="Name this design"></div>
    <div class="fp-host bs-place" id="bsPlace"></div><!-- bsr-fixup: the shared folder + tags picker (Studio.folders.picker) -->
    <div class="status" id="bsSt" role="status"></div>
    <div class="dlg-actions"><button type="button" class="mini" id="bsNo">Cancel</button><button type="submit" class="btn" id="bsGo">${link?'Update':'Save'}</button></div>
    ${link?'<button type="button" class="link" id="bsCopy">Save as new instead</button>':''}
    <button type="button" class="link" id="bsPng">Save picture to this ${esc(L.devWord?L.devWord():'phone')}</button></form>`,'bs-dlg');
  d.tabIndex=-1; d.focus();
  const $=s=>d.querySelector(s); $('#bsName').value=nm;
  /* bsr-fixup: the same picker as every other Save sheet: one folder (guessed from the size), optional tags (this month suggested) */
  const fp=Studio.folders.picker({B:BD.B,ids:{cols:'bsFolder',hint:'bsHint',tags:'bsTags',tagIn:'bsTagIn'},tool:'board',folder,tags,own:link?link.tags||[]:recentTags()});
  $('#bsPlace').innerHTML=fp.html(); fp.mount($('#bsPlace'));
  fp.setSeries(link?link.series_id:Studio.series&&Studio.series.pending());
  if(link) L.cloud().then(C=>C.getDesign(link.id)).then(x=>{ if(fp.series(false)===undefined&&(x.series_id||null)!==(link.series_id||null)){ link.series_id=x.series_id||null; fp.setSeries(link.series_id); } }).catch(()=>{});   // bc-work: moved since, or linked before 3.60
  $('#bsNo').onclick=()=>d.close();
  $('#bsPng').onclick=()=>{ d.close(); setTimeout(()=>BD.UI.exportDialog&&BD.UI.exportDialog(U.frames()),60); };
  const go=async asNew=>{ if(saving) return; const st=$('#bsSt'); const name=$('#bsName').value.trim()||(S.name&&S.name!=='Untitled board'?S.name:'Board '+new Date().getDate()+' '+new Date().toLocaleString('en',{month:'short'}));
    folder=fp.folder(); const tags=fp.tags();
    if(fs.length&&!folder){ st.textContent='Pick a folder first.'; st.className='status err'; return; }
    saving=true; d.querySelectorAll('button,input').forEach(b=>b.disabled=true); st.className='status'; st.textContent='Saving…';
    try{ const r=await teamSave({name,folder:folder||(fs[0]||'Stories'),tags,series:fp.series(!link||!!asNew),asNew,onProgress:x=>{ if(x&&x.text) st.textContent=x.text; else if(x&&x.step) st.textContent='Saving… '+(x.pct!=null?Math.round(x.pct*100)+'%':''); }});
      fp.remember(); saving=false; d.close(); L.haptic&&L.haptic('success'); toast((asNew||!link?'Saved':'Updated')+' in Saved designs · '+(folder||'')+'.',3600); return r; }
    catch(err){ saving=false; d.querySelectorAll('button,input').forEach(b=>b.disabled=false); st.className='status'+(err&&err.queued?'':' err'); st.textContent=err&&err.queued?err.message:(L.saveText?L.saveText(err):(err&&err.message)||'Couldn’t save. Try again.'); if(err&&err.queued){ d.close(); toast(err.message,5000); } } };
  d.querySelector('form').addEventListener('submit',e=>{ e.preventDefault(); go(false); });
  const cp=$('#bsCopy'); if(cp) cp.onclick=()=>go(true);
  return d; };

/* ---------- open a saved board design (Saved → tools/board.html?design=<id>), and Save pictures (render=1) ---------- */
ST.openDesign=async function(id,render){
  if(!render&&!(await L.ensureMember('This design is saved with the team. Sign in to open it.'))) return false;
  busy('Opening the saved design…');
  try{ const C=await L.cloud(); const d=await C.getDesign(id);
    { const h=!render&&BD.boards().find(b=>b.shared===id); if(h&&await BD.openBoard(h.id)){ history.replaceState(null,'','?id='+encodeURIComponent(h.id)); return true; } }   /* bc-live: a shared board this device already has: that one (it catches up by itself) */
    if(d.tool&&d.tool!=='board'){ location.replace(L.toolPage(d.tool)+'?design='+encodeURIComponent(id)); return true; }
    const r=d.recipe||{}, imgs=r.imgs||[], paths=r.photoPaths||[], pmap={}; let lost=0;
    const local='d-'+id, have=render?null:await L.idb.get('board:'+local), was=render?null:await L.idb.get(LINK(local));
    if(have&&was&&was.sig&&was.sig===d.sig){ if(await BD.openBoard(local)){ history.replaceState(null,'','?id='+encodeURIComponent(local)); return true; } }   // unchanged in the team: keep this device's copy (with any edits not saved yet)
    await Promise.all(imgs.map(async(img,i)=>{ const p=paths[i]; if(!p) return; pmap[img]=p; try{ const b=await C.download(p); await L.idb.put('bimg:'+img,b); BD.IMGS.delete(img); }catch(_){ lost++; } }));
    const doc={...(r.doc||{nodes:[]}),name:d.name,imgs};
    if(render){ S.id=null; S.name=d.name; BD.covers=true; await BD.loadDocJson(JSON.stringify(doc)); S.id=null; renderer(lost); return true; }
    await L.idb.put('board:'+local,JSON.stringify(doc)); const list=BD.boards().filter(b=>b.id!==local); list.unshift({id:local,name:d.name,created:Date.now(),updated:Date.now(),design:id}); BD.saveIndex(list);
    await L.idb.put(LINK(local),{id,name:d.name,folder:((d.collectionNames||d.collections||[]).find(n=>folderList().includes(n)))||null,tags:d.tags||[],series_id:d.series_id||null,sig:d.sig||null,paths:pmap});
    const ok=await BD.openBoard(local); history.replaceState(null,'','?id='+encodeURIComponent(local)); return ok; }
  catch(err){ console.warn(err); if(render){ Studio.renderer={ok:false,missing:[],pages:0,W:1080,H:1920,page:async()=>null}; return true; } toast('Could not open that saved design.'); return false; }
  finally{ busy(null); } };
function renderer(lost){ const list=()=>{ const l=[...U.frames()]; if(l.length) return l; const a=BD.io.area('board'); return a?[a]:[]; }, fs=list(), s=fs[0]?BD.io.info(fs[0]):{w:1080,h:1920};
  Studio.renderer={ok:fs.length>0,missing:lost||BD.main.find(n=>U.isVid(n)&&n.isVisible()&&!BD.IMGS.get(n.getAttr('imgId'))).length?['photo']:[],pages:fs.length,W:s.w,H:s.h,
    /* video everywhere: a frame with a video also comes as its finished MP4; page() is then its cover picture */
    kind:pg=>{ const f=list()[pg]; return f&&!f.area&&BD.hasVid(f)?'video':'image'; },
    async video(pg,x){ const f=list()[pg]; if(!f||f.area||!BD.hasVid(f)) return null; const j=await StudioVideoLayers.snapshot(f); try{ return await j.run(x); } finally{ j.free(); } },
    async page(pg,max){ const f=list()[pg]; if(!f) return null; if(document.fonts&&document.fonts.ready) await document.fonts.ready; if(BD.hasVid(f)&&BD.video) await BD.video.ready(f);
      try{ const r=await BD.io.picture(f,{scale:max&&max<2?max:2,type:'image/png'}); return {blob:r.blob,K:r.scale}; }catch(_){ return null; } }}; }
})();
