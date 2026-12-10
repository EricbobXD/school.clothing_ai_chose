# 授權範圍與第三方來源

根目錄MIT授權只涵蓋本專案作者有權授權的原創程式碼及說明。下列資產保留各自授權；MIT不覆蓋第三方照片、模型、字型、服務或既有資料。

| 資產 | 來源與版本 | 授權／處理方式 |
| --- | --- | --- |
| React／React DOM | 套件鎖檔 | MIT；依安裝套件授權 |
| TensorFlow.js | 4.22.0 | Apache-2.0；依安裝套件授權 |
| MediaPipe Tasks Vision | 0.10.35，`public/body-camera/vendor/` | Apache-2.0；保留未修改SDK與WASM、[授權全文](licenses/Apache-2.0.txt)及[來源聲明](public/body-camera/vendor/NOTICE.txt) |
| Pose Landmarker Lite | float16第1版，`public/body-camera/models/` | 官方BlazePose GHUM模型卡列Apache-2.0；[模型來源與SHA](public/body-camera/assets-manifest.json)及[模型卡](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) |
| 衣物v7權重 | `public/models/garment-v7/` | 不納入MIT額外授權；基礎模型及既有訓練資料權利未在此完整釐清，重用／商用須另核對原來源 |
| 公開覆核照片 | `public/emergency/review-11/photos/`、`questions/` | 每張依CC BY、CC BY-SA等原授權；作者、來源及版本見[署名表](public/emergency/review-11/ATTRIBUTION.csv)與[疑義清單](public/emergency/questions.json)；照片未修改 |
| 研究清單與訓練來源 | `public/emergency/evidence/`、本機`training/` | 各列來源及授權欄位為追溯資料，不是整包MIT再授權。公開可下載不等於無限制；原使用者照片不公開 |
| Noto字型 | Google Fonts遠端載入 | SIL Open Font License；[Noto CJK](https://github.com/notofonts/noto-cjk/blob/main/LICENSE) |
| 天氣資料 | [Open-Meteo](https://open-meteo.com/en/terms) | 依其資料授權及服務條款；本專案授權不改變API使用條件 |

其他開發依賴依 `package-lock.json` 固定版本及各套件LICENSE處理。Python參考工具的MediaPipe、NumPy、Pillow亦保留各自授權。

MediaPipe官方[程式授權](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE)及[Web API](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)可供核對。瀏覽器模型只用於姿態及人物遮罩，不是經驗證的衣物鬆緊或人體測量模型。

## 服飾參考照片

`public/style-references/`的五張原來源縮圖用於網站展示，按每張的CC0、公有領域、CC BY-SA 3.0或CC BY-SA 4.0授權，不由MIT覆蓋。作者、原檔、來源頁、授權連結與SHA保存在[署名清單](public/style-references/ATTRIBUTION.json)，畫面同步顯示署名。照片未換色、裁切或生成試穿；僅以CSS完整縮放顯示。這不是商品庫存或尺寸驗證。
