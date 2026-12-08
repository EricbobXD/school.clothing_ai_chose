"""Recheck immutable selection identities, grouping and structural review sheet."""
import json,hashlib
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/single-product-supplement-20261207'
items=json.loads((OUT/'admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
raw=json.loads((OUT/'candidates.json').read_text(encoding='utf-8'))['items']
for s in json.loads((OUT/'round2-selection.json').read_text()):
 assert raw[s['index']-1]['id']==s['id'] and raw[s['index']-1]['sha256']==s['sha256']
pairs=[]
for i,a in enumerate(items):
 for b in items[i+1:]:
  distance=(int(a['phash'])^int(b['phash'])).bit_count()
  if distance<=8:pairs.append({'left':a['id'],'right':b['id'],'distance':distance,'sameSourceGroup':a['sourceGroup']==b['sourceGroup']})
sheet=Image.new('RGB',(1200,1200),'white');draw=ImageDraw.Draw(sheet)
review=[r for r in items if r['expected']=='Outer'][1:]+[raw[491]]
for i,r in enumerate(review):
 with Image.open(OUT/r['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(390,325))
 x=i%3*400;y=i//3*300
 sheet.paste(tile,(x,y));draw.text((x,y+270),r['id'][:40],fill='black')
sheet.save(OUT/'round2-structure-check.jpg')
report={'admitted':len(items),'sha256Verified':all(hashlib.sha256((OUT/r['relativePath']).read_bytes()).hexdigest()==r['sha256'] for r in items),'nearPairs':pairs,'accessoryCoverageLimitation':'Ten new accessories are hats; do not claim bag/scarf coverage.'}
(OUT/'round2-integrity.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))
