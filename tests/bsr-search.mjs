/* Big System Round, Part 9 (3.58.0): search finds everything, forgives small typos, groups results by type.
   1 «من الآخر» finds every design with those words on it (phrase first, "on the design: …" with the words marked)
   2 typos "restok" / "hodie" find Restock / the hoodie design   3 a tag, a folder, a caption, a series name (the design says why)
   4 an idea, a voice-note title, a calendar item, a setting ("dark" → App sheet), a series (→ its page), a brand asset (→ brand kit)
   5 groups in the fixed order, "Show all N"   6 ≤ 16 ms per query on 1000 seeded designs   7 dark + 1280: same, no page errors
   Run: BASE=http://127.0.0.1:8084/ node tests/bsr-search.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const errs=[];
const px='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const now=Date.now(), iso=n=>new Date(now-n*3600e3).toISOString();
const dz=(id,name,tool,x,h)=>({id,brand:'1stchoice',tool,name,kind:'design',recipe:{words:x.words||''},thumb_path:'t/'+id+'.jpg',cols:x.cols||[],tags:x.tags||[],caption:x.caption||null,series_id:x.series_id||null,updated_at:iso(h)});
const SER=[{id:'s1',brand:'1stchoice',name:'Cafe of the week',folder:'Posts',sections:[],asset_refs:[],caption:{format:'Our pick: {topic}'},sort:0,archived_at:null,created_at:iso(50)}];
function smallDb(){ const designs={
  a1:dz('a1','Weekend story','create',{words:'خذلك كولد برو من الآخر؟'},1),
  a2:dz('a2','Shelf photo','photo-story',{words:'من الآخر'},2),
  a6:dz('a6','Unrelated words','create',{words:'الآخر هو من'},0.5),
  a3:dz('a3','Ruwi shelf','restock',{tags:['December 2026']},3),
  a4:dz('a4','Black hoodie drop','create',{caption:'New merch this week',cols:['c1']},4),
  a5:dz('a5','Episode one','create',{series_id:'s1'},5)};
  const files={}; Object.keys(designs).forEach(k=>files['t/'+k+'.jpg']=px);
  return {designs,files,cols:{c1:{id:'c1',brand:'1stchoice',name:'Collabs',created_at:iso(100)}},series:SER}; }
function bigDb(){ const designs={}, files={}, W=['خذلك','كولد','برو','يسرسح','ثلج','متوفر','واجد','ربيعي','fridge','shelf','morning','weekend','offer','story','post','sale','بارد','منعش','يصحصحك','اختيارك'];
  for(let i=0;i<1000;i++){ const w=[]; for(let j=0;j<14;j++) w.push(W[(i*7+j*13)%W.length]+(j%3?'':String(i%97)));
    designs['b'+i]=dz('b'+i,'Design '+i+' '+W[i%W.length],['create','restock','offer','photo-story'][i%4],{words:w.join(' '),tags:i%5?[]:['Tag '+(i%40)],caption:i%3?null:'Caption '+W[(i+3)%W.length]+' '+i},i/10); }
  return {designs,files,cols:{},series:SER}; }
const D=new Date(now+2*864e5).toISOString().slice(0,10);
const PLAN={ideas:{v:1,at:iso(0),items:[{id:'i1',brand:'1stchoice',title:'Desert picnic reel',type:'reel',stage:'idea',audio_path:'1stchoice/ideas/i1/voice.m4a'}],notes:[{id:'n1',idea_id:'i1',body:'Sunrise drive plan',audio_path:'1stchoice/ideas/i1/voice-2.m4a'},{id:'n2',idea_id:'i1',body:'bring the cooler'}]},
  cal:{v:1,at:iso(0),items:[{id:'k1',brand:'1stchoice',day:D,title:'Friday giveaway',caption:'Win a picnic blanket',status:'planned',format:'post'}]}};
const b=await chromium.launch();
async function mk(db,{dark=false,desk=false}={}){
  const ctx=await b.newContext(desk?{viewport:{width:1280,height:800},serviceWorkers:'block',colorScheme:dark?'dark':'light'}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(({db,PLAN,SER})=>{ try{ if(sessionStorage.__s) return; sessionStorage.__s=1; localStorage.setItem('studio:welcome','1'); localStorage.setItem('fakecloud',db);
    localStorage.setItem('studio:plan:ideas:1stchoice',JSON.stringify(PLAN.ideas)); localStorage.setItem('studio:plan:cal:1stchoice',JSON.stringify(PLAN.cal)); localStorage.setItem('studio:series:1stchoice',JSON.stringify(SER)); }catch(_){} },{db:JSON.stringify(db),PLAN,SER});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); await pg.goto(BASE+'index.html'); await pg.waitForSelector('#uq'); await pg.waitForTimeout(1500); return {ctx,pg};
}
const type=async(pg,q)=>{ await pg.fill('#uq',q); await pg.waitForTimeout(300); };
const heads=pg=>pg.$$eval('#usPanel .us-sec .us-h',h=>h.map(x=>x.textContent));
const rows=(pg,k)=>pg.$$eval(`#usPanel .us-sec[data-k="${k}"] .us-row`,l=>l.map(r=>({t:r.querySelector('.us-t').textContent,s:(r.querySelector('.us-s')||{}).textContent||'',why:(r.querySelector('.us-why')||{}).innerHTML||''})));
const ORDER=['Designs','Templates','Series','Ideas & plan','Assets','Settings','Tools','Actions'];
const inOrder=h=>h.every((x,i)=>i===0||ORDER.indexOf(h[i-1])<ORDER.indexOf(x))&&h.every(x=>ORDER.includes(x));
const tapRow=async(pg,k,re)=>pg.evaluate(([k,re])=>{ const r=[...document.querySelectorAll(`#usPanel .us-sec[data-k="${k}"] .us-row`)].find(e=>new RegExp(re).test(e.textContent)); if(r){ r.click(); return true; } return false; },[k,re]);

for(const v of [{},{dark:true},{desk:true}]){ const T=v.dark?'dark: ':v.desk?'1280: ':'390: '; const {ctx,pg}=await mk(smallDb(),v);
  if(v.desk) await pg.click('#uq'); else await pg.tap('#uq');
  /* 1 phrase on the design */
  await type(pg,'من الآخر'); let d=await rows(pg,'design');
  ok(T+'«من الآخر» finds the designs with those words on them',d.some(x=>x.t==='Weekend story')&&d.some(x=>x.t==='Shelf photo'),d.map(x=>x.t));
  ok(T+'phrase hits rank above the words found apart',d.findIndex(x=>x.t==='Unrelated words')>Math.max(d.findIndex(x=>x.t==='Weekend story'),d.findIndex(x=>x.t==='Shelf photo')),d.map(x=>x.t));
  const w=d.find(x=>x.t==='Weekend story')||{};
  ok(T+'the row says why: on the design, with the words marked',/on the design:/.test(w.s)&&/<mark>من الآخر<\/mark>/.test(w.why),w);
  if(!v.dark&&!v.desk){ const dir=await pg.evaluate(()=>{ const r=[...document.querySelectorAll('#usPanel .us-why bdi')][0]; return r?getComputedStyle(r).direction+'/'+r.closest('[dir]').getAttribute('dir'):''; }); ok(T+'Arabic snippets sit in <bdi> inside a dir="auto" row',/\/auto$/.test(dir),dir); }
  /* 2 typos */
  await type(pg,'restok'); let h=await heads(pg);
  ok(T+'"restok" finds Restock (tool + templates)',(await rows(pg,'tool')).some(x=>x.t==='Restock')&&h.includes('Templates'),h);
  ok(T+'groups follow the fixed order',inOrder(h),h);
  await type(pg,'hodie'); d=await rows(pg,'design'); ok(T+'"hodie" finds the hoodie design',d.some(x=>x.t==='Black hoodie drop'),d.map(x=>x.t));
  /* 3 tag, folder, caption, series */
  await type(pg,'december 2026'); d=await rows(pg,'design'); const t3=d.find(x=>x.t==='Ruwi shelf')||{};
  ok(T+'a tag finds its designs, saying "tag: December 2026"',/tag:\s*December 2026/.test(t3.s)&&d.some(x=>x.t==='December 2026'),d);
  await type(pg,'collabs'); d=await rows(pg,'design'); ok(T+'a folder finds its designs',/folder:\s*Collabs/.test((d.find(x=>x.t==='Black hoodie drop')||{}).s||''),d);
  await type(pg,'merch'); d=await rows(pg,'design'); ok(T+'a caption finds its design',/caption:.*merch/i.test((d.find(x=>x.t==='Black hoodie drop')||{}).s||''),d);
  await type(pg,'cafe of the week'); const sr=await rows(pg,'series'); d=await rows(pg,'design');
  ok(T+'a series is found (from the series list on this device)',sr.some(x=>x.t==='Cafe of the week'),sr);
  ok(T+'its episodes say "series: …"',/series:\s*Cafe of the week/.test((d.find(x=>x.t==='Episode one')||{}).s||''),d);
  /* 4 ideas, voice notes, calendar, settings, assets */
  await type(pg,'desert picnic'); let p=await rows(pg,'plan'); ok(T+'an idea is found under Ideas & plan',p.some(x=>x.t==='Desert picnic reel')&&(await heads(pg)).includes('Ideas & plan'),p);
  await type(pg,'sunrise'); p=await rows(pg,'plan'); ok(T+'a voice note is found by its title',/voice note:.*Sunrise/i.test((p.find(x=>x.t==='Desert picnic reel')||{}).s||''),p);
  await type(pg,'friday giveaway'); p=await rows(pg,'plan'); ok(T+'a calendar item is found',p.some(x=>x.t==='Friday giveaway'),p);
  await type(pg,'blanket'); p=await rows(pg,'plan'); ok(T+'a calendar caption is found',/caption:.*blanket/i.test((p.find(x=>x.t==='Friday giveaway')||{}).s||''),p);
  await type(pg,'classic can'); const as=await rows(pg,'asset'); ok(T+'a brand asset is found under Assets',as.some(x=>/Classic can/.test(x.t)),as);
  await type(pg,'dark'); const st=await rows(pg,'setting'); ok(T+'"dark" finds a Settings row',st.some(x=>/^(Look|App settings)$/.test(x.t)),st);
  if(!v.dark&&!v.desk){
    await tapRow(pg,'setting','^Look'); await pg.waitForTimeout(700);
    ok(T+'tapping it opens the App sheet',await pg.evaluate(()=>!!document.querySelector('dialog[open][data-group="app"]')));
    await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(x=>x.close())); await pg.waitForTimeout(400);
    await pg.tap('#uq'); await type(pg,'classic can'); await tapRow(pg,'asset','Classic can'); await pg.waitForTimeout(1200);
    ok(T+'tapping an asset opens the brand kit on it',await pg.evaluate(()=>{ const f=document.querySelector('dialog[open] .bk-a.bk-hit'); return !!f&&!f.closest('.bk-as').hidden; }));
    await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(x=>x.close())); await pg.waitForTimeout(400);
    /* 5 Show all */
    await pg.tap('#uq'); await type(pg,'restock'); const more=await pg.$eval('#usPanel .us-sec[data-k="template"] .us-more',b=>b.textContent).catch(()=>'');
    const n=+((/Show all (\d+)/.exec(more)||[])[1]||0); ok(T+'a long group ends in "Show all N"',n>5,more);
    await pg.tap('#usPanel .us-sec[data-k="template"] .us-more'); await pg.waitForTimeout(300);
    ok(T+'Show all shows every row',(await rows(pg,'template')).length===n,(await rows(pg,'template')).length+'/'+n);
    const hs=await pg.$$eval('#usPanel .us-row,#usPanel .us-more',l=>l.map(x=>x.getBoundingClientRect().height).filter(h=>h>0)); ok(T+'rows ≥ 44px',hs.every(h=>h>=44),Math.min(...hs));
    /* series → its page */
    await type(pg,'cafe of the week'); await tapRow(pg,'series','Cafe of the week'); await pg.waitForTimeout(1200);
    ok(T+'tapping a series opens its page',await pg.evaluate(()=>location.hash==='#series/s1'),await pg.evaluate(()=>location.hash));
  }
  if(v.dark){ const c=await pg.evaluate(()=>{ const r=document.querySelector('#usPanel .us-s'); return r?getComputedStyle(r).color:''; }); ok(T+'results draw in dark',!!c); }
  await ctx.close(); }

/* 6 speed: 1000 designs with words, tags and captions; the index is made once, each query ≤ 16 ms */
{ const {ctx,pg}=await mk(bigDb()); await pg.tap('#uq'); const ms=[];
  for(const q of ['كولد','fridge 12','restok','منعش يصحصحك','caption sale','design 42','tag 7','zzzz','بارد','weekend shelf']){ await type(pg,q); ms.push((await pg.evaluate(()=>StudioSearch.stats())).query); }
  const st=await pg.evaluate(()=>StudioSearch.stats());
  ok('speed: '+st.entries+' entries indexed (build '+st.build.toFixed(1)+' ms)',st.entries>=1000,st);
  ok('speed: every query ≤ 16 ms (max '+Math.max(...ms).toFixed(1)+' ms)',Math.max(...ms)<=16,ms.map(x=>+x.toFixed(1)));
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,3));
await b.close(); console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`bsr-search: ${res.length-f} passed, ${f} failed`); process.exit(f?1:0);
