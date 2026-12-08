"""Separate public training intake; deny all reserved blind photos/authors."""
import re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
script=(ROOT/'tools/collect-public-blindset.py').read_text(encoding='utf-8')
script=script.replace('training/public-blindset-candidates-20261207','training/input-suitability-candidates-v1')
queries={
 'SingleGarment':(40,['incategory:"T-shirts"','incategory:"Tank tops"','incategory:"Sports jerseys"','incategory:"Sneakers"','incategory:"Skirts"','incategory:"Leather jackets"']),
 'MultiGarment':(40,['incategory:"Clothes lines"','incategory:"Clothing racks"','incategory:"Clothes shops"','intitle:"clothes market"','intitle:"laundry hanging"','intitle:"wardrobe"']),
 'NonGarment':(30,['incategory:"Desk lamps"','incategory:"Electric kettles"','incategory:"Houseplants"','incategory:"Ceramic bowls"','intitle:"computer keyboard"'])}
if '--multi-gap' in sys.argv:
 queries={'MultiGarment':(60,['intitle:"two shirts"','intitle:"shirts" "hanging"','intitle:"clothes" "display"','incategory:"Clothing displays"','intitle:"T-shirts" "shop"','intitle:"laundry" "shirts"'])}
script=re.sub(r'QUERIES = \{.*?\n\}\nif ', 'QUERIES = '+repr(queries)+'\nif ',script,count=1,flags=re.S)
script=script.replace('range(3)','range(2)').replace('attempt == 2','attempt == 1').replace('timeout=35','timeout=18').replace("'gsrlimit': 20","'gsrlimit': 50")
injection="""
import io,math,unicodedata
import numpy as np
from PIL import Image,ImageOps
reserve=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items']
admitted=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
known.update(r['sha256'] for r in reserve+admitted)
seen_pages.update(int(r['id'].split('-')[1]) for r in reserve if r['id'].startswith('commons-'))
def normalized(v):return re.sub(r'\\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(v)))).strip().casefold()
blocked_authors={normalized(r['artist']) for r in reserve+admitted}
blocked_urls={r[k].split('?')[0] for r in reserve for k in ['source','originalUrl','downloadUrl'] if r.get(k)}
protected_phashes=[int(r['phash']) for r in reserve if r.get('phash')]
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def fingerprint(data):
 with Image.open(io.BytesIO(data)) as im:v=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
 return int(''.join('1' if b else '0' for b in (v>np.median(v.ravel()[1:])).ravel()),2)
"""
script=script.replace('failures = []','failures = []\n'+injection)
script=script.replace("license_name = meta.get('LicenseShortName', '')", "license_name = meta.get('LicenseShortName', '')\n            author=normalized(meta.get('Artist',''))\n            if not author or author in blocked_authors:continue\n            if sum(normalized(r['artist'])==author for r in items+batch)>=2:continue\n            if info.get('url','').split('?')[0] in blocked_urls:continue")
script=script.replace("candidate['sha256'] = digest", "p=fingerprint(data)\n    if any((p^v).bit_count()<=8 for v in protected_phashes):raise ValueError('Reserved near image')\n    candidate['phash']=str(p)\n    candidate['sha256'] = digest")
script=script.replace("'purpose': 'unreviewed-public-candidates'", "'purpose': 'unreviewed-suitability-development-candidates'")
script=script.replace("'eligibleForBlindComparison': False, 'groupReviewComplete': False", "'eligibleForBlindComparison': False, 'approvedForTraining': False, 'groupReviewComplete': False")
exec(compile(script,__file__,'exec'),{'__file__':__file__,'__name__':'__main__'})
