# 四校聯合音樂展演招商路線地圖

版本：0.4.0（第四階段，GitHub Pages 發布準備）

## 專案目標

台中一中、台中二中、文華高中及台中女中共同記錄放學後的步行招商路線。第一版以手機觸控、真實地圖、可編輯的路線資料為主。不包含商家管理、正式登入與角色管理；新增獨立招商統計頁。

## 現有功能與狀態

| 功能 | 狀態 |
|---|---|
| Leaflet／OpenStreetMap 真實地圖、自由縮放平移及四校 fitBounds | 已實作，桌面瀏覽器驗證 |
| 四校固定顏色、路線圖層、獨立中性學校標記 | 已實作 |
| 新增路線、日期、學校、名稱、備註 | 已實作，瀏覽器驗證 |
| 手動途經點與預覽、距離估計 | 已實作，瀏覽器驗證 |
| 拖曳、插入、刪除途經點、清除 | 已實作，待完整手機驗收 |
| 指定兩個既有途經點，紅色預覽、確認、保留兩側、草稿撤銷 | 已實作，瀏覽器驗證核心流程 |
| 路線列表、草稿自動儲存及復原、複製、隱藏、軟刪除與整條路線復原 | 已實作，瀏覽器驗證 |
| 本機資料版本衝突、保留草稿、載入最新版、另存新路線 | 已實作，兩分頁實際驗證 |
| 完整 JSON 備份及不覆蓋匯入 | 已實作，資料層自動化測試通過；下載與手機檔案選擇待實機驗收 |
| 320–1440 px RWD 主要容器水平溢出檢查 | 8 種寬度 × 3 畫面通過 |
| 本機資料儲存與重新載入 | 已實作，瀏覽器驗證；空白路線名稱自動命名 |
| 手機可拖曳面板 | 已實作，實機尚待驗收 |
| 途經點順序拖曳 | 已實作並驗證；僅重算必要鄰接路段，禁止跨越已刪除區段排序 |
| 各校招商目標、已募得、剩餘、達成率及合計 | 已實作，金額更新及刷新後持久化已驗證 |
| 招商統計 Firestore collection / 規則 | 已部署 Rules 與 Indexes，通過真實 Firebase 驗收 |
| Firebase 即時監聽、匿名驗證、版本衝突及歷史版本交易 | Auth 與 Firestore Emulator 通過；正式 Firebase 雲端已驗收 |
| 路線繪製 | 本版只開放手動繪製，距離依座標估算，保留舊版道路幾何 |
| GitHub Actions / Pages | 工作流程已準備；尚未部署至使用者 GitHub |
| Android/iPhone | 響應式 CSS 已實作，尚未經實機驗收 |
| 任意道路幾何點切割、跨儲存後 UI Undo、歷史版本復原 UI | 未實作；目前選擇既有途經點，撤銷限未儲存的草稿 |

**本機預覽優先使用 localStorage，並支援 IndexedDB、sessionStorage 或工作階段記憶體備援。** 若顯示暫存模式，重整後可能消失，請先匯出路線。四校共享資料使用單獨的 Cloud 模式。本版只開放手動繪製。ORS 與 Cloudflare Worker 已暫停，啟動和建置只需各資料模式的設定。正式發給四校前必須完成下方部署檢查。

## 安裝

需要 Node.js 22.13 以上及 npm。

    npm ci
    npm run dev

開啟終端顯示的 localhost URL；要用同 Wi-Fi 的手機測試，執行：

    npm run dev -- --host 0.0.0.0

以電腦區域網路 IP 加上 Vite 顯示的 port 開啟（僅在可信網路；防火牆許可）。不要將開發伺服器暴露到公網。

    npm test
    npm run build
    npm run preview

Local 靜態輸出為 `dist/`，正式 Cloud 靜態輸出為 `dist-cloud/`。Vite base 使用 `./`，支援 GitHub Pages 專案子目錄。

## 使用方式

1. 首頁預設四校同時顯示。縮放／移動自由；「四校視野」返回初始範圍。
2. 新增路線，選擇學校、名稱、日期；在圖上逐點點擊街道路口。名稱未填自動命名，至少兩點才能儲存，錯誤會明確顯示。
3. 沿實際走過的道路逐點標記。手動虛線用座標計算估算距離。舊版道路幾何照常顯示、匯出及匯入。移動、插入、刪除或排序牽涉既有道路幾何時會先確認，接受後才重建受影響的路段。
4. 可拖曳地圖上的點以調整位置，或拖曳途經點列表的把手以改變造訪順序，亦可用上下按鈕。手機面板上拉、下拉把手可切換半高、全高、收合，內容獨立捲動。排序不會跨越已刪除的缺口。
5. 刪除路段：先選路線，再選同一路線的兩個途經點。紅色是待刪除區間，確認移除後需再按儲存。區間內節點移除，保留兩側真實路段；內部缺口不自動連接，刪除首尾區段會調整起終點。撤銷限當次草稿中，儲存後以歷史版本（管理員）復原。
6. 清除、取消、刪除整條路線均需要確認。切換學校圖層只隱藏路線，不隱藏學校標記。備註請勿記錄姓名或聯絡資料。

7. 切換上方「招商統計」：各校點選編輯金額，填寫目標及實際已募得（初始預設各校 60,000 元，已募得 0 元）。剩餘 = max(目標 − 已募得, 0)，達成率 = 已募得 / 目標。總達成率使用總額相除，超額達成時數字可超過 100%。
8. 統計資料獨立於路線，未配置 Firebase 時只存本機。配置後在 fundraising/{schoolId} 以版本交易與即時監聽更新，使用同一匿名驗證；公開寫入風險與路線相同。Firestore 規則須以新版覆蓋並通過 emulator 實測後才公開。

## 0.3.0 操作與驗證紀錄

- 編輯中自動儲存獨立本機草稿。重新開啟可選「恢復草稿」、「捨棄」或「稍後處理」；返回地圖仍可繼續。草稿不會跨裝置同步。瀏覽器離頁事件及最後一次非同步寫入不保證成功；記憶體／分頁模式不保證關閉後復原。
- 路線版本衝突時保留輸入：可「載入最新版」並確認捨棄目前修改，或「另存新路線」後重新確認儲存。招商金額衝突則保留輸入並提供載入最新。
- 上方「資料管理」可匯出路線（含軟刪除）、四校統計、資料版本與時間；匯入先驗證整份檔案，預覽新增/重複/衝突筆數，合併僅新增未存在 ID。支援 v1 舊版路線備份。不匯入草稿，無無條件覆蓋選項。
- 資料管理的「最近刪除的路線」可確認復原整條路線。指定區段 Undo 限當次未儲存草稿，重新整理後只恢復最後草稿狀態，不保留 Undo 歷史。
- 同瀏覽器優先使用 Web Locks 序列化更新，不支援時只保證同分頁排程，仍不可把本機預覽當成四校共用資料庫。
- 修改前 19 項測試通過；v0.3.0 45 項測試通過，TypeScript 檢查及 production build 通過。Vite 有大 bundle 警告，正式整合階段可延遲載入 Firebase。
- 桌面 Chrome 本機實際驗證：三點草稿、統計切換保留草稿、刷新後恢復、儲存、整條軟刪除與復原、兩分頁先後提交版本衝突、保留舊輸入、明確確認載入最新版。QA 資料只存在本機預覽來源，不加入發布網站或正式資料庫。
- RWD：以同源 iframe 實際改變 CSS viewport 320/360/390/412/430/768/1024/1440px，地圖／統計／初始路線編輯主要容器無水平溢出（24 組）。可用 Vite dev 路徑 /tests/manual/rwd-preview.html 重跑。非真機、非完整觸控或螢幕鍵盤驗證。
- 尚未連接 Firebase、未跑 Firestore Emulator Rules、未接 ORS、未推送至使用者 GitHub。正式公開前必須完成部署驗收清單。

詳細資料模型、遷移、驗收及已知限制見 docs/DATA_MODEL.md、docs/QA_REPORT.md、CHANGELOG.md。

## 0.2.0 歷史驗證紀錄

- 19 項 Node 邏輯測試全數通過，Vite build 成功。
- 桌面預覽實際操作：三個途經點、拖曳末站至首站、未命名路線儲存、關閉學校圖層、重新載入保留資料。
- 招商統計測試：60,000 元目標、9,000 元已募得，正確顯示 51,000 元剩餘及 15%；四校目標 240,000 元，重整後金額保留。測試資料已清理。
- Android/iPhone 真機上拉面板與拖曳尚未驗收；正式 Firebase、ORS 尚未設定。

## 結構

    src/
      App.tsx                 主介面與編輯流程
      main.tsx                React 啟動點
      styles.css              響應式設計
      components/MapView.tsx  Leaflet 地圖、標記、區段圖層
      components/WaypointList.tsx  拖曳途經點排序
      components/Statistics.tsx  獨立招商統計頁
      domain/schools.ts       四校座標及色彩
      domain/routes.ts        Route、Waypoint、Segment 型別、距離、區段刪除、驗證
      domain/fundraising.ts   招商統計計算與驗證
      domain/persistence.ts  資料集合、版本控制、備份驗證與合併
      domain/operation.ts    同步操作鎖與過期結果防護
      components/DataManager.tsx 備份匯入、軟刪除復原
      services/storage.ts     Firebase adapter
      services/localStore.ts  本機資料集交易、v0.2 遷移
      services/drafts.ts      本機多草稿管理
      services/browserStorage.ts 本機儲存及降級機制
      services/routing.ts     暫停使用的 ORS adapter
    tests/                    Node、Firebase Emulator 自動化測試與 RWD 驗收頁
    docs/                     資料模型、QA 與手機驗收
    CHANGELOG.md              版本變更紀錄
    worker/                   Cloudflare Worker ORS 代理
    firebase.json             Firebase CLI 設定
    firestore.rules           請求與版本歷史約束
    firestore.indexes.json    避免索引大幾何欄位
    .github/workflows/deploy.yml
    .env.example
    vite.config.ts

資料模型：每筆 Route 具有 id、schoolId、name、date、notes、points、segments、version、status、createdAt、updatedAt。每個 Segment 分別儲存 from/to、geometry、distanceMeters、mode。順序由陣列位置決定；gap 不含道路幾何。每次正式儲存使用預期版本，雲端版本不合即拒絕，保留前一版本快照。Firestore 單筆文件及索引有上限，前端限制最多 100 點與約 700 KB JSON。

## 本機 Firebase Emulator

使用 Node.js 22.13 以上與 Java 25 以上（此專案鎖定的 Firebase CLI 16 需要 Java 25）。Windows 上若已有較新版 JDK，但 `java -version` 仍指向舊版，在目前 PowerShell 視窗切換即可，例如：

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-25'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
```

在專案根目錄執行以下命令。首次啟動會下載 Firestore 模擬器，請在有網路時完成下載。

```sh
npm ci
npm test
npm run test:emulator
npm run build
```

`test:emulator` 會啟動 Auth 和 Firestore、清除本次 demo Firestore 的測試資料、執行測試並關閉模擬器。執行前先停止同一組連接埠上的手動模擬器。

手動驗收時，在第一個終端執行 `npm run emulators`，在第二個執行 `npm run dev:emulator`，開啟 http://127.0.0.1:5174/ 並確認頁首顯示「Firebase 模擬器」。兩個 Firebase 服務只監聽 `127.0.0.1`（Firestore 8080、Auth 9099），使用 `demo-four-school-sponsor-map`，開始讀取時透過 Auth Emulator 在背景匿名驗證。此模式使用獨立草稿與記憶體匿名帳號，Firestore 資料於停止後清除。模式不讀取正式 Firebase、App Check 或 ORS 設定，也不需要登入。模擬器地圖保留學校標記、途經點與路線，省略外部街道圖磚。一般 `npm run dev` 固定使用瀏覽器儲存。

## 資料模式

| 模式 | 指令 | 資料來源 |
| --- | --- | --- |
| Local | `npm run dev`、`npm run build`、`npm run preview` | 瀏覽器儲存，忽略 Firebase Web 設定，建置輸出 `dist/` |
| Emulator | `npm run emulators` 與 `npm run dev:emulator` | 本機 Auth／Firestore demo |
| Cloud | `npm run dev:cloud`，或 `npm run build:cloud` 後 `npm run preview:cloud` | 指定的 Firebase Web App，雲端建置輸出 `dist-cloud/` |

Cloud 的開發入口綁定 `127.0.0.1:5175`，缺設定、demo project ID 或預設 Auth domain 與 project ID 不符時停止啟動。Cloud 草稿以 project ID 區隔。正常測試使用記憶體或 demo Emulator。Firebase Rules 要求背景匿名認證後才讀寫，備份與復原仍可讀取軟刪除文件；歷史子集合保留給管理者。

## 正式 Firebase 設定

本機 CLI 的 `cloud` 別名對應 `four-school-sponsor-map`，採用 Spark、Firestore Standard 與台灣 `asia-east1`。雲端驗收由 loopback 預覽執行。公開網站仍未部署。

1. 登入 [Firebase Console](https://console.firebase.google.com/)，建立或選擇專用 Spark 專案。建立 Cloud Firestore Standard 的 `(default)` 資料庫，選正式模式及 `asia-east1`（台灣）；確認後才建立，既有資料庫的區域不可修改。
2. 啟用 Authentication → Sign-in method → Anonymous。在專案設定註冊 Web App，取得 Web SDK 的 `apiKey`、`authDomain`、`projectId` 及 `appId`。使用預設 `<projectId>.firebaseapp.com`。將公開值填入被 Git 忽略的 `.env.local`，欄位見 `.env.example`。
3. 使用專案內的 CLI 登入，再核對登入身分與專案清單。在 `firebase use --add` 選擇同一 project ID，可命名為 `cloud`。比對 Console 的專案設定、Web App 與 CLI 專案 ID 後，以明確 project ID 部署 Rules 和 Indexes。此步驟會修改該雲端專案的正式存取規則。

       npx --no-install firebase login
       npx --no-install firebase projects:list
       npx --no-install firebase use --add
       npx --no-install firebase apps:list WEB --project YOUR_CONFIRMED_PROJECT_ID
       npx --no-install firebase deploy --only firestore:rules,firestore:indexes --project YOUR_CONFIRMED_PROJECT_ID

4. 部署索引與規則後再使用 `npm run dev:cloud`。從獨立瀏覽器設定檔確認兩個匿名帳號與即時同步。完整測試及清理記錄見 `docs/CLOUD_QA.md`。
5. 用量查看 Firebase Console → Firestore → Usage。Spark 一個免費資料庫有 1 GiB 儲存、每日 50,000 次讀取／20,000 次寫入／20,000 次刪除，及每月 10 GiB 對外傳輸。即時訂閱、歷史快照、交易重試及資料管理都會使用配額。較詳細的數值可查 Google Cloud Console → Cloud Firestore API → Quotas。

## App Check 與匿名編輯

- 正式 App Check 使用 reCAPTCHA Enterprise 的公開 site key（`VITE_FIREBASE_APP_CHECK_SITE_KEY`）。在獲授權且確認方案要求後，僅登記實際正式網域，先觀察 App Check Metrics，再決定何時開始 Firestore enforcement。
- 可選的 App Check 除錯入口是 `npm run dev:cloud-debug`，綁定 `127.0.0.1:5176`，必須在 `.firebase/app-check-debug/.env.local` 使用獨立測試 Firebase 專案及該專案 site key。它拒絕與正式設定相同的 project ID，也無法打包。SDK 產生的除錯 token 僅登記在該測試專案，切勿貼到原始碼、任何 Vite 變數、聊天或 Git，使用完即撤銷。
- 匿名認證並不識別校方成員。知道此應用的匿名客戶端仍可讀取軟刪除資料、修改其他人的路線和四校金額，且可消耗 Spark 配額。App Check 可降低未驗證客戶端的存取，無法作為編輯者授權。正式開放前可評估經可信後端驗證的共用編輯碼，或由可信後端執行寫入、資料驗證與限流。前端內嵌共用密碼無法守住 Firestore 寫入。
- 應用程式驗證完整幾何與 700,000 JSON UTF-8 bytes；Rules 檢查欄位、陣列數量、首尾路段與版本，但無法逐元素遍歷任意長度幾何或計算整份文件的 UTF-8 大小。Firestore 平台強制 1 MiB 文件上限。只有可信寫入端能強制完整幾何與更小的文件大小限制。

## 路線與地圖服務

目前新增或重建的路段皆為手動直線。舊資料保留 `walking`、`manual`、`gap` 結構及原有幾何。舊版草稿可恢復，後續繪製採手動。正式環境的地圖仍使用 Leaflet 與 OpenStreetMap。預設圖磚需網路，遵守 [OSM 圖磚政策](https://operations.osmfoundation.org/policies/tiles/)，替換供應商時可用 `VITE_TILE_URL` 與 `VITE_TILE_ATTRIBUTION`。

ORS adapter 與 Cloudflare Worker 保留在原始碼中，暫停執行及部署。本版的 GitHub Actions 與前端執行不需要 ORS 金鑰或 Worker URL。

## 資料備份、復原與 Pages 部署

- 在 Cloud 模式開啟「資料管理」→「匯出完整備份」。定期保留 JSON 到受控位置，包含現有路線、軟刪除路線及招商統計。草稿保留在本機瀏覽器，Firestore 歷史子集合由管理者維護。
- 路線誤刪時，在「最近刪除的路線」選擇復原。若要匯入備份，先查看重複與衝突預覽。合併只新增未存在的 ID，正式資料的歷史回復須另外由管理者處理。
- GitHub Pages 工作流程僅手動執行。預設 `publish=false` 只跑安裝、測試與建置；公開部署需取得授權後才勾選 `publish`。完整設定、失敗排查與復原見 [GitHub Pages 部署指南](docs/GITHUB_PAGES.md)。正式網址與實機驗收見 [公開測試驗收](docs/RELEASE_ACCEPTANCE.md)，異常寫入處理見 [Firestore 緊急操作](docs/FIRESTORE_INCIDENT.md)。

## 驗收建議

- 四校在首頁完整可見；地圖自由縮放及移動。
- Android Chrome / iPhone Safari：初始視野、觸控、新增點、拖曳、工具條、表單輸入及回復編輯。
- 不同學校新增不同顏色路線；圖層顯示、隱藏、路線距離、複製。
- 手動距離標示為估算。舊道路幾何保留，受影響的編輯需確認。
- 兩個同一路線節點移除區間，保留缺口，撤銷、移除起／終點區間。
- 本機刷新保留測試路線；配置 Firebase 後用兩裝置測即時更新及版本衝突。
- 匿名無權限分級的風險確認、Firestore Rules 模擬器測試、備份與人工復原流程。
- 驗證 GitHub Pages 的相對資產路徑及地圖授權標示。

## 校園座標來源

用於標示校園位置（非門口導航座標）：
- https://zh.wikipedia.org/wiki/臺中市立臺中第一高級中等學校
- https://www.wikidata.org/wiki/Wikidata:WikiProject_Taiwan/Schools/Senior_High_Schools_Report （臺中二中）
- https://zh.wikipedia.org/wiki/臺中市立文華高級中等學校
- https://zh.wikipedia.org/wiki/臺中市立臺中女子高級中等學校

地圖歸屬：© OpenStreetMap contributors；路線服務配置後使用 OpenRouteService（請核對該服務的要求並保留歸屬）。
