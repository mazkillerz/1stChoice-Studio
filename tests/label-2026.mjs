/* The newest label and "no order now" (Dec 2026).
   1. Kit: every can the tools and templates use is an HD cut-out, and its pixels show the newest label (same picture as the "-2026" copies; the pair too, with a clear gap);
      «اطلب الحين» is in no picker, default, template or preset; the two label colours are the last of the palette.
   2. Rules: the old line gets a hint with a swap, ج endings are caught as whole words only (فلج, ثلج are fine), no can of ours is called "not HD".
   3. Hard rule: saved designs made before the change (tests/fixtures/packs/brand-3.76.js = the kit of 3.76.0) draw the same pixels with the kit of today:
      Restock cans (both / one flavour), Offer with the old button, words picked from the old lists, a saved Create design.
   4. New designs: Offer starts with the new button; the old line can't be picked. Server on :8080 (BASE=...). Exit 1 on any FAIL. */
import { chromium } from 'playwright';
import fs from 'fs';
import vm from 'vm';
import { loadKit } from './kit.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', ROOT=new URL('../',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8'), BEFORE=fs.readFileSync(new URL('fixtures/packs/brand-3.76.js',import.meta.url),'utf8');
let fails=0; const errs=[]; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(!c&&i!==undefined?' '+JSON.stringify(i).slice(0,400):'')); };
const OLD='اطلب الحين', now=loadKit(ROOT,'1stchoice'); let old=null; vm.runInNewContext(BEFORE,{Studio:{registerBrand:b=>{ old=b; }}});

/* 1 */
const {rules,...kit}=now; ok('the old line is nowhere in the kit outside the rules',!JSON.stringify(kit).includes(OLD));
const HD=['can-classic','can-classic-shadow','can-passion','can-passion-shadow','cans-pair','cans-pair-shadow'];
const used=[...now.flavours.map(f=>f.can),now.products.both,...now.create.templates.flatMap(t=>Object.values(t.assets||{}))].filter(id=>/^cans?-(classic|passion|pair)/.test(id));
ok('tools and templates use only the HD cut-outs',used.length>20&&used.every(id=>HD.includes(id)),used.filter(id=>!HD.includes(id)));
ok('every old asset id and file is still there',old.assets.every(a=>{ const b=now.assets.find(x=>x.id===a.id); return b&&b.file===a.file&&b.prev===a.prev; }));
ok('every old template and preset id is still there',old.create.templates.every(t=>now.create.templates.some(x=>x.id===t.id))&&old.presets.every(t=>now.presets.some(x=>x.id===t.id)));
ok('palette: the old colours, then the two label colours',JSON.stringify(now.palette.slice(0,old.palette.length))===JSON.stringify(old.palette)&&now.palette.slice(old.palette.length).map(c=>c.hex).join()==='#FEA603,#998B78');
const approved=JSON.stringify([old.phrases,old.flavours.map(f=>f.name)]); const words=now.create.templates.flatMap(t=>['head','small','pill','step1'].map(k=>(t.words||{})[k])).filter(w=>w);
ok('no new Arabic in the templates that changed',['offer','order-steps','restock','restock-post','type-post','chat'].every(id=>approved.includes(now.create.templates.find(t=>t.id===id).words.pill||now.create.templates.find(t=>t.id===id).words.head))&&words.length>40);

const b=await chromium.launch();
const mk=async(before,db,init)=>{ const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  if(before) await ctx.route(/brands\/1stchoice\/brand\.js/,r=>r.fulfill({contentType:'application/javascript',body:BEFORE}));
  await ctx.addInitScript(([d,i])=>{ try{ localStorage.setItem('studio:welcome','seen'); if(d&&!localStorage.getItem('fakecloud')) localStorage.setItem('fakecloud',d); }catch(_){} },[db?JSON.stringify(db):'',init||null]);
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); return {ctx,pg}; };
const ready=pg=>pg.waitForFunction(()=>window.Studio&&Studio.debug&&Studio.debug.S&&Studio.debug.reg().length>0,null,{timeout:20000});

{ const {ctx,pg}=await mk(false); await pg.goto(BASE+'tools/restock.html'); await ready(pg); await pg.addScriptTag({url:BASE+'assets/rules.js'});
  const px=await pg.evaluate(async()=>{ const load=async(f,crop)=>{ const im=new Image(); im.src='../brands/1stchoice/assets/'+f+'.png'; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); const d=x.getImageData(0,0,c.width,c.height).data;
      const cols=[]; for(let i=0;i<c.width;i++){ let n=0; for(let j=0;j<c.height;j+=4) if(d[(j*c.width+i)*4+3]>200) n++; cols.push(n>0); } const runs=[]; let s=-1; cols.forEach((v,i)=>{ if(v&&s<0) s=i; if((!v||i===cols.length-1)&&s>=0){ if(i-s>50) runs.push([s,i]); s=-1; } });
      return runs.map(([a,z])=>{ let t=c.height,bt=0; for(let j=0;j<c.height;j++) for(let i=a;i<z;i+=6) if(d[(j*c.width+i)*4+3]>200){ t=Math.min(t,j); bt=Math.max(bt,j); break; } const o=document.createElement('canvas'); o.width=110; o.height=185; const g=o.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,110,185); g.imageSmoothingQuality='high'; g.drawImage(c,a,t,z-a,bt-t,0,0,110,185); return {d:[...g.getImageData(0,0,110,185).data],a,z,bt}; }); };
    const diff=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/a.length*4/3, C=(await load('classic_can_2026'))[0], P=(await load('passion_can_2026'))[0], out={};
    out.classic=diff((await load('classic_can'))[0].d,C.d); out.passion=diff((await load('passion_can'))[0].d,P.d); out.other=diff(C.d,P.d);
    const pr=await load('cans_pair'); out.pair=[pr.length,diff(pr[0].d,P.d),diff(pr[1].d,C.d)]; out.gap=pr[1].a-pr[0].z; out.base=Math.abs(pr[0].bt-pr[1].bt); return out; });
  ok('the HD cans show the newest label',px.classic<14&&px.passion<14&&px.other>px.classic*1.5,px);
  ok('the pair: Passion left, Classic right, newest label, a clear gap, one ground line',px.pair[0]===2&&px.pair[1]<14&&px.pair[2]<14&&px.gap>100&&px.base<12,px);
  const R=await pg.evaluate(()=>{ const base=Studio.debug.rulesDesign(), run=(text,a)=>{ let got=null; const l=StudioRules.check({...base,grounds:['#FFFFFF'],items:a?[{id:'c',kind:'asset',assetId:a,x:0,y:500,w:300,h:400}]:[{id:'a',kind:'text',text,x:100,y:700,w:600,h:100,size:80,color:'#161210',api:{setText:t=>{ got=t; }}}]}); const f=l.find(x=>x.rule==='Banned word'); if(f&&f.fix) f.fix.apply(); return a?l.length:f?[f.msg,got]:null; };
    return {old:run('اطلب الحين'),now:run('اطلب الآن'),lanj:run('لأنج تستاهلي'),indaj:run('عندج علبة'),falaj:run('عند فلج'),thalj:run('يسرسح ثلج'),fine:run('لأنش تستاهلي'),cans:['can-classic-2026','can-passion-2026-shadow','can-classic','cans-pair-shadow'].map(a=>run('',a)),bad:run('','old-can')}; });
  ok('the old line: a hint with the swap',R.old&&/order now/.test(R.old[0])&&R.old[1]==='وين تلقانا؟'&&!!R.now,R);
  ok('ج endings: caught as whole words, a swap only where it is certain',R.lanj&&R.lanj[1]==='لأنش تستاهلي'&&R.indaj&&R.indaj[1]===null,R);
  ok('other words that end in لج are left alone',!R.falaj&&!R.thalj&&!R.fine,R);
  ok('no hint on our own cans, still one on a stranger',R.cans.every(n=>n===0)&&R.bad===1,R);
  await ctx.close(); }

/* 3 */
const V=(o,pill)=>({head:{pick:'رجع متوفر',own:''},...o,...(pill?{pill:{text:pill,on:true}}:{})});
const S=[ ['restock','cans','both',V({flav:{picks:['classic','passion'],own:''}},OLD)], ['restock','cans','classic',V({flav:{picks:['classic'],own:''}})], ['restock','cans','passion',V({flav:{picks:['passion'],own:''}},OLD)],
  ['offer','white','old button',{head:{pick:OLD,own:''},pill:{text:OLD,on:true}}], ['photo-story','full','old headline',{head:{pick:OLD,own:''}}], ['cinematic','black','old headline',{head:{pick:OLD,own:''},pill:{text:OLD,on:true}}] ];
const db={designs:{},files:{},cols:{}}; S.forEach(([tool,style,,values],i)=>{ db.designs['d'+i]={id:'d'+i,brand:'1stchoice',tool,name:'Old '+i,kind:'design',recipe:{v:2,tool,brand:'1stchoice',style,count:1,pp:1,page:0,values,layers:{},extras:[],photos:[]},photoPaths:[],cols:[],updated_at:'2026-12-01T10:00:00Z'}; });
const shot=async(before,i)=>{ const {ctx,pg}=await mk(before,db); await pg.goto(BASE+'tools/'+S[i][0]+'.html?design=d'+i); await ready(pg); await pg.waitForTimeout(1500); let last='',same=0; const r=()=>pg.evaluate(()=>{ Studio.debug.render(); const v=document.getElementById('view'), d=v.getContext('2d').getImageData(0,0,v.width,v.height).data; let a=5381; for(let i=0;i<d.length;i++) a=(a*33^d[i])>>>0; return a+'|'+Studio.debug.S.style+'|'+Studio.debug.reg().filter(x=>!x.empty).map(x=>x.id+':'+(x.txt||'')).join()+'|'+JSON.stringify([Studio.debug.S.values.head,Studio.debug.S.values.pill]); });
  for(let k=0;k<30&&same<3;k++){ await pg.waitForTimeout(400); const x=await r(); same=x===last?same+1:0; last=x; } await ctx.close(); return last; };
for(let i=0;i<S.length;i++){ let a=await shot(true,i), c=await shot(false,i); if(a!==c){ a=await shot(true,i); c=await shot(false,i); } ok('saved '+S[i][0]+' ('+S[i][2]+') draws the same as before',a===c&&(!JSON.stringify(S[i][3]).includes(OLD)||a.includes(OLD))&&a.includes('|'+S[i][1]+'|'),[a,c]); }
/* a Create design made from the old "Restock" template (old button, the pair of cans), saved, then opened with each kit */
{ const o=await mk(true); await o.pg.goto(BASE+'tools/create.html?tpl=restock'); await o.pg.waitForFunction(()=>window.CRUI&&window.BD&&BD.util.frames().length>0,null,{timeout:30000}); await o.pg.evaluate(()=>BD.hdReady());
  const doc=await o.pg.evaluate(()=>({v:1,name:'Old Create',nodes:BD.util.frames().map(f=>BD.toObj(f))})); await o.ctx.close();
  const d2={designs:{c1:{id:'c1',brand:'1stchoice',tool:'create',name:'Old Create',kind:'design',recipe:{v:1,kind:'board',doc,imgs:[]},photoPaths:[],cols:[],updated_at:'2026-12-01T10:00:00Z'}},files:{},cols:{}};
  const draw=async before=>{ const {ctx,pg}=await mk(before,d2); await pg.goto(BASE+'tools/create.html?design=c1'); await pg.waitForFunction(()=>window.CRUI&&window.BD&&BD.util.frames().length>0,null,{timeout:30000}); await pg.evaluate(async()=>{ await BD.hdReady(); await document.fonts.ready; }); await pg.waitForTimeout(1500);
    const x=await pg.evaluate(()=>{ const f=BD.util.frames()[0], c=BD.renderFrame(f,1), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let a=5381; for(let i=0;i<d.length;i++) a=(a*33^d[i])>>>0; return {a,words:f.find('Text').map(n=>n.text()).join('|'),cans:f.find('Image').map(n=>n.getAttr('imgId')).join()}; }); await ctx.close(); return x; };
  let a=await draw(true), c=await draw(false); if(a.a!==c.a){ a=await draw(true); c=await draw(false); }
  ok('saved Create (old Restock template) draws the same as before',JSON.stringify(a)===JSON.stringify(c)&&a.words.includes(OLD)&&a.cans.includes('brand:cans-pair-shadow'),[a,c]); }

/* 4 */
{ const {ctx,pg}=await mk(false); await pg.goto(BASE+'tools/offer.html'); await ready(pg); const r=await pg.evaluate(o=>({pill:Studio.debug.S.values.pill.text,chip:[...document.querySelectorAll('.chip')].some(c=>c.textContent.trim()===o)}),OLD);
  ok('a new Offer starts with the map line, the old line is not offered',r.pill==='الخريطة في البايو'&&!r.chip,r); await ctx.close(); }
ok('no page errors',!errs.length,errs); await b.close(); console.log(fails?fails+' FAILED':'label-2026: all passed'); process.exit(fails?1:0);
