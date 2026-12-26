/* What's New shows RELEASES (26 Dec 2026). Data: every version of the changelog is in exactly one release, no card is lost, every line is 12 words or fewer,
   every round has a WhatsApp message; check_releases.py and release.py refuse what breaks that. Page: hero + months + one row per release, one tap shows everything,
   a line opens its full note and pictures, Copy for team (with both fallbacks), filters, #r- and #v- links, 390 / 360 / 1280, light + dark, contrast, tap sizes.
   Run: BASE=http://127.0.0.1:8080/ node tests/releases.mjs */
import { chromium } from 'playwright';
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawnSync } from 'child_process';
import { md, rmd, vers, rels, cards, count, versions, releases } from './_releases.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', ROOT=new URL('..',import.meta.url).pathname, T0=Date.now();
const res=[]; const ok=(n,c,i)=>res.push((c?'PASS ':'FAIL ')+n+(c||i===undefined?'':' ('+(typeof i==='string'?i:JSON.stringify(i))+')'));
const words=t=>t.split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;

/* ================= the files ================= */
const py=(...a)=>{ const r=spawnSync('python3',a,{cwd:ROOT,encoding:'utf8'}); return {code:r.status,out:(r.stdout+r.stderr).trim()}; };
{ const r=py('studio-notes/check_releases.py'); ok('check_releases.py: the files are fine',r.code===0,r.out); }
{ const long=cards.filter(c=>words(c.line)>12); ok('every line is 12 words or fewer ('+cards.length+' lines)',!long.length,long.map(c=>c.version+' '+c.line)); }
ok('every version is in exactly one release',rels.flatMap(r=>r.vers).length===vers.length&&new Set(rels.flatMap(r=>r.vers)).size===vers.length);
ok('no release has more than 40 lines',rels.every(r=>r.cards.length<=40),rels.filter(r=>r.cards.length>40).map(r=>r.name));
{ const arch=path.join(ROOT,"_archive/whats-new (2026-12-26)/changelog.md"); if(fs.existsSync(arch)){ const old=versions(fs.readFileSync(arch,'utf8')), key=c=>c.version+'|'+c.title+'|'+c.type+'|'+c.note+'|'+c.shots, now=new Set(cards.map(key)), gone=old.flatMap(v=>v.cards).filter(c=>!now.has(key(c)));
  ok('nothing was lost: every old card is still there with its title, note and pictures',!gone.length,gone.slice(0,3).map(c=>c.version+' '+c.title)); } }
/* the check and the release helper refuse what would break the page (in a copy of the few files they touch) */
{ const T=fs.mkdtempSync(path.join(os.tmpdir(),'rel-')); for(const d of ['studio-notes','assets']) fs.mkdirSync(path.join(T,d)); for(const f of ['studio-notes/changelog.md','studio-notes/releases.md','studio-notes/check_releases.py','studio-notes/release.py','assets/studio.js','sw.js']) fs.copyFileSync(path.join(ROOT,f),path.join(T,f));
  const read=f=>fs.readFileSync(path.join(T,f),'utf8'), put=(f,t)=>fs.writeFileSync(path.join(T,f),t), run=(...a)=>{ const r=spawnSync('python3',['studio-notes/release.py',...a],{cwd:T,encoding:'utf8'}); return {code:r.status,out:r.stdout+r.stderr}; };
  const team='team:\n*Studio: a test*\n✨ One\n🧩 Two\n🔎 Three\n\nPlease test:\n- Save a design\n- Open it again\n', entry=l=>'Test.\n\n### '+l+'\ntype: fix\nA note.\n', before=read('studio-notes/changelog.md')+read('studio-notes/releases.md')+read('sw.js')+read('assets/studio.js');
  put('ok.md',entry('A small fix')); put('long.md',entry('One two three four five six seven eight nine ten eleven twelve thirteen words')); put('rel.md','## A test round\nid: test-round\nversions: {version}\nlead: Only a test.\n'+team);
  put('noteam.md','## A test round\nid: test-round\nversions: {version}\nlead: Only a test.\n'); put('twice.md','## A test round\nid: test-round\nversions: 0.1.0, {version}\nlead: Only a test.\n'+team); put('other.md','## A test round\nid: test-round\nversions: 0.1.0\nlead: Only a test.\n'+team);
  for(const [n,a,why] of [['a line over 12 words',['99.0.0','long.md'],/is 14 words/],['a round without a message',['99.0.0','ok.md','--release','noteam.md'],/needs its message/],['a version claimed twice',['99.0.0','ok.md','--release','twice.md'],/0\.1\.0 is in two releases/],['a release that leaves out its version',['99.0.0','ok.md','--release','other.md'],/does not include 99\.0\.0/]]){ const r=run(...a); ok('release.py refuses '+n,r.code!==0&&why.test(r.out),r.out.slice(0,300)); }
  ok('release.py writes nothing when it refuses',before===read('studio-notes/changelog.md')+read('studio-notes/releases.md')+read('sw.js')+read('assets/studio.js'));
  let r=run('99.0.0','ok.md'); ok('release.py: a small change joins the month\'s Small updates',r.code===0&&/Small updates/.test(r.out)&&releases(versions(read('studio-notes/changelog.md')),read('studio-notes/releases.md'))[0].small&&/VERSION='99\.0\.0'/.test(read('assets/studio.js'))&&/studio-v99-0-0/.test(read('sw.js')),r.out);
  r=run('99.1.0','ok.md','--release','rel.md'); ok('release.py: a round adds its release on top',r.code===0&&releases(versions(read('studio-notes/changelog.md')),read('studio-notes/releases.md'))[0].name==='A test round',r.out);
  put('rel2.md','## A test round\nid: test-round\nversions: 99.0.0–{version}\nlead: Only a test.\n'+team); r=run('99.2.0','ok.md','--release','rel2.md'); const now=releases(versions(read('studio-notes/changelog.md')),read('studio-notes/releases.md'));
  ok('release.py: the same id grows version by version, and takes its versions out of Small updates',r.code===0&&now[0].vers.length===3&&(read('studio-notes/releases.md').match(/^id: test-round$/gm)||[]).length===1,r.out);
  fs.rmSync(T,{recursive:true}); }

/* ================= the page ================= */
const b=await chromium.launch(); const errs=[];
async function mk(w,h,scheme,init){ const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:w<500,hasTouch:w<500,serviceWorkers:'block',colorScheme:scheme,reducedMotion:'reduce'}); await ctx.route(/fonts\.g/,r=>r.abort()); if(init) await ctx.addInitScript(init); const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e))); return pg; }
const open=async(pg,hash='')=>{ await pg.goto('about:blank'); await pg.goto(BASE+'whats-new.html'+hash); await pg.waitForSelector('.wn-latest .wn-line'); await pg.waitForTimeout(250); };
const keepCopy=()=>{ window.__c=[]; Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{ window.__c.push(t); }},configurable:true}); };
const wide=pg=>pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const NEED=[count('feature'),count('improve'),count('fix')];
for(const [w,h,scheme] of [[390,844,'light'],[390,844,'dark'],[360,740,'light'],[1280,800,'dark']]){
  const N=w+' '+scheme+': ', pg=await mk(w,h,scheme,keepCopy); await open(pg);
  const s=await pg.evaluate(()=>({H:document.documentElement.scrollHeight,words:document.querySelector('.wn-main').innerText.split(/\s+/).length,rows:[...document.querySelectorAll('.wn-rel')].map(r=>({id:r.id,name:r.querySelector('.wn-rn').textContent,month:r.closest('.wn-month').querySelector('.wn-mh').textContent,built:!!r.querySelector('.wn-line'),h:r.querySelector('.wn-rbtn').getBoundingClientRect().height,cut:[...r.querySelectorAll('.wn-rn,.wn-rlead,.wn-rmeta')].some(e=>e.scrollWidth>e.clientWidth+1)}))}));
  ok(N+'one hero and one row per release, in order, under its month',s.rows.length===rels.length-1&&rels.slice(1).every((r,i)=>s.rows[i].name===r.name&&s.rows[i].month===r.month),s.rows.length);
  ok(N+'rows are closed and empty, finger-sized, nothing cut off',s.rows.every(r=>!r.built&&r.h>=56&&!r.cut),s.rows.filter(r=>r.built||r.cut||r.h<56));
  if(w<500) ok(N+'the whole history fits in six and a half screens and under 900 words',s.H<h*6.5&&s.words<900,{H:s.H,words:s.words});
  ok(N+'the hero is the newest release: name, lead, every change',(await pg.textContent('.wn-latest .wn-name'))===rels[0].name&&(!rels[0].lead||(await pg.textContent('.wn-latest .wn-lead'))===rels[0].lead)&&await pg.locator('.wn-latest .wn-line').count()===rels[0].cards.length);
  /* one tap opens a release and shows everything: groups, one line each, versions, Copy for team */
  const big=rels.slice(1).reduce((a,r)=>r.cards.length>a.cards.length?r:a), row=pg.locator('#'+big.key); await row.locator('.wn-rbtn').click(); await pg.waitForTimeout(300);
  ok(N+'one tap opens "'+big.name+'" with all '+big.cards.length+' lines',await row.locator('.wn-line:visible').count()===big.cards.length&&await row.locator('[aria-expanded]').count()===1&&await row.locator('.wn-copy:visible').count()>=1&&/^Versions? \d/.test(await row.locator('.wn-vers').textContent()));
  await row.locator('.wn-rbtn').click(); await pg.waitForTimeout(300); ok(N+'a second tap closes it',!(await row.locator('.wn-line').first().isVisible()));
  /* everything open: every card once, in its release */
  await pg.evaluate(()=>document.querySelectorAll('.wn-rbtn').forEach(x=>x.click())); await pg.waitForTimeout(500);
  const all=await pg.evaluate(()=>[...document.querySelectorAll('.wn-latest,.wn-rel')].map(r=>({id:r.id,lines:[...r.querySelectorAll('.wn-line')].map(l=>l.dataset.v+'|'+l.dataset.type+'|'+l.querySelector('.wn-lt').textContent)})));
  const want=r=>r.cards.map(c=>c.version+'|'+c.type+'|'+c.line).sort().join('\n');
  ok(N+'all '+cards.length+' changes are shown, each in its own release',all.reduce((n,r)=>n+r.lines.length,0)===cards.length&&rels.every((r,i)=>all[i].lines.sort().join('\n')===want(r)));
  ok(N+'no sideways scroll with everything open',await wide(pg));
  const small=await pg.evaluate(()=>[...document.querySelectorAll('.wn-main button,.wn-main a,.top a')].filter(e=>e.getClientRects().length).map(e=>[e.className,Math.round(e.getBoundingClientRect().height)]).filter(x=>x[1]<44)); ok(N+'everything you tap is at least 44px high',!small.length,small.slice(0,4));
  ok(N+'one blue button (the hero\'s Copy for team)',await pg.locator('.wn-main .solid:visible').count()===1&&await pg.locator('.wn-latest .wn-copy.solid').count()===1);
  /* contrast of every kind of text on the page (AA) */
  const low=await pg.evaluate(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=1; const g=cv.getContext('2d',{willReadFrequently:true}), rgb=(...cs)=>{ g.clearRect(0,0,1,1); for(const c of cs){ g.fillStyle=c; g.fillRect(0,0,1,1); } return [...g.getImageData(0,0,1,1).data].slice(0,3); }, L=c=>{ const m=c.map(v=>{ v/=255; return v<=.03928?v/12.92:((v+.055)/1.055)**2.4; }); return .2126*m[0]+.7152*m[1]+.0722*m[2]; };
    return ['.wn-f[aria-pressed="true"]','.wn-f[aria-pressed="false"]','.wn-badge','.wn-date','.wn-name','.wn-lead','.wn-mh','.wn-rn','.wn-rlead','.wn-rmeta','.wn-gh','.wn-lt','.wn-vers','.wn-latest .wn-copy','.wn-rel .wn-copy','.wn-foot'].map(q=>{ const e=document.querySelector(q); if(!e) return null; const bgs=[]; for(let n=e;n;n=n.parentElement) bgs.unshift(getComputedStyle(n).backgroundColor); const bg=rgb(...bgs), fg=rgb(...bgs,getComputedStyle(e).color), a=L(bg), c=L(fg); return [q,+((Math.max(a,c)+.05)/(Math.min(a,c)+.05)).toFixed(2)]; }).filter(x=>x&&x[1]<4.5); }); ok(N+'every text reads at 4.5:1 or better',!low.length,low);
  /* filters: All / New / Improved / Fixed */
  ok(N+'one filter row that fits',(await pg.$$eval('.wn-f',l=>l.map(x=>x.textContent))).join()==='All,New,Improved,Fixed'&&await pg.$$eval('.wn-f',l=>l.every(x=>x.getBoundingClientRect().left>=0&&x.getBoundingClientRect().right<=innerWidth+1)));
  for(const [i,t] of ['feature','improve','fix'].entries()){ await pg.click('.wn-f[data-filter="'+t+'"]'); await pg.waitForTimeout(150); const got=await pg.$$eval('.wn-line',l=>l.filter(x=>x.getClientRects().length).map(x=>x.dataset.type)), shown=await pg.$$eval('.wn-latest,.wn-rel',l=>l.filter(x=>x.getClientRects().length).length), meta=await pg.$$eval('.wn-rel:not([hidden]) .wn-rmeta',l=>l.map(x=>x.textContent)), w1=['new','improved','fixed'][i];
    ok(N+t+' shows only its '+NEED[i]+' lines; releases without any are hidden; counts match',got.length===NEED[i]&&got.every(x=>x===t)&&shown===rels.filter(r=>r.cards.some(c=>c.type===t)).length&&meta.every(m=>new RegExp(' · \\d+ '+w1+'$').test(m)&&(m.match(/\d+ (new|improved|fixed)/g)||[]).length===1),{got:got.length,shown,meta:meta[0]}); }
  await pg.click('.wn-f[data-filter="all"]'); ok(N+'All brings everything back',await pg.$$eval('.wn-line',l=>l.filter(x=>x.getClientRects().length).length)===cards.length);
  /* a line opens the change in full */
  const pic=cards.filter(c=>c.shots.length===2&&c.note).at(-1), tap=async c=>{ const l=pg.locator('.wn-line[data-v="'+c.version+'"]').filter({hasText:c.line}).first(); await l.scrollIntoViewIfNeeded(); await l.locator('.wn-lb').click(); await pg.waitForTimeout(500); };
  await tap(pic); const d=await pg.evaluate(()=>{ const d=document.getElementById('wnDlg'),r=d.getBoundingClientRect(); return {open:d.open,t:document.getElementById('wnTitle').textContent,m:document.getElementById('wnMeta').textContent,n:document.querySelector('.wn-note')?.textContent,imgs:[...d.querySelectorAll('.wn-fig img')].map(i=>i.naturalWidth>0),fit:r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,x:document.getElementById('wnClose').getBoundingClientRect().height}; });
  ok(N+'a line opens its title, note, version, date and both pictures',d.open&&d.t===pic.title&&d.m.includes(pic.version)&&d.m.includes(vers.find(v=>v.version===pic.version).date)&&d.n===pic.note.replace(/\*\*/g,'')&&d.imgs.length===2&&d.imgs.every(Boolean)&&d.fit&&d.x>=44,d);
  await pg.goBack(); await pg.waitForTimeout(300); ok(N+'Back closes it and stays on the page',!(await pg.evaluate(()=>document.getElementById('wnDlg').open))&&/whats-new/.test(pg.url()));
  await tap(pic); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300); ok(N+'Escape closes it, and focus is back on the line',await pg.evaluate(v=>!document.getElementById('wnDlg').open&&document.activeElement.closest('.wn-line')?.dataset.v===v,pic.version));
  /* Copy for team: every release's own message */
  const btns=pg.locator('.wn-copy'), n=await btns.count(); await pg.evaluate(()=>{ document.querySelectorAll('.wn-copy').forEach(x=>x.click()); }); await pg.waitForTimeout(200); const got=await pg.evaluate(()=>window.__c);
  ok(N+'Copy for team gives each release its message',n>=rels.length&&rels.every(r=>r.small?got.some(t=>/^\*Studio: small updates/.test(t)&&/Please test:\n- /.test(t)&&t.includes(r.cards.find(c=>c.type==='feature')?.line||r.cards[0].line)):got.includes(r.team)),got.length);
  ok(N+'and says so',await btns.first().textContent()==='Copied'&&/Copied/.test(await pg.textContent('#wnStatus'))); await pg.waitForTimeout(2500); ok(N+'then the button is itself again',await btns.first().textContent()==='Copy for team');
  /* links */
  const rr=rels[Math.min(9,rels.length-1)]; await open(pg,'#'+rr.key); await pg.waitForTimeout(500); ok(N+'#'+rr.key+' opens that release at the top',await pg.evaluate(id=>{ const e=document.getElementById(id),r=e.getBoundingClientRect(); return e.classList.contains('is-open')&&r.top>=60&&r.top<110; },rr.key));
  for(const v of [vers[vers.length-1].version,'3.0.0',vers[0].version]){ await open(pg,'#v-'+v); await pg.waitForTimeout(500); const own=rels.find(r=>r.vers.includes(v)); const g=await pg.evaluate(v=>{ const m=[...document.querySelectorAll('.wn-line.is-mark')],r=m[0]&&m[0].getBoundingClientRect(); return {n:m.length,same:m.every(x=>x.dataset.v===v),name:m[0]&&(m[0].closest('.wn-rel,.wn-latest').querySelector('.wn-rn,.wn-name').textContent),seen:!!r&&r.top>=0&&r.bottom<=innerHeight}; },v);
    ok(N+'#v-'+v+' opens its release and marks its lines',g.n===vers.find(x=>x.version===v).cards.length&&g.same&&g.name===own.name&&g.seen,g); }
  await pg.context().close(); }

/* ---------- the clipboard says no ---------- */
{ const pg=await mk(390,844,'light',()=>{ Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{ throw new Error('no'); }},configurable:true}); document.execCommand=c=>{ window.__old=document.activeElement.value; return true; }; }); await open(pg); await pg.tap('.wn-latest .wn-copy'); await pg.waitForTimeout(200);
  ok('clipboard blocked: the older way copies the same message',await pg.evaluate(()=>window.__old)===rels[0].team&&await pg.textContent('.wn-latest .wn-copy')==='Copied'); await pg.context().close(); }
{ const pg=await mk(390,844,'dark',()=>{ Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}); document.execCommand=()=>false; }); await open(pg); await pg.tap('.wn-latest .wn-copy'); await pg.waitForTimeout(500);
  ok('both blocked: the message opens, selected, to copy by hand',await pg.evaluate(()=>{ const t=document.querySelector('#wnDlg[open] textarea'); return t&&t.value.slice(t.selectionStart,t.selectionEnd); })===rels[0].team); await pg.context().close(); }

/* ---------- other data: an Arabic message, a version nobody claims, no releases.md ---------- */
const serve=async(pg,log,rel)=>{ await pg.route(/changelog\.md/,r=>r.fulfill({contentType:'text/plain; charset=utf-8',body:log})); await pg.route(/releases\.md/,r=>rel===null?r.fulfill({status:404}):r.fulfill({contentType:'text/plain; charset=utf-8',body:rel})); };
{ const pg=await mk(390,844,'light',keepCopy); const first=rmd.split(/^(?=## )/m)[1]; await serve(pg,'# x\n\n## 99.0.0 · 2 Jan 2027\nA test.\n\n### A brand new thing\ntype: feature\nMore about it.\n\n'+md.slice(md.indexOf('\n## ')+1),rmd.replace(first,first.trimEnd()+'\nteam-ar:\n*ستوديو*\n✨ سطر\n🧩 سطر\n🔎 سطر\n\n- جرب\n- جرب\n\n')); await open(pg);
  const a=await pg.evaluate(()=>({hero:document.querySelector('.wn-latest .wn-name').textContent,id:document.querySelector('.wn-latest').id,row:document.querySelector('.wn-rel .wn-rn').textContent,m:document.querySelector('.wn-mh').textContent}));
  ok('a version nobody claims shows as Small updates of its month',a.hero==='Small updates · January 2027'&&a.id==='r-small-2027-01'&&a.row===rels[0].name&&a.m===rels[0].month,a);
  await pg.tap('.wn-latest .wn-copy'); await pg.waitForTimeout(100); ok('and has a message made from its lines',/^\*Studio: small updates, January\*\n✨ A brand new thing\n\nPlease test:\n- /.test((await pg.evaluate(()=>window.__c))[0]));
  await pg.tap('.wn-rel .wn-rbtn'); await pg.waitForTimeout(300); const two=pg.locator('.wn-rel').first().locator('.wn-copy'); ok('an Arabic message gets its own quiet button',await two.count()===2&&await two.nth(1).textContent()==='Copy in Arabic'&&!(await two.nth(1).getAttribute('class')).includes('solid')); await two.nth(1).tap(); await pg.waitForTimeout(100); ok('which copies the Arabic text',(await pg.evaluate(()=>window.__c)).at(-1).startsWith('*ستوديو*')); await pg.context().close(); }
{ const pg=await mk(390,844,'light'); await serve(pg,md,null); await open(pg); await pg.evaluate(()=>document.querySelectorAll('.wn-rbtn').forEach(x=>x.click())); await pg.waitForTimeout(300); ok('without releases.md every change still shows, month by month',await pg.locator('.wn-line').count()===cards.length&&/^Small updates/.test(await pg.textContent('.wn-name'))); await pg.context().close(); }
await b.close();
ok('no page errors',!errs.length,errs.join(' | '));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log((f?f+' failed':'all pass')+', '+res.length+' checks, '+Math.round((Date.now()-T0)/1000)+' s'); process.exit(f?1:0);
