import copy, importlib.util, json, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];B=ROOT/'collaboration/group-batches-63-20261211'
spec=importlib.util.spec_from_file_location('validate_return',B/'validate-return.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ReturnTest(unittest.TestCase):
 def setUp(self):
  self.base=json.loads((B/'base-63.json').read_text('utf-8'));self.plan=json.loads((B/'batches.json').read_text('utf-8'));self.d=copy.deepcopy(self.base)
  self.id=self.plan['tasks'][0]['ids'][0];self.row=next(x for x in self.d['items'] if x['id']==self.id)
  self.row.update(groupEvidence='Synthetic validation fixture; unresolved links retained.',reviewedBy='test fixture',reviewedAt='2026-12-11T00:00:00Z')
  self.d['batchSubmission']={'batchId':'G01','baseSha256':self.plan['baseSha256'],'updatedIds':[self.id],'sourceHoldsUnchanged':True,'formalSplitsWritten':False}
 def errors(self):return m.validate(self.base,self.plan,self.d)
 def test_valid_partial(self):self.assertEqual(self.errors(),[])
 def test_outside_scope(self):
  row=next(x for x in self.d['items'] if x['id'] not in self.plan['tasks'][0]['ids']);row['groupEvidence']='changed outside assigned batch';self.assertTrue(any(x.startswith('outside-scope-change') for x in self.errors()))
 def test_original_label_protected(self):self.row['labelUnchanged']='NonGarment';self.assertTrue(any(x.startswith('protected-record-changed') for x in self.errors()))
 def test_no_premature_signoff(self):self.row['groupReviewComplete']=True;self.assertTrue(any(x.startswith('premature-signoff') for x in self.errors()))
 def test_cannot_fill_split(self):self.row['proposedSplit']='train';self.assertTrue(any(x.startswith('protected-record-changed') for x in self.errors()))
if __name__=='__main__':unittest.main()
