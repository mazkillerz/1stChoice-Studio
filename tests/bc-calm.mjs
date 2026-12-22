/* bc-calm: few words on every main screen. Prints the table of words per screen and fails when one goes over its budget (tests/_words.mjs).
   ONLY=Board|Studio|<name>, TEXT=1 prints the words, SHOTS=<dir> takes pictures, DARK=1, WIDE=1 (1280 x 800; no budgets there). */
import { chromium } from 'playwright';
import { walk, BUDGET } from './_words.mjs';
const e=process.env, b=await chromium.launch(), wide=!!e.WIDE;
const {res,errs}=await walk(b,{BASE:e.BASE||'http://127.0.0.1:8080/',shots:e.SHOTS||'',only:e.ONLY||'',scheme:e.DARK?'dark':'light',vp:wide?{width:1280,height:800}:undefined,text:!!e.TEXT}); await b.close();
let bad=0; for(const r of res){ const m=BUDGET[r.name], ok=r.n>=0&&(wide||m==null||r.n<=m); if(!ok) bad++; console.log((ok?'PASS ':'FAIL ')+r.name+': '+(r.n<0?r.text:r.n+' words'+(m!=null&&!wide?' (at most '+m+')':''))+(ok?'':'\n     '+r.text)); }
if(errs.length){ bad++; console.log('FAIL page errors '+[...new Set(errs)].join(' | ')); } console.log(bad?bad+' FAILED':'ALL PASS'); process.exit(bad?1:0);
