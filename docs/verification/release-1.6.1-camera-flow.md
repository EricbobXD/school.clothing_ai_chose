# 1.6.1：鏡頭到配色完整流程自動驗收

使用者選擇先做自動測試；本輪沒有開啟私人鏡頭或真人站姿驗收，沒有重訓或更換模型。

## 分開報告兩種證據

1. **實際WASM模型**：載入現有Pose Landmarker Lite，以空白、官方pose.jpg與pose_model.png執行實際推論。結果依序為no_person（0點）、not_front（33點）、occluded（33點），未保存參考。兩張人物素材本身不是本工具要求的正面站直、手臂離腰姿勢，這是拒判流程煙霧測試，不是身形準確率評估。
2. **正向完整鏈路**：以鏡頭與模型替身串接真實的兩個瀏覽器分頁：個人設定開工具→六張穩定結果→明確套用→storage事件同步→選色系→探索生成→圖片篩選→重新整理回看。390px與1280px均覆蓋；另外測試未確認不保存、儲存失敗及重試。

## 修正

- 參考照片先過品項、近似色系及明度門檻，再選最近者；藍灰不使用卡其，黑灰不使用深藍，深淺差距過大時明示缺圖。顏色是既有圖庫的人工近似標記，並非從鏡頭量測或精準色差鑑定。
- 不用未驗證的通用褲子充當寬鬆／高腰等明確版型；裙、靴、正式鞋、防水、保暖等圖庫無對應品項時保留缺圖說明。
- 明確暗黑意圖優先黑灰深色層次，不被預設身形色群蓋過；保留本次覆寫於歷史，長期個人色系不變；否定暗黑不會觸發。
- 後鏡頭預覽與骨架取消鏡像，前鏡頭維持鏡像。手機套用按鈕可換行，主要鏡頭控制項至少44px高。完成分析後收起手機空預覽並聚焦結果；重新分析恢復預覽。
- 個人設定儲存錯誤在重試成功後清除。

## 自動檢查入口

- `npm test`：204項純規則與資料測試。
- `npm run test:ui:no-model`：6項瀏覽器案例，含手機／桌面跨頁完整鏈路與儲存故障。
- `npx playwright test --config playwright.no-model-release.config.js`：正式子路徑的配色、照片、保存及鏡頭入口。
- 實際模型測試須明確設定`RUN_CAMERA_MODEL=1`後執行`e2e/camera-model-auto.spec.js`，且先下載下列素材到`.tmp/camera-auto-fixtures/`；預設CI不執行這項實際推論。測試圖片不提交、不加入任何訓練或盲測。

素材：[MediaPipe pose.jpg](https://storage.googleapis.com/mediapipe-assets/pose.jpg)、[官方示範pose_model.png](https://github.com/google-ai-edge/mediapipe-samples-web/blob/main/public/pose_model.png)。實際結果與素材雜湊另見camera-model-smoke-20261211.json。

本輪沒有調整姿態拒判門檻，也沒有為了讓示範圖通過而放寬條件。真人正向流程、實際iOS／Android鏡頭／鍵盤與辨識準確度仍待另行驗收。手機尺寸模擬不等於實機測試。舊穿搭紀錄保留當時色群，沒有批次改寫。
