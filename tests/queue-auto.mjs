/* 2.96.0 Restock, several shops: Save, then the next photo by itself.
   1. With photos waiting, the Save sheet shows "Then open photo 2 of 3" (on by default, >= 44px) under the Save button.
   2. Save to my phone saves the full-size PNG and then opens photo 2 by itself (a new story, the note says
      "Photo 2 of 3 is in" / "The one before is saved"), the sheet closed on a phone; the story before stays in Continue editing.
   3. The last photo shows no switch (nothing waits); its save says it was the last.
   4. Switched off: kept on this device ('studio:qAuto' = '0'), and a save stays put with "Next photo (2 of 2)" as before.
   5. Phone light + dark, computer 1280; no page errors.
   Run: node tests/queue-auto.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs'; import os from 'os';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const pngSize=f=>{ const b=fs.readFileSync(f); return b.readUInt32BE(16)+'x'+b.readUInt32BE(20); };
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
for(const [name,scheme,vp] of [['phone','light',{width:390,height:844,touch:true}],['phone','dark',{width:390,height:844,touch:true}],['desktop','light',{width:1280,height:800}]]){
  const N=name+' '+scheme+': ';
  const ctx=await b.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:1,isMobile:!!vp.touch,hasTouch:!!vp.touch,colorScheme:scheme,serviceWorkers:'block',acceptDownloads:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(N+e.message));
  const tap=s=>vp.touch?pg.tap(s):pg.click(s);
  const dls=[]; pg.on('download',d=>dls.push(d));
  const quick=async files=>{ await pg.goto(BASE+'index.html'); await pg.waitForTimeout(400);
    await Promise.all([pg.waitForURL(/restock\.html/),pg.setInputFiles('input[data-quick="restock"]',files.map(f=>S+f))]);
    await pg.waitForSelector('#readyBar:not([hidden])',{timeout:10000}).catch(()=>{}); await pg.waitForTimeout(300); };
  const openSave=async()=>{ if(vp.touch){ await tap('#barSave'); await pg.waitForSelector('#sh-save.open',{timeout:5000}); await pg.waitForTimeout(350); } };
  const press=async()=>{ const n=dls.length; await tap('#save'); for(let i=0;i<40&&dls.length===n;i++) await pg.waitForTimeout(300);
    let size=''; if(dls.length>n){ const f=os.tmpdir()+'/qa-'+dls[n].suggestedFilename(); await dls[n].saveAs(f); size=pngSize(f); } return {got:dls.length-n,size}; };
  const key=()=>pg.evaluate(()=>Studio.debug.S.photos[0].key);
  const row=()=>pg.evaluate(()=>{ const r=document.getElementById('qAutoRow'), rc=r.getBoundingClientRect(); return {hidden:r.hidden||!r.offsetParent,txt:r.textContent.trim(),on:document.getElementById('qAuto').checked,h:Math.round(rc.height)}; });
  const ready=()=>pg.evaluate(()=>({t:document.getElementById('readyTxt').textContent,s:document.getElementById('readySub').textContent}));

  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:welcome','1'); });
  await quick(['pair.jpg','shelf.jpg','hands.jpg']);
  await openSave();
  const r1=await row();
  ok(N+'the Save sheet offers "Then open photo 2 of 3", on, >= 44px',!r1.hidden&&r1.txt==='Then open photo 2 of 3'&&r1.on&&r1.h>=44,r1);
  const k1=await key(), d1=await pg.evaluate(()=>Studio.debug.draftId());
  const s1=await press();
  ok(N+'Save saves the full-size PNG',s1.got===1&&s1.size==='2160x3840',s1);
  await pg.waitForFunction(k=>Studio.debug.S.photos[0].key!==k,k1,{timeout:6000}).catch(()=>{}); await pg.waitForTimeout(400);
  const k2=await key(), rd=await ready();
  ok(N+'then photo 2 opens by itself, as a new story',k2!==k1&&!/design=/.test(pg.url()),{k1,k2});
  ok(N+'the note says "Photo 2 of 3 is in" / "The one before is saved"',rd.t==='Photo 2 of 3 is in'&&rd.s==='The one before is saved',rd);
  if(vp.touch) ok(N+'the Save sheet is closed (back to the design)',await pg.evaluate(()=>!document.querySelector('#sh-save.open')));
  ok(N+'the story before stays in Continue editing',!!d1&&await pg.evaluate(id=>!!localStorage.getItem('studio:draft:1stchoice:restock:'+id),d1),d1);
  await openSave();
  const r2=await row(); ok(N+'photo 2: "Then open photo 3 of 3"',!r2.hidden&&r2.txt==='Then open photo 3 of 3',r2);
  await press(); await pg.waitForFunction(k=>Studio.debug.S.photos[0].key!==k,k2,{timeout:6000}).catch(()=>{}); await pg.waitForTimeout(400);
  ok(N+'photo 3 opens: "Last photo: 3 of 3"',(await ready()).t==='Last photo: 3 of 3',await ready());
  await openSave();
  ok(N+'the last photo: no switch (nothing waits)',(await row()).hidden);
  const k3=await key(); const s3=await press(); await pg.waitForTimeout(1500);
  ok(N+'its save says it was the last and stays put',s3.got===1&&/last of your 3/.test(await pg.textContent('#doneTxt'))&&(await key())===k3,await pg.textContent('#doneTxt'));

  /* switched off */
  await quick(['pair.jpg','shelf.jpg']);
  await openSave();
  await tap('#qAutoRow'); await pg.waitForTimeout(200);
  ok(N+'switched off: kept on this device',await pg.evaluate(()=>localStorage.getItem('studio:qAuto')==='0'&&!document.getElementById('qAuto').checked));
  const k4=await key(); await press(); await pg.waitForTimeout(1600);
  const nx=await pg.evaluate(()=>{ const b=document.getElementById('queueNext'); return {hidden:b.hidden,txt:b.textContent.trim()}; });
  ok(N+'off: the save stays put with "Next photo (2 of 2)"',(await key())===k4&&!nx.hidden&&nx.txt==='Next photo (2 of 2)',nx);
  await pg.evaluate(()=>localStorage.removeItem('studio:qAuto'));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nqueue-auto: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
