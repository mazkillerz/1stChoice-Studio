/* Words per screen (bc-calm): opens the main screens of the Board and of Studio on a phone and counts the words someone sees there.
   A dialog or sheet counts everything in it (also what scrolls); a page counts what is on the first screen. Select options, icons and hidden or
   screen-reader-only text do not count. walk() is shared by bc-calm.mjs (table, budgets) and taste.mjs (#12). */
import fs from 'fs';
import { seedDesigns, seedScript } from './seed.js';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
/* most words allowed: what each screen had when it was made calm, plus a little room for a longer name. Raise one only for words that help someone decide or prevent a mistake. */
export const BUDGET={   // after-count of the bc-calm round + 10% (at least 2 words) of room
  'Board: list':32,
  'Board: canvas':7,
  'Board: panel, nothing picked':42,
  'Board: panel, frame':59,
  'Board: panel, photo':47,
  'Board: Effects':65,
  'Board: Export tab':21,
  'Board: panel, text':68,
  'Board: Layers':18,
  'Board: Assets':20,
  'Board: file menu':37,
  'Board: photo menu':55,
  'Board: Image to layers':35,
  'Board: crop':14,
  'Board: Export':25,
  'Board: Print':10,
  'Board: Share':17,
  'Board: Save':30,
  'Board: Add from Studio':47,
  'Board: new board':65,
  'Board: print frame':66,
  'Board: versions':16,
  'Board: QR code':12,
  'Board: barcode':23,
  'Board: find and replace':18,
  'Board: replace a colour':18,
  'Board: shortcuts':187,
  'Board: repeat':26,
  'Studio: Home':56,
  'Studio: + menu':34,
  'Studio: All tools':102,
  'Studio: Settings':32,
  'Studio: Templates':32,
  'Studio: Saved':59,
  'Studio: design sheet':26,
  'Studio: filter':8,
  'Studio: Series':18,
  'Studio: restock':12,
  'Studio: collage':11,
  'Studio: create':40,
  'Studio: highlight':14,
  'Studio: carousel':16,
  'Studio: video':12,
  'Studio: photo sheet':6,
  'Studio: save sheet':22,
  'Studio: save sheet, team':55,
  'Studio: Settings, Brand':32,
  'Studio: Settings, Team':34,
  'Studio: Settings, App':57,
  'Studio: Settings, About':34
};
const COUNT=(sel)=>{ const vis=e=>{ const r=e.getBoundingClientRect(); if(!r.width||!r.height) return false; for(let x=e;x;x=x.parentElement){ const c=getComputedStyle(x); if(c.display==='none'||c.visibility==='hidden'||+c.opacity<.3) return false; } return true; };
  const dl=[...document.querySelectorAll('dialog[open]')].pop(), root=sel?[...document.querySelectorAll(sel)].filter(vis):dl?[dl]:null, page=!root, out=[];
  for(const r of root||[document.body]) for(const e of r.querySelectorAll('*')){ if(e.closest('svg,script,style,option,.sr-only,template,noscript')||e.classList.contains('konvajs-content')) continue;
    const field=/^(INPUT|TEXTAREA)$/.test(e.tagName)&&!/^(file|range|checkbox|radio|color|hidden)$/.test(e.type), t=field?(e.value||e.placeholder||''):e.tagName==='SELECT'?((e.selectedOptions[0]||{}).textContent||''):[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ');
    if(!t.trim()||!vis(e)) continue; const b=e.getBoundingClientRect();
    if(page){ const x=b.left+b.width/2, y=b.top+Math.min(b.height/2,20); if(b.bottom<=0||b.top>=innerHeight||x<0||x>=innerWidth) continue; if(y>=0&&y<innerHeight){ const h=document.elementFromPoint(x,y); if(h&&!(h===e||e.contains(h)||h.contains(e))) continue; } }
    out.push(t.trim().replace(/\s+/g,' ')); }
  const text=out.join(' | '); return {n:(text.match(/[\p{L}\p{N}][\p{L}\p{N}’'.×-]*/gu)||[]).length,text}; };
export async function walk(b,{BASE,shots='',only='',scheme='light',vp={width:390,height:844},text=false}={}){
  const phone=vp.width<900, res=[], errs=[], want=n=>!only||only.split(',').some(o=>n.includes(o));
  const mk=async(o={})=>{ const ctx=await b.newContext({viewport:vp,isMobile:phone,hasTouch:phone,colorScheme:scheme,reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/fonts\.g/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
    await ctx.addInitScript({content:seedScript(seedDesigns())}); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
    const pg=await ctx.newPage(); pg.setDefaultTimeout(9000); pg.on('pageerror',e=>errs.push(String(e.message))); return {ctx,pg}; };
  const quiet=pg=>pg.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect.getComputedTiming().iterations===Infinity),null,{timeout:3000}).catch(()=>{});
  const see=async(pg,name,sel)=>{ if(!want(name)) return; await quiet(pg); const r=await pg.evaluate(COUNT,sel||null); res.push({name,...r}); if(shots) await pg.screenshot({path:`${shots}/${name.replace(/[^\w]+/g,'-')}.png`}); if(text) console.log(`\n## ${name} (${r.n})\n${r.text}`); };
  const step=async(name,f)=>{ try{ await f(); }catch(e){ res.push({name,n:-1,text:'NOT REACHED: '+String(e.message).split('\n')[0]}); } };
  const shut=pg=>pg.evaluate(()=>{ document.querySelectorAll('dialog[open]').forEach(d=>d.close()); document.querySelectorAll('#menu,#pop').forEach(e=>{ e.hidden=true; }); });
  const dlg=pg=>pg.waitForSelector('dialog[open]');
  /* ---------- Board ---------- */
  if(!only||/board/i.test(only)){ const {ctx,pg}=await mk();
    await step('Board: list',async()=>{ await pg.goto(BASE+'tools/board.html'); await pg.waitForFunction(()=>document.querySelector('#boards')&&document.querySelector('#boards').children.length); await see(pg,'Board: list'); });
    await pg.goto(BASE+'lab/board.html?preset=story'); await pg.waitForFunction(()=>window.BD&&BD.S&&BD.S.id&&BD.util.frames().length&&BD.UI&&BD.UI.exportDialog&&BD.share&&!document.querySelector('#undoB').hidden);
    await see(pg,'Board: canvas');
    const pane=async(side,tab,name)=>step(name,async()=>{ await pg.evaluate(([side,tab])=>{ document.getElementById(side==='L'?'right':'left').classList.remove('open'); const p=document.getElementById(side==='L'?'left':'right'); if(!p.classList.contains('open')) document.getElementById(side==='L'?'panelL':'panelR').click(); document.querySelector(tab).click(); },[side,tab]);
      await pg.waitForFunction(s=>document.getElementById(s).textContent.trim().length>20,side==='L'?'addList':'props').catch(()=>{}); await see(pg,name,side==='L'?'#left':'#right'); });
    await pane('R','[data-rtab="design"]','Board: panel, nothing picked');
    await pg.evaluate(()=>{ BD.select([BD.util.frames()[0]]); }); await pane('R','[data-rtab="design"]','Board: panel, frame');
    await pg.setInputFiles('#pickImg',S+'pair.jpg'); await pg.waitForFunction(()=>BD.main.find('Image').length===1&&BD.S.sel.length===1);
    await pane('R','[data-rtab="design"]','Board: panel, photo'); await pane('R','[data-rtab="effects"]','Board: Effects'); await pane('R','[data-rtab="export"]','Board: Export tab');
    await pg.evaluate(()=>{ const n=BD.make.text('Open today',{x:100,y:300,fontSize:90}); BD.util.frames()[0].add(n); BD.select([n]); BD.changed(); }); await pane('R','[data-rtab="design"]','Board: panel, text');
    await pane('L','#tabLayers','Board: Layers'); await pane('L','#tabAdd','Board: Assets');
    await pg.evaluate(()=>{ document.querySelectorAll('.bp.open').forEach(p=>p.classList.remove('open')); BD.select([BD.main.find('Image')[0]]); });
    await step('Board: file menu',async()=>{ await pg.click('#fileMenu'); await pg.waitForSelector('#menu:not([hidden])'); await see(pg,'Board: file menu','#menu'); }); await shut(pg);
    await step('Board: photo menu',async()=>{ await pg.evaluate(()=>document.querySelector('[data-q="menu"]').click()); await pg.waitForSelector('#menu:not([hidden])'); await see(pg,'Board: photo menu','#menu'); }); await shut(pg);
    await step('Board: Image to layers',async()=>{ await pg.evaluate(()=>document.querySelector('[data-q="menu"]').click()); await pg.locator('#menu [role="menuitem"]:has-text("Image to layers")').click(); await dlg(pg); await pg.waitForSelector('.il-go'); await see(pg,'Board: Image to layers'); }); await shut(pg);
    await step('Board: crop',async()=>{ await pg.evaluate(()=>BD.UI.startCrop?BD.UI.startCrop(BD.main.find('Image')[0]):document.querySelector('[data-q="crop"]').click()); await pg.waitForSelector('#cropBar:not([hidden])'); await see(pg,'Board: crop','#cropBar'); await pg.click('#cropCancel'); });
    for(const [n,f] of [['Export',()=>{ document.querySelector('#exportB').click(); }],['Print',()=>BD.UI.exportDialog(null,null,true)],['Share',()=>{ document.querySelector('#shareB').click(); }],['Save',()=>{ document.querySelector('#teamB').click(); }],['Add from Studio',()=>BD.studio.open()],['new board',()=>BD.UI.newBoardDialog()],['print frame',()=>BD.UI.printFrameDialog()],['versions',()=>BD.UI.versionsDialog()],['QR code',()=>BD.UI.qrDialog()],['barcode',()=>BD.UI.barcodeDialog()],['find and replace',()=>BD.UI.findDialog()],['replace a colour',()=>BD.UI.colorsDialog()],['shortcuts',()=>BD.UI.shortcuts()],['repeat',()=>BD.UI.repeatDialog()]])
      await step('Board: '+n,async()=>{ if(!want('Board: '+n)) return; await pg.evaluate(f); await dlg(pg); await see(pg,'Board: '+n); }).then(()=>shut(pg));
    await ctx.close(); }
  /* ---------- Studio ---------- */
  if(!only||/studio/i.test(only)){ const {ctx,pg}=await mk(); const go=async(u,s)=>{ await pg.goto('about:blank').catch(()=>{}); await pg.goto(BASE+u); await pg.waitForSelector(s); };
    const pop=(name,u,s,sel)=>step(name,async()=>{ if(!want(name)) return; if(u) await go(u,s); await pg.evaluate(q=>document.querySelector(q).click(),sel); await dlg(pg); await see(pg,name); }).then(()=>shut(pg));
    const page=(name,u,s)=>step(name,async()=>{ if(!want(name)) return; await go(u,s); await see(pg,name); });
    await page('Studio: Home','index.html','#tools'); await pop('Studio: + menu','index.html','#tools','#fab'); await pop('Studio: All tools','index.html','#tools','#allTools'); await pop('Studio: Settings','index.html','#tools','#setBtn');
    await page('Studio: Templates','index.html#templates','#templatesView .tp-card'); await page('Studio: Saved','index.html#saved','#savedGrid .sv-card'); await pop('Studio: design sheet','index.html#saved','#savedGrid .sv-card','#savedGrid [data-dmore]'); await pop('Studio: filter','index.html#saved','#savedGrid .sv-card','#tagBtn');
    await page('Studio: Series','index.html#series','#seriesView :is(h1,h2,button)');
    for(const t of ['restock','collage','create','highlight','carousel','video']) await page('Studio: '+t,'tools/'+t+'.html',t==='create'||t==='video'?'button':'#bar');
    await step('Studio: photo sheet',async()=>{ if(!want('Studio: photo sheet')) return; await go('tools/restock.html','#bar'); await pg.click('#bar [data-open="photo"]'); await pg.waitForSelector('#sh-photo.open'); await see(pg,'Studio: photo sheet','#sh-photo'); });
    await step('Studio: save sheet',async()=>{ if(!want('Studio: save sheet')) return; await go('tools/restock.html','#bar'); await pg.evaluate(()=>document.querySelector('#barSave').click()); await pg.waitForSelector('#sh-save.open'); await see(pg,'Studio: save sheet','#sh-save'); await pg.evaluate(()=>document.querySelector('#saveWhere [data-where="team"]').click()); await pg.waitForSelector('#teamCols [data-col]'); await see(pg,'Studio: save sheet, team','#sh-save'); });
    for(const [n,k] of [['Brand','brand'],['Team','team'],['App','app'],['About','about']]) await step('Studio: Settings, '+n,async()=>{ if(!want('Studio: Settings, '+n)) return; await go('index.html','#tools'); await pg.evaluate(()=>document.querySelector('#setBtn').click()); await dlg(pg); await pg.evaluate(k=>document.querySelector('[data-set="g:'+k+'"]').click(),k); await pg.waitForSelector('.set-sub[open]'); await see(pg,'Studio: Settings, '+n); }).then(()=>shut(pg));
    await ctx.close(); }
  return {res,errs}; }
