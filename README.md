# CareBridge 正式網站

醫學生陪同長輩看診的媒合平台，**正式版**（真實會員註冊、真實資料）。

- 公開網址：https://jocelyn891229.github.io/CareBridge_official/
- 展示用 Demo（假資料）另外放在 [carebridge-demo](https://github.com/jocelyn891229/carebridge-demo)，兩者互不影響。

## 和 Demo 的差別

| | Demo | 正式版（這裡） |
|---|---|---|
| 資料 | 虛構人物，存在瀏覽器 | 真實會員，存在 Supabase 資料庫 |
| 註冊登入 | 無 | Email＋密碼，需驗證信箱 |
| 陪診師 | 寫死在程式裡 | 學生自己申請，管理員審核後才公開 |
| 付款 | 模擬 | 尚未開放（送出預約不扣款） |

## 功能

| 頁面 | 網址 | 內容 |
|---|---|---|
| 首頁 | `#/` | 搜尋、服務方案、流程、FAQ；有已審核陪診師時才顯示 |
| 找陪診師 | `#/companions` | 篩選、排序、7 天可約時段 |
| 陪診師頁面 | `#/c/<id>` | 介紹、方案、週曆時段、真實評價 |
| 預約 | `#/book/<id>` | 選方案、時段、就診人，送出預約申請 |
| 登入／註冊 | `#/login` `#/signup` `#/forgot` | 註冊需勾選同意隱私權政策 |
| 會員中心 | `#/dashboard/...` | 總覽、我的預約、就診人、帳戶設定（含刪除帳號）；陪診師多了接單管理、我的陪診師檔案 |
| 預約明細 | `#/booking/<id>` | 狀態、接受／婉拒／取消、看診紀錄、評價 |
| 成為陪診師 | `#/become` | 招募說明＋申請表（需登入） |
| 管理後台 | `#/admin` | 審核陪診師、查看所有預約（只有管理員） |
| 隱私權政策／服務條款 | `#/privacy` `#/terms` | 草稿，正式營運前請律師審閱 |

## 資料安全

所有權限規則寫在資料庫（`supabase/schema.sql`，Row Level Security），不是靠網頁程式：

- 家屬只看得到自己的就診人與預約；陪診師只看得到預約自己的那幾筆。
- 陪診師的審核資料（學校信箱、學號）只有本人和管理員看得到。
- 陪診師不能自己核准自己，一般會員不能把自己改成管理員。
- 預約的價格、狀態由資料庫決定，前端無法竄改。
- 會員可自行刪除帳號，相關資料一併刪除。

## 第一次設定（只做一次）

1. 到 [supabase.com](https://supabase.com) 建立免費專案（Region 選 Tokyo 或 Singapore 較近）。
2. Supabase → **SQL Editor** → 貼上 `supabase/schema.sql` 全部內容 → **Run**。
3. Supabase → **Authentication → URL Configuration**：
   - Site URL：`https://jocelyn891229.github.io/CareBridge_official/`
   - Redirect URLs 加入：`https://jocelyn891229.github.io/CareBridge_official/**` 和 `http://localhost:5173/**`
4. Supabase → **Project Settings → API**，複製 Project URL 和 anon public key。
5. GitHub 專案 → **Settings → Secrets and variables → Actions → Variables**，新增：
   - `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`（必填）
   - `VITE_CONTACT_EMAIL`（客服信箱，選填）
6. GitHub 專案 → **Settings → Pages** → Source 選 **GitHub Actions**。
7. 用自己的 Email 在網站註冊後，回 SQL Editor 執行 `schema.sql` 最後那行（把 Email 換成自己的），就成為管理員。

> Supabase 免費方案若 7 天沒有任何人使用，資料庫會暫停，到後台按一下就能恢復。正式營運、使用者變多後建議升級 Pro。
> 內建的驗證信每小時只能寄少量信件，正式營運前請在 Authentication → SMTP 設定自己的寄信服務。

## 給工程師：本機開發

需要 Node.js 20 以上。

```bash
git clone https://github.com/jocelyn891229/CareBridge_official.git
cd CareBridge_official
cp .env.example .env.local   # 填入 Supabase URL 與 anon key
npm install
npm run dev
```

### 專案結構

```
index.html               網站入口
supabase/schema.sql      資料庫結構、權限規則、函式
src/main.js              路由（# 網址）、頁首頁尾、全站事件處理
src/db.js                Supabase 連線、登入狀態、錯誤訊息中文化
src/api.js               讀取陪診師、評價、已預約時段
src/config.js            醫院、科別、時段、服務方案等選項
src/ui.js                共用小工具與圖示
src/pages/*.js           各頁面
```

### 團隊流程（GitHub Flow）

1. 從 `main` 開新分支 → 修改 → 開 Pull Request。
2. PR 會自動檢查能不能建置，通過且有人 review 後再合併。
3. 合併進 `main` 後，網站會自動重新部署。
