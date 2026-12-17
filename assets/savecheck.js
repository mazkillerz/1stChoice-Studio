/* 2.67.0 (save round): Settings → Check team saving. Runs the steps a team save needs, one by one, and says in words what works:
   connection, sign-in, team, reading the team's designs, sending a tiny test picture (then removing it), what waits on this device.
   "Copy report" puts the results, this device and the last team saves (studio:savelog, written by teamSend in studio.js) on the
   clipboard, so a teammate can send it to the owner. Brand-agnostic; nothing here changes a design. Lazy: Studio.lazy('savecheck').
   3.45.1 (save rebuild): one more step sends a test photo that was kept on this device first (IndexedDB), the way a saved design's
   photo is sent (that is what failed on iPhone with "No content provided"), and a folded "Save log" lists the last 30 saves on this
   device: device, browser, picture size, each file sent (size, type, tries) and the result or the error. */
(function(){
const LOG='studio:savelog';
function readLog(){ try{ return JSON.parse(localStorage.getItem(LOG)||'[]')||[]; }catch(_){ return []; } }
function device(){ try{ if(window.Studio&&Studio.lab&&Studio.lab.devInfo) return Studio.lab.devInfo(); }catch(_){}   // 3.45.1: the same words as the save log
  const u=navigator.userAgent||''; const ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);
  const v=(/OS (\d+)[_.](\d+)/.exec(u)||[])[1]; const and=/Android (\d+)/.exec(u);
  const app=(matchMedia('(display-mode: standalone)').matches||navigator.standalone)?'home-screen app':'browser';
  return (ios?'iPhone/iPad iOS '+(v||'?'):and?'Android '+and[1]:/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'Other')+' · '+(/CriOS|Chrome/.test(u)&&!/Edg/.test(u)?'Chrome':/FxiOS|Firefox/.test(u)?'Firefox':/Safari/.test(u)?'Safari':'browser')+' · '+app; }
const when=t=>{ const d=new Date(t); return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' '+d.toTimeString().slice(0,5); };
const secs=ms=>ms==null?'':Math.round(ms/100)/10+' s';
/* one save in words: [headline, details...] */
function logLines(x){ const head=when(x.at)+' · '+(x.tool||'')+(x.job?' · '+x.job:'')+' · '+(x.res||'')+(x.ms!=null?' · '+secs(x.ms):''), out=[head];
  if(x.dev) out.push(x.dev+(x.online===false?' · offline':'')+(x.persist===false?' · storage not kept':''));
  if(x.size) out.push('Picture '+x.size+(x.scale&&x.scale<2?' (smaller: low memory)':'')+(x.kb!=null?' · '+(x.kb>=1024?Math.round(x.kb/102.4)/10+' MB':x.kb+' kB'):'')+(x.pages>1?' · '+x.pages+' pages':''));
  (x.files||[]).forEach(f=>out.push((f.ok?'Sent ':'Not sent ')+(f.f||'file')+' · '+(f.kb!=null?f.kb+' kB':'?')+' '+String(f.type||'').replace(/^\w+\//,'')+(f.how?' · '+f.how:'')+(f.tries>1?' · '+f.tries+' tries':'')+(f.raw?' · raw bytes':'')+(f.ms!=null?' · '+secs(f.ms):'')+(f.err?' · '+f.err:'')+(f.notes&&f.notes.length?' · ('+f.notes.join(', ')+')':'')));
  if(x.step&&!/^(saved|updated|made)$/.test(x.res||'')) out.push('Last step: '+x.step);
  if(x.err) out.push('Said: '+x.err);
  if(x.code||x.raw) out.push('Technical: '+[x.code,x.raw].filter(Boolean).join(' · ').slice(0,300));
  return out; }
/* a tiny test photo, kept on this device first and read back, like the photo of a saved design */
function probe(){ return new Promise((res,rej)=>{ const W=96, cv=document.createElement('canvas'); cv.width=cv.height=W; const x=cv.getContext('2d');
  for(let i=0;i<W;i+=8) for(let j=0;j<W;j+=8){ x.fillStyle='hsl('+((i*5+j*11)%360)+',55%,'+(35+(i*j)%45)+'%)'; x.fillRect(i,j,8,8); }
  cv.toBlob(b=>{ cv.width=cv.height=0; b&&b.size?res(b):rej(new Error('This device could not make a test photo')); },'image/jpeg',.9); }); }
async function keptProbe(C,brand,idb){ const K='savecheck:probe'; const b=await probe(); await idb.put(K,b);
  try{ const back=await idb.get(K); if(!back||!back.size) throw new Error('This device could not keep a test photo (its storage may be full)');
    return await C.checkUpload(brand,{blob:back}); }
  finally{ try{ await idb.del(K); }catch(_){} } }
async function timed(fn,ms){ const a=performance.now(); let t=0; try{ const v=await Promise.race([fn(),new Promise((_,r)=>{ t=setTimeout(()=>r(Object.assign(new Error('No answer after '+Math.round(ms/1000)+' s'),{slow:true})),ms); })]); return {ok:true,v,ms:Math.round(performance.now()-a)}; }
  catch(e){ return {ok:false,err:e&&e.message||String(e),ms:Math.round(performance.now()-a)}; } finally{ clearTimeout(t); } }
function open(o){
  const {brand,cloud,dialog,esc,devWord,version}=o, dev=devWord();
  const steps=[['net','Connection'],['sign','Signed in to the team'],['team','On the team list'],['read','Reading the team’s designs'],['send','Sending a test picture'],['kept','Sending a photo kept on this '+dev],['wait','Waiting on this '+dev]];
  const log=readLog();
  const d=dialog(`<div class="dlg-body sc"><div class="lib-head"><h3 id="scH">Check team saving</h3><button type="button" class="mini" data-x>Done</button></div>
    <p class="small">Tries each step a team save needs. It sends a tiny test picture and removes it again; your designs are not touched.</p>
    <ul class="sc-list">${steps.map(([k,t])=>`<li data-k="${k}"><span class="sc-ic" aria-hidden="true"><span class="spin"></span></span><span class="sc-t" dir="auto"><b>${esc(t)}</b><small>Checking…</small></span></li>`).join('')}</ul>
    <p class="small sc-sum" id="scSum" role="status"></p>
    <details class="sc-log" id="scLog"><summary>Save log${log.length?' ('+log.length+')':''}</summary>
      ${log.length?`<ol class="sc-log-list">${log.map(x=>{ const l=logLines(x); return `<li data-res="${esc(/fail|not sent/.test(x.res||'')?'bad':/kept/.test(x.res||'')?'kept':'ok')}"><b dir="auto">${esc(l[0])}</b>${l.slice(1).map(t=>`<small dir="auto">${esc(t)}</small>`).join('')}</li>`; }).join('')}</ol>`:'<p class="small">No saves on this '+esc(dev)+' yet.</p>'}
    </details>
    <div class="dlg-actions"><button type="button" class="mini" id="scAgain" disabled>Check again</button><button type="button" class="btn" id="scCopy">Copy report</button></div></div>`,'sc-dlg');
  d.setAttribute('aria-labelledby','scH'); d.tabIndex=-1; d.focus();
  const res={};
  const OK='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
  const NO='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  const set=(k,state,txt)=>{ res[k]={state,txt}; const li=d.querySelector(`[data-k="${k}"]`); if(!li) return; li.dataset.state=state;
    li.querySelector('.sc-ic').innerHTML=state==='run'?'<span class="spin"></span>':state==='ok'?OK:state==='skip'?'–':NO; li.querySelector('small').textContent=txt; };
  async function run(){ d.querySelector('#scAgain').disabled=true; d.querySelector('#scSum').textContent='';
    steps.forEach(([k])=>set(k,'run','Checking…'));
    const online=navigator.onLine!==false; set('net',online?'ok':'bad',online?'This '+dev+' is online':'This '+dev+' is offline. Saves wait on it until the connection is back.');
    let C=null; try{ C=await cloud(); }catch(e){ set('sign','bad','Studio’s team code did not load: '+(e&&e.message||e)); }
    let ses=null; if(C){ const r=await timed(()=>C.session(),25000); ses=r.ok&&r.v; set('sign',ses?'ok':'bad',ses?'Yes ('+r.ms+' ms)'+(C._lockSkips&&C._lockSkips()?' · a sign-in lock was skipped '+C._lockSkips()+'×':''):r.ok?'Not signed in. Tap Account in Settings to sign in.':'Could not check: '+r.err); }
    if(ses){ const r=await timed(()=>(C.checkMember||C.isMember)(),25000); set('team',r.ok&&r.v?'ok':'bad',r.ok?(r.v?'Yes ('+r.ms+' ms)':'This login is not on the team list. Ask the owner.'):'Could not check: '+r.err);
      const rd=await timed(()=>C.designs(brand),30000); set('read',rd.ok?'ok':'bad',rd.ok?rd.v.length+(rd.v.length===1?' saved design (':' saved designs (')+rd.ms+' ms)':'Could not read them: '+rd.err);
      if(C.checkUpload){ const up=await timed(()=>C.checkUpload(brand),90000); set('send',up.ok?'ok':'bad',up.ok?'Sent and removed ('+up.ms+' ms'+(up.v&&up.v.kbps?', about '+up.v.kbps+' kB/s':'')+')':'Could not send it: '+up.err);
        if(o.idb){ const kp=await timed(()=>keptProbe(C,brand,o.idb),90000); set('kept',kp.ok?'ok':'bad',kp.ok?'Sent and removed ('+kp.ms+' ms'+(kp.v&&kp.v.arrived==='ok'?', arrived in full':'')+')':'Could not send it: '+kp.err); }
        else set('kept','skip','Not available here'); }
      else { set('send','skip','Not available here'); set('kept','skip','Not available here'); } }
    else { ['team','read','send','kept'].forEach(k=>set(k,'skip','Needs the sign-in first')); }
    const w=(o.waiting&&o.waiting())||[]; set('wait',w.length?'bad':'ok',w.length?w.length+' not sent yet: '+w.map(x=>'“'+(x.name||'Untitled')+'”'+(x.err?' ('+x.err+')':'')).join(', '):'Nothing waiting');
    const bad=Object.values(res).filter(x=>x.state==='bad').length;
    d.querySelector('#scSum').textContent=bad?'Something above needs a look. Copy the report and send it to the owner.':'Everything works. Team saves should go through on this '+dev+'.';
    d.querySelector('#scAgain').disabled=false; }
  function report(){ const L=[]; L.push('Studio '+version+' · team save check · '+when(Date.now())); L.push(device()+(navigator.onLine===false?' · offline':''));
    steps.forEach(([k,t])=>{ const r=res[k]||{}; L.push((r.state==='ok'?'OK  ':r.state==='skip'?'--  ':'NO  ')+t+': '+(r.txt||'')); });
    const log=readLog().slice(0,15); if(log.length){ L.push(''); L.push('Last saves on this '+dev+':'); log.forEach(x=>{ const l=logLines(x); L.push(l[0]); l.slice(1).forEach(t=>L.push('   '+t)); }); }
    return L.join('\n'); }
  d.querySelector('[data-x]').onclick=()=>d.close();
  d.querySelector('#scAgain').onclick=run;
  d.querySelector('#scCopy').onclick=async()=>{ const t=report(); let ok=false; try{ await navigator.clipboard.writeText(t); ok=true; }catch(_){}
    if(!ok){ const ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.cssText='position:fixed;left:-9999px'; d.appendChild(ta); ta.select(); try{ ok=document.execCommand('copy'); }catch(_){} ta.remove(); }
    d.querySelector('#scSum').textContent=ok?'Report copied. Paste it in a message to the owner.':'Could not copy here. Take a screenshot of this list instead.'; };
  run();
  return {dialog:d,report};
}
window.StudioSaveCheck={open,readLog,device};
})();
