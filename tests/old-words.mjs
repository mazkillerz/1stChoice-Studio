/* 2.53.0 Saved search finds designs saved before 2.16.0 by the words inside them.
   1. Two seeded designs have words in their recipe but no recipe.words (saved before 2.16.0): Saved's search finds them by a word
      inside (Arabic, with harakat), and the hub search too.
   2. The words are kept on the device (studio:words:<brand>, by updated_at): a second visit asks the cloud for none.
   3. Nothing is written back: the cloud rows still have no recipe.words. A design updated later is worked out again.
   4. Phone 390, no page errors.
   Run: node tests/old-words.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns, seedScript } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' '+JSON.stringify(i):'')); };
const b=await chromium.launch(); const errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const seed=seedDesigns(); const ids=Object.keys(seed.designs);
seed.designs[ids[0]].recipe={v:2,tool:seed.designs[ids[0]].tool,values:{head:{text:'رجع متوفر',on:true},sub:{text:'كلاسيك',on:true}},photoPaths:[]};
seed.designs[ids[1]].recipe={v:2,tool:seed.designs[ids[1]].tool,values:{head:{text:'يسرسح ثلج',on:true}},photoPaths:[]};
const n=ids.length, N0=seed.designs[ids[0]].name, N1=seed.designs[ids[1]].name;
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); if(localStorage.getItem('fakecloud-wordcalls')===null) localStorage.setItem('fakecloud-wordcalls','0'); }catch(e){} });
await ctx.addInitScript({content:seedScript(seed)});
const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e)));
const openSaved=async()=>{ await pg.goto(BASE+'index.html?o='+Math.random()+'#saved'); await pg.waitForFunction(n=>document.querySelectorAll('#savedGrid .sv-card').length===n,n,{timeout:10000}); await pg.waitForTimeout(900); };
const q=async v=>{ await pg.fill('#findIn',v); await pg.waitForTimeout(400); return pg.$$eval('#savedGrid .sv-card .sv-txt b',l=>l.map(x=>x.textContent)); };
await openSaved();
await pg.waitForFunction(()=>!!localStorage.getItem('studio:words:1stchoice'),null,{timeout:6000}).catch(()=>{});
await pg.tap('#findBtn'); await pg.waitForTimeout(300);
ok('a word inside an old design finds it',(await q('متوفر')).join('|')===N0,await q('متوفر'));
ok('with harakat too',(await q('مُتَوَفِّر')).join('|')===N0);
ok('another old design by its own words',(await q('ثلج')).join('|')===N1,await q('ثلج'));
ok('a word in neither hides both',(await q('خذلك')).length===0);
const cache=await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:words:1stchoice')||'{}'));
ok('the words are kept on the device by updated_at',cache[ids[0]]&&/رجع متوفر/.test(cache[ids[0]].w)&&cache[ids[0]].u===seed.designs[ids[0]].updated_at,cache[ids[0]]);
ok('nothing is written back to the cloud',await pg.evaluate(a=>{ const d=JSON.parse(localStorage.getItem('fakecloud')).designs; return a.every(id=>!d[id].recipe.words); },[ids[0],ids[1]]));
const calls1=+await pg.evaluate(()=>localStorage.getItem('fakecloud-wordcalls'));
ok('the first visit asked the cloud (in batches of 20)',calls1>=1&&calls1<=Math.ceil(n/20),calls1);
await openSaved();
const calls2=+await pg.evaluate(()=>localStorage.getItem('fakecloud-wordcalls'));
ok('a second visit asks for none',calls2===calls1,{calls1,calls2});
await pg.tap('#findBtn'); await pg.waitForTimeout(300);
ok('and still finds them from the kept words',(await q('متوفر')).join('|')===N0);
/* hub search */
await pg.goto(BASE+'index.html?o=hub'); await pg.waitForTimeout(1500);
const hs=await pg.evaluate(async()=>{ const i=document.getElementById('q')||document.querySelector('#search input,input[type=search]'); if(!i) return 'no input'; i.focus(); i.value='ثلج'; i.dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,700)); return document.body.innerText; });
ok('the hub search finds it by a word inside',hs.includes(N1),hs.slice(0,200));
/* an updated design is worked out again */
await pg.evaluate(id=>{ const db=JSON.parse(localStorage.getItem('fakecloud')); db.designs[id].updated_at=new Date().toISOString(); db.designs[id].recipe.values.head.text='ما يتفوت'; localStorage.setItem('fakecloud',JSON.stringify(db)); },ids[1]);
await openSaved(); await pg.waitForTimeout(600);
await pg.tap('#findBtn'); await pg.waitForTimeout(300);
ok('a design updated since is worked out again',(await q('يتفوت')).join('|')===N1&&(await q('ثلج')).length===0,await q('يتفوت'));
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
