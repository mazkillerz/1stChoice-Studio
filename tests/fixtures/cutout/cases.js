/* Synthetic logo fixtures for Cutout Pro (drawn with canvas, no downloads). Each case has a ground truth:
   truth = the logo on a transparent canvas (anti-aliased, shadow included as translucent black), img = the logo on its ground
   with the case's damage (JPEG, noise, gradient, uneven light). window.CutoutCases.make(name) -> Promise<{name,img,truth,note}>.
   Used by tests/cutout-pro.mjs and lab/cutout-pro-test.html. */
(function(g){
  const W=1000,H=640;
  const mk=(w,h)=>{ const c=document.createElement('canvas'); c.width=w||W; c.height=h||H; return c; };
  function rnd(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }
  function gauss(r){ return Math.sqrt(-2*Math.log(r()||1e-9))*Math.cos(2*Math.PI*r()); }
  function wordmark(x,col,text,cx,cy,size){ x.fillStyle=col; x.font='900 '+(size||230)+'px "DejaVu Sans","Arial Black",Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(text,cx,cy); }
  function ring(x,cx,cy,r,lw,col){ x.strokeStyle=col; x.lineWidth=lw; x.beginPath(); x.arc(cx,cy,r,0,Math.PI*2); x.stroke(); }
  const draw={
    wordmark(x){ wordmark(x,'#111',  'BOOM',W/2,H/2); },
    badge(x){ x.fillStyle='#d6252b'; x.beginPath(); x.arc(W/2,H/2,270,0,Math.PI*2); x.fill(); ring(x,W/2,H/2,240,8,'#fff'); wordmark(x,'#fff','SALE',W/2,H/2+4,150); },
    whiteOnDark(x){ wordmark(x,'#fff','OK',W/2,H/2,300); ring(x,W/2,H/2,285,14,'#fff'); },
    shadow(x){ x.save(); x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=16; x.shadowOffsetX=10; x.shadowOffsetY=12;
      x.fillStyle='#e23a2e'; x.beginPath(); x.arc(380,300,170,0,7); x.fill(); x.fillStyle='#1f5fd1'; x.beginPath(); x.arc(560,330,150,0,7); x.fill();
      x.fillStyle='#f2b01e'; x.beginPath(); x.moveTo(500,120); x.lineTo(700,460); x.lineTo(300,460); x.closePath(); x.fill(); x.restore(); },
    thin(x){ x.strokeStyle='#000'; x.lineCap='butt'; x.lineWidth=1; x.beginPath(); x.moveTo(80,80.5); x.lineTo(920,80.5); x.stroke();
      x.lineWidth=2; x.beginPath(); x.moveTo(80,140); x.lineTo(920,140); x.stroke(); x.lineWidth=1.5; x.beginPath(); x.moveTo(80,200); x.lineTo(500,500); x.stroke();
      x.lineWidth=1; x.beginPath(); x.arc(700,400,120,0,7); x.stroke(); x.lineWidth=2; x.beginPath(); x.arc(700,400,80,0,7); x.stroke();
      x.fillStyle='#000'; x.font='400 40px "DejaVu Sans",Arial,sans-serif'; x.textBaseline='middle'; x.fillText('tiny text 1 2 3 4 5',90,560); },
    cropped(x){ wordmark(x,'#111','BOOM',W/2,H/2,420); },
    glow(x){ x.save(); x.shadowColor='rgba(255,60,120,.85)'; x.shadowBlur=30; const gr=x.createLinearGradient(0,150,0,450); gr.addColorStop(0,'#ff8a00'); gr.addColorStop(1,'#e8007a'); wordmark(x,gr,'GLOW',W/2,H/2,250); x.restore(); },
    framed(x){ x.strokeStyle='#2f8f8a'; x.lineWidth=70; x.strokeRect(35,35,W-70,H-70); wordmark(x,'#111','BOOM',W/2,H/2,230); },
    plug(x){ x.fillStyle='#161616'; x.beginPath(); x.roundRect(150,110,700,420,40); x.fill(); x.globalCompositeOperation='destination-out'; for(const cx of [250,500,750]){ x.beginPath(); x.arc(cx,320,14,0,7); x.fill(); } x.globalCompositeOperation='source-over'; },
    multi(x){ wordmark(x,'#1f5fd1','LOGO',W/2,200,200); x.fillStyle='#e23a2e'; x.beginPath(); x.arc(250,450,110,0,7); x.fill(); x.fillStyle='#f2b01e'; x.fillRect(420,350,200,200); wordmark(x,'#111','o',780,450,260); },
    /* 3.20.0 keep the inside: white or light parts INSIDE the picture must stay solid (truth = opaque everywhere inside the outline) */
    cup(x){ const ink='#3b2416'; x.lineJoin='round'; x.lineCap='round'; x.strokeStyle=ink;
      x.lineWidth=10; for(const sx of [420,500,580]){ x.beginPath(); x.moveTo(sx,150); x.bezierCurveTo(sx-25,120,sx+25,95,sx,62); x.stroke(); }
      x.lineWidth=12; x.fillStyle='#fff'; x.beginPath(); x.arc(700,330,70,-Math.PI/2,Math.PI/2); x.closePath(); x.fill(); x.stroke();
      x.fillStyle='#fff'; x.beginPath(); x.roundRect(300,170,400,320,[14,14,80,80]); x.fill(); x.stroke();
      x.fillStyle='#2f8f8a'; x.fillRect(306,262,388,78); x.fillStyle='#fff'; x.beginPath(); x.moveTo(500,328); x.bezierCurveTo(462,300,466,276,486,276); x.bezierCurveTo(497,276,500,286,500,292); x.bezierCurveTo(500,286,503,276,514,276); x.bezierCurveTo(534,276,538,300,500,328); x.fill();
      x.fillStyle='#fff'; x.beginPath(); x.ellipse(500,522,280,40,0,0,Math.PI*2); x.fill(); x.stroke(); },
    greyInk(x){ wordmark(x,'#8a8a8a','GREY',W/2,230,190); x.fillStyle='#d2d2d2'; x.beginPath(); x.roundRect(200,380,600,70,35); x.fill(); x.fillStyle='#6f6f6f'; x.beginPath(); x.arc(500,540,46,0,7); x.fill(); },
    gapRing(x){ x.fillStyle='#fff'; x.beginPath(); x.arc(W/2,H/2,230,0,7); x.fill(); x.strokeStyle='#222'; x.lineWidth=5; x.beginPath(); x.arc(W/2,H/2,230,-Math.PI/2+.0065,Math.PI*1.5-.0065); x.stroke();
      x.fillStyle='#d6252b'; x.beginPath(); x.arc(W/2,H/2,60,0,7); x.fill(); },
    /* BSR Part 7 photo cases (run in photo mode): a head with loose hair strands, on a busy background */
    hair(x){ const r=rnd(11); x.fillStyle='#24467f'; x.beginPath(); x.moveTo(250,640); x.bezierCurveTo(270,500,380,470,500,470); x.bezierCurveTo(620,470,730,500,750,640); x.closePath(); x.fill();
      x.fillStyle='#c58c6a'; x.fillRect(460,400,80,90); x.beginPath(); x.ellipse(500,330,112,140,0,0,7); x.fill();
      x.fillStyle='#3a2516'; x.beginPath(); x.ellipse(500,262,130,100,0,Math.PI,0); x.lineTo(630,330); x.bezierCurveTo(600,250,400,250,370,330); x.closePath(); x.fill();
      x.lineCap='round'; for(let i=0;i<700;i++){ const a=Math.PI*(1.02+r()*.96), r0=95+r()*30, sx=500+Math.cos(a)*(r0+20), sy=255+Math.sin(a)*r0*.95, len=25+r()*85, bend=(r()-.5)*1.1, ex=sx+Math.cos(a+bend)*len, ey=sy+Math.sin(a+bend)*len;
        x.strokeStyle=`rgba(${50+(r()*30|0)},${32+(r()*20|0)},${20+(r()*10|0)},${(.55+r()*.45).toFixed(2)})`; x.lineWidth=.7+r()*1.1; x.beginPath(); x.moveTo(sx,sy); x.quadraticCurveTo(sx+Math.cos(a)*len*.6,sy+Math.sin(a)*len*.6,ex,ey); x.stroke(); } },
    product(x){ x.save(); x.shadowColor='rgba(0,0,0,.38)'; x.shadowBlur=18; x.shadowOffsetY=16; x.fillStyle='#c8202a'; x.beginPath(); x.roundRect(400,70,200,500,[30,30,26,26]); x.fill(); x.restore();
      x.fillStyle='#c8202a'; x.beginPath(); x.roundRect(400,70,200,500,[30,30,26,26]); x.fill();
      x.fillStyle='#e4e4e4'; x.beginPath(); x.roundRect(400,70,200,70,[30,30,0,0]); x.fill(); x.fillStyle='#fff'; x.fillRect(418,260,164,130); x.fillStyle='#c8202a'; x.beginPath(); x.arc(500,325,34,0,7); x.fill(); }
  };
  const SPEC={
    wordmark:{ground:'#ffffff',note:'black wordmark on white'},
    badge:{ground:'#ffffff',note:'red badge, white text, on white'},
    whiteOnDark:{ground:'#1c2536',note:'white logo on a dark square'},
    shadow:{ground:'#f4efe6',note:'colour logo with a drop shadow on off-white'},
    thin:{ground:'#ffffff',note:'1-2 px strokes and tiny text'},
    jpeg:{base:'wordmark',ground:'#ffffff',jpeg:.6,note:'wordmark, JPEG quality 0.6'},
    jpegColour:{base:'multi',ground:'#ffffff',jpeg:.5,note:'colour logo, JPEG quality 0.5'},
    gradient:{base:'multi',ground:'grad',note:'colour logo on a soft gradient'},
    paper:{base:'wordmark',ground:'#efe8d8',paper:true,jpeg:.8,note:'wordmark photographed on paper (uneven light, noise)'},
    paperColour:{base:'multi',ground:'#efe8d8',paper:true,jpeg:.8,note:'colour logo on paper (uneven light, noise)'},
    twoTone:{base:'wordmark',ground:'split',note:'wordmark across a two-colour ground'},
    cropped:{ground:'#ffffff',note:'a big wordmark cropped by the picture edge'},
    glow:{ground:'#f6f3ee',note:'gradient-filled letters with a coloured glow'},
    /* picked-ground cases (tests/cutout-pick.mjs): the automatic border estimate is wrong here; spec.pick = what a tap would give */
    framed:{ground:'#efe8d8',note:'wordmark on cream inside a teal frame (the border is the frame, not the ground)',pick:{ground:[[239,232,216]],seeds:[[.5,.2]]}},
    threeTone:{base:'wordmark',ground:'bands',note:'wordmark across a three-band ground (white, sand, blue)',pick:{ground:[[255,255,255],[241,194,122],[61,111,179]],seeds:[]}},
    plug:{ground:'#ffffff',note:'a thick dark block with three small see-through holes (design-looking, kept automatically)',pick:{ground:[[255,255,255]],seeds:[[.25,.5],[.5,.5],[.75,.5]]}},
    phoneLogo:{brand:'logo.png',ground:'#efe8d8',paper:true,blur:1.2,noise:5,jpeg:.6,note:'brand logo printed on paper, soft focus, noise, uneven light, JPEG 0.6'},
    brandLogo:{brand:'logo.png',ground:'#ffffff',jpeg:.7,note:'the real brand logo on white, JPEG 0.7'},
    brandLogoCream:{brand:'logo.png',ground:'#f3ead7',jpeg:.8,note:'the real brand logo on cream, JPEG 0.8'},
    brandCan:{brand:'assets/classic_can.png',ground:'#2f8f8a',jpeg:.85,note:'the real can cut-out on a teal ground, JPEG 0.85'},
    /* 3.20.0 keep the inside (run with holes:false) */
    cup:{ground:'#ffffff',note:'a white cup with a dark outline: its white inside stays'},
    cupJpeg:{base:'cup',ground:'#ffffff',jpeg:.7,note:'the white cup, JPEG 0.7'},
    greyInk:{ground:'#ffffff',note:'grey and light grey parts stay solid grey (not see-through black)'},
    gapRing:{ground:'#ffffff',note:'a white disc whose thin ring has a small gap: the inside stays'},
    product:{ground:'#ffffff',note:'a can with a light grey cap, a white label and a soft shadow, on white'},
    /* BSR Part 7 (photo mode, busy grounds): hair, a logo and a product on a busy background */
    hair:{ground:'busy',note:'a head with loose hair strands (1-2 px) on a busy, colourful background'},
    productBusy:{brand:'assets/classic_can.png',ground:'busy',fit:.9,jpeg:.85,note:'the real can on a busy, colourful background, JPEG 0.85'},
    logoBusy:{brand:'logo.png',ground:'busy',plate:'#f5f1e8',jpeg:.85,note:'the real logo on a light sticker over a busy background, JPEG 0.85'},
    logoBare:{brand:'logo.png',ground:'busy',jpeg:.85,note:'the real logo (dark letters) straight on a busy background, JPEG 0.85'}
  };
  /* a busy background: soft coloured light (bokeh), sharp stripes and grain, seeded so every run is the same */
  function busy(x,seed){ const r=rnd(seed||5), g=x.createLinearGradient(0,0,W,H); g.addColorStop(0,'#6d8a5a'); g.addColorStop(.5,'#c79a5b'); g.addColorStop(1,'#3e5f86'); x.fillStyle=g; x.fillRect(0,0,W,H);
    x.save(); x.globalAlpha=.55; x.lineWidth=14; for(let i=0;i<14;i++){ x.strokeStyle=`hsl(${r()*360|0},45%,${35+r()*35|0}%)`; x.beginPath(); const y=r()*H*1.6-H*.3; x.moveTo(-20,y); x.lineTo(W+20,y-H*.6); x.stroke(); } x.restore();
    x.save(); x.filter='blur(9px)'; for(let i=0;i<70;i++){ x.fillStyle=`hsla(${r()*360|0},${50+r()*40|0}%,${40+r()*45|0}%,${(.35+r()*.5).toFixed(2)})`; x.beginPath(); x.arc(r()*W,r()*H,12+r()*60,0,7); x.fill(); } x.restore();
    const d=x.getImageData(0,0,W,H); for(let i=0;i<d.data.length;i+=4){ const n=gauss(r)*5; for(let k=0;k<3;k++){ const v=d.data[i+k]+n; d.data[i+k]=v<0?0:v>255?255:v; } } x.putImageData(d,0,0); }
  const loadImg=u=>new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>rej(new Error('no '+u)); i.src=u; });
  async function make(name){
    const sp=SPEC[name]; if(!sp) throw new Error('no case '+name);
    const truth=mk(), tx=truth.getContext('2d'); if(sp.blur) tx.filter='blur('+sp.blur+'px)';
    if(sp.brand){ const im=await loadImg('../brands/1stchoice/'+sp.brand), f=sp.fit||1, k=Math.min((W-120)/im.naturalWidth,(H-80)/im.naturalHeight)*f, dw=im.naturalWidth*k, dh=im.naturalHeight*k; tx.imageSmoothingQuality='high';
      if(sp.plate){ tx.fillStyle=sp.plate; tx.beginPath(); tx.roundRect((W-dw)/2-36,(H-dh)/2-36,dw+72,dh+72,28); tx.fill(); }   /* a sticker: the logo printed on a light plate, the plate is the subject */
      tx.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh); }
    else draw[sp.base||name](tx);
    const img=mk(), x=img.getContext('2d');
    if(sp.ground==='grad'){ const gr=x.createLinearGradient(0,0,W,H); gr.addColorStop(0,'#bcd3f0'); gr.addColorStop(1,'#f8efe2'); x.fillStyle=gr; x.fillRect(0,0,W,H); }
    else if(sp.ground==='bands'){ ['#ffffff','#f1c27a','#3d6fb3'].forEach((c,k)=>{ x.fillStyle=c; x.fillRect(0,Math.round(k*H/3),W,Math.ceil(H/3)); }); }
    else if(sp.ground==='split'){ x.fillStyle='#ffffff'; x.fillRect(0,0,W/2,H); x.fillStyle='#ece3c8'; x.fillRect(W/2,0,W/2,H); }
    else if(sp.ground==='busy') busy(x,7);
    else { x.fillStyle=sp.ground; x.fillRect(0,0,W,H); }
    x.drawImage(truth,0,0);
    if(sp.paper){ const d=x.getImageData(0,0,W,H), r=rnd(7); for(let y=0;y<H;y++) for(let xx=0;xx<W;xx++){ const i=(y*W+xx)*4, cx=xx/W-.5, cy=y/H-.5, light=.78+.3*(xx/W)-.12*(cx*cx+cy*cy)*4+.06*(y/H), n=gauss(r)*(sp.noise||3); for(let k=0;k<3;k++){ const v=d.data[i+k]*light+n; d.data[i+k]=v<0?0:v>255?255:v; } } x.putImageData(d,0,0); }
    if(sp.jpeg){ const blob=await new Promise(res=>img.toBlob(res,'image/jpeg',sp.jpeg)), bm=await createImageBitmap(blob), c2=mk(); c2.getContext('2d').drawImage(bm,0,0); return {name,img:c2,truth,note:sp.note,spec:sp}; }
    return {name,img,truth,note:sp.note,spec:sp};
  }
  g.CutoutCases={names:Object.keys(SPEC),make,W,H,SPEC};
})(window);
