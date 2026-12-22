/* Big System Round, Part 1 (3.50.0): Saved = a few fixed folders + tags.
   1. Saved (data from BEFORE the migration: old collections "Restock Photos", "November · Omani cat", "Occasions" + "Posts" on one design,
      none at all): one chip row = All + the folders that hold designs (counts), no old collection chips; a tag row (most used; the ended
      month "November 2026" folds into Past, which opens it); a folder and a tag filter; the card says its folder.
   2. Select → Folder moves designs (one folder each); Select → Tag adds a tag; the design menu's Folder edits folder + tags.
   3. Save sheet (Restock tool): Phone + Team pre-picks the Restock folder and this month's tag; one tap saves (3 taps in all);
      a typed tag is added; the design reopens with its folder + tags; a story tool pre-picks Stories.
   4. Before the migration (fakecloud-notags=1): a new tag is kept as a collection and still shows as a tag.
   5. Create and Video Save sheets use the same picker; Create files a post in Posts.
   6. Light + dark at 390, desktop 1280, no page errors.
   Run: BASE=http://127.0.0.1:8080/ node tests/bsr-saved.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pic=t=>'data:image/jpeg;base64,'+fs.readFileSync(new URL('../assets/thumbs/1stchoice/'+t+'-sm.jpg',import.meta.url)).toString('base64');
const MONTH=new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const prevM=(()=>{ const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return d; })(), PREV=prevM.toLocaleDateString('en-GB',{month:'long'}), PREVY=prevM.getFullYear();
function seed(){ const h=n=>new Date(Date.now()-n*3600e3).toISOString();
  const cols={}; const col=(n,at)=>{ cols[n]={id:n,name:n,brand:'1stchoice',created_at:at||h(900)}; };
  col('Restock Photos'); col(PREV+' · Omani cat',new Date(PREVY,prevM.getMonth(),16,12).toISOString()); col('Occasions'); col('Posts'); col('Stories'); col('Games'); col('Icons'); col('Collabs');
  const list=[['a','restock','Restock shop',2,['Restock Photos'],'story',[]],['b','photo-story','Cat story',5,['Stories',PREV+' · Omani cat'],'story',[]],
    ['c','offer','Eid post',9,['Occasions','Posts'],'post',[]],['d','carousel','Loose post',12,[],'post',[]],['e','offer','Cat post',20,['Posts'],'post',['Omani cat']],
    ['f','photo-story','Story two',30,['Stories'],'story',[]],['t','offer','Game template',40,['Games'],'story',[]]];
  const db={designs:{},files:{},cols};
  list.forEach(([id,tool,name,hh,cs,format,tags])=>{ const thumb='1stchoice/'+id+'/thumb.jpg'; db.files[thumb]=pic(tool==='carousel'?'carousel':tool);
    db.designs[id]={id,brand:'1stchoice',tool,name,kind:id==='t'?'template':'design',format,tags,recipe:{photoPaths:[]},thumb_path:thumb,cols:cs,updated_at:h(hh),created_at:h(hh)}; });
  return db; }
async function page(scheme,vp,extra){ const ctx=await b.newContext({serviceWorkers:'block',colorScheme:scheme,viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500,acceptDownloads:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(seed()))}); ${extra||''} }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(scheme+' '+vp.width+' '+e.message)); return {ctx,pg}; }
const fdb=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')));
const chips=(pg,sel)=>pg.$$eval(sel,l=>l.map(c=>c.textContent.replace(/\s+/g,' ').trim()));
const tap=(pg,s)=>pg.isMobile?pg.tap(s):pg.click(s);
const cards=pg=>pg.$$eval('#savedGrid .sv-card',l=>l.map(c=>c.dataset.id).sort().join(''));

for(const scheme of ['light','dark']){ const T=scheme+': ';
  const {ctx,pg}=await page(scheme,{width:390,height:844}); pg.isMobile=true;
  await pg.goto(BASE+'index.html?o='+Math.random()+'#saved'); await pg.waitForSelector('#savedGrid .sv-card',{timeout:10000}); await pg.waitForTimeout(700);
  /* 1. chips */
  const fc=await chips(pg,'#colChips .chip');
  ok(T+'folder chips: All + the folders that hold designs, with counts (old collections are not chips)',fc.join('|')==='All 6|Stories 2|Posts 2|Restock 1|Occasions 1',fc);
  const tc=await chips(pg,'#tagChips .chip');
  ok(T+'tag row: "Omani cat" (2: a tag and an old collection) and Past for the ended month',tc.join('|')==='Omani cat 2|Past 1',tc);
  ok(T+'the tag row sits under the folders and is not hidden',await pg.isVisible('#tagChips'));
  await tap(pg,'#tagChips [data-past]'); await pg.waitForTimeout(200);
  ok(T+'Past opens the ended month tags',(await chips(pg,'#tagChips .chip')).includes(PREV+' '+PREVY+' 1'),await chips(pg,'#tagChips .chip'));
  await tap(pg,`#tagChips [data-t="${PREV} ${PREVY}"]`); await pg.waitForTimeout(200);
  ok(T+'a month tag filters: only the cat story',await cards(pg)==='b',await cards(pg));
  await tap(pg,`#tagChips [data-t="${PREV} ${PREVY}"]`); await pg.waitForTimeout(200);
  await tap(pg,'#colChips [data-f="f:Restock"]'); await pg.waitForTimeout(200);
  ok(T+'the Restock folder holds the old "Restock Photos" design',await cards(pg)==='a',await cards(pg));
  await tap(pg,'#colChips [data-f="f:Posts"]'); await pg.waitForTimeout(200);
  ok(T+'Posts: a design with no collection (by its shape) and a Posts design; Occasions wins over Posts',await cards(pg)==='de',await cards(pg));
  await tap(pg,'#tagChips [data-t="Omani cat"]'); await pg.waitForTimeout(200);
  ok(T+'folder + tag together',await cards(pg)==='e',await cards(pg));
  await pg.goBack(); await pg.waitForTimeout(400);
  ok(T+'Back goes to the full list',(await cards(pg))==='abcdef'&&(await pg.getAttribute('#colChips [data-f="all"]','aria-pressed'))==='true',await cards(pg));
  ok(T+'cards name their folder on All',(await pg.textContent('#savedGrid .sv-card[data-id="a"] .sv-col'))==='Restock');
  if(scheme==='light'){
    /* 2. select: move to a folder, add a tag */
    await tap(pg,'#selBtn'); await pg.waitForTimeout(200); await tap(pg,'#savedGrid .sv-card[data-id="d"] .sv-open'); await pg.waitForTimeout(150);
    ok(T+'select bar: Move to and Tag',/Move to/.test(await pg.textContent('#selCol'))&&/Tag/.test(await pg.textContent('#selOut'))&&await pg.isVisible('#selOut'));
    await tap(pg,'#selCol'); await pg.waitForSelector('#mvFolders [data-v]');
    ok(T+'Move to a folder offers the fixed folders as one choice',(await chips(pg,'#mvFolders .chip')).join('|')==='Stories|Posts|Restock|Occasions|Collabs|Games',await chips(pg,'#mvFolders .chip'));
    await tap(pg,'#mvFolders [data-v="Occasions"]'); await pg.waitForTimeout(900);
    ok(T+'moved: the design is in exactly that folder',JSON.stringify((await fdb(pg)).designs.d.cols)==='["Occasions"]',(await fdb(pg)).designs.d.cols);
    await tap(pg,'#selBtn'); await pg.waitForTimeout(200); await tap(pg,'#savedGrid .sv-card[data-id="a"] .sv-open'); await tap(pg,'#savedGrid .sv-card[data-id="f"] .sv-open');
    await tap(pg,'#selOut'); await pg.waitForSelector('#stNew'); await pg.fill('#stNew','Al Khoud'); await tap(pg,'#stGo'); await pg.waitForTimeout(900);
    let db=await fdb(pg);
    ok(T+'Tag: both designs get it, folders stay',db.designs.a.tags.includes('Al Khoud')&&db.designs.f.tags.includes('Al Khoud')&&db.designs.f.cols.includes('Stories'),[db.designs.a,db.designs.f].map(x=>[x.cols,x.tags]));
    ok(T+'the old "Restock Photos" link becomes the Restock folder (one folder link)',JSON.stringify(db.designs.a.cols)==='["Restock"]',db.designs.a.cols);
    /* design menu → Tags: take a tag off; Move to: change the folder (bc-work) */
    await pg.click('#savedGrid .sv-card[data-id="b"] .sv-more'); await pg.waitForSelector('.ds-sheet');
    ok(T+'the menu names the folder and tags',/Stories/.test(await pg.textContent('.ds-txt'))&&/Omani cat/.test(await pg.textContent('.ds-txt')),await pg.textContent('.ds-txt'));
    await pg.click('[data-act="tags"]'); await pg.waitForSelector('#dsTags .fp-tag');
    ok(T+'Tags opens the picker with its tags on, no folders',!(await pg.isVisible('#dsCols'))&&(await pg.$$('#dsTags .fp-tag.on')).length===2);
    await pg.click('#dsTags .fp-tag.on[data-tag="Omani cat"]'); await pg.click('#tagsGo'); await pg.waitForTimeout(900);
    await pg.click('#savedGrid .sv-card[data-id="b"] .sv-more'); await pg.click('.ds-big[data-act="move"]'); await pg.waitForSelector('#mvFolders'); ok(T+'Move to shows where it is',(await pg.getAttribute('#mvFolders [data-v="Stories"]','aria-pressed'))==='true');
    await pg.click('#mvFolders [data-v="Posts"]'); await pg.waitForTimeout(900);
    db=await fdb(pg);
    ok(T+'saved: Posts, the old month collection holds no more than the month tag now',db.designs.b.cols.includes('Posts')&&!db.designs.b.cols.includes('Stories')&&!db.designs.b.cols.includes(PREV+' · Omani cat')&&db.designs.b.tags.join()===PREV+' '+PREVY,[db.designs.b.cols,db.designs.b.tags]);
  }
  await ctx.close(); }

/* 3. Save sheet: tool page */
{ const {ctx,pg}=await page('light',{width:390,height:844}); pg.isMobile=true;
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForTimeout(900); await pg.setInputFiles('#pick',[S+'pair.jpg']); await pg.waitForTimeout(800);
  await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open'); await pg.waitForTimeout(300); await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-col]');
  ok('Save sheet: Folder (one choice) with Restock picked for the Restock tool',(await pg.getAttribute('#teamCols','role'))==='radiogroup'&&(await pg.$$eval('#teamCols [aria-checked="true"]',l=>l.map(x=>x.dataset.col))).join()==='Restock');
  ok('this month is a picked tag, "+ Tag" next to it',(await pg.$$eval('#teamTags .fp-tag.on',l=>l.map(x=>x.dataset.tag))).join()===MONTH&&await pg.isVisible('#teamTags .fp-addtag'));
  ok('the button says Save to “Restock”',(await pg.textContent('#saveTxt')).trim()==='Save to “Restock”',await pg.textContent('#saveTxt'));
  await pg.tap('#teamTags .fp-addtag'); await pg.fill('#teamTagIn','Al Khoud');
  await pg.fill('#teamName','BSR restock'); await pg.tap('#save');
  await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('teamStatus').textContent),null,{timeout:30000}).catch(()=>{});
  let db=await fdb(pg), d=Object.values(db.designs).find(x=>x.name==='BSR restock');
  ok('saved: one folder link and the tags (typed tag counts without Add)',d&&JSON.stringify(d.cols)==='["Restock"]'&&d.tags.join('|')===MONTH+'|Al Khoud',d&&[d.cols,d.tags]);
  await pg.goto(BASE+'tools/restock.html?design='+d.id); await pg.waitForTimeout(1500);
  await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open'); await pg.waitForTimeout(400);
  ok('reopened: on Phone + Team with its folder and tags',await pg.isChecked('#teamOn')&&(await pg.getAttribute('#teamCols [data-col="Restock"]','aria-checked'))==='true'&&(await pg.$$eval('#teamTags .fp-tag.on',l=>l.map(x=>x.dataset.tag))).join('|')===MONTH+'|Al Khoud');
  ok('the button says Update',/^Update “BSR restock”/.test((await pg.textContent('#saveTxt')).trim()));
  await pg.tap('#teamCols [data-col="Occasions"]'); await pg.tap('#teamTags .fp-tag.on[data-tag="Al Khoud"]');
  ok('picking another folder: still one picked',(await pg.$$('#teamCols [aria-checked="true"]')).length===1);
  await pg.tap('#teamOnly'); await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('teamStatus').textContent),null,{timeout:30000}).catch(()=>{});
  db=await fdb(pg); d=db.designs[d.id];
  ok('updated: the same design, now in Occasions without the removed tag',JSON.stringify(d.cols)==='["Occasions"]'&&d.tags.join()===MONTH,[d.cols,d.tags]);
  await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForTimeout(900); await pg.setInputFiles('#pick',[S+'pair.jpg']).catch(()=>{}); await pg.waitForTimeout(600);
  await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open'); await pg.waitForTimeout(300); await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-col]');
  ok('a story tool pre-picks Stories; "Al Khoud" (used with Restock) is not suggested here',(await pg.getAttribute('#teamCols [data-col="Stories"]','aria-checked'))==='true'&&!(await pg.$('#teamTags [data-tag="Al Khoud"]')));
  await ctx.close(); }

/* 4. before the migration: tags kept as collections */
{ const {ctx,pg}=await page('light',{width:390,height:844},"localStorage.setItem('fakecloud-notags','1');"); pg.isMobile=true;
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForTimeout(900); await pg.setInputFiles('#pick',[S+'pair.jpg']); await pg.waitForTimeout(800);
  await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open'); await pg.waitForTimeout(300); await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-col]');
  await pg.fill('#teamName','Old db'); await pg.tap('#teamOnly'); await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('teamStatus').textContent),null,{timeout:30000}).catch(()=>{});
  const d=Object.values((await fdb(pg)).designs).find(x=>x.name==='Old db');
  ok('no tags column yet: the folder + the month kept as a collection',d&&d.cols.join('|')==='Restock|'+MONTH,d&&d.cols);
  await pg.goto(BASE+'index.html#saved'); await pg.waitForSelector('#savedGrid .sv-card'); await pg.waitForTimeout(600);
  ok('…and Saved shows it in Restock with the month as a tag (no "'+MONTH+'" folder chip)',(await chips(pg,'#colChips .chip')).every(c=>!c.startsWith(MONTH))&&(await chips(pg,'#tagChips .chip')).some(c=>c.startsWith(MONTH)),[await chips(pg,'#colChips .chip'),await chips(pg,'#tagChips .chip')]);
  await ctx.close(); }

/* 5. Create + Video */
{ const {ctx,pg}=await page('light',{width:390,height:844}); pg.isMobile=true;
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:20000}); await pg.waitForTimeout(500);
  await pg.tap('#crBar [data-cr="save"]'); await pg.waitForSelector('#crWhere',{timeout:8000}).catch(()=>{});
  if(await pg.$('#crWhere')){ await pg.tap('#crWhere [data-where="team"]'); await pg.waitForSelector('#crCols [data-col]');
    const f=await pg.$$eval('#crCols [aria-checked="true"]',l=>l.map(x=>x.dataset.col).join());
    ok('Create: the same picker, a folder by the page shape, this month tagged',['Posts','Stories'].includes(f)&&(await pg.$$eval('#crTags .fp-tag.on',l=>l.map(x=>x.dataset.tag))).join()===MONTH,f);
    ok('Create: the button says where it goes',(await pg.textContent('#crGo')).trim()==='Save to “'+f+'”',await pg.textContent('#crGo'));
    await pg.fill('#crTName','BSR create'); await pg.tap('#crTeamOnly'); await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('crSt').textContent),null,{timeout:30000}).catch(()=>{});
    const d=Object.values((await fdb(pg)).designs).find(x=>x.name==='BSR create');
    ok('Create: saved in one folder with the tag',d&&d.cols.length===1&&d.cols[0]===f&&d.tags.join()===MONTH,d&&[d.cols,d.tags]);
  } else ok('Create: Save sheet opened',false);
  await pg.goto(BASE+'tools/video.html'); await pg.waitForFunction(()=>window.__video&&window.__video().ready,null,{timeout:60000}); await pg.waitForTimeout(400);
  await pg.tap('#vdSave'); await pg.waitForSelector('dialog[open] #vsGo'); await pg.waitForTimeout(300);
  if(await pg.$('#vsWhere')){ await pg.tap('#vsWhere [data-where="team"]'); await pg.waitForSelector('#vsCols [data-col]');
    ok('Video: Stories picked, the button names it',(await pg.getAttribute('#vsCols [data-col="Stories"]','aria-checked'))==='true'&&/Save video \+ “Stories”/.test(await pg.textContent('#vsGoTxt')),await pg.textContent('#vsGoTxt'));
    await pg.tap('#vsTeam'); await pg.waitForFunction(()=>/Saved to the team/.test(document.getElementById('vsSt').textContent),null,{timeout:30000}).catch(()=>{});
    const d=Object.values((await fdb(pg)).designs).find(x=>x.tool==='video');
    ok('Video: the edits saved in Stories with the month tag',d&&JSON.stringify(d.cols)==='["Stories"]'&&d.tags.join()===MONTH,d&&[d.cols,d.tags]);
  } else ok('Video: Save opened',false);
  await ctx.close(); }

/* 6. desktop + overflow */
for(const scheme of ['light','dark']){ const {ctx,pg}=await page(scheme,{width:1280,height:800});
  await pg.goto(BASE+'index.html#saved'); await pg.waitForSelector('#savedGrid .sv-card'); await pg.waitForTimeout(600);
  ok(scheme+' 1280: folder and tag rows show, nothing overflows the page',(await pg.isVisible('#colChips'))&&(await pg.isVisible('#tagChips'))&&await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.SHOTS){ fs.mkdirSync(process.env.SHOTS,{recursive:true}); await pg.screenshot({path:process.env.SHOTS+'/saved-'+scheme+'-1280.png'}); }
  await ctx.close(); }

await b.close();
ok('no page errors',!errs.length,errs.slice(0,4));
console.log(res.join('\n')); const fails=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-fails}/${res.length} passed`); process.exit(fails?1:0);
