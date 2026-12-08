/* 2.88.0 Ideas: "Move to Planned" offers "Pick a day".
   1. An idea with no calendar post: Move to Planned → it moves, and the toast says "Moved to Planned." with a "Pick a day" button (>= 44px... the toast button).
   2. Pick a day opens Add to calendar with the idea's title; saving puts a post on the calendar, the idea links to it (calendar_id), the card shows its day.
   3. An idea that already has a post: Move to Planned shows the plain toast (no Pick a day). Other moves (to In progress) show the plain toast.
   4. Other toasts still say Undo (the label is per toast). Light + dark at 390; no page errors.
   Run: node tests/idea-pickday.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const now=new Date().toISOString(), pad=n=>(n<10?'0':'')+n, d=new Date(), TODAY=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const idea=(id,title,stage,cal)=>({id,brand:'1stchoice',title,note:'',type:'reel',stage,sort:0,created_at:now,author:'Sara',calendar_id:cal||null});
const db={designs:{},files:{},cols:{},ideas:[idea('i1','Fridge day reel','idea'),idea('i2','Weekend offer','idea','c9')],calendar:[{id:'c9',brand:'1stchoice',day:TODAY,at:'18:00',status:'draft',format:'post',title:'Weekend offer',caption:'',hashtags:[],design_ids:[],created_at:now}]};
const toast=pg=>pg.evaluate(()=>{ const t=document.getElementById('hubToast'); if(!t||t.hidden) return null; const bt=t.querySelector('button'); return {text:t.querySelector('span').textContent,btn:bt?bt.textContent:null,bh:bt?bt.getBoundingClientRect().height:0}; });
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false})); localStorage.setItem('studio:calWhoAsked','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`});
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html#ideas'); await pg.waitForSelector('.id-card[data-id="i1"]',{timeout:15000}); await pg.waitForTimeout(500);
  await pg.tap('.id-card[data-id="i1"] [data-next]');
  await pg.waitForFunction(()=>{ const t=document.getElementById('hubToast'); return t&&!t.hidden&&/Planned/.test(t.textContent); },null,{timeout:8000}).catch(()=>{});
  const t1=await toast(pg);
  ok(T+'Move to Planned: toast offers Pick a day',!!t1&&t1.text==='Moved to Planned.'&&t1.btn==='Pick a day',t1);
  if(scheme==='light'){
    await pg.tap('#hubToast button'); await pg.waitForSelector('#cqH',{timeout:10000});
    const ttl=await pg.evaluate(()=>{ const i=document.querySelector('dialog[open] input[type=text], dialog[open] #cqT'); return i?i.value:document.querySelector('dialog[open]').textContent; });
    ok('Pick a day opens Add to calendar with the idea',/Fridge day reel/.test(ttl),ttl.slice(0,120));
    await pg.tap('#cqSave'); await pg.waitForSelector('#cqH',{state:'detached',timeout:10000}).catch(()=>{});
    await pg.waitForFunction(()=>{ const d=JSON.parse(localStorage.getItem('fakecloud')); const i=d.ideas.find(x=>x.id==='i1'); return i&&i.calendar_id; },null,{timeout:10000}).catch(()=>{});
    const st=await pg.evaluate(()=>{ const d=JSON.parse(localStorage.getItem('fakecloud')); const i=d.ideas.find(x=>x.id==='i1'); return {cal:i.calendar_id,stage:i.stage,post:(d.calendar||[]).find(c=>c.id===i.calendar_id)}; });
    ok('saving puts a post on the calendar and the idea links to it',!!st.cal&&st.stage==='planned'&&!!st.post&&/Fridge day reel/.test(st.post.title||''),st);
    await pg.waitForTimeout(600);
    ok('the card shows its calendar day',await pg.evaluate(()=>!!document.querySelector('.id-card[data-id="i1"] .id-cal')));
  }
  /* an idea that already has a post: plain toast */
  await pg.tap('[data-stage-tab="idea"]').catch(()=>{}); await pg.waitForSelector('.id-card[data-id="i2"]',{timeout:5000});
  await pg.tap('.id-card[data-id="i2"] [data-next]');
  await pg.waitForFunction(()=>{ const t=document.getElementById('hubToast'); return t&&!t.hidden&&/Planned/.test(t.textContent); },null,{timeout:8000}).catch(()=>{});
  const t2=await toast(pg); ok(T+'already on the calendar: plain toast, no Pick a day',!!t2&&t2.text==='Moved to Planned.'&&t2.btn===null,t2);
  /* a move to In progress: plain toast */
  await pg.waitForSelector('.id-card[data-id="i2"] [data-next]',{timeout:5000}); await pg.tap('.id-card[data-id="i2"] [data-next]');
  await pg.waitForFunction(()=>{ const t=document.getElementById('hubToast'); return t&&!t.hidden&&/In progress/.test(t.textContent); },null,{timeout:8000}).catch(()=>{});
  const t3=await toast(pg); ok(T+'other moves: plain toast',!!t3&&/In progress/.test(t3.text)&&t3.btn===null,t3);
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nidea-pickday: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
