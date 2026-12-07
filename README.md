# 🎭 蓮見蕾雅（入群歡迎機器人）

> 粉絲自製，與《魔法少女ノ魔女裁判》官方無關；角色圖片版權屬於原作，這裡不附頭像。其他魔女在 [witch-bots](https://github.com/shioneko404/witch-bots)。

「新成員登上舞台時，由蕾雅為他引路。」有人加入伺服器時，蕾雅會在歡迎頻道發一則歡迎詞，標註新人，並引導他去看公告、領身分組。

## 指令

| 指令 | 誰能用 | 說明 |
|---|---|---|
| `/welcome-setup 歡迎頻道 公告頻道 身分組頻道` | 管理伺服器 | 設定歡迎詞發在哪、要引導去哪（可以只填一部分） |
| `/welcome-setup 停用歡迎:True` | 管理伺服器 | 不再發歡迎詞（選 False 重新開啟） |
| `/welcome-status` | 管理伺服器 | 查看目前設定 |

## 架設

照 [共通架設教學](https://github.com/shioneko404/witch-bots#共通架設教學nodejs-的機器人) 做，這隻要注意：

- **特權 Intent**：要開「**Server Members Intent**」，不然收不到有人加入的通知。
- **邀請權限數字**：`19456`（看頻道、發訊息、嵌入連結）
- `.env` 填 `DISCORD_TOKEN`、`CLIENT_ID`。
- 啟動後在伺服器輸入 `/welcome-setup` 設定頻道。

## 改歡迎詞

編輯 `config.json` 的 `welcomeMessages`，每次會隨機挑一句。可以用的代號：

- `{member}`：標註新成員
- `{announcement}`：公告頻道
- `{roles}`：身分組頻道

`welcomeTitle`、`welcomeColor` 是歡迎卡片的標題和顏色。`welcomeChannelId` 等三個欄位是舊版的單一伺服器設定，不用填，現在每個伺服器都用 `/welcome-setup` 各自設定（存在 `guildConfig.json`）。

## 授權

MIT
