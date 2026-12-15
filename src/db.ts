import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      repo TEXT NOT NULL,
      pr_number INT NOT NULL,
      head_sha TEXT,
      files_reviewed INT,
      issues_found INT,
      failed_files INT,
      duration_ms INT,
      model TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    )`);
}

export async function saveReview(r: {
  repo: string;
  prNumber: number;
  headSha: string;
  filesReviewed: number;
  issuesFound: number;
  failedFiles: number;
  durationMs: number;
  model: string;
}) {
  await pool.query(
    `INSERT INTO reviews
      (repo, pr_number, head_sha, files_reviewed, issues_found, failed_files, duration_ms, model)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [r.repo, r.prNumber, r.headSha, r.filesReviewed, r.issuesFound, r.failedFiles, r.durationMs, r.model]
  );
}