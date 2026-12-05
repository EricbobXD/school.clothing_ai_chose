"""Read-only audit of user-designated train/test; no model fitting or test predictions."""
import hashlib,json,math
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
from PIL import Image,ImageOps,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/review-20261205';OUT.mkdir(parents=True,exist_ok=True)
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
records=[]
for split in ['train','test']:
 base=Path('C:/Users/eric1/Downloads')/split
 for p in sorted(base.rglob('*')):
  if not p.is_file():continue
  raw=p.read_bytes();r={'split':split,'folder':p.relative_to(base).parts[0],'name':p.name,'path':str(p),'sha256':hashlib.sha256(raw).hexdigest()}
  try:
   im=ImageOps.exif_transpose(Image.open(p)).convert('RGB');im.load();r['size']=list(im.size)
   r['pixelHash']=hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
   c=dct@np.asarray(im.convert('L').resize((32,32)))@dct.T;r['phash']=str(int(''.join('1' if b else '0' for b in (c>np.median(c.ravel()[1:])).ravel()),2))
  except Exception as e:r['error']=str(e)
  records.append(r)
groups=defaultdict(list)
for i,r in enumerate(records):groups[r['sha256']].append(i)
cross=[v for v in groups.values() if len({records[i]['split'] for i in v})>1]
train=[r for r in records if r['split']=='train' and 'phash' in r];test=[r for r in records if r['split']=='test' and 'phash' in r]
near=[]
for t in test:
 matches=[{'sha256':r['sha256'],'path':r['path'],'distance':(int(t['phash'])^int(r['phash'])).bit_count()} for r in train if t['sha256']!=r['sha256'] and (int(t['phash'])^int(r['phash'])).bit_count()<=6]
 if matches:near.append({'test':t,'matches':matches})
old=[]
for name in ['garment-v3-20261201','garment-v6-20261202']:
 m=json.loads((ROOT/'training'/name/'manifest.json').read_text(encoding='utf8'));seen={r['sha256'] for r in m['records']}
 old.append({'run':name,'testExactHistoricalExposure':sum(r['sha256'] in seen for r in test)})
summary={'counts':{s:dict(Counter(r['folder'] for r in records if r['split']==s)) for s in ['train','test']},'files':len(records),'invalid':sum('error' in r for r in records),'uniqueHashes':{s:len({r['sha256'] for r in records if r['split']==s}) for s in ['train','test']},'crossSplitExactGroups':len(cross),'testImagesWithNearTrainCandidate':len(near),'historicalExposure':old,'testPredictionsRun':False,'originalsModified':False}
(OUT/'audit.json').write_text(json.dumps({'summary':summary,'records':records,'crossExact':[[records[i] for i in g] for g in cross],'crossNear':near},ensure_ascii=False,indent=2),encoding='utf8')
font=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',15)
# Representative evidence for mapping issues; not a random sample for accuracy estimation.
sample=[]
for split in ['train','test']:
 for folder in sorted({r['folder'] for r in records if r['split']==split}):
  subset=[r for r in records if r['split']==split and r['folder']==folder and 'phash' in r]
  sample.extend(subset[::max(1,len(subset)//4)][:4])
for start in range(0,len(sample),24):
 sheet=Image.new('RGB',(1200,1120),'white');draw=ImageDraw.Draw(sheet)
 for j,r in enumerate(sample[start:start+24]):
  im=ImageOps.exif_transpose(Image.open(r['path'])).convert('RGB');im.thumbnail((190,235));xx=(j%6)*200;yy=(j//6)*280;sheet.paste(im,(xx+(200-im.width)//2,yy));draw.text((xx,yy+238),r['split']+' '+r['folder'],font=font,fill='black');draw.text((xx,yy+258),r['name'][-20:],font=font,fill='black')
 sheet.save(OUT/f'sample-{start//24+1}.jpg')
print(json.dumps(summary,ensure_ascii=True,indent=2))
