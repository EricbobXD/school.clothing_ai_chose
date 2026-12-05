"""Freeze a conservative augmentation run, preserving all existing holdouts."""
import hashlib,json,shutil
from pathlib import Path
from collections import Counter,defaultdict
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'training/garment-v6-20261202'
if out.exists():raise SystemExit('Frozen run exists')
old=json.loads((ROOT/'training/garment-v5-20261201/manifest.json').read_text(encoding='utf8'))
review=json.loads((ROOT/'training/incoming-20261202/review-manifest.json').read_text(encoding='utf8'))
fps=json.loads((ROOT/'.tmp/test-update/training-fingerprints.json').read_text(encoding='utf8'))
bysha={r['sha256']:r for r in fps}
records=[dict(r) for r in old['records']];quarantine=[];labels=old['labels']
groups=defaultdict(list)
for r in review['records']:groups[r['productGroup']].append(r)
out.mkdir(parents=True)
for group,rows in groups.items():
 reasons=[]
 if any(r['reviewStatus']!='provisional-category-reviewed' for r in rows):reasons.append('Entire conservative group held out of training because at least one view is pending')
 if any(r['index'] in {126,127,128,129,286,287} for r in rows):reasons.append('Possible old-product view or unresolved knee-length counterpart')
 if any((int(r['phash'])^int(bysha[p['sha256']]['phash'])).bit_count()<=10 for r in rows for p in records if p['split']!='train' and p['sha256'] in bysha):reasons.append('Conservative pHash <=10 proximity to frozen holdout')
 if reasons:
  quarantine.extend({'index':r['index'],'sha256':r['sha256'],'reason':reasons} for r in rows);continue
 for r in rows:
  src=ROOT/r['copy'];assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
  dest=out/'train'/r['label']/src.name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dest)
  records.append({**r,'labelIndex':labels.index(r['label']),'group':'incoming-'+group,'split':'train','url':'/'+dest.relative_to(ROOT).as_posix(),'path':str(src),'decision':'keep','historicalExposure':'New augmentation; source/product identity not confirmed, not an independent holdout'})
for key in ['sha256','group']:
 owners=defaultdict(set)
 for r in records:owners[r[key]].add(r['split'])
 assert all(len(x)==1 for x in owners.values())
assert len({r['sha256'] for r in records})==len(records)
assert not {r['sha256'] for r in records}&{r['sha256'] for r in old['external']}
manifest={**old,'name':'garment-v6-20261202','records':records,'counts':{l:dict(Counter(r['split'] for r in records if r['label']==l)) for l in labels},'featureCacheManifestHash':hashlib.sha256((ROOT/'training/garment-v4-20261201/manifest.json').read_bytes()).hexdigest(),'splitMethod':'Frozen v5 partitions retained. Conservative new-product groups are train-only; groups containing pending views or near heldout excluded. No claim of source-independent new test coverage.','augmentationQuarantine':quarantine,'limitations':old['limitations']+['No confirmed new skirt images; existing skirt class retained','Unknown original sources/product identities; conservative groups do not prove independence','New annotations visually reviewed at category level; uncertain lengths excluded'],'annotationStatus':'Existing frozen benchmark retained. New unambiguous images only; uncertainty excludes whole group.'}
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
summary={'added':len(records)-len(old['records']),'excludedNew':len(quarantine),'counts':manifest['counts'],'splitCounts':dict(Counter(r['split'] for r in records)),'sourceFilesModified':False,'externalTestCount':len(old['external']),'activeModelChanged':False}
(out/'dataset-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
