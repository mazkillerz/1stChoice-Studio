/* 3.45.1 save rebuild (SAVE_AUDIT.md). The REAL assets/cloud.js against tests/_supa.mjs (storage answers like the real bucket), with
   iPhone Safari's upload bug copied in Chromium (IOS_EMPTY_UPLOADS: a Blob that came out of IndexedDB uploads as an EMPTY body, so the
   cloud answers 400 "No content provided"). Phones: iPhone Safari (iOS UA), the iPhone Home Screen app (standalone), Android Chrome.
   0. Before the fix (the 3.45.0 code, from git): Create on "iPhone", Save to the team shows "Upload: No content provided" (the partner's message).
   1. The partner's case now: the same save works; the saved design opened again, a photo added, Update: the same design, every file in full.
   2. Home Screen app, a tool page opened from Continue editing (its photo comes from IndexedDB): saves; the picture size is in the save log;
      the team sign-in says the Home Screen app keeps its own sign-in. Android Chrome: saves.
   3. Cloud level: the bug is real in this copy (the old way gets "No content provided"), the save service gets the same photo through;
      unreadable bytes → drawn again; nothing to draw → plain words, nothing sent; 0-byte, HEIC, GIF; a file over the limit made smaller;
      every multipart upload empty → raw bytes; said yes but missing / cut short → sent again; still missing → plain words, nothing left;
      the design row refused → kept on the phone, sent later; the sign-in ran out mid-upload → renewed once, finished.
   4. Editor: sign-in ran out and can't be renewed → "Saved on this phone", Home says Sign in, then sent; or sign in from the dialog and the
      same save finishes; someone else saved it → Cancel / Save as a copy / Update anyway; a double tap is one save; a failure shows plain
      words + Try again, and Try again works; out of room with no signal → says so, the design stays.
   Run: server on :8080 (or BASE=...), then node tests/save-rebuild.mjs. Exit 1 on any FAIL. */
import { chromium } from 'playwright';
import { execSync } from 'child_process';
import { supa, realCloudPage, IOS_EMPTY_UPLOADS } from './_supa.mjs';
import { chooseTeam, chooseMe } from './_saveflow-helpers.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const ROOT=new URL('..',import.meta.url).pathname;
const PHOTO=ROOT+'brands/1stchoice/samples/pair.jpg', PHOTO2=ROOT+'brands/1stchoice/samples/shelf.jpg';
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const CFG={stallMs:2500,replyMs:4000,lockMs:1500};
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,600)+')':'')); };
const t0=Date.now(), b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const STANDALONE=()=>{ Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true}); const mm=window.matchMedia.bind(window);
  window.matchMedia=q=>/display-mode:\s*standalone/.test(q)?{matches:true,media:q,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){ return false; }}:mm(q); };
/* A1: the phone refuses a canvas over a memory budget (window.__noBig pixels), the way iOS gives no 2D context when it runs out:
   only canvases made after the page started (the export ones), so the screen keeps working */
const NOBIG=()=>{ const mk=document.createElement.bind(document), g=HTMLCanvasElement.prototype.getContext;
  document.createElement=function(t,o){ const el=mk(t,o); if(String(t).toLowerCase()==='canvas') el.__late=true; return el; };
  HTMLCanvasElement.prototype.getContext=function(k,o){ if(this.__late&&window.__noBig&&this.width*this.height>window.__noBig) return null; return g.call(this,k,o); }; };
const FULL=()=>{ const put=IDBObjectStore.prototype.put; IDBObjectStore.prototype.put=function(v,k){ if(window.__full&&String(k).startsWith('outbox:')) throw new DOMException('The quota has been exceeded.','QuotaExceededError'); return put.call(this,v,k); }; };
/* a phone: iPhone Safari unless o.ua says otherwise; the iPhone bug unless o.ios===false */
async function phone(o={}){ const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',userAgent:o.ua||IOS});
  const api=await supa(ctx); await realCloudPage(ctx,{config:{...CFG,...(o.config||{})}});
  if(o.ios!==false) await ctx.addInitScript(IOS_EMPTY_UPLOADS,o.bug||{});
  if(o.standalone) await ctx.addInitScript(STANDALONE);
  if(o.full) await ctx.addInitScript(FULL);
  if(o.nobig) await ctx.addInitScript(NOBIG);
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  if(o.old) for(const [f,body] of Object.entries(o.old)) await ctx.route(new RegExp(f.replace(/[./]/g,m=>'\\'+m)+'(\\?|$)'),r=>r.fulfill({contentType:'application/javascript',body}));
  api.db.collections.push({id:'c-phones',brand:'1stchoice',name:'Phones'},{id:'c-collabs',brand:'1stchoice',name:'Collabs'});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push((o.tag||'')+': '+e.message));
  return {ctx,api,pg}; }
const isPic=x=>!!x&&x.length>8&&((x[0]===0xFF&&x[1]===0xD8&&x[2]===0xFF)||(x[0]===0x89&&x[1]===0x50)||x.subarray(8,12).toString()==='WEBP');
const files=row=>[...(row&&row.photo_paths||[]),row&&row.thumb_path].filter(Boolean);
const arrived=(api,row)=>!!row&&files(row).length>0&&files(row).every(p=>api.meta[p]&&api.meta[p].size>0&&isPic(api.meta[p].bytes));
const log=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:savelog')||'[]'));
/* Create */
const cready=async pg=>{ await pg.waitForFunction(()=>window.CRUI&&window.BD&&BD.util.frames().length>0,null,{timeout:30000}); await pg.waitForTimeout(600); };
const photosIn=pg=>pg.evaluate(()=>BD.main.find('Image').filter(n=>{ const id=String(n.getAttr('imgId')||''); return id&&!id.startsWith('brand:'); }).length);
const crDone=async pg=>{ await pg.waitForFunction(()=>{ const el=document.getElementById('crSt'); return el&&el.textContent.trim()&&!el.querySelector('.spin'); },null,{timeout:45000,polling:100}).catch(()=>{});
  return pg.evaluate(()=>{ const el=document.getElementById('crSt'); return {t:el.textContent.trim(),ok:el.classList.contains('ok'),wait:el.classList.contains('wait'),retry:!!document.getElementById('crRetryBtn')}; }); };
async function createFirstSave(pg,name){
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await cready(pg);
  const n0=await photosIn(pg); await pg.setInputFiles('#crPick',PHOTO);
  await pg.waitForFunction(n=>BD.main.find('Image').filter(x=>{ const id=String(x.getAttr('imgId')||''); return id&&!id.startsWith('brand:'); }).length>n,n0,{timeout:20000}).catch(()=>{});
  await pg.waitForTimeout(600);
  await pg.tap('#crBar [data-cr="save"]'); await pg.waitForSelector('#crGo'); await pg.waitForTimeout(400);
  await pg.tap('#crWhere [data-where="team"]'); await pg.waitForSelector('#crCols [data-col]',{timeout:15000}); await pg.tap('#crCols [data-col="Collabs"]');
  await pg.fill('#crTName',name); await pg.tap('#crTeamOnly');
  return crDone(pg); }
/* tool pages */
const tool=async(pg,url)=>{ await pg.goto(BASE+url); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100,timeout:20000}); await pg.waitForTimeout(600); };
const pick=async(pg,f)=>{ await pg.setInputFiles('#pick',f||PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100,timeout:20000}); };
const teamDone=async pg=>{ await pg.waitForFunction(()=>{ const t=document.getElementById('teamStatus'), r=document.getElementById('teamRetry');
    return !t.querySelector('.spin')&&(t.classList.contains('ok')||t.classList.contains('wait')||(r&&!r.hidden)||/^(Not saved|Couldn’t|The |This |A photo)/.test(document.getElementById('status').textContent)); },null,{timeout:60000,polling:100}).catch(()=>{});
  return pg.evaluate(()=>{ const t=document.getElementById('teamStatus'), r=document.getElementById('teamRetry'); return {line:t.textContent.trim(),ok:t.classList.contains('ok'),wait:t.classList.contains('wait'),msg:document.getElementById('status').textContent.trim(),retry:!!r&&!r.hidden}; }); };
const edit=async pg=>{ await pg.keyboard.press('Escape'); await pg.waitForTimeout(400); await pg.evaluate(()=>{ const S=Studio.debug.S; S.values.small=S.values.small==='__none'?'':'__none'; Studio.debug.render(); }); await pg.waitForTimeout(300); };
const sheet=async pg=>{ await pg.tap('#barSave'); await pg.waitForTimeout(600); await pg.waitForFunction(()=>document.getElementById('teamOn'),null,{polling:100}); await pg.waitForTimeout(1200); };

/* ---- 0. before the fix: the 3.45.0 code (git) on "iPhone" gets the partner's message ---- */
let OLD=null; try{ OLD={}; for(const f of ['assets/cloud.js','assets/studio.js','tools/create.js']) OLD[f]=execSync('git show ce3f12f:'+f,{cwd:ROOT,encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','ignore']}); }catch(_){ OLD=null; }
if(OLD){ const {ctx,api,pg}=await phone({old:OLD,tag:'0'});
  const s=await createFirstSave(pg,'Before the fix');
  ok('0. before the fix (3.45.0) on iPhone: Create → Save to the team ends in "No content provided" (the partner\'s message), nothing saved',/No content provided/.test(s.t)&&!api.db.designs.length&&api.uploads.some(u=>u.len===0),{s,uploads:api.uploads.map(u=>u.path.split('/').pop()+':'+u.len+':'+(u.status||''))});
  await ctx.close(); }
else res.push('SKIP 0. the 3.45.0 code is not in git here');

/* ---- 1. the partner's case, now ---- */
{ const {ctx,api,pg}=await phone({tag:'1'}); const N='1. iPhone Safari, Create: ';
  const s=await createFirstSave(pg,'Partner story');
  let row=api.db.designs.find(d=>d.name==='Partner story');
  ok(N+'a photo kept on the phone saves to the team ("Saved to the team")',s.ok&&/Saved to the team/.test(s.t)&&!!row,s);
  ok(N+'...its photo and cover arrived in full, nothing was sent empty',arrived(api,row)&&api.uploads.every(u=>u.size>0)&&await pg.evaluate(()=>window.__iosEmptied===0),{files:files(row).map(p=>api.meta[p]&&api.meta[p].size),up:api.uploads.map(u=>u.size)});
  const id=row&&row.id;
  /* edit the saved design: open it again, add a photo (kept on the phone), change something, Update */
  await pg.goto(BASE+'tools/create.html?design='+id); await cready(pg);
  await pg.waitForFunction(()=>window.CR&&BD.main.find('Image').some(n=>{ const id=String(n.getAttr('imgId')||''); return id&&!id.startsWith('brand:')&&BD.IMGS.get(id); }),null,{timeout:20000}).catch(()=>{});
  const n1=await photosIn(pg); await pg.setInputFiles('#crPick',PHOTO2);
  await pg.waitForFunction(n=>BD.main.find('Image').filter(x=>{ const id=String(x.getAttr('imgId')||''); return id&&!id.startsWith('brand:'); }).length>n,n1,{timeout:20000}).catch(()=>{});
  await pg.evaluate(()=>CR.addElement('divider')); await pg.waitForTimeout(500);
  await pg.tap('#crBar [data-cr="save"]'); await pg.waitForSelector('#crGo'); await pg.waitForTimeout(500);
  const btn=await pg.evaluate(()=>({go:document.getElementById('crGo').textContent.trim(),on:document.getElementById('crTeamOn').checked}));
  const up0=api.uploads.length; await pg.tap('#crTeamOnly'); const s2=await crDone(pg);
  row=api.db.designs.find(d=>d.id===id);
  ok(N+'opened again, a photo added, Update: "Saved to the team", still ONE design with the same id',btn.on&&/^Update/.test(btn.go)&&s2.ok&&api.db.designs.length===1&&!!row,{btn,s2,rows:api.db.designs.length});
  ok(N+'...it has both photos and every file arrived in full (nothing sent empty)',(row.photo_paths||[]).length===2&&arrived(api,row)&&api.uploads.slice(up0).every(u=>u.size>0&&u.status===200)&&await pg.evaluate(()=>window.__iosEmptied===0),{paths:row.photo_paths,up:api.uploads.slice(up0).map(u=>u.size+':'+u.status)});
  ok(N+'...the design it replaced is kept in Versions',api.db.design_versions.some(v=>v.design_id===id),api.db.design_versions.length);
  const l=await log(pg);
  ok(N+'the save log has it: iPhone, Safari, browser tab, "updated", each file with its size',l[0]&&l[0].job==='update'&&l[0].res==='updated'&&/^iPhone iOS 18\.1 · Safari 18\.1 · browser tab$/.test(l[0].dev)&&(l[0].files||[]).some(f=>f.ok&&f.kb>0),l[0]);
  /* a double tap on "Only save to the team" is one save */
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300); await pg.evaluate(()=>CR.addElement('divider')); await pg.waitForTimeout(400);
  await pg.tap('#crBar [data-cr="save"]'); await pg.waitForSelector('#crTeamOnly'); await pg.waitForTimeout(500);
  api.mode.slowMs=500; const v1=api.db.design_versions.length;
  await pg.evaluate(()=>{ const b=document.getElementById('crTeamOnly'); b.click(); setTimeout(()=>b.click(),120); }); const s3=await crDone(pg); await pg.waitForTimeout(1500); api.mode.slowMs=0;
  ok(N+'a double tap on "Only save to the team" is ONE save (one version kept, still one design)',s3.ok&&api.db.designs.length===1&&api.db.design_versions.length-v1===1,{s3,versions:api.db.design_versions.length-v1});
  await ctx.close(); }

/* ---- 2. the Home Screen app: a tool page from Continue editing (its photo comes back from IndexedDB) ---- */
{ const {ctx,api,pg}=await phone({standalone:true,tag:'2'}); const N='2. iPhone Home Screen app: ';
  await tool(pg,'tools/restock.html'); await pick(pg); await pg.waitForTimeout(3000);   // the draft keeps the photo on the phone
  await tool(pg,'tools/restock.html?draft=1'); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100,timeout:20000}).catch(()=>{});
  const fromPhone=await pg.evaluate(()=>{ const p=Studio.debug.S.photos[0]; return !!(p&&p.file&&window.__iosIsMarked(p.file)); });
  ok(N+'(the photo of the unfinished story was read back from the phone\'s storage)',fromPhone);
  await sheet(pg); await chooseTeam(pg,'Phones'); await pg.tap('#save'); const s=await teamDone(pg);
  const row=api.db.designs[0];
  ok(N+'Continue editing → Save: picture + "Saved to the team", the photo arrived in full',s.ok&&/Saved to the team/.test(s.line)&&arrived(api,row)&&await pg.evaluate(()=>window.__iosEmptied===0),{s,files:row&&files(row).map(p=>api.meta[p]&&api.meta[p].size)});
  const l=await log(pg), pic=l.find(x=>x.job==='picture'), team=l.find(x=>x.job==='new');
  ok(N+'the save log says Home Screen app, the picture size (2160×3840 at 2×) and the team save',!!pic&&pic.size==='2160×3840'&&pic.scale===2&&pic.kb>0&&/Home Screen app/.test(pic.dev)&&!!team&&team.res==='saved'&&/Home Screen app/.test(team.dev),{pic,team:team&&{res:team.res,dev:team.dev}});
  await pg.evaluate(async()=>{ const C=await Studio.lab.cloud(); await C.signOut(); Studio.lab.ensureMember('Saved designs are shared with the team.'); });
  await pg.waitForSelector('#siPass',{timeout:8000}).catch(()=>{});
  const note=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); return d?d.textContent:''; });
  ok(N+'the team sign-in says this app keeps its own sign-in, apart from the browser',/Home Screen keeps its own sign-in, apart from the browser/.test(note),note.slice(0,200));
  await pg.evaluate(()=>{ const x=document.getElementById('siCancel'); if(x) x.click(); });
  await ctx.close(); }
{ const {ctx,api,pg}=await phone({ua:ANDROID,ios:false,tag:'2b'}); const N='2. Android Chrome: ';
  await tool(pg,'tools/restock.html'); await pick(pg); await sheet(pg); await chooseTeam(pg,'Phones'); await pg.tap('#save'); const s=await teamDone(pg);
  const l=await log(pg), team=l.find(x=>x.job==='new');
  ok(N+'picture + "Saved to the team", files in full, logged as Android Chrome',s.ok&&arrived(api,api.db.designs[0])&&!!team&&/^Android 14 · Chrome 131 · browser tab$/.test(team.dev),{s,dev:team&&team.dev});
  await ctx.close(); }

/* ---- 3. the cloud level ---- */
const hub=async pg=>{ await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio&&Studio.lab,null,{polling:100,timeout:20000}); await pg.waitForTimeout(600); };
async function cloudPage(o){ const x=await phone(o); await hub(x.pg);
  await x.pg.evaluate(async()=>{ await Studio.lab.cloud();
    window.T={ pic:async(w,h,type,q)=>{ const c=document.createElement('canvas'); c.width=w||640; c.height=h||480; const g=c.getContext('2d');
        for(let i=0;i<80;i++){ g.fillStyle='hsl('+(i*47%360)+',70%,'+(30+i%40)+'%)'; g.fillRect((i*53)%c.width,(i*29)%c.height,c.width/5,c.height/5); }
        return new Promise(r=>c.toBlob(r,type||'image/jpeg',q||.9)); },
      noisy:async(w,h,type)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'), d=g.createImageData(w,h);
        for(let i=0;i<d.data.length;i+=4){ d.data[i]=Math.random()*255; d.data[i+1]=Math.random()*255; d.data[i+2]=Math.random()*255; d.data[i+3]=255; } g.putImageData(d,0,0);
        return new Promise(r=>c.toBlob(r,type||'image/jpeg',.95)); },
      keep:async(k,bl)=>{ await Studio.lab.idb.put('t:'+k,bl); return Studio.lab.idb.get('t:'+k); },   // a copy that went through IndexedDB
      save:async(o)=>{ const trace=[]; try{ const id=await StudioCloud.saveDesign({brand:'1stchoice',tool:'restock',kind:'design',recipe:{v:2,values:{}},collections:['Phones'],author:'Tester',format:'story',trace,...o,thumb:o.thumb===undefined?await T.pic(120,213):o.thumb}); return {id,trace}; }
        catch(e){ return {err:e.message,code:e.code,plain:!!e.plain,offline:!!e.offline,later:!!e.later,trace}; } } }; });
  return x; }
{ const {ctx,api,pg}=await cloudPage({tag:'3'}); const N='3. ';
  const a1=await pg.evaluate(async()=>{ const back=await T.keep('a1',await T.pic());
    const c=window.supabase.createClient(STUDIO_CONFIG.supabaseUrl,STUDIO_CONFIG.supabaseKey,{auth:{persistSession:false}});
    const r=await c.storage.from(STUDIO_CONFIG.bucket).upload('1stchoice/_t/a1.jpg',back,{upsert:true,contentType:'image/jpeg'});
    return {err:r.error&&r.error.message,emptied:window.__iosEmptied}; });
  ok(N+'the iPhone bug is copied here: a photo read back from the phone, uploaded the old way, gets "No content provided"',/No content provided/.test(a1.err||'')&&a1.emptied===1,a1);
  const a2=await pg.evaluate(async()=>{ const bl=await T.pic(); const back=await T.keep('a2',bl), n0=window.__iosEmptied;
    try{ const p=await StudioCloud.putFile('1stchoice/_t/a2.jpg',await StudioCloud.prepareFile(back)); return {p,size:bl.size,emptied:window.__iosEmptied-n0}; }catch(e){ return {err:e.message}; } });
  ok(N+'...the same photo through the save service arrives in full, nothing sent empty',!!a2.p&&api.meta['1stchoice/_t/a2.jpg']&&api.meta['1stchoice/_t/a2.jpg'].size===a2.size&&a2.emptied===0,{a2,got:api.meta['1stchoice/_t/a2.jpg']&&api.meta['1stchoice/_t/a2.jpg'].size});
  const a3=await pg.evaluate(async()=>{ const one=await T.save({name:'Partner API',photos:[{blob:await T.keep('a3',await T.pic())}],thumb:await T.keep('a3t',await T.pic(120,213))}); if(!one.id) return one;
    const d=await StudioCloud.getDesign(one.id);
    const two=await T.save({id:one.id,name:'Partner API',recipe:{v:2,values:{h:'two'}},photos:[{blob:await T.keep('a3b',await T.pic(800,600))}],thumb:await T.keep('a3t2',await T.pic(120,213)),baseSig:d.sig}); return {one:one.id,two:two.id||two.err,sig:d.sig}; });
  let row=api.db.designs.find(d=>d.id===a3.one);
  ok(N+'a saved design updated with a photo read back from the phone (the partner\'s Update): same design, new content, files in full',!!a3.sig&&a3.two===a3.one&&api.db.designs.filter(d=>d.name==='Partner API').length===1&&row.recipe.values.h==='two'&&arrived(api,row),a3);
  const a5=await pg.evaluate(async()=>T.save({name:'Zero',photos:[{blob:new Blob([],{type:'image/jpeg'}),remake:()=>T.pic()}]}));
  ok(N+'an empty (0-byte) photo is drawn again from the screen and saved',!!a5.id&&a5.trace.some(t=>/remade/.test(t.how||'')),a5);
  const up6=api.uploads.length;
  const a6=await pg.evaluate(async()=>T.save({name:'Zero only',photos:[{blob:new Blob([],{type:'image/jpeg'})}]}));
  ok(N+'...with nothing to draw it from: plain words, nothing sent, no design',/could not be read on this phone\. Add it again, then save\./.test(a6.err||'')&&a6.plain&&!a6.later&&api.uploads.length===up6&&!api.db.designs.some(d=>d.name==='Zero only'),a6);
  const heic=new Uint8Array(64); heic.set([0,0,0,24,0x66,0x74,0x79,0x70,0x68,0x65,0x69,0x63],0);
  const a7=await pg.evaluate(async h=>{ const hb=new Blob([new Uint8Array(h)],{type:'image/heic'}); return {with:await T.save({name:'Heic fixed',photos:[{blob:hb,remake:()=>T.pic()}]}),without:await T.save({name:'Heic',photos:[{blob:hb}]})}; },[...heic]);
  ok(N+'a HEIC photo is turned into a JPEG from the screen; with nothing to draw from it says to save it as a JPG',!!a7.with.id&&/Save it as a JPG/.test(a7.without.err||'')&&!api.db.designs.some(d=>d.name==='Heic'),a7);
  const a8=await pg.evaluate(async()=>{ const g=new Uint8Array(64); g.set([0x47,0x49,0x46,0x38,0x39,0x61]); return T.save({name:'Gif',photos:[{blob:new Blob([g],{type:'image/gif'})}]}); });
  ok(N+'a GIF (a type the bucket does not take) is stopped before sending, in plain words',/photo type can’t be saved here/.test(a8.err||'')&&!api.db.designs.some(d=>d.name==='Gif'),a8);
  const a9=await pg.evaluate(async()=>{ STUDIO_CONFIG.uploadMax=150000; const big=await T.noisy(700,700); const r=await T.save({name:'Big',photos:[{blob:big}]}); delete STUDIO_CONFIG.uploadMax; return {...r,was:big.size}; });
  row=api.db.designs.find(d=>d.name==='Big');
  ok(N+'a photo over the bucket\'s limit is made smaller until it fits (never refused)',!!a9.id&&a9.was>150000&&!!row&&api.meta[row.photo_paths[0]].size<=150000&&a9.trace.some(t=>/smaller/.test(t.how||'')),{was:a9.was,now:row&&api.meta[row.photo_paths[0]].size,how:a9.trace&&a9.trace.map(t=>t.how)});
  api.mode.dropFiles=1; const a11=await pg.evaluate(async()=>T.save({name:'Dropped',photos:[{blob:await T.pic()}]}));
  row=api.db.designs.find(d=>d.name==='Dropped');
  ok(N+'the cloud said yes but the photo is not there: found before the design is written, sent again, saved',!!a11.id&&arrived(api,row)&&a11.trace.some(t=>t.f==='arrived'&&t.res==='sent again'),a11.trace&&a11.trace.slice(-2));
  api.mode.cut=1; const a12=await pg.evaluate(async()=>T.save({name:'Cut short',photos:[{blob:await T.pic()}]}));
  row=api.db.designs.find(d=>d.name==='Cut short');
  ok(N+'a photo that arrived cut short is sent again, saved in full',!!a12.id&&arrived(api,row)&&row.photo_paths.every(p=>api.uploads.filter(u=>u.path===p).length===2),a12.trace&&a12.trace.slice(-2));
  api.mode.dropFiles=3; const a13=await pg.evaluate(async()=>T.save({name:'Never there',newId:'a13never',photos:[{blob:await T.pic()}]})); api.mode.dropFiles=0;
  ok(N+'still not there after sending again: plain words, no design, nothing left behind',/did not arrive in full/.test(a13.err||'')&&!api.db.designs.some(d=>d.name==='Never there')&&!Object.keys(api.files).some(f=>f.includes('a13never')),{err:a13.err,left:Object.keys(api.files).filter(f=>f.includes('a13never'))});
  api.mode.expired=1; const a15=await pg.evaluate(async()=>T.save({name:'Expired once',photos:[{blob:await T.pic()}]}));
  ok(N+'the sign-in ran out mid-upload: renewed once, the save finishes',!!a15.id&&arrived(api,api.db.designs.find(d=>d.name==='Expired once'))&&api.log.some(l=>/\/auth\/v1\/token/.test(l)),{a15:a15.err||a15.id});
  /* the design row refused once: tried again at once; refused 3 times: kept on the phone (outbox), the files stay, sent later */
  api.mode.failRows=1; const a14a=await pg.evaluate(async()=>T.save({name:'Row busy once',photos:[{blob:await T.pic()}]}));
  ok(N+'the design row refused once (server busy): tried again at once, saved',!!a14a.id&&arrived(api,api.db.designs.find(d=>d.name==='Row busy once')),a14a.err||a14a.id);
  api.mode.failRows=3; const a14=await pg.evaluate(async()=>{ const L=Studio.lab, C=await L.cloud(), id=L.newDesignId();
    try{ await L.teamSend(C,{brand:'1stchoice',tool:'restock',newId:id,name:'Row refused',kind:'design',recipe:{v:2},photos:[{blob:await T.keep('a14',await T.pic())}],thumb:await T.pic(120,213),collections:['Phones']}); return {id,sent:true}; }
    catch(e){ return {id,err:e.message,queued:!!e.queued,box:L.outboxList('1stchoice').map(x=>x.id)}; } });
  ok(N+'the design row refused (team storage busy): "Saved on this phone", kept to send later',a14.queued&&/^Saved on this phone\. The team storage is busy/.test(a14.err)&&a14.box.includes(a14.id)&&!api.db.designs.some(d=>d.name==='Row refused'),a14);
  const sent=await pg.evaluate(()=>Studio.lab.outboxFlush('1stchoice',{quiet:true}));
  row=api.db.designs.find(d=>d.name==='Row refused');
  ok(N+'...sent later: one design, every file there',sent===1&&!!row&&row.id===a14.id&&arrived(api,row)&&!(await pg.evaluate(()=>Studio.lab.outboxList('1stchoice').length)),{sent,row:!!row});
  await ctx.close(); }
{ const {ctx,api,pg}=await cloudPage({bug:{unreadable:true},tag:'3u'}); const N='3. ';
  const a4=await pg.evaluate(async()=>{ const back=await T.keep('a4',await T.pic()); return T.save({name:'Unreadable',photos:[{blob:back,remake:()=>T.pic()}]}); });
  ok(N+'a photo whose bytes can no longer be read (iPhone "WebKitBlobResource error 1") is drawn again from the screen and saved',!!a4.id&&a4.trace.some(t=>/remade/.test(t.how||''))&&arrived(api,api.db.designs.find(d=>d.name==='Unreadable')),a4.err||a4.trace.map(t=>t.how+' '+(t.notes||'')));
  const up=api.uploads.length;
  const a4b=await pg.evaluate(async()=>{ const back=await T.keep('a4b',await T.pic()); return T.save({name:'Unreadable only',photos:[{blob:back}]}); });
  ok(N+'...unreadable and nothing on screen: plain words, nothing sent, no design',/could not be read on this phone/.test(a4b.err||'')&&api.uploads.length===up&&!api.db.designs.some(d=>d.name==='Unreadable only'),a4b);
  await ctx.close(); }
{ const {ctx,api,pg}=await cloudPage({bug:{all:true},tag:'3r'}); const N='3. ';
  const a10=await pg.evaluate(async()=>{ const r=await T.save({name:'Raw',photos:[{blob:await T.pic()}]}); return {...r,raw:StudioCloud._rawOnly&&StudioCloud._rawOnly()}; });
  const row=api.db.designs.find(d=>d.name==='Raw'), ph=row&&row.photo_paths[0], tries=api.uploads.filter(u=>u.path===ph);
  ok(N+'every multipart upload arrives empty: the photo is sent again as raw bytes, then everything goes that way',!!a10.id&&arrived(api,row)&&tries.length===2&&tries[0].len===0&&tries[1].ct==='image/jpeg'&&tries[1].status===200&&a10.raw===true&&api.uploads.filter(u=>u.path===row.thumb_path).length===1,{id:a10.id,err:a10.err,tries,raw:a10.raw});
  await ctx.close(); }

/* ---- 3c. making the picture (A1-A3) ---- */
{ const {ctx,api,pg}=await phone({nobig:true,tag:'3c'}); const N='3c. making the picture: ';
  const OTHER=BASE.includes('127.0.0.1')?BASE.replace('127.0.0.1','localhost'):BASE.replace('localhost','127.0.0.1');
  await tool(pg,'tools/restock.html'); await pick(pg);
  const c2=await pg.evaluate(async()=>{ const c=document.createElement('canvas'); c.width=300; c.height=200; const g=c.getContext('2d'); g.fillStyle='#c33'; g.fillRect(0,0,300,200);
    const head=async b=>b?[...new Uint8Array(await b.slice(0,4).arrayBuffer())].join(','):null;
    c.toBlob=cb=>cb(null); const b1=await Studio.lab.canvasBlob(c,'image/png');
    c.toBlob=cb=>cb(new Blob([],{type:'image/png'})); const b2=await Studio.lab.canvasBlob(c,'image/png');
    return {b1:b1&&b1.size,h1:await head(b1),b2:b2&&b2.size,h2:await head(b2)}; });
  ok(N+'toBlob gives nothing, or an empty file (A2): the picture is made the other way (toDataURL), a real PNG',c2.b1>100&&c2.h1==='137,80,78,71'&&c2.b2>100&&c2.h2==='137,80,78,71',c2);
  const c3=await pg.evaluate(async u=>{ const im=new Image(); im.src=u; await im.decode(); const c=document.createElement('canvas'); c.width=200; c.height=150; c.getContext('2d').drawImage(im,0,0,200,150);
    let tainted=false; try{ c.toDataURL(); }catch(e){ tainted=e.name==='SecurityError'; }
    const t=Date.now(); let r, threw=false; try{ r=await Studio.lab.canvasBlob(c,'image/png'); }catch(_){ threw=true; } return {tainted,blob:r===null?null:(r&&r.size),threw,ms:Date.now()-t}; },OTHER+'brands/1stchoice/samples/pair.jpg');
  ok(N+'a picture from another site spoils the canvas (A3): read as "could not make it" at once, no crash, no wait',c3.tainted&&c3.blob===null&&!c3.threw&&c3.ms<3000,c3);
  const picSave=async lim=>{ const n0=(await log(pg)).filter(x=>x.job==='picture').length; await sheet(pg); await chooseMe(pg); await pg.evaluate(l=>{ window.__noBig=l; },lim); await pg.tap('#save');
    await pg.waitForFunction(n=>JSON.parse(localStorage.getItem('studio:savelog')||'[]').filter(x=>x.job==='picture').length>n,n0,{timeout:60000,polling:200}).catch(()=>{}); await pg.waitForTimeout(1500);
    const out=await pg.evaluate(()=>{ window.__noBig=0; const d=document.getElementById('doneBox'); return {done:d&&!d.hidden?document.getElementById('doneTxt').textContent:'',msg:document.getElementById('status').textContent.trim()}; });
    return {...out,l:(await log(pg)).find(x=>x.job==='picture')}; };
  const r1=await picSave(6e6);
  ok(N+'the phone refuses the full-size canvas (A1/A7, out of picture memory): made at 1.5× (1620×2880), said in plain words (never "full quality" next to it), logged',!!r1.l&&r1.l.res==='made'&&r1.l.scale===1.5&&r1.l.size==='1620×2880'&&/a little smaller \(1620×2880\)/.test(r1.done)&&!/full quality/.test(r1.done),r1);
  await tool(pg,'tools/restock.html'); await pick(pg);
  const r2=await picSave(1e6), kept=await pg.evaluate(()=>{ const p=Studio.debug.S.photos[0]; return !!(p&&p.img&&!p.sample); });
  ok(N+'no size can be made at all: "could not make the image. Close other apps…", logged as failed, the design stays in the editor',!!r2.l&&r2.l.res==='failed'&&/could not make the image\. Close other apps or tabs and try again/.test(r2.msg)&&kept,{r2,kept});
  await ctx.close(); }

/* ---- 4. the editor ---- */
/* sign-in ran out and can't be renewed: kept, Home says Sign in, then it is sent */
{ const {ctx,api,pg}=await phone({tag:'4a'}); const N='4. sign-in ran out: ';
  await tool(pg,'tools/restock.html'); await pick(pg); await sheet(pg); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Expired story');
  api.mode.jwtDead=true; await pg.tap('#save');   // the cloud refuses this sign-in, and its renewal, until the password is typed again
  const asked=await pg.waitForSelector('#siPass',{timeout:30000}).then(()=>true,()=>false);
  const note=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); return d?d.textContent:''; });
  ok(N+'the save asks for the team password ("Sign in to finish saving")',asked&&/sign-in ran out on this phone\. Sign in to finish saving/.test(note),note.slice(0,160));
  await pg.tap('#siCancel'); const s=await teamDone(pg);
  ok(N+'"Not now": "Saved on this phone. Sign in to the team again and it finishes saving." (kept, nothing lost)',s.wait&&/^Saved on this phone\. Sign in to the team again/.test(s.line)&&(await pg.evaluate(()=>Studio.lab.outboxList('1stchoice').length))===1&&!api.db.designs.length,s);
  await hub(pg); await pg.waitForTimeout(1000);
  const h=await pg.evaluate(()=>({shown:!document.getElementById('obxBar').hidden,sub:document.getElementById('obxSub').textContent,go:document.getElementById('obxGo').textContent}));
  ok(N+'Home: "1 design not sent yet", the team sign-in ran out, button "Sign in"',h.shown&&/sign-in ran out/.test(h.sub)&&h.go==='Sign in',h);
  await pg.tap('#obxGo'); await pg.waitForSelector('#siPass',{timeout:8000}).catch(()=>{});
  await pg.fill('#siPass','team-password'); await pg.tap('#siGo');
  const gone=await pg.waitForFunction(()=>document.getElementById('obxBar').hidden,null,{timeout:30000,polling:200}).then(()=>true,()=>false);
  ok(N+'...signed in: it goes to the team by itself, every file there, the bar goes',gone&&api.db.designs.length===1&&arrived(api,api.db.designs[0]),{gone,rows:api.db.designs.length});
  /* the same, signing in straight from the dialog: the same save finishes */
  await tool(pg,'tools/restock.html?o=2'); await pick(pg,PHOTO2); await sheet(pg); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Signed in again');
  api.mode.jwtDead=true; await pg.tap('#save');
  await pg.waitForSelector('#siPass',{timeout:30000}).catch(()=>{});
  await pg.fill('#siPass','team-password'); await pg.tap('#siGo');
  const s2=await teamDone(pg);
  ok(N+'signing in from that dialog finishes the same save ("Saved to the team", one design)',s2.ok&&/Saved to the team/.test(s2.line)&&api.db.designs.filter(d=>d.name==='Signed in again').length===1&&!(await pg.evaluate(()=>Studio.lab.outboxList('1stchoice').length)),s2);
  await ctx.close(); }
/* two people, one design */
{ const {ctx,api,pg}=await phone({tag:'4b'}); const N='4. someone else saved it: ';
  await tool(pg,'tools/restock.html'); await pick(pg); await sheet(pg); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Shared story'); await pg.tap('#save'); await teamDone(pg);
  const id=api.db.designs[0].id;
  await tool(pg,'tools/restock.html?design='+id); await pg.waitForFunction(()=>!document.getElementById('designBar').hidden,null,{polling:100}).catch(()=>{}); await pg.waitForTimeout(800);
  const other=()=>{ const r=api.db.designs.find(d=>d.id===id); r.recipe={...r.recipe,values:{...(r.recipe.values||{}),theirs:'Sara was here '+Math.random()}}; r.author='Sara'; r.updated_at=new Date(Date.now()-120000).toISOString(); return r.recipe.values.theirs; };
  let theirs=other();
  await edit(pg); await sheet(pg); await pg.tap('#save');
  const dlg=await pg.waitForSelector('dialog[open] [data-c="copy"]',{timeout:30000}).then(()=>true,()=>false);
  const txt=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open] .dlg-body'); return d?d.textContent:''; });
  ok(N+'Update asks first: "Someone else saved it", by whom and when, Cancel / Save as a copy / Update anyway',dlg&&/Someone else saved it/.test(txt)&&/by Sara 2 min ago/.test(txt),txt.slice(0,240));
  await pg.tap('dialog[open] [data-c="cancel"]'); const c0=await teamDone(pg);
  ok(N+'Cancel: "Not saved.", their version untouched, no Try again',/^Not saved\.$/.test(c0.msg)&&!c0.retry&&api.db.designs.length===1&&api.db.designs[0].recipe.values.theirs===theirs,c0);
  await edit(pg); await sheet(pg); await pg.tap('#save'); await pg.waitForSelector('dialog[open] [data-c="copy"]',{timeout:30000}).catch(()=>{});
  await pg.tap('dialog[open] [data-c="copy"]'); const c1=await teamDone(pg);
  const copy=api.db.designs.find(d=>d.id!==id);
  ok(N+'Save as a copy: a second design "… (copy)", theirs stays as they saved it',c1.ok&&api.db.designs.length===2&&!!copy&&/\(copy\)$/.test(copy.name)&&api.db.designs.find(d=>d.id===id).recipe.values.theirs===theirs&&arrived(api,copy),{c1,names:api.db.designs.map(d=>d.name)});
  /* the copy is now the open design: someone saves it too, then Update anyway */
  const cid=copy.id; { const r=copy; r.recipe={...r.recipe,values:{...(r.recipe.values||{}),theirs:'Sara again'}}; r.author='Sara'; }
  await edit(pg); await sheet(pg); await pg.tap('#save'); await pg.waitForSelector('dialog[open] [data-c="force"]',{timeout:30000}).catch(()=>{});
  const v0=api.db.design_versions.filter(v=>v.design_id===cid).length;
  await pg.tap('dialog[open] [data-c="force"]'); const c2=await teamDone(pg);
  const after=api.db.designs.find(d=>d.id===cid);
  ok(N+'Update anyway: the same design is updated (no third one) and the version it replaced is kept in Versions',c2.ok&&api.db.designs.length===2&&after.recipe.values.theirs!=='Sara again'&&api.db.design_versions.filter(v=>v.design_id===cid).length===v0+1,{c2,rows:api.db.designs.length,v:api.db.design_versions.filter(v=>v.design_id===cid).length-v0});
  /* a double tap is one save */
  await edit(pg); await sheet(pg); api.mode.slowMs=500; const u0=api.uploads.length, r0=api.db.design_versions.length;
  await pg.evaluate(()=>{ const o=document.getElementById('save'); o.click(); setTimeout(()=>o.click(),120); });
  await teamDone(pg); await pg.waitForTimeout(1500); api.mode.slowMs=0;
  ok(N+'two quick taps on Update are ONE save (one cover sent, one version kept)',api.db.designs.length===2&&api.uploads.length-u0===1&&api.db.design_versions.length-r0===1,{uploads:api.uploads.length-u0,versions:api.db.design_versions.length-r0});
  await ctx.close(); }
/* a failure in plain words with Try again; out of room with no signal */
{ const {ctx,api,pg}=await phone({full:true,tag:'4c'}); const N='4. ';
  await tool(pg,'tools/restock.html'); await pick(pg); await sheet(pg); await chooseTeam(pg,'Phones'); await pg.fill('#teamName','Try again story');
  api.mode.dropFiles=3; await pg.tap('#save'); const f=await teamDone(pg); api.mode.dropFiles=0;
  ok(N+'a save that fails shows plain words ("The picture did not arrive in full. Try again.") and a Try again button (≥ 48px)',/^The picture did not arrive in full\. Try again\.$/.test(f.msg)&&f.retry&&!/[{}]|Upload:|Error/.test(f.msg)&&(await pg.evaluate(()=>document.getElementById('teamRetry').getBoundingClientRect().height))>=48,f);
  ok(N+'...the design is still in the editor',await pg.evaluate(()=>{ const p=Studio.debug.S.photos[0]; return !!(p&&p.img); }));
  await pg.tap('#teamRetry'); const f2=await teamDone(pg);
  ok(N+'Try again saves it ("Saved to the team", every file there)',f2.ok&&/Saved to the team/.test(f2.line)&&api.db.designs.filter(d=>d.name==='Try again story').length===1&&arrived(api,api.db.designs[0]),f2);
  await edit(pg); await sheet(pg); await pg.evaluate(()=>{ window.__full=true; }); api.mode.offline=true; await pg.tap('#save'); const q=await teamDone(pg); api.mode.offline=false;
  const toast=await pg.evaluate(()=>(document.getElementById('planToast')||{}).textContent||'');
  ok(N+'no signal and the phone out of room: says so in words (no connection + out of room), the design stays in the editor',/no connection/i.test(q.msg)&&/out of room for Studio/.test(toast)&&await pg.evaluate(()=>!!Studio.debug.S.photos[0].img),{q,toast});
  await ctx.close(); }

ok('no page errors',!errs.length,errs.slice(0,4));
await b.close();
console.log(res.join('\n')); const fl=res.filter(x=>x.startsWith('FAIL')).length;
console.log(`save-rebuild: ${res.filter(x=>x.startsWith('PASS')).length} pass, ${fl} fail, ${Math.round((Date.now()-t0)/1000)} s`); process.exit(fl?1:0);
