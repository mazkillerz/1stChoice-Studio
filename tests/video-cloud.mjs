/* Videos in the team cloud (contract: studio-notes/video-engine.md). Part 1 runs the REAL assets/cloud.js against tests/_supa.mjs: a 45 MB
   video goes up in pieces and comes back byte for byte, a cut-off upload goes on where it stopped, one upload per video, no migration and
   full storage in plain words, and a design's play file is kept / tidied / copied correctly. Part 2: Settings → App → Team storage and
   Home's "almost full" line (tests/fakecloud.js), phone light + dark. BASE (default http://127.0.0.1:8080/). Exit 1 on any FAIL. */
import { chromium } from 'playwright'; import fs from 'fs';
import { supa, realCloudPage } from './_supa.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', MB=1048576;
let fails=0; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' '+JSON.stringify(i):'')); };
const b=await chromium.launch(), errs=[];
{ const ctx=await b.newContext({serviceWorkers:'block'}); const api=await supa(ctx); await realCloudPage(ctx);
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e))); await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.StudioCloud&&StudioCloud.videoSave,null,{timeout:10000});
  await pg.evaluate(()=>{ window.C=StudioCloud;
    window.rnd=(n,head)=>{ const u=new Uint8Array(n); for(let i=0;i<n;i+=65536) crypto.getRandomValues(u.subarray(i,Math.min(n,i+65536))); if(head) u.set([0,0,0,24,...[...'ftyp'+head].map(c=>c.charCodeAt(0))]); return u; };
    window.vid=(n,brand='isom',type='video/mp4')=>new Blob([rnd(n,brand)],{type});
    window.sha=async bl=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await bl.arrayBuffer()))].map(x=>x.toString(16)).join('.');
    window.jpg=async()=>{ const c=document.createElement('canvas'); c.width=c.height=20; c.getContext('2d').fillRect(0,0,9,9); return new Promise(r=>c.toBlob(r,'image/jpeg')); };
    window.attempt=async f=>{ try{ return {v:await f()}; }catch(e){ return {code:e.code,msg:e.message,name:e.name}; } }; });
  const parts=id=>api.uploads.filter(u=>u.path.includes('/videos/'+id+'/orig-')&&u.status===200).length;

  let r=await pg.evaluate(async()=>{ window.big=vid(45*1048576); const pr=[], row=await C.videoSave({id:'vaaaaaaaaaaaa1',brand:'t',blob:big,proxy:vid(300000),poster:await jpg(),meta:{name:'Clip',w:1080,h:1920,dur:20,fps:30,audio:true},author:'Sara',onProgress:p=>pr.push(p.pct)}); return {row,up:pr.every((v,i)=>!i||v>=pr[i-1]-1e-9),last:pr[pr.length-1],n:pr.length}; });
  const sizes=Object.entries(api.meta).filter(([k])=>/orig-/.test(k)).sort().map(([,v])=>v.size);
  ok('45 MB goes up in 3 pieces of 20 MB at most',sizes.join()===[20*MB,20*MB,5*MB].join(),sizes);
  ok('the row says what is there',r.row.parts===3&&r.row.bytes===45*MB&&r.row.part_type==='video/mp4'&&r.row.w===1080&&r.row.author==='Sara'&&/\/proxy\.mp4$/.test(r.row.proxy_path)&&/\/poster\.jpg$/.test(r.row.poster_path)&&r.row.library===false,r.row);
  ok('progress only goes up, to the end',r.up&&r.last===1&&r.n>3,r);
  ok('the row was written after every file',(l=>l.lastIndexOf('POST /rest/v1/videos')>Math.max(...l.map((x,i)=>/POST \/storage.*\/videos\//.test(x)?i:-1)))(api.log));
  r=await pg.evaluate(async()=>{ const pr=[], back=await C.videoOriginal('vaaaaaaaaaaaa1',{onProgress:p=>pr.push(p.pct)}), px=await C.videoProxy('vaaaaaaaaaaaa1'); return {same:await sha(back)===await sha(big),type:back.type,size:back.size,last:pr[pr.length-1],px:px.size,pt:px.type,url:await C.videoProxyUrl('vaaaaaaaaaaaa1')}; });
  ok('it comes back byte for byte, as a video',r.same&&r.type==='video/mp4'&&r.last===1,r); ok('the small copy has a link and downloads',r.px===300000&&r.pt==='video/mp4'&&/proxy\.mp4/.test(r.url||''),r);

  let n=api.uploads.length; r=await pg.evaluate(async()=>{ const a=await C.videoSave({id:'vaaaaaaaaaaaa1',brand:'t',blob:big,meta:{}}); const l=await C.videoSave({id:'vaaaaaaaaaaaa1',brand:'t',blob:big,meta:{},library:{name:'Pour',tags:['cans','cans']}}); return {a:a.library,l:l.library,name:l.name,tags:l.tags,list:(await C.videoList('t',{library:true})).length}; });
  ok('the same video is never sent twice; asking for team assets only switches that on',api.uploads.length===n&&r.a===false&&r.l===true&&r.name==='Pour'&&r.tags.join()==='cans'&&r.list===1,r);
  r=await pg.evaluate(async()=>{ await C.videoArchive('vaaaaaaaaaaaa1'); const a=(await C.videoList('t')).length, arch=(await C.videoList('t',{archived:true})).length, still=!!(await C.videoGet('vaaaaaaaaaaaa1')); await C.videoRestore('vaaaaaaaaaaaa1'); return {a,arch,still,b:(await C.videoList('t')).length}; });
  ok('put away: out of the list, still opens, comes back',r.a===0&&r.arch===1&&r.still&&r.b===1,r);

  api.mode.failPath=/-01\.part$/; r=await pg.evaluate(async()=>{ window.v2=vid(41*1048576,'qt  ','video/quicktime'); return attempt(()=>C.videoSave({id:'vbbbbbbbbbbbb2',brand:'t',blob:v2,meta:{}})); });
  ok('a piece that is refused stops it, with no row',!!r.code&&!(api.db.videos||[]).some(x=>x.id==='vbbbbbbbbbbbb2')&&parts('vbbbbbbbbbbbb2')===1,r);
  api.mode.failPath=null; r=await pg.evaluate(async()=>{ const row=await C.videoSave({id:'vbbbbbbbbbbbb2',brand:'t',blob:v2,meta:{}}); return {row,same:await sha(await C.videoOriginal('vbbbbbbbbbbbb2'))===await sha(v2)}; });
  ok('the next try sends only what is missing',parts('vbbbbbbbbbbbb2')===3&&r.same&&r.row.part_type==='video/quicktime',{p:parts('vbbbbbbbbbbbb2'),r});
  api.mode.cut=1; r=await pg.evaluate(async()=>{ const v=vid(3e6); await C.videoSave({id:'vcccccccccccc3',brand:'t',blob:v,meta:{}}); return await sha(await C.videoOriginal('vcccccccccccc3'))===await sha(v); });
  ok('a piece that arrived short is sent again before the row',r&&parts('vcccccccccccc3')===2);
  /* a copy made smaller is different on every try: its pieces are never mixed with an earlier try's */
  api.mode.failPath=/-01\.part$/; await pg.evaluate(()=>attempt(()=>C.videoSave({id:'vdddddddddddd4',brand:'t',blob:vid(21*1048576),meta:{}}))); api.mode.failPath=null;
  r=await pg.evaluate(async()=>{ const v=vid(21*1048576); await C.videoSave({id:'vdddddddddddd4',brand:'t',blob:v,meta:{reduced:true}}); return await sha(await C.videoOriginal('vdddddddddddd4'))===await sha(v); });
  const left=Object.keys(api.files).filter(k=>k.includes('vdddddddddddd4/orig-'));
  ok('two different copies are never mixed; nothing is ever removed',r&&left.length===3,left);
  api.mode.slowMs=150; r=await pg.evaluate(async()=>{ const ac=new AbortController(); setTimeout(()=>ac.abort(),500); const t=Date.now(), a=await attempt(()=>C.videoSave({id:'veeeeeeeeeeee5',brand:'t',blob:vid(41*1048576),meta:{},signal:ac.signal})); const a2=new AbortController(); a2.abort(); const d=await attempt(()=>C.videoOriginal('vaaaaaaaaaaaa1',{signal:a2.signal})); return {a,d,ms:Date.now()-t}; }); api.mode.slowMs=0;
  ok('Cancel stops an upload and a download',r.a.name==='AbortError'&&r.d.name==='AbortError'&&!(api.db.videos||[]).some(x=>x.id==='veeeeeeeeeeee5'),r);

  api.mode.usedBytes=Math.round(1024*MB*.96); n=api.uploads.length; r=await pg.evaluate(()=>attempt(()=>C.videoSave({id:'vffffffffffff6',brand:'t',blob:vid(15*1048576),meta:{}})));
  ok('almost full: nothing is sent, plain words',r.code==='full'&&/almost full/.test(r.msg)&&api.uploads.length===n,r); api.mode.usedBytes=null;
  r=await pg.evaluate(()=>C.storageUse()); ok('storage use: all and videos',r.limit===1024*MB&&r.bytes>=110*MB&&r.videoBytes<=r.bytes&&r.videos===4,r);

  /* a design's play file */
  const P='11111111-1111-4111-8111-111111111111';
  const save=(x)=>pg.evaluate(async([P,x])=>{ const cur=x.id?(await C.getDesign(P)).recipe.video:null; const o={brand:'t',tool:'create',name:'D',recipe:{v:1,n:x.n,...(x.keep&&cur?{video:cur}:{}),...(x.video?{video:x.video}:{})},photos:[],thumb:await jpg()}; if(x.id) o.id=P; else o.newId=P; if(x.play) o.play=x.bad?{blob:await jpg()}:{blob:vid(5000),dur:4,w:540,h:960}; await C.saveDesign(o); return (await C.getDesign(P)).recipe.video||null; },[P,x]);
  const plays=()=>Object.keys(api.files).filter(k=>k.startsWith('t/'+P+'/play-')), old=()=>Object.values(api.meta).forEach(m=>{ m.at=Date.now()-36e5; });
  const v1=await save({n:1,play:1}); ok('a save with a preview: recipe.video points at it, as video/mp4',!!v1&&v1.dur===4&&v1.w===540&&plays().join()===v1.path&&api.meta[v1.path].type==='video/mp4',v1);
  r=await pg.evaluate(()=>C.designs('t')); ok('the list carries the preview',r[0]&&r[0].video&&r[0].video.path===v1.path,r[0]);
  old(); const v2=await save({id:1,n:2,keep:1}); ok('saved again without a new one: kept',v2&&v2.path===v1.path&&plays().length===1,v2);
  old(); const v3=await save({id:1,n:3,play:1}); ok('a new one: the old stays while a kept version uses it',v3&&v3.path!==v1.path&&plays().includes(v1.path)&&plays().includes(v3.path),plays());
  const vv=api.db.design_versions; ok('versions point at their preview',vv.some(v=>v.recipe.video&&v.recipe.video.path===v1.path));
  r=await pg.evaluate(async([P,p])=>{ const vs=await C.versions(P), v=vs.find(x=>x.recipe.video&&x.recipe.video.path===p); await C.restoreVersion(P,v.id); return (await C.getDesign(P)).recipe.video.path; },[P,v1.path]); ok('restoring a version brings its preview back',r===v1.path&&plays().includes(v3.path),r);
  api.db.design_versions=[]; old(); await save({id:1,n:4,play:1}); api.db.design_versions=[]; old(); const v5=await save({id:1,n:5,play:1}); ok('no version uses it any more: tidied away',!plays().includes(v1.path)&&!plays().includes(v3.path)&&plays().includes(v5.path),plays());
  api.mode.failPath=/\/play-/; const v6=await save({id:1,n:6,play:1,keep:1}); api.mode.failPath=null; const n6=api.db.designs[0].recipe.n; ok('a preview that cannot be sent never stops the save, and the one it had stays',!!v6&&!!v6.path&&n6===6,{v6,n6});
  ok('a preview that is not a video is left out too',await save({id:1,n:7,play:1,bad:1})===null&&api.db.designs[0].recipe.n===7);
  ok('another design’s preview is not taken over',await save({id:1,n:8,video:{path:'t/other/play-x.mp4'}})===null);
  r=await pg.evaluate(async()=>{ const bl=vid(5000), o=await C.prepareDesign({brand:'t',newId:'x',tool:'create',name:'D',recipe:{v:1},photos:[],thumb:await jpg(),play:{blob:bl,dur:3,w:1,h:2}}); return {bytes:o.play.bytes instanceof ArrayBuffer,blob:'blob' in o.play,dur:o.play.dur,voice:C.sniff(new Uint8Array(await vid(100,'M4A ').arrayBuffer()))}; });
  ok('the outbox gets bytes, never a Blob; voice notes still read as audio',r.bytes&&!r.blob&&r.dur===3&&r.voice==='audio/mp4',r);
  /* before the migration */
  api.mode.noVideo=true; n=api.uploads.length; r=await pg.evaluate(async()=>({get:await C.videoGet('vzzzzzzzzzzzz9'),list:await C.videoList('t'),use:await C.storageUse(),save:await attempt(()=>C.videoSave({id:'vzzzzzzzzzzzz9',brand:'t',blob:vid(1000),meta:{}})),orig:await C.videoOriginal('vzzzzzzzzzzzz9')}));
  ok('no migration yet: null, [], unknown use, and plain words on save',r.get===null&&r.list.length===0&&r.use.bytes===null&&r.use.limit===1024*MB&&r.save.code==='novideo'&&/can’t be kept in the team yet/.test(r.save.msg)&&r.orig===null&&api.uploads.length===n,r);
  await ctx.close(); }

const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
for(const scheme of ['light','dark']){ const N=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who:asked','1'); if(!localStorage.getItem('fakecloud-storage')) localStorage.setItem('fakecloud-storage',String(128*1048576)); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
  const shot=async n=>{ if(process.env.SHOTS) await pg.screenshot({path:process.env.SHOTS+'/'+n+'-'+scheme+'.png'}); };
  const app=async()=>{ await pg.click('[aria-label="Settings"]'); await pg.waitForSelector('dialog[open] .set-groups'); await pg.waitForTimeout(400); await pg.click('dialog[open] [data-set="g:app"]'); await pg.waitForSelector('dialog[open][data-group="app"]'); await pg.waitForTimeout(700); };
  const row=()=>pg.evaluate(()=>{ const r=document.querySelector('[data-set="teamstore"]'); return r&&{t:r.querySelector('small').textContent,h:r.getBoundingClientRect().height,w:parseInt(r.querySelector('.ts-bar i').style.width),sw:document.documentElement.scrollWidth<=innerWidth}; });
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(6500); ok(N+'plenty of room: nothing on Home',!(await pg.$('#storeNote')));
  await app(); let r=await row(); ok(N+'Settings → App: Team storage, how full it is, a bar',r&&r.t==='12% full'&&r.w===12&&r.h>=48&&r.sw,r); await shot('row');
  await pg.click('[data-set="teamstore"]'); await pg.waitForSelector('.ts-dlg[open]'); await pg.waitForTimeout(500); r=await pg.textContent('.ts-dlg'); ok(N+'the sheet: used, videos, what is left',/128 MB of 1 GB used/.test(r)&&/Videos use/.test(r)&&/about 10 more one-minute videos/.test(r)&&/Nothing is ever deleted/.test(r),r); await shot('sheet');
  /* 78%: asked at most once a day */
  await pg.evaluate(()=>localStorage.setItem('fakecloud-storage',String(Math.round(1073741824*.785)))); await pg.goto(BASE+'index.html'); await pg.waitForTimeout(5500);
  await pg.evaluate(()=>{ const k='studio:teamStore:'+Object.keys(localStorage).find(x=>x.startsWith('studio:teamStore:')).slice(17), u=JSON.parse(localStorage[k]); u.at-=9e7; u.bytes=128*1048576; localStorage[k]=JSON.stringify(u); }); await pg.reload(); await pg.waitForSelector('#storeNote',{timeout:9000}).catch(()=>{});
  r=await pg.evaluate(()=>{ const e=document.querySelector('#storeNote'); return e&&{t:e.querySelector('.pb-txt').textContent,h:Math.round(e.getBoundingClientRect().height),taps:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height),sw:document.documentElement.scrollWidth<=innerWidth}; });
  ok(N+'78%: one slim line on Home',r&&r.t==='Team storage is 78% full. See Settings.'&&r.h<=64&&r.taps.every(h=>h>=48)&&r.sw,r); await shot('home');
  await pg.click('#storeNote .pb-x'); await pg.reload(); await pg.waitForTimeout(5500); ok(N+'dismissed: stays away in the same step',!(await pg.$('#storeNote')));
  await pg.evaluate(()=>{ localStorage.setItem('fakecloud-storage',String(Math.round(1073741824*.815))); }); await app(); r=await row(); ok(N+'the row turns to a warning',r&&/81% full/.test(r.t),r); await shot('warn');
  await pg.reload(); await pg.waitForTimeout(2500); r=await pg.evaluate(()=>(document.querySelector('#storeNote .pb-txt')||{}).textContent); ok(N+'the next step (80%) says it once more',r==='Team storage is 81% full. See Settings.',r);
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); process.exit(fails?1:0);
