/* bc-hub: the hub's calm look. 1 line icons, one per tool, the same everywhere · 2 Series on Home, not on Templates · 3 Templates: title, one chip row, grid ·
   4 one Filter button (many tags) on Saved, Templates, Create + search by tag · 5 every page header: nothing under a button, nothing cut, no visible line where the header ends.
   Run: BASE=http://127.0.0.1:8080/ node tests/bc-hub.mjs   (PART=ui | heads | heads-390 | heads-360 | heads-1280; by itself this file runs ui, the headers run as bc-hub-h1/h2/h3; SHOTS=dir keeps the header pictures) */
import { chromium } from 'playwright';
import fs from 'fs';
import { TPL, SAVED, CREATE, openSheet, closeSheet, listTags, pickTags } from './_tagsheet.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', PART=process.env.PART||'ui', SHOTS=process.env.SHOTS;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let bad=0, n=0; const errs=[];
const ok=(t,c,i)=>{ n++; if(!c) bad++; if(!c||!process.env.QUIET) console.log((c?'PASS ':'FAIL ')+t+(c||i===undefined?'':' '+JSON.stringify(i).slice(0,700))); };
const blk=async(t,f)=>{ try{ await f(); }catch(e){ ok(t,false,String(e.message||e).split('\n').slice(0,3).join(' | ')); } };
const until=(pg,f,a)=>pg.waitForFunction(f,a,{timeout:9000}).then(()=>true,()=>false);
const pic=t=>'data:image/jpeg;base64,'+fs.readFileSync(new URL('../assets/thumbs/1stchoice/'+t+'-sm.jpg',import.meta.url)).toString('base64');
const mon=k=>{ const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()+k); return d.toLocaleDateString('en-GB',{month:'long',year:'numeric'}); };
const NOW=mon(0), OLD=mon(-1), OLDER=mon(-2);
const TG=[NOW,OLD,OLDER,'Shelf talk','beta launch','عروض','summer','رمضان','Passion'], FO=['Restock','Posts','Stories','Offers','Highlights'], TO=['restock','offer','photo-story','collage','carousel'];
function seed(){ const db={designs:{},files:{},cols:{},wip:[]}; FO.forEach(c=>db.cols[c]={id:c,name:c,brand:'1stchoice'});
  for(let i=0;i<24;i++){ const t=TO[i%5], id='d'+i, th='1stchoice/'+id+'/thumb.jpg', at=new Date(Date.now()-i*72e6).toISOString(); db.files[th]=pic(t);
    db.designs[id]={id,brand:'1stchoice',tool:t,name:t+' '+i,kind:i%6===5?'template':'design',tags:[TG[i%9],TG[(i*2+1)%9]],recipe:{photoPaths:[]},thumb_path:th,cols:[FO[i%5]],updated_at:at,created_at:at}; }
  db.series=[{id:'s1',brand:'1stchoice',name:'Shelf talk',folder:'Posts',sections:[],asset_refs:[],caption:{},sort:1,created_at:'2026-12-01'}]; return db; }
const SEED=JSON.stringify(JSON.stringify(seed()));
const b=await chromium.launch();
async function mk(w,dark,safe){ const ph=w<500, ctx=await b.newContext({serviceWorkers:'block',viewport:{width:w,height:ph?844:800},colorScheme:dark?'dark':'light',isMobile:ph,hasTouch:ph});
  await ctx.route(/supabase\.co|googleapis|gstatic/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:`try{ localStorage.setItem('studio:welcome','1'); localStorage.setItem('studio:who',JSON.stringify({name:'Tester'})); localStorage.setItem('studio:who:asked','1'); if(!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',${SEED}); }catch(_){}
    ${safe?"document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('--safe-t','47px'));":''}`});
  const pg=await ctx.newPage(); pg.setDefaultTimeout(12000); pg.on('pageerror',e=>errs.push(w+(dark?' dark ':' light ')+e.message)); pg.phone=ph; return pg; }
const press=(pg,s)=>pg.locator(s).first().click();
const calm=pg=>pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&a.effect&&isFinite(a.effect.getComputedTiming().endTime)),null,{timeout:5000}).catch(()=>{});
let hop=0; const hub=async(pg,h,sel)=>{ await pg.goto(BASE+'index.html?o='+(++hop)+(h||'')); await pg.waitForSelector(sel); await calm(pg); };

/* ================= 1 to 4: the parts ================= */
if(PART==='ui'){
 for(const dark of [false,true]) await blk('icons '+(dark?'dark':'light'),async()=>{ const N=(dark?'dark':'light')+': ', pg=await mk(390,dark);
  await hub(pg,'','#toolGrid .tool-item'); 
  const tiles=await pg.$$eval('#toolGrid .tool-item',l=>l.map(e=>{ const i=e.querySelector('.tl-ic'), s=i&&i.querySelector('svg'), c=i&&getComputedStyle(i); return {id:e.dataset.id,img:!!e.querySelector('.tile-ic img'),svg:s&&s.innerHTML,box:s&&s.getAttribute('viewBox'),sw:s&&getComputedStyle(s).strokeWidth,bg:c&&c.backgroundColor,fg:c&&c.color}; }));
  ok(N+'Home: every tool tile is a line icon, no picture',tiles.length>=3&&tiles.every(t=>t.svg&&!t.img),tiles.map(t=>[t.id,!!t.svg,t.img]));
  ok(N+'one 24 grid, one stroke width',tiles.every(t=>t.box==='0 0 24 24')&&new Set(tiles.map(t=>t.sw)).size===1,tiles.map(t=>[t.id,t.box,t.sw]));
  await press(pg,'#allTools'); await pg.waitForSelector('dialog[open] .lib-row');
  const all=await pg.$$eval('dialog[open] .lib-row',l=>l.map(r=>{ const i=r.querySelector('.tl-ic'); if(!i) return {id:r.dataset.id||r.textContent.trim().slice(0,14)}; const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}), px=v=>{ c.clearRect(0,0,1,1); c.fillStyle=v; c.fillRect(0,0,1,1); return [...c.getImageData(0,0,1,1).data]; }, L=p=>{ const f=p.slice(0,3).map(x=>{ x/=255; return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4); }); return .2126*f[0]+.7152*f[1]+.0722*f[2]; };
    const s=getComputedStyle(i), A=L(px(s.color)), B=L(px(s.backgroundColor)); return {id:i.dataset.tool,svg:i.querySelector('svg').innerHTML,bg:px(s.backgroundColor).join(),cr:(Math.max(A,B)+.05)/(Math.min(A,B)+.05)}; }));
  ok(N+'All tools: every tool has its icon, no two alike, each on its own colour',all.length>=12&&all.every(t=>t.svg)&&new Set(all.map(t=>t.svg)).size===all.length&&new Set(all.map(t=>t.bg)).size===all.length,all.map(t=>[t.id,!!t.svg,t.bg]));
  ok(N+'icon contrast ≥ 4.5',all.every(t=>t.cr>=4.5),all.map(t=>[t.id,t.cr&&t.cr.toFixed(1)]));
  const by=Object.fromEntries(all.map(t=>[t.id,t.svg])); ok(N+'Home and All tools use the same icon',tiles.every(t=>t.svg&&by[t.id]===t.svg));
  await pg.keyboard.press('Escape'); await until(pg,()=>!document.querySelector('dialog[open]')); await press(pg,'#fab'); await pg.waitForSelector('.fab-menu .fab-item');
  const fab=await pg.$$eval('.fab-menu .fab-item:has([data-quick])',l=>l.map(e=>{ const i=e.querySelector('.tl-ic'); return i?[i.dataset.tool,i.querySelector('svg').innerHTML]:null; }));
  ok(N+'the + menu too',fab.length>=3&&fab.every(f=>f&&by[f[0]]===f[1]),fab.map(f=>f&&f[0]));
  if(!dark){ await pg.keyboard.press('Escape'); await press(pg,'#uq'); await pg.fill('#uq','collage'); await pg.waitForSelector('.us-ic');
    ok('search: the tool result too',await until(pg,s=>[...document.querySelectorAll('.us-ic .tl-ic[data-tool="collage"] svg')].some(e=>e.innerHTML===s),by.collage)); }
  await pg.context().close(); });

 await blk('series + templates page',async()=>{ const pg=await mk(390,false); await hub(pg,'','#toolGrid .tool-item');
  const s=await pg.$$eval('#serBtn',l=>l.map(e=>({t:e.textContent.trim(),h:e.getBoundingClientRect().height,near:Math.abs(e.getBoundingClientRect().bottom-document.getElementById('toolTiles').getBoundingClientRect().top)})));
  ok('Home has one Series button by the tools, ≥ 44px',s.length===1&&s[0].t==='Series'&&s[0].h>=44&&s[0].near<60,s);
  if(s.length){ await press(pg,'#serBtn'); ok('it opens the Series page',await until(pg,()=>location.hash.startsWith('#series')&&!!document.querySelector('#seriesView .ser-card'))); await pg.goBack(); ok('Back returns Home',await until(pg,()=>!!document.getElementById('toolTiles').offsetParent)); }
  await hub(pg,'#templates','.tp-sec .tp-card');
  const t=await pg.evaluate(()=>{ const v=document.getElementById('templatesView'); return {rows:v.querySelectorAll('.tp-chips,.chips').length,series:/Series/.test(v.querySelector('.tp-head').textContent)||!!v.querySelector('[data-ser],#tplSeries'),p:v.querySelectorAll('.tp-head p').length,head:v.querySelector('.tp-head').innerText.replace(/\s+/g,' ').trim(),y:v.querySelector('.tp-card').getBoundingClientRect().top}; });
  ok('Templates: the title and Filter only, one chip row, no Series row; the first card is near the top',t.rows===1&&!t.series&&!t.p&&t.head==='Templates Filter'&&t.y<240,t);
  ok('the chip row scrolls: the last folder can be seen whole',await pg.evaluate(()=>{ const r=document.querySelector('.tp-chips'); r.scrollLeft=9999; const c=[...r.querySelectorAll('.tp-chip')].pop().getBoundingClientRect(); return c.right<=innerWidth&&c.left>=0; }));
  const kit=await pg.evaluate(()=>Studio.folders.LIST||Studio.folders.list||(window.BRAND&&BRAND.folders)||null), tc=await pg.$$eval('.tp-chip',l=>l.map(c=>c.dataset.id).filter(x=>x!=='all'));
  await hub(pg,'#saved','#savedGrid .sv-card'); const sc=await pg.$$eval('#colChips .chip.col',l=>l.map(c=>c.dataset.f.replace(/^f:/,'')));
  const ORD=['Stories','Posts','Restock','Occasions','Collabs','Games'], inOrd=l=>l.map(x=>ORD.indexOf(x)).every((v,i,a)=>!i||v>a[i-1]);
  ok('folders keep the kit\'s order on Templates and Saved',tc.length>2&&sc.length>1&&inOrd(tc)&&inOrd(sc),{tc,sc});
  await pg.context().close(); });

 await blk('filter: Saved',async()=>{ const pg=await mk(390,false); await hub(pg,'#saved','#savedGrid .sv-card');
  const row=await pg.evaluate(()=>{ const f=document.getElementById('tagBtn'), s=document.getElementById('sortBtn'); if(!f) return null; const a=f.getBoundingClientRect(), c=s.getBoundingClientRect(); return {same:Math.abs(a.top-c.top)<2,gap:c.left-a.right,h:a.height,t:f.textContent.trim()}; });
  ok('Filter sits next to Sort, ≥ 44px; no tag chip row',row&&row.same&&row.gap>=0&&row.gap<16&&row.h>=44&&row.t==='Filter'&&!(await pg.$('#tagChips')),row);
  const l=await listTags(pg,SAVED), now=l.filter(x=>!x.past).map(x=>x.t), past=l.filter(x=>x.past).map(x=>x.t);
  ok('the sheet: this month, A to Z, then Arabic; ended months under Past, newest first',JSON.stringify(now)===JSON.stringify([NOW,'beta launch','Highlights','Offers','Passion','Shelf talk','summer','رمضان','عروض'])&&JSON.stringify(past)===JSON.stringify([OLD,OLDER]),{now,past});
  ok('chips ≥ 44px, with counts',l.filter(x=>!x.past).every(x=>x.h>=44&&x.n>0));
  const D=Object.values(seed().designs).filter(d=>d.kind==='design'), want=(mo,o)=>D.filter(d=>(!mo.length||mo.some(t=>d.tags.includes(t)))&&(!o.length||o.some(t=>d.tags.includes(t)))).length;
  const cards=()=>pg.$$eval('#savedGrid .sv-card',l=>l.length);
  await openSheet(pg,SAVED); await press(pg,'dialog.tf-dlg [data-t="Shelf talk"]'); await press(pg,'dialog.tf-dlg [data-t="Passion"]');
  const W=want([],['Shelf talk','Passion']); ok('the button counts what will show',(await pg.textContent('dialog.tf-dlg [data-ok]')).trim()==='Show '+W+' designs',[W,await pg.textContent('dialog.tf-dlg [data-ok]')]);
  await closeSheet(pg); ok('two tags together: a design with either shows',await until(pg,W=>document.querySelectorAll('#savedGrid .sv-card').length===W,W),[W,await cards()]);
  ok('the button carries the count, a small line says what is filtered',(await pg.textContent('#tagBtn .tf-n'))==='2'&&/Shelf talk/.test(await pg.textContent('#tagLine .tf-what'))&&/Passion/.test(await pg.textContent('#tagLine .tf-what'))&&(await pg.$eval('#tagLine .tf-x',e=>Math.min(e.offsetWidth,e.offsetHeight)))>=44);
  await pickTags(pg,SAVED,[NOW,'beta launch']); const W2=want([NOW],['beta launch']); ok('a month and a tag narrow each other',W2>0&&W2<want([NOW],[])&&await until(pg,W=>document.querySelectorAll('#savedGrid .sv-card').length===W,W2),[W2,await cards()]);
  await press(pg,'#tagLine .tf-x'); ok('× on the line clears it all',await until(pg,()=>!document.querySelector('#tagBtn .tf-n')&&document.getElementById('tagLine').hidden)&&await cards()===D.length,await cards());
  await openSheet(pg,SAVED); await press(pg,'dialog.tf-dlg [data-t="summer"]'); await pg.goBack(); ok('phone Back closes the sheet, stays on Saved and keeps the choice',await until(pg,()=>!document.querySelector('dialog[open]')&&location.hash==='#saved'&&document.querySelector('#tagBtn .tf-n')));
  await pg.reload(); await pg.waitForSelector('#savedGrid .sv-card'); ok('a reload keeps the filter',await until(pg,()=>/summer/.test((document.querySelector('#tagLine .tf-what')||{textContent:''}).textContent)));
  await press(pg,'#colChips [data-f="all"]'); ok('All, tapped again, takes the tags off',await until(pg,()=>document.getElementById('tagLine').hidden)); await pickTags(pg,SAVED,['summer']);
  await openSheet(pg,SAVED); await press(pg,'dialog.tf-dlg [data-clear]'); await closeSheet(pg); ok('Clear in the sheet',await until(pg,()=>document.getElementById('tagLine').hidden));
  await pg.context().close(); });

 await blk('filter: Templates, search, Create',async()=>{ const pg=await mk(390,false); await hub(pg,'#templates','.tp-sec .tp-card');
  await pickTags(pg,TPL,['Got Talent','GTA VI']); ok('Templates: many tags at once, a flat grid',await until(pg,()=>document.querySelectorAll('.tp-body .tp-card').length===17&&!document.querySelector('.tp-body .tp-sec')),await pg.$$eval('.tp-body .tp-card',l=>l.length));
  ok('its badge and line',(await pg.textContent('.tp-head .tf-n'))==='2'&&/Got Talent · GTA VI/.test(await pg.textContent('.tp .tf-what')));
  await hub(pg,'','#toolGrid .tool-item'); await press(pg,'#uq'); await pg.fill('#uq','got talent');
  const hit=pg.locator('.us-row,[role="option"],.us-item').filter({hasText:/Tag · \d+ templates/}).first(); await hit.waitFor(); await hit.click();
  ok('search finds a template tag and opens Templates filtered by it',await until(pg,()=>!document.getElementById('templatesView').hidden&&(document.querySelector('.tp .tf-what')||{textContent:''}).textContent.trim()==='Got Talent'&&document.querySelectorAll('.tp-body .tp-card').length===13));
  await hub(pg,'','#toolGrid .tool-item'); await press(pg,'#uq'); await pg.fill('#uq','Magazine cover story'); await pg.waitForSelector('.us-th'); ok('search: no broken-picture mark when a preview is missing',await until(pg,()=>{ const l=[...document.querySelectorAll('.us-th img')]; return l.every(i=>i.complete&&i.naturalWidth); }));
  await pg.goto(BASE+'tools/create.html'); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:30000}); if(!await pg.$('#crFolds')) await pg.evaluate(()=>CRUI.openTemplates()); await pg.waitForSelector('#crFolds .chip'); await calm(pg);
  await pickTags(pg,CREATE,['Got Talent']); ok('Create\'s picker has the same Filter',await until(pg,()=>[...document.querySelectorAll('.cr-tw')].filter(x=>!x.hidden).length===13&&document.querySelector('#crTags .tf-n').textContent==='1'));
  await pg.context().close(); });
}

/* ================= 5: headers ================= */
if(PART!=='ui'){
 const P={home:['index.html','#toolGrid .tool-item','nav.top'],templates:['index.html#templates','.tp-sec .tp-card','.tp-head,.tp-bar'],saved:['index.html#saved','#savedGrid .sv-card','.sp-head,.sp-bar,.sp-tools'],series:['index.html#series','#seriesView .ser-card','.sp-head'],
  'one series':['index.html#series/s1','#serSecs','.sp-head'],unfinished:['index.html#unfinished','.uf-head','.sp-head'],calendar:['index.html#calendar','.plan-shell','.plan-shell header,.pv-tabs,.plan-tabs,.plan-head'],ideas:['index.html#ideas','.plan-shell','.plan-shell header,.pv-tabs,.plan-tabs,.plan-head'],
  goals:['index.html#goals','.plan-shell','.plan-shell header,.pv-tabs,.plan-tabs,.plan-head'],"What's New":['whats-new.html','.wn-fscroll .wn-f','.wn-filters'],settings:['index.html','#setBtn','dialog[open] .dlg-body'],'brand kit':['index.html','#setBtn','dialog.bk-dlg[open]'],
  restock:['tools/restock.html','#bar','header,.top,nav.top'],create:['tools/create.html?tpl=ice-cold','#crBar','header,.top,.cr-top'],video:['tools/video.html','#vdSave','header,.top,.vd-top'],board:['lab/board.html?preset=story','canvas,svg','header,.top,.bd-top']};
 /* a control in the top 220px (or in the page's own header rows) must be on top at its middle and at both ends of the part you can see, and not cut by a box that does not scroll sideways */
 const covered=()=>{ const out=[], vis=e=>{ const r=e.getBoundingClientRect(), c=getComputedStyle(e); return r.width>1&&r.height>1&&c.visibility!=='hidden'&&+c.opacity>.05; }, top=document.querySelector('dialog[open]')||document;
  const nm=e=>(e.id?'#'+e.id:'.'+String(e.className).split(' ')[0])+' "'+(e.getAttribute('aria-label')||e.textContent).trim().slice(0,16)+'"';
  const fixedTop=e=>{ for(let p=e;p&&p!==document.body;p=p.parentElement){ const s=getComputedStyle(p).position; if(s==='sticky'||s==='fixed'){ return p; } } return null; };
  for(const e of top.querySelectorAll('button,a[href],h1')){ if(!vis(e)) continue; const r=e.getBoundingClientRect(); if(r.top<0||r.bottom>240||r.bottom>innerHeight) continue; if(scrollY>0&&!fixedTop(e)) continue;
    /* inside a sideways row only the part it shows counts from there on */ let L=Math.max(0,r.left), R=Math.min(innerWidth,r.right), cut='';
    for(let p=e.parentElement;p&&p!==document.documentElement;p=p.parentElement){ const s=getComputedStyle(p); if(s.overflowX==='visible'&&s.overflowY==='visible') continue; if(p===document.body) continue; const q=p.getBoundingClientRect(), scr=/auto|scroll/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1;
      if(s.overflowY!=='visible'&&(r.top<q.top-1||r.bottom>q.bottom+1)&&!(/auto|scroll/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+1)) cut='cut by '+p.className; if(!scr&&(L<q.left-1||R>q.right+1)&&s.overflowX!=='visible') cut='cut at the side by '+p.className; if(scr){ if(q.left>1&&r.left<q.left-1&&r.right>q.left+6||q.right<innerWidth-1&&r.right>q.right+1&&r.left<q.right-6) cut='row ends before the page edge ('+Math.round(q.right)+') '+p.className; L=Math.max(L,q.left); R=Math.min(R,q.right); } }
    if(cut&&!e.matches('h1')){ out.push(nm(e)+' '+cut); continue; } if(R-L<12) continue;
    for(const x of [L+5,(L+R)/2,R-5]){ const at=document.elementFromPoint(x,(r.top+r.bottom)/2); if(at&&at!==e&&!e.contains(at)&&!at.contains(e)&&at.closest('button,a,h1,.chip')){ out.push(nm(e)+' is under '+nm(at.closest('button,a,h1,.chip'))); break; } } }
  return out; };
 const tools=await b.newPage();
 /* the biggest jump in colour between two rows of pixels down the empty page edge, from the top to well under the header: a hard edge shows as one jump, a glow or a fade does not (sum of the 3 colours: the old headers gave 10 to 57, a soft veil at most 5) */
 const seam=(buf,x,h)=>tools.evaluate(async([d,x,h])=>{ const i=new Image(); i.src='data:image/png;base64,'+d; await i.decode(); const c=document.createElement('canvas'); c.width=i.width; c.height=i.height; const g=c.getContext('2d'); g.drawImage(i,0,0); const row=y=>{ const p=g.getImageData(x,y,3,1).data; return [0,1,2].map(k=>(p[k]+p[k+4]+p[k+8])/3); };
  let m=0,at=0,prev=row(0); for(let y=1;y<h;y++){ const r=row(y), j=Math.abs(r[0]-prev[0])+Math.abs(r[1]-prev[1])+Math.abs(r[2]-prev[2]); if(j>m){ m=j; at=y; } prev=r; } return {m:+m.toFixed(1),at}; },[buf.toString('base64'),x,h]);
 const SEAM=new Set(['home','templates','saved','series','one series','unfinished',"What's New"]);
 const SETS={'390':[[390,false,true],[390,true,false]],'360':[[360,false,false],[360,true,true]],'1280':[[1280,false,false],[1280,true,false]]}, W=PART.replace(/^heads-?/,'');
 for(const [w,dark,safe] of W?SETS[W]:Object.values(SETS).flat()){ const N=w+(dark?' dark':' light')+(safe?' notch':'')+': ', pg=await mk(w,dark,safe);
  for(const k in P){ await blk(N+k,async()=>{ const [u,sel]=P[k];
    await pg.goto('about:blank'); await pg.goto(BASE+u); await pg.waitForSelector(sel,{state:'attached',timeout:30000});
    if(k==='settings'||k==='brand kit'){ await press(pg,'#setBtn'); await pg.waitForSelector('dialog[open] .set-list'); }
    if(k==='brand kit'){ await press(pg,'[data-set="g:brand"]'); await pg.waitForSelector('dialog[open][data-group="brand"]'); await calm(pg); await press(pg,'[data-set="brandkit"]'); await pg.waitForSelector('dialog.bk-dlg[open] .bk-sec'); }
    if(k==='create') await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:30000});
    await calm(pg); if(SEAM.has(k)) ok(N+k+': opens at its very top',await pg.evaluate(()=>scrollY===0),await pg.evaluate(()=>scrollY));
    await pg.evaluate(()=>scrollTo({top:0,behavior:'instant'})); await until(pg,()=>scrollY===0&&!document.body.hasAttribute('data-scrolled')); await calm(pg);
    const shot=async s=>{ const buf=await pg.screenshot({clip:{x:0,y:0,width:w,height:300}}); if(SHOTS){ fs.mkdirSync(SHOTS,{recursive:true}); fs.writeFileSync(SHOTS+'/'+(k+'-'+w+(dark?'d':'l')+s).replace(/\W+/g,'_')+'.png',buf); } return buf; };
    const c0=await pg.evaluate(covered); ok(N+k+': no control is under another or cut',!c0.length,c0);
    ok(N+k+': the page does not run off the side',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(SEAM.has(k)){ const s=await seam(await shot(''),2,260); ok(N+k+': no line where the header ends',s.m<=7,s);
      await pg.evaluate(()=>{ if(document.documentElement.scrollHeight<innerHeight+400) document.body.style.paddingBottom='600px'; scrollTo({top:230,behavior:'instant'}); }); await until(pg,()=>scrollY>=229); await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))); await calm(pg);
      const s1=await seam(await shot('-s'),2,260), c1=await pg.evaluate(covered); ok(N+k+' scrolled: no line',s1.m<=7,s1); ok(N+k+' scrolled: no control is under another or cut',!c1.length,c1); } }); }
  await pg.context().close(); }
}
ok('no page errors',!errs.length,[...new Set(errs)].slice(0,5));
await b.close(); console.log(`\n${n-bad}/${n} passed`); process.exit(bad?1:0);
