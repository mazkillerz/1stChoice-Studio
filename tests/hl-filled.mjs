/* 3.8.0 Highlight covers: a Filled look and ten more icons.
   1. "Behind the icon" offers Circle | Filled | Ring | Nothing (each >= 44px).
   2. Filled: a solid circle in the icon colour; the icon (and the small word) is drawn in the background colour on it; works for Word too.
      Outside the circle stays the background. Other looks draw as before (Circle unchanged).
   3. The icon picker has 34 icons; the ten new ones each draw something different; old icon ids stay where they were (first cover = pin).
   4. Light + dark interface at 390; no page errors.
   Run: node tests/hl-filled.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
const NEW=['ice','cup','glass','bean','leaf','help','info','bag','moon','home'];
for(const scheme of ['light','dark']){
  const T=scheme+': ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  await pg.goto(BASE+'tools/highlight.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(800);
  await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(300);
  const set=v=>pg.evaluate(v=>{ const D=Studio.debug; Object.assign(D.S.values,{guide:false},v); D.syncUI(); D.render(); },v);
  const px=(x,y)=>pg.evaluate(([x,y])=>{ const c=document.getElementById('view'), k=c.width/1080, d=c.getContext('2d').getImageData(Math.round(x*k),Math.round(y*k),1,1).data; return [d[0],d[1],d[2]]; },[x,y]);
  const hash=()=>pg.evaluate(()=>{ const v=document.getElementById('view'), d=v.getContext('2d').getImageData(0,0,v.width,v.height).data; let h=0; for(let i=0;i<d.length;i+=53) h=(h*31+d[i])>>>0; return h; });
  const lum=p=>p[0]*.3+p[1]*.59+p[2]*.11;
  ok(T+'the first cover still starts on the Places pin',await pg.evaluate(()=>Studio.debug.S.values.icon)==='pin');
  const seg=await pg.$$eval('[data-seg="shape"] .seg',l=>l.map(x=>({v:x.dataset.v,t:x.textContent.trim(),h:x.getBoundingClientRect().height})));
  ok(T+'Behind the icon: Circle | Filled | Ring | Nothing',seg.map(x=>x.t).join()==='Circle,Filled,Ring,Nothing',seg);
  ok(T+'each choice >= 44px',seg.every(x=>x.h>=44||x.h===0),seg);
  await set({kind:'icon',shape:'disc',icon:'star',sub:''}); await pg.waitForTimeout(300); const hDisc=await hash();
  const g0=await px(540,120), d0=await px(540,960+430);
  await set({shape:'fill'}); await pg.waitForTimeout(300);
  const g1=await px(540,120), d1=await px(540,960+430);
  const share=(x,y,w,h)=>pg.evaluate(([x,y,w,h])=>{ const c=document.getElementById('view'), k=c.width/1080, d=c.getContext('2d').getImageData(Math.round(x*k),Math.round(y*k),Math.round(w*k),Math.round(h*k)).data; let light=0,n=0; for(let i=0;i<d.length;i+=16){ n++; if(d[i]*.3+d[i+1]*.59+d[i+2]*.11>200) light++; } return light/n; },[x,y,w,h]);
  const c1=await share(310,730,460,460);
  ok(T+'Filled: outside the circle stays the background',JSON.stringify(g1)===JSON.stringify(g0),{g0,g1});
  ok(T+'Filled: a solid circle in the dark icon colour (white look)',lum(d1)<80&&lum(d0)>200,{d0,d1});
  ok(T+'Filled: the icon is drawn in the background colour on it (light lines on the dark circle)',c1>0.03&&c1<0.6,c1);
  ok(T+'Filled looks different from Circle',await hash()!==hDisc);
  await set({shape:'disc'}); await pg.waitForTimeout(300);
  ok(T+'back to Circle: drawn exactly as before',await hash()===hDisc);
  await set({shape:'fill',kind:'word',word:{text:'روّق'}}); await pg.waitForTimeout(500);
  const wl=await share(240,760,600,400);
  ok(T+'Filled + Word: the word is light on the dark circle',wl>0.05&&wl<0.9,wl);
  /* icons */
  await set({kind:'icon',shape:'disc'}); await pg.waitForTimeout(200);
  const ids=await pg.$$eval('[data-seg="icon"] .seg',l=>l.map(x=>x.dataset.v));
  ok(T+'the icon picker has 34 icons, the new ten at the end',ids.length===34&&ids.slice(24).join()===NEW.join(),ids.slice(20));
  const hs=new Set(); for(const id of ['star',...NEW]){ await set({icon:id}); await pg.waitForTimeout(120); hs.add(await hash()); }
  ok(T+'each new icon draws something different',hs.size===11,hs.size);
  ok(T+'no sideways scroll',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\nhl-filled: ${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
