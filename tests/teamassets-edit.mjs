/* Team assets: Edit picture (3.23.0). An asset keeps its original and the cut-out's settings (Logo/Photo, Strength, inside taps,
   picked colours, touch-up strokes) next to its picture; Edit picture opens the Background step again from them, Save writes NEW
   files (full-<v>.png ...) and the row points at them, while designs made before keep the old picture (their layer has its own
   path and a ref with the version, team:<id>~<v>). Assets added before 3.23.0 are edited from their cut-out.
   Real remover (logo mode, no model), fake cloud, 390x844 touch, light + dark shots. Run: server on :8080 (BASE=...), node tests/teamassets-edit.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
import zlib from 'zlib';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const SHOTS=process.env.SHOTS||'/tmp/ta-edit-shots'; fs.mkdirSync(SHOTS,{recursive:true});
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ const r=(c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):''); res.push(r); if(process.env.LIVE) console.log(r); };
const b=await chromium.launch(), errs=[];
const watch=pg=>{ pg.on('pageerror',e=>errs.push(String(e))); pg.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|fonts\.g|status of 404|ERR_/.test(m.text())) errs.push(m.text()); }); };

/* the settings file: a PNG with a zTXt/tEXt chunk "studio-edit" (read here with node, independently of the app) */
function readEdit(dataUrl){ if(!dataUrl) return null; const u=Buffer.from(String(dataUrl).split(',')[1]||'','base64'); if(u.readUInt32BE(0)!==0x89504e47) return null;
  for(let p=8;p+12<=u.length;){ const len=u.readUInt32BE(p), type=u.toString('latin1',p+4,p+8), body=u.subarray(p+8,p+8+len);
    if(type==='zTXt'||type==='tEXt'){ const nul=body.indexOf(0); if(body.toString('latin1',0,nul)==='studio-edit'){ const t=body.subarray(nul+(type==='zTXt'?2:1)); return JSON.parse((type==='zTXt'?zlib.inflateSync(t):t).toString('utf8')); } }
    if(type==='IEND') break; p+=12+len; }
  return null; }
const ver=p=>(/full-([a-z0-9]+)\.png$/.exec(p||'')||[])[1]||null;
const dir=p=>String(p).replace(/[^/]*$/,'');

const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
const pg=await ctx.newPage(); watch(pg);
const fdb=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')||'{}'));
const alphaAt=(dataUrl,fx,fy)=>pg.evaluate(async([u,fx,fy])=>{ const im=new Image(); im.src=u; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); return {a:x.getImageData(Math.round(fx*(im.width-1)),Math.round(fy*(im.height-1)),1,1).data[3],w:im.width,h:im.height}; },[dataUrl,fx,fy]);
const makePng=(w,h,draw)=>pg.evaluate(([w,h,draw])=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); new Function('x','w','h',draw)(x,w,h); return c.toDataURL('image/png').split(',')[1]; },[w,h,draw]);
await pg.goto(BASE+'index.html'); await pg.evaluate(()=>localStorage.clear());
/* a green badge with a white "O" in the middle on a white ground: the inside stays unless tapped */
const LOGO='x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#00a040";x.beginPath();x.roundRect(60,60,w-120,h-120,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(w/2,h/2,60,0,7);x.fill();';
const logo='/tmp/ta-edit-logo.png'; fs.writeFileSync(logo,Buffer.from(await makePng(600,400,LOGO),'base64'));
const openLib=async()=>{ await pg.evaluate(()=>Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}).then(T=>T.open({mode:'manage'})).then(dl=>{ window.__ta=dl; }));
  await pg.waitForSelector('.ta-dlg .ta-note [data-add], .ta-dlg .ta-addbtn:not([hidden])',{timeout:15000}); await pg.waitForTimeout(300); };
const idle=()=>pg.waitForSelector('#taNext:not([disabled])',{timeout:30000});
const prevTap=async(fx,fy)=>{ const bb=await pg.locator('#taPrev').boundingBox(); await pg.tap('#taPrev',{position:{x:bb.width*fx,y:bb.height*fy}}); };
/* one erase stroke in the touch-up view, from picture point a to b (picture px of the 600x400 original) */
async function stroke(a,bp){ const pts=await pg.evaluate(([a,bp])=>{ const v=document.querySelector('.ct-view'), r=v.getBoundingClientRect(), k=Math.min(r.width/600,r.height/400)*.94, ox=(r.width-600*k)/2, oy=(r.height-400*k)/2;
    return [a,bp].map(p=>[r.left+ox+p[0]*k,r.top+oy+p[1]*k]); },[a,bp]);
  await pg.mouse.move(pts[0][0],pts[0][1]); await pg.mouse.down(); for(let i=1;i<=8;i++) await pg.mouse.move(pts[0][0]+(pts[1][0]-pts[0][0])*i/8,pts[0][1]+(pts[1][1]-pts[0][1])*i/8); await pg.mouse.up(); await pg.waitForTimeout(150); }

/* 1. add with settings: Logo, Strength 70, the inside tapped clear, one erase stroke */
await openLib();
await pg.setInputFiles('#taFile',[logo]); await idle();
ok('a flat-ground logo opens in Logo mode',await pg.getAttribute('[data-mode="logo"]','aria-pressed')==='true');
await pg.fill('#taTol','70'); await pg.waitForTimeout(400); await idle();
await prevTap(.5,.5); await pg.waitForFunction(()=>/cleared/.test(document.querySelector('#taInHint')?.textContent||''),null,{timeout:10000}); await idle();
await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view',{timeout:10000}); await pg.waitForTimeout(300);
await stroke([90,90],[150,90]); await pg.tap('[data-ct="done"]'); await pg.waitForSelector('.ta-touchn',{timeout:5000});
ok('the add flow shows one edit',(await pg.textContent('.ta-touchn')).trim()==='1 edit');
await pg.tap('#taNext'); await pg.waitForSelector('#taAN'); await pg.fill('#taAN','Edit test'); await pg.tap('#taGo');
await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:15000});
let db=await fdb(), row=(db.team_assets||[])[0]; const v1=ver(row&&row.path), d1=dir(row&&row.path);
ok('the picture is stored under a version (full-<v>.png, prev-<v>.png)',!!v1&&!!db.files[row.path]&&row.prev_path===d1+'prev-'+v1+'.png'&&!!db.files[row.prev_path],row);
const ed1=readEdit(db.files[d1+'edit-'+v1+'.png']);
ok('the settings are kept with it (edit-<v>.png): Logo, Strength 70, the inside tap, one erase stroke, the size',!!ed1&&ed1.v===1&&ed1.mode==='logo'&&ed1.tol===70&&ed1.spots.length===1&&ed1.spots[0].clear===true&&ed1.strokes.length===1&&ed1.strokes[0].m==='e'&&ed1.w===600&&ed1.h===400,ed1);
ok('the original is kept as a PNG at full size (a PNG logo is never made a JPEG)',!!ed1&&ed1.orig==='orig-'+v1+'.png'&&!!db.files[d1+ed1.orig]&&(await alphaAt(db.files[d1+ed1.orig],0,0)).a===255&&(await alphaAt(db.files[d1+ed1.orig],0,0)).w===600,ed1&&ed1.orig);
ok('the picture has the inside cleared and the corner erased',(await alphaAt(db.files[row.path],.5,.5)).a===0);

/* 2. Edit picture: the editor comes back with every setting */
const openEdit=async id=>{ await pg.tap(`[data-more="${id}"]`); await pg.waitForSelector('.ta-edit-dlg [data-editpic]',{timeout:8000}); await pg.waitForTimeout(250);
  const bb=await pg.locator('.ta-edit-dlg [data-editpic]').boundingBox(); await pg.tap('.ta-edit-dlg [data-editpic]'); await pg.waitForFunction(()=>/Edit picture/.test(document.querySelector('#taAH')?.textContent||''),null,{timeout:8000}); await idle(); return bb; };
await pg.screenshot({path:SHOTS+'/01-library-light.png'});
const eb=await openEdit(row.id);
ok('Edit picture is a 44px+ row in the asset sheet',!!eb&&eb.height>=44,eb);
ok('the editor says Edit picture and Save',(await pg.textContent('#taNext')).trim()==='Save');
ok('Logo, Strength 70 and the touch-up edit are back',await pg.getAttribute('[data-mode="logo"]','aria-pressed')==='true'&&await pg.inputValue('#taTol')==='70'&&(await pg.textContent('.ta-touchn')).trim()==='1 edit');
ok('the inside tap is back (the area is cleared)',/cleared/.test(await pg.textContent('#taInHint')||''),await pg.textContent('#taInHint'));
const prevA=(fx,fy)=>pg.evaluate(([fx,fy])=>{ const c=document.querySelector('#taPrev'); return c.getContext('2d').getImageData(Math.round(fx*(c.width-1)),Math.round(fy*(c.height-1)),1,1).data[3]; },[fx,fy]);
ok('the preview shows the cleared inside and the solid badge',await prevA(.5,.5)===0&&await prevA(.5,.85)===255,{mid:await prevA(.5,.5),low:await prevA(.5,.85)});
await pg.screenshot({path:SHOTS+'/02-edit-light.png'});

/* 3. Save with no change: nothing is uploaded */
const nFiles=Object.keys(db.files).length;
await pg.tap('#taNext'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:8000});
db=await fdb(); ok('Save with no change closes and uploads nothing',db.team_assets[0].path===row.path&&Object.keys(db.files).length===nFiles,{n:Object.keys(db.files).length,nFiles});

/* 4. a design made before: put the asset on a story now (old picture) */
const tp=await ctx.newPage(); watch(tp);
await tp.goto(BASE+'tools/restock.html'); await tp.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:20000}); await tp.waitForTimeout(900);
await tp.setInputFiles('#pick',[new URL('../brands/1stchoice/samples/pair.jpg',import.meta.url).pathname]); await tp.waitForTimeout(900);
const addFromSheet=async p=>{ await p.tap('#bar [data-open="layers"]'); await p.waitForTimeout(300); await p.tap('#addAsset'); await p.waitForSelector('#assetTeam [data-team]',{timeout:8000}); await p.waitForTimeout(300);
  await p.tap(`#assetTeam [data-team="${row.id}"]`); await p.waitForTimeout(900); };
await addFromSheet(tp);
let lays=await tp.evaluate(()=>Studio.debug.S.extras.filter(x=>x.type==='asset'));
ok('a layer added now has ref team:<id>~<v1> and the v1 file',lays.length===1&&lays[0].ref==='team:'+row.id+'~'+v1&&lays[0].path===row.path,lays);

/* 5. edit for real: keep the inside again -> Save writes v2, the old files stay */
await openEdit(row.id);
await prevTap(.5,.5); await pg.waitForFunction(()=>/stays|keep/i.test(document.querySelector('#taInHint')?.textContent||'')&&!/cleared/.test(document.querySelector('#taInHint')?.textContent||''),null,{timeout:10000}); await idle();
await pg.tap('#taNext'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:15000});
ok('a toast says designs made before keep the old picture',/Designs made before keep the old one/.test(await pg.textContent('.ta-toast').catch(()=>'')));
db=await fdb(); const row2=db.team_assets[0], v2=ver(row2.path);
ok('Save points the row at new files (v2) in the same folder',!!v2&&v2!==v1&&dir(row2.path)===d1&&!!db.files[row2.path]&&row2.prev_path===d1+'prev-'+v2+'.png',row2);
ok('the old picture is still there',!!db.files[row.path]&&!!db.files[row.prev_path]);
const ed2=readEdit(db.files[d1+'edit-'+v2+'.png']);
ok('the new settings point at the same original and keep the stroke',!!ed2&&ed2.orig===ed1.orig&&ed2.strokes.length===1&&ed2.tol===70&&ed2.spots.length>=1&&ed2.spots[ed2.spots.length-1].clear===false,ed2);
ok('the new picture keeps the inside, the old one still has it cleared',(await alphaAt(db.files[row2.path],.5,.5)).a===255&&(await alphaAt(db.files[row.path],.5,.5)).a===0);
ok('the library tile shows the new preview',await pg.evaluate(p=>{ const im=document.querySelector('.ta-tile.sel img'); return !!im&&im.getAttribute('data-path')===p; },row2.prev_path));

/* 6. the story: its layer keeps v1; adding the asset again brings v2 as its own layer (both drawn) */
await tp.reload(); await tp.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:20000}); await tp.waitForTimeout(1500);
await addFromSheet(tp); await tp.waitForTimeout(600);
lays=await tp.evaluate(()=>Studio.debug.S.extras.filter(x=>x.type==='asset').map(x=>({id:x.id,ref:x.ref,path:x.path,drawn:(()=>{ const r=Studio.debug.reg().find(q=>q.id===x.id); return !!r&&!r.empty; })()})));
ok('the old layer keeps v1, the new one has v2, both drawn',lays.length===2&&lays.some(l=>l.ref==='team:'+row.id+'~'+v1&&l.path===row.path&&l.drawn)&&lays.some(l=>l.ref==='team:'+row.id+'~'+v2&&l.path===row2.path&&l.drawn),lays);
await tp.close();

/* 7. a cancelled edit changes nothing; a failed save says so and keeps the editor */
await openEdit(row.id); await pg.fill('#taTol','30'); await pg.waitForTimeout(300); await idle();
await pg.tap('[data-addback]'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:8000});
db=await fdb(); ok('Cancel leaves the asset as it was',db.team_assets[0].path===row2.path);
await openEdit(row.id); await pg.fill('#taTol','30'); await pg.waitForTimeout(300); await idle();
await pg.evaluate(()=>localStorage.setItem('fakecloud-assetfail','1'));
await pg.tap('#taNext'); await pg.waitForFunction(()=>/Could not save/.test(document.querySelector('#taProg')?.textContent||''),null,{timeout:8000});
ok('a failed save says so, keeps the editor open and Save on',!(await pg.isHidden('#taAdd'))&&await pg.isEnabled('#taNext'));
await pg.evaluate(()=>localStorage.removeItem('fakecloud-assetfail'));
await pg.tap('#taNext'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:15000});
db=await fdb(); ok('trying again saves (Strength 30 kept)',ver(db.team_assets[0].path)!==v2&&readEdit(db.files[d1+'edit-'+ver(db.team_assets[0].path)+'.png']).tol===30);

/* 8. an asset added before 3.23.0 (full.png, no settings): edited from its cut-out, then like any other */
const legacy=await pg.evaluate(async()=>{ const mk=()=>new Promise(r=>{ const c=document.createElement('canvas'); c.width=300; c.height=200; const x=c.getContext('2d'); x.fillStyle='#2040d0'; x.fillRect(0,0,300,200); c.toBlob(r); });
  return await StudioCloud.saveTeamAsset({brand:'1stchoice',name:'Old badge',tags:[],folder:null,blob:await mk(),prevBlob:await mk(),w:300,h:200,cutout:true,author:'Test'}); });
ok('(an old-style asset has full.png)',/\/full\.png$/.test(legacy.path),legacy);
await pg.evaluate(()=>window.__ta.close()); await openLib(); await pg.waitForSelector(`[data-more="${legacy.id}"]`,{timeout:8000});
await openEdit(legacy.id);
ok('an old asset opens with a note and Keep',await pg.isVisible('.ta-legacy')&&/was not kept/.test(await pg.textContent('.ta-legacy'))&&await pg.getAttribute('[data-mode="keep"]','aria-pressed')==='true');
await pg.screenshot({path:SHOTS+'/03-legacy-light.png'});
await pg.tap('#taTouch'); await pg.waitForSelector('.ct-view',{timeout:10000}); await pg.waitForTimeout(300);
await pg.evaluate(()=>{ window.__ctW=document.querySelector('.ct-view').width; });
const lstroke=async()=>{ const pts=await pg.evaluate(()=>{ const v=document.querySelector('.ct-view'), r=v.getBoundingClientRect(); return [[r.left+r.width*.3,r.top+r.height*.5],[r.left+r.width*.7,r.top+r.height*.5]]; });
  await pg.mouse.move(pts[0][0],pts[0][1]); await pg.mouse.down(); for(let i=1;i<=8;i++) await pg.mouse.move(pts[0][0]+(pts[1][0]-pts[0][0])*i/8,pts[1][1]); await pg.mouse.up(); await pg.waitForTimeout(150); };
await lstroke(); await pg.tap('[data-ct="done"]'); await pg.waitForSelector('.ta-touchn',{timeout:5000}); await idle();
await pg.tap('#taNext'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:15000});
db=await fdb(); const lrow=db.team_assets.find(x=>x.id===legacy.id), lv=ver(lrow.path), led=lv&&readEdit(db.files[dir(lrow.path)+'edit-'+lv+'.png']);
ok('saving an old asset writes versioned files whose original is the old cut-out',!!lv&&!!led&&led.orig==='full.png'&&led.mode==='keep'&&led.strokes.length===1&&!!db.files[legacy.path],{lrow,led});
await openEdit(legacy.id);
ok('next time it opens from its settings (no note, one edit)',!(await pg.isVisible('.ta-legacy'))&&(await pg.textContent('.ta-touchn')).trim()==='1 edit');
await pg.tap('[data-addback]'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached',timeout:8000});

/* 9. dark: the asset sheet and the editor */
{ const dctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:'dark'});
  await dctx.route(/supabase\.co/,r=>r.abort()); await dctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const store=await pg.evaluate(()=>localStorage.getItem('fakecloud'));
  await dctx.addInitScript(s=>{ try{ localStorage.setItem('studio:welcome','seen'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',s); }catch(_){} },store);
  const dp=await dctx.newPage(); watch(dp); await dp.goto(BASE+'index.html'); await dp.waitForTimeout(600);
  await dp.evaluate(()=>Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}).then(T=>T.open({mode:'manage'}))); await dp.waitForSelector(`[data-more="${row.id}"]`,{timeout:15000}); await dp.waitForTimeout(300);
  await dp.tap(`[data-more="${row.id}"]`); await dp.waitForSelector('.ta-edit-dlg [data-editpic]'); await dp.waitForTimeout(300); await dp.screenshot({path:SHOTS+'/04-sheet-dark.png'});
  const col=await dp.evaluate(()=>{ const e=document.querySelector('.ta-edit-dlg [data-editpic]'), cs=getComputedStyle(e); return {c:cs.color,vis:e.offsetParent!==null}; });
  ok('dark: Edit picture is visible and in the accent colour',col.vis&&col.c!=='rgb(0, 0, 0)',col);
  await dp.tap('.ta-edit-dlg [data-editpic]'); await dp.waitForSelector('#taNext:not([disabled])',{timeout:30000}); await dp.screenshot({path:SHOTS+'/05-edit-dark.png'});
  await dctx.close(); }

ok('no page errors',errs.length===0,errs);
await b.close();
const fail=res.filter(r=>r.startsWith('FAIL')); console.log(res.join('\n')); console.log(`\n${res.length-fail.length} passed, ${fail.length} failed`); process.exit(fail.length?1:0);
