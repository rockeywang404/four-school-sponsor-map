# v0.3.0 資料模型與遷移

## 既有 Route Schema 不變

| 欄位 | 意義 |
| --- | --- |
| id | 路線 UUID、唯一；Firestore doc ID |
| schoolId | first / second / wenhua / girls |
| name / date / notes | 路線名稱、YYYY-MM-DD 日期、備註 |
| points | 有序 Waypoint[]：id、lat、lng |
| segments | 有序 Segment[]：id、from、to、mode、geometry、distanceMeters |
| version | 正式書寫版本，從 1 開始；新增草稿為 0 |
| status | active / deleted |
| createdAt / updatedAt | ISO UTC 時間戳 |

起點／終點由 points 首尾推導，不另重複儲存；區段順序由陣列位置決定，路段 mode = manual / walking / gap；距離來源由 mode 取得，手動是估計、walking 是 API 回報（null 表示未知）。gap 必須無幾何、無距離，刪除區間不自動連接。路線可能混合不同 mode，避免誤標整條路線為道路貼合。備註不得輸入個資。

Fundraising: schoolId、target、raised、version、updatedAt。未設定時各校預設 60,000 元 / 0 元；version 0 為未建立的預設值，正式資料自 1 開始。目標須為正整數（零目標在計算層安全處理但不能存入）；已募得可為零。

## 本機遷移

- 舊 key: four-schools-v1（routes）, four-schools-funds-v1（funds）。
- 新 key: four-schools-v3，結構 {routes, funds}。只有不存在新版時才讀取兩個舊 key，驗證後以單次提交寫入新 key；舊 key 留作升級前快照。不雙向同步，因此降級後只看到舊版資料。
- 同一瀏覽器、同一 origin 且原儲存仍可存取時自動升級；不同網址或瀏覽器的儲存彼此隔離。初始資料優先尋找既有 v3 或 v1 儲存來源；若曾分散在不同 backend，並非自動合併所有副本，請先匯出並檢查。
- JSON 解析失敗及無效資料會阻擋讀寫而不是默默初始化。必要時先備份瀏覽器原資料再人工修復。
- Web Locks 支援時跨同源分頁序列化; 不支援則僅保證同 JS context。localStorage 限額、清除瀏覽器資料及無痕模式仍可能造成資料遺失。若無持久儲存，UI 標示暫存。
- 草稿使用 four-schools-drafts-v1，含 id、route、mode、savedAt；每次修改獨立存檔，恢復時給新草稿 ID，避免兩分頁寫入相同草稿槽。Undo 歷史只保留於當前界面。

## 備份與合併
- v2 格式：{schemaVersion:2, exportedAt, routes, funds}。含 tombstone，包含四校統計預設值，不含草稿、歷史版本子集合或憑證。
- v1 格式：{schemaVersion:1, exportedAt, routes}，兼容讀取，統計維持原值。
- 整份驗證後預覽、提交時再次檢查；新 ID 合併保存且版本從 1 開始、保留建立時間；相同 ID 內容相同跳過、內容衝突亦跳過，沒有覆蓋模式。若資料已被刪除，同 ID 匯入不會復活。
- 匯入上限 10 MB；雲端單次 50 路線、4 MB，以 transaction 原子合併。雲端備份的兩個集合為分開讀取，非跨集合瞬間的一致性快照。
- 系統未提供帳號／角色管理；Firebase 的匿名技術認證不是身分驗證。匿名使用者可讀取軟刪除資料及復原，版本交易只防止意外覆蓋，不阻止有意修改或大量寫入。

## 正式雲端資料遷移
1. 先由現有預覽網址匯出完整 JSON。
2. 設定新 Firebase 專案，跑 Emulator Rules／交易測試後才部署。
3. 於新 GitHub Pages 網址確認雲端模式，再從資料管理匯入並檢查預覽。
4. 僅匯入認可的正式路線與金額；衝突先處理，不依賴覆蓋操作。
5. 雙裝置驗證即時同步，保留原備份。

## v0.4.0 Emulator 隔離

模擬器使用固定 demo 專案，文件路徑與版本交易沿用現有資料模型。瀏覽器草稿儲存在獨立的 `four-schools-emulator-drafts-v1`。Firestore 規則檢查頂層欄位、陣列長度、金額、版本和原子歷史快照。應用程式驗證逐點座標、路段拓撲與幾何。公開匿名模式允許其他匿名使用者提交符合規則的修改，巢狀幾何也無法完整由 Rules 驗證，正式公開前須確定編輯者授權與可信的寫入驗證方式。

## v0.4.0 第二階段存取限制

- Firebase 路線與招商統計的讀寫都需要背景匿名認證。軟刪除文件仍可用於復原與完整備份；歷史子集合僅管理者可讀取。
- Rules 檢查頂層欄位、版本、安全整數範圍、陣列數量及首尾途經點與路段。應用程式保留所有幾何資料與 700,000 bytes JSON 的驗證；Firestore 平台文件大小上限為 1 MiB。
- Local、Emulator、Cloud 的草稿隔離，Cloud 另外依 project ID 隔離。跨模式搬移以經審核的備份為入口。
