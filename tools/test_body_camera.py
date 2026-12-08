import copy
import json
import threading
import unittest
import urllib.request
import urllib.error
import io
import importlib.util
from body_camera_rules import assess, summarize
from body_camera import Server
from body_camera import Analyzer, DEFAULT_MODEL

def fixture():
    p=[dict(x=.5,y=.12,z=0,visibility=.99,presence=.99) for _ in range(33)]
    for i,x,y in [(11,.38,.23),(12,.62,.23),(13,.3,.37),(14,.7,.37),(15,.25,.52),(16,.75,.52),(23,.42,.49),(24,.58,.49),(25,.425,.69),(26,.575,.69),(27,.43,.88),(28,.57,.88),(29,.43,.90),(30,.57,.90),(31,.42,.92),(32,.58,.92)]:p[i].update(x=x,y=y)
    s=dict(left=.2,right=.8,top=.07,bottom=.94,upper=.26,hip=.27)
    return p,s

class Rules(unittest.TestCase):
    def check(self,p=None,s=None,**kwargs):
        fp,fs=fixture();return assess([p or fp],s or fs,clothing=kwargs.pop('clothing','close'),**kwargs)
    def test_no_or_multiple_people(self):
        p,s=fixture();self.assertEqual(assess([],s)['code'],'no_person');self.assertEqual(assess([p,p],s)['code'],'multiple_people')
    def test_full_body_and_occlusion(self):
        p,s=fixture();s['bottom']=.99;self.assertEqual(self.check(p,s)['code'],'cropped')
        p[28]['visibility']=.2;self.assertEqual(self.check(p)['code'],'occluded')
    def test_require_clothing_confirmation(self):
        for value in ['unknown','loose']:self.assertEqual(self.check(clothing=value)['code'],'clothing')
    def test_detect_large_clothing_outline(self):
        p,s=fixture();s['hip']=.45;self.assertEqual(self.check(p,s)['code'],'clothing_outline')
    def test_sideways_tilt_and_arms(self):
        p,s=fixture();p[11]['z']=.3;self.assertEqual(self.check(p)['code'],'not_front')
        p,s=fixture();p[11]['y']+=.05;self.assertEqual(self.check(p)['code'],'tilted')
        p,s=fixture();p[15]['x']=.45;self.assertEqual(self.check(p)['code'],'arms')
    def test_dark_and_blur(self):
        self.assertEqual(self.check(brightness=10)['code'],'image_quality');self.assertEqual(self.check(sharpness=2)['code'],'image_quality')
    def test_invalid_numeric(self):
        p,s=fixture();p[23]['x']=float('nan');self.assertEqual(self.check(p)['code'],'invalid_pose')
    def test_stability_and_advice(self):
        row=self.check();self.assertEqual(row['status'],'sample')
        self.assertEqual(summarize([row]*5)['code'],'insufficient')
        done=summarize([row]*6);self.assertEqual(done['status'],'complete');self.assertIn('非體脂',done['basis'])
        unstable=copy.deepcopy(row);unstable['metrics']['outlineRatio']+=.2
        self.assertEqual(summarize([row]*5+[unstable])['code'],'unstable')
        for upper,expected in [(.32,'平衡肩線'),(.24,'自然')]:
            p,s=fixture();s['upper']=upper;s['hip']=.3 if upper==.24 else .27
            self.assertEqual(summarize([self.check(p,s)]*6)['suggestedPreference'],expected)

class HTTP(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        class FakeAnalyzer:
            def analyze(self,raw,clothing):return {'status':'adjust','code':'no_person','message':'找不到完整人物。'}
        cls.server=Server(('127.0.0.1',0),FakeAnalyzer());cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start();cls.base=f'http://127.0.0.1:{cls.server.server_port}'
    @classmethod
    def tearDownClass(cls):cls.server.shutdown();cls.server.server_close();cls.thread.join()
    def request(self,path,data=None,headers=None):
        return urllib.request.urlopen(urllib.request.Request(self.base+path,data=data,headers=headers or {}),timeout=3)
    def test_health_headers_and_routes(self):
        with self.request('/api/health') as r:
            self.assertEqual(r.headers['Cache-Control'],'no-store');self.assertEqual(json.load(r)['token'],self.server.token)
        with self.assertRaises(urllib.error.HTTPError) as e:self.request('/../../README.md')
        self.assertEqual(e.exception.code,404)
    def test_reject_remote_and_no_token(self):
        for headers in [{'Host':'attacker.example'},{'Origin':'https://attacker.example'},{'Origin':self.base}]:
            with self.assertRaises(urllib.error.HTTPError) as e:self.request('/api/reset',b'',headers)
            self.assertEqual(e.exception.code,403)
    def test_reset_session_and_payload_limit(self):
        headers={'Origin':self.base,'X-Camera-Token':self.server.token,'X-Camera-Session':'test-session','Content-Type':'image/jpeg'}
        with self.request('/api/reset',b'',headers) as r:self.assertTrue(json.load(r)['ok'])
        with self.request('/api/frame',b'fake-test-jpeg',headers) as r:self.assertEqual(json.load(r)['code'],'no_person')
        headers['X-Camera-Session']='different-session'
        with self.assertRaises(urllib.error.HTTPError) as e:self.request('/api/frame',b'frame',headers)
        self.assertEqual(e.exception.code,409)
        headers['X-Camera-Session']='test-session'
        headers['Content-Length']='1500001'
        with self.assertRaises(urllib.error.HTTPError) as e:self.request('/api/frame',b'x',headers)
        self.assertEqual(e.exception.code,413)

class RealInference(unittest.TestCase):
    @unittest.skipUnless(DEFAULT_MODEL.exists() and importlib.util.find_spec('mediapipe'), 'Local model and MediaPipe required')
    def test_real_model_and_http_reject_blank_frame(self):
        from PIL import Image
        analyzer=Analyzer(DEFAULT_MODEL)
        server=Server(('127.0.0.1',0),analyzer)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            base=f'http://127.0.0.1:{server.server_port}'
            headers={'Origin':base,'X-Camera-Token':server.token,'X-Camera-Session':'real-model-smoke','Content-Type':'image/jpeg'}
            urllib.request.urlopen(urllib.request.Request(base+'/api/reset',data=b'',headers=headers),timeout=5).close()
            raw=io.BytesIO();Image.new('RGB',(480,640),'white').save(raw,format='JPEG')
            with urllib.request.urlopen(urllib.request.Request(base+'/api/frame',data=raw.getvalue(),headers=headers),timeout=15) as response:
                result=json.load(response)
            self.assertEqual(result['status'],'adjust');self.assertEqual(result['code'],'no_person')
        finally:
            server.shutdown();server.server_close();thread.join();analyzer.close()

if __name__=='__main__':unittest.main()
