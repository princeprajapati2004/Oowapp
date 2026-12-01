// Playwright Test transpiles .spec.ts files to CommonJS, which can't load
// src/generated/prisma/client.ts (it uses `import.meta`, ESM-only, no CJS
// equivalent exists). Running fixture creation here instead, via `npx tsx`
// as a genuine ESM subprocess (same tool this repo's own scripts/*.ts
// already use), sidesteps that entirely — the spec file only ever
// JSON-in/JSON-out through this CLI, never imports Prisma itself.
import * as fixtures from "../fixtures";

async function main() {
  const [command, argsB64] = process.argv.slice(2);
  const args = argsB64 ? JSON.parse(Buffer.from(argsB64, "base64").toString("utf8")) : {};
  let result: unknown;

  switch (command) {
    case "createTestAdminAndShop":
      result = await fixtures.createTestAdminAndShop(args.shopOverrides ?? {});
      break;
    case "createTestCategory":
      result = await fixtures.createTestCategory(args.shopId, args.name);
      break;
    case "createTestProduct":
      result = await fixtures.createTestProduct(args.shopId, args.categoryId, args.overrides ?? {});
      break;
    case "sessionCookieFor":
      result = await fixtures.sessionCookieFor(args.adminId, args.shopId);
      break;
    case "cleanupTestAdmin":
      await fixtures.cleanupTestAdmin(args.adminId);
      result = { ok: true };
      break;
    case "createTestSuperAdmin":
      result = await fixtures.createTestSuperAdmin();
      break;
    case "cleanupTestSuperAdmin":
      await fixtures.cleanupTestSuperAdmin(args.id);
      result = { ok: true };
      break;
    default:
      throw new Error(`Unknown fixture command: ${command}`);
  }

  process.stdout.write(JSON.stringify(result));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
