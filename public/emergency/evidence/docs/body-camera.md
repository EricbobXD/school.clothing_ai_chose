# 鏡頭比例參考（瀏覽器試驗版）

## 使用者：直接開網站

1. 到「個人設定 → 鏡頭比例參考」，或[直接開啟工具](https://ericbobxd.github.io/school.clothing_ai_chose/body-camera/index.html)。不需安裝Python或其他環境。
2. 穿可看清輪廓的合身衣褲，選擇衣物狀態；寬鬆／長裙或不確定時先不分析，不必脫衣。
3. 按開始，瀏覽器才下載約17 MB的模型及WASM，接著請求鏡頭。首次等待依網路與裝置而異，失敗可重試。
4. 正面站直、頭頂與鞋底完整入鏡，鏡頭約腰高並保持水平，手臂稍離身體。無人、多人、遮擋、模糊或輪廓疑慮會提示調整。
5. 六張連續穩定畫面後提供粗略穿法並關閉鏡頭，可自行下載文字JSON。關頁、切到背景或按關閉也會停止鏡頭與背景Worker。

請用支援鏡頭、WebAssembly、Worker、OffscreenCanvas及ImageBitmap的新版瀏覽器。使用HTTPS或localhost；手機開內網HTTP網址通常不能請求鏡頭。舊裝置或不支援的瀏覽器仍可手動選偏好，不會假裝分析成功。真實iOS／Android相容性尚待實機驗收。

## 資料與能力範圍

- 影像在瀏覽器的背景Worker處理，沒有影像上傳API，不保存原圖，也不加入訓練；文字結果只在使用者按下載時產生檔案。
- Pose Landmarker Lite提供關節與人物遮罩，粗略穿法來自輪廓規則。它不具經驗證的自動合身分類能力：先由使用者確認衣物，再做輪廓疑慮攔截，仍可能誤擋或漏擋。
- 二維可見上身／髖部輪廓會受衣服、站姿、鏡頭、背景與透視影響；閾值是試驗規則，並非人體統計或醫學標準。
- 不估算性別、體重、BMI、體脂、腰圍或健康；不提供精準尺碼，不自動貼身材標籤，不自動更改網站偏好。
- 模型可能漏檢第二個人；規則與空白影像測試不代表真人身形估計準確率。無法判斷時可以直接停止並手動選擇穿法。

## 開發與固定資產

- 瀏覽器套件：`@mediapipe/tasks-vision@0.10.35`，SDK及WASM自同站提供，免外部CDN。
- 模型：Pose Landmarker Lite float16第1版，SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`。瀏覽器載入時核對SHA。
- [資產清單](../public/body-camera/assets-manifest.json)、[授權與來源](../THIRD_PARTY_NOTICES.md)、[官方Web API](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)。
- `node tools/prepare-browser-pose-assets.mjs` 可由鎖檔套件及已核對的模型重建資產清單；不會偷偷更新模型。

## 選用：Python參考工具

一般使用者不需執行此段。開發者若要比較Python參考規則，可使用Python 3.10–3.12：

```powershell
python -m venv .venv-body
.venv-body\Scripts\python.exe -m pip install -r tools/body-camera-requirements.txt
.venv-body\Scripts\python.exe tools/body_camera.py --download-model
.venv-body\Scripts\python.exe tools/body_camera.py
```

此參考服務只綁定localhost，保留原本Python介面與HTTP測試；網站本身不依賴此服務。macOS／Linux將執行檔改為 `.venv-body/bin/python`。

```sh
python -m unittest discover -s tools -p test_body_camera.py
npx playwright test e2e/body-camera.spec.js
```

衣物分類仍使用v7，沒有因加入姿態模型而更換衣物分類權重。
