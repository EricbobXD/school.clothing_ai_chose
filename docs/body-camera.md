# 本機鏡頭比例參考（試驗版）

這是獨立 Python 工具，不是衣物分類 v7 的替代模型。姿態模型提供關節與人物遮罩，實驗規則再檢查入鏡、站姿及可見衣物輪廓，產生可自行選用的穿搭方向。

## 啟動

建議 64 位元 Windows／macOS Apple Silicon／Linux x86-64、Python 3.10–3.12。使用電腦上的 Chrome 或 Edge；目前僅綁定 localhost，不開放內網遠端鏡頭。

```powershell
python -m venv .venv-body
.venv-body\Scripts\activate
python -m pip install -r tools/body-camera-requirements.txt
python tools/body_camera.py --download-model
python tools/body_camera.py
```

macOS／Linux 的啟用環境指令為 `source .venv-body/bin/activate`。開啟 <http://127.0.0.1:8765>，確認衣物狀態後按「開始檢查」。終端機 Ctrl+C 可結束；頁面關閉鏡頭、完成分析或切到背景時也會停止取像。

GitHub Pages 只能顯示操作說明，不能執行 `.py`。網站個人設定中的入口會帶到說明頁；真正分析需在自己的電腦啟動本機工具。不會把鏡頭照片送至 GitHub Pages。

## 拍攝與回饋

1. 單人正面站直，鏡頭約腰高且水平，頭頂、雙手與鞋底都留在畫面內。
2. 穿能看清輪廓的合身衣褲，手臂稍離腰側；不必脫衣。寬鬆外層、長裙或不確定時選對應項目，不給身形結論。
3. 人物約佔畫面高度六至九成；避免背光、模糊及複雜背景。
4. 需要六張連續穩定且通過檢查的畫面；失敗即清除累積，不拼接不同站姿或不同分頁的人。
5. 完成後自動關閉鏡頭，顯示「可見上半身較寬／下半身較寬／上下較接近」的參考與穿法。可以下載只含文字及比例參考的 JSON，自行選擇網站偏好，不自動改寫設定。

## 能力與限制

- MediaPipe Pose Landmarker Lite 偵測最多兩個姿態、33 個關節及人物遮罩；偵測到多人、低可見度、人物貼邊、側身、歪身、手臂遮擋、屈膝、距離或光線不佳時提示調整。漏檢第二個人仍可能發生。
- 衣物合身程度不能由姿態骨架可靠判定。先由使用者確認，再以輪廓相對骨架過寬的規則補充攔截；這不是已訓練／經驗證的衣物鬆緊分類器，可能誤擋或漏擋。
- 使用二維上身／髖部的可見橫向輪廓與腿／軀幹投影。閾值是試驗規則，不是人體統計百分位或醫學標準。衣物、相機高度、透視、姿態及背景均會改變數字。
- 不估算性別、體重、BMI、體脂、腰圍或健康，不自動貼梨形／蘋果形等身材標籤。不能用這個工具購買精準尺碼。
- 不提供腰身是否明顯的判斷；肩髖輪廓不等於腰臀圍。所有建議均可忽略，並非要求矯正身體。
- 原圖僅在記憶體中供本機即時推論，不寫入照片、不用於訓練、不發送到網站。只有使用者自行下載文字建議才會產生結果檔。第三方執行庫行為見官方隱私說明。

## 模型來源與重現

- 固定 `mediapipe==0.10.32`，Pose Landmarker Lite float16 第 1 版。
- [官方模型與 Python API 說明](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Python)。
- [模型下載](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task)。下載後 SHA-256 必須為 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`，否則不保存／不載入。
- 模型位於忽略版控的 `.tmp/body-camera-models/`，不把第三方大檔或個人影像混入網站訓練。

```powershell
python -m unittest discover -s tools -p test_body_camera.py
# 不開鏡頭的單張推論（僅供自己的本機測試）
python tools/body_camera.py --check-image 路徑.jpg --clothing close
```

網站衣物模型仍維持 v7。本工具尚需不同身形、衣物與裝置的真人實測；規則測試與空白影像拒判不能代表身形估計準確率。
