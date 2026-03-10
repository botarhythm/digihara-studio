import { spawnSync } from "node:child_process";
import path from "node:path";
import { google, youtube_v3 } from "googleapis";

import fs from "node:fs";

/**
 * credentials.json から認証情報を読み込み、認証済みの YouTube API クライアントを返します。
 * Windows 環境等で Node の child_process かOSキーリングにアクセスできない問題の回避策です。
 */
export function getYouTubeClient(): youtube_v3.Youtube {
  const credPath = path.resolve(process.cwd(), "credentials.json");

  if (!fs.existsSync(credPath)) {
    throw new Error(
      "認証情報が見つかりません。以下のコマンドを実行して credentials.json を生成してください:\n" +
      "npx tsx src/setup_auth.ts"
    );
  }

  const credentialsStr = fs.readFileSync(credPath, "utf-8").trim();
  if (!credentialsStr) {
    throw new Error("credentials.json が空です。正しくエクスポートされているか確認してください。");
  }

  const credentials = JSON.parse(credentialsStr);

  const oauth2Client = new google.auth.OAuth2(
    credentials.client_id,
    credentials.client_secret
  );
  oauth2Client.setCredentials({
    refresh_token: credentials.refresh_token,
  });

  return google.youtube({
    version: "v3",
    auth: oauth2Client,
  });
}
