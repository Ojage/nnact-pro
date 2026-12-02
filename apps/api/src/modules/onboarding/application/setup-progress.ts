// Onboarding progress the owner completes or postpones (ONB-01 step 6, ONB-04).
import { eq } from "drizzle-orm";
import { db, organizationOnboarding } from "@nnact/db";
import { ONBOARDING_STEPS } from "@nnact/shared";
import type { OnboardingStateDTO, OnboardingStepDTO, OnboardingStepId } from "@nnact/shared";
import type { Queryable } from "@nnact/db";

export async function onboardingState(orgId: string, database: Queryable = db): Promise<OnboardingStateDTO> {
  const [row] = await database.select().from(organizationOnboarding).where(eq(organizationOnboarding.orgId, orgId)).limit(1);
  const saved = row?.steps ?? {};
  const steps: OnboardingStepDTO[] = ONBOARDING_STEPS.map((step) => {
    const entry: { status: "done" | "skipped"; at: string } | undefined = saved[step.id];
    return { id: step.id, label: step.label, status: entry?.status ?? "todo", at: entry?.at ?? null };
  });
  return {
    // Organizations created before onboarding existed are treated as set up.
    status: row?.status ?? "completed",
    steps,
    completedCount: steps.filter((step) => step.status !== "todo").length,
    totalCount: steps.length,
  };
}

export async function markStep(orgId: string, userId: string, step: OnboardingStepId, status: "done" | "skipped" | "todo"): Promise<OnboardingStateDTO> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(organizationOnboarding).where(eq(organizationOnboarding.orgId, orgId)).for("update").limit(1);
    const steps = { ...(row?.steps ?? {}) };
    if (status === "todo") delete steps[step];
    else steps[step] = { status, at: new Date().toISOString() };
    if (row) {
      await tx.update(organizationOnboarding).set({ steps, updatedBy: userId, updatedAt: new Date() }).where(eq(organizationOnboarding.orgId, orgId));
    } else {
      await tx.insert(organizationOnboarding).values({ orgId, steps, updatedBy: userId });
    }
    return onboardingState(orgId, tx);
  });
}

export async function setOnboardingStatus(orgId: string, userId: string, status: "in_progress" | "postponed" | "completed"): Promise<OnboardingStateDTO> {
  const now = new Date();
  await db
    .insert(organizationOnboarding)
    .values({ orgId, status, updatedBy: userId, completedAt: status === "completed" ? now : null })
    .onConflictDoUpdate({
      target: organizationOnboarding.orgId,
      set: { status, updatedBy: userId, updatedAt: now, completedAt: status === "completed" ? now : null },
    });
  return onboardingState(orgId);
}
