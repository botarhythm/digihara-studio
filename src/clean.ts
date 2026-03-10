import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ===== harappa.json の型定義 =====

type MatchType = "word_boundary" | "regex" | "exact" | "case_insensitive";

interface RuleEntry {
  from?: string;
  pattern?: string;
  to: string;
  match?: MatchType;
}

interface RuleCategory {
  category: string;
  note?: string;
  entries: RuleEntry[];
}

interface HarappaDict {
  _meta?: any;
  rules: RuleCategory[];
  members?: any;
}

// ===== ユーティリティ =====

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyRule(text: string, rule: RuleEntry): string {
  const match = rule.match ?? "exact";
  const source = rule.from ?? rule.pattern;
  if (!source) return text;

  if (match === "regex") {
    return text.replace(new RegExp(source, "g"), rule.to);
  }
  if (match === "word_boundary") {
    return text.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(source)}(?![\\p{L}\\p{N}])`, "gu"),
      rule.to
    );
  }
  if (match === "case_insensitive") {
    return text.replace(new RegExp(escapeRegExp(source), "gi"), rule.to);
  }
  // exact（デフォルト）
  return text.split(source).join(rule.to);
}

// SRT のタイムコード行かどうか判定
function isTimecode(line: string): boolean {
  return /^\d{2}:\d{2}:\d{2}[,\.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,\.]\d{3}/.test(line);
}

// SRT のエントリ番号行かどうか判定（数字のみの行）
function isEntryNumber(line: string): boolean {
  return /^\d+$/.test(line.trim());
}

// ===== メイン処理 =====

export function cleanSrt(inputPath: string, outputDir: string): string {
  // 辞書読み込み
  const dictPath = path.resolve(__dirname, "../dict/harappa.json");
  const dict: HarappaDict = JSON.parse(fs.readFileSync(dictPath, "utf-8"));

  // 全ルールをフラットに展開
  const allRules: RuleEntry[] = dict.rules.flatMap(category => category.entries);

  // SRT 読み込み
  const raw = fs.readFileSync(inputPath, "utf-8");
  const lines = raw.replace(/\r\n/g, "\n").split("\n");

  // 行ごとに変換（タイムコード行とエントリ番号行はスキップ）
  const cleaned = lines.map((line) => {
    if (isTimecode(line) || isEntryNumber(line)) return line;
    let result = line;
    for (const rule of allRules) {
      result = applyRule(result, rule);
    }
    return result;
  });

  // 出力パス
  const basename = path.basename(inputPath, path.extname(inputPath));
  const outputPath = path.resolve(outputDir, `${basename}_cleaned.srt`);

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, cleaned.join("\n"), "utf-8");

  console.log(`[clean] ${inputPath} → ${outputPath}`);
  return outputPath;
}
