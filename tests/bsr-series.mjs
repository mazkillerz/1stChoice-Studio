/* Big System Round, Part 8 (3.57.0): Content Series.
   1. #series lists the series; a series page shows Make an episode, Templates, Asset kit, History (oldest → newest, toggle), Coming
      (a future calendar item + an idea of the series), Caption style; Back returns to the list, then Home.
   2. New series in ≤ 6 taps (name → skip cover → a section → Save one later); it opens; Edit kit + Caption style save.
   3. Make an episode → the template opens in its editor with ?series: the Asset sheet shows only the kit + "Show all assets";
      "+ Add to this series" adds an asset to the kit; the Save sheet pre-picks the series folder + tag + caption from the style;
      the save links series_id; the episode shows in History.
   4. Plan one from the series page → the calendar item has series_id and shows in Coming; the calendar sheet + idea form have a series row.
   5. Templates row (fillTemplatesRow), Board items (boardItems), Archive keeps data; before the migration (fakecloud-noseries=1) nothing breaks.
   6. Light + dark at 390, desktop 1280, no page errors.
   Run: BASE=http://127.0.0.1:8080/ node tests/bsr-series.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pic=t=>'data:image/jpeg;base64,'+fs.readFileSync(new URL('../assets/thumbs/1stchoice/'+t+'-sm.jpg',import.meta.url)).toString('base64');
const MONTH=new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const pad=n=>(n<10?'0':'')+n, iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const day=n=>{ const d=new Date(); d.setDate(d.getDate()+n); return iso(d); };
const SER='من الآخر؟';
function seed(){ const h=n=>new Date(Date.now()-n*86400e3).toISOString();
  const db={designs:{},files:{},cols:{Posts:{id:'Posts',name:'Posts',brand:'1stchoice'},Stories:{id:'Stories',name:'Stories',brand:'1stchoice'}}};
  const add=(id,tool,name,dd,kind,sid,extra)=>{ const thumb='1stchoice/'+id+'/thumb.jpg'; db.files[thumb]=pic(tool);
    db.designs[id]={id,brand:'1stchoice',tool,name,kind,format:tool==='offer'?'post':'story',tags:[],recipe:{photoPaths:[]},thumb_path:thumb,cols:['Posts'],updated_at:h(dd),created_at:h(dd),...(sid?{series_id:sid}:{}),...(extra||{})}; };
  add('e1','offer',SER+' · first topic',9,'design','s1',{caption:'First caption'});
  add('e2','offer',SER+' · second topic',5,'design','s1');
  add('e3','offer',SER+' · third topic',2,'design','s1');
  add('tp','offer',SER+' · template',3,'template','s1');
  add('t2','photo-story','Loose template',4,'template',null);
  add('x1','restock','Restock shop',1,'design',null);
  db.series=[{id:'s1',brand:'1stchoice',name:SER,folder:'Posts',sections:['Logo'],asset_refs:[],caption:{format:'{topic} · من الآخر',hashtags:['#tag1']},sort:1,cover_design:'e3',created_at:h(30)}];
  db.calendar=[{id:'c1',brand:'1stchoice',day:day(-4),status:'posted',title:SER+' · second topic',caption:'Posted caption',design_ids:['e2'],hashtags:[],series_id:'s1'},
    {id:'c2',brand:'1stchoice',day:day(3),status:'draft',title:'Next episode',caption:'',design_ids:[],hashtags:[],series_id:'s1'},
    {id:'c3',brand:'1stchoice',day:day(2),status:'draft',title:'Other post',caption:'',design_ids:[],hashtags:[]}];
  db.ideas=[{id:'i1',brand:'1stchoice',title:'Idea for the series',note:'',type:'post',stage:'idea',sort:0,series_id:'s1',created_at:h(1)}];
  return db; }
async function page(scheme,vp,extra){ const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Tester'})); localStorage.setItem('studio:who:asked','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(seed()))}); ${extra||''} }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+vp.width+' '+e.message)); pg.isMobile=vp.width<500; return {ctx,pg}; }
const fdb=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')));
const tap=(pg,s)=>pg.isMobile?pg.tap(s):pg.click(s);
const txt=(pg,s)=>pg.$$eval(s,l=>l.map(c=>c.textContent.replace(/\s+/g,' ').trim()));
let taps=0; const ttap=async(pg,s)=>{ taps++; await tap(pg,s); };

for(const scheme of ['light','dark']){ const T=scheme+': ';
  const {ctx,pg}=await page(scheme,{width:390,height:844});
  /* 1. the list and a page */
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series'); await pg.waitForSelector('#seriesView [data-ser-open]',{timeout:10000});
  ok(T+'#series lists the series',(await txt(pg,'#seriesView .ser-card b')).includes(SER),await txt(pg,'#seriesView .ser-card b'));
  await pg.waitForFunction(()=>/3 episodes/.test(document.querySelector('#seriesView .ser-card small')?.textContent||''),null,{timeout:5000}).catch(()=>{});
  ok(T+'the card counts its episodes (templates not counted)',/3 episodes/.test((await txt(pg,'#seriesView .ser-card small'))[0]||''),await txt(pg,'#seriesView .ser-card small'));
  await tap(pg,'#seriesView [data-ser-open="s1"]'); await pg.waitForSelector('#serSecs .ser-sec',{timeout:8000});
  ok(T+'the page address is #series/<id>',await pg.evaluate(()=>location.hash)==='#series/s1');
  ok(T+'the page has Make an episode + the five sections',await pg.isVisible('[data-ser-make]')&&(await txt(pg,'#serSecs h2')).map(x=>x.replace(/\s*\d+$/,'')).join('|')==='Templates|Asset kit|History|Coming|Caption style',await txt(pg,'#serSecs h2'));
  ok(T+'Templates: the series template',(await txt(pg,'#serSecs [data-ser-tpl]')).join('|')==='template');
  const hist=await txt(pg,'#serSecs .ser-ep b');
  ok(T+'History: the three episodes, oldest first, by topic',hist.join('|')==='first topic|second topic|third topic',hist);
  ok(T+'History: the posted one says posted with its day, the caption shows',(await txt(pg,'#serSecs .ser-ep small'))[1].includes('posted')&&(await txt(pg,'#serSecs .ser-cap')).includes('First caption'),await txt(pg,'#serSecs .ser-ep small'));
  await tap(pg,'[data-ser-order]'); await pg.waitForTimeout(150);
  ok(T+'the order toggle shows newest first',(await txt(pg,'#serSecs .ser-ep b'))[0]==='third topic');
  await tap(pg,'[data-ser-order]'); await pg.waitForTimeout(100);
  const com=await txt(pg,'#serSecs .ser-cm span');
  ok(T+'Coming: the future calendar item + the idea of the series (not the other post)',com.join('|')==='Next episode|Idea for the series',com);
  ok(T+'Caption style shows the format + hashtags',(await txt(pg,'.ser-capst'))[0].includes('{topic}')&&(await txt(pg,'.ser-capst'))[0].includes('#tag1'));
  ok(T+'Asset kit shows its section',(await txt(pg,'.ser-kitc .chip')).includes('Logo'),await txt(pg,'.ser-kitc .chip'));
  if(scheme==='light'){ await pg.screenshot({path:'/tmp/claude-0/s/429182394350/scratchpad/ser-page-390.png',fullPage:true}).catch(()=>{}); }
  /* taps ≥ 44 */
  const small=await pg.$$eval('#seriesView button, #seriesView a',l=>l.filter(e=>e.offsetParent).map(e=>{ const r=e.getBoundingClientRect(); return {t:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,20),h:Math.round(r.height),w:Math.round(r.width)}; }).filter(x=>x.h<44||x.w<44));
  ok(T+'every tap target on the page is ≥ 44 px',!small.length,small);
  /* Back: list, then Home */
  await tap(pg,'#seriesView [data-ser-back]'); await pg.waitForFunction(()=>location.hash==='#series'&&document.querySelector('#seriesView .ser-card'),null,{timeout:4000}).catch(()=>{});
  ok(T+'Back from a series lands on the list',await pg.evaluate(()=>location.hash)==='#series',await pg.evaluate(()=>location.hash));
  await tap(pg,'#seriesView [data-ser-back]'); await pg.waitForTimeout(500);
  ok(T+'Back from the list lands on Home',await pg.evaluate(()=>!document.getElementById('homeView').hidden&&document.getElementById('seriesView').hidden));

  /* 2. New series in ≤ 6 taps */
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series'); await pg.waitForSelector('#seriesView [data-ser-new]');
  taps=0; await ttap(pg,'#seriesView .ser-head [data-ser-new]'); await pg.waitForSelector('#serName');
  await pg.fill('#serName','بين الرفوف'); await ttap(pg,'.ser-new [data-next]');   // name → cover
  await pg.waitForSelector('[data-cov], .ser-photo'); await ttap(pg,'.ser-new [data-next]');   // skip cover
  await pg.waitForSelector('[data-sec]'); await ttap(pg,'[data-sec="Logo"]'); await ttap(pg,'.ser-new [data-next]');   // a section, next
  await pg.waitForSelector('[data-later]'); await ttap(pg,'[data-later]');
  await pg.waitForFunction(()=>/^#series\/./.test(location.hash)&&document.querySelector('#serSecs .ser-sec'),null,{timeout:6000}).catch(()=>{});
  ok(T+'New series: made and opened in '+taps+' taps (≤ 6)',taps<=6&&/^#series\/./.test(await pg.evaluate(()=>location.hash)),taps);
  let db=await fdb(pg); const ns=(db.series||[]).find(s=>s.name==='بين الرفوف');
  ok(T+'the new series is saved with its section',!!ns&&ns.sections.join()==='Logo',ns);
  ok(T+'its page title is the name (Arabic, dir=auto)',await pg.$eval('#seriesView h1',h=>h.textContent==='بين الرفوف'&&h.getAttribute('dir')==='auto'));
  /* caption style */
  await tap(pg,'[data-ser-cap]'); await pg.waitForSelector('#serCapF'); await pg.fill('#serCapF','حلقة {topic}'); await pg.fill('#serCapH','#one two');
  await tap(pg,'.ser-dlg button[type=submit]'); await pg.waitForTimeout(300);
  db=await fdb(pg); const ns2=db.series.find(s=>s.name==='بين الرفوف');
  ok(T+'Caption style saves format + hashtags',ns2.caption.format==='حلقة {topic}'&&ns2.caption.hashtags.join(' ')==='#one #two',ns2.caption);
  /* archive keeps data */
  await tap(pg,'[data-ser-menu]'); await pg.waitForSelector('[data-a="arch"]'); await tap(pg,'[data-a="arch"]'); await pg.waitForTimeout(500);
  db=await fdb(pg); const ns3=db.series.find(s=>s.name==='بين الرفوف');
  ok(T+'Archive keeps the series (archived_at), and it leaves the list',!!ns3&&!!ns3.archived_at&&!(await txt(pg,'#seriesView .ser-card:not(.arch) b')).includes('بين الرفوف'),await txt(pg,'#seriesView .ser-card b'));
  await ctx.close(); }

/* 3. Make an episode: the editor with the series kit, Show all, + add to series, Save prefills, series_id */
{ const {ctx,pg}=await page('light',{width:390,height:844},"localStorage.setItem('fakecloud-savecalls','[]');");
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series/s1'); await pg.waitForSelector('[data-ser-make]'); await pg.waitForSelector('#serSecs .ser-sec');
  await Promise.all([pg.waitForURL(/tools\/offer\.html/,{timeout:10000}),tap(pg,'[data-ser-make]')]);
  ok('Make an episode opens the series template in its editor with ?series',/design=tp/.test(pg.url())&&/series=s1/.test(pg.url()),pg.url());
  await pg.waitForSelector('#addAsset',{state:'attached',timeout:10000}); await pg.waitForTimeout(800);
  await pg.evaluate(()=>document.getElementById('addAsset').click()); await pg.waitForSelector('#assetList .ser-kitbar',{timeout:5000}).catch(()=>{});
  const groups=await txt(pg,'#assetList > .lbl');
  ok('Asset sheet: the series kit bar + only the kit sections (Logo; Shapes stay)',await pg.isVisible('#assetList .ser-kitbar')&&groups.filter(g=>g!=='Team').join('|')==='Logo|Shapes',groups);
  await tap(pg,'#assetList [data-ser-all]'); await pg.waitForTimeout(250);
  const g2=await txt(pg,'#assetList > .lbl');
  ok('Show all assets: every section is back',g2.length>3,g2);
  const addBtn=await pg.$('#assetList [data-ser-add]');
  ok('in all mode, assets outside the kit have “+ Add to this series”',!!addBtn);
  const ref=addBtn?await addBtn.getAttribute('data-ser-add'):null;
  if(addBtn){ await tap(pg,'#assetList [data-ser-add]'); await pg.waitForTimeout(400); }
  let db=await fdb(pg);
  ok('+ adds that asset to the series kit',(db.series[0].asset_refs||[]).includes(ref),db.series[0].asset_refs);
  ok('the added asset loses its + (it is in the kit now)',!(await pg.$(`#assetList [data-ser-add="${ref}"]`)));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  /* Save sheet */
  await tap(pg,'#barSave'); await pg.waitForSelector('#sh-save.open'); await pg.waitForTimeout(300);
  await pg.evaluate(()=>{ const s=document.querySelector('#saveWhere [data-where="team"]'); if(s) s.click(); }); await pg.waitForTimeout(400);
  const folder=await pg.$eval('#teamPlace [aria-checked="true"]',e=>e.textContent.trim());
  const tags=await txt(pg,'#teamTags .fp-tag.on');
  ok('Save sheet: the series folder is picked',folder==='Posts',folder);
  ok('Save sheet: the series name is a tag (plus this month)',tags.includes(SER)&&tags.includes(MONTH),tags);
  await pg.fill('#teamName',SER+' · fourth topic');
  const capSum=await pg.$eval('#capSum',e=>e.textContent).catch(()=>'');
  ok('Save sheet: the caption starts from the caption style',capSum.includes('من الآخر'),capSum);
  await tap(pg,'#teamOnly');
  await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud-savecalls')||'[]').length>0,null,{timeout:10000}).catch(()=>{});
  await pg.waitForTimeout(600);
  const calls=JSON.parse(await pg.evaluate(()=>localStorage.getItem('fakecloud-savecalls')||'[]'));
  ok('the save links series_id (a new design, not the template)',calls.length&&calls[0].series_id==='s1'&&calls[0].kind==='design'&&!/^tp$/.test(calls[0].id),calls);
  db=await fdb(pg); const ep=Object.values(db.designs).find(d=>d.series_id==='s1'&&d.kind==='design'&&!['e1','e2','e3'].includes(d.id));
  ok('the episode is saved with the series tag and caption from the style',!!ep&&(ep.tags||[]).includes(SER)&&/fourth topic · من الآخر/.test(ep.caption||''),ep&&{tags:ep.tags,caption:ep.caption,name:ep.name});
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series/s1'); await pg.waitForSelector('#serSecs .ser-ep');
  ok('History shows the new episode last',(await txt(pg,'#serSecs .ser-ep b')).slice(-1)[0]==='fourth topic',await txt(pg,'#serSecs .ser-ep b'));
  /* 4. Plan one → calendar item with series_id, in Coming */
  await tap(pg,'[data-ser-plan]'); await pg.waitForSelector('#cqSave',{timeout:6000}); await tap(pg,'#cqSave'); await pg.waitForTimeout(600);
  db=await fdb(pg); const planned=db.calendar.filter(c=>c.series_id==='s1'&&!['c1','c2'].includes(c.id));
  ok('Plan one: a calendar item of the series, named after it',planned.length===1&&planned[0].title===SER,planned);
  ok('it shows in Coming',(await txt(pg,'#serSecs .ser-cm span')).filter(x=>x===SER).length===1,await txt(pg,'#serSecs .ser-cm span'));
  /* calendar: chip + picker */
  await pg.goto(BASE+'index.html?o='+Math.random()+'#calendar'); await pg.waitForSelector('#calendarView .ser-chip',{timeout:8000}).catch(()=>{});
  ok('Calendar items of a series carry its chip',(await txt(pg,'#calendarView .ser-chip')).includes(SER),await txt(pg,'#calendarView .ser-chip'));
  await tap(pg,'#calendarView .cal-item[data-id="c3"] [data-open]').catch(()=>{}); await pg.waitForSelector('.cal-edit [data-ser]',{timeout:5000}).catch(()=>{});
  ok('the calendar sheet has an optional Series row',!!(await pg.$('.cal-edit [data-ser="s1"]')));
  if(await pg.$('.cal-edit [data-ser="s1"]')){ await tap(pg,'.cal-edit [data-ser="s1"]'); await tap(pg,'#calSave'); await pg.waitForTimeout(500); }
  db=await fdb(pg); ok('picking it there links the post to the series',(db.calendar.find(c=>c.id==='c3')||{}).series_id==='s1',db.calendar.find(c=>c.id==='c3'));
  await pg.goto(BASE+'index.html?o='+Math.random()+'#ideas'); await pg.waitForSelector('#ideasView .id-card',{timeout:8000}).catch(()=>{});
  ok('idea cards of a series carry its chip',(await txt(pg,'#ideasView .ser-chip')).includes(SER),await txt(pg,'#ideasView .ser-chip'));
  await ctx.close(); }

/* 3b. Create with ?series: the Add sheet shows the kit, Show all, + add; the Save sheet pre-picks; the save links the series + caption */
{ const {ctx,pg}=await page('dark',{width:390,height:844},"localStorage.setItem('fakecloud-savecalls','[]');");
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold&series=s1'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:20000}); await pg.waitForTimeout(800);
  await tap(pg,'#crBar [data-cr="add"]'); await pg.waitForSelector('.ser-kitbar',{timeout:6000}).catch(()=>{});
  const g=await txt(pg,'.cr-grp-t');
  ok('Create Add: the series kit bar and only its sections',await pg.isVisible('.ser-kitbar')&&g.join('|')==='Logo',g);
  await tap(pg,'.ser-kitbar [data-ser-all]'); await pg.waitForTimeout(300);
  ok('Create Add: Show all assets brings every section back',(await txt(pg,'.cr-grp-t')).length>3);
  const ab=await pg.$('.ser-tw [data-ser-add]'); const ref=ab?await ab.getAttribute('data-ser-add'):null;
  ok('Create Add: “+ Add to this series” on assets outside the kit',!!ab);
  if(ab){ await pg.evaluate(r=>document.querySelector(`[data-ser-add="${r}"]`).click(),ref); await pg.waitForTimeout(400); }
  ok('Create Add: + adds the asset to the kit',((await fdb(pg)).series[0].asset_refs||[]).includes(ref));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await tap(pg,'#crBar [data-cr="save"]'); await pg.waitForSelector('#crWhere',{timeout:8000});
  await tap(pg,'#crWhere [data-where="team"]'); await pg.waitForSelector('#crCols [data-col]');
  const f=await pg.$$eval('#crCols [aria-checked="true"]',l=>l.map(x=>x.dataset.col).join()), tg=await pg.$$eval('#crTags .fp-tag.on',l=>l.map(x=>x.dataset.tag));
  ok('Create Save: the series folder + the series tag',f==='Posts'&&tg.includes(SER),[f,tg]);
  await pg.fill('#crTName',SER+' · create topic'); await tap(pg,'#crTeamOnly'); await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('crSt').textContent),null,{timeout:30000}).catch(()=>{});
  const d=Object.values((await fdb(pg)).designs).find(x=>x.name===SER+' · create topic');
  ok('Create Save: linked to the series, caption from the style',!!d&&d.series_id==='s1'&&/create topic · من الآخر/.test(d.caption||'')&&(d.hashtags||[]).join()==='#tag1',d&&{s:d.series_id,c:d.caption,h:d.hashtags});
  await ctx.close(); }

/* 5. Templates row, Board items, before the migration */
{ const {ctx,pg}=await page('dark',{width:1280,height:800});
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series/s1'); await pg.waitForSelector('#serSecs .ser-sec');
  const row=await pg.evaluate(async()=>{ const el=document.createElement('div'); document.body.appendChild(el); await StudioSeries.fillTemplatesRow(el,{B:Studio.folders.brand()}); return [el.hidden,el.querySelectorAll('[data-ser-open]').length]; });
  ok('fillTemplatesRow: one tile per series',row[0]===false&&row[1]===1,row);
  const bi=await pg.evaluate(async()=>(await StudioSeries.boardItems('1stchoice','')).map(x=>[x.name,x.series,!!x.design]));
  ok('boardItems: the series designs with the series name',bi.length===4&&bi.every(x=>x[1]==='من الآخر؟'&&x[2]),bi);
  ok('the list is cached for search (studio:series:<brand>)',await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:series:1stchoice')||'[]').length===1));
  await pg.screenshot({path:'/tmp/claude-0/s/429182394350/scratchpad/ser-page-1280-dark.png'}).catch(()=>{});
  await ctx.close(); }
{ const {ctx,pg}=await page('light',{width:390,height:844},"localStorage.setItem('fakecloud-noseries','1');");
  await pg.goto(BASE+'index.html?o='+Math.random()+'#series'); await pg.waitForSelector('#seriesView .ser-body:not([aria-busy])',{timeout:8000});
  ok('before the migration: #series says there are none (no error)',await pg.isVisible('#seriesView .ser-empty'));
  await tap(pg,'#seriesView .ser-empty [data-ser-new]'); await pg.waitForSelector('#serName'); await pg.fill('#serName','Test');
  for(let i=0;i<3;i++){ await tap(pg,'.ser-new [data-next]'); await pg.waitForTimeout(150); }
  await tap(pg,'[data-later]'); await pg.waitForTimeout(400);
  ok('before the migration: saving a series says so in plain words',/owner updates the database/.test(await pg.$eval('.ser-new .status',e=>e.textContent)));
  await ctx.close(); }

console.log(res.join('\n')); const fails=res.filter(r=>r.startsWith('FAIL')).length;
console.log(errs.length?'PAGE ERRORS:\n'+errs.join('\n'):'no page errors');
console.log(`${res.length-fails}/${res.length} passed`); await b.close(); process.exit(fails||errs.length?1:0);
