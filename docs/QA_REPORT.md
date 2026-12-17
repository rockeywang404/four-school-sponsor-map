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
