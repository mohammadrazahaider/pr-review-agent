import "dotenv/config";
import express from "express";
import crypto from "crypto";
import fs from "fs";
import { App } from "octokit";
import { reviewDiff, splitDiffByFile, Issue } from "./review.js";
const ghApp = new App({
  appId: process.env.APP_ID!,
  privateKey: fs.readFileSync(process.env.PRIVATE_KEY_PATH!, "utf8"),
});

async function handlePR(payload: any) {
  const octokit = await ghApp.getInstallationOctokit(payload.installation.id);
  const owner = payload.repository.owner.login;
  const repo = payload.repository.name;
  const pull_number = payload.pull_request.number;

  const diff = await octokit.request(
    "GET /repos/{owner}/{repo}/pulls/{pull_number}",
    { owner, repo, pull_number, headers: { accept: "application/vnd.github.v3.diff" } }
  );

  const chunks = splitDiffByFile(String(diff.data))
    .filter((c) => !c.includes("package-lock.json"))
    .map((c) => c.slice(0, 15000));

  console.log("Reviewing", chunks.length, "file(s)...");
  const all: Issue[] = [];
  for (const chunk of chunks) {
    all.push(...(await reviewDiff(chunk)));
  }

  const body =
    all.length === 0
      ? "✅ No major issues found."
      : "## 🤖 PR Review\n\n" +
        all
          .map(
            (i) =>
              `- **[${i.severity}]** \`${i.file}\` (line ~${i.line}): ${i.issue}\n  💡 ${i.suggestion}`
          )
          .join("\n");

  await octokit.rest.issues.createComment({
    owner,
    repo,
    issue_number: pull_number,
    body,
  });
  console.log("Review posted on PR", pull_number, "- issues:", all.length);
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

app.listen(3000, () => console.log("Listening on 3000"));