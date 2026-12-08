/* 2.89.0 Goals: pace on this month's goal cards.
   1. This month, a goal not reached: "On track · N to go" when the posted count is at least goal × (today / days in the month)
      (rounded down), else "Behind · N to go in D days".
   2. A reached goal and a kind with no goal show no pace line; another month shows none.
   3. Light + dark at 390 (the pace colour is the theme's ok / danger colour); no page errors.
   Run: node tests/kpi-pace.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const pad=n=>(n<10?'0':'')+n, now=new Date(), CUR=now.getFullYear()+'-'+pad(now.getMonth()+1), day=now.getDate(), days=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(), dl=days-day+1;
const db={designs:{},files:{},cols:{},ideas:[],calendar:[]}; let n=0;
const add=(count,format)=>{ for(let i=0;i<count;i++) db.calendar.push({id:'k'+(n++),brand:'1stchoice',day:CUR+'-'+pad(1+i%Math.max(1,day)),at:null,status:'posted',format,title:'x',caption:'',hashtags:[],design_ids:[]}); };
add(29,'post'); add(2,'reel');   // posts 29 of 30, stories 0 of 10, reels 2 of 2 (reached), giveaways: no goal
db.kpi_months=[{id:'m1',brand:'1stchoice',month:CUR,targets:{post:30,story:10,reel:2,giveaway:0},engagement:{},note:''}];
const expect=(t,c)=>{ const want=Math.floor(t*day/days); return c>=want?`On track · ${t-c} to go`:`Behind · ${t-c} to go in ${dl} day${dl===1?'':'s'}`; };
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html#goals'); await pg.waitForSelector('[data-kp-card="post"]',{timeout:15000}); await pg.waitForTimeout(600);
  const pace=()=>pg.$$eval('[data-kp-card]',l=>Object.fromEntries(l.map(c=>{ const p=c.querySelector('.kp-pace'); return [c.dataset.kpCard,p?{t:p.textContent.replace(/\s+/g,' ').trim(),cls:p.className,col:getComputedStyle(p).color}:null]; })));
  const p=await pace();
  ok(T+'posts: pace line matches the days so far',p.post&&p.post.t===expect(30,29),{got:p.post,want:expect(30,29)});
  ok(T+'stories: pace line matches the days so far',p.story&&p.story.t===expect(10,0),{got:p.story,want:expect(10,0)});
  ok(T+'a reached goal and a kind with no goal: no pace line',p.reel===null&&p.giveaway===null,p);
  const colours=await pg.evaluate(()=>{ const s=getComputedStyle(document.documentElement); const probe=v=>{ const i=document.createElement('i'); i.style.color='var('+v+')'; document.body.appendChild(i); const c=getComputedStyle(i).color; i.remove(); return c; }; return {ok:probe('--ok'),bad:probe('--danger')}; });
  ok(T+'colour: on track uses the ok colour, behind the danger colour',[p.post,p.story].every(x=>x.col===(x.cls.includes(' on')?colours.ok:colours.bad)),{p,colours});
  await pg.tap('[data-kp-nav="-1"]'); await pg.waitForTimeout(500);
  ok(T+'another month: no pace lines',(await pg.$$('.kp-pace')).length===0);
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nkpi-pace: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
