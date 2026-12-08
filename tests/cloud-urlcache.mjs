/* 2.92.0 Saved speed: signed picture links are kept on the device for their life, so covers come from the browser cache on the next page.
   Loads the real assets/cloud.js on a same-origin page with a stand-in Supabase client that counts link requests.
   1. First visit: one batch request; the links are stored (localStorage studio:urls).
   2. Next page (reload): no request, the same links come back (same address = the browser's cached picture).
   3. A new path asks only for that one; an expired stored link is asked again; shipped 'site:' covers never ask.
   4. Sign out clears the stored links. No page errors.
   Run: node tests/cloud-urlcache.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const stub=`window.STUDIO_CONFIG={supabaseUrl:'https://stub.invalid',supabaseKey:'k',bucket:'studio'}; window.asked=[];
window.supabase={createClient:()=>({auth:{onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){},signOut:async()=>({error:null})},
  storage:{from:()=>({createSignedUrls:async ps=>{ window.asked.push(ps.slice()); return {data:ps.map(p=>({path:p,signedUrl:'https://stub.invalid/'+p+'?token='+Math.random().toString(36).slice(2)}))}; },
    createSignedUrl:async p=>{ window.asked.push([p]); return {data:{signedUrl:'https://stub.invalid/'+p+'?token='+Math.random().toString(36).slice(2)}}; }})}})};`;
const ctx=await b.newContext({serviceWorkers:'block'});
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.route(BASE+'__urlcache.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8><script>${stub}</script><script src="assets/cloud.js"></script>`}));
const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message));
const open=async()=>{ await pg.goto(BASE+'__urlcache.html'); await pg.waitForFunction(()=>window.StudioCloud,null,{timeout:8000}); };
await open();
const u1=await pg.evaluate(async()=>{ const u=await StudioCloud.fileUrls(['t/a/thumb.jpg','t/b/thumb.jpg','site:assets/thumbs/x.jpg']); await new Promise(r=>setTimeout(r,500)); return {u,asked:window.asked,kept:Object.keys(JSON.parse(localStorage.getItem('studio:urls')||'{}'))}; });
ok('first visit: one batch request for the two bucket pictures',u1.asked.length===1&&u1.asked[0].length===2,u1.asked);
ok('the links are stored on this device',u1.kept.length===2&&u1.kept.includes('t/a/thumb.jpg'),u1.kept);
ok('a shipped cover is a plain site link and never asked for',/assets\/thumbs\/x\.jpg$/.test(u1.u['site:assets/thumbs/x.jpg']||''),u1.u);
await open();
const u2=await pg.evaluate(async()=>{ const u=await StudioCloud.fileUrls(['t/a/thumb.jpg','t/b/thumb.jpg']); const one=await StudioCloud.fileUrl('t/a/thumb.jpg'); return {u,one,asked:window.asked}; });
ok('next page: no request',u2.asked.length===0,u2.asked);
ok('next page: the same links come back (the browser reuses the cached pictures)',u2.u['t/a/thumb.jpg']===u1.u['t/a/thumb.jpg']&&u2.u['t/b/thumb.jpg']===u1.u['t/b/thumb.jpg']&&u2.one===u1.u['t/a/thumb.jpg'],{u1:u1.u,u2:u2.u});
const u3=await pg.evaluate(async()=>{ await StudioCloud.fileUrls(['t/a/thumb.jpg','t/c/thumb.jpg']); return window.asked; });
ok('a new picture asks only for itself',u3.length===1&&u3[0].join()==='t/c/thumb.jpg',u3);
await pg.evaluate(()=>new Promise(r=>setTimeout(r,500)));
await pg.evaluate(()=>{ const o=JSON.parse(localStorage.getItem('studio:urls')); o['t/b/thumb.jpg'][1]=Date.now()-1000; localStorage.setItem('studio:urls',JSON.stringify(o)); });
await open();
const u4=await pg.evaluate(async()=>{ await StudioCloud.fileUrls(['t/a/thumb.jpg','t/b/thumb.jpg','t/c/thumb.jpg']); return window.asked; });
ok('an expired link is asked for again, the others are not',u4.length===1&&u4[0].join()==='t/b/thumb.jpg',u4);
await pg.evaluate(()=>new Promise(r=>setTimeout(r,500)));
const u5=await pg.evaluate(async()=>{ await StudioCloud.signOut(); return localStorage.getItem('studio:urls'); });
ok('Sign out clears the stored links',u5===null,u5);
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\ncloud-urlcache: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
