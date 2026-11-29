/* 2.48.0 A draft keeps the idea it was made for.
   1. Restock opened with ?idea=s1, edited: the draft record carries idea:'s1'.
   2. A new tab (sessionStorage empty) on Home: Continue editing says For “Story idea” · … (title from the Ideas cache).
   3. Opening the draft from there puts the idea back for that tab; a team save links the design and moves the idea to In progress.
   4. A draft with no idea shows no "For" line; a fresh visit without ?idea still has nothing pending.
   5. Create opened with ?idea=c1 keeps it in its draft too; opening the draft in a new tab puts it back.
   6. Dark phone: the card line is readable (contrast >= 4.5). No page errors.
   Run: server on :8080 (or BASE=...), then node tests/idea-draft.mjs. */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const at=m=>new Date(Date.now()-3*3600e3+m*60e3).toISOString();
const db=seedDesigns();
const I=(id,o)=>({id,brand:'1stchoice',title:'',note:'',type:'post',stage:'idea',link:null,image_path:null,audio_path:null,audio_secs:null,design_id:null,calendar_id:null,sort:0,author:'Omar',seen_at:at(0),seen_by:'Sara',deleted_at:null,deleted_by:null,created_at:at(1),...o});
db.ideas=[I('s1',{title:'Story idea',type:'story'}),I('c1',{title:'Create idea',type:'post',created_at:at(3)})]; db.idea_notes=[];
const cache={items:db.ideas,notes:[],at:Date.now()};
const init=`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false}));
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))});
  if(!localStorage.getItem('studio:plan:ideas:1stchoice')) localStorage.setItem('studio:plan:ideas:1stchoice',${JSON.stringify(JSON.stringify(cache))}); }catch(e){}`;
const idea=async(pg,id)=>pg.evaluate(id=>JSON.parse(localStorage.getItem('fakecloud')).ideas.find(x=>x.id===id),id);
const drafts=(pg,tool)=>pg.evaluate(t=>Object.keys(localStorage).filter(k=>new RegExp('^studio:draft:[^:]+:'+t+':[^:]+$').test(k)).map(k=>({k,d:JSON.parse(localStorage.getItem(k))})),tool);
function lum(c){ const m=c.match(/[\d.]+/g).map(Number); const f=v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }; return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2]); }

for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init}); await ctx.addInitScript(()=>{ navigator.canShare=()=>false; });
  const watch=p=>{ p.on('pageerror',e=>errs.push(T+e.message)); p.on('console',m=>{ if(m.type()==='error'&&!/fonts|ERR_FAILED|net::|favicon|Failed to load resource/.test(m.text())) errs.push(T+m.text()); }); return p; };
  let pg=watch(await ctx.newPage());

  await pg.goto(BASE+'tools/restock.html?preset=rs-glow&idea=s1'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(900);
  ok(T+'the tool remembers the idea',await pg.evaluate(()=>Studio.ideaPending()==='s1'));
  await pg.$eval('[data-seg="gfx"] .seg[data-v="dots"]',e=>e.click());
  await pg.waitForFunction(()=>Studio.debug.draftId(),null,{timeout:8000}); await pg.waitForTimeout(1400);
  let ds=await drafts(pg,'restock'); ok(T+'the draft record carries the idea',ds.length===1&&ds[0].d.idea==='s1',ds.map(x=>x.d.idea));
  await pg.close();

  /* new tab: no idea in sessionStorage */
  pg=watch(await ctx.newPage());
  await pg.goto(BASE+'index.html'); await pg.waitForFunction(()=>window.Studio); await pg.waitForSelector('#continueList .ccard',{timeout:10000}); await pg.waitForTimeout(500);
  const sub=await pg.textContent('#continueList .ccard .rtxt span');
  ok(T+'Continue editing names the idea',/^For “Story idea” · /.test(sub),sub);
  const cs=await pg.$eval('#continueList .ccard .rtxt span',e=>{ let n=e, bg='rgba(0, 0, 0, 0)'; while(n&&/rgba\(0, 0, 0, 0\)|transparent/.test(bg)){ bg=getComputedStyle(n).backgroundColor; n=n.parentElement; } return {c:getComputedStyle(e).color,bg}; });
  const L1=lum(cs.c), L2=lum(cs.bg), cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
  ok(T+'the line is readable (>= 4.5)',cr>=4.5,{cr:cr.toFixed(2),...cs});
  ok(T+'Home has no idea pending',await pg.evaluate(()=>!Studio.ideaPending||!Studio.ideaPending()));
  await pg.$eval('#continueList .ccard a',e=>e.click()); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(1500);
  ok(T+'opening the draft puts the idea back',await pg.evaluate(()=>Studio.ideaPending()==='s1'));

  if(!dark){
    await pg.tap('#barSave'); await pg.waitForTimeout(700); await pg.waitForFunction(()=>document.getElementById('teamOn'),null,{polling:100}); await pg.waitForTimeout(1200);
    await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-newcol]',{timeout:15000}); await pg.waitForTimeout(300); if(await pg.isHidden('#teamNewRow')) await pg.tap('#teamCols [data-newcol]'); await pg.fill('#teamNewCol','Ideas');
    await pg.tap('#save');
    await pg.waitForFunction(()=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).ideas.find(i=>i.id==='s1'); return !!x.design_id; },null,{timeout:30000,polling:200}).catch(()=>{});
    const s1=await idea(pg,'s1');
    ok('a team save of the continued draft links it to the idea',!!s1.design_id&&s1.stage==='progress',{d:s1.design_id,s:s1.stage});
    ok('the idea is forgotten after linking',await pg.evaluate(()=>!Studio.ideaPending()));

    /* a draft with no idea */
    await pg.goto(BASE+'tools/photo-story.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(700);
    ok('a fresh visit without ?idea has nothing pending',await pg.evaluate(()=>!Studio.ideaPending()));
    await pg.$eval('#styles [data-style]:not([aria-pressed="true"])',e=>e.click());
    await pg.waitForFunction(()=>Studio.debug.draftId(),null,{timeout:8000}); await pg.waitForTimeout(1400);
    ds=await drafts(pg,'photo-story'); ok('a draft without an idea stores none',ds.length===1&&!('idea' in ds[0].d),ds.map(x=>x.d));
    await pg.goto(BASE+'index.html?o=2'); await pg.waitForSelector('#continueList .ccard',{timeout:10000}); await pg.waitForTimeout(500);
    const subs=await pg.$$eval('#continueList .ccard .rtxt span',l=>l.map(e=>e.textContent));
    ok('its card has no "For" line',subs.length===1&&!/^For /.test(subs[0]),subs);

    /* Create */
    await pg.goto(BASE+'tools/create.html?size=post&idea=c1'); await pg.waitForFunction(()=>window.CRUI&&CRUI.st&&CRUI.st.ready,null,{timeout:20000,polling:100}); await pg.waitForTimeout(600);
    await pg.evaluate(()=>{ const f=BD.activeFrame(); BD.addText?BD.addText('١'):null; });
    await pg.evaluate(()=>{ CRUI.st.dirty=true; if(window.BD&&BD.scheduleSave) BD.scheduleSave(); });
    await pg.waitForFunction(()=>Object.keys(localStorage).some(k=>/^studio:draft:[^:]+:create:[^:]+$/.test(k)),null,{timeout:10000}).catch(()=>{}); await pg.waitForTimeout(1500);
    const cd=await drafts(pg,'create'); ok('Create: the draft record carries the idea',cd.length>=1&&cd.some(x=>x.d.idea==='c1'),cd.map(x=>x.d.idea));
    const did=(cd.find(x=>x.d.idea==='c1')||cd[0]||{k:''}).k.split(':').pop();
    await pg.close(); pg=watch(await ctx.newPage());
    await pg.goto(BASE+'tools/create.html?draft='+did); await pg.waitForFunction(()=>window.CRUI&&CRUI.st&&CRUI.st.ready,null,{timeout:20000,polling:100}); await pg.waitForTimeout(800);
    ok('Create: opening the draft in a new tab puts the idea back',await pg.evaluate(()=>Studio.ideaPending()==='c1'));
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
