# 定期穿搭消息

入口：`#news`，桌面工作區導覽與手機側邊選單的「穿搭消息」。底部三項主導覽保留原結構。

- 穿搭：FashionBeans RSS，挑選衣物／穿法相關短標題。
- 時尚：Vogue RSS，挑選時尚與系列相關短標題。
- 天氣：中央氣象署警報特報RSS原標題，只作定期閱讀入口；不是即時警報服務，超過24小時不展示。

僅儲存短標題、來源、發布時間與原文URL，不抓文章全文或圖片，不連動推薦、不使用模型翻譯或生成摘要。各來源保留官方原文；本頁不是購買推薦。

氣象署RSS使用說明：https://www.cwa.gov.tw/V8/C/S/eservice/rss.html 。本非商業學校網站只呈現原標題、標明中央氣象署並連回原站，不解析成穿搭規則或其他衍生產品。

## 排程

`.github/workflows/refresh-news.yml` 每週一UTC 01:00（台灣09:00）執行，也可由Actions手動Run workflow。GitHub排程可能延遲，長期無活動的公開儲存庫排程可能被平台停用；頁面標示快照時間、來源最後成功時間及超過一週提示。

`python3 tools/refresh-news.py` 用三個RSS產生 `public/news/data.json`；個別來源失敗時保留原發布時間與舊內容、記錄失敗，不假稱來源讀取成功。頁面排除過時氣象項目，其他新聞以30天為展示範圍。全部來源失敗也發布失敗狀態，讓使用者可見。

更新workflow用GITHUB_TOKEN提交新聞快照。GitHub不會因其push再次啟動一般push workflow，所以明確dispatch Pages部署；只允許最後提交內容恰為新聞快照、且提交標題符合時走news_refresh免模型路徑。說明：https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow 。不需要新增私人Token。

使用者按「重新載入」只讀最新靜態快照，沒有跨來源CORS或即時爬文。RSS來源故障會顯示在頁面；可點原站查閱。

驗證：`python3 -m unittest discover -s tools -p test_news_feed.py`、`python3 tools/refresh-news.py --validate`、`npm run test:ui:no-model`。所有測試不執行模型。
