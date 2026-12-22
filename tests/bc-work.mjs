/* bc-work: unfinished work, Series on save, Move to, the series page. The Board first in each part.
   Run: BASE=http://127.0.0.1:8080/ node tests/bc-work.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let fails=0,n=0; const errs=[]; const ok=(t,c,i)=>{ n++; if(!c) fails++; console.log((c?'PASS ':'FAIL ')+t+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
const b=await chromium.launch();
const pic=t=>'data:image/jpeg;base64,'+fs.readFileSync(new URL('../assets/thumbs/1stchoice/'+t+'-sm.jpg',import.meta.url)).toString('base64');
const PX='data:image/jpeg;base64,'+fs.readFileSync(new URL('../assets/thumbs/1stchoice/offer-sm.jpg',import.meta.url)).toString('base64');
const ago=h=>new Date(Date.now()-h*36e5).toISOString();
function seed(){ const db={designs:{},files:{},cols:{}}; ['Posts','Stories'].forEach(c=>db.cols[c]={id:c,name:c,brand:'1stchoice'});
  const add=(id,tool,name,h,kind,sid,x)=>{ const t='1stchoice/'+id+'/thumb.jpg'; db.files[t]=pic('offer'); db.designs[id]={id,brand:'1stchoice',tool,name,kind,tags:[],recipe:{photoPaths:[]},thumb_path:t,cols:['Posts'],updated_at:ago(h),created_at:ago(h),...(sid?{series_id:sid}:{}),...(x||{})}; };
  add('d1','offer','Offer one',5,'design','s1',{tags:['summer']}); add('d2','offer','Offer two',6,'design'); add('bd','board','Saved board',7,'design'); add('tp','offer','Team tpl',8,'template'); add('rv','offer','Needs a look',9,'design',null,{review:'in_review',author:'Sam'});
  db.series=[{id:'s1',brand:'1stchoice',name:'Shelf talk',folder:'Posts',sections:[],asset_refs:[],caption:{},sort:1,created_at:ago(99)},{id:'s2',brand:'1stchoice',name:'Got Talent',folder:'Posts',sections:[],asset_refs:[],caption:{},sort:2,created_at:ago(98)}];
  db.wip=[{id:'dx:board:1',brand:'1stchoice',device:'dx',device_name:'Android',author:'Sam',tool:'board',name:'Sam board',thumb:PX,edited_at:ago(1),seen_at:ago(1)},{id:'dy:1',brand:'1stchoice',device:'dy',device_name:'iPhone',author:'Tester',tool:'create',name:'My other phone',edited_at:ago(2),seen_at:ago(2)}];
  return db; }
async function ctxOf(o){ o=o||{}; const vp=o.vp||{width:390,height:844}, ph=vp.width<500; const ctx=await b.newContext({serviceWorkers:'block',viewport:vp,colorScheme:o.dark?'dark':'light',isMobile:ph,hasTouch:ph});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Tester'})); localStorage.setItem('studio:who:asked','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(seed()))}); ${o.extra||''} }catch(_){}`});
  const pg=await ctx.newPage(); pg.setDefaultTimeout(15000); pg.on('pageerror',e=>errs.push(String(e.stack||e).slice(0,300))); return {ctx,pg}; }
const fdb=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')));
const txt=(pg,s)=>pg.$$eval(s,l=>l.map(e=>e.textContent.replace(/\s+/g,' ').trim()));
const until=(pg,f,a)=>pg.waitForFunction(f,a,{timeout:10000}).then(()=>true,()=>false);
const hub=async(pg,h)=>{ await pg.goto(BASE+'index.html?o='+Math.random()+(h||'')); await pg.waitForFunction(()=>window.Studio&&Studio.folders); };
const board=async(pg,q)=>{ await pg.goto(BASE+'lab/board.html'+(q||'?preset=story')); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length>0&&BD.UI&&BD.studio); };
const words=(pg,t)=>pg.evaluate(async t=>{ const f=BD.util.frames()[0]; f.add(new Konva.Text({id:'w'+Date.now(),name:'obj',kind:'text',text:t,fontSize:90,fill:'#111',x:100,y:300})); BD.changed(); await BD.saveNow(); },t);
const toast=(pg,re)=>until(pg,s=>[...document.querySelectorAll('.toast,.hub-toast,[role=status],[role=alert]')].some(e=>new RegExp(s).test(e.textContent)),re);

/* ---------- 1. The Board ---------- */
{ const {ctx,pg}=await ctxOf();
  await board(pg); const id=await pg.evaluate(()=>BD.S?BD.S.id:new URLSearchParams(location.search).get('id'));
  await hub(pg,'#unfinished'); await pg.waitForSelector('#unfinishedView h1'); await until(pg,()=>localStorage.getItem('studio:boardchk'));
  ok('an empty board is not unfinished work',!(await txt(pg,'#unfinishedView .uf-sub')).some(t=>/^Mine Board/.test(t)));
  await pg.goBack().catch(()=>{}); await board(pg,'?id='+id); await words(pg,'hello'); await pg.evaluate(()=>{ BD.S.name='My plan'; BD.scheduleSave(); }); await pg.evaluate(()=>BD.saveNow());
  await hub(pg); await pg.waitForSelector('#continueList .cont-card, #continueList [data-rm]');
  ok('an unfinished board shows on Home',(await pg.textContent('#continueList')).includes('My plan'));
  const see=await pg.locator('#contAll').boundingBox(); ok('See all is a 44 px target',see&&see.height>=44,see);
  await pg.tap('#contAll'); await pg.waitForSelector('.uf-row'); ok('See all opens #unfinished',await pg.evaluate(()=>location.hash)==='#unfinished');
  const row=pg.locator('.uf-row',{hasText:'My plan'}); ok('the board says whose it is and what it is',/Mine\s*Board/.test((await row.textContent()).replace(/\s+/g,' ')),await row.textContent());
  await Promise.all([pg.waitForURL(/lab\/board\.html\?id=/),row.locator('.uf-open').tap()]); await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length>0&&BD.studio);
  ok('it opens straight back into the board',await pg.evaluate(()=>BD.main.find('Text').some(t=>t.text()==='hello')));
  /* save dialog: folder + series */
  await pg.evaluate(()=>localStorage.removeItem('studio:series:1stchoice'));
  await pg.tap('#teamB'); await pg.waitForSelector('.bs-save #bsFolder'); await pg.waitForSelector('.bs-save [data-seropen]');
  ok('Board save: Series is one closed chip, None',/None/.test(await pg.textContent('.bs-save [data-seropen]')));
  await pg.tap('.bs-save [data-seropen]'); await pg.tap('.bs-save [data-ser="s1"]'); await pg.tap('#bsFolder [data-col="Posts"]'); await pg.fill('#bsName','My plan'); await pg.tap('#bsGo');
  await pg.waitForFunction(()=>!document.querySelector('.bs-save')); let d=Object.values((await fdb(pg)).designs).find(x=>x.name==='My plan');
  ok('the board is saved in its folder and its series',!!d&&d.series_id==='s1'&&d.cols.join()==='Posts',d&&[d.series_id,d.cols]);
  await hub(pg,'#unfinished'); await pg.waitForSelector('.uf-list'); await until(pg,()=>!document.querySelector('.uf-list').textContent.includes('My plan'));
  ok('saved: it leaves the unfinished list',!(await pg.textContent('.uf-list')).includes('My plan'));
  await board(pg,'?id='+id); await words(pg,'more'); await hub(pg,'#unfinished');
  ok('changed after the save: it is back',await until(pg,()=>document.querySelector('.uf-list').textContent.includes('My plan')));
  await pg.locator('.uf-row',{hasText:'My plan'}).locator('.uf-more').tap(); await pg.tap('[data-a="rm"]'); await until(pg,()=>!document.querySelector('.uf-list').textContent.includes('My plan'));
  ok('Take off this list keeps the board',await pg.evaluate(id=>JSON.parse(localStorage.getItem('lab:boards')).some(b=>b.id===id),id)&&!(await pg.textContent('.uf-list')).includes('My plan'));
  /* update keeps the series; Move to on a saved board */
  await board(pg,'?id='+id); await pg.tap('#teamB'); await pg.waitForSelector('.bs-save [data-seropen]'); ok('the second save shows its series',/Shelf talk/.test(await pg.textContent('.bs-save [data-seropen]')));
  await pg.tap('#bsGo'); await pg.waitForFunction(()=>!document.querySelector('.bs-save')); d=Object.values((await fdb(pg)).designs).find(x=>x.name==='My plan'); ok('an update keeps the series',d.series_id==='s1');
  await hub(pg,'#saved'); await pg.tap(`#savedGrid .sv-card[data-id="${d.id}"] .sv-more`);
  await pg.tap('[data-act="move"]'); await pg.waitForSelector('#mvFolders'); await pg.tap('#mvFolders [data-v="Stories"]'); await until(pg,id=>JSON.parse(localStorage.getItem('fakecloud')).designs[id].cols.join()==='Stories',d.id);
  ok('Move to: the saved board changes folder, one only, still in its series',await pg.evaluate(id=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).designs[id]; return x.cols.join()==='Stories'&&x.series_id==='s1'; },d.id));
  await ctx.close(); }

/* ---------- 2. Unfinished: Team ---------- */
for(const dark of [false,true]){ const T=dark?'dark 1280: ':'phone: '; const {ctx,pg}=await ctxOf(dark?{dark,vp:{width:1280,height:800}}:{});
  await hub(pg,'#unfinished'); await pg.waitForSelector('[data-uf-tab="team"]'); await until(pg,()=>/My other phone/.test(document.querySelector('.uf-list').textContent));
  ok(T+'Mine holds my other phone’s work, named',(await txt(pg,'.uf-row')).some(t=>/My other phone.*Mine · iPhone/.test(t)),await txt(pg,'.uf-row'));
  await pg.click('[data-uf-tab="team"]'); const t=await txt(pg,'.uf-row'); ok(T+'Team: whose, and what is in review',t.length===2&&t.some(x=>/Sam board.*Sam.*Board/.test(x))&&t.some(x=>/Needs a look.*Sam.*In review/.test(x)),t);
  await pg.locator('.uf-row',{hasText:'Sam board'}).locator('.uf-open').click(); ok(T+'a teammate’s draft says where it is',/Not saved to the team yet.*Android/.test(await pg.textContent('.uf-peek')));
  await pg.click('.uf-peek [data-x]'); ok(T+'no sideways scrolling',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.SHOT) await pg.screenshot({path:process.env.SHOT+'/uf-'+(dark?'d':'l')+'.png'}); await ctx.close(); }
{ const {ctx,pg}=await ctxOf({extra:"localStorage.setItem('fakecloud-nowip','1');"}); await hub(pg,'#unfinished'); await pg.waitForSelector('[data-uf-tab="team"]'); await pg.tap('[data-uf-tab="team"]');
  ok('before the migration: the page works, in review still shows',await until(pg,()=>/Needs a look/.test(document.querySelector('.uf-list').textContent))); await ctx.close(); }

/* ---------- 3. The quiet sync ---------- */
{ const {ctx,pg}=await ctxOf(); await board(pg); await words(pg,'sync me'); await hub(pg); await pg.waitForSelector('#continueList [data-rm]');
  const mine=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')).wip.filter(x=>x.author==='Tester'&&x.id.includes('board:')));
  ok('this device tells the team about its board by itself',await pg.waitForFunction(()=>JSON.parse(localStorage.getItem('fakecloud')).wip.some(x=>x.author==='Tester'&&x.tool==='board'),null,{timeout:20000}).then(()=>true,()=>false));
  ok('…with a small picture or none, never a big one',(await mine()).every(x=>!x.thumb||x.thumb.length<60000));
  await pg.tap('#continueList [data-rm]'); await pg.evaluate(()=>StudioWip.sync()); ok('taken off the list: the team’s row is archived, not deleted',(await mine()).length===1&&!!(await mine())[0].archived_at,await mine()); await ctx.close(); }

/* ---------- 4. Move to: many at once, Undo; Templates; Tags alone ---------- */
{ const {ctx,pg}=await ctxOf(); await hub(pg,'#saved'); await pg.waitForSelector('#savedGrid .sv-card[data-id="d2"]');
  await pg.tap('#selBtn'); for(const i of ['d1','d2','bd']) await pg.tap(`#savedGrid .sv-card[data-id="${i}"] .sv-open`);
  ok('the select bar says Move to',/Move to/.test(await pg.textContent('#selCol'))); await pg.tap('#selCol'); await pg.waitForSelector('#mvSeries'); await pg.tap('#mvSeries [data-v="s2"]');
  await until(pg,()=>{ const d=JSON.parse(localStorage.getItem('fakecloud')).designs; return ['d1','d2','bd'].every(i=>d[i].series_id==='s2'); }); let db=await fdb(pg);
  ok('three designs (a board too) join the series at once, folders kept',['d1','d2','bd'].every(i=>db.designs[i].series_id==='s2'&&db.designs[i].cols.join()==='Posts'));
  await pg.getByRole('button',{name:'Undo'}).tap(); await until(pg,()=>JSON.parse(localStorage.getItem('fakecloud')).designs.d1.series_id==='s1'); await until(pg,()=>!JSON.parse(localStorage.getItem('fakecloud')).designs.bd.series_id); db=await fdb(pg);
  ok('Undo puts each back where it was',db.designs.d1.series_id==='s1'&&!db.designs.d2.series_id&&!db.designs.bd.series_id&&db.designs.d1.tags.join()==='summer',[db.designs.d1,db.designs.d2.series_id]);
  await hub(pg,'#templates'); await pg.locator('#templatesView button',{hasText:/^Posts/}).first().tap(); await pg.waitForSelector('.tp-more'); await pg.locator('.tp-more').first().tap(); ok('a team template card has the same menu',await until(pg,()=>!!document.querySelector('[data-act="move"]'))); await ctx.close(); }

/* ---------- 5. Series page ---------- */
{ const {ctx,pg}=await ctxOf(); await hub(pg,'#series'); await until(pg,()=>/template/.test(document.querySelector('#seriesView .ser-list')?.textContent||''));
  ok('a series with only kit templates is not shown as empty',/Got Talent\s*\d+ templates/.test((await txt(pg,'.ser-card')).join(' | ')),await txt(pg,'.ser-card'));
  await pg.tap('[data-ser-open="s2"]'); await pg.waitForSelector('[data-ser-adddsg]'); ok('its page shows the brand kit’s templates',await pg.locator('[data-ser-kt]').count()>=1);
  await pg.tap('[data-ser-adddsg]'); await pg.waitForSelector('.ser-pick [data-d="bd"]'); await pg.tap('.ser-pick [data-d="bd"]'); await pg.tap('.ser-pick [data-d="d2"]'); await pg.tap('[data-go]');
  ok('Add designs: two picked, both in History',await until(pg,()=>document.querySelectorAll('#serSecs [data-ser-ep]').length===2)); 
  await pg.tap('[data-ser-more="bd"]'); await pg.tap('[data-act="move"]'); await pg.tap('#mvSeries [data-v=""]'); ok('⋯ on an episode → Move to → None takes it out, and the page follows',await until(pg,()=>document.querySelectorAll('#serSecs [data-ser-ep]').length===1));
  if(process.env.SHOT) await pg.screenshot({path:process.env.SHOT+'/ser.png',fullPage:true});
  await Promise.all([pg.waitForURL(/tpl=.*series=s2/),pg.locator('[data-ser-kt]').first().tap()]); ok('a kit template opens as an episode of the series',true); await ctx.close(); }

/* ---------- 6. Series on save: a tool page ---------- */
{ const {ctx,pg}=await ctxOf(); await pg.goto(BASE+'tools/offer.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug); await pg.tap('#barSave'); await pg.waitForSelector('#sh-save.open');
  await pg.evaluate(()=>{ const s=document.querySelector('#saveWhere [data-where="team"]'); if(s) s.click(); }); await pg.waitForSelector('#teamPlace [data-seropen]'); await pg.tap('#teamPlace [data-seropen]'); await pg.tap('#teamPlace [data-ser="s1"]'); await pg.fill('#teamName','With series'); await pg.tap('#teamOnly');
  ok('a tool page saves the picked series',await until(pg,()=>Object.values(JSON.parse(localStorage.getItem('fakecloud')).designs).some(d=>d.name==='With series'&&d.series_id==='s1'))); await ctx.close(); }

{ const {ctx,pg}=await ctxOf({dark:true}); await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0); await pg.tap('#crBar [data-cr="save"]'); await pg.tap('#crWhere [data-where="team"]');
  await pg.tap('dialog[open] [data-seropen], .sheet.open [data-seropen], [data-seropen]:visible'); await pg.tap('[data-ser="s2"]:visible'); await pg.fill('#crTName','Create in series'); await pg.tap('#crTeamOnly');
  ok('Create saves the picked series',await pg.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('fakecloud')).designs).some(d=>d.name==='Create in series'&&d.series_id==='s2'),null,{timeout:30000}).then(()=>true,()=>false)); await ctx.close(); }

ok('no page errors',!errs.length,errs); console.log(`${n-fails}/${n} passed`); await b.close(); process.exit(fails?1:0);
