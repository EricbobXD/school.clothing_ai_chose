"""Separate training intake. Deny blind candidate authors/URLs/hashes/near images."""
import hashlib,html,io,json,math,re,time,urllib.parse,urllib.request,sys,csv,random
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image,ImageOps,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/single-product-supplement-20261207'
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
if '--catalog-metadata' in sys.argv:
    catalog_base='https://raw.githubusercontent.com/arturayupov/womens-fashion-catalog-open-data/main/'
    for remote,local in [('LICENSE','livostyle-LICENSE.txt'),('README.md','livostyle-README.md'),('data/products.json','livostyle-products.json')]:
        with urllib.request.urlopen(urllib.request.Request(catalog_base+remote,headers={'User-Agent':'YixuDatasetCuration/1.0'}),timeout=45) as response:
            raw=response.read(40000001)
            if len(raw)>40000000:raise ValueError('Catalog metadata size limit')
        (OUT/local).write_bytes(raw)
    print(json.dumps({'catalogMetadataSaved':True,'source':catalog_base,'photosAdmitted':False}),flush=True)
    raise SystemExit(0)
blind_path=ROOT/'training/public-blindset-candidates-20261207/candidates.json'
blind_bytes=blind_path.read_bytes();blind=json.loads(blind_bytes)['items']
old=json.loads((ROOT/'training/review-20261205/audit.json').read_text(encoding='utf-8'))['records']
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def phash(raw):
    with Image.open(io.BytesIO(raw)) as image:
        image=ImageOps.exif_transpose(image).convert('L').resize((32,32));values=dct@np.asarray(image)@dct.T
        return int(''.join('1' if bit else '0' for bit in (values>np.median(values.ravel()[1:])).ravel()),2)
def clean(s):return html.unescape(re.sub('<[^>]+>','',str(s or ''))).strip()
def norm(s):return re.sub(r'\s+',' ',clean(s)).casefold().strip()
def canonical(url):
    parts=urllib.parse.urlsplit(url or '');return urllib.parse.urlunsplit((parts.scheme.casefold(),parts.netloc.casefold(),parts.path.rstrip('/'),'',''))
blocked_authors={norm(r.get('artist')) for r in blind if norm(r.get('artist'))}
blocked_creators={canonical(r.get('creatorUrl')) for r in blind if r.get('creatorUrl')}
blocked_urls={canonical(r.get(k)) for r in blind for k in ['source','originalUrl','downloadUrl'] if r.get(k)}
blocked_hashes=set(json.loads((ROOT/'docs/verification/known-exposure-hashes.json').read_text())['sha256'])|{r['sha256'] for r in blind}
protected_phashes=[int(r['phash']) for r in old if 'phash' in r]
protected_phashes += [phash((blind_path.parent/r['relativePath']).read_bytes()) for r in blind]
reserve_registry=ROOT/'docs/verification/blind-reserve-registry.json'
if reserve_registry.exists():
    reserved=json.loads(reserve_registry.read_text(encoding='utf-8'))['items']
    blocked_authors.update(norm(r['artist']) for r in reserved if r.get('artist'))
    blocked_hashes.update(r['sha256'] for r in reserved)
    blocked_urls.update(canonical(r.get(k)) for r in reserved for k in ['source','originalUrl','downloadUrl'] if r.get(k))
    protected_phashes.extend(int(r['phash']) for r in reserved if r.get('phash'))
manifest_path=OUT/'candidates.json'
state=json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {
 'purpose':'training-supplement-candidates','schemaVersion':1,'approvedForTraining':False,
 'protectedBlindManifestSha256':hashlib.sha256(blind_bytes).hexdigest(),'items':[],'excluded':[],'failures':[]}
assert state['protectedBlindManifestSha256']==hashlib.sha256(blind_bytes).hexdigest()
seen_ids={r['id'] for r in state['items']}|{r['id'] for r in state['excluded']}
seen_hashes={r['sha256'] for r in state['items']}
UA='YixuDatasetCuration/1.0 (educational research; local-only training intake)'
def request(url,limit=12000000):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=25) as response:
        data=response.read(limit+1)
        if len(data)>limit:raise ValueError('Download size limit')
        return data
def save():
    temp=manifest_path.with_suffix('.json.tmp');temp.write_text(json.dumps(state,ensure_ascii=False,indent=2),encoding='utf-8');temp.replace(manifest_path)
def intake(row):
    if row['id'] in seen_ids:return
    seen_ids.add(row['id'])
    reason=None
    if not norm(row['artist']):reason='unknown-author'
    elif norm(row['artist']) in blocked_authors or canonical(row.get('creatorUrl')) in blocked_creators:reason='protected-blind-author'
    elif any(canonical(row.get(k)) in blocked_urls for k in ['source','originalUrl','downloadUrl']):reason='protected-blind-url'
    if reason:state['excluded'].append({'id':row['id'],'reason':reason,'source':row['source']});return
    try:
        raw=request(row['downloadUrl']);digest=hashlib.sha256(raw).hexdigest()
        if digest in blocked_hashes or digest in seen_hashes:raise ValueError('protected-or-repeated-exact-image')
        with Image.open(io.BytesIO(raw)) as im:
            if min(im.size)<250:raise ValueError('image-too-small')
            im.verify()
        fingerprint=phash(raw)
        if any((fingerprint ^ other).bit_count()<=8 for other in protected_phashes):
            state['excluded'].append({'id':row['id'],'reason':'near-existing-or-blind-image','source':row['source']});return
        row.update(sha256=digest,phash=str(fingerprint),relativePath='photos/'+row['id']+'.jpg',
                   reviewed=False,expected=None,bytes=len(raw),eligibleForTraining=False,
                   sourceGroup='creator-'+hashlib.sha256(norm(row['artist']).encode()).hexdigest()[:16],
                   sourceGroupingMeaning='Conservative whole-author block; product identity still requires visual review')
        (OUT/row['relativePath']).write_bytes(raw);state['items'].append(row);seen_hashes.add(digest)
    except Exception as error:state['failures'].append({'id':row['id'],'source':row['source'],'error':str(error)})
    finally:save();time.sleep(0.7)

curated='--curated-files' in sys.argv
expansion='--expansion' in sys.argv
catalog='--catalog-images' in sys.argv
community_hoodies='--community-hoodies' in sys.argv
community='--community-images' in sys.argv or community_hoodies
queries=[] if curated else ['intitle:"sweatshirt"','intitle:"pullover"','intitle:"hoodie"','intitle:"cardigan" knit','intitle:"Tshirt" -intitle:design']
if catalog:queries=[]
if community:queries=[]
if expansion:
    queries=['incategory:"Sweaters"','incategory:"Sweatshirts"','incategory:"Hoodies"',
             'intitle:"polo shirt" -intitle:pattern','incategory:"Cardigans"',
             'incategory:"Scarves"','incategory:"Hats"','incategory:"Handbags"']
if curated:
    queries=['curated-known-file-titles']
for query in queries:
    params=urllib.parse.urlencode({'action':'query','format':'json','generator':'search','gsrsearch':query+' filetype:bitmap',
        'gsrnamespace':6,'gsrlimit':20,'prop':'imageinfo','iiprop':'url|extmetadata|size','iiurlwidth':960})
    if curated:
        params=urllib.parse.urlencode({'action':'query','format':'json','titles':'|'.join([
            'File:Sweatshirt.jpg','File:THW Pullover.JPG','File:Knit gathers pullover.jpg',
            'File:Highgate Cricket Club cricket pullover on the ground.jpg','File:Cricket pullover 01.jpg',
            'File:Main lnd SweatShirt.jpg','File:Kapuzenpullover.jpg']),
            'prop':'imageinfo','iiprop':'url|extmetadata|size','iiurlwidth':960})
    try:
        result=json.loads(request('https://commons.wikimedia.org/w/api.php?'+params))
        for page in sorted(result.get('query',{}).get('pages',{}).values(),key=lambda p:p.get('index',0)):
            info=page.get('imageinfo',[{}])[0];meta={k:clean(v.get('value')) for k,v in info.get('extmetadata',{}).items()}
            if not re.search(r'CC BY|CC0|Public domain',meta.get('LicenseShortName',''),re.I):continue
            intake({'id':'commons-'+str(page['pageid']),'searchQuery':query,'title':page['title'],
                'source':info['descriptionurl'],'originalUrl':info['url'],'downloadUrl':info.get('thumburl',info['url']),
                'artist':meta.get('Artist',''),'license':meta.get('LicenseShortName',''),'licenseUrl':meta.get('LicenseUrl',''),
                'description':meta.get('ImageDescription',''),'credit':meta.get('Credit',''),
                'licenseEvidence':'current first-party Commons file metadata','provider':'commons'})
    except Exception as error:state['failures'].append({'query':query,'error':str(error)})
    save();print(query,'retained candidates',len(state['items']),'excluded',len(state['excluded']),flush=True)
openverse_queries=[] if curated or catalog or community else ['sweatshirt','sweater','hoodie']
if expansion:
    openverse_queries=['sweater hanging','sweater flat','sweatshirt hanging','hoodie flat',
                       'cardigan hanging','polo shirt flat','scarf flat','handbag isolated','hat isolated']
for query in openverse_queries:
    params=urllib.parse.urlencode({'q':query,'page_size':20,'source':'flickr','license':'by,by-sa,cc0,pdm','mature':'false'})
    try:
        result=json.loads(request('https://api.openverse.org/v1/images/?'+params))
        for r in result.get('results',[]):
            if r.get('mature') or r.get('license') not in ['by','by-sa','cc0','pdm']:continue
            intake({'id':'ov-'+r['id'],'searchQuery':query,'title':r.get('title',''),'source':r['foreign_landing_url'],
                'originalUrl':r['url'],'downloadUrl':r['url'],'artist':r.get('creator',''),'creatorUrl':r.get('creator_url',''),
                'license':r['license']+' '+r.get('license_version',''),'licenseUrl':r['license_url'],
                'description':'','credit':r.get('attribution',''),'providerRecord':r['detail_url'],
                'licenseEvidence':'Openverse index; source-page license review pending','provider':'openverse'})
    except Exception as error:state['failures'].append({'query':query,'error':str(error)})
    save();print('openverse',query,'retained candidates',len(state['items']),flush=True)
if community:
    frozen_source=OUT/'community-source.json'
    if frozen_source.exists():commit=json.loads(frozen_source.read_text(encoding='utf-8'))['commit']
    else:
        api=json.loads(request('https://api.github.com/repos/alexeygrigorev/clothing-dataset/git/ref/heads/master'));commit=api['object']['sha']
    base='https://raw.githubusercontent.com/alexeygrigorev/clothing-dataset/'+commit+'/'
    for remote,local in [('LICENSE','community-LICENSE.txt'),('README.md','community-README.md'),('images.csv','community-images.csv')]:
        (OUT/local).write_bytes(request(base+remote))
    records=list(csv.DictReader((OUT/'community-images.csv').read_text(encoding='utf-8').splitlines()))
    print('community labels',json.dumps(dict(Counter(r['label'] for r in records))),flush=True)
    (OUT/'community-source.json').write_text(json.dumps({'repository':'https://github.com/alexeygrigorev/clothing-dataset','commit':commit,'license':'CC0-1.0'}),encoding='utf-8')
    collection_buckets=[('Hoodie',50)] if community_hoodies else [('Longsleeve',80),('Outwear',40),('Hat',30),('Polo',20),('T-Shirt',20)]
    for label,limit in collection_buckets:
        pool=[r for r in records if r['label']==label and r['kids'].casefold()=='false']
        random.Random(20261207).shuffle(pool);senders=Counter();chosen=[]
        for r in pool:
            if senders[r['sender_id']]>=3:continue
            senders[r['sender_id']]+=1;chosen.append(r)
            if len(chosen)>=limit:break
        for r in chosen:
            url=base+'images/'+r['image']+'.jpg'
            intake({'id':'community-'+r['image'],'searchQuery':'community:'+label,'title':label+' / '+r['image'],
                'source':'https://github.com/alexeygrigorev/clothing-dataset/blob/'+commit+'/images/'+r['image']+'.jpg',
                'originalUrl':url,'downloadUrl':url,'artist':'Clothing dataset contributor '+r['sender_id'],
                'license':'CC0-1.0','licenseUrl':base+'LICENSE','credit':'Clothing dataset / Alexey Grigorev and contributors; contributor ID '+r['sender_id'],
                'description':'Community image; original dataset label is a collection hint, not an approved local label.',
                'provider':'clothing-community','senderId':r['sender_id'],'datasetLabel':label,
                'datasetCommit':commit,'licenseEvidence':'Publisher CC0 release pinned to repository commit; local license and README retained.'})
        print('community',label,'retained',len(state['items']),flush=True);save()
if catalog:
    products=json.loads((OUT/'livostyle-products.json').read_text(encoding='utf-8'))
    buckets={'Sweater':8,'Sweatshirt':8,'Hoodie':8,'Cardigan':8,'T-Shirt':8,'Handbag':6,'Scarf':4,'Hat':4}
    for product_type,limit in buckets.items():
        chosen=[p for p in products if p.get('product_type')==product_type]
        for p in chosen[:limit]:
            images=[im for im in p.get('images',[]) if im.get('url') and not re.search(r'v2.square|lookbook|ai.generated',im['url'],re.I)]
            if not images:continue
            selected=[(0,images[0])]+([(len(images)-1,images[-1])] if len(images)>1 else [])
            for image_index,im in selected:
                intake({'id':f'livo-{p["id"]}-{image_index}','searchQuery':'catalog:'+product_type,
                    'title':p['title'],'source':p['url'],'originalUrl':im['url'],'downloadUrl':im['url'],
                    'artist':'Arcada LLC (Livostyle dataset)','license':'MIT (dataset)',
                    'licenseUrl':'https://raw.githubusercontent.com/arturayupov/womens-fashion-catalog-open-data/main/LICENSE',
                    'description':p.get('description','')[:2000],'credit':'Copyright (c) 2026 Arcada LLC (d/b/a Livostyle). Dataset license notice retained locally.',
                    'productId':p['id'],'vendor':p.get('vendor'),'provider':'livostyle',
                    'licenseEvidence':'First-party catalog explicitly offered for AI and multimodal research under MIT; local LICENSE and README snapshot retained.'})
        print('catalog',product_type,'retained candidates',len(state['items']),flush=True)
assert hashlib.sha256(blind_path.read_bytes()).hexdigest()==state['protectedBlindManifestSha256']
for start in range(0,len(state['items']),24):
    rows=state['items'][start:start+24];canvas=Image.new('RGB',(1200,((len(rows)+3)//4)*225),'white');draw=ImageDraw.Draw(canvas)
    for j,row in enumerate(rows):
        with Image.open(OUT/row['relativePath']) as im:tile=ImageOps.contain(ImageOps.exif_transpose(im).convert('RGB'),(290,190))
        x=j%4*300;y=j//4*225;canvas.paste(tile,(x+(290-tile.width)//2,y));draw.text((x+3,y+192),str(start+j+1)+' '+row['id'][:24],fill='black')
    canvas.save(OUT/f'contact-{start//24+1}.jpg')
save();print(json.dumps({'candidates':len(state['items']),'excluded':len(state['excluded']),'failures':len(state['failures']),
    'protectedBlindPoolUnchanged':True,'eligibleForTraining':False}),flush=True)
