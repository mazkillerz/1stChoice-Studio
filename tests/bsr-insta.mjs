/* Big System Round Part 3 (3.52.0): Goals with real Instagram numbers (assets/instagram.js + kpis.js). fakecloud stands in for Supabase
   and the instagram-sync edge function.
   1 not connected, a team member: manual Goals exactly as before (calendar counts, no Instagram card)
   2 not connected, the owner: one "Connect Instagram" card; sheet (token box dir=auto), empty / bad token / good token states
   3 function not there yet (before the Meta setup): owner's Connect says plainly it is not switched on; Goals still works
   4 connected (seeded): counts from Instagram, targets vs actual, ▲/▼ vs last month, 6-month trend in each number, "From Instagram · updated 3 h ago",
     Comments from the media sums, a hand-typed number still says "Entered by hand", Sync now
   5 connection ending soon: owner sees the warning + Connect again; a team member does not
   6 light + dark at 390 and 1280: no sideways scroll, buttons >= 44px, no page errors
   Run: node tests/bsr-insta.mjs (server on :8080 or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const pad=n=>(n<10?'0':'')+n, now=new Date();
const mk=(y,m)=>{ const d=new Date(y,m,1); return d.getFullYear()+'-'+pad(d.getMonth()+1); };
const CUR=mk(now.getFullYear(),now.getMonth()), PRV=mk(now.getFullYear(),now.getMonth()-1), P2=mk(now.getFullYear(),now.getMonth()-2);
const iso=(m,d,h=12)=>new Date(+m.slice(0,4),+m.slice(5,7)-1,d,h).toISOString();
const ago=h=>new Date(Date.now()-h*3600e3).toISOString();

function baseDb(){
  const db=seedDesigns(); db.calendar=[]; let n=0;
  const add=(m,count,format)=>{ for(let i=0;i<count;i++) db.calendar.push({id:'k'+(n++),brand:'1stchoice',day:m+'-'+pad(1+i%27),at:null,status:'posted',format,title:'x',caption:'',hashtags:[],design_ids:[]}); };
  add(CUR,12,'post'); add(CUR,4,'story'); add(CUR,1,'reel'); add(PRV,9,'post'); add(P2,6,'post');
  db.ideas=[];
  db.kpi_months=[{id:'m1',brand:'1stchoice',month:CUR,targets:{post:15,story:10,reel:4,giveaway:0},engagement:{},note:''},
    {id:'m0',brand:'1stchoice',month:PRV,targets:{post:12,story:8,reel:2},engagement:{reach:{v:10000,src:'manual',at:ago(900)},followers:{v:2000,src:'manual',at:ago(900)}},note:''}];
  return db;
}
function connectedDb(days){
  const db=baseDb(); const m=[]; let n=0;
  const add=(mo,kind,count,o)=>{ for(let i=0;i<count;i++) m.push({id:'ig'+(n++),brand:'1stchoice',kind,posted_at:iso(mo,1+i),reach:500,likes:o.likes??null,comments:o.comments??null,saves:o.saves??null,shares:1,fetched_at:ago(3)}); };
  add(CUR,'post',5,{likes:40,comments:3,saves:6}); add(CUR,'carousel',1,{likes:60,comments:2,saves:10}); add(CUR,'story',7,{}); add(CUR,'reel',2,{likes:100,comments:5,saves:20});
  add(PRV,'post',8,{likes:30,comments:2,saves:5}); add(PRV,'story',9,{}); add(PRV,'reel',1,{likes:80,comments:4,saves:9});
  db.ig_media=m;
  db.ig_daily=[{brand:'1stchoice',day:PRV+'-28',followers:2000},{brand:'1stchoice',day:CUR+'-01',followers:2050},{brand:'1stchoice',day:CUR+'-'+pad(now.getDate()),followers:2150}];
  db.ig_account=[{brand:'1stchoice',ig_user_id:'1784',page_id:'1001',username:'brandaccount',connected_at:ago(300),last_sync_at:ago(3),last_full_sync_at:ago(3),last_error:null,token_days:days??52}];
  /* the function wrote this month's reach + likes; a hand-typed saves number since then wins */
  db.kpi_months[0].engagement={reach:{v:12500,src:'instagram',at:ago(3)},likes:{v:500,src:'instagram',at:ago(3)},saves:{v:77,src:'manual',at:ago(1)}};
  db.kpi_months[1].engagement={reach:{v:10000,src:'instagram',at:ago(400)},likes:{v:400,src:'instagram',at:ago(400)},saves:{v:60,src:'instagram',at:ago(400)}};
  return db;
}
const init=(db,owner,extra)=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:${!!owner}}));
  localStorage.setItem('studio:flag:plan','1'); ${extra||''}
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const b=await chromium.launch(), errs=[];
const PH={viewport:{width:390,height:844},isMobile:true,hasTouch:true}, DT={viewport:{width:1280,height:800}};
async function open(opts,db,owner,extra){
  const ctx=await b.newContext({serviceWorkers:'block',...opts});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init(db,owner,extra)}); const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto(BASE+'index.html#goals'); await pg.waitForSelector('#goalsView .kp-card',{timeout:10000}); await pg.waitForTimeout(700);
  return {ctx,pg};
}
const txt=(pg,s)=>pg.$eval(s,e=>e.innerText.replace(/\s+/g,' ').trim()).catch(()=>'');
const tap=(pg,s)=>pg.tap(s);
const layout=async(pg,T)=>{
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  const tiny=await pg.$$eval('#goalsView button',e=>e.filter(x=>x.offsetHeight&&x.offsetHeight<44).map(x=>x.className||x.textContent));
  ok(T+'no button under 44px',tiny.length===0,tiny); };

/* 1 not connected, a team member */
{ const {ctx,pg}=await open(PH,baseDb(),false);
  ok('1 member, not connected: Posts 12 of 15 from the calendar',/Posts\s*12 of 15/.test(await txt(pg,'.kp-card[data-kp-card="post"]')));
  ok('1 member, not connected: no Instagram card or line',!(await pg.$('.kp-ig')));
  ok('1 member: Add numbers as before',/Add numbers/.test(await txt(pg,'#kpEH')+await txt(pg,'[data-kp-nums]')));
  await ctx.close(); }

/* 2 the owner connects */
{ const {ctx,pg}=await open(PH,baseDb(),true);
  const card=await txt(pg,'.kp-ig');
  ok('2 owner: one Connect Instagram card in Your numbers',/Get these from Instagram/.test(card)&&(await pg.$$('.kp-ig')).length===1&&!!(await pg.$('#kpEH ~ .kp-ig, .kp-sec .kp-ig')),card);
  await tap(pg,'[data-kp-igconnect]'); await pg.waitForSelector('#kpTok');
  ok('2 sheet: token box takes any script (dir=auto), no autocorrect',await pg.$eval('#kpTok',e=>e.dir==='auto'&&e.getAttribute('spellcheck')==='false'));
  const small=await pg.$$eval('.kp-dlg button, .kp-dlg textarea',e=>e.filter(x=>x.offsetHeight&&x.offsetHeight<44).map(x=>x.className||x.id));
  ok('2 sheet: controls >= 44px',small.length===0,small);
  await tap(pg,'#kpSave'); await pg.waitForTimeout(150);
  ok('2 empty: asks for the token',/Paste the token first/.test(await txt(pg,'#kpSt')));
  await pg.fill('#kpTok','badtoken-xxxxxxxxxxxxxxxxxxxxxxxx'); await tap(pg,'#kpSave');
  await pg.waitForFunction(()=>/did not work/.test(document.getElementById('kpSt').textContent),null,{timeout:5000}).catch(()=>{});
  ok('2 bad token: plain message, button back',/did not work/.test(await txt(pg,'#kpSt'))&&await pg.$eval('#kpSave',e=>!e.disabled&&e.textContent==='Connect'),await txt(pg,'#kpSt'));
  await pg.fill('#kpTok','EAAGoodTokenGoodTokenGoodToken123456'); await tap(pg,'#kpSave');
  await pg.waitForFunction(()=>!document.querySelector('.kp-dlg[open]'),null,{timeout:6000}).catch(()=>{});
  await pg.waitForSelector('.kp-ig.on',{timeout:6000}).catch(()=>{});
  ok('2 good token: sheet closes, "From Instagram" line, no Connect card',/From Instagram/.test(await txt(pg,'.kp-ig.on'))&&!(await pg.$('[data-kp-igconnect]')),await txt(pg,'.kp-ig'));
  ok('2 the token is not kept on the phone',await pg.evaluate(()=>!Object.keys(localStorage).some(k=>/EAAGoodToken/.test(localStorage.getItem(k)||''))));
  await ctx.close(); }

/* 3 function not there yet */
{ const {ctx,pg}=await open(PH,baseDb(),true,"localStorage.setItem('fakecloud-noig','1');");
  ok('3 no function: Goals works from the calendar',/12 of 15/.test(await txt(pg,'.kp-card[data-kp-card="post"]')));
  await tap(pg,'[data-kp-igconnect]'); await pg.waitForSelector('#kpTok'); await pg.fill('#kpTok','EAAGoodTokenGoodTokenGoodToken123456'); await tap(pg,'#kpSave');
  await pg.waitForFunction(()=>/not switched on/.test(document.getElementById('kpSt').textContent),null,{timeout:5000}).catch(()=>{});
  ok('3 no function: Connect says plainly it is not switched on yet',/not switched on in Studio yet/.test(await txt(pg,'#kpSt')),await txt(pg,'#kpSt'));
  await ctx.close(); }

/* 4 connected */
async function connected(opts,T,dark,owner){
  const {ctx,pg}=await open({...opts,colorScheme:dark?'dark':'light'},connectedDb(),owner);
  await pg.waitForSelector('.kp-ig.on',{timeout:6000}).catch(()=>{});
  const line=await txt(pg,'.kp-ig.on');
  ok(T+'"From Instagram · updated 3 h ago" line at the top',/From Instagram · updated 3 h ago/.test(line)&&/Sync now/.test(line),line);
  const c=await pg.$$eval('.kp-card',e=>e.map(x=>x.innerText.replace(/\s+/g,' ').trim()));
  ok(T+'targets vs actual from Instagram: Posts 6 of 15 (+carousel), Stories 7 of 10, Reels 2 of 4',/Posts\s*6 of 15/.test(c[0])&&/Stories\s*7 of 10/.test(c[1])&&/Reels\s*2 of 4/.test(c[2]),c);
  ok(T+'month vs month on cards: Posts −2, Stories −2, Reels +1',/−2 vs/.test(c[0])&&/−2 vs/.test(c[1])&&/\+1 vs/.test(c[2]),c);
  const eg=await pg.$$eval('.kp-eng',x=>x.map(y=>y.innerText.replace(/\s+/g,' ').trim()));
  const by=k=>eg.find(x=>x.startsWith(k))||'';
  ok(T+'Reach 12,500 ▲ +25% vs last month',/12,500/.test(by('Reach'))&&/▲ \+25%/.test(by('Reach')),by('Reach'));
  ok(T+'Likes 500 ▲ +25%',/500/.test(by('Likes'))&&/▲ \+25%/.test(by('Likes')),by('Likes'));
  ok(T+'hand-typed Saves 77 says "Entered by hand", ▲ vs 60',/77/.test(by('Saves'))&&/Entered by hand/.test(by('Saves'))&&/▲/.test(by('Saves')),by('Saves'));
  ok(T+'Comments from the media: 27 (this month) ▲ +35% vs 20',/^Comments 27 ▲ \+35%/.test(by('Comments')),by('Comments'));
  ok(T+'Followers 2,150 (last day of the month) ▲ +7.5%',/2,150/.test(by('Followers'))&&/\+7\.5%/.test(by('Followers')),by('Followers'));
  ok(T+'Instagram numbers do not repeat "From Instagram" on every tile',!/From Instagram/.test(by('Reach')));
  const sp=await pg.$$eval('.kp-spark',e=>e.map(x=>x.getAttribute('aria-label')));
  ok(T+'tiny 6-month trend in the numbers that have 2+ months, labelled',sp.length>=4&&sp.every(l=>/last 6 months/.test(l))&&(await pg.$$eval('.kp-eng[data-kp-eng="reach"] .kp-spark rect',e=>e.length))===6,sp);
  const p2=new Date(+P2.slice(0,4),+P2.slice(5,7)-1,1).toLocaleDateString('en',{month:'short'}), ch=await pg.$eval('.kp-chart',e=>e.getAttribute('aria-label')).catch(()=>'');
  ok(T+'older months keep calendar counts (6 posts two months ago in the chart)',ch.includes(p2+' 6'),ch);
  await layout(pg,T);
  if(!dark&&opts===PH){
    await pg.evaluate(()=>localStorage.setItem('fakecloud-igcalls',''));
    await tap(pg,'[data-kp-igsync]'); await pg.waitForTimeout(500);
    ok(T+'Sync now calls the function and says it is done',/sync/.test(await pg.evaluate(()=>localStorage.getItem('fakecloud-igcalls')))&&/Instagram numbers updated/.test(await pg.evaluate(()=>document.body.innerText)));
    await pg.evaluate(()=>localStorage.setItem('fakecloud-igsyncfail','1')); await tap(pg,'[data-kp-igsync]'); await pg.waitForTimeout(500);
    ok(T+'Sync failure: plain words, no raw error',/Instagram is busy right now/.test(await pg.evaluate(()=>document.body.innerText)));
    await pg.tap('[data-kp-nums]'); await pg.waitForSelector('#kpN-reach');
    ok(T+'numbers sheet explains Instagram fills them in',/Instagram fills these in by itself/.test(await txt(pg,'.kp-dlg .kp-hint'))&&!!(await pg.$('#kpN-comments')));
    await pg.tap('[data-kp-x]'); await pg.waitForTimeout(200);
  }
  await pg.evaluate(()=>window.scrollTo(0,0)); await pg.waitForTimeout(600);
  fs.mkdirSync(new URL('../studio-notes/pending/shots/',import.meta.url),{recursive:true});
  await pg.screenshot({path:new URL('../studio-notes/pending/shots/bsr-insta-'+(opts===PH?'phone':'desktop')+'-'+(dark?'dark':'light')+'.png',import.meta.url).pathname,fullPage:true});
  await ctx.close();
}
await connected(PH,'4 light phone: ',false,true); await connected(PH,'4 dark phone: ',true,false);
await connected(DT,'4 light desktop: ',false,false); await connected(DT,'4 dark desktop: ',true,true);

/* 5 connection ending soon */
{ const {ctx,pg}=await open(PH,connectedDb(5),true); await pg.waitForSelector('.kp-ig.on',{timeout:6000}).catch(()=>{});
  ok('5 owner: "ends in 5 days" + Connect again',/ends in 5 days/.test(await txt(pg,'.kp-ig.on'))&&!!(await pg.$('.kp-ig.on [data-kp-igconnect]')),await txt(pg,'.kp-ig.on')); await ctx.close(); }
{ const {ctx,pg}=await open(PH,connectedDb(5),false); await pg.waitForSelector('.kp-ig.on',{timeout:6000}).catch(()=>{});
  ok('5 member: no warning, just Sync now',!/ends in/.test(await txt(pg,'.kp-ig.on'))&&!!(await pg.$('[data-kp-igsync]'))); await ctx.close(); }

ok('6 no page errors',errs.length===0,errs.slice(0,3)); await b.close();
console.log(res.join('\n')); const f=res.filter(x=>x.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); process.exit(f?1:0);
