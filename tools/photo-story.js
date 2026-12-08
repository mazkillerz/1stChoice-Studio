/* Photo story: one photo as a story (1080×1920) with a headline, a small line and the logo.
   Four looks keep the words on the photo (Full photo, White / Cream / Black frame), Whole photo shows a wide or square
   photo uncropped on a soft blurred copy of itself, and Caption, Poster, Arch and Circle (3.1.0) put the photo on a calm solid ground. */
const psw=(bg,inner)=>`<span class="swatch" style="background:${bg}">${inner}</span>`;
const PS_SIZE={s:.8,m:1,l:1.3};   // Headline size: Small · Medium (today's) · Large
const PS_PHOTO=['full','white','cream','black','whole'];
const PS_GROUNDS=['white','cream','black','caption','poster','arch','circle'];

/* the dark fade behind words that sit on a photo: from the top, a soft band, or from the bottom (fa scales it, 1 = full) */
function psShade(h,vp,fa){
  const {H}=h;
  if(vp==='top') h.shade(0,950,.66*fa,0);
  else if(vp==='middle'){ const c=H/2; h.shade(c-560,c,0,.5*fa); h.shade(c+560,c,0,.5*fa); }
  else h.shade(H,H-980,.68*fa,0);
}

/* the height a text really takes: h.measure reads one line, but people can type a new line (Enter). One line measures
   exactly as before, so old designs keep their layout */
const mLines=(h,str,o)=>{ const L=String(str||'').split('\n'); if(L.length<2) return h.measure(str,o);
  const size=Math.min(...L.map(t=>h.measure(t||' ',o).size)), ms=L.map(t=>h.measure(t||' ',{...o,size}));
  return {w:Math.max(...ms.map(m=>m.w)),h:Math.round(Math.max(...ms.map(m=>m.h))+(L.length-1)*size*1.2),size}; };

/* The words block: headline, then a small line and the logo (side by side, or stacked when centred).
   p: {head, small, hp:'start'|'center'|'end', vp:'top'|'middle'|'bottom', size, color, sub, shadow, tone, logo, noHead}
   Returns {top, bottom, blockH, paint(y)}; paint(y) draws it with its top at y (default: where vp puts it). */
function psWords(h,p){
  const {W,H}=h, rtl=h.dir==='rtl', center=p.hp==='center', hp=p.hp;
  const lw=200, lh=p.logo?h.logoH(lw):0;
  /* the block measured the old way (h.measure: several lines read as one) and with the true heights */
  const geo=real=>{ const m=real?(t,q)=>mLines(h,t,q):(t,q)=>h.measure(t,q);
    const hm=p.noHead?{h:0}:m(p.head,{font:'display',size:p.size,maxW:936});
    const sm=p.small?m(p.small,{weight:'800',size:38,maxW:center?900:700}):{h:0};
    /* a small line too long for its side of the row (it stays wider than 700 even at the smallest size) goes on a row of its own */
    const own=!center&&p.small&&sm.w>702, smOwn=own?m(p.small,{weight:'800',size:38,maxW:936}):sm;
    const rowH=center?(p.small?sm.h+22:0)+lh:own?smOwn.h+(lh?16+lh:0):Math.max(sm.h,lh), gap=p.noHead||!rowH?0:24, blockH=hm.h+gap+rowH;
    // inside the story's safe zones: never above 250px from the top or below 300px from the bottom
    const home=p.vp==='top'?290:p.vp==='middle'?Math.round((H-blockH)/2):Math.min(1580,H-300)-blockH;
    return {hm,sm:smOwn,own,rowH,gap,blockH,home}; };
  /* the old way stays (pixel for pixel) unless it made words overlap or pass the safe line: a headline or small line on 2-3 lines */
  const A=geo(false), Z=geo(true);
  const oldOk=!(A.rowH&&Z.hm.h>A.hm.h+2)&&!(center&&p.logo&&p.small&&Z.sm.h>A.sm.h+2)
    &&!A.own&&(p.at?p.at(A.blockH):A.home)+Math.max(Z.hm.h,A.hm.h+A.gap+(!A.rowH?0:center?(p.small?Z.sm.h+22:0)+lh:Math.max(Z.sm.h,lh)))<=1621;
  const {hm,sm,own,rowH,gap,blockH,home}=oldOk?A:Z;
  const leftX=72, rightX=W-72, startX=rtl?rightX:leftX, endX=rtl?leftX:rightX;
  const tx=center?W/2:hp==='start'?startX:endX, al=center?'center':hp;
  const sub=p.sub||'rgba(255,255,255,.94)';
  return {top:home,bottom:home+blockH,blockH,rowH,paint(y0){
    let y=y0==null?home:y0;
    if(!p.noHead){ h.text('head','Headline',p.head,tx,y,{font:'display',size:p.size,color:p.color,shadow:p.shadow,align:al,maxW:936}); y+=hm.h+gap; }
    if(center){
      if(p.small){ h.text('small','Small line',p.small,W/2,y,{weight:'800',size:38,color:sub,shadow:p.shadow,maxW:900}); y+=sm.h+22; } else h.text('small','Small line','',0,0);
      if(p.logo) h.logo((W-lw)/2,y,lw,p.tone);
    } else {
      /* words on one side, the logo on the other side of the same row */
      const textOnRight=(hp==='start')===rtl, logoX=textOnRight?leftX:rightX-lw;
      if(own){ h.text('small','Small line',p.small,tx,y,{weight:'800',size:38,color:sub,align:al,shadow:p.shadow,maxW:936}); if(p.logo) h.logo(logoX,y+sm.h+16,lw,p.tone); return; }
      if(p.logo) h.logo(logoX,y+(rowH-lh)/2,lw,p.tone);
      if(p.small) h.text('small','Small line',p.small,tx,y+(rowH-sm.h)/2,{weight:'800',size:38,color:sub,align:al,shadow:p.shadow,maxW:700});
      else h.text('small','Small line','',0,0);
    }
  }};
}

Studio.tool({
  id:'photo-story', title:'Photo story', fileName:'story',
  photos:{count:1}, sampleNote:'Example photo. Tall photos work best on Full photo; for a wide or square photo try Whole photo, Caption, Poster or Arch.',
  styles:[
    {id:'full',label:'Full photo',swatch:'<span class="swatch" style="background:#b8a58f"></span>'},
    {id:'white',label:'White frame',swatch:'<span class="swatch" style="background:#fff"><i style="inset:4px 4px 8px;border-radius:4px"></i></span>'},
    {id:'cream',label:'Cream frame',swatch:'<span class="swatch" style="background:var(--b-cream,#f4efe6)"><i style="inset:4px 4px 8px;border-radius:4px"></i></span>'},
    {id:'black',label:'Black frame',swatch:'<span class="swatch" style="background:#000"><i style="inset:4px 4px 8px;border-radius:4px"></i></span>'},
    {id:'whole',label:'Whole photo',swatch:psw('#8d7b68','<i style="left:4px;right:4px;top:14px;height:17px;border-radius:3px;background:#d9c7b0"></i>')},
    {id:'caption',label:'Caption',swatch:psw('#fff','<i style="left:0;right:0;top:0;height:30px"></i>')},
    {id:'poster',label:'Poster',swatch:psw('#fff','<i style="left:4px;right:4px;top:15px;bottom:6px;border-radius:4px"></i>')},
    {id:'arch',label:'Arch',swatch:psw('var(--b-cream,#f4efe6)','<i style="left:6px;right:6px;top:5px;bottom:7px;border-radius:12px 12px 0 0"></i>')},
    {id:'circle',label:'Circle',swatch:psw('#fff','<i style="left:50%;top:50%;width:22px;height:22px;margin:-10px 0 0 -11px;border-radius:50%"></i>')}   // 3.1.0
  ],
  fields:[
    {id:'head',type:'chips',label:'Headline',options:b=>b.phrases.headlines},
    {id:'small',type:'chips',label:'Small line',options:b=>b.phrases.small,none:true},
    {id:'bg',type:'color',in:'style',label:'Frame colour',default:null,auto:'Style colour',when:{style:PS_GROUNDS}},
    Studio.groundField({style:['caption','poster','arch']}),
    {id:'pos',type:'place',in:'style',label:'Text place',default:'bottom-start',when:{style:PS_PHOTO}},
    {id:'hsize',type:'seg',in:'style',label:'Headline size',options:[{v:'s',l:'Small'},{v:'m',l:'Medium'},{v:'l',l:'Large'}],default:'m'},
    {id:'fade',type:'range',in:'style',label:'Shade',min:0,max:100,step:5,default:100,unit:'%',when:{style:PS_PHOTO}},
    {id:'tcol',type:'color',in:'style',label:'Words colour',default:null,auto:'Style colour'},
    {id:'logo',type:'toggle',in:'style',label:'Show the logo',default:true}
  ],
  draw(h,o){
    const {ctx,W,H,C}=h, st=o.style;
    /* place = "top|middle|bottom - start|center|end" (older saved designs only kept top/middle/bottom) */
    let [vp,hp]=String(o.value('pos')||'bottom').split('-'); hp=hp||'start';
    const head=o.value('head')||h.brand.phrases.headlines[0], small=o.value('small');
    const k=PS_SIZE[o.value('hsize')]||1, size=Math.round(140*k), fa=(o.value('fade')??100)/100, tc=o.value('tcol')||null, logo=o.value('logo')!==false;
    const isCream=c=>String(c||'').toLowerCase()===String(C.cream||'').toLowerCase();
    /* the calm styles: a solid ground, ink words (light words on a dark ground), the second line in the brand's soft tone */
    const ground=st==='arch'?(o.value('bg')||C.cream||C.paper):(o.value('bg')||C.paper), dark=!h.isLight(ground);
    const ink=tc||(dark?C.paper:C.ink), soft=tc||(dark?(C.mutedOnDark||C.paper):isCream(ground)?(C.brown||C.muted):C.muted), tone=dark?'light':'dark';
    const rr=(x,y,w,hh,r)=>{ ctx.beginPath(); h.rr(ctx,x,y,w,hh,r); };

    if(PS_PHOTO.includes(st)){
      /* words over the photo: light with a soft shadow (the words colour can change it) */
      const onTc=tc||C.paper, lightW=h.isLight(onTc);
      const ww=psWords(h,{head,small,hp,vp,size,color:onTc,sub:tc||'rgba(255,255,255,.94)',shadow:lightW,tone:lightW?'light':'dark',logo});
      if(st==='whole'){
        /* the photo shown whole (never cropped) on a blurred, dimmed copy of itself; the words keep to the place chosen */
        const pa=h.photoAspect(0);
        /* the room for the photo: above the words, below them, or (words in the middle, over the photo) the whole safe area */
        const r0=vp==='top'?ww.bottom+56:290, r1=vp==='bottom'?ww.top-56:1580, room=Math.min(1240,r1-r0);
        const ph=Math.min(room,Math.round(936/pa)), pw=Math.round(ph*pa);
        const px=Math.round((W-pw)/2), py=Math.round(Math.max(r0,Math.min(r1-ph,(H-ph)/2)));
        h.backdrop(0,0,0,W,H,{blur:28,dim:.3});
        psShade(h,vp,fa);
        Studio.comp.panel(h,{x:px,y:py,w:pw,h:ph,r:36,fill:'#000',shadow:'lift'});   // the card's lift shadow (token shadow.lift, scaled with the save)
        h.photo(0,px,py,pw,ph,{mode:'contain',r:36});
        if(ww.top<py+ph&&ww.bottom>py){ ctx.save(); rr(px,py,pw,ph,36); ctx.clip(); psShade(h,vp,fa); ctx.restore(); }   // words that sit on the photo get the same shade
      } else if(st!=='full'){
        ctx.fillStyle=o.value('bg')||(st==='black'?C.night:st==='white'?C.paper:(C.cream||C.paper)); ctx.fillRect(0,0,W,H);
        h.photo(0,36,36,W-72,H-72,{mode:'cover',r:46}); ctx.save(); rr(36,36,W-72,H-72,46); ctx.clip();
        psShade(h,vp,fa); ctx.restore();
      } else {
        h.photo(0,0,0,W,H,{mode:'cover'});
        psShade(h,vp,fa);
      }
      ww.paint();
      return;
    }

    h.ground(ground,o.value('gfx'),o.value('gfxs'));
    if(st==='caption'){
      /* the photo fills the top, a calm band below holds the words (kept above the story's bottom safe zone) */
      const ww=psWords(h,{head,small,hp:'start',vp:'bottom',size,color:ink,sub:soft,shadow:false,tone,logo,at:bh=>Math.round(1620-bh-128)+64});
      const pad=64, ph=Math.round(1620-ww.blockH-pad*2);
      h.photo(0,0,0,W,ph,{mode:'cover'});
      ww.paint(ph+pad);
      return;
    }
    if(st==='poster'){
      /* big headline, the photo as a tall rounded card, a footer row with the small line and the logo */
      const psz=Math.round(190*k), hm=mLines(h,head,{font:'display',size:psz,maxW:936});
      const ft=psWords(h,{small,hp:'start',vp:'bottom',noHead:true,color:ink,sub:soft,shadow:false,tone,logo});
      const top=290+hm.h+48, bottom=1580-(ft.rowH?ft.rowH+52:0), ph=bottom-top;
      if(!dark) Studio.comp.panel(h,{x:72,y:top,w:W-144,h:ph,r:40,fill:ground,shadow:{blur:56,y:20,color:'rgba(0,0,0,.2)'}});
      h.photo(0,72,top,W-144,ph,{mode:'cover',r:40});
      h.text('head','Headline',head,W/2,290,{font:'display',size:psz,color:ink,align:'center',maxW:936});
      ft.paint(1580-ft.rowH);
      return;
    }
    if(st==='circle'){
      /* 3.1.0 circle: the headline on top, the photo in a big round window with a soft ring, the small line and the logo centred under it */
      const hm=mLines(h,head,{font:'display',size,maxW:936});
      const ft=psWords(h,{small,hp:'center',vp:'bottom',noHead:true,color:ink,sub:soft,shadow:false,tone,logo});
      const top=290+hm.h+72, bot=1580-(ft.blockH?ft.blockH+64:0), d=Math.max(200,Math.min(880,bot-top-40)), cx=W/2, cy=Math.round((top+bot)/2);
      ctx.fillStyle=dark?'rgba(255,255,255,.1)':isCream(ground)?(C.blob||'rgba(0,0,0,.06)'):'rgba(0,0,0,.05)';   // the soft ring, as behind the arch
      ctx.beginPath(); ctx.arc(cx,cy,d/2+28,0,Math.PI*2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,d/2,0,Math.PI*2); ctx.clip();
      h.photo(0,cx-d/2,cy-d/2,d,d,{mode:'cover'});
      ctx.restore();
      h.text('head','Headline',head,W/2,290,{font:'display',size,color:ink,align:'center',maxW:936});
      ft.paint(bot+64);
      return;
    }
    /* arch: the photo in an arch, the words centred under it, the logo last */
    const ww=psWords(h,{head,small,hp:'center',vp:'bottom',size,color:ink,sub:soft,shadow:false,tone,logo});
    const aw=816, ax=Math.round((W-aw)/2), ay=290, ah=Math.round(1580-ww.blockH-56-ay);
    const arch=(x,y,w,hh)=>{ const r=w/2; ctx.moveTo(x,y+hh); ctx.lineTo(x,y+r); ctx.arc(x+r,y+r,r,Math.PI,0); ctx.lineTo(x+w,y+hh); ctx.closePath(); };
    ctx.fillStyle=dark?'rgba(255,255,255,.1)':isCream(ground)?(C.blob||'rgba(0,0,0,.06)'):'rgba(0,0,0,.05)';   // a soft arch behind, like a frame
    ctx.beginPath(); arch(ax-28,ay-28,aw+56,ah+28); ctx.fill();
    ctx.save(); ctx.beginPath(); arch(ax,ay,aw,ah); ctx.clip();
    h.photo(0,ax,ay,aw,ah,{mode:'cover'});
    ctx.restore();
    ww.paint(ay+ah+56);
  }
});
