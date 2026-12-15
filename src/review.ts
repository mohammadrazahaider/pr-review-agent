import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

export type Issue = {
  file: string;
  line: number;
  severity: "high" | "medium" | "low";
  issue: string;
  suggestion: string;
};

const PROMPT = `You are a senior software engineer doing a code review.
Review the git diff below. Report only real problems: bugs, security
vulnerabilities, crashes, or serious performance issues. Ignore trivial style.
Write in clear, concise English.

Return ONLY a JSON array. Each item must be:
{"file": string, "line": number, "severity": "high"|"medium"|"low", "issue": string, "suggestion": string}
"line" is the line number in the NEW version of the file (approximate is ok).
If there are no real problems, return [].`;

export function splitDiffByFile(diff: string): string[] {
  return diff.split(/^(?=diff --git )/m).filter(Boolean);
}

export async function reviewDiff(diff: string): Promise<Issue[]> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `${PROMPT}\n\nDIFF:\n${diff}`,
      config: { responseMimeType: "application/json" },
    });
    return JSON.parse(response.text ?? "[]");
  } catch (err) {
    console.error("LLM review failed:", err);
    return [];
  }
}