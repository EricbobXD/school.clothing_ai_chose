"""Read-only grouping evidence. No model imports, label changes or splitting."""
import hashlib
import html
import itertools
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'training/input-suitability-labelled-78022c6a25bb'
OUT = ROOT / 'collaboration/group-review-63-20261209'
SHA = lambda raw: hashlib.sha256(raw).hexdigest()
read = lambda p: json.loads(p.read_text(encoding='utf-8-sig'))

def normalized(value):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', html.unescape(re.sub(r'<[^>]*>', '', str(value))))).strip().casefold()

def main():
    catalogue = read(BASE / 'catalogue.json')
    rows = catalogue['items']
    assert len(rows) == len({r['id'] for r in rows}) == 63
    assert catalogue['approvedForTraining'] is False
    assert all(r.get('split') is None for r in rows)
    questions = read(ROOT / 'docs/verification/suitability-annotation-questions.json')
    assert not ({q['id'] for q in questions['questions']} & {r['id'] for r in rows})
    blind_rows = {r['id']: r for r in read(ROOT / 'training/blindset-human-v1-20261207/manifest.json')['items']}
    protected = [BASE / 'catalogue.json', ROOT / 'training/blindset-human-v1-20261207/manifest.json',
                 ROOT / 'docs/verification/suitability-annotation-questions.json', ROOT / 'docs/verification/frozen-v7.json']
    frozen = read(ROOT / 'docs/verification/frozen-v7.json')
    protected += [ROOT / r['source'] for r in frozen['files']]
    protected += [BASE / r['relativePath'] for r in rows]
    protected += [ROOT / q['photo'] for q in questions['questions']]
    before = {str(p.relative_to(ROOT)).replace('\\', '/'): SHA(p.read_bytes()) for p in protected}
    for row in rows:
        assert SHA((BASE / row['relativePath']).read_bytes()) == row['sha256']

    # Conservative source constraints are distinct from product identity.
    parents = {r['id']: r['id'] for r in rows}
    def find(a):
        while parents[a] != a:
            parents[a] = parents[parents[a]]; a = parents[a]
        return a
    def union(a, b):
        a, b = find(a), find(b)
        if a != b: parents[max(a, b)] = min(a, b)
    buckets = defaultdict(list)
    for row in rows:
        keys = [('source-group', row.get('sourceGroup')), ('author', normalized(row.get('author') or row.get('artist', ''))),
                ('exact-image', row['sha256'])]
        keys += [('existing-product-link', p) for p in row.get('productGroups', [])]
        match = re.search(r'flickr.com/photos/([^/]+)/([^/?]+)', row.get('source', ''))
        if match: keys.append(('flickr-account', match[1].casefold()))
        for kind, key in keys:
            if key: buckets[(kind, key)].append(row['id'])
    for ids in buckets.values():
        for value in ids[1:]: union(ids[0], value)
    components = defaultdict(list)
    for row in rows: components[find(row['id'])].append(row['id'])
    constraints = {key: 'SG-' + SHA('|'.join(sorted(ids)).encode())[:12] for key, ids in components.items()}

    pairs = []
    for a, b in itertools.combinations(rows, 2):
        if a.get('phash') and b.get('phash'):
            distance = (int(a['phash']) ^ int(b['phash'])).bit_count()
            if distance <= 12:
                pairs.append({'a': a['id'], 'b': b['id'], 'distance': distance, 'decision': 'pending-visual-review'})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'photos').mkdir(exist_ok=True)
    def thumbnail(source, photo_id):
        target = OUT / 'photos' / (photo_id + '.jpg')
        with Image.open(source) as image:
            ImageOps.contain(ImageOps.exif_transpose(image).convert('RGB'), (640, 640)).save(target, quality=87)
        return 'photos/' + target.name

    repeated = {'author-5d63400f1c3dac4b': '同作者的兩件軍用上衣；拉鍊領口與肩部設計可辨。尚無同一實物證據；共用來源仍不得跨區。',
                'author-9fb1e4081c35a218': '同一Flickr帳號的三件不同圖案上衣；圖案差異不等於已查清連拍或其他同款關聯。'}
    new11 = {r['id'] for r in read(ROOT / 'training/input-suitability-clear11-v1/suitability-review-manifest.json')['items']}
    records = []
    for index, row in enumerate(rows, 1):
        members = sorted(components[find(row['id'])])
        records.append({
            'sequence': index, 'id': row['id'], 'labelUnchanged': row['expected'], 'imageSha256': row['sha256'],
            'photo': thumbnail(BASE / row['relativePath'], row['id']), 'source': row.get('source'),
            'author': row.get('author') or row.get('artist'), 'creatorUrl': row.get('creatorUrl'),
            'license': row.get('license'), 'licenseUrl': row.get('licenseUrl'),
            'existingSourceGroup': row.get('sourceGroup'), 'existingProductGroups': row.get('productGroups', []),
            'sourceConstraintGroup': constraints[find(row['id'])], 'mustKeepTogetherWith': [x for x in members if x != row['id']],
            'provisionalContentGroup': 'PG-' + SHA(row['id'].encode())[:12],
            'confirmedSameProductGroup': None, 'contentGroupStatus': 'unresolved-do-not-treat-as-independent',
            'visualObservation': repeated.get(row.get('sourceGroup'), '逐張及接觸表初篩，未確認與清單內其他照片為同一實物；不代表已排除關聯。'),
            'humanEvidence': 'Issue #5：新11張未見明顯同款；別名、轉載與連拍仍待核對。' if row['id'] in new11 else '本輪只有助理視覺初篩，尚無獨立群組覆核簽認。',
            'pendingChecks': ['author-alias', 'cross-account-repost', 'same-item-other-angle', 'burst-or-series'],
            'proposedSplit': None, 'groupReviewComplete': False, 'notes': ''})
    decisions = []
    for q in questions['questions']:
        purple = q['id'] == 'commons-38289086'
        original = blind_rows[q['id']]
        decisions.append({
            'id': q['id'], 'photo': thumbnail(ROOT / q['photo'], q['id']),
            'source': original.get('source'), 'author': original.get('artist'),
            'license': original.get('license'), 'licenseUrl': original.get('licenseUrl'),
            'originalImageSha256': SHA((ROOT / q['photo']).read_bytes()), 'scope': 'protected-observed-blindset-not-in-the-63',
            'frozenLabel': q['frozenLabel'], 'previousUserPosition': questions['userResponse'],
            'reviewer': 'peterlee96928', 'reviewIssue': 'https://github.com/EricbobXD/school.clothing_ai_chose/issues/4',
            'reviewerProposal': 'SingleGarment', 'assistantProposal': 'SingleGarment',
            'evidence': '紫色襯衫衣身、雙袖及本件吊牌；未見第二件可獨立辨識的衣物。' if purple else '白色襯衫與衣架；未見另一件衣物的領口或布料邊緣。',
            'secondTargetDescription': q['secondTargetDescription'],
            'pendingQuestion': '若維持多件，需指出第二件獨立衣物的位置與外觀；吊牌、衣架及袖子不算額外衣物。',
            'decisionStatus': 'pending-maintainer-adjudication', 'finalDecision': None, 'decidedBy': None,
            'frozenLabelChanged': False, 'allowTraining': False})
    summary = {'schemaVersion': 1, 'preparedDateTaipei': '2026-12-09', 'status': 'draft-evidence-not-training-ready',
               'catalogueSha256': before[str((BASE / 'catalogue.json').relative_to(ROOT)).replace('\\', '/')],
               'counts': dict(Counter(r['expected'] for r in rows)), 'items': len(records), 'adjudications': 2,
               'knownSourceConstraintGroups': len(components), 'multiImageSourceGroups': sum(len(v) > 1 for v in components.values()),
               'confirmedCrossImageSameProductLinks': 0, 'phashCandidateThreshold': 12, 'phashCandidatePairs': len(pairs),
               'limitations': ['pHash僅以既有數值作篩查，無候選不代表無同款。', 'PG是暫存桶，不是已確認的獨立商品。', 'SG只約束已知來源，仍可能因別名或轉載而合併。', '非衣物依同物件／場景處理，不應硬稱為衣物同款。'],
               'approvedForTraining': False, 'splitsAssigned': False, 'modelExecuted': False, 'frozenDataModified': False}
    def write(name, value): (OUT / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    write('groups-63.json', {'summary': summary, 'items': records, 'nearImageCandidates': pairs})
    write('adjudication-2.json', {'status': 'pending-maintainer-adjudication', 'items': decisions})
    write('protected-hashes.json', before)
    write('summary.json', summary)
    write('issue-evidence.json', read(ROOT / 'docs/verification/issues-4-5-evidence-20261209.json'))
    notes = ['# 兩張裁決表與63張群組清單\n', '本輪為草稿證據。兩張封存照片不在63張訓練候選內；不變更答案、不切分、不跑模型。\n',
             '## 兩張標註裁決表\n', '| ID | 封存答案 | 隊友／助理建議 | 證據 | 最終裁決 |\n|---|---|---|---|---|\n']
    for d in decisions: notes.append(f"| {d['id']} | {d['frozenLabel']} | SingleGarment | {d['evidence']} | 待裁決，未改標 |\n")
    notes += ['\n## 群組摘要\n', f"63張（單件23／多件20／非衣物20），目前{len(components)}個已知來源約束群，其中2群含多張。未確認跨照片同一實物關係。\n",
              '\n- Hornet Driver：`commons-24979262`、`commons-24979268`，必須同區。\n- TheUglySweaterShop：3張Flickr上衣，必須同區；詳見清單。\n',
              '\npHash依既有64位元數值逐對比對（門檻≤12），無候選；不是完整去重或來源獨立證明。所有PG暫存桶仍待群組覆核。\n',
              '\n## 63張完整清單\n', '| 序 | ID | 原標籤 | 作者 | SG來源約束 | PG暫存桶（非定案） |\n|---|---|---|---|---|---|\n']
    for r in records:
        author=str(r['author']).replace('|', '/').replace('\n', ' ')
        notes.append(f"| {r['sequence']} | {r['id']} | {r['labelUnchanged']} | {author} | {r['sourceConstraintGroup']} | {r['provisionalContentGroup']} |\n")
    notes += ['\n## 下一步\n', '維護者先裁決兩張；隊友依照片、作者與來源逐筆補充同款／轉載／連拍關係。只有有證據時才合併PG，SG已知關聯不得拆開。分歧保留，不把空白群組當作可跨區；全部完成再另外設計切分。\n',
              '\nJSON中的 `finalDecision`、`confirmedSameProductGroup` 與 `proposedSplit` 均保留null；沒有生成可直接訓練的清單。\n']
    (OUT / 'README.md').write_text(''.join(notes), encoding='utf-8')
    esc = lambda value: html.escape(str(value or ''), quote=True)
    cards = ''.join(f'<article data-search="{esc(r["id"]+" "+str(r["author"])+" "+r["sourceConstraintGroup"])}"><img loading="lazy" src="{r["photo"]}" alt="{esc(r["id"])}"><h3>{r["sequence"]}. {esc(r["id"])}</h3><p>{esc(r["labelUnchanged"])} · {esc(r["author"])}</p><p>來源約束：{r["sourceConstraintGroup"]}<br>暫存桶：{r["provisionalContentGroup"]}（未定案）</p><p>{esc(r["visualObservation"])}</p><small>{esc(r["humanEvidence"])}</small><p><a href="{esc(r["source"])}">原來源</a> · <a href="{esc(r["licenseUrl"])}">{esc(r["license"])}</a></p></article>' for r in records)
    decision_cards = ''.join(f'<article><img src="{d["photo"]}" alt="{d["id"]}"><h3>{d["id"]}</h3><p>封存：MultiGarment · 隊友／助理建議：SingleGarment</p><p>{d["evidence"]}</p><p><b>最終裁決：待定</b>，原答案未變更。</p><small>{d["pendingQuestion"]}</small><p>{esc(d["author"])} · <a href="{esc(d["source"])}">原來源</a> · <a href="{esc(d["licenseUrl"])}">{esc(d["license"])}</a></p></article>' for d in decisions)
    document = f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>63張群組與兩張裁決草稿</title><style>body{{font:15px system-ui;background:#f5f2ec;color:#302a23;margin:0;padding:24px}}header{{max-width:1300px;margin:auto}}h1{{font-size:25px}}p,small{{line-height:1.7}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px;max-width:1300px;margin:20px auto}}article{{background:white;border:1px solid #ddd3c5;border-radius:14px;padding:16px;min-width:0}}img{{width:100%;height:240px;object-fit:contain;background:#faf9f6}}h3{{font-size:14px;overflow-wrap:anywhere}}a{{color:#775531}}input{{font:inherit;padding:10px;border:1px solid #b9a98e;border-radius:8px;width:min(100%,500px);box-sizing:border-box}}article[hidden]{{display:none}}small{{color:#655b4e}}.note{{padding:14px;background:#eee4d4;border-radius:10px}}[data-search] p{{overflow-wrap:anywhere}}</style><header><h1>兩張標註裁決表＋63張同款群組草稿</h1><p>單件23／多件20／非衣物20。<b>未定案、不改標、不切分、不跑模型。</b></p><p class="note">SG：已知來源約束，共60群，2群含多張，這些關聯不可跨區。PG：暫存桶，不代表已確認獨立商品。同作者不等於同一件；不同帳號也不保證獨立。</p><p><a href="README.md">完整表格與規則</a> · <a href="groups-63.json">63張JSON</a> · <a href="adjudication-2.json">兩張裁決JSON</a> · <a href="summary.json">盤點摘要</a></p><h2>兩張封存標註：待裁決</h2><p>這兩張不在63張內。原圖已目視；袖子、吊牌與衣架不計額外衣物。先前使用者維持多件的決議尚未被新提案取代。</p></header><section class="grid">{decision_cards}</section><header><h2>63張完整群組清單</h2><p>尚待確認作者別名、跨帳號轉載、同款角度及連拍。pHash無近似候選不表示已排除同款。</p><label>搜尋ID、作者或SG <input id="search" type="search"></label><p id="count" role="status">顯示63／63張</p><small>縮圖僅依比例縮放；原圖未修改，作者與授權依各原來源。此頁不會寫入封存資料。</small></header><section class="grid" id="items">{cards}</section><script>document.querySelector('#search').addEventListener('input',event=>{{const q=event.target.value.toLocaleLowerCase().trim();let n=0;for(const card of document.querySelectorAll('[data-search]')){{card.hidden=!card.dataset.search.toLocaleLowerCase().includes(q);if(!card.hidden)n++;}}document.querySelector('#count').textContent=`顯示${{n}}／63張`;}});</script></html>'''
    (OUT / 'index.html').write_text(document, encoding='utf-8')
    after = {str(p.relative_to(ROOT)).replace('\\', '/'): SHA(p.read_bytes()) for p in protected}
    assert before == after, 'Protected inputs changed'
    assert len(records) == 63 and len(decisions) == 2
    assert all(r['confirmedSameProductGroup'] is None and r['proposedSplit'] is None for r in records)
    write('integrity-check.json', {'protectedFilesChecked': len(before), 'allUnchanged': before == after, 'sourceImageHashesVerified': 63, 'modelsImportedOrExecuted': False})
    print(json.dumps({'output': str(OUT), **summary}, ensure_ascii=True))

if __name__ == '__main__': main()
