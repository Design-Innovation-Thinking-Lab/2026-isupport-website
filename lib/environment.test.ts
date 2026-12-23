import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  REQUIRED_ENVIRONMENT_VARIABLES,
  STUDY_ENVIRONMENT_VARIABLES,
  checkRequiredEnvironmentVariables,
  reportMissingEnvironmentVariables,
} from "./environment";

type RequiredEnvironmentVariable = (typeof REQUIRED_ENVIRONMENT_VARIABLES)[number];

function fullyConfiguredEnvironment(): Record<RequiredEnvironmentVariable, string> {
  return Object.fromEntries(
    REQUIRED_ENVIRONMENT_VARIABLES.map((key) => [key, "configured"])
  ) as Record<RequiredEnvironmentVariable, string>;
}

describe("required environment variables", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("matches the deployment example exactly", async () => {
    const deploymentExample = await readFile(
      new URL("../.env.production.example", import.meta.url),
      "utf8"
    );
    const documentedVariables = [
      ...deploymentExample.matchAll(/^([A-Z][A-Z0-9_]*)=/gm),
    ].map((match) => match[1]);
    const expectedVariables = [
      "DATABASE_URL",
      "NEXTAUTH_SECRET",
      "AUTH_SECRET",
      "NEXTAUTH_URL",
      "LINE_CLIENT_ID",
      "LINE_CLIENT_SECRET",
      "NEXT_PUBLIC_GA_ID",
      "RESEND_API_KEY",
      "RESEND_FROM_EMAIL",
    ];

    expect(documentedVariables).toEqual(expectedVariables);
    expect(REQUIRED_ENVIRONMENT_VARIABLES).toEqual(documentedVariables);
  });

  it.each(REQUIRED_ENVIRONMENT_VARIABLES)(
    "finds %s through the shared list when it is absent",
    (missingKey) => {
      const environment: Record<string, string | undefined> =
        fullyConfiguredEnvironment();
      delete environment[missingKey];

      expect(checkRequiredEnvironmentVariables(environment)).toEqual([missingKey]);
    }
  );

  it.each([undefined, "", "   "])(
    "treats a non-value (%j) as missing",
    (missingValue) => {
      const environment: Record<string, string | undefined> =
        fullyConfiguredEnvironment();
      environment.DATABASE_URL = missingValue;

      expect(checkRequiredEnvironmentVariables(environment)).toEqual(["DATABASE_URL"]);
    }
  );

  it("returns an empty list when every required variable has a value", () => {
    expect(checkRequiredEnvironmentVariables(fullyConfiguredEnvironment())).toEqual([]);
  });

  it("warns once and names a single missing variable", () => {
    const environment: Record<string, string | undefined> =
      fullyConfiguredEnvironment();
    delete environment.DATABASE_URL;
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    reportMissingEnvironmentVariables(environment);

    expect(warning).toHaveBeenCalledOnce();
    expect(warning).toHaveBeenCalledWith(
      "Missing required environment variable: DATABASE_URL"
    );
  });

  it("warns once for every missing variable without naming configured variables", () => {
    const environment: Record<string, string | undefined> =
      fullyConfiguredEnvironment();
    delete environment.DATABASE_URL;
    delete environment.RESEND_FROM_EMAIL;
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    reportMissingEnvironmentVariables(environment);

    expect(warning.mock.calls).toEqual([
      ["Missing required environment variable: DATABASE_URL"],
      ["Missing required environment variable: RESEND_FROM_EMAIL"],
    ]);
    expect(warning).not.toHaveBeenCalledWith(expect.stringContaining("LINE_CLIENT_ID"));
  });

  it("does not warn when every required variable has a value", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    reportMissingEnvironmentVariables(fullyConfiguredEnvironment());

    expect(warning).not.toHaveBeenCalled();
  });

  it("warns for whitespace while accepting unusual non-empty values", () => {
    const environment: Record<string, string | undefined> =
      fullyConfiguredEnvironment();
    environment.DATABASE_URL = "\t\r\n";
    environment.NEXTAUTH_SECRET = "0";
    environment.AUTH_SECRET = "false";
    environment.NEXTAUTH_URL = "🔐";
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    reportMissingEnvironmentVariables(environment);

    expect(warning.mock.calls).toEqual([
      ["Missing required environment variable: DATABASE_URL"],
    ]);
  });
});

describe("study enrollment environment variables", () => {
  it("documents the three study variables without making them required", () => {
    expect(Object.keys(STUDY_ENVIRONMENT_VARIABLES)).toEqual([
      "FORM_IMPORT_SECRET",
      "NEXT_PUBLIC_POSTTEST_FORM_URL",
      "NEXT_PUBLIC_RESEARCH_CONTACT",
    ]);
    for (const key of Object.keys(STUDY_ENVIRONMENT_VARIABLES)) {
      expect(REQUIRED_ENVIRONMENT_VARIABLES).not.toContain(key);
    }
  });
});
