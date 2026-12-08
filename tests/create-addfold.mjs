/* 2.90.0 Create: a shorter Add sheet.
   1. Long sections show their first rows and a "Show all N <noun>" button (>= 44px); tapping it shows every tile.
   2. Brand picture groups: the first two are open, the rest fold to one row (name, 3 small pictures, count); tapping opens / closes it.
   3. The sheet is far shorter (scroll height < 5000 px at 390; it was ~13,000).
   4. Recent: hidden on a fresh device; after adding a shape and an emoji they lead the Recent row (newest first), and a Recent tile adds the same thing again.
   5. Light + dark at 390; no page errors.
   Run: node tests/create-addfold.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const nodes=pg=>pg.evaluate(()=>BD.activeFrame().getChildren(n=>!n.hasName('frame-bg')).length);
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?size=story'); await pg.waitForFunction(()=>window.BD&&BD.activeFrame&&BD.activeFrame(),null,{timeout:15000}); await pg.waitForTimeout(800);
  const openAdd=async()=>{ await pg.tap('[data-cr="add"]'); await pg.waitForSelector('#crSheet[data-name="add"] .cr-sh-body',{timeout:8000}); await pg.waitForTimeout(700); };
  await openAdd();
  const st=await pg.evaluate(()=>{ const s=document.querySelector('#crSheet .cr-sh-body');
    const more=[...s.querySelectorAll('.cr-more')].map(m=>{ const g=m.previousElementSibling; return {t:m.textContent.replace(/\s+/g,' ').trim(),h:m.getBoundingClientRect().height,shown:[...g.children].filter(k=>!k.hidden).length,cap:+g.dataset.fold,n:g.children.length}; });
    const grp=[...s.querySelectorAll('.cr-grp')].map(g=>({open:g.getAttribute('aria-expanded'),hid:g.nextElementSibling.hidden,h:g.getBoundingClientRect().height,pics:g.querySelectorAll('.cr-grp-p img').length}));
    return {sh:s.scrollHeight,more,grp,rec:document.getElementById('crRec').hidden}; });
  ok(T+'the sheet is far shorter (< 5000 px)',st.sh<5000,st.sh);
  ok(T+'long sections show their first rows and Show all N',st.more.length>=4&&st.more.every(m=>m.shown===m.cap&&m.t.startsWith('Show all '+m.n)),st.more);
  ok(T+'Show all and group rows are >= 44px',st.more.every(m=>m.h>=44)&&st.grp.every(g=>g.h>=44),{m:st.more.map(m=>m.h),g:st.grp.map(g=>g.h)});
  ok(T+'the first two picture groups are open, the rest folded',st.grp.length>2&&st.grp.slice(0,2).every(g=>g.open==='true'&&!g.hid)&&st.grp.slice(2).every(g=>g.open==='false'&&g.hid&&g.pics>=1),st.grp);
  ok(T+'Recent is hidden on a fresh device',st.rec===true);
  if(scheme==='light'){
    await pg.evaluate(()=>document.querySelectorAll('#crSheet .cr-grp')[2].scrollIntoView({block:'center'})); await pg.tap('#crSheet .cr-grp >> nth=2'); await pg.waitForTimeout(250);
    ok('tapping a folded group opens it',await pg.evaluate(()=>{ const g=document.querySelectorAll('#crSheet .cr-grp')[2]; return g.getAttribute('aria-expanded')==='true'&&!g.nextElementSibling.hidden; }));
    await pg.tap('#crSheet .cr-grp >> nth=2'); await pg.waitForTimeout(250);
    ok('tapping it again folds it',await pg.evaluate(()=>document.querySelectorAll('#crSheet .cr-grp')[2].nextElementSibling.hidden));
    const sel='#crSheet .cr-more >> nth=0';
    await pg.evaluate(()=>document.querySelector('#crSheet .cr-more').scrollIntoView({block:'center'}));
    const n=await pg.evaluate(()=>document.querySelector('#crSheet .cr-more').previousElementSibling.children.length);
    await pg.tap(sel); await pg.waitForTimeout(250);
    ok('Show all shows every tile and goes away',await pg.evaluate(n=>{ const g=document.querySelector('#crSheet [data-fold="4"]'); return [...g.children].filter(k=>!k.hidden).length===n&&!(g.nextElementSibling&&g.nextElementSibling.classList.contains('cr-more')); },n),n);
    /* Recent */
    const n0=await nodes(pg);
    await pg.evaluate(()=>document.querySelector('#crSheet [data-shape]').scrollIntoView({block:'center'})); const shape=await pg.getAttribute('#crSheet [data-shape] >> nth=0','data-shape'); await pg.tap('#crSheet [data-shape] >> nth=0'); await pg.waitForTimeout(600);
    await openAdd(); await pg.evaluate(()=>document.querySelector('#crSheet #crEmo [data-sticker]').scrollIntoView({block:'center'})); const emo=await pg.getAttribute('#crSheet #crEmo [data-sticker] >> nth=0','data-sticker'); await pg.tap('#crSheet #crEmo [data-sticker] >> nth=0'); await pg.waitForTimeout(900);
    await openAdd();
    const rec=await pg.evaluate(()=>({hid:document.getElementById('crRec').hidden,t:[...document.querySelectorAll('#crRecRow > button')].map(x=>({sh:x.dataset.shape,st:x.dataset.sticker,h:x.getBoundingClientRect().height,lab:x.getAttribute('aria-label')}))}));
    ok('Recent shows the last things added, newest first',!rec.hid&&rec.t.length===2&&rec.t[0].st===emo&&rec.t[1].sh===shape,rec);
    ok('Recent tiles are >= 44px and named',rec.t.every(x=>x.h>=44&&x.lab),rec.t);
    const n1=await nodes(pg);
    ok('adding a shape and an emoji added two things',n1===n0+2,{n0,n1});
    await pg.tap('#crRecRow > button >> nth=1'); await pg.waitForTimeout(700);
    ok('a Recent tile adds the same thing again',await nodes(pg)===n1+1);
    ok('Recent is kept on this device',await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:crAddRecent:1stchoice')).length===2));
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncreate-addfold: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
