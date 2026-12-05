"""Audit new Download images against frozen data; copy new files without changing originals."""
import hashlib,io,json,math,re,shutil
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageOps
ROOT=Path(__file__).resolve().parents[1];source=Path('C:/Users/eric1/Downloads');out=ROOT/'training/incoming-20261202'
if out.exists():raise SystemExit('Audit batch exists; refusing to overwrite')
out.mkdir(parents=True)
old=json.loads((ROOT/'.tmp/training-audit/inventory.json').read_text(encoding='utf8'))['items'];oldHashes={r['sha256'] for r in old if 'sha256' in r}
train=json.loads((ROOT/'.tmp/test-update/training-fingerprints.json').read_text(encoding='utf8'))
external=json.loads((ROOT/'training/garment-v4-20261201/manifest.json').read_text(encoding='utf8'))['external']
testHashes={r['sha256'] for r in external};testPixels={r['pixelHash'] for r in external}
known=[{'sha256':r['sha256'],'pixelHash':r['pixelHash'],'phash':int(r['phash']),'name':r['name'],'label':r['label'],'source':'training'} for r in train]+[{'sha256':r['sha256'],'pixelHash':r['pixelHash'],'phash':int(r['phash']),'name':r['name'],'label':r['label'],'source':'external-test'} for r in external]
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
mapping={'上衣':'Shirt.default','背心':'Shirt.default','短袖T恤':'Shirt.default','短褲':'Pant.short','裙子':'Pant.skirt','鞋子':'Shose','外套':'Shirt.outside','褲子':'Pant.default','服飾配件':'Other.decoration'}
rows=[];seen={};novel=[]
for folder,label in mapping.items():
 files=sorted((source/folder).iterdir(),key=lambda p:[int(t) if t.isdigit() else t for t in re.split(r'(\d+)',p.name)])
 for p in files:
  if not p.is_file():continue
  raw=p.read_bytes();sha=hashlib.sha256(raw).hexdigest();r={'path':str(p),'name':p.name,'folder':folder,'label':label,'sha256':sha}
  try:
   im=ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB');im.load();r['width'],r['height']=im.size
  except Exception as e:r.update(status='invalid-image',error=str(e));rows.append(r);continue
  if sha in testHashes:r['status']='external-test-exact'
  elif sha in oldHashes:r['status']='previously-seen'
  elif sha in seen:r.update(status='new-batch-duplicate',duplicateOf=seen[sha])
  else:
   pixel=hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest();coeff=dct@np.asarray(im.convert('L').resize((32,32)))@dct.T;bits=(coeff>np.median(coeff.ravel()[1:])).ravel();ph=int(''.join('1' if b else '0' for b in bits),2)
   nearest=sorted([((ph^k['phash']).bit_count(),i) for i,k in enumerate(known)])[:3]
   r.update(pixelHash=pixel,phash=str(ph),nearest=[{'distance':distance,**{k:known[i][k] for k in ['name','label','source','sha256']}} for distance,i in nearest])
   r['status']='external-test-pixel-match' if pixel in testPixels else 'external-test-near' if any((ph^int(k['phash'])).bit_count()<=6 for k in external) else 'new-pending-review'
   r['index']=len(novel)+1;novel.append(r)
   dest=out/'raw'/folder/(sha[:12]+'__'+p.name);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest);r['copy']=str(dest.relative_to(ROOT)).replace('\\','/')
  seen.setdefault(sha,str(p));rows.append(r)
# Detected groups stay together for all future splitting; similar images are flagged, not silently discarded.
nearPairs=[]
for i,a in enumerate(novel):
 for b in novel[:i]:
  d=(int(a['phash'])^int(b['phash'])).bit_count()
  if d<=6:nearPairs.append({'a':a['index'],'b':b['index'],'distance':d,'crossLabel':a['label']!=b['label']})
font=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',16)
for start in range(0,len(novel),30):
 sheet=Image.new('RGB',(1250,1260),'white');draw=ImageDraw.Draw(sheet)
 for i,r in enumerate(novel[start:start+30]):
  im=ImageOps.exif_transpose(Image.open(r['path'])).convert('RGB');im.thumbnail((240,173));xx=i%5*250;yy=i//5*210;sheet.paste(im,(xx+(250-im.width)//2,yy));draw.text((xx+4,yy+176),f'#{r["index"]} {r["folder"]}',font=font,fill='black');draw.text((xx+4,yy+195),r['name'][-23:],font=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',11),fill='#555555')
 sheet.save(out/f'sheet-{start//30+1}.jpg')
summary={'filesScanned':len(rows),'folderCounts':dict(Counter(r['folder'] for r in rows)),'statusCounts':dict(Counter(r['status'] for r in rows)),'novelUniqueCount':len(novel),'novelByFolder':dict(Counter(r['folder'] for r in novel)),'nearPairs':len(nearPairs),'externalCopiesFound':sum(r['status'].startswith('external-test') for r in rows),'originalFilesModified':False,'sourceAndProductGroupsConfirmed':False}
(out/'inventory.json').write_text(json.dumps({'summary':summary,'records':rows,'novel':novel,'nearPairs':nearPairs},ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
