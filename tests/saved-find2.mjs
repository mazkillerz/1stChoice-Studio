/* 3.11.0 Saved search: more time words, and why a design matched.
   1. "last week" (7–13 days ago), "this month", "last month" and month names ("October", "oct") find designs by when they were last used;
      a design whose name has the word still matches by name.
   2. A design found by the words inside it shows those words under its name, the matched part marked; found by its name: no extra line.
   3. Arabic words inside a design are found and shown right to left.
   4. The empty note lists the new words. Light + dark at 390; no page errors.
   Run: node tests/saved-find2.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright'; import fs from 'fs'; import { seedDesigns, seedScript } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const now=new Date(), ago=d=>new Date(now.getTime()-d*864e5).toISOString();
const SEED=seedDesigns(), D=SEED.designs;
D.seed0.recipe.words='Cold all winter, in the shop now'; D.seed1.recipe.words='روّق مع علبتك'; D.seed2.recipe.words='Offer of the week, 20% off';
D.seed6.updated_at=ago(10);   // last week
D.seed7.updated_at=ago(Math.max(now.getDate()+3,35));   // last month or earlier: a month back from early this month
const lm=new Date(now.getFullYear(),now.getMonth()-1,15); D.seed5.updated_at=lm.toISOString(); D.seed5.name='Highlight covers';   // middle of last month
const MON=lm.toLocaleString('en',{month:'long'}).toLowerCase();
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:seedScript(SEED)}); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'#saved'); await pg.waitForSelector('#savedGrid .sv-card'); await pg.waitForTimeout(800);
  await pg.tap('#findBtn'); await pg.waitForSelector('#findIn');
  const find=async q=>{ await pg.fill('#findIn',q); await pg.waitForTimeout(350); return pg.$$eval('#savedGrid .sv-card',l=>l.map(c=>({id:c.dataset.id,hit:(c.querySelector('.sv-hit')||{}).textContent||'',mark:(c.querySelector('.sv-hit mark')||{}).textContent||'',dir:c.querySelector('.sv-hit')?getComputedStyle(c.querySelector('.sv-hit')).direction:''}))); };
  let r=await find('last week');
  ok(T+'"last week" finds the design used 10 days ago only',r.map(x=>x.id).join()==='seed6',r.map(x=>x.id));
  r=await find('last month');
  ok(T+'"last month" finds the one from the middle of last month',r.some(x=>x.id==='seed5')&&!r.some(x=>x.id==='seed0'),r.map(x=>x.id));
  r=await find(MON);
  ok(T+'the month\'s name ("'+MON+'") finds it',r.some(x=>x.id==='seed5')&&!r.some(x=>x.id==='seed0'),r.map(x=>x.id));
  r=await find(MON.slice(0,3));
  ok(T+'the short month name ("'+MON.slice(0,3)+'") too',r.some(x=>x.id==='seed5'),r.map(x=>x.id));
  r=await find('this month');
  ok(T+'"this month" finds this month\'s designs, not last month\'s',r.some(x=>x.id==='seed0')&&!r.some(x=>x.id==='seed5'),r.map(x=>x.id));
  r=await find('winter');
  ok(T+'found by the words inside: they show under the name, the match marked',r.length===1&&r[0].id==='seed0'&&/winter, in the shop/.test(r[0].hit)&&r[0].mark.toLowerCase()==='winter',r);
  r=await find('restock');
  ok(T+'found by name: no extra line',r.length>0&&r.every(x=>!x.hit),r);
  r=await find('روق');
  ok(T+'Arabic words inside are found and read right to left',r.length===1&&r[0].id==='seed1'&&r[0].mark==='روّق'&&r[0].dir==='rtl',r);
  r=await find('zzqq');
  ok(T+'the empty note lists the new time words',/a time such as last month/.test(await pg.textContent('#savedEmpty')));
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nsaved-find2: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
