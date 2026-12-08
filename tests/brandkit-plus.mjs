/* 2.94.0 Brand kit page: section chips, readable text on colours, try your words, folded words and asset groups.
   1. Chips under the title (>= 44px) jump to each section: its heading lands just under the chips.
   2. Each colour swatch shows "Aa" in the text colour that reads best (White → dark ink, Ink → white) and says so ("Dark text" / "White text").
   3. Fonts: "Try your words" puts what you type in every font sample; clearing it brings the kit's sample line back.
   4. Words: each group shows 4 lines and "Show all N"; Show all opens the group; a search shows matches past the fold and "N of T match".
   5. Assets: the first two groups are open, the rest are one row each (name, 3 small pictures, count); tapping opens / closes.
   6. The page is far shorter (< 7000 px at 390; was ~20,000). Light + dark; no page errors.
   Run: node tests/brandkit-plus.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(1500);
  await pg.tap('#uq'); await pg.fill('#uq','brand kit'); await pg.waitForTimeout(500); await pg.keyboard.press('Enter');
  await pg.waitForSelector('dialog[open] .bk-jump',{timeout:10000}); await pg.waitForTimeout(600);
  const D='dialog[open] ';
  const st=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); const H=Math.max(d.scrollHeight,(d.querySelector('.dlg-body')||d).scrollHeight);
    const chips=[...d.querySelectorAll('.bk-jump button')].map(x=>({t:x.textContent,h:x.getBoundingClientRect().height}));
    const sw=Object.fromEntries([...d.querySelectorAll('.bk-swb')].map(x=>[x.querySelector('b').textContent,{aa:getComputedStyle(x.querySelector('.bk-aa')).color,rd:x.querySelector('.bk-rd').textContent}]));
    const grps=[...d.querySelectorAll('#bkWords [data-g]')].map(g=>({n:g.querySelectorAll('.bk-line').length,shown:[...g.querySelectorAll('.bk-line')].filter(l=>l.getClientRects().length).length,more:(g.querySelector('.bk-more')||{}).textContent||null}));
    const ag=[...d.querySelectorAll('.bk-gh')].map(g=>({open:g.getAttribute('aria-expanded'),hid:g.nextElementSibling.hidden,pics:g.querySelectorAll('.bk-gp img').length,h:g.getBoundingClientRect().height}));
    return {H,chips,sw,grps,ag}; });
  ok(T+'the page is far shorter (< 7000 px)',st.H<7000,st.H);
  ok(T+'section chips, each >= 44px',st.chips.map(c=>c.t).join()==='Logo,Colours,Fonts,Words,Assets,Looks,Packs'&&st.chips.every(c=>c.h>=44),st.chips);   // 3.18.0: Packs (occasion packs)
  ok(T+'White swatch: dark "Aa", says Dark text; Ink swatch: white "Aa", says White text',st.sw.White&&st.sw.White.aa!=='rgb(255, 255, 255)'&&/^Dark text/.test(st.sw.White.rd)&&st.sw.Ink&&st.sw.Ink.aa==='rgb(255, 255, 255)'&&/^White text/.test(st.sw.Ink.rd),{w:st.sw.White,i:st.sw.Ink});
  const big=st.grps.filter(g=>g.n>5);
  ok(T+'word groups show 4 lines and Show all N',big.length>=1&&big.every(g=>g.shown===4&&g.more==='Show all '+g.n)&&st.grps.filter(g=>g.n<=5).every(g=>g.shown===g.n&&!g.more),st.grps);
  ok(T+'asset groups: first two open, the rest folded rows with pictures (>= 44px)',st.ag.length>2&&st.ag.slice(0,2).every(g=>g.open==='true'&&!g.hid)&&st.ag.slice(2).every(g=>g.open==='false'&&g.hid&&g.pics>=1)&&st.ag.every(g=>g.h>=44),st.ag);
  if(scheme==='light'){
    /* chips jump */
    await pg.tap(D+'.bk-jump [data-j="words"]'); await pg.waitForTimeout(900);
    const j=await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'), jb=d.querySelector('.bk-jump').getBoundingClientRect(), h=d.querySelector('#bk-words').getBoundingClientRect(); return {gap:h.top-jb.bottom}; });
    ok('Words chip: the section heading lands just under the chips',j.gap>=0&&j.gap<40,j);
    /* try your words */
    await pg.evaluate(()=>document.querySelector('dialog[open] #bkTry').scrollIntoView({block:'center'}));
    await pg.fill(D+'#bkTry','Cold brew'); await pg.waitForTimeout(200);
    const t1=await pg.$$eval(D+'.bk-sample',l=>l.map(x=>x.textContent));
    ok('Try your words: every font sample shows the words',t1.length>=2&&t1.every(x=>x==='Cold brew'),t1);
    await pg.fill(D+'#bkTry',''); await pg.waitForTimeout(200);
    ok('cleared: the kit sample line is back',await pg.$$eval(D+'.bk-sample',l=>l.every(x=>x.textContent===x.dataset.sample)));
    /* show all */
    const gi=st.grps.findIndex(g=>g.n>5);
    await pg.evaluate(i=>document.querySelectorAll('dialog[open] #bkWords [data-g]')[i].querySelector('.bk-more').scrollIntoView({block:'center'}),gi);
    await pg.tap(`${D}#bkWords [data-g]:nth-of-type(${gi+1}) .bk-more`); await pg.waitForTimeout(200);
    ok('Show all opens the group',await pg.evaluate(i=>{ const g=document.querySelectorAll('dialog[open] #bkWords [data-g]')[i]; return [...g.querySelectorAll('.bk-line')].every(l=>l.getClientRects().length)&&!g.querySelector('.bk-more'); },gi));
    /* search past the fold: pick a line that is folded in another group */
    const word=await pg.evaluate(()=>{ const l=document.querySelector('dialog[open] #bkWords .bk-line[data-fold]'); return l?l.dataset.copy:null; });
    await pg.fill(D+'#bkQ',word); await pg.waitForTimeout(250);
    const s=await pg.evaluate(w=>{ const d=document.querySelector('dialog[open]'); const hit=[...d.querySelectorAll('#bkWords .bk-line')].filter(l=>l.getClientRects().length).map(l=>l.dataset.copy); return {hit,count:d.querySelector('#bkCount').textContent}; },word);
    ok('search shows a match that was folded, with "N of T match"',!!word&&s.hit.includes(word)&&/^\d+ of \d+ match$/.test(s.count),{word,s});
    await pg.fill(D+'#bkQ',''); await pg.waitForTimeout(200);
    ok('cleared search: folded again, no count',await pg.evaluate(()=>{ const d=document.querySelector('dialog[open]'); return !d.querySelector('#bkCount').textContent&&[...d.querySelectorAll('#bkWords .bk-line[data-fold]')].every(l=>!l.getClientRects().length); }));
    /* asset group */
    await pg.evaluate(()=>document.querySelectorAll('dialog[open] .bk-gh')[2].scrollIntoView({block:'center'}));
    await pg.tap(D+'.bk-gh >> nth=2'); await pg.waitForTimeout(200);
    ok('tapping a folded asset group opens it',await pg.evaluate(()=>{ const g=document.querySelectorAll('dialog[open] .bk-gh')[2]; return g.getAttribute('aria-expanded')==='true'&&!g.nextElementSibling.hidden; }));
  }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nbrandkit-plus: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
