"""Collect separately reserved candidates; never alter protected first pool."""
import json,re,html,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
script=(ROOT/'tools/collect-public-blindset.py').read_text(encoding='utf-8')
script=script.replace("training/public-blindset-candidates-20261207", "training/blind-gap-candidates-20261207")
queries={
 'Top':(50,['incategory:"Sweatshirts"','incategory:"Polo shirts"','incategory:"Dress shirts"','incategory:"Sleeveless shirts"','incategory:"Pullover sweaters"','intitle:"T-shirt" -intitle:logo -intitle:label']),
 'Bottom':(40,['incategory:"Jeans"','incategory:"Shorts"','incategory:"Skirts"','incategory:"Trousers"']),
 'Outer':(60,['incategory:"Denim jackets"','incategory:"Leather jackets"','incategory:"Cardigans"','incategory:"Trench coats"','incategory:"Windbreakers"','incategory:"Down jackets"','intitle:"jacket" -intitle:detail -intitle:label']),
 'Accessory':(25,['incategory:"Handbags"','incategory:"Scarves"','incategory:"Baseball caps"'])}
script=re.sub(r'QUERIES = \{.*?\n\}\nif ', 'QUERIES = '+repr(queries)+'\nif ',script,count=1,flags=re.S)
injection="""
import unicodedata
protected=json.loads((ROOT/'training/public-blindset-candidates-20261207/candidates.json').read_text(encoding='utf-8'))['items']
admitted=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
known.update(r['sha256'] for r in protected+admitted)
seen_pages.update(r['pageId'] for r in protected if isinstance(r['pageId'],int))
def normalized(value):return re.sub(r'\\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(value)))).strip().casefold()
blocked_authors={normalized(r['artist']) for r in admitted}
"""
script=script.replace('failures = []','failures = []\n'+injection)
script=script.replace("license_name = meta.get('LicenseShortName', '')", "license_name = meta.get('LicenseShortName', '')\n            author=normalized(meta.get('Artist',''))\n            if not author or author in blocked_authors:continue\n            if sum(normalized(r['artist'])==author for r in items+batch)>=3:continue")
exec(compile(script,__file__,'exec'),{'__file__':__file__,'__name__':'__main__'})
