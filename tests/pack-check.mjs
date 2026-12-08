/* 3.18.0 Pack check: is an occasion pack ready? No browser, a few seconds.
   node tests/pack-check.mjs                 every pack the kit lists (and the suite: PASS / FAIL lines, exit 1 on a problem)
   node tests/pack-check.mjs ramadan27       one pack, listed or not yet (the folder brands/<brand>/packs/ramadan27/)
   BRAND=<id>                                another brand (default 1stchoice)
   Problems (the pack would break something) fail; notes (worth doing, nothing breaks) are listed but pass:
   - pack.js runs and calls Studio.registerPack; its id is the folder name; it has a name
   - dates: {from:'MM-DD',to:'MM-DD'} every year, or [{from:'YYYY-MM-DD',to:'YYYY-MM-DD'},...]; real days, from before to (a yearly range may cross New Year)
   - every id (assets, templates, text fills) is unique across the whole kit; note when it does not start with the pack id
   - every file and preview a pack points to exists; Create template documents are valid JSON; big pictures are a note
   - templates use the pack's chip (templateCat.id); text fills and aliases point at assets that exist; colours are #RRGGBB
   - notes: a template with no Templates preview yet (node tests/tplthumbs.mjs <ids>), a pack not listed in brand.js yet,
     Arabic wording that is not an approved phrase (the owner approves new lines). Pictures need nothing in sw.js: they are kept offline once seen. */
import fs from 'fs'; import path from 'path';
const ROOT=path.resolve(new URL('..',import.meta.url).pathname), BRAND=process.env.BRAND||'1stchoice', BDIR=path.join(ROOT,'brands',BRAND);
const read=f=>fs.readFileSync(f,'utf8');
let B=null; new Function('Studio',read(path.join(BDIR,'brand.js')))({registerBrand:b=>{ B=b; }});
if(!B){ console.log('FAIL brand.js did not register a brand'); process.exit(1); }
const loadPack=pid=>{ const f=path.join(BDIR,'packs',pid,'pack.js'); if(!fs.existsSync(f)) return {err:'no pack.js in brands/'+BRAND+'/packs/'+pid+'/'};
  let p=null; try{ new Function('Studio',read(f))({registerPack:x=>{ p=x; }}); }catch(e){ return {err:'pack.js has an error: '+e.message}; }
  return p?{p}:{err:'pack.js never calls Studio.registerPack({...})'}; };
const want=process.argv[2], listed=B.packs||[], ids=want?[want]:listed.slice();
/* every phrase the kit approves, any depth */
const approved=new Set(); const walk=v=>{ if(typeof v==='string') approved.add(v.trim()); else if(Array.isArray(v)) v.forEach(walk); else if(v&&typeof v==='object') Object.values(v).forEach(walk); };
walk(B.phrases||{});
const AR=/[؀-ۿ]/;
/* ids used by brand.js itself and by the other packs, to find clashes */
const owner=new Map(); const claim=(id,who)=>{ if(!id) return; (owner.get(id)||owner.set(id,[]).get(id)).push(who); };
(B.assets||[]).forEach(a=>claim(a.id,'brand.js')); ((B.create||{}).templates||[]).forEach(t=>claim(t.id,'brand.js')); (B.textFills||[]).forEach(t=>claim(t.id,'brand.js'));
const packs={}; for(const pid of new Set([...listed,...ids])){ const r=loadPack(pid); packs[pid]=r; if(r.p){ const p=r.p; [...(p.assets||[]),...(p.templates||[]),...(p.textFills||[])].forEach(x=>claim(x&&x.id,'pack '+pid)); } }
const allAssets=new Set([...(B.assets||[]).map(a=>a.id),...Object.values(packs).flatMap(r=>r.p?(r.p.assets||[]).map(a=>a.id):[])]);

let fails=0; const out=[];
const okDay=(m,d,y)=>{ const dt=new Date(y||2028,m-1,d); return dt.getMonth()===m-1&&dt.getDate()===d; };   // 2028: a leap year, so 02-29 is allowed yearly
for(const pid of ids){
  const probs=[], notes=[], r=packs[pid];
  if(r.err){ probs.push(r.err); }
  else { const p=r.p, rel=f=>path.join(BDIR,f);
    if(p.id!==pid) probs.push(`id is '${p.id}' but the folder is '${pid}': they must match`);
    if(!p.name) probs.push('no name (shown on the banner and the chip)');
    /* dates */
    const ds=p.dates;
    if(ds&&!Array.isArray(ds)){ const mm=s=>/^(\d\d)-(\d\d)$/.exec(s||''); const a=mm(ds.from), b=mm(ds.to);
      if(!a||!b) probs.push(`dates must be {from:'MM-DD',to:'MM-DD'} (got ${JSON.stringify(ds)})`);
      else if(!okDay(+a[1],+a[2])||!okDay(+b[1],+b[2])) probs.push(`dates has a day that does not exist (${ds.from} to ${ds.to})`); }
    else if(Array.isArray(ds)) ds.forEach((d,i)=>{ const f=/^(\d{4})-(\d\d)-(\d\d)$/.exec(d&&d.from||''), t=/^(\d{4})-(\d\d)-(\d\d)$/.exec(d&&d.to||'');
      if(!f||!t) probs.push(`dates[${i}] must be {from:'YYYY-MM-DD',to:'YYYY-MM-DD'} (got ${JSON.stringify(d)})`);
      else if(!okDay(+f[2],+f[3],+f[1])||!okDay(+t[2],+t[3],+t[1])) probs.push(`dates[${i}] has a day that does not exist`);
      else if(d.from>d.to) probs.push(`dates[${i}] ends (${d.to}) before it starts (${d.from})`); });
    if(p.banner&&!(p.banner.title)) probs.push('banner has no title');
    if(p.banner&&!p.templateCat) notes.push('the banner\'s "Open templates" needs a templateCat to open');
    if(p.banner&&Array.isArray(ds)&&!ds.length) notes.push('a banner with no dates never shows');
    /* ids */
    const loose=[]; const mine=[...(p.assets||[]),...(p.templates||[]),...(p.textFills||[])];
    mine.forEach(x=>{ if(!x||!x.id){ probs.push('an entry has no id: '+JSON.stringify(x).slice(0,80)); return; }
      const who=owner.get(x.id)||[]; if(who.length>1) probs.push(`id '${x.id}' is used ${who.length} times (${[...new Set(who)].join(', ')}): ids must be unique across the kit`);
      if(!x.id.startsWith(pid)&&!x.id.startsWith(pid.replace(/\d+$/,''))) loose.push(x.id); });
    if(loose.length) notes.push(`${loose.length} id${loose.length>1?'s do':' does'} not start with the pack id (${pid}-…), so a later pack could clash: ${loose.slice(0,3).join(', ')}${loose.length>3?' …':''} (never rename ids that shipped)`);
    /* files */
    const big=[]; const file=(f,what)=>{ if(!f) return; if(!fs.existsSync(rel(f))){ probs.push(`${what}: ${f} is missing`); return; } const s=fs.statSync(rel(f)).size; if(/\.(png|jpe?g|webp)$/i.test(f)&&s>1.5e6) big.push(f+' '+(s/1e6).toFixed(1)+' MB');
 };
    (p.assets||[]).forEach(a=>{ file(a.file,'asset '+a.id); file(a.prev,'preview of '+a.id); if(!a.file) probs.push(`asset '${a.id}' has no file`); });
    (p.templates||[]).forEach(t=>{ if(t.doc){ file(t.doc,'template '+t.id); if(fs.existsSync(rel(t.doc))){ try{ JSON.parse(read(rel(t.doc))); }catch(e){ probs.push(`template ${t.id}: ${t.doc} is not valid JSON (${e.message.slice(0,60)})`); } } }
      if(p.templateCat&&t.cat!==p.templateCat.id) probs.push(`template '${t.id}' has cat '${t.cat}' but the pack's chip is '${p.templateCat.id}': it would not show under the chip`);
      if(!fs.existsSync(path.join(ROOT,'assets','thumbs',BRAND,'tpl',t.id+'.jpg'))) notes.push(`template '${t.id}' has no Templates preview yet: node tests/tplthumbs.mjs ${t.id}`); });
    if(big.length) notes.push('big pictures (slow on a phone; ~1 MB is plenty): '+big.slice(0,3).join(', ')+(big.length>3?' …':''));
    (p.textFills||[]).forEach(t=>{ if(t.asset&&!allAssets.has(t.asset)) probs.push(`text fill '${t.id}' points at asset '${t.asset}', which is not in the kit`); if(t.color&&!/^#[0-9a-f]{6}$/i.test(t.color)) probs.push(`text fill '${t.id}' colour '${t.color}' is not #RRGGBB`); });
    (p.palette||[]).forEach(c=>{ if(!c||!/^#[0-9a-f]{6}$/i.test(c.hex||'')) probs.push(`palette colour ${JSON.stringify(c)} needs hex:'#RRGGBB'`); });
    Object.entries(p.aliases||{}).forEach(([a,b])=>{ if(!allAssets.has(b)) probs.push(`alias '${a}' → '${b}': '${b}' is not an asset in the kit`); });
    (p.reels||[]).forEach(rl=>{ const id=typeof rl==='string'?rl:rl&&rl.id; if(id&&!fs.existsSync(path.join(BDIR,'reels',id))) probs.push(`reel '${id}' has no folder brands/${BRAND}/reels/${id}/`); });
    /* wording */
    const words=[p.name,p.banner&&p.banner.title,p.banner&&p.banner.sub,p.templateCat&&p.templateCat.label,...(p.templates||[]).flatMap(t=>[t.label,t.sub])].filter(s=>typeof s==='string'&&AR.test(s));
    words.forEach(w=>{ if(!approved.has(w.trim())) notes.push(`Arabic wording not in the approved phrases yet (the owner approves it): «${w}»`); });
    if(!listed.includes(pid)) notes.push(`not listed in brand.js yet: add '${pid}' to packs:[…] to switch it on`);
  }
  const dedup=a=>[...new Set(a)];
  if(probs.length){ fails++; dedup(probs).forEach(m=>out.push(`FAIL ${pid}: ${m}`)); } else out.push(`PASS ${pid}: ready`+(notes.length?` (${dedup(notes).length} note${dedup(notes).length>1?'s':''})`:''));
  dedup(notes).slice(0,12).forEach(m=>out.push(`  note ${pid}: ${m}`)); if(dedup(notes).length>12) out.push(`  note ${pid}: … and ${dedup(notes).length-12} more`);
}
if(!ids.length) out.push('PASS no packs listed in brand.js');
console.log(out.join('\n')); console.log((ids.length-fails)+' passed, '+fails+' failed'); process.exit(fails?1:0);
