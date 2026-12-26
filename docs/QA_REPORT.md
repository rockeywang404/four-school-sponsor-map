# v0.3.0 QA 與部署驗收

日期：2026-12-17

## 自動化
基準：19/19；完成後：45/45。使用 Node 24、npm test (node --experimental-strip-types --test tests/*.test.ts)。
- routes.test.ts：既有途經點、拖曳、區間刪除及拓撲。
- fundraising.test.ts：預設金額、剩餘、達成率、超額與非法輸入。
- browserStorage.test.ts：瀏覽器拒絕儲存初始化後的暫存模式。
- migration.test.ts：舊版 key 遷移、損毀資料拒絕讀取、多草稿、恢復後獨立 ID。
- persistence.test.ts：日期／ID／模式／距離、同 ID 重複建立、版本競爭、刪除復原、寫入失敗、v1/v2 備份、不覆蓋匯入與原子失敗、統計衝突與非同步結果擋回。

測試包含純邏輯及注入記憶體 adapter／模擬 browser storage；不等同真實 Firebase、IndexedDB 所有故障情境或外部路線 API 驗收。Undo 快照與過期路線結果測試驗證資料行為，非完整瀏覽器自動化。
Production build：通過（TypeScript + Vite）；bundle >500 KB 警告保留。

## 桌面 Chrome 真實本機預覽
- 地圖正常顯示四校與圖磚。
- 建立三點路線，切換招商統計前顯示保留草稿確認，返回地圖三點仍在。
- 重新整理出現未完成草稿，恢復三點與距離，成功儲存。
- 整條刪除確認，地圖及列表消失；資料管理可以復原，再次出現。
- 兩分頁同時編輯，分頁 B 先存，分頁 A 後存被拒絕，名稱輸入仍保留；確認載入新版後取得 B 的內容。
- 清理本機 QA 路線／草稿。測試 tombstone 僅存在開發預覽 browser origin；正式網站沒有內建示範路線。
- 備份格式/匯入合併由自動化資料層驗證；手機檔案下載、檔案選擇及實際匯入待驗收。

## RWD
測試工具：tests/manual/rwd-preview.html（僅 npm run dev 可用）。

| CSS 寬度 | 地圖 | 招商統計 | 路線編輯（初始空草稿） |
|---|---|---|---|
| 320 | PASS | PASS | PASS |
| 360 | PASS | PASS | PASS |
| 390 | PASS | PASS | PASS |
| 412 | PASS | PASS | PASS |
| 430 | PASS | PASS | PASS |
| 768 | PASS | PASS | PASS |
| 1024 | PASS | PASS | PASS |
| 1440 | PASS | PASS | PASS |

同源 iframe 高度 844px，掃描主要容器的 scrollWidth/clientWidth 及 document 寬度，容忍 2px。這不代表所有排版、手機鍵盤、瀏海、實際觸控或長清單／特殊金額均已驗證。需 Android/iOS 實機及橫向驗收。

## 手機操作驗收清單
1. 開啟原預覽網址，確認四校、地圖、統計及資料管理。
2. 新增路線，點三個途經點；上拉面板、拖曳排序、取消前查看確認。
3. 不儲存直接切統計，確認提示，返回後草稿存在。
4. 重整頁面，選恢復草稿、確認三點、儲存；重整再次查看正式路線。
5. 編輯路線、刪除區段、撤銷；取消或確認存檔。
6. 刪除整條路線，資料管理→復原，確認原路線回到列表。
7. 資料管理→匯出完整備份，確認 JSON 可下載；再匯入同一份，應提示重複而不新增或覆蓋。
8. 招商統計修改測試金額，確認進度、負數／非法輸入拒絕，取消修改有警告；測試後還原真實金額。
9. 鍵盤開啟、直橫向切換，確認儲存／取消可觸及，面板及地圖可捲動。
10. 記錄手機型號、瀏覽器、問題操作步驟。

## v0.4 正式前阻擋項
- 實際 Firebase 專案、匿名認證、App Check、Rules 測試（不存在文件 create、更新版本、軟刪除、復原、歷史快照、非法資料、直接 SDK 寫入）、跨裝置即時同步及 offline error。
- 公開匿名寫入風險：Rules 不會確認學生身分，亦無法完整迴圈驗證 geometries 陣列；版本控制不等於權限管理。若需阻擋濫用，考慮可信 API、共享授權或服務端限流；監控配額及成本，定期備份。
- ORS Worker 真實步行路線、配額、錯誤、超時、金鑰保護及服務條款；手動畫線仍為非道路貼合模式。
- GitHub Pages workflow 實際部署，Android／iPhone 真機、下載/匯入、鍵盤、不同網路，更新後資料遷移測試。
- 暫未提供跨儲存的路段 Undo UI、任意幾何位置切割、永久刪除、店家管理或登入權限系統。

## v0.4.0 第一階段遷移驗收（2026-12-18）

- 檢查專案目錄、相符的 package.json / npm v3 lockfile、README、變更紀錄、資料模型、QA 紀錄、Firestore Rules／索引、Cloudflare Worker 及 GitHub Pages workflow。保留既有的 Cloudflare 與 GitHub 設定。
- Windows 使用 Node.js 22.15.0 LTS、npm 10.9.2、Git 2.49.0.windows.1。預設 Java 為 17.0.12，Emulator 使用已安裝的 Java 25 LTS。Firebase CLI 16.0.0、Rules Unit Testing 4.0.1 安裝於專案開發依賴。
- v0.3.0 的 `npm ci`、45/45 測試與 production build 通過，匯入原始碼建立本機提交 `997a0f3` 與標籤 `v0.3.0`。v0.4.0 原有單元測試 45/45，production build 通過。主 JS 由 932.51 kB 至 933.61 kB，兩版均有 Vite 大於 500 kB 的警告；正式輸出未包含 Emulator demo 設定。
- 桌面瀏覽器在 `127.0.0.1:5173` 驗證四校地圖與圖磚、兩點手動路線儲存及重整保留、軟刪除與復原、招商金額 9,000 元和正確的 15%／51,000 元剩餘金額、資料管理入口。操作期間 Console 無錯誤或警告。使用本機 QA 資料，金額已還原，測試路線已軟刪除。
- 原始碼與設定檔的常見憑證格式掃描無命中。確認本機環境變數、Wrangler 秘密檔、私鑰與 Firebase 匯出目錄命中 Git 忽略規則。`npm audit --omit=dev` 從 4 筆高風險套件報告降為 0。Firebase CLI 開發依賴樹仍有 7 筆中度套件報告。
- 正式 Firebase、App Check 執行、手機真機、ORS 實際路由、GitHub Pages 上架留待後續。公開匿名編輯依然允許跨匿名帳號修改，規則無法完整檢查巢狀幾何。

### 本機 Firebase Emulator

- Firebase CLI 啟動 Firestore Emulator 1.23.0（8080）與 Authentication Emulator（9099），程序使用固定 demo 專案及本機 loopback。下載檔以官方 SHA-256 核對。
- `npm run test:emulator` 通過 11 項案例。兩位獨立的 Auth Emulator 匿名客戶端實際讀寫、訂閱新增／軟刪除／復原、並行編輯只接受一筆。路線前版快照與更新原子提交，備份合併維持不覆蓋，招商金額更新與過期版本拒絕通過。
- Rules Unit Testing 驗證未登入寫入、錯誤欄位、非法金額、跳版、履歷單獨寫入或不符、永久刪除和狀態轉換時夾帶編輯皆遭拒。
- 並行測試發現 Firestore 可能先回報權限拒絕。資料層從伺服器確認版本確實改變時回傳版本衝突，保留既有 UI 的衝突及草稿流程。
- 桌面瀏覽器在 `127.0.0.1:5174` 驗證 Emulator 模式標示、兩點路線儲存與重整讀取、軟刪除、復原和招商金額更新。測試金額 9,000 元顯示達成率 15%／剩餘 51,000 元，操作期間 Console 無錯誤或警告。

## v0.4.0 第二階段本機驗收

- 建立第一階段檢查點 `64f3fff` 前重跑 45 項單元測試、11 項 Emulator 測試及 production build，全部通過。基準標籤 `v0.3.0` 保留在 `997a0f3`。
- 第二階段 45/45 單元及 13/13 Emulator 測試通過。包含背景匿名讀取、未認證或不同 provider 拒絕、規則欄位與版本限制、即時訂閱、交易、備份與 SDK 斷線時拒絕伺服器備份。
- 使用假設定驗證 Local、Emulator、Cloud 及 App Check 除錯模式隔離，並檢查建置輸出。一般 production build 維持 Vite 大型 bundle 警告。
- 正式 Firebase Rules 與 Indexes 已部署，真實雲端驗收與清理已完成。兩個瀏覽器、斷線重連及真實 SDK 的結果見 CLOUD_QA.md。
- 取得實際 Firebase Web 設定後，重新驗證 45/45 單元及 13/13 Emulator 測試。Local 與 Cloud build 均成功，主 JS 分別為 659.23 kB 及 931.72 kB。兩者均保留 Vite 大型 bundle 警告。

## v0.4.0 第三階段驗收

| 項目 | 9d00f1e 基準 | 手動繪製 MVP |
| --- | --- | --- |
| Node | 45/45 | 49/49（保留原有 45 項） |
| Firebase Emulator | 13/13 | 13/13 |
| Local build 主 JS | 659.23 kB | 656.72 kB |
| Cloud build 主 JS | 931.72 kB | 929.25 kB |

乾淨目錄的 `npm ci` 成功。兩種建置均成功，保留 Vite 大於 500 kB 的 chunk 警告。以舊 Worker URL 哨兵重跑 Local／Cloud 建置，產物無該 URL、ORS adapter、ORS 網域或路由環境變數。自動化另驗證未提供 ORS 時兩種模式的啟動模組可載入，原有 Worker 與 adapter 保留。

| 瀏覽器模擬 CSS viewport | 地圖 | 招商統計 | 路線編輯 | 編輯可視高度縮至 440px |
| --- | --- | --- | --- | --- |
| 320px | PASS | PASS | PASS | PASS |
| 360px | PASS | PASS | PASS | PASS |
| 390px | PASS | PASS | PASS | PASS |
| 412px | PASS | PASS | PASS | PASS |
| 430px | PASS | PASS | PASS | PASS |
| 768px | PASS | PASS | PASS | PASS |
| 1024px | PASS | PASS | PASS | PASS |
| 1440px | PASS | PASS | PASS | PASS |

- 同源 iframe 實測 32 組主要容器，水平溢出容忍 2px。440px 高度模擬鍵盤佔位，確認表單仍可捲動、儲存按鈕可達及少於兩點時顯示錯誤。安全區域 CSS 保留；桌面瀏覽器未驗證實機瀏海、iOS／Android 螢幕鍵盤、觸控與旋轉。
- 瀏覽器完成四點手動繪製、上拉面板、調整標記與拖曳排序、刪點與撤銷、區間刪除留下缺口、清除與撤銷、新分頁復原草稿、儲存及重整。手動路線列表及表單標示估算距離。兩分頁提交過期版本時保留草稿並顯示載入最新版。
- 瀏覽器匯入合成舊道路備份，顯示並保留原幾何。拖曳既有道路端點會提示，取消恢復原位，接受後撤銷可復原舊幾何。完整 JSON 下載成功，重複匯入預覽顯示跳過。測試資料僅留在當次本機預覽瀏覽器及匯出檔。
- 從 `/four-school-sponsor-map/` 載入 Cloud production 預覽，JS 與 CSS 回傳正確內容類型及 HTTP 200，Leaflet 圖磚、縮放及背景匿名 Firebase 讀取正常。未執行 GitHub Actions 或公開 Pages 部署。
- 真實 Firebase 回歸測試與精確清理見 CLOUD_QA.md。Firestore Rules、Indexes 及 App Check enforcement 未變更。Android/iPhone 實機、實際 Pages 網址及 App Check 兼容性仍待驗收。

## 第四階段公開測試準備

- 完整檢查可發布的 Git 歷史與檔案。原有提交身分已用經確認的 GitHub noreply 身分統一。檔案樹、提交訊息、時間與階段順序逐筆比對一致。v0.3.0 指向對應基準提交。原始歷史備份與 SHA 對照存放在本機，未加入 repository。
- 檔案掃描未命中常見金鑰格式，未發現使用者目錄絕對路徑或上傳的正式資料。文件內有可攜性說明用的 Windows JDK 安裝路徑，測試案例使用合成 fixture。檢查環境檔、Firebase 匯出、除錯資料與建置輸出都由 Git 忽略。
- 歷史整理前後均重跑 49 項 Node 及 13 項 Emulator 測試，Local 與 Cloud production build 通過。兩種建置仍有 Vite 大型 chunk 警告，Cloud 使用相對子目錄資產。
- 已核對清理後的 main 與 v0.3.0 標籤，設定四項 Firebase Web SDK Repository Variables 與 GitHub Actions Pages Source。首次 `publish=false` 執行通過 `npm ci`，Ubuntu runner 的 Vite 啟動測試有未完成的等待。修正後，測試伺服器只轉換待驗證的應用模組，停用此測試用不到的背景依賴掃描。[首次 Actions 執行](https://github.com/rockeywang404/four-school-sponsor-map/actions/runs/50442759893)
- 公開 Pages 與 App Check 相容性驗收留待授權後，細項見 RELEASE_ACCEPTANCE.md。

## v0.4.1 線型與網站名稱回歸

- 52 項 Node 測試通過，包含三項儲存狀態線型回歸測試。13 項 Firebase Emulator 測試通過。Cloud production build 成功，保留既有大型 chunk 警告。
- 在 demo Firebase Emulator 上，以兩個隔離 Chrome 工作階段確認新增草稿虛線、成功儲存立即轉實線、重整與同步後維持實線、取消編輯恢復實線、過期版本提交失敗時保留虛線草稿，以及重整後草稿復原。
- 驗證刪除區間的紅色虛線與確認警告、撤銷、軟刪除復原及 JSON 備份。混合舊版 walking／manual 路段以編輯狀態決定線型，匯入、顯示與取消編輯後的幾何備份一致。
- 頁首與分頁名稱均為「四省中熱音聯展」。320、360、390、412、430、768、1024、1440px 八種瀏覽器模擬寬度無標題換行、水平溢位或與右側按鈕重疊。Android／iPhone 實機仍由使用者驗收。
