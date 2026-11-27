// Runs SQL files in supabase/migrations that have not been applied yet.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });

const ref = "pvfbawrpnpranfcisfsa";
let url = process.env.DATABASE_URL?.trim();
if (!url) {
  const pw = process.env.DATABASE_PASSWORD?.trim();
  if (!pw) {
    console.error("Set DATABASE_PASSWORD (or DATABASE_URL) in .env.local first.");
    process.exit(1);
  }
  url = `postgresql://postgres:${encodeURIComponent(pw)}@db.${ref}.supabase.co:5432/postgres`;
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
await client.query(`create table if not exists ft_migrations (name text primary key, applied_at timestamptz not null default now())`);
await client.query(`alter table ft_migrations enable row level security`);
const done = new Set((await client.query("select name from ft_migrations")).rows.map((r) => r.name));
const dir = "supabase/migrations";
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) continue;
  console.log(`Applying ${file} ...`);
  const sql = readFileSync(join(dir, file), "utf8");
  try {
    await client.query("begin");
    await client.query(sql);
    await client.query("insert into ft_migrations (name) values ($1)", [file]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error(`Failed on ${file}:`, e.message);
    process.exit(1);
  }
}
console.log("Database is up to date.");
await client.end();
