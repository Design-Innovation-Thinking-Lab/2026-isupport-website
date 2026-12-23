const warningState = Symbol.for("isupport.environmentWarningsReported");
const instrumentationState = globalThis as typeof globalThis &
  Record<symbol, boolean | undefined>;

export async function register(): Promise<void> {
  if (instrumentationState[warningState]) return;
  instrumentationState[warningState] = true;

  try {
    const { reportMissingEnvironmentVariables } = await import(
      "./lib/environment"
    );
    reportMissingEnvironmentVariables();
  } catch (error) {
    console.error("Startup environment check failed", error);
  }
}
