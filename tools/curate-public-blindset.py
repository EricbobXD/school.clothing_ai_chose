"""Apply visual screening decisions, retaining original downloads and provenance."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'training/public-blindset-candidates-20261207'
data = json.loads((BASE / 'candidates.json').read_text(encoding='utf-8'))
# These IDs were visually checked on local contact sheets. This is screening,
# not final same-product/source-group approval or an evaluation manifest.
SELECTIONS = {
    'Top': [61576025,83076658,149291247,198017348,79105104,79105105,59514090,86794277,162918106,
            133345994,110044656,203742984,66360040,136612043],
    'Bottom': [83012316,29738803,65719881,65325834,65340460,65936621,65958792,167569255,
               44895575,53693361,75070459,53800477,29040015,29031561,75056609,29022979,75057469,75069350],
    'Outer': [148747405,83774195,192537021,70039313,67325768,87019113,136274415,104519015,73524549],
    'Shoes': [75896900,135447755,5709186,28871751,88329765,152463280,48187369,11981136,6036739,8755235,
              187225418,23150077,27866216,70038040,107495648,166735195,86758688,29476288,65142920,184917065],
    'Accessory': [156899075,58435135,83583875,84426814,83066978,148395803,122408841,138277181,34398234,202224190,75061328,
                  87979802,64036669,43932695,38076991,75070953,139451773,27682966,32729052],
    'NonGarment': [99399002,61799257,17665271,47597470,61778248,184735752,99427195,148796159,
                   9057627,68511267,91650229,201860533,95761796,148028698,116819540,113794896,4863811,
                   202118637,204321818,156239452,16332929,50742891,70751657,147639587,151472903,
                   67420054,31281241,141240214,86021379,84832953,23128708,149529218,149412466,
                   149700647,86010253,31128724,148028910],
    'MultiGarment': [50319023,50318998,50319010,50319018,50319022,50318999,50319024,50318989,50319015,50319012,
                     22024871,194795343,180456429,180399833,9891101,132322934,110925748,91510415,6423656,
                     107418971,109931400,73712878,43899818,18224028,177731593,65249782,109346200,34398221,
                     176242696,66220074,131331604,76002748,87320001,116678911,138444952,110775741,
                     124124994,204281438,202820616,188296385,175380379,149776230,118309918,485554,
                     4421862,69984185,48396222,22765743,109463704,180466734,79398791,39531804,15042643,
                     158377789,177580933,154580202,4570954,41398894,75322472,181802409,181802402,
                     181802396,181185671,181185691,181185670,63907488,201154946,181237451,87331930,
                     23020390,133587880,40408705,92832281,70039881,
                     138406133,56077474,134606862,666933,76242083,69146484,93056045,114942860,38734835,
                     64176499,16298239,93056043,61001660,109767887,175917125,70476595,73441855],
}
selected = {str(page): label for label, pages in SELECTIONS.items() for page in pages}
OPENVERSE_REVIEW = {
    'Top': {'Top':[5,6,11,14,15,16,23], 'MultiGarment':[0,1,2,4,7,8,9,18,19,21,22,24,28,29,30,31,32,33,34,36]},
    'Bottom': {'Bottom':[0,9,11], 'MultiGarment':[2,4,5,8,14,15,16,17,18,19]},
    'Outer': {'Outer':[24], 'MultiGarment':[1,3,7,8,9,10,14,15,16,17,19,20,21,23,25,26,28,29,30,31,32,33,35,37]},
    'Shoes': {'Shoes':[0,1,2,4,8,9,10,11,13,14,15,18], 'MultiGarment':[3,6,12,16]},
    'Accessory': {'Accessory':[0,3,4,6,11,14,15,16], 'MultiGarment':[1,2,8,9,13,17]},
}
OPENVERSE_REVIEW_COUNTS = {'Top':38,'Bottom':20,'Outer':38,'Shoes':19,'Accessory':18}
VISUALLY_SCREENED_COUNTS = {'Top':66,'Bottom':65,'Outer':53,'Shoes':59,'Accessory':54,'NonGarment':54,'MultiGarment':44}
reviewed_initial_ids = set()
for bucket in ['Top','Bottom','Outer','Shoes','Accessory','NonGarment','MultiGarment']:
    subset = [i for i in data['items'] if i['collectionBucket'] == bucket and i.get('provider')!='openverse']
    reviewed_initial_ids.update(str(i['pageId']) for i in subset[:VISUALLY_SCREENED_COUNTS[bucket]])
for bucket, labels in OPENVERSE_REVIEW.items():
    subset = [i for i in data['items'] if i['collectionBucket']==bucket and i.get('provider')=='openverse']
    reviewed_initial_ids.update(str(i['pageId']) for i in subset[:OPENVERSE_REVIEW_COUNTS[bucket]])
    for label, indices in labels.items():
        for index in indices:
            if index < len(subset):
                selected[str(subset[index]['pageId'])] = label
decisions = []
for item in data['items']:
    page = str(item['pageId'])
    if page == '61337727':
        decision = 'exclude-existing-near-duplicate'
    elif page in selected:
        decision = 'visually-plausible-needs-group-review'
    elif page in reviewed_initial_ids:
        decision = 'exclude-or-recheck'
    else:
        decision = 'awaiting-visual-review'
    decisions.append({'id': item['id'], 'screeningDecision': decision,
                      'proposedExpected': selected.get(page), 'finalReviewed': False})
(BASE / 'screening.json').write_text(json.dumps({'purpose': 'visual-screening-only',
    'eligibleForBlindComparison': False, 'decisions': decisions}, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'downloadedCandidates': len(data['items']),
    'visuallyPlausible': sum(d['screeningDecision']=='visually-plausible-needs-group-review' for d in decisions),
    'byProposedClass': {key: sum(d['proposedExpected']==key for d in decisions) for key in SELECTIONS},
    'awaitingVisualReview': sum(d['screeningDecision']=='awaiting-visual-review' for d in decisions)}))
