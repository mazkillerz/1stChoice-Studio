/* 1st Choice Got Talent (2.4.2): the always-on 'gt' pack (brands/1stchoice/packs/gt) gives 7 layered Create templates under a Got Talent chip:
   the launch carousel (3 slides) and monthly results carousel (7 slides) as ONE template each, plus 3 stories and the two winner videos (a video spot in the drawn frame).
   Each opens at its size with every slide and every piece as its own layer (no flat background picture), Arabic text editable, the follower photo is a
   replaceable photo, and Save gives a 2× PNG. Phone 390×844 touch + 1280×800. Run: server on :8080 (BASE=...), node tests/got-talent.mjs. */
import { chromium } from 'playwright';
import { TPL, listTags, pickTags } from './_tagsheet.mjs';
import fs from 'fs';
import { loadKit } from './kit.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const ROOT=new URL('../',import.meta.url).pathname;
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const OUT=fs.mkdtempSync('/tmp/gttest-');
const pngSize=f=>{ const x=fs.readFileSync(f); return [x.readUInt32BE(16),x.readUInt32BE(20)]; };
const BRAND=loadKit(ROOT,'1stchoice');
const SZ={post:[1080,1350],story:[1080,1920]};
let fails=0; const ok=(n,c,i)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n+(i!==undefined&&!c?' '+JSON.stringify(i):'')); };
const defs=BRAND.create.templates.filter(d=>d.cat==='gottalent');
ok('brand lists 13 Got Talent templates (2 winner videos first, 2 carousels, 3 stories, 4 voucher posts, 2 voucher stories) and a Got Talent chip',defs.length===13&&defs[0].id==='gt-video-post'&&defs[1].id==='gt-video-story'&&defs.filter(d=>d.pages>1).map(d=>d.pages).join()==='3,7'&&(BRAND.templateCats||[]).some(c=>c.id==='gottalent'),defs.length);
ok('every template file exists and every picture it uses is in the kit',defs.every(d=>{ const doc=JSON.parse(fs.readFileSync(ROOT+'brands/1stchoice/'+d.doc,'utf8'));
  return doc.nodes.flatMap(f=>f.k).filter(k=>k.c==='Image').every(k=>BRAND.assets.some(a=>'brand:'+a.id===k.a.imgId&&fs.existsSync(ROOT+'brands/1stchoice/'+a.file))); }));
ok('every template has a shipped thumbnail',defs.every(d=>fs.existsSync(ROOT+'assets/thumbs/1stchoice/tpl/'+d.id+'.jpg')));
const b=await chromium.launch(); const errs=[];
for(const [tag,o] of Object.entries({phone:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},desk:{viewport:{width:1280,height:800}}})){
  const ctx=await b.newContext({...o,serviceWorkers:'block',acceptDownloads:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(tag+' '+e.message));
  for(const d of defs){ const doc=JSON.parse(fs.readFileSync(ROOT+'brands/1stchoice/'+d.doc,'utf8')), [w,h]=SZ[d.size];
    await pg.goto(BASE+'tools/create.html?tpl='+d.id); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:30000}); await pg.waitForTimeout(500);
    const r=await pg.evaluate(()=>BD.util.frames().map(f=>{ const kids=f.getChildren(n=>n.name()==='obj');
      return {fw:f.getAttr('fw'),fh:f.getAttr('fh'),n:kids.length,texts:kids.filter(k=>k.className==='Text').map(t=>t.text()),locked:kids.filter(k=>k.getAttr('locked')).length,photos:kids.filter(k=>k.getAttr('kind')==='image').length,slots:kids.filter(k=>k.getAttr('media')==='video').length}; }));
    ok(`${tag} ${d.id}: one design with ${doc.nodes.length} page(s)`,r.length===doc.nodes.length&&r.length===(d.pages||1),r.length);
    r.forEach((p,i)=>{ const K=doc.nodes[i].k;
      ok(`${tag} ${d.id} page ${i+1}: ${w}×${h}, every piece a layer (${p.n}), Arabic text editable`,p.fw===w&&p.fh===h&&p.n===K.length-1&&p.n>=4&&p.locked===0&&p.texts.some(t=>/[؀-ۿ]/.test(t)),p);
      if(/video/i.test(doc.nodes[i].a.label)) ok(`${tag} ${d.id}: the video has its own spot behind the frame`,p.photos===0&&p.slots===1,p);
      else if(/Winner/.test(doc.nodes[i].a.label)) ok(`${tag} ${d.id} page ${i+1}: the follower photo is a replaceable photo`,p.photos===1,p); }); }
  const d=defs.find(x=>x.id==='gt-story-winner'); await pg.goto(BASE+'tools/create.html?tpl='+d.id); await pg.waitForFunction(()=>window.CRUI&&BD.util.frames().length>0,null,{timeout:30000}); await pg.waitForTimeout(500);
  await (tag==='phone'?pg.tap('#crBar [data-cr="save"]'):pg.click('#crBar [data-cr="save"]')); await pg.waitForTimeout(400);
  const [dl]=await Promise.all([pg.waitForEvent('download',{timeout:60000}),tag==='phone'?pg.tap('#crGo'):pg.click('#crGo')]); const f=OUT+'/'+tag+'-'+dl.suggestedFilename(); await dl.saveAs(f);
  ok(tag+' gt-story-winner: Save image is 2160×3840 PNG',JSON.stringify(pngSize(f))==='[2160,3840]',pngSize(f));
  await pg.goto(BASE+'index.html#templates'); await pg.waitForSelector('.tp-chip',{timeout:15000});
  ok(tag+': Templates has a Got Talent tag (bsr-tpl: packs are tags)',(await listTags(pg,TPL)).filter(x=>x.t==='Got Talent').length===1);
  await pickTags(pg,TPL,['Got Talent']); await pg.waitForTimeout(600);
  const ids=await pg.evaluate(()=>[...document.querySelectorAll('#templatesView .tp-body a.tp-card')].map(a=>a.getAttribute('href')||''));
  ok(tag+': the tag lists the 13 Got Talent templates',ids.length===13&&ids.every(h=>/tpl=gt-/.test(h)),ids.length);
  await ctx.close(); }
ok('no page errors',!errs.length,errs.slice(0,3));
await b.close(); process.exit(fails?1:0);
