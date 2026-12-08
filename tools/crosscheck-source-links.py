"""Read-only account, URL and existing-hash cross-check. No ML dependencies."""
from collections import defaultdict
import copy
import hashlib
import html
import itertools
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'collaboration/submissions/codex-source-review/nongarment5-20261209'
OUT = ROOT / 'collaboration/submissions/codex-source-review/crosscheck10-20261209'
read = lambda p: json.loads(p.read_text(encoding='utf-8-sig'))
sha = lambda raw: hashlib.sha256(raw).hexdigest()
norm = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', re.sub(r'<[^>]*>', ' ', html.unescape(str(s))))).strip().casefold()

def url_keys(value, aliases=None):
    """Never join samples merely because they share a domain, API or license."""
    aliases = aliases or {}
    value = html.unescape(str(value)).strip()
    if value.startswith('//'): value = 'https:' + value
    if not value.startswith(('http://', 'https://')): return set(), set()
    parts = urlsplit(value); host = parts.netloc.casefold().removeprefix('www.')
    path = unquote(parts.path); accounts, resources = set(), set()
    if host == 'flickr.com':
        m = re.match(r'/(?:photos|people)/([^/]+)(?:/([0-9]+))?', path)
        if m:
            account = m[1].casefold(); account = aliases.get(account, account)
            accounts.add('flickr:account:' + account)
            if m[2]: resources.add('flickr:photo:' + m[2])
    if host in ('commons.wikimedia.org', 'en.wikipedia.org'):
        title = path[6:] if path.startswith('/wiki/') else parse_qs(parts.query).get('title', [''])[0]
        title = title.replace('_', ' ')
        if title.casefold().startswith('user:'):
            accounts.add(('commons' if host.startswith('commons') else 'enwiki') + ':user:' + norm(title[5:]))
        if host.startswith('commons') and title.casefold().startswith('file:'):
            resources.add('commons:file:' + unicodedata.normalize('NFC', title[5:]))
    if host in ('upload.wikimedia.org', 'thumb.wikimedia.org') and '/wikipedia/commons/' in path:
        tail = path.split('/wikipedia/commons/', 1)[1].split('/')
        file = tail[-2] if tail[0] == 'thumb' and len(tail) >= 5 else tail[-1]
        resources.add('commons:file:' + unicodedata.normalize('NFC', file.replace('_', ' ')))
    return accounts, resources

def features(row, evidence=None, aliases=None):
    evidence = evidence or {}; accounts, resources = set(), set()
    # uploader, category, license URLs and batch API URLs are intentionally excluded.
    urls = [row.get(k, '') for k in ['source', 'originalUrl', 'downloadUrl', 'creatorUrl']]
    urls += evidence.get('artistLinks', []) + evidence.get('creditLinks', [])
    urls += [evidence.get(k, '') for k in ['canonicalUrl', 'returnedUrl']]
    urls += [evidence.get('originalCreditRecheck', {}).get('url', '')]
    artist = row.get('author') or row.get('artist', '')
    urls += re.findall(r'https?://[^\s<>\"\x27]+', str(artist))
    for url in urls:
        a, r = url_keys(url, aliases); accounts |= a; resources |= r
    names = {norm(x) for x in [artist, evidence.get('artist', ''), evidence.get('expectedAuthor', ''), evidence.get('expectedAuthorUnchanged', '')] if x}
    return {'id': row['id'], 'accounts': accounts, 'resources': resources, 'names': names,
            'sha': row.get('sha256') or row.get('imageSha256'), 'phash': row.get('phash')}

def compare(a, b):
    reasons = []
    for field, kind in [('accounts', 'same-account-or-author-profile'), ('resources', 'same-canonical-photo-reference'), ('names', 'same-display-name-candidate')]:
        shared = sorted(a[field] & b[field])
        if shared: reasons.append({'kind': kind, 'sharedKeys': shared})
    if a['sha'] and a['sha'] == b['sha']: reasons.append({'kind': 'exact-image-sha256'})
    if a['phash'] and b['phash']:
        distance = (int(a['phash']) ^ int(b['phash'])).bit_count()
        if distance <= 12: reasons.append({'kind': 'existing-phash-near-candidate', 'distance': distance})
    return reasons

def main():
    input_file = BASE / 'requested-review-63-partial-10.json'; raw = input_file.read_bytes(); complete = json.loads(raw)
    catalogue = read(ROOT / 'training/input-suitability-labelled-78022c6a25bb/catalogue.json')['items']
    registry_file = ROOT / 'docs/verification/blind-reserve-registry.json'; registry = read(registry_file)['items']
    assert len(catalogue) == len(complete['items']) == 63 and len(registry) == 804
    assert len({r['id'] for r in registry}) == 804
    records = {r['id']: r for r in complete['items']}; originals = {r['id']: r for r in catalogue}
    assert records.keys() == originals.keys()
    for item_id, row in records.items():
        assert row['imageSha256'] == originals[item_id]['sha256'] and row['labelUnchanged'] == originals[item_id]['expected']
        assert row['proposedSplit'] is None and row['groupReviewComplete'] is False
    selected = complete['submission']['cumulativeSourceEvidenceUpdatedIds']; assert len(set(selected)) == 10
    evidence = {e['id']: e for name in ['source-evidence-5.json', 'source-evidence-nongarment5.json'] for e in read(BASE / name)}
    reserved_evidence = read(OUT / 'reserved-alias-evidence.json')
    assert reserved_evidence['reservedId'] == 'commons-148680043'
    protected = read(ROOT / 'collaboration/group-review-63-20261209/protected-hashes.json')
    inputs = [input_file, registry_file, BASE / 'source-evidence-5.json', BASE / 'source-evidence-nongarment5.json']
    before = {name: sha((ROOT / name).read_bytes()) for name in protected}
    assert before == protected
    for p in inputs: before[str(p.relative_to(ROOT)).replace('\\', '/')] = sha(p.read_bytes())
    # The D Coetzee URL alias is explicitly tied to the numeric profile in the same metadata record.
    aliases = {'dcoetzee': '29507259@n02'}
    corpus_features = {r['id']: features(r, evidence.get(r['id']), aliases) for r in catalogue}
    reserved_features = {r['id']: features(r, reserved_evidence if r['id'] == reserved_evidence['reservedId'] else None, aliases) for r in registry}
    identities = defaultdict(list)
    identity_rows = []
    for item_id in selected:
        f = corpus_features[item_id]; e = evidence[item_id]
        for account in f['accounts']: identities[account].append(item_id)
        identity_rows.append({'id': item_id, 'authorLabelUnchanged': records[item_id]['author'], 'observedAccountKeys': sorted(f['accounts']),
                              'displayNamesNotUniqueIdentities': sorted(f['names']), 'uploaderNotUsedAsAuthor': e.get('uploader'),
                              'source': records[item_id]['source'], 'provenanceMetadataUrl': e.get('metadataUrl') or e.get('source'),
                              'knownTransfer': records[item_id].get('sourceTransferEvidence'), 'reviewStatusUnchanged': False})
    within, reserve_hits, seen = [], [], set()
    for item_id in selected:
        a = corpus_features[item_id]
        for other, b in corpus_features.items():
            if other == item_id: continue
            pair = tuple(sorted((item_id, other)))
            if pair in seen: continue
            seen.add(pair); reasons = compare(a, b)
            if reasons: within.append({'a': item_id, 'b': other, 'reasons': reasons, 'alreadyKnownConstraint': records[item_id]['sourceConstraintGroup'] == records[other]['sourceConstraintGroup']})
        for other, b in reserved_features.items():
            reasons = compare(a, b)
            if reasons: reserve_hits.append({'candidateId': item_id, 'reservedId': other, 'reasons': reasons,
                                            'recommendation': 'proposed-isolation-from-development-and-fresh-blind; original records unchanged'})
    conflicts = [x for x in reserve_hits if any(r['kind'] in ('same-account-or-author-profile', 'exact-image-sha256', 'same-canonical-photo-reference') for r in x['reasons'])]
    implicated = sorted({x['candidateId'] for x in conflicts})
    assert len(implicated) == 3, 'Review unexpected source-conflict count before publishing'
    supplemental = read(ROOT / 'training/single-product-supplement-20261207/admitted-70-manifest.json')['items']
    sealed = read(ROOT / 'training/blindset-human-v1-20261207/manifest.json')['items']
    exposure = [{'candidateId': x, 'existingIntakeOrigin': originals[x].get('intakeOrigin'),
                 'matchingAdmitted70Ids': [r['id'] for r in supplemental if r['sha256'] == originals[x]['sha256']]} for x in implicated]
    pending = [
        {'id': 'reserved-author-conflict', 'affectedIds': implicated, 'evidence': 'TheUglySweaterShop與保留照片TheUglySweaterShop.com的原頁均指向Flickr帳號54115831@N07。',
         'nextAction': '依既定整個來源隔離規則提出隔離3張的修訂案，保留原始標註與原清單；不可只靠不同商品設計忽略同源。', 'status': 'pending-maintainer-isolation-decision'},
        {'id': 'historical-exposure-review', 'affectedIds': implicated, 'evidence': exposure,
         'nextAction': '3張已存在先前admitted-70訓練補圖，需另查當時來源隔離與實驗限制；本次不改歷史報告、不重算分數。', 'status': 'pending-provenance-review'},
        {'id': 'original-wikipedia-file-unresolved', 'affectedIds': ['commons-41765969'],
         'evidence': '已知英文維基轉入Commons，但Credit只提供站點與作者頁，沒有特定原始File頁或完整上傳紀錄。',
         'nextAction': '補原始檔案紀錄或保留無法核實的範圍；不可用共同en.wikipedia.org首頁認定照片相同。', 'status': 'pending-original-file-evidence'},
        {'id': 'possible-flickr-alias-not-established', 'affectedIds': ['commons-8293761'],
         'evidence': '檔名含mchangsp，原作者頁為95941063@N00；未把檔名片段自動當作已證實帳號別名。',
         'nextAction': '若要用mchangsp參與身分比對，先補帳號頁或明確對應證據。', 'status': 'pending-alias-evidence'},
        {'id': 'coverage-and-independent-signoff', 'affectedIds': selected,
         'evidence': '本次只使用既有清單欄位、已保存10筆原頁資料及1筆保留來源補查；未全面取得其他來源的作者／轉載中繼資料。',
         'nextAction': '對具體疑點補證並記錄查核範圍，維護者另行覆核；查無命中不代表絕對獨立。', 'status': 'pending-scope-review'}]
    kinds = lambda hits, kind: sum(any(r['kind'] == kind for r in x['reasons']) for x in hits)
    summary = {'targets': 10, 'catalogueRows': 63, 'reservedRows': 804, 'directedComparisonsWithoutSelf': 10*62+10*804,
               'observedAccountIdentityGroupsAmongTargets': len(identities), 'within63MatchingPairs': len(within),
               'confirmedKnownWithin63SourceGroups': sum(len(v) > 1 for v in identities.values()),
               'reservedMatchingPairs': len(reserve_hits), 'reservedSourceConflictCandidates': len(implicated),
               'exactImageMatchesReserved': kinds(reserve_hits, 'exact-image-sha256'),
               'samePhotoReferencesReserved': kinds(reserve_hits, 'same-canonical-photo-reference'),
               'existingPhashNearMatchesReservedAt12': kinds(reserve_hits, 'existing-phash-near-candidate'),
               'reservedFilePresentInSealed191': any(r['id'] == 'commons-148680043' for r in sealed),
               'reservedWithObservedAccountKey': sum(bool(x['accounts']) for x in reserved_features.values()),
               'reservedWithoutObservedAccountKey': sum(not x['accounts'] for x in reserved_features.values()),
               'catalogueWithObservedAccountKey': sum(bool(x['accounts']) for x in corpus_features.values()),
               'prospectiveCountsIfThreeIsolatedNotApplied': {'SingleGarment': 20, 'MultiGarment': 20, 'NonGarment': 20, 'total': 60},
               'inputSha256': sha(raw), 'registrySha256': sha(registry_file.read_bytes()),
               'automaticSignoff': False, 'formalSplitsWritten': False, 'modelExecuted': False, 'originalRecordsModified': False}
    def write(name, data): (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    write('summary.json', summary); write('identity-map-10.json', {'items': identity_rows, 'observedGroups': dict(identities), 'confirmedUrlAliasMap': aliases})
    write('relationships.json', {'within63': within, 'against804': reserve_hits, 'priorTrainingExposure': exposure,
                                  'rejectedWeakNameSignal': {'targetName': 'Douglas Whitaker', 'reservedId': 'commons-173301472', 'reservedName': 'Douglas Peacock', 'reason': 'Only first name overlaps; not an identity match.'}})
    write('pending-cases.json', pending)
    (OUT / 'requested-review-63-partial-10.json').write_bytes(raw)
    for name in ['source-evidence-5.json', 'source-evidence-nongarment5.json']:
        (OUT / name).write_bytes((BASE / name).read_bytes())
    lines=['# 已補證10筆 × 63筆／804筆來源交叉檢查\n\n',
           '**發現3張候選與保留來源同帳號的隔離衝突。** 原63筆JSON逐位元保留，沒有自動移除、簽認、改標、切分或跑模型。\n\n',
           '## 核對結果\n\n',
           f"10筆對其餘63筆及804筆保留來源，共{summary['directedComparisonsWithoutSelf']}次方向比對（排除自身）。依作者／來源帳號、正規化照片參照、SHA及既有64位元pHash數值檢查；沒有計算模型嵌入或執行推論。\n\n",
           '- 63筆內確認既有兩個同源群：Hornet Driver的2張、TheUglySweaterShop的3張，對應4組照片配對；不表示同一件實物。\n',
           '- 保留來源 `commons-148680043` 的Artist連結與原Flickr照片均指向帳號 `54115831@N07`，與3張TheUglySweaterShop候選相同；`.com from Fort Worth…` 與短名稱的差異使先前純文字比對漏掉這個關聯。\n',
           '- 對804筆沒有相同圖片SHA、相同照片參照或pHash≤12的命中；這不會抵銷同帳號的隔離衝突。\n\n',
           '## 需隔離覆核的3張\n\n']
    for x in implicated: lines.append('- '+x+'\n')
    lines += ['\n依已定整個來源隔離規則，這3張不宜繼續作開發或全新盲測候選；本報告只提出隔離建議，未改原始清單。若維護者批准隔離，訓練候選數量上限會變為60張（三類各20），仍不等於已可訓練。\n\n',
              '這3張也已出現在先前admitted-70補圖中。已識別的保留照片本身不在封存191張內，因此不能只憑本次命中宣稱先前191張分數已受污染；其他別名與歷史來源暴露仍需另查。舊報告及分數保持不變，網站v7未動。\n\n',
              '## 其他身分與轉載證據\n\n',
              'D Coetzee的Flickr網址別名dcoetzee由同一Commons記錄的作者頁連到29507259@N02；Marc Chang Sing Pang連到95941063@N00；Elisete Reis與Hannes Grobe／Hgrobe連到各自Commons作者頁；Douglas Whitaker連到英文維基作者頁。搬運上傳者與機器人沒有用來認定攝影者相同。\n\n',
              'Marc照片檔名的mchangsp只是待核別名，不自動映射；Douglas原英文維基特定檔案頁仍待補。Douglas Peacock與Douglas Whitaker只共用名字，不列身分命中。\n\n',
              '## 涵蓋範圍與待查\n\n',
              f"804筆中，有{summary['reservedWithObservedAccountKey']}筆在現有欄位或本輪補證中可見帳號／作者頁鍵，另{summary['reservedWithoutObservedAccountKey']}筆缺此鍵；其文字作者、網址及雜湊仍有比對，但不能視為別名已查清。63筆目前可見帳號／作者頁鍵{summary['catalogueWithObservedAccountKey']}筆。沒有全面網路反向搜圖，也未取得所有原作者頁資料。\n\n",
              '具體待查與下一步見 `pending-cases.json`：優先覆核3張的隔離提案及其歷史補圖用途，再處理特定原檔與別名證據。其餘一般未知可能性記為查核限制，不偽裝成已發現的重複照片。\n\n',
              '## 交接檔\n\n- `identity-map-10.json`：10筆身分對照、7個觀測帳號群及已知URL別名。\n- `relationships.json`：清單內與804筆命中、歷史補圖暴露及排除的弱名字線索。\n- `reserved-alias-evidence.json`：保留照片的原始Commons API證據。\n- `pending-cases.json`：具體待查／裁決事項。\n- `requested-review-63-partial-10.json`：原樣保留的完整63筆JSON，所有簽認與切分旗標不變。\n']
    (OUT / 'README.md').write_text(''.join(lines), encoding='utf-8')
    after = {name: sha((ROOT / name).read_bytes()) for name in before}
    assert after == before and (OUT / 'requested-review-63-partial-10.json').read_bytes() == raw
    write('integrity-check.json', {'protectedInputsChecked': len(before), 'allUnchanged': True, 'full63JsonByteIdentical': True, 'modelsImportedOrExecuted': False})
    print(json.dumps(summary, ensure_ascii=True))

if __name__ == '__main__': main()
