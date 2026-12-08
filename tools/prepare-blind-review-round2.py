"""Read-only candidate intake; create small sheets, never infer final labels."""
import json,hashlib
from pathlib import Path
from collections import Counter
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training/public-blindset-candidates-20261207';OUT=ROOT/'training/blind-review-round2-20261207'
OUT.mkdir(exist_ok=True)
source=(BASE/'candidates.json').read_bytes();items=json.loads(source)['items']
screen={r['id']:r for r in json.loads((BASE/'screening.json').read_text(encoding='utf-8'))['decisions']}
for label in ['Top','Bottom','Outer','Shoes','Accessory']:
 rows=[r for r in items if screen[r['id']]['proposedExpected']==label]
 for start in range(0,len(rows),16):
  selected=rows[start:start+16];sheet=Image.new('RGB',(1200,((len(selected)+3)//4)*280),'white');draw=ImageDraw.Draw(sheet)
  for i,r in enumerate(selected):
   with Image.open(BASE/r['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(292,238))
   x=i%4*300;y=i//4*280;sheet.paste(tile,(x,y));draw.text((x,y+240),r['id'],fill='black')
  sheet.save(OUT/f'{label}-{start//16+1}.jpg')
(OUT/'intake.json').write_text(json.dumps({'candidateManifestSha256':hashlib.sha256(source).hexdigest(),'reviewPurpose':'Labels and groups only; no model scores inspected','screeningCounts':dict(Counter(s['proposedExpected'] for s in screen.values() if s['proposedExpected'])),'eligibleForBlindComparison':False},indent=2),encoding='utf-8')
print('Review sheets written; original candidates unchanged')
