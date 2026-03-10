import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getYouTubeClient } from "./youtube.js";

const POLL_INTERVAL = Number(process.env.POLL_INTERVAL_MS ?? 300_000); // 5分
const POLL_TIMEOUT = Number(process.env.POLL_TIMEOUT_MS ?? 7_200_000); // 2時間

// ===== Phase 1: 字幕生成待機 =====

export async function waitForCaptions(videoId: string): Promise<string> {
  console.log(`[captions] 字幕生成待機中... videoId=${videoId}`);
  const deadline = Date.now() + POLL_TIMEOUT;
  const youtube = getYouTubeClient();

  while (Date.now() < deadline) {
    const res = await youtube.captions.list({
      part: ["snippet"],
      videoId,
    });

    const items = res.data.items ?? [];
    const asr = items.find((item) => item.snippet?.trackKind === "ASR" || item.snippet?.trackKind === "asr");

    if (asr?.id) {
      console.log(`[captions] ASR 字幕検出: captionId=${asr.id}`);
      return asr.id;
    }

    console.log(`[captions] まだ生成されていません。${POLL_INTERVAL / 60000}分後に再試行...`);
    await sleep(POLL_INTERVAL);
  }

  throw new Error(`字幕生成タイムアウト（${POLL_TIMEOUT / 3600000}時間経過）。videoId=${videoId}`);
}

// ===== Phase 2: 字幕ダウンロード =====

export async function downloadCaption(captionId: string): Promise<string> {
  const tmpPath = path.join(os.tmpdir(), `harappa_raw_${Date.now()}.srt`);
  console.log(`[captions] 字幕ダウンロード: captionId=${captionId}`);

  const youtube = getYouTubeClient();
  const res = await youtube.captions.download(
    {
      id: captionId,
      tfmt: "srt",
    },
    { responseType: "stream" }
  );

  return new Promise((resolve, reject) => {
    const dest = fs.createWriteStream(tmpPath);
    res.data
      .on("end", () => {
        console.log(`[captions] ダウンロード完了: ${tmpPath}`);
        resolve(tmpPath);
      })
      .on("error", (err) => reject(err))
      .pipe(dest);
  });
}

// ===== Phase 3: クリーニング済みSRTをアップロード =====

export async function uploadCleanedCaption(
  videoId: string,
  oldCaptionId: string,
  cleanedSrtPath: string
): Promise<void> {
  const youtube = getYouTubeClient();

  // 古い ASR トラックを削除
  console.log(`[captions] ASR トラック削除: captionId=${oldCaptionId}`);
  try {
    await youtube.captions.delete({ id: oldCaptionId });
  } catch (err: any) {
    console.warn(`[captions] ASRトラックの削除に失敗しました（無視して続行します）: ${err.message}`);
  }

  console.log(`[captions] クリーニング済み字幕アップロード: ${cleanedSrtPath}`);
  await youtube.captions.insert({
    part: ["snippet"],
    requestBody: {
      snippet: {
        videoId,
        language: "ja",
        name: "クリーニング済み (harappa-pipeline)",
      },
    },
    media: {
      body: fs.createReadStream(cleanedSrtPath),
    },
  });

  console.log("[captions] 字幕アップロード完了");
}

// ===== Phase 4: 公開設定変更 =====

export async function publishVideo(videoId: string): Promise<void> {
  console.log(`[captions] 動画を公開に変更: videoId=${videoId}`);
  const youtube = getYouTubeClient();

  await youtube.videos.update({
    part: ["status"],
    requestBody: {
      id: videoId,
      status: { privacyStatus: "public" },
    },
  });

  console.log(`[captions] 公開完了: https://youtu.be/${videoId}`);
}

// ===== ユーティリティ =====

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
