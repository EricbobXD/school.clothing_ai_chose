"""Reserve untrained contributor groups from CC0 data, never for training."""
import sys,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
script=(ROOT/'tools/collect-single-product-supplement.py').read_text(encoding='utf-8')
script=script.replace("OUT=ROOT/'training/single-product-supplement-20261207'", "OUT=ROOT/'training/blind-author-candidates-20261207'")
script=script.replace("community='--community-images' in sys.argv or community_hoodies", "community=True")
bucket_code="collection_buckets=[('Longsleeve',20),('Hat',20),('T-Shirt',10)]" if '--fill-gaps' in sys.argv else "collection_buckets=[('Longsleeve',30),('Outwear',40),('Pants',30),('Skirt',15),('Shoes',10),('Hat',15),('T-Shirt',15)]"
if '--shoe-gap' in sys.argv:bucket_code="collection_buckets=[('Shoes',10)]"
script=script.replace("collection_buckets=[('Hoodie',50)] if community_hoodies else [('Longsleeve',80),('Outwear',40),('Hat',30),('Polo',20),('T-Shirt',20)]",bucket_code)
script=script.replace("if r['label']==label and r['kids'].casefold()=='false'", "if r['label']==label and r['kids'].casefold()=='false' and 'community-'+r['image'] not in previous_ids and 'community-'+r['image'] not in seen_ids")
script=script.replace("if senders[r['sender_id']]>=3:continue", "if 'clothing dataset contributor '+r['sender_id'] in blocked_authors:continue\n            if senders[r['sender_id']]>=2:continue")
injection="""
training_supplement=ROOT/'training/single-product-supplement-20261207'
admitted=json.loads((training_supplement/'admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
blocked_authors.update(norm(r['artist']) for r in admitted)
blocked_hashes.update(r['sha256'] for r in admitted)
protected_phashes.extend(int(r['phash']) for r in admitted)
previous=json.loads((training_supplement/'candidates.json').read_text(encoding='utf-8'))['items']
previous_ids={r['id'] for r in previous}
blocked_hashes.update(r['sha256'] for r in previous)
"""
script=script.replace('seen_ids={',injection+'\nseen_ids={',1)
script=script.replace("'purpose':'training-supplement-candidates'", "'purpose':'unreviewed-blind-author-holdout-candidates'")
exec(compile(script,__file__,'exec'),{'__file__':__file__,'__name__':'__main__'})
