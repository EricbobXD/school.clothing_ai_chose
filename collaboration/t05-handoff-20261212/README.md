# T05 交件工具

開啟 `index.html`，選擇一項接手。線上位置：`emergency/T05/handoff/`。

- **續評50張**：原10筆已驗收唯讀，無須重做。填覆核者代號，逐張核對，分批匯出 `T05-development-human-review.json`；每份都是完整60筆。切換「已驗收10筆」可檢視原成果。
- **原圖核實回報**：匯出 `T05-original-verification.json`，填實測SHA、pHash工具與作者／同款查核；無法取得則如實填寫，不把閱圖副本算原圖。
- **盲測保管摘要**：由保管者填受限保存描述、存取控制、封存SHA及群組隔離摘要，匯出 `T05-blind-custody-summary.json`。不交照片、答案、封存包或私密連結。

三份JSON附回 [Issue #9](https://github.com/EricbobXD/school.clothing_ai_chose/issues/9)，註明本批完成哪些ID或哪份摘要。可先交部分進度；暫存只是瀏覽器草稿，請另行匯出保存。匯入同版回交檔可續接，但會取代目前草稿，先備份，勿直接覆蓋隊友成果。

原人工回交與manifest未修改。來源SHA見 `handoff.json`。回報僅供維護者驗收，不自動合併資料、不切分、不推論、不重訓。原60張原圖與30張盲測的獨立核實仍待執行。

設計參考：[clothes-rec](https://github.com/audreyhywang/clothes-rec) 衣櫥頁的集中主操作與圖片卡片分組；採用概念，自行實作，未複製其程式碼或素材。本批不擴大修改推薦功能。
