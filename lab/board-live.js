/* Board: working on a shared board together (bc-live, preview "live"). Loaded by board-share.js only for a shared board with the preview on.
   The board is a Yjs document: one map of layers, each a map of its settings (_c class, _p parent, _o place in the order, _t words), plus the board's own
   settings (m), where its photos are in the bucket (pics) and a few notes (sys). The canvas (Konva) stays the thing you work on:
     push()   what is different on the canvas since the last look (shadow) goes into the document, layer by layer, setting by setting
     apply()  what teammates changed goes onto the canvas: only those layers, only those settings; never the thing you are dragging, cropping or typing in
   Changes travel two ways: at once over a private Realtime channel (board:<design id>), and into the table board_updates, which is the truth. A message that
   gets lost, comes late or twice does no harm: the rows are read again on a gap, on coming back and now and then. Rows are folded into board_snapshots.
   One person (the lowest id among those looking) keeps the saved design fresh when it is quiet and takes in saves of people without live. */
(function(){
const BD=window.BD, L=Studio.lab, S=BD.S, U=BD.util, UI=BD.UI, ST=BD.studio, FL=BD.flat, SH=BD.share, main=BD.main, kind=U.kind, $=id=>document.getElementById(id);
const {same,DER,META}=FL, LV=BD.live={}, MINE='mine', SYS='sys', NET='net', BOX=['group','mask','bool'], LOOSE=/^(frame-bg|flex-bg)/, T=SH.times;
let R=null;
const raw=v=>v&&typeof v==='object'?JSON.parse(JSON.stringify(v)):v;
const b64=u=>{ let s=''; for(let i=0;i<u.length;i+=8192) s+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(s); };
const un64=s=>{ const b=atob(s), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; };
const lib=()=>window.Y?Promise.resolve():new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='../assets/vendor/yjs/yjs.js'; s.onload=ok; s.onerror=no; document.head.appendChild(s); });
const own=id=>id&&!/^(brand|team):/.test(String(id));

/* ======================================================================
   places in the order: short words that sort; there is always one between two others
   ====================================================================== */
const AB='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', N4=62**4, rnd=n=>Math.floor(Math.random()*n);
const num4=n=>{ let s=''; for(let i=0;i<4;i++){ s=AB[n%62]+s; n=Math.floor(n/62); } return s; }, val4=s=>{ let n=0; for(let i=0;i<4;i++) n=n*62+Math.max(0,AB.indexOf(s[i]||'0')); return n; }, tail=()=>AB[1+rnd(61)]+AB[1+rnd(61)];
function between(a,b){ a=a||''; if(b!=null&&a>=b) b=null; if(b==null){ const n=a?val4(a)+1+rnd(3):N4/4; if(n<N4) return num4(n)+tail(); }
  let s=''; for(let i=0;;i++){ const x=i<a.length?AB.indexOf(a[i]):0, y=b!=null&&i<b.length?AB.indexOf(b[i]):62; if(y-x>1) return s+AB[x+1+rnd(Math.min(8,y-x-1))]+tail(); s+=AB[x]; if(y!==x) b=null; } }
LV.between=between;

/* ======================================================================
   the document
   ====================================================================== */
const isText=c=>c==='Text';
function makeNode(c,p,o,a){ const y=new Y.Map(); y.set('_c',c); y.set('_p',p); y.set('_o',o); for(const k in a){ if(k==='text'&&isText(c)) y.set('_t',new Y.Text(String(a.text))); else if(a[k]!==undefined) y.set(k,raw(a[k])); } return y; }
const textOf=y=>{ const t=y.get('_t'); return t?t.toString():undefined; };
function attrs(y){ const a={}; y.forEach((v,k)=>{ if(k[0]!=='_') a[k]=v; }); const t=textOf(y); if(t!==undefined) a.text=t; return a; }
/* one change in the middle of the words; mostly new words are put in whole, so two people writing something else don't end up with both glued together */
function setText(y,s){ s=String(s); const t=y.get('_t'), o=t?t.toString():''; if(t&&o===s) return; let i=0, j=0; while(i<o.length&&i<s.length&&o[i]===s[i]) i++; while(j<o.length-i&&j<s.length-i&&o[o.length-1-j]===s[s.length-1-j]) j++;
  if(/[\ud800-\udbff]/.test(o[i-1]||'')) i--; if(/[\udc00-\udfff]/.test(o[o.length-j]||'')) j--;
  if(!t||(i+j)*2<Math.max(o.length,1)){ y.set('_t',new Y.Text(s)); return; } if(o.length-i-j>0) t.delete(i,o.length-i-j); if(s.length-i-j>0) t.insert(i,s.slice(i,s.length-j)); }
/* where a layer hangs: a parent that is gone, or two groups put into each other at the same moment, fall back to the board itself (the same way for everyone) */
function parentOf(n,k){ const y=n.get(k), p=y&&y.get('_p')||''; if(!p) return ''; if(!n.has(p)) return ''; const seen=[k]; let q=p; while(q&&n.has(q)){ if(seen.includes(q)){ const ring=seen.slice(seen.indexOf(q)); return ring.includes(k)&&ring.slice().sort()[0]===k?'':p; } seen.push(q); q=n.get(q).get('_p')||''; } return p; }
function tree(n){ const K=new Map([['',[]]]); n.forEach((y,k)=>{ const p=parentOf(n,k); (K.get(p)||K.set(p,[]).get(p)).push(k); }); const o=k=>n.get(k).get('_o')||''; K.forEach(l=>l.sort((a,b)=>{ const x=o(a), y=o(b); return x<y?-1:x>y?1:a<b?-1:a>b?1:0; })); return K; }
const isBox=c=>c==='Group';
function flatY(r){ const n=r.n, K=tree(n), N=new Map(), O=new Map(); const walk=p=>{ const l=K.get(p)||[]; O.set(p,l); l.forEach(k=>{ const y=n.get(k), c=y.get('_c'); N.set(k,{c,p,a:attrs(y)}); if(isBox(c)) walk(k); }); }; walk(''); const meta={}; META.forEach(m=>{ if(r.m.has(m)) meta[m]=r.m.get(m); }); return {N,K:O,meta}; }
/* cur against prev → the document, only what differs. skip = layers that wait for their photo */
function write(r,cur,prev,skip,origin){ const n=r.n; skip=skip||(()=>false);
  r.doc.transact(()=>{
    const list=p=>(cur.K.get(p)||[]).filter(k=>!skip(k)), o=k=>{ const y=n.get(k); return y?y.get('_o')||'':null; };
    const add=k=>{ const c=cur.N.get(k); if(!c||n.has(k)) return; if(c.p&&!n.has(c.p)) revive(c.p); const l=list(c.p), i=l.indexOf(k); let a=null, b=null; for(let j=i-1;j>=0&&a==null;j--) if(n.has(l[j])) a=o(l[j]); for(let j=i+1;j<l.length&&b==null;j++) if(n.has(l[j])) b=o(l[j]); n.set(k,makeNode(c.c,c.p,between(a,b),c.a)); };
    /* someone deleted it while it was being worked on here: it comes back, with what holds it and what is in it */
    const revive=k=>{ add(k); const dn=q=>list(q).forEach(x=>{ if(!prev.N.has(x)||LOOSE.test((cur.N.get(x).a.name)||'')||q===k){ add(x); if(cur.K.has(x)) dn(x); } }); if(cur.K.has(k)) dn(k); };
    for(const [k,s] of prev.N) if(!cur.N.has(k)&&n.has(k)){ if(prev.K.has(k)){ let x=0, y=0; for(let q=s,g=0;q&&g<50;q=prev.N.get(q.p),g++){ x+=q.a.x||0; y+=q.a.y||0; } r.sys.set('at:'+k,[x,y]); } n.delete(k); }
    for(const [k,c] of cur.N){ if(skip(k)) continue; const p=prev.N.get(k); if(!p||p.c!==c.c){ if(p&&n.has(k)) n.delete(k); if(!n.has(k)) add(k); else { const y=n.get(k), a=attrs(y); for(const q in c.a) if(!same(a[q],c.a[q])){ if(q==='text'&&isText(c.c)) setText(y,c.a[q]); else y.set(q,raw(c.a[q])); } } continue; }
      if(p.a===c.a) continue; const did=[]; for(const q in c.a) if(!same(p.a[q],c.a[q])) did.push(q); for(const q in p.a) if(!(q in c.a)) did.push(q); if(did.every(q=>DER.test(q))) continue;   // only worked-out settings (a crop once the photo is there): every device does that itself
      const y=n.get(k); if(!y){ revive(k); continue; } did.forEach(q=>{ const v=c.a[q]; if(q==='text'&&isText(c.c)) setText(y,v||''); else if(v===undefined) y.delete(q); else y.set(q,raw(v)); }); }
    /* parents and order */
    for(const [p] of cur.K){ if(p&&!n.has(p)) continue; const l=list(p), old=prev.K.get(p)||[], was=old.filter(k=>cur.N.has(k)&&cur.N.get(k).p===p), move=new Set(FL.moved(was,l)); l.forEach(k=>{ const q=prev.N.get(k); if(q&&q.p!==p) move.add(k); }); if(!move.size) continue;
      l.forEach((k,i)=>{ if(!move.has(k)||!n.has(k)) return; let a=null, b=null; for(let j=i-1;j>=0&&a==null;j--) a=o(l[j]); for(let j=i+1;j<l.length&&b==null;j++) if(!move.has(l[j])) b=o(l[j]); const y=n.get(k); if(y.get('_p')!==p) y.set('_p',p); y.set('_o',between(a,b)); }); }
    META.forEach(m=>{ if(!same(cur.meta[m],prev.meta[m])){ if(cur.meta[m]===undefined) r.m.delete(m); else r.m.set(m,raw(cur.meta[m])); } });
  },origin); }

/* ======================================================================
   the canvas → the document
   ====================================================================== */
/* every layer has its own name. old = a board from before: the name comes from its place, so it is the same on every device */
const placeId=(p,name,cnt)=>('n-'+FL.synth(p,name,cnt)).replace(/[^\w-]+/g,'_');
function names(old){ const seen=new Set(), walk=(box,p)=>{ const cnt={}; box.getChildren().forEach(x=>{ const id=x.id(); if(!id){ if(!LOOSE.test(x.name()||'')) x.id(old?placeId(p,x.name()||x.getClassName(),cnt):U.uid()); } else if(seen.has(id)) x.id(U.uid()); if(x.id()) seen.add(x.id()); if(x.getChildren) walk(x,x.id()||''); }); }; walk(main,''); }
const metaNow=()=>{ const m={name:S.name,dpi:S.dpi}; if(S.bg) m.bg=S.bg; if(S.styles) m.styles=S.styles; return m; };
function canvas(){ names(); const N=new Map(), K=new Map(), ed=BD.editNode(); const walk=(box,p)=>{ const out=[], cnt={}; K.set(p,out); box.getChildren().forEach(x=>{ const k=x.id()||FL.synth(p,x.name()||x.getClassName(),cnt), a=BD.attrsOf(x); if(x===ed) delete a.visible; N.set(k,{c:x.getClassName(),p,a,node:x}); out.push(k); if(x.getChildren) walk(x,k); }); }; walk(main,'');
  return {N,K,meta:metaNow()}; }
/* what the shadow remembers: copies, so a list changed in place is seen */
function keepShadow(r,cur,skip){ const N=new Map(), K=new Map(); for(const [k,c] of cur.N){ const p=r.sh.N.get(k); if(skip(k)){ if(p) N.set(k,{...p,node:c.node}); continue; } const a={}; for(const q in c.a){ const v=c.a[q]; a[q]=v&&typeof v==='object'?(p&&same(p.a[q],v)?p.a[q]:raw(v)):v; } N.set(k,{c:c.c,p:c.p,a,node:c.node}); }
  for(const [p,l] of cur.K) if(!p||N.has(p)) K.set(p,l.filter(k=>N.has(k)&&N.get(k).p===p)); r.sh={N,K,meta:raw(cur.meta)}; }
function waiting(r,cur){ const w=new Set(), pic=a=>[a.imgId,a.fillTex].filter(id=>own(id)&&!r.pics.has(id)&&!r.nopic.has(id)); const need=new Set();
  for(const [k,c] of cur.N){ const l=pic(c.a); if(l.length){ w.add(k); l.forEach(x=>need.add(x)); } }
  if(w.size){ const all=k=>w.has(k)||(BOX.includes(cur.N.get(k).a.kind)&&!r.sh.N.has(k)&&cur.K.get(k).length>0&&cur.K.get(k).every(all)&&(w.add(k),true)); for(const k of cur.N.keys()) all(k); }
  need.forEach(id=>upload(r,id)); return w; }
const occupied=()=>BD.busyMove()||BD.editing()||!!(UI.cropping&&UI.cropping());
function push(origin){ const r=R; if(!r||!r.ready) return; if(occupied()){ clearTimeout(r.pt); r.pt=setTimeout(()=>push(origin),400); return; }
  const cur=canvas(), w=waiting(r,cur), skip=k=>w.has(k); markLive(r,w); r.held=[...w].filter(k=>!r.sh.N.has(k)); write(r,cur,r.sh,skip,origin||MINE); keepShadow(r,cur,skip); r.pushes++; if(r.late.size) soonApply(); }

/* photos: up first, then the layer goes to the others */
async function upload(r,id){ if(r.ups.has(id)) return; r.ups.add(id); if(/^vid:/.test(id)) return sendVid(r,id); try{ const lk=ST.link, at=lk&&lk.paths&&lk.paths[id]; let path=at; if(!path){ if(navigator.onLine===false) throw Object.assign(new Error('offline'),{offline:true}); const b=await ST.kit.blobOf(id); if(!b){ r.nopic.add(id); } else { const png=b.type==='image/png', f=await r.C.prepareFile(b,{what:'photo',remake:()=>ST.kit.redraw(id,png)}); path=ST.kit.brandId()+'/'+r.id+'/live/'+id+(f.type==='image/png'?'.png':f.type==='image/webp'?'.webp':'.jpg'); await r.C.putFile(path,f); } }
    if(R!==r) return; if(path) r.doc.transact(()=>r.pics.set(id,path),SYS); r.ups.delete(id); if(!r.ups.size) push(MINE); }
  catch(e){ if(R!==r) return; if(!(e&&(e.offline||e.later))) console.warn('Live photo',e); r.timer(()=>{ r.ups.delete(id); push(MINE); },e&&e.offline?5000:15000); } }
/* a video: the file goes to the team once, like in every other save; the document only says that it is there. Partners see its picture, then their small copy plays */
async function sendVid(r,id){ state(r); try{ await BD.videos(); await StudioVideo.toTeam([id.slice(4)],{C:r.C,brand:ST.kit.brandId(),author:ST.kit.who()}); if(R!==r) return; r.doc.transact(()=>r.pics.set(id,'video'),SYS); r.ups.delete(id); if(!r.ups.size) push(MINE); state(r); }
  catch(e){ if(R!==r) return; const off=e&&(e.offline||e.later); if(!off){ console.warn('Live video',e); if(!r.vsaid){ r.vsaid=true; UI.toast(e&&e.plain?e.message:'The video could not be sent to the team. Trying again.',6000); } } r.timer(()=>{ r.ups.delete(id); push(MINE); },off?5000:60000); } }
BD.picFrom=async id=>{ const r=R, lk=ST.link, p=(r&&r.pics&&r.pics.get(id))||(lk&&lk.paths&&lk.paths[id]); if(!p) return null; const b=await (await L.cloud()).download(p); if(b){ await L.idb.put('bimg:'+id,b); S.imgs.add(id); } return b||null; };

/* ======================================================================
   the document → the canvas
   ====================================================================== */
function heard(events,t){ const r=R; if(!r||t.origin===MINE) return; for(const e of events){ if(e.target===r.n) e.changes.keys.forEach((_,k)=>r.todo.add(k)); else { const k=e.path[0]; r.todo.add(k); if(e.target===r.n.get(k)&&(e.keys.has('_p')||e.keys.has('_o'))) r.shape=true; } if(e.target===r.n) r.shape=true; } soonApply(); }
function soonApply(){ const r=R; if(!r||r.raf) return; r.raf=setTimeout(()=>{ r.raf=0; if(R===r) apply(); },document.hidden?250:24); }
const alive=(r,k)=>{ const s=r.sh.N.get(k); if(s&&s.node&&s.node.getStage()) return s.node; if(!s) return null; const c=canvas().N; for(const [q,v] of r.sh.N) if(c.has(q)) v.node=c.get(q).node; return s.node&&s.node.getStage()?s.node:null; };
function apply(){ const r=R; if(!r||!r.ready||(!r.todo.size&&!r.late.size&&!r.metaTodo)) return; const keys=new Set([...r.late,...r.todo]), had=r.late.size; r.late=new Set(); r.todo=new Set(); const n=r.n, sh=r.sh;
  const lock=new Set(), hands=BD.editing()?[BD.editNode()]:occupied()?[...S.sel]:[]; hands.forEach(x=>lock.add(x)); const locked=x=>{ for(const h of hands) if(h===x||x.isAncestorOf&&x.isAncestorOf(h)) return true; return false; };
  let shape=r.shape||had, list=false, touchedSel=false, gone=false, frames=false; r.shape=false; const fix=new Set(), sort=new Set(), dead=[];
  /* a layer whose holder went away while someone put it there, or two groups put into each other: it hangs on the board. One of us writes that down (with the place it had) */
  if(shape){ const fixP=[]; sh.N.forEach((s,k)=>{ if(n.has(k)&&parentOf(n,k)!==s.p) keys.add(k); }); keys.forEach(k=>{ const y=n.get(k); if(y&&(y.get('_p')||'')!==parentOf(n,k)) fixP.push(k); });
    if(fixP.length&&lead(r)) r.timer(()=>r.doc.transact(()=>fixP.forEach(k=>{ const y=n.get(k); if(!y||(y.get('_p')||'')===parentOf(n,k)) return; const at=r.sys.get('at:'+y.get('_p')); y.set('_p',''); if(at){ y.set('x',(y.get('x')||0)+at[0]); y.set('y',(y.get('y')||0)+at[1]); } }),SYS),0); }
  const ensure=k=>{ if(sh.N.has(k)) return alive(r,k); const y=n.get(k); if(!y) return null; const p=parentOf(n,k), box=p?ensure(p):main; if(!box||!box.add) return null; const a=raw(attrs(y)), x=BD.rebuild({c:y.get('_c'),a}); if(isText(y.get('_c'))) font(x);
    if(BD.stickers&&a.kind==='sticker') BD.stickers.need([{a}]).then(()=>{ if(x.getStage()){ BD.decorate(x); main.batchDraw(); } }); box.add(x); sh.N.set(k,{c:y.get('_c'),p,a:{},node:x}); if(isBox(y.get('_c'))) sh.K.set(k,[]); const l=sh.K.get(p)||sh.K.set(p,[]).get(p); l.push(k); sort.add(p); fix.add(k); remember(k,x,null); list=true; shape=true; if(a.kind==='frame'||p==='') frames=true; return x; };
  const remember=(k,x,only)=>{ const s=sh.N.get(k), now=BD.attrsOf(x); if(!only){ s.a={}; for(const q in now) s.a[q]=raw(now[q]); return; } only.forEach(q=>{ if(now[q]===undefined) delete s.a[q]; else s.a[q]=raw(now[q]); }); for(const q of new Set([...Object.keys(now),...Object.keys(s.a)])) if(DER.test(q)){ if(now[q]===undefined) delete s.a[q]; else s.a[q]=raw(now[q]); } };
  const changedKeys=new Map();
  for(const k of keys){ const y=n.get(k); if(!y){ if(sh.N.has(k)) dead.push(k); continue; } if(!sh.N.has(k)){ ensure(k); continue; }
    const x=alive(r,k), s=sh.N.get(k); if(!x){ r.late.add(k); continue; } if(lock.has(x)){ r.late.add(k); continue; }
    if(s.c!==y.get('_c')){ if(locked(x)){ r.late.add(k); continue; } x.destroy(); const l=sh.K.get(s.p); if(l) l.splice(l.indexOf(k),1); sh.N.delete(k); ensure(k); continue; }
    const want=attrs(y), now=BD.attrsOf(x), set={}, did=[]; for(const q of new Set([...Object.keys(want),...Object.keys(s.a)])){ const v=want[q]; if(same(v,s.a[q])) continue; if(!same(now[q],s.a[q])&&!DER.test(q)&&!same(now[q],v)){ r.late.add(k); continue; } set[q]=raw(v); did.push(q); }
    if(did.length){ x.setAttrs(set); changedKeys.set(k,did); fix.add(k); if(did.some(q=>/^(label|text|visible|locked|kind|compMain)$/.test(q))) list=true; if(U.isFrame(x)) frames=true; }
    const p=parentOf(n,k); if(p!==s.p){ if(locked(x)){ r.late.add(k); continue; } const at=alive(r,k).getParent(), atKey=s.p; const box=p?ensure(p):main; if(!box||!box.add||(x.isAncestorOf&&x.isAncestorOf(box))){ r.late.add(k); continue; }
      const was=atKey?alive(r,atKey):main; if(was&&at!==was){ r.late.add(k); continue; }   // moved here too, and not told yet
      x.moveTo(box); const l=sh.K.get(s.p); if(l&&l.includes(k)) l.splice(l.indexOf(k),1); s.p=p; (sh.K.get(p)||sh.K.set(p,[]).get(p)).push(k); sort.add(p); fix.add(k); list=true; shape=true; } else if(shape) sort.add(p); }
  for(const k of dead){ const s=sh.N.get(k); if(!s) continue; const x=alive(r,k); if(x&&locked(x)){ r.late.add(k); continue; } if((sh.K.get(k)||[]).some(c=>n.has(c)&&parentOf(n,c)===k)) { r.late.add(k); continue; }
    const drop=q=>{ (sh.K.get(q)||[]).slice().forEach(drop); const t=sh.N.get(q); if(!t) return; const l=sh.K.get(t.p); if(l&&l.includes(q)) l.splice(l.indexOf(q),1); sh.N.delete(q); sh.K.delete(q); }; drop(k); if(x){ if(U.isFrame(x)) frames=true; /* something not told yet is in it: it stays, on the board */ [...(x.find?x.find('.obj'):[])].filter(c=>r.held.includes(c.id())).forEach(c=>U.reparent(c,main)); x.destroy(); } gone=list=true; }
  /* order */
  if(shape&&sort.size){ const K=tree(n); for(const p of sort){ const box=p?alive(r,p):main, want=(K.get(p)||[]).filter(k=>sh.N.has(k)&&sh.N.get(k).p===p); if(!box||!box.children) continue; if(hands.some(h=>h.getParent()===box)&&BD.busyMove()){ (K.get(p)||[]).forEach(k=>r.late.add(k)); continue; }
      const node=new Map(want.map(k=>[sh.N.get(k).node,k])), kids=box.children, now=kids.filter(c=>node.has(c)).map(c=>node.get(c)), before=sh.K.get(p)||[], b0=before.filter(k=>now.includes(k)&&!fix.has(k)), n0=now.filter(k=>!fix.has(k));
      if(b0.join()!==n0.join()){ want.forEach(k=>r.late.add(k)); continue; }   // put in another order here a moment ago: that goes out first
      if(now.join()!==want.join()){ const out=[], q=want.map(k=>sh.N.get(k).node); kids.forEach(c=>{ if(!node.has(c)) out.push([c,kids.slice(0,kids.indexOf(c)).reverse().find(d=>node.has(d))||null]); }); const res=q.slice(); out.reverse().forEach(([c,a])=>res.splice(a?res.indexOf(a)+1:0,0,c)); box.children=res; box._setChildrenIndices(); box._clearSelfAndDescendantCache&&box._clearSelfAndDescendantCache('absoluteTransform'); list=true; }
      sh.K.set(p,want); } }
  /* what drawing needs besides the settings */
  let vids=false; const boxes=new Set(); for(const k of fix){ const s=sh.N.get(k), x=s&&s.node; if(!x||!x.getStage()) continue; const did=changedKeys.get(k), any=re=>!did||did.some(q=>re.test(q)); if(S.sel.includes(x)) touchedSel=true;
    if(isText(s.c)){ if(any(/^(text|width|autoW|font|fillTex)/)){ if(x.getAttr('autoW')&&did&&did.includes('text')) x.width(undefined); BD.prepText(x); font(x); } } else if(s.c==='Image'){ if(any(/^(imgId|path)$/)||!x.image()) BD.putPic(x); else if(any(/^(width|height|crop|foc|stretch)/)) BD.applyCrop(x); if(any(/^(stk|mask|vid)/)) BD.prepPic(x); if(did&&did.includes('vid')) vids=true; }
    BD.decorate(x); if(x.getStage()&&!U.isFrame(x)&&(s.c==='Image'||x.getAttr('lblur')||x.isCached())) BD.applyFx(x); for(let g=x.getParent();g&&g!==main;g=g.getParent()) if(BOX.includes(kind(g))||g.isCached()) boxes.add(g); if(did) remember(k,x,did); }
  boxes.forEach(g=>{ BD.decorate(g); if(g.isCached()) BD.applyFx(g); }); if(vids&&window.StudioVideoLayers) StudioVideoLayers.sync();
  for(const g of boxes){ const s=sh.N.get(g.id()); if(s) remember(g.id(),g,[]); }
  if(r.metaTodo){ r.metaTodo=false; const m={}; META.forEach(q=>{ if(r.m.has(q)) m[q]=raw(r.m.get(q)); }); if(S.name===sh.meta.name){ SH.adopt(m); sh.meta=raw(metaNow()); } }
  if(S.entered&&!S.entered.getStage()) S.entered=null;
  if(gone&&S.sel.some(x=>!x.getStage())) BD.select(S.sel.filter(x=>x.getStage())); else if(touchedSel){ BD.tr.forceUpdate(); if(!$('right').contains(document.activeElement)&&UI.paintProps) UI.paintProps(); }
  if(list){ clearTimeout(r.lt); r.lt=setTimeout(()=>{ if(R===r) BD.emitDoc(); },r.lt0&&Date.now()-r.lt0<250?250:0); r.lt0=Date.now(); }
  if(frames||shape) BD.paintUI(); main.batchDraw(); if(Object.values(r.cur).some(c=>c.ids.length)) BD.ui.batchDraw(); BD.scheduleSave(); r.applies++; }
function font(x){ const f=x.fontFamily(), st=x.fontStyle(); BD.ensureFont(f,st).then(()=>{ if(x.getStage()&&x._setTextData){ x._setTextData(); main.batchDraw(); } }); }

/* ======================================================================
   the wire
   ====================================================================== */
function sendOut(r){ r.ot=0; if(!r.out.length) return; const u=r.out.length===1?r.out[0]:Y.mergeUpdates(r.out); r.out=[]; r.un=r.un?Y.mergeUpdates([r.un,u]):u; keepUn(r); const s=b64(u); if(s.length<=60000) cast(r,'u',{c:r.client,s:++r.seq,u:s}); else r.big=true; rowSoon(r,T.rows); }   // a big one (a pasted drawing) goes by its row only: messages have a size limit
function cast(r,event,payload){ if(!r.joined||!r.ch) return; try{ r.ch.ch.send({type:'broadcast',event,payload}); }catch(_){} }
const unsent=r=>{ const l=[r.sending,r.un,...r.out].filter(Boolean); return l.length>1?Y.mergeUpdates(l):l[0]||null; };
/* leaving the page: the browser's database may not finish in time, localStorage always does */
const STASH='studio:live:';
function stash(r){ const u=unsent(r); try{ if(u&&u.length<700000) localStorage.setItem(STASH+r.lid,JSON.stringify({id:r.id,u:b64(u)})); }catch(_){} }
/* "this board was worked on live": then the document is the newest there is, and the board as kept on this device can be a second older (it saves a little later).
   Read as a change it would take back the last things done, for everyone. w = layers that still wait for their photo: only the board has those */
const AT='studio:live:at:', markLive=(r,w)=>{ const s=JSON.stringify({id:r.id,w:[...w]}); if(s!==r.mark) try{ localStorage.setItem(AT+r.lid,r.mark=s); }catch(_){} };
LV.unmark=lid=>{ try{ localStorage.removeItem(AT+lid); }catch(_){} };
async function newest(r,A){ let m=null; try{ m=JSON.parse(localStorage.getItem(AT+r.lid)||'null'); }catch(_){} if(!m||m.id!==r.id) return; names(true); const kept=FL.flat(JSON.parse(BD.docJson())), C=FL.copy(A);
  for(const k of m.w||[]){ const n=kept.N.get(k); if(!n) continue; if(!C.N.has(k)){ const p=n.p&&C.N.has(n.p)?n.p:'', l=C.K.get(p)||C.K.set(p,[]).get(p), src=kept.K.get(n.p)||[]; let i=0; for(let j=src.indexOf(k)-1;j>=0;j--){ const q=l.indexOf(src[j]); if(q>=0){ i=q+1; break; } } l.splice(i,0,k); C.N.set(k,{...n,p}); if(kept.K.has(k)&&!C.K.has(k)) C.K.set(k,[]); } else C.N.set(k,{...C.N.get(k),a:n.a}); }
  if(FL.delta(kept,C).real) await BD.takeDoc(raw(FL.unflat(C)),()=>null); await BD.saveNow(); LV.unmark(r.lid); }
function unstash(r){ try{ const x=JSON.parse(localStorage.getItem(STASH+r.lid)||'null'); return x&&x.id===r.id?un64(x.u):null; }catch(_){ return null; } }
/* what this device has and the table has not, whatever the lists say: everything local is put on a copy of the table; what that copy didn't know comes out */
function missing(r,sn,rows){ const d=new Y.Doc(), out=[]; d.transact(()=>{ if(sn&&sn.data) Y.applyUpdate(d,un64(sn.data)); rows.forEach(x=>{ try{ Y.applyUpdate(d,un64(x.data)); }catch(_){} }); }); d.on('update',u=>out.push(u)); Y.applyUpdate(d,Y.encodeStateAsUpdate(r.doc)); d.destroy(); return out.length?Y.mergeUpdates(out):null; }
function keepUn(r){ const u=r.sending&&r.un?Y.mergeUpdates([r.sending,r.un]):r.sending||r.un; if(!u) try{ localStorage.removeItem(STASH+r.lid); }catch(_){} L.idb.put('byq:'+r.lid,u?{id:r.id,u}:null).catch(()=>{}); }
function keepState(r){ clearTimeout(r.kt); r.kt=0; return L.idb.put('by:'+r.lid,{id:r.id,u:Y.encodeStateAsUpdate(r.doc)}).catch(()=>{}); }
function rowSoon(r,ms){ if(!r.rt) r.rt=setTimeout(()=>{ r.rt=0; row(r); },ms); }
async function row(r){ if(r.sending||!r.un||R!==r) return; if(navigator.onLine===false){ state(r); return; } r.sending=r.un; r.un=null;
  try{ const id=await r.C.boardAdd(r.id,{client:r.client,author:ST.kit.who(),data:b64(r.sending)}); r.sending=null; r.wait=0; r.seen.add(id); r.rows.add(id); keepUn(r); if(r.big){ r.big=false; cast(r,'u',{c:r.client,s:++r.seq,big:1}); } if(r.un) rowSoon(r,T.rows); }
  catch(e){ r.un=r.un?Y.mergeUpdates([r.sending,r.un]):r.sending; r.sending=null; r.wait=Math.min(30000,(r.wait||1000)*2); rowSoon(r,r.wait); }
  state(r); }
/* read what the table has and this board doesn't: rows first, then a newer snapshot (rows are only taken away after the snapshot that holds them is stored) */
async function catchUp(r){ if(r.reading){ r.readAgain=true; return r.reading; } return r.reading=(async()=>{ try{ do{ r.readAgain=false;
    const rows=await r.C.boardRows(r.id,Math.max(0,r.last-20)); const sn=await r.C.boardSnap(r.id,r.snap); if(R!==r) return;
    if(r.blind){ r.blind=false; if(!r.sending){ const m=missing(r,sn,rows); if(m){ r.un=m; keepUn(r); rowSoon(r,0); } } }
    const got=rows.filter(x=>!r.seen.has(x.id)); r.doc.transact(()=>{ if(sn&&sn.data) Y.applyUpdate(r.doc,un64(sn.data),NET); got.forEach(x=>{ try{ Y.applyUpdate(r.doc,un64(x.data),NET); }catch(e){ console.warn('Live row',x.id,e); } }); },NET);
    if(sn) r.snap=sn.rev; got.forEach(x=>{ r.seen.add(x.id); r.rows.add(x.id); r.last=Math.max(r.last,x.id); r.size+=x.data.length; }); if(r.seen.size>4000) r.seen=new Set([...r.seen].slice(-1000)); }while(r.readAgain&&R===r); }
  finally{ r.reading=null; } })(); }
const later=(r,ms)=>r.timer(()=>catchUp(r).catch(()=>{}),ms);
function onU(r,p){ if(!p||p.c===r.client) return; const was=r.heard[p.c]; r.heard[p.c]=Math.max(was||0,p.s); if(p.big){ later(r,0); return; } try{ Y.applyUpdate(r.doc,un64(p.u),NET); }catch(e){ console.warn('Live message',e); }
  if((was&&p.s!==was+1)||r.doc.store.pendingStructs){ if(!r.gap){ r.gap=1; r.timer(()=>{ r.gap=0; catchUp(r).then(()=>{ if(r.doc.store.pendingStructs) later(r,3000); }).catch(()=>{}); },T.rows+600); } } }
async function join(r){ if(r.ch||r.joining||navigator.onLine===false||R!==r) return; r.joining=true; let ch=null; try{ ch=r.ch=await r.C.liveChannel('board:'+r.id,r.client); } finally{ r.joining=false; } if(R!==r){ ch.close(); return; } const c=ch.ch;
  c.on('broadcast',{event:'u'},m=>{ if(R===r) onU(r,m.payload); }).on('broadcast',{event:'c'},m=>{ if(R===r) cursor(r,m.payload); }).on('broadcast',{event:'off'},()=>{ if(R===r) refresh(r,true); }).on('presence',{event:'sync'},()=>{ if(R===r) people(r); });
  c.subscribe(st=>{ if(R!==r||r.ch!==ch) return; r.joined=st==='SUBSCRIBED'; if(r.joined){ r.back=0; here(r); catchUp(r).then(()=>state(r)).catch(()=>{}); later(r,T.rows+800); } else { people(r); r.ch=null; try{ ch.close(); }catch(_){} r.back=Math.min(30000,(r.back||1000)*2); clearTimeout(r.jt); r.jt=setTimeout(()=>join(r).catch(()=>{}),r.back); } state(r); }); }
const COL=['#2563eb','#c2410c','#0f766e','#9333ea','#be123c','#4d7c0f','#0369a1','#a16207'];
const colorOf=s=>{ let h=0; for(const c of String(s)) h=(h*31+c.codePointAt(0))>>>0; return COL[h%COL.length]; };
const initials=s=>{ const w=String(s).trim().split(/\s+/).filter(Boolean), f=x=>Array.from(x)[0]||''; return U.AR.test(s)?f(w[0]||''):(f(w[0]||'?')+(w[1]?f(w[1]):'')).toUpperCase(); };
function here(r){ if(r.joined) r.ch.ch.track({id:r.client,name:ST.kit.who()||'',color:colorOf(ST.kit.who()||r.client),v:!document.hidden}).catch(()=>{}); }
/* who is on this board: a face per person (the same name on two devices is one) */
function people(r){ const st=r.joined&&r.ch?r.ch.ch.presenceState():{}; r.all=Object.values(st).map(l=>l[l.length-1]).filter(x=>x&&x.id); const seen=new Set([ST.kit.who()||r.client]), out=[]; r.all.forEach(x=>{ if(x.id===r.client) return; const k=x.name||x.id; if(seen.has(k)) return; seen.add(k); out.push({id:x.id,name:x.name||'Teammate',color:COL.includes(x.color)?x.color:COL[0],ini:initials(x.name||'?')}); }); r.others=out;
  const el=$('shAv'), esc=L.esc; el.hidden=!out.length; el.innerHTML=out.slice(0,4).map(p=>`<i style="background:${p.color}">${esc(p.ini)}</i>`).join('')+(out.length>4?`<i class="sh-n">+${out.length-4}</i>`:''); const ids=new Set(r.all.map(x=>x.id)); if([...ids].some(i=>!r.met.has(i))) sayPick(); r.met=ids; for(const c in r.cur) if(!ids.has(c)) dropCursor(r,c); if(SH.redraw) SH.redraw(); state(r); }
const lead=r=>{ if(!r.joined||!r.all.length) return true; const v=r.all.filter(x=>x.v), l=(v.length?v:r.all).map(x=>x.id).sort(); return l[0]===r.client; };
function state(r){ if(R!==r) return; SH.paint(navigator.onLine===false?'offline':r.wait>4000?'error':[...r.ups].some(id=>/^vid:/.test(id))?'saving':r.joined?'live':'saved'); }

/* ======================================================================
   the saved design: kept fresh by one of us; saves of people without live are taken in
   ====================================================================== */
const recId=d=>(d.recipe&&d.recipe.rev)||d.sig;
async function refresh(r,must){ if(r.fresh) return r.fresh; return r.fresh=(async()=>{ try{ if(navigator.onLine===false) return; const st=await r.C.designStamp(r.id); if(R!==r) return; if(!st||st.archived_at||!st.shared_at){ await SH.ended(st); return; }
    if(!must&&!lead(r)) return;
    if(st.updated_at!==r.at){ const d=await r.C.getDesign(r.id), id=recId(d), doc=(d.recipe&&d.recipe.doc)||{nodes:[]}; if(id!==r.sys.get('rev')&&id!==r.sys.get('next')) await absorb(r,d,id); else if(id!==r.sys.get('rev')){ r.doc.transact(()=>r.sys.set('rev',id),SYS); await r.C.boardBasePut(r.id,id,doc); }
      if(d.name!==doc.name&&r.m.get('name')===doc.name) r.doc.transact(()=>r.m.set('name',d.name),NET); if(R!==r) return; r.sig=d.sig; r.at=d.updated_at; r.saved=FL.flat({...doc,name:doc.name}); }
    if(!r.dirty||occupied()||r.ups.size) return; apply(); const D=r.saved?FL.delta(r.saved,flatY(r)):{real:1}; if(!D.real){ r.dirty=0; return; }
    const rev=U.uid()+U.uid(); r.doc.transact(()=>r.sys.set('next',rev),SYS); r.dirty=0; const x=await SH.send(r.C,{id:r.id,sig:r.sig,rev,name:r.m.get('name')||S.name}); if(R!==r) return;
    if(x.mine){ r.sig=x.sig; r.at=x.at; r.saved=FL.flat(x.doc); r.doc.transact(()=>r.sys.set('rev',rev),SYS); await r.C.boardBasePut(r.id,rev,x.doc); Object.assign(SH.rec,{doc:x.doc,sig:x.sig,at:x.at,name:x.doc.name,pend:false}); await L.idb.put('bshare:'+r.lid,SH.rec); } else r.at=null; }
  catch(e){ if(R!==r) return; r.dirty=r.dirty||Date.now(); if(e&&e.code==='conflict') r.at=null; else if(!(e&&(e.offline||e.later))) console.warn('Live save',e); }
  finally{ r.fresh=null; } })(); }
/* someone without live saved the design (their Studio merged and saved it by itself), or an older version was put back: what changed against the last common version goes in like anyone's change */
async function absorb(r,d,id){ const map=await SH.pictures(r.C,d.recipe), b=await r.C.boardBase(r.id); if(R!==r) return; const theirs={nodes:[],...((d.recipe&&d.recipe.doc)||{}),name:d.name}, Fn=FL.flat(theirs), A=b&&b.base?FL.flat(b.base):null, now=flatY(r), D=FL.delta(A||now,Fn);
  r.doc.transact(()=>{ for(const k in map) if(!r.pics.has(k)) r.pics.set(k,map[k]); r.sys.set('rev',id); },SYS); if(D.real) write(r,FL.apply(D,A||now,now).F,now,null,'team'); await r.C.boardBasePut(r.id,id,theirs); r.absorbed++; }
/* fold the rows into the snapshot: only over the snapshot this one was made from, and only rows it really holds are taken away */
async function compact(r){ if(r.packing||!lead(r)||r.rows.size<T.compact&&r.size<1e6) return; r.packing=true; try{ await catchUp(r); if(R!==r||r.doc.store.pendingStructs) return; const ids=[...r.rows], was=r.snap; if(!await r.C.boardSnapPut(r.id,was,b64(Y.encodeStateAsUpdate(r.doc)),ST.kit.who())) return; r.snap=was+1; await r.C.boardRowsDone(ids); ids.forEach(i=>r.rows.delete(i)); r.size=0; r.packed++; }catch(e){ if(!(e&&e.offline)) console.warn('Live pack',e); } finally{ r.packing=false; } }

/* ======================================================================
   where the others are: a pointer with a name (gone after a few still seconds), and a thin line in their colour around what they have picked
   ====================================================================== */
const IDLE=4000;
function cursor(r,p){ if(!p||p.c===r.client||!p.c) return; let c=r.cur[p.c]; const who=r.all.find(x=>x.id===p.c); if(!who) return; if(!c) c=r.cur[p.c]={ids:[],color:COL.includes(who.color)?who.color:COL[0]};
  if(Array.isArray(p.ids)){ c.ids=p.ids.slice(0,20).map(String); BD.ui.batchDraw(); } if(p.out){ c.at=0; frame(r); return; }
  if(Number.isFinite(p.x)&&Number.isFinite(p.y)){ if(!c.el){ c.el=document.createElement('div'); c.el.className='lv-cur'; c.el.style.setProperty('--c',c.color); c.el.setAttribute('aria-hidden','true'); c.el.innerHTML='<svg width="18" height="20" viewBox="0 0 18 20"><path d="M2 2l13 7-5.8 1.5L6.5 16z" fill="var(--c)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg><b dir="auto"></b>'; c.el.querySelector('b').textContent=who.name||'Teammate'; BD.wrap.appendChild(c.el); }
    if(!c.at){ c.x=p.x; c.y=p.y; } c.tx=p.x; c.ty=p.y; c.at=Date.now(); frame(r); } }
/* one loop for all of them, only while someone's pointer is showing: each glides to its last place, and follows zoom and pan */
function frame(r){ if(r.cf) return; const still=matchMedia('(prefers-reduced-motion: reduce)').matches; const step=()=>{ r.cf=0; if(R!==r) return; let on=false; for(const k in r.cur){ const c=r.cur[k]; if(!c.el) continue; const live=c.at&&Date.now()-c.at<IDLE; c.el.classList.toggle('on',!!live); if(!live){ c.at=0; continue; } on=true; const g=still?1:.35; c.x+=(c.tx-c.x)*g; c.y+=(c.ty-c.y)*g; const s=U.toScreen({x:c.x,y:c.y}); c.el.style.transform='translate('+Math.round(s.x)+'px,'+Math.round(s.y)+'px)'; } if(on) r.cf=requestAnimationFrame(step); }; r.cf=requestAnimationFrame(step); }
function dropCursor(r,k){ const c=r.cur[k]; delete r.cur[k]; if(c&&c.el) c.el.remove(); BD.ui.batchDraw(); }
const lines=new Konva.Shape({listening:false,sceneFunc(ctx){ const r=R; if(!r) return; const c=ctx._context, pr=BD.ui.getCanvas().getPixelRatio(); c.save(); c.setTransform(pr,0,0,pr,0,0); c.lineWidth=1.5; for(const k in r.cur){ const o=r.cur[k]; c.strokeStyle=o.color; o.ids.forEach(id=>{ const s=r.sh&&r.sh.N.get(id), x=s&&s.node; if(!x||!x.getStage()||!x.isVisible()) return; const b=x.getClientRect({skipShadow:true}); c.strokeRect(b.x-2,b.y-2,b.width+4,b.height+4); }); } c.restore(); }});
BD.ui.add(lines);
let mt=0, mp=null;
const gap=r=>r.others.length>3?120:50;   // about 20 a second; fewer when many are here (the plan counts messages)
BD.wrap.addEventListener('pointermove',e=>{ const r=R; if(!r||!r.joined||!r.others.length) return; const b=BD.stage.container().getBoundingClientRect(); mp=U.toWorld({x:e.clientX-b.left,y:e.clientY-b.top}); if(!mt) mt=setTimeout(()=>{ mt=0; if(R===r&&mp) cast(r,'c',{c:r.client,x:Math.round(mp.x*10)/10,y:Math.round(mp.y*10)/10}); },gap(r)); },{passive:true});
BD.wrap.addEventListener('pointerleave',()=>{ const r=R; clearTimeout(mt); mt=0; if(r&&r.others.length) cast(r,'c',{c:r.client,out:1}); });
let st=0; const sayPick=()=>{ clearTimeout(st); st=setTimeout(()=>{ const r=R; if(!r||!r.others.length) return; const ids=S.sel.map(x=>x.id()).filter(Boolean).slice(0,20); cast(r,'c',{c:r.client,ids}); },120); };
BD.on('select',sayPick);

/* ======================================================================
   start and stop
   ====================================================================== */
function named(doc){ const w=(l,p)=>{ const cnt={}; (l||[]).forEach(o=>{ o.a=o.a||{}; if(!o.a.id&&!LOOSE.test(o.a.name||'')) o.a.id=placeId(p,o.a.name||o.c,cnt); w(o.k,o.a.id||''); }); }; w(doc.nodes,''); return doc; }
function parts(r,doc){ r.doc=doc; r.n=doc.getMap('n'); r.m=doc.getMap('m'); r.pics=doc.getMap('pics'); r.sys=doc.getMap('sys'); }
async function seed(r){ const d=await r.C.getDesign(r.id), doc=named({nodes:[],...raw((d.recipe&&d.recipe.doc)||{}),name:d.name}), x={}; parts(x,new Y.Doc()); const F=FL.flat(doc);
  x.doc.transact(()=>{ let i=Math.floor(N4/4); const walk=p=>(F.K.get(p)||[]).forEach(k=>{ const c=F.N.get(k); x.n.set(k,makeNode(c.c,c.p,num4(i+=3)+tail(),c.a)); walk(k); }); walk(''); META.forEach(m=>{ if(F.meta[m]!==undefined) x.m.set(m,raw(F.meta[m])); }); ((d.recipe&&d.recipe.imgs)||[]).forEach((im,j)=>{ const p=(d.recipe.photoPaths||[])[j]; if(p) x.pics.set(im,p); }); BD.collectImgs({k:doc.nodes},new Set()).forEach(id=>{ if(/^vid:/.test(id)) x.pics.set(id,'video'); }); x.sys.set('rev',recId(d)); });
  const u=Y.encodeStateAsUpdate(x.doc); x.doc.destroy(); return await r.C.boardSnapPut(r.id,0,b64(u),ST.kit.who(),{doc,rev:recId(d)})?u:null; }   // two people opening it at the same moment: one makes it, the other reads that one
LV.start=async function(lid){ if(R) stop(); const rec=SH.rec, r=R={lid,id:rec.id,client:U.uid()+U.uid(),timers:new Set(),sh:null,todo:new Set(),late:new Set(),held:[],ups:new Set(),nopic:new Set(),out:[],un:null,seen:new Set(),rows:new Set(),heard:{},cur:{},met:new Set(),all:[],others:[],last:0,snap:null,size:0,seq:0,pushes:0,applies:0,absorbed:0,packed:0,dirty:0};
  r.timer=(f,ms)=>{ const t=setTimeout(()=>{ r.timers.delete(t); if(R===r) f(); },ms); r.timers.add(t); return t; };
  SH.live={idle:false,path:id=>r.pics&&r.pics.get(id),stop,last:async()=>{ push(MINE); if(r.ot){ clearTimeout(r.ot); sendOut(r); } await row(r); if(r.fresh) await r.fresh; r.dirty=r.dirty||1; await refresh(r,true); },say:(ev,p)=>cast(r,ev,p),people:()=>[{name:ST.kit.who()||'You',me:true,color:colorOf(ST.kit.who()||r.client),ini:initials(ST.kit.who()||'You')},...r.others]}; LV.run=r;
  const giveUp=why=>{ if(why) console.warn('Live',why); LV.unmark(lid); if(R===r){ stop(); SH.live={idle:true,path:()=>null,stop(){},say(){},last(){}}; SH.sync(); } };   // the quiet saving goes on
  try{ await lib(); r.C=await L.cloud(); parts(r,new Y.Doc()); const loc=await L.idb.get('by:'+lid), un=await L.idb.get('byq:'+lid); if(R!==r) return; let A=null;
    if(loc&&loc.id===r.id){ Y.applyUpdate(r.doc,new Uint8Array(loc.u),'load'); const l=[un&&un.id===r.id&&new Uint8Array(un.u),unstash(r)].filter(Boolean); if(l.length){ r.un=Y.mergeUpdates(l); Y.applyUpdate(r.doc,r.un,'load'); } A=flatY(r); await newest(r,A); if(R!==r) return; }
    const on=navigator.onLine!==false; if(!on&&!A){ window.addEventListener('online',()=>{ if(SH.on&&S.id===lid&&(!R||R===r)) LV.start(lid); },{once:true}); return giveUp(); }
    if(on){ const rows=await r.C.boardRows(r.id,0); let sn=await r.C.boardSnap(r.id); if(!sn){ if(A){ parts(r,new Y.Doc()); A=null; r.un=null; } const u=await seed(r); sn=u?{rev:1,data:b64(u)}:await r.C.boardSnap(r.id); } if(R!==r) return; if(A){ r.un=missing(r,sn,rows); keepUn(r); } r.doc.transact(()=>{ Y.applyUpdate(r.doc,un64(sn.data),'load'); rows.forEach(x=>Y.applyUpdate(r.doc,un64(x.data),'load')); },'load'); r.snap=sn.rev; rows.forEach(x=>{ r.seen.add(x.id); r.rows.add(x.id); r.last=Math.max(r.last,x.id); r.size+=x.data.length; }); } else r.blind=true;   // opened offline: compared with the table on the first read
    /* what was changed on this device and never told anyone (closed too early, worked on without live) goes on top */
    const base=A||(rec.doc?FL.flat(named(raw(rec.doc))):null), Yf=flatY(r); names(true); const mine=()=>FL.flat(JSON.parse(BD.docJson())), D0=base&&FL.delta(base,mine()); const F=()=>D0&&D0.real?FL.apply(FL.delta(base,mine()),base,flatY(r)).F:flatY(r);
    await Promise.all([...BD.collectImgs({k:FL.unflat(Yf).nodes},new Set())].map(BD.getImg)); if(BD.editing()) BD.commitEdit(); for(let i=0;i<100&&occupied();i++) await new Promise(f=>setTimeout(f,100)); if(R!==r) return;
    const want=F(); if(FL.delta(mine(),want).n||FL.delta(mine(),want).real){ if(!await BD.takeDoc(raw(FL.unflat(want)),()=>null)) return giveUp('not loaded'); } if(R!==r) return; SH.adopt(raw(want.meta));
    const Y0=flatY(r), cur=canvas(); for(const [k,c] of Y0.N){ const x=cur.N.get(k); c.node=x&&x.node; c.a=raw(c.a); if(x) for(const q of new Set([...Object.keys(x.a),...Object.keys(c.a)])) if(DER.test(q)){ if(x.a[q]===undefined) delete c.a[q]; else c.a[q]=raw(x.a[q]); } } Y0.meta=raw(Y0.meta); r.sh=Y0;
    r.um=new Y.UndoManager([r.n,r.m],{trackedOrigins:new Set([MINE]),captureTimeout:0});
    r.n.observeDeep(heard); r.m.observe((e,t)=>{ if(t.origin!==MINE){ r.metaTodo=true; soonApply(); } }); r.pics.observe(()=>{ main.find('Image').forEach(x=>{ if(!x.image()&&own(x.getAttr('imgId'))) BD.putPic(x); }); });
    const dirty=(e,t)=>{ if(!r.dirty) r.dirty=Date.now(); r.moved=Date.now(); }; r.n.observeDeep(dirty); r.m.observe(dirty);
    r.doc.on('update',(u,o)=>{ if(o!==NET&&o!=='load'){ r.out.push(u); if(!r.ot) r.ot=setTimeout(()=>sendOut(r),80); } if(!r.kt) r.kt=setTimeout(()=>keepState(r),2500); });
    BD.hist={commit(){ push(MINE); },can:d=>d<0?r.held.length>0||r.um.undoStack.length>0:r.um.redoStack.length>0,
      undo(){ const k=r.held.pop(), x=k&&main.findOne('#'+k); if(x){ x.destroy(); BD.select([]); BD.emitDoc(); main.batchDraw(); } else if(r.um.undoStack.length){ r.um.undo(); apply(); } BD.histSay(); },redo(){ if(r.um.redoStack.length){ r.um.redo(); apply(); } BD.histSay(); }};
    BD.resetHist(); r.ready=true; r.dirty=Date.now(); r.moved=0; push(SYS); if(r.un) rowSoon(r,0); state(r); keepState(r);
    r.tick=setInterval(()=>tick(r),Math.min(1000,T.quiet)); join(r).catch(e=>console.warn('Live',e)); }
  catch(e){ giveUp(e); } };
let polled=0;
function tick(r){ if(R!==r) return; const now=Date.now(); if(document.hidden&&!r.un) return; if(r.todo.size||r.late.size) soonApply(); if(r.un&&!r.rt) rowSoon(r,0); if(navigator.onLine===false) return;
  const every=r.joined?r.others.length?T.poll*.6:T.poll*1.2:5000; if(now-(r.polled||0)>every){ r.polled=now; catchUp(r).then(()=>compact(r)).catch(()=>{}); refresh(r); return; }
  if(r.dirty&&lead(r)&&(now-r.moved>T.quiet||now-r.dirty>T.quiet*10)) refresh(r); }
function stop(){ const r=R; R=null; LV.run=null; if(!r) return; clearInterval(r.tick); [r.pt,r.rt,r.kt,r.jt,r.lt,r.raf,r.ot].forEach(clearTimeout); r.timers.forEach(clearTimeout); if(r.ready){ if(r.ot&&r.out.length){ const u=Y.mergeUpdates(r.out); r.un=r.un?Y.mergeUpdates([r.un,u]):u; keepUn(r); } keepState(r); } if(r.ch) try{ r.ch.close(); }catch(_){} for(const c in r.cur) dropCursor(r,c); cancelAnimationFrame(r.cf); if(r.um) r.um.destroy(); if(r.doc) r.doc.destroy(); $('shAv').hidden=true; $('shAv').innerHTML=''; SH.live=null; if(BD.hist){ BD.hist=null; BD.resetHist(); } }
LV.stop=stop; LV.flat=()=>R&&flatY(R); LV.push=()=>push(MINE);
$('bName').addEventListener('change',()=>{ if(R) push(MINE); });
window.addEventListener('online',()=>{ const r=R; if(!r||!r.ready) return; r.back=0; r.polled=0; if(!r.ch) join(r).catch(()=>{}); catchUp(r).catch(()=>{}); if(r.un) rowSoon(r,0); state(r); });
window.addEventListener('offline',()=>{ if(R) state(R); });
document.addEventListener('visibilitychange',()=>{ const r=R; if(!r||!r.ready) return; here(r); if(document.hidden){ push(MINE); stash(r); if(r.ot){ clearTimeout(r.ot); sendOut(r); } keepState(r); if(r.un){ clearTimeout(r.rt); r.rt=0; row(r); } if(r.dirty&&lead(r)) refresh(r,true); } else { r.polled=Date.now(); catchUp(r).catch(()=>{}); if(!r.ch) join(r).catch(()=>{}); } });
window.addEventListener('pagehide',()=>{ const r=R; if(!r||!r.ready) return; push(MINE); stash(r); if(r.out.length){ clearTimeout(r.ot); sendOut(r); } });
})();
