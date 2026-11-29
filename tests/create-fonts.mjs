/* 2.54.0 Create: Page fonts.
   1. The Page sheet lists "Fonts on this page": one 48px row per font family used by the page's words (groups too), most used
      first, each name drawn in its font, with the count.
   2. Tapping one opens "Change this font" (brand fonts + More fonts, the current one marked); picking another changes every
      text in that font and nothing else; weights are kept.
   3. Back returns to the Page sheet with the new font listed; one Undo puts them all back. Light + dark at 390, no page errors.
   Run: server on :8080 (or BASE=...), then node tests/create-fonts.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const ready=async pg=>{ await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0&&BD.main.find('Text').length>0,null,{timeout:25000}); await pg.waitForTimeout(900); };
const openPage=async pg=>{ await pg.evaluate(()=>BD.select([])); await pg.waitForTimeout(150); await pg.tap('#crCtx [data-x="page"]'); await pg.waitForTimeout(400); };
const fonts=pg=>pg.evaluate(()=>BD.util.frames()[0].find(n=>BD.util.kind(n)==='text'&&!n.getAttr('locked')).map(t=>({f:t.fontFamily(),w:String(t.fontStyle())})));
const count=l=>l.reduce((m,x)=>(m[x.f]=(m[x.f]||0)+1,m),{});
for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light',deviceScaleFactor:1});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/create.html?tpl=ice-cold'); await ready(pg); await openPage(pg);
  const f0=await fonts(pg), c0=count(f0), top=Object.entries(c0).sort((a,b)=>b[1]-a[1]);
  const rows=await pg.$$eval('#pFonts [data-pf]',l=>l.map(e=>({f:e.dataset.pf,h:e.getBoundingClientRect().height,aa:getComputedStyle(e.querySelector('.cr-pf-aa')).fontFamily,n:e.querySelector('small').textContent})));
  ok(T+'the Page sheet lists one row per font, most used first',rows.length===top.length&&rows[0].f===top[0][0],{rows:rows.map(r=>r.f),top});
  ok(T+'rows are >= 48px, the name drawn in its font, with the count',rows.every(r=>r.h>=48&&r.aa.includes(r.f)&&new RegExp('^'+c0[r.f]+' texts?$').test(r.n)),rows);
  const from=rows[0].f;
  await pg.tap(`#pFonts [data-pf="${from}"]`); await pg.waitForTimeout(400);
  const sh=await pg.evaluate(()=>({t:document.getElementById('crSheetT').textContent,n:document.querySelectorAll('#pfList [data-fam]').length,on:[...document.querySelectorAll('#pfList [data-fam][aria-pressed="true"]')].map(e=>e.dataset.fam)}));
  ok(T+'tapping one opens "Change this font" with the current one marked',sh.t==='Change this font'&&sh.n>=3&&sh.on.length===1&&sh.on[0]===from,sh);
  const to=await pg.$$eval('#pfList [data-fam]',(l,f)=>l.map(e=>e.dataset.fam).find(x=>x!==f),from);
  await pg.tap(`#pfList [data-fam="${to}"]`); await pg.waitForFunction(f=>BD.util.frames()[0].find(n=>BD.util.kind(n)==='text').some(t=>t.fontFamily()===f),to,{timeout:8000}).catch(()=>{}); await pg.waitForTimeout(400);
  const f1=await fonts(pg), c1=count(f1);
  ok(T+'every text in the old font changed',!c1[from]&&(c1[to]||0)===(c0[to]||0)+c0[from],{c0,c1});
  ok(T+'weights are kept',f1.every((x,i)=>x.w===f0[i].w));
  await pg.evaluate(()=>Studio.nav.back()); await pg.waitForTimeout(400);
  ok(T+'Back returns to the Page sheet with the new font',await pg.evaluate(([a,b])=>/^Page/.test(document.getElementById('crSheetT').textContent)&&!document.querySelector(`#pFonts [data-pf="${a}"]`)&&!!document.querySelector(`#pFonts [data-pf="${b}"]`),[from,to]));
  if(!dark){ await pg.evaluate(()=>{ const u=document.getElementById('crUndo')||document.querySelector('[data-x="undo"],#undo'); if(u) u.click(); else BD.undo&&BD.undo(); }); await pg.waitForTimeout(800);
    ok('one Undo puts every font back',JSON.stringify(count(await fonts(pg)))===JSON.stringify(c0),count(await fonts(pg))); }
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
