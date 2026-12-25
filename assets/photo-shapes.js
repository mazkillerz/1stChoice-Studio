/* The shapes a photo or a video can have (brand-agnostic). A layer keeps attr `mask`: one of the ids below, or its own outline as path data
   in a 100×100 box (a template's drawn frame). Used by Create, the Board and the video export, so all of them cut exactly the same edge.
   Square and Rounded are the layer's normal corners (cornerRadius), not a mask. */
(function(){
'use strict';
const star=(()=>{ const p=[]; for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2?.55:1; p.push([Math.cos(a)*r,Math.sin(a)*r]); }
  const x=p.map(q=>q[0]), y=p.map(q=>q[1]), x0=Math.min(...x), y0=Math.min(...y), w=Math.max(...x)-x0, h=Math.max(...y)-y0; return 'M'+p.map(q=>((q[0]-x0)/w*100).toFixed(2)+' '+((q[1]-y0)/h*100).toFixed(2)).join('L')+'Z'; })();
/* sq: looks right in a square box, so picking it makes the box square · d: 100×100 path, or a function of the box in its own units */
const LIST=[{id:'',label:'Square',icon:'M12 12H88V88H12Z'},{id:'round',label:'Rounded',icon:'M34 12H66A22 22 0 0 1 88 34V66A22 22 0 0 1 66 88H34A22 22 0 0 1 12 66V34A22 22 0 0 1 34 12Z'},
  {id:'circle',label:'Circle',sq:1,d:'M100 50A50 50 0 1 1 0 50A50 50 0 1 1 100 50Z'},
  {id:'heart',label:'Heart',sq:1,d:'M50 100C21 76 0 56 0 30C0 12 13 0 28 0C39 0 46 6 50 14C54 6 61 0 72 0C87 0 100 12 100 30C100 56 79 76 50 100Z'},
  {id:'star',label:'Star',sq:1,d:star},
  {id:'arch',label:'Arch',d:(w,h)=>{ const r=Math.min(w/2,h); return `M0 ${h}V${r}A${w/2} ${r} 0 0 1 ${w} ${r}V${h}Z`; }},
  {id:'blob',label:'Blob',d:'M56 0C82 2 101 26 99 53C97 79 77 101 48 100C20 99 -1 78 0 47C1 19 26 -2 56 0Z'}];
const byId=new Map(LIST.map(s=>[s.id,s])), kept=new Map();
/* the outline for a box of w × h as a Path2D (null = no mask) */
function path(mask,w,h){ if(!mask) return null; const k=mask+'|'+w+'|'+h; if(kept.has(k)) return kept.get(k); const s=byId.get(mask), d=s?s.d:/^M/.test(mask)?mask:null; if(!d) return null;
  let p; if(typeof d==='function') p=new Path2D(d(w,h)); else { p=new Path2D(); p.addPath(new Path2D(d),new DOMMatrix([w/100,0,0,h/100,0,0])); }
  if(kept.size>200) kept.clear(); kept.set(k,p); return p; }
/* cut a 2D context (at the layer's own place and turn) to the layer's shape: its mask, else its rounded corners */
function clip(c,mask,r,w,h){ const p=path(mask,w,h); if(p){ c.clip(p); return; } if(Array.isArray(r)?r.some(v=>v>0):r>0){ c.beginPath(); Konva.Util.drawRoundedRectPath(c,w,h,r); c.closePath(); c.clip(); } }
const icon=(s,n)=>{ const d=s.icon||(typeof s.d==='function'?s.d(76,76):s.d), t=s.icon?'':typeof s.d==='function'?' transform="translate(12 12)"':' transform="translate(12 12) scale(.76)"'; return `<svg width="${n||24}" height="${n||24}" viewBox="0 0 100 100" aria-hidden="true"><path d="${d}"${t} fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" vector-effect="none"/></svg>`; };
window.StudioShapes={LIST,path,clip,icon,of:id=>byId.get(id)||null};
})();
