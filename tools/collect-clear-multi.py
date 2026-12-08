"""Target clear close-up multi-item photos; independent unapproved intake."""
import hashlib,html,io,json,math,re,time,urllib.parse,urllib.request,unicodedata,sys
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/input-suitability-clear-multi-v1'
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
registry=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items']
prior=json.loads((ROOT/'training/input-suitability-candidates-v1/candidates.json').read_text(encoding='utf-8'))['items']
supp=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
norm=lambda v:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(re.sub('<[^>]+>','',str(v or ''))))).strip().casefold()
authors={norm(r['artist']) for r in registry+prior+supp}
urls={r[k].split('?')[0] for r in registry+prior+supp for k in ['source','originalUrl','downloadUrl'] if r.get(k)}
hashes={r['sha256'] for r in registry+prior+supp}|set(json.loads((ROOT/'docs/verification/known-exposure-hashes.json').read_text())['sha256'])
fingerprints=[int(r['phash']) for r in registry+prior+supp if r.get('phash')]
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def phash(raw):
 with Image.open(io.BytesIO(raw)) as im:v=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
 return int(''.join('1' if b else '0' for b in (v>np.median(v.ravel()[1:])).ravel()),2)
def request(url,limit=12000000):
 with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'YixuInputCuration/1.0 (educational photo annotation)'}),timeout=18) as response:
  raw=response.read(limit+1)
  if len(raw)>limit:raise ValueError('Size limit')
  return raw
file=OUT/'candidates.json';state=json.loads(file.read_text(encoding='utf-8')) if file.exists() else {'purpose':'unreviewed-input-suitability-training-candidates','approvedForTraining':False,'items':[],'failures':[],'excluded':[]}
seen={r['id'] for r in state['items']+state['excluded']}
def save():
 temp=file.with_suffix('.json.tmp');temp.write_text(json.dumps(state,ensure_ascii=False,indent=2),encoding='utf-8');temp.replace(file)
queries=['two t shirts','outfit flat lay','shirt and trousers','shirt and jacket','matching clothes','two dresses']
if '--verify-picked' in sys.argv:queries=[]
for query in queries:
 try:result=json.loads(request('https://api.openverse.org/v1/images/?'+urllib.parse.urlencode({'q':query,'page_size':20,'source':'flickr','license':'by,by-sa,cc0,pdm','mature':'false'})))
 except Exception as error:state['failures'].append({'query':query,'error':str(error)});save();continue
 for r in result.get('results',[]):
  ident='ov-'+r['id'];artist=r.get('creator','')
  if ident in seen:continue
  seen.add(ident)
  reason=None
  if r.get('mature') or r.get('license') not in ['by','by-sa','cc0','pdm']:reason='Unsupported content/license'
  elif not norm(artist) or norm(artist) in authors:reason='Known protected/previous author'
  elif r['url'].split('?')[0] in urls or r['foreign_landing_url'].split('?')[0] in urls:reason='Previously used URL'
  elif sum(norm(x['artist'])==norm(artist) for x in state['items'])>=2:reason='Whole-author sample cap'
  if reason:state['excluded'].append({'id':ident,'reason':reason});continue
  try:
   raw=request(r['url']);digest=hashlib.sha256(raw).hexdigest()
   if digest in hashes or any(x['sha256']==digest for x in state['items']):raise ValueError('Exact prior image')
   with Image.open(io.BytesIO(raw)) as im:
    if min(im.size)<300:raise ValueError('Too small')
    im.verify()
   fingerprint=phash(raw)
   if any((fingerprint^v).bit_count()<=8 for v in fingerprints):raise ValueError('Near protected or previously reviewed image')
   item={'id':ident,'provider':'openverse','providerId':r['id'],'searchQuery':query,'title':r.get('title',''),
    'source':r['foreign_landing_url'],'originalUrl':r['url'],'downloadUrl':r['url'],'artist':artist,'creatorUrl':r.get('creator_url',''),
    'license':r['license']+' '+r.get('license_version',''),'licenseUrl':r['license_url'],'providerRecord':r['detail_url'],
    'relativePath':'photos/'+ident+'.jpg','sha256':digest,'phash':str(fingerprint),'bytes':len(raw),
    'reviewed':False,'expected':None,'licenseVerification':'Original source pending before admission'}
   (OUT/item['relativePath']).write_bytes(raw);state['items'].append(item)
  except Exception as error:state['failures'].append({'id':ident,'query':query,'error':str(error)})
  save();time.sleep(.2)
 save();print(query,'retained',len(state['items']),flush=True)
save();print(json.dumps({'candidates':len(state['items']),'failures':len(state['failures']),'approvedForTraining':False}))
if '--verify-picked' in sys.argv:
 selected=json.loads((OUT/'visual-selection.json').read_text(encoding='utf-8'));byid={r['id']:r for r in state['items']};results=[]
 for choice in selected:
  row=byid[choice['id']];assert row['sha256']==choice['sha256']
  evidence={'id':row['id'],'source':row['source'],'declaredLicense':row['licenseUrl'],'verifiedAtSource':False}
  try:
   with urllib.request.urlopen(urllib.request.Request(row['source'],headers={'User-Agent':'YixuInputCuration/1.0 (source license verification)'}),timeout=18) as response:
    raw=response.read(8000000);final_url=response.geturl()
   text=html.unescape(raw.decode('utf-8',errors='replace')).replace('\\/','/')
   canonical=lambda s:s.replace('https:','').replace('http:','').rstrip('/')
   photo_id=urllib.parse.urlsplit(row['source']).path.rstrip('/').split('/')[-1]
   evidence.update(pageSha256=hashlib.sha256(raw).hexdigest(),retrievedUrl=final_url,
    verifiedAtSource=photo_id in urllib.parse.urlsplit(final_url).path.split('/') and canonical(row['licenseUrl']) in canonical(text),
    method='Original photo URL retained its photo ID and returned HTML containing the declared license URL')
  except Exception as error:evidence['error']=str(error)
  results.append(evidence);print('license',row['id'],evidence['verifiedAtSource'],flush=True);time.sleep(.2)
 (OUT/'selected-source-licenses.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
