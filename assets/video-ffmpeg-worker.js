/* ffmpeg.wasm in a worker (the slow way, for a browser with no H.264 encoder). Frames arrive ten at a time and are encoded at once, so memory stays flat;
   the pieces are joined and get their sound at the end without encoding the picture again. */
let core=null, S=null, log=[];
async function load(base){ if(core) return; importScripts(base+'ffmpeg-core.js'); core=await self.createFFmpegCore({mainScriptUrlOrBlob:base+'ffmpeg-core.js#'+btoa(JSON.stringify({wasmURL:base+'ffmpeg-core.wasm',workerURL:''}))}); core.setLogger(m=>{ log.push(m.message); if(log.length>40) log.shift(); }); }
function run(...a){ log=[]; core.setTimeout(-1); const r=core.exec('-hide_banner','-loglevel','error','-y',...a); core.reset(); if(r!==0) throw new Error('ffmpeg: '+log.slice(-3).join(' | ')); }
const CMD={
  load:d=>load(d.base).then(()=>true),
  begin(d){ S={W:d.W,H:d.H,r:d.fn+'/'+d.fd,parts:[]}; return true; },
  frames(d){ core.FS.writeFile('in.rgba',new Uint8Array(d.data)); const lv=S.W*S.H*eval0(S.r)>1080*1920*31?'4.2':'4.0';
    run('-f','rawvideo','-pix_fmt','rgba','-s',S.W+'x'+S.H,'-r',S.r,'-i','in.rgba','-vf','scale=flags=accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-profile:v','high','-level',lv,'-crf','15','-bf','0','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-f','h264','p.h264');
    S.parts.push(core.FS.readFile('p.h264')); core.FS.unlink('p.h264'); core.FS.unlink('in.rgba'); return true; },
  finish(d){ let n=0; for(const p of S.parts) n+=p.length; const all=new Uint8Array(n); n=0; for(const p of S.parts){ all.set(p,n); n+=p.length; } S.parts=[]; core.FS.writeFile('v.h264',all); const a=['-r',S.r,'-f','h264','-i','v.h264'];
    if(d.pcm){ core.FS.writeFile('a.pcm',new Uint8Array(d.pcm)); a.push('-f','f32le','-ar',String(d.rate),'-ac','2','-i','a.pcm','-c:a','aac','-b:a','192k'); }
    run(...a,'-c:v','copy','-movflags','+faststart','out.mp4'); const o=core.FS.readFile('out.mp4'); S=null; return o.buffer; }
};
const eval0=r=>{ const [a,b]=r.split('/'); return a/b; };
onmessage=async e=>{ const d=e.data; try{ const r=await CMD[d.cmd](d); postMessage({n:d.n,r},r instanceof ArrayBuffer?[r]:[]); }catch(x){ postMessage({n:d.n,error:String(x&&x.message||x)}); } };
