// Applies the schema to whatever database DATABASE_URL points at, run as
// part of `npm run build`. Postgres has a real migration history
// (prisma/migrations), so it gets `migrate deploy`. MySQL/MariaDB has no
// migration history yet — those migrations are Postgres SQL and won't run
// against MySQL — so it gets `prisma db push` instead, which syncs the
// schema directly without needing one.
//
// P3005 handling: if the database already has tables but no migration history,
// Prisma throws P3005. We baseline by marking every migration as applied
// (without re-running them), then retry migrate deploy.
import "dotenv/config";
import { execSync, spawnSync } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { detectDbProvider } from "./detect-db-provider.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function baseline() {
  const migrationsDir = join(root, "prisma", "migrations");
  if (!existsSync(migrationsDir)) return;
  const migrations = readdirSync(migrationsDir)
    .filter((f) => /^\d{14}_/.test(f))
    .sort();
  console.log(`[db-deploy] Baselining ${migrations.length} migration(s)…`);
  for (const m of migrations) {
    const result = spawnSync(
      "node_modules/.bin/prisma",
      ["migrate", "resolve", "--applied", m],
      { cwd: root, encoding: "utf8" }
    );
    if (result.status !== 0) {
      const out = (result.stdout ?? "") + (result.stderr ?? "");
      // P3008 = migration already recorded as applied — not a failure during baseline
      if (!out.includes("P3008") && !out.toLowerCase().includes("already")) {
        process.stderr.write(out);
        process.exit(result.status ?? 1);
      }
    }
  }
  console.log("[db-deploy] Baseline complete.");
}

function resolveApplied(migrationName) {
  console.log(`[db-deploy] Marking "${migrationName}" as applied…`);
  const r = spawnSync(
    "node_modules/.bin/prisma",
    ["migrate", "resolve", "--applied", migrationName],
    { cwd: root, stdio: "inherit" }
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Runs migrate deploy, auto-recovering from known drift errors (P3005, P3018).
// Each iteration resolves one error; loop until deploy succeeds or hits an
// unrecognised failure.
function deployPostgres(maxRetries = 50) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const result = spawnSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
      cwd: root,
      stdio: ["inherit", "inherit", "pipe"],
      encoding: "utf8",
    });

    if (result.status === 0) return; // success

    const stderr = result.stderr ?? "";

    if (stderr.includes("P3005")) {
      // No migration history — baseline all local migrations then retry
      console.log("[db-deploy] P3005: database already has schema, baselining…");
      baseline();
      continue;
    }

    if (stderr.includes("P3018")) {
      // A migration failed mid-flight because its DDL already exists (schema drift).
      // Mark it as applied so deploy can move on to the next one.
      const match = stderr.match(/Migration name:\s*(\S+)/);
      if (match) {
        console.log(`[db-deploy] P3018: drift detected on "${match[1]}", marking as applied…`);
        resolveApplied(match[1]);
        continue;
      }
    }

    // Unrecognised error — surface it and abort
    process.stderr.write(stderr);
    process.exit(result.status ?? 1);
  }

  console.error("[db-deploy] Max retries reached — check migration state manually.");
  process.exit(1);
}

const provider = detectDbProvider(process.env.DATABASE_URL);

if (provider === "postgresql") {
  console.log(`[db-deploy] Applying migrations for provider "${provider}" using migrate deploy…`);
  deployPostgres();
} else {
  console.log(`[db-deploy] Syncing schema for provider "${provider}" using db push…`);
  execSync("node_modules/.bin/prisma db push --accept-data-loss", { stdio: "inherit" });
}
