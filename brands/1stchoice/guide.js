/* The brand guide of 1st Choice: the words, rules and examples shown on Studio's Brand kit page and in the PDF guideline.
   This file holds the STARTING content. The team edits any section inside Studio (Brand kit → Edit): their version lives in the cloud
   (table brand_guide) and wins over the section here, one section at a time. Format: studio-notes/brand-guide.md.
   Pictures: {asset:'<id>'} an asset of the kit · {file:'…'} a file in this folder · {design:'<uuid>',file:'…'} a saved design, with a shipped copy for
   when the cloud can't be reached · {team:'<id>'} a team asset.   draft:true = shown in Studio as "Needs your words", never printed. */
Studio.registerGuide({
  v:1,
  brand:'1stchoice',
  title:'Brand guidelines',
  subtitle:'Cold brew from Oman. How we look, sound and show up.',
  cover:{pics:[{asset:'can-classic-shadow'},{asset:'can-passion-shadow'}]},
  picsAt:'2026-12-26T23:59:59Z',   // the shipped copies (file:'guide/…') show the designs as they were then; a design changed later shows its newer picture

  views:{dir:'guide/view/',ids:['nd26-cat-upper','nd26-cat-upper-wink','gt-cat10','dec26-d6-majlis','dec26-d9-corniche','dec26-d9-shop','dec26-d6-kitchen','dec26-mla-goat','dec26-mla-mocha-port','dec26-mla-fruit-cherry','can-passion-shadow','can-classic-shadow','dec26-ps-morning','dec26-ps-ice','dec26-ps-choice']},   // light copies for the page, made by studio-notes/guide_views.py
  sections:[

  {id:'story',title:'Who we are',lead:'Cold brew from Oman, made to be your first choice.',blocks:[
    {id:'st-1',type:'quote',text:'اختيارك الأول، دائماً',note:'Always your first choice'},
    {id:'st-2',type:'text',title:'What we make',text:'1st Choice is ready-to-drink cold brew in a clear can, in two flavours: Classic and Passion fruit. It is brewed slowly in the fridge, filtered twice and filled to the top.'},
    {id:'st-3',type:'points',title:'How we want to feel',items:[
      {t:'Friendly',d:'We talk like a friend, never like a company.'},
      {t:'Simple',d:'One idea per post. A lot of white space.'},
      {t:'Made by hand',d:'Crayon lines, a hand-drawn cat, real cans.'},
      {t:'Omani',d:'Casual Omani words, places and occasions.'}]}
  ]},

  {id:'logo',title:'Logo',lead:'One wordmark: 1ST Choice. The ST is small and raised, the C is a capital.',blocks:[
    {id:'lo-1',type:'logos',items:[
      {pic:{asset:'logo'},label:'Main logo',note:'Ink on white. Use this one first.',ground:'#FFFFFF'},
      {pic:{asset:'logo'},label:'Light logo',note:'White, on dark photos and dark grounds.',ground:'#161210',tint:'#FFFFFF'},
      {pic:{asset:'mark-1st'},label:'Short mark',note:'For small round spaces, like a profile picture.',ground:'#F3F3F1'}]},
    {id:'lo-2',type:'logos',title:'National Day version',items:[
      {pic:{asset:'nd26-logo'},label:'National Day logo',note:'The 1ST in the flag colours. Only around National Day.',ground:'#FFFFFF'},
      {pic:{asset:'nd26-logo-white'},label:'National Day, on dark',note:'The same logo for dark grounds.',ground:'#161210'}]},
    {id:'lo-3',type:'clearspace',title:'Clear space',pic:{asset:'logo'},ratio:.5,text:'Keep an empty space around the logo, at least half of its height. No words, lines or edges inside it.'},
    {id:'lo-4',type:'minsize',title:'Smallest size',pic:{asset:'logo'},print:25,screen:120,text:'Smaller than this, the ST closes up. Use the short mark instead.'},
    {id:'lo-5',type:'misuse',title:'Never do this to the logo',pic:{asset:'logo'},items:[
      {kind:'stretch',label:'Stretch or squeeze it'},{kind:'recolour',label:'Give it another colour'},{kind:'rotate',label:'Tilt it'},
      {kind:'outline',label:'Add an outline'},{kind:'shadow',label:'Add a shadow or a glow'},{kind:'busy',label:'Put it on a busy ground'},
      {kind:'crowd',label:'Crowd it with words'},{kind:'faint',label:'Make it hard to see'}]}
  ]},

  {id:'colours',title:'Colours',lead:'White first. Ink for words. The label colours do the rest.',blocks:[
    {id:'co-1',type:'colours',title:'Main look: White',items:[
      {name:'White',hex:'#FFFFFF',use:'The ground of almost every post',share:70},
      {name:'Ink',hex:'#161210',use:'Words, logo and buttons',share:15},
      {name:'Panel',hex:'#F3F3F1',use:'The soft card behind cans',share:10},
      {name:'Grey',hex:'#6E6E6E',use:'Second line of text',share:5}]},
    {id:'co-2',type:'colours',title:'Label colours',items:[
      {name:'Tropical / Passion',hex:'#FEA603',use:'The Passion fruit label'},
      {name:'Classic',hex:'#998B78',use:'The Classic label'}]},
    {id:'co-3',type:'colours',title:'Accents',items:[
      {name:'Passion yellow',hex:'#F6C040',use:'Passion pills and highlights'},
      {name:'Passion berry',hex:'#BE2C5C',use:'Small Passion details'},
      {name:'Gold',hex:'#D6B078',use:'Details on dark grounds'}]},
    {id:'co-4',type:'colours',title:'Second look: Cream',items:[
      {name:'Cream',hex:'#F3EADC',use:'Print, lifestyle and some occasions'},
      {name:'Brown',hex:'#7A563A',use:'Second line of text on cream'},
      {name:'Blob',hex:'#E5D5C0',use:'The soft shape behind a can'}]},
    {id:'co-5',type:'rules',items:[
      {ok:true,t:'Start with White. Pick Cream only on purpose.'},{ok:true,t:'Dark words on yellow and orange.'},
      {ok:false,t:'Mix White and Cream on one design.'},{ok:false,t:'White words on yellow, orange or gold.'}]}
  ]},

  {id:'type',title:'Typography',lead:'Round and bold for the big words, calm and clear for the small ones.',blocks:[
    {id:'ty-1',type:'fonts',items:[
      {family:'Modak',role:'Brand font',use:'English words in the logo style. Short and big. It has no Arabic.',sample:'Cold Brew',wt:400},
      {family:'Lalezar',role:'Arabic headlines',use:'The big line on a post or a story. Write numbers as ١٢٣.',sample:'يسرسح ثلج...',wt:400},
      {family:'Cairo',role:'Arabic and English text',use:'Small lines, buttons, dates and names.',sample:'خذلك كولد برو',wt:800},
      {family:'Baloo Bhaijaan 2',role:'Arabic and English together',use:'A friendly line that mixes both languages.',sample:'كولد برو Cold Brew',wt:700}]},
    {id:'ty-2',type:'scale',title:'Sizes on a 1080-wide design',items:[
      {label:'Headline',family:'Lalezar',wt:400,size:150,sample:'صبر شوي...'},
      {label:'Second line',family:'Cairo',wt:800,size:44,sample:'خذلك كولد برو'},
      {label:'Button',family:'Cairo',wt:800,size:40,sample:'الخريطة في البايو'},
      {label:'Smallest text',family:'Cairo',wt:600,size:30,sample:'كلاسيك / باشن فروت'}]},
    {id:'ty-3',type:'rules',items:[
      {ok:true,t:'Two fonts on one design: a headline and a small line.'},{ok:true,t:'Arabic runs right to left, with joined letters.'},
      {ok:false,t:'Use other fonts, or stretch and outline the letters.'},{ok:false,t:'Go smaller than 28 on a post or 30 on a story.'}]}
  ]},

  {id:'cat',title:'The cat',lead:'The hoodie cat from our label. He always looks the same.',blocks:[
    {id:'ca-1',type:'pictures',layout:'hero',items:[
      {pic:{file:'guide/label-cat.webp'},label:'The cat on the new label',note:'Black cat, white hoodie, black shoes, can in hand.'}]},
    {id:'ca-2',type:'pictures',title:'Poses to use',layout:'grid',items:[
      {pic:{asset:'dec26-cat-wave'},label:'Hello'},{pic:{asset:'dec26-cat-thumb'},label:'Good'},{pic:{asset:'dec26-cat-peace'},label:'Peace'},
      {pic:{asset:'dec26-pose-thinking'},label:'Thinking'},{pic:{asset:'dec26-cat-jump'},label:'Happy'},{pic:{asset:'dec26-pose-big-peek'},label:'Peeking'}]},
    {id:'ca-3',type:'pictures',title:'The Omani cat',layout:'row',text:'The kumma and dishdasha are for occasions, like National Day, and for Got Talent.',items:[
      {pic:{asset:'nd26-cat-upper'},label:'National Day'},{pic:{asset:'nd26-cat-upper-wink'},label:'The wink'},{pic:{asset:'gt-cat10'},label:'Got Talent'}]},
    {id:'ca-4',type:'rules',items:[
      {ok:true,t:'Use the ready cat pictures in Studio’s Assets.'},{ok:true,t:'Omani cat for occasions, hoodie cat for every day.'},
      {ok:false,t:'Change his face, his colours or the white hoodie.'},{ok:false,t:'Flip or stretch him, or let AI redraw him.'}]}
  ]},

  {id:'art',title:'Art styles',lead:'Two drawing styles. Each one has its job.',blocks:[
    {id:'ar-1',type:'pictures',title:'Crayon',layout:'row',text:'Hand-drawn, with a black outline, soft crayon colour and a paper feel. For everyday posts, scenes and coffee facts.',items:[
      {pic:{asset:'dec26-d6-majlis'},label:'Majlis'},{pic:{asset:'dec26-d9-corniche'},label:'Corniche'},{pic:{asset:'dec26-d9-shop'},label:'Shop'},{pic:{asset:'dec26-d6-kitchen'},label:'Kitchen'}]},
    {id:'ar-2',type:'pictures',title:'Soft watercolour',layout:'row',text:'Light washes on white with fine lines and small gold sparkles. Made for «من الآخر؟» and its stories.',items:[
      {pic:{asset:'dec26-mla-goat'},label:'The goat'},{pic:{asset:'dec26-mla-mocha-port'},label:'Mocha port'},{pic:{asset:'dec26-mla-fruit-cherry'},label:'Coffee fruit'}]},
    {id:'ar-3',type:'rules',items:[
      {ok:true,t:'One style per post. Leave white space around the art.'},{ok:true,t:'Put the real can on top of a drawn scene.'},
      {ok:false,t:'Mix crayon and watercolour on one design.'},{ok:false,t:'Let AI write Arabic or draw our label.'}]}
  ]},

  {id:'cans',title:'The cans',lead:'Always the real can, always the newest label.',blocks:[
    {id:'cn-1',type:'pictures',layout:'pair',items:[
      {pic:{asset:'can-passion-shadow'},label:'Passion fruit',note:'#FEA603'},{pic:{asset:'can-classic-shadow'},label:'Classic',note:'#998B78'}]},
    {id:'cn-2',type:'pictures',title:'In a scene',layout:'row',items:[
      {pic:{asset:'dec26-ps-morning'},label:'Morning light'},{pic:{asset:'dec26-ps-ice'},label:'On ice'},{pic:{asset:'dec26-ps-choice'},label:'Side by side'}]},
    {id:'cn-3',type:'rules',items:[
      {ok:true,t:'Use the new-label cut-outs from Studio’s Assets.'},{ok:true,t:'Stand both cans straight, with a clear gap between them.'},{ok:true,t:'Keep the whole label easy to read.'},
      {ok:false,t:'Toast or clink. The rims never touch.'},{ok:false,t:'Use the old label, or flip a can.'},{ok:false,t:'Redraw the label, or cover it with words.'}]}
  ]},

  {id:'voice',title:'How we talk',lead:'Casual Omani Arabic. Short, warm, like a message to a friend.',blocks:[
    {id:'vo-1',type:'words',title:'Lines that sound like us',items:['يسرسح ثلج...','صبر شوي...','جربته؟','ترا فنان...','ما يتفوت...','تعرف ويش؟','خذلك كولد برو...','وين تلقانا؟']},
    {id:'vo-2',type:'swaps',title:'Say this, not that',items:[
      {say:'علبة',not:'غرشة',why:'A can'},{say:'ربيعي',not:'خوي',why:'My friend'},{say:'واجد',not:'وايد',why:'Very, a lot'},
      {say:'لأنش',not:'لأنج',why:'Omani ش ending, never the Kuwaiti ج'},{say:'وين تلقانا؟',not:'اطلب الحين',why:'Point to the sale points'}]},
    {id:'vo-3',type:'rules',items:[
      {ok:true,t:'End a line with "..." to keep it relaxed.'},{ok:true,t:'Point people to the sale points and the map.'},{ok:true,t:'Use lines from the approved words in Studio.'},
      {ok:false,t:'Write “order now”.'},{ok:false,t:'Use formal Arabic, or Kuwaiti and Emirati words.'},{ok:false,t:'Say “25+” about Passion fruit, or name types of shops.'}]}
  ]},

  {id:'series',title:'Content series',lead:'Posts people wait for. Each series keeps its own look.',blocks:[
    {id:'se-1',type:'series',items:[
      {name:'من الآخر؟',line:'A short true story about coffee.',look:'White ground, soft watercolour art, the series badge on top, the headline in two lines and a “swipe” pill.',
       pics:[{design:'805568c9',file:'guide/mla-goats.jpg'},{design:'35c96dfd',file:'guide/mla-fruit.jpg'},{design:'c4477472',file:'guide/mla-mocha.jpg'}]},
      {name:'Got Talent',line:'The best follower photos of the month.',look:'White ground, black and white art, the Got Talent logo, film strips, a hand-drawn frame and the Omani cat.',
       pics:[{file:'guide/gt-launch.jpg'},{file:'guide/gt-winner.jpg'},{file:'guide/gt-voucher.jpg'}]},
      {name:'Story games',line:'Quick games people answer in stories.',look:'White story, one short question, a soft grey box for the answer, a big hoodie cat at the bottom.',
       pics:[{file:'guide/game-intro.jpg'},{file:'guide/game-1.jpg'},{file:'guide/game-poll.jpg'}]},
      {name:'بين الرفوف',line:'',look:'',pics:[],draft:true}]}
  ]},

  {id:'examples',title:'Examples',lead:'Real posts and stories from Saved.',blocks:[
    {id:'ex-1',type:'pictures',title:'Posts',layout:'posts',items:[
      {pic:{design:'0da8765a',file:'guide/new-label.jpg'},label:'New label'},{pic:{design:'6052731d',file:'guide/mla-word.jpg'},label:'من الآخر؟'},
      {pic:{design:'bc4a57e5',file:'guide/coffee-journey.jpg'},label:'Coffee carousel'},{pic:{file:'guide/restock-post.jpg'},label:'Restock'}]},
    {id:'ex-2',type:'pictures',title:'Stories',layout:'stories',items:[
      {pic:{design:'3e51df0e',file:'guide/story-morning.jpg'},label:'Good morning'},{pic:{design:'d2cf9ab2',file:'guide/story-pick.jpg'},label:'Pick one'},
      {pic:{design:'dc877005',file:'guide/story-where.jpg'},label:'Where to find us'},{pic:{file:'guide/story-ice.jpg'},label:'Ice cold'},{pic:{file:'guide/nd-greeting.jpg'},label:'National Day'}]}
  ]},

  {id:'formats',title:'Sizes and safe areas',lead:'Instagram covers the top and bottom of a story. Keep words out of there.',blocks:[
    {id:'fo-1',type:'formats',items:[
      {name:'Post',w:1080,h:1350,note:'Keep the main thing in the middle: the profile grid crops the sides.'},
      {name:'Story and Reel',w:1080,h:1920,top:250,bottom:300,note:'No words in the top 250 or the bottom 300.'},
      {name:'Highlight cover',w:1080,h:1920,circle:true,note:'Only the circle in the middle shows.'}]},
    {id:'fo-2',type:'checklist',title:'Before you post',items:['One look, White or Cream','Newest can label','Words are approved and Omani','The logo has room around it','Saved in full quality from Studio']}
  ]}
  ]
});
