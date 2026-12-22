/* bc-work: Move to… One sheet for every "put this somewhere else" in Studio: a design's menu (boards included), Saved's select bar, a series
   page and the team cards on Templates. Two sections: Folder (a design has exactly one) and Series (optional; None takes it out). One tap
   moves and the sheet closes; the toast has Undo, which puts every design back exactly as it was. Lazy (Studio.lazy('moveto')).
   StudioMoveto.open(list, ctx) → true when something moved. ctx = {esc, icons, dialog, toast, haptic, folders:[name], series:[{id,name}],
   folderOf(d), toFolder(d,name), toSeries(d,id|null), snap(d), restore(d,snap), done()} */
(function(){
'use strict';
const n=(l,w)=>l.length+' '+w+(l.length===1?'':'s');
function open(list,c){ return new Promise(res=>{
  const esc=c.esc, one=list.length===1, same=f=>{ const v=f(list[0]); return list.every(d=>f(d)===v)?v:undefined; };
  const inF=same(c.folderOf), inS=same(d=>d.series_id||null), anyS=list.some(d=>d.series_id);
  const chip=(k,v,label,on)=>`<button type="button" class="chip mv-to" dir="auto" data-mv="${k}" data-v="${esc(v)}" aria-pressed="${on}">${on?c.icons.check:''}<span>${esc(label)}</span></button>`;
  const d=c.dialog(`<div class="dlg-body mv-dlg"><h3 dir="auto">Move ${one?'“'+esc(list[0].name)+'”':n(list,'design')} to…</h3>
    <div class="tb-field"><span class="lbl">Folder</span><div class="chips" id="mvFolders">${c.folders.map(f=>chip('f',f,f,inF===f)).join('')}</div></div>
    ${c.series.length?`<div class="tb-field"><span class="lbl">Series</span><div class="chips" id="mvSeries">${anyS||one?chip('s','','None',inS===null):''}${c.series.map(s=>chip('s',s.id,s.name,inS===s.id)).join('')}</div></div>`:''}
    <div class="status" id="mvSt" role="status"></div><button type="button" class="link" id="mvX">Cancel</button></div>`,'mv-dlgw');
  let moved=false; const st=t=>{ d.querySelector('#mvSt').textContent=t; }, busy=on=>d.querySelectorAll('button').forEach(b=>{ b.disabled=on; });
  d.addEventListener('close',()=>res(moved)); d.querySelector('#mvX').onclick=()=>d.close();
  const undo=was=>async()=>{ let k=0; try{ for(const [x,s] of was){ await c.restore(x,s); k++; } c.toast('Put back.'); }catch(err){ c.toast((k?k+' put back, then: ':'')+(err.message||'Could not put it back.')); } c.done(); };
  d.addEventListener('click',async e=>{ const b=e.target.closest('[data-mv]'); if(!b) return; const v=b.dataset.v, isF=b.dataset.mv==='f', label=b.textContent.trim();
    const todo=list.filter(x=>isF?c.folderOf(x)!==v:(x.series_id||'')!==v); if(!todo.length){ d.close(); return; }
    c.haptic('tick'); busy(true); const was=[]; let k=0;
    try{ for(const x of todo){ st(todo.length>1?'Moving '+(k+1)+' of '+todo.length+'…':'Moving…'); was.push([x,c.snap(x)]); if(isF) await c.toFolder(x,v); else await c.toSeries(x,v||null); k++; }
      moved=true; d.close(); const what=todo.length===1?'“'+todo[0].name+'”':n(todo,'design');
      c.toast(isF?'Moved '+what+' to “'+label+'”.':v?'Added '+what+' to “'+label+'”.':'Took '+what+' out of the series.',undo(was)); c.done(); }
    catch(err){ if(k) moved=true; busy(false); st((k?k+' moved, then: ':'')+(err.message||'Could not move it. Try again.')); if(k) c.done(); } });
}); }
window.StudioMoveto={open};
})();
