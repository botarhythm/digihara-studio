import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notifySuccess, notifyError, notifyWarning } from "./notify.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runTests() {
  console.log("=== Testing notify.ts ===");
  
  if (!process.env.DISCORD_WEBHOOK_URL) {
    console.error("❌ エラー: .env ファイルに DISCORD_WEBHOOK_URL が設定されていません。");
    console.log("テストを中断します。");
    return;
  }

  try {
    console.log("1. テスト: 成功通知 (notifySuccess)");
    // クリーニング済みのテスト SRT を使用
    const dummySrtPath = path.resolve(__dirname, "../output/test_cleaned.srt");
    await notifySuccess("【テスト】配信完了タイトル", "dummy_video_id", dummySrtPath);
    
    console.log("\n2. テスト: 警告通知 (notifyWarning)");
    await notifyWarning("【テスト】警告タイトル", "これはテストの警告メッセージです。");
    
    console.log("\n3. テスト: エラー通知 (notifyError)");
    await notifyError("【テスト】エラータイトル", new Error("テスト用の疑似エラーです。"));
    
    console.log("\n✅ すべての通知テストが完了しました。Discordチャンネルを確認してください。");
  } catch (err) {
    console.error("❌ テスト実行中にエラーが発生しました:", err);
  }
}

runTests();
