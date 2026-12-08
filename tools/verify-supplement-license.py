"""Capture declared-license matches from selected original public source pages."""
import hashlib,html,json,re,time,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/single-product-supplement-20261207'
rows=json.loads((OUT/'candidates.json').read_text(encoding='utf-8'))['items']
chosen={rows[i-1]['id'] for i in [92,112,115]}
results=[]
for row in rows:
 if row['id'] not in chosen:continue
 evidence={'id':row['id'],'source':row['source'],'declaredLicense':row['licenseUrl'],'verifiedAtSource':False}
 try:
  req=urllib.request.Request(row['source'],headers={'User-Agent':'YixuDatasetCuration/1.0 (local educational image-license verification)'})
  with urllib.request.urlopen(req,timeout=25) as response:raw=response.read(8000000)
  text=html.unescape(raw.decode('utf-8',errors='replace')).replace('\\/','/')
  evidence['pageSha256']=hashlib.sha256(raw).hexdigest()
  evidence['title']=re.search(r'<title>(.*?)</title>',text,re.S).group(1) if re.search(r'<title>(.*?)</title>',text,re.S) else ''
  evidence['verifiedAtSource']=row['licenseUrl'].rstrip('/').replace('https:','') in text.replace('https:','').replace('http:','')
  evidence['method']='Original photo page contains the declared license URL; source attribution retained in candidate metadata.'
 except Exception as error:evidence['error']=str(error)
 results.append(evidence);time.sleep(1)
(OUT/'source-license-review.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(results,ensure_ascii=True))
