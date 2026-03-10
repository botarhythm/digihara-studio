import "dotenv/config";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { startWatcher } from "./watch.js";
import { uploadToYouTube } from "./upload.js";
import { waitForCaptions, downloadCaption, uploadCleanedCaption, publishVideo } from "./captions.js";
import { cleanSrt } from "./clean.js";
import { notifySuccess, notifyError, notifyWarning } from "./notify.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INBOX_DIR = path.resolve(__dirname, "../inbox");
const PROCESSED_DIR = path.resolve(INBOX_DIR, "processed");
const OUTPUT_DIR = path.resolve(__dirname, "../output");

// ===== 起動チェック =====

function checkPrerequisites(): void {
  if (!process.env.DISCORD_WEBHOOK_URL) {
    console.warn("⚠️  DISCORD_WEBHOOK_URL が未設定です。Discord 通知は無効になります。");
  }

  // gws への依存は排除され、credentials.json を使用します。
  if (!fs.existsSync(path.resolve(process.cwd(), "credentials.json"))) {
    console.error("❌ credentials.json が見つかりません。npx tsx src/setup_auth.ts を実行して認証を完了させてください。");
    process.exit(1);
  }

  console.log(`✅ 認証情報の確認: OK`);
  console.log(`   inbox:  ${INBOX_DIR}`);
  console.log(`   output: ${OUTPUT_DIR}`);
}

// ===== パイプライン本体 =====

async function pipeline(mp4Path: string): Promise<void> {
  const filename = path.basename(mp4Path, ".mp4");
  console.log(`\n${"=".repeat(50)}`);
  console.log(`[pipeline] 開始: ${filename}`);
  console.log(`${"=".repeat(50)}`);

  let videoId = "";

  try {
    // Step 1: YouTube アップロード（限定公開）
    const { videoId: vid, title } = await uploadToYouTube(mp4Path);
    videoId = vid;

    // Step 2: 字幕生成待機
    let captionId: string;
    try {
      captionId = await waitForCaptions(videoId);
    } catch (err) {
      await notifyWarning(
        `字幕生成タイムアウト: ${title}`,
        `videoId=${videoId}\n動画は限定公開のままです。手動で字幕をアップロードしてください。`
      );
      return;
    }

    // Step 3: 字幕ダウンロード
    const rawSrtPath = await downloadCaption(captionId);

    // Step 4: SRT クリーニング
    let cleanedSrtPath: string;
    try {
      cleanedSrtPath = cleanSrt(rawSrtPath, OUTPUT_DIR);
    } catch (err) {
      console.error("[pipeline] SRT クリーニング失敗。生の SRT を使用します:", err);
      await notifyWarning(
        `字幕クリーニング失敗: ${title}`,
        "生の SRT（自動字幕そのまま）でアップロードします。"
      );
      cleanedSrtPath = rawSrtPath;
    }

    // Step 5: クリーニング済み字幕をアップロード + 公開
    await uploadCleanedCaption(videoId, captionId, cleanedSrtPath);
    await publishVideo(videoId);

    // Step 6: Discord 完了通知
    await notifySuccess(title, videoId, cleanedSrtPath);

    // Step 7: 処理済み MP4 を processed/ に移動
    fs.mkdirSync(PROCESSED_DIR, { recursive: true });
    const dest = path.join(PROCESSED_DIR, path.basename(mp4Path));
    fs.renameSync(mp4Path, dest);
    console.log(`[pipeline] MP4 を移動: ${dest}`);

    console.log(`[pipeline] 完了: https://youtu.be/${videoId}\n`);

  } catch (err) {
    console.error("[pipeline] エラー:", err);
    const label = videoId ? `videoId=${videoId}` : mp4Path;
    await notifyError(`配信失敗: ${filename} (${label})`, err);
  }
}

// ===== エントリーポイント =====

console.log("🚀 harappa-pipeline starting...");
fs.mkdirSync(INBOX_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

startWatcher(pipeline);
