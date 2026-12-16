# 🤖 AI GitHub Pull Request Review Agent

A GitHub App that automatically reviews pull requests using an LLM (Gemini) and posts **line-level inline comments** on bugs and security issues, like a human reviewer.

**Live example:** [PR with AI review comments](https://github.com/mohammadrazahaider/test-repo/pull/3)

![demo](docs/demo.gif)

## Features

- GitHub App with webhook signature (HMAC SHA-256) verification
- Fetches PR diffs through installation-token authentication (Octokit)
- Custom diff parser that maps every finding to the exact line in the new file
- Inline review comments posted through the GitHub Reviews API, with a fallback summary comment
- LLM retry logic; if the model fails, the bot posts nothing instead of a false "all clear"
- Duplicate-comment suppression across repeated pushes to the same PR
- Review history (repo, PR, files, issues, latency) stored in PostgreSQL (Neon)
- Deployed on Render

## Architecture

```mermaid
flowchart LR
  A["PR opened or updated"] --> B["GitHub App webhook"]
  B --> C["Express server on Render - HMAC check"]
  C --> D["Fetch PR diff with Octokit"]
  D --> E["Diff parser - per file with line numbers"]
  E --> F["Gemini review - JSON findings"]
  F --> G["Skip comments the bot already posted"]
  G --> H["Post inline review comments"]
  C --> I[("Neon Postgres - review history")]
```

## Evaluation & Benchmarks

Evaluated against a 20-case benchmark suite (`evals/cases.ts`) covering 12 vulnerable/buggy diffs (SQL injection, XSS, command injection, hardcoded secrets, off-by-one, null dereference, missing `await`, infinite loops) and 8 clean diffs.

| Metric | Result | Notes |
| :--- | :--- | :--- |
| **Total Test Cases** | `20` | 12 buggy cases, 8 clean cases |
| **Detection Rate (Recall)** | `12/12 (100%)` | Caught all security & logic bugs |
| **False Alarm Rate (FPR)** | `1/8 (13%)` | 7/8 clean PRs passed without noise |
| **Average Latency** | `3.93s` (`3928 ms`) | End-to-end LLM review response time |
| **P95 Latency** | `7.91s` (`7910 ms`) | 95th percentile response time |
| **Runtime Errors** | `0` | 100% completion across all runs |

Full per-case results are available in [`evals/results.json`](evals/results.json).
