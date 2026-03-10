import fs from "node:fs";
import path from "node:path";

const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL ?? "";

export async function notifySuccess(
  title: string,
  videoId: string,
  srtPath: string
): Promise<void> {
  if (!WEBHOOK_URL) {
    console.warn("[notify] DISCORD_WEBHOOK_URL が未設定です。通知をスキップします。");
    return;
  }

  const content = [
    `✅ **配信完了: ${title}**`,
    `YouTube: https://youtu.be/${videoId}`,
    `Spotify アップロードは手動で行ってください（添付 SRT を使用）`,
  ].join("\n");

  const formData = new FormData();
  formData.append("payload_json", JSON.stringify({ content }));

  // SRT ファイルを添付
  if (fs.existsSync(srtPath)) {
    const srtBuffer = fs.readFileSync(srtPath);
    const filename = path.basename(srtPath);
    formData.append("file", new Blob([srtBuffer], { type: "text/plain" }), filename);
  }

  const res = await fetch(WEBHOOK_URL, { method: "POST", body: formData });
  if (!res.ok) {
    console.error(`[notify] Discord Webhook エラー: ${res.status} ${res.statusText}`);
  } else {
    console.log("[notify] Discord に完了通知を送信しました");
  }
}

export async function notifyError(title: string, error: unknown): Promise<void> {
  if (!WEBHOOK_URL) return;

  const message = error instanceof Error ? error.message : String(error);
  const content = `❌ **配信失敗: ${title}**\n\`\`\`\n${message}\n\`\`\``;

  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  } catch {
    console.error("[notify] Discord エラー通知の送信に失敗しました");
  }
}

export async function notifyWarning(title: string, message: string): Promise<void> {
  if (!WEBHOOK_URL) return;

  const content = `⚠️ **${title}**\n${message}`;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  } catch {
    console.error("[notify] Discord 警告通知の送信に失敗しました");
  }
}
