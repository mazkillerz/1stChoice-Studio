/* Run several suites at the same time and print one line each (name, pass, fail, seconds, first fails).
   Usage:  node tests/run.mjs smoke taste pins        the suites named
           node tests/run.mjs --changed [base]        smoke + taste + the suites mapped to the files changed since base
                                                      (default: origin/main, fetched first, so a stale local main never makes it run everything)
           node tests/run.mjs --quick                 smoke + taste + only the suites in tests/ you added or changed (while you work)
           node tests/run.mjs --all                   every suite except SKIP and the whole-file twins (home7, polish71, collage-grids, full, saved-versions, video-timeline, video, backgrounds, create-resize: their PART files run instead; --changed/--quick pick the parts too)
           --dry                                      only print which suites it would run, and why
           --no-retry                                 do not run a failed suite again alone (by default up to 4 red suites get one solo retry;
                                                      green alone is reported as a load flake, red again fails the run)
           tests/.timings.json (not in git)           the last time each suite took here; the slowest start first
           NOQUIET=1                                  keep the fixed page.waitForTimeout sleeps as written (default: tests/_quiet.mjs ends a sleep early
                                                      when nothing is scheduled to happen in it; see that file)
   assets/studio.js is mapped by WHERE it changed: lines inside tool() run the tool-page suites, lines inside home() the hub
   suites, a change to the VERSION line only What's New; anything else in it runs both.
   The slowest suites start first, so the run ends when the longest one does (see SLOW).
           JOBS=4 sets how many run at once (default: CPU count, at most 4).
   --all prints the total wall time; the slowest five suites are listed so a new slow one shows up at once. Keep a suite under ~120 s: split it
   into PARTs like home7/polish71 (each part file sets process.env.PART and imports the whole file).
   Each suite has its own browser and pages, so they do not share state; the http-server on :8080 serves them all. */
import { spawn, execSync } from 'child_process';
import os from 'os';
import fs from 'fs';
const sh0=c=>execSync(c,{encoding:'utf8',stdio:['ignore','pipe','ignore']});

/* file pattern → suites (mirrors the test map in .claude/skills/studio-improver/SKILL.md) */
const MAP=[
  /* video everywhere (3.72.0) */
  [/assets\/video-(engine|jobs)\.|assets\/vendor\/video|assets\/video-ffmpeg/,['video-engine','video-quality','video-create','video-editor-engine']],
  [/assets\/(video-(layers|controls)|photo-shapes)\.|tools\/create/,['video-create']],
  [/tools\/video|assets\/reel-(export|project)\.js/,['video-editor-engine','reel-export']],
  [/assets\/(cloud|config)\.js|tests\/(_supa|fakecloud)|supabase\/migrations/,['video-cloud']],
  [/assets\/(video-(play|jobs)|render|calendar|feed|teamassets|batch)\./,['video-hub','video-e2e']],
  [/^lab\/|assets\/(video-(layers|controls)|photo-shapes)\./,['video-board']],
  [/assets\/(video-|cloud\.)|tools\/create\.js/,['video-safety']],
  [/^tools\/(photo-story|restock|collage|offer|carousel|cinematic|new-place)|assets\/(video-|studio\.js)/,['video-tools']],
  [/assets\/(cloud|series)\.js|tests\/_supa/,['series-save']],
  [/packs\/gt\//,['got-talent','video-create']],
  /* UI/UX round (3.62.0–3.71.0) */
  [/assets\/(studio|ideas|calendar|templates|search)\.(js|css)|^index\.html|tests\/_ux10/,['ux10-hub','ux10-plan','ux10-find','ux10-sheets']],
  [/^(whats-new|tools\/board)\.html|assets\/(whatsnew|unfinished)\.|lab\/(board|lab)\.css/,['ux10-sheets']],
  /* bc-calm: words per screen */
  [/^lab\/|assets\/(studio|series|templates|image-layers)\.js|^index\.html|tools\/(create|board)\.|tests\/_words/,['bc-calm']],
  /* bc-hub: line icons, the tag Filter, Series on Home, calm headers (h1/h2/h3 = every header at 390 / 360 / 1280) */
  [/assets\/(studio|templates|series|unfinished|whatsnew|tagfilter|search)\.(js|css)|tools\/create\.(js|css)|^index\.html/,['bc-hub','bc-hub-h1','bc-hub-h2','bc-hub-h3']],
  [/assets\/tagfilter\.js/,['bsr-saved','bsr-tpl','home7-saved','templates','reels-hub']],
  /* bc-work: unfinished work, Series on save, Move to, series page */
  [/assets\/(studio|unfinished|wip|moveto|series|templates|cloud)\.(js|css)|lab\/board-studio\.js|tools\/(create|video)\.js|^index\.html|tests\/fakecloud\.js/,['bc-work']],
  /* Home start-up; r6: the New Home preview (home2) is archived */
  [/assets\/studio\.(js|css)|index\.html/,['faststart','r6-home','r6-nav','r6-align']],
  [/assets\/studio\.(js|css)|index\.html|assets\/back\.js|tools\/create\.js/,['bsr-settings','bsr-home']],   // bsr-settings: Settings groups + Home tool tiles
  /* r6: one editor (Create panels = tool-page panels) */
  [/assets\/search\.js|assets\/templates\.js|^index\.html|tools\/create\.(js|html|css)|tools\/video\.html/,['a11y-pass']],
  [/\.css$|^(index|whats-new)\.html|lab\/board\.html/,['a11y-motion']],   // 3.16.0: reduce motion, 320 px reflow, 11 px text floor
  [/^brands\/|assets\/rules\.js|tools\/(restock|offer)\.js/,['label-2026']],   // Dec 2026: newest cans, no "order now", old saved designs draw the same
  [/assets\/guide|brands\/[^/]+\/(guide|fonts\/pdf)|vendor\/(harfbuzz|bidi)/,['guide-pdf']],   // the PDF guideline (needs poppler)
  [/assets\/(guide|brandkit)|brands\/[^/]+\/guide|assets\/cloud\.js/,['brand-guide']],
  [/^brands\/|tools\/create-core|lab\/board\.js/,['asset-alias']],   // renamed kit pictures still load
  [/^brands\//,['pack-check','bk-packs']],[/assets\/brandkit\./,['bk-packs']],   // 3.18.0: every listed pack is ready (pack-check: no browser), Brand kit → Occasion packs
  [/tools\/collage\.js|assets\/studio\.(js|css)/,['tool-adv']],
  [/^tools\/create|assets\/studio\.(js|css)|assets\/stickers\.js/,['r6-editor','create-addfold','create-align','create-textfx','create-layers','create-sticker']],
  /* r6: Back returns where you came from */
  [/assets\/back\.js|assets\/templates\.js|assets\/whatsnew\.js|tools\/[^/]+\.html|whats-new\.html|lab\/(index|board)\.html/,['r6-nav']],
  /* r6: linked drafts (Continue / resume) */
  [/assets\/studio\.js|tools\/create\.(js|html)/,['r6-resume']],
  [/assets\/studio\.js|tools\/create\.js|tools\/video\.js|assets\/ideas\./,['idea-draft','cal-make']],
  [/tools\/(carousel|highlight|collage|photo-story)\.js/,['igframe','simplify245','simplify250','simplify255','simplify270','hl-profile','hl-names','hl-filled']],
  /* 2.5.3 same-name guard */
  [/assets\/cloud\.js|tests\/fakecloud\.js|assets\/studio\.js|assets\/search\.js/,['saved-words','search-plan','old-words']],
  [/assets\/cloud\.js|tests\/fakecloud\.js|tools\/create\.js|assets\/studio\.js/,['same-name']],
  [/assets\/studio\.js|assets\/calendar\./,['post-now']],
  /* 2.11.0 reminders */
  [/assets\/remind\.js|assets\/studio\.js|sw\.js/,['reminders','offline-tools']],
  /* BSR Part 7: one Remove background sheet (cutout-ui) for tool pages, Create, the Board and Team assets */
  [/assets\/cutout-ui\.|assets\/cutout-pro|tests\/bsr-cutout|tests\/fixtures\/cutout/,['bsr-cutout','cutout','cutout-pro','teamassets','teamassets-edit','cutout-touch','team-crop','cutout-pick']],
  /* round 3 (2.3.0) */
  [/assets\/teamassets\.|assets\/cutout-pro/,['teamassets','teamassets-edit','share-assets','simplify325','cutout-pro','cutout-pick','cutout-touch','sticker-look','team-recolour','team-library','team-crop','team-many']],[/assets\/cutout-touch\.|tests\/cutout-touch/,['cutout-touch','teamassets','teamassets-edit']],[/assets\/cutout-crop\.|tests\/team-crop/,['team-crop','teamassets','teamassets-edit']],[/tests\/teamassets-edit|team_assets|lab\/board\.js/,['teamassets-edit','board-assets']],[/tests\/fixtures\/cutout\/|tests\/cutout-pick/,['cutout-pick','cutout-pro']],[/assets\/ideas\./,['ideas','idea-pickday','ideas-thread','ideas-unread','voiceplay','r6-ideas','idea-make']],[/assets\/kpis\./,['kpis','kpi-pace','plantabs','instantplan','bsr-insta']],[/assets\/instagram\.|tests\/bsr-insta/,['bsr-insta','kpis']],[/assets\/cloud\.js|tests\/fakecloud\.js/,['teamassets','saveflow','idea-make','cloud-urlcache']],
  [/tools\/create\.js|tools\/video\.js|tools\/video-ui\.js|lab\/board-ui\.js|assets\/search\.js|assets\/welcome\.js/,['nav','saveflow']],[/tools\/video\.css/,['create-handles','video-misc']],
  /* mega round, Wave 2-3 (1.55.0) */
  [/assets\/cutout|assets\/vendor\/cutout/,['cutout']],
  [/assets\/calendar\.|assets\/captions\./,['calendar','calspeed','captions','post-now','feed','feed-move','cal-move','cal-copy','cal-make','cal-make-new','cal-wsum','cal-msum','instantplan','cal-idea','cal-undo']],
  [/assets\/feed\./,['feed','feed-move','calendar','calspeed']],
  [/assets\/review\./,['review']],[/assets\/rules\./,['rules','captions']],[/assets\/phrasebook\./,['phrasebook']],
  [/assets\/components\.js|tools\/create-lib\.js/,['components','goldens']],[/tools\/offer\./,['offer-outline']],
  [/brands\/[\w-]+\/packs\/|tests\/kit\.mjs/,['packs','nd-templates','got-talent','gta6','goldens','templates']],
  [/tools\/create-resize/,['create-resize']],
  [/tools\/create\.js|tools\/create-core\.js|tools\/create\.css/,['create-resize','rules','create-colors','create-fonts','create-allpages','create-igframe','create-handles']],
  [/assets\/cloud\.js|tests\/fakecloud\.js/,['calendar','review','captions','phrasebook']],
  [/^lab\/(board|lab)\.css$/,['fixes54']],
  [/^assets\/fonts\/|^assets\/studio\.css$|^brands\/[\w-]+\/fonts\/|^brands\/[\w-]+\/brand\.js$|^lab\/board\.html$/,['fonts-local']],
  [/^assets\/who\./,['who']],
  [/^assets\/cloud\.js$|^tests\/fakecloud\.js$/,['cloud-api','planned']],
  [/^tools\/create\.js$|^assets\/cloud\.js$/,['saved-versions','resave']],
  [/^brands\/|^tests\/fixtures\/brands\//,['tokens']],
  [/^brands\/|^tests\/fixtures\/brands\//,['brandkit','create-stickers','nd-templates','text-fill','goldens']],
  [/^tools\/(?!video)|assets\/studio\.js/,['resave','goldens','simplify40','simplify35','full','v5','polish','queue','queue-keep','queue-auto','copystyle','stickers','emoji-stickers','flip','simplify15','textstyles','brandkit','simplify30','quicksave','font-ready','team-retry','toolfix43','drafts-queue','lastlayout','pagedlayout']],
  [/^assets\/stickers\.js$|^tools\/highlight-emoji\.js$/,['stickers','copystyle','emoji-stickers','highlight-emoji','flip','create-stickers','board-stickers']],[/assets\/render\.js/,['draft-pictures','batch-saved','continue-clear','create-render','font-ready']],
  [/assets\/cloud\.js/,['hub-offline','smoke','quicksave','home7-save','collections-save']],
  [/assets\/(studio|cloud|calendar|review)\.js|tools\/(create|video)\.js|index\.html|brands\/[^/]+\/brand\.js/,['bsr-saved']],   // 3.50.0 folders + tags
  [/assets\/cloud\.js|tests\/_supa\.mjs|tools\/create\.js|tools\/video\.js/,['save-ios']],   // 2.59.0 save round: the real cloud.js against a fake Supabase
  [/assets\/savecheck\.(js|css)|assets\/cloud\.js|assets\/studio\.js|tests\/fakecloud\.js/,['savecheck']],   // 2.67.0 Settings → Check team saving
  [/assets\/studio\.(js|css)|index\.html/,['hub-offline','r6-saved','hub-fixes','home7-hub','home7-saved','pins','pinorder','fresh','peek','select','extra','cardnames','alltools-cam','simplify','quickpages','simplify15','brandkit','reels-hub','saved-find','saved-sections','saved-meta','saved-find2','simplify30','continue-clear','create-render','select-swipe','collections-save']],
  [/assets\/search\./,['search','polish71-search','create-search','tplteam','select-swipe','search-recent','bsr-search']],[/assets\/brandkit\.|tests\/bsr-search/,['bsr-search','brandkit']],[/tools\/video-tl\.|tools\/video\.css/,['video-tip']],
  [/^tests\/goldens\//,['goldens']],[/tools\/create|^templates\//,['goldens','nd-templates','text-fill','create','create-search','tplfav','create-stickers','tplteam','create-render','create-fit','create-fixes']],
  [/changelog\.md|studio-notes\/(releases\.md|release\.py|check_releases\.py)|whatsnew|whats-new\.html|tests\/_releases/,['whatsnew','r6-whatsnew','releases']],
  [/sw\.js|manifest/,['share','share-assets','offline-tools']],
  [/assets\/studio\.css/,['contrast','polish71-saved','polish71-bar','waiting-tag','simplify45','toolfix43']],[/\.css$/,['simplify45']],
  [/^lab\//,['lab','lab-pro','board-penpot','board-flex','board-stickers','board-touch','board-assets','board-flexwrap','board-laysearch','bsr-board','bc-core','bc-crop','bc-live']],
  [/assets\/cloud\.js|assets\/vendor\/yjs|tests\/_supa\.mjs|tools\/board\.html|supabase\/migrations\/.*board/,['bc-live']],   /* bc-live: Share with team + live */
  [/assets\/(studio|whatsnew)\.js/,['flags']],
  [/assets\/image-layers|assets\/vendor\/cutout\/layers\/|assets\/cutout-pro-worker|tests\/bc-layers/,['bc-layers']],   /* bc-layers */
  [/^tools\/board\.html$/,['bsr-board','lab']],   /* bsr-board */
  [/assets\/series\.|assets\/(studio|cloud|calendar|ideas)\.js|tools\/create\.js|tests\/fakecloud\.js|lab\/board\.html|supabase\/migrations\/.*series/,['bsr-series']],   /* bsr-series 3.57.0 */
  [/assets\/templates\.|brands\//,['templates','postpresets','tplfav','reels-hub','feedlayouts','tpl-peek','tpl-season','bsr-tpl']],
  [/tools\/create-templates|assets\/search\./,['postpresets','feedlayouts','create-fit']],[/tools\/create\.(js|css)/,['bsr-tpl']],
  [/assets\/welcome\./,['welcome']],
  [/assets\/brandkit\./,['brandpage','brandkit','brandkit-plus']],   // brandpage
  [/tools\/restock/,['restock-styles','backgrounds']],[/tools\/photo-story/,['photostory-styles','backgrounds']],[/tools\/collage/,['collage-grids','backgrounds','simplify40','collage-corners']],[/tools\/cinematic|tools\/new-place|tools\/offer/,['backgrounds','full']],
  [/tools\/(restock|photo-story|offer|carousel|collage|highlight)\.js/,['draw-edges']],
  [/tools\/highlight|tools\/carousel/,['highlight','highlight-product','highlight-emoji','quickpages','batch','simplify40','carousel-swipe']],
  [/assets\/batch\.js/,['batch','batch-saved']],
  [/assets\/render\.js/,['batch-saved','draft-pictures','reels-hub']],
  [/tools\/video/,['video','video-timeline','video-polish','video-fixes','video-logo','video-keys']],
  [/assets\/reel-project\.js/,['video-project','video','video-timeline','video-polish','video-fixes','video-logo','video-template-gm']],
  [/assets\/reel\.js|reel\.json|brands\/[\w-]+\/reels\//,['video','reel-scene','video-fixes','video-logo','video-template-gm']],
  [/assets\/reel\.js/,['reel-label-reveal']],
  [/brands\/[\w-]+\/reels\/label-reveal\//,['reel-label-reveal','reel-audio-label-reveal']],
  [/assets\/reel-audio\.js/,['video','reel-audio','reel-audio-label-reveal']],
  [/assets\/reel-export\.js/,['video','reel-export','video-fixes']],
];
let names=process.argv.slice(2);
try{ if(sh0('git rev-parse --is-shallow-repository').trim()==='true') console.log('NOTE: this clone is shallow; suites that read old file versions from git (photostory-styles, draw-edges) fail without history. Run: git fetch --unshallow'); }catch(_){}
const dry=names.includes('--dry'); names=names.filter(n=>n!=='--dry');
const why={};
const SKIP=['run','_quiet','_saveflow-helpers','_supa','_shotwait','kit','shot','shot-stickers','shot-create','tapscan','tplthumbs','guide-shots','reelthumbs','look8','seed'];
const TWINS=['post-now','home7','polish71','collage-grids','full','saved-versions','video-timeline','video','backgrounds','create-resize'];   // the whole-file versions of the PART files (home7-hub/-saved/-save, polish71-saved/-search/-bar, collage-grids-compat/-grids, and the SPLIT list below): --all runs the parts instead
/* a suite that is too slow as one file (> ~120 s) has PART files: --changed/--quick/--all pick the parts, never the whole file; naming it (node tests/run.mjs full) still runs the whole file */
const SPLIT={full:['full-phone-a','full-phone-b','full-desktop'],'saved-versions':['saved-versions-light','saved-versions-dark','saved-versions-desktop'],'video-timeline':['video-timeline-light','video-timeline-dark','video-timeline-misc'],
  video:['video-light','video-dark','video-misc'],backgrounds:['backgrounds-a','backgrounds-b','backgrounds-c','backgrounds-d'],'create-resize':['create-resize-a','create-resize-b'],
  'collage-grids':['collage-grids-compat','collage-grids-grids'],'post-now':['post-now-a','post-now-b']};   // 3.17.0: was missing, so --changed ran the whole 224 s file
const expand=l=>l.flatMap(x=>SPLIT[x]||[x]);
if(names[0]==='--all'){ const sk=[...SKIP,...TWINS];
  names=fs.readdirSync(new URL('.',import.meta.url)).filter(f=>/\.mjs$/.test(f)&&!f.startsWith('_')).map(f=>f.slice(0,-4)).filter(n=>!sk.includes(n)).sort();
  names.forEach(n=>why[n]='all'); }
const TOOL_SUITES=['sticker-look','shape-shadow','team-recolour','save-ios','draft-broken','nav','idea-draft','igframe','simplify250','simplify255','simplify270','simplify275','autolight','hl-profile','hl-names','saveflow','teamassets','rules','captions','components','full','v5','polish','queue','queue-keep','queue-auto','copystyle','batch','home7-save','stickers','emoji-stickers','flip','simplify15','batch-saved','textstyles','brandkit','backgrounds','draft-pictures','simplify30','simplify40','font-ready','team-retry','toolfix43','drafts-queue','goldens','saved-versions','resave','tokens','lastlayout','pagedlayout'],
      HUB_SUITES=['bc-hub','bc-hub-h1','bc-hub-h2','bc-hub-h3','nav','tpl-season','share-assets','idea-make','idea-draft','plantabs','search-plan','today-fresh','simplify215','ideas','ideas-unread','kpis','kpi-pace','calpick','calendar','calspeed','ideas-thread','post-now','feed','review','captions','phrasebook','packs','hub-offline','hub-fixes','drafts-queue','home7-hub','home7-saved','pins','pinorder','fresh','peek','select','extra','cardnames','search','queue-keep','alltools-cam','simplify','quickpages','waiting-tag','simplify15','tplfav','batch-saved','brandkit','draft-pictures','saved-find','saved-sections','search-recent','tpl-peek','reels-hub','simplify30','continue-clear','tplteam','simplify35','create-render','select-swipe','flags','who','reminders','brandpage'];
const sh=c=>execSync(c,{encoding:'utf8',stdio:['ignore','pipe','ignore']});
const add=(set,list,r)=>expand(list).forEach(x=>{ if(!set.has(x)){ set.add(x); why[x]=r; } });
/* the part of studio.js a set of changed lines falls in: tool(), home(), the VERSION line, or anything else */
function studioParts(base){
  let diff=''; try{ diff=sh(`git diff -U0 ${base} -- assets/studio.js`); }catch(_){ return ['other']; }
  const src=require_('assets/studio.js').split('\n'), starts=[]; src.forEach((l,i)=>{ const m=l.match(/^(?:async )?function (\w+)/); if(m) starts.push([i+1,m[1]]); });
  /* a line belongs to tool()/home() only between its first line and its closing "}" at column 0: the lines between functions are 'other' */
  const closeOf=ln=>{ for(let i=ln;i<src.length;i++) if(/^}/.test(src[i])) return i+1; return src.length; };
  const fnAt=n=>{ let f=null, st=0; for(const [ln,name] of starts){ if(ln<=n){ f=name; st=ln; } else break; } return f&&n<=closeOf(st)?f:null; };
  const parts=new Set();
  for(const h of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)){ const a=+h[1], c=h[2]===undefined?1:+h[2];
    for(let n=a;n<a+Math.max(c,1);n++){ const line=src[n-1]||''; if(/^const VERSION=/.test(line)){ parts.add('version'); continue; } const f=fnAt(n); parts.add(f==='tool'?'tool':f==='home'?'home':'other'); } }
  return [...parts]; }
function require_(f){ return fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'); }
if(names[0]==='--changed'||names[0]==='--quick'){
  const quick=names[0]==='--quick';
  let base=names[1];
  if(!base){ try{ sh('git fetch -q origin main'); base='origin/main'; }catch(_){ try{ sh('git rev-parse -q --verify origin/main'); base='origin/main'; }catch(_){ base='main'; } } }
  const files=sh(`git diff --name-only ${base} && git ls-files --others --exclude-standard`).split('\n').filter(Boolean);
  const set=new Set(); add(set,['smoke','taste'],'every run');
  for(const f of files){
    const m=f.match(/^tests\/([\w-]+)\.mjs$/); if(m&&!SKIP.includes(m[1])&&!m[1].startsWith('_')) add(set,[m[1]],'suite changed');
    if(quick) continue;
    if(f==='assets/studio.js'){ const parts=studioParts(base);
      if(parts.includes('tool')||parts.includes('other')) add(set,TOOL_SUITES,'studio.js: tool pages');
      if(parts.includes('home')||parts.includes('other')) add(set,HUB_SUITES,'studio.js: hub');
      if(parts.includes('version')) add(set,['whatsnew','releases'],'studio.js: VERSION'); }
    for(const [re,s2] of MAP) if(re.test(f)&&!(f==='assets/studio.js'&&re.source.includes('studio'))) add(set,s2,f); }
  names=[...set].filter(n=>fs.existsSync(new URL(n+'.mjs',import.meta.url))||(console.log('  (skipped '+n+': no tests/'+n+'.mjs in this tree)'),false));   // a suite from a branch not merged yet
  console.log('Compared with '+base+': '+files.length+' file(s) changed');
}
if(dry){ names.forEach(n=>console.log('  '+n.padEnd(22)+(why[n]||'named'))); process.exit(0); }
if(!names.length){ console.log('Name suites, or use --changed'); process.exit(2); }
const JOBS=+process.env.JOBS||Math.min(4,os.cpus().length);
console.log(`Running ${names.length} suites, ${JOBS} at a time: ${names.join(' ')}`);
const t0=Date.now(), out=[];
const QUIET=!process.env.NOQUIET, quietArgs=QUIET?['--import',new URL('_quiet.mjs',import.meta.url).pathname]:[];
const REAL_TIME=['welcome','today-fresh','tpl-season','bsr-home'];   /* bsr-home: the Back step after a closed sheet lands ~200 ms later; a shortened sleep opens the next sheet before it */   /* tpl-season: pg.clock.setFixedTime */   // sleeps that wait for a slide's timed choreography (JS animation sequences, not timers or CSS animations): always the full time   /* today-fresh: pg.clock.install + the quiet sleeps overflow the stack */
const runOne=name=>new Promise(res=>{ const t=Date.now(); let log='';
  const p=spawn(process.execPath,[...(REAL_TIME.includes(name)?[]:quietArgs),`tests/${name}.mjs`],{env:process.env});
  p.stdout.on('data',d=>log+=d); p.stderr.on('data',d=>log+=d);
  p.on('close',code=>{ const lines=log.split('\n'), fails=lines.filter(l=>l.startsWith('FAIL'));
    const r={name,code,pass:lines.filter(l=>l.startsWith('PASS')).length,fails,s:((Date.now()-t)/1000).toFixed(0),tail:code&&!fails.length?lines.filter(Boolean).slice(-3):[]};
    console.log(`${code?'✗':'✓'} ${name}  pass ${r.pass}  fail ${fails.length}  ${r.s}s`); out.push(r); res(); }); });
/* longest first (seconds on a 4-core sandbox, Oct 2026), so the slow ones are not left running alone at the end */
const SLOW={'video-timeline-light':115,'video-timeline-dark':120,'video-light':100,'video-dark':110,'backgrounds-c':100,'backgrounds-d':65,'full-desktop':70,'full-phone-a':55,'full-phone-b':55,'saved-versions-light':72,'saved-versions-desktop':70,'saved-versions-dark':55,'create-resize-a':72,'create-resize-b':76,'backgrounds-a':35,
  goldens:110,resave:90,'collage-grids-compat':120,'collage-grids-grids':110,'video-polish':130,textstyles:95,'draw-edges':100,'font-ready':75,'drafts-queue':75,'select-swipe':25,'create-render':60,'continue-clear':66,'batch-saved':75,'polish71-saved':110,'home7-hub':85,batch:75,postpresets:80,'queue-keep':70,'restock-styles':65,contrast:77,welcome:63,quicksave:55,queue:60,v5:50,taste:51,
  'home7-save':37,smoke:35,select:35,'home7-saved':33,'alltools-cam':23,'polish71-bar':16,'polish71-search':15,
  /* 3.17.0: the slowest of the Dec 2026 runs (they had no entry, so they started last and ran alone at the end) */
  'post-now-a':100,'post-now-b':100,rules:120,'save-ios':118,nav:100,'r6-nav':88,'nd-templates':82,flip:80,'create-stickers':74,saveflow:68,plantabs:68};
/* 3.17.0: the last time each suite took on this machine (tests/.timings.json, not in git) wins over the table above */
const TFILE=new URL('.timings.json',import.meta.url); let LAST={}; try{ LAST=JSON.parse(fs.readFileSync(TFILE,'utf8')); }catch(_){}
const est=n=>LAST[n]||SLOW[n]||30;
const queue=[...names].sort((a,b)=>est(b)-est(a));
await Promise.all(Array.from({length:Math.min(JOBS,queue.length)},async()=>{ while(queue.length) await runOne(queue.shift()); }));
try{ out.forEach(r=>{ LAST[r.name]=+r.s; }); fs.writeFileSync(TFILE,JSON.stringify(LAST)); }catch(_){}
let bad=out.filter(r=>r.code);
/* 3.17.0: a suite that failed while 4 ran at once runs once more, alone. Green alone = a load flake: it is named in the summary
   (never hidden), and the run still passes. Red again = a real failure. --no-retry turns this off. */
const flaky=[];
if(bad.length&&bad.length<=4&&!process.argv.includes('--no-retry')){ console.log(`\nRunning ${bad.map(r=>r.name).join(', ')} again, alone…`);
  for(const r of bad){ const keep=out.length; await runOne(r.name); const again=out.splice(keep)[0]; if(again&&!again.code){ flaky.push(r.name); out[out.indexOf(r)]={...again,flaky:true}; } }
  bad=out.filter(r=>r.code); }
for(const r of bad){ console.log(`\n${r.name}:`); [...r.fails.slice(0,3),...r.tail].forEach(l=>console.log('  '+l)); }
const wall=(Date.now()-t0)/1000, cpu=out.reduce((a,r)=>a+(+r.s),0), slow=[...out].sort((a,b)=>b.s-a.s).slice(0,5).map(r=>r.name+' '+r.s+'s').join(', ');
if(flaky.length) console.log(`\nLoad flake (red with 4 at once, green alone): ${flaky.join(', ')}. Worth a look if it keeps happening.`);
console.log(`\n${bad.length?bad.length+' suite(s) failed':'All green'}: ${out.length} suites in ${Math.floor(wall/60)} min ${(wall%60).toFixed(0)} s wall (${cpu.toFixed(0)} s of suite time, ${JOBS} at a time, load ${os.loadavg()[0].toFixed(1)} at the end). Slowest: ${slow}`);
process.exit(bad.length?1:0);
