# Friends Calendar ♡（免費版）

以 **GitHub Pages + Google Sheets + Google Apps Script** 製作的朋友共享行事曆。沒有付費 API、沒有付費網域，也不需要架設伺服器。

## 功能
- 朋友使用同一個群組通關碼，以暱稱加入
- 每人標記自己有空的日期
- 共享月曆顯示各日有空人數
- 自動優先推薦全員都有空的日期；若沒有，推薦人數最多的日期
- 記錄生日、紀念日、聚會及其他重要日期
- 建立者可刪除自己新增的重要日期

## 專案架構
- `index.html`、`style.css`、`app.js`：GitHub Pages 前端
- `config.js`：設定 Apps Script 網址
- `Code.gs`：Google Apps Script 後端，資料寫入 Google Sheets

## A. 建立 Google 試算表
1. 用自己的 Google 帳號建立一份空白 Google 試算表，名稱例如 `Friends Calendar Database`。
2. 從網址複製試算表 ID。網址格式為 `https://docs.google.com/spreadsheets/d/這一段就是ID/edit`。
3. 不要把試算表設成「知道連結的任何人都可編輯」。資料表應只由管理者帳號持有及管理。

## B. 建立 Apps Script 後端
1. 在試算表選「擴充功能」→「Apps Script」。
2. 將預設程式碼刪除，把本專案 `Code.gs` 全部貼上。
3. 左側「專案設定」→「指令碼屬性」新增：
   - `SPREADSHEET_ID`：貼上剛才的試算表 ID
   - `GROUP_PIN`：自行設定一組不容易被猜到的群組通關碼，再私下傳給朋友
4. 儲存後，在上方函式選單選 `setup`，按「執行」。第一次執行時依 Google 提示授權。
5. 執行完成後，試算表會自動建立 `Members`、`Availability`、`Events` 三個工作表。
6. Apps Script 右上角「部署」→「新增部署」→ 類型選「網頁應用程式」：
   - 執行身分：我
   - 誰可以存取：任何人（若帳號或組織政策沒有此選項，這種部署方式可能無法使用）
7. 按「部署」，複製產生的 `/exec` 網址。這就是 API 網址。

## C. 設定前端並部署 GitHub Pages
1. 在 `config.js` 把 `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` 替換成剛才的 `/exec` 網址。
2. 建立 GitHub repository，例如 `friends-calendar`。若使用 GitHub Free，請將 repository 設為 **Public** 才能使用一般 GitHub Pages 免費發布。
3. 上傳本專案所有檔案（`index.html`、`style.css`、`app.js`、`config.js`）。
4. Repository → Settings → Pages → Build and deployment：
   - Source：Deploy from a branch
   - Branch：`main`
   - Folder：`/(root)`
   - Save
5. 等待 GitHub Pages 部署完成，開啟顯示的網站網址。

## D. 邀請朋友
1. 把 GitHub Pages 網址傳給朋友。
2. 把群組通關碼私下傳給朋友（不要放在公開網頁或 repository）。
3. 每位朋友輸入自己的暱稱及同一組通關碼即可使用。
4. 在行事曆點選日期，再按「儲存我的時間」。新增重要日期會即時寫入 Google Sheets。

## 重要限制與隱私提醒
- 這是免費方案，但 Google Apps Script、Google Sheets、GitHub Pages 都有各自的免費使用配額及服務條款；大量或高頻使用可能碰到配額限制。
- Apps Script 網頁應用程式以管理者身分執行，請只分享給信任的朋友。群組通關碼是基本門檻，不是個人帳號驗證；任何取得通關碼的人都能查看群組資料。
- 前端透過 JSONP 呼叫 Apps Script，以避開跨網域瀏覽器限制。這代表請勿在這套系統儲存敏感個資、私人聯絡方式或機密內容。
- Apps Script 的「任何人」存取選項可能受 Google 帳號類型、Workspace 管理政策或地區政策限制。若無法選取，請改用個人 Google 帳號建立部署，或採用其他後端方案。
- 若更改 Apps Script 程式碼，通常需到「部署」→「管理部署」→「編輯」→「版本：新增版本」→「部署」，既有 `/exec` 網址可維持不變。
- 目前最佳日期演算法依「有填寫空閒時間的成員」計算。尚未填寫的人不會被當作已確認有空；邀請大家都填完再看推薦結果。
- 日期以台灣時區（Asia/Taipei）為主。

## 常見問題
**朋友更新後，我的畫面會自動跳更新嗎？**  
目前採用重新整理同步；按「重新整理」或重新進入頁面即可取得最新資料。這不是背景即時推播。

**能否刪除朋友建立的生日？**  
目前只有建立該筆日期的人可以刪除，避免誤刪他人紀錄。

**網站是不是完全免費？**  
此專案不需要付費服務或付費網域。使用量仍受各平台免費配額及政策限制；Google 或 GitHub 未來若調整免費方案，仍以官方公告為準。
