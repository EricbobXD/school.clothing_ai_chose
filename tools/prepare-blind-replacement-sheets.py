"""Preview unused candidates; excluded originals and product siblings stay out."""
import json
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1];OLD=ROOT/'training/blind-review-round2-20261207';OUT=ROOT/'training/blind-replacements-20261207'
OUT.mkdir(exist_ok=True)
res=json.loads((OLD/'reserves.json').read_text(encoding='utf-8'))
sets={'garments':[(r,OLD) for i,r in enumerate(res) if i in [24,25,26,28,29,37,39,15,18,20]],
 'multi':[(r,OLD) for i,r in enumerate(res) if i in [1,2,3,4,5]]}
non=[17665271,63014698,144025039,50742891,70751657,147639587,151472903,67420054,31281241,141240214,86021379,84832953,23128708,149529218,149412466,149700647,86010253,31128724,148028910]
extra_multi={61001660,70476595,136189184,108126041,149685642}
for folder in ['public-blindset-candidates-20261207','blind-gap-candidates-20261207']:
 base=ROOT/'training'/folder
 for r in json.loads((base/'candidates.json').read_text(encoding='utf-8'))['items']:
  if r['pageId'] in non or r['pageId']==198017345:sets.setdefault('non',[]).append((r,base))
  if r['pageId'] in extra_multi:sets['multi'].append((r,base))
for name,rows in sets.items():
 for start in range(0,len(rows),12):
  chunk=rows[start:start+12];sheet=Image.new('RGB',(1200,((len(chunk)+3)//4)*280),'white');draw=ImageDraw.Draw(sheet)
  for i,(r,base) in enumerate(chunk):
   with Image.open(base/r['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(292,238))
   x=i%4*300;y=i//4*280;sheet.paste(tile,(x,y));draw.text((x,y+240),r['id'][:42],fill='black')
  sheet.save(OUT/f'{name}-{start//12+1}.jpg')
print({name:len(rows) for name,rows in sets.items()})
