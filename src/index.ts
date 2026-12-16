import "dotenv/config";
import express from "express";
import crypto from "crypto";
import fs from "fs";
import { App } from "octokit";
import { parseDiff, reviewFile } from "./review";
import { initDb, saveReview } from "./db";
const ghApp = new App({
  appId: process.env.APP_ID!,
  privateKey: fs.readFileSync(process.env.PRIVATE_KEY_PATH!, "utf8"),
});

async function handlePR(payload: any) {
  const started = Date.now();
  const octokit = await ghApp.getInstallationOctokit(payload.installation.id);
  const owner = payload.repository.owner.login;
  const repo = payload.repository.name;
  const pull_number = payload.pull_request.number;
  const headSha = payload.pull_request.head.sha;

  const diff = await octokit.request(
    "GET /repos/{owner}/{repo}/pulls/{pull_number}",
    { owner, repo, pull_number, headers: { accept: "application/vnd.github.v3.diff" } }
  );

  const files = parseDiff(String(diff.data));
  console.log("Reviewing", files.length, "file(s)...");

  // Bot ke purane inline comments (duplicate rokne ke liye)
  const existing = new Set<string>();
  try {
    const old = await octokit.paginate(octokit.rest.pulls.listReviewComments, {
      owner, repo, pull_number, per_page: 100,
    });
    for (const c of old) {
      if (c.user?.type === "Bot") existing.add(`${c.path}:${c.line ?? c.original_line}`);
    }
  } catch (err) {
    console.error("Could not list old comments:", err);
  }

  const inline: { path: string; line: number; side: "RIGHT"; body: string }[] = [];
  const general: string[] = [];
  let failed = 0;

  for (const f of files) {
    try {
      const issues = await reviewFile(f);
      for (const i of issues) {
        const body = `**[${i.severity}]** ${i.issue}\n\n💡 ${i.suggestion}`;
        if (f.validLines.has(i.line)) {
          if (existing.has(`${f.path}:${i.line}`)) continue; // pehle se comment hai
          inline.push({ path: f.path, line: i.line, side: "RIGHT", body });
        } else {
          general.push(
            `- **[${i.severity}]** \`${f.path}\` (line ~${i.line}): ${i.issue}\n  - 💡 ${i.suggestion}`
          );
        }
      }
    } catch (err) {
      failed++;
      console.error("Review failed for", f.path, err);
    }
  }

  if (files.length > 0 && failed === files.length) {
    console.log("All file reviews failed; not posting anything.");
    return;
  }

  const total = inline.length + general.length;

  if (total === 0 && existing.size > 0) {
    console.log("No new issues; skipping duplicate review.");
  } else {
    let summary = "## 🤖 PR Review\n\n";
    summary += total === 0 ? "✅ No major issues found.\n" : `Found **${total}** new issue(s).\n`;
    if (general.length) summary += "\n**Other notes:**\n" + general.join("\n") + "\n";
    if (failed) summary += `\n⚠️ ${failed} file(s) could not be reviewed.\n`;

    try {
      await octokit.rest.pulls.createReview({
        owner, repo, pull_number,
        commit_id: headSha,
        event: "COMMENT",
        body: summary,
        comments: inline,
      });
    } catch (err) {
      console.error("createReview failed, falling back to a normal comment:", err);
      const fallback =
        summary + "\n" + inline.map((c) => `- \`${c.path}\` L${c.line}: ${c.body}`).join("\n");
      await octokit.rest.issues.createComment({ owner, repo, issue_number: pull_number, body: fallback });
    }
  }

  try {
    await saveReview({
      repo: `${owner}/${repo}`,
      prNumber: pull_number,
      headSha,
      filesReviewed: files.length,
      issuesFound: total,
      failedFiles: failed,
      durationMs: Date.now() - started,
      model: process.env.GEMINI_MODEL || "default",
    });
  } catch (err) {
    console.error("Could not save review to DB:", err);
  }
  console.log("Review done for PR", pull_number, "- new issues:", total);
}

const app = express();
app.use(express.raw({ type: "application/json" }));

app.post("/webhook", (req, res) => {
  const sig = req.headers["x-hub-signature-256"] as string;
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", process.env.WEBHOOK_SECRET!)
      .update(req.body)
      .digest("hex");

  if (
    !sig ||
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return res.status(401).send("Invalid signature");
  }

  const event = req.headers["x-github-event"];
  const payload = JSON.parse(req.body.toString());
  if (
  event === "pull_request" &&
  ["opened", "synchronize", "reopened"].includes(payload.action)
) {
  console.log(payload.action, payload.pull_request.number, payload.repository.full_name);
  handlePR(payload).catch(console.error);
}
  res.status(200).send("ok");
});

app.get("/", (_req, res) => res.send("PR Review Agent running"));
initDb().then(() => console.log("DB ready")).catch(console.error);
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Listening on", PORT));