/* UI/UX round (3.62.0–3.71.0): one realistic team, shared by the ux10-* suites and shot scripts: mixed Arabic and English names, folders, tags,
   a series, a planned week and ideas. open() gives a page on it (phone unless vp says otherwise). */
import fs from 'fs';
import { chromium } from 'playwright';
import { seedDesigns, seedScript } from './seed.js';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
export const BASE=process.env.BASE||'http://127.0.0.1:8080/';
export function rich(now=Date.now()){ const db=seedDesigns(), F=['Restock','Stories','Posts','Restock','Posts','Stories','Occasions','Collabs'], day=n=>{const d=new Date(now+n*864e5);return d.toISOString().slice(0,10)};
  db.cols={}; for(const n of ['Stories','Posts','Restock','Occasions','Collabs','Games']) db.cols[n]={id:n,name:n,brand:'1stchoice'};
  const AR=['رجع متوفر – Classic','Photo story – 23 Oct','ما يتفوت · Passion fruit offer for the weekend'];
  Object.values(db.designs).forEach((d,i)=>{ d.cols=[F[i]]; d.tags=[['December 2026','Classic'],['Passion fruit'],[]][i%3]; d.format=['offer','carousel'].includes(d.tool)?'post':d.tool==='highlight'?'cover':'story'; if(AR[i]) d.name=AR[i]; d.author=i%2?'Sara':'Mazoon'; d.created_at=d.updated_at; });
  db.designs.seed4.series_id='s1'; db.designs.seed2.series_id='s1';
  db.series=[{id:'s1',brand:'1stchoice',name:'من الآخر؟',folder:'Posts',sections:['Logo'],asset_refs:[],caption:{format:'{topic} · من الآخر',hashtags:['#coldbrew']},sort:1,cover_design:'seed4',created_at:day(-30)}];
  const c=(id,n,at,title,format,status,ds)=>({id,brand:'1stchoice',day:day(n),at,title,format,status,design_ids:ds||[],hashtags:[],caption:''});
  db.calendar=[c('c0',-2,'18:00','Offer','post','posted',['seed2']),c('c1',0,'09:00','رجع متوفر','story','approved',['seed0']),c('c2',0,'20:30','Weekend offer','post','draft',['seed2']),c('c3',1,'12:00','Photo story','story','draft',['seed1']),c('c4',3,'','Reel idea','reel','draft'),c('c5',5,'19:00','Carousel','post','approved',['seed4'])];
  const id=(k,title,type,stage,x)=>({id:k,brand:'1stchoice',title,note:'',type,stage,sort:0,author:'Sara',created_at:new Date(Date.now()-864e5).toISOString(),updated_at:new Date().toISOString(),seen_at:null,...x});
  db.ideas=[id('i1','Cold brew in the camp','story','idea',{note:'Shoot at night by the fire, warm light.'}),id('i2','صباح الخير مع كولد برو','reel','idea'),id('i3','Three ways to drink it','post','planned'),id('i4','Behind the scenes','reel','progress')];
  return db; }
export async function open(b,o={}){ const vp=o.vp||{width:390,height:844}, ph=vp.width<900;
  const ctx=await b.newContext({viewport:vp,isMobile:ph,hasTouch:ph,deviceScaleFactor:o.dpr||1,colorScheme:o.dark?'dark':'light',reducedMotion:o.motion?'no-preference':'reduce',serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/fonts\.g/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript({content:seedScript(o.db||rich())}); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); if(!localStorage.getItem('studio:who')) localStorage.setItem('studio:who','{"name":"Sara"}'); }catch(_){} });
  /* o.now: the page's date, moved by a plain offset (Playwright's clock and _quiet.mjs both wrap setTimeout and call each other forever) */
  if(o.now) await ctx.addInitScript(off=>{ const D=Date; window.Date=class extends D{ constructor(...a){ if(a.length) super(...a); else super(D.now()+off); } static now(){ return D.now()+off; } }; },o.now-Date.now());
  if(o.init) await ctx.addInitScript(o.init);
  const pg=await ctx.newPage(); pg.setDefaultTimeout(9000); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(String(e.message))); pg.tapOr=s=>ph?pg.tap(s):pg.click(s); return {ctx,pg}; }
export const quiet=pg=>pg.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect.getComputedTiming().iterations===Infinity),null,{timeout:4000}).catch(()=>{});
export function report(){ const res=[]; return {ok:(n,c,x)=>res.push((c?'PASS ':'FAIL ')+n+(c||x===undefined?'':'  '+JSON.stringify(x))),end(){ res.forEach(l=>console.log(l)); const f=res.filter(l=>l.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); process.exit(f?1:0); }}; }
export { chromium };
