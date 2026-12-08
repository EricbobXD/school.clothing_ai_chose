# 新來源盲測與拒判資料準備

目前新照片為 0；下載的 train 1,977 張、test 101 張皆曾用於訓練或評測，僅作既有回歸。網站仍使用 v7。本批只凍結模型、建立評測工具，沒有重訓或調整網站門檻。

2026-12-07 補充：已另收集 528 張公開候選，尚未完成正式盲測標註與同款分組，因此上方的 0 指正式盲測清單。照片、初篩數量與缺額見 [公開照片收集批次](public-photo-collection-20261207.md)。

## 先準備照片

1. 將新來源原圖放入 `training/blindset-v1/photos/`；不要從 train/test 撥圖。先收五種衣物各約 30 張，非衣物與多件照各約 20 張，合計約 190 張作先導評估。每類盡量涵蓋至少 4 個獨立來源／拍攝群組。小樣本只能發現問題，不能證明可靠。預設 40% 校準、60% 保留測試，仍須檢查切分後每類校準正例至少 10 張；未達標會保留 manualOnly。
2. 五類是 Top、Bottom、Outer、Shoes、Accessory。每類涵蓋平拍、吊掛、穿著與複雜背景。優先補不同來源上衣；穿著照只在單一目標明確時標單品，整套多目標標 MultiGarment。
3. 非衣物標 NonGarment，targetCount 0；單品 targetCount 1；MultiGarment 至少 2。不要把無法確定的照片猜成正確答案，先留在待審資料夾。
4. 人工檢查同款、不同角度、裁切、連拍與商品頁來源。`sourceGroup` 是不能拆開的來源／拍攝群組；`productGroups` 可另外串起跨來源同款，多件照列出所有已知商品群組。與舊訓練資料的近似圖及同款也要人工排除，SHA 不同不代表獨立。
5. 按群組分成 calibration 與 holdout，各類與情境盡量平衡。同款不得跨集合；holdout 不拿來補訓練或選門檻。來源少時寧可繼續補量，勿隨機按照片拆分。

複製本目錄 `blindset-template.json` 到上述資料夾的 `manifest.json`，每張加入：

```json
{"id":"new-top-001","relativePath":"photos/top-001.jpg","expected":"Top","targetCount":1,"source":"新拍攝或來源網址","sourceGroup":"capture-001","productGroups":["product-001"],"split":"holdout","conditions":["worn","complexBackground"],"reviewed":true}
```

conditions 支援 flat、hanging、worn、complexBackground、nonGarment、multiGarment。完整人工核對後才設 `groupReviewComplete: true`。目前空清單故意不能通過驗收。

## 執行順序

在專案根目錄執行，Node 依賴沿用 package-lock；本機 Chromium 需可供 Playwright 啟動：

```powershell
node tools/blindset.mjs freeze
node tools/blindset.mjs inventory
node tools/blindset.mjs audit training/blindset-v1/manifest.json
node tools/blindset.mjs seal training/blindset-v1/manifest.json
node tools/run-blind-evaluation.mjs training/blindset-v1/manifest.json --split calibration --out training/blindset-v1/v7-calibration.json
node tools/blindset.mjs fit-policy training/blindset-v1/v7-calibration.json training/blindset-v1/candidate-policy.json
node tools/run-blind-evaluation.mjs training/blindset-v1/manifest.json --split holdout --out training/blindset-v1/v7-holdout.json
node tools/run-blind-evaluation.mjs training/blindset-v1/manifest.json --split holdout --policy training/blindset-v1/candidate-policy.json --out training/blindset-v1/candidate-holdout.json
node tools/blindset.mjs compare training/blindset-v1/v7-holdout.json training/blindset-v1/candidate-holdout.json training/blindset-v1/comparison.json
```

seal 後修改照片或標註會被攔截；需另建版本重新核對。候選模型可加 `--model 路徑`，仍須相同五類與前處理；先替該模型重新產生 calibration 報告與門檻，不能沿用另一模型的門檻。

同款群組核對完成、但尚未決定 split 時，可先產生切分草案：

```powershell
node tools/blindset.mjs plan-split training/blindset-v1/manifest.json training/blindset-v1/proposed-manifest.json 0.4 blindset-v1
```

工具將 sourceGroup 與 productGroups 的傳遞關係合併為不可拆分群組，盡量平衡類別與拍攝情境，輸出各集合缺少類別的警告。它不會覆寫原標註、不會拆分已封存資料，也不能判斷兩張照片是否實際同款。人工檢查草案與來源後，才採用並 audit／seal；草案中的 groupReviewComplete 不會自動變成 true。

## 如何讀結果與決策

報告包含各類 support、precision、recall、原始 top1 指標、7×6 混淆矩陣（含 Reject）、各情境結果、非衣物／多件錯收率與拒判率、acceptedAccuracy、coverage 及 garmentCoverage。沒有樣本的指標是 null，不能當 0% 或 100%。非衣物被接受會降低該類 precision 和 acceptedAccuracy。

v7 的 accept 只是「提供待確認候選」，不是自動確認；目前沒有拒判門檻。候選門檻僅由 calibration 選擇，少於每類 10 個正例或無足夠可信候選時採 manualOnly。校準集達到 90% 是探索目標，並非對新資料的保證。holdout 同時看正確率、可辨識比例與逐類結果，不能只提高拒判率就宣布改善。

- 類別混淆且來源不平衡：補資料、檢查標註；不要直接降低門檻。
- 排名常正確但錯收高：評估逐類門檻；在測試前約定可接受的 coverage 與錯收率。
- 多件／非衣物仍高信心錯收：五類模型可能需要獨立目標檢查或拒判模型，僅調 softmax 門檻可能不夠。
- 只有在同一封存評測、相同前處理下改善，才另開部署批次。看過結果再調整後，此 holdout 已成回歸集，下次需新盲測。

## 本批驗證

2026-12-07：使用者確認沒有其他新來源照片；真實盲測集仍為 0 張。既有 train 1,977 張、test 101 張不轉作新盲測。

189 項單元測試通過，包含同款傳遞分組、可重現切分及拒判標註一致性。兩張合成 fixture 已重新實際通過凍結 v7 的瀏覽器推論流程，報告明確標為 pipeline-smoke，禁止作盲測比較或門檻訓練。合成圖結果不能代表真實準確度。尚無真實盲測數據，未校準新門檻、重新訓練或修改網站模型與使用者衣櫥。

凍結雜湊見 `frozen-v7.json`，資料現況見 `blindset-status.json`；模型與原圖快照位於忽略版控的 training，需另保留本機備份。工具不會上傳照片。
