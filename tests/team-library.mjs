/* Studio 3.28.0: tidy the Team assets library. (1) Select several: Select → tap tiles (or Select all) → Folder moves them all,
   Remove takes them all out (designs keep them); ✕, Escape and the phone's Back end selecting and keep the library open.
   (2) Already in the library: adding a picture that is already there says so in Details ("“Name” looks the same") with
   Show it (library) / Use that one (from a design) / Skip this one (several pictures); Add for the team still adds it anyway.
   It is found from the cut-out's own preview (a 64-bit difference hash + shape + colour), also when the hashes are not cached yet
   (the library's previews are downloaded, only the ones with the same shape).
   Phone 390×844 touch (light + dark), 360 wide, desktop 1280×800. Server on :8080 (or BASE=...). Exit code 1 on any FAIL. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const stub=fs.readFileSync(new URL('fixtures/cutout-pro-stub.js',import.meta.url),'utf8');
const TMP=(process.env.TMPDIR||'/tmp')+'/team-library'; fs.mkdirSync(TMP,{recursive:true});
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,240)+')':'')); };
const t0=Date.now(), b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n')[0]); process.exit(1); });
async function mk(vp,theme){
  const ctx=await b.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:1,isMobile:!!vp.touch,hasTouch:!!vp.touch,serviceWorkers:'block',colorScheme:theme||'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.route(/assets\/cutout-pro\.js/,r=>r.fulfill({contentType:'application/javascript',body:stub}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); const N=vp.name+(theme==='dark'?' dark':'')+': ';
  pg.on('pageerror',e=>errs.push(N+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource|ERR_|navigator\.vibrate/.test(m.text())) errs.push(N+m.text()); });
  return {ctx,pg,N};
}
/* the pictures, drawn in the page and written to files (no words in them) */
const DRAW={
  ring:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#0a7d3b";x.beginPath();x.roundRect(60,60,w-120,h-120,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(w/2,h/2,60,0,7);x.fill();',
  ringRed:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#d02020";x.beginPath();x.roundRect(60,60,w-120,h-120,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(w/2,h/2,60,0,7);x.fill();',
  badge:'x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#2040d0";x.fillRect(50,50,200,200);x.fillStyle="#f0c020";x.beginPath();x.arc(150,150,50,0,7);x.fill();',
  cup:'x.clearRect(0,0,w,h);x.fillStyle="#111";x.beginPath();x.roundRect(80,90,220,220,[0,0,60,60]);x.fill();x.lineWidth=36;x.strokeStyle="#111";x.beginPath();x.arc(310,180,50,-1.57,1.57);x.stroke();',
  star:'x.clearRect(0,0,w,h);x.fillStyle="#e8590c";x.beginPath();for(let i=0;i<10;i++){const r=i%2?60:150,a=i*Math.PI/5-Math.PI/2;x.lineTo(200+r*Math.cos(a),200+r*Math.sin(a));}x.fill();',
  leaf:'x.clearRect(0,0,w,h);x.fillStyle="#2b8a3e";x.beginPath();x.ellipse(200,150,170,80,.4,0,7);x.fill();'
};
const SIZE={ring:[600,400],ringRed:[600,400],badge:[300,300],cup:[400,400],star:[400,400],leaf:[400,300]};
async function files(pg){ const out={};
  for(const [k,src] of Object.entries(DRAW)){ const [w,h]=SIZE[k];
    const b64=await pg.evaluate(([w,h,src])=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); new Function('x','w','h',src)(x,w,h); return c.toDataURL('image/png').split(',')[1]; },[w,h,src]);
    out[k]=TMP+'/'+k+'.png'; fs.writeFileSync(out[k],Buffer.from(b64,'base64')); }
  return out; }
/* seed the library straight through the fake cloud (these four are never added again, so no fingerprint is needed) */
async function seed(pg){
  return pg.evaluate(async D=>{ const mk=(src,w,h,s)=>new Promise(r=>{ const c=document.createElement('canvas'); c.width=Math.round(w*s); c.height=Math.round(h*s); const x=c.getContext('2d'); x.scale(s,s); new Function('x','w','h',src)(x,w,h); c.toBlob(r,'image/png'); });
    const out={}; for(const [k,f] of [['cup','Icons'],['star',null],['leaf',null],['badge2','Logos']]){ const src=D[k==='badge2'?'badge':k], wh=k==='badge2'?[300,300]:k==='leaf'?[400,300]:[400,400];
      const row=await StudioCloud.saveTeamAsset({brand:'1stchoice',name:'Test '+k,tags:[],folder:f,blob:await mk(src,wh[0],wh[1],1),prevBlob:await mk(src,wh[0],wh[1],.64),w:wh[0],h:wh[1]}); out[k]=row.id; }
    return out; },DRAW); }
const open=(pg,mode)=>pg.evaluate(async mode=>{ window.__picked=null; const T=await Studio.lazy('teamassets',{css:true,global:'StudioTeamAssets'}); T.open({brand:'1stchoice',mode,onPick:r=>{ window.__picked=r; }}); },mode);
const rowsIn=pg=>pg.evaluate(async()=>(await StudioCloud.teamAssets('1stchoice')).map(r=>({id:r.id,name:r.name,folder:r.folder||null})));
const title=pg=>pg.evaluate(()=>document.getElementById('taTitle').textContent.trim());
const settled=pg=>pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity),null,{timeout:3000}).catch(()=>{});
const toastTxt=pg=>pg.evaluate(()=>[...document.querySelectorAll('.ta-toast')].map(t=>t.textContent).join(' | '));
/* the add flow up to Details, then wait until the "already in the library" check has finished */
async function toDetails(pg,tap,f,name){
  await pg.evaluate(()=>{ document.getElementById('taFile').value=''; });   /* like the Add button: the same file again must fire a change */
  await pg.setInputFiles('#taFile',Array.isArray(f)?f:[f]); await pg.waitForSelector('#taNext:not([disabled])',{timeout:15000});
  await tap('#taNext'); await pg.waitForSelector('#taAN',{timeout:8000}); if(name!=null) await pg.fill('#taAN',name);
  await pg.waitForSelector('#taDup[data-dup]',{state:'attached',timeout:12000}).catch(()=>{});
  return pg.evaluate(()=>{ const e=document.getElementById('taDup'); const b=e&&e.querySelector('[data-dupuse]');
    return e?{done:e.dataset.dup||'',shown:!e.hidden&&e.getBoundingClientRect().height>0,text:e.textContent.replace(/\s+/g,' ').trim(),btn:b?b.textContent.trim():'',id:b?b.dataset.dupuse:''}:null; }); }
async function addNow(pg,tap){ const n=(await rowsIn(pg)).length; await tap('#taGo'); await pg.waitForFunction(n=>StudioCloud.teamAssets('1stchoice').then(r=>r.length>n),n,{timeout:12000,polling:200}).catch(()=>{}); await pg.waitForTimeout(400); }

for(const vp of [{name:'phone',width:390,height:844,touch:true},{name:'desktop',width:1280,height:800}]){
  for(const theme of vp.touch?['light','dark']:['light']){
    const {ctx,pg,N}=await mk(vp,theme), main=vp.touch&&theme==='light';
    const tap=s=>vp.touch?pg.tap(s):pg.click(s);
    await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio&&Studio.lazy,null,{timeout:20000}); await pg.waitForTimeout(600);
    const F=await files(pg), ids=await seed(pg);
    ok(N+'four pictures in the library to start',Object.values(ids).every(Boolean),ids);
    await open(pg,'manage'); await pg.waitForSelector('.ta-dlg .ta-tile',{timeout:10000}); await settled(pg);

    /* ---- 1. Select several ---- */
    const selBtn=await pg.evaluate(()=>{ const b=document.querySelector('.ta-dlg [data-select]'); if(!b) return null; const r=b.getBoundingClientRect(); return {txt:b.textContent.trim(),h:Math.round(r.height),w:Math.round(r.width),shown:r.height>0}; });
    ok(N+'the library has a Select button next to Sort (≥ 44px tall)',!!selBtn&&selBtn.shown&&selBtn.txt==='Select'&&selBtn.h>=44,selBtn);
    await tap('.ta-dlg [data-select]'); await settled(pg);
    const s0=await pg.evaluate(()=>{ const d=document.querySelector('.ta-dlg'), bar=document.getElementById('taSelBar'), vis=e=>!!e&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden';
      return {on:d.classList.contains('ta-selecting'),bar:vis(bar),add:vis(d.querySelector('.ta-addbtn')),sort:vis(d.querySelector('[data-sort]')),more:[...d.querySelectorAll('.ta-more')].some(vis),
        dis:[...bar.querySelectorAll('button')].map(x=>x.disabled),x:d.querySelector('.ta-bar [data-back]').getAttribute('aria-label'),btn:d.querySelector('[data-select]').textContent.trim()}; });
    ok(N+'Select: the title asks for assets, Add / Sort / ⋯ step aside, ✕ stops selecting',s0.on&&(await title(pg))==='Select assets'&&!s0.add&&!s0.sort&&!s0.more&&s0.x==='Stop selecting'&&s0.btn==='Select all',s0);
    ok(N+'the bar shows Folder and Remove, both off until something is ticked',s0.bar&&s0.dis.length===2&&s0.dis.every(Boolean),s0);
    await tap(`.ta-tile[data-id="${ids.star}"] .ta-pic`); await tap(`.ta-tile[data-id="${ids.leaf}"] .ta-pic`); await pg.waitForTimeout(150);
    const s1=await pg.evaluate(ids=>{ const t=id=>document.querySelector(`.ta-tile[data-id="${id}"]`); return {star:t(ids.star).classList.contains('picked'),aria:t(ids.leaf).querySelector('.ta-pic').getAttribute('aria-checked'),role:t(ids.leaf).querySelector('.ta-pic').getAttribute('role'),cup:t(ids.cup).classList.contains('picked'),
      dis:[...document.querySelectorAll('#taSelBar button')].map(x=>x.disabled),ring:getComputedStyle(t(ids.star).querySelector('.ta-pic')).boxShadow}; },ids);
    ok(N+'tapping tiles ticks them (role checkbox, aria-checked) and wakes the bar',(await title(pg))==='2 selected'&&s1.star&&s1.aria==='true'&&s1.role==='checkbox'&&!s1.cup&&s1.dis.every(x=>!x),s1);
    ok(N+'a ticked tile looks different (accent ring)',/rgb/.test(s1.ring)&&s1.ring!=='none',s1.ring);
    if(main){
      await tap(`.ta-tile[data-id="${ids.star}"] .ta-pic`); await pg.waitForTimeout(100); const one=await title(pg);
      await tap(`.ta-tile[data-id="${ids.star}"] .ta-pic`); await pg.waitForTimeout(100);
      ok(N+'a second tap unticks it',one==='1 selected'&&(await title(pg))==='2 selected',one);
      await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(100); const all=await title(pg), lbl=await pg.textContent('.ta-dlg [data-select]');
      await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(100);
      ok(N+'Select all ticks every shown asset, then Clear unticks them',all==='4 selected'&&lbl.trim()==='Clear'&&(await title(pg))==='Select assets'&&(await pg.locator('.ta-tile.picked').count())===0,{all,lbl});
      /* a folder filter: Select all only takes what is shown */
      await pg.evaluate(()=>document.querySelector('.ta-dlg [data-folder="Logos"]')?.click()); await pg.waitForTimeout(150);
      await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(100); const inF=await title(pg);
      await tap('.ta-dlg [data-select]'); await pg.evaluate(()=>document.querySelector('.ta-dlg [data-folder=""]')?.click()); await pg.waitForTimeout(150);
      ok(N+'with a folder chosen, Select all takes only that folder',inF==='1 selected',inF);
      await tap(`.ta-tile[data-id="${ids.star}"] .ta-pic`); await tap(`.ta-tile[data-id="${ids.leaf}"] .ta-pic`); await pg.waitForTimeout(100);
    }
    /* Folder: move both into Logos */
    await tap('#taSelBar [data-selfolder]'); await pg.waitForSelector('.ta-move-dlg[open] #taMGo',{timeout:5000}); await settled(pg);
    const mv=await pg.evaluate(()=>{ const d=document.querySelector('.ta-move-dlg'); return {h:d.querySelector('h3').textContent.trim(),chips:[...d.querySelectorAll('.ta-fchips button')].map(c=>c.textContent.trim()),go:d.querySelector('#taMGo').textContent.trim()}; });
    ok(N+'Folder asks where to (No folder, the folders, New folder)',mv.h==='Move 2 assets to'&&mv.chips.includes('No folder')&&mv.chips.includes('Logos')&&mv.chips.includes('Icons')&&mv.chips.some(c=>/New folder/.test(c))&&mv.go==='Move',mv);
    await tap('.ta-move-dlg [data-f="Logos"]'); await tap('#taMGo');
    await pg.waitForFunction(()=>!document.querySelector('.ta-move-dlg[open]'),null,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(300);
    const after=await rowsIn(pg), moved=after.filter(r=>r.id===ids.star||r.id===ids.leaf);
    ok(N+'Move puts both in the folder, ends selecting and says so',moved.length===2&&moved.every(r=>r.folder==='Logos')&&!(await pg.evaluate(()=>document.querySelector('.ta-dlg').classList.contains('ta-selecting')))&&/Moved 2 assets to “Logos”/.test(await toastTxt(pg)),{moved,toast:await toastTxt(pg)});
    ok(N+'the library is still open, with its title back',(await pg.locator('.ta-dlg[open]').count())===1&&(await title(pg))==='Team assets');
    /* Remove two */
    await tap('.ta-dlg [data-select]'); await tap(`.ta-tile[data-id="${ids.cup}"] .ta-pic`); await tap(`.ta-tile[data-id="${ids.leaf}"] .ta-pic`); await pg.waitForTimeout(100);
    await tap('#taSelBar [data-selrm]'); await pg.waitForSelector('.ta-rm-dlg[open] [data-yes]',{timeout:5000}); await settled(pg);
    const rmq=await pg.evaluate(()=>{ const d=document.querySelector('.ta-rm-dlg'); return {h:d.querySelector('h3').textContent.trim(),p:d.querySelector('p').textContent.trim(),yes:d.querySelector('[data-yes]').textContent.trim()}; });
    ok(N+'Remove asks first, and says designs keep them',rmq.h==='Remove 2 assets?'&&/Designs that already use them keep them/.test(rmq.p)&&rmq.yes==='Remove',rmq);
    await tap('.ta-rm-dlg [data-yes]'); await pg.waitForFunction(()=>!document.querySelector('.ta-rm-dlg[open]'),null,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(300);
    const left=await rowsIn(pg), tiles=await pg.locator('.ta-dlg .ta-tile').count();
    ok(N+'Remove takes both out of the library and the grid',left.length===2&&!left.some(r=>r.id===ids.cup||r.id===ids.leaf)&&tiles===2&&/Removed 2 assets/.test(await toastTxt(pg)),{left:left.map(r=>r.name),tiles});
    /* 3.31.0: Undo in the toast puts both back (same ids, same files), then remove them again for the checks below */
    const ub=await pg.$('.ta-toast .toast-btn'); const ubb=ub&&await ub.boundingBox();
    ok(N+'the Removed toast offers Undo (>= 44px)',!!ub&&(await ub.textContent())==='Undo'&&ubb.height>=44,ubb);
    const gone=await pg.evaluate(ids=>JSON.parse(localStorage.getItem('fakecloud')).team_assets.length,ids);
    if(ub){ await tap('.ta-toast .toast-btn'); await pg.waitForFunction(()=>document.querySelectorAll('.ta-dlg .ta-tile').length===4,null,{timeout:6000}).catch(()=>{}); }
    const back=await rowsIn(pg);
    ok(N+'Undo puts both back in the library and the grid, with their files',back.length===4&&(await pg.evaluate(ids=>{ const d=JSON.parse(localStorage.getItem('fakecloud')); return ids.every(id=>{ const r=d.team_assets.find(x=>x.id===id); return r&&r.path&&d.files[r.path]; }); },[ids.cup,ids.leaf]))&&(await pg.locator('.ta-dlg .ta-tile').count())===4&&/Put 2 assets back/.test(await toastTxt(pg)),{n:back.length,gone,toast:await toastTxt(pg)});
    await tap('.ta-dlg [data-select]'); await tap(`.ta-tile[data-id="${ids.cup}"] .ta-pic`); await tap(`.ta-tile[data-id="${ids.leaf}"] .ta-pic`); await pg.waitForTimeout(100);
    await tap('#taSelBar [data-selrm]'); await pg.waitForSelector('.ta-rm-dlg[open] [data-yes]',{timeout:5000}); await settled(pg);
    await tap('.ta-rm-dlg [data-yes]'); await pg.waitForFunction(()=>!document.querySelector('.ta-rm-dlg[open]'),null,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(300);
    /* ending select: ✕, Escape (computer) and Back (phone) */
    await tap('.ta-dlg [data-select]'); await tap(`.ta-tile[data-id="${ids.star}"] .ta-pic`); await tap('.ta-dlg .ta-bar [data-back]'); await pg.waitForTimeout(250);
    const x1=await pg.evaluate(()=>({sel:document.querySelector('.ta-dlg').classList.contains('ta-selecting'),open:!!document.querySelector('.ta-dlg[open]'),picked:document.querySelectorAll('.ta-tile.picked').length,x:document.querySelector('.ta-dlg .ta-bar [data-back]').getAttribute('aria-label')}));
    ok(N+'✕ stops selecting and keeps the library open',!x1.sel&&x1.open&&!x1.picked&&x1.x==='Back',x1);
    if(vp.touch){ await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200); await pg.goBack().catch(()=>{}); await pg.waitForTimeout(500);
      const bk=await pg.evaluate(()=>({sel:!!document.querySelector('.ta-dlg.ta-selecting'),open:!!document.querySelector('.ta-dlg[open]')}));
      ok(N+'the phone’s Back stops selecting first, the library stays open',!bk.sel&&bk.open,bk);
      if(bk.open){ await pg.goBack().catch(()=>{}); await pg.waitForTimeout(500); ok(N+'and Back again closes the library',!(await pg.locator('.ta-dlg[open]').count())); await open(pg,'manage'); await pg.waitForSelector('.ta-dlg .ta-tile',{timeout:10000}); await settled(pg); } }
    else { await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(150); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
      const es=await pg.evaluate(()=>({sel:!!document.querySelector('.ta-dlg.ta-selecting'),open:!!document.querySelector('.ta-dlg[open]')}));
      ok(N+'Escape stops selecting first, the library stays open',!es.sel&&es.open,es); }
    if(main){
      await tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200);
      const tb=await pg.evaluate(()=>[...document.querySelectorAll('#taSelBar button')].map(b=>{ const r=b.getBoundingClientRect(); return {t:b.textContent.trim(),h:Math.round(r.height),w:Math.round(r.width),bottom:Math.round(r.bottom)}; }));
      ok(N+'the bar’s buttons are ≥ 48px and sit on screen',tb.length===2&&tb.every(x=>x.h>=48&&x.w>=88&&x.bottom<=844),tb);
      await pg.setViewportSize({width:360,height:740}); await pg.waitForTimeout(250);
      const narrow=await pg.evaluate(()=>({doc:document.documentElement.scrollWidth<=innerWidth,dlg:(()=>{ const w=document.querySelector('.ta-dlg .ta-wrap'); return w.scrollWidth<=w.clientWidth+1; })(),bar:(()=>{ const r=document.getElementById('taSelBar').getBoundingClientRect(); return r.right<=innerWidth&&r.left>=0; })()}));
      ok(N+'360px wide: nothing scrolls sideways, the bar fits',narrow.doc&&narrow.dlg&&narrow.bar,narrow);
      await pg.setViewportSize({width:390,height:844}); await tap('.ta-dlg .ta-bar [data-back]'); await pg.waitForTimeout(200);
    }

    /* ---- 2. Already in the library ---- */
    const d1=await toDetails(pg,tap,F.ring,'Test ring');
    ok(N+'a new picture: the check finds nothing',!!d1&&d1.done==='none'&&!d1.shown,d1);
    await addNow(pg,tap); const ringId=(await rowsIn(pg)).find(r=>r.name==='Test ring');
    ok(N+'it is added as usual',!!ringId);
    const n0=(await rowsIn(pg)).length;
    const d2=await toDetails(pg,tap,F.ring,'Test ring 2');
    ok(N+'the same picture again: Details says it is already there, by name',!!d2&&d2.shown&&/Already in the library/.test(d2.text)&&/“Test ring” looks the same/.test(d2.text)&&d2.id===(ringId&&ringId.id),d2);
    ok(N+'from the library the button is Show it',d2&&d2.btn==='Show it',d2&&d2.btn);
    if(main){ const dupBox=await pg.evaluate(()=>{ const e=document.getElementById('taDup'), r=e.getBoundingClientRect(), b=e.querySelector('[data-dupuse]').getBoundingClientRect(), go=document.getElementById('taGo').getBoundingClientRect(); return {top:Math.round(r.top),bottom:Math.round(r.bottom),btnH:Math.round(b.height),goVisible:go.bottom<=innerHeight&&go.height>0}; });
      ok(N+'the note sits in view with a ≥ 44px button, and Add for the team stays',dupBox.btnH>=44&&dupBox.bottom<=844&&dupBox.goVisible,dupBox); }
    await tap('#taDup [data-dupuse]'); await pg.waitForTimeout(500);
    const sh=await pg.evaluate(id=>({add:!document.getElementById('taAdd').hidden,sel:!!document.querySelector(`.ta-tile.sel[data-id="${id}"]`),open:!!document.querySelector('.ta-dlg[open]')}),ringId&&ringId.id);
    ok(N+'Show it closes the add flow and points at the one already there (nothing added)',!sh.add&&sh.sel&&sh.open&&(await rowsIn(pg)).length===n0,sh);
    const d3=await toDetails(pg,tap,F.ringRed,'Test ring red');
    ok(N+'the same shape in another colour is not called the same',!!d3&&d3.done==='none'&&!d3.shown,d3);
    await tap('#taAdd [data-addback]'); await pg.waitForTimeout(300);
    if(main){
      const d4=await toDetails(pg,tap,F.badge,'Test badge');
      ok(N+'a different picture: nothing found',!!d4&&d4.done==='none'&&!d4.shown,d4);
      await tap('#taAdd [data-addback]'); await pg.waitForTimeout(300);
      /* add anyway */
      const n1=(await rowsIn(pg)).length; const d5=await toDetails(pg,tap,F.ring,'Test ring copy');
      await addNow(pg,tap);
      ok(N+'Add for the team still adds it when you want a second copy',!!d5&&d5.shown&&(await rowsIn(pg)).length===n1+1);
      /* several at once: Skip this one moves on */
      const n2=(await rowsIn(pg)).length; const d6=await toDetails(pg,tap,[F.ring,F.badge],'Test ring again');
      const cnt=await pg.evaluate(()=>(document.querySelector('.ta-add-count')||{}).textContent||'');
      ok(N+'with several pictures the button is Skip this one',!!d6&&d6.shown&&d6.btn==='Skip this one'&&/1 of 2/.test(cnt),{d6,cnt});
      await tap('#taDup [data-dupuse]'); await pg.waitForSelector('#taNext:not([disabled])',{timeout:15000}).catch(()=>{});
      const cnt2=await pg.evaluate(()=>(document.querySelector('.ta-add-count')||{}).textContent||'');
      ok(N+'Skip this one goes to the next picture without adding',/2 of 2/.test(cnt2)&&(await rowsIn(pg)).length===n2,cnt2);
      await tap('#taAdd [data-addback]'); await pg.waitForTimeout(300);
      /* fingerprints not cached on this device: the previews with the same shape are downloaded */
      await pg.evaluate(()=>{ Object.keys(localStorage).filter(k=>/^studio:ta:fp:/.test(k)).forEach(k=>localStorage.removeItem(k)); document.querySelector('.ta-dlg [data-back]').click(); });
      await pg.waitForTimeout(300); await open(pg,'pick'); await pg.waitForSelector('.ta-dlg .ta-tile',{timeout:10000}); await settled(pg);
      const n3=(await rowsIn(pg)).length; const d7=await toDetails(pg,tap,F.ring,'Test ring');
      ok(N+'found again when nothing was cached (previews downloaded); from a design it says Use that one',!!d7&&d7.shown&&d7.btn==='Use that one'&&[ringId&&ringId.id].concat((await rowsIn(pg)).filter(r=>/^Test ring/.test(r.name)).map(r=>r.id)).includes(d7.id),d7);
      const fpKeys=await pg.evaluate(()=>{ const k=Object.keys(localStorage).find(k=>/^studio:ta:fp:/.test(k)); return k?Object.keys(JSON.parse(localStorage.getItem(k))).length:0; });
      ok(N+'only the pictures with the same shape were fetched (and remembered)',fpKeys>=1&&fpKeys<=4,fpKeys);
      await tap('#taDup [data-dupuse]'); await pg.waitForTimeout(500);
      const pk=await pg.evaluate(()=>({picked:window.__picked&&window.__picked.id,open:!!document.querySelector('.ta-dlg[open]')}));
      ok(N+'Use that one picks the one already there and adds nothing',pk.picked===d7.id&&!pk.open&&(await rowsIn(pg)).length===n3,pk);
    }
    await ctx.close();
  }
}
await b.close();
ok('no page errors',!errs.length,errs.slice(0,4));
console.log(res.join('\n'));
const fails=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-fails} passed, ${fails} failed (${((Date.now()-t0)/1000).toFixed(0)}s)`);
process.exit(fails?1:0);
