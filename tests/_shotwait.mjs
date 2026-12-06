import { chromium } from 'playwright';
import { supa, realCloudPage } from './_supa.mjs';
import { chooseTeam } from './_saveflow-helpers.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', OUT=process.argv[2];
const PHOTO=new URL('../brands/1stchoice/samples/pair.jpg',import.meta.url).pathname;
const b=await chromium.launch();
for(const scheme of ['light','dark']){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:scheme,deviceScaleFactor:2});
  const api=await supa(ctx); await realCloudPage(ctx,{config:{stallMs:2500}});
  await ctx.addInitScript(()=>{ navigator.canShare=()=>true; navigator.share=async()=>{}; });
  const pg=await ctx.newPage();
  await pg.goto(BASE+'tools/restock.html'); await pg.waitForFunction(()=>window.Studio&&Studio.debug,null,{polling:100});
  await pg.setInputFiles('#pick',PHOTO); await pg.waitForFunction(()=>{ const p=Studio.debug.S.photos[0]; return p&&p.img&&!p.sample; },null,{polling:100});
  await pg.tap('#barSave'); await pg.waitForTimeout(500); await chooseTeam(pg,'Restocks');
  api.mode[process.argv[3]||'offline']=process.argv[3]==='slowMs'?60000:true; await pg.tap('#save');
  await pg.waitForTimeout(process.argv[3]==='slowMs'?2500:4000);
  await pg.screenshot({path:OUT+'-'+scheme+'.png'}); await ctx.close(); }
await b.close();
