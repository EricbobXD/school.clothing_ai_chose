"""Only grouping-validation tests; does not import ML runtimes."""
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('group_audit', ROOT / 'tools/audit-group-review-63.py')
module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)

class GroupAudit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.baseline = json.loads((ROOT / 'collaboration/group-review-63-20261209/groups-63.json').read_text('utf-8'))
        raw = (ROOT / 'training/input-suitability-labelled-78022c6a25bb/catalogue.json').read_bytes()
        cls.catalogue = json.loads(raw); cls.sha = hashlib.sha256(raw).hexdigest()
    def check(self, review): return module.audit(review, self.catalogue, self.baseline, self.sha)
    def test_draft_is_structurally_valid_but_not_group_reviewed(self):
        result = self.check(copy.deepcopy(self.baseline))
        self.assertEqual(result['counts']['structuralConflicts'], 0)
        self.assertEqual(result['counts']['pendingItems'], 63)
        self.assertEqual(result['counts']['fullyReviewedConstraintGroups'], 0)
        self.assertEqual([r['knownSourceConstraintGroupsProvisional'] for r in result['perClass'].values()], [20,20,20])
        self.assertFalse(result['readyForFormalSplit'])
    def test_tampered_identity_label_sha_or_split_rejected(self):
        for key,value,code in [('imageSha256','0'*64,'image-sha-changed'),('labelUnchanged','NonGarment','label-changed'),('proposedSplit','train','split-assigned')]:
            review=copy.deepcopy(self.baseline);review['items'][0][key]=value
            self.assertIn(code,{x['code'] for x in self.check(review)['conflicts']})
        review=copy.deepcopy(self.baseline);review['items'][-1]=copy.deepcopy(review['items'][0])
        codes={x['code'] for x in self.check(review)['conflicts']}
        self.assertTrue({'duplicate-id','missing-id'}<=codes)
    def test_same_source_cannot_be_separated(self):
        review=copy.deepcopy(self.baseline)
        row=next(r for r in review['items'] if r['id']=='commons-24979262')
        row['sourceConstraintGroup']='different-source'
        self.assertIn('known-source-group-separated',{x['code'] for x in self.check(review)['conflicts']})
    def test_flags_alone_do_not_approve_and_bad_types_fail_closed(self):
        review=copy.deepcopy(self.baseline)
        for row in review['items']:row['groupReviewComplete']=True
        self.assertEqual(self.check(review)['counts']['fullyReviewedConstraintGroups'],0)
        review['items'][0]['sourceConstraintGroup']={'bad':'type'}
        self.assertTrue(self.check(review)['conflicts'])
        self.assertIn('invalid-items-array',{x['code'] for x in self.check({'items':'wrong'})['conflicts']})
    def test_completed_evidence_is_counted_without_writing_partitions(self):
        review=copy.deepcopy(self.baseline)
        for row in review['items']:
            row.update(groupReviewComplete=True,pendingChecks=[],confirmedSameProductGroup=row['provisionalContentGroup'],reviewedBy='test-reviewer',groupEvidence='Synthetic test evidence; not a real review.')
        result=self.check(review)
        self.assertEqual(result['counts']['fullyReviewedConstraintGroups'],60)
        self.assertFalse(result['readyForFormalSplit']);self.assertFalse(result['splitsWritten'])
        self.assertTrue(all(r['proposedSplit'] is None for r in review['items']))

if __name__=='__main__':unittest.main()
