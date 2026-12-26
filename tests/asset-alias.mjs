/* A renamed kit picture still loads in saved designs: Create and the Board follow the kit's `aliases` (the saved story "Morning cold brew"
   lost its window scene when dec26-st-morning became dec26-story-morning). */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
let bad=0; const ok=(n,c,i)=>{ if(!c) bad++; console.log((c?'PASS ':'FAIL ')+n+(i?' ('+i+')':'')); };
const b=await chromium.launch();
for(const [name,url] of [['Create','tools/create.html'],['Board','lab/board.html?preset=story']]){
  const ctx=await b.newContext({serviceWorkers:'block'}); await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  await ctx.addInitScript(()=>localStorage.setItem('studio:welcome','1'));
  const p=await ctx.newPage(); await p.goto(BASE+url); await p.waitForFunction(()=>window.BD&&BD.getImg&&window.Studio&&Studio.lab&&Studio.lab.brandAssets().length>20,null,{timeout:20000});
  const r=await p.evaluate(async()=>{ const g=async id=>{ const v=await BD.getImg('brand:'+id); return v?v.w+'x'+v.h:null; }; return [await g('dec26-st-morning'),await g('dec26-story-morning'),await g('no-such-picture')]; });
  ok(name+': the old id gives the same picture',!!r[0]&&r[0]===r[1],r.join(' ')); ok(name+': an unknown id still gives nothing',r[2]===null); await ctx.close(); }
await b.close(); process.exit(bad?1:0);
