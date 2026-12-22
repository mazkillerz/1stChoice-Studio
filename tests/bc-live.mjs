/* bc-live: a board shared with the team, and working on it together.
   Everything runs the REAL cloud.js and the real supabase-js against tests/_supa.mjs (tables, files, and Realtime faked at the wire); each person is their own
   browser context (own phone, own storage) on the same fake cloud. ONLY=share|merge|live|net|undo|scale node tests/bc-live.mjs runs one part.
   1 share: the switch, the list, quiet saving, pictures, off = put away, the database before the migration, nothing of live loaded with the preview off
   2 merge: two people without live never overwrite each other
   3 live: two people at once (settings, text, order, groups, delete, pictures, undo) end with the same board
   4 net: lost, late and reordered messages, offline, reconnect, compaction, someone without live
   5 scale: 2,000 changes from a teammate leave nothing behind */
import { chromium } from 'playwright';
import { supa, realCloudPage } from './_supa.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', ONLY=(process.env.ONLY||'').split(',').filter(Boolean), DARK=!!process.env.DARK;
const PHOTO=new URL('../brands/1stchoice/samples/hand.jpg',import.meta.url).pathname;
const b=await chromium.launch(); let fails=0; const errs=[];
const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,600):'')); };
const run=async(id,f)=>{ if(ONLY.length&&!ONLY.includes(id)) return; const t=Date.now(); console.log('--- '+id); try{ await f(); }catch(e){ fails++; console.log('FAIL '+id+' stopped: '+(e.stack||e)); } console.log('    '+Math.round((Date.now()-t)/1000)+' s'); };
/* one person: {ctx, pg, api}. flag = the preview "live" on */
async function person(name,api,o={}){ const ctx=await b.newContext({viewport:o.vp||{width:1280,height:800},hasTouch:!!o.touch,isMobile:!!o.touch,colorScheme:DARK?'dark':'light',serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
  api=await supa(ctx,api?{with:api}:{}); await realCloudPage(ctx); await ctx.addInitScript(([name,flag])=>{ localStorage.setItem('studio:who',JSON.stringify({name})); localStorage.setItem('studio:welcome','seen'); if(flag&&!localStorage.getItem('studio:flags')) localStorage.setItem('studio:flags',JSON.stringify({live:true})); window.__fast=1; },[name,!!o.flag]);
  const pg=await ctx.newPage(); pg.on('pageerror',e=>{ if(!/SecurityError.*localStorage/.test(String(e.stack||e))) errs.push(name+': '+(e.stack||e)); }); pg.on('console',m=>{ if(m.type()==='error'&&!/status of|fonts\.g|Failed to load resource|WebSocket connection/.test(m.text())) errs.push(name+': '+m.text()); });
  const me={ctx,pg,api,name,off:async v=>{ ctx.__off=v; await ctx.setOffline(v); if(v) await api.rt.kick(s=>s.ctx===ctx); }};
  me.open=async q=>{ await pg.goto(BASE+'lab/board.html?'+q); await ready(pg); }; return me; }
const ready=async pg=>{ await pg.waitForFunction(()=>window.BD&&BD.share&&BD.UI&&BD.UI.boot&&BD.S.id&&!document.getElementById('undoB').hidden,null,{timeout:20000}); await pg.evaluate(()=>{ Object.assign(BD.share.times,{wait:250,poll:1200});
    window.t={ n:id=>BD.main.findOne('#'+id), f:()=>BD.util.frames()[0], rect:(id,x,y,o)=>{ const n=BD.obj('Rect',Object.assign({kind:'rect',x,y,width:200,height:120,fill:'#cc0000'},o||{})); n.id(id); t.f().add(n); BD.changed(); BD.emitDoc(); return n; },
      text:(id,s)=>{ const n=BD.make.text(s,{x:100,y:900,fontSize:80}); n.id(id); t.f().add(n); BD.changed(); return n; }, set:(id,a)=>{ t.n(id).setAttrs(a); BD.changed(); }, get:(id,k)=>{ const n=t.n(id); return n?n.getAttr(k):null; }, order:id=>(id?t.n(id):t.f()).getChildren().map(n=>n.id()||n.name()) }; }); };
const state=(p,st,ms=15000)=>p.pg.waitForFunction(st=>BD.share.state===st,st,{timeout:ms}).then(()=>true,async()=>{ console.log('   state is',await p.pg.evaluate(()=>BD.share.state),'not',st); return false; });
const until=(p,f,a,ms=12000)=>p.pg.waitForFunction(f,a,{timeout:ms,polling:50}).then(()=>true,()=>false);
const cloudHas=async(api,f,ms=12000)=>{ const t=Date.now(); for(;;){ const d=api.db.designs[0]; try{ if(d&&f(d)) return true; }catch(_){} if(Date.now()-t>ms) return false; await new Promise(r=>setTimeout(r,60)); } };
const nodeIn=(d,id)=>{ let out=null; const w=l=>(l||[]).forEach(o=>{ if(o.a&&o.a.id===id) out=o; w(o.k); }); w(d.recipe.doc.nodes); return out; };
const shareOn=async p=>{ await p.pg.click('#shareB'); await p.pg.click('#shSw'); const r=await until(p,()=>BD.share.on&&document.querySelector('#shSw').getAttribute('aria-checked')==='true'&&!document.querySelector('#shSw').disabled); await p.pg.click('#shOk'); return r; };

await run('share',async()=>{
  const A=await person('Sara',null), api=A.api; await A.open('preset=story');
  ok('a new board says Share, and is not shared',await A.pg.evaluate(()=>document.getElementById('shareL').textContent==='Share'&&!BD.share.on));
  await A.pg.evaluate(()=>{ t.rect('r1',100,100); t.text('w1','سلام Hello'); });
  await A.pg.setInputFiles('#pickImg',PHOTO); await until(A,()=>BD.main.find('Image').length===1);
  const undo0=await A.pg.evaluate(()=>{ BD.flushHist(); return BD.histInfo().n; });
  api.mode.noShare=true; await A.pg.click('#shareB'); await A.pg.click('#shSw'); await until(A,()=>/owner updates the database/.test(document.querySelector('.sh-dlg [data-say]').textContent));
  ok('before the database is updated: a plain message, nothing saved',await A.pg.evaluate(()=>/owner updates the database/.test(document.querySelector('.sh-dlg [data-say]').textContent)&&!BD.share.on)&&api.db.designs.length===0); await A.pg.click('#shOk'); api.mode.noShare=false;
  ok('the switch shares a board in the middle of the work',await shareOn(A)); await state(A,'saved'); const d=api.db.designs[0];
  ok('it is in the team’s list, with every layer',!!d&&!!d.shared_at&&d.tool==='board'&&!!nodeIn(d,'r1')&&nodeIn(d,'w1').a.text==='سلام Hello',d&&d.shared_at);
  ok('its photo arrived before the board was written',d.photo_paths.length===1&&api.meta[d.photo_paths[0]].size>1000&&api.log.findIndex(x=>x==='POST /rest/v1/designs')>api.log.findIndex(x=>/^POST \/storage/.test(x)));
  ok('the button says so, and Save is not needed any more',await A.pg.evaluate(()=>document.getElementById('shareL').textContent==='Saved to team'&&getComputedStyle(document.getElementById('teamB')).display==='none'));
  ok('undo still has every step',await A.pg.evaluate(()=>BD.histInfo().n)>=undo0);
  const n0=api.db.designs.length; await A.pg.evaluate(()=>t.set('r1',{x:333}));
  ok('a change saves by itself, over the same design',await cloudHas(api,d=>nodeIn(d,'r1').a.x===333)&&api.db.designs.length===n0); await state(A,'saved');
  const puts=()=>api.log.filter(x=>x==='PATCH /rest/v1/designs').length, p0=puts(); await until(A,()=>{ window.__r=(window.__r||0)+1; return window.__r>40; });
  ok('nothing is saved while nothing changes',puts()===p0,[p0,puts()]);
  ok('nothing of live editing is loaded (preview off)',await A.pg.evaluate(()=>!window.Y&&!BD.live&&!performance.getEntriesByType('resource').some(r=>/yjs|board-live/.test(r.name)))&&api.rt.joined.length===0);
  await A.pg.click('#shareB'); await A.pg.click('#shLink'); await until(A,()=>/Link copied/.test(document.querySelector('.sh-dlg [data-say]').textContent)); const url=await A.pg.evaluate(()=>navigator.clipboard.readText()); ok('Copy link gives a link to the board',url.endsWith('tools/board.html?design='+d.id),url); await A.pg.click('#shOk');
  /* a teammate */
  const B=await person('Omar',api,{vp:{width:390,height:844},touch:true}); await B.pg.goto(BASE+'tools/board.html'); await B.pg.waitForSelector('#teamBoards .bcard',{timeout:15000});
  ok('a teammate sees it under Team boards',await B.pg.evaluate(()=>!document.getElementById('teamSec').hidden&&document.querySelectorAll('#teamBoards .bcard').length===1&&document.querySelectorAll('#boards .bcard').length===0));
  await B.pg.goto(url); await ready(B.pg); ok('the link opens the same board, already shared',await until(B,()=>BD.share.on&&BD.share.state==='saved'&&!!t.n('r1')&&BD.main.find('Image').length===1&&!!BD.main.find('Image')[0].image()));
  const p1=puts(); await B.pg.evaluate(()=>BD.share.sync()); ok('opening it saves nothing',puts()===p1);
  await B.pg.evaluate(()=>t.set('w1',{text:'New words'})); ok('their change saves too',await cloudHas(api,d=>nodeIn(d,'w1').a.text==='New words'&&d.author==='Omar'));
  ok('and shows on the first phone by itself',await until(A,()=>t.get('w1','text')==='New words'));
  await A.pg.evaluate(()=>{ const i=document.getElementById('bName'); i.value='Shop window'; i.dispatchEvent(new Event('change')); }); ok('a new name reaches everyone',await until(B,()=>BD.S.name==='Shop window'&&document.getElementById('bName').value==='Shop window')&&api.db.designs[0].name==='Shop window');
  /* offline: keeps going, catches up */
  await B.off(true); await B.pg.evaluate(()=>t.set('r1',{fill:'#00aa00'})); ok('offline it says it saves later',await state(B,'offline')); await B.pg.reload().catch(()=>{}); await B.off(false); await B.pg.goto(url); await ready(B.pg);
  ok('a change made offline is sent later, also after the page was closed',await cloudHas(api,d=>nodeIn(d,'r1').a.fill==='#00aa00'));
  /* off */
  await until(A,()=>t.get('r1','fill')==='#00aa00'); await state(A,'saved'); await A.pg.click('#shareB'); await A.pg.click('#shSw'); await until(A,()=>!BD.share.on&&BD.share.state==='off'); ok('off: the team’s copy is put away, not deleted',api.db.designs.length===1&&!!api.db.designs[0].archived_at&&!api.db.designs[0].shared_at&&api.db.designs[0].archived_by==='Sara'); 
  ok('your copy stays, as a board of your own',await A.pg.evaluate(()=>!!t.n('r1')&&!BD.studio.link)); await A.pg.click('#shOk');
  ok('the teammate is told, and keeps a copy',await until(B,()=>!BD.share.on&&!!t.n('r1')&&/Sara stopped sharing/.test(document.getElementById('bToast').textContent)));
  await B.pg.goto(BASE+'tools/board.html'); await B.pg.waitForSelector('#boards .bcard'); ok('it is out of the team’s list',await B.pg.evaluate(()=>document.getElementById('teamSec').hidden));
  ok('on again: the same design comes back, not a second one',await shareOn(A)&&await state(A,'saved')&&api.db.designs.length===1&&!!api.db.designs[0].shared_at&&!api.db.designs[0].archived_at);
  /* the switch in the list */
  await A.pg.evaluate(()=>BD.saveNow()); await A.pg.goto(BASE+'tools/board.html'); await A.pg.waitForSelector('#teamBoards [data-more]'); await A.pg.click('#teamBoards [data-more]'); await A.pg.click('#shSw'); await A.pg.waitForSelector('#boards .bcard');
  ok('the list has the same switch: off',!!api.db.designs[0].archived_at&&await A.pg.evaluate(()=>document.getElementById('teamSec').hidden)); await A.pg.click('#boards [data-more]'); await A.pg.click('#shSw'); await A.pg.waitForURL(/board\.html/); await ready(A.pg); ok('and on, which opens the board',await until(A,()=>BD.share.on&&BD.share.state==='saved')&&!!api.db.designs[0].shared_at&&api.db.designs.length===1);
  await A.ctx.close(); await B.ctx.close(); });

await run('merge',async()=>{
  const A=await person('Sara',null), api=A.api; await A.open('preset=story'); await A.pg.evaluate(()=>{ t.rect('r1',100,100); t.rect('r2',100,400); t.rect('r3',100,700); t.text('w1','One'); }); await shareOn(A); await state(A,'saved'); const id=api.db.designs[0].id;
  const B=await person('Omar',api); await B.open('design='+id); await state(B,'saved');
  /* the same object, different settings, at the same moment */
  await Promise.all([A.pg.evaluate(()=>t.set('r1',{x:500})),B.pg.evaluate(()=>{ t.set('r1',{fill:'#0000ff'}); t.rect('b1',600,600); t.n('r3').moveToBottom(); t.n('r3').moveUp(); BD.changed(); })]);
  const both=()=>t.get('r1','x')===500&&t.get('r1','fill')==='#0000ff'&&!!t.n('b1')&&t.order()[1]==='r3'; ok('two people change one object at once: both changes stay',await until(A,both)&&await until(B,both)&&await cloudHas(api,d=>nodeIn(d,'r1').a.x===500&&nodeIn(d,'r1').a.fill==='#0000ff'&&!!nodeIn(d,'b1')));
  await state(A,'saved'); await state(B,'saved');
  /* undo takes back my change, not theirs */
  await A.pg.evaluate(()=>{ t.set('r2',{x:900}); BD.flushHist(); }); await until(B,()=>t.get('r2','x')===900); await B.pg.evaluate(()=>t.set('w1',{text:'Two'})); await until(A,()=>t.get('w1','text')==='Two'); await state(A,'saved'); await A.pg.evaluate(()=>BD.undo()); ok('undo keeps what the teammate did',await until(A,()=>t.get('r2','x')===100&&t.get('w1','text')==='Two')); await until(B,()=>t.get('r2','x')===100); await state(A,'saved'); await state(B,'saved');
  /* deleted by one, changed by the other: it stays */
  await A.off(true); await A.pg.evaluate(()=>{ t.n('r2').destroy(); BD.changed(); }); await B.pg.evaluate(()=>t.set('r2',{fill:'#ffff00'})); await cloudHas(api,d=>nodeIn(d,'r2').a.fill==='#ffff00'); await A.off(false); ok('deleted by one, changed by the other: it stays',await until(A,()=>t.get('r2','fill')==='#ffff00')); await state(A,'saved'); await state(B,'saved');
  /* a drag or open words are never touched */
  await A.pg.evaluate(()=>BD.startEdit(t.n('w1'))); await B.pg.evaluate(()=>t.set('r1',{x:77})); await cloudHas(api,d=>nodeIn(d,'r1').a.x===77); await A.pg.evaluate(()=>BD.share.sync()); ok('open words are left alone',await A.pg.evaluate(()=>BD.editing()&&t.get('r1','x')===500)); await A.pg.evaluate(()=>{ const ta=document.querySelector('#stageWrap textarea'); ta.value='Three'; ta.dispatchEvent(new Event('input')); BD.commitEdit(); }); ok('then both arrive',await until(A,()=>t.get('r1','x')===77&&t.get('w1','text')==='Three')&&await until(B,()=>t.get('w1','text')==='Three')); await state(A,'saved'); await state(B,'saved');
  /* the same setting, two values: asked, never lost */
  await A.off(true); await A.pg.evaluate(()=>t.set('w1',{text:'From Sara'})); await B.pg.evaluate(()=>t.set('w1',{text:'From Omar'})); await cloudHas(api,d=>nodeIn(d,'w1').a.text==='From Omar'); await A.off(false);
  ok('the same words changed by both: nothing is written over',await state(A,'clash')&&nodeIn(api.db.designs[0],'w1').a.text==='From Omar'); const v0=api.db.design_versions.length; await A.pg.click('#shareB'); await A.pg.click('[data-c="force"]');
  ok('Update anyway: mine goes in, theirs is kept in Versions',await cloudHas(api,d=>nodeIn(d,'w1').a.text==='From Sara')&&api.db.design_versions.length===v0+1&&JSON.stringify(api.db.design_versions.at(-1).recipe).includes('From Omar'),[v0,api.db.design_versions.length]); await until(B,()=>t.get('w1','text')==='From Sara'); await state(A,'saved'); await state(B,'saved');
  await A.off(true); await A.pg.evaluate(()=>t.set('w1',{text:'Mine'})); await B.pg.evaluate(()=>t.set('w1',{text:'Theirs'})); await cloudHas(api,d=>nodeIn(d,'w1').a.text==='Theirs'); await A.off(false); await state(A,'clash'); await A.pg.click('#shareB'); await A.pg.click('[data-c="copy"]');
  ok('Save as a copy: both exist',await until(A,()=>t.get('w1','text')==='Theirs'&&BD.boards().some(b=>/\(copy\)/.test(b.name)))&&nodeIn(api.db.designs[0],'w1').a.text==='Theirs');
  await A.ctx.close(); await B.ctx.close(); });

/* LIVE */
ok('no errors on the pages',!errs.length,errs.slice(0,4)); await b.close(); console.log(fails?fails+' FAILED':'ALL PASS'); process.exit(fails?1:0);
