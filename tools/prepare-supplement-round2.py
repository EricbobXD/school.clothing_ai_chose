"""Freeze reviewed round-two selections without overwriting round one."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'training/single-product-supplement-20261207'
groups={('Top','pullover-knit'):[442,453,457,460,461,466,467,468,474,478,482,483,492,495,506],
 ('Outer','full-opening-knit'):[458,459,473,484,486,493,502,512,513],
 ('Top','T-shirt'):[585,587,592,606,607,612,623],
 ('Accessory','hat'):[556,557,558,559,561,563,566,569,575,579],
 ('Top','pullover-hoodie'):[627,629,630,634,635,636,638,640,643,644,645,654,658,661,664,666,667]}
rows=json.loads((out/'candidates.json').read_text(encoding='utf-8'))['items']
selected={i:label for label,indices in groups.items() for i in indices}
assert len(selected)==58
selection=[{'index':i,'id':rows[i-1]['id'],'sha256':rows[i-1]['sha256'],'label':v[0],'subtype':v[1]} for i,v in selected.items()]
(out/'round2-selection.json').write_text(json.dumps(selection,indent=2),encoding='utf-8')
script=(ROOT/'tools/admit-single-product-supplement.py').read_text(encoding='utf-8')
old={11:('Top','sweatshirt'),18:('Top','sweatshirt'),23:('Top','pullover-knit'),24:('Top','pullover-knit'),53:('Outer','full-opening-knit'),76:('Top','T-shirt'),82:('Top','T-shirt'),85:('Top','sports-jersey'),92:('Top','sweatshirt'),112:('Top','pullover-knit'),115:('Top','pullover-knit'),142:('Top','pullover-knit')}
old.update(selected)
script=re.sub(r'selected=\{.*?\}\n+def normalized', 'selected='+repr(old)+'\n\ndef normalized',script,flags=re.S)
script=script.replace("if row['provider']=='openverse':", "if row['provider']=='clothing-community':\n  assert row['license'].lower().startswith('cc0')\n if row['provider']=='openverse':")
script=script.replace("'method':'Current first-party Commons file metadata'", "'method':('Pinned clothing-dataset CC0 LICENSE and contributor CSV' if row['provider']=='clothing-community' else 'Current first-party Commons file metadata')")
script=script.replace('==12','==70').replace('admitted-manifest.json','admitted-70-manifest.json').replace('ATTRIBUTION.csv','ATTRIBUTION-70.csv').replace('admitted.html','admitted-70.html').replace('manifest-with-supplement.json','manifest-supplement-70.json')
script=script.replace('Small first batch; not 70 new independent products','70 photos; author groups are conservative, not verified independent products').replace('Several photos are historic, military or strongly printed merchandise; insufficient ordinary plain-knit and hoodie coverage','Accessory additions are hats only; bags and scarves remain underrepresented').replace('12 separately sourced','70 separately sourced').replace('第一批：12 張','兩批合計：70 張')
(ROOT/'tools/admit-supplement-70.py').write_text(script,encoding='utf-8')
