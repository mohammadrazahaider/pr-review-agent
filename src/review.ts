import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

export type Issue = {
  line: number;
  severity: "high" | "medium" | "low";
  issue: string;
  suggestion: string;
};

export type FileDiff = {
  path: string;
  numbered: string;
  validLines: Set<number>;
};

const PROMPT = `You are a senior software engineer doing a code review.
Review the file changes below. Report only real problems: bugs, security
vulnerabilities, crashes, or serious performance issues. Ignore trivial style.
Write in clear, concise English.

Each line below starts with its line number in the new file, then "+" if the
line was added or a space if it is unchanged context. Use these exact line
numbers. Prefer commenting on added lines.

Return ONLY a JSON array. Each item must be:
{"line": number, "severity": "high"|"medium"|"low", "issue": string, "suggestion": string}
If there are no real problems, return [].`;

// Diff ko file-wise todta hai aur har line ko new-file ka line number deta hai
export function parseDiff(diff: string): FileDiff[] {
  const files: FileDiff[] = [];
  for (const chunk of diff.split(/^(?=diff --git )/m)) {
    const m = chunk.match(/^diff --git a\/(.+?) b\/(.+)$/m);
    if (!m) continue;
    const path = m[2];
    if (path.includes("package-lock.json")) continue;

    const validLines = new Set<number>();
    const out: string[] = [];
    let newLine = 0;
    let inHunk = false;

    for (const line of chunk.split("\n")) {
      const h = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (h) {
        newLine = parseInt(h[1], 10);
        inHunk = true;
        continue;
      }
      if (!inHunk) continue;
      if (line.startsWith("+")) {
        validLines.add(newLine);
        out.push(`${newLine} + ${line.slice(1)}`);
        newLine++;
      } else if (line.startsWith(" ")) {
        validLines.add(newLine);
        out.push(`${newLine}   ${line.slice(1)}`);
        newLine++;
      }
      // "-" (removed) lines aur "\" lines skip
    }
    if (out.length) {
      files.push({ path, numbered: out.join("\n").slice(0, 15000), validLines });
    }
  }
  return files;
}

// Fail hone par error throw karta hai (khali [] nahi), 1 retry ke saath
export async function reviewFile(f: FileDiff): Promise<Issue[]> {
  const prompt = `${PROMPT}\n\nFILE: ${f.path}\n${f.numbered}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
      const parsed = JSON.parse(res.text ?? "[]");
      if (!Array.isArray(parsed)) throw new Error("LLM did not return an array");
      return parsed;
    } catch (err) {
      if (attempt === 2) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  return [];
}