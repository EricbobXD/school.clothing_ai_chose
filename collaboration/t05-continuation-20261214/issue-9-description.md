任務 ID：T05 · P0（新 60 張開發候選：先交 10 張進度）
負責人：王奐詠
狀態：處理中

## 結果

**本次簽認 10 筆（覆核者：王奐詠）**
- SingleGarment 3：commons-99442553（鞋）、commons-2080263（上衣）、commons-72528019（外套）
- MultiGarment 4：
  - commons-30465107：酒紅色白色心形上衣／紅色裙子（修正 AI 預填的「白點」）
  - commons-51158255：紅色帽子／深色淺卡其色圖案外套（修正 AI 預填的「白點連帽外套」）
  - commons-109495941：淺綠色棒球帽／淺卡其色印字 T 恤（修正 AI 預填的顏色）
  - commons-61803092：左上方黑白細條紋上衣／中央一雙黑白拼色球鞋
- NonGarment 3：commons-127203566、commons-173475463、commons-110882541
- 其餘 50 筆保持 humanReviewed=false。覆核者已逐張看過全部 60 張，但依任務只簽認這 10 筆；另有 60 筆全勾的版本，維護者需要時再提供。

**多件判定原則**：每張都指出兩件獨立衣物的位置和外觀；吊牌、衣架、袖子不另算一件，同一雙鞋算一件。

**格式驗證（已通過）**
- purpose：human-input-suitability-review；source：manifest.json
- sourceManifestSha256：cb057db2e4c822ee66b8ce273571a97221b9573910831dc10309e52f3f25d011，與網站上 manifest.json 實際計算的 SHA 一致
- 60 筆 ID 不重複；ID 順序、閱圖副本 SHA、分類都和 manifest 一致
- 簽認配額：單件 3／多件 4／非衣物 3
- 60 筆的分類都沒有改動，只修正 3 張多件照的主體描述
- 匯出檔 SHA256：7f566ebf7ae800810abed79f1fcc7f244c06a95fa38823de81c60650ca10e1d6
- 未自動匯入，也未核准訓練

**未執行（不屬於本次範圍）**
- 60 張原圖的受控取得、originalSha256 核對、pHash 重算，以及作者／同款隔離：需由維護者處理。目前原圖獨立驗證仍是 0 張。
- 30 張新盲測的保管摘要（保管者、存放位置、封存 SHA a4979723…、隔離摘要）：需由保管者提供。本次沒有接收或開啟盲測包。

## 附件

[T05-development-human-review.json.zip](https://github.com/user-attachments/files/36289619/T05-development-human-review.json.zip)

T05-development-human-review.json（完整 60 筆，其中 10 筆簽認）
未覆寫封存標註，未附私人照片或衣櫥備份。