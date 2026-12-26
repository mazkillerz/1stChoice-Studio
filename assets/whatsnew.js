(function(){
  'use strict';
  /* What's new page: RELEASES, not versions. studio-notes/changelog.md is the full record (every version and card);
     studio-notes/releases.md groups its versions into releases (name, lead line, message for the team). A version no release
     claims joins "Small updates · <Month Year>", so nothing can go missing.
     The newest release is the open hero card. Everything else is one row per release under its month; one tap opens it and shows
     every change at once, one line each. A line opens the pop-up with the full note, its version and the pictures.
     Links: #r-<release id> opens a release, #v-<version> opens the release that holds it and marks its lines.
     One filter row (All / New / Improved / Fixed). Nothing is stored except the "seen" mark. */
  var $=function(id){return document.getElementById(id);};
  var list=$('wnList'),foot=$('wnFoot'),filtersBox=$('wnFilters'),chips=$('wnChips'),status=$('wnStatus'),emptyBox=$('wnEmpty'),
      dlg=$('wnDlg'),dMeta=$('wnMeta'),dTitle=$('wnTitle'),dBody=$('wnBody');
  var svg=function(d,s,w){return '<svg viewBox="0 0 24 24" width="'+(s||18)+'" height="'+(s||18)+'" fill="none" stroke="currentColor" stroke-width="'+(w||2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';};
  /* New: sparkle. Improved: trending arrow. Fixed: wrench. (Lucide-style strokes) */
  var TYPES=[
    {id:'feature',label:'New',word:'new',emoji:'\u2728',icon:svg('<path d="M9.94 14.34 8.5 18.5l-1.44-4.16a2 2 0 0 0-1.4-1.4L1.5 11.5l4.16-1.44a2 2 0 0 0 1.4-1.4L8.5 4.5l1.44 4.16a2 2 0 0 0 1.4 1.4l4.16 1.44-4.16 1.44a2 2 0 0 0-1.4 1.4Z"/><path d="M19 3v4M21 5h-4M19 17v4M21 19h-4"/>')},
    {id:'improve',label:'Improved',word:'improved',emoji:'\uD83D\uDC4D',icon:svg('<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>')},
    {id:'fix',label:'Fixed',word:'fixed',emoji:'\uD83D\uDD27',icon:svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94Z"/>')}
  ];
  var CHEV=svg('<path d="m6 9 6 6 6-6"/>',20,2.2), GO=svg('<path d="m9 6 6 6-6 6"/>',18,2.2),
      PIC=svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/>',18,1.8),
      COPY=svg('<rect x="9" y="9" width="12" height="12" rx="3"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/>',20), TICK=svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>',20,2.4);
  /* words the changelog may use for a type */
  var ALIAS={features:'feature',"new":'feature',fixes:'fix',fixed:'fix',design:'improve',improved:'improve',improvement:'improve',simplify:'improve',polish:'improve'};
  var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var filter='all',model=null,uid=0;

  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function auto(e){e.setAttribute('dir','auto');return e;}
  function typeOf(id){for(var i=0;i<TYPES.length;i++)if(TYPES[i].id===id)return TYPES[i];return TYPES[0];}
  function reduced(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches;}

  /* ---------- the changelog: versions and their cards ---------- */
  function parse(md){
    var out=[],ver=null,card=null,started=false;
    md.replace(/\r/g,'').split('\n').forEach(function(raw){
      var line=raw.trim();
      if(!started){if(/^## /.test(line))started=true;else return;}
      if(/^## /.test(line)){
        var p=line.slice(3).split(' · ');
        ver={version:(p[0]||'').trim(),date:(p.slice(1).join(' · ')||'').trim(),cards:[],milestone:'',intro:[]};
        ver.d=day(ver.date);out.push(ver);card=null;return;
      }
      if(!ver)return;
      if(!card&&!/^### /.test(line)){                                       /* between the heading and the first card: the version's lead line */
        if(!line)return;
        var ms=/^milestone:\s*(.+)$/i.exec(line);
        if(ms){ver.milestone=ms[1].trim();return;}
        if(!/^\[try:/i.test(line))ver.intro.push(line);
        return;
      }
      if(/^### /.test(line)){card={title:line.slice(4).trim(),note:[],type:'feature',before:'',after:'',ver:ver};ver.cards.push(card);return;}
      if(!card||!line)return;
      if(/^\[try:[^\]]*\]/i.test(line))return;                      /* old "[try:...]" switch lines are ignored */
      var ty=/^type:\s*(\S+)\s*$/i.exec(line);
      if(ty){var t=ty[1].toLowerCase();t=ALIAS[t]||t;card.type=typeOf(t).id;return;}
      var sh=/^short:\s*(.+)$/i.exec(line);                                  /* the one line people see, when the title is not already short and plain */
      if(sh){card.short=sh[1].trim();return;}
      var fl=/^\[flag:([a-z0-9-]+)\]\s*(.*)$/i.exec(line);                 /* "[flag:next] Try the new look": a switch for a preview */
      if(fl){card.flag={id:fl[1].toLowerCase(),label:(fl[2]||'Try it').trim()};return;}
      var m=/^!\[(before|after)\]\(([^)]+)\)$/i.exec(line);
      if(m){card[m[1].toLowerCase()]=m[2].trim();return;}
      var m2=/^(before|after):\s*(\S+\.(?:jpe?g|png|webp|gif))\s*$/i.exec(line);   /* 2.99.0: "before: whatsnew/x.jpg" is a picture too, never note text */
      if(m2){var u=m2[2].replace(/^\/+/,'');card[m2[1].toLowerCase()]=/^assets\//.test(u)?u:'assets/'+u;return;}
      card.note.push(line);
    });
    return out;
  }
  /* "24 Dec 2026" -> {d,m,y} */
  function day(s){
    var p=/^(\d+)\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(s||'');if(!p)return null;
    var m=MONTHS.map(function(x){return x.slice(0,3);}).indexOf(p[2]);
    return m<0?null:{d:+p[1],m:m,y:+p[3]};
  }
  function mkey(d){return d?d.y+'-'+('0'+(d.m+1)).slice(-2):'';}

  /* ---------- releases.md: "## name", then id / versions / lead / team / team-ar (format: that file's intro) ---------- */
  function parseReleases(md){
    var out=[],r=null,cur=null;
    md.replace(/\r/g,'').split('\n').forEach(function(l){
      if(/^## /.test(l)){r={name:l.slice(3).trim()};out.push(r);cur=null;return;}
      if(!r)return;
      var m=/^(id|versions|small|lead|team|team-ar):\s*(.*)$/.exec(l);
      if(m){r[m[1]]=m[2].trim();cur=/^team/.test(m[1])?m[1]:null;return;}
      if(cur)r[cur]+='\n'+l.replace(/\s+$/,'');
    });
    out.forEach(function(x){['team','team-ar'].forEach(function(k){if(x[k])x[k]=x[k].trim();});});
    return out;
  }
  function cmp(a,b){var x=a.split('.'),y=b.split('.');for(var i=0;i<3;i++){var n=(+x[i]||0)-(+y[i]||0);if(n)return n;}return 0;}
  function inSpec(spec,v){
    return spec.split(',').some(function(p){var e=p.split(/[\u2013\u2014-]/).map(function(s){return s.trim();});if(!e[0])return false;
      return cmp(v,e[0])>=0&&cmp(v,e[e.length-1])<=0;});
  }
  /* every version goes into exactly one release; newest release first (a release sits where its newest version does) */
  function group(vers,written){
    var made=[],byKey={};
    vers.forEach(function(v){
      var w=null;written.some(function(r){if(r.versions&&inSpec(r.versions,v.version)){w=r;return true;}return false;});
      var key=w?'r-'+(w.id||w.name):'r-small-'+mkey(v.d);
      var rel=byKey[key];
      if(!rel){
        rel=byKey[key]={key:key,vers:[],cards:[]};made.push(rel);
        if(w){rel.name=w.name;rel.lead=w.lead||'';rel.team=w.team||'';rel.ar=w['team-ar']||'';}
        else {
          var own=written.filter(function(r){return r.small&&r.small===mkey(v.d);})[0]||{};
          rel.small=true;rel.month=v.d?MONTHS[v.d.m]:'';
          rel.name='Small updates'+(v.d?' \u00b7 '+MONTHS[v.d.m]+' '+v.d.y:'');rel.lead=own.lead||'Fixes and extras between the rounds.';rel.team=own.team||'';rel.ar=own['team-ar']||'';
        }
      }
      rel.vers.push(v);rel.cards=rel.cards.concat(v.cards);
    });
    made.forEach(function(r){r.first=r.vers[r.vers.length-1].d;r.last=r.vers[0].d;if(!r.team)r.team=autoMessage(r);});
    return made;
  }
  /* a message made from the lines, for small updates nobody wrote one for */
  function autoMessage(r){
    var top=[];
    TYPES.forEach(function(t){r.cards.forEach(function(c){if(c.type===t.id&&top.length<4)top.push(t.emoji+' '+lineText(c));});});
    return '*Studio: '+(r.small?'small updates'+(r.month?', '+r.month:''):r.name)+'*\n'+top.join('\n')+'\n\nPlease test:\n- Open Studio and try the changes above\n- Save a design on your phone';
  }
  function lineText(c){return c.short||c.title;}
  function span(r,year){
    var a=r.first,b=r.last;if(!a||!b)return r.vers[0].date;
    var mm=function(x){return MONTHS[x.m].slice(0,3);},end=b.d+' '+mm(b)+(year?' '+b.y:'');
    if(a.y===b.y&&a.m===b.m)return a.d===b.d?end:Math.min(a.d,b.d)+'\u2013'+end;
    return a.d+' '+mm(a)+' \u2013 '+end;
  }
  /* "3.62.0–3.71.0, 3.74.1": three or more in a row become a range */
  function versText(r,order){
    var v=r.vers.map(function(x){return x.version;}).reverse(),out=[],run=[];
    function flush(){if(run.length>2)out.push(run[0]+'\u2013'+run[run.length-1]);else out=out.concat(run);run=[];}
    v.forEach(function(x){if(run.length&&order[run[run.length-1]]-order[x]!==1)flush();run.push(x);});flush();
    return (v.length===1?'Version ':'Versions ')+out.join(', ');
  }

  /* ---------- the pop-up: one change in full (or the message, when copying is blocked) ---------- */
  /* r3-nav: this page does not load studio.js, so it keeps a one-layer back step of its own: Back closes the pop-up first */
  var Nv=(window.Studio&&Studio.nav)||(function(){var fn=null,skip=0;
    addEventListener('popstate',function(){if(skip){skip--;return;}var f=fn;fn=null;if(f)f();});
    return{push:function(k,f){if(fn)return;fn=f;try{history.pushState({wn:1},'');}catch(_){}},drop:function(){if(!fn)return;fn=null;skip++;try{history.back();}catch(_){skip--;}}};})();
  function openDlg(meta,title){
    dMeta.textContent=meta;dTitle.textContent=title;dBody.textContent='';
    return function(){
      if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
      dBody.scrollTop=0;Nv.push('wnShot',closeDlg);
    };
  }
  function closeDlg(){if(dlg.close)dlg.close();else dlg.removeAttribute('open');}
  $('wnClose').addEventListener('click',closeDlg);
  dlg.addEventListener('click',function(e){if(e.target===dlg)closeDlg();});
  dlg.addEventListener('close',function(){dBody.textContent='';Nv.drop('wnShot');});
  /* a note: plain text, with **words** in bold (never HTML from the file) */
  function rich(t,cls){var p=auto(el('p',cls||null));String(t).split(/\*\*(.+?)\*\*/).forEach(function(part,i){if(!part)return;p.appendChild(i%2?el('b',null,part):document.createTextNode(part));});return p;}
  function fig(kind,src,title,pair){
    var f=el('figure','wn-fig');if(pair)f.appendChild(el('figcaption',null,kind==='before'?'Before':'After'));
    var img=el('img');img.decoding='async';img.alt=kind+' screenshot: '+title;
    img.addEventListener('error',function(){f.remove();});
    img.src=src;f.appendChild(img);return f;
  }
  function openCard(c){
    var show=openDlg([typeOf(c.type).label,c.ver.version,c.ver.date].filter(Boolean).join(' \u00b7 '),c.title);
    if(c.note.length)dBody.appendChild(rich(c.note.join(' '),'wn-note'));
    if(c.flag)dBody.appendChild(LIVE_FLAGS.indexOf(c.flag.id)>=0?flagRow(c.flag):el('p','wn-quiet',KEPT_FLAGS.indexOf(c.flag.id)>=0?'Now part of Studio for everyone.':'This preview has ended.'));
    if(c.before||c.after){
      var g=el('div','wn-figs');
      if(c.before)g.appendChild(fig('before',c.before,c.title,c.after));
      if(c.after)g.appendChild(fig('after',c.after,c.title,c.before));
      dBody.appendChild(g);
    }
    var v=c.ver,about=[v.milestone,v.intro.join(' ')].filter(Boolean).join(': ');   /* what its version was about, kept from the full record */
    if(about)dBody.appendChild(rich('Version '+v.version+': '+about,'wn-quiet'));
    show();
  }
  /* bsr-settings (3.51.0): only a preview that still exists gets a switch (keep LIVE_FLAGS in step with FLAGS in studio.js); an old note's
     [flag:] line says what became of it instead of a switch that does nothing */
  var LIVE_FLAGS=['live'], KEPT_FLAGS=['team','cutout','look','plan'];
  /* a preview switch: per device, the same key Settings → Previews uses (studio:flag:<id>) */
  function flagOn(id){try{return localStorage.getItem('studio:flag:'+id)==='1';}catch(e){return false;}}
  function flagRow(f){
    var row=el('label','wn-prev');
    var txt=el('span','wn-prevtxt');txt.appendChild(el('b',null,f.label));
    var sub=el('small',null,'');txt.appendChild(sub);row.appendChild(txt);
    var sw=el('input','switch');sw.type='checkbox';sw.setAttribute('role','switch');sw.checked=flagOn(f.id);row.appendChild(sw);
    var go=el('a','wn-prevgo','Open Studio');go.href='index.html';
    var wrap=el('div','wn-prevbox');wrap.appendChild(row);wrap.appendChild(go);
    function paint(){sub.textContent=sw.checked?'On for this device. Switch it off any time, here or in Settings.':'A preview: off until you switch it on. Only this device changes.';go.hidden=!sw.checked;}
    sw.addEventListener('change',function(){try{if(sw.checked)localStorage.setItem('studio:flag:'+f.id,'1');else localStorage.removeItem('studio:flag:'+f.id);}catch(e){sw.checked=false;}paint();});
    paint();return wrap;
  }

  /* ---------- Copy for team ---------- */
  function oldCopy(text){
    var t=el('textarea','sr-only'),was=document.activeElement,done=false;t.value=text;t.readOnly=true;document.body.appendChild(t);
    try{t.select();t.setSelectionRange(0,text.length);done=document.execCommand('copy');}catch(_){}
    t.remove();if(was&&was.focus)was.focus({preventScroll:true});return done;
  }
  function copyText(text){
    var other=function(){return oldCopy(text);};
    try{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text).then(function(){return true;},other);}catch(_){}
    return Promise.resolve(other());
  }
  function copyBtn(label,text,main,lang){
    var b=el('button','wn-copy'+(main?' mini solid':' mini'));b.type='button';
    var ic=el('span','wn-ci'),tx=el('span',null,label);ic.innerHTML=COPY;b.appendChild(ic);b.appendChild(tx);
    var timer=0;
    b.addEventListener('click',function(){
      copyText(text).then(function(done){
        if(!done){                                     /* the browser said no: show the message, ready to copy by hand */
          var show=openDlg('Message for the team','Copy it by hand'),ta=auto(el('textarea','wn-hand'));
          ta.readOnly=true;ta.value=text;ta.rows=Math.min(16,text.split('\n').length+3);if(lang)ta.lang=lang;ta.setAttribute('aria-label','Message for the team');
          dBody.appendChild(el('p','wn-note','Your browser blocked copying. Press and hold the text, then tap Copy.'));dBody.appendChild(ta);
          show();ta.focus();ta.select();return;
        }
        ic.innerHTML=TICK;tx.textContent='Copied';b.classList.add('is-done');status.textContent='Copied. Paste it in WhatsApp.';
        clearTimeout(timer);timer=setTimeout(function(){ic.innerHTML=COPY;tx.textContent=label;b.classList.remove('is-done');status.textContent='';},2400);
      });
    });
    return b;
  }
  function copyRow(r,main){
    var box=el('div','wn-copyrow');box.appendChild(copyBtn('Copy for team',r.team,main));
    if(r.ar)box.appendChild(copyBtn('Copy in Arabic',r.ar,false,'ar'));
    return box;
  }

  /* ---------- render ---------- */
  function lineEl(c,thumbs){
    var li=el('li','wn-line');li.setAttribute('data-type',c.type);li.setAttribute('data-v',c.ver.version);
    var more=c.note.length||c.flag||c.before||c.after,shot=c.after||c.before;
    var b=el(more?'button':'span','wn-lb');b.appendChild(auto(el('span','wn-lt',lineText(c))));
    if(more){
      b.type='button';b.setAttribute('aria-haspopup','dialog');b.addEventListener('click',function(){openCard(c);});
      /* the hero shows a small thumbnail; in the rows a quiet picture icon says there is something to see (tiny screenshots in a long list are only noise, and would download for nothing) */
      var end=el('span',shot&&thumbs?'wn-th':'wn-go');end.innerHTML=shot?PIC:GO;
      if(shot&&thumbs){var im=el('img');im.decoding='async';im.alt='';im.addEventListener('load',function(){end.textContent='';end.appendChild(im);});im.src=shot;}
      b.appendChild(end);
    }
    li.appendChild(b);return li;
  }
  /* everything a release shows: the copy button, its changes under New / Improved / Fixed, and its versions in small text */
  function bodyEl(rec,h){
    var box=el('div','wn-in');box.appendChild(copyRow(rec.r,rec.hero));
    TYPES.forEach(function(t){
      var cs=rec.r.cards.filter(function(c){return c.type===t.id;});if(!cs.length)return;
      var sec=el('section','wn-grp');sec.setAttribute('data-type',t.id);
      var hd=el(h,'wn-gh'),ic=el('span','wn-gi');ic.innerHTML=t.icon;hd.appendChild(ic);hd.appendChild(el('span',null,t.label));sec.appendChild(hd);
      var ul=el('ul','wn-ul');cs.forEach(function(c){ul.appendChild(lineEl(c,rec.hero));});
      sec.appendChild(ul);box.appendChild(sec);
    });
    box.appendChild(el('p','wn-vers',versText(rec.r,model.order)));
    return box;
  }
  function matches(c){return filter==='all'||c.type===filter;}
  function counts(cards){return TYPES.map(function(t){var n=cards.filter(function(c){return c.type===t.id&&matches(c);}).length;return n?n+' '+t.word:'';}).filter(Boolean);}
  function build(rec){                                  /* a row's body is built on its first open, then kept; closed rows load no pictures */
    if(rec.built)return;rec.built=true;rec.xi.appendChild(bodyEl(rec,'h4'));applyRow(rec);
  }
  function applyRow(rec){
    if(rec.built)Array.prototype.forEach.call(rec.el.querySelectorAll('.wn-grp'),function(s){s.hidden=!(filter==='all'||s.getAttribute('data-type')===filter);});
  }
  function setRow(rec,on,now){
    if(rec.hero)return;
    if(on)build(rec);
    rec.panel.classList.toggle('now',!!now);
    rec.btn.setAttribute('aria-expanded',on?'true':'false');
    if(on)void rec.panel.offsetHeight;            /* the body is new: let it settle at 0fr so it animates open */
    rec.el.classList.toggle('is-open',on);
  }
  function rowEl(rec){
    var r=rec.r,box=el('div','wn-rel');
    var hd=el('h3','wn-rh'),btn=el('button','wn-rbtn');btn.type='button';
    var col=el('span','wn-rcol');col.appendChild(auto(el('span','wn-rn',r.small?'Small updates':r.name)));
    if(r.lead)col.appendChild(auto(el('span','wn-rlead',r.lead)));
    rec.meta=el('span','wn-rmeta');col.appendChild(rec.meta);
    var ch=el('span','wn-chev');ch.innerHTML=CHEV;btn.appendChild(col);btn.appendChild(ch);hd.appendChild(btn);box.appendChild(hd);
    var w=el('div','wn-x'),xi=el('div','wn-xi');w.id='wnx'+(++uid);w.appendChild(xi);box.appendChild(w);
    btn.setAttribute('aria-controls',w.id);btn.setAttribute('aria-expanded','false');
    rec.btn=btn;rec.panel=w;rec.xi=xi;
    btn.addEventListener('click',function(){setRow(rec,btn.getAttribute('aria-expanded')!=='true');});
    return box;
  }
  function render(vers,written){
    filter='all';
    var rels=group(vers,written),order={};vers.forEach(function(v,i){order[v.version]=i;});
    model={recs:[],byId:{},byVer:{},months:[],order:order};
    list.textContent='';
    var idx=0,enter=function(e){e.classList.add('wn-a');e.style.setProperty('--i',Math.min(idx++,6));return e;};
    var month=null;
    rels.forEach(function(r,i){
      var rec={r:r,hero:!i};
      if(!i){
        var hero=enter(el('section','wn-latest'));hero.setAttribute('aria-labelledby','wnLatestH');
        var top=el('div','wn-lhead');top.appendChild(el('span','wn-badge','Latest'));top.appendChild(el('span','wn-date',span(r,true)));hero.appendChild(top);
        var h=auto(el('h2','wn-name',r.name));h.id='wnLatestH';hero.appendChild(h);
        if(r.lead)hero.appendChild(auto(el('p','wn-lead',r.lead)));
        rec.built=true;rec.el=hero;hero.appendChild(bodyEl(rec,'h3'));list.appendChild(hero);
      } else {
        var k=mkey(r.last);
        if(!month||month.k!==k){
          month={k:k,recs:[],el:enter(el('section','wn-month'))};
          month.el.appendChild(el('h2','wn-mh',r.last?MONTHS[r.last.m]+' '+r.last.y:'Earlier'));
          month.box=el('div','wn-rows');month.el.appendChild(month.box);model.months.push(month);list.appendChild(month.el);
        }
        rec.el=rowEl(rec);month.recs.push(rec);month.box.appendChild(rec.el);
      }
      rec.el.id=r.key;model.recs.push(rec);model.byId[r.key]=rec;
      r.vers.forEach(function(v){model.byVer[v.version]=rec;});
    });
    buildChips();apply();sizeBar();
    foot.textContent='Studio '+vers[0].version;foot.hidden=false;
    try{localStorage.setItem('studio:seenVersion',JSON.stringify(vers[0].version));}catch(e){}
    openHash();
  }

  /* ---------- links: #r-<release> opens it, #v-<version> opens the release that holds it and marks its lines ---------- */
  /* the sticky filter bar's height, so a link lands just under it */
  function sizeBar(){document.documentElement.style.setProperty('--wnf',filtersBox.offsetHeight+'px');}
  addEventListener('resize',sizeBar);
  function openHash(){
    if(!model)return;
    var id='';try{id=decodeURIComponent((location.hash||'').slice(1));}catch(_){}
    var v=/^v-(.+)$/.exec(id),rec=v?model.byVer[v[1]]:model.byId[id];if(!rec)return;
    if(filter!=='all')setFilter('all');            /* a filtered-out release would be hidden */
    setRow(rec,true,true);
    Array.prototype.forEach.call(list.querySelectorAll('.wn-line.is-mark'),function(x){x.classList.remove('is-mark');});
    var to=rec.el;
    if(v){var hit=Array.prototype.filter.call(rec.el.querySelectorAll('.wn-line'),function(x){return x.getAttribute('data-v')===v[1];});
      hit.forEach(function(x){x.classList.add('is-mark');});if(hit[0])to=hit[0];}
    setTimeout(function(){to.scrollIntoView({block:to===rec.el?'start':'center',behavior:reduced()?'auto':'smooth'});},40);
  }
  addEventListener('hashchange',openHash);

  /* ---------- filters ---------- */
  function buildChips(){
    chips.textContent='';
    [{id:'all',label:'All'}].concat(TYPES).forEach(function(t){
      if(t.id!=='all'&&!model.recs.some(function(r){return r.r.cards.some(function(c){return c.type===t.id;});}))return;   /* nothing of this kind yet: no chip */
      var b=el('button','wn-f',t.label);b.type='button';b.setAttribute('data-filter',t.id);b.setAttribute('aria-pressed',t.id===filter?'true':'false');
      b.addEventListener('click',function(){setFilter(t.id);});chips.appendChild(b);
    });
    filtersBox.hidden=false;
  }
  function apply(){
    var n=0;
    model.recs.forEach(function(rec){
      var k=rec.r.cards.filter(matches).length;n+=k;rec.el.hidden=!k;
      if(!rec.hero)rec.meta.textContent=[span(rec.r)].concat(counts(rec.r.cards)).join(' \u00b7 ');
      applyRow(rec);
    });
    model.months.forEach(function(m){m.el.hidden=m.recs.every(function(r){return r.el.hidden;});});
    emptyBox.hidden=n>0;
    status.textContent=filter==='all'?'Showing all '+n+' changes':'Showing '+n+(n===1?' change: ':' changes: ')+typeOf(filter).label;
  }
  function setFilter(id){
    if(id===filter||!model)return;
    filter=id;
    Array.prototype.forEach.call(chips.children,function(b){b.setAttribute('aria-pressed',b.getAttribute('data-filter')===id?'true':'false');});
    apply();sizeBar();
    /* keep the reader at the top of the (now shorter or longer) list */
    var y=list.getBoundingClientRect().top+window.pageYOffset-filtersBox.offsetHeight-8;
    if(window.pageYOffset>y)window.scrollTo(0,Math.max(0,y));
  }
  /* an entrance animation plays once; drop its class so showing a hidden month again does not replay it */
  document.addEventListener('animationend',function(e){if(e.target.classList&&e.target.classList.contains('wn-a'))e.target.classList.remove('wn-a');});

  /* ---------- states ---------- */
  function skeleton(){
    foot.hidden=true;filtersBox.hidden=true;status.textContent='';list.textContent='';
    list.appendChild(el('div','wn-skel big'));
    for(var i=0;i<2;i++)list.appendChild(el('div','wn-skel row'));
  }
  function error(){
    filtersBox.hidden=true;foot.hidden=true;list.textContent='';
    var box=el('div','wn-err');
    box.appendChild(el('p',null,"Couldn't load what's new. Check your connection and try again."));
    var b=el('button','mini solid','Retry');b.type='button';b.addEventListener('click',load);
    box.appendChild(b);list.appendChild(box);
  }
  function text(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.text();});}
  function load(){
    skeleton();
    /* the changelog is the record; without releases.md every version still shows, under its month's Small updates */
    Promise.all([text('studio-notes/changelog.md'),text('studio-notes/releases.md').catch(function(){return '';})]).then(function(t){
      var v=parse(t[0]);if(!v.length)throw new Error('empty');render(v,parseReleases(t[1]));
    }).catch(error);
  }
  /* bc-hub: the filter row gets its soft veil only while it is stuck to the top (see .wn-filters::before) */
  var vq=0;function veil(){vq=0;filtersBox.toggleAttribute('data-stuck',window.pageYOffset>2&&filtersBox.getBoundingClientRect().top<=(parseFloat(getComputedStyle(filtersBox).top)||0)+1);}
  addEventListener('scroll',function(){if(!vq)vq=requestAnimationFrame(veil);},{passive:true});
  load();
})();
