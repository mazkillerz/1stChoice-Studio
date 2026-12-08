/* 2.76.0 Photo → Light → Auto (team: dim shop photos).
   1. Photo story with a dark photo: Photo sheet → Auto sets Light > +0.3 (the slider and its number show it), the photo
      on the preview is brighter, and the recipe keeps only {look, light} (no new fields).
   2. A very bright photo gets a negative Light; a mid-grey one says the light already looks right (Light 0).
   3. The look chosen stays (Auto only changes Light); one Undo puts it back.
   4. Auto is >= 44px; light + dark at 390; no page errors.
   Run: server on :8080 (or BASE=...), then node tests/autolight.mjs. */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
process.on('uncaughtException',e=>{ console.log(res.join('\n')); console.log('CRASH after '+res.length+' checks: '+String(e&&e.message||e).split('\n').slice(0,4).join(' | ')); process.exit(1); });
/* a photo-like PNG made in the page: a gradient with a little texture, at a given brightness */
const photo=async(pg,base)=>Buffer.from(await pg.evaluate(base=>{ const c=document.createElement('canvas'); c.width=600; c.height=900; const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,600,900); g.addColorStop(0,`rgb(${base+30},${base+20},${base})`); g.addColorStop(1,`rgb(${Math.max(0,base-20)},${Math.max(0,base-25)},${Math.max(0,base-30)})`); x.fillStyle=g; x.fillRect(0,0,600,900);
  for(let i=0;i<400;i++){ x.fillStyle=`rgba(${(i*37)%255},${(i*91)%255},${(i*53)%255},.08)`; x.fillRect((i*131)%600,(i*277)%900,30,30); }
  return c.toDataURL('image/png').split(',')[1]; },base),'base64');
const mean=pg=>pg.evaluate(()=>{ const v=document.getElementById('view'), x=v.getContext('2d'), d=x.getImageData(v.width*.3,v.height*.2,v.width*.4,v.height*.3).data; let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]+d[i+1]+d[i+2]; return s/(d.length/4)/3; });
for(const dark of [false,true]){
  const T=dark?'dark ':'light ';
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(T+e.message));
  const load=async base=>{ await pg.goto(BASE+'tools/photo-story.html?o='+Math.random()); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100}); await pg.waitForTimeout(700);
    await pg.evaluate(()=>document.getElementById('draftFresh')?.click()); await pg.waitForTimeout(200);
    await pg.setInputFiles('#pick',{name:'p.png',mimeType:'image/png',buffer:await photo(pg,base)}); await pg.waitForTimeout(1500);
    await pg.evaluate(()=>document.getElementById('readySkip')?.click()); await pg.waitForTimeout(200);
    if(!(await pg.evaluate(()=>document.getElementById('sh-photo').classList.contains('open')))){ await pg.tap('#bar [data-open="photo"]'); await pg.waitForTimeout(450); } };
  await load(40);
  const auto=await pg.$eval('#lightAuto',e=>({h:e.getBoundingClientRect().height,vis:e.getClientRects().length>0}));
  ok(T+'Auto is on the Photo sheet, >= 44px',auto.vis&&auto.h>=44,auto);
  await pg.tap('#looks [data-look="warm"]'); await pg.waitForTimeout(300);
  const m0=await mean(pg);
  await pg.tap('#lightAuto'); await pg.waitForTimeout(400);
  const fx=await pg.evaluate(()=>Studio.debug.S.photos[Studio.debug.S.active].fx);
  ok(T+'a dark photo: Light goes up (> +0.3)',fx&&fx.light>.3,fx);
  ok(T+'the slider and its number show it',await pg.evaluate(v=>+document.getElementById('light').value===v&&document.getElementById('lightOut').textContent==='+'+Math.round(v*100),fx.light));
  ok(T+'the chosen look stays',fx.look==='warm',fx);
  ok(T+'the preview is brighter',(await mean(pg))>m0+8,{m0,m1:await mean(pg)});
  const rp=await pg.evaluate(()=>Studio.debug.recipe().photos[0].fx);
  ok(T+'the recipe keeps only look + light',rp&&Object.keys(rp).sort().join()==='light,look',rp);
  await pg.evaluate(()=>document.getElementById('undo').click()); await pg.waitForTimeout(400);
  ok(T+'one Undo puts the light back',await pg.evaluate(()=>{ const f=Studio.debug.S.photos[Studio.debug.S.active].fx; return !f||!+f.light; }));
  await load(235);
  await pg.tap('#lightAuto'); await pg.waitForTimeout(400);
  ok(T+'a very bright photo: Light goes down',await pg.evaluate(()=>{ const f=Studio.debug.S.photos[Studio.debug.S.active].fx; return f&&f.light<0; }));
  await load(125);
  await pg.tap('#lightAuto'); await pg.waitForTimeout(400);
  ok(T+'a mid photo: Light stays 0',await pg.evaluate(()=>{ const f=Studio.debug.S.photos[Studio.debug.S.active].fx; return !f||!+f.light; }));
  await ctx.close();
}
ok('no page errors',errs.length===0,errs.slice(0,4));
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); await b.close(); process.exit(f?1:0);
