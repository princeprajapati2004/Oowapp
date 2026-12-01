import type { Instrumentation } from "next";

// Inert until SENTRY_DSN is actually set — Sentry.init() with no dsn is a
// documented no-op (captureException/captureMessage calls just return
// without doing anything), so this is safe to ship before anyone has a
// Sentry project to point it at. See Docs/SECURITY.md's "Structured
// Logging" note for what needs to happen to actually activate it.
export async function register() {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    // Conservative default — raise once there's a real project to tune
    // against actual traffic volume/cost.
    tracesSampleRate: 0.1,
  });
}

// Server Component / Route Handler / Server Action errors reach the browser
// with only a `digest` (message is stripped in production to avoid leaking
// details) — this is the only place the real message and stack are still
// available server-side. Logged as a single structured line so it's
// greppable by digest in the hosting platform's function logs.
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest?: unknown }).digest)
      : undefined;

  console.error("[server-error]", {
    digest,
    message,
    stack,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    timestamp: new Date().toISOString(),
  });

  // Additive, not a replacement — the console.error above is what the
  // hosting platform's own function logs capture today, independent of
  // whether Sentry is configured. No-ops if SENTRY_DSN isn't set (see
  // register() above).
  if (process.env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, {
      extra: { digest, path: request.path, method: request.method, routePath: context.routePath },
    });
  }
};
