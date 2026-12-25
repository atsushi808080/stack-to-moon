# 疊到月亮上

給一、兩歲寶寶和家人一起玩的手機網頁遊戲。

**開始玩：** https://atsushi808080.github.io/stack-to-moon/

## 怎麼玩

- **寶寶玩**：沒有文字，點哪裡都有反應。先躲貓貓，再把穿動物裝的家人疊高，然後推倒。最後疊到月亮，全家一起睡著。
- **大人挑戰**：看準時機再放手，比誰疊得高，成績會記在家裡的排行榜。
- **換上家人的臉**：選一張全家福，遊戲會自動圈出每張臉，畫成布偶。生活照會變成圖畫積木。

## 放到手機主畫面

- iPhone：點瀏覽器的分享，選「加入主畫面」。先加好，再從主畫面打開放照片，因為瀏覽器裡的照片不會跟過去。
- Android：點瀏覽器右上角的「⋮」，選「加到主畫面」或「安裝應用程式」。

加好後會全螢幕開啟，沒有網路也能玩。

## 照片

照片只在打開遊戲的那支手機裡處理和保存，不會上傳，這個專案裡也沒有任何人的照片。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `game.js` | 玩法、鏡頭、觸控 |
| `world.js` | 天空、雲、月亮、草地 |
| `toys.js` | 布偶、積木、氣球 |
| `faces.js`、`facefinder.js` | 找出照片裡的臉，重畫成手繪風格 |
| `sound.js`、`audio/` | 播放音樂和音效 |
| `ui.js`、`web.js` | 按鈕、家人設定、分享、加到主畫面 |
| `sw.js` | 讓遊戲離線也能開 |

## 使用的素材

- 音樂和音效：用 [ElevenLabs](https://elevenlabs.io) 生成
- 3D 繪圖：[three.js](https://threejs.org)（MIT）
- 找臉：[pico.js](https://github.com/nenadmarkus/picojs)（MIT）
- 字型：[Chiron GoRound TC](https://github.com/chiron-fonts/chiron-go-round-tc)（SIL Open Font License 1.1），只保留遊戲用到的字

授權全文在 `licenses/`。
