/* Brand guide pages: turns the guide (studio-notes/brand-guide.md) into A4 landscape pages as DOM. Lazy, loaded by guide-pdf.js only.
   window.StudioGuidePrint.pages(guide,{brand,pic,doc,lite?}) → Promise<HTMLElement[]> (attached in doc; the list has .dispose()).
   Brand-agnostic: logo, colours, fonts and words come from the kit and the guide. The layout measures itself: too much content goes on to the next page,
   a missing picture closes up. lite:true leaves the big picture files unloaded (the PDF writer loads them one by one).
   Page kinds: cover, contents, opener (accent panel + first block), following pages, colour fields to the edge, back cover. */
(function(){
'use strict';
const HERE=(document.currentScript&&document.currentScript.src)||new URL('assets/guide-print.js',document.baseURI).href;
const MM=96/25.4, PT=96/72, W=297, H=210, M=16, SIDE=92, RX=SIDE+M;
const px=mm=>mm*MM, mm=p=>p/MM;
/* ---------- colour ---------- */
const hexOf=c=>{ let m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c||'').trim()); if(!m) return ''; let h=m[1]; if(h.length===3) h=[...h].map(x=>x+x).join(''); return '#'+h.toUpperCase(); };
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>{ const c=rgb(h).map(v=>v/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const contrast=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const mix=(a,b,t)=>{ const x=rgb(a), y=rgb(b); return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('').toUpperCase(); };
const sat=h=>{ const c=rgb(h), a=Math.max(...c), b=Math.min(...c); return a?(a-b)/a:0; };
const cmyk=h=>{ const [r,g,b]=rgb(h).map(v=>v/255), k=1-Math.max(r,g,b); return k>=1?[0,0,0,100]:[(1-r-k)/(1-k),(1-g-k)/(1-k),(1-b-k)/(1-k),k].map(v=>Math.round(v*100)); };
const rtl=s=>{ const m=/[\p{L}]/u.exec(String(s||'')); return !!m&&/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(m[0]); };

/* ---------- fonts: static files made for print, listed in the json the kit names in fonts.pdf ----------
   Falls back on purpose, and only here: a kit without fonts.pdf (its text uses the print font in assets/fonts/pdf), a font sample the kit has no print file for,
   and letters no print font has, like emoji (guide-pdf.js draws those two as sharp pictures). A file that does not LOAD is never a fallback: it stops the export. */
const lost=()=>Object.assign(new Error('Part of the PDF did not load. Check your internet and try again.'),{plain:true,code:'net'});
const get=async(u,how)=>{ let r; try{ r=await fetch(u); if(r.ok) return await r[how](); }catch(_){} throw lost(); };
const FONTS={};
function baseOf(brand){ return new URL(brand.base||('../brands/'+brand.id+'/'),brand.base?document.baseURI:HERE).href; }
/* a whole TrueType file: the right start, and every table inside it (half a download is refused too) */
const wholeFont=b=>{ if(b.byteLength<100) return false; const d=new DataView(b), n=d.getUint16(4); if(d.getUint32(0)!==0x10000||12+n*16>b.byteLength) return false; for(let i=0;i<n;i++) if(d.getUint32(20+i*16)+d.getUint32(24+i*16)>b.byteLength) return false; return true; };
/* kept once complete; anything that fails is forgotten, so the next try starts clean */
function fonts(brand){ return FONTS[brand.id]=FONTS[brand.id]||(async()=>{
    const F=brand.fonts||{}, faces={}, urls=[];
    const add=async url=>{ const j=await get(url,'json'); if(!j||!j.families||!Object.keys(j.families).length) throw lost(); for(const [fam,ws] of Object.entries(j.families)) for(const [w,file] of Object.entries(ws)) urls.push({fam:'Print '+fam,w,u:new URL(file,url).href}); return Object.keys(j.families); };
    const [mine,back]=await Promise.all([F.pdf?add(new URL(F.pdf,baseOf(brand)).href):[],add(new URL('fonts/pdf/fonts.json',HERE).href)]);
    await Promise.all(urls.map(async f=>{ const b=await get(f.u,'arrayBuffer'); if(!wholeFont(b)) throw lost(); (faces[f.fam]=faces[f.fam]||{})[f.w]=b; }));
    return {faces,mine,fallback:'Print '+back[0],kit:F.pdf?[F.display,F.body,F.latin,...(F.choices||[]).map(c=>c.family)].filter(Boolean):[]};
  })().catch(e=>{ delete FONTS[brand.id]; throw e; }); }
async function useFonts(doc,F){ const w=doc.defaultView; if(doc._gpFonts) return; await Promise.all(Object.entries(F.faces).flatMap(([fam,ws])=>Object.entries(ws).map(async([wt,buf])=>{ const f=new w.FontFace(fam,buf.slice(0),{weight:wt}); try{ await f.load(); }catch(_){ throw lost(); } doc.fonts.add(f); }))); doc._gpFonts=true; }

/* ---------- pictures: what is in them decides how they sit on the page ---------- */
const loadImg=src=>new Promise((res,rej)=>{ const i=new Image(); if(/^https?:/.test(src)&&new URL(src).origin!==location.origin) i.crossOrigin='anonymous'; i.onload=()=>res(i); i.onerror=()=>rej(new Error('picture')); i.src=src; });
const canvas=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; };
const drop=c=>{ c.width=0; c.height=0; };
/* → {url,w,h, kind:'cut'|'paper'|'photo', cut:bottom edge is cut off, ledge:{y,t,color} a line that runs out on both sides, box:{l,t,r,b} the solid part, dark:average is dark} */
/* only a real picture address goes on a page, and always in its escaped form (guide.js decides which files may be shown at all) */
const safeUrl=u=>{ try{ const x=new URL(String(u),document.baseURI); return /^(https?|blob):$/.test(x.protocol)||/^data:image\/(png|jpeg|webp)[;,]/.test(x.href)?x.href:''; }catch(_){ return ''; } };
async function look(p){
  const url=safeUrl(p.url); if(!url) throw new Error('picture'); p={...p,url}; const i=await loadImg(url), w=i.naturalWidth, h=i.naturalHeight, k=Math.min(1,480/Math.max(w,h)), c=canvas(w*k,h*k), x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(i,0,0,c.width,c.height);
  const W0=c.width, H0=c.height, d=x.getImageData(0,0,W0,H0).data, A=(a,b)=>d[(b*W0+a)*4+3], out={url:p.url,w,h};
  let holes=0, l=W0, t=H0, r=0, b=0, sum=0, cnt=0; for(let yy=0;yy<H0;yy++) for(let xx=0;xx<W0;xx++){ const a=A(xx,yy); if(a<128) holes++; if(a>200){ if(xx<l) l=xx; if(xx>r) r=xx; if(yy<t) t=yy; if(yy>b) b=yy; const q=(yy*W0+xx)*4; sum+=(d[q]+d[q+1]+d[q+2])/3; cnt++; } }
  out.dark=cnt?sum/cnt<110:false; out.box=cnt?{l:l/W0,t:t/H0,r:(r+1)/W0,b:(b+1)/H0}:{l:0,t:0,r:1,b:1};
  if(holes>W0*H0*.02){ out.kind='cut';
    let row=0; const y0=Math.min(H0-1,Math.max(0,b-1)); let a0=-1, a1=-1; for(let xx=0;xx<W0;xx++) if(A(xx,y0)>160){ row++; if(a0<0) a0=xx; a1=xx; }
    out.cut=b>=H0-3&&row>W0*.34&&(a1-a0)>W0*.4;
    const edge=x0=>{ const l=[]; for(let yy=0;yy<H0;yy++) if(A(x0,yy)>90) l.push(yy); return l; }, inn=Math.round(W0*.05), e4=[1,inn,W0-1-inn,W0-2].map(edge);   // the same thin line at the very edge and a little further in, on both sides
    if(e4.every(e=>e.length&&e.length<H0*.04&&Math.abs(e[0]-e4[0][0])<4)){ let sum=0, at=0, best=0, col=0; for(let yy=e4[0][0]-1;yy<=e4[0][0]+e4[0].length;yy++) if(yy>=0&&yy<H0) for(let xx=1;xx<=inn;xx++){ const a=A(xx,yy); sum+=a; at+=a*(yy+.5); if(a>best){ best=a; col=(yy*W0+xx)*4; } } const t=sum/255/inn; out.ledge={y:(at/sum-t/2)/H0,t:t/H0,color:'rgb('+d[col]+','+d[col+1]+','+d[col+2]+')'}; out.cut=false; }
  } else { let white=0, all=0; const see=(a,b2)=>{ const q=(b2*W0+a)*4; all++; if(Math.min(d[q],d[q+1],d[q+2])>238) white++; }; for(let xx=0;xx<W0;xx+=3){ see(xx,1); see(xx,H0-2); } for(let yy=0;yy<H0;yy+=3){ see(1,yy); see(W0-2,yy); }
    out.kind=white/all>.72?'paper':'photo'; const row=[]; for(let xx=0;xx<W0;xx++){ const q=((H0-2)*W0+xx)*4; if(Math.min(d[q],d[q+1],d[q+2])<150) row.push(xx); } out.cut=out.kind==='paper'&&row.length>3;
    if(out.kind==='paper'){ let l2=W0, t2=H0, r2=0, b2=0; for(let yy=0;yy<H0;yy++) for(let xx=0;xx<W0;xx++){ const q=(yy*W0+xx)*4; if(Math.min(d[q],d[q+1],d[q+2])<232){ if(xx<l2) l2=xx; if(xx>r2) r2=xx; if(yy<t2) t2=yy; if(yy>b2) b2=yy; } } const g=.015; if(r2>l2&&b2>t2){ const L=Math.max(0,l2/W0-g), T=Math.max(0,t2/H0-g); out.art={x:L,y:T,w:Math.min(1,(r2+1)/W0+g)-L,h:Math.min(1,(b2+1)/H0+g)-T}; } } }
  drop(c); return out;
}
/* changes to a logo, drawn live for the "never do this" page and for one-colour versions */
async function logoFx(p,kind,o,made){
  const i=await loadImg(p.url), s=Math.min(1,1200/p.w), w=p.w*s, h=p.h*s, pad=h*(kind==='rotate'?.7:kind==='tint'?0:.34), c=canvas(w+pad*2,h+pad*2), x=c.getContext('2d'); x.imageSmoothingQuality='high';
  const tint=col=>{ const t=canvas(w,h), y=t.getContext('2d'); y.imageSmoothingQuality='high'; y.drawImage(i,0,0,w,h); y.globalCompositeOperation='source-in'; y.fillStyle=col; y.fillRect(0,0,w,h); return t; };
  if(kind==='rotate'){ x.translate(c.width/2,c.height/2); x.rotate(-.16); x.drawImage(i,-w/2,-h/2,w,h); }
  else if(kind==='tint'||kind==='recolour') x.drawImage(tint(o.color),pad,pad,w,h);
  else if(kind==='outline'){ const t=tint(o.color), r=h*.075; for(let a=0;a<48;a++) x.drawImage(t,pad+Math.cos(a*Math.PI/24)*r,pad+Math.sin(a*Math.PI/24)*r,w,h); x.drawImage(i,pad,pad,w,h); }
  else if(kind==='shadow'){ x.shadowColor='rgba(0,0,0,.6)'; x.shadowBlur=h*.16; x.shadowOffsetX=h*.1; x.shadowOffsetY=h*.13; x.drawImage(i,pad,pad,w,h); }
  else x.drawImage(i,pad,pad,w,h);
  const b=await new Promise(r=>c.toBlob(r,'image/png')), out={...p,url:URL.createObjectURL(b),w:c.width,h:c.height,box:{l:0,t:0,r:1,b:1}}; drop(c); made.push(out.url); return out;
}

/* ================================================================ */
async function pages(guide,o){
  const {brand,pic,signal}=o, doc=o.doc||document, win=doc.defaultView, made=[], F=await fonts(brand); const halt=()=>{ if(signal&&signal.aborted) throw new DOMException('Stopped','AbortError'); };
  if(!doc.querySelector('link[data-gp]')) await new Promise((res,rej)=>{ const l=doc.createElement('link'); l.rel='stylesheet'; l.dataset.gp='1'; l.href=new URL('guide-print.css',HERE).href; const no=()=>{ l.remove(); rej(lost()); }; l.onload=()=>{ let n=0; try{ n=l.sheet.cssRules.length; }catch(_){} n>20?res():no(); }; l.onerror=no; doc.head.appendChild(l); });
  await useFonts(doc,F);
  /* ---- the kit ---- */
  const C=brand.colors||{}, ink=hexOf(C.ink)||'#111111', paper=hexOf(C.paper)||'#FFFFFF', panel=hexOf(C.panel)||mix(paper,ink,.05), KF=brand.fonts||{};
  const live=x=>x&&!x.draft&&!x.hide, sections=(guide.sections||[]).filter(live).map((s,k)=>({...s,title:String(s.title||'').trim()||'Section '+(k+1),blocks:(s.blocks||[]).filter(live).map(b=>Array.isArray(b.items)?{...b,items:b.items.filter(live).map(i=>typeof i==='object'?{...i}:i)}:{...b,items:[]})}));
  const listed=sections.flatMap(s=>s.blocks.filter(b=>b.type==='colours').flatMap(b=>(b.items||[]).map(i=>hexOf(i.hex)))).filter(Boolean);
  const strong=h=>sat(h)>.55&&lum(h)>.12&&contrast(h,paper)>1.25;
  const accent=listed.find(strong)||[hexOf(C.accent),...(brand.palette||[]).map(p=>hexOf(p.hex))].find(h=>h&&strong(h))||hexOf(C.accent)||ink;
  const on=g=>{ const a=contrast(ink,g), b=contrast(paper,g); return a>=4.5||a>=b?ink:paper; };
  const soft=(g,t)=>{ const c=on(g); let m=mix(c,g,t||.3); return contrast(m,g)>=4.6?m:c; };
  const fam=f=>f?(F.faces['Print '+f]?'"Print '+f+'"':null):null, realFam=f=>F.faces['Print '+f]?'"Print '+f+'"':'"'+String(f).replace(/"/g,'')+'"';
  const chain=(...l)=>[...new Set([...l.map(fam).filter(Boolean),'"'+F.fallback+'"'])].join(',')+',sans-serif';
  const BODY=chain(KF.body,KF.display), HEAD=chain(KF.latin||KF.display,KF.display,KF.body), SHOW=chain(KF.display,KF.latin,KF.body);
  const host=doc.createElement('div'); host.className='gp'; host.style.cssText='width:297mm'; host.lang=guide.lang||'en';
  Object.entries({ink,paper,panel,accent,'on-accent':on(accent),rule:mix(ink,paper,.72),body:BODY,head:HEAD,show:SHOW}).forEach(([k,v])=>host.style.setProperty('--'+k,v));
  (o.host||doc.body).appendChild(host);
  const list=[]; list.missing=[]; list.dispose=()=>{ made.forEach(u=>URL.revokeObjectURL(u)); host.remove(); };

  /* ---- small DOM helpers ---- */
  const el=(tag,cls,kids,st)=>{ const e=doc.createElement(tag); if(cls) e.className=cls; if(st) Object.entries(st).forEach(([k,v])=>k.startsWith('--')?e.style.setProperty(k,v):e.style[k]=typeof v==='number'?v+'mm':v); [].concat(kids===undefined||kids===null?[]:kids).forEach(k=>{ if(k===null||k===undefined||k==='') return; e.appendChild(typeof k==='object'?k:doc.createTextNode(String(k))); }); return e; };
  const T=(tag,cls,text,st)=>{ const s=String(text===undefined||text===null?'':text).trim(); if(!s) return null; const e=el(tag,cls,null,st); e.dir='auto'; s.split(/\n+/).forEach((l,i)=>{ if(i) e.appendChild(doc.createElement('br')); e.appendChild(doc.createTextNode(l)); }); return e; };
  const box=(l,t,w,h,st,cls,kids)=>el('div','gp-abs'+(cls?' '+cls:''),kids,{left:l,top:t,width:w,height:h,...st});
  const NS='http://www.w3.org/2000/svg'; const svg=(vb,parts,st)=>{ const s=doc.createElementNS(NS,'svg'); s.setAttribute('viewBox',vb); parts.forEach(([t,a])=>{ const e=doc.createElementNS(NS,t); Object.entries(a).forEach(([k,v])=>e.setAttribute(k,v)); s.appendChild(e); }); if(st) Object.entries(st).forEach(([k,v])=>s.style[k]=typeof v==='number'?v+'mm':v); return s; };
  const tickIcon=()=>svg('0 0 20 20',[['circle',{cx:10,cy:10,r:10,fill:accent}],['path',{d:'M5.6 10.4 L8.7 13.5 L14.6 6.9',fill:'none',stroke:on(accent),'stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round'}]]);
  const crossIcon=(c)=>svg('0 0 20 20',[['circle',{cx:10,cy:10,r:9,fill:'none',stroke:c||ink,'stroke-width':1.8}],['path',{d:'M6.8 6.8 L13.2 13.2 M13.2 6.8 L6.8 13.2',fill:'none',stroke:c||ink,'stroke-width':2.2,'stroke-linecap':'round'}]]);
  /* a picture at an exact place (mm). crop:{x,y,w,h} shows a part of it through object-fit:cover */
  const image=(p,l,t,w,h,st)=>{ const i=doc.createElement('img'); i.alt=''; i.dataset.src=p.url; i.dataset.nw=p.w; i.dataset.nh=p.h; if(p.kind==='cut') i.dataset.solid=[p.box.l,p.box.t,p.box.r,p.box.b].map(v=>v.toFixed(3)).join(); if(p.kind==='paper') i.dataset.paper='1'; if(!o.lite) i.src=p.url; Object.assign(i.style,{left:l+'mm',top:t+'mm',width:w+'mm',height:h+'mm'},st||{}); return i; };
  /* the very last resort for words that are far too long for their place: the longest part is shortened with … , nothing ever runs over an edge */
  const hold=(e,hMax,wMax)=>{ if(!e) return e; let g=0; const over=()=>e.offsetHeight>px(hMax)+1||(wMax&&e.scrollWidth>px(wMax)+1); while(over()&&g++<80){ let big=null; const w=doc.createTreeWalker(e,4); for(let n=w.nextNode();n;n=w.nextNode()) if(!big||n.data.length>big.data.length) big=n; if(!big||big.data.length<4) break; big.data=big.data.slice(0,Math.floor(big.data.length*.9)).replace(/[\s….,]+$/,'')+'…'; } return e; };
  /* the largest type size that fits: a line count, a width (the element's own) and a height */
  const fit=(e,max,min,hMax,lines)=>{ if(!e) return max; let s=max; const words=()=>{ const r=doc.createRange(); let w=0; r.selectNodeContents(e); for(const q of r.getClientRects()) w=Math.max(w,q.width); return w; };
    for(;;){ e.style.fontSize=s+'pt'; const h=e.offsetHeight, lh=parseFloat(win.getComputedStyle(e).lineHeight); if(s<=min) break; e.style.overflowWrap='normal'; const okW=e.scrollWidth<=e.clientWidth+1&&words()<=e.clientWidth+1; e.style.overflowWrap=''; if(okW&&h<=px(hMax)+1&&(!lines||h<=lh*lines+2)) break; s=Math.max(min,s*.955); } hold(e,hMax); return s; };

  /* ---- pictures ---- */
  const seen=new Map(); const getPic=(ref,want)=>{ if(!ref) return Promise.resolve(null); const k=JSON.stringify(ref); if(!seen.has(k)) seen.set(k,(async()=>{ halt(); for(let go=0;go<2;go++){ try{ const p=await pic(ref,{px:want||2600}); if(p&&p.url) return await look(p); }catch(e){ if(e&&e.name==='AbortError') throw e; } if(!go) await new Promise(r=>setTimeout(r,250)); } list.missing.push(k); return null; })()); return seen.get(k); };
  { const refs=[]; sections.forEach(s=>s.blocks.forEach(b=>{ if(b.pic) refs.push(b); (b.items||[]).forEach(i=>{ if(i&&i.pic) { i._px=b.layout==='posts'||b.layout==='stories'?1200:2600; refs.push(i); } if(i&&i.pics) i.pics.forEach((r,k)=>refs.push({pic:r,px:1500,set:p=>{ (i._pics=i._pics||[])[k]=p; }})); }); }));
    const cover=((guide.cover&&guide.cover.pics)||[]).slice(0,3).map(pic=>({pic})); refs.push(...cover); sections._cover=cover;
    let n=0; for(const r of refs){ const p=await getPic(r.pic,r.px||r._px); if(r.set) r.set(p); else r._p=p; if(o.onProgress) o.onProgress(++n/refs.length*.8); } halt(); }
  sections.forEach(s=>s.blocks.forEach(b=>(b.items||[]).forEach(i=>{ if(i&&i.pics) i._pics=(i._pics||[]).filter(Boolean); })));
  const first=(t,f)=>{ for(const s of sections) for(const b of s.blocks) if(b.type===t){ const r=f(b); if(r) return r; } return null; };
  const LOGO=first('logos',b=>{ const i=(b.items||[]).find(i=>i._p&&!i.tint); return i&&i._p; })||(brand.logo?await (async()=>{ try{ return await look({url:new URL(brand.logo,baseOf(brand)).href}); }catch(_){ return null; } })():null);
  const tints={}; const tinted=async(p,color)=>{ if(!p) return null; const k=p.url+color; return tints[k]=tints[k]||await logoFx(p,'tint',{color},made); };
  const NAME=brand.name||'', TITLE=guide.title||'Brand guidelines', HANDLE=brand.handle||'';
  const today=new Date(), DATE=today.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});

  /* ---- a page ---- */
  let sec=null, secNo=0;
  const newPage=(cls,mark,level)=>{ const p=el('section','gp-page '+cls); host.appendChild(p); list.push(p); if(mark){ p.dataset.mark=mark; p.dataset.level=level||'1'; } return p; };
  /* running lines: colours follow the ground under each corner */
  const running=(p,g)=>{ g=g||{}; const c=k=>on(g[k]||paper), open=p.classList.contains('gp-open'), L=open?RX:M;
    if(!open&&!p.classList.contains('gp-tri')){ const l=el('div','gp-run',[el('b','',String(secNo).padStart(2,'0')+'\u2002'),T('bdi','',sec.title)],{left:M,top:9,color:c('tl')}), t=el('div','gp-run',T('bdi','',TITLE),{right:M,top:9,color:c('tr')}); p.appendChild(l); p.appendChild(t); hold(l,99,82); hold(t,99,82); }
    p.appendChild(el('div','gp-run',T('bdi','',HANDLE||NAME),{left:L,bottom:8,color:c('bl')})); p.appendChild(el('div','gp-run gp-no',String(list.length),{right:M,bottom:8,color:c('br')})); };
  const opener=()=>{ const p=newPage('gp-open',sec.title); p.dataset.sec=secNo; const pn=el('div','gp-panel'); p.appendChild(pn); p.appendChild(T('div','gp-num gp-h',String(secNo).padStart(2,'0'),{color:on(accent)}));
    const t=el('div','gp-ptext',[T('h1','gp-h',sec.title),T('p','',sec.lead)],{color:on(accent)}); p.appendChild(t); const h1=t.querySelector('h1'), lead=t.querySelector('p');
    { const nm=p.querySelector('.gp-num'), x=doc.createElement('canvas').getContext('2d'); x.font='200px '+HEAD; const m=x.measureText(nm.textContent); if(isFinite(m.actualBoundingBoxLeft)) nm.style.left=(M+mm(m.actualBoundingBoxLeft*150*PT/200)+.6)+'mm'; }   // the ink of the number lines up with the margin, whatever the font
    if(h1) fit(h1,44,18,lead?60:100); if(lead) fit(lead,13,9.5,120-mm(h1?h1.offsetHeight:0)); return p; };
  const follow=mark=>{ const p=newPage('gp-next',mark||'','2'); p.dataset.sec=secNo; return p; };
  const bodyOf=p=>{ let b=p.querySelector('.gp-body'); if(!b){ b=el('div','gp-body'); p.appendChild(b); } return b; };

  /* does everything inside still fit its page area and its own cells */
  const spill=(b)=>{ const Q=b.getBoundingClientRect(), wd=b.querySelector('[data-wide]')?px(7):0, R={left:Q.left-wd,right:Q.right+wd,bottom:Q.bottom}; let bad=false; const r=doc.createRange();
    const w=doc.createTreeWalker(b,4); for(let n=w.nextNode();n&&!bad;n=w.nextNode()){ if(!n.data.trim()) continue; r.selectNodeContents(n); const lim=[R]; for(let e=n.parentElement;e&&e!==b;e=e.parentElement) if(e.dataset.box) lim.push(e.getBoundingClientRect()); for(const q of r.getClientRects()) if(lim.some(L=>q.bottom>L.bottom+3||q.right>L.right+2||q.left<L.left-2)) { bad=true; break; } }
    for(const e of b.children) if(e.getBoundingClientRect().bottom>R.bottom+1) bad=true; return bad; };

  /* ================= blocks ================= */
  const title=b=>b.title?T('h2','gp-t',b.title):null;
  const col=(b,kids,grow)=>{ const e=el('div','gp-col'+(grow?' gp-grow':''),[title(b),...kids]); return e; };

  /* rules: Do and Don't */
  const rulesEl=(items,cls)=>{ const side=(ok)=>{ const l=items.filter(i=>!!i.ok===ok&&String(i.t||'').trim()); return l.length?el('div','',[el('h3','',ok?'Do':'Don’t'),el('ul','',l.map(i=>el('li','',[ok?tickIcon():crossIcon(),T('div','',i.t)])))]):null; }; return el('div','gp-rules '+(cls||''),[side(true),side(false)]); };

  /* rules with a page to themselves: Do on the accent colour, Don't on ink, large and out to the edges */
  function rulesPage(b,items){ const S=[items.filter(i=>i.ok),items.filter(i=>!i.ok)]; if(S.some(l=>!l.length||l.length>5)) return false; next(b.title); page._full=true; const G=[accent,ink], made2=[]; let ok=true;
    S.forEach((l,k)=>{ const g=G[k], c=on(g), x=k*W/2, L=x+(k?14:M), w=W/2-14-M, tone=mix(c,g,.6); page.appendChild(box(x-(k?0:3),-3,W/2+3,H+6,{background:g})); const y0=b.title?52:30; const h=T('h3','gp-h',k?'Don’t':'Do',{position:'absolute',left:L,top:y0,fontSize:'48pt',color:c}); page.appendChild(h);
      const top=y0+mm(h.offsetHeight)+9, size=[21,19,17,15.5,14].find(z=>{ made2.splice(0).forEach(e=>e.remove()); const li=l.map(i=>{ const e=el('div','',[k?crossIcon(c):svg('0 0 20 20',[['circle',{cx:10,cy:10,r:10,fill:c}],['path',{d:'M5.6 10.4 L8.7 13.5 L14.6 6.9',fill:'none',stroke:g,'stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round'}]]),T('div','',i.t)],{position:'relative',padding:'5mm 0 5mm 14mm',borderTop:'.25mm solid '+tone,fontSize:z+'pt',lineHeight:'1.38'}); Object.assign(e.querySelector('svg').style,{left:0,top:(5+z*.13)+'mm',width:'8mm',height:'8mm'}); return e; }); const u=el('div','gp-abs',li,{left:L,top,width:w,color:c}); page.appendChild(u); made2.push(u); return u.offsetHeight<=px(H-24-top); }); made2.length=0; if(!size) ok=false; });
    if(b.title) page.appendChild(T('h2','gp-t',b.title,{position:'absolute',left:M,top:25,width:W/2-M-8,color:on(accent)})); page._g={tl:G[0],bl:G[0],tr:G[1],br:G[1]}; if(ok) return true;
    list.pop(); page.remove(); page=null; body=null; return false; }

  /* pictures in even rows. Everything inside is placed by hand once the free space is known. */
  const CAP=(i)=>{ const l=T('b','',i.label), n=T('span','',i.note); if(!l&&!n) return null; const c=el('div','gp-cap',[l,n]); [l,n].forEach(e=>{ if(e){ e.style.display='block'; e.style.textAlign='left'; } }); return c; };
  function arrange(c,items,opt){ opt=opt||{}; c.textContent=''; const out=opt.wide?7:0, BW=mm(c.clientWidth)+out*2, BH=mm(c.clientHeight), n=items.length; if(!n||BH<20) return 0; let best=null; const gap=opt.gap||6;
    const stand=!opt.cards&&items.some(i=>i._p.kind==='cut'||i._p.cut);                                  // cut-outs stand on a line
    for(let per=n;per>=1;per--){ const rows=Math.ceil(n/per); if(per>(opt.maxPer||9)) continue; const cw=(BW-gap*(per-1))/per; if(cw<18&&per>1) continue;
      const caps=items.map(i=>{ const e=CAP(i); if(!e) return 0; e.style.width=cw+'mm'; c.appendChild(e); hold(e,30); const h=mm(e.offsetHeight); e.remove(); return h; }), capRow=[...Array(rows)].map((_,r)=>Math.max(0,...caps.slice(r*per,r*per+per))+(stand?3.5:2.5)+(items.slice(r*per,r*per+per).some(i=>i._p.ledge)&&stand?cw*.09:0));
      const free=BH-capRow.reduce((a,b)=>a+b,0)-(rows-1)*7, h=Math.min(free/rows,Math.max(...items.map(i=>cw/(opt.crop||i._p.w/i._p.h)))); if(h<14) continue;
      const size=items.map(i=>{ const a=opt.crop||i._p.w/i._p.h, w=Math.min(stand&&i._p.ledge&&n>1?cw*.64:cw,h*a); return [w,w/a]; }), area=size.reduce((s,z)=>s+z[0]*z[1],0)*(n%per&&rows>1?.8:1)*(.6+.4*Math.min(1,(h*rows+capRow.reduce((a,b)=>a+b,0))/BH));   // large pictures, and a page that is filled
      if(!best||area>best.area*1.04) best={per,rows,cw,capRow,h,size,area};
      if(opt.cards&&rows>1&&per>1&&cw>62){ const bw=cw-25, bh=(BH-(rows-1)*7)/rows, z=items.map(i=>{ const a=i._p.w/i._p.h, w=Math.min(bw,bh*a); return [w,w/a]; }), ar=z.reduce((s,q)=>s+q[0]*q[1],0); if(ar>best.area*1.04) best={per,rows,cw,capRow:capRow.map(()=>0),h:bh,size:z,area:ar,beside:true}; } }
    if(!best) return 0; const {per,rows,cw,capRow,size,beside}=best; let y=0; const rowH=[...Array(rows)].map((_,r)=>Math.max(...size.slice(r*per,r*per+per).map(s=>s[1])));
    let spare=BH-rowH.reduce((a,b)=>a+b,0)-capRow.reduce((a,b)=>a+b,0)-(rows-1)*7; if(opt.low) y=Math.max(0,spare); c._band=0; if(opt.cards&&!inOpen()&&spare>16){ y=spare/2; c._band=[y,BH-spare]; }   // a short row of designs stands on a soft band that is just taller than the row
    const thick=Math.max(.5,...items.map((i,k)=>stand&&i._p.ledge?Math.min(.8,size[k][1]*i._p.ledge.t):0)), maxW=Math.max(...size.map(s=>s[0])), tight=!stand&&!beside&&maxW<cw-1, step=tight?Math.min(cw+gap,maxW+Math.max(gap,14)):cw+gap;   // narrow pictures stay close together
    for(let r=0;r<rows;r++){ const its=items.slice(r*per,r*per+per); its.forEach((it,k)=>{ const s=size[r*per+k], p=it._p, x=k*step-out, xx=stand?x+(cw-s[0])/2:x; let yy=y+rowH[r]-s[1]; if(p.ledge) yy=y+rowH[r]-s[1]*(p.ledge.y+p.ledge.t/2); else if(p.kind==='cut'&&!p.cut) yy=y+rowH[r]-s[1]*Math.min(1,p.box.b);
        c.appendChild(image(p,xx,yy,s[0],s[1],opt.crop?{objectFit:'cover'}:null)); if(opt.cards&&p.kind==='paper') c.appendChild(box(xx,yy,s[0],s[1],{border:'.25mm solid '+mix(ink,paper,.8)})); const cap=CAP(it); if(cap){ Object.assign(cap.style,{left:x+'mm',top:(y+rowH[r]+(stand?3.5:2.5)+(stand&&its.some(i=>i._p.ledge)?cw*.09:0))+'mm',width:(tight?Math.max(maxW,step-6):cw)+'mm'}); if(beside) Object.assign(cap.style,{left:(xx+s[0]+3)+'mm',width:(cw-s[0]-3)+'mm',top:'auto',bottom:(BH-y-rowH[r])+'mm'}); if(stand) [...cap.children].forEach(e=>e.style.textAlign='center'); c.appendChild(cap); hold(cap,30); } });
      if(stand) c.appendChild(el('div','gp-line',null,{left:0,top:y+rowH[r]-thick/2,width:BW,height:thick}));
      y+=rowH[r]+capRow[r]+7; }
    return Math.min(...size.map(s=>Math.sqrt(s[0]*s[1]))); }

  /* colour fields */
  const field=(it,l,t,w,h,opt)=>{ opt=opt||{}; const hx=hexOf(it.hex)||'#CCCCCC', c=on(hx), s=soft(hx,.22), P=opt.pad||7, b=box(l,t,w,h,{background:hx,color:c}); const light=contrast(hx,paper)<1.06;
    if(light){ b.style.border='.25mm solid '+mix(ink,paper,.72); }
    const [r,g,bl]=rgb(hx), k=cmyk(hx), codes=[['HEX',hx],['RGB',r+' '+g+' '+bl],['CMYK',k.join(' ')]], wide=w>118&&h<74;
    const name=el('div','',[T('div','gp-h',it.name,{fontSize:(w>84?21:16)+'pt',lineHeight:'1.15'}),T('div','',it.use,{fontSize:'10.5pt',marginTop:'1mm',color:s,maxWidth:'74mm'})]);
    const code=el('div','',codes.map(([a,v])=>el('div','',[el('b','',a,{fontWeight:'600',display:'inline-block',width:'13mm'}),v],{fontSize:'10.5pt',lineHeight:'1.5',whiteSpace:'nowrap'})));
    const x0=opt.x0||P, y0=opt.y0||P, x1=opt.x1||P, y1=opt.y1||P;
    name.style.cssText+=';position:absolute;left:'+x0+'mm;top:'+y0+'mm;width:'+(wide?w-x0-x1-58:w-x0-x1)+'mm'; b.appendChild(name);
    code.style.cssText+=';position:absolute;'+(wide?'left:'+(w-x1-46)+'mm;top:'+(y0+1)+'mm':'left:'+x0+'mm;bottom:'+y1+'mm'); b.appendChild(code);
    if(it.share&&opt.share){ const e=el('div','gp-h',it.share+'%',{position:'absolute',left:(wide?w-x1-46-34:x0)+'mm',top:y0+'mm',fontSize:'21pt',lineHeight:'1.15'}); if(wide) b.appendChild(e); }
    b._hold=()=>hold(name,wide?h-y0-(opt.floor||3):h-y0-y1-mm(code.offsetHeight)-3); return b; };
  const grid=(n,w,h,mw,mh)=>{ let best=null; for(let c=1;c<=n;c++){ const r=Math.ceil(n/c), cw=w/c, ch=h/r; if(cw<mw&&c>1) break; if(ch<mh) continue; const sc=Math.abs(Math.log((cw/ch)/.92))+(r*c-n)*.5; if(!best||sc<best.sc) best={c,r,sc}; } return best; };
  /* fills an area with colour fields; the last row stretches so there is never a hole */
  const fields=(p,items,l,t,w,h,opt)=>{ opt=opt||{}; const g=grid(items.length,w,h,opt.mw||58,opt.mh||46)||{c:1,r:items.length}, out=[]; let i=0; for(let r=0;r<g.r;r++){ const left=items.length-i, c=Math.min(g.c,Math.ceil(left/(g.r-r))), cw=w/c, ch=h/g.r; for(let k=0;k<c;k++,i++){ const L=l+k*cw, Tt=t+r*ch, edgeB=Tt+ch>H-1, edgeL=L<1, edgeR=L+cw>W-1; const f=field(items[i],L-(edgeL?3:0),Tt,cw+(edgeL?3:0)+(edgeR?3:0),ch+(edgeB?3:0),{x0:edgeL?M+3:7,x1:edgeR?M+3:7,y1:edgeB?21:7,y0:8,...opt}); p.appendChild(f); f._hold(); out.push({f,it:items[i],edgeB,edgeL,edgeR}); } } return out; };
  const cornerG=(cells)=>{ const g={}; cells.forEach(({it,edgeB,edgeL,edgeR})=>{ const h=hexOf(it.hex||it.ground); if(edgeB&&edgeL) g.bl=h; if(edgeB&&edgeR) g.br=h; }); return g; };
  let proofed=false; const PROOF='CMYK is a starting value. Ask the printer for a proof.';

  /* ================= putting blocks on pages ================= */
  let page=null, body=null, opened=false;
  const inOpen=()=>page&&page.classList.contains('gp-open');
  const finish=()=>{ if(page&&!page._run){ page._run=true; const bd=page.querySelector('[data-arrange]'); if(bd&&bd._band&&page.querySelectorAll('[data-arrange]').length===1&&bd===bd.parentElement.lastElementChild&&bd.parentElement===body.lastElementChild){ const y0=25+mm(bd.getBoundingClientRect().top-body.getBoundingClientRect().top)+bd._band[0]; page.insertBefore(box(-3,y0-11,W+6,bd._band[1]+20,{background:panel}),body); } running(page,page._g); } page=null; body=null; };
  const next=mark=>{ finish(); if(!opened){ opened=true; page=opener(); } else page=follow(mark); body=null; return page; };
  const ensure=mark=>{ if(!page||page._full) next(mark); body=bodyOf(page); return body; };
  const width=()=>inOpen()?W-RX-M:W-2*M;
  /* adds an element if it fits; tidy() places pictures again after every change of the free space */
  const tidy=()=>{ let ok=true; if(body) body.querySelectorAll('[data-arrange]').forEach(e=>{ if(!e._go()) ok=false; }); return ok; };
  const tryAdd=(make)=>{ const b=body, e=make(); if(!e) return true; b.appendChild(e); if(tidy()&&!spill(b)) return true; e.remove(); tidy(); return false; };
  /* a list block: as many items as fit, the rest on the next page, shared out evenly */
  function flow(b,items,make,opt){ opt=opt||{}; let rest=items.slice(), part=0, fresh=0;
    while(rest.length){ ensure(b.title); let n=Math.min(rest.length,opt.max||99); while(n>0&&!tryAdd(()=>make(rest.slice(0,n),part))) n--;
      if(n&&n<rest.length&&rest.length<=8&&body.children.length>1){ body.lastChild.remove(); next(b.title); continue; }
      if(n&&n<rest.length&&(!opt.max||n<opt.max||rest.length%n)){ const pagesLeft=Math.ceil(rest.length/n), even=Math.ceil(rest.length/pagesLeft); if(even<n&&!body._mixed){ body.lastChild.remove(); if(tryAdd(()=>make(rest.slice(0,even),part))) n=even; else tryAdd(()=>make(rest.slice(0,n),part)); } }
      if(!n){ if(body.children.length){ next(b.title); continue; }                       // the page already had something: a new page
        if(inOpen()&&!fresh){ fresh=1; next(b.title); continue; }
        squeeze(()=>make(rest.slice(0,1),part)); n=1; }
      rest=rest.slice(n); part++; if(rest.length) next(b.title); } body&&(body._mixed=true); }
  /* the last resort for one item that is longer than a page: smaller type, then a cut with … (never over the edge) */
  function squeeze(make){ const e=make(); body.appendChild(e); tidy(); for(const z of [.9,.8,.7]){ if(!spill(body)) return; [e,...e.querySelectorAll('*')].forEach(x=>{ if(x.style&&x.tagName!=='svg'&&![...x.children].length){ const s=parseFloat(win.getComputedStyle(x).fontSize); x.style.fontSize=(s*(z===.9?.9:z===.8?.89:.875)/PT)+'pt'; } }); tidy(); }
    let guard=0; while(spill(body)&&guard++<60){ let big=null; const w=doc.createTreeWalker(e,4); for(let n=w.nextNode();n;n=w.nextNode()) if(!big||n.data.length>big.data.length) big=n; if(!big||big.data.length<8) break; big.data=big.data.slice(0,Math.floor(big.data.length*.85)).replace(/[\s….]+\S*$/,'')+'…'; tidy(); } }

  /* long text runs on from page to page */
  const chunks=t=>String(t||'').split(/\n+/).flatMap(p=>p.length<420?[p]:(p.match(/[^.!?؟]+[.!?؟]*\s*/g)||[p])).flatMap(p=>p.length<420?[p]:p.match(/(\S+\s*){1,40}/g)||[p]).map(s=>s.trim()).filter(Boolean);

  const B={
    quote(b){ const make=()=>{ const q=T('p','gp-ar',b.text,{lineHeight:'1.25'}), n=T('p','',b.note,{fontSize:'13pt',fontWeight:'600',marginTop:'4mm'}); return [q,n]; }; const [q,n]=make(); if(!q) return;
      if(page&&!inOpen()) next(b.title); ensure(b.title); const open=inOpen(), more=sec.blocks.filter(x=>x!==b&&B[x.type]).length, h=open?(more?Math.max(62,88-more*8):H):H;                                  // the line on a field of ink, out to the edges
      if(open&&!body.children.length){ const bg=box(SIDE,-3,W-SIDE+3,h+3,{background:ink}); page.insertBefore(bg,body); const t=box(RX,0,W-RX-M,h,{color:on(ink),display:'flex',flexDirection:'column',justifyContent:'center'},'',[q,n]); page.insertBefore(t,body); fit(q,74,16,h-22-(n?12:0),3); if(rtl(b.text)&&n) n.style.textAlign='right'; body.style.top=(h+11)+'mm'; return; }
      page._full=true; page.style.background=ink; const t=box(M,24,W-2*M,H-48,{color:on(ink),display:'flex',flexDirection:'column',justifyContent:'center'},'',[q,n]); page.appendChild(t); fit(q,120,14,H-70,5); if(rtl(b.text)&&n) n.style.textAlign='right'; page._g={tl:ink,tr:ink,bl:ink,br:ink}; },
    text(b){ flow(b,chunks(b.text),(it,part)=>el('div','',[part?null:title(b),...it.map((t,i)=>T('p','',t,{fontSize:'12.5pt',lineHeight:'1.6',maxWidth:'176mm',marginTop:i?'3mm':'0'}))])); },
    points(b){ flow(b,(b.items||[]).filter(i=>i.t||i.d),(it,part)=>el('div','',[part?null:title(b),el('ul','gp-points',it.map(i=>el('li','',[T('h3','',i.t),T('p','',i.d)])),{gridTemplateColumns:'repeat('+(inOpen()?2:Math.min(4,Math.max(2,it.length===5||it.length===6?3:it.length)))+',1fr)'})])); },
    checklist(b){ flow(b,(b.items||[]).filter(Boolean),(it,part)=>el('div','',[part?null:title(b),el('ul','gp-check',it.map(t=>el('li','',[el('i'),T('div','',t.t||t)])),{gridTemplateColumns:it.length>4||!inOpen()?'1fr 1fr':'1fr'})])); },
    rules(b){ const items=(b.items||[]).filter(i=>i.t); if(!items.length) return; const alone=!page||page._full; if(alone&&opened&&rulesPage(b,items)) return; flow(b,items,(it,part)=>el('div','',[part?null:title(b),rulesEl(it,(alone&&!inOpen()&&it.length<=8)?'big':'')])); },
    words(b){ const items=(b.items||[]).map(x=>x&&x.t||x).filter(Boolean); const max=8;
      flow(b,items,(it,part)=>{ const c=el('div','gp-fill'); c.dataset.arrange='1'; c._go=()=>{ c.textContent=''; const w=mm(c.clientWidth), h=mm(c.clientHeight), two=it.length>4&&w>200, rows=Math.ceil(it.length/(two?2:1)), rh=h/rows, cw=two?(w-12)/2:w; if(rh<(two?13:15)) return false; let s=99; const E=it.map((t,i)=>{ const cx=two?i%2:0, r=two?Math.floor(i/2):i, right=rtl(t), cell=box(cx*(cw+12),r*rh,cw,rh,{borderTop:'.25mm solid var(--rule)'}); const e=T('div','gp-ar',t,{position:'absolute',left:'0',right:'0',top:'0',height:rh+'mm',lineHeight:rh+'mm',whiteSpace:'nowrap',textAlign:right?'right':'left'}); cell.appendChild(e); c.appendChild(cell); return e; });
            E.forEach(e=>{ let z=Math.min(48,rh*1.8); for(;z>12;z*=.95){ e.style.fontSize=z+'pt'; if(e.scrollWidth<=e.clientWidth+1) break; } s=Math.min(s,z); }); E.forEach(e=>{ e.style.fontSize=s+'pt'; if(s<=12.5&&e.scrollWidth>e.clientWidth+1){ e.style.whiteSpace='normal'; e.style.lineHeight='1.3'; e.style.height='auto'; } }); return true; }; return col(part?{}:b,[c],true); },{max}); },
    swaps(b){ const items=(b.items||[]).filter(i=>i.say||i.not); 
      flow(b,items,(it,part)=>el('div','',[part?null:title(b),el('div','',['Say this','Not this',''].map((t,i)=>el('b','',t,{flex:['0 0 34%','0 0 30%','1'][i],fontSize:'10.5pt'})),{display:'flex',paddingBottom:'2mm'}),...it.map(i=>{ const say=T('div','gp-ar',i.say,{textAlign:'left',lineHeight:'1.25'}), not=T('div','gp-ar',i.not,{textAlign:'left',lineHeight:'1.25',color:soft(paper,.35)});
        const st=el('span','',not?[el('span','',not,{display:'block'}),el('i','gp-line',null,{left:'-1mm',right:'-1mm',top:'52%',height:.55})]:null,{position:'relative',display:'inline-block',maxWidth:'100%'});
        const r=el('div','gp-tablerow',[el('div','',[say?tickIcon():null,say],{flex:'0 0 34%',position:'relative',paddingLeft:'9mm',fontSize:'25pt'}),el('div','',st,{flex:'0 0 30%',fontSize:'21pt',paddingRight:'6mm'}),T('div','',i.why,{flex:'1',fontSize:'11.5pt',textAlign:'left'})],{padding:'2.4mm 0'}); const ic=r.querySelector('svg'); if(ic) Object.assign(ic.style,{left:0,top:'50%',marginTop:'-2.7mm',width:'5.4mm',height:'5.4mm'}); return r; })])); },

    logos(b){ let items=(b.items||[]).filter(i=>i._p); if(!items.length){ return; } let part=0;
      while(items.length){ next(b.title); page._full=true; const open=inOpen(), its=items.slice(0,open?3:6); items=items.slice(its.length); const n=its.length, L=open?SIDE:0, w=W-L, cells=[];
        const rows=open?(n===1?[1]:n===2?[1,1]:[1,2]):(n<=3?[n]:n===4?[2,2]:n===5?[2,3]:[3,3]); let i=0, y=0; const top=!open&&(b.title||part)?0:0;
        rows.forEach((c,r)=>{ const h=H/rows.length, cw=w/c; for(let k=0;k<c;k++,i++){ const it=its[i], g=hexOf(it.ground)||paper, x=L+k*cw, eL=x<1, eR=x+cw>W-1, eB=r===rows.length-1, eT=r===0; const hx=box(x-(eL?3:0),y-(eT?3:0),cw+(eL?3:0)+(eR?3:0),h+(eT?3:0)+(eB?3:0),{background:g}); page.appendChild(hx); cells.push({it:{hex:g},edgeB:eB,edgeL:eL||(open&&k===0),edgeR:eR,eT});
            const cap=box(x+(eL||(open&&k===0)?M:12),0,cw-(eL||(open&&k===0)?M:12)-(eR?M:12),0,{color:on(g),height:'auto',top:'auto',bottom:(H-y-h+(eB?19:10))+'mm',fontSize:'10.5pt',lineHeight:'1.42'},'',[T('b','',it.label,{display:'block'}),T('div','',it.note)]); page.appendChild(cap); hold(cap,h*.34); const ch=mm(cap.offsetHeight), t0=y+(eT&&!open?(b.title&&!part?40:22):14), hh=H-(H-y-h+(eB?19:10))-ch-8-t0, ww=cw-(cw>120?44:30);
            const s=Math.min(ww/it._p.w,hh/it._p.h,(cw>150?128:cw>110?96:64)/it._p.w,46/it._p.h), iw=it._p.w*s, ih=it._p.h*s; it._slot={p:page,x:x+(cw-iw)/2,y:t0+(hh-ih)/2,w:iw,h:ih}; } y+=h; });
        if(!open&&b.title&&!part){ const g=cells[0].it.hex, t=T('h2','gp-t',b.title,{position:'absolute',left:M,top:25,width:(w/rows[0]-M-8)+'mm',color:on(g)}); page.appendChild(t); }
        const tl=cells.find(c=>c.eT&&c.edgeL), tr=cells.find(c=>c.eT&&c.edgeR); page._g={...cornerG(cells),tl:tl&&tl.it.hex,tr:tr&&tr.it.hex}; its.forEach(i2=>jobs.push(async()=>{ const s=i2._slot, p=i2.tint&&hexOf(i2.tint)?await tinted(i2._p,hexOf(i2.tint)):i2._p; s.p.appendChild(image(p,s.x,s.y,s.w,s.h)); })); part++; } },

    clearspace(b,mate){ const p=b._p; if(!p){ B.text(b); return; } next(b.title); page._full=true; const min=mate&&mate._p?mate:null, cw=min?164:W-2*M;
      const o1=inOpen(), L=o1?RX:M, aw=o1?W-RX-M:cw, top=o1?16:25; const t=T('h2','gp-t',b.title,{position:'absolute',left:L,top,width:aw}); if(t) page.appendChild(t); const txt=T('p','',b.text,{position:'absolute',left:L,width:Math.min(aw,150)+'mm',bottom:'21mm',fontSize:'11.5pt',lineHeight:'1.55'}); if(txt){ page.appendChild(txt); hold(txt,42); }
      const y0=top+(t?mm(t.offsetHeight)+6:0), y1=H-21-(txt?mm(txt.offsetHeight)+8:0), ah=y1-y0; page.appendChild(box(L,y0,aw,ah,{background:panel}));
      const r=Math.max(.1,Math.min(2,+b.ratio||.5)), a=p.w/p.h; let lw=aw-44, lh=lw/a, X=lh*r; const z=Math.min(1,(aw-26)/(lw+2*X),(ah-30)/(lh+2*X)); lw*=z; lh*=z; X*=z; const cx=L+aw/2, cy=y0+ah/2, l=cx-lw/2, t0=cy-lh/2;
      page.appendChild(box(l-X,t0-X,lw+2*X,lh+2*X,{background:mix(accent,paper,.62)})); page.appendChild(box(l,t0,lw,lh,{background:paper}));
      const pad=9, G=[], ln=(x1,y1b,x2,y2,c,w2,d)=>G.push(['line',{x1:x1-L,y1:y1b-y0,x2:x2-L,y2:y2-y0,stroke:c,'stroke-width':w2,...(d?{'stroke-dasharray':d}:{})}]);
      [t0,t0+lh].forEach(y=>ln(Math.max(L+2,l-X-pad),y,Math.min(L+aw-2,l+lw+X+pad),y,ink,.2)); [l,l+lw].forEach(x=>ln(x,Math.max(y0+2,t0-X-pad),x,Math.min(y1-2,t0+lh+X+pad),ink,.2));
      G.push(['rect',{x:l-X-L,y:t0-X-y0,width:lw+2*X,height:lh+2*X,fill:'none',stroke:ink,'stroke-width':.35,'stroke-dasharray':'2 1.4'}]);
      page.appendChild(svg('0 0 '+aw+' '+ah,G,{left:L,top:y0,width:aw,height:ah}));
      page.appendChild(image(p,l,t0,lw,lh)); const xs=Math.max(9.5,Math.min(20,X*1.5)); [[l-X,t0-X],[l+lw,t0-X],[l-X,t0+lh],[l+lw,t0+lh],[cx-X/2,t0-X],[cx-X/2,t0+lh],[l-X,cy-X/2],[l+lw,cy-X/2]].forEach(([x,y])=>page.appendChild(box(x,y,X,X,{fontSize:xs+'pt',lineHeight:X+'mm',textAlign:'center',whiteSpace:'nowrap',fontWeight:'800'},'','x')));
      page.appendChild(el('div','gp-abs','x = '+(r===.5?'half':r===1?'the full height':r===.25?'a quarter':Math.round(r*100)+'%')+(r===1?'':' of the logo’s height'),{left:L+5,bottom:(H-y1+3.5)+'mm',fontSize:'10.5pt',fontWeight:'600'}));
      if(min&&!o1) minSize(min,M+cw+14,W-M-(M+cw+14),25); else if(min) return mate; },
    minsize(b){ if(!b._p){ B.text(b); return; } next(b.title); page._full=true; const o1=inOpen(); minSize(b,o1?RX:M,o1?W-RX-M:120,o1?16:25); },

    misuse(b){ const p=b._p, items=(b.items||[]).filter(i=>i.kind||i.label); if(!p){ B.points({...b,items:items.map(i=>({t:i.label}))}); return; }
      flow(b,items,(it,part)=>{ const c=el('div','gp-fill'); c.dataset.arrange='1'; c._go=()=>{ c.textContent=''; const w=mm(c.clientWidth), h=mm(c.clientHeight), n=it.length, per=n<=3?n:w<200?2:n<=4&&h<90?4:n===4?2:n<=6?3:4, rows=Math.ceil(n/per), g=6, cw=(w-g*(per-1))/per; let ok=true;
            const caps=it.map(i=>{ const e=el('div','gp-cap',[crossIcon(),T('div','',i.label,{textAlign:'left'})],{width:cw,paddingLeft:'7.6mm',lineHeight:'1.4'}); Object.assign(e.querySelector('svg').style,{left:0,top:'.2mm',width:'4.9mm',height:'4.9mm'}); c.appendChild(e); return hold(e,16); }), ch=Math.max(...caps.map(e=>mm(e.offsetHeight))), bh=(h-rows*(ch+3)-(rows-1)*7)/rows; if(bh<34) return false;
            it.forEach((i,k)=>{ const x=(k%per)*(cw+g), y=Math.floor(k/per)*(bh+ch+10); const cell=box(x,y,cw,bh,{background:i.kind==='busy'?paper:panel,overflow:'hidden'}); c.appendChild(cell); caps[k].style.left=x+'mm'; caps[k].style.top=(y+bh+3)+'mm'; cell._mis={i,cw,bh}; }); return ok; }; return col(part?{}:b,[c],true); },{max:8});
      jobs.push(async()=>{ for(const c of [...host.querySelectorAll('.gp-abs')].filter(c=>c._mis&&!c._done)){ c._done=true; await misCell(c,p); } }); },

    colours(b,mates){ const all=[b,...(mates||[])].filter(x=>x.type==='colours'), ru=(mates||[]).find(x=>x.type==='rules'); const its=x=>(x.items||[]).filter(i=>hexOf(i.hex));
      if(all.length===1&&!its(b).length) return; next(b.title); page._full=true;
      if(inOpen()){ const items=its(b), take=items.slice(0,5); const t=T('h2','gp-t',b.title,{position:'absolute',left:RX,top:16,width:(W-RX-M-52)+'mm'}); if(t) page.appendChild(t); proofed=true; page.appendChild(el('div','',PROOF,{position:'absolute',right:M,top:15,width:46,fontSize:'9.5pt',lineHeight:'1.4',textAlign:'right'})); let y=t?16+mm(t.offsetHeight)+7:0; const free=H-y, tot=take.reduce((s,i)=>s+(+i.share||0),0), min=Math.max(30,Math.min(38,free/take.length));
        let hs=take.map(i=>tot?free*(+i.share||0)/tot:free/take.length); for(let q=0;q<8;q++){ const low=hs.map(h=>h<=min+.01), used=hs.reduce((s,h,i)=>s+(low[i]?min:0),0), rest=hs.reduce((s,h,i)=>s+(low[i]?0:h),0); hs=hs.map((h,i)=>low[i]?min:h*(free-used)/(rest||1)); }
        const cells=take.map((it,i)=>{ const last=i===take.length-1, f=field(it,SIDE,y,W-SIDE+3,hs[i]+(last?3:0),{x0:M,x1:M+3,y0:hs[i]<45?6.5:8,y1:last?21:7,floor:last?18:3,share:true}); page.appendChild(f); f._hold(); y+=hs[i]; return {it,edgeB:last,edgeL:last,edgeR:last}; }); page._g=cornerG(cells); if(cells.length) page.querySelector('.gp-panel').parentNode.appendChild(page.querySelector('.gp-panel')), ['.gp-num','.gp-ptext'].forEach(q=>page.appendChild(page.querySelector(q)));
        const rest=items.slice(5); if(rest.length) B.colours({...b,items:rest},mates); else if(mates&&mates.length) B.colours(mates[0].type==='colours'?mates[0]:{type:'colours',items:[]},mates.slice(1)); return; }
      const strip=T0=>{ let hmax=0; T0.forEach(({b:bb,l,w})=>{ const t=T('h2','gp-t',bb.title,{position:'absolute',left:l,top:25,width:w,marginBottom:0}); if(t){ page.appendChild(t); hmax=Math.max(hmax,mm(t.offsetHeight)); } }); return hmax?25+hmax+7:22; };
      if(all.length>=2){ const [a,c]=all, na=its(a).length, nc=its(c).length, wa=na<=2&&nc>2?W*.6:W/2, y=strip([{b:a,l:M,w:wa-M-6},{b:c,l:wa+7,w:W-wa-M-7}]), h=H-y-9-14; const A=fields(page,its(a),0,y,wa,H-y,{mw:56}), D=fields(page,its(c),wa,y,W-wa,H-y,{mw:56,mh:40}); page._g=cornerG([...A,...D]); return; }
      const items=its(b), cap=ru?6:12, now=items.slice(0,cap), rest=items.slice(cap), rw=ru&&!rest.length?92:0, y=strip([{b,l:M,w:W-2*M-rw}]); const A=fields(page,now,0,y,W-(rw?rw+M+12:0),H-y,{mw:rw?54:56,mh:44}); page._g=cornerG(A); proof(y);
      if(rw){ const e=rulesEl(ru.items||[],'col'); Object.assign(e.style,{position:'absolute',left:(W-M-rw)+'mm',width:rw+'mm',top:y+'mm'}); page.appendChild(e); if(e.offsetHeight>px(H-y-22)){ e.remove(); B.rules(ru); } }
      if(rest.length) B.colours({...b,items:rest},ru?[ru]:[]);
      function proof(y1){ if(proofed) return; proofed=true; page.appendChild(el('div','gp-run',PROOF,{right:M,top:(y1-10)+'mm'})); } },

    fonts(b){ let items=(b.items||[]).filter(i=>i.family); while(items.length){ next(b.title); page._full=true; const o1=inOpen(), n=o1?1:Math.min(items.length,items.length===4?2:3), its=items.slice(0,n); items=items.slice(n); if(o1) specimen(its[0],SIDE,W-SIDE,paper,true); else { const pair=n===1?[paper]:n===2?[ink,paper]:[ink,paper,accent], w=W/n; its.forEach((it,i)=>specimen(it,i*w,w,pair[i],false,i,n)); page._g={tl:pair[0],tr:pair[n-1],bl:pair[0],br:pair[n-1]}; } } },

    scale(b,mates){ const items=(b.items||[]).filter(i=>i.sample||i.label), ru=(mates||[])[0]; flow(b,items,(it,part)=>{ const w=width()-(ru&&!inOpen()?92+14:0), c=el('div','gp-fill'); c.dataset.arrange='1'; c._go=()=>{ c.textContent=''; const h=mm(c.clientHeight), U=w/1080, hs=it.map(i=>Math.max(19,(+i.size||40)*U*1.55+7)), tot=hs.reduce((a,x)=>a+x,0); if(tot>h) return false; const k=Math.min(1.5,h/tot); let y=0;
            it.forEach((i,q)=>{ const rh=hs[q]*k, r=box(0,y,w,rh,{borderTop:'.25mm solid var(--rule)',display:'flex',alignItems:'center'}); r.dataset.box='1'; const s=T('div','',i.sample,{flex:'1',fontFamily:i.family?realFam(i.family)+','+SHOW:SHOW,fontWeight:String(i.wt||400),fontSize:((+i.size||40)*U*MM/PT)+'pt',lineHeight:'1.3',minWidth:'0',textAlign:rtl(i.sample)?'right':'left'});
              r.appendChild(el('div','',[T('b','',i.label,{display:'block'}),el('div','',[i.family?i.family+' ':'',(+i.size||'')+' px'])],{flex:'0 0 50mm',fontSize:'10.5pt',lineHeight:'1.4'})); if(s) r.appendChild(s); c.appendChild(r); if(s) while(s.scrollHeight>px(rh)-2&&parseFloat(s.style.fontSize)>8) s.style.fontSize=(parseFloat(s.style.fontSize)*.93)+'pt'; y+=rh; }); return true; }; return withRules(part?{}:b,c,ru&&!part?ru:null); }); },

    pictures(b,mates){ const items=(b.items||[]).filter(i=>i._p), lay=b.layout||'grid'; let ru=(mates||[])[0]||null; if(!items.length){ if(b.text) B.text(b); if(ru) B.rules(ru); return; }
      if(lay==='pair') return pair(b,items,ru); if(lay==='hero') return hero(b,items,ru);
      const intro=()=>T('p','gp-intro',b.text), P=items.every(i=>i._p.kind==='photo'&&i._p.h/i._p.w>1.5);
      if(!page||page._full) next(b.title); if(inOpen()&&!page.querySelector('.gp-body')&&P&&lay==='row'&&items.length>1) return feature(b,items,ru);
      if(!inOpen()&&page.querySelector('.gp-body')) next(b.title);
      const cards=lay==='posts'||lay==='stories', plain=!cards&&!b.text&&items.every(i=>!i.note);
      if(cards&&inOpen()&&!page.querySelector('.gp-body')&&items.length>=3&&items.length<=6){ show(items[0]); items.splice(0,1); next(b.title); }          // the first design has the opener to itself
      if(!inOpen()&&lay==='row'&&P&&plain&&items.length===3&&Math.max(...items.map(i=>99*i._p.h/i._p.w))<=181){ triptych(b,items); if(ru) B.rules(ru); return; }
      if(!cards&&!inOpen()&&items.length>1&&items.length<=4&&items.every(i=>i._p.art&&!i._p.cut)){ if(page.querySelector('.gp-body')) next(b.title); ensure(b.title); const e=el('div','gp-col gp-grow',[title(b),intro(),el('div','gp-fill'),ru?el('div','',rulesEl(ru.items||[],''),{marginTop:'7mm'}):null]); body.appendChild(e); if(artRow(e.querySelector('.gp-fill'),items)&&!spill(body)){ page._full=true; return; } e.remove(); }
      const least=cards?50:lay==='grid'?26:34;
      const make=(it,part,mode)=>{ const c=el('div','gp-fill'); c.dataset.arrange='1'; if(cards&&!inOpen()) c.dataset.wide='1'; c._go=()=>{ const s=arrange(c,it,{cards,wide:cards&&!inOpen(),maxPer:lay==='stories'?6:lay==='posts'?5:7}); c._size=s; return s>=(it.length===1?44:least); }; return withRules(part?{}:b,c,ru&&!part&&it.length===items.length?ru:null,mode,part?null:intro()); };
      const flowPics=()=>{ let modes=[null]; if(ru&&!inOpen()){ ensure(b.title); let best=null; for(const m of ['col','strip']){ let c=null; if(tryAdd(()=>{ const e=make(items,0,m); c=e.querySelector('[data-arrange]'); return e; })){ if(!best||c._size>best.s*1.06) best={m,s:c._size}; body.lastChild.remove(); } } modes=[best?best.m:'none']; if(!best){ const keep=ru; ru=null; flow(b,items,(it,part)=>make(it,part)); B.rules(keep); return; } } flow(b,items,(it,part)=>make(it,part,modes[0])); if(ru&&(inOpen()||modes[0]==='none'||items.length>99)){ const k=ru; ru=null; B.rules(k); } };
      flowPics(); },

    series(b){ (b.items||[]).filter(i=>i.name||i._pics&&i._pics.length).forEach((it,i)=>serie(b,it,i)); },
    formats(b){ const items=(b.items||[]).filter(i=>i.w&&i.h); flow(b,items,(it,part)=>{ const c=el('div','gp-fill',null,{minHeight:'96mm'}); c.dataset.arrange='1'; c._go=()=>formats(c,it); return col(part?{}:b,[c],true); },{max:4}); }
  };

  /* a block with its Do and Don't beside it (col) or under it (strip) */
  function withRules(b,c,ru,mode,intro){ if(!ru||inOpen()) return col(b,[intro,c],true); mode=mode||'col'; if(mode==='strip') return el('div','gp-col gp-grow',[title(b),intro,c,el('div','',rulesEl(ru.items||[],''),{marginTop:'8mm'})]);
    return el('div','gp-grow',[el('div','gp-col',[title(b),intro,c],{flex:'1 1 0',minWidth:'0',height:'100%'}),el('div','',rulesEl(ru.items||[],'col'),{flex:'0 0 74mm',paddingTop:b.title?'1.5mm':'0'})],{display:'flex',columnGap:'12mm'}); }

  function minSize(b,l,w,top){ const p=b._p, mmw=Math.max(8,+b.print||25), t=T('h2','gp-t',b.title,{position:'absolute',left:l,top,width:w}); if(t) page.appendChild(t); let y=top+(t?mm(t.offsetHeight)+6:0); const a=p.w/p.h; page.appendChild(el('div','gp-line',null,{left:l,top:y,width:w,height:.25,background:mix(ink,paper,.72)})); y+=9;
    [Math.min(w,mmw*2.8),Math.min(w,mmw*1.7),mmw].forEach((s,i,all)=>{ if(i&&s>=all[i-1]-2) return; page.appendChild(image(p,l,y,s,s/a)); y+=s/a+3.5; const last=i===2;
      if(last){ const g=svg('0 0 '+s+' 4',[['path',{d:'M.15 0 V4 M'+(s-.15)+' 0 V4 M.15 2 H'+(s-.15),fill:'none',stroke:ink,'stroke-width':.3}]],{left:l,top:y,width:s,height:4}); page.appendChild(g); y+=6; page.appendChild(el('div','gp-abs',[el('b','gp-h',Math.round(mmw)+' mm',{display:'block',fontSize:'21pt',lineHeight:'1.2',fontWeight:'400'}),el('div','','wide on paper'+(b.screen?', '+b.screen+' px on a screen':'')+'. Shown here at its real size on an A4 print.')],{left:l,top:y,width:w,fontSize:'11pt'})); y+=26; }
      else { page.appendChild(el('div','gp-abs',Math.round(s)+' mm',{left:l,top:y,fontSize:'10.5pt',width:w})); y+=15; } });
    const x=T('p','',b.text,{position:'absolute',left:l,width:w,bottom:21,fontSize:'11.5pt',lineHeight:'1.55'}); if(x){ page.appendChild(x); fit(x,11.5,9.5,H-21-y); } }

  async function misCell(c,p){ const {i,cw,bh}=c._mis, a=p.w/p.h, w=Math.min(cw-15,(bh-16)*a), h=w/a, mid=(q,ww,hh)=>image(q,(cw-ww)/2,(bh-hh)/2,ww,hh), fx=async(kind,color)=>{ const q=await logoFx(p,kind,{color},made), s=w/Math.min(1200,p.w), ww=q.w*s*(kind==='rotate'?.9:1); c.appendChild(mid(q,ww,ww*q.h/q.w)); };
    const other=listed.filter(x=>strong(x)&&x!==accent&&contrast(x,panel)>1.8).sort((x,y)=>sat(y)-sat(x))[0]||mix(accent,'#0000FF',.55);
    if(i.kind==='stretch'){ const q=mid(p,Math.min(cw-14,w*.62),Math.min(bh-12,h*2.5)); c.appendChild(q); }
    else if(i.kind==='recolour') await fx('recolour',other); else if(i.kind==='rotate') await fx('rotate'); else if(i.kind==='outline') await fx('outline',accent); else if(i.kind==='shadow') await fx('shadow');
    else if(i.kind==='faint'){ c.style.background=mix(ink,paper,.28); c.appendChild(mid(p,w,h)); }
    else if(i.kind==='crowd'){ c.appendChild(mid(p,w,h)); const words=['New','Offer','2 for 1','Today','Hot price','Only here','Buy now','Sale']; [0,1].forEach(r=>{ c.appendChild(el('div','gp-abs gp-one',words.slice(r*4,r*4+4).join('\u2003'),{left:0,width:cw,textAlign:'center',top:(r?(bh+h)/2+.4:(bh-h)/2-6.6),fontSize:Math.max(9.6,Math.min(13,w*.21))+'pt',fontWeight:'800',lineHeight:'6mm'})); }); }
    else if(i.kind==='busy'){ const pals=[accent,...listed.filter(x=>x!==paper&&x!==accent)].slice(0,6), parts=[]; let s=7; const rnd=()=>(s=(s*16807)%2147483647)/2147483647; const N=12, R=Math.ceil(N*bh/cw); for(let y=0;y<R;y++) for(let x=0;x<N;x++){ const k=pals[Math.floor(rnd()*pals.length)]||panel, u=cw/N; if((x+y)%2) parts.push(['circle',{cx:(x+.5)*u,cy:(y+.5)*u,r:u*(.35+rnd()*.35),fill:k}]); else parts.push(['path',{d:'M'+x*u+' '+y*u+' L'+(x+1)*u+' '+y*u+' L'+x*u+' '+(y+1)*u+' Z',fill:k}]); } c.appendChild(svg('0 0 '+cw+' '+bh,parts,{left:0,top:0,width:cw,height:bh})); c.appendChild(mid(p,w,h)); }
    else c.appendChild(mid(p,w,h)); }

  /* one typeface: a big look, its letters, a line in use */
  function specimen(it,x,w,g,open,i,n){ const c=on(g), f=realFam(it.family)+','+SHOW, wt=String(it.wt||400), ar=rtl(it.sample), eL=x<1, eR=x+w>W-1, l=x+(open||eL?M:10), r=x+w-(eR?M:10), iw=r-l; if(!open) page.appendChild(box(x-(eL?3:0),-3,w+(eL?3:0)+(eR?3:0),H+6,{background:g}));
    const put=e=>{ if(e){ e.classList.add('gp-abs'); e.style.left=l+'mm'; e.style.width=iw+'mm'; e.style.color=e.style.color||c; page.appendChild(e); } return e; }, bottom=e=>mm(e.getBoundingClientRect().bottom-page.getBoundingClientRect().top);
    let y=open?16:25; const nm=put(T('div','',it.family,{top:y,fontFamily:f,fontWeight:wt,lineHeight:'1.2'})); fit(nm,open?40:27,12,24,1); y=bottom(nm)+1; const ro=put(T('div','',it.role,{top:y,fontSize:'11.5pt',fontWeight:'600'})); if(ro) y=bottom(ro);
    hold(ro,20); const use=hold(put(T('p','',it.use,{bottom:20,fontSize:'11pt',lineHeight:'1.5'})),38); let yb=H-20-(use?mm(use.offsetHeight)+5:0);
    const sets=ar?['ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن هـ و ي','٠١٢٣٤٥٦٧٨٩ ؟ ، ؛ !']:['ABCDEFGHIJKLM NOPQRSTUVWXYZ','abcdefghijklm nopqrstuvwxyz','0123456789 & ! ? @']; if(ar&&/[a-z]/i.test(it.sample)) sets.splice(1,0,'ABCDEFGHIJKLM NOPQRSTUVWXYZ','abcdefghijklm nopqrstuvwxyz');
    const al=el('div','',sets.map((s,k)=>T('div','',s,{marginTop:k?(open?'2mm':'1.6mm'):'0',textAlign:ar?'right':'left'})),{bottom:(H-yb)+'mm',fontFamily:f,fontWeight:wt,fontSize:(open?23:15.5)+'pt',lineHeight:ar?'1.55':'1.3'}); put(al); if(al.offsetHeight>px(open?70:62)) fit(al,open?23:15.5,9.5,open?70:62); yb-=mm(al.offsetHeight)+7;
    page.appendChild(el('div','gp-line',null,{left:l,top:yb+3,width:iw,height:.25,background:mix(c,g,.6)}));
    const free=yb-y-4, sm=put(T('div','',it.sample,{fontFamily:f,fontWeight:wt,textAlign:ar?'right':'left',lineHeight:'1.3'})); let big=null; if(free>62||!sm) big=put(T('div','',ar?'ضحى'.slice(0,2)+'ـ':'Aa',{fontFamily:f,fontWeight:wt,lineHeight:'1.15',textAlign:ar?'right':'left',whiteSpace:'nowrap'}));
    if(big&&ar){ big.textContent='أبجد'; } const sh=sm?Math.min(free*.45,open?40:44):0; if(sm){ if(fit(sm,open?46:33,open?26:19,sh,1)<=(open?26:19)+.1) fit(sm,open?46:33,12,sh,2); sm.style.top=(yb-mm(sm.offsetHeight)-1)+'mm'; }
    if(big){ const h=free-(sm?mm(sm.offsetHeight)+3:0); fit(big,open?230:150,20,h,1); big.style.top=(y+4+(h-mm(big.offsetHeight))/2)+'mm'; } }

  /* products side by side, each on its own colour, out to the edges */
  function pair(b,items,ru){ if(!page||page._full||page.querySelector('.gp-body')) next(b.title); while(items.length){ if(!page||page._full) next(b.title); page._full=true; const open=inOpen(), its=items.slice(0,open?2:3); items=items.slice(its.length); const n=its.length, L=open?SIDE:0, w=(W-L)/n, A=on(accent);
      const gs=its.map((i,k)=>hexOf(i.note)||hexOf(i.color)||(k%2?mix(paper,ink,.08):panel)), cap=[]; const h=Math.min(...its.map((i,k)=>{ const p=i._p, sw=(p.box.r-p.box.l)*p.w, sh=(p.box.b-p.box.t)*p.h; return Math.min(128,(w-26)/sw*sh); }));
      its.forEach((i,k)=>{ const x=L+k*w, g=gs[k], p=i._p, eR=k===n-1, eL=x<1; page.insertBefore(box(x-(eL?3:.05),-3,w+(eL?3:0)+(eR?3:.05),H+6,{background:g}),page.querySelector('.gp-panel')||null); const sh=(p.box.b-p.box.t)*p.h, s=h/sh, fw=p.w*s, fh=p.h*s, cx=(p.box.l+p.box.r)/2*fw, foot=160; if(p.kind==='cut') page.appendChild(image(p,x+w/2-cx,foot-p.box.b*fh,fw,fh)); else { const z=Math.min((w-24)/p.w,130/p.h); page.appendChild(image(p,x+(w-p.w*z)/2,foot-p.h*z,p.w*z,p.h*z)); }
        const note=hexOf(i.note)?hexOf(i.note):i.note; page.appendChild(box(x+8,170,w-16,0,{height:'auto',textAlign:'center',color:on(g)},'',[T('div','gp-h',i.label,{fontSize:'21pt'}),T('div','',note,{fontSize:'11pt',fontWeight:'600',marginTop:'1mm'})])); hold(page.lastChild,27); });
      if(!open&&b.title) page.appendChild(T('h2','gp-t',b.title,{position:'absolute',left:M,top:25,width:120,color:on(gs[0])}));
      page._g={tl:gs[0],tr:gs[n-1],bl:gs[0],br:gs[n-1]}; } if(ru) B.rules(ru); }

  /* one picture that owns the page */
  function hero(b,items,ru){ items.forEach(i=>{ if(!page||page._full||page.querySelector('.gp-body')) next(b.title); page._full=true; const open=inOpen(), L=open?SIDE:0, p=i._p, tx=L+M, tw=open?66:88; const cap=el('div','',[title(b),T('div','gp-h',i.label,{fontSize:'19pt',lineHeight:'1.2'}),T('p','',i.note,{fontSize:'11.5pt',lineHeight:'1.55',marginTop:'2mm'}),T('p','',b.text,{fontSize:'11.5pt',lineHeight:'1.55',marginTop:'3mm'})],{position:'absolute',left:tx,width:tw,bottom:21});
        if(p.kind==='photo'){ const a=p.w/p.h, w=Math.min(W-L-tw-M-14,H*a); page.appendChild(image(p,W-w,-3,w+3,H+6,{objectFit:'cover'})); page._g={tr:p.dark?ink:paper,br:p.dark?ink:paper}; }
        else { page.appendChild(box(L,-3,W-L+3,H+6,{background:p.kind==='cut'?panel:paper})); if(open) [page.querySelector('.gp-panel'),page.querySelector('.gp-num'),page.querySelector('.gp-ptext')].forEach(e=>page.appendChild(e)); const g=p.kind==='cut'?panel:paper; page._g={tl:open?undefined:g,tr:g,bl:g,br:g}; const x0=tx+tw+4, aw=W-14-x0, foot=p.cut?H+.2:189, s=Math.min(aw/p.w,(foot-15)/p.h), w=p.w*s, h=p.h*s; page.appendChild(image(p,x0+(aw-w)/2,foot-h,w,h)); if(p.kind==='cut'&&!p.cut&&!p.ledge) { const l=Math.max(tx+tw+6,x0+(aw-w)/2-10); page.appendChild(el('div','gp-line',null,{left:l,top:foot-.25,width:Math.min(W-8,x0+(aw+w)/2+10)-l,height:.5})); } }
        page.appendChild(cap); hold(cap,150); }); if(ru) B.rules(ru); }

  /* tall pictures on an opener: one large, out to the edge, the others beside the words */
  function feature(b,items,ru){ page._full=true; const g=items[0]._p, w=Math.min(118,H*g.w/g.h); page.appendChild(image(g,W-w,-3,w+3,H+6,{objectFit:'cover'})); const l=RX, aw=W-w-l-10; const t=el('div','',[title(b),T('p','',b.text,{fontSize:'12pt',lineHeight:'1.6'}),items[0].label?el('p','',['Large picture: ',T('bdi','',items[0].label)],{fontSize:'10.5pt',marginTop:'3mm'}):null],{position:'absolute',left:l,top:16,width:aw}); page.appendChild(t); hold(t,H-60); page._g={br:g.dark?ink:paper}; let rest=items.slice(1);
    const top=16+mm(t.offsetHeight)+8, c=el('div','gp-abs',null,{left:l,width:aw,top,height:H-21-top}); page.appendChild(c); let n=Math.min(rest.length,4); for(;n>0;n--){ const hh=(H-21-top-n*7.2-(n-1)*7)/n; if(hh>=22&&arrange(c,rest.slice(0,n),{maxPer:1,crop:Math.max(1.2,aw/hh),low:true})) break; c.textContent=''; } rest=rest.slice(n); if(rest.length) B.pictures({...b,title:b.title,text:'',items:rest,layout:'grid'},ru?[ru]:[]); else if(ru) B.rules(ru); }

  /* one design, as large as the opener allows */
  function show(i){ page._full=true; const p=i._p, cap=CAP(i), h0=cap?9:0, w=Math.min(W-RX-M,(H-32-h0)*p.w/p.h), h=w*p.h/p.w, x=SIDE+(W-SIDE-w)/2, y=(H-h-h0)/2-4; page.appendChild(box(SIDE,-3,W-SIDE+3,H+6,{background:panel})); ['.gp-panel','.gp-num','.gp-ptext'].forEach(q=>page.appendChild(page.querySelector(q))); page.appendChild(image(p,x,y,w,h)); if(p.kind==='paper') page.appendChild(box(x,y,w,h,{border:'.25mm solid '+mix(ink,paper,.8)})); if(cap){ Object.assign(cap.style,{left:x+'mm',top:(y+h+3)+'mm',width:w+'mm'}); page.appendChild(cap); hold(cap,12); } page._g={bl:panel,br:panel}; }
  /* three tall photos side by side, out to the edges */
  function triptych(b,items){ if(page._full||page.querySelector('.gp-body')) next(b.title); page._full=true; page.classList.add('gp-tri'); const w=W/3, h=Math.min(...items.map(i=>w*i._p.h/i._p.w)); items.forEach((i,k)=>{ const l=k*w-(k?0:3), ww=w+(k===1?0:3); page.appendChild(image(i._p,l,-3,ww+.05,h+3,{objectFit:'cover'})); const c=T('div','',i.label,{position:'absolute',left:k?k*w+6:M,width:w-(k===2?M+16:k?12:M+6),top:h+(b.title?10.5:5),fontSize:'11pt',fontWeight:'800',lineHeight:'1.4',textAlign:'left'}); if(c){ page.appendChild(c); hold(c,6); } });
    const t=T('h2','gp-h',b.title,{position:'absolute',left:M,top:h+3.2,width:W-2*M,fontSize:'16pt'}); if(t){ page.appendChild(t); hold(t,8); } }
  /* art on white paper: the empty paper round it is left out, one height for all, the whole width */
  function artRow(c,items){ const out=0, BW=mm(c.clientWidth)+out*2, BH=mm(c.clientHeight), g=9, as=items.map(i=>(i._p.art.w*i._p.w)/(i._p.art.h*i._p.h)), sum=as.reduce((a,x)=>a+x,0), caps=items.map(CAP), h=Math.min((BW-g*(items.length-1))/sum,BH-9); if(h<45) return false; const gap=Math.min(26,(BW-h*sum)/(items.length-1||1)); let x=-out+Math.max(0,(BW-h*sum-gap*(items.length-1))/2); const y=Math.max(0,(BH-h-9)/2);
    items.forEach((i,k)=>{ const a=i._p.art, w=h*as[k], W1=w/a.w, H1=h/a.h; c.appendChild(box(x,y,w,h,{overflow:'hidden'},'',image(i._p,-a.x*W1,-a.y*H1,W1,H1))); if(caps[k]){ Object.assign(caps[k].style,{left:x+'mm',top:(y+h+2.5)+'mm',width:w+'mm'}); c.appendChild(caps[k]); hold(caps[k],20); } x+=w+gap; }); return true; }

  /* a content series: every one gets its own page and its own look */
  function serie(b,it,i){ next(it.name); page._full=true; const open=inOpen(), L=open?RX:M, aw=W-M-L, ps=(it._pics||[]), g=open?paper:[panel,ink,panel,ink][i%4], c=on(g); if(!open){ page.style.background=g; page._g={tl:g,tr:g,bl:g,br:g}; }
    const name=T('h2','gp-ar',it.name,{lineHeight:'1.2',fontFamily:rtl(it.name)?SHOW:HEAD,textAlign:'left'}), line=T('p','',it.line,{fontSize:'14pt',fontWeight:'600',lineHeight:'1.45',marginTop:'2mm'}), lk=it.look?el('div','',[el('b','','The look',{display:'block'}),T('p','',it.look)],{fontSize:'11.5pt',lineHeight:'1.55'}):null;
    if(!ps.length){ const t=box(L,open?16:40,aw,H-(open?40:64),{color:c,display:'flex',flexDirection:'column',justifyContent:'center'},'',[name,line,lk]); if(lk){ lk.style.marginTop='10mm'; lk.style.maxWidth='150mm'; } page.appendChild(t); fit(name,96,20,90,2); return; }
    const top=open?16:26, half=open?L+aw*.46:W/2, t=box(L,top,half-L-8,0,{height:'auto',color:c},'',name), side=box(half+4,top+3,W-M-half-4,0,{height:'auto',color:c},'',[line,lk]); if(line) line.style.marginTop='0'; if(lk&&line) lk.style.marginTop='3mm'; page.appendChild(t); page.appendChild(side); hold(side,64); fit(name,open?50:60,20,42,2);
    const y0=Math.max(top+mm(t.offsetHeight),top+3+mm(side.offsetHeight))+9; if(open){ mosaic(ps.slice(0,3),L,y0,aw,H-20-y0); return; } const h=H-20-y0, its=ps.slice(0,5), gap=7, w=W-2*M, sum=its.reduce((s,p)=>s+p.w/p.h,0), hh=Math.min(h,(w-gap*(its.length-1))/sum); let x=L; its.forEach(p=>{ const ww=hh*p.w/p.h; page.appendChild(image(p,x,H-20-hh,ww,hh)); frameIf(p,x,H-20-hh,ww,hh,g); x+=ww+gap; }); }
  const frameIf=(p,x,y,w,h,g)=>{ if((p.kind==='paper'||!p.dark)&&g!==ink&&p.kind!=='cut') page.appendChild(box(x,y,w,h,{border:'.25mm solid '+mix(ink,paper,.8)})); };
  /* one large picture and two small ones beside it, all edges in line */
  function mosaic(ps,l,t,w,h){ const g=5, put=(p,x,y,ww)=>{ const hh=ww*p.h/p.w; page.appendChild(image(p,x,y,ww,hh)); frameIf(p,x,y,ww,hh,paper); };
    if(ps.length<3||Math.abs(ps[1].w/ps[1].h-ps[2].w/ps[2].h)>.05){ const sum=ps.reduce((s,p)=>s+p.w/p.h,0), hh=Math.min(h,(w-g*(ps.length-1))/sum); let x=l; ps.forEach(p=>{ const ww=hh*p.w/p.h; put(p,x,t,ww); x+=ww+g; }); return; }
    const a=ps[0].w/ps[0].h, s=ps[1].w/ps[1].h; /* H = big height; small width = (H-g)/2*s; big width = H*a */ let hh=Math.min(h,(w-g+g*s/2)/(a+s/2)); const bw=hh*a, sw=(hh-g)/2*s; put(ps[0],l,t,bw); put(ps[1],l+bw+g,t,sw); put(ps[2],l+bw+g,t+(hh-g)/2+g,sw); }

  /* sizes drawn in proportion, with the parts the app covers */
  function formats(c,it){ c.textContent=''; const w=mm(c.clientWidth), h=mm(c.clientHeight), n=it.length, gap=8, cw=(w-gap*(n-1))/n, caps=it.map(i=>{ const e=el('div','gp-cap',[T('b','',i.name),el('div','',i.w+' × '+i.h),T('div','',i.note,{marginTop:'1mm'})],{width:cw}); c.appendChild(e); return hold(e,46); }), ch=Math.max(...caps.map(e=>mm(e.offsetHeight))), fh=h-ch-4; if(fh<48) return false;
    const mw=Math.max(...it.map(i=>i.w)), mh=Math.max(...it.map(i=>i.h)), k=Math.min(cw/mw,fh/mh), tint=mix(accent,paper,.45);
    it.forEach((i,q)=>{ const x=q*(cw+gap), ww=i.w*k, hh=i.h*k, y=mh*k-hh, small=Math.max(9.5,Math.min(11,ww*.24)); c.appendChild(box(x,y,ww,hh,{background:panel}));
      const zone=(yy,z,n2)=>{ if(!n2) return; c.appendChild(box(x,yy,ww,z,{background:tint})); const e=el('div','gp-abs gp-one',n2+' px',{left:x,top:yy,width:ww,textAlign:'center',lineHeight:z+'mm',fontSize:small+'pt',fontWeight:'600',color:on(tint)}); c.appendChild(e); }; zone(y,(+i.top||0)*k,i.top); zone(y+hh-(+i.bottom||0)*k,(+i.bottom||0)*k,i.bottom);
      const say=t=>c.appendChild(el('div','gp-abs gp-one',t,{left:x,top:y,width:ww,textAlign:'center',lineHeight:hh+'mm',fontSize:small+'pt'})); if(!i.circle&&!i.top&&!i.bottom){ const q=ww*.1; c.appendChild(box(x+q,y+q,ww-2*q,hh-2*q,{background:paper,border:'.35mm dashed '+mix(ink,paper,.45)})); say('Main thing here'); }
      if(i.circle){ const d=ww*.92; c.appendChild(box(x+(ww-d)/2,y+(hh-d)/2,d,d,{background:tint,borderRadius:'50%'})); say('Shows here'); } if(i.top||i.bottom){ const e=el('div','gp-abs gp-one','Words here',{left:x,top:y+(+i.top||0)*k,width:ww,textAlign:'center',lineHeight:(hh-((+i.top||0)+(+i.bottom||0))*k)+'mm',fontSize:small+'pt'}); c.appendChild(e); }
      c.appendChild(box(x,y,ww,hh,{border:'.4mm solid '+ink})); Object.assign(caps[q].style,{left:x+'mm',top:(mh*k+4)+'mm'}); c.appendChild(caps[q]); }); return true; }

  /* ================= the book ================= */
  const jobs=[];
  /* cover */
  { const p=newPage('gp-cover',TITLE), g=accent, c=on(g); p.style.background=g; const lg=LOGO?(c===ink||!LOGO.dark?LOGO:await tinted(LOGO,c)):null;
    const prod=first('pictures',b=>b.layout==='pair'&&b.items.filter(i=>i._p&&i._p.kind==='cut').slice(0,2)), chosen=sections._cover.map(c=>c._p).filter(Boolean), pics=chosen.length?chosen:prod&&prod.length?prod.map(i=>i._p):(first('pictures',b=>b.layout==='hero'&&b.items.filter(i=>i._p&&i._p.kind==='cut').slice(0,1))||[]).map(i=>i._p);
    let y=M; if(lg){ const w=Math.min(W-2*M,62*lg.w/lg.h), h=w*lg.h/lg.w; p.appendChild(image(lg,M,y,w,h)); y+=h; } else { const e=T('div','gp-h',NAME,{position:'absolute',left:M,top:y,width:W-2*M,color:c}); p.appendChild(e); fit(e,120,30,60,1); y+=mm(e.offsetHeight); }
    let left=W-2*M; if(pics.length){ const foot=H-13, hh=Math.min(foot-y-9,132), ws=pics.map(q=>hh/((q.box.b-q.box.t)*q.h)), body2=pics.map((q,i)=>(q.box.r-q.box.l)*q.w*ws[i]), gap=11; let k=Math.min(1,(W*.62)/(body2.reduce((a,b)=>a+b,0)+gap*(pics.length-1))), x=W-M-body2.reduce((a,b)=>a+b*k,0)-gap*(pics.length-1); left=x-M-12; pics.forEach((q,i)=>{ const s=ws[i]*k; p.appendChild(image(q,x-q.box.l*q.w*s,foot-q.box.b*q.h*s,q.w*s,q.h*s)); x+=body2[i]*k+gap; }); }
    const t=box(M,0,left,0,{height:'auto',top:'auto',bottom:'13mm',color:c},'',[T('h1','gp-h',TITLE,{lineHeight:'1.02'}),T('p','',guide.subtitle,{fontSize:'14pt',lineHeight:'1.5',fontWeight:'600',marginTop:'5mm'}),el('p','',[HANDLE?HANDLE+'\u2003':'',DATE],{fontSize:'10.5pt',marginTop:'9mm'})]); p.appendChild(t); fit(t.querySelector('h1'),54,20,70); const s=t.querySelector('p'); fit(s,14,9.5,H-y-100); }
  /* contents (filled when the page numbers are known) */
  const toc=[newPage('gp-toc','Contents')]; const perToc=14; for(let i=perToc;i<sections.length;i+=perToc) toc.push(newPage('gp-toc'));
  /* sections */
  for(const s of sections){ if(!s.blocks.length&&!s.lead) continue; sec=s; secNo++; opened=false; page=null; body=null; s._no=secNo; s._page=list.length; const bl=s.blocks.filter(b=>B[b.type]); if(!bl.length) next();
    for(let i=0;i<bl.length;i++){ halt(); const b=bl[i], mates=[]; const nx=bl[i+1];
      if(b.type==='clearspace'&&nx&&nx.type==='minsize'){ const left=B.clearspace(b,nx); if(left) B.minsize(left); i++; continue; }
      if(b.type==='colours'){ const opening=!opened; if(opening){ B.colours(b); continue; } if(nx&&nx.type==='colours'&&(b.items||[]).length<=4&&(nx.items||[]).length<=3){ B.colours(b,[nx]); i++; continue; } if(nx&&nx.type==='rules'&&(b.items||[]).length){ B.colours(b,[nx]); i++; continue; } B.colours(b); continue; }
      if((b.type==='pictures'||b.type==='scale')&&nx&&nx.type==='rules'&&!nx.title&&(nx.items||[]).length<=8&&opened){ B[b.type](b,[nx]); i++; continue; }
      B[b.type](b,mates); }
    finish(); if(!opened){ s._no=0; secNo--; }                                       // nothing in it could be shown: no page, no number
    if(o.onProgress) o.onProgress(.8+.15*secNo/sections.length); }
  for(const j of jobs){ halt(); await j(); }
  /* contents */
  { const S=sections.filter(s=>s._no); toc.forEach((p,k)=>{ const its=S.slice(k*perToc,k*perToc+perToc); const t=T('h1','gp-h','Contents',{position:'absolute',left:M,top:16,fontSize:'44pt'}); p.appendChild(t);
      const wave=first('pictures',b=>(b.layout==='grid')&&b.items.find(i=>i._p&&i._p.kind==='cut'&&!i._p.cut&&!i._p.ledge&&i._p.h>i._p.w)); if(wave&&!k){ const q=wave._p, h=Math.min(118,(SIDE-M-6)*q.h/q.w), w=h*q.w/q.h; p.appendChild(image(q,M,H-22-h*q.box.b,w,h)); }
      const y0=20, rh=Math.min(17,(H-22-y0)/its.length); its.forEach((s,i)=>{ const a=el('a','',[el('span','',String(s._no).padStart(2,'0'),{position:'absolute',left:0,top:0,fontSize:'12pt',fontWeight:'600',lineHeight:rh+'mm'}),T('span','gp-h gp-one',s.title,{position:'absolute',left:17,top:0,right:20,fontSize:'19pt',lineHeight:rh+'mm',textAlign:'left',overflow:'hidden'}),el('span','',String(s._page+1),{position:'absolute',right:0,top:0,fontSize:'14pt',fontWeight:'800',lineHeight:rh+'mm'})],{position:'absolute',left:RX,right:M,top:y0+i*rh,height:rh,borderTop:'.25mm solid var(--rule)'}); a.dataset.goto=s._page; p.appendChild(a); const tt=a.children[1]; for(let z=19;z>9.5&&tt.scrollWidth>tt.clientWidth+1;z*=.95) tt.style.fontSize=z+'pt'; });
      p.appendChild(el('div','gp-run',HANDLE||NAME,{left:M,bottom:8})); p.appendChild(el('div','gp-run gp-no',String(list.indexOf(p)+1),{right:M,bottom:8})); }); }
  /* back cover */
  { const p=newPage('gp-back',''), g=accent, c=on(g); p.style.background=g; const peek=first('pictures',b=>b.items.find(i=>i._p&&i._p.ledge)); const lg=LOGO?(c===ink||!LOGO.dark?LOGO:await tinted(LOGO,c)):null; const up=peek?-22:0; let y=H/2+up; if(lg){ const w=Math.min(118,40*lg.w/lg.h), h=w*lg.h/lg.w; p.appendChild(image(lg,(W-w)/2,y-h-2,w,h)); y+=6; }
    p.appendChild(box(30,y,W-60,0,{height:'auto',textAlign:'center',color:c},'',[lg?null:T('div','gp-h',NAME,{fontSize:'44pt'}),HANDLE?el('p','',HANDLE,{fontSize:'14pt',fontWeight:'600'}):null,el('p','',TITLE+', '+DATE,{fontSize:'10.5pt',marginTop:'2mm'})]));
    if(peek){ const q=peek._p, w=92, h=w*q.h/q.w, yy=H-13-h*q.ledge.y; p.appendChild(el('div','gp-line',null,{left:-3,width:W+6,top:yy+h*q.ledge.y,height:Math.max(.35,h*q.ledge.t),background:q.ledge.color})); p.appendChild(image(q,(W-w)/2,yy,w,h)); } }
  if(o.onProgress) o.onProgress(1);
  if(!o.lite) await Promise.all([...host.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
  return list;
}
window.StudioGuidePrint={pages,fonts};
})();
