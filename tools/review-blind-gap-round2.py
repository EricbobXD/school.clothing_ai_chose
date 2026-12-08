"""Preview reserved gap candidates with stable IDs for visual labelling."""
import json,sys
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training'/('blind-author-candidates-20261207' if '--authors' in sys.argv else 'blind-gap-candidates-20261207')
items=json.loads((BASE/'candidates.json').read_text(encoding='utf-8'))['items']
key='datasetLabel' if '--authors' in sys.argv else 'collectionBucket'
for label in sorted({r[key] for r in items}):
 rows=[r for r in items if r[key]==label]
 for start in range(0,len(rows),16):
  selected=rows[start:start+16];sheet=Image.new('RGB',(1200,((len(selected)+3)//4)*280),'white');draw=ImageDraw.Draw(sheet)
  for i,r in enumerate(selected):
   with Image.open(BASE/r['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(290,238))
   x=i%4*300;y=i//4*280;sheet.paste(tile,(x,y));draw.text((x,y+240),r['id'],fill='black')
  sheet.save(BASE/f'review-{label}-{start//16+1}.jpg')
print(len(items))
