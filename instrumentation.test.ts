import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REQUIRED_ENVIRONMENT_VARIABLES } from "./lib/environment";

const warningState = Symbol.for("isupport.environmentWarningsReported");

function configureAllVariables() {
  for (const key of REQUIRED_ENVIRONMENT_VARIABLES) {
    vi.stubEnv(key, "configured");
  }
}

async function loadRegister() {
  const instrumentation = await import("./instrumentation");
  return instrumentation.register;
}

describe("startup environment check", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    delete (globalThis as Record<symbol, unknown>)[warningState];
    configureAllVariables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns with the name of one missing variable", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const register = await loadRegister();
    await register();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "Missing required environment variable: DATABASE_URL"
    );
  });

  it("warns once for every missing variable and not for configured ones", async () => {
    vi.stubEnv("LINE_CLIENT_ID", "");
    vi.stubEnv("RESEND_API_KEY", "   ");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const register = await loadRegister();
    await register();

    expect(warn.mock.calls).toEqual([
      ["Missing required environment variable: LINE_CLIENT_ID"],
      ["Missing required environment variable: RESEND_API_KEY"],
    ]);
  });

  it("stays quiet when every required variable has a value", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const register = await loadRegister();
    await register();

    expect(warn).not.toHaveBeenCalled();
  });

  it("does not duplicate warnings after the instrumentation module reloads", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const firstRegister = await loadRegister();
    await firstRegister();
    vi.resetModules();
    const reloadedRegister = await loadRegister();
    await reloadedRegister();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "Missing required environment variable: AUTH_SECRET"
    );
  });

  it("reports rather than throws when the check itself fails unexpectedly", async () => {
    const unexpected = new Error("boom");
    vi.doMock("./lib/environment", () => ({
      reportMissingEnvironmentVariables: () => {
        throw unexpected;
      },
    }));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const register = await loadRegister();

    await expect(register()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      "Startup environment check failed",
      unexpected
    );

    vi.doUnmock("./lib/environment");
  });
});
