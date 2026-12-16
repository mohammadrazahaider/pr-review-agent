import "dotenv/config";
import fs from "fs";
import { parseDiff, reviewFile, Issue } from "../src/review";
import { cases } from "./cases";

function makeDiff(path: string, code: string) {
  const lines = code.trimEnd().split("\n");
  return (
    `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n` +
    `@@ -0,0 +1,${lines.length} @@\n` +
    lines.map((l) => "+" + l).join("\n") +
    "\n"
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const rows: { name: string; type: string; outcome: string; issues: number; ms: number }[] = [];

  for (const c of cases) {
    const files = parseDiff(makeDiff(c.file, c.code));
    const start = Date.now();
    const issues: Issue[] = [];
    let error = false;
    try {
      for (const f of files) issues.push(...(await reviewFile(f)));
    } catch (e) {
      error = true;
      console.error("ERROR in", c.name, e);
    }
    const ms = Date.now() - start;
    const isBug = c.bugLines.length > 0;
    let outcome: string;
    if (error) outcome = "ERROR";
    else if (isBug) {
      const lo = Math.min(...c.bugLines) - 1;
      const hi = Math.max(...c.bugLines) + 1;
      outcome = issues.some((i) => i.line >= lo && i.line <= hi) ? "TP" : "FN";
    } else {
      outcome = issues.length ? "FP" : "TN";
    }

    rows.push({ name: c.name, type: isBug ? "bug" : "clean", outcome, issues: issues.length, ms });
    console.log(`${outcome.padEnd(5)} ${c.name} (${ms} ms, ${issues.length} issue(s))`);
    await sleep(5000); // free-tier rate limit se bachne ke liye
  }

  const ok = rows.filter((r) => r.outcome !== "ERROR");
  const bugs = ok.filter((r) => r.type === "bug");
  const clean = ok.filter((r) => r.type === "clean");
  const tp = bugs.filter((r) => r.outcome === "TP").length;
  const fp = clean.filter((r) => r.outcome === "FP").length;
  const times = ok.map((r) => r.ms).sort((a, b) => a - b);
  const avg = Math.round(times.reduce((a, b) => a + b, 0) / (times.length || 1));
  const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))] ?? 0;

  const summary = {
    total_cases: rows.length,
    errored: rows.length - ok.length,
    detection_rate: `${tp}/${bugs.length} (${Math.round((tp / (bugs.length || 1)) * 100)}%)`,
    false_alarm_rate: `${fp}/${clean.length} (${Math.round((fp / (clean.length || 1)) * 100)}%)`,
    avg_latency_ms: avg,
    p95_latency_ms: p95,
  };
  console.log("\n===== SUMMARY =====");
  console.log(summary);
  fs.writeFileSync("evals/results.json", JSON.stringify({ summary, rows }, null, 2));
  console.log("Saved evals/results.json");
}

main();