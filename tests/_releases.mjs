/* What the What's New page must show, worked out from studio-notes/changelog.md + releases.md on its own (not with the page's code). Used by releases, whatsnew and r6-whatsnew. */
import fs from 'fs';
const at=f=>new URL('../studio-notes/'+f,import.meta.url);
export const md=fs.readFileSync(at('changelog.md'),'utf8'), rmd=fs.readFileSync(at('releases.md'),'utf8');
const TYPE={feature:'feature',features:'feature',new:'feature',fix:'fix',fixes:'fix',fixed:'fix',design:'improve',improve:'improve',improved:'improve'};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], LONG=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const versions=text=>text.split(/^## /m).slice(1).map(sec=>{ const [h,...rest]=sec.split('\n'), body=rest.join('\n'), version=h.split(' · ')[0].trim(), date=h.split(' · ')[1]?.trim()||'', [d,m,y]=date.split(' ');
  return {version,date,month:LONG[MON.indexOf(m)]+' '+y,cards:body.split(/^### /m).slice(1).map(c=>{ const L=c.split('\n'), title=L[0].trim(), short=(/^short:\s*(.+)$/m.exec(c)||[])[1]?.trim();
    return {version,title,line:short||title,type:TYPE[((/^type:\s*(\w+)/mi.exec(c)||[])[1]||'feature').toLowerCase()]||'feature',shots:[...c.matchAll(/^!\[(before|after)\]\(([^)]+)\)/gm)].map(x=>x[2]),
      note:L.slice(1).map(x=>x.trim()).filter(x=>x&&!/^(type:|short:|!\[|\[flag:|\[try:|## )/i.test(x)).join(' ')}; })}; });
const num=v=>v.split('.').reduce((a,n)=>a*1000+ +n,0);
const covers=(spec,v)=>spec.split(',').some(p=>{ const e=p.trim().split('–'); return num(v)>=num(e[0])&&num(v)<=num(e[e.length-1]); });
/* releases in the order the page shows them (each sits where its newest version does); what no release claims is its month's small updates */
export const releases=(vers,text)=>{ const w=text.split(/^## /m).slice(1).map(s=>{ const get=k=>(new RegExp('^'+k+':[ \\t]*(.*)$','m').exec(s)||[])[1]?.trim(); return {name:s.split('\n')[0].trim(),id:get('id'),spec:get('versions')||'',lead:get('lead'),team:(/^team:\n([\s\S]*?)(?=^team-ar:|(?![\s\S]))/m.exec(s)||[])[1]?.trim()}; });
  const out=[]; for(const v of vers){ const r=w.find(x=>x.spec&&covers(x.spec,v.version)), key=r?'r-'+r.id:'small '+v.month; let o=out.find(x=>x.key===key);
    if(!o) out.push(o={key,small:!r,name:r?r.name:'Small updates',lead:r&&r.lead,team:r&&r.team,month:v.month,vers:[],cards:[]}); o.vers.push(v.version); o.cards.push(...v.cards); } return out; };
export const vers=versions(md), rels=releases(vers,rmd), cards=vers.flatMap(v=>v.cards);
export const count=(t,list=cards)=>list.filter(c=>c.type===t).length;
