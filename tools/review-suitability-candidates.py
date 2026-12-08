"""Create stable-ID contact sheets for independent gate training intake."""
import json,sys
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training'/('input-suitability-clear-multi-v1' if '--clear-multi' in sys.argv else 'input-suitability-candidates-v1')
items=json.loads((BASE/'candidates.json').read_text(encoding='utf-8'))['items']
if '--clear-multi' in sys.argv:
 for r in items:r['collectionBucket']='ClearMulti'
for bucket in (['ClearMulti'] if '--clear-multi' in sys.argv else ['SingleGarment','MultiGarment','NonGarment']):
 rows=[r for r in items if r['collectionBucket']==bucket]
 for start in range(0,len(rows),16):
  chunk=rows[start:start+16];sheet=Image.new('RGB',(1200,((len(chunk)+3)//4)*280),'white');draw=ImageDraw.Draw(sheet)
  for i,r in enumerate(chunk):
   with Image.open(BASE/r['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(292,235))
   x=i%4*300;y=i//4*280;sheet.paste(tile,(x,y));draw.text((x,y+238),str(start+i)+' '+r['id'],fill='black')
  sheet.save(BASE/f'review-{bucket}-{start//16+1}.jpg')
print({b:sum(r['collectionBucket']==b for r in items) for b in ['SingleGarment','MultiGarment','NonGarment']})
