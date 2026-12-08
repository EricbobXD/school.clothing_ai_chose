# 三張補充決議已確認（2026-12-08）

使用者明確回覆「確認以上決議」，確認：排除 `commons-70089086`、`commons-12130294`，`commons-10701367` 改為單件。原始匯出檔的未確認旗標保持不變，另保存對話確認證據與衍生確認檔，再通過相同匯入驗證，沒有放寬未完成資料的檢查。

合併原 48 張後，目前人工確認可用 **49 張：SingleGarment 23、MultiGarment 6、NonGarment 20**。本次兩張排除與先前九張排除分別保留，不恢復排除照片。三張補充已無待補主體證據。

新資料目錄：`training/input-suitability-labelled-9f15e96c9d2f/`，保存合併後 catalogue、統計、排除決議與原確認檔。原始匯出及對話確認證據：`training/input-suitability-evidence-repair-v1/chat-confirmation-20261208/`。

所有 49 張已通過人工確認狀態、照片 SHA、主體數／類別、有效多件證據、唯一識別與保留資料／作者排除檢查。仍未切分 train／validation／calibration，`approvedForTraining=false`。多件照距每類 20 張的標註試做目標尚缺 **14 張**；目前不足以建立可靠的獨立訓練、驗證與校準。

未重訓、未推論，網站維持 v7。此前兩張受保護襯衫的標註疑義是另一組問題，本次三張決議不會自動改動那些封存答案。
