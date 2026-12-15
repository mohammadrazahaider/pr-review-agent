# 🤖 AI GitHub Pull Request Review Agent

An automated GitHub App built with **Node.js, TypeScript, Express, Octokit, and Google Gemini** that listens to Pull Request webhook events (`opened`, `synchronize`), inspects code diffs, detects security vulnerabilities and logic bugs, and posts actionable review comments directly on GitHub PRs.

## Architecture

```text
GitHub PR Event (opened / synchronize)
        │
        ▼
Webhook Payload (HMAC-SHA256 verified via @octokit/webhooks)
        │
        ▼
Express Server + Octokit App Auth (Installation Token)
        │
        ▼
PR Diff Fetcher & File Chunker (skips lockfiles, chunks large diffs)
        │
        ▼
Google Gemini LLM (Structured JSON Bug & Security Analysis)
        │
        ▼
Automated PR Review Comment Posted on GitHub