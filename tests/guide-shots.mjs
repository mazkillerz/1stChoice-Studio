/* The example pictures of the brand guide (Brand kit page + PDF): brands/<brand>/guide/<name>.jpg, 1080 px wide, JPEG, each under 350 KB.
     node tests/guide-shots.mjs                     every picture
     node tests/guide-shots.mjs story-ice mla-word  only these
     node tests/guide-shots.mjs --docs=<folder>     use the real saved design where <folder>/<name>.json exists (a saved Create design's
                                                    recipe or its doc, page 1 is drawn); the others as below
   Where each picture comes from (SHOTS): tpl = a shipped Create template, drawn as it is; tpl + fix = the same with a change made only here
   (nobody's real photo or name in the guide); build = put together here from the kit's own pictures with the words of the saved design,
   because that design lives only in the cloud. Not a test: it is in SKIP in run.mjs. Look at every picture before committing.
   Server on :8080 (BASE=... to change); real fonts are required (a missing font stops the picture). Exit 1 if anything failed. */
process.env.PLAYWRIGHT_DISABLE_FORCED_CHROMIUM_PROXIED_LOOPBACK='1';
import fs from 'fs';
import path from 'path';
const { chromium } = await import('playwright');
const BASE=process.env.BASE||'http://127.0.0.1:8080/', BRAND_ID='1stchoice', MAX=350000;
const ROOT=new URL('../',import.meta.url).pathname, OUT=path.join(ROOT,'brands',BRAND_ID,'guide');
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const args=process.argv.slice(2), only=args.filter(a=>!a.startsWith('--')), DOCS=(args.find(a=>a.startsWith('--docs='))||'').slice(7);

/* ---- these run in the page ---- */
/* «من الآخر؟» cover: the art low on the page, badge, logo, two lines, the swipe pill */
const cover=async(t,o)=>{ const f=t.frame(1080,1350,{fill:'#FEFEFD'});
  await t.asset(f,o.art,1080,{x:0,bottom:1350+o.low});
  await t.asset(f,'dec26-mla-badge-hd',210,{cx:540,y:10}); await t.logo(f,205,{cx:540,y:188});
  t.add(f,t.text(o.a,{fontSize:78,label:'Headline'}),{cx:540,y:244}); t.add(f,t.text(o.b,{fontSize:78,label:'Headline 2'}),{cx:540,y:346});
  t.add(f,t.el.pill('اسحب عشان تعرف السالفة كاملة',{h:80,size:34}),{cx:540,y:1236}); return f; };
const newLabel=async t=>{ const f=t.frame(1080,1350,{}); await t.asset(f,'dec26-nl-cover',1080,{x:0,y:0}); await t.logo(f,180,{cx:540,y:60});
  t.add(f,t.head('شكل جديد...',{fontSize:160}),{cx:540,y:225}); t.add(f,t.el.pill('اسحب وشوف',{h:80,size:38}),{cx:540,y:1200}); return f; };
const journey=async t=>{ const f=t.frame(1080,1350,{}); t.add(f,t.text('رحلة حبة القهوة...',{fontSize:48,fill:t.C.grey}),{cx:540,y:78});
  t.add(f,t.box({width:750,height:92,fill:'#F2C558',cornerRadius:10}),{cx:540,y:222}); t.add(f,t.head('من الشجرة لين علبتك',{fontSize:110}),{cx:540,y:150});
  await t.asset(f,'dec26-blob-mint',900,{cx:540,y:470}); await t.asset(f,'dec26-d11-tree',740,{cx:540,y:600});
  await t.asset(f,'dec26-d11-pano-journey-1',1080,{x:0,y:0}); t.add(f,t.text('اسحب...',{fontSize:36,fill:t.C.grey}),{right:1000,y:1236}); await t.logo(f,260,{cx:540,y:1262}); return f; };
const passion=async t=>{ const f=t.frame(1080,1350,{}); t.add(f,t.head('باشن فروت',{fontSize:170}),{cx:540,y:60}); t.add(f,t.text('حالي...',{fontSize:60}),{cx:540,y:275});
  await t.asset(f,'dec26-blob-lilac',1000,{cx:540,y:385}); await t.asset(f,'dec26-cat-passion-up',600,{x:50,y:455}); await t.asset(f,'can-passion-shadow',440,{x:606,bottom:1240});
  await t.logo(f,240,{cx:540,y:1258}); return f; };
const gameIntro=async t=>{ const f=t.frame(1080,1920,{}); await t.logo(f,200,{cx:540,y:255}); t.add(f,t.head('كمل الجملة',{fontSize:170}),{cx:540,y:320});
  t.add(f,t.text('نعطيك بداية الجملة... وانت كملها',{fontSize:46,fill:t.C.grey}),{cx:540,y:560}); t.add(f,t.comp.panelDoc(860,470,{r:44}),{cx:540,y:680});
  ['اقرا بداية الجملة','اكتب جوابك في المربع','أحلى الأجوبة بننشرها بكرة'].forEach((s,i)=>{ const cy=770+i*145; t.add(f,t.comp.stepDoc(i+1,{r:44,size:52}),{cx:890,cy}); t.add(f,t.text(s,{fontSize:46,align:'right'}),{right:820,cy}); });
  await t.asset(f,'dec26-pose-writing',760,{cx:540,y:1170}); return f; };
const game1=async t=>{ const f=t.frame(1080,1920,{}); await t.logo(f,200,{cx:540,y:255}); t.add(f,t.el.pill('كمل الجملة ١/٦',{h:76,size:36}),{cx:540,y:345}); t.add(f,t.head('أكثر شي يعدل مزاجي...',{fontSize:120}),{cx:540,y:470});
  t.add(f,t.box({width:860,height:400,cornerRadius:44,fill:t.C.panel,stroke:'#D5D3CF',strokeWidth:4,dash:[18,14]}),{cx:540,y:690}); t.add(f,t.icon('chat',120,'#BDBAB5',{strokeWidth:2}),{cx:540,cy:890});
  await t.asset(f,'dec26-pose-big-headphones',900,{cx:540,bottom:1920}); return f; };
const gamePoll=async t=>{ const f=t.frame(1080,1920,{}); await t.logo(f,200,{cx:540,y:255}); t.add(f,t.head('مو رايكم نلعب لعبة\nمعكم 😆؟',{fontSize:130,align:'center'}),{cx:540,y:345});
  t.add(f,t.text('إذا الأغلبية قالوا نعم... نبدأ',{fontSize:46,fill:t.C.grey}),{cx:540,y:690}); t.add(f,t.box({width:860,height:300,cornerRadius:44,fill:t.C.panel}),{cx:540,y:800});
  ['نعم','لا'].forEach((s,i)=>{ const cx=i?338:742; t.add(f,t.box({width:370,height:180,cornerRadius:36,fill:t.C.paper}),{cx,cy:950}); t.add(f,t.head(s,{fontSize:100}),{cx,cy:950}); });
  await t.asset(f,'dec26-pose-big-peek',900,{cx:540,bottom:1800}); return f; };
const where=async t=>{ const f=t.frame(1080,1920,{}); t.add(f,t.head('وين تلقانا؟',{fontSize:180}),{cx:540,y:290}); await t.asset(f,'dec26-blob-yellow',940,{cx:540,y:570}); await t.asset(f,'dec26-cat-walk',560,{cx:540,y:560});
  t.add(f,t.comp.bioDoc('الخريطة في البايو',{h:92}),{cx:540,y:1475}); await t.logo(f,210,{cx:540,y:1625}); return f; };
/* only here: our own picture in the winner's frame, our own handle instead of a name to fill in */
const ownPhoto=async(t,o,f)=>{ f.find('Text').forEach(n=>n.text(n.text().replace('@username',t.B.handle)));
  const p=f.find('Image').find(n=>n.getAttr('imgId')==='brand:gt-photo-sample'); if(p){ const im=await BD.getImg('brand:dec26-ps-choice'), ar=p.width()/p.height(), h=Math.round(im.w/ar);
    const c=document.createElement('canvas'); c.width=im.w; c.height=h; c.getContext('2d').drawImage(im.el,0,-Math.round((im.h-h)*.8)); const id='guide:photo'; BD.IMGS.set(id,{...im,id,el:c,w:c.width,h}); p.setAttrs({imgId:id,crop:undefined}); p.image(c); } return f; };

const SHOTS=[
  {id:'mla-goats',run:cover,o:{art:'dec26-mla-goat',low:135,a:'مين اكتشف القهوة؟',b:'الماعز!'}},
  {id:'mla-fruit',run:cover,o:{art:'dec26-mla-fruit-cherry',low:40,a:'القهوة...',b:'فاكهة!'}},
  {id:'mla-mocha',run:cover,o:{art:'dec26-mla-mocha-port',low:0,a:'الموكا...',b:'اسمها من ميناء يمني!'}},
  {id:'mla-word',run:cover,o:{art:'dec26-mla-b2',low:165,a:'كلمة Coffee',b:'أصلها عربي!'}},
  {id:'gt-launch',tpl:'gt-launch-carousel'},{id:'gt-winner',tpl:'gt-story-winner',run:ownPhoto},{id:'gt-voucher',tpl:'gt-voucher-1'},
  {id:'game-intro',run:gameIntro},{id:'game-1',run:game1},{id:'game-poll',run:gamePoll},
  {id:'new-label',run:newLabel},{id:'coffee-journey',run:journey},{id:'restock-post',tpl:'restock-post'},{id:'passion-post',run:passion},
  {id:'story-morning',tpl:'dec26-photo-morning'},{id:'story-pick',tpl:'dec26-photo-choice'},{id:'story-where',run:where},{id:'story-ice',tpl:'dec26-photo-ice'},{id:'nd-greeting',tpl:'nd-greeting'}
];
const named=[...new Set([...fs.readFileSync(path.join(ROOT,'brands',BRAND_ID,'guide.js'),'utf8').matchAll(/guide\/([\w-]+)\.jpg/g)].map(m=>m[1]))];
const gap=named.filter(n=>!SHOTS.some(s=>s.id===n)); if(gap.length){ console.error('guide.js names pictures this script cannot make: '+gap.join(', ')); process.exit(1); }
const bad=only.filter(n=>!SHOTS.some(s=>s.id===n)); if(bad.length){ console.error('No such picture: '+bad.join(', ')); process.exit(1); }

const proxy=process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'}:undefined;
const browser=await chromium.launch(proxy?{proxy}:{}); fs.mkdirSync(OUT,{recursive:true}); let failed=0;
for(const s of SHOTS.filter(s=>!only.length||only.includes(s.id))){
  const ctx=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true,serviceWorkers:'block'});
  try{ await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
    const file=DOCS&&path.join(DOCS,s.id+'.json'), real=file&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null, doc=real&&(real.doc||(real.recipe&&real.recipe.doc)||real);
    if(doc) await ctx.route('**/guide-real.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(doc)}));
    const pg=await ctx.newPage(), errs=[]; pg.on('pageerror',e=>errs.push(e.message));
    await pg.goto(BASE+'tools/create.html?tpl='+(doc?'one-word':s.tpl||'one-word')); await pg.waitForFunction(()=>window.CRUI&&window.BD&&BD.util.frames().length>0,null,{timeout:60000});
    const res=await pg.evaluate(async({src,o,tpl,doc,max})=>{
      const t=CR.templateHelper({at:{x:6000,y:0}}); t.at={x:6000,y:0}; for(const [fa,st] of [[t.display,''],[t.body,'800'],[t.body,'600']]) await BD.ensureFont(fa,st);
      let f; if(doc) f=(await CR.LAYOUTS.doc(t,{},{doc:'guide-real.json'}))[0]; else { f=tpl?BD.util.frames()[0]:null; if(src) f=await (0,eval)('('+src+')')(t,o,f); }
      await document.fonts.ready; await BD.hdReady(); await new Promise(r=>setTimeout(r,500)); if(![t.display,t.body].every(n=>[...document.fonts].some(x=>x.family.replace(/["']/g,'')===n&&x.status==='loaded'))) return {error:'the brand fonts did not load'};
      const text=f.find('Text').map(n=>n.text()).join(' | '), big=BD.renderFrame(f,2), c=document.createElement('canvas'); c.width=1080; c.height=Math.round(1080*big.height/big.width); const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.imageSmoothingQuality='high'; x.drawImage(big,0,0,c.width,c.height);
      let q=.86, url; do{ url=c.toDataURL('image/jpeg',q); q-=.03; }while(url.length*.75>max&&q>.6);
      const banned=((t.B.rules||{}).banned||[]).flatMap(b=>b.words).filter(w=>w.length>3&&text.includes(w)); return {url,q:q+.03,text,banned,ask:text.includes(t.B.phrases.write)}; },{src:s.run&&!doc?s.run.toString():null,o:s.o||null,tpl:!!s.tpl,doc:!!doc,max:MAX});
    if(res.error||errs.length) throw new Error(res.error||errs[0]); if(res.banned.length||res.ask) throw new Error('words we do not show: '+(res.banned.join(', ')||'an unfilled spot'));
    const buf=Buffer.from(res.url.split(',')[1],'base64'); fs.writeFileSync(path.join(OUT,s.id+'.jpg'),buf); console.log('ok   '+s.id.padEnd(16)+(buf.length/1024).toFixed(0).padStart(4)+' KB  q'+res.q.toFixed(2)+'  '+(doc?'saved design':s.tpl||'built'));
  }catch(e){ failed++; console.log('FAIL '+s.id+' '+String(e&&e.message||e).split('\n')[0]); } finally{ await ctx.close(); } }
await browser.close(); process.exit(failed?1:0);
