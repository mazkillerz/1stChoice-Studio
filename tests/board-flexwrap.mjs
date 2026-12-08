/* 2.82.0 Board flex: Wrap and Fill width (lab/board-flex.js, preview).
   1. A row stack in a frame (fixed width) with Wrap: things that don't fit go to the next line, lines a gap apart, each inside the padding;
      Spread "Centre" centres each line on its own; turning Wrap off puts them back on one line.
   2. A group row stack with a set width wraps too and its box grows taller to hold the lines.
   3. Fill width in a column frame: texts (and rectangles) take the inner width; a picture-like kind is not stretched; off leaves widths alone.
   4. The panel shows "Wrap onto more lines" only for a row that does not fit its contents, "Texts and boxes fill the width" only for a column;
      the toggles save in the 'flex' attribute; undo brings the old layout back; save + reopen keeps it; no page errors.
   Run: node tests/board-flexwrap.mjs (server on :8080, or BASE=...). */
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:8080/';
const b=await chromium.launch(); let fails=0, n=0; const errs=[];
const ok=(name,c,i)=>{ n++; if(!c) fails++; console.log((c?'PASS ':'FAIL ')+name+(!c&&i!==undefined?' '+JSON.stringify(i):'')); };
const near=(a,v,t=.6)=>Math.abs(a-v)<=t;
const HELP=()=>{ window.T={ f:()=>BD.util.frames()[0],
  txt:(s,x,y,fs)=>{ const f=BD.util.frames()[0]; const t=BD.make.text(s,{fontSize:fs||60,x,y}); f.add(t); return t; },
  rects:c=>BD.flex.kids(c||BD.util.frames()[0]).map(n=>{ const r=n.getClientRect({relativeTo:c||BD.util.frames()[0],skipShadow:true}); return {x:r.x,y:r.y,w:r.width,h:r.height,k:n.getAttr('kind')}; }) }; };
async function ready(pg){ await pg.waitForFunction(()=>window.BD&&BD.util&&BD.util.frames().length>0); await pg.evaluate(HELP); await pg.waitForTimeout(600); }
async function page(path){ const ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}); await ctx.addInitScript(()=>{ localStorage.setItem('studio:lab','"1"'); });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(String(e.stack||e))); pg.on('console',m=>{ if(m.type()==='error'&&!/status of 404|fonts\.g|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await pg.goto(BASE+path); await ready(pg); return {pg,ctx}; }
const lines=rs=>{ const ys=[...new Set(rs.map(r=>Math.round(r.y)))].sort((a,b)=>a-b); return ys.map(y=>rs.filter(r=>Math.round(r.y)===y)); };

/* 1: frame row + wrap */
{ const {pg,ctx}=await page('lab/board.html?preset=square&flex=1');
  await pg.evaluate(()=>{ ['Cold','Brew','Classic','Passion','Oman','Fresh'].forEach((s,i)=>T.txt(s,100+i*150,500,90)); BD.changed(); BD.flex.add(T.f(),{dir:'row',gap:30,px:60,py:60}); BD.select([T.f()]); });
  await pg.waitForTimeout(500);
  const W=await pg.evaluate(()=>BD.util.fsize(T.f()).w);
  let rs=await pg.evaluate(()=>T.rects());
  ok('a row without Wrap is one line (wider than the frame)',lines(rs).length===1&&rs[rs.length-1].x+rs[rs.length-1].w>W,{W,last:rs[rs.length-1]});
  ok('panel: Wrap shows for a row that does not fit its contents',await pg.locator('#props input[data-k="flexWrap"]').count()===1);
  ok('panel: no Fill width for a row',await pg.locator('#props input[data-k="flexStretch"]').count()===0);
  await pg.locator('#props input[data-k="flexWrap"]').check({force:true}); await pg.waitForTimeout(500);
  rs=await pg.evaluate(()=>T.rects()); const L=lines(rs);
  ok('Wrap on: saved as flex.wrap',await pg.evaluate(()=>T.f().getAttr('flex').wrap===true));
  ok('Wrap on: more than one line',L.length>=2,L.map(l=>l.length));
  ok('every thing stays inside the padding',rs.every(r=>r.x>=60-.6&&r.x+r.w<=W-60+.6),rs);
  ok('lines are a gap apart',L.every((l,i)=>i===0||near(l[0].y,Math.max(...L[i-1].map(r=>r.y+r.h))+30,1)),L.map(l=>l.map(r=>[r.y,r.h])));
  ok('things on a line are a gap apart, from the left padding',L.every(l=>near(l[0].x,60)&&l.every((r,i)=>i===0||near(r.x,l[i-1].x+l[i-1].w+30))),L);
  await pg.click('#props [data-seg="flexJustify"][data-v="center"]'); await pg.waitForTimeout(450);
  rs=await pg.evaluate(()=>T.rects());
  ok('Spread Centre centres each line on its own',lines(rs).every(l=>near(l[0].x-60,(W-60)-(l[l.length-1].x+l[l.length-1].w),1.2)),lines(rs).map(l=>[l[0].x,l[l.length-1].x+l[l.length-1].w]));
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(400); await pg.keyboard.press('Control+z'); await pg.waitForTimeout(500);
  ok('undo twice: back to one line, no wrap',await pg.evaluate(()=>!T.f().getAttr('flex').wrap)&&lines(await pg.evaluate(()=>T.rects())).length===1);
  await pg.keyboard.press('Control+Shift+z'); await pg.waitForTimeout(500);
  ok('redo: wrapped again',lines(await pg.evaluate(()=>T.rects())).length>=2);
  /* save + reopen */
  const before=await pg.evaluate(()=>T.rects());
  await pg.evaluate(()=>BD.saveNow&&BD.saveNow()); await pg.waitForTimeout(900);
  await pg.reload(); await ready(pg);
  const after=await pg.evaluate(()=>T.rects());
  ok('reopen keeps the wrapped layout',after.length===before.length&&after.every((r,i)=>near(r.x,before[i].x,1)&&near(r.y,before[i].y,1)),{before:before.slice(0,3),after:after.slice(0,3)});
  await ctx.close(); }

/* 2: group row with a set width */
{ const {pg,ctx}=await page('lab/board.html?preset=square&flex=1');
  const r=await pg.evaluate(()=>{ ['A','B','C','D','E'].forEach((s,i)=>T.txt(s,100+i*130,300,80)); BD.changed(); BD.select(BD.flex.kids(T.f())); const g=BD.flex.stack('row'); BD.flex.set(g,{gap:20,hug:false}); BD.flex.set(g,{w:300,wrap:true});
    const bg=g.findOne('.flex-bg'); return {h:bg.height(),w:bg.width(),rs:T.rects(g)}; });
  ok('group with a set width wraps',lines(r.rs).length>=2,r.rs);
  ok('its box keeps the width and grows taller to hold the lines',near(r.w,300)&&near(r.h,Math.max(...r.rs.map(x=>x.y+x.h)),1),r);
  await ctx.close(); }

/* 3: fill width in a column */
{ const {pg,ctx}=await page('lab/board.html?preset=square&flex=1');
  await pg.evaluate(()=>{ T.txt('Menu',200,100,80); T.txt('Classic',300,300,60); const f=T.f(); const r=BD.make.rect?BD.make.rect({x:200,y:500,width:200,height:80}):null; if(r) f.add(r); BD.changed(); BD.flex.add(f,{dir:'col',gap:20,px:80,py:80}); BD.select([f]); });
  await pg.waitForTimeout(500);
  ok('panel: Fill width shows for a column',await pg.locator('#props input[data-k="flexStretch"]').count()===1);
  ok('panel: no Wrap for a column',await pg.locator('#props input[data-k="flexWrap"]').count()===0);
  const w0=await pg.evaluate(()=>T.rects().map(r=>r.w));
  await pg.locator('#props input[data-k="flexStretch"]').check({force:true}); await pg.waitForTimeout(500);
  const W=await pg.evaluate(()=>BD.util.fsize(T.f()).w), rs=await pg.evaluate(()=>T.rects());
  ok('Fill width on: saved as flex.stretch',await pg.evaluate(()=>T.f().getAttr('flex').stretch===true));
  ok('texts (and boxes) take the inner width',rs.filter(r=>r.k==='text'||r.k==='rect').every(r=>near(r.w,W-160,2)&&near(r.x,80,1)),{W,rs});
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(500);
  const w1=await pg.evaluate(()=>T.rects().map(r=>r.w));
  ok('undo puts the widths back',w1.every((w,i)=>near(w,w0[i],1)),{w0,w1});
  await ctx.close(); }

console.log(errs.length?'FAIL page errors '+JSON.stringify(errs.slice(0,3)):'PASS no page errors'); if(errs.length) fails++; n++;
console.log(`\nboard-flexwrap: ${n-fails} passed, ${fails} failed`); await b.close(); process.exit(fails?1:0);
