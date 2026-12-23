# Phonics Buddy

英語自然發音拼讀網頁應用（MVP），採用溫潤日系極簡風格（暖米白 `#FAF6F0` 背景、奶茶色 `#B49B84` 按鈕搭配深棕色 `#3D3028` 文字），行動版優先、免登入即可使用。

## 本機啟動方式

```bash
npm install
npm run dev
```

啟動後請使用 **Chrome / Edge（桌機或 Android）** 或 **Safari（iOS）** 開啟終端機顯示的 `http://localhost:5173`。
> 注意：瀏覽器對麥克風（`getUserMedia`）與 Web Speech Recognition API 僅在 `localhost` 或 **HTTPS** 安全環境下開放使用。

## HTTPS 部署方式

執行建置指令產生靜態檔案（輸出至 `dist/`）：

```bash
npm run build
```

將 `dist/` 部署至任何支援自動 HTTPS 的靜態託管平台即可：
- **Vercel / Netlify / Cloudflare Pages**：連接儲存庫或直接拖放 `dist/`，預設即提供 HTTPS。
- **GitHub Pages**：設定自訂網域或使用 `*.github.io` 預設 HTTPS。

## 預錄音檔準備清單（`public/audio/onsets/`）

「慢速拆解」模式會依序播放：`onset`（預錄音檔）→ 停 300ms → `rime`（`en-US` TTS `rate=0.75`，可用 `ttsRime` 覆寫）→ 停 300ms → 完整單字（`en-US` TTS `rate=0.75`）。
若 `onset` 缺檔，介面會保留視覺高亮並提示「缺少音檔」，**不會用 TTS 唸單一字母**。

目前 Day 1 ~ Day 2 需要準備的 `onset` 音檔清單：
- `public/audio/onsets/b.mp3`
- `public/audio/onsets/c.mp3`
- `public/audio/onsets/f.mp3`
- `public/audio/onsets/h.mp3`
- `public/audio/onsets/m.mp3`
- `public/audio/onsets/n.mp3`
- `public/audio/onsets/p.mp3`
- `public/audio/onsets/r.mp3`
- `public/audio/onsets/t.mp3`
- `public/audio/onsets/w.mp3`

## 尚未經實機測試的功能

以下項目僅完成程式碼實作與建置檢查，尚未在實體手機／瀏覽器實機驗證：
1. **雙軌同步錄音與辨識**：同時啟動 `SpeechRecognition` 與 `MediaRecorder` 在 iOS Safari 與部分 Android 機型上可能因音訊通道衝突而自動切換為「跟唸判定 / 錄音回放」分離按鈕模式，需實機確認。
2. **Web Speech Recognition 實際辨識率**：對單音節 CVC 短字（如 `bat` / `pet` / `ten`）的辨識準確度與候選字排序。
3. **預錄音檔播放銜接**：放入 `public/audio/*.mp3` 後的實際播放延遲與高亮動畫同步感。
4. **跨瀏覽器 TTS 語音品質**：不同作業系統預設 `en-US` 語音引擎的語速與音質差異。
