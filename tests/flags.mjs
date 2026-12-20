/* Preview flags (Studio.flags): 390x844 touch light + dark and 1280x800. bsr-settings (3.51.0): FLAGS is empty, so Settings has no
   Previews row and search no "Try preview"; team + cutout answer on, the old stored switches are cleared, links for gone ids do nothing. Needs BASE (default http://127.0.0.1:8080/). Exit 1 on any FAIL. */
import { chromium } from 'playwright';
import fs from 'fs';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const res=[]; const ok=(n,c,i)=>{ res.push((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
const b=await chromium.launch(), errs=[];
async function run(tag,opts){
  const ctx=await b.newContext({serviceWorkers:'block',...opts});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake}));
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(tag+': '+e.message));
  await pg.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','seen'); if(!sessionStorage.getItem('once')){ sessionStorage.setItem('once','1'); ['team','import','motion','cutout'].forEach(id=>localStorage.setItem('studio:flag:'+id,'1')); } }catch(_){} });
  await pg.goto(BASE+'index.html'); await pg.waitForSelector('#setBtn',{timeout:8000});
  const tap=s=>opts.hasTouch?pg.tap(s):pg.click(s), N=tag+': ';
  /* bsr-settings (3.51.0): nothing waits in Previews now: Team workflow and Remove background are part of Studio, Import and Moving stories are archived */
  const def=await pg.evaluate(()=>Studio.flags.list());
  ok(N+'no previews left',def.length===0,def);
  ok(N+'team and cutout are on for everyone, import and motion are off',await pg.evaluate(()=>Studio.flags.on('team')&&Studio.flags.on('cutout')&&!Studio.flags.on('import')&&!Studio.flags.on('motion')));
  ok(N+'the old stored switches were cleared',await pg.evaluate(()=>['team','import','motion','cutout'].every(id=>localStorage.getItem('studio:flag:'+id)===null)));
  await tap('#setBtn'); await pg.waitForSelector('dialog.set-dlg[open]');
  await tap('[data-set="g:about"]'); await pg.waitForSelector('dialog[open][data-group="about"]');
  ok(N+'Settings has no Previews row anywhere',await pg.evaluate(()=>!document.querySelector('[data-set=previews]')));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
  await pg.fill('#uq','preview'); await pg.waitForTimeout(500);
  ok(N+'search offers no "Try preview"',await pg.evaluate(()=>!/Try preview|Turn off preview/.test(document.body.innerText)));
  await pg.fill('#uq','dark mode'); await pg.waitForTimeout(500);
  ok(N+'search finds the App settings (look, dark mode)',await pg.evaluate(()=>/App settings/.test(document.body.innerText)));
  await pg.goto(BASE+'index.html?flag-motion=1&flag-nonsense=1'); await pg.waitForSelector('#setBtn');
  ok(N+'a ?flag-<id>=1 link for a gone preview does nothing',await pg.evaluate(()=>!Studio.flags.on('motion')&&localStorage.getItem('studio:flag:motion')===null&&localStorage.getItem('studio:flag:nonsense')===null));
  await ctx.close();
}
await run('phone light',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'});
await run('phone dark',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
await run('desktop',{viewport:{width:1280,height:800},colorScheme:'light'});
ok('no page errors',errs.length===0,errs.slice(0,3));
await b.close();
console.log(res.join('\n')); const f=res.filter(r=>r.startsWith('FAIL')).length; console.log(`\n${res.length-f} passed, ${f} failed`); process.exit(f?1:0);
