import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanSrt } from "./clean.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Create a dummy SRT file for testing
const testSrtContent = `1
00:00:00,000 --> 00:00:05,000
スカちゃん、これはテストです。ラグが発生しています。

2
00:00:05,000 --> 00:00:10,000
DisccordでチャットGBTについて話すぼっちー。

3
00:00:10,000 --> 00:00:15,000
うん。うん。うん。はい。はい。いい、いい、いい。

4
00:00:15,000 --> 00:00:20,000
録終理。
`;

const tempDir = path.resolve(__dirname, "../tmp");
const testSrtPath = path.resolve(tempDir, "test.srt");
const outputDir = path.resolve(__dirname, "../output");

// Setup
fs.mkdirSync(tempDir, { recursive: true });
fs.writeFileSync(testSrtPath, testSrtContent, "utf-8");

console.log("--- Original SRT ---");
console.log(testSrtContent);

// Run cleanSrt
console.log("--- Running cleanSrt ---");
const cleanedPath = cleanSrt(testSrtPath, outputDir);

// Verify output
const cleanedContent = fs.readFileSync(cleanedPath, "utf-8");
console.log("--- Cleaned SRT ---");
console.log(cleanedContent);

console.log("=== DONE ===");
