/* Brand guide → PDF. Loaded only when someone taps Export PDF. window.StudioGuidePdf.export({brand,cloud,guide?,onProgress,signal}) → {blob,name,pages}.
   How it works: guide-print.js lays the guide out as A4 landscape pages in a hidden frame; this file walks those pages and writes them as a PDF itself:
   real text (shaped by HarfBuzz, embedded font subsets, searchable and copyable, Arabic joined and right to left), vector shapes and pictures at print size.
   No print dialog, so an iPhone, an Android phone and a computer all make the same file.
   What the walker understands (guide-print.css stays inside this): solid backgrounds, borders, border-radius, opacity, overflow:hidden, <img>, simple inline <svg>, text.
   It does not read ::before/::after, gradients, shadows, transforms or z-index. */
(function(){
'use strict';
const HERE=(document.currentScript&&document.currentScript.src)||new URL('assets/guide-pdf.js',document.baseURI).href;
const at=p=>new URL(p,HERE).href;
const MM=96/25.4, PT=.75, BLEED=3;             // px per mm · points per px · bleed in mm (printers trim it, screens never show it)
const PHOTO_DPI=300, FLAT_DPI=600, JPEG_Q=.9;
const tick=()=>new Promise(r=>setTimeout(r,0));
const stop=s=>{ if(s&&s.aborted) throw new DOMException('Stopped','AbortError'); };
const n=v=>{ const r=Math.round(v*1000)/1000; return Object.is(r,-0)?'0':String(r); };
/* a part that does not load stops the export with words a person can use; nothing half-loaded is ever kept, so Try again starts clean */
const lost=()=>Object.assign(new Error('Part of the PDF did not load. Check your internet and try again.'),{plain:true,code:'net'});
const loadScript=src=>new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(); s.onerror=()=>{ s.remove(); rej(lost()); }; document.head.appendChild(s); });
const once={}; const lib=(name,test)=>test()?Promise.resolve():(once[name]=once[name]||loadScript(at(name)).then(()=>{ if(!test()) throw lost(); }).catch(e=>{ delete once[name]; throw e; }));

/* ---------- PDF file writer: objects go straight into Blob parts, so a phone never holds the whole file twice ---------- */
const latin=s=>{ const a=new Uint8Array(s.length); for(let i=0;i<s.length;i++) a[i]=s.charCodeAt(i)&255; return a; };
const u16=s=>{ let h='<FEFF'; for(let i=0;i<s.length;i++) h+=s.charCodeAt(i).toString(16).padStart(4,'0'); return h.toUpperCase()+'>'; };
const hex4=v=>v.toString(16).toUpperCase().padStart(4,'0');
async function deflate(bytes){
  if(typeof CompressionStream==='undefined') return null;                       // very old phones: the file is bigger, never broken
  const out=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
  return new Uint8Array(out);
}
function writer(){
  const parts=[], off=[0]; let size=0;
  const put=x=>{ const p=typeof x==='string'?latin(x):x; parts.push(p); size+=p.size!==undefined?p.size:p.length; };
  put('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n');
  return {
    id(){ off.push(-1); return off.length-1; },
    obj(id,body){ off[id]=size; put(id+' 0 obj\n'+body+'\nendobj\n'); return id; },
    raw(id,dict,data){ off[id]=size; put(id+' 0 obj\n<<'+dict+'/Length '+(data.size!==undefined?data.size:data.length)+'>>\nstream\n'); put(data); put('\nendstream\nendobj\n'); return id; },
    async flate(id,dict,data){ const b=typeof data==='string'?latin(data):data, z=await deflate(b); return z?this.raw(id,dict+'/Filter/FlateDecode',z):this.raw(id,dict,b); },
    end(root,info){ const at0=size; let x='xref\n0 '+off.length+'\n0000000000 65535 f \n';
      for(let i=1;i<off.length;i++) x+=off[i]<0?'0000000000 00001 f \n':String(off[i]).padStart(10,'0')+' 00000 n \n';
      const rnd=[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join('');
      put(x+'trailer\n<</Size '+off.length+'/Root '+root+' 0 R/Info '+info+' 0 R/ID[<'+rnd+'><'+rnd+'>]>>\nstartxref\n'+at0+'\n%%EOF\n');
      return new Blob(parts,{type:'application/pdf'}); }
  };
}

/* ---------- HarfBuzz (the shaping engine of Chrome and Firefox), talked to directly ---------- */
let HB=null;
async function harfbuzz(){
  if(HB) return HB;
  let buf=null, X=null, made=null; try{ const r=await fetch(at('vendor/harfbuzz/harfbuzz.wasm')); if(r.ok) buf=await r.arrayBuffer(); }catch(_){} if(!buf) throw lost();
  try{ made=await WebAssembly.instantiate(buf,{env:{_abort_js(){ throw new Error('shaping stopped'); },_emscripten_runtime_keepalive_clear(){},_setitimer_js(){ return 0; },
    emscripten_resize_heap(want){ try{ X.memory.grow(Math.ceil((want-X.memory.buffer.byteLength)/65536)); return 1; }catch(_){ return 0; } }},wasi_snapshot_preview1:{proc_exit(){}}}); }catch(_){ throw lost(); } const instance=made.instance;
  X=instance.exports; if(X._initialize) X._initialize();
  const u8=()=>new Uint8Array(X.memory.buffer), u32=()=>new Uint32Array(X.memory.buffer), i32=()=>new Int32Array(X.memory.buffer);
  const tmp=X.malloc(64), B=X.hb_buffer_create();
  const tag=s=>((s.charCodeAt(0)<<24)|(s.charCodeAt(1)<<16)|(s.charCodeAt(2)<<8)|s.charCodeAt(3))>>>0;
  const feat=X.malloc(48); { const w=u32(), p=feat>>2; ['liga','clig','dlig'].forEach((t,i)=>{ w[p+i*4]=tag(t); w[p+i*4+1]=0; w[p+i*4+2]=0; w[p+i*4+3]=0xffffffff; }); }
  HB={
    font(bytes){ const p=X.malloc(bytes.length); u8().set(bytes,p); const blob=X.hb_blob_create(p,bytes.length,2,0,0), face=X.hb_face_create(blob,0), f=X.hb_font_create(face); return {ptr:f,upem:X.hb_face_get_upem(face)}; },
    glyph(f,cp){ return X.hb_font_get_nominal_glyph(f.ptr,cp,tmp)?u32()[tmp>>2]:0; },
    /* → [{g,c,ax,dx,dy}] in the order they are drawn, left to right */
    shape(f,text,rtl,spaced){
      X.hb_buffer_reset(B); const p=X.malloc(text.length*2+2), h=new Uint16Array(X.memory.buffer); for(let i=0;i<text.length;i++) h[(p>>1)+i]=text.charCodeAt(i);
      X.hb_buffer_add_utf16(B,p,text.length,0,text.length); X.free(p);
      X.hb_buffer_set_direction(B,rtl?5:4); X.hb_buffer_guess_segment_properties(B);
      X.hb_shape(f.ptr,B,spaced?feat:0,spaced?3:0);                              // spaced letters never join into ligatures (browsers do the same)
      const len=X.hb_buffer_get_length(B), a=X.hb_buffer_get_glyph_infos(B,0)>>2, b=X.hb_buffer_get_glyph_positions(B,0)>>2, U=u32(), I=i32(), out=[];
      for(let i=0;i<len;i++) out.push({g:U[a+i*5],c:U[a+i*5+2],ax:I[b+i*5],dx:I[b+i*5+2],dy:I[b+i*5+3]});
      return out; }
  };
  return HB;
}

/* ---------- one embedded font: keeps the glyphs that were used, writes a small TrueType subset ---------- */
function pdfFont(name,weight,bytes){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), T={};
  for(let i=0,c=dv.getUint16(4);i<c;i++){ const p=12+i*16; T[String.fromCharCode(...bytes.subarray(p,p+4))]={o:dv.getUint32(p+8),l:dv.getUint32(p+12)}; }
  if(!T.glyf) throw new Error(name+': the PDF font must be a .ttf');
  const upem=dv.getUint16(T.head.o+18), long=dv.getInt16(T.head.o+50), num=dv.getUint16(T.maxp.o+4), nhm=dv.getUint16(T.hhea.o+34);
  const loca=g=>long?dv.getUint32(T.loca.o+g*4):dv.getUint16(T.loca.o+g*2)*2;
  const adv=g=>dv.getUint16(T.hmtx.o+Math.min(g,nhm-1)*4);
  const hb=HB.font(bytes), cov=new Map(), cids=new Map(), list=[{g:0,u:''}];
  let ps=''; { const o=T.name.o, c=dv.getUint16(o+2), so=o+dv.getUint16(o+4); for(let i=0;i<c&&!ps;i++){ const p=o+6+i*12; if(dv.getUint16(p+6)===6){ const l=dv.getUint16(p+8), s=so+dv.getUint16(p+10); for(let k=0;k<l;k++){ const ch=bytes[s+k]; if(ch>32&&ch<127) ps+=String.fromCharCode(ch); } } } }
  ps=(ps||name+'-'+weight).replace(/[^A-Za-z0-9-]/g,'');
  return {
    name,weight,upem,adv,hb,used:false,
    has(cp){ let v=cov.get(cp); if(v===undefined){ v=HB.glyph(hb,cp)>0; cov.set(cp,v); } return v; },
    /* one code per (glyph, letters it stands for, width): copy and search give back exactly what was typed */
    cid(g,u,w){ const k=g+'|'+u+'|'+(w===undefined?'':w); let c=cids.get(k); if(c===undefined){ c=list.length; list.push({g,u,w}); cids.set(k,c); } this.used=true; return c; },
    async write(W,id){
      /* the glyphs, plus the parts a glyph is built from */
      const keep=new Set([0]), todo=list.map(x=>x.g);
      while(todo.length){ const g=todo.pop(); if(keep.has(g)&&g!==0) continue; keep.add(g); const a=loca(g), b=loca(g+1); if(b<=a) continue; let p=T.glyf.o+a; if(dv.getInt16(p)>=0) continue; p+=10;
        for(;;){ const fl=dv.getUint16(p), sub=dv.getUint16(p+2); if(!keep.has(sub)) todo.push(sub); p+=4+(fl&1?4:2)+(fl&8?2:fl&64?4:fl&128?8:0); if(!(fl&32)) break; } }
      const L=new DataView(new ArrayBuffer((num+1)*4)), chunks=[]; let pos=0;
      for(let g=0;g<num;g++){ L.setUint32(g*4,pos); if(!keep.has(g)) continue; const a=loca(g), b=loca(g+1); if(b<=a) continue; chunks.push(bytes.subarray(T.glyf.o+a,T.glyf.o+b)); pos+=(b-a+3)&~3; }
      L.setUint32(num*4,pos); const glyf=new Uint8Array(pos); { let p=0; chunks.forEach(c=>{ glyf.set(c,p); p+=(c.length+3)&~3; }); }
      const copy=t=>bytes.slice(T[t].o,T[t].o+T[t].l), head=copy('head'); new DataView(head.buffer).setInt16(50,1); new DataView(head.buffer).setUint32(8,0);
      const tabs={glyf,head,hhea:copy('hhea'),hmtx:copy('hmtx'),loca:new Uint8Array(L.buffer),maxp:copy('maxp')}; ['cvt ','fpgm','prep'].forEach(t=>{ if(T[t]) tabs[t]=copy(t); });
      const names=Object.keys(tabs).sort(), hs=12+names.length*16; let end=hs; names.forEach(t=>{ end+=(tabs[t].length+3)&~3; });
      const F=new Uint8Array(end), D=new DataView(F.buffer), sum=(o,l)=>{ let s=0; for(let i=0;i<l;i+=4) s=(s+D.getUint32(o+i))>>>0; return s; };
      const e=Math.floor(Math.log2(names.length)); D.setUint32(0,0x10000); D.setUint16(4,names.length); D.setUint16(6,16<<e); D.setUint16(8,e); D.setUint16(10,names.length*16-(16<<e));
      let q=hs; names.forEach((t,i)=>{ F.set(tabs[t],q); const l=(tabs[t].length+3)&~3, p=12+i*16; F.set(latin(t),p); D.setUint32(p+4,sum(q,l)); D.setUint32(p+8,q); D.setUint32(p+12,tabs[t].length); q+=l; });
      D.setUint32(12+names.indexOf('head')*16,D.getUint32(12+names.indexOf('head')*16)); { const hp=D.getUint32(12+names.indexOf('head')*16+8); D.setUint32(hp+8,(0xB1B0AFBA-sum(0,end))>>>0); }
      const tagName=[...Array(6)].map((_,i)=>String.fromCharCode(65+(ps.charCodeAt(i%ps.length)*7+list.length*(i+3)+i*11)%26)).join('')+'+'+ps, k=1000/upem;
      const ff=W.id(), fd=W.id(), cf=W.id(), tu=W.id(), cg=W.id(), bb=[36,38,40,42].map(o=>Math.round(dv.getInt16(T.head.o+o)*k));
      await W.flate(ff,'/Length1 '+end,F);
      W.obj(fd,'<</Type/FontDescriptor/FontName/'+tagName+'/Flags 4/FontBBox['+bb.join(' ')+']/ItalicAngle 0/Ascent '+Math.round(dv.getInt16(T.hhea.o+4)*k)+'/Descent '+Math.round(dv.getInt16(T.hhea.o+6)*k)+'/CapHeight 700/StemV '+Math.round(weight/5)+'/FontWeight '+weight+'/FontFile2 '+ff+' 0 R>>');
      const map=new Uint8Array(list.length*2); list.forEach((x,i)=>{ map[i*2]=x.g>>8; map[i*2+1]=x.g&255; }); await W.flate(cg,'',map);
      W.obj(cf,'<</Type/Font/Subtype/CIDFontType2/BaseFont/'+tagName+'/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor '+fd+' 0 R/DW 0/W[0['+list.map(x=>n((x.w===undefined?adv(x.g):x.w)*k)).join(' ')+']]/CIDToGIDMap '+cg+' 0 R>>');
      const rows=list.map((x,i)=>x.u?'<'+hex4(i)+'> '+u16(x.u).replace('FEFF',''):'').filter(Boolean); let cm='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
      for(let i=0;i<rows.length;i+=100){ const r=rows.slice(i,i+100); cm+=r.length+' beginbfchar\n'+r.join('\n')+'\nendbfchar\n'; }
      await W.flate(tu,'',cm+'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend');
      W.obj(id,'<</Type/Font/Subtype/Type0/BaseFont/'+tagName+'/Encoding/Identity-H/DescendantFonts['+cf+' 0 R]/ToUnicode '+tu+' 0 R>>');
    }
  };
}

/* ---------- colours ---------- */
const colCache={};
function rgba(c){ if(colCache[c]) return colCache[c]; let m=/^rgba?\(([^)]+)\)/.exec(c), v=null;
  if(m){ const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); v={r:p[0]/255,g:p[1]/255,b:p[2]/255,a:p.length>3?p[3]:1}; }
  else if((m=/^color\(srgb ([^)]+)\)/.exec(c))){ const p=m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat); v={r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; }
  else v={r:0,g:0,b:0,a:c==='transparent'||c==='none'||!c?0:1};
  return colCache[c]=v; }
const rgbOp=(c,op)=>n(c.r)+' '+n(c.g)+' '+n(c.b)+' '+op;

/* ---------- pictures ---------- */
function newCanvas(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; }
const drop=c=>{ if(c){ c.width=0; c.height=0; } };                               // iPhones only give the memory back when the size is 0
const loadImg=src=>new Promise((res,rej)=>{ const i=new Image(); if(/^https?:/.test(src)&&new URL(src).origin!==location.origin) i.crossOrigin='anonymous'; i.onload=()=>res(i); i.onerror=()=>rej(new Error('picture')); i.src=src; });
const toBlob=(c,t,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('picture')),t,q));
/* draws the wanted part of a picture at w×h, halving on the way down so small copies stay crisp */
function sample(img,crop,w,h){
  let src=img, sx=crop.x, sy=crop.y, sw=crop.w, sh=crop.h, made=null;
  while(sw>w*2.2&&sh>h*2.2){ const c=newCanvas(sw/2,sh/2), x=c.getContext('2d'); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height); drop(made); made=src=c; sx=sy=0; sw=c.width; sh=c.height; }
  const c=newCanvas(w,h), x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height); drop(made); return c;
}
async function embedPicture(W,job){
  const img=await loadImg(job.src), nw=img.naturalWidth, nh=img.naturalHeight, crop={x:job.crop.x*nw,y:job.crop.y*nh,w:job.crop.w*nw,h:job.crop.h*nh};
  let w=Math.min(crop.w,job.wpx), h=w*crop.h/crop.w*(job.ratio||1); w=Math.max(1,Math.round(w)); h=Math.max(1,Math.round(h));
  const c=sample(img,crop,w,h), x=c.getContext('2d',{willReadFrequently:true}); let d=x.getImageData(0,0,w,h), p=d.data;
  /* what kind of picture is it: a photo (no holes), a one-colour mark (logo), or a cut-out */
  let holes=false, flat=true, r0=-1, g0=0, b0=0;
  for(let i=0;i<p.length;i+=4){ const a=p[i+3]; if(a<252) holes=true; if(a>200){ if(r0<0){ r0=p[i]; g0=p[i+1]; b0=p[i+2]; } else if(flat&&(Math.abs(p[i]-r0)>10||Math.abs(p[i+1]-g0)>10||Math.abs(p[i+2]-b0)>10)) flat=false; } if(holes&&!flat) break; }
  const id=W.id(), dict='/Type/XObject/Subtype/Image/ColorSpace/DeviceRGB/BitsPerComponent 8';
  if(!holes&&job.paper){ for(let i=0;i<p.length;i+=4){ const m=Math.min(p[i],p[i+1],p[i+2]); if(m>238){ const t=Math.min(1,(m-238)/12); for(let k=0;k<3;k++) p[i+k]+=(255-p[i+k])*t; } } x.putImageData(d,0,0); }   // art on almost-white paper: its paper becomes the page's white, so no faint box shows
  if(!holes){ const b=await toBlob(c,'image/jpeg',JPEG_Q); W.raw(id,dict+'/Filter/DCTDecode/Width '+w+'/Height '+h,b); drop(c); return {id,w,h}; }
  if(r0<0) flat=false;
  const sm=W.id();
  if(flat&&job.wflat>w*1.25&&crop.w<=w*1.05){                                    // a one-colour logo: enlarged with a hard edge, so it prints as sharp as type
    const k=Math.min(4,job.wflat/w,Math.sqrt(14e6/(w*h))), W2=Math.round(w*k), H2=Math.round(h*k), c2=newCanvas(W2,H2), x2=c2.getContext('2d',{willReadFrequently:true}); x2.imageSmoothingEnabled=true; x2.imageSmoothingQuality='high'; x2.drawImage(c,0,0,W2,H2);
    d=x2.getImageData(0,0,W2,H2); p=d.data; for(let i=3;i<p.length;i+=4){ const a=p[i]/255; p[i]=Math.max(0,Math.min(255,((a-.5)*k+.5)*255)); } drop(c2); w=W2; h=H2;
  }
  const A=new Uint8Array(w*h); for(let i=0,j=3;i<A.length;i++,j+=4) A[i]=p[j];
  await W.flate(sm,'/Type/XObject/Subtype/Image/ColorSpace/DeviceGray/BitsPerComponent 8/Width '+w+'/Height '+h,A);
  if(flat){ const F=new Uint8Array(w*h*3); for(let i=0;i<F.length;i+=3){ F[i]=r0; F[i+1]=g0; F[i+2]=b0; } await W.flate(id,dict+'/SMask '+sm+' 0 R/Width '+w+'/Height '+h,F); drop(c); return {id,w,h}; }
  /* a cut-out: the colours run on under the see-through part, so no light or dark edge shows around it */
  const solid=c=>{ const x=c.getContext('2d',{willReadFrequently:true}), d=x.getImageData(0,0,c.width,c.height); for(let i=3;i<d.data.length;i+=4) if(d.data[i]) d.data[i]=255; x.putImageData(d,0,0); return c; };
  const small=(src,k)=>{ const s=newCanvas(w/k,h/k), x=s.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,s.width,s.height); return solid(s); }, s1=small(c,8), s2=small(s1,40);
  const u=newCanvas(w,h), y=u.getContext('2d',{willReadFrequently:true}); y.drawImage(s2,0,0,w,h); y.drawImage(s1,0,0,w,h);
  const under=y.getImageData(0,0,w,h), q=under.data; for(let i=0;i<p.length;i+=4){ if(p[i+3]){ q[i]=p[i]; q[i+1]=p[i+1]; q[i+2]=p[i+2]; } q[i+3]=255; } y.putImageData(under,0,0);
  const b=await toBlob(u,'image/jpeg',.92); W.raw(id,dict+'/SMask '+sm+' 0 R/Filter/DCTDecode/Width '+w+'/Height '+h,b); drop(c); drop(u); drop(s1); drop(s2);
  return {id,w,h};
}

/* where a picture really sits: object-fit and object-position turned into a box and the part of the file that shows */
function placed(img,cs,box){
  const nw=+img.dataset.nw||img.naturalWidth, nh=+img.dataset.nh||img.naturalHeight; if(!nw||!nh||box.w<=0||box.h<=0) return null;
  const fit=cs.objectFit, op=(cs.objectPosition||'50% 50%').split(' ').map(v=>parseFloat(v)/100); let crop={x:0,y:0,w:1,h:1}, b={...box}; const A=nw/nh, C=box.w/box.h;
  if(fit==='cover'){ if(A>C){ crop.w=C/A; crop.x=(1-crop.w)*op[0]; } else { crop.h=A/C; crop.y=(1-crop.h)*op[1]; } }
  else if(fit==='contain'||fit==='scale-down'){ if(A>C){ b.h=box.w/A; b.y+=(box.h-b.h)*op[1]; } else { b.w=box.h*A; b.x+=(box.w-b.w)*op[0]; } }
  return {b,crop,nw,nh,ratio:(b.h/b.w)/((crop.h*nh)/(crop.w*nw))};
}
const picKey=(src,c)=>src+'|'+[c.x,c.y,c.w,c.h].map(v=>v.toFixed(4)).join();

/* ---------- the walker ---------- */
async function build({pages,fonts,meta,onProgress,signal,doc}){
  await Promise.all([lib('vendor/bidi/bidi.min.js',()=>!!window.bidi_js),harfbuzz()]);
  const bidi=window.bidi_js(), win=doc.defaultView, W=writer(), stats={words:0,drift:0,raster:0,missing:pages.missing||[],lost:[]};
  const PW=297*MM, PH=210*MM, MW=(297+BLEED*2)*MM*PT, MH=(210+BLEED*2)*MM*PT;
  /* fonts of the kit, by the name guide-print.js gives them */
  const FACES={}; for(const [fam,ws] of Object.entries(fonts.faces)) FACES[fam]=Object.entries(ws).map(([w,b])=>({w:+w,b})).sort((a,b)=>a.w-b.w);
  const made=new Map(); const face=(fam,w)=>{ const L=FACES[fam]; if(!L) return null; let best=L[0]; // the same choice a browser makes between the weights at hand
    const ok=L.find(x=>x.w===w); if(ok) best=ok; else if(w>=400&&w<=500) best=L.find(x=>x.w>w&&x.w<=500)||[...L].reverse().find(x=>x.w<w)||L[0]; else if(w<400) best=[...L].reverse().find(x=>x.w<w)||L[0]; else best=L.find(x=>x.w>w)||L[L.length-1];
    const k=fam+best.w; if(!made.has(k)){ const f=pdfFont(fam,best.w,new Uint8Array(best.b)); f.key='F'+(made.size+1); f.id=W.id(); made.set(k,f); } return made.get(k); };
  const total=pages.length, say=(f,step,page)=>{ if(onProgress) try{ onProgress(f,{step,page,pages:total}); }catch(_){ } };

  /* 1. every picture once, at the largest size it is printed. It loaded for the layout a moment ago, so a hole in the page is never the answer: twice, then stop */
  const jobs=new Map();
  for(const pg of pages){ for(const img of pg.querySelectorAll('img')){ const cs=win.getComputedStyle(img), r=img.getBoundingClientRect(); if(cs.display==='none'||cs.visibility==='hidden'||!r.width) continue;
      const src=img.dataset.src||img.src, P=src&&placed(img,cs,{x:r.left,y:r.top,w:r.width,h:r.height}); if(!P) continue;
      const k=picKey(src,P.crop), wpx=P.b.w/96*PHOTO_DPI, j=jobs.get(k); if(!j) jobs.set(k,{src,paper:!!img.dataset.paper,crop:P.crop,ratio:P.ratio,wpx,wflat:P.b.w/96*FLAT_DPI}); else { j.wpx=Math.max(j.wpx,wpx); j.wflat=Math.max(j.wflat,P.b.w/96*FLAT_DPI); } } }
  { let i=0; const t=jobs.size; for(const j of jobs.values()){ stop(signal); say(.15+.6*i/Math.max(1,t),'pictures',0); for(let go=0;!j.pdf;go++) try{ j.pdf=await embedPicture(W,j); }catch(e){ if(go) throw lost(); await new Promise(r=>setTimeout(r,300)); } i++; await tick(); } }

  /* text helpers */
  const base=new Map(), probe=doc.createElement('div'); probe.style.cssText='position:absolute;left:0;top:0;white-space:nowrap;line-height:1;visibility:hidden'; doc.body.appendChild(probe);
  const ascent=cs=>{ const k=cs.fontFamily+'|'+cs.fontWeight+'|'+cs.fontSize; let v=base.get(k); if(v===undefined){ probe.style.fontFamily=cs.fontFamily; probe.style.fontWeight=cs.fontWeight; probe.style.fontSize=cs.fontSize; probe.style.textRendering=cs.textRendering;
      probe.innerHTML='<span>x</span><i style="display:inline-block;width:0;height:0"></i>'; const g=doc.createRange(); g.selectNodeContents(probe.firstChild); v=probe.lastChild.getBoundingClientRect().bottom-g.getBoundingClientRect().top; base.set(k,v); } return v; };
  const isolate=(el,cs)=>cs.display.slice(0,6)!=='inline'||cs.display!=='inline'||/isolate|plaintext/.test(cs.unicodeBidi)||el.hasAttribute('dir')||el.tagName==='BDI';
  const paras=new WeakMap();
  const paraOf=node=>{ let el=node.parentElement; while(!isolate(el,win.getComputedStyle(el))) el=el.parentElement; let P=paras.get(el); if(P) return P;
    let t=''; const where=new Map(); (function go(e){ for(const c of e.childNodes){ if(c.nodeType===3){ where.set(c,t.length); t+=c.data; } else if(c.nodeType===1){ if(c.tagName==='BR') t+='\u2028'; else if(isolate(c,win.getComputedStyle(c))) t+='\ufffc'; else go(c); } } })(el);
    P={text:t,where,levels:bidi.getEmbeddingLevels(t,win.getComputedStyle(el).direction).levels}; paras.set(el,P); return P; };
  const MARK=/[\p{M}\u200c\u200d\ufe0f]/u, extra=[]; let extraNo=0;

  async function words(node,cs,S){
    const s=node.data; if(!s.trim()) return; const P=paraOf(node), o=P.where.get(node), size=parseFloat(cs.fontSize), wt=+cs.fontWeight||400, col=rgba(cs.color); if(!size||!col.a) return;
    const fams=cs.fontFamily.split(',').map(f=>f.trim().replace(/^["']|["']$/g,'')), own=!FACES[fams[0]]&&!/^(serif|sans-serif|system-ui)$/.test(fams[0]);   // a font we can't embed: its letters are drawn as a picture
    const stack=fams.map(f=>face(f,wt)).filter(Boolean), pick=cp=>stack.find(f=>f.has(cp))||null, asc=ascent(cs), ls=parseFloat(cs.letterSpacing)||0;
    const segs=[]; let cur=null;
    for(let i=0;i<s.length;){ const cp=s.codePointAt(i), ch=String.fromCodePoint(cp), lv=P.levels[o+i];
      if(/\s/.test(ch)){ segs.push({i,j:i+1,lv,f:pick(32),sp:true}); cur=null; i+=ch.length; continue; }
      const f=own?null:(cur&&MARK.test(ch)?cur.f:pick(cp));
      if(cur&&cur.lv===lv&&cur.f===f) cur.j=i+ch.length; else { cur={i,j:i+ch.length,lv,f}; segs.push(cur); } i+=ch.length; }
    const rg=doc.createRange(), rects=(a,b)=>{ rg.setStart(node,a); rg.setEnd(node,b); return [...rg.getClientRects()].filter(r=>r.width>.01); };
    const line=[], put=(a,b,sg,r)=>line.push({a,b,sg,r});
    const draw=async({a,b,sg,r})=>{ const t=s.slice(a,b), x=r.left-S.x, y=r.top-S.y+asc; if(sg.f) glyphs(sg.f,t,sg.lv&1,x,y,r.width,size,ls,col,S,sg.sp); else if(!sg.sp) await letters(t,cs,sg.lv&1,x,y,r.width,size,S); };
    for(const sg of segs){ const R=rects(sg.i,sg.j); if(!R.length) continue; if(R.length===1){ put(sg.i,sg.j,sg,R[0]); continue; }
      let a=sg.i, last=null; for(let i=sg.i;i<sg.j;i++){ const r=rects(i,i+1)[0]; if(!r) continue; if(last!==null&&Math.abs(r.top-last)>2){ const q=rects(a,i)[0]; if(q) put(a,i,sg,q); a=i; } last=r.top; }   // one long word broken over two lines
      const q=rects(a,sg.j); if(q.length) put(a,sg.j,sg,q[q.length-1]); }
    /* line by line, left to right: the order every PDF reader expects, also for Arabic */
    const runs=[]; for(const l of line){ const q=runs[runs.length-1];                              // words of one line stay one run, spaces included
      if(q&&q.b===l.a&&q.sg.f&&q.sg.f===l.sg.f&&q.sg.lv===l.sg.lv&&Math.abs(q.r.top-l.r.top)<2){ const x0=Math.min(q.r.left,l.r.left), x1=Math.max(q.r.right,l.r.right); q.b=l.b; q.r={left:x0,right:x1,width:x1-x0,top:q.r.top}; if(!l.sg.sp) q.sg={...q.sg,sp:false}; }
      else runs.push({...l}); }
    runs.sort((p,q)=>Math.abs(p.r.top-q.r.top)>2?p.r.top-q.r.top:p.r.left-q.r.left); for(const l of runs) await draw(l);
  }
  function glyphs(f,t,rtl,x,y,width,size,ls,col,S,sp,ghost){
    const G=HB.shape(f.hb,sp?' ':t,rtl,ls!==0), k=size/f.upem; if(!G.length) return;
    t=sp?t:t.replace(/\s/g,' '); const starts=[...new Set(G.map(g=>g.c))].sort((a,b)=>a-b), textOf=c=>{ const i=starts.indexOf(c); return t.slice(c,i+1<starts.length?starts[i+1]:t.length); };
    let own=0; G.forEach(g=>{ own+=g.ax*k; }); own+=ls*starts.length; let sx=own>0?width/own:1; if(!sp&&!ghost){ stats.words++; const dr=Math.abs(sx-1)*own; if(dr>stats.drift){ stats.drift=dr; stats.driftAt=t+' '+f.name+f.weight+' '+size; } } if(Math.abs(sx-1)<.0004) sx=1;
    /* which glyph carries which letters. An Arabic ligature (لا) carries its last letter and leaves the others to empty glyphs beside it:
       readers that turn Arabic round letter by letter then get every word right */
    const lead={}, wide={}, many={}; G.forEach((g,i)=>{ (many[g.c]=many[g.c]||[]).push(i); wide[g.c]=(wide[g.c]||0)+g.ax; if(lead[g.c]===undefined||g.ax>G[lead[g.c]].ax) lead[g.c]=i; });
    let pen=0, real=0, tj='', run='', rise=0; const flush=()=>{ if(run){ tj+='<'+run+'>'; run=''; } }; let ops='';
    const close=()=>{ flush(); if(tj){ ops+='['+tj+']TJ '; tj=''; } };
    const go=want=>{ const gap=want-real; if(Math.abs(gap)>.5){ flush(); tj+=n(-gap*1000/f.upem); real=want; } }, blank=f.hb.blank===undefined?(f.hb.blank=HB.glyph(f.hb,32)):f.hb.blank;
    G.forEach((g,i)=>{ const all=rtl&&!sp&&many[g.c].length>1?[...textOf(g.c)].reverse():null, even=all&&all.length===many[g.c].length, u=even?all[many[g.c].indexOf(i)]:lead[g.c]===i?textOf(g.c):'', ch=!even&&rtl&&!sp&&u.length>1&&wide[g.c]>0?[...u].reverse():null;
      if(g.dy!==rise){ close(); rise=g.dy; ops+=n(rise*k)+' Ts '; }
      go(pen+g.dx);
      if(ch&&ch.length>1&&blank){ const w=Math.round(wide[g.c]/ch.length); run+=hex4(f.cid(g.g,ch[0],w)); real+=w; for(let q=1;q<ch.length;q++){ go(pen+w*q); run+=hex4(f.cid(blank,ch[q],w)); real+=w; } }
      else { run+=hex4(f.cid(g.g,sp?' ':u)); real+=f.adv(g.g); if(!u) stats.silent=(stats.silent||0)+1; }
      pen+=g.ax; if(ls&&(i+1===G.length||G[i+1].c!==g.c)) pen+=ls/k; });
    close(); if(rise) ops+='0 Ts ';
    S.fonts.add(f);
    const setc=ghost?'':rgbOp(col,'rg')+' ', al=ghost||col.a>=1?'':gs(S,col.a);
    const body=(al?'q '+al:'')+'BT '+setc+(ghost?'3 Tr ':'')+'/'+f.key+' '+n(size)+' Tf '+n(sx)+' 0 0 -1 '+n(x)+' '+n(y)+' Tm '+ops+'ET'+(al?' Q':'');
    S.out.push(body);
  }
  /* letters no embedded font has (emoji, or the sample of a font without a PDF copy): drawn sharp as a picture, with hidden text so search still finds them */
  async function letters(t,cs,rtl,x,y,width,size,S){
    const k=FLAT_DPI/96, pad=size*.6, w=Math.min(4000,(width+pad*2)*k), z=w/(width+pad*2), c=newCanvas(w,size*2.4*z), g=c.getContext('2d'); g.scale(z,z); g.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily; g.fillStyle=cs.color; g.direction=rtl?'rtl':'ltr'; g.textAlign='left'; try{ g.textRendering='geometricPrecision'; }catch(_){ } { const m=g.measureText(t).width; g.translate(pad,size*1.6); if(m>0) g.scale(width/m,1); g.fillText(t,0,0); }
    stats.raster++; { const f=cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g,''); if(/[\p{L}\p{N}]/u.test(t)&&!FACES[f]&&(/^Print /.test(f)||(fonts.kit||[]).includes(f))) stats.lost.push(f); } const url=c.toDataURL('image/png'), cw=c.width, chh=c.height; drop(c); const key='T'+(++extraNo); let pdf; try{ pdf=await embedPicture(W,{src:url,crop:{x:0,y:0,w:1,h:1},ratio:1,wpx:cw,wflat:cw}); }catch(_){ return; }
    extra.push({key,id:pdf.id}); S.pics.set(key,pdf.id); S.out.push('q '+n(cw/z)+' 0 0 '+n(-chh/z)+' '+n(x-pad)+' '+n(y-size*1.6+chh/z)+' cm /'+key+' Do Q');
    const fb=face(fonts.fallback,400); if(fb&&[...t].every(ch=>fb.has(ch.codePointAt(0)))) glyphs(fb,t,rtl,x,y,width,size,0,null,S,false,true);
  }
  const gs=(S,a)=>{ const k='G'+Math.round(a*1000); S.gs.set(k,a); return '/'+k+' gs '; };

  const K=.5522847;
  const roundRect=(x,y,w,h,r)=>{ const [a,b,c,d]=r; if(!a&&!b&&!c&&!d) return n(x)+' '+n(y)+' '+n(w)+' '+n(h)+' re '; const X=x+w, Y=y+h;
    return n(x+a)+' '+n(y)+' m '+n(X-b)+' '+n(y)+' l '+cv(X-b+b*K,y,X,y+b-b*K,X,y+b)+n(X)+' '+n(Y-c)+' l '+cv(X,Y-c+c*K,X-c+c*K,Y,X-c,Y)+n(x+d)+' '+n(Y)+' l '+cv(x+d-d*K,Y,x,Y-d+d*K,x,Y-d)+n(x)+' '+n(y+a)+' l '+cv(x,y+a-a*K,x+a-a*K,y,x+a,y)+'h '; };
  const cv=(...p)=>p.map(n).join(' ')+' c ';
  const radii=(cs,w,h)=>['TopLeft','TopRight','BottomRight','BottomLeft'].map(s=>{ const v=cs['border'+s+'Radius'].split(' ')[0]; const r=v.endsWith('%')?parseFloat(v)/100*Math.min(w,h):parseFloat(v)||0; return Math.min(r,w/2,h/2); });

  /* simple inline SVG: path (M L H V C Q Z), rect, circle, ellipse, line, polyline, polygon */
  function svg(el,S){ const r=el.getBoundingClientRect(), vb=(el.getAttribute('viewBox')||'0 0 '+r.width+' '+r.height).split(/[\s,]+/).map(Number), k=Math.min(r.width/vb[2],r.height/vb[3]), ox=r.left-S.x+(r.width-vb[2]*k)/2-vb[0]*k, oy=r.top-S.y+(r.height-vb[3]*k)/2-vb[1]*k;
    S.out.push('q '+n(k)+' 0 0 '+n(k)+' '+n(ox)+' '+n(oy)+' cm');
    for(const e of el.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon')){ const cs=win.getComputedStyle(e), g=a=>parseFloat(e.getAttribute(a))||0; let d='';
      if(e.tagName==='rect') d=roundRect(g('x'),g('y'),g('width'),g('height'),[g('rx'),g('rx'),g('rx'),g('rx')]);
      else if(e.tagName==='circle'||e.tagName==='ellipse'){ const rx=g('r')||g('rx'), ry=g('r')||g('ry'), cx=g('cx'), cy=g('cy'); d=n(cx+rx)+' '+n(cy)+' m '+cv(cx+rx,cy+ry*K,cx+rx*K,cy+ry,cx,cy+ry)+cv(cx-rx*K,cy+ry,cx-rx,cy+ry*K,cx-rx,cy)+cv(cx-rx,cy-ry*K,cx-rx*K,cy-ry,cx,cy-ry)+cv(cx+rx*K,cy-ry,cx+rx,cy-ry*K,cx+rx,cy)+'h '; }
      else if(e.tagName==='line') d=n(g('x1'))+' '+n(g('y1'))+' m '+n(g('x2'))+' '+n(g('y2'))+' l ';
      else if(e.tagName==='path') d=pathOps(e.getAttribute('d')||'');
      else { const p=(e.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number); for(let i=0;i+1<p.length;i+=2) d+=n(p[i])+' '+n(p[i+1])+(i?' l ':' m '); if(e.tagName==='polygon') d+='h '; }
      const f=rgba(cs.fill), s=rgba(cs.stroke), sw=parseFloat(cs.strokeWidth)||0, doF=f.a>0&&e.tagName!=='line', doS=s.a>0&&sw>0; if(!d||(!doF&&!doS)) continue;
      const a=(+cs.opacity)*Math.min(doF?f.a:1,doS?s.a:1), dash=cs.strokeDasharray&&cs.strokeDasharray!=='none'?cs.strokeDasharray.split(/[\s,]+/).map(parseFloat).map(n).join(' '):'';
      S.out.push('q '+(a<1?gs(S,a):'')+(doF?rgbOp(f,'rg')+' ':'')+(doS?rgbOp(s,'RG')+' '+n(sw)+' w '+(cs.strokeLinecap==='round'?1:0)+' J '+(cs.strokeLinejoin==='round'?1:0)+' j ['+dash+'] 0 d ':'')+d+(doF&&doS?'B':doF?(cs.fillRule==='evenodd'?'f*':'f'):'S')+' Q'); }
    S.out.push('Q'); }
  function pathOps(d){ let out='', x=0, y=0, sx=0, sy=0; for(const m of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/gi)){ const c=m[1], up=c.toUpperCase(), rel=c!==up, a=(m[2].match(/-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/gi)||[]).map(Number); let i=0, op=up;
      if(up==='Z'){ out+='h '; x=sx; y=sy; continue; }
      while(i<a.length){ const bx=rel?x:0, by=rel?y:0;
        if(op==='M'||op==='L'){ x=bx+a[i++]; y=by+a[i++]; out+=n(x)+' '+n(y)+(op==='M'?' m ':' l '); if(op==='M'){ sx=x; sy=y; op='L'; } }
        else if(op==='H'){ x=bx+a[i++]; out+=n(x)+' '+n(y)+' l '; } else if(op==='V'){ y=by+a[i++]; out+=n(x)+' '+n(y)+' l '; }
        else if(op==='C'){ out+=cv(bx+a[i],by+a[i+1],bx+a[i+2],by+a[i+3],bx+a[i+4],by+a[i+5]); x=bx+a[i+4]; y=by+a[i+5]; i+=6; }
        else { const qx=bx+a[i], qy=by+a[i+1], ex=bx+a[i+2], ey=by+a[i+3]; out+=cv(x+2/3*(qx-x),y+2/3*(qy-y),ex+2/3*(qx-ex),ey+2/3*(qy-ey),ex,ey); x=ex; y=ey; i+=4; } } }
    return out; }

  async function walk(el,S){
    const cs=win.getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0') return;
    if(el.tagName.toLowerCase()==='svg') return svg(el,S);
    const r=el.getBoundingClientRect(), x=r.left-S.x, y=r.top-S.y, w=r.width, h=r.height, dim=+cs.opacity<1; if(dim) S.out.push('q '+gs(S,+cs.opacity));
    const rad=radii(cs,w,h), bg=rgba(cs.backgroundColor);
    if(bg.a>0&&w>0&&h>0) S.out.push('q '+(bg.a<1?gs(S,bg.a):'')+rgbOp(bg,'rg')+' '+roundRect(x,y,w,h,rad)+'f Q');
    const bw=['Top','Right','Bottom','Left'].map(s=>cs['border'+s+'Style']==='none'?0:parseFloat(cs['border'+s+'Width'])||0), bc=['Top','Right','Bottom','Left'].map(s=>rgba(cs['border'+s+'Color']));
    if(bw.some(Boolean)){ const dash=/dashed|dotted/.test(cs.borderTopStyle)?'['+n(bw[0]*3)+' '+n(bw[0]*2.4)+'] 0 d ':'';
      if(bw.every(v=>v===bw[0])&&bc.every(c=>c.r===bc[0].r&&c.g===bc[0].g&&c.b===bc[0].b&&c.a===bc[0].a)){ const b=bw[0]; if(bc[0].a>0) S.out.push('q '+(bc[0].a<1?gs(S,bc[0].a):'')+rgbOp(bc[0],'RG')+' '+n(b)+' w '+dash+roundRect(x+b/2,y+b/2,w-b,h-b,rad.map(v=>Math.max(0,v-b/2)))+'S Q'); }
      else [[x,y,w,bw[0]],[x+w-bw[1],y,bw[1],h],[x,y+h-bw[2],w,bw[2]],[x,y,bw[3],h]].forEach((q,i)=>{ if(bw[i]&&bc[i].a>0) S.out.push('q '+(bc[i].a<1?gs(S,bc[i].a):'')+rgbOp(bc[i],'rg')+' '+q.map(n).join(' ')+' re f Q'); }); }
    if(el.tagName==='IMG'){ const src=el.dataset.src||el.src, P=src&&placed(el,cs,{x,y,w,h}), j=P&&jobs.get(picKey(src,P.crop));
      if(j&&j.pdf){ if(!j.key) j.key='P'+j.pdf.id; S.pics.set(j.key,j.pdf.id); const c=rad.some(Boolean); S.out.push('q '+(c?roundRect(x,y,w,h,rad)+'W n ':'')+n(P.b.w)+' 0 0 '+n(-P.b.h)+' '+n(P.b.x)+' '+n(P.b.y+P.b.h)+' cm /'+j.key+' Do Q'); } }
    else {
      const clip=cs.overflow!=='visible'&&!el.classList.contains('gp-page'); if(clip) S.out.push('q '+roundRect(x+bw[3],y+bw[0],w-bw[1]-bw[3],h-bw[0]-bw[2],rad.map(v=>Math.max(0,v-bw[0])))+'W n');
      const later=[]; for(const c of el.childNodes){ if(c.nodeType===3) await words(c,cs,S); else if(c.nodeType===1){ if(win.getComputedStyle(c).position!=='static') later.push(c); else await walk(c,S); } }   // like a browser: positioned parts are painted on top
      for(const c of later) await walk(c,S);
      if(clip) S.out.push('Q');
      if(el.tagName==='A'){ if(el.dataset.goto) S.links.push({x,y,w,h,to:+el.dataset.goto}); else if(/^https?:/.test(el.getAttribute('href')||'')) S.links.push({x,y,w,h,url:el.href}); }
    }
    if(dim) S.out.push('Q');
  }

  /* 2. the pages, one at a time */
  const tree=W.id(), ids=pages.map(()=>W.id()), off=BLEED*MM*PT, box=[off,off,MW-off,MH-off].map(n).join(' ');
  for(let i=0;i<total;i++){ stop(signal); say(.75+.22*i/total,'pages',i+1); const pg=pages[i], r=pg.getBoundingClientRect(), S={x:r.left,y:r.top,out:[],fonts:new Set(),pics:new Map(),gs:new Map(),links:[]};
    const bg=rgba(win.getComputedStyle(pg).backgroundColor), B=BLEED*MM; if(bg.a) S.out.push(rgbOp(bg,'rg')+' '+[-B,-B,PW+2*B,PH+2*B].map(n).join(' ')+' re f');
    await walk(pg,S);
    const cid=W.id(); await W.flate(cid,'',n(PT)+' 0 0 '+n(-PT)+' '+n(off)+' '+n(MH-off)+' cm\n'+S.out.join('\n'));
    const an=S.links.filter(l=>l.url||ids[l.to]).map(l=>{ const q=[off+l.x*PT,MH-off-(l.y+l.h)*PT,off+(l.x+l.w)*PT,MH-off-l.y*PT].map(n).join(' '), a=W.id(); W.obj(a,'<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect['+q+']'+(l.url?'/A<</S/URI/URI('+l.url.replace(/[()\\]/g,'\\$&').replace(/[^\x20-\x7e]/g,encodeURIComponent)+')>>':'/Dest['+ids[l.to]+' 0 R/Fit]')+'>>'); return a+' 0 R'; });
    W.obj(ids[i],'<</Type/Page/Parent '+tree+' 0 R/MediaBox[0 0 '+n(MW)+' '+n(MH)+']/BleedBox[0 0 '+n(MW)+' '+n(MH)+']/TrimBox['+box+']/CropBox['+box+']/Contents '+cid+' 0 R'+(an.length?'/Annots['+an.join(' ')+']':'')+'/Group<</S/Transparency/CS/DeviceRGB>>/Resources<</ProcSet[/PDF/Text/ImageC]/Font<<'+[...S.fonts].map(f=>'/'+f.key+' '+f.id+' 0 R').join('')+'>>/XObject<<'+[...S.pics].map(([k,v])=>'/'+k+' '+v+' 0 R').join('')+'>>/ExtGState<<'+[...S.gs].map(([k,a])=>'/'+k+'<</ca '+n(a)+'/CA '+n(a)+'>>').join('')+'>>>>>>');
    await tick(); }
  probe.remove(); stop(signal); if(stats.lost.length) throw Object.assign(new Error('The brand font '+stats.lost[0].replace(/^Print /,'')+' did not load, so the PDF was not made. Try again.'),{plain:true,code:'font'});   // words drawn as pictures because a kit font is missing: never hand that out
  say(.97,'finish',total);
  for(const f of made.values()) if(f.used) await f.write(W,f.id);
  W.obj(tree,'<</Type/Pages/Count '+total+'/Kids['+ids.map(i=>i+' 0 R').join(' ')+']>>');
  /* bookmarks: sections, with their pages under them */
  const marks=[]; pages.forEach((p,i)=>{ const t=p.dataset.mark; if(!t) return; const m={t,i,kids:[],id:W.id()}; if(p.dataset.level==='2'&&marks.length) marks[marks.length-1].kids.push(m); else marks.push(m); });
  const outl=W.id(), item=(m,i,L,par)=>W.obj(m.id,'<</Title '+u16(m.t)+'/Parent '+par+' 0 R/Dest['+ids[m.i]+' 0 R/Fit]'+(i?'/Prev '+L[i-1].id+' 0 R':'')+(i+1<L.length?'/Next '+L[i+1].id+' 0 R':'')+(m.kids&&m.kids.length?'/First '+m.kids[0].id+' 0 R/Last '+m.kids[m.kids.length-1].id+' 0 R/Count -'+m.kids.length:'')+'>>');
  marks.forEach((m,i)=>{ item(m,i,marks,outl); m.kids.forEach((k,j)=>item(k,j,m.kids,m.id)); });
  W.obj(outl,'<</Type/Outlines'+(marks.length?'/First '+marks[0].id+' 0 R/Last '+marks[marks.length-1].id+' 0 R/Count '+marks.length:'')+'>>');
  const xml=s=>String(s).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'})[c]), now=new Date(), z=v=>String(v).padStart(2,'0'), stamp='D:'+now.getUTCFullYear()+z(now.getUTCMonth()+1)+z(now.getUTCDate())+z(now.getUTCHours())+z(now.getUTCMinutes())+z(now.getUTCSeconds())+'Z', iso=now.toISOString().slice(0,19)+'Z';
  const mid=W.id(), utf=new TextEncoder().encode('<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">'+xml(meta.title)+'</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>'+xml(meta.author)+'</rdf:li></rdf:Seq></dc:creator><dc:description><rdf:Alt><rdf:li xml:lang="x-default">'+xml(meta.subject)+'</rdf:li></rdf:Alt></dc:description><xmp:CreateDate>'+iso+'</xmp:CreateDate><xmp:ModifyDate>'+iso+'</xmp:ModifyDate><xmp:CreatorTool>Studio</xmp:CreatorTool><pdf:Producer>Studio</pdf:Producer></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>');
  W.raw(mid,'/Type/Metadata/Subtype/XML',utf);
  const root=W.obj(W.id(),'<</Type/Catalog/Pages '+tree+' 0 R/Outlines '+outl+' 0 R/Metadata '+mid+' 0 R/Lang('+meta.lang+')/PageMode/UseNone/PageLayout/SinglePage/ViewerPreferences<</DisplayDocTitle true/PrintScaling/None>>>>');
  const info=W.obj(W.id(),'<</Title '+u16(meta.title)+'/Author '+u16(meta.author)+'/Subject '+u16(meta.subject)+'/Creator '+u16('Studio')+'/Producer '+u16('Studio')+'/CreationDate('+stamp+')/ModDate('+stamp+')>>');
  const blob=W.end(root,info); say(1,'done',total); return {blob,stats};
}

/* a quiet frame of its own: Studio's dark mode, its styles and the size of the phone never reach the pages */
function frame(){ return new Promise(res=>{ const f=document.createElement('iframe'); f.setAttribute('aria-hidden','true'); f.tabIndex=-1; f.title=''; f.style.cssText='position:fixed;left:0;top:0;width:1200px;height:900px;border:0;opacity:0;pointer-events:none;z-index:-1;color-scheme:light';
  f.onload=()=>{ f.onload=null; res(f); }; f.srcdoc='<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="margin:0"></body></html>'; document.body.appendChild(f); }); }

async function exportPdf(o){
  const {brand,cloud,signal}=o; stop(signal); let far=0; const onProgress=o.onProgress?(f,i)=>{ far=Math.max(far,f); o.onProgress(far,i); }:null, say=(f,step)=>{ if(onProgress) try{ onProgress(f,{step,page:0,pages:0}); }catch(_){ } }; say(.02,'start');
  await Promise.all([lib('guide-print.js',()=>!!window.StudioGuidePrint),o.pic&&o.guide?0:lib('guide.js',()=>!!window.StudioGuide)]);
  const SG=window.StudioGuide, pic=o.pic||((ref,q)=>SG.pic(ref,{brand,cloud,want:'print',...q}));
  let guide=o.guide||await SG.load({brand,cloud,fresh:true}); if(SG&&SG.printable) guide=SG.printable(guide); stop(signal); say(.05,'layout');
  const f=await frame(), doc=f.contentDocument; let P=null;
  try{
    P=await window.StudioGuidePrint.pages(guide,{brand,pic,doc,lite:true,signal,onProgress:x=>say(.05+.1*x,'layout')}); stop(signal);
    const name=brand.name||brand.id, title=name+' · '+(guide.title||'Brand guidelines'), fonts=await window.StudioGuidePrint.fonts(brand);
    const R=await build({pages:P,fonts,doc,onProgress,signal,meta:{title,author:name,subject:guide.subtitle||'',lang:/^[a-z]{2}(-[A-Z]{2})?$/.test(guide.lang||'')?guide.lang:'en'}});
    const d=new Date(), z=v=>String(v).padStart(2,'0');
    return {blob:R.blob,name:(name+' '+(guide.title||'Brand guidelines')).replace(/[\\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim()+' '+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'.pdf',pages:P.length,stats:R.stats};
  } finally { if(P&&P.dispose) P.dispose(); f.remove(); }
}
window.StudioGuidePdf={export:exportPdf,build};
})();
