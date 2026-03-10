# harappa-pipeline

Digital Harappa University — YouTube & Spotify 配信自動化パイプライン

## 概要

`inbox/` フォルダに MP4 を置くだけで以下を自動実行します：

1. YouTube アップロード（限定公開）
2. 自動字幕（ASR）生成待機
3. SRT ダウンロード → harappa.json で固有名詞クリーニング
4. クリーニング済み字幕をアップロード
5. YouTube 公開（限定公開 → 公開）
6. Discord に完了通知（SRT 添付）

Spotify アップロードは Discord 通知に添付された SRT を使って手動で行います。

---

## セットアップ

### 1. YouTube 認証（初回のみ）

```powershell
gws auth login -s youtube
```

ブラウザが開くので、デジハラ専用 Gmail アカウントでログインしてください。

### 2. 依存パッケージのインストール

```powershell
cd C:\Users\seamo\Documents\gemini\digihara-studio\harappa-pipeline
npm install
```

### 3. 環境変数の設定

```powershell
copy .env.example .env
```

`.env` を開いて以下を設定：

```env
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

Discord Webhook URL は：
Discord サーバー設定 → 連携サービス → ウェブフック → 新しいウェブフック

### 4. harappa.json を配置

```
dict/harappa.json
```

既存の `harappa.json`（出力済み）をここにコピーしてください。

---

## 使い方

### パイプライン起動

```powershell
npm start
```

起動したらターミナルを開いたままにしておきます。

### 録画後の手順

1. OBS で録画完了
2. ファイル名を変更（例：`ep01_20260301.mp4`）
3. `inbox/` フォルダにコピー
4. パイプラインが自動で処理を開始
5. Discord に完了通知が届いたら Spotify に手動アップロード

---

## フォルダ構成

```
harappa-pipeline/
├── dict/
│   └── harappa.json     ← 固有名詞辞書
├── inbox/               ← MP4 をここに置く
│   └── processed/       ← 処理済み MP4 の移動先（自動作成）
├── output/              ← クリーニング済み SRT
├── src/
│   ├── index.ts         ← エントリーポイント
│   ├── watch.ts         ← inbox/ 監視
│   ├── upload.ts        ← YouTube アップロード
│   ├── captions.ts      ← 字幕処理
│   ├── clean.ts         ← SRT クリーニング
│   └── notify.ts        ← Discord 通知
├── .env                 ← 環境変数（Git 管理外）
├── .env.example
└── package.json
```

---

## トラブルシューティング

| 症状 | 対処 |
|------|------|
| `gws: command not found` | `npm install -g @googleworkspace/cli` を再実行 |
| `gws` が 403 エラー | `gws auth login -s youtube` で再認証 |
| 字幕が 2 時間経っても来ない | YouTube Studio でステータス確認。`POLL_TIMEOUT_MS` を延長することも可 |
| Discord に通知が来ない | `.env` の `DISCORD_WEBHOOK_URL` を確認 |
