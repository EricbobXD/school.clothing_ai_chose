"""Validate grouping JSON without assigning partitions or running models."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'training/input-suitability-labelled-78022c6a25bb'
BASELINE = ROOT / 'collaboration/group-review-63-20261209'
LABELS = ['SingleGarment', 'MultiGarment', 'NonGarment']
SHA = lambda value: hashlib.sha256(value).hexdigest()
read = lambda path: json.loads(path.read_text(encoding='utf-8-sig'))

def meaningful(value):
    return isinstance(value, str) and value.strip().casefold() not in ('', '-', '---', 'none', 'null', 'unknown', 'n/a', 'tbd', '待查', '待補')

def audit(review, catalogue, baseline, catalogue_sha):
    originals = {r['id']: r for r in catalogue['items']}
    initial = {r['id']: r for r in baseline['items']}
    conflicts, pending = [], []
    def conflict(code, item_id=None, detail=''):
        conflicts.append({'code': code, 'id': item_id, 'detail': detail})
    if not isinstance(review, dict) or not isinstance(review.get('items'), list):
        conflict('invalid-items-array')
        review = {'items': []}
    items = review['items']
    if len(items) != 63: conflict('wrong-record-count', detail=str(len(items)))
    summary = review.get('summary', {})
    if not isinstance(summary, dict) or summary.get('catalogueSha256') != catalogue_sha:
        conflict('catalogue-version-mismatch')
    if isinstance(summary, dict) and (summary.get('splitsAssigned') is True or summary.get('approvedForTraining') is True):
        conflict('premature-release-flag')
    ids = [r.get('id') for r in items if isinstance(r, dict) and isinstance(r.get('id'), str)]
    for item_id, count in Counter(ids).items():
        if count > 1: conflict('duplicate-id', item_id)
    for item_id in sorted(set(originals) - set(ids)): conflict('missing-id', item_id)
    checked, eligible = {}, set()
    for row in items:
        if not isinstance(row, dict) or not isinstance(row.get('id'), str):
            conflict('invalid-record'); continue
        item_id = row['id']
        if item_id not in originals:
            conflict('unknown-id', item_id); continue
        original, previous = originals[item_id], initial[item_id]
        checked[item_id] = row
        if row.get('imageSha256') != original['sha256']: conflict('image-sha-changed', item_id)
        if row.get('labelUnchanged') != original['expected']: conflict('label-changed', item_id)
        for key in ['existingSourceGroup', 'existingProductGroups', 'mustKeepTogetherWith']:
            if row.get(key) != previous.get(key): conflict('baseline-evidence-changed', item_id, key)
        if not meaningful(row.get('sourceConstraintGroup')): conflict('missing-source-constraint', item_id)
        if any(row.get(k) is not None for k in ['split', 'proposedSplit', 'partition']): conflict('split-assigned', item_id)
        if not isinstance(row.get('groupReviewComplete'), bool): conflict('invalid-review-flag', item_id)
        reasons = []
        checks = row.get('pendingChecks')
        if not isinstance(checks, list) or any(not isinstance(x, str) for x in checks):
            conflict('invalid-pending-checks', item_id); reasons.append('invalid-pending-checks')
        else: reasons.extend(checks)
        if row.get('groupReviewComplete') is not True: reasons.append('group-review-not-signed-off')
        if not meaningful(row.get('confirmedSameProductGroup')): reasons.append('content-group-unresolved')
        if not meaningful(row.get('reviewedBy')): reasons.append('reviewer-not-recorded')
        if not meaningful(row.get('groupEvidence') or row.get('notes')): reasons.append('relationship-evidence-missing')
        if reasons:
            pending.append({'id': item_id, 'label': original['expected'], 'sourceConstraintGroup': row.get('sourceConstraintGroup'),
                            'reasons': sorted(set(reasons)), 'existingObservation': row.get('visualObservation'),
                            'requiredEvidence': '作者別名、同款角度、轉載與連拍的核對來源／理由；不確定時保留待查。'})
        else: eligible.add(item_id)
    baseline_groups = defaultdict(list)
    for row in baseline['items']: baseline_groups[row['sourceConstraintGroup']].append(row['id'])
    for group, members in baseline_groups.items():
        values = {checked[x].get('sourceConstraintGroup') for x in members if x in checked and isinstance(checked[x].get('sourceConstraintGroup'), str)}
        if len(values) > 1: conflict('known-source-group-separated', detail=group)
    # Any source or proposed same-product edge joins a conservative constraint component.
    parents = {x: x for x in originals}
    def find(x):
        while parents[x] != x:
            parents[x] = parents[parents[x]]; x = parents[x]
        return x
    def union(a, b):
        a, b = find(a), find(b)
        if a != b: parents[max(a, b)] = min(a, b)
    buckets = defaultdict(list)
    for group, members in baseline_groups.items(): buckets[('baseline-source', group)].extend(members)
    for item_id, row in checked.items():
        for key in ['sourceConstraintGroup', 'confirmedSameProductGroup']:
            if meaningful(row.get(key)): buckets[(key, row[key])].append(item_id)
    for members in buckets.values():
        for item_id in members[1:]: union(members[0], item_id)
    components = defaultdict(list)
    for item_id in originals: components[find(item_id)].append(item_id)
    safe_eligible = eligible - {r['id'] for r in conflicts if r.get('id')}
    if conflicts: safe_eligible = set()  # Structural conflicts block the entire submission.
    ready_components = [members for members in components.values() if set(members) <= safe_eligible]
    per_class = {}
    for label in LABELS:
        count = sum(r['expected'] == label for r in originals.values())
        source_groups = sum(any(originals[x]['expected'] == label for x in members) for members in baseline_groups.values())
        ready_groups = sum(any(originals[x]['expected'] == label for x in members) for members in ready_components)
        per_class[label] = {'labelConfirmedImages': count, 'knownSourceConstraintGroupsProvisional': source_groups,
                            'groupReviewedImages': sum(originals[x]['expected'] == label for x in safe_eligible),
                            'fullyReviewedConstraintGroups': ready_groups,
                            'optimisticImagesRemainingForTrainAndValidationAfter10Calibration': max(0, count - 10)}
    return {'conflicts': conflicts, 'pending': pending, 'perClass': per_class,
            'counts': {'records': len(items), 'structuralConflicts': len(conflicts), 'pendingItems': len(pending),
                       'knownSourceConstraintGroupsProvisional': len(baseline_groups),
                       'effectiveConstraintComponentsProvisional': len(components), 'fullyReviewedConstraintGroups': len(ready_components)},
            'groupReviewComplete': not conflicts and not pending, 'readyForFormalSplit': False,
            'formalSplitReason': 'Planning only: no split may be written; group sign-off and sample sufficiency require a separate decision.',
            'calibrationPlanningAssumptionPerClass': 10, 'validationMinimumPredeclared': False,
            'approvedForTraining': False, 'splitsWritten': False, 'modelExecuted': False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--review', type=Path, default=BASELINE / 'groups-63.json')
    args = parser.parse_args()
    out = ROOT / 'collaboration/group-audit-63-20261209'
    # All protected bytes are checked both before and after report generation.
    protected = read(BASELINE / 'protected-hashes.json')
    before = {name: SHA((ROOT / name).read_bytes()) for name in protected}
    assert before == protected, 'Protected input changed since preparation'
    source = args.review.resolve(); raw = source.read_bytes()
    if source != (BASELINE / 'groups-63.json').resolve():
        out = out.with_name(out.name + '-' + SHA(raw)[:12])
    result = audit(json.loads(raw.decode('utf-8-sig')), read(BASE / 'catalogue.json'), read(BASELINE / 'groups-63.json'), SHA((BASE / 'catalogue.json').read_bytes()))
    out.mkdir(parents=True, exist_ok=True)
    def write(name, data): (out / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    result['input'] = {'path': str(source), 'sha256': SHA(raw),
                       'role': 'existing-local-draft' if source == (BASELINE / 'groups-63.json').resolve() else 'explicitly-provided-json',
                       'completedReturnedSubmissionFound': False if source == (BASELINE / 'groups-63.json').resolve() else None}
    local_images = []
    for r in read(BASE / 'catalogue.json')['items']:
        file = BASE / r['relativePath']
        if not file.exists() or SHA(file.read_bytes()) != r['sha256']: local_images.append(r['id'])
    result['localOriginals'] = {'checked': 63, 'missingOrMismatched': local_images}
    adjudications = read(BASELINE / 'adjudication-2.json')
    result['externalPendingAdjudications'] = {'count': len(adjudications['items']), 'includedIn63Records': False,
                                             'ids': [r['id'] for r in adjudications['items']]}
    assert not local_images
    comment = ROOT / '.tmp/group-audit-resources/issue-3-comment.json'
    if comment.exists(): write('issue-3-handoff.json', read(comment))
    write('audit.json', result); write('conflicts.json', result['conflicts']); write('pending-items.json', result['pending'])
    write('external-adjudications.json', adjudications)
    request_template = read(BASELINE / 'groups-63.json')
    for row in request_template['items']:
        row.update(reviewedBy=None, reviewedAt=None, groupEvidence='')
    write('requested-review-63.json', request_template)
    lines = ['# 63筆群組JSON驗證與切分可行性\n\n',
             '## 實際收到的資料\n\n',
             '本次檢查新增Issue及留言。Issue #3新增的是T04交接，指出公開包缺少舊原圖；沒有新增完成群組覆核的63筆附件。故本報告先驗證本機既有草稿，不能稱為隊友完成交回的驗收。\n\n' if result['input']['role'] == 'existing-local-draft' else '本次使用明確提供的JSON路徑；來源簽認仍依文件內容與交接證據核對。\n\n',
             '## 衝突與待查\n\n',
             f"- 結構衝突：{len(result['conflicts'])}項，詳見 `conflicts.json`。\n",
             f"- 待查：{len(result['pending'])}筆，詳見 `pending-items.json`；保留別名、轉載、同款角度、連拍、群組證據及覆核者缺漏。\n",
             '- 兩張封存襯衫的裁決仍待定，且不在這63筆內；本輪沒有將其建議改標套入答案。\n',
             '- 本機63張原圖及SHA均完整；隊友的ENOENT是公開交接缺原圖，不是本機資料遺失。T01已在本機匯入成63張，不需再次匯入；不得刪除雜湊驗證來繞過。\n\n',
             '## 各類群組數\n\n', '| 類別 | 分類已確認照片 | 暫定已知來源群 | 群組覆核已完成照片 | 已完整覆核約束群 |\n|---|---:|---:|---:|---:|\n']
    for label, x in result['perClass'].items():
        lines.append(f"| {label} | {x['labelConfirmedImages']} | {x['knownSourceConstraintGroupsProvisional']} | {x['groupReviewedImages']} | {x['fullyReviewedConstraintGroups']} |\n")
    lines += ['\n暫定來源群不是已證明獨立的商品群。來源／商品連結可能在後續覆核合併；不同類別也可能共用約束群，不可將各類數字直接當獨立樣本量。\n\n',
              '## 切分可行性\n\n',
              '目前不放行正式切分：尚缺完成的群組覆核與簽認。僅從照片數作樂觀盤點，若每類校準至少10張，剩下供訓練加驗證的上限為單件13張、多件10張、非衣物10張；這不是實際分配，也未證明數量足以可靠訓練或校準。驗證區最低數量尚未預先訂定，不能據此宣稱三區準備完成。\n\n',
              '63張仍是標註試做，不能兼作全新獨立盲測。既有封存盲測不得回流補量。\n\n',
              '## 下一步交辦\n\n',
              '1. 使用本目錄 `requested-review-63.json` 補填：逐筆填 `groupEvidence`（核對來源、關係與局限）、覆核者 `reviewedBy`、時間 `reviewedAt`、同款群 `confirmedSameProductGroup` 及保留的 `pendingChecks`。有足夠證據認定不同實物時可使用不同群組；待查未清空就保留未完成，不靠把旗標全改true通過。\n',
              '2. 同作者兩張與三張已知約束不得拆開；同款、別名、轉載、連拍有新證據時再合併。\n',
              '3. 若需隊友在公開checkout重跑原始匯入，另提供合法可分享且SHA一致的原圖包，或在保有原圖的本機驗證；縮圖不能代替原圖。\n',
              '4. 收到附件後用 `python tools/audit-group-review-63.py --review 檔案路徑.json` 重跑，再決定補量及規劃門檻；明確提供的新JSON另以SHA建立報告目錄。本次沒有寫入split、重訓或執行任何模型。\n']
    (out / 'README.md').write_text(''.join(lines), encoding='utf-8')
    # A shareable visual-review package; thumbnails are not original SHA inputs.
    with zipfile.ZipFile(out / 'review-package-63.zip', 'w', zipfile.ZIP_DEFLATED) as package:
        package.write(BASELINE / 'index.html', 'index.html')
        package.write(out / 'README.md', 'README.md')
        package.write(out / 'requested-review-63.json', 'groups-63.json')
        package.write(out / 'requested-review-63.json', 'requested-review-63.json')
        package.write(out / 'pending-items.json', 'pending-items.json')
        package.write(out / 'external-adjudications.json', 'adjudication-2.json')
        package.write(out / 'audit.json', 'summary.json')
        for photo in sorted((BASELINE / 'photos').glob('*.jpg')):
            package.write(photo, 'photos/' + photo.name)
        package.writestr('START-HERE.txt', 'Unzip first, then open index.html. Edit requested-review-63.json and return that file.\nThis package includes resized review thumbnails only; they do not match original image SHA values and must not replace training originals.\nDo not assign partitions, overwrite frozen labels, or run models. Pending relationships must remain pending.\n')
    after = {name: SHA((ROOT / name).read_bytes()) for name in protected}
    assert after == before
    write('integrity-check.json', {'protectedFilesChecked': len(before), 'allUnchanged': True, 'sourceJsonUnchanged': SHA(source.read_bytes()) == SHA(raw), 'modelsImportedOrExecuted': False})
    print(json.dumps({'output': str(out), **result['counts'], 'perClass': result['perClass'], 'inputRole': result['input']['role']}, ensure_ascii=True))

if __name__ == '__main__': main()
