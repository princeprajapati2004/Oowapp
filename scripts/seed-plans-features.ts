/**
 * Seed the Plan/Feature/PlanLimit catalog and default plan-feature matrix (idempotent).
 * Run once, and again any time PLAN_CATALOG/FEATURE_CATALOG/PLAN_LIMIT_CATALOG changes:
 * npm run db:seed:plans
 */

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type LimitKey } from "../src/generated/prisma/client";
import { PLAN_CATALOG, FEATURE_CATALOG, DEFAULT_PLAN_FEATURES, PLAN_LIMIT_CATALOG } from "../src/lib/config/plans-features-catalog";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

async function main() {
  for (const plan of PLAN_CATALOG) {
    const data = {
      name: plan.name,
      description: plan.description,
      sortOrder: plan.sortOrder,
      isActive: plan.isActive,
      isArchived: plan.isArchived,
      monthlyPrice: plan.monthlyPrice,
      annualPrice: plan.annualPrice,
      currency: plan.currency,
      isPopular: plan.isPopular,
      trialDays: plan.trialDays,
    };
    await db.plan.upsert({
      where: { code: plan.code },
      update: data,
      create: { code: plan.code, ...data },
    });
  }
  console.log(`Seeded ${PLAN_CATALOG.length} plans.`);

  for (const feature of FEATURE_CATALOG) {
    await db.feature.upsert({
      where: { key: feature.key },
      update: { label: feature.label, description: feature.description, category: feature.category },
      create: feature,
    });
  }
  console.log(`Seeded ${FEATURE_CATALOG.length} features.`);

  const allFeatures = await db.feature.findMany();
  let planFeatureCount = 0;
  for (const [planCode, enabledKeys] of Object.entries(DEFAULT_PLAN_FEATURES)) {
    const plan = await db.plan.findUnique({ where: { code: planCode } });
    if (!plan) {
      console.warn(`Skipping default features for unknown plan code: ${planCode}`);
      continue;
    }
    for (const feature of allFeatures) {
      const enabled = enabledKeys.includes(feature.key);
      await db.planFeature.upsert({
        where: { planId_featureId: { planId: plan.id, featureId: feature.id } },
        update: { enabled },
        create: { planId: plan.id, featureId: feature.id, enabled },
      });
      planFeatureCount += 1;
    }
  }
  console.log(`Seeded ${planFeatureCount} plan-feature entries.`);

  let planLimitCount = 0;
  for (const [planCode, limits] of Object.entries(PLAN_LIMIT_CATALOG)) {
    const plan = await db.plan.findUnique({ where: { code: planCode } });
    if (!plan) {
      console.warn(`Skipping limits for unknown plan code: ${planCode}`);
      continue;
    }
    for (const [limitKey, limitValue] of Object.entries(limits) as [LimitKey, number | null][]) {
      await db.planLimit.upsert({
        where: { planId_limitKey: { planId: plan.id, limitKey } },
        update: { limitValue },
        create: { planId: plan.id, limitKey, limitValue },
      });
      planLimitCount += 1;
    }
  }
  console.log(`Seeded ${planLimitCount} plan-limit entries.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
