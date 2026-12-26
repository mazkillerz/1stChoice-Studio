#!/usr/bin/env python3
"""Middle-size copies of the kit pictures the brand guide shows (Brand kit page only; the PDF, the tools and saved designs keep using the originals).
Run after changing the pictures in brands/<id>/guide.js:  python3 studio-notes/guide_views.py [brand]   (needs Pillow and node)
Writes brands/<id>/guide/view/<asset id>.webp (800 px on the long side) and the list `views` in guide.js."""
import json, os, re, subprocess, sys
from PIL import Image
B=sys.argv[1] if len(sys.argv)>1 else '1stchoice'
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','brands',B)
JS=r'''const fs=require('fs'),vm=require('vm'),R=process.argv[1]+'/';let k,g,p=[];const S={registerBrand:x=>k=x,registerPack:x=>p.push(x),registerGuide:x=>g=x},run=f=>vm.runInNewContext(fs.readFileSync(R+f,'utf8'),{Studio:S});
run('brand.js');(k.packs||[]).forEach(x=>run('packs/'+x+'/pack.js'));run('guide.js');const all=k.assets.concat(...p.map(x=>x.assets||[])),ids=new Set();(function w(o){if(!o||typeof o!=='object')return;if(o.asset)ids.add(o.asset);Object.values(o).forEach(w)})({s:g.sections,c:g.cover});
console.log(JSON.stringify([...ids].map(i=>[i,(all.find(a=>a.id===i)||{}).file]).filter(x=>x[1])));'''
items=json.loads(subprocess.check_output(['node','-e',JS,R],text=True)); out=os.path.join(R,'guide','view'); os.makedirs(out,exist_ok=True); ids=[]; total=0
for i,f in items:
    src=os.path.join(R,f)
    if os.path.getsize(src)<140*1024: continue      # already light
    im=Image.open(src); im=im.convert('RGBA' if im.mode in('RGBA','LA','P') else 'RGB'); im.thumbnail((800,800),Image.LANCZOS)
    d=os.path.join(out,i+'.webp'); im.save(d,'WEBP',quality=84,method=6); ids.append(i); total+=os.path.getsize(d)
p=os.path.join(R,'guide.js'); s=open(p,encoding='utf8').read()
line="  views:{dir:'guide/view/',ids:"+json.dumps(ids).replace('"',"'").replace(', ',',')+"},   // light copies for the page, made by studio-notes/guide_views.py\n"
s=re.sub(r"  views:\{.*\n",lambda m:line,s) if re.search(r"^  views:\{",s,re.M) else s.replace("  sections:[\n",line+"  sections:[\n",1)
open(p,'w',encoding='utf8').write(s); print(len(ids),'copies,',round(total/1024),'KB')
