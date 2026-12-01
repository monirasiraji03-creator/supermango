import { randomBytes } from "node:crypto";
import { createSslcommerzSandbox } from "./provider-adapters.mjs";

const transactionId = "SMUAT-" + randomBytes(10).toString("hex");
try {
  const provider = createSslcommerzSandbox({
    storeId: process.env.SM_SSL_SANDBOX_STORE_ID,
    storePassword: process.env.SM_SSL_SANDBOX_STORE_PASSWORD,
    returnOrigin: process.env.SM_SSL_SANDBOX_RETURN_ORIGIN,
    fetcher: globalThis.fetch,
  });
  await provider.initiate({
    transactionId,
    amountPoisha: 20000,
    customer: {
      name: "Super Mango Sandbox",
      email: "super-mango-uat@example.invalid",
      address: "Sandbox address",
      city: "Dhaka",
      postcode: "1000",
      phone: "01700000000",
    },
  });
  console.log("SSLCOMMERZ sandbox accepted one checkout session.");
} catch (error) {
  const known = [
    "PROVIDER_CREDENTIALS_REQUIRED",
    "PROVIDER_RESPONSE_UNAVAILABLE",
    "PAYMENT_SESSION_REJECTED",
    "INVALID_PAYMENT_REDIRECT",
    "INVALID_PROVIDER_FIELD",
  ];
  const reason = known.includes(error.message) ? error.message : "SANDBOX_CONFIGURATION_ERROR";
  console.error("SSLCOMMERZ sandbox smoke test failed: " + reason);
  process.exitCode = 1;
}
