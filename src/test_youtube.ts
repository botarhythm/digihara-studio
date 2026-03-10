import { getYouTubeClient } from "./youtube.js";

async function testYouTube() {
  console.log("YouTube APIの認証テストを開始します...");
  try {
    const youtube = getYouTubeClient();
    const res = await youtube.channels.list({
      part: ["snippet"],
      mine: true,
    });
    
    console.log("✅ 認証成功！チャンネル情報:");
    const channel = res.data.items?.[0];
    if (channel) {
      console.log(`  - ID: ${channel.id}`);
      console.log(`  - タイトル: ${channel.snippet?.title}`);
    } else {
      console.log("  チャンネルが見つかりませんでした。");
    }
  } catch (error) {
    console.error("❌ 認証テスト失敗:", error);
  }
}

testYouTube();
