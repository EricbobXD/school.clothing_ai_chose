# T05 新60張開發候選：初檢及下一步

來源：Issue #6，https://github.com/EricbobXD/school.clothing_ai_chose/issues/6 。只取得開發閱圖包，沒有收到或打開另行封存的30張盲測。

## 初檢結果

- ZIP共64個檔案：60張閱圖副本、兩份清單、review.html及原圖還原程式。CRC、檔名安全性、閱圖副本SHA與影像解碼檢查通過。
- 分類三類各20張；單件五大類各4張。60筆均humanReviewed=false、split=null，approvedForTraining=false。
- 副本manifest與原圖source-manifest以ID及originalSha256對應一致。提交原圖大小合計155,505,487 bytes；本機尚未取得，原圖獨立驗證數為0。
- 依提交的原圖SHA、pHash及現有作者／來源欄位，與原63筆、804筆保留來源及1819筆已曝光SHA初比對，未見命中。pHash≤12的候選與包內近似候選亦為0。這只是提交值及已知欄位比對，不是原圖重算或完整作者別名證明。
- 附帶的restore-originals.mjs只作文字檢視，沒有執行。review.html靜態程式碼為本機標註與JSON匯出，尚未代替人工完成任何標註。

## 下一步

1. 先在開發資料內做獨立人工覆核：解壓目錄development-review/review.html，逐張確認單件／多件／非衣物，多件須核對兩個不同衣物主體。不要把AI預填當作人工完成。
2. 匯出T05-development-human-review.json，保留manifest.json的來源SHA與閱圖副本SHA。新格式不能直接送進舊版固定白名單匯入器；收到後需對照source-manifest.json把副本ID／SHA連回原圖，不能拿縮圖替代原圖。
3. 人工覆核後，由維護者用受控下載流程逐張核對60張原圖SHA與pHash，再補作者帳號、轉載與同物件群組。現在尚未確認全數原圖可重現。
4. 請30張盲測的保管者確認姓名／角色、保存位置、封存SHA，以及與開發資料整個作者／同款群組隔離的檢查摘要；只交摘要，暫不交圖或答案給調參者。提出評測計畫並鎖定後，才開啟盲測。
5. 原63筆與其3張同保留帳號的隔離提案保持獨立；新60張先作獨立候選版本，不自動合併、替換或重訓。

原始63筆、封存191張與v7不變；本輪沒有切分、模型推論或訓練。新盲測封存SHA目前僅為交件者聲明，因未取得封存包而未自行驗證。
