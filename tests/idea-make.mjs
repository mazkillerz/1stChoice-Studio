/* 2.43.0 Make the design from an idea.
   1. An idea with no design shows "Make the design" in its sheet; a posted idea or one with a design does not.
   2. The chooser lists makers that fit the type (story: Restock, Photo story, New story; reel: Video editor), each link carries idea=<id>.
   3. Saving to the team from a maker opened with ?idea links the design to the idea and moves it to In progress (tool page and Create).
   4. A fresh visit without ?idea links nothing; an idea that already has another design is never overwritten.
   5. "Link a saved design" in the chooser links an existing design. Light + dark, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/idea-make.mjs. */
import { chromium } from 'playwright';
import fs from 'fs';
import { seedDesigns } from './seed.js';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const at=m=>new Date(Date.now()-3*3600e3+m*60e3).toISOString();
function seeded(){ const db=seedDesigns(); const ids=Object.keys(db.designs);
  const I=(id,o)=>({id,brand:'1stchoice',title:'',note:'',type:'post',stage:'idea',link:null,image_path:null,audio_path:null,audio_secs:null,design_id:null,calendar_id:null,sort:0,author:'Omar',seen_at:at(0),seen_by:'Sara',deleted_at:null,deleted_by:null,created_at:at(1),...o});
  db.ideas=[I('s1',{title:'Story idea',type:'story'}),I('r1',{title:'Reel idea',type:'reel',created_at:at(2)}),I('c1',{title:'Create idea',type:'post',created_at:at(3)}),
    I('h1',{title:'Has a design',type:'post',design_id:ids[0],created_at:at(4)}),I('p1',{title:'Posted one',type:'post',stage:'posted',created_at:at(5)}),I('l1',{title:'Link idea',type:'giveaway',created_at:at(6)})];
  db.idea_notes=[]; return db; }
const DB=seeded(), firstDesign=Object.keys(DB.designs)[0];
const init=db=>`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Sara',owner:false}));
  if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${JSON.stringify(JSON.stringify(db))}); }catch(e){}`;
const dbOf=pg=>pg.evaluate(()=>JSON.parse(localStorage.getItem('fakecloud')));
const idea=async(pg,id)=>(await dbOf(pg)).ideas.find(x=>x.id===id);

for(const dark of [false,true]){
  const T=(dark?'dark ':'light ');
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:init(DB)}); await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/fonts|ERR_FAILED|net::|favicon|Failed to load resource/.test(m.text())) errs.push(T+m.text()); });
  const openIdeas=async()=>{ await pg.goto(BASE+'index.html?o='+Math.random()+'#ideas'); await pg.waitForSelector('#ideasView .id-card',{timeout:15000}); };
  const openIdea=async id=>{ const st=(await idea(pg,id)).stage; await pg.tap(`#ideasView [data-stage-tab="${st}"]`); await pg.waitForTimeout(200);
    await pg.tap(`#ideasView .id-card[data-id="${id}"] .id-main`).catch(()=>pg.tap(`#ideasView .id-card[data-id="${id}"]`)); await pg.waitForSelector('dialog.id-edit[open] #idRead .id-rtitle',{timeout:6000}); await pg.waitForTimeout(350); };
  const closeAll=()=>pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));

  await openIdeas();
  await openIdea('s1');
  ok(T+'an idea with no design shows "Make the design"',await pg.isVisible('dialog.id-edit[open] [data-make]'));
  await pg.tap('dialog.id-edit[open] [data-make]'); await pg.waitForSelector('dialog[open] #idMkH',{timeout:4000}); await pg.waitForTimeout(300); await pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'),null,{timeout:3000}).catch(()=>{});
  const rows=await pg.$$eval('dialog[open] .act-list .act-row',e=>e.map(a=>({t:a.textContent.trim(),h:a.getAttribute('href')||''})));
  ok(T+'story idea: Restock story, Photo story, New story + Link a saved design',JSON.stringify(rows.map(r=>r.t))===JSON.stringify(['Restock story','Photo story','New story','Link a saved design']),rows);
  ok(T+'every maker link carries idea=s1',rows.filter(r=>r.h).length===3&&rows.filter(r=>r.h).every(r=>/[?&]idea=s1\b/.test(r.h)),rows);
  ok(T+'New story opens Create as a story',rows.some(r=>/create\.html\?size=story&idea=s1/.test(r.h)),rows);
  const fit=await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop(), r=(d.querySelector('.dlg-body')||d).getBoundingClientRect(); return {t:Math.round(r.top),b:Math.round(r.bottom),h:innerHeight}; });
  ok(T+'the chooser fits the screen',fit.t>=0&&fit.b<=fit.h+1,fit);
  const sz=await pg.$$eval('dialog[open] .act-list .act-row',e=>e.map(a=>a.getBoundingClientRect().height)); ok(T+'chooser rows are >= 44px',sz.every(h=>h>=44),sz);
  await closeAll(); await pg.waitForTimeout(300);
  await openIdea('s1'); await pg.tap('dialog.id-edit[open] [data-edit]'); await pg.waitForTimeout(300);
  ok(T+'Edit form: "Make the design" opens the same chooser',await pg.isVisible('dialog.id-edit[open] .id-form [data-make]')&&(await pg.tap('dialog.id-edit[open] .id-form [data-make]').then(()=>pg.waitForSelector('dialog[open] #idMkH',{timeout:3000})).then(()=>true).catch(()=>false)));
  await closeAll(); await pg.waitForTimeout(300);
  await openIdea('r1'); await pg.tap('dialog.id-edit[open] [data-make]'); await pg.waitForSelector('dialog[open] #idMkH'); await pg.waitForTimeout(200);
  const rr=await pg.$$eval('dialog[open] .act-list .act-row',e=>e.map(a=>a.textContent.trim()));
  ok(T+'reel idea: Video editor first',rr[0]==='Video editor',rr); await closeAll(); await pg.waitForTimeout(300);
  await openIdea('h1'); ok(T+'an idea that has a design shows no "Make the design"',!(await pg.$('dialog.id-edit[open] [data-make]'))); await closeAll(); await pg.waitForTimeout(300);
  await openIdea('p1'); ok(T+'a posted idea shows no "Make the design"',!(await pg.$('dialog.id-edit[open] [data-make]'))); await closeAll(); await pg.waitForTimeout(300);

  /* Link a saved design */
  await openIdea('l1'); await pg.tap('dialog.id-edit[open] [data-make]'); await pg.waitForSelector('dialog[open] #idMkH'); await pg.waitForTimeout(250);
  await pg.tap('dialog[open] [data-a="link"]'); await pg.waitForTimeout(900);
  const picked=await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop(); const c=d&&d.querySelector('[data-pick],[data-id],.cp-card,button.cal-pcard'); if(!c) return false; c.click(); return true; });
  await pg.waitForTimeout(400);
  await pg.evaluate(()=>{ const d=[...document.querySelectorAll('dialog[open]')].pop(); const b=d&&[...d.querySelectorAll('button')].find(x=>/^(Use|Add|Done|Pick)/.test(x.textContent.trim())&&x.offsetParent); if(b) b.click(); });
  await pg.waitForFunction(()=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).ideas.find(i=>i.id==='l1'); return !!x.design_id; },null,{timeout:6000}).catch(()=>{});
  const l1=await idea(pg,'l1');
  ok(T+'"Link a saved design" links it and moves the idea to In progress',picked&&!!l1.design_id&&l1.stage==='progress',{picked,l1:{d:l1.design_id,s:l1.stage}});
  ok(T+'the open idea sheet now hides "Make the design"',!(await pg.$('dialog.id-edit[open] [data-make]')));
  await closeAll();

  if(!dark){
    /* tool page from an idea: team save links back */
    await pg.goto(BASE+'tools/restock.html?preset=rs-glow&idea=s1'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
    ok('tool page remembers the idea after rewriting its address',await pg.evaluate(()=>Studio.ideaPending()==='s1'&&!/idea=/.test(location.search)),await pg.evaluate(()=>[Studio.ideaPending(),location.search]));
    await pg.tap('#barSave'); await pg.waitForTimeout(700); await pg.waitForFunction(()=>document.getElementById('teamOn'),null,{polling:100}); await pg.waitForTimeout(1200);
    await pg.tap('#saveWhere [data-where="team"]'); await pg.waitForSelector('#teamCols [data-newcol]',{timeout:15000}); await pg.waitForTimeout(300); if(await pg.isHidden('#teamNewRow')) await pg.tap('#teamCols [data-newcol]'); await pg.fill('#teamNewCol','Ideas');
    await pg.tap('#save');
    await pg.waitForFunction(()=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).ideas.find(i=>i.id==='s1'); return !!x.design_id; },null,{timeout:30000,polling:200}).catch(()=>{});
    const s1=await idea(pg,'s1'), dbs=await dbOf(pg);
    ok('team save from Restock links the new design to the idea',!!s1.design_id&&!!dbs.designs[s1.design_id]&&dbs.designs[s1.design_id].tool==='restock',s1.design_id);
    ok('the idea moved to In progress',s1.stage==='progress',s1.stage);
    ok('a toast says it is linked',await pg.waitForFunction(()=>/Linked to the idea/.test((document.getElementById('planToast')||{}).textContent||''),null,{timeout:4000}).then(()=>true).catch(()=>false));
    ok('the idea is forgotten after linking',await pg.evaluate(()=>!Studio.ideaPending()));

    /* fresh visit without ?idea: nothing linked */
    await pg.goto(BASE+'tools/restock.html?preset=rs-glow'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
    ok('a fresh visit without ?idea has no idea pending',await pg.evaluate(()=>!Studio.ideaPending()));
    /* an idea that already has another design keeps it */
    const keep=await pg.evaluate(async([id])=>{ if(!window.StudioCloud) await new Promise(r=>{ const s=document.createElement('script'); s.src='../assets/cloud.js'; s.onload=r; document.head.appendChild(s); }); const r=await StudioCloud.linkIdea('h1','other-design'); return {r,now:JSON.parse(localStorage.getItem('fakecloud')).ideas.find(i=>i.id==='h1').design_id}; },[firstDesign]);
    ok('linkIdea never overwrites an idea that already has a design',keep.r===null&&keep.now===firstDesign,keep);

    /* Create from an idea */
    await pg.goto(BASE+'tools/create.html?size=post&idea=c1'); await pg.waitForFunction(()=>window.CRUI&&CRUI.st&&CRUI.st.ready,null,{timeout:20000,polling:100}); await pg.waitForTimeout(600);
    ok('Create from an idea opens a blank post',await pg.evaluate(()=>{ const f=BD.activeFrame(); return !!f&&BD.util.fsize(f).h===1350; }));
    const cr=await pg.evaluate(async()=>{ try{ await CRUI.teamSave({collections:['Ideas']}); return 'ok'; }catch(e){ return String(e.message||e); } });
    await pg.waitForFunction(()=>{ const x=JSON.parse(localStorage.getItem('fakecloud')).ideas.find(i=>i.id==='c1'); return !!x.design_id; },null,{timeout:15000,polling:200}).catch(()=>{});
    const c1=await idea(pg,'c1');
    ok('team save from Create links the design and moves the idea to In progress',!!c1.design_id&&c1.stage==='progress',{cr,c1:{d:c1.design_id,s:c1.stage}});
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
