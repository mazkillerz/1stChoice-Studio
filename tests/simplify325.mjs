/* Simplify 3.25.0 (Team assets): the Background step fits one phone screen (Pick the background and Touch up share one row,
   their icons on the text edge; the colours you picked keep Reset next to them), and a picture added from a design is placed
   in it at once (the "Added" screen with Use it now only shows after adding several).
   Real remover (logo mode), fake cloud, 390x844 and 360x640 touch. Run: server on :8080 (BASE=...), node tests/simplify325.mjs */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ const r=(c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,300):''); res.push(r); if(process.env.LIVE) console.log(r); };
const b=await chromium.launch(), errs=[];
const LOGO='x.fillStyle="#fff";x.fillRect(0,0,w,h);x.fillStyle="#00a040";x.beginPath();x.roundRect(60,60,w-120,h-120,40);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(w/2,h/2,60,0,7);x.fill();';
async function page(vp){ const ctx=await b.newContext({viewport:vp,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(vp.width+': '+e));
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:welcome','seen'); });
  return pg; }
const png=async(pg,file,col)=>{ const d=await pg.evaluate(([draw,col])=>{ const c=document.createElement('canvas'); c.width=600; c.height=400; const x=c.getContext('2d'); new Function('x','w','h',draw.replace('#00a040',col))(x,600,400); return c.toDataURL('image/png').split(',')[1]; },[LOGO,col||'#00a040']); fs.writeFileSync(file,Buffer.from(d,'base64')); return file; };
const idle=pg=>pg.waitForSelector('#taNext:not([disabled])',{timeout:30000});
const open=(pg,mode)=>pg.evaluate(m=>Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}).then(T=>T.open({mode:m,onPick:r=>{ window.__picked=(window.__picked||[]).concat(r.name); }})).then(dl=>{ window.__ta=dl; }),mode);
const geo=pg=>pg.evaluate(()=>{ const r=s=>{ const e=document.querySelector(s); if(!e||!e.offsetParent&&getComputedStyle(e).position!=='fixed') return null; const b=e.getBoundingClientRect(); return {l:Math.round(b.left),t:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height)}; };
  const bd=document.querySelector('.ta-add-body'), ic=s=>{ const e=document.querySelector(s+' svg'); return e?Math.round(e.getBoundingClientRect().left):null; };
  const lbl=[...document.querySelectorAll('#taOpts .lbl')].find(e=>/Strength/.test(e.textContent));
  return {scroll:bd.scrollHeight,client:bd.clientHeight,pick:r('#taPick'),touch:r('#taTouch'),pickIc:ic('#taPick'),touchIc:ic('#taTouch'),text:lbl?Math.round(lbl.getBoundingClientRect().left):null}; });

for(const vp of [{width:390,height:844},{width:360,height:640}]){
  const pg=await page(vp), T=vp.width+': ', f1=await png(pg,'/tmp/s325-a.png');
  await open(pg,'manage'); await pg.waitForSelector('.ta-dlg .ta-note [data-add]',{timeout:15000});
  await pg.setInputFiles('#taFile',[f1]); await idle(pg); await pg.waitForTimeout(300);
  let g=await geo(pg);
  ok(T+'Logo: Pick the background and Touch up share one row',!!g.pick&&!!g.touch&&Math.abs(g.pick.t-g.touch.t)<=1&&g.touch.l>g.pick.l,g);
  ok(T+'Logo: both are touch sized',g.pick.h>=44&&g.touch.h>=44,g);
  ok(T+'Logo: the pipette sits on the text edge (with "Strength")',g.pickIc!==null&&Math.abs(g.pickIc-g.text)<=2,g);
  if(vp.height>=844) ok(T+'Logo: the Background step fits the screen (no scrolling)',g.scroll<=g.client+1,g);
  /* picked colours: Reset sits with the swatches, not in the tools row */
  await pg.tap('#taPick'); const bb=await pg.locator('#taPrev').boundingBox(); await pg.tap('#taPrev',{position:{x:6,y:6}}).catch(()=>{});
  await pg.waitForSelector('#taPickReset',{timeout:8000}).catch(()=>{}); await idle(pg);
  const rs=await pg.evaluate(()=>{ const r=document.querySelector('#taPickReset'); return r?{inSw:!!r.closest('#taSw'),h:Math.round(r.getBoundingClientRect().height)}:null; });
  ok(T+'a picked colour: Reset is next to it and touch sized',!!rs&&rs.inSw&&rs.h>=44,rs);
  await pg.tap('#taPickReset'); await idle(pg);
  /* Photo and Keep keep Touch up */
  await pg.tap('.ta-seg [data-mode="keep"]'); await idle(pg);
  ok(T+'Keep: Touch up is there, no pipette',await pg.isVisible('#taTouch')&&!(await pg.locator('#taPick').count()));
  await pg.tap('.ta-add-foot [data-addback]'); await pg.waitForSelector('#taAdd[hidden]',{state:'attached'});
  await pg.context().close(); }

/* adding from a design (pick mode): one picture is placed at once; several still end on the Added screen */
{ const pg=await page({width:390,height:844}), f1=await png(pg,'/tmp/s325-b.png','#2f5bff'), f2=await png(pg,'/tmp/s325-c.png','#c0392b');
  await open(pg,'pick'); await pg.waitForSelector('.ta-dlg .ta-note [data-add]',{timeout:15000});
  await pg.setInputFiles('#taFile',[f1]); await idle(pg); await pg.tap('#taNext'); await pg.waitForSelector('#taAN'); await pg.fill('#taAN','Blue one'); await pg.tap('#taGo');
  await pg.waitForFunction(()=>!document.querySelector('.ta-dlg[open]'),null,{timeout:15000}).catch(()=>{});
  ok('one picture added from a design is used at once (no Added screen)',await pg.evaluate(()=>!document.querySelector('.ta-dlg[open]')&&JSON.stringify(window.__picked)==='["Blue one"]'),await pg.evaluate(()=>window.__picked));
  await open(pg,'pick'); await pg.waitForSelector('.ta-dlg .ta-addbtn:not([hidden])',{timeout:15000});
  await pg.setInputFiles('#taFile',[f1,f2]);
  for(const n of ['Two a','Two b']){ await idle(pg); await pg.tap('#taNext'); await pg.waitForSelector('#taAN'); await pg.fill('#taAN',n); await pg.tap('#taGo');
    await pg.waitForFunction(n=>(JSON.parse(localStorage.getItem('fakecloud')||'{}').team_assets||[]).some(r=>r.name===n),n,{timeout:20000}).catch(()=>{}); }
  await pg.waitForSelector('[data-usenow]',{timeout:15000}).catch(()=>{});
  ok('several pictures: the Added screen says how many and offers Use it now',/2 assets are now in the team library/.test(await pg.textContent('.ta-done').catch(()=>''))&&await pg.isVisible('[data-usenow]'));
  await pg.tap('[data-usenow]'); await pg.waitForTimeout(300);
  ok('Use it now there uses the last one',await pg.evaluate(()=>JSON.stringify(window.__picked))==='["Blue one","Two b"]',await pg.evaluate(()=>window.__picked));
  await pg.context().close(); }

ok('no page errors',!errs.length,errs.slice(0,5));
await b.close();
const fails=res.filter(r=>r.startsWith('FAIL'));
console.log(res.join('\n')); console.log(`\n${res.length-fails.length} passed, ${fails.length} failed`); process.exit(fails.length?1:0);
