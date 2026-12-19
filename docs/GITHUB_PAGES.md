# GitHub Pages 部署指南

目標為公開 repository [rockeywang404/four-school-sponsor-map](https://github.com/rockeywang404/four-school-sponsor-map)，Pages 候選網址為 https://rockeywang404.github.io/four-school-sponsor-map/ 。GitHub Free 的 Pages 可使用公開 repository。原始碼發布與 Pages 發布分開授權。

## Repository 與 Actions

1. 在 GitHub 建立空的 repository。選好可見性後，從專案根目錄設定遠端並推送。

   ```sh
   git remote add origin https://github.com/rockeywang404/four-school-sponsor-map.git
   git push -u origin main
   git push origin refs/tags/v0.3.0:refs/tags/v0.3.0
   ```

2. 到 repository 的 **Settings → Secrets and variables → Actions → Variables**，建立 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_APP_ID`，值取自既有 Firebase Web App，沿用預設 Firebase authDomain。這些是公開前端設定。App Check 驗證完成時才設定相對應的公開 `VITE_FIREBASE_APP_CHECK_SITE_KEY`。替代圖磚服務可另外填 `VITE_TILE_URL` 和 `VITE_TILE_ATTRIBUTION`。Admin 憑證、服務帳戶金鑰及 debug token 都不可放入這些變數或提交。
3. 從 **Actions → Build and deploy GitHub Pages → Run workflow** 保留 `publish=false`，驗證 `npm ci`、Node 測試、Auth／Firestore Emulator 和 `npm run build:cloud`。Emulator 在 Java 25 上執行，使用 demo 專案。 Cloud 建置輸出 `dist-cloud/`。
4. 公開上架獲授權後，在 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。在 **Settings → Environments → github-pages** 設定允許部署的分支，依 repository 可用功能設定核准規則。
5. 確認 Firebase Authentication 的 Authorized domains 與網站來源相容。如需新增，填 `rockeywang404.github.io` 或實際 custom hostname，不含 `https://` 或 repository 路徑。確認正常瀏覽器背景匿名認證、Cloud 模式標示、四校地圖與路線列表。正式 App Check 的 reCAPTCHA key 也應使用相同正式 hostname；保留 Web SDK 的 Firebase authDomain。
6. 確認權限風險已獲接受後才以 `publish=true` 觸發 workflow。先成功建置再上傳 Pages artifact。沒有 push 自動部署觸發條件。deploy job 使用 `github-pages` environment，並只在該 job 取得 Pages 寫入與 OIDC 權限。

## 子目錄預覽

在專案根目錄設定有效且被 Git 忽略的 `.env.local` 後執行：

```sh
npm run build:cloud
npm run preview:cloud -- --base /four-school-sponsor-map/
```

用 `http://127.0.0.1:4175/four-school-sponsor-map/` 檢查。正式建置的 `./` base 會使 JavaScript 和 CSS 使用相對資產路徑，從 `https://YOUR_OWNER.github.io/YOUR_REPO/` 載入。Leaflet 圖磚使用配置的 HTTPS 網址，須確認授權、網路及正確 attribution。

## 失敗時如何排查和復原

| 現象 | 優先檢查 |
| --- | --- |
| npm ci 失敗 | Node 22、package-lock 與 package.json 一致性、Actions npm Registry 可用性 |
| Emulator 測試失敗 | Java 25、模擬器下載、demo 專案和連接埠；查看 npm 與 Emulator 階段的錯誤 |
| Cloud build 失敗 | 核對四個公開 Firebase Actions Variables 在 repository 層級有值，project ID、appId 及 authDomain 同屬同一 Web App |
| Pages artifact 或 deploy 被拒 | Pages Source、workflow 的 publish 選項、github-pages environment 分支規則與部署權限 |
| 網站空白或資產 404 | Actions 部署紀錄、dist-cloud/ 的 index.html、實際 Pages 子目錄和網址末尾斜線；瀏覽器 Network 確認 JS/CSS 內容類型與狀態 |
| 地圖圖磚或雲端資料載入失敗 | 瀏覽器 Network/Console、圖磚 HTTPS 與供應商政策、Auth domain、匿名認證、App Check Metrics、Firestore 用量 |

公開版異常時，在部署紀錄找出最近通過的 commit。用修正或 revert 產生新 commit，保留手動 publish 門檻，先跑 `publish=false`，確認後才重新部署。前端回退不會回復 Firestore 文件；資料誤刪請從「資料管理」復原，其他異常則依備份及管理者歷史紀錄處理。必要時由有權限者在 GitHub Pages 停止發布。

參考 [GitHub Pages 工作流程](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Vite 靜態部署](https://vite.dev/guide/static-deploy.html#github-pages)。

## App Check 上架前檢查

1. 由 Firebase／Google Cloud 專案管理者確認現有 Spark 條件。如果流程要求變更計費，先停在設定前。
2. 在 Google Cloud 建立 reCAPTCHA Enterprise score-based 網站金鑰，允許正式 hostname；到 Firebase App Check → Apps 將金鑰登記給正式 Web App。只將公開 site key 填入 `VITE_FIREBASE_APP_CHECK_SITE_KEY`。
3. 先保持 enforcement 關閉，於獲授權的候選部署中使用不同手機、瀏覽器與隱私設定驗證匿名讀寫、備份、同步及斷線恢復。在 App Check Metrics 檢查合法流量，確認相容性後再由專案管理者決定是否啟用 Firestore enforcement。
4. localhost 除錯使用獨立 Firebase 專案與 `npm run dev:cloud-debug`，不共用正式專案 token。App Check 不能識別四校使用者，仍應檢查匿名修改、惡意請求消耗 Spark 配額的風險。在 Firebase Console → Firestore → Usage 監控讀寫及儲存。

參考 [Firebase App Check Web 設定](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Firestore 用量與配額](https://firebase.google.com/docs/firestore/quotas)。

正式發佈驗收與 Android/iPhone 清單見 [RELEASE_ACCEPTANCE.md](RELEASE_ACCEPTANCE.md)。事件期間的唯讀規則與復原步驟見 [FIRESTORE_INCIDENT.md](FIRESTORE_INCIDENT.md)。
