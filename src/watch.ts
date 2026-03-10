import chokidar from "chokidar";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INBOX_DIR = path.resolve(__dirname, "../inbox");

export function startWatcher(
  onDetected: (filePath: string) => Promise<void>
): void {
  console.log(`[watch] 監視開始: ${INBOX_DIR}`);

  const watcher = chokidar.watch(INBOX_DIR, {
    // inbox/processed/ サブフォルダは監視しない
    ignored: [/processed[/\\]/, /\.gitkeep$/],
    persistent: true,
    // ファイルの書き込みが完全に終わるまで待機（コピー中の誤トリガー防止）
    awaitWriteFinish: {
      stabilityThreshold: 3000, // 3秒間変化がなければ完了とみなす
      pollInterval: 500,
    },
  });

  watcher.on("add", (filePath) => {
    if (!filePath.endsWith(".mp4")) return;

    console.log(`[watch] MP4 を検知: ${path.basename(filePath)}`);
    onDetected(filePath).catch((err) => {
      console.error("[watch] パイプラインエラー:", err);
    });
  });

  watcher.on("error", (err) => {
    console.error("[watch] 監視エラー:", err);
  });
}
