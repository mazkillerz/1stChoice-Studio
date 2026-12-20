/* Big System Round, Part 4 (3.53.0): the Board joins Studio.
   - Board is a normal tool: tools/board.html lists your boards without the lab passcode; a board link opens the editor.
   - Add from Studio (dock): a Create design drops in as real layers (text stays text: its words change; the photo is drawn),
     a Restock design is taken apart (its photo is a photo layer, its words are text, its background a locked picture),
     a brand kit template is built as layers, a team asset is added.
   - Save: one folder (required) + tags (the month suggested) through the one save service; the design is tool 'board',
     shows in Saved and opens back on the Board with the same layers.
   - Phone: dock, Save and Export are >= 44px, long-press adds to the selection, double tap edits text. Light + dark. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const PHOTO=new URL('../brands/1stchoice/samples/hand.jpg',import.meta.url).pathname;
const b=await chromium.launch(); let fails=0; const errs=[];
const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
async function context(o){ o=o||{}; const ctx=await b.newContext({viewport:o.vp||{width:390,height:844},serviceWorkers:'block',hasTouch:!!o.touch,isMobile:!!o.touch,colorScheme:o.dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ localStorage.setItem('studio:welcome','seen'); });
  return ctx; }
const watch=(pg,tag)=>{ pg.on('pageerror',e=>errs.push(tag+' '+String(e.stack||e))); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource|ERR_/.test(m.text())) errs.push(tag+' '+m.text()); }); return pg; };
const board=async(pg,q)=>{ await pg.goto(BASE+'lab/board.html'+(q||'?preset=story')); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length>0&&BD.UI&&BD.studio,null,{timeout:20000}); await pg.waitForTimeout(500); };
const tap=async(pg,sel)=>{ const el=pg.locator(sel).first(); await el.scrollIntoViewIfNeeded().catch(()=>{}); try{ await el.tap({timeout:5000}); }catch(_){ await el.click(); } };
const busyGone=pg=>pg.waitForFunction(()=>document.getElementById('bToast').hidden||!/…/.test(document.getElementById('bToast').textContent),null,{timeout:45000}).catch(()=>{});
const stats=pg=>pg.evaluate(()=>{ const fs=BD.util.frames(); return {frames:fs.length,texts:BD.main.find('Text').map(t=>t.text()),imgs:BD.main.find('Image').map(n=>({id:n.getAttr('imgId'),drawn:!!n.image(),label:n.getAttr('label'),locked:!!n.getAttr('locked')}))}; });

/* ---------- 1. Board is a normal tool ---------- */
{ const ctx=await context({touch:true}); const pg=watch(await ctx.newPage(),'home');
  await pg.goto(BASE+'tools/board.html'); await pg.waitForSelector('#newB'); await pg.waitForTimeout(400);
  ok('tools/board.html opens without the lab passcode',/tools\/board\.html/.test(pg.url())&&await pg.isVisible('#newB'));
  await pg.goto(BASE+'tools/board.html?preset=story'); await pg.waitForURL(/lab\/board\.html\?preset=story/); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length===1);
  ok('a board link opens the editor (no passcode)',true);
  await pg.goto(BASE+'tools/board.html'); await pg.waitForTimeout(800); ok('the new board is listed on the Board page',await pg.locator('.bcard').count()>=1);
  await pg.evaluate(()=>localStorage.setItem('studio:pins',JSON.stringify(['board']))); await pg.goto(BASE+'index.html'); await pg.waitForTimeout(1500);
  ok('Board is a tool on Home (pinned) and opens tools/board.html',await pg.evaluate(()=>!!document.querySelector('#toolGrid [data-id="board"] a[href*="tools/board.html"]')));
  await ctx.close(); }

/* ---------- 2. seed the team: a Create design (text + photo), a Restock design, a team asset ---------- */
const ctx=await context({touch:true}); const pg=watch(await ctx.newPage(),'phone');
await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(900);
await pg.setInputFiles('#pick',PHOTO); await pg.waitForTimeout(1500);
await pg.evaluate(async()=>{ await Studio.debug.teamSave({name:'BSR Restock',folder:'Restock'}); });
const restockId=await pg.evaluate(async()=>{ const C=await Studio.lab.cloud(); const d=(await C.designs(Studio.lab.brand().id)).find(x=>x.name==='BSR Restock'); return d?d.id:null; });
await pg.waitForTimeout(600);
await board(pg);
const seeded=await pg.evaluate(async()=>{ const C=await Studio.lab.cloud(), brand=BD.B.id;
  const c=document.createElement('canvas'); c.width=600; c.height=400; const x=c.getContext('2d'); x.fillStyle='#ff3b30'; x.fillRect(0,0,600,400); const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));
  const doc={v:1,name:'BSR Create',nodes:[{c:'Group',a:{id:'f1',kind:'frame',label:'Page 1',fw:1080,fh:1920,clipX:0,clipY:0,clipWidth:1080,clipHeight:1920,x:0,y:0},k:[{c:'Rect',a:{name:'frame-bg',width:1080,height:1920,fill:'#ffffff'}},
    {c:'Text',a:{id:'t1',name:'obj',kind:'text',text:'من الآخر',fontFamily:BD.displayFont(),fontSize:120,fill:'#161210',x:120,y:300,align:'center'}},
    {c:'Image',a:{id:'i1',name:'obj',kind:'image',imgId:'ph1',width:600,height:400,x:240,y:900,cropZ:1,focX:.5,focY:.5}}]}]};
  const id=await C.saveDesign({brand,tool:'create',name:'BSR Create',kind:'design',recipe:{v:1,kind:'board',doc,imgs:['ph1']},photos:[{blob}],thumb:blob,collections:['Stories']});
  const g=document.createElement('canvas'); g.width=600; g.height=400; const gx=g.getContext('2d'); gx.fillStyle='#00c83c'; gx.fillRect(0,0,600,400); const gb=await new Promise(r=>g.toBlob(r,'image/png'));
  const row=await C.saveTeamAsset({brand,name:'Partner logo',blob:gb,prevBlob:gb,w:600,h:400,cutout:false}); return {create:id,asset:row.id}; });
ok('seeded a Create design, a Restock design and a team asset',!!seeded.create&&!!restockId&&!!seeded.asset,{seeded,restockId});

/* ---------- 3. phone: the dock and the top bar ---------- */
const sizes=await pg.evaluate(()=>['#dock [data-dk="studio"]','#teamB'].map(s=>{ const e=document.querySelector(s); const r=e&&e.getBoundingClientRect(); return r?[Math.round(r.width),Math.round(r.height),r.right<=innerWidth+.5]:null; }));
ok('phone: Add from Studio and Save are >= 44px and on screen',sizes.every(x=>x&&x[0]>=44&&x[1]>=44&&x[2]),sizes);
ok('phone: no sideways scrolling',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

/* ---------- 4. Add from Studio: a Create design is real layers ---------- */
await tap(pg,'#dock [data-dk="studio"]'); await pg.waitForSelector('.bs-dlg [data-bsd]',{timeout:10000});
ok('Add from Studio opens on Saved with the team designs',await pg.locator('.bs-dlg [data-bsd]').count()>=2);
const tabs=await pg.$$eval('.bs-dlg [data-bst]',bs=>bs.map(b=>b.textContent.trim()));
ok('tabs: Saved, Templates, Assets (no Series until Series exists)',JSON.stringify(tabs)==='["Saved","Templates","Assets"]',tabs);
await tap(pg,`.bs-dlg [data-bsd="${seeded.create}"]`); await pg.waitForFunction(()=>BD.main.find('Text').some(t=>t.text()==='من الآخر'),null,{timeout:20000}); await busyGone(pg); await pg.waitForTimeout(600);
let st=await stats(pg);
ok('the Create design took the empty first frame (one frame, not two)',st.frames===1,st);
ok('its words are a real text layer',st.texts.includes('من الآخر'),st.texts);
ok('its photo is a photo layer, drawn',st.imgs.some(x=>x.drawn&&x.label!=='Background'),st.imgs);
ok('the text layer can be changed',await pg.evaluate(()=>{ const t=BD.main.find('Text').find(t=>t.text()==='من الآخر'); t.text('من الآخر ٢'); BD.prepText(t); BD.changed(); return t.text()==='من الآخر ٢'&&t.direction()==='rtl'; }));

/* ---------- 5. a Restock design is taken apart ---------- */
await pg.waitForTimeout(500); await tap(pg,'#dock [data-dk="studio"]'); await pg.waitForSelector(`.bs-dlg [data-bsd="${restockId}"]`,{timeout:10000});
const before=(await stats(pg)).frames;
await tap(pg,`.bs-dlg [data-bsd="${restockId}"]`); await pg.waitForFunction(n=>BD.util.frames().length>n,before,{timeout:45000}); await busyGone(pg); await pg.waitForTimeout(800);
const rs=await pg.evaluate(()=>{ const f=BD.util.frames().slice(-1)[0]; const kids=f.find('.obj'); return {n:kids.length,texts:f.find('Text').map(t=>t.text()),photo:f.find('Image').filter(n=>n.getAttr('label')==='Photo'&&!!n.image()).length,bg:f.find('Image').filter(n=>n.getAttr('locked')).length,size:BD.util.fsize(f),
  photoBox:(()=>{ const p=f.find('Image').find(n=>n.getAttr('label')==='Photo'); return p?[Math.round(p.width()),Math.round(p.height())]:null; })()}; });
ok('Restock: a new 1080 × 1920 frame to the right',rs.size.w===1080&&rs.size.h===1920,rs);
ok('Restock: the photo is a photo layer with the picture in it',rs.photo>=1,rs);
ok('Restock: its words are real text layers',rs.texts.length>=1&&rs.texts.some(t=>/[\u0600-\u06ff]/.test(t)),rs.texts);
ok('Restock: the tool’s background is a locked picture',rs.bg>=1,rs);
ok('Restock: a text layer can be changed',await pg.evaluate(()=>{ const f=BD.util.frames().slice(-1)[0], t=f.find('Text')[0]; t.text('Back in stock'); BD.prepText(t); BD.changed(); return t.text()==='Back in stock'; }));

/* ---------- 6. a brand kit template, built as layers ---------- */
await pg.waitForTimeout(500); await tap(pg,'#dock [data-dk="studio"]'); await pg.waitForSelector('.bs-dlg [data-bst="templates"]'); await tap(pg,'.bs-dlg [data-bst="templates"]');
await pg.waitForSelector('.bs-dlg [data-bsb]',{timeout:10000}); const f0=(await stats(pg)).frames, t0=(await stats(pg)).texts.length;
await tap(pg,'.bs-dlg [data-bsb]'); await pg.waitForFunction(n=>BD.util.frames().length>n,f0,{timeout:45000}); await busyGone(pg); await pg.waitForTimeout(600);
st=await stats(pg); ok('a brand template adds its frame with real text layers',st.frames>f0&&st.texts.length>t0,{f0,t0,frames:st.frames,texts:st.texts.length});

/* ---------- 7. a team asset ---------- */
await pg.waitForTimeout(500); await tap(pg,'#dock [data-dk="studio"]'); await tap(pg,'.bs-dlg [data-bst="assets"]'); await pg.waitForSelector('#bsTeamA');
ok('Assets: brand kit pictures and approved wording are there',await pg.locator('.bs-dlg [data-bsa]').count()>0&&await pg.locator('.bs-dlg [data-bsw]').count()>0);
await tap(pg,'#bsTeamA'); await pg.waitForSelector('.ta-dlg .ta-body',{timeout:8000}); await pg.waitForTimeout(500);
await pg.locator(`.ta-dlg [data-id="${seeded.asset}"], .ta-dlg [data-asset="${seeded.asset}"], .ta-dlg .ta-tile`).first().click(); await pg.waitForTimeout(300);
{ const use=pg.locator('.ta-dlg [data-use], .ta-dlg [data-pick], .ta-dlg #taUse'); if(await use.count()&&await use.first().isVisible()) await use.first().click(); }
await pg.waitForFunction(()=>BD.main.find('Image').some(n=>String(n.getAttr('imgId')||'').startsWith('team:')&&n.image()),null,{timeout:8000}).catch(()=>{});
ok('a team asset is added and drawn',await pg.evaluate(()=>BD.main.find('Image').some(n=>String(n.getAttr('imgId')||'').startsWith('team:')&&n.image())));

/* ---------- 8. phone gestures: hold to add to the selection, double tap to edit text ---------- */
await pg.evaluate(()=>{ const f=BD.util.frames()[0]; BD.view.fitRect({x:f.x(),y:f.y(),width:1080,height:1920},20); BD.select([]); }); await pg.waitForTimeout(400);
const ptOf=(i)=>pg.evaluate(i=>{ const f=BD.util.frames()[0], n=f.find('.obj').filter(x=>x.visible()&&!x.getAttr('locked'))[i]; const r=n.getClientRect(); const s=BD.stage.container().getBoundingClientRect(); window._n=window._n||[]; window._n[i]=n; return {x:s.left+r.x+r.width/2,y:s.top+r.y+r.height/2}; },i);
const p1=await ptOf(0), p2=await ptOf(1);
const cdp=await ctx.newCDPSession(pg);
const press=async(p,ms)=>{ await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y}]}); await pg.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); };
await press(p1,80); await pg.waitForTimeout(450); await press(p2,700); await pg.waitForTimeout(300);
ok('phone: press and hold adds a second thing to the selection',await pg.evaluate(()=>BD.S.sel.length===2&&BD.S.sel.includes(window._n[0])&&BD.S.sel.includes(window._n[1])),await pg.evaluate(()=>BD.S.sel.length));
await pg.evaluate(()=>BD.select([])); await pg.waitForTimeout(450);
const pt=await pg.evaluate(()=>{ const t=BD.util.frames()[0].find('Text')[0]; const r=t.getClientRect(), s=BD.stage.container().getBoundingClientRect(); return {x:s.left+r.x+r.width/2,y:s.top+r.y+r.height/2}; });
await press(pt,60); await pg.waitForTimeout(120); await press(pt,60); await pg.waitForTimeout(400);
ok('phone: a double tap on text starts typing',await pg.evaluate(()=>BD.editing()));
await pg.evaluate(()=>BD.commitEdit()); await pg.waitForTimeout(300);
ok('phone: corner handles are finger-sized',await pg.evaluate(()=>BD.tr.anchorSize()>=18));

/* ---------- 9. Save: one folder + tags, through the save service ---------- */
await pg.evaluate(()=>{ window._saves=[]; const C0=window.StudioCloud, s0=C0.saveDesign.bind(C0); C0.saveDesign=async o=>{ window._saves.push({tool:o.tool,collections:o.collections,tags:o.tags,kind:o.kind,hasDoc:!!(o.recipe&&o.recipe.doc),format:o.format,thumb:!!o.thumb}); return s0(o); }; });
await tap(pg,'#teamB'); await pg.waitForSelector('.bs-save #bsFolder');
const sheet=await pg.evaluate(()=>({folders:[...document.querySelectorAll('#bsFolder [data-col]')].map(b=>b.textContent.trim()),on:[...document.querySelectorAll('#bsFolder [aria-pressed="true"]')].map(b=>b.textContent.trim()),tags:[...document.querySelectorAll('#bsTags [data-tag][aria-pressed="true"]')].map(b=>b.textContent.trim())}));
const month=new Date().toLocaleString('en-GB',{month:'long'})+' '+new Date().getFullYear();
ok('Save sheet: the brand folders, one picked (Stories for a story)',sheet.folders.includes('Stories')&&sheet.folders.includes('Restock')&&JSON.stringify(sheet.on)==='["Stories"]',sheet);
ok('Save sheet: the month is suggested as a tag',sheet.tags.includes(month),sheet.tags);
await pg.fill('#bsName','BSR Board design'); await tap(pg,'#bsTags .fp-addtag'); await pg.fill('#bsTagIn','Omani cat'); await tap(pg,'#bsPlace .fp-tagadd');   // bsr-fixup: the shared picker
await tap(pg,'#bsFolder [data-col="Posts"]');
const tg=await pg.$$eval('#bsFolder [aria-pressed="true"]',x=>x.map(b=>b.textContent.trim())); ok('only one folder at a time',JSON.stringify(tg)==='["Posts"]',tg);
await tap(pg,'#bsGo'); await pg.waitForFunction(()=>!document.querySelector('.bs-save'),null,{timeout:30000}).catch(()=>{}); await pg.waitForTimeout(800);
const sv=await pg.evaluate(()=>window._saves);
ok('saved through C.saveDesign once, tool board, one folder, tags',sv.length===1&&sv[0].tool==='board'&&JSON.stringify(sv[0].collections)==='["Posts"]'&&sv[0].tags.includes('Omani cat')&&sv[0].tags.includes(new Date().toLocaleString('en-GB',{month:'long'})+' '+new Date().getFullYear())&&sv[0].hasDoc&&sv[0].thumb&&sv[0].format==='story',sv);
const row=await pg.evaluate(async()=>{ const C=await Studio.lab.cloud(); return (await C.designs(BD.B.id)).find(d=>d.name==='BSR Board design')||null; });
ok('it is in the team’s saved designs (tool board, folder Posts)',!!row&&row.tool==='board'&&(row.collections||[]).includes('Posts'),row&&{tool:row.tool,cols:row.collections});
const nNow=await pg.evaluate(()=>({t:BD.main.find('Text').length,i:BD.main.find('Image').length,f:BD.util.frames().length}));
/* a second save updates the same design */
await pg.evaluate(()=>{ const t=BD.main.find('Text')[0]; t.text('Updated words'); BD.prepText(t); BD.changed(); }); await pg.waitForTimeout(500);
await tap(pg,'#teamB'); await pg.waitForSelector('.bs-save #bsGo'); ok('the second Save says Update',/Update/.test(await pg.textContent('#bsGo')));
await tap(pg,'#bsGo'); await pg.waitForFunction(()=>!document.querySelector('.bs-save'),null,{timeout:30000}).catch(()=>{}); await pg.waitForTimeout(600);
const n2=await pg.evaluate(async()=>{ const C=await Studio.lab.cloud(); return (await C.designs(BD.B.id)).filter(d=>d.tool==='board').length; });
ok('…and updates the same design (no copy)',n2===1,n2);

/* ---------- 10. Saved shows it and opens it back on the Board ---------- */
await pg.goto(BASE+'index.html?o=1#saved'); await pg.waitForTimeout(2500);
ok('Saved lists the board design',await pg.evaluate(()=>/BSR Board design/.test(document.body.innerText)));
await pg.goto(BASE+'tools/board.html?design='+row.id); await pg.waitForURL(/lab\/board\.html/); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length>0,null,{timeout:20000});
await pg.waitForFunction(()=>BD.main.find('Image').every(n=>!!n.image()||n.getAttr('locked')),null,{timeout:15000}).catch(()=>{}); await pg.waitForTimeout(800);
const back=await pg.evaluate(()=>({t:BD.main.find('Text').length,i:BD.main.find('Image').length,f:BD.util.frames().length,drawn:BD.main.find('Image').filter(n=>!!n.image()).length,words:BD.main.find('Text').some(t=>t.text()==='Updated words')}));
ok('Saved → Board: the same frames, text and photo layers, all drawn',back.f===nNow.f&&back.t===nNow.t&&back.i===nNow.i&&back.drawn===back.i&&back.words,{back,nNow});
await tap(pg,'#teamB'); await pg.waitForSelector('.bs-save #bsGo'); ok('…and Save on it updates that design',/Update/.test(await pg.textContent('#bsGo'))); await pg.evaluate(()=>document.querySelector('dialog[open]').close());
/* Save pictures from Saved renders a board design */
const pics=await pg.evaluate(async id=>{ await Studio.lazy('render'); const C=await Studio.lab.cloud(); const d=(await C.designs(BD.B.id)).find(x=>x.id===id); const r=await StudioRender.design(d,{now:false}); return r&&r.out?r.out.map(x=>x.K):r; },row.id).catch(e=>String(e));
ok('Save pictures renders each board frame at 2×',Array.isArray(pics)&&pics.length===nNow.f&&pics.every(k=>k===2),pics);
await ctx.close();

/* ---------- 11. dark: the sheet reads ---------- */
{ const c2=await context({touch:true,dark:true}); const p2=watch(await c2.newPage(),'dark'); await board(p2);
  await tap(p2,'#dock [data-dk="studio"]'); await p2.waitForSelector('.bs-dlg [data-bst]'); await p2.waitForTimeout(600);
  const col=await p2.evaluate(()=>{ const t=document.querySelector('.bs-dlg [data-bst][aria-selected="true"]'), d=document.querySelector('dialog[open]'); return [getComputedStyle(t).color,getComputedStyle(d).backgroundColor]; });
  ok('dark: the tabs are light text on a dark sheet',col[0]!==col[1]&&/rgb\((2[0-9]{2}|1[89][0-9])/.test(col[0]),col);
  const small=await p2.evaluate(()=>[...document.querySelectorAll('.bs-dlg button')].filter(e=>e.offsetParent&&!e.closest('.bs-card')).map(e=>[e.textContent.trim().slice(0,20),Math.round(e.getBoundingClientRect().height)]).filter(x=>x[1]<40));
  ok('dark phone: the sheet’s buttons are >= 40px tall',!small.length,small);
  await c2.close(); }

ok('no page errors',!errs.length,errs.slice(0,6));
await b.close();
console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0);
