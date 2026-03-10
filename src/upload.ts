import path from "node:path";
import fs from "node:fs";
import { getYouTubeClient } from "./youtube.js";

interface UploadResult {
  videoId: string;
  title: string;
}

export async function uploadToYouTube(mp4Path: string): Promise<UploadResult> {
  const title = path.basename(mp4Path, path.extname(mp4Path));
  const absolutePath = path.resolve(mp4Path);

  console.log(`[upload] アップロード開始: ${title}`);

  const youtube = getYouTubeClient();

  const res = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title,
        description: "Digital Harappa University — 自動アップロード",
        tags: ["デジタル原っぱ大学", "harappa"],
      },
      status: {
        privacyStatus: "unlisted", // 限定公開でスタート
      },
    },
    media: {
      body: fs.createReadStream(absolutePath),
    },
  });

  const videoId = res.data.id;
  if (!videoId) {
    throw new Error(`videoId が取得できませんでした。レスポンス: ${JSON.stringify(res.data)}`);
  }

  console.log(`[upload] 完了: videoId=${videoId}`);
  return { videoId, title };
}
