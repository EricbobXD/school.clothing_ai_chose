"""Fetch public RSS headlines only; no articles, images, models, or wardrobe data."""
import argparse,concurrent.futures,datetime,email.utils,hashlib,json,re,urllib.parse,urllib.request,xml.etree.ElementTree as ET
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUTPUT=ROOT/'public/news/data.json'
SOURCES=[
 {'id':'fashionbeans','name':'FashionBeans','category':'穿搭','feed':'https://www.fashionbeans.com/feed/','home':'https://www.fashionbeans.com/','host':'fashionbeans.com','pattern':r'shirt|trouser|pants|jeans|jacket|outfit|sweater|coat|shoe|boot|style|wardrobe|wear|dress|pullover|sneaker|knit'},
 {'id':'vogue','name':'Vogue','category':'時尚','feed':'https://www.vogue.com/feed/rss','home':'https://www.vogue.com/fashion','host':'vogue.com','pattern':r'fashion|collection|runway|wear|style|dress|pre-fall|couture|designer|chanel|dior|prada|ganni'},
 {'id':'cwa','name':'中央氣象署','category':'天氣','feed':'https://www.cwa.gov.tw/rss/Data/cwa_warning.xml','home':'https://www.cwa.gov.tw/V8/C/','host':'cwa.gov.tw','pattern':r'雨|低溫|高溫|颱風|濃霧|強風|天氣|氣象|長浪'}]
def iso(d):return d.astimezone(datetime.timezone.utc).isoformat().replace('+00:00','Z')
def safe_url(url,host):
 try:
  p=urllib.parse.urlsplit(url);return p.scheme=='https' and not p.username and not p.password and (p.hostname==host or (p.hostname or '').endswith('.'+host)) and p.port in (None,443)
 except ValueError:return False
def parse_feed(raw,source,now):
 if len(raw)>2_000_000 or re.search(br'<!DOCTYPE|<!ENTITY',raw,re.I):raise ValueError('Unsupported RSS document')
 tree=ET.fromstring(raw);records=[];seen=set();words=0
 for node in tree.findall('.//item'):
  title=(node.findtext('title') or '').strip();url=(node.findtext('link') or '').strip()
  if not title or len(title)>180 or not safe_url(url,source['host']) or url in seen:continue
  if not re.search(source['pattern'],title,re.I):continue
  try:d=email.utils.parsedate_to_datetime(node.findtext('pubDate') or '')
  except (TypeError,ValueError,IndexError):continue
  if d.tzinfo is None:d=d.replace(tzinfo=datetime.timezone.utc)
  age=(now-d).total_seconds();limit=24*3600 if source['category']=='天氣' else 30*24*3600
  if age < -3600 or age>limit:continue
  # Short headline/link digest. Do not collect full text or publisher images.
  count=len(title.split())
  if words+count>25:continue
  words+=count;seen.add(url)
  records.append({'id':hashlib.sha256(url.encode()).hexdigest()[:16],'title':title,'url':url,'sourceId':source['id'],'source':source['name'],'category':source['category'],'publishedAt':iso(d)})
  if len(records)>=4:break
 return records
def fetch_source(source,now):
 request=urllib.request.Request(source['feed'],headers={'User-Agent':'YixuNewsReader/1.0 (+https://ericbobxd.github.io/school.clothing_ai_chose/)'})
 with urllib.request.urlopen(request,timeout=20) as response:
  if not safe_url(response.url,source['host']):raise ValueError('Unexpected RSS redirect')
  return parse_feed(response.read(2_000_001),source,now)
def validate(data):
 assert data['schemaVersion']==1 and len(data['sources'])==3
 sources={s['id']:s for s in SOURCES};seen=set()
 for item in data['items']:
  s=sources[item['sourceId']];assert safe_url(item['url'],s['host']) and item['category']==s['category'] and item['source']==s['name']
  assert isinstance(item['title'],str) and 0<len(item['title'])<=180 and item['id'] not in seen;seen.add(item['id'])
  assert datetime.datetime.fromisoformat(item['publishedAt'].replace('Z','+00:00')).tzinfo
 assert len(data['items'])<=12
 return data
def refresh():
 now=datetime.datetime.now(datetime.timezone.utc);old={}
 if OUTPUT.exists():old=json.loads(OUTPUT.read_text('utf-8'))
 old_sources={s['id']:s for s in old.get('sources',[])};items=[];states=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
  jobs={s['id']:pool.submit(fetch_source,s,now) for s in SOURCES}
  for source in SOURCES:
   state={k:source[k] for k in ['id','name','category','home','feed']};state['lastAttemptAt']=iso(now)
   try:batch=jobs[source['id']].result();state.update(status='ok',lastSuccessAt=iso(now),error=None)
   except Exception as error:
    batch=[x for x in old.get('items',[]) if x['sourceId']==source['id']];state.update(status='error',lastSuccessAt=old_sources.get(source['id'],{}).get('lastSuccessAt'),error=type(error).__name__)
   items.extend(batch);states.append(state)
 data={'schemaVersion':1,'updatedAt':iso(now),'schedule':{'timezone':'Asia/Taipei','description':'每週一09:00；平台排程可能延遲'},'sources':states,'items':sorted(items,key=lambda x:x['publishedAt'],reverse=True)}
 validate(data);OUTPUT.parent.mkdir(exist_ok=True);OUTPUT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
 print(json.dumps({'items':len(items),'sources':[{k:s[k] for k in ['id','status']} for s in states],'modelExecuted':False}))
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--validate',action='store_true');args=parser.parse_args()
 if args.validate:validate(json.loads(OUTPUT.read_text('utf-8')));print('News snapshot valid')
 else:refresh()
