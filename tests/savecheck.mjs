/* 2.67.0 Settings → Check team saving (assets/savecheck.js): 390x844 touch light + dark, and 1280x800.
   The row is in Settings (Help and more) and in the hub search; the check runs every step and says so in words; a failing test upload
   is shown as a problem with its reason; something waiting in the outbox is listed; Copy report holds the version, the device, each step
   and the last team saves (studio:savelog, written by teamSend); targets ≥ 44px; no page errors. Needs BASE (default :8080). Exit 1 on any FAIL.
   3.45.1: the step that sends a photo kept on this device, and the folded Save log (device, result). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
async function run(tag,opts,dark){
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:dark?'dark':'light',...opts});
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(BASE).origin});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(tag+': '+e.message));
  await pg.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#setBtn',{timeout:8000}); await pg.waitForTimeout(400);
  const tap=s=>opts.hasTouch?pg.tap(s):pg.click(s), N=tag+': ';
  /* one real team save through teamSend, so the log has a line */
  await pg.evaluate(async()=>{ const L=Studio.lab, C=await L.cloud(); await L.teamSend(C,{brand:L.brand().id,tool:'restock',name:'Log one',kind:'design',recipe:{v:2},photos:[],thumb:new Blob(['x'],{type:'image/jpeg'}),newId:L.newDesignId()}); });
  const log=await pg.evaluate(()=>JSON.parse(localStorage.getItem('studio:savelog')||'[]'));
  ok(N+'a team save writes a line in the save log',log.length===1&&log[0].res==='saved'&&log[0].tool==='restock'&&log[0].ms>=0,log);
  await tap('#setBtn'); await pg.waitForSelector('dialog.set-dlg[open]'); await tap('[data-set="g:app"]'); await pg.waitForSelector('dialog[open][data-group="app"]'); await pg.waitForTimeout(450);
  const row=await pg.evaluate(()=>{ const r=document.querySelector('[data-set=savecheck]'); if(!r) return null; const g=r.closest('dialog').dataset.group; const x=r.getBoundingClientRect();
    return {h:Math.round(x.height),group:g,title:r.querySelector('b').textContent}; });
  ok(N+'Settings → App has "Check team saving" (≥ 44px) (bsr-settings: was Help and more)',row&&row.group==='app'&&row.title==='Check team saving'&&row.h>=44,row);
  await tap('[data-set=savecheck]');
  await pg.waitForSelector('dialog.sc-dlg[open]',{timeout:8000});
  await pg.waitForFunction(()=>!document.getElementById('scAgain').disabled,null,{timeout:15000});
  const st=await pg.$$eval('.sc-list li',l=>l.map(x=>x.dataset.k+':'+x.dataset.state));
  ok(N+'every step passes on a working team (3.45.1: also a photo kept on this device)',st.join()==='net:ok,sign:ok,team:ok,read:ok,send:ok,kept:ok,wait:ok',st);
  /* 3.45.1: the folded save log lists the last saves on this device, with the device and the result */
  const lg=await pg.evaluate(()=>{ const d=document.getElementById('scLog'); return d&&{open:d.open,sum:d.querySelector('summary').textContent,items:[...d.querySelectorAll('.sc-log-list li')].map(li=>li.textContent)}; });
  ok(N+'Save log: folded, with the last save, the device and the result',lg&&!lg.open&&/Save log \(1\)/.test(lg.sum)&&lg.items.length===1&&/restock · new · saved/.test(lg.items[0])&&/(Chrome|Safari|browser)[^·]* · (Home Screen app|browser tab)/.test(lg.items[0]),lg);
  await tap('#scLog summary'); await pg.waitForTimeout(150);
  const sh=await pg.evaluate(()=>{ const s=document.querySelector('#scLog summary').getBoundingClientRect(); return {open:document.getElementById('scLog').open,h:Math.round(s.height)}; });
  ok(N+'Save log opens with a tap (≥ 44px)',sh.open&&sh.h>=44,sh);
  ok(N+'the summary says everything works',/Everything works/.test(await pg.textContent('#scSum')));
  ok(N+'the upload step gives its time',/Sent and removed \(\d+ ms/.test(await pg.textContent('[data-k=send] small')),await pg.textContent('[data-k=send] small'));
  const sizes=await pg.$$eval('dialog.sc-dlg button',l=>l.filter(x=>x.offsetParent).map(x=>Math.round(x.getBoundingClientRect().height)));
  ok(N+'its buttons are at least 44px',sizes.every(h=>h>=44),sizes);
  const ov=await pg.evaluate(()=>{ const d=document.querySelector('dialog.sc-dlg'); return d.scrollWidth>d.clientWidth+1; });
  ok(N+'nothing runs off the side',!ov);
  if(dark){ const c=await pg.evaluate(()=>{ const l=document.querySelector('[data-k=send] .sc-ic'); return getComputedStyle(l).color; }); ok(N+'dark: the tick uses the dark green',c==='rgb(123, 216, 143)',c); }
  /* Copy report */
  await tap('#scCopy'); await pg.waitForTimeout(300);
  const rep=await pg.evaluate(()=>navigator.clipboard.readText().catch(()=>''));
  ok(N+'Copy report says so',/Report copied/.test(await pg.textContent('#scSum')));
  ok(N+'the report has the version, every step and the last save',/^Studio \d+\.\d+\.\d+ · team save check/.test(rep)&&/OK  Sending a test picture/.test(rep)&&/OK  Sending a photo kept on this/.test(rep)&&/Last saves on this/.test(rep)&&/restock · new · saved/.test(rep),rep.slice(0,400));
  /* a failing upload and a design waiting in the outbox */
  await pg.evaluate(async()=>{ localStorage.setItem('fakecloud-checkfail','1'); await Studio.lab.outboxPut({brand:Studio.lab.brand().id,tool:'restock',name:'Waiting one',newId:'obx-1',recipe:{v:2},photos:[],thumb:new Blob(['x'],{type:'image/jpeg'})}); });
  await tap('#scAgain'); await pg.waitForTimeout(200);
  await pg.waitForFunction(()=>!document.getElementById('scAgain').disabled,null,{timeout:15000});
  const st2=await pg.$$eval('.sc-list li',l=>Object.fromEntries(l.map(x=>[x.dataset.k,x.dataset.state])));
  ok(N+'a failing upload is shown as a problem, with the reason',st2.send==='bad'&&st2.kept==='bad'&&/server said no/.test(await pg.textContent('[data-k=send] small')),st2);
  ok(N+'a design waiting on this device is listed by name',st2.wait==='bad'&&/Waiting one/.test(await pg.textContent('[data-k=wait] small')),await pg.textContent('[data-k=wait] small'));
  ok(N+'the summary asks to send the report',/Copy the report/.test(await pg.textContent('#scSum')));
  if(opts.hasTouch&&!dark) await pg.screenshot({path:process.env.SHOT||'/tmp/savecheck.png'}).catch(()=>{});
  await tap('dialog.sc-dlg [data-x]'); await pg.waitForTimeout(400);
  ok(N+'Done closes it',!(await pg.$('dialog.sc-dlg[open]')));
  await pg.evaluate(()=>{ localStorage.removeItem('fakecloud-checkfail'); });
  /* the hub search finds it */
  const found=await pg.evaluate(()=>{ const a=(window.StudioSearch&&StudioSearch._entries?StudioSearch._entries():[]); return a.length?a.some(x=>x.id==='act:savecheck'):null; });
  if(found!==null) ok(N+'the hub search lists it',found);
  /* 2.68.0: what waits in the outbox shows at the top of Saved, with its own cover; a tap opens the sheet; Remove takes it away */
  await pg.evaluate(async()=>{ const cv=document.createElement('canvas'); cv.width=60; cv.height=107; const x=cv.getContext('2d'); x.fillStyle='#c33'; x.fillRect(0,0,60,107);
    const thumb=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9)); await Studio.lab.outboxPut({brand:Studio.lab.brand().id,tool:'restock',name:'ربيعي',newId:'obx-2',recipe:{v:2},photos:[],thumb}); });
  await pg.goto(BASE+'index.html#saved'); await pg.waitForTimeout(1500);
  const sw=await pg.evaluate(()=>{ const b=document.getElementById('svWait'); const cards=[...document.querySelectorAll('#svWaitGrid .sv-card')];
    const img=document.querySelector('#svWaitGrid [data-obxcard="obx-2"] img'); const r=cards[0]&&cards[0].querySelector('.sv-open').getBoundingClientRect();
    return {shown:!!b&&!b.hidden&&b.getClientRects().length>0,h:document.getElementById('svWaitH').textContent,n:cards.length,img:!!img&&img.complete&&img.naturalWidth>0,badge:(document.querySelector('#svWaitGrid .sv-wait-b')||{}).textContent,
      dir:getComputedStyle(document.querySelector('#svWaitGrid [data-obxcard="obx-2"] .sv-txt')).direction,size:r?[Math.round(r.width),Math.round(r.height)]:null}; });
  ok(N+'Saved shows the waiting designs first, with their cover and a "Not sent yet" badge',sw.shown&&sw.n>=1&&sw.img&&/Not sent yet/.test(sw.badge)&&sw.h===(sw.n===1?'1 design':sw.n+' designs')+' not sent yet',sw);
  ok(N+'an Arabic name reads right to left',sw.dir==='rtl',sw.dir);
  ok(N+'the card is a big enough target',sw.size&&sw.size[0]>=44&&sw.size[1]>=44,sw.size);
  await tap('#svWaitGrid [data-obxcard="obx-2"] .sv-open'); await pg.waitForSelector('dialog[open] .obx-list',{timeout:5000});
  ok(N+'a tap opens the "Waiting to go to the team" sheet',await pg.isVisible('dialog[open] .obx-list li[data-obx="obx-2"]'));
  await tap('dialog[open] [data-obxdel="obx-2"]'); await pg.waitForSelector('#obxYes'); await tap('#obxYes'); await pg.waitForTimeout(700);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
  const after=await pg.evaluate(()=>({n:document.querySelectorAll('#svWaitGrid .sv-card').length,gone:!document.querySelector('[data-obxcard="obx-2"]'),hidden:document.getElementById('svWait').hidden}));
  ok(N+'Remove takes its card away',after.gone&&(after.n?!after.hidden:after.hidden),after);
  await pg.evaluate(()=>Studio.lab.outboxDrop(Studio.lab.brand().id,'obx-1')); await pg.waitForTimeout(300);
  ok(N+'nothing waiting: the group is gone',await pg.evaluate(()=>document.getElementById('svWait').hidden));
  await ctx.close();
}
await run('phone light',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
await run('phone dark',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},true);
await run('desktop',{viewport:{width:1280,height:800}});
ok('no page errors',!errs.length,errs.join(' | '));
await b.close();
const bad=res.filter(r=>r.startsWith('FAIL'));
console.log(res.join('\n')); console.log(bad.length?bad.length+' FAILED':'ALL '+res.length+' PASSED'); process.exit(bad.length?1:0);
