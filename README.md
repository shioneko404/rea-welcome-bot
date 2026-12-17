# 🎭 蓮見蕾雅（入群歡迎機器人）

> 粉絲自製，與《魔法少女ノ魔女裁判》官方無關；角色圖片版權屬於原作，這裡不附頭像。其他魔女在 [witch-bots](https://github.com/shioneko404/witch-bots)。

「新成員登上舞台時，由蕾雅為他引路。」有人加入伺服器時，蕾雅會在歡迎頻道發一則歡迎詞，標註新人，並引導他去看公告、領身分組。開了退出通知的話，有人離開（自己退出、被踢、被停權都算）時，她會發一則謝幕詞（不會標記對方）。

## 指令

| 指令 | 誰能用 | 說明 |
|---|---|---|
| `/welcome-setup 歡迎頻道 公告頻道 身分組頻道` | 管理伺服器 | 設定歡迎詞發在哪、要引導去哪（可以只填一部分） |
| `/welcome-setup 停用歡迎:True` | 管理伺服器 | 不再發歡迎詞（選 False 重新開啟） |
| `/welcome-setup 退出通知:True [退出頻道]` | 管理伺服器 | 開啟退出通知（預設關閉；不填頻道就發在歡迎頻道，選 False 關閉） |
| `/welcome-status` | 管理伺服器 | 查看目前設定 |

## 架設

照 [共通架設教學](https://github.com/shioneko404/witch-bots#共通架設教學nodejs-的機器人) 做，這隻要注意：

- **特權 Intent**：要開「**Server Members Intent**」，不然收不到有人加入的通知；要用聊天功能再加開 Message Content Intent。
- **邀請權限數字**：`19456`（看頻道、發訊息、嵌入連結）
- `.env` 填 `DISCORD_TOKEN`、`CLIENT_ID`。
- 啟動後在伺服器輸入 `/welcome-setup` 設定頻道。

## 改歡迎詞

編輯 `config.json` 的 `welcomeMessages`，每次會隨機挑一句。可以用的代號：

- `{member}`：標註新成員
- `{announcement}`：公告頻道
- `{roles}`：身分組頻道

`welcomeTitle`、`welcomeColor` 是歡迎卡片的標題和顏色。

退出通知的謝幕詞在 `leaveMessages`（同樣隨機挑一句），代號 `{name}`＝離開的人的名字（不會標記）、`{guild}`＝伺服器名稱；卡片標題和顏色是 `leaveTitle`、`leaveColor`。卡片下方會顯示他在伺服器待了幾天、現在剩幾位成員。

`welcomeChannelId` 等三個欄位是舊版的單一伺服器設定，不用填，現在每個伺服器都用 `/welcome-setup` 各自設定（存在 `guildConfig.json`）。

## 聊天（選用）

填了 Gemini API 金鑰，蕾雅就能在你指定的伺服器聊天：有人 @蕾雅 或回覆她的訊息時，她會參考頻道最近的對話（6 小時內、最多 15 則），用原作的個性回話。

- 人設在 `chat/persona.md`；白名單外、今天額滿、忙不過來時的固定台詞在 `chat/lines.json`。想改口吻直接改這兩個檔。
- 角色只聊故事裡的事：回覆裡出現「伺服器」「機器人」「程式」「AI」這類幕後的詞時，會請模型改寫一次，改不掉就把那幾句拿掉（清單在 `lib/witchChat.js` 的 `META_RE`）。
- 金鑰到 [Google AI Studio](https://aistudio.google.com/apikey) 申請，填在 `.env` 的 `GEMINI_CHAT_API_KEY`（其他選項看 `.env.example`）。預設模型 `gemini-3.5-flash-lite`，2026 年 12 月實測一則大約 0.001 美元。
- 只在 `WITCH_CHAT_GUILDS` 列出的伺服器聊天，每個伺服器每天最多 `WITCH_CHAT_DAILY_CAP` 句（預設 100）。其他伺服器 @她只會回一句「這裡沒開放」，不會呼叫 AI、不會花錢。
- 要到 Developer Portal → Bot 打開 **Message Content Intent**（沒填金鑰就不需要）。
- 同時架好幾隻魔女、想讓她們共用每日上限和白名單，就填 `WITCH_CHAT_REDIS_URL`。白名單會改存在 Redis 的 `wc:guilds`，可以用 [典獄長](https://github.com/shioneko404/warden-guide-bot) 的 `/聊天開關` 管理。
- **劇透模式**：預設只知道官方公開的五個魔法（諾亞、亞里沙、雪莉、漢娜、梅露露），其他人的魔法會裝作不知道或帶過。`WITCH_CHAT_SPOILER_GUILDS` 列出的伺服器（或填 `all`）、`WITCH_CHAT_SPOILER_CHANNELS` 列出的頻道會知道全部人的魔法；有填 Redis 時改用典獄長的 `/劇透模式` 切換，可以整個伺服器開，也可以只開某些頻道（討論串跟著上層頻道；選分類的話，底下的頻道都算）。人設裡以 `[劇透]` 開頭的行只在劇透模式出現、`[不劇透]` 開頭的只在一般模式出現。
- **個別伺服器的上限**：有填 Redis 時，可以用典獄長的 `/聊天上限` 替某個伺服器另外設定每天幾句（存在 `wc:caps`），馬上生效；沒設定的伺服器用 `WITCH_CHAT_DAILY_CAP`。
- **分段補充**：預設每天的句數一次給完。`WITCH_CHAT_RESETS` 設成 1 以上的話，每天的句數會平均分成（次數＋1）段（例如每天 200 句、補 3 次 → 每段 50 句），一段用完後過 `WITCH_CHAT_RESET_HOURS` 小時（預設 3）才補下一段，最後一段用完就等隔天（台灣時間 0 點換日）。用完時魔女會說幾點再來（台詞在 `chat/lines.json` 的 `capReachedSoon`，`{time}` 會換成時間）。有填 Redis 時，可以用典獄長的 `/聊天上限`「分段重置」替個別伺服器另外設定（存在 `wc:refill`）。
- **魔女化**：人設裡有 `【魔女化的導火線】` 的魔女，在每個伺服器有一個魔女化數值，大家說的話一起累積（模型回話時順便評這句話踩到她導火線的程度，沒人刺激時慢慢退）。超過門檻就魔女化：改用 `【魔女化之後】` 的樣子說話，並把說了最後那句話的人禁言 1 分鐘（機器人要有「禁言成員（Timeout Members）」權限；管理員和伺服器擁有者禁言不了）。`chat/config.json` 設了 `"healer": true` 的魔女（梅露露）會在 1～2 分鐘後出來治好她；梅露露不在那個伺服器的話，10 分鐘後自己恢復。魔女之間的通知要靠 Redis（`WITCH_CHAT_REDIS_URL`）。
- 聊天內容會送到 Google Gemini。用免費方案的話，Google 可能拿這些內容改進產品，記得在你的隱私權政策寫清楚。

## 授權

MIT
