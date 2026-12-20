/* Studio 0.6.0: universal search at the top of the home page. Finds tools, templates, saved designs, collections,
   unfinished stories, settings and actions (0.7.0: no "fresh look" action any more); recent searches + shortcuts before typing; Arabic with or without harakat.
   Run like tests/full.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i?' ('+i+')':'')); };
/* two saved designs and a team template (names are approved phrases from brand.js) */
const px='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const db=JSON.stringify({designs:{
  d1:{id:'d1',brand:'1stchoice',tool:'restock',name:'رجع متوفر',kind:'design',recipe:{},thumb_path:'t/d1.jpg',cols:[],updated_at:new Date().toISOString()},
  d2:{id:'d2',brand:'1stchoice',tool:'photo-story',name:'يسرسح ثلج',kind:'design',recipe:{},thumb_path:'t/d2.jpg',cols:[],updated_at:new Date().toISOString()},
  d3:{id:'d3',brand:'1stchoice',tool:'create',name:'تعرف ويش؟',kind:'template',recipe:{},thumb_path:'t/d3.jpg',cols:[],updated_at:new Date().toISOString()}},
  files:{'t/d1.jpg':px,'t/d2.jpg':px,'t/d3.jpg':px},cols:{}});
const b=await chromium.launch(); const errs=[];
for(const vp of [{name:'phone',viewport:{width:390,height:844},isMobile:true,hasTouch:true,touch:true},{name:'desktop',viewport:{width:1280,height:800}}]){
  const ctx=await b.newContext({viewport:vp.viewport,deviceScaleFactor:1,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(vp.name+': '+e));
  const tap=s=>vp.touch?pg.tap(s):pg.click(s);
  const N=vp.name+': ';
  const groups=()=>pg.$$eval('#usPanel .us-sec .us-h',h=>h.map(x=>x.textContent));
  const titles=k=>pg.$$eval(`#usPanel .us-sec[data-k="${k}"] .us-t`,t=>t.map(x=>x.textContent));
  const type=async q=>{ await pg.fill('#uq',q); await pg.waitForTimeout(250); };
  await pg.goto(BASE+'index.html'); await pg.evaluate(db=>{ localStorage.clear(); localStorage.setItem('fakecloud',db); },db); await pg.reload(); await pg.waitForTimeout(1500);
  /* at the top, visible at once; the old saved-designs search is gone */
  const f=await pg.$eval('#uq',e=>e.getBoundingClientRect()); const q0=await pg.$eval('#tools',e=>e.getBoundingClientRect().top);
  ok(N+'search is near the top, above everything else',f.top<260&&f.top<q0&&f.height>=44,JSON.stringify({top:f.top,h:f.height}));
  ok(N+'the old search at the bottom is gone',!(await pg.$('#q'))&&!(await pg.$('#qWrap')));
  /* before typing: shortcuts (no recent searches yet) */
  await tap('#uq'); await pg.waitForTimeout(300);
  ok(N+'focus opens the panel',await pg.isVisible('#usPanel'));
  if(vp.touch){ const r=await pg.$eval('#uSearch',e=>{ const b=e.getBoundingClientRect(); return {top:b.top,h:b.height,pos:getComputedStyle(e).position}; }); ok(N+'opens full screen',r.pos==='fixed'&&r.top===0&&r.h>=800,JSON.stringify(r)); ok(N+'Cancel shows',await pg.isVisible('#usCancel')); }
  const tiles=await pg.$$eval('#usPanel .us-tile .us-t',t=>t.map(x=>x.textContent));
  ok(N+'shortcuts before typing',tiles[0]==='Restock from a photo'&&tiles.includes('All tools')&&tiles.includes('Templates'),tiles.join(' | '));
  ok(N+'no recent searches yet',!(await pg.$('#usPanel [data-q]')));
  /* typing: grouped results */
  await type('restock');
  const g=await groups(); ok(N+'"restock" finds a tool and a template, groups in the fixed order (bsr-search)',g.includes('Tools')&&g.includes('Templates')&&g.indexOf('Templates')<g.indexOf('Tools'),g.join(' / '));
  ok(N+'Restock is the first tool',(await titles('tool'))[0]==='Restock');
  ok(N+'the match is highlighted',await pg.$eval('#usPanel .us-sec[data-k="tool"] .us-t',e=>e.innerHTML.includes('<mark>')));
  await type('رجع متوفّر');
  ok(N+'Arabic with harakat finds the saved design',(await titles('design')).includes('رجع متوفر'),(await titles('design')).join(','));
  /* 1.10.0: one normaliser for the hub search and Create (Studio.normText): marks, letter forms, Persian yeh/kaf, Arabic digits */
  const nt=await pg.evaluate(()=>[Studio.normText('رجع متوفّر'),Studio.normText('أإآٱ ة ى ی ئ ؤ ک'),Studio.normText('٢٨ أكتوبر  ۱۲'),Studio.normText('Restock\u0640')]);
  ok(N+'Studio.normText folds marks, letter forms and Arabic digits',nt[0]==='رجع متوفر'&&nt[1]==='اااا ه ي ي ي و ك'&&nt[2]==='28 اكتوبر 12'&&nt[3]==='restock',nt);
  await type('team template');
  ok(N+'team templates are found',(await titles('template')).includes('تعرف ويش؟'));
  await type('install');
  ok(N+'settings rows are found (bsr-search: under Settings)',(await titles('setting')).includes('Install Studio'));
  /* 1.7.0: templates show their real preview, in their own shape (posts 4:5, covers round), not a generic icon */
  await type('post'); await pg.waitForTimeout(900);
  const tp=await pg.$$eval('#usPanel .us-sec[data-k="template"] .us-row',rs=>rs.map(r=>{ const th=r.querySelector('.us-th'), im=th&&th.querySelector('img'), b=th&&th.getBoundingClientRect(); return {t:r.querySelector('.us-t').textContent,img:!!(im&&im.complete&&im.naturalWidth),shape:th&&th.dataset.shape||'story',ar:b?+(b.width/b.height).toFixed(2):0}; }));
  const rp=tp.find(x=>x.t==='Restock post');
  ok(N+'a Create template in search shows its real preview',!!rp&&rp.img,JSON.stringify(rp));
  ok(N+'a post template keeps its 4:5 shape',!!rp&&rp.shape==='post'&&Math.abs(rp.ar-.8)<.03,JSON.stringify(rp));
  ok(N+'every template row in search has a picture, none the generic icon',tp.length>0&&tp.every(x=>x.img),JSON.stringify(tp.filter(x=>!x.img)));
  await type('highlight'); await pg.waitForTimeout(900);
  const hl=await pg.$$eval('#usPanel .us-sec[data-k="template"] .us-th',l=>l.map(th=>({shape:th.dataset.shape,r:getComputedStyle(th).borderTopLeftRadius,w:th.getBoundingClientRect().width,h:th.getBoundingClientRect().height})));
  ok(N+'highlight cover templates are round',hl.length>0&&hl.some(x=>x.shape==='circle'&&Math.abs(x.w-x.h)<1&&x.r==='50%'),JSON.stringify(hl.slice(0,3)));
  const lefts=await pg.$$eval('#usPanel .us-row .us-th,#usPanel .us-row .us-ic',l=>[...new Set(l.map(e=>Math.round(e.getBoundingClientRect().left)))]);
  ok(N+'pictures of every shape share one left edge',lefts.length===1,JSON.stringify(lefts));
  await type('zzzq');
  ok(N+'nothing found is friendly',/Nothing found/.test(await pg.textContent('#usPanel'))&&/like Restock/.test(await pg.textContent('#usPanel')));
  await type('photo');
  const hs=await pg.$$eval('#usPanel .us-row,#usPanel .us-star',l=>l.map(x=>x.getBoundingClientRect().height).filter(h=>h>0));
  ok(N+'every row and star is at least 44px',hs.length&&hs.every(h=>h>=44),Math.min(...hs)+'');
  /* a saved design opens its actions; the query is remembered */
  await type('ثلج'); await tap('#usPanel .us-sec[data-k="design"] .us-row'); await pg.waitForTimeout(700);
  ok(N+'a saved design opens its actions',await pg.isVisible('dialog[open] .design-sheet')&&/يسرسح ثلج/.test(await pg.textContent('dialog[open] h3')));
  ok(N+'the search closes',!(await pg.isVisible('#usPanel')));
  await pg.evaluate(()=>document.querySelector('dialog[open]').close()); await pg.waitForTimeout(300);
  await tap('#uq'); await pg.waitForTimeout(300);
  ok(N+'recent searches show the last search',(await pg.$$eval('#usPanel [data-q]',c=>c.map(x=>x.dataset.q))).join()==='ثلج');
  /* the star in results pins a tool to home */
  await type('collage'); await tap('#usPanel .us-sec[data-k="tool"] .us-star'); await pg.waitForTimeout(300);
  ok(N+'a star in the results pins the tool',await pg.getAttribute('#usPanel .us-sec[data-k="tool"] .us-star','aria-pressed')==='true');
  if(vp.touch) await tap('#usCancel'); else await pg.keyboard.press('Escape');
  await pg.waitForTimeout(500);
  ok(N+(vp.touch?'Cancel':'Escape')+' closes',!(await pg.isVisible('#usPanel')));
  ok(N+'the pinned tool is on the home page',(await pg.$$eval('#toolGrid a.tool-row',a=>a.map(x=>x.getAttribute('href')))).some(h=>/collage/.test(h)));
  /* the fresh look is the default for everyone since 0.7.0: no switch, so search has no "fresh look" action */
  await tap('#uq'); await type('fresh look');
  const flt=await pg.$$eval('#usPanel section:not([data-k="none"]) .us-t',t=>t.map(x=>x.textContent));
  ok(N+'no "fresh look" result (the switch is gone)',!flt.some(x=>/fresh|classic look/i.test(x)),flt.join(' | '));
  /* the Saved designs action opens the Saved page (its own history entry: Back returns home) */
  await type('saved designs'); await tap('#usPanel .us-sec[data-k="action"] .us-row'); await pg.waitForTimeout(700);
  ok(N+'the "Saved designs" action opens the Saved page',await pg.isVisible('#saved')&&!(await pg.isVisible('#homeView'))&&/#saved$/.test(pg.url()),pg.url());
  await pg.goBack(); await pg.waitForTimeout(500);
  ok(N+'Back returns to the home page',await pg.isVisible('#homeView')&&!(await pg.isVisible('#saved')));
  if(vp.touch){
    /* Android Back closes the search instead of leaving Studio */
    await tap('#uq'); await pg.waitForTimeout(300); await pg.goBack(); await pg.waitForTimeout(500);
    ok(N+'Back closes the search and stays on home',!(await pg.isVisible('#usPanel'))&&/index\.html/.test(pg.url()));
    /* the Restock shortcut takes a photo straight into the tool */
    await tap('#uq'); await pg.waitForTimeout(300);
    await Promise.all([pg.waitForURL(/restock\.html/,{timeout:8000}).catch(()=>{}),pg.setInputFiles('#usPanel input[data-quick="restock"]',S+'pair.jpg')]);
    /* the "Your photo is in" card fades by itself after ~3 s: catch it as soon as it is up, not after a fixed wait */
    const card=await pg.waitForSelector('#readyBar:not([hidden])',{timeout:8000}).then(async()=>({shown:true,txt:await pg.textContent('#readyTxt')})).catch(()=>({shown:false,txt:''}));
    ok(N+'Restock from a photo opens Restock with the photo in',/restock\.html/.test(pg.url())&&card.shown&&/Your photo is in/.test(card.txt),pg.url()+' '+JSON.stringify(card));
  } else {
    /* keyboard: arrows + Enter open a tool */
    await pg.click('#uq'); await type('offer'); const firstHref=await pg.$eval('#usPanel .us-row',a=>a.getAttribute('href')||''); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter');
    await pg.waitForURL(/tools\/[\w-]+\.html/,{timeout:8000}).catch(()=>{});
    ok(N+'arrow + Enter opens the first result',/tools\/[\w-]+\.html/.test(pg.url())&&pg.url().includes(firstHref.split('?')[0].replace(/^.*\//,'')),pg.url()+' '+firstHref);
    await pg.goto(BASE+'index.html'); await pg.waitForTimeout(1000);
    const p=await pg.evaluate(()=>{ document.getElementById('uq').focus(); const a=document.getElementById('uq').getBoundingClientRect(), b=document.getElementById('usPanel').getBoundingClientRect(); return {gap:b.top-a.bottom,w:b.width}; });
    ok(N+'a dropdown card under the field',p.gap>=0&&p.gap<24&&p.w>=420,JSON.stringify(p));
    await pg.mouse.click(1200,700); await pg.waitForTimeout(300);
    ok(N+'a click outside closes it',!(await pg.isVisible('#usPanel')));
  }
  await ctx.close();
}
/* signed out: search offers Sign in instead of designs */
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake.replace('session:async()=>({user:me})','session:async()=>null')}));
const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('signed out: '+e));
await pg.goto(BASE+'index.html'); await pg.evaluate(db=>{ localStorage.clear(); localStorage.setItem('fakecloud',db); },db); await pg.reload(); await pg.waitForTimeout(1200);
await pg.tap('#uq'); await pg.fill('#uq','saved'); await pg.waitForTimeout(250);
const acts=await pg.$$eval('#usPanel .us-sec[data-k="action"] .us-t,#usPanel .us-sec[data-k="setting"] .us-t',t=>t.map(x=>x.textContent));
ok('signed out: "saved" offers Sign in, and no designs',acts.includes('Sign in')&&!(await pg.$('#usPanel .us-sec[data-k="design"]')),acts.join(','));
await ctx.close();
await b.close();
ok('no page errors',!errs.length,errs.join(' | '));
console.log(res.join('\n')); if(res.some(x=>x.startsWith('FAIL'))) process.exit(1);
