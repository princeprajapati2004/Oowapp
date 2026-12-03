// Applies Prisma migrations to the local test database (localhost:5433).
// Run once after `npm run test:db:up` to initialise the schema.
import { spawnSync } from "node:child_process";

const TEST_DATABASE_URL = "postgresql://test:test@localhost:5433/oowapp_test";

console.log("[setup-test-db] Running prisma migrate deploy against test database…");

const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  stdio: "inherit",
  shell: true,
});

process.exit(result.status ?? 0);
