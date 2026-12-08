"""Read-only v7/v8 Top error and filename-cohort audit; no label changes."""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
RUN=ROOT/'training/garment-v8-20261207'
OUT=ROOT/'training/top-confusion-review-20261207'
OUT.mkdir(exist_ok=True)
m=json.loads((RUN/'manifest.json').read_text(encoding='utf-8'))
r=json.loads((RUN/'training-report.json').read_text(encoding='utf-8'))
font=ImageFont.truetype('C:/Windows/Fonts/msjh.ttc',14)

def cohort(name):
    for prefix in ['LINE_ALBUM','images','shopping','下載','衣服']:
        if name.startswith(prefix):return prefix
    return 'other'

def sheet(rows,name):
    for start in range(0,len(rows),24):
        subset=rows[start:start+24]
        canvas=Image.new('RGB',(1200,((len(subset)+3)//4)*235),'white')
        draw=ImageDraw.Draw(canvas)
        for index,row in enumerate(subset):
            x=(index%4)*300;y=(index//4)*235
            with Image.open(ROOT/row['url'].lstrip('/')) as image:
                tile=ImageOps.contain(ImageOps.exif_transpose(image).convert('RGB'),(290,180))
                canvas.paste(tile,(x+(290-tile.width)//2,y))
            draw.text((x+4,y+182),f"{start+index+1:03} {row['name'][:24]}",font=font,fill='black')
            draw.text((x+4,y+201),f"v7:{row.get('v7','—')} v8:{row.get('v8','—')}",font=font,fill='black')
            draw.text((x+4,y+219),row['sha256'][:16],font=font,fill='black')
        canvas.save(OUT/f'{name}-{start//24+1}.jpg')

partitions={key:[row for row in m['records'] if row['split']==key] for key in ['train','validation','calibration']}
partitions['regression']=m['external']
summary={'sourceCohortMeaning':'Filename prefix only; not verified source or capture identity',
    'originalsModified':False,'publicCandidatesUsedForTraining':False,'partitions':{},'topErrors':{}}
for split,rows in partitions.items():
    summary['partitions'][split]={label:{'count':sum(row['label']==label for row in rows),
        'filenameCohorts':dict(Counter(cohort(row['name']) for row in rows if row['label']==label)),
        'groups':len({row['group'] for row in rows if row['label']==label and 'group' in row})}
        for label in m['labels']}
for split,left,right in [('validation',r['baselineValidation']['results'],r['training']['validationResults']),
                         ('regression',r['baselineRegression']['results'],r['candidateRegression']['results'])]:
    byhash={row['sha256']:row for row in partitions[split]}
    v7={row['sha256']:row for row in left};v8={row['sha256']:row for row in right}
    tops=[{**byhash[key],'v7':v7[key]['predicted'],'v8':v8[key]['predicted'],
           'v7Scores':v7[key].get('rawScores',v7[key].get('scores')),
           'v8Scores':v8[key].get('rawScores',v8[key].get('scores')),
           'filenameCohort':cohort(byhash[key]['name'])}
          for key in v7 if byhash[key]['label']=='Top']
    summary['topErrors'][split]={model:{'count':len(tops),'predictions':dict(Counter(row[model] for row in tops)),
        'errorsByFilenameCohort':dict(Counter(row['filenameCohort'] for row in tops if row[model]!='Top'))}
        for model in ['v7','v8']}
    (OUT/f'{split}-top-cases.json').write_text(json.dumps(tops,ensure_ascii=False,indent=2),encoding='utf-8')
    sheet(tops,split+'-top')
training_tops=[row for row in partitions['train'] if row['label']=='Top']
(OUT/'train-top-cases.json').write_text(json.dumps(training_tops,ensure_ascii=False,indent=2),encoding='utf-8')
sheet(training_tops,'train-top')
calibration_tops=[row for row in partitions['calibration'] if row['label']=='Top']
(OUT/'calibration-top-cases.json').write_text(json.dumps(calibration_tops,ensure_ascii=False,indent=2),encoding='utf-8')
sheet(calibration_tops,'calibration-top')
(OUT/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'out':str(OUT),'topErrors':summary['topErrors'],
    'trainingTop':summary['partitions']['train']['Top'],'regressionTop':summary['partitions']['regression']['Top']},ensure_ascii=True))
