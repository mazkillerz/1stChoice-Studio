/* Helpers of tests/guide-pdf.mjs: a light page with the brand kit, the guide and a stand-in for assets/guide.js (same API), nothing else of Studio. */
import { chromium } from 'playwright';
import fs from 'fs'; import path from 'path';
export const BASE=process.env.BASE||'http://127.0.0.1:8080/';
export const ROOT=new URL('..',import.meta.url).pathname, FIX=ROOT+'tests/fixtures/brands/testbrand/';
const mimes={'.png':'image/png','.jpg':'image/jpeg','.js':'application/javascript','.webp':'image/webp'};
const HTML=brand=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#111;color:#eee;font:700 30px serif}img{filter:invert(1)}p{margin:40px}</style></head><body>
<script>window.Studio={registerBrand:b=>{window.BRAND=b;b.base='brands/${brand}/';},registerPack:p=>{(window.PACKS=window.PACKS||{})[p.id]=p;},registerGuide:g=>{window.GUIDE=g;}};
const ls=s=>new Promise(r=>{const e=document.createElement('script');e.src=s;e.onload=()=>r(1);e.onerror=()=>r(0);document.head.appendChild(e);});
window.READY=(async()=>{ await ls('brands/${brand}/brand.js'); for(const p of BRAND.packs||[]){ await ls('brands/${brand}/packs/'+p+'/pack.js'); if(PACKS&&PACKS[p]) BRAND.assets=BRAND.assets.concat(PACKS[p].assets||[]); } if(BRAND.guide) await ls('brands/${brand}/'+BRAND.guide);
  const url=f=>new URL('brands/${brand}/'+f,location.href).href;
  window.StudioGuide={ calls:[], async load(){ return JSON.parse(JSON.stringify(window.GUIDE)); },
    async pic(ref,q){ this.calls.push(ref); const a=ref.asset&&BRAND.assets.find(x=>x.id===ref.asset), f=a?a.file:ref.file; if(!f||window.NOPICS) return null; if(window.STAND&&/^guide\\//.test(f)){ const have=await fetch(url(f),{method:'HEAD'}).then(r=>r.ok,()=>false); if(!have) return {url:new URL('assets/thumbs/${brand}/tpl/'+window.STAND(f),location.href).href}; } return {url:url(f)}; },
    printable(g){ const live=x=>x&&!x.draft; return {...g,sections:g.sections.filter(live).map(s=>({...s,blocks:s.blocks.filter(live).map(b=>b.items?{...b,items:b.items.filter(i=>live(i))}:b)}))}; } };
  window.STAND=f=>({ 'guide/story-morning.jpg':'b26-d1-good-morning-s.jpg','guide/story-pick.jpg':'b26-d7-this-or-that-s.jpg','guide/story-where.jpg':'b26-n12-where-to-find-us-s.jpg','guide/story-ice.jpg':'b26-n13-hot-today-s.jpg','guide/nd-greeting.jpg':'b26-j1-jumaa-mubarakah--omani-cat-s.jpg','guide/gt-voucher.jpg':'gt-voucher-1.jpg','guide/game-intro.jpg':'games-ks-intro.jpg','guide/game-1.jpg':'games-ks-1.jpg','guide/game-poll.jpg':'games-poll.jpg' }[f]||'b26-c1-cold-brew-or-iced-coffee-p.jpg');
  await ls('assets/guide-print.js'); await ls('assets/guide-pdf.js'); return true; })();</script><p>Studio behind it</p></body></html>`;
export async function open(b,{brand='1stchoice',phone=false,dsf}={}){
  const ctx=await b.newContext({serviceWorkers:'block',colorScheme:phone?'dark':'light',deviceScaleFactor:dsf||(phone?3:1),viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone});
  await ctx.route('**/__guide.html*',r=>r.fulfill({contentType:'text/html',body:HTML(brand)}));
  if(process.env.PICS) await ctx.route('**/brands/1stchoice/guide/**',r=>{ const f=process.env.PICS+'/'+path.basename(new URL(r.request().url()).pathname); fs.existsSync(f)?r.fulfill({contentType:'image/jpeg',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''}); });
  await ctx.route('**/brands/testbrand/**',r=>{ const f=FIX+decodeURIComponent(new URL(r.request().url()).pathname.split('/brands/testbrand/')[1]); fs.existsSync(f)?r.fulfill({contentType:mimes[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''}); });
  const pg=await ctx.newPage(), errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404/.test(m.text())) errs.push(m.text()); });
  await pg.goto(BASE+'__guide.html'); await pg.evaluate(()=>READY); return {ctx,pg,errs};
}
export const launch=()=>chromium.launch();
/* the pages as DOM in a frame of their own, drawn at `scale`: one PNG per page */
export async function shots(b,dir,{brand,edit,arg,scale=1.5}={}){
  const {ctx,pg,errs}=await open(b,{brand,dsf:scale}); fs.mkdirSync(dir,{recursive:true});
  if(edit) await pg.evaluate(edit,arg);
  const n=await pg.evaluate(async()=>{ document.body.innerHTML='<iframe id="f" style="position:absolute;left:0;top:0;width:1200px;height:900px;border:0"></iframe>'; const f=document.getElementById('f'); await new Promise(r=>{ f.onload=r; f.srcdoc='<!doctype html><html lang="en"><body style="margin:0"></body></html>'; });
    const g=StudioGuide.printable(await StudioGuide.load()); window.PAGES=await StudioGuidePrint.pages(g,{brand:BRAND,pic:(r,q)=>StudioGuide.pic(r,q),doc:f.contentDocument}); window.FDOC=f.contentDocument; f.style.height=(PAGES.length*900)+'px'; PAGES.forEach((p,i)=>{ p.style.position='absolute'; p.style.left='0'; p.style.top=(i*900)+'px'; }); return PAGES.length; });
  const issues=await pg.evaluate(AUDIT);
  for(let i=0;i<n;i++) await pg.screenshot({path:dir+'/dom-'+String(i+1).padStart(2,'0')+'.png',clip:{x:0,y:i*900,width:1123,height:794},fullPage:true});
  await ctx.close(); return {n,errs,issues};
}
/* text over the edge, text cut by a cell, text on text, type that is too small */
export const AUDIT=()=>{ const out=[]; PAGES.forEach((p,i)=>{ const R=p.getBoundingClientRect(), leaves=[], w=FDOC.createTreeWalker(p,4), r=FDOC.createRange();
    for(let n=w.nextNode();n;n=w.nextNode()){ const s=n.data.trim(); if(!s) continue; const cs=FDOC.defaultView.getComputedStyle(n.parentElement), size=parseFloat(cs.fontSize)*.75; r.selectNodeContents(n); const q=[...r.getClientRects()].filter(q=>q.width>.5); const id='p'+(i+1)+' "'+s.slice(0,28)+'"';
      if(size<9.4) out.push(id+' type '+size.toFixed(1)+'pt'); q.forEach(b=>{ const inset=Math.min(size/.75*.28,b.height*.3), y0=b.top+inset, y1=b.bottom-inset; if(b.left<R.left+18||b.right>R.right-18||y0<R.top+18||y1>R.bottom-18) out.push(id+' too close to or over the edge'); leaves.push({id,x0:b.left+1,x1:b.right-1,y0,y1,misuse:!!n.parentElement.closest('.gp-one,.gp-run')}); });
      for(let e=n.parentElement;e&&e!==p;e=e.parentElement){ const c=FDOC.defaultView.getComputedStyle(e); if(c.overflow!=='visible'){ const b=e.getBoundingClientRect(); if(q.some(z=>z.right>b.right+1.5||z.left<b.left-1.5)) out.push(id+' is cut'); } } }
    for(let a=0;a<leaves.length;a++) for(let b=a+1;b<leaves.length;b++){ const A=leaves[a],B=leaves[b]; if(A.id===B.id) continue; const ox=Math.min(A.x1,B.x1)-Math.max(A.x0,B.x0), oy=Math.min(A.y1,B.y1)-Math.max(A.y0,B.y0); if(ox>1&&oy>1) out.push(A.id+' overlaps '+B.id); }
    p.querySelectorAll('img').forEach(im=>{ const b=im.getBoundingClientRect(); if(b.width<8||b.height<4) out.push('p'+(i+1)+' tiny picture'); leaves.forEach(L=>{ if(im.closest('.gp-abs')&&im.closest('.gp-abs')._mis) return; const ox=Math.min(L.x1,b.right)-Math.max(L.x0,b.left), oy=Math.min(L.y1,b.bottom)-Math.max(L.y0,b.top); if(ox>3&&oy>3&&!L.misuse) out.push(L.id+' is on a picture'); }); }); });
  return [...new Set(out)]; };
