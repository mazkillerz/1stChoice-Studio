/* Studio 0.1.0 checks (What's New part rewritten for the grouped page): Quick start on the hub (photo first, via the camera button on a tool row; the tool opens with it in, as a new draft),
   the What's New page (releases: open hero card, one-tap rows, the pop-up with note and screenshots; error state) and its badge on the hub.
   Run like tests/full.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
import { md, vers, rels, count } from './_releases.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const S=new URL('../brands/1stchoice/samples/',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i?' ('+i+')':'')); };

/* ---- the What's New page: what must hold for any release (tests/releases.mjs checks the data, every release, copying and links in depth) ---- */
const noOverflow=pg=>pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
async function wnChecks(pg,tag){
  const q=sel=>pg.locator(sel), N=rels[0];
  ok(tag+': the hero shows "Latest", its date and its name',(await pg.textContent('.wn-latest .wn-badge'))==='Latest'&&(await pg.textContent('.wn-latest .wn-date')).endsWith(vers[0].date)&&(await pg.textContent('.wn-latest .wn-name')).startsWith(N.name));
  ok(tag+': hero is under the chips, full width',await pg.evaluate(()=>{ const h=document.querySelector('.wn-latest').getBoundingClientRect(),c=document.querySelector('.wn-filters').getBoundingClientRect(); return h.top>=c.bottom-1&&h.width>Math.min(innerWidth,720)*.85; }));
  ok(tag+': hero lists every change of the newest release',await q('.wn-latest .wn-line').count()===N.cards.length,N.cards.length+' lines');
  for(const [t,label] of [['feature','New'],['improve','Improved'],['fix','Fixed']]){
    const want=count(t,N.cards), has=await q('.wn-latest .wn-grp[data-type="'+t+'"]').count();
    ok(tag+': group '+label+' '+(want?'has '+want+' lines':'is absent when empty'),want?(has===1&&await q('.wn-latest .wn-grp[data-type="'+t+'"] .wn-line').count()===want&&(await pg.textContent('.wn-latest .wn-grp[data-type="'+t+'"] .wn-gh'))===label&&await q('.wn-latest .wn-grp[data-type="'+t+'"] .wn-gi svg').count()===1):has===0);
  }
  ok(tag+': the newest release is open: every line is visible',await pg.$$eval('.wn-latest .wn-line',l=>l.every(x=>x.getBoundingClientRect().height>=44)));
  ok(tag+': every card type in the changelog is known',[...md.matchAll(/^type:\s*(\S+)/gmi)].every(m=>['feature','improve','design','fix','new','features','fixes','fixed','improved','improvement','simplify','polish'].includes(m[1].toLowerCase())));
  ok(tag+': no blocks, no nested expanders, no Jump to bar, no All versions sheet',await pg.evaluate(()=>!document.querySelector('.wn-block,.wn-bbtn,.wn-lbtn,details,summary,.wn-line [aria-expanded],.wn-latest [aria-expanded],.wn-jump,.wn-jc,.wn-sheet,#wnMore')));
  /* older releases: one row each, closed, built on the first open */
  const rows=q('.wn-rel');
  ok(tag+': every older release is one row ('+(rels.length-1)+')',await rows.count()===rels.length-1&&await pg.$$eval('.wn-rel',l=>l.every(x=>!x.hidden)));
  ok(tag+': rows are closed by default, finger-sized, and hold no body and no pictures yet',await pg.$$eval('.wn-rbtn',l=>l.every(b=>b.getAttribute('aria-expanded')==='false'&&b.getBoundingClientRect().height>=56))&&await pg.$$eval('.wn-xi',l=>l.every(x=>!x.firstChild)));
  const R=rels.slice(1).find(r=>r.cards.some(c=>c.shots.length)), row=q('.wn-rel').nth(rels.indexOf(R)-1), rb=row.locator('.wn-rbtn');
  ok(tag+': a row shows its name, one lead line, date and small counts',await row.locator('.wn-rn').textContent()===R.name&&await row.locator('.wn-rlead').count()===1&&(await row.locator('.wn-rmeta').textContent()).split(' · ').length===1+['feature','improve','fix'].filter(t=>count(t,R.cards)).length);
  await row.scrollIntoViewIfNeeded(); await rb.click(); await pg.waitForTimeout(400);
  ok(tag+': ONE tap opens an older release and shows every change',await rb.getAttribute('aria-expanded')==='true'&&await row.locator('.wn-line:visible').count()===R.cards.length&&await row.locator('.wn-gi svg').count()>=1);
  ok(tag+': an open release has no nested expander (only its own row button)',await row.locator('[aria-expanded]').count()===1);
  ok(tag+': opening a row downloads no pictures',await pg.$$eval('.wn-rel img',l=>l.length)===0);
  /* the full note and the pictures are one tap away */
  const C=R.cards.find(c=>c.shots.length); await row.locator('.wn-line').filter({hasText:C.line}).first().locator('.wn-lb').click(); await pg.waitForTimeout(700);
  ok(tag+': a line opens its full note with all its pictures loaded',await pg.evaluate(n=>{ const d=document.getElementById('wnDlg'), i=[...d.querySelectorAll('.wn-fig img')]; return d.open&&i.length===n&&i.every(x=>x.complete&&x.naturalWidth>0); },C.shots.length)&&(await pg.textContent('#wnTitle'))===C.title);
  /* 2.99.0: no picture line leaks into a note */
  ok(tag+': no picture path, type or short line shows as text',await pg.$$eval('.wn-note,.wn-lt',l=>l.every(x=>!/whatsnew\/|(^|\s)(before|after|short|type):/i.test(x.textContent))));
  ok(tag+': lines and notes are dir=auto',await pg.$$eval('.wn-lt,.wn-note',l=>l.length>0&&l.every(x=>x.getAttribute('dir')==='auto')));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); ok(tag+': Escape closes it',await pg.evaluate(()=>!document.getElementById('wnDlg').open));
  await rb.click(); await pg.waitForTimeout(400);
  ok(tag+': tapping the row again closes it',await rb.getAttribute('aria-expanded')==='false'&&!(await row.locator('.wn-line').first().isVisible()));
  await rb.click(); await pg.waitForTimeout(300);
  ok(tag+': reopening keeps the body (built once)',await row.locator('.wn-line').count()===R.cards.length);
  ok(tag+': no sideways scroll with a release open',await noOverflow(pg));
  ok(tag+': filter chips are finger-sized buttons that all fit',await pg.$$eval('.wn-f',l=>l.length===4&&l.every(b=>b.getBoundingClientRect().height>=48&&b.hasAttribute('aria-pressed')&&b.getBoundingClientRect().right<=innerWidth+1)));
}
const b=await chromium.launch(); const errs=[];
for(const vp of [{name:'phone',width:390,height:844,touch:true},{name:'desktop',width:1280,height:800}]){
  const ctx=await b.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:2,isMobile:!!vp.touch,hasTouch:!!vp.touch,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort());
  await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(vp.name+': '+e));
  const real=()=>pg.evaluate(()=>Studio.debug.S.photos.filter(p=>p.img&&!p.sample).length);
  /* since 0.6.0 Start from a photo shows pinned tools only: pin the three photo-first tools (what a phone that used Studio before gets) */
  await pg.goto(BASE+'index.html'); await pg.evaluate(()=>{ localStorage.clear(); localStorage.setItem('studio:pins','["restock","photo-story","collage"]'); }); await pg.reload(); await pg.waitForTimeout(800);
  /* 0.7.0: no Start-from-a-photo block; each pinned photo-first tool row has a camera button */
  ok(vp.name+': the photo-first rows have a camera button, Restock first',!(await pg.$('#quickSec'))&&(await pg.$$eval('#toolGrid .tool-item.has-cam .row-cam input[data-quick]',l=>l.map(x=>x.dataset.quick))).join(',')==='restock,photo-story,collage');
  const tb=await pg.$$eval('#toolGrid .row-cam',l=>l.every(x=>x.offsetHeight>=44&&x.offsetWidth>=44&&x.getBoundingClientRect().right<=innerWidth+1));   /* bsr-home: shown on keyboard focus, full size then */
  ok(vp.name+': the camera buttons are finger-sized and fit the screen',tb);
  ok(vp.name+': What\'s New dot shows for a new version',await pg.evaluate(()=>document.getElementById('wnBtn').classList.contains('has-new')));
  const setNew=async()=>{ await pg.click('#setBtn'); await pg.waitForSelector('dialog[open] [data-set="g:about"]'); const r=await pg.$eval('dialog[open] [data-set="g:about"]',b=>{ const e=b.querySelector('.set-end'); return e?e.textContent.trim():''; }); await pg.click('dialog[open] [data-x]'); await pg.waitForTimeout(300); return r; };   // 2.99.0
  ok(vp.name+': Settings → What\'s new says New for a new version',await setNew()==='New');
  await Promise.all([pg.waitForURL(/restock\.html/),pg.setInputFiles('input[data-quick="restock"]',S+'pair.jpg')]); await pg.waitForTimeout(2500);
  ok(vp.name+': Restock opens with the photo in',await real()===1);
  ok(vp.name+': it is a new draft, no old-draft banner',!!(await pg.evaluate(()=>Studio.debug.draftId()))&&!(await pg.isVisible('#draftBar')));
  await pg.reload(); await pg.waitForTimeout(2000);
  ok(vp.name+': reload keeps the photo (draft saved)',await real()===1);
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(500);
  await Promise.all([pg.waitForURL(/collage\.html/),pg.setInputFiles('input[data-quick="collage"]',[S+'pair.jpg',S+'hand.jpg',S+'shelf.jpg'])]); await pg.waitForTimeout(3000);
  ok(vp.name+': Collage takes 3 photos and sets 3 boxes',await real()===3&&await pg.evaluate(()=>Studio.debug.S.count)===3);
  await pg.goto(BASE+'tools/restock.html?quick=1'); await pg.waitForTimeout(1500);
  ok(vp.name+': ?quick=1 with nothing waiting is harmless',await real()===0&&!/quick/.test(pg.url()));
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(600);
  ok(vp.name+': both quick drafts are in Continue editing',await pg.locator('.ccard').count()===2);
  /* ---- What's New page (expected numbers come from the changelog itself) ---- */
  const cerr=[]; const onCon=m=>{ if(m.type()==='error'&&!/fonts\.g/.test(m.location().url||''))cerr.push(m.text()+' '+(m.location().url||'')); }; pg.on('console',onCon);
  await pg.click('#wnBtn'); await pg.waitForURL(/whats-new/); await pg.waitForSelector('.wn-latest .wn-line'); await pg.waitForTimeout(700);
  for(const theme of ['light','dark']){
    await pg.emulateMedia({colorScheme:theme,reducedMotion:'reduce'}); await pg.goto(BASE+'whats-new.html'); await pg.waitForSelector('.wn-latest .wn-line'); await pg.waitForTimeout(500);
    await wnChecks(pg,vp.name+' '+theme);
  }
  await pg.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
  ok(vp.name+': seen version is saved (the dot on the hub goes away)',await pg.evaluate(()=>localStorage.getItem('studio:seenVersion'))===JSON.stringify(vers[0].version));
  pg.off('console',onCon); ok(vp.name+': What\'s New has no console errors',!cerr.length,cerr.join(' | '));
  await pg.goto(BASE+'index.html'); await pg.waitForTimeout(500);
  ok(vp.name+': dot is gone after reading',!(await pg.evaluate(()=>document.getElementById('wnBtn').classList.contains('has-new'))));
  ok(vp.name+': Settings → What\'s new: no New after reading',await setNew()==='');
  { const old=vers[vers.length-1].version; await pg.goto(BASE+'whats-new.html#v-'+old); await pg.waitForSelector('.wn-latest .wn-line'); await pg.waitForTimeout(900);
    ok(vp.name+': a link to an old version opens its release and marks its lines',await pg.evaluate(v=>{ const l=[...document.querySelectorAll('.wn-line.is-mark')]; return l.length>0&&l.every(x=>x.dataset.v===v&&x.closest('.wn-rel').classList.contains('is-open')); },old)); }
  await pg.route(/changelog\.md/,r=>r.abort()); await pg.goto(BASE+'whats-new.html'); await pg.waitForTimeout(800);
  ok(vp.name+': offline changelog shows a friendly error with Retry',await pg.isVisible('.wn-err button'));
  await ctx.close();
}

{ const ctx=await b.newContext({viewport:{width:360,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'}); const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push('360: '+e));
  for(const theme of ['light','dark']){ await pg.emulateMedia({colorScheme:theme}); await pg.goto(BASE+'whats-new.html'); await pg.waitForSelector('.wn-latest .wn-line'); await pg.waitForTimeout(500);
    await pg.evaluate(()=>{ document.querySelectorAll('.wn-rbtn').forEach(b=>b.click()); }); await pg.waitForTimeout(500);
    ok('360 '+theme+': filter chips fit',await pg.evaluate(()=>[...document.querySelectorAll('.wn-f')].every(b=>b.getBoundingClientRect().right<=innerWidth+1&&b.getBoundingClientRect().left>=0)));
    ok('360 '+theme+': no sideways scroll, even with every release open',await noOverflow(pg)); }
  await ctx.close(); }
await b.close();
ok('no page errors',!errs.length,errs.join(' | '));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(f?f+' failed':'all pass'); process.exit(f?1:0);
