/* 3.37.0 Several team assets into a design at once.
   From a tool's Asset sheet → Team → Add or browse: Select, tick three pictures, "Add 3" → three asset layers (ref team:…, path, name),
   side by side across the middle (same height, not overlapping, inside the frame), the library closes, one undo removes all three;
   one ticked picture adds just that one; more than 6 ticked says "Up to 6" and is off; Manage mode (Settings) has no Add button.
   Phone light + dark. Run: node tests/team-many.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i)).slice(0,300)+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const COLS=['#00c83c','#2040d0','#c00','#f0a000','#8040c0','#00a0a0','#404040'];
for(const scheme of ['light','dark']){ const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+String(e)));
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{timeout:20000}); await pg.waitForTimeout(700);
  await pg.evaluate(async COLS=>{ const C=await Studio.lab.cloud(), mkb=(col,w,h)=>new Promise(r=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.fillStyle=col; x.beginPath(); x.roundRect(4,4,w-8,h-8,12); x.fill(); c.toBlob(r); });
    for(let i=0;i<COLS.length;i++){ const w=i%2?200:300, h=200; await C.saveTeamAsset({brand:Studio.lab.brand().id,name:'Pic '+i,tags:[],folder:null,blob:await mkb(COLS[i],w,h),prevBlob:await mkb(COLS[i],w/2,h/2),w,h,cutout:true,author:'Test'}); } },COLS);
  const openLib=async()=>{ for(let i=0;i<3;i++){ const d=await pg.$('.sheet.open .done'); if(!d) break; await d.click(); await pg.waitForTimeout(350); } await pg.tap('#bar [data-open="layers"]'); await pg.waitForTimeout(400); await pg.evaluate(()=>document.getElementById('addAsset').click()); await pg.waitForSelector('#assetTeam [data-team-browse]',{timeout:8000}); await pg.tap('#assetTeam [data-team-browse]'); await pg.waitForSelector('.ta-dlg .ta-tile',{timeout:8000}); await pg.waitForTimeout(400); };
  const before=await pg.evaluate(()=>Studio.debug.S.extras.length);
  await openLib();
  await pg.tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200);
  const ids=await pg.$$eval('.ta-dlg .ta-tile',t=>t.map(x=>x.dataset.id));
  const bar0=await pg.evaluate(()=>{ const a=document.querySelector('[data-seladd]'); return a&&{t:a.textContent.trim(),dis:a.disabled,h:a.getBoundingClientRect().height,first:a===document.querySelector('#taSelBar button')}; });
  ok(T+'from a design the select bar starts with Add (off until something is ticked, >= 44px)',bar0&&bar0.t==='Add'&&bar0.dis&&bar0.h>=44&&bar0.first,bar0);
  for(const id of ids.slice(0,3)) await pg.tap(`.ta-tile[data-id="${id}"] .ta-pic`);
  ok(T+'it says Add 3',(await pg.textContent('[data-seladd]')).trim()==='Add 3');
  await pg.tap('[data-seladd]'); await pg.waitForFunction(n=>Studio.debug.S.extras.length>=n+3,before,{timeout:10000}).catch(()=>{}); await pg.waitForTimeout(600);
  const lay=await pg.evaluate(()=>{ const W=1080, reg=Studio.debug.reg(); return Studio.debug.S.extras.filter(e=>e.type==='asset'&&/^team:/.test(e.ref)).map(e=>{ const r=reg.find(q=>q.id===e.id); return {id:e.id,ref:e.ref,path:e.path,name:e.name,x:e.x,y:e.y,w:e.w,drawn:!!r&&!r.empty}; }); });
  ok(T+'three team layers with ref, path and name, all drawn',lay.length===3&&lay.every(l=>/^team:/.test(l.ref)&&l.path&&/^Pic /.test(l.name)&&l.drawn),lay);
  const xs=lay.map(l=>[l.x-l.w/2,l.x+l.w/2]).sort((a,c)=>a[0]-c[0]);
  ok(T+'side by side across the middle: same y, no overlap, inside the frame',lay.every(l=>l.y===lay[0].y)&&xs.every((s,i)=>i===0||s[0]>=xs[i-1][1])&&xs[0][0]>=0&&xs[2][1]<=1080,xs);
  ok(T+'the library closed',!(await pg.$('.ta-dlg[open]')));
  await pg.evaluate(()=>document.querySelector('.sheet.open .done')?.click()); await pg.waitForTimeout(300);
  await pg.tap('#undo').catch(async()=>{ await pg.evaluate(()=>document.getElementById('undo').click()); }); await pg.waitForTimeout(500);
  ok(T+'one undo takes all three away',await pg.evaluate(()=>Studio.debug.S.extras.filter(e=>e.type==='asset'&&/^team:/.test(e.ref)).length)===0);
  /* one ticked = just that one; more than six = off */
  await openLib(); await pg.tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200);
  await pg.tap(`.ta-tile[data-id="${ids[4]}"] .ta-pic`); await pg.tap('[data-seladd]'); await pg.waitForTimeout(900);
  ok(T+'one ticked adds just that one',await pg.evaluate(()=>Studio.debug.S.extras.filter(e=>e.type==='asset'&&/^team:/.test(e.ref)).length)===1);
  await openLib(); await pg.tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200); await pg.tap('.ta-dlg [data-select]'); await pg.waitForTimeout(200);
  const big=await pg.evaluate(()=>{ const a=document.querySelector('[data-seladd]'); return {t:a.textContent.trim(),dis:a.disabled,n:document.querySelectorAll('.ta-tile.picked').length}; });
  ok(T+'seven ticked: "Up to 6" and off',big.n===7&&big.t==='Up to 6'&&big.dis,big);
  await pg.tap('.ta-dlg [data-back]'); await pg.waitForTimeout(200); await pg.tap('.ta-dlg [data-back]').catch(()=>{}); await pg.waitForTimeout(300);
  await ctx.close(); }
/* manage mode has no Add */
{ const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); }catch(_){} });
  const pg=await ctx.newPage(); await pg.goto(BASE+'index.html'); await pg.waitForTimeout(800);
  await pg.evaluate(async()=>{ const T=await Studio.lazy('teamassets',{css:1,global:'StudioTeamAssets'}); T.open({mode:'manage'}); }); await pg.waitForSelector('.ta-dlg',{timeout:8000}); await pg.waitForTimeout(400);
  ok('Team assets from Settings (manage) has no Add button',!(await pg.$('[data-seladd]')));
  await ctx.close(); }
ok('no page errors',errs.length===0,errs.slice(0,3));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
