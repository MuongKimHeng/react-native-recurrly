const config = require("./app.json");

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const isProductionBuild =
  process.env.EAS_BUILD_PROFILE === "production" ||
  (process.env.EAS_BUILD === "true" && process.env.NODE_ENV === "production");

if (isProductionBuild) {
  if (!publishableKey) {
    throw new Error(
      "Production builds require EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in the EAS production environment."
    );
  }
  if (publishableKey.startsWith("pk_test_")) {
    throw new Error(
      "Production builds cannot use a Clerk test publishable key. Set the production Clerk key in EAS."
    );
  }
}

module.exports = config;
