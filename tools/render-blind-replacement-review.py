"""Render review page with local related-photo references and hashed inputs."""
import hashlib,json,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/blind-replacements-20261207'
human=ROOT/'training/blind-review-round2-20261207/human-review-c0ce17c46aac'
raw=(OUT/'replacement-manifest.json').read_bytes();manifest=json.loads(raw)
existing=json.loads((human/'proposed-split.json').read_text(encoding='utf-8'))['items']
report=json.loads((OUT/'group-review.json').read_text(encoding='utf-8'));related={}
pair_links=[set([p['left'],p['right']]) for p in report['nearPairs']]
for row in manifest['items']:
 links=[]
 for other in existing+manifest['items']:
  if row['id']==other['id']:continue
  overlap=row['sourceGroup']==other['sourceGroup'] or bool(set(row['productGroups'])&set(other['productGroups'])) or any(row['id'] in p and other['id'] in p for p in pair_links)
  if not overlap:continue
  if other['id'] in {r['id'] for r in existing}:
   dst=OUT/'reference-photos'/Path(other['relativePath']).name;dst.parent.mkdir(exist_ok=True)
   if not dst.exists():shutil.copy2(human/other['relativePath'],dst)
   path='reference-photos/'+dst.name
  else:path=other['relativePath']
  links.append({'id':other['id'],'relativePath':path})
 related[row['id']]=links
payload={'items':manifest['items'],'related':related,'manifestSha256':hashlib.sha256(raw).hexdigest(),'baseReviewedManifestSha256':manifest['baseReviewedManifestSha256']}
encoded=json.dumps(payload,ensure_ascii=False).replace('<','\\u003c')
template=(ROOT/'tools/blind-replacement-review.template.html').read_text(encoding='utf-8')
(OUT/'review-37.html').write_text(template.replace('__REVIEW_PAYLOAD__',encoded),encoding='utf-8')
print(json.dumps({'reviewImages':len(manifest['items']),'relatedReferences':sum(map(len,related.values())),'manifestSha256':payload['manifestSha256']}))
