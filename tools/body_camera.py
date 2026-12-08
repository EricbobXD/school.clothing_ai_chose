"""Local-only camera assistant. Run --download-model once, then open localhost.

Images remain in RAM. This server never writes or forwards camera frames.
"""
import argparse
import hashlib
import io
import json
import secrets
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from body_camera_rules import assess, summarize, VERSION

ROOT=Path(__file__).resolve().parents[1]
WEB=ROOT/'public/body-camera'
MODEL_URL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
MODEL_SHA='59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'
DEFAULT_MODEL=ROOT/'.tmp/body-camera-models/pose_landmarker_lite.task'
MAX_FRAME_BYTES=1_500_000

def verify_model(path):
    return path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==MODEL_SHA

def download_model(path):
    if verify_model(path):return
    path.parent.mkdir(parents=True,exist_ok=True)
    with urllib.request.urlopen(MODEL_URL,timeout=60) as response:
        raw=response.read(12_000_001)
    if hashlib.sha256(raw).hexdigest()!=MODEL_SHA:
        raise RuntimeError('Official model checksum did not match; nothing saved.')
    path.write_bytes(raw)

class Analyzer:
    def __init__(self,model):
        import mediapipe as mp
        import numpy as np
        from PIL import Image
        self.mp=mp;self.np=np;self.Image=Image
        self.pose=mp.tasks.vision.PoseLandmarker.create_from_options(mp.tasks.vision.PoseLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),
            running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=2,
            min_pose_detection_confidence=.6,min_pose_presence_confidence=.65,
            output_segmentation_masks=True))
        self.lock=threading.Lock()

    def analyze(self,raw,clothing):
        np=self.np
        with self.Image.open(io.BytesIO(raw)) as im:
            if im.format not in ('JPEG','PNG') or im.width>1920 or im.height>1920 or min(im.size)<160:
                raise ValueError('請傳送 160–1920 像素的 JPEG／PNG 畫面。')
            rgb=np.asarray(im.convert('RGB'))
        h,w=rgb.shape[:2]
        with self.lock:
            result=self.pose.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB,data=rgb))
            mask=np.array(result.segmentation_masks[0].numpy_view(),copy=True) if result.segmentation_masks else None
        points=[[dict(x=p.x*w/h,screen_x=p.x,y=p.y,z=p.z*w/h,visibility=p.visibility,presence=p.presence) for p in pose] for pose in result.pose_landmarks]
        silhouette=None
        if len(points)==1 and mask is not None:
            binary=mask>.65;ys,xs=np.where(binary)
            if len(xs):
                p=points[0];sy=(p[11]['y']+p[12]['y'])/2;hy=(p[23]['y']+p[24]['y'])/2
                center=(p[23]['screen_x']+p[24]['screen_x'])/2
                def central_span(y):
                    spans=[]
                    for offset in [-.008,0,.008]:
                        row=binary[min(h-1,max(0,int((y+offset)*h)))];cx=min(w-1,max(0,int(center*w)))
                        if not row[cx]:continue
                        left=cx;right=cx
                        while left>0 and row[left-1]:left-=1
                        while right<w-1 and row[right+1]:right+=1
                        spans.append((right-left+1)/h)
                    return float(np.median(spans)) if spans else 0
                silhouette=dict(left=float(xs.min()/w),right=float(xs.max()/w),top=float(ys.min()/h),bottom=float(ys.max()/h),
                    upper=central_span(sy+(hy-sy)*.25),hip=central_span(hy+.02))
        gray=rgb.mean(axis=2).astype(float);g=gray[1:-1,1:-1]
        lap=gray[:-2,1:-1]+gray[2:,1:-1]+gray[1:-1,:-2]+gray[1:-1,2:]-4*g
        return assess(points,silhouette,clothing=clothing,sharpness=float(lap.var()),brightness=float(gray.mean()))

    def close(self):self.pose.close()

class Server(ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,address,analyzer):
        self.analyzer=analyzer;self.token=secrets.token_urlsafe(32)
        self.samples=[];self.last=0;self.session=None;self.state_lock=threading.Lock()
        super().__init__(address,Handler)

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup();self.connection.settimeout(15)
    def log_message(self,*args):pass
    def reply(self,status,data,ctype='application/json; charset=utf-8'):
        raw=json.dumps(data,ensure_ascii=False).encode() if isinstance(data,dict) else data
        self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(raw)))
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'")
        self.send_header('Permissions-Policy','camera=(self), microphone=()')
        self.end_headers();self.wfile.write(raw)

    def allowed(self):
        port=self.server.server_port
        return self.headers.get('Host') in (f'127.0.0.1:{port}',f'localhost:{port}')

    def do_GET(self):
        if not self.allowed():return self.reply(403,{'message':'Local host required.'})
        if self.path=='/api/health':return self.reply(200,{'ready':True,'token':self.server.token,'version':VERSION})
        routes={'/':('legacy-index.html','text/html; charset=utf-8'),'/index.html':('legacy-index.html','text/html; charset=utf-8'),'/camera.css':('camera.css','text/css; charset=utf-8'),'/camera.js':('legacy-camera.js','text/javascript; charset=utf-8')}
        route=routes.get(self.path)
        if not route:return self.reply(404,{'message':'Not found.'})
        return self.reply(200,(WEB/route[0]).read_bytes(),route[1])

    def do_POST(self):
        origin=self.headers.get('Origin');port=self.server.server_port
        if not self.allowed() or origin not in (f'http://127.0.0.1:{port}',f'http://localhost:{port}') or not secrets.compare_digest(self.headers.get('X-Camera-Token',''),self.server.token):
            return self.reply(403,{'message':'請從本機工具頁面操作。'})
        session=self.headers.get('X-Camera-Session','')
        if not 8<=len(session)<=80:return self.reply(400,{'message':'請重新開始本次分析。'})
        if self.path=='/api/reset':
            with self.server.state_lock:self.server.samples=[];self.server.session=session;self.server.last=0
            return self.reply(200,{'ok':True})
        if self.path!='/api/frame':return self.reply(404,{'message':'Not found.'})
        if self.headers.get('Content-Type')!='image/jpeg':return self.reply(415,{'message':'需要 JPEG 畫面。'})
        try:length=int(self.headers.get('Content-Length','0'))
        except ValueError:return self.reply(400,{'message':'畫面大小無效。'})
        if not 0<length<=MAX_FRAME_BYTES:return self.reply(413,{'message':'畫面過大，請降低解析度。'})
        with self.server.state_lock:
            now=time.monotonic()
            if self.server.session!=session:return self.reply(409,{'message':'另一個分頁已開始分析，請重新開始。'})
            if now-self.server.last<.35:return self.reply(429,{'message':'請稍候再分析下一張畫面。'})
            if now-self.server.last>3:self.server.samples=[]
            self.server.last=now
            try:result=self.server.analyzer.analyze(self.rfile.read(length),self.headers.get('X-Clothing-Fit','unknown'))
            except (ValueError,OSError):
                self.server.samples=[];return self.reply(400,{'message':'畫面無法讀取，請重新開啟鏡頭。'})
            except Exception:
                self.server.samples=[];return self.reply(500,{'message':'本機推論失敗，請重試或重新啟動 Python 工具。'})
            if result['status']=='sample':
                self.server.samples.append(result);self.server.samples=self.server.samples[-6:]
                result['progress']=len(self.server.samples)
                if len(self.server.samples)==6:
                    final=summarize(self.server.samples)
                    if final['status']=='complete':result=final
                    else:self.server.samples=[];result=final
            else:self.server.samples=[];result['progress']=0
        return self.reply(200,result)

def main():
    parser=argparse.ArgumentParser(description='本機全身輪廓與穿搭參考工具；不儲存鏡頭影像。')
    parser.add_argument('--download-model',action='store_true',help='下載並核對官方模型後結束')
    parser.add_argument('--model',type=Path,default=DEFAULT_MODEL)
    parser.add_argument('--port',type=int,default=8765)
    parser.add_argument('--check-image',type=Path,help='離線檢查一張照片，不開鏡頭')
    parser.add_argument('--clothing',choices=['close','loose','unknown'],default='unknown')
    args=parser.parse_args()
    if args.download_model:
        download_model(args.model);print('Model SHA-256 verified.');return
    if not verify_model(args.model):parser.error('請先執行 python tools/body_camera.py --download-model')
    try:analyzer=Analyzer(args.model)
    except ImportError:parser.error('請先執行 pip install -r tools/body-camera-requirements.txt')
    try:
        if args.check_image:
            print(json.dumps(analyzer.analyze(args.check_image.read_bytes(),args.clothing),ensure_ascii=False));return
        server=Server(('127.0.0.1',args.port),analyzer)
        print(f'Open http://127.0.0.1:{args.port} | Ctrl+C stops the local tool.',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
        finally:server.server_close()
    finally:analyzer.close()

if __name__=='__main__':main()
