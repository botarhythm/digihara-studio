# harappa-pipeline — Implementation Guide for Antigravity Agent

## Project Overview

YouTube & Spotify 配信自動化パイプライン for Digital Harappa University.

**Goal**: `inbox/` フォルダに MP4 を置くだけで、YouTube アップロード → 字幕クリーニング → 公開 → Discord 通知まで全自動で完了する Node.js サービスを TypeScript で実装する。

---

## Repository Layout

```
harappa-pipeline/
├── dict/
│   └── harappa.json        # 固有名詞変換辞書（編集禁止）
├── inbox/                  # 監視対象フォルダ（MP4を手動コピーする場所）
├── output/                 # クリーニング済み SRT の出力先
├── src/
│   ├── index.ts            # エントリーポイント
│   ├── watch.ts            # inbox/ の MP4 検知
│   ├── upload.ts           # YouTube アップロード（gws）
│   ├── captions.ts         # 字幕ポーリング・DL・アップロード（gws）
│   ├── clean.ts            # SRT クリーニング（harappa.json 適用）
│   └── notify.ts           # Discord Webhook 通知
├── package.json
└── tsconfig.json
```

---

## Tech Stack

- **Runtime**: Node.js (TypeScript, tsx で実行)
- **File watch**: chokidar
- **YouTube API**: `gws` CLI（グローバルインストール済み）を `child_process.execSync` / `spawnSync` 経由で呼び出す。YouTube Data API SDK は使わない
- **Discord**: Webhook（`DISCORD_WEBHOOK_URL` 環境変数）
- **Environment**: `.env` ファイル + `dotenv`

---

## Environment Variables (.env)

```env
DISCORD_WEBHOOK_URL=       # Discord の Webhook URL（必須）
YOUTUBE_CHANNEL_ID=        # チャンネル ID（任意、ログ用）
POLL_INTERVAL_MS=300000    # 字幕ポーリング間隔（デフォルト5分）
POLL_TIMEOUT_MS=7200000    # 字幕生成タイムアウト（デフォルト2時間）
```

`.env.example` も作成すること。

---

## Implementation Spec

### src/watch.ts

```typescript
// chokidar で inbox/ を監視
// トリガー条件: .mp4 ファイルが "add" イベントで検知されたとき
// ファイルが書き込み中の可能性があるため、
//   awaitWriteFinish: { stabilityThreshold: 3000, pollInterval: 500 }
//   を必ず設定する
// 検知後 → pipeline(filePath) を呼び出す
```

### src/upload.ts

```typescript
// gws youtube videos insert で動画をアップロード
// privacyStatus: "unlisted"（限定公開）で開始
// タイトルは MP4 ファイル名（拡張子なし）をそのまま使う
// 戻り値: videoId (string)
//
// gws コマンド例:
// gws youtube videos insert \
//   --params '{"part":"snippet,status"}' \
//   --body '{"snippet":{"title":"...","description":""},"status":{"privacyStatus":"unlisted"}}' \
//   --media /path/to/file.mp4
```

### src/captions.ts

```typescript
// Phase 1: ポーリング（字幕生成待機）
//   gws youtube captions list --params '{"part":"snippet","videoId":"VIDEO_ID"}'
//   レスポンスの items に kind="asr" のトラックが現れるまで待機
//   POLL_INTERVAL_MS ごとにリトライ、POLL_TIMEOUT_MS でタイムアウト例外
//
// Phase 2: ダウンロード
//   gws youtube captions download --params '{"id":"CAPTION_ID"}' --output /tmp/raw.srt
//
// Phase 3: クリーニング済みSRTをアップロード
//   既存の ASR トラックを削除してからアップロード
//   gws youtube captions delete --params '{"id":"CAPTION_ID"}'
//   gws youtube captions insert \
//     --params '{"part":"snippet"}' \
//     --body '{"snippet":{"videoId":"VIDEO_ID","language":"ja","name":"クリーニング済み"}}' \
//     --media /path/to/cleaned.srt
//
// Phase 4: 公開設定変更（限定公開 → 公開）
//   gws youtube videos update \
//     --params '{"part":"status"}' \
//     --body '{"id":"VIDEO_ID","status":{"privacyStatus":"public"}}'
```

### src/clean.ts

```typescript
// harappa.json を読み込み、SRT テキストに変換ルールを適用する
//
// harappa.json の構造:
// {
//   "member_name": [{ "from": "スカちゃん", "to": "塚ちゃん", "match": "word_boundary" }],
//   "platform": [...],
//   "tech_term": [...],
//   "noise": [...],
//   "filler": [{ "from": "pattern", "to": "", "match": "regex" }]
// }
//
// match フィールドの処理:
//   "word_boundary" → new RegExp(`\\b${escapeRegExp(from)}\\b`, "g") で置換
//   "regex"         → new RegExp(from, "g") で置換（from はそのままパターン）
//   それ以外 / 未指定 → 単純な String.replaceAll(from, to)
//
// SRT のタイムコード行（00:00:00,000 --> 00:00:00,000）とエントリ番号行には変換を適用しない
// 処理後のファイルを output/ に保存し、ファイルパスを返す
```

### src/notify.ts

```typescript
// Discord Webhook に完了通知を送信
// メッセージ形式:
//   ✅ 配信完了: {タイトル}
//   YouTube: https://youtu.be/{videoId}
//   字幕SRT: （ファイルを添付）
//
// SRT ファイルは multipart/form-data で添付する（fetch + FormData）
// エラー時は ❌ 配信失敗: {エラーメッセージ} を通知
```

### src/index.ts

```typescript
// パイプライン全体の orchestrator
// 処理順: watch → upload → captions(poll) → clean → captions(upload+publish) → notify
// 各ステップで失敗したらエラーを Discord に通知して処理を中断
// 処理済みの MP4 は inbox/processed/ サブフォルダに移動（削除しない）
```

---

## package.json scripts

```json
{
  "scripts": {
    "start": "tsx src/index.ts",
    "dev": "tsx watch src/index.ts"
  }
}
```

## Dependencies

```
chokidar
dotenv
tsx (devDependency)
typescript (devDependency)
@types/node (devDependency)
```

---

## gws Command Notes

- `gws` はグローバルインストール済み（PATH が通っている前提）
- `execSync` の結果は JSON 文字列なので `JSON.parse()` して使う
- `--media` オプションにはファイルの絶対パスを渡す（Windows の場合 `path.resolve()` を使う）
- 認証は事前に `gws auth login -s youtube` 済みの前提（パイプラインコードに認証処理は含めない）

---

## Error Handling Policy

- YouTube アップロード失敗 → Discord に ❌ 通知して終了
- 字幕ポーリングタイムアウト → Discord に ⚠️ タイムアウト通知して終了（動画は公開しない）
- SRT クリーニング失敗 → 生の SRT をそのままアップロードして継続（品質低下を Discord に通知）
- Discord 通知失敗 → ログ出力のみ（通知失敗でパイプライン全体を止めない）

---

## What NOT to implement

- Web UI やフロントエンド（不要）
- YouTube API SDK / googleapis パッケージ（gws で代替）
- Spotify 自動アップロード（API 非公開のため手動運用）
- テストコード（スコープ外）
- Docker / CI/CD 設定（スコープ外）

---

## Implementation Order

1. `package.json` + `tsconfig.json` + `.env.example` を作成
2. `src/clean.ts` を実装・単体確認（dict/harappa.json を参照）
3. `src/notify.ts` を実装（Discord Webhook で疎通確認）
4. `src/upload.ts` を実装
5. `src/captions.ts` を実装
6. `src/watch.ts` を実装
7. `src/index.ts` で全体を繋ぐ
8. `inbox/` に test.mp4 を置いてエンドツーエンド確認

---

## Notes for Agent

- `gws` コマンドの実行前に `which gws` または `gws --version` で存在確認を行うこと
- Windows パスの扱いに注意（`path.win32` vs `path.posix`）
- SRT ファイルのエンコーディングは必ず UTF-8 で読み書きすること
- YouTube の自動字幕（ASR）は動画アップロードから数分〜1時間かかる場合があるため、ポーリングは必ずタイムアウト付きで実装する
