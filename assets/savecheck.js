/* 2.67.0 (save round): Settings → Check team saving. Runs the steps a team save needs, one by one, and says in words what works:
   connection, sign-in, team, reading the team's designs, sending a tiny test picture (then removing it), what waits on this device.
   "Copy report" puts the results, this device and the last team saves (studio:savelog, written by teamSend in studio.js) on the
   clipboard, so a teammate can send it to the owner. Brand-agnostic; nothing here changes a design. Lazy: Studio.lazy('savecheck'). */
(function(){
const LOG='studio:savelog';
function readLog(){ try{ return JSON.parse(localStorage.getItem(LOG)||'[]')||[]; }catch(_){ return []; } }
function device(){ const u=navigator.userAgent||''; const ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);
  const v=(/OS (\d+)[_.](\d+)/.exec(u)||[])[1]; const and=/Android (\d+)/.exec(u);
  const app=(matchMedia('(display-mode: standalone)').matches||navigator.standalone)?'home-screen app':'browser';
  return (ios?'iPhone/iPad iOS '+(v||'?'):and?'Android '+and[1]:/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'Other')+' · '+(/CriOS|Chrome/.test(u)&&!/Edg/.test(u)?'Chrome':/FxiOS|Firefox/.test(u)?'Firefox':/Safari/.test(u)?'Safari':'browser')+' · '+app; }
const when=t=>{ const d=new Date(t); return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' '+d.toTimeString().slice(0,5); };
async function timed(fn,ms){ const a=performance.now(); let t=0; try{ const v=await Promise.race([fn(),new Promise((_,r)=>{ t=setTimeout(()=>r(Object.assign(new Error('No answer after '+Math.round(ms/1000)+' s'),{slow:true})),ms); })]); return {ok:true,v,ms:Math.round(performance.now()-a)}; }
  catch(e){ return {ok:false,err:e&&e.message||String(e),ms:Math.round(performance.now()-a)}; } finally{ clearTimeout(t); } }
function open(o){
  const {brand,cloud,dialog,esc,devWord,version}=o, dev=devWord();
  const steps=[['net','Connection'],['sign','Signed in to the team'],['team','On the team list'],['read','Reading the team’s designs'],['send','Sending a test picture'],['wait','Waiting on this '+dev]];
  const d=dialog(`<div class="dlg-body sc"><div class="lib-head"><h3 id="scH">Check team saving</h3><button type="button" class="mini" data-x>Done</button></div>
    <p class="small">Tries each step a team save needs. It sends a tiny test picture and removes it again; your designs are not touched.</p>
    <ul class="sc-list">${steps.map(([k,t])=>`<li data-k="${k}"><span class="sc-ic" aria-hidden="true"><span class="spin"></span></span><span class="sc-t" dir="auto"><b>${esc(t)}</b><small>Checking…</small></span></li>`).join('')}</ul>
    <p class="small sc-sum" id="scSum" role="status"></p>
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
      if(C.checkUpload){ const up=await timed(()=>C.checkUpload(brand),90000); set('send',up.ok?'ok':'bad',up.ok?'Sent and removed ('+up.ms+' ms'+(up.v&&up.v.kbps?', about '+up.v.kbps+' kB/s':'')+')':'Could not send it: '+up.err); }
      else set('send','skip','Not available here'); }
    else { ['team','read','send'].forEach(k=>set(k,'skip','Needs the sign-in first')); }
    const w=(o.waiting&&o.waiting())||[]; set('wait',w.length?'bad':'ok',w.length?w.length+' not sent yet: '+w.map(x=>'“'+(x.name||'Untitled')+'”'+(x.err?' ('+x.err+')':'')).join(', '):'Nothing waiting');
    const bad=Object.values(res).filter(x=>x.state==='bad').length;
    d.querySelector('#scSum').textContent=bad?'Something above needs a look. Copy the report and send it to the owner.':'Everything works. Team saves should go through on this '+dev+'.';
    d.querySelector('#scAgain').disabled=false; }
  function report(){ const L=[]; L.push('Studio '+version+' · team save check · '+when(Date.now())); L.push(device()+(navigator.onLine===false?' · offline':''));
    steps.forEach(([k,t])=>{ const r=res[k]||{}; L.push((r.state==='ok'?'OK  ':r.state==='skip'?'--  ':'NO  ')+t+': '+(r.txt||'')); });
    const log=readLog().slice(0,12); if(log.length){ L.push(''); L.push('Last team saves on this '+dev+':'); log.forEach(x=>L.push(when(x.at)+' · '+(x.tool||'')+' · '+(x.res||'')+(x.ms!=null?' · '+Math.round(x.ms/100)/10+' s':'')+(x.step?' · last step '+x.step:'')+(x.err?' · '+x.err:''))); }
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
