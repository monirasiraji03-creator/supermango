import assert from "node:assert/strict";
import { test } from "node:test";
import { createSslcommerzSandbox } from "./provider-adapters.mjs";
import { createSandboxPaymentCallback, createSupabaseSandboxAttempts } from "./sslcommerz-sandbox-callback.mjs";

const transactionId = "SMUAT-0123456789abcdef0123";

function notification(fields = {}) {
  return new Request("https://example.invalid/payments/ipn", {
    method: "POST",
    body: new URLSearchParams({ tran_id: transactionId, val_id: "sandbox-val", amount: "1.00", ...fields }),
  });
}

function fixture(mismatch = {}) {
  let settled = false;
  let writes = 0;
  let validations = 0;
  const provider = createSslcommerzSandbox({
    storeId: "test-store",
    storePassword: "test-password",
    returnOrigin: "https://example.invalid",
    fetcher: async () => {
      validations += 1;
      return Response.json({
        status: "VALID", tran_id: transactionId, currency: "BDT", amount: "200.00",
        risk_level: "0", bank_tran_id: "test-bank-reference", ...mismatch,
      });
    },
  });
  const attempts = createSupabaseSandboxAttempts({
    async rpc(name, params) {
      if (params.p_transaction_id !== transactionId) return { data: [] };
      if (name === "sm_find_sslcommerz_sandbox") {
        return { data: [{ amountPoisha: 20000, settled }] };
      }
      assert.equal(name, "sm_settle_sslcommerz_sandbox");
      assert.equal(params.p_amount_poisha, 20000);
      assert.equal(params.p_bank_reference, "test-bank-reference");
      if (!settled) {
        settled = true;
        writes += 1;
      }
      return { data: true };
    },
  });
  return { callback: createSandboxPaymentCallback({ provider, attempts }), counts: () => ({ writes, validations }) };
}

test("concurrent sandbox callbacks and later replay settle exactly one registered attempt", async () => {
  const { callback, counts } = fixture();
  const responses = await Promise.all([callback(notification()), callback(notification())]);
  assert.deepEqual(responses.map((response) => response.status), [204, 204]);
  assert.equal((await callback(notification())).status, 204);
  assert.deepEqual(counts(), { writes: 1, validations: 2 });
});

test("a provider amount mismatch cannot settle the attempt", async () => {
  const { callback, counts } = fixture({ amount: "199.99" });
  assert.equal((await callback(notification())).status, 422);
  assert.deepEqual(counts(), { writes: 0, validations: 1 });
});

test("unknown attempts and invalid references are rejected without a provider request", async () => {
  const { callback, counts } = fixture();
  assert.equal((await callback(notification({ tran_id: "SMUAT-00000000000000000000" }))).status, 404);
  assert.equal((await callback(notification({ val_id: "" }))).status, 400);
  assert.deepEqual(counts(), { writes: 0, validations: 0 });
});
