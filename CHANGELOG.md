# Changelog

## 0.4.0 — 第四階段（公開測試準備）
- 整理公開 Git 歷史的作者及提交者資訊，保留各階段內容及 v0.3.0 版本標籤。
- 完善 GitHub Actions／Pages、真機驗收與 Firestore 緊急停止寫入指南。
- 調整無 ORS 啟動測試，在 GitHub Actions 的 Ubuntu runner 上停用測試用 Vite 伺服器的背景依賴掃描。

## 0.4.0 — 第三階段（手動繪製 MVP）
- 僅顯示手動繪製，距離標為依座標估算。暫停 ORS 與 Cloudflare Worker 的執行及環境設定。
- 既有道路幾何保留於顯示、備份與匯入。手動編輯會先就受影響的舊道路幾何提示確認。
- 更新 GitHub Pages 手動 workflow，預設驗證建置；明確勾選才部署 dist-cloud。
- 新增手動編輯、舊道路相容與建置隔離測試，重跑真實 Firebase 及 RWD 驗收。

## 0.4.0 — 第二階段（Firebase 雲端驗收）
- Local 與 Emulator 不載入正式 Firebase 設定，Cloud 使用明確指令與獨立輸出目錄，App Check 除錯限本機和獨立專案。
- Firestore 讀寫均要求背景匿名認證，強化欄位、版本和路線端點規則，增補離線及驗證測試。
- 確認 Spark、Firestore Standard 與 asia-east1，部署 Rules 與 Indexes，通過雙瀏覽器及真實 SDK 驗收並清理測試資料。

## 0.4.0 — 第一階段
- 建立 Auth 與 Firestore 的本機 demo 專案，加入獨立開發入口及草稿空間。
- 加入 Rules Unit Testing 與 Firebase SDK 整合測試，涵蓋匿名認證、版本交易、軟刪除與復原、招商金額、拒絕不合規寫入及備份合併。
- 強化路線識別碼、名稱與時間戳格式的規則，納入 Emulator 與 Worker 的本機檔案忽略規則。
- 將 Firebase Firestore 傳遞使用的 @grpc/grpc-js 鎖定為含修補的 1.13.6，保留 Firebase 11 SDK。

## 0.3.0 — 2026-12-17
### 新增
- 獨立本機草稿自動儲存、恢復／捨棄／延後處理，可同時保留多筆草稿。
- 資料管理：完整 JSON 匯出、v1/v2 匯入預覽、不覆蓋合併、軟刪除路線復原。
- 版本衝突明確提示；路線可明確捨棄草稿載入最新版或另存新 ID，統計可載入最新版本。
- RWD 開發驗收頁，手機虛擬 viewport 高度、safe area、小螢幕容器及表單強化。

### 修正
- 本機正式資料合併為一個版本化資料集合，舊 key 保留；讀／寫失敗不再默默退化成空資料或成功。
- 所有路線與統計交易共享版本檢查；同分頁同步 gate、同源 Web Locks（支援時）；Firebase adapter 使用 transaction。
- 刪除/復原只改狀態、版本及更新時間，保留先前路線；過期編輯不能讓已刪除路線靜默復活。
- 途經點、日期、版本、狀態、ID、路段模式、距離、缺口、手動幾何及步行端點驗證，拒絕無效資料。
- 計算中禁止重複操作，晚到的幾何結果須和原始草稿一致才可套用；路線模式可明確改為手動。
- 未儲存路線切換統計時提示；統計取消髒表單時提示；離頁提示為瀏覽器最佳努力。

### 測試
- 19 項基準測試 → 45 項通過；production build 通過。
- 桌面 Chrome 驗證草稿恢復、儲存、軟刪除復原、兩分頁版本衝突。
- 8 種 CSS viewport × 3 個主要畫面無水平溢出。
- Firebase、ORS、GitHub Pages 與 iPhone/Android 真機仍待驗收。

## 0.2.0
- 手機底部操作面板改善、途經點拖曳排序、自動命名、儲存 fallback、獨立四校招商統計。
## 0.1.0
- 四校互動地圖、手動路線、區段刪除、圖層、路線管理及外部服務整合骨架。
