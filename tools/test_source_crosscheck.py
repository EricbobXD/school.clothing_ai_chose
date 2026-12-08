"""Pure metadata checks, no model or image inference."""
import importlib.util
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('source_crosscheck',ROOT/'tools/crosscheck-source-links.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class SourceCrosscheck(unittest.TestCase):
    def test_brand_name_suffix_does_not_hide_same_account(self):
        a=module.features({'id':'a','artist':'TheUglySweaterShop','source':'https://www.flickr.com/photos/54115831@N07/8119823941'})
        b=module.features({'id':'b','artist':'TheUglySweaterShop.com from Fort Worth, TX, USA'}, {'artistLinks':['https://www.flickr.com/people/54115831@N07']})
        reasons=module.compare(a,b)
        self.assertIn('same-account-or-author-profile',{r['kind'] for r in reasons})
        self.assertNotIn('same-display-name-candidate',{r['kind'] for r in reasons})
    def test_canonical_profile_and_known_flickr_alias(self):
        a,_=module.url_keys('//commons.wikimedia.org/w/index.php?title=User:Hornet_Driver&amp;action=edit&amp;redlink=1')
        b,_=module.url_keys('https://commons.wikimedia.org/wiki/User:Hornet_Driver')
        self.assertEqual(a,b)
        a,r=module.url_keys('https://www.flickr.com/photos/dcoetzee/3545071396/',{'dcoetzee':'29507259@n02'})
        self.assertIn('flickr:account:29507259@n02',a);self.assertIn('flickr:photo:3545071396',r)
    def test_shared_uploader_license_and_batch_api_are_not_identity(self):
        evidence={'uploader':'SomeBot','metadataUrl':'https://commons.wikimedia.org/w/api.php?pageids=1|2','licenseUrl':'https://creativecommons.org/licenses/by/2.0'}
        a=module.features({'id':'a','artist':'Author A'},evidence);b=module.features({'id':'b','artist':'Author B'},evidence)
        self.assertEqual(module.compare(a,b),[])
        self.assertEqual(module.url_keys('https://en.wikipedia.org/'),(set(),set()))
    def test_thumbnail_and_original_share_file_reference(self):
        _,a=module.url_keys('https://upload.wikimedia.org/wikipedia/commons/b/b2/A_file.jpg?utm_source=x')
        _,b=module.url_keys('https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/A_file.jpg/960px-A_file.jpg?utm_source=y')
        self.assertEqual(a,b)
    def test_first_name_only_is_not_match(self):
        a=module.features({'id':'a','artist':'Douglas Whitaker'});b=module.features({'id':'b','artist':'Photo credited to Douglas Peacock'})
        self.assertEqual(module.compare(a,b),[])
    def test_actual_report_flags_source_overlap_without_signoff(self):
        root=ROOT/'collaboration/submissions/codex-source-review/crosscheck10-20261209'
        result=json.loads((root/'summary.json').read_text('utf-8'))
        self.assertEqual(result['reservedSourceConflictCandidates'],3);self.assertEqual(result['exactImageMatchesReserved'],0)
        self.assertFalse(result['automaticSignoff']);self.assertFalse(result['formalSplitsWritten']);self.assertFalse(result['modelExecuted'])
        submitted=(root/'requested-review-63-partial-10.json').read_bytes()
        previous=(ROOT/'collaboration/submissions/codex-source-review/nongarment5-20261209/requested-review-63-partial-10.json').read_bytes()
        self.assertEqual(submitted,previous)

if __name__=='__main__':unittest.main()
