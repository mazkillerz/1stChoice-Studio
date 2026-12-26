/* Studio: Save pictures from Saved (1.18.0). In Saved, select several designs → Save pictures saves each one's picture at
   full quality, as if you opened it and tapped Save: every design is opened in a hidden frame of its own tool page
   (tools/<tool>.html?design=<id>&render=1) and drawn there by the same code as Save (Studio.renderer in tool()), so the pixels
   are the same. One share sheet on a phone, one ZIP on a computer (assets/batch.js), with a running count and Cancel.
   StudioRender.design(d,stop,max,onPage,{still}) → {out:[{blob,kind:'image',K} | {blob,kind:'video',W,H,dur}…],W,H} or {error} · StudioRender.saveDesigns(designs,{toast,done,offer})
   Video everywhere: a page the frame calls a video (renderer.kind(pg)==='video') comes as an MP4 made from the originals (renderer.video), the others
   as pictures; onPage(pg,pages,part 0..1 of a video). still: pictures only (Redraw cover). Known video designs are made in the background (the pill
   of assets/video-jobs.js), one at a time; names(base,out) and words(files) are shared with the calendar's Post now.
   offer (1.32.0, Continue editing): once the pictures are saved, a text button offers to tidy up the ones actually saved (never
   the skipped ones), with one confirm: {label(n), title(n), note(n), yes, no(n), run(items)}. Nothing is removed by itself. */
(function(){
  const L=()=>window.Studio.lab;
  const MAX=20;   // designs in one go: a phone keeps every picture in memory until the share sheet
  const STOP=new Error('stopped');
  /* a hidden frame of the design's tool page, resolved once its renderer is ready */
  function frame(d,stop){ return new Promise((res,rej)=>{
    const f=document.createElement('iframe'); f.className='render-frame'; f.setAttribute('aria-hidden','true'); f.tabIndex=-1; f.title='';
    f.src=L().toolPage(d.tool)+(d.draft?'?draft=':'?design=')+encodeURIComponent(d.id)+'&render=1';   // an unfinished story (1.23.0) or a saved design
    document.body.appendChild(f); const t0=Date.now();
    const tick=()=>{ if(stop.now){ f.remove(); return rej(STOP); }
      let r=null; try{ r=f.contentWindow&&f.contentWindow.Studio&&f.contentWindow.Studio.renderer; }catch(_){}
      if(r) return res({f,r});
      if(Date.now()-t0>(d.video?90000:30000)){ f.remove(); return rej(new Error('timeout')); }
      setTimeout(tick,120); };
    tick(); }); }
  /* every page of one design: [{blob,K}…]; max = the size the batch has stepped down to (never back up within one batch) */
  /* one video page: stop.now ends it, the screen stays on, and the browser asks before leaving */
  async function video(r,pg,stop,tell){
    const ac=new AbortController(), iv=setInterval(()=>{ if(stop.now) ac.abort(); },150), ask=e=>{ e.preventDefault(); e.returnValue=''; }; let lock=null;
    const wake=async()=>{ try{ if(document.visibilityState==='visible') lock=await navigator.wakeLock.request('screen'); }catch(_){} };
    window.addEventListener('beforeunload',ask); document.addEventListener('visibilitychange',wake); wake();
    try{ const v=await r.video(pg,{signal:ac.signal,onProgress:p=>tell(Math.max(0,Math.min(1,+(p&&p.pct!=null?p.pct:p)||0)))}); if(stop.now) throw STOP; return v; }
    catch(e){ if(stop.now||e===STOP) throw STOP; throw e; }
    finally{ clearInterval(iv); window.removeEventListener('beforeunload',ask); document.removeEventListener('visibilitychange',wake); if(lock) lock.release().catch(()=>{}); } }
  async function design(d,stop,max,onPage,o){
    let got; try{ got=await frame(d,stop); }catch(err){ if(err===STOP) throw err; return {error:'could not be opened'}; }
    const {f,r}=got;
    try{
      if(!r.ok) return {error:'could not be opened'};
      if(r.missing&&r.missing.length) return {error:d.draft?'has no photo yet':'has a photo missing'};
      const out=[];
      for(let pg=0;pg<r.pages;pg++){ if(stop.now) throw STOP; if(onPage) onPage(pg,r.pages,0);
        if(!(o&&o.still)&&r.kind&&r.video&&r.kind(pg)==='video'){ let v; try{ if(onPage) onPage(pg,r.pages,0,true); v=await video(r,pg,stop,p=>{ if(onPage) onPage(pg,r.pages,p,true); }); }catch(e){ if(e===STOP) throw e; console.warn('video',e); return {error:'could not be made into a video',video:true,why:e&&e.plain?e.message:'',out}; }
          if(!v||!v.blob) return {error:'could not be made into a video',video:true,out}; out.push({...v,kind:'video'}); continue; }
        const x=await r.page(pg,max); if(!x) return {error:'memory',out}; out.push({...x,kind:'image'}); max=x.K; if(o&&o.still) break; }
      return {out,W:r.W,H:r.H};
    } finally { f.remove(); }
  }
  const slug=s=>String(s||'').trim().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,60);
  const z2=n=>String(n).padStart(2,'0');
  function stampName(at){ const d=at, z=z2; return d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes()); }
  const plural=(n,w)=>n+' '+w+(n===1?'':'s');

  /* the files of one design: base.mp4, or base-01.png, base-02.mp4… */
  const names=(base,out)=>out.map((x,i)=>{ const v=x.kind==='video'; return new File([x.blob],(out.length>1?base+'-'+z2(i+1):base)+(v?'.mp4':'.png'),{type:v?'video/mp4':'image/png'}); });
  const isV=f=>/^video\//.test(f.type), words=files=>{ const v=files.filter(isV).length, p=files.length-v; return {v,p,all:[p?plural(p,'picture'):'',v?plural(v,'video'):''].filter(Boolean).join(' and '),one:v&&p?'files':v?(v>1?'videos':'video'):p>1?'pictures':'picture'}; };
  const uniqOf=set=>n=>{ let x=n, i=2; while(set.has(x.toLowerCase())) x=n+'-'+i++; set.add(x.toLowerCase()); return x; };
  const pack=async(files,at)=>{ const B=await window.Studio.lazy('batch'), z=await B.zip(files,at), v=words(files).v; return new File([z],((L().brand()||{}).id||'studio')+(v?'-files-':'-pictures-')+stampName(at)+'.zip',{type:'application/zip'}); };
  /* designs known to hold a video: made one after another behind the pill, so Saved stays usable; a phone gets one Save at the end, a computer its downloads */
  async function background(todo,ui,tpl){
    const J=await window.Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'}), n=todo.length, touch=matchMedia('(pointer:coarse)').matches;
    J.start({name:n>1?plural(n,'design'):todo[0].name,async run(tell,signal){
      const stop={get now(){ return signal.aborted; }}, files=[], skipped=[], uniq=uniqOf(new Set()); let used=0, why='';
      for(let i=0;i<n;i++){ const d=todo[i]; if(signal.aborted) throw new DOMException('Cancelled','AbortError');
        if(d.tool==='video'){ skipped.push('“'+d.name+'” is a video: open it to save the MP4'); continue; }
        let res; try{ res=await design(d,stop,used||0,(pg,k,p)=>tell((i+(pg+(p||0))/k)/n)); }catch(e){ if(e===STOP) throw new DOMException('Cancelled','AbortError'); throw e; }
        if(res.error){ why=why||res.why; skipped.push('“'+d.name+'” '+(res.error==='memory'?'needs more memory':res.error)); continue; }
        res.out.forEach(x=>{ if(x.K) used=used?Math.min(used,x.K):x.K; }); files.push(...names(uniq(slug(d.name)||'design'),res.out)); }
      if(!files.length) throw Object.assign(new Error(why||skipped.join(', ')+'.'),{plain:true});
      if(tpl) skipped.push(plural(tpl,'template')+' (no picture of their own)');
      const note=(files.length>1?words(files).all+' ready. ':'')+(skipped.length?'Not saved: '+skipped.join(', ')+'.':'');
      return {files:!touch&&files.length>1?[await pack(files,new Date())]:files,note}; }}).promise.then(()=>{},()=>{});
    if(ui.done) ui.done(n); }

  async function saveDesigns(list,ui){
    const {dialog,shareFiles,celebrate,haptic}=L();
    if(list.length>MAX){ ui.toast('Pick up to '+MAX+' designs at a time.'); return; }
    const tpl=list.filter(d=>d.kind==='template'), todo=list.filter(d=>d.kind!=='template');
    if(!todo.length){ ui.toast(tpl.length===1?'That is a template: open it to make a design, then save its picture.':'Those are templates: open one to make a design, then save its picture.'); return; }
    if(todo.some(d=>d.video&&d.tool!=='video')) return background(todo,ui,tpl.length);
    const touch=matchMedia('(pointer:coarse)').matches, what=L().devWord();
    const dl=dialog(`<div class="dlg-body bs-dlg"><h3 id="bsH">Saving ${plural(todo.length,'picture')}</h3>
      <div class="progress" id="bsProg"><div class="progress-bar" role="progressbar" aria-label="Saving" aria-valuemin="0" aria-valuemax="100" id="bsRole"><i id="bsBar"></i></div><span id="bsTxt" dir="auto">Getting ready…</span></div>
      <p class="small" id="bsNote" dir="auto" hidden></p>
      <button type="button" class="link bs-offer" id="bsOffer" hidden></button>
      <div class="dlg-actions"><button type="button" class="mini" id="bsCancel">Cancel</button><button type="button" class="btn" id="bsGo" hidden></button></div></div>`,'bs');
    dl.tabIndex=-1; dl.focus();
    const $=id=>dl.querySelector('#'+id), stop={now:false};
    const bar=(p,t)=>{ $('bsBar').style.width=Math.round(p*100)+'%'; $('bsRole').setAttribute('aria-valuenow',String(Math.round(p*100))); if(t) $('bsTxt').textContent=t; };
    let busy=true;
    const halt=()=>{ if(!busy) return; stop.now=true; $('bsCancel').disabled=true; $('bsTxt').textContent='Stopping…'; };
    $('bsCancel').onclick=()=>{ if(busy) halt(); else dl.close(); };
    dl.addEventListener('cancel',e=>{ if(busy){ e.preventDefault(); halt(); } });
    dl.addEventListener('close',()=>{ if(busy) stop.now=true; });
    const files=[], taken=new Set(), skipped=[], saved=[]; let used=0, W=0, H=0, at=new Date();
    const uniq=uniqOf(taken);
    try{
      for(let i=0;i<todo.length;i++){
        const d=todo[i], tag='Saving '+(i+1)+' of '+todo.length+'…';
        const why=d.skip||(d.tool==='video'?'is a video: open it to save the MP4':'');   // a video has no picture to draw: never open a frame for it
        if(why){ skipped.push('“'+(d.label||d.name)+'” '+why); continue; }
        bar(i/todo.length,tag);
        const res=await design(d,stop,used||0,(pg,n,p,vid)=>bar((i+(pg+(p||0))/n)/todo.length,vid?'Making your video'+(p?' '+Math.round(p*100)+'%':'…'):n>1?tag+' ('+(pg+1)+' of '+n+')':tag));
        if(res.error==='memory'){ busy=false; bar(0,''); $('bsProg').hidden=true; $('bsH').textContent='Not saved';
          $('bsNote').hidden=false; $('bsNote').textContent='Your '+what+' could not make the image. Close other apps or tabs and try again.'; $('bsCancel').textContent='Close'; $('bsCancel').disabled=false; return; }
        if(res.error){ skipped.push('“'+(d.label||d.name)+'” '+res.error); continue; }
        W=res.W; H=res.H; const base=uniq(slug(d.name)||'design');
        res.out.forEach(x=>{ if(x.K) used=used?Math.min(used,x.K):x.K; }); files.push(...names(base,res.out));
        saved.push(d);   // only what was drawn: skipped and failed ones are never offered for removal
      }
    }catch(err){ if(err===STOP){ busy=false; dl.close(); ui.toast('Stopped. Nothing was saved.'); return; }
      busy=false; $('bsProg').hidden=true; $('bsH').textContent='Not saved'; $('bsNote').hidden=false; $('bsNote').textContent='Something went wrong while making the pictures. Try again.'; $('bsCancel').textContent='Close'; $('bsCancel').disabled=false; return; }
    if(stop.now){ busy=false; dl.close(); ui.toast('Stopped. Nothing was saved.'); return; }
    busy=false; $('bsCancel').disabled=false;
    const small=used&&used<2?' This '+what+' was low on memory, so they are a little smaller ('+Math.round(W*used)+'×'+Math.round(H*used)+'). Close other tabs for full size.':'';
    const left=[tpl.length?plural(tpl.length,'template')+' skipped (templates have no picture of their own).':'',skipped.length?'Not saved: '+skipped.join(', ')+'.':''].filter(Boolean).join(' ');
    const n=files.length, W2=words(files), pics=W2.all;
    const finish=(title,txt)=>{ $('bsProg').hidden=true; $('bsH').textContent=title; $('bsNote').hidden=false; $('bsNote').textContent=[txt+small,left].filter(Boolean).join(' ');
      $('bsGo').hidden=true; $('bsCancel').hidden=false; $('bsCancel').textContent='Done'; $('bsCancel').className='btn'; celebrate(); if(ui.done) ui.done(n);
      if(ui.offer&&saved.length) offer(); };
    /* the tidy-up offer: tap it, then confirm (the dialog turns into the question; Keep closes, nothing changes) */
    const offer=()=>{ const o=ui.offer, k=saved.length, b=$('bsOffer'); b.textContent=o.label(k); b.hidden=false;
      b.onclick=()=>{ haptic('tick'); b.hidden=true; $('bsH').textContent=o.title(k); $('bsNote').textContent=o.note(k);
        $('bsCancel').textContent=o.no(k); $('bsCancel').className='mini'; $('bsCancel').onclick=()=>dl.close();
        $('bsGo').hidden=false; $('bsGo').textContent=o.yes; $('bsGo').className='btn danger';
        $('bsGo').onclick=()=>{ dl.close(); o.run(saved.slice()); }; $('bsCancel').focus({preventScroll:true}); }; };
    if(!n){ $('bsProg').hidden=true; $('bsH').textContent='Nothing saved'; $('bsNote').hidden=false; $('bsNote').textContent=left; $('bsCancel').textContent='Close'; return; }
    bar(1,'Done');
    /* a phone: one share sheet with every picture; it needs a fresh tap if the drawing took too long, so ask for one then */
    if(touch&&navigator.canShare&&navigator.canShare({files})){
      const share=async()=>{ const r=await shareFiles(files);
        if(r===false){ await L().downloadFiles(files); finish('Saved!',L().downNote(n)); return true; }   // more than the share sheet takes
        if(r==='shared'){ finish('Saved!',W2.v?'Choose Save if you haven’t yet. Everything is full quality.':'Choose “'+(n===1?'Save Image':'Save '+n+' Images')+'” if you haven’t yet. Every picture is full quality.'); return true; }
        $('bsProg').hidden=true; $('bsH').textContent='Ready!'; $('bsNote').hidden=false;
        $('bsNote').textContent=(r==='cancelled'?'Not saved yet. ':'')+'Tap Save to Photos to put your '+pics+' in your photos.'+small;
        $('bsGo').hidden=false; $('bsGo').textContent='Save to Photos'; $('bsCancel').textContent='Close'; return false; };
      $('bsGo').onclick=()=>{ haptic('tick'); share(); };
      await share(); return;
    }
    /* a computer: several pictures come as one ZIP (browsers stop a page that downloads many files at once) */
    const down=(blob,name)=>{ const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ a.remove(); URL.revokeObjectURL(url); },60000); };
    if(n>1){ let zip=null; try{ bar(1,'Packing '+pics+' into one ZIP…'); zip=await pack(files,at); }catch(_){ zip=null; }
      if(zip){ const name=zip.name; down(zip,name); finish('Saved!','Your '+pics+' are in your downloads in one ZIP ('+name+').'); return; } }
    for(const f of files){ down(f,f.name); await new Promise(r=>setTimeout(r,250)); }
    finish('Saved!',n>1?'Your '+pics+' are in your downloads.':'Your '+W2.one+' is in your downloads.');
  }
  window.StudioRender={design,saveDesigns,names,words,STOP,MAX};
})();
