/* bsr-tpl (3.55.0): Templates = Saved's folders + tags, one Recent row, a #tplSeries slot, straight into the editor.
   1. Chips are All + the brand's folders that hold templates (Stories, Posts, Restock, Occasions…), no duplicates, no pack/Highlights chips.
   2. A tag row under them: packs, Highlights, Reels, team template tags; a pack out of season (National Day in December) and ended
      months sit under Past. Tapping a tag filters; tap again clears; Back returns to All.
   3. Recent: hidden when empty; after opening templates it shows them, the most used first; favourites are in it too.
   4. #tplSeries is an empty slot under Recent, hidden while a folder or tag is chosen.
   5. A card tap goes straight to the editor (no sheet in between). Team templates sit in their folder with their tags.
   6. Create's picker: the same folder chips; a folder narrows the list; Recent uses the same order.
   Phone 390x844 touch, light + dark; 1280 once. Run: BASE=http://127.0.0.1:8080/ node tests/bsr-tpl.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let fails=0; const errs=[];
const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,400):'')); };
const blk=async(n,f)=>{ try{ await f(); }catch(e){ ok(n+' (block aborted)',false,String(e.message).split('\n')[0]); } };
const b=await chromium.launch();
function teamDb(){ const db={designs:{},files:{},cols:{}}, now=Date.now();
  [['tmA','Quiz night','create',['Quiz','November 2026'],'Games'],['tmB','Weekend post','create',['Omani cat'],'Posts']].forEach(([id,name,tool,tags,col],i)=>{
    db.designs[id]={id,brand:'1stchoice',tool,name,kind:'template',tags,format:'story',recipe:{doc:{nodes:[]},photoPaths:[]},thumb_path:null,cols:[col],updated_at:new Date(now-i*3600e3).toISOString()}; });
  db.cols={Games:{id:'Games',name:'Games',brand:'1stchoice'},Posts:{id:'Posts',name:'Posts',brand:'1stchoice'}};
  return db; }
async function mk(tag,{scheme='light',vp={width:390,height:844},team=false,seed={}}={}){
  const phone=vp.width<500;
  const ctx=await b.newContext({viewport:vp,isMobile:phone,hasTouch:phone,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort());
  if(team) await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(s=>{ try{ localStorage.setItem('studio:welcome','1'); if(!sessionStorage.__seeded){ sessionStorage.__seeded='1'; if(s.db) localStorage.setItem('fakecloud',s.db); for(const k in s.ls) localStorage.setItem(k,JSON.stringify(s.ls[k])); } }catch(_){} },{db:team?JSON.stringify(teamDb()):null,ls:seed});
  const pg=await ctx.newPage(); pg.setDefaultTimeout(8000); pg.on('pageerror',e=>errs.push(tag+' '+e.message)); return {ctx,pg,phone}; }
const tap=(m,sel)=>m.phone?m.pg.tap(sel):m.pg.click(sel);
const openTpl=async pg=>{ await pg.goto(BASE+'index.html?o='+Math.random()+'#templates'); await pg.waitForSelector('.tp-sec .tp-card',{timeout:15000}); await pg.waitForTimeout(600); };
const chips=pg=>pg.$$eval('.tp-chip',l=>l.map(x=>x.dataset.id));
const tags=pg=>pg.$$eval('.tp-tags .chip',l=>l.map(x=>x.dataset.t||(x.hasAttribute('data-past')?'Past':'')));

for(const [scheme,vp] of [['light',{width:390,height:844}],['dark',{width:390,height:844}],['light',{width:1280,height:800}]]){
  const T=scheme+' '+vp.width+': ';
  await blk(T+'page',async()=>{ const m=await mk(T,{scheme,vp}), {pg}=m; await openTpl(pg);
    const c=await chips(pg);
    ok(T+'chips are All + folders only',c[0]==='all'&&c.slice(1).every(x=>['Stories','Posts','Restock','Occasions','Collabs','Games'].includes(x))&&c.includes('Stories')&&c.includes('Posts'),c);
    ok(T+'no duplicate chips',new Set(c).size===c.length,c);
    const t=await tags(pg);
    ok(T+'tag row has packs and Highlights, Past at the end',t.includes('Highlights')&&t.includes('Got Talent')&&t[t.length-1]==='Past',t);
    ok(T+'tag chips are >= 44px',await pg.$$eval('.tp-tags .chip',l=>l.every(x=>x.getBoundingClientRect().height>=44)));
    ok(T+'no Recent row before any use',!(await pg.$('.tp-recentbox .tp-sec')));
    ok(T+'#tplSeries slot is there and empty',await pg.$eval('#tplSeries',e=>e.children.length===0&&e.textContent===''));
    const occ=await pg.$$eval('.tp-sec[data-cat="Occasions"] .tp-card',l=>l.length);
    ok(T+'National Day templates sit in Occasions',occ>0,occ);
    /* Past opens the out-of-season pack's tag; tapping it filters */
    await tap(m,'.tp-tags [data-past]'); await pg.waitForTimeout(250);
    ok(T+'Past shows National Day',(await tags(pg)).includes('National Day'));
    await tap(m,'.tp-tags [data-t="National Day"]'); await pg.waitForTimeout(500);
    const st=await pg.evaluate(()=>({pressed:(document.querySelector('.tp-tags [aria-pressed="true"]')||{}).dataset?.t,n:document.querySelectorAll('.tp-body .tp-card').length,secs:document.querySelectorAll('.tp-body .tp-sec').length,filtered:document.querySelector('.tp').hasAttribute('data-filtered'),series:getComputedStyle(document.getElementById('tplSeries')).display}));
    ok(T+'tag filters to a flat grid of its templates',st.pressed==='National Day'&&st.n===29&&st.secs===0&&st.filtered,st);
    ok(T+'series slot hidden while filtered',st.series==='none',st.series);
    await pg.goBack(); await pg.waitForTimeout(600);
    ok(T+'Back returns to All, still on Templates',await pg.evaluate(()=>location.hash==='#templates'&&!document.querySelector('.tp').hasAttribute('data-filtered')&&document.querySelectorAll('.tp-sec').length>2));
    /* a folder chip */
    await tap(m,'.tp-chip[data-id="Restock"]'); await pg.waitForTimeout(500);
    const rs=await pg.evaluate(()=>({n:document.querySelectorAll('.tp-body .tp-card').length,chip:+(document.querySelector('.tp-chip[data-id="Restock"] .tp-cn')||{}).textContent,tool:[...document.querySelectorAll('.tp-body .tp-card')].filter(a=>/restock\.html/.test(a.getAttribute('href'))).length}));
    ok(T+'Restock folder shows its templates (the Restock tool\'s and the kit\'s restock ones)',rs.n===rs.chip&&rs.tool>=1&&rs.n>rs.tool-1,rs);
    if(scheme==='light'&&vp.width<500){
      /* straight into the editor: a card is a plain link to the tool, no sheet in between */
      await tap(m,'.tp-chip[data-id="all"]'); await pg.waitForTimeout(400);
      const href=await pg.$eval('.tp-sec[data-cat="Stories"] .tp-card',a=>a.getAttribute('href'));
      await tap(m,'.tp-sec[data-cat="Stories"] .tp-card'); await pg.waitForURL(u=>!/index\.html/.test(u),{timeout:10000}); await pg.waitForTimeout(300);
      ok('tap opens the editor directly ('+href+')',pg.url().includes(href.replace(/^\.\.?\//,'').split('?')[0])&&!(await pg.$('dialog[open]')));
      await pg.goBack(); await pg.waitForSelector('.tp-sec .tp-card',{timeout:15000}); await pg.waitForTimeout(600);
      ok('back from the editor: Recent row shows it',await pg.$$eval('.tp-recentbox .tp-card',l=>l.length)===1);
      /* most used first: use another template twice */
      const ids=await pg.evaluate(()=>{ const F=Studio.folders; F.tplUse('p:restock-1x1','1stchoice'); return F.tplRecent(10,'1stchoice'); });
      await pg.evaluate(()=>{ Studio.folders.tplUse('t:nd-greeting','1stchoice'); Studio.folders.tplUse('t:nd-greeting','1stchoice'); });
      ok('most used first',(await pg.evaluate(()=>Studio.folders.tplRecent(10,'1stchoice')))[0]==='t:nd-greeting',ids);
    }
    await m.ctx.close(); });
}

await blk('favourite in Recent',async()=>{ const m=await mk('fav',{seed:{'studio:tplFav:1stchoice':['t:nd-greeting']}}), {pg}=m; await openTpl(pg);
  ok('a favourite alone fills the Recent row',await pg.$$eval('.tp-recentbox .tp-card',l=>l.length)===1);
  await m.ctx.close(); });

await blk('team templates',async()=>{ const m=await mk('team',{team:true}), {pg}=m; await openTpl(pg); await pg.waitForFunction(()=>document.querySelectorAll('.tp-card[href*="design="]').length>=2,null,{timeout:15000}).catch(()=>{});
  const c=await chips(pg);
  ok('team template in Games makes the Games chip',c.includes('Games'),c);
  const t=await tags(pg);
  ok('team tags in the row (Quiz, Omani cat), ended month under Past',t.includes('Quiz')&&t.includes('Omani cat')&&!t.includes('November 2026')&&t.includes('Past'),t);
  await tap(m,'.tp-chip[data-id="Games"]'); await pg.waitForTimeout(500);
  ok('Games folder holds the quiz template',await pg.$$eval('.tp-body .tp-card',l=>l.length===1&&/tmA/.test(l[0].getAttribute('href'))));
  await m.ctx.close(); });

await blk('Create picker',async()=>{ const m=await mk('create',{seed:{'studio:tplUses:1stchoice':{'t:nd-greeting':3},'studio:tplRecent:1stchoice':['t:nd-greeting']}}), {pg}=m;
  await pg.goto(BASE+'tools/create.html'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:20000}); await pg.waitForTimeout(600);
  if(!await pg.$('#crFolds')) await pg.evaluate(()=>CRUI.openTemplates()); await pg.waitForSelector('#crFolds',{timeout:8000});
  const f=await pg.$$eval('#crFolds .chip',l=>l.map(x=>x.dataset.fold));
  ok('Create: All + folders',f[0]===''&&f.includes('Stories')&&f.includes('Occasions'),f);
  ok('Create: Recent row uses the shared list',await pg.$$eval('#crRecent .cr-rec',l=>l.length>=1&&l[0].dataset.rtpl==='nd-greeting'));
  await m.pg.tap('#crFolds [data-fold="Occasions"]'); await pg.waitForTimeout(300);
  const n=await pg.$$eval('.cr-tw',l=>l.filter(x=>!x.hidden).map(x=>x.querySelector('[data-tpl]')?.dataset.tpl).filter(Boolean));
  ok('Create: a folder narrows the list',n.length===29&&n.every(id=>/^(nd-|lr-)/.test(id)),n.slice(0,5));
  ok('Create: Recent hidden while a folder is chosen',await pg.$eval('#crRecent',e=>e.hidden));
  await m.ctx.close(); });

ok('no page errors',!errs.length,errs);
await b.close();
console.log(fails?fails+' FAILED':'ALL PASS'); process.exit(fails?1:0);
