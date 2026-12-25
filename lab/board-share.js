/* Board: share with the team (bc-live). One switch: on, and the board is in the team's list, saves itself through the save service a moment after you
   stop, and takes in what teammates saved; off, and the team's copy is put away (designs.archived_at, never deleted) while yours stays here.
   BD.flat   a board as a flat list of layers, what changed between two of them (delta), and putting a change on another one (apply): a real three-way
             merge, layer by layer and setting by setting. board-live.js uses the same.
   BD.share  the switch, the quiet saving, the state on the Share button. With the preview "live" on, board-live.js takes over the syncing.
   Kept on this device next to the board: 'bshare:<board>' = {on, id, doc (the last version both sides had), sig, at, name, pend}. */
(function(){
const BD=window.BD, L=Studio.lab, S=BD.S, U=BD.util, ST=BD.studio, UI=BD.UI, esc=L.esc, $=id=>document.getElementById(id);

/* ======================================================================
   flat boards
   ====================================================================== */
const same=(a,b)=>a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-7)||(a!=null&&b!=null&&typeof a==='object'&&typeof b==='object'&&JSON.stringify(a)===JSON.stringify(b));
/* worked out from other settings on every device: never a clash by itself */
const DER=/^(crop(X|Y|Width|Height)|clip(X|Y|Width|Height)|blurRadius|hue|noise|fill(Linear|Radial)Gradient.*|fillPriority|direction)$/;
const META=['name','bg','dpi','styles'];
function synth(p,name,cnt){ const b=String(name||'x').split(' ')[0]; cnt[b]=(cnt[b]||0)+1; return p+'/'+b+'#'+cnt[b]; }
function flat(doc){ const N=new Map(), K=new Map();
  const walk=(list,p)=>{ const out=[], cnt={}; K.set(p,out); (list||[]).forEach(o=>{ const a=o.a||{}; let k=a.id; if(!k||N.has(k)) k=synth(p,a.name||o.c,cnt); N.set(k,{c:o.c,p,a}); out.push(k); if(o.k) walk(o.k,k); }); };
  walk(doc.nodes,''); const meta={}; META.forEach(m=>{ if(doc[m]!=null) meta[m]=doc[m]; }); return {N,K,meta}; }
function unflat(F){ const mk=k=>{ const n=F.N.get(k), o={c:n.c,a:n.a}; if(F.K.has(k)) o.k=F.K.get(k).map(mk); return o; }; return {v:1,...F.meta,nodes:F.K.get('').map(mk)}; }
const copy=F=>({N:new Map([...F.N].map(([k,n])=>[k,{c:n.c,p:n.p,a:{...n.a}}])),K:new Map([...F.K].map(([k,l])=>[k,[...l]])),meta:{...F.meta}});
/* the longest run that kept its order: everything else moved */
function stay(seq){ const tail=[], prev=[], at=[]; seq.forEach((v,i)=>{ let lo=0, hi=tail.length; while(lo<hi){ const m=(lo+hi)>>1; if(seq[tail[m]]<v) lo=m+1; else hi=m; } prev[i]=lo?tail[lo-1]:-1; tail[lo]=i; }); let i=tail.length?tail[tail.length-1]:-1; while(i>=0){ at.push(i); i=prev[i]; } return new Set(at); }
function moved(a,b){ const pos=new Map(a.map((k,i)=>[k,i])), both=b.filter(k=>pos.has(k)), ok=stay(both.map(k=>pos.get(k))); return both.filter((k,i)=>!ok.has(i)); }
function delta(A,B){ const D={B,add:[],del:[],set:new Map(),move:new Map(),meta:{},n:0,real:0};
  for(const [k,b] of B.N){ const a=A.N.get(k); if(!a||a.c!==b.c){ D.add.push(k); D.move.set(k,b.p); D.real++; continue; }
    let s=null; const put=(q,v)=>{ (s=s||{})[q]=v; if(!DER.test(q)) D.real++; };
    if(a.a!==b.a){ for(const q in b.a) if(!same(a.a[q],b.a[q])) put(q,b.a[q]); for(const q in a.a) if(!(q in b.a)) put(q,undefined); }
    if(s) D.set.set(k,s); if(a.p!==b.p){ D.move.set(k,b.p); D.real++; } }
  for(const k of A.N.keys()) if(!B.N.has(k)){ D.del.push(k); D.real++; }
  for(const [p,l] of B.K){ const o=A.K.get(p); if(o) moved(o.filter(k=>(B.N.get(k)||{}).p===p),l).forEach(k=>{ if(!D.move.has(k)){ D.move.set(k,p); D.real++; } }); }
  META.forEach(m=>{ if(!same(A.meta[m],B.meta[m])){ D.meta[m]=B.meta[m]; D.real++; } });
  return D; }
/* put D (what changed from A) on T, which may have changed from A too. A layer someone deleted and someone else worked on stays. clash = the same setting changed by both to different things */
function apply(D,A,T0){ const T=copy(T0), B=D.B, clash=[];
  const under=(k,p)=>{ while(p){ if(p===k) return true; const n=T.N.get(p); p=n?n.p:''; } return false; };
  const out=k=>{ const n=T.N.get(k), l=n&&T.K.get(n.p); if(l){ const i=l.indexOf(k); if(i>=0) l.splice(i,1); } };
  const into=(k,p)=>{ const l=T.K.get(p)||T.K.set(p,[]).get(p), src=B.K.get(p)||[]; let i=0; for(let j=src.indexOf(k)-1;j>=0;j--){ const q=l.indexOf(src[j]); if(q>=0){ i=q+1; break; } } l.splice(i,0,k); T.N.get(k).p=p; };
  const bring=(k,deep)=>{ const b=B.N.get(k); if(!b) return false; if(!T.N.has(k)){ if(b.p&&!T.N.has(b.p)&&!bring(b.p)) return false; T.N.set(k,{c:b.c,p:b.p,a:{...b.a}}); if(B.K.has(k)) T.K.set(k,T.K.get(k)||[]); into(k,b.p); } if(deep) (B.K.get(k)||[]).forEach(x=>bring(x,true)); return true; };
  /* deleted here: gone, unless they changed it or keep something in it */
  const gone=new Set(D.del.filter(k=>{ const a=A.N.get(k), t=T.N.get(k); if(!t) return false; for(const q of new Set([...Object.keys(a.a),...Object.keys(t.a)])) if(!DER.test(q)&&!same(a.a[q],t.a[q])) return false; return true; }));
  const full=k=>gone.has(k)&&(T.K.get(k)||[]).every(full), drop=k=>{ (T.K.get(k)||[]).slice().forEach(drop); out(k); T.N.delete(k); T.K.delete(k); };
  [...gone].forEach(k=>{ if(T.N.has(k)&&full(k)) drop(k); });
  D.add.forEach(k=>{ const b=B.N.get(k), had=T.N.get(k); if(had){ had.c=b.c; had.a={...b.a}; return; } bring(k); });
  for(const [k,s] of D.set){ const t=T.N.get(k); if(!t){ bring(k,true); continue; } const a=A.N.get(k);
    for(const q in s){ if(!DER.test(q)&&!same(t.a[q],a.a[q])&&!same(t.a[q],s[q])) clash.push([k,q]); if(s[q]===undefined) delete t.a[q]; else t.a[q]=s[q]; } }
  B.N.forEach((b,k)=>{ if(!D.move.has(k)||D.add.includes(k)) return; const p=b.p, a=A.N.get(k), t=T.N.get(k); if(!t){ bring(k,true); return; } if(p&&!T.N.has(p)&&!bring(p)) return; if(p!==a.p&&t.p!==a.p&&t.p!==p) clash.push([k,'place']);
    if(p===k||under(k,p)) return; if(p===a.p&&t.p!==a.p) return; out(k); into(k,p); });
  for(const m in D.meta){ if(!same(T.meta[m],A.meta[m])&&!same(T.meta[m],D.meta[m])) clash.push(['',m]); if(D.meta[m]===undefined) delete T.meta[m]; else T.meta[m]=D.meta[m]; }
  return {F:T,clash}; }
BD.flat={flat,unflat,delta,apply,copy,same,synth,moved,stay,DER,META};

/* ======================================================================
   the switch and the quiet saving
   ====================================================================== */
const SH=BD.share={on:false,state:'off',rec:null,live:null}, K=ST.kit, BK=id=>'bshare:'+id, WAIT=4000, MAX=20000, POLL=25000, GAP=600000;
SH.times={wait:WAIT,max:MAX,poll:POLL,quiet:6000,rows:700,compact:120};
const cloud=()=>L.cloud(), me=()=>K.who()||null, busy=()=>BD.busyMove()||BD.editing()||!!(UI.cropping&&UI.cropping());
const docNow=()=>{ const d=JSON.parse(BD.docJson()); return d; };
const online=()=>navigator.onLine!==false;
let lid=null, t=0, pollT=0, first=0, touched=false, running=false, again=false, wasOn=false;
async function keep(){ if(lid&&SH.rec) await L.idb.put(BK(lid),SH.rec); }
function mark(on){ const list=BD.boards(), e=list.find(b=>b.id===lid); if(!e||(e.shared||null)===(on||null)) return; if(on) e.shared=on; else delete e.shared; BD.saveIndex(list); }

/* ---------- the button ---------- */
const WORDS={off:'Share',turning:'Sharing…',saving:'Saving to team…',saved:'Saved to team',wait:'Saving to team…',offline:'Saves when online',signin:'Sign in to save',clash:'Changed by two',error:'Not saved yet',live:'Live'};
function paint(st){ if(st) SH.state=st; const b=$('shareB'); if(!b) return; const w=WORDS[SH.state]||WORDS.saved; $('shareL').textContent=w; b.dataset.state=SH.state; b.setAttribute('aria-label',SH.on?'Shared with team. '+w:'Share with team'); b.title=SH.on?'Shared with team':'Share with team'; document.body.classList.toggle('b-shared',SH.on);
  document.querySelectorAll('.sh-dlg [data-say]').forEach(e=>{ e.textContent=say(); }); }
SH.paint=paint;
const say=()=>({turning:'Sharing…',saving:'Saving to team…',wait:'Saving to team…',saved:'Saved to team.',live:'Live: changes show up as they happen.',offline:'No connection. It saves to the team when you are back online.',signin:'Sign in to save to the team.',clash:'You and a teammate changed the same thing.',error:'Not saved to the team yet. Trying again.'})[SH.state]||'';
const link=()=>new URL('../tools/board.html?design='+encodeURIComponent(SH.rec.id),location.href).href;

/* ---------- save: this board as it is now, through the save service ---------- */
let clip={}, told='';
async function send(C,o){ const doc=docNow(), name=o.name||S.name, imgs=[...BD.collectImgs({k:doc.nodes||[]},new Set())].filter(id=>!/^(brand|team|vid):/.test(String(id))), paths=(ST.link&&ST.link.paths)||{}; doc.name=name;
  const photos=await Promise.all(imgs.map(async id=>{ const p=paths[id]||(SH.live&&SH.live.path(id)); if(p) return {path:p}; const b=await K.blobOf(id), png=!!b&&b.type==='image/png'; return b?{blob:b,remake:()=>K.redraw(id,png)}:null; }));
  const rev=o.rev||U.uid()+U.uid(); let play=null, video=null;
  /* videos: the files first (each once), then now and then a fresh small clip for Saved (a clip for every quiet save would be a lot of work for a phone) */
  if(BD.hasVid(BD.main)){ await BD.videos(); await BD.video.toTeam(C,{brand:K.brandId(),author:me()||undefined}); const f=U.frames().find(BD.hasVid), sig=f?JSON.stringify(BD.toObj(f)):''; if(clip.sig!==sig&&(clip.id!==(o.id||o.newId)||Date.now()-clip.at>GAP)){ play=await BD.video.play(); clip={id:o.id||o.newId,sig,at:Date.now()}; }
    if(!play&&o.id) try{ video=((await C.getDesign(o.id)).recipe||{}).video||null; }catch(_){} }
  const id=await L.teamSend(C,{id:o.id,newId:o.newId,brand:K.brandId(),tool:'board',name,kind:'design',recipe:{v:1,kind:'board',doc,imgs,rev,...(video?{video}:{})},photos,...(play?{play}:{}),thumb:await K.thumb(),thumbRemake:()=>K.thumb(240),
    series_id:o.series,collections:o.collections,tags:o.tags,author:me()||undefined,format:K.formatOf()||undefined,baseSig:o.sig||undefined,force:!!o.force,noQueue:true,versionGap:o.keepOld?0:GAP});
  const d=await C.getDesign(id), mine=!!d.recipe&&d.recipe.rev===rev; const p={...paths}; ((d.recipe&&d.recipe.photoPaths)||[]).forEach((x,i)=>{ const im=mine&&imgs[i]; if(im&&x) p[im]=x; });
  await K.keepLink({...(ST.link||{}),id,name,folder:o.folder!==undefined?o.folder:ST.link&&ST.link.folder||null,tags:o.tags||(ST.link&&ST.link.tags)||[],...(o.series?{series_id:o.series}:{}),paths:p,sig:mine?d.sig:null,...(L.boardSig?{body:L.boardSig(doc)}:{})});
  return {id,doc,rev,mine,sig:mine?d.sig:null,at:mine?d.updated_at:null}; }
SH.send=send;

/* ---------- take in what the team saved ---------- */
/* its pictures first: a layer never shows up without its photo */
async function pictures(C,r){ const imgs=(r&&r.imgs)||[], paths=(r&&r.photoPaths)||[], map={}; await Promise.all(imgs.map(async(id,i)=>{ const p=paths[i]; if(!p) return; map[id]=p; if(BD.IMGS.has(id)||await L.idb.get('bimg:'+id)) return; await L.idb.put('bimg:'+id,await C.download(p)); S.imgs.add(id); })); return map; }
SH.pictures=pictures;
function adopt(m){ S.name=m.name||S.name; S.bg=m.bg||null; S.dpi=m.dpi||S.dpi; if(m.styles) S.styles=m.styles; const n=$('bName'); if(n&&document.activeElement!==n) n.value=S.name; document.title=S.name+' · Board'; BD.wrap.style.backgroundColor=S.bg||''; }
SH.adopt=adopt;
async function take(C,win){ const d=await C.getDesign(SH.rec.id), r=SH.rec;
  if(r.doc&&r.sig&&d.sig===r.sig&&d.name===r.name){ r.at=d.updated_at; return true; }
  const map=await pictures(C,d.recipe); const theirs={nodes:[],...((d.recipe&&d.recipe.doc)||{}),name:d.name}, T=BD.flat.flat(theirs);
  await Promise.all([...BD.collectImgs({k:theirs.nodes},new Set())].map(BD.getImg));
  if(busy()){ soon(900); return false; }
  const mine=BD.flat.flat(docNow()); let A=r.doc?BD.flat.flat(r.doc):ST.link&&ST.link.sig===d.sig?T:null, odd=!A&&delta(T,mine).real>0; if(!A) A=T;
  const D=delta(A,mine), res=apply(D,A,T); if((odd||res.clash.length)&&win!=='mine'){ SH.who={who:d.author,at:d.updated_at}; paint('clash'); return false; }
  const G=delta(mine,res.F);
  if(G.real||G.set.size){ if(!await BD.takeDoc({...unflat(res.F)},step=>unflat(apply(G,mine,flat(step)).F))) return false; adopt(res.F.meta); }
  r.doc=theirs; r.sig=d.sig; r.at=d.updated_at; r.name=d.name; if(D.real) r.pend=true; await keep(); await K.keepLink({...(ST.link||{}),id:r.id,name:d.name,paths:{...((ST.link||{}).paths||{}),...map},sig:d.sig}); return true; }
/* anything here that the team doesn't have? */
function dirty(){ const r=SH.rec; if(!r.doc) return true; return delta(flat(r.doc),flat({...docNow(),name:S.name})).real>0; }

/* one round: look, take theirs in, save mine. Never writes over a version it has not taken in (baseSig, checked again as it is written) */
async function sync(win){ clearTimeout(t); if(!SH.on||(SH.live&&!SH.live.idle)) return; if(running){ again=true; return SH.busyP; } running=true; first=0; const my=lid;
  return SH.busyP=(async()=>{ try{
    for(let i=0;i<4;i++){ again=false; if(!online()){ paint('offline'); return; } const C=await cloud(); if(!await C.session()){ paint('signin'); return; }
      const st=await C.designStamp(SH.rec.id); if(my!==lid) return; if(!st||st.archived_at||!st.shared_at){ await ended(st); return; }
      if(!SH.rec.doc||st.updated_at!==SH.rec.at||win){ if(busy()){ soon(900); return; } if(!await take(C,win)) return; }
      if(my!==lid) return; if(!(touched||SH.rec.pend||win||S.name!==SH.rec.name)) { paint('saved'); return; }
      touched=false; if(!dirty()){ if(SH.rec.pend){ SH.rec.pend=false; await keep(); } paint('saved'); return; }
      if(busy()){ touched=true; soon(900); return; } paint('saving');
      try{ const r=await send(C,{id:SH.rec.id,sig:SH.rec.sig,keepOld:!!win}); if(my!==lid) return; Object.assign(SH.rec,{doc:r.doc,sig:r.sig,at:r.at,name:r.doc.name,pend:touched}); await keep(); win=null; if(r.mine&&!touched&&!again){ paint('saved'); return; } if(touched&&!again){ soon(SH.times.wait); return; } }
      catch(e){ touched=true; if(e&&e.code==='conflict') continue; throw e; } }
    soon(3000);
  }catch(e){ touched=touched||!!(SH.rec&&SH.rec.pend); const off=!online()||e&&(e.offline||e.later); paint(e&&e.code==='signin'?'signin':off?'offline':'error'); if(!off) console.warn('Share',e); if(e&&/^(full|novideo)$/.test(e.code)&&told!==e.code){ told=e.code; UI.toast(e.message,7000); } soon(off?15000:30000); }
  finally{ running=false; if(again&&SH.on) soon(300); } })(); }
SH.sync=sync;
function soon(ms){ clearTimeout(t); t=setTimeout(()=>sync(),ms); }
function touch(){ if(!SH.on) return; if(SH.live&&!SH.live.idle) return; touched=true; if(SH.state==='clash') return; if(!SH.rec.pend){ SH.rec.pend=true; keep(); } if(!first) first=Date.now(); if(SH.state==='saved') paint('wait'); if(!running) soon(Math.max(300,Math.min(SH.times.wait,first+SH.times.max-Date.now()))); }
BD.on('changed',touch); BD.on('history',touch); $('bName').addEventListener('change',touch);
function poll(){ clearInterval(pollT); pollT=setInterval(()=>{ if(SH.on&&!document.hidden&&SH.state!=='clash') sync(); },SH.times.poll); }
window.addEventListener('online',()=>{ if(SH.on) sync(); }); window.addEventListener('offline',()=>{ if(SH.on&&!(SH.live&&!SH.live.idle)) paint('offline'); });
document.addEventListener('visibilitychange',()=>{ if(!SH.on||SH.state==='clash') return; if(!document.hidden||touched||SH.rec.pend) sync(); });

/* ---------- on and off ---------- */
const unlive=()=>{ try{ localStorage.removeItem('studio:live:at:'+lid); }catch(_){} };   /* from here on the board on this device is the newest, not the live document (board-live.js) */
async function start(rec){ SH.rec=rec; SH.on=true; mark(rec.id); paint('saved'); poll();
  if(Studio.flags&&Studio.flags.on('live')){ try{ await new Promise((ok,no)=>{ if(BD.live) return ok(); const s=document.createElement('script'); s.src='board-live.js'; s.onload=ok; s.onerror=no; document.head.appendChild(s); }); if(SH.on&&SH.rec===rec){ await BD.live.start(lid); return; } }catch(e){ console.warn('Live',e); } }
  unlive(); return sync(); }
function stop(){ clearTimeout(t); clearInterval(pollT); SH.on=false; SH.rec=null; touched=false; first=0; if(SH.live) SH.live.stop(); unlive(); paint('off'); }
/* the switch is off now (here, or by a teammate): this copy goes on as a board of your own; the team's copy is remembered, so switching on again brings back the same one */
async function letGo(){ const old={on:false,body:L.boardSig?L.boardSig(docNow()):null,id:SH.rec.id,link:ST.link,doc:SH.rec.doc,sig:SH.rec.sig,at:SH.rec.at,name:SH.rec.name}; stop(); mark(null); await L.idb.put(BK(lid),old); await K.keepLink(null); }
async function ended(st){ await letGo(); UI.toast(st?(st.archived_by||'A teammate')+' stopped sharing this board. Your copy stays here.':'The team’s copy is gone. Your copy stays here.',6000); }
SH.ended=ended;
SH.turnOn=async function(){ if(SH.on||SH.state==='turning') return; paint('turning');
  try{ const C=await cloud(); if(!C.shareReady) throw new Error('Sharing needs a newer Studio. Reload and try again.'); if(!await L.ensureMember('Sharing puts this board in the team’s list.')){ paint('off'); return false; }
    await C.shareReady(); if(BD.editing()) BD.commitEdit(); await BD.saveNow(); let rec=await L.idb.get(BK(lid)), lk=await K.loadLink();
    if(!lk&&rec&&rec.id&&await C.designStamp(rec.id)){ lk={...(rec.link||{}),id:rec.id}; await K.keepLink(lk); }
    if(lk&&!(rec&&rec.id===lk.id)) rec=null;
    if(!lk){ let name=S.name&&S.name!=='Untitled board'?S.name:'Board '+new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'}); const r=L.sameNameCheck&&await L.sameNameCheck(C,K.brandId(),'board',name,null,false,true); if(r&&r.name) name=r.name;
      const f=K.guessFolder()||K.folderList()[0]||null, x=await send(C,{newId:L.newDesignId(),name,folder:f,collections:f?[f]:undefined,series:Studio.series&&Studio.series.pending()||undefined});   /* started from a series page: it belongs to that series. A board that is saved already keeps its folder and series: nothing about them is sent */
      S.name=name; adopt({...S,name}); rec={id:x.id,doc:x.doc,sig:x.sig,at:x.at,name}; }
    await C.shareDesign((rec&&rec.id)||lk.id,true); rec={id:lk&&lk.id,doc:null,...(rec||{}),on:true,at:null,pend:true}; delete rec.link; delete rec.body; await L.idb.put(BK(lid),rec); L.haptic&&L.haptic('success'); await start(rec); return true; }
  catch(e){ paint('off'); throw e; } };
SH.turnOff=async function(){ if(!SH.on) return; const C=await cloud(); if(!online()) throw new Error('No connection. Try again when you are back online.');
  if(SH.live&&!SH.live.idle) await SH.live.last(); else if(SH.state!=='clash') await sync(); if(!SH.on) return; const id=SH.rec.id; await C.shareDesign(id,false,me()); if(SH.live) SH.live.say('off',{by:me()}); await letGo(); };

/* two people changed the same thing while apart: the known question (Update anyway keeps theirs in Versions, a copy keeps both) */
async function settle(){ const w=SH.who||{}, p=await L.conflictAsk({name:S.name,who:w.who,at:w.at}); if(p==='force') return sync('mine');
  if(p==='copy'){ const id=U.uid(), d=docNow(); d.name=S.name+' (copy)'; d.imgs=[...S.imgs]; await L.idb.put('board:'+id,JSON.stringify(d)); const list=BD.boards(); list.unshift({id,name:d.name,created:Date.now(),updated:Date.now(),frames:U.frames().length}); BD.saveIndex(list);
    const C=await cloud(), r=await C.getDesign(SH.rec.id), map=await pictures(C,r.recipe), doc={nodes:[],...r.recipe.doc,name:r.name}; if(!await BD.takeDoc(doc,()=>null)) return; adopt(doc); Object.assign(SH.rec,{doc,sig:r.sig,at:r.updated_at,name:r.name,pend:false}); touched=false; await keep(); await K.keepLink({...ST.link,sig:r.sig,paths:map}); paint('saved'); UI.toast('Your version is kept as “'+d.name+'” in Your boards.',6000); } }

/* ---------- the little sheet ---------- */
SH.open=function(){ if(SH.on&&SH.state==='clash') return settle(); if(SH.on&&SH.state==='signin') return L.ensureMember('Sign in to save this board to the team.').then(ok=>ok&&sync());
  const d=L.dialog(`<div class="dlg-body sh-body"><h3>Share</h3><div class="act-list set-list"><button type="button" class="act-row set-row" id="shSw" role="switch" aria-checked="${SH.on}"><span class="set-txt"><b>Share with team</b><small>Everyone can open and change it. It saves by itself.</small></span><span class="set-switch" aria-hidden="true"></span></button></div>
    <div id="shPeople" class="sh-people" hidden></div><p class="small status" data-say role="status">${esc(say())}</p>
    <div class="dlg-actions"><button type="button" class="mini" id="shLink">Copy link</button><button type="button" class="mini" id="shOk">Done</button></div></div>`,'sh-dlg');
  const q=s=>d.querySelector(s), sw=q('#shSw'), st=q('[data-say]'), draw=()=>{ sw.setAttribute('aria-checked',String(SH.on)); q('#shLink').hidden=!SH.on; const P=SH.live&&SH.live.people?SH.live.people():[], box=q('#shPeople'); box.hidden=!P.length; box.innerHTML=P.map(p=>`<span class="sh-p"><i style="background:${esc(p.color)}">${esc(p.ini)}</i><span dir="auto">${esc(p.name)}${p.me?' (you)':''}</span></span>`).join(''); };
  draw(); d.tabIndex=-1; d.focus(); q('#shOk').onclick=()=>d.close(); SH.redraw=()=>{ if(d.isConnected&&d.open) draw(); };
  q('#shLink').onclick=async()=>{ try{ await navigator.clipboard.writeText(link()); st.textContent='Link copied.'; }catch(_){ st.textContent=link(); } };
  sw.onclick=async()=>{ if(sw.disabled) return; sw.disabled=true; const on=!SH.on; sw.setAttribute('aria-checked',String(on)); st.className='small status'; st.textContent=on?'Sharing…':'Switching off…';
    try{ if(on){ await SH.turnOn(); st.textContent=SH.on?say():''; } else { await SH.turnOff(); st.textContent='Not shared now. Your copy stays; the team’s copy is put away, not deleted.'; } }
    catch(e){ st.className='small status err'; st.textContent=e&&e.plain?e.message:L.saveText?L.saveText(e):(e&&e.message)||'That didn’t work. Try again.'; } sw.disabled=false; draw(); };
  return d; };
$('shareB').onclick=()=>SH.open();
/* a shared board saves itself: Save opens the same little sheet */
const openSave=ST.openSave; ST.openSave=function(){ return SH.on?SH.open():openSave.apply(this,arguments); };

BD.on('opened',async()=>{ stop(); const id=lid=S.id; if(!id||new URLSearchParams(location.search).get('render')==='1') return; const rec=await L.idb.get(BK(id)), lk=await K.loadLink(); if(id!==lid) return;
  if(rec&&rec.on&&lk&&lk.id===rec.id) return start(rec);
  if(new URLSearchParams(location.search).get('share')==='1'){ history.replaceState(null,'','?id='+encodeURIComponent(id)); const d=SH.open(), sw=d&&d.querySelector&&d.querySelector('#shSw'); if(sw&&!SH.on) sw.click(); return; }
  if(!lk||!online()) return;   /* opened from Saved: is it one the team shares? */
  try{ const C=await cloud(); if(!C.designStamp||!(C.signedInHere&&C.signedInHere())) return; const st=await C.designStamp(lk.id); if(id!==lid||SH.on||!st||!st.shared_at||st.archived_at) return; const r={on:true,id:lk.id,doc:null,sig:null,at:null,pend:false}; await L.idb.put(BK(id),r); await start(r); }catch(_){} });
paint('off');
})();
