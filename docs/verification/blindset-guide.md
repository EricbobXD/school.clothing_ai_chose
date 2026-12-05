# 新來源盲測與拒判資料準備

目前沒有可宣稱獨立的新盲測集；既有 train/test 不重新命名當作新資料。模型暫維持 v7，不以未知標註自動重訓。

複製 `blindset-template.json`，每張加入一筆：

```json
{"relativePath":"photos/example.jpg","expected":"Top","targetCount":1,"sourceGroup":"product-or-capture-001","source":"自己拍攝／來源說明","reviewed":true}
```

`expected` 支援 Top、Bottom、Outer、Shoes、Accessory、NonGarment、MultiGarment。單品類別 targetCount 必須為 1；非衣物為 0；多件照至少 2。`sourceGroup` 將同商品不同角度、同次拍攝連拍與近似裁切歸為同一組。標註需人工確認，不能直接採模型答案。

先收一小批各類約 20 張作探索性測試，非準確率保證。非衣物含空背景、家具、人物非服裝主體；多件含平鋪整套、衣架多件、多人照。主類各涵蓋平拍、吊掛、穿著、雜亂背景；優先加入易被誤判成配件的上衣。

這批保留封存，不用來調整模型、門檻或配色規則。用另一組開發／驗證資料做調整，最後只在封存盲測上比較新版與 v7。相同來源組不得跨訓練、驗證、盲測。原圖／裁切／近似商品還需人工去重，hash 相異不代表來源獨立。

真正驗收需要逐類精確率／召回、混淆矩陣、非衣物／多件照的錯收與拒判率，以及網站實際前處理的一致性。沒有拒判資料前，不宣稱能可靠判斷是否為單件衣物。
