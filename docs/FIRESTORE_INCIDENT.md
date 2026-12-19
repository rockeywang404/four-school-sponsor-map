# Firestore 緊急停止寫入

本指南供專案管理者於事件發生並取得安全政策變更授權時使用。目標為 `four-school-sponsor-map` 的 `(default)` 資料庫。先記下當前生效規則、最近部署 commit、事件時間與影響，匯出允許保留的 JSON，限制取得備份的人員。回退 Pages 或停止發布可減少正常入口流量，Firestore Rules 才能阻止一般客戶端繼續寫入。

## 拒絕客戶端寫入

1. 登入 Firebase Console，核對專案 ID 與資料庫，於 **Firestore Database → Rules** 複製現行發布版本並安全保存。保留讀取條件，將路線、歷史版本及招商統計的所有 `allow create`、`allow update`、`allow delete` 分支改為一律拒絕。檢查有無其他重疊的 match 或 `allow write`，因為任一允許規則成立即放行。
2. 本版只有下列一般客戶端讀取需求。緊急規則可使用下列唯讀版本，先於 Rules Playground 或 Emulator 確認匿名讀取有效，未認證讀取、三類寫入及歷史版本客戶端讀取均遭拒，再經授權發布。

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       function anonymousUser() {
         return request.auth != null
           && request.auth.token.firebase.sign_in_provider == 'anonymous';
       }
       match /routes/{routeId} {
         allow read: if anonymousUser();
         allow write: if false;
       }
       match /fundraising/{schoolId} {
         allow read: if anonymousUser();
         allow write: if false;
       }
     }
   }
   ```

3. 發布後在計畫使用的測試客戶端重新核對。管理員與使用 IAM 的 Admin SDK 工作不受 Rules 約束，若事件涉及後端寫入，另外停用相關工作並審查 IAM。保留適當的讀取額度與證據，查看 Firestore Usage、Authentication 與 App Check Metrics。

## 恢復

確認事件已控制、備份與修復已審核。從確認過的 Git checkpoint 取回正常 Rules，在 demo Emulator 跑完測試，再經授權從專案根目錄執行單獨的 rules 部署：

```sh
npx --no-install firebase deploy --only firestore:rules --project four-school-sponsor-map
```

核對生效規則及實際小型讀寫。恢復 Pages 發布另循公開授權流程。匯入 JSON 的新增合併會略過同 ID；誤刪復原先用軟刪除介面，內容覆蓋事故由管理員依歷史快照逐筆處理。

參考 [Firebase 部署安全規則](https://firebase.google.com/docs/rules/manage-deploy) · [Rules 存取條件](https://firebase.google.com/docs/firestore/security/rules-conditions)。
