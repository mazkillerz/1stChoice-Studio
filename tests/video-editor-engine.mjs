/* The Video editor on the shared engine: your clips go in and come out through assets/video-engine.js.
   A 30 and a 60 fps clip + a text → a 60 fps MP4 with the right frame at every moment, sound in step and as loud as it was; editing while it is
   made changes nothing; one clip alone keeps its sound untouched; a coded reel still comes out; clips from before ('m…') still open;
   over 60 s asks; the team gets the clips, and another phone opens the small copy and makes the video from the original.
   Needs ffmpeg + ffprobe. Exit code 1 on any FAIL. */
import { chromium } from 'playwright'; import { execFileSync as x, spawnSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const BASE=process.env.BASE||'http://127.0.0.1:8080/', T=fs.mkdtempSync(path.join(os.tmpdir(),'vee-')); let bad=0;
const ok=(n,c,i)=>{ if(!c) bad++; console.log((c?'PASS ':'FAIL ')+n+(i!==undefined&&i!==''?' ('+(typeof i==='string'?i:JSON.stringify(i))+')':'')); };
process.on('uncaughtException',e=>{ console.log('FAIL crash: '+String(e&&e.stack||e).slice(0,600)); process.exit(1); });
/* every frame carries its number as 8 black/white bars; a 1 kHz beep (0.1 s, quiet) starts at every full second */
const mk=(n,r,d,size,...v)=>{ const f=path.join(T,n); x('ffmpeg',['-v','error','-y','-f','lavfi','-i',`color=c=gray:s=80x142:r=${r},geq=lum='if(mod(floor(N/pow(2,floor(X/10))),2),225,25)':cb=128:cr=128,scale=${size}:flags=neighbor,setsar=1`,
  '-f','lavfi','-i',"aevalsrc='0.08*sin(2*PI*1000*t)*lt(mod(t,1),0.1)':s=48000",'-t',String(d),'-c:v','libx264','-preset','ultrafast','-g',String(r),'-pix_fmt','yuv420p','-c:a','aac','-b:a','160k',...v,f]); return f; };
const A=mk('a30.mp4',30,4,'1080:1920'), B=mk('b60.mp4',60,4,'1080:1920'), LONG=mk('long.mp4',5,70,'160:284');
const probe=f=>JSON.parse(x('ffprobe',['-v','error','-show_streams','-show_format','-of','json',f]).toString());
const bars=f=>{ const o=spawnSync('ffmpeg',['-v','error','-i',f,'-vf','crop=1080:40:0:60,scale=80:1:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-'],{maxBuffer:1e8}).stdout, out=[]; for(let i=0;i+80<=o.length;i+=80){ let n=0; for(let b=0;b<8;b++) if(o[i+b*10+5]>125) n|=1<<b; out.push(n); } return out; };
const pcm=f=>{ const o=spawnSync('ffmpeg',['-v','error','-i',f,'-vn','-af','pan=mono|c0=c0','-ar','48000','-f','f32le','-'],{maxBuffer:1e8}).stdout; return new Float32Array(o.buffer.slice(o.byteOffset,o.byteOffset+o.length-o.length%4)); };
const beeps=a=>{ const out=[]; let last=-1e9; for(let i=0;i<a.length;i++) if(Math.abs(a[i])>.03){ if(i-last>9600) out.push(+(i/48000).toFixed(3)); last=i; } return out; };
const loud=(a,t)=>{ let q=0; const i=Math.round((t+.02)*48000), n=2880; for(let k=i;k<i+n;k++) q+=a[k]*a[k]; return 10*Math.log10(q/n); };   // the middle of a beep, dB
const fake=fs.readFileSync(new URL('fakecloud.js',import.meta.url),'utf8');
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), errs=[];
async function phone(){ const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});
  await ctx.route(/supabase\.co/,r=>r.abort()); await ctx.route(/assets\/cloud\.js/,r=>r.fulfill({contentType:'application/javascript',body:fake})); await ctx.addInitScript(()=>{ try{ localStorage.setItem('studio:welcome','1'); }catch(e){} });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/fonts\.|ERR_|Failed to (load|fetch)/.test(m.text())) errs.push(m.text()); }); return {ctx,pg}; }
const ready=async pg=>{ await pg.waitForFunction(()=>window.__video&&window.__video().ready,null,{timeout:60000}); await pg.waitForTimeout(200); };
const keep=pg=>pg.evaluate(async()=>{ const J=await Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'}), s=J.start; if(J.kept) return; J.kept=1; J.start=o=>{ const d=o.onDone; return s({...o,onDone:r=>{ window.OUT=r; d&&d(r); }}); }; });
const file=async(pg,name)=>{ const s=await pg.evaluate(async()=>{ const u=new Uint8Array(await OUT.blob.arrayBuffer()); let s=''; for(let i=0;i<u.length;i+=8192) s+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(s); }); const f=path.join(T,name); fs.writeFileSync(f,Buffer.from(s,'base64')); return f; };
const made=async(pg)=>{ await pg.waitForFunction(()=>window.OUT,null,{timeout:240000}); return pg.evaluate(()=>({...OUT,blob:0,size:OUT.blob.size})); };

const {ctx,pg}=await phone(); await pg.goto(BASE+'tools/video.html?new=1'); await ready(pg);
await pg.setInputFiles('#vdEmptyFile',[A,B]); await pg.waitForFunction(()=>window.__video().clips===2,null,{timeout:60000});
const m=await pg.evaluate(()=>{ const R=window.__video().recipe; return {ids:R.clips.map(c=>c.media),meta:Object.values(R.media)}; });
ok('new clips get the engine’s ids',m.ids.every(i=>/^v[a-z0-9]{12,}$/.test(i))&&m.meta[0].fps===30&&m.meta[1].fps===60,m);
await pg.evaluate(async()=>{ const V=window.StudioVideo; for(const c of VD.st.R.clips) await V.makeProxy(c.media); await new Promise(r=>setTimeout(r,800)); });
const pv=await pg.evaluate(async()=>{ const e=await StudioMedia.get(VD.st.R.clips[0].media); return {w:e.el.videoWidth,h:e.el.videoHeight}; }); ok('the preview plays the small copy',pv.w===540,pv);
await pg.evaluate(async()=>{ const R=VD.st.R; Object.assign(R.clips[0],{in:.5,out:2.5}); Object.assign(R.clips[1],{in:1,out:3}); R.texts.push({id:'t1',value:'Cold brew',start:0,end:4,x:540,y:1000,size:160,font:'display',color:'#ffffff',box:'#d02020',in:'none',out:'none'}); await VD.touch({bar:true}); VD.setT(1); });
await pg.waitForTimeout(600); const thumbs=await pg.evaluate(()=>document.querySelectorAll('#vtClips canvas.vt-th').length); ok('timeline pictures are there',thumbs>0,thumbs);

/* make it, and change the project meanwhile */
await keep(pg); await pg.tap('#vdSave'); await pg.waitForSelector('dialog[open] #vsGo:not(:disabled)'); await pg.waitForTimeout(200); await pg.tap('#vsGo'); await pg.waitForSelector('.vj b',{timeout:15000});
await pg.waitForFunction(()=>!document.querySelector('dialog[open]')); ok('Save video frees the page',await pg.evaluate(()=>StudioVideoJobs.busy()));
const pill=await pg.locator('.vj').boundingBox(), top=await pg.locator('.vd-top').boundingBox(); ok('the pill sits under the top bar',pill.y>=top.y+top.height-2&&pill.x>=0&&pill.x+pill.width<=390,{pill,top});
if(process.env.SHOT) await pg.screenshot({path:process.env.SHOT});
await pg.evaluate(async()=>{ const R=VD.st.R; R.clips.splice(1,1); R.texts[0].value='Changed'; R.texts[0].y=80; await VD.touch({bar:true}); VD.setT(.5); }); await pg.tap('#vdPlay'); await pg.waitForTimeout(500); const pl=await pg.evaluate(()=>window.__video()); ok('you can edit and play while it is made',pl.playing&&pl.clips===1,pl.t); await pg.tap('#vdPlay');
await pg.evaluate(()=>{ document.getElementById('vdBack').click(); }); await pg.waitForSelector('.vj-dlg [data-k]'); await pg.tap('.vj-dlg [data-k]'); ok('leaving asks, Stay stays',/video\.html/.test(pg.url()));
const r1=await made(pg), f1=await file(pg,'two.mp4'), p1=probe(f1), v1=p1.streams.find(s=>s.codec_type==='video'), a1=p1.streams.find(s=>s.codec_type==='audio');
ok('60 fps, 1080×1920, H.264 High, AAC',r1.fps===60&&v1.avg_frame_rate==='60/1'&&v1.width===1080&&v1.height===1920&&v1.profile==='High'&&a1.codec_name==='aac',{fps:v1.avg_frame_rate,prof:v1.profile,a:a1.codec_name,br:r1.bitrate});
const n=bars(f1), want=i=>i<120?Math.floor((.5+i/60)*30+1e-6):60+(i-120), wrong=n.map((v,i)=>[i,v,want(i)]).filter(z=>z[1]!==z[2]);
ok('every one of the 240 frames is the right one of the original',n.length===240&&!wrong.length,{n:n.length,wrong:wrong.slice(0,6)});
const s1=pcm(f1), bp=beeps(s1); ok('sound in step (beeps at 0.5, 1.5, 2.0, 3.0 s)',bp.length===4&&[.5,1.5,2,3].every((t,i)=>Math.abs(bp[i]-t)<.02),bp);
ok('as loud as the original (no levelling)',Math.abs(loud(s1,.5)-loud(pcm(A),1))<.5&&Math.abs(loud(s1,3)-loud(pcm(B),2))<.5,[loud(s1,.5),loud(pcm(A),1)]);
const red=spawnSync('ffmpeg',['-v','error','-ss','1','-i',f1,'-frames:v','1','-vf','crop=1080:300:0:850,format=rgb24','-f','rawvideo','-'],{maxBuffer:1e8}).stdout; let reds=0; for(let i=0;i<red.length;i+=3) if(red[i]>170&&red[i+1]<80) reds++; ok('the text is in the video as it was when you tapped Save',reds>20000,reds);

/* one clip alone: sound untouched */
await pg.evaluate(async()=>{ OUT=null; const R=VD.st.R; R.texts.length=0; Object.assign(R.clips[0],{in:0,out:4}); await VD.touch({bar:true}); await VD.makeVideo(VD.cur(),'one','one.mp4'); }); const r2=await made(pg), f2=await file(pg,'one.mp4');
ok('one untouched clip: 30 fps, its sound passes through',r2.fps===30&&r2.audio==='copy',r2); const s2=pcm(f2); ok('its sound is the same sound',Math.abs(loud(s2,2)-loud(pcm(A),2))<.05&&beeps(s2).length===4,beeps(s2));
const n2=bars(f2); ok('its frames are the original’s',n2.length===120&&n2.every((v,i)=>v===i),n2.slice(0,6));
/* cover from the original */
const cov=await pg.evaluate(async()=>{ const X=await VD.st.P.exact(1), f=X.get(VD.st.R.clips[0].id), o=[f.w,f.h]; X.close(); return o; }); ok('a cover picture is taken from the original',cov[0]===1080,cov);

/* over 60 seconds */
await pg.evaluate(()=>VD.openSheet('add')); await pg.setInputFiles('#vdShB [data-f="media"]',LONG); await pg.waitForSelector('dialog[open] [data-y]',{timeout:20000}); ok('over 60 s asks',/first 60 seconds/.test(await pg.textContent('dialog[open]'))); await pg.tap('dialog[open] [data-y]');
await pg.waitForFunction(()=>window.__video().clips===2,null,{timeout:30000}); const cut=await pg.evaluate(()=>VD.st.R.clips.map(c=>c.out)); ok('…and uses the first 60',cut.some(o=>o>59&&o<=60.3),cut);
await pg.evaluate(async()=>{ const i=VD.st.R.clips.findIndex(c=>c.out>50); VD.st.R.clips.splice(i,1); await VD.touch({bar:true}); });

/* the team: clips go up first; without a connection nothing is lost */
const stub=()=>{ const S=window.VSTORE=window.VSTORE||{}; const C=window.StudioCloud; C.videoGet=async id=>{ if(window.OFF) throw Object.assign(new TypeError('Failed to fetch'),{offline:true}); return S[id]?S[id].row:null; };
  C.videoSave=async a=>{ (window.SENT=window.SENT||[]).push(a.id); a.onProgress&&a.onProgress(.5); S[a.id]={blob:a.blob,proxy:a.proxy||a.blob,row:{id:a.id,name:a.meta.name,w:a.meta.w,h:a.meta.h,dur:a.meta.dur,fps:a.meta.fps,audio:a.meta.audio,bytes:a.blob.size}}; }; C.videoProxy=async id=>S[id].proxy; C.videoOriginal=async id=>{ window.GOT=(window.GOT||0)+1; return S[id].blob; };
  const sv=C.saveDesign; C.saveDesign=async a=>{ window.PLAY=a.play&&{dur:a.play.dur,w:a.play.w,h:a.play.h,size:a.play.blob.size}; const {play,...r}=a; return sv(r); }; };
await pg.evaluate(async()=>{ await Studio.lab.cloud(); }); await pg.evaluate(stub);
const off=await pg.evaluate(async()=>{ window.OFF=1; try{ await VD.teamSave({folder:'Quick saves'}); return 'saved'; }catch(e){ return e.message; } finally{ window.OFF=0; } });
const dr=await pg.evaluate(()=>{ const s=window.__video(); return !!(s.draftId&&localStorage.getItem('studio:draft:1stchoice:video:'+s.draftId)); }); ok('no connection: plain words, the draft is kept',/could not be sent\. Check your internet.*kept on this phone/.test(off)&&dr,off);
const did=await pg.evaluate(async()=>{ window.W=[]; return VD.teamSave({folder:'Quick saves',onProgress:x=>x&&W.push(x.step)}); });
const up=await pg.evaluate(()=>({sent:SENT,play:window.PLAY,same:SENT.length===new Set(SENT).size,steps:[...new Set(W)]})); ok('the clip goes up once, in full, and Saved gets a small video',up.sent.length===1&&up.same&&up.play&&up.play.w===540&&up.play.h===960&&up.play.size<3e6&&Math.abs(up.play.dur-4)<.1,up);
await pg.evaluate(()=>VD.teamSave({folder:'Quick saves'})); ok('saving again sends nothing again',await pg.evaluate(()=>SENT.length)===1);
const db=await pg.evaluate(()=>localStorage.getItem('fakecloud'));

/* a partner's phone */
const two=await phone(), q=two.pg; await q.goto(BASE+'index.html'); await q.evaluate(d=>{ localStorage.setItem('fakecloud',d); localStorage.setItem('studio-auth','1'); },db);
await q.addInitScript({content:`window.addEventListener('DOMContentLoaded',()=>{ const i=document.createElement('input'); i.type='file'; i.id='srv'; i.hidden=true; document.body.appendChild(i); });`});
const id=await pg.evaluate(()=>VD.st.R.clips[0].media); await q.route('**/__orig.mp4',r=>r.fulfill({path:A,contentType:'video/mp4'})); const prx=path.join(T,'small.mp4'); x('ffmpeg',['-v','error','-y','-i',A,'-vf','scale=540:960','-c:v','libx264','-preset','ultrafast','-c:a','copy',prx]); await q.route('**/__small.mp4',r=>r.fulfill({path:prx,contentType:'video/mp4'}));
await q.addInitScript({content:`(()=>{ let c; Object.defineProperty(window,'StudioCloud',{configurable:true,get:()=>c,set(v){ c=v; const get=u=>fetch(u).then(r=>r.blob()); queueMicrotask(()=>{ v.signedInHere=()=>true; v.videoGet=async id=>id===${JSON.stringify(id)}?{id,name:'a30',w:1080,h:1920,dur:4,fps:30,audio:true,bytes:1}:null; v.videoProxy=()=>get('/__small.mp4'); v.videoOriginal=()=>{ window.GOT=(window.GOT||0)+1; return get('/__orig.mp4'); }; v.videoSave=async()=>{}; }); }}); })();`});
await q.goto(BASE+'tools/video.html?design='+did); await ready(q); const op=await q.evaluate(async()=>{ const e=await StudioMedia.get(VD.st.R.clips[0].media); return {miss:VD.missing().size,w:e&&e.el.videoWidth,got:window.GOT||0}; }); ok('another phone opens it with the small copy only',op.miss===0&&op.w===540&&op.got===0,op);
await keep(q); await q.evaluate(()=>VD.makeVideo(VD.cur(),'p','p.mp4')); const r3=await made(q), n3=bars(await file(q,'p.mp4')); ok('…and makes the video from the original',r3.audio==='copy'&&await q.evaluate(()=>GOT)===1&&n3.length===120&&n3.every((v,i)=>v===i),{a:r3.audio,n:n3.length});
await two.ctx.close();

/* a clip added before the shared engine, and the same clip missing + added again */
await pg.goto(BASE+'tools/video.html?new=1'); await ready(pg); await pg.evaluate(()=>{ const i=document.createElement('input'); i.type='file'; i.id='tv'; document.body.appendChild(i); }); await pg.setInputFiles('#tv',B);
await pg.evaluate(async()=>{ const f=document.getElementById('tv').files[0]; await Studio.lab.idb.put('studio:vmedia:mold123',f); localStorage.setItem('studio:draft:1stchoice:video:old1',JSON.stringify({at:Date.now(),name:'Old',video:{v:2,kind:'video',brand:'1stchoice',size:[1080,1920],fps:30,clips:[{id:'c1',kind:'video',media:'mold123',in:1,out:2,db:0,mute:false}],texts:[],logos:[],audio:[],media:{mold123:{name:'b60.mp4',type:'video',dur:4,w:1080,h:1920}}}})); });
await pg.goto(BASE+'tools/video.html?draft=old1'); await ready(pg); ok('an old clip still opens',await pg.evaluate(()=>VD.missing().size)===0); await keep(pg); await pg.evaluate(()=>VD.makeVideo(VD.cur(),'o','o.mp4')); const r4=await made(pg), n4=bars(await file(pg,'old.mp4')); ok('…and is made at its own 60 fps',r4.fps===60&&n4.length===60&&n4.every((v,i)=>v===60+i),{fps:r4.fps,n:n4.slice(0,4)});

/* a coded reel, and a mix of a reel and a 60 fps clip */
await pg.goto(BASE+'tools/video.html?reel=winter-cat'); await ready(pg); await keep(pg); await pg.evaluate(async()=>{ VD.st.R.clips[0].out=1.5; await VD.touch({}); await VD.makeVideo(VD.cur(),'r','r.mp4'); }); const r5=await made(pg); ok('a coded reel still comes out (30 fps, its own mix)',r5.fps===30&&r5.frames===45&&r5.audio==='aac',r5);
await pg.evaluate(async()=>{ OUT=null; const R=VD.st.R; R.media.mold123={name:'b',type:'video',dur:4,w:1080,h:1920}; R.clips[0].out=.5; R.clips.push({id:'c2',kind:'video',media:'mold123',in:1,out:1.5,db:0,mute:false}); await VD.touch({}); await VD.makeVideo(VD.cur(),'x','x.mp4'); }); const r6=await made(pg), n6=bars(await file(pg,'mix.mp4')); ok('reel + clip keeps the clip’s 60 fps, clean at the cut',r6.fps===60&&n6.length===60&&n6.slice(30).every((v,i)=>v===60+i),{n:n6.slice(28,34)});
ok('no errors',!errs.length,errs.slice(0,4));
await b.close(); fs.rmSync(T,{recursive:true,force:true}); console.log(bad?bad+' FAILED':'ALL PASSED'); process.exit(bad?1:0);
