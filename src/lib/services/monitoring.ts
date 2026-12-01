// Thin, always-safe wrapper around Sentry for the handful of call sites that
// want to log a specific business event (order created, payment
// success/failure — see Docs/PHASE_1_AND_2.md §2.3) beyond what
// instrumentation.ts's onRequestError already captures automatically for
// uncaught errors. Inert when SENTRY_DSN isn't set (see instrumentation.ts's
// register()) and never throws — a monitoring call must never be able to
// break the request it's observing.
export function logBusinessEvent(
  message: string,
  level: "info" | "warning" | "error",
  data: Record<string, unknown>
): void {
  if (!process.env.SENTRY_DSN) return;
  import("@sentry/nextjs")
    .then((Sentry) => Sentry.captureMessage(message, { level, extra: data }))
    .catch(() => {});
}

export function setMonitoringUserContext(user: { id: string; shopId?: string; role: string }): void {
  if (!process.env.SENTRY_DSN) return;
  import("@sentry/nextjs")
    .then((Sentry) => Sentry.setUser({ id: user.id, shopId: user.shopId, role: user.role }))
    .catch(() => {});
}
