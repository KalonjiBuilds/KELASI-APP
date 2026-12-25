export function appSessionSecret() {
  const configuredSecret = process.env.APP_SESSION_SECRET;
  if (!configuredSecret && process.env.NODE_ENV === "production") {
    throw new Error("APP_SESSION_SECRET is required in production.");
  }
  return configuredSecret ?? "kelasi-local-secret-change-before-production";
}
