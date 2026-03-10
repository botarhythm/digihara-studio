import { google } from "googleapis";
import * as http from "node:http";
import * as url from "node:url";
import * as fs from "node:fs";
import * as path from "node:path";
import { exec } from "node:child_process";
import * as os from "node:os";

import "dotenv/config";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("❌ .env ファイルに GOOGLE_CLIENT_ID と GOOGLE_CLIENT_SECRET が設定されていません。");
  process.exit(1);
}

const REDIRECT_URI = "http://localhost:3000/oauth2callback";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.force-ssl",
];

const CREDENTIALS_PATH = path.resolve(process.cwd(), "credentials.json");

async function runAuthFlow() {
  const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent", // 必ず refresh_token を取得するために必要
  });

  const server = http.createServer(async (req, res) => {
    try {
      if (req.url && req.url.startsWith("/oauth2callback")) {
        const parsedUrl = url.parse(req.url, true);
        const code = parsedUrl.query.code as string;

        if (code) {
          console.log("\n認証コードを受信しました。トークンを取得しています...");
          const { tokens } = await oauth2Client.getToken(code);

          oauth2Client.setCredentials(tokens);
          
          const credentialsToSave = {
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET,
            refresh_token: tokens.refresh_token,
          };

          fs.writeFileSync(CREDENTIALS_PATH, JSON.stringify(credentialsToSave, null, 2), "utf-8");
          console.log(`\n✅ 認証成功！ credentials.json を保存しました。\nPATH: ${CREDENTIALS_PATH}`);
          
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end("<h1>認証に成功しました！</h1><p>このタブを閉じてターミナルに戻ってください。</p>");

          server.close(() => {
            console.log("\nセットアップ完了です。 npx tsx src/test_youtube.ts を実行してテストしてください。");
            process.exit(0);
          });
        } else {
          res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
          res.end("<h1>認証エラー</h1><p>認証コードが取得できませんでした。</p>");
        }
      }
    } catch (error: any) {
      console.error("トークンの取得に失敗しました:", error);
      res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<h1>サーバーエラー</h1><p>${error.message}</p>`);
    }
  });

  server.listen(3000, () => {
    console.log("以下のURLをブラウザで開いて、Googleアカウントで認証してください:\n");
    console.log(authUrl);
    console.log("\nブラウザからのコールバックを待機しています...");
    
    // Windows環境の場合は自動でブラウザを開く
    if (os.platform() === 'win32') {
      exec(`start "" "${authUrl}"`);
    } else if (os.platform() === 'darwin') {
      exec(`open "${authUrl}"`);
    }
  });
}

runAuthFlow().catch(console.error);
