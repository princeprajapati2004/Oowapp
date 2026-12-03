import { spawn, type ChildProcess } from "node:child_process";
import {
  TEST_PORT,
  TEST_BASE_URL,
  TEST_DATABASE_URL,
  TEST_JWT_SECRET,
  TEST_CUSTOMER_JWT_SECRET,
  TEST_STAFF_JWT_SECRET,
  TEST_SA_JWT_SECRET,
} from "../constants";

let serverProcess: ChildProcess | null = null;

async function waitForServer(url: string, timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      // Any HTTP response (including 5xx) means the server is up and listening.
      // Individual test assertions handle failures — we only need to know the
      // process is bound and accepting connections before running suites.
      await fetch(url);
      return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

function killPort(port: number): Promise<void> {
  return new Promise<void>((resolve) => {
    if (process.platform !== "win32") {
      // On Unix: find and kill the process listening on the port, then resolve.
      const killer = spawn("fuser", ["-k", `${port}/tcp`], { stdio: "ignore" });
      killer.on("close", () => resolve());
      killer.on("error", () => resolve()); // fuser not available — continue
      return;
    }
    // On Windows: netstat → find the PID owning the port → taskkill it.
    const netstat = spawn("netstat", ["-ano"], { stdio: ["ignore", "pipe", "ignore"], shell: true });
    let out = "";
    netstat.stdout?.on("data", (d) => (out += d.toString()));
    netstat.on("close", () => {
      const pidMatch = out
        .split("\n")
        .find((line) => line.includes(`:${port} `) && line.includes("LISTENING"));
      if (!pidMatch) return resolve();
      const pid = pidMatch.trim().split(/\s+/).pop();
      if (!pid || !/^\d+$/.test(pid) || pid === "0") return resolve();
      spawn("taskkill", ["/pid", pid, "/t", "/f"], { stdio: "ignore" }).on("close", () => resolve());
    });
    netstat.on("error", () => resolve());
  });
}

function runToCompletion(command: string, env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, { cwd: process.cwd(), env, stdio: "inherit", shell: true });
    proc.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`"${command}" exited with code ${code}`))));
    proc.on("error", reject);
  });
}

export default async function setup() {
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DATABASE_URL,
    JWT_SECRET: TEST_JWT_SECRET,
    CUSTOMER_JWT_SECRET: TEST_CUSTOMER_JWT_SECRET,
    STAFF_JWT_SECRET: TEST_STAFF_JWT_SECRET,
    SA_JWT_SECRET: TEST_SA_JWT_SECRET,
    PORT: String(TEST_PORT),
    // Deliberately invalid/absent so nothing in this run can hit a real
    // inbox, SMS, or payment gateway even if a route under test tries to:
    SMTP_HOST: "",
    NO_REPLY_EMAIL: "",
    NO_REPLY_EMAIL_PASSWORD: "",
    RAZORPAY_KEY_ID: "",
    RAZORPAY_KEY_SECRET: "",
    NODE_ENV: "test" as const,
  };

  // Kill any leftover server from a previous run before building/starting a
  // fresh one.  Without this, a zombie `next start` process from a failed
  // teardown occupies the test port, `waitForServer` sees it as "ready", and
  // the tests run against a stale build.
  await killPort(TEST_PORT);

  // `next dev` (Turbopack) compiles each route lazily on first request —
  // observed to intermittently 404 a dynamic API route (e.g.
  // /api/admin/orders/[id]) when a test request lands inside that compile
  // window, even with a warm-up request first. A real production build has
  // every route pre-compiled, which removes the race at its root instead of
  // retrying around it.
  await runToCompletion("npx next build --webpack", env);

  serverProcess = spawn(`npx next start -p ${TEST_PORT}`, {
    cwd: process.cwd(),
    env,
    stdio: ["ignore", "pipe", "pipe"],
    shell: true,
  });

  let output = "";
  serverProcess.stdout?.on("data", (d) => (output += d.toString()));
  serverProcess.stderr?.on("data", (d) => (output += d.toString()));

  try {
    await waitForServer(TEST_BASE_URL, 60_000);
  } catch (err) {
    console.error("Integration test server failed to start. Output so far:\n" + output);
    throw err;
  }

  return async function teardown() {
    if (!serverProcess || serverProcess.killed || !serverProcess.pid) return;
    // On Windows, killing the spawned npx.cmd wrapper leaves the real
    // `next dev` child (and its port) running — taskkill /t kills the whole
    // tree instead.
    if (process.platform === "win32") {
      await new Promise<void>((resolve) => {
        spawn("taskkill", ["/pid", String(serverProcess!.pid), "/t", "/f"], { stdio: "ignore" }).on(
          "close",
          () => resolve()
        );
      });
    } else {
      serverProcess.kill();
    }
  };
}
