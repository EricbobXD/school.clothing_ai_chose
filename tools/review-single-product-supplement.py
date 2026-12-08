"""Build contact sheets and an attributed local review page for training intake."""
import html,json
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/single-product-supplement-20261207'
data=json.loads((OUT/'candidates.json').read_text(encoding='utf-8'))
for start in range(0,len(data['items']),24):
 rows=data['items'][start:start+24];canvas=Image.new('RGB',(1200,((len(rows)+3)//4)*240),'white');draw=ImageDraw.Draw(canvas)
 for j,row in enumerate(rows):
  with Image.open(OUT/row['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(290,195))
  x=j%4*300;y=j//4*240;canvas.paste(tile,(x+(290-tile.width)//2,y));draw.text((x+3,y+197),str(start+j+1)+' '+row['id'][:25],fill='black');draw.text((x+3,y+215),row['searchQuery'][:35],fill='black')
 canvas.save(OUT/f'contact-{start//24+1}.jpg')
cards=[]
for i,row in enumerate(data['items'],1):
 esc=lambda v:html.escape(str(v))
 cards.append(f'<article><a href="{esc(row["relativePath"])}"><img loading="lazy" src="{esc(row["relativePath"])}" alt=""></a>'
  f'<h2>{i}: {esc(row["id"])}</h2><p>{esc(row["title"])}</p><p>{esc(row["artist"])}</p>'
  f'<a href="{esc(row["source"])}">來源</a> · <a href="{esc(row["licenseUrl"] or row["source"])}">{esc(row["license"])}</a>'
  f'<p>{esc(row.get("description",""))}</p></article>')
(OUT/'review.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
 '<title>訓練補圖候選</title><style>body{font:16px system-ui;margin:24px;background:#f5f2ec}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}article{background:white;padding:16px;overflow-wrap:anywhere}img{width:100%;height:260px;object-fit:contain}h2{font-size:16px}</style>'
 '<h1>另行收集的訓練補圖候選</h1><p>與盲測候選分開管理。候選不是已核准訓練圖片；逐張接納結果另見 admitted-manifest.json。</p><main>'+''.join(cards)+'</main></html>',encoding='utf-8')
print(json.dumps({'candidates':len(data['items']),'excluded':len(data['excluded']),'failures':len(data['failures'])}))
