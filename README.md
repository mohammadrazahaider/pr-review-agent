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