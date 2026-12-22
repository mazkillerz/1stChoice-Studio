/* Image to layers ("Try it"): a photo on the Board or in Create becomes separate layers, free and on this device. Brand-agnostic.
   Lazy: Studio.lazy('image-layers',{css:1,global:'StudioImageLayers'}). Nothing below is downloaded before the user picks a step.
   StudioImageLayers.open(BD,node,{toast}) -> a full-screen sheet over the editor (BD = the Board's or Create's engine):
     Cut out things  tap a thing (or Auto); Add / Take away fix the last one.   assets/image-layers-worker.js + MobileSAM
     Find the words  Arabic + English -> editable text boxes.                    Tesseract.js, same folder: assets/vendor/cutout/layers
     Add layers      the ground with the holes filled, the cut-outs and the text boxes go where the photo is, in one undo step; the photo is
                     hidden, not deleted.
   One worker at a time, ended when its job is done; Cancel ends it. StudioImageLayers.stats = timings of the last run (tests). */
(function(){
const L=()=>Studio.lab, ROOT=(document.currentScript&&document.currentScript.src||'').replace(/assets\/image-layers\.js.*$/,'');
const LAY=ROOT+'assets/vendor/cutout/layers/', MB_CUT=23, MB_CUT_WARM=13, MB_TXT=8, SQ=1024, N=256, stats={};
const esc=s=>L().esc(String(s==null?'':s)), IC_X='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const TINT=[[214,72,92],[52,120,214],[38,150,96],[226,142,30],[140,84,200],[20,156,170]];
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(_){} return null; };
const lowMem=()=>!!(navigator.deviceMemory&&navigator.deviceMemory<=2);
const smallScreen=()=>matchMedia('(pointer:coarse)').matches;
/* '' or why this device cannot do it. 'cut' needs more than 'txt' */
function cannot(what){
  const simd=()=>{ try{ return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); }catch(_){ return false; } };
  if(typeof Worker==='undefined'||typeof WebAssembly==='undefined'||!simd()) return 'This browser is too old for it.';
  if(what==='txt') return '';
  try{ if(!new OffscreenCanvas(1,1).getContext('2d')) return 'This browser is too old for it.'; }catch(_){ return 'This browser is too old for it.'; }
  return lowMem()?'This device does not have enough memory for it.':''; }
function canvas(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; }
/* what shows of the photo now (its crop), at most `max` on the long side */
function picture(n,max){ const im=n.image(), iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height; let c=n.crop(); if(!c||!c.width||!c.height) c={x:0,y:0,width:iw,height:ih};
  const k=Math.min(1,max/Math.max(c.width,c.height)), o=canvas(c.width*k,c.height*k), x=o.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(im,c.x,c.y,c.width,c.height,0,0,o.width,o.height); return o; }

let busyOpen=false;
async function open(BD,n,opt){
  const toast=(opt&&opt.toast)||(()=>{}); if(busyOpen||!n||!n.getStage||!n.getStage()) return null;
  if(!n.image||!n.image()){ toast('Could not open that photo.'); return null; }
  busyOpen=true; let pic;
  try{ pic=picture(n,smallScreen()?1600:2048); pic.getContext('2d').getImageData(0,0,1,1); }catch(_){ busyOpen=false; toast('Could not open that photo.'); return null; }
  const W=pic.width, H=pic.height, k=Math.max(W,H)/SQ;   /* k: picture px per px of the model's square */
  const st={things:[],texts:null,ground:true,active:null,mode:'new',job:null,emb:null,dec:null,wait:Promise.resolve(),alive:true,seq:0,note:'',adding:false};
  const d=L().dialog(`<div class="il"><div class="il-bar"><button type="button" class="il-x" data-il="close" aria-label="Close">${IC_X}</button><h3 id="ilH">Image to layers</h3><span class="il-tag">Try it</span></div>
    <div class="il-main"><div class="il-stage"><canvas id="ilCv" aria-label="Your picture"></canvas></div><div class="il-side"><div class="il-status" id="ilSt"><p role="status" aria-live="polite" id="ilMsg"></p><button type="button" class="link" data-il="cancel" id="ilCancel" hidden>Cancel</button><div class="il-prog" id="ilPr" hidden><i></i></div></div>
    <div id="ilTools" class="il-tools"></div><div id="ilList" class="il-list"></div></div></div>
    <div class="il-foot"><button type="button" class="btn primary" data-il="add" id="ilAdd" disabled>Add layers</button></div></div>`,'il-dlg');
  d.setAttribute('aria-labelledby','ilH');
  const $=s=>d.querySelector(s), cv=$('#ilCv'), vk=Math.min(1,1200/Math.max(W,H)), view=canvas(W*vk,H*vk); cv.width=view.width; cv.height=view.height; { const x=view.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(pic,0,0,view.width,view.height); }

  /* ---------- workers: one at a time, ended on Cancel ---------- */
  const stopped=()=>Object.assign(new Error('stopped'),{stop:true});
  function worker(){ const w=new Worker(ROOT+'assets/image-layers-worker.js'); let id=0; const jobs=new Map();
    const fail=e=>{ jobs.forEach(j=>j.rej(e)); jobs.clear(); };
    w.onmessage=e=>{ const m=e.data, j=jobs.get(m.id); if(!j) return; if(m.progress){ if(st.job) say(m.progress.t,m.progress.f); return; } jobs.delete(m.id); m.error?j.rej(new Error(m.error)):j.res(m.done); };
    w.onerror=e=>{ e.preventDefault&&e.preventDefault(); fail(new Error(e.message||'worker')); };
    return {run:(cmd,msg,tr)=>new Promise((res,rej)=>{ jobs.set(++id,{res,rej}); try{ w.postMessage({id,cmd,...msg},tr||[]); }catch(err){ jobs.delete(id); rej(err); } }),end:()=>{ w.terminate(); fail(stopped()); }}; }
  function closeDec(){ if(st.dec){ st.dec.end(); st.dec=null; } }
  /* a job with words, a bar and Cancel; end() must stop it at once */
  async function job(words,fn,bad){ if(st.job||!st.alive) return false; const j={end:null,off:false}; st.job=j; st.note=''; say(words,null); paint();
    let ok=false; try{ await fn(j); ok=!j.off; }catch(e){ if(!e.stop&&st.alive){ st.note=bad||'That did not work. Check the connection and try again.'; console.warn('image-layers:',e&&e.message); } }
    if(st.job===j) st.job=null; if(st.alive) paint(); return ok; }
  function cancel(){ const j=st.job; if(!j) return; j.off=true; st.job=null; if(j.end) j.end(); st.note='Stopped.'; paint(); }
  const guard=j=>{ if(j.off||!st.alive) throw stopped(); };
  function say(t,f){ const p=$('#ilMsg'); if(p&&p.textContent!==t) p.textContent=t; const b=$('#ilPr'); if(!b) return; b.hidden=!st.job; b.classList.toggle('any',f==null); b.firstElementChild.style.width=f==null?'':Math.round(f*100)+'%'; }

  /* ---------- things ---------- */
  async function look(j){   /* the slow part, once per picture */
    if(!st.emb){ const s=SQ/Math.max(W,H), w=Math.min(SQ,Math.max(1,Math.round(W*s))), h=Math.min(SQ,Math.max(1,Math.round(H*s))), bmp=await createImageBitmap(pic,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'}); guard(j);
      const q=worker(); j.end=q.end; ls('studio:layers:busy','1');
      try{ const t=performance.now(), r=await q.run('encode',{bmp},[bmp]); st.emb=r.emb; st.vw=w; st.vh=h; stats.look=Math.round(performance.now()-t); stats.model=r.ms; ls('studio:layers:ready','1'); }
      finally{ ls('studio:layers:busy',null); q.end(); } guard(j); }
    if(!st.dec){ const q=worker(); st.dec=q; j.end=closeDec; try{ await q.run('open',{emb:st.emb,w:st.vw,h:st.vh}); }catch(e){ closeDec(); throw e; } } }
  const noMem='This device could not do it, maybe not enough memory. Find the words still works.';
  const startCut=()=>job('Getting it ready…',look,noMem).then(ok=>{ if(ok&&!st.things.length){ st.note='Tap a thing to cut it out.'; paint(); } });
  function tint(t){ const c=canvas(N,N), x=c.getContext('2d'), im=x.createImageData(N,N), [r,g,b]=TINT[(t.no-1)%TINT.length], m=t.mask;
    for(let y=0;y<N;y++) for(let i=0;i<N;i++){ const q=y*N+i; if(m[q]<=0) continue; const edge=!i||!y||i===N-1||y===N-1||m[q-1]<=0||m[q+1]<=0||m[q-N]<=0||m[q+N]<=0; im.data[q*4]=r; im.data[q*4+1]=g; im.data[q*4+2]=b; im.data[q*4+3]=edge?255:110; }
    x.putImageData(im,0,0); t.tint=c; let a=N,b2=N,c2=0,e=0; for(let y=0;y<N;y++) for(let i=0;i<N;i++) if(m[y*N+i]>0){ if(i<a) a=i; if(i>c2) c2=i; if(y<b2) b2=y; if(y>e) e=y; } t.box={x:a*4*k,y:b2*4*k,w:(c2-a+1)*4*k,h:(e-b2+1)*4*k};
    const th=canvas(88,88), z=th.getContext('2d'), s=Math.min(84/t.box.w,84/t.box.h), dw=t.box.w*s, dh=t.box.h*s; z.drawImage(pic,t.box.x,t.box.y,t.box.w,t.box.h,(88-dw)/2,(88-dh)/2,dw,dh); t.thumb=th; }
  function addThing(mask,pts){ const t={id:'t'+(++st.seq),no:st.things.reduce((a,x)=>Math.max(a,x.no),0)+1,mask,pts:pts||[],on:true}; tint(t); st.things.push(t); return t; }
  const at=(t,x,y)=>t.mask[Math.min(N-1,Math.floor(y/k/4))*N+Math.min(N-1,Math.floor(x/k/4))]>0;
  const share=(a,b)=>{ let i=0,u=0; for(let q=0;q<a.length;q++){ const x=a[q]>0,y=b[q]>0; if(x&&y) i++; if(x||y) u++; } return u?i/u:0; };
  async function tap(x,y){ if(!st.dec||st.job) return; const p=[x/k,y/k,1], cur=st.things.find(t=>t.id===st.active);
    if(st.mode!=='new'&&cur){ p[2]=st.mode==='add'?1:0; const pts=(cur.pts.length?cur.pts:[[(cur.box.x+cur.box.w/2)/k,(cur.box.y+cur.box.h/2)/k,1]]).concat([p]); 
      await job('Looking…',async j=>{ j.end=closeDec; const r=await st.dec.run('tap',{points:pts}); guard(j); if(r.mask){ cur.mask=r.mask; cur.pts=pts; cur.on=true; tint(cur); } else st.note='Nothing left there. Try another spot.'; }); if(!st.dec&&st.alive&&st.emb) startCut(); return; }
    const hit=st.things.filter(t=>at(t,x,y)).sort((a,b)=>a.box.w*a.box.h-b.box.w*b.box.h)[0]; if(hit&&hit.id!==st.active){ st.active=hit.id; hit.on=true; paint(); return; }
    await job('Looking…',async j=>{ j.end=closeDec; const t0=performance.now(), r=await st.dec.run('tap',{points:[p]}); guard(j); stats.tap=Math.round(performance.now()-t0);
      if(!r.mask){ st.note='Nothing clear there. Try another spot.'; return; } const same=st.things.find(t=>share(t.mask,r.mask)>.85); st.active=(same||addThing(r.mask,[p])).id; }); }
  const auto=()=>job('Looking for things…',async j=>{ await look(j); j.end=closeDec; const t0=performance.now(), r=await st.dec.run('auto',{max:5}); guard(j); stats.auto=Math.round(performance.now()-t0); let c=0; r.list.forEach(m=>{ if(!st.things.some(t=>share(t.mask,m.mask)>.6)){ addThing(m.mask,[]); c++; } }); st.active=null; st.mode='new'; st.note=c?'Turn off what you do not need, or tap to cut out more.':'Nothing big stood out. Tap a thing instead.'; },noMem);

  /* ---------- words ---------- */
  const clean=s=>s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
  const words=()=>job('Getting it ready…',async j=>{ closeDec(); const abs=u=>new URL(u,location.href).href;
    if(!window.Tesseract) await Studio.loadScript(LAY+'tesseract.min.js'); guard(j);
    let wk=null; const stop=new Promise((_,rej)=>{ j.end=()=>{ if(wk) wk.terminate(); rej(stopped()); }; }); stop.catch(()=>{});
    const made=Tesseract.createWorker(['ara','eng'],1,{workerPath:abs(LAY+'tesseract-worker.min.js'),corePath:abs(LAY+'tesseract-core-simd-lstm.js'),langPath:abs(LAY).replace(/\/$/,''),workerBlobURL:false,gzip:true,cacheMethod:'none',errorHandler:()=>{},
      logger:m=>{ if(st.job!==j) return; if(m.status==='recognizing text') say('Reading the words…',((j.part||0)+m.progress)/3); else say('Getting it ready…',null); }}).then(w=>{ wk=w; if(j.off||!st.alive) w.terminate(); return w; });
    let pass=0; const read=(im,o)=>Promise.race([wk.recognize(im,o||{},{blocks:true,text:false}),stop]);
    /* one reading -> lines in picture px; `ok` = sure enough to be on from the start */
    const letters=t=>(t.match(/\p{L}/gu)||[]).length, signs=t=>(t.match(/[\p{L}\p{N}]/gu)||[]).length;
    const linesOf=(data,s,ps)=>{ const out=[]; (data.blocks||[]).forEach((b,bi)=>b.paragraphs.forEach((p,pi)=>p.lines.forEach(l=>{ const all=l.words.filter(w=>signs(w.text)), hi=w=>w.bbox.y1-w.bbox.y0, lead=all.slice().sort((a,b)=>signs(b.text)*b.confidence-signs(a.text)*a.confidence)[0], ws=all.filter(w=>w.confidence>=45&&(w===lead||hi(w)<1.7*hi(lead)&&(signs(w.text)>1||w.confidence>=85))); if(!ws.length) return; /* a stray mark far taller than the line is not a word */ const text=clean(ws.map(w=>w.text).join(' ')), nl=signs(text), conf=ws.reduce((a,w)=>a+w.confidence*signs(w.text),0)/Math.max(1,ws.reduce((a,w)=>a+signs(w.text),0));
      const x0=Math.min(...ws.map(w=>w.bbox.x0))/s,y0=Math.min(...ws.map(w=>w.bbox.y0))/s,x1=Math.max(...ws.map(w=>w.bbox.x1))/s,y1=Math.max(...ws.map(w=>w.bbox.y1))/s;
      if(y1-y0<Math.max(8,H*.008)||nl<2||conf<(letters(text)>=3?66:88)) return; out.push({text,conf,x:x0,y:y0,w:x1-x0,h:y1-y0,par:ps+'.'+bi+'.'+pi,score:conf*nl,real:nl/ws.length>=2.5,box0:l.bbox,
        doubt:/[\u0600-\u06ff]{2}/.test(text)&&all.some(w=>w.confidence<60||(/[A-Za-z]/.test(w.text)&&w.confidence<90))}); }))); return out; };
    const same=(a,b)=>{ const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x), h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y); return w>0&&h>0&&w*h>.4*Math.min(a.w*a.h,b.w*b.h); };
    try{ await Promise.race([made,stop]); const s=Math.min(2000,Math.max(1400,Math.max(W,H)))/Math.max(W,H); let q=worker(), pics; const endAll=j.end; j.end=()=>{ q.end(); endAll(); };
      say('Reading the words…',0); try{ pics=await q.run('prep',{bmp:await createImageBitmap(pic,{resizeWidth:Math.round(W*s),resizeHeight:Math.round(H*s),resizeQuality:'high'})}); } finally{ q.end(); } guard(j); j.end=endAll;
      /* the plain picture, then one with the ground evened out (light words over a colour change); a third, finer one only when those two differ */
      const t0=performance.now(); let lines=[], news=0; for(const name of ['plain','wide','near']){ if(name==='near'&&!news&&(lines.length||performance.now()-t0>12000)) break; j.part=pass++; const got=linesOf((await read(pics[name])).data,s,pass); guard(j); 
        got.forEach(l=>{ const o=lines.filter(z=>same(z,l)); if(!o.length||l.score>1.08*o.reduce((a,z)=>a+z.score,0)){ lines=lines.filter(z=>!o.includes(z)); lines.push(l); if(pass>1&&l.conf>=78&&l.real) news=1; } }); }
      /* an Arabic line with a doubtful word in it: read that line again as Arabic only */
      const mix=lines.filter(l=>l.doubt&&l.real).slice(0,8); if(mix.length){ await Promise.race([wk.reinitialize('ara'),stop]); for(const l of mix){ const b=l.box0, p=(b.y1-b.y0)*.25, r={left:Math.max(0,Math.round(b.x0-p)),top:Math.max(0,Math.round(b.y0-p))}; r.width=Math.min(Math.round(W*s),Math.round(b.x1+p))-r.left; r.height=Math.min(Math.round(H*s),Math.round(b.y1+p))-r.top;
        const g=linesOf((await read(pics.plain,{rectangle:r})).data,s,'m').sort((a,b)=>b.score-a.score)[0]; guard(j); if(g&&g.conf>=l.conf-4&&g.score>=l.score*.9&&g.w<=l.w*1.8+l.h*4) Object.assign(l,{text:g.text,conf:g.conf,real:g.real,x:g.x,y:g.y,w:g.w,h:g.h}); } }
      stats.ocr=Math.round(performance.now()-t0); lines.sort((a,b)=>a.y-b.y);
      wk.terminate(); wk=null; guard(j);
      if(lines.length){ const q=worker(); j.end=q.end; try{ const r=await q.run('ink',{bmp:await createImageBitmap(pic),lines:lines.map(({x,y,w,h})=>({x,y,w,h}))}); lines.forEach((l,i)=>Object.assign(l,r[i])); } finally{ q.end(); } guard(j); }
      /* lines of one paragraph with the same size and colour = one box */
      const out=[]; lines.forEach(l=>{ const p=out[out.length-1], z=p&&p.lines[p.lines.length-1], near=(a,b)=>{ const v=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), A=v(a),B=v(b); return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])<70; };
        if(z&&z.par===l.par&&Math.max(z.h,l.h)/Math.min(z.h,l.h)<1.35&&near(z.color,l.color)&&Math.abs(z.conf-l.conf)<25&&l.y-(z.y+z.h)<l.h) p.lines.push(l); else out.push({id:'w'+(++st.seq),lines:[l],pick:null}); });
      out.forEach(t=>{ t.sure=Math.min(...t.lines.map(l=>l.conf))>=78&&t.lines.every(l=>l.real); const b=t.lines.map(l=>l.box); t.text=t.lines.map(l=>l.text).join('\n'); t.x=Math.min(...b.map(q=>q.x)); t.y=Math.min(...b.map(q=>q.y)); t.w=Math.max(...b.map(q=>q.x+q.w))-t.x; t.h=Math.max(...b.map(q=>q.y+q.h))-t.y; });
      st.texts=out; ls('studio:layers:words','1'); st.note=out.length?'':'No clear words in this picture.';
    }finally{ if(wk) wk.terminate(); } }).then(ok=>{ if(ok&&st.alive&&!st.job&&st.emb&&!st.dec) return job('Getting it ready…',look,noMem); });
  /* words printed on a thing that is cut out (a label) stay on it, unless the user turns them on */
  const inThing=t=>st.things.some(g=>g.on&&at(g,Math.min(W-1,t.x+t.w/2),Math.min(H-1,t.y+t.h/2)));
  const textOn=t=>t.pick==null?t.sure&&!inThing(t):t.pick;

  /* ---------- the sheet ---------- */
  const sw=(id,on,label,sub,pic2)=>`<label class="il-row"><span class="il-th">${pic2||''}</span><span class="il-l"><b dir="auto">${esc(label)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span><input type="checkbox" data-row="${id}"${on?' checked':''}></label>`;
  const count=()=>st.things.filter(t=>t.on).length+(st.texts||[]).filter(textOn).length;
  function paint(){ if(!st.alive) return; const busy=!!st.job, ready=!!st.dec, whyC=cannot('cut'), whyT=cannot('txt');
    $('#ilCancel').hidden=!busy; $('#ilPr').hidden=!busy; if(!busy) $('#ilMsg').textContent=st.note||(st.things.length||st.texts?'':'Pull this picture apart. It stays on this device.');
    const size=(warm,mb)=>ls(warm)?'':' · '+mb+' MB, first time only', cutMB=ls('studio:cutout:ready')?MB_CUT_WARM:MB_CUT;
    let h=''; if(!ready) h+=`<button type="button" class="il-go" data-il="cut"${busy||whyC?' disabled':''}><b>Cut out things</b><small>${esc(whyC||(st.crashed?'It stopped halfway last time, maybe not enough memory.':'Tap what you want'+size('studio:layers:ready',cutMB)))}</small></button>`;
    else h+=`<div class="il-seg" role="group" aria-label="A tap">${[['new','New thing'],['add','Add'],['cut','Take away']].map(([m,l])=>`<button type="button" data-mode="${m}" aria-pressed="${st.mode===m}"${busy||(m!=='new'&&!st.active)?' disabled':''}>${l}</button>`).join('')}</div><button type="button" class="il-auto" data-il="auto"${busy?' disabled':''}>Auto</button>`;
    if(!st.texts) h+=`<button type="button" class="il-go" data-il="words"${busy||whyT?' disabled':''}><b>Find the words</b><small>${esc(whyT||'Become text boxes'+size('studio:layers:words',MB_TXT))}</small></button>`;
    $('#ilTools').innerHTML=h; $('#ilTools').classList.toggle('first',!ready);
    let l=''; if(st.things.length||(st.texts||[]).length){ st.things.forEach(t=>{ l+=sw(t.id,t.on,'Thing '+t.no,'','<i data-th="'+t.id+'"></i>'); }); (st.texts||[]).forEach(t=>{ l+=sw(t.id,textOn(t),t.text.replace(/\n/g,' '),'Text box','<em>Aa</em>'); }); l+=sw('ground',st.ground,'Background','Holes filled softly, it is rough'); }
    $('#ilList').innerHTML=l; $('#ilList').querySelectorAll('[data-th]').forEach(i=>{ const t=st.things.find(x=>x.id===i.dataset.th); i.style.setProperty('--c','rgb('+TINT[(t.no-1)%TINT.length]+')'); i.appendChild(t.thumb); if(t.id===st.active) i.closest('.il-row').classList.add('on'); });
    const c=count()+(st.ground?1:0), b=$('#ilAdd'); b.disabled=busy||!count(); b.textContent=count()?'Add '+c+(c===1?' layer':' layers'):'Add layers';
    cv.dataset.tap=ready&&!busy?'1':''; draw(); }
  function draw(){ const x=cv.getContext('2d'), s=cv.width/W; x.drawImage(view,0,0); x.imageSmoothingQuality='high';
    st.things.filter(t=>t.on).forEach(t=>{ x.globalAlpha=t.id===st.active||!st.active?1:.55; x.drawImage(t.tint,0,0,N,N,0,0,N*4*k*s,N*4*k*s); }); x.globalAlpha=1;
    x.lineWidth=Math.max(2,cv.width/300); (st.texts||[]).filter(textOn).forEach(t=>{ const p=6*s+x.lineWidth; x.strokeStyle='#fff'; x.setLineDash([]); x.strokeRect(t.x*s-p,t.y*s-p,t.w*s+2*p,t.h*s+2*p); x.strokeStyle='#161616'; x.setLineDash([x.lineWidth*3,x.lineWidth*3]); x.strokeRect(t.x*s-p,t.y*s-p,t.w*s+2*p,t.h*s+2*p); }); x.setLineDash([]); }

  /* ---------- onto the board ---------- */
  async function add(){ if(st.job||!count()) return; const things=st.things.filter(t=>t.on), texts=(st.texts||[]).filter(textOn); let done=0;
    const ok=await job('Making the layers…',async j=>{ closeDec(); const q=worker(); j.end=q.end; let r; const t0=performance.now();
      try{ r=await q.run('build',{bmp:await createImageBitmap(pic),things:things.map(t=>({id:t.id,mask:t.mask,k})),lines:texts.flatMap(t=>t.lines.map(({x,y,w,h})=>({x,y,w,h}))),ground:st.ground}); } finally{ q.end(); }
      guard(j); stats.build=Math.round(performance.now()-t0); st.adding=true; const file=b=>BD.addPhotoFile(new File([b],'layer.png',{type:'image/png'})), ids={}; j.end=null;
      if(r.ground) ids.ground=await file(r.ground); for(const t of r.things) ids[t.id]=await file(t.blob); guard(j);
      const fam=BD.bodyFont(); await Promise.all([BD.ensureFont(fam,'600'),BD.ensureFont(fam,'800')]); guard(j); if(!n.getStage()) throw new Error('gone');
      done=put(BD,n,{W,H,ids,r,things,texts,fam}); },'That did not work. Try with fewer things.');
    st.adding=false; if(ok){ d.close(); toast(done+(done===1?' layer':' layers')+' added. The photo is hidden under them; Undo brings it back.'); } }

  d.addEventListener('click',e=>{ const b=e.target.closest('[data-il]'); if(b){ ({close:()=>{ if(!st.adding) d.close(); },cancel,cut:startCut,auto,words,add})[b.dataset.il](); return; }
    const m=e.target.closest('[data-mode]'); if(m){ st.mode=m.dataset.mode; st.note=st.mode==='new'?'Tap a thing to cut it out.':st.mode==='add'?'Tap the part that is missing.':'Tap the part that does not belong.'; paint(); return; }
    if(e.target===cv&&cv.dataset.tap){ const r=cv.getBoundingClientRect(); tap(Math.min(W-1,Math.max(0,(e.clientX-r.left)/r.width*W)),Math.min(H-1,Math.max(0,(e.clientY-r.top)/r.height*H))); } });
  d.addEventListener('change',e=>{ const id=e.target.dataset.row; if(!id) return; const on=e.target.checked; if(id==='ground') st.ground=on; const t=st.things.find(x=>x.id===id); if(t){ t.on=on; st.active=on?id:st.active===id?null:st.active; if(!st.active) st.mode='new'; } const w=(st.texts||[]).find(x=>x.id===id); if(w) w.pick=on; paint(); const f=$('[data-row="'+id+'"]'); if(f) f.focus({preventScroll:true}); });
  d.addEventListener('cancel',e=>{ if(st.adding) e.preventDefault(); });
  const leave=()=>{ ls('studio:layers:busy',null); }; addEventListener('pagehide',leave);
  d.addEventListener('close',()=>{ st.alive=false; busyOpen=false; removeEventListener('pagehide',leave); if(st.job){ st.job.off=true; if(st.job.end) st.job.end(); } closeDec(); leave(); st.emb=null; [pic,view,cv].forEach(c=>{ c.width=c.height=0; }); });
  st.crashed=ls('studio:layers:busy')==='1'; ls('studio:layers:busy',null);   /* the page died while the model ran: say so, the words still work */
  paint(); return d; }

/* the layers go exactly where the photo is (its size, turn and flip), just above it */
function put(BD,n,o){ const {W,H,ids,r,things,texts,fam}=o, U=BD.util, frame=U.frameOf(n), box=frame||BD.main; let top=n; while(top.getParent()&&top.getParent()!==box) top=top.getParent();
  const T=box.getAbsoluteTransform().copy().invert(); T.multiply(n.getAbsoluteTransform()); const D=T.decompose(), sx=n.width()/W, sy=n.height()/H, list=[]; let z=top.zIndex();
  /* words always read the right way round: a flipped photo turns them with it, never mirrors them */
  const M=T.getMatrix(), deg=(x,y)=>Math.atan2(y,x)*180/Math.PI, norm=a=>((a+540)%360)-180, ax=norm(deg(M[0],M[1])), ay=norm(deg(M[2],M[3])-90), turn=M[0]*M[3]-M[1]*M[2]>=0||Math.abs(ax)<=Math.abs(ay)?ax:ay, wide=Math.hypot(M[0],M[1]);
  const G=n.getParent()===box?{rotation:n.rotation(),scaleX:n.scaleX(),scaleY:n.scaleY(),skewX:n.skewX(),skewY:n.skewY()}:{rotation:D.rotation,scaleX:D.scaleX,scaleY:D.scaleY,skewX:D.skewX,skewY:D.skewY}, base={...G,opacity:n.opacity()}, fx=n.getAttr('fx');
  const lay=m=>{ box.add(m); m.zIndex(Math.min(box.children.length-1,++z)); list.push(m); return m; };
  const img=(id,b,label,more)=>{ const m=BD.make.image(id,b.w*sx,b.h*sy); m.setAttrs(Object.assign({label},base,T.point({x:b.x*sx,y:b.y*sy}),more||{})); lay(m); if(fx){ m.setAttr('fx',Object.assign({},fx)); BD.applyFx(m); } };
  if(ids.ground){ const cr=n.getAttr('cornerRadius'); img(ids.ground,{x:0,y:0,w:W,h:H},'Background',cr?{cornerRadius:cr}:null); }
  r.things.slice().sort((a,b)=>b.w*b.h-a.w*a.h).forEach(t=>img(ids[t.id],t,'Thing '+things.find(x=>x.id===t.id).no));
  texts.forEach(t=>words2box(BD,t,{T,turn:Math.round(turn*100)/100,wide,sx,sy,fam,lay,opacity:n.opacity()}));
  n.visible(false); BD.select(list.slice(-1)); BD.main.batchDraw(); BD.changed(); BD.emitDoc&&BD.emitDoc(); return list.length; }
/* a text box whose letters land on the old ones: size from the ink's height and width, then moved so both inks share a centre */
function words2box(BD,t,o){ const ar=BD.util.AR.test(t.text), heavy=t.lines[0].weight>(ar?.2:.3), many=t.lines.length>1, L0=t.lines, c=canvas(8,8).getContext('2d'), style=heavy?'800':'600'; c.font=style+' 100px "'+o.fam+'"'; c.direction=ar?'rtl':'ltr';
  const size=L0.map(l=>{ const m=c.measureText(l.text), hh=(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)||70, ww=(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)||m.width||1; return Math.min(l.box.h/hh,l.box.w/ww*1.03)*100; }), px=Math.max(4,size.reduce((a,b)=>a+b,0)/size.length);
  const dev=f=>{ const v=L0.map(f); return Math.max(...v)-Math.min(...v); }, l=dev(q=>q.box.x), m=dev(q=>q.box.x+q.box.w/2), rr=dev(q=>q.box.x+q.box.w), align=!many||m<=Math.min(l,rr)*1.2?'center':l<rr?'left':'right';
  const pitch=many?(L0[L0.length-1].y+L0[L0.length-1].h/2-L0[0].y-L0[0].h/2)/(L0.length-1):0, kx=o.wide*o.sx, fs=Math.max(1,Math.round(px*kx*10)/10);
  const n=BD.make.text(t.text,{fontFamily:o.fam,fontStyle:style,fontSize:fs,fill:L0[0].color,align,lineHeight:many?Math.min(2.5,Math.max(.8,Math.round(pitch/px*100)/100)):1.15,opacity:o.opacity,rotation:o.turn});
  if(n._setTextData) n._setTextData();
  /* where the ink really is inside the box */
  const q=Math.min(1,360/Math.max(n.width(),n.height(),1)), was=n.rotation(), op=n.opacity(); n.rotation(0); n.opacity(1); let cx=n.width()/2, cy=n.height()/2;
  try{ const p=n.toCanvas({x:n.x(),y:n.y(),width:n.width(),height:n.height(),pixelRatio:q}), g=p.getContext('2d').getImageData(0,0,p.width,p.height).data; let a=p.width,b=p.height,e=-1,f=-1; for(let y=0;y<p.height;y++) for(let x=0;x<p.width;x++) if(g[(y*p.width+x)*4+3]>60){ if(x<a) a=x; if(x>e) e=x; if(y<b) b=y; if(y>f) f=y; } if(e>=0){ cx=(a+e+1)/2/p.width*n.width(); cy=(b+f+1)/2/p.height*n.height(); } p.width=p.height=0; }catch(_){}
  n.rotation(was); n.opacity(op); const mid=o.T.point({x:(t.x+t.w/2)*o.sx,y:(t.y+t.h/2)*o.sy}), a=was*Math.PI/180; n.position({x:mid.x-(cx*Math.cos(a)-cy*Math.sin(a)),y:mid.y-(cx*Math.sin(a)+cy*Math.cos(a))}); o.lay(n); }

window.StudioImageLayers={open,cannot,stats};
})();
