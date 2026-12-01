import assert from "node:assert/strict";
import { test } from "node:test";
import { createSslcommerzSandbox, createSteadfastAdapter } from "./provider-adapters.mjs";

const customer = {
  name: "Test customer",
  phone: "01 700-000000",
  email: "test@example.invalid",
  address: "Test address",
  city: "Dhaka",
  postcode: "1000",
};

function payment(fetcher) {
  return createSslcommerzSandbox({
    storeId: "mock-store",
    storePassword: "mock-password",
    returnOrigin: "https://checkout.example.invalid",
    fetcher,
  });
}

function courier(fetcher) {
  return createSteadfastAdapter({ apiKey: "mock-key", secretKey: "mock-secret", fetcher });
}

test("sandbox initiation sends test amount and configured callback URLs", async () => {
  const adapter = payment(async (url, options) => {
    assert.equal(url, "https://sandbox.sslcommerz.com/gwprocess/v4/api.php");
    assert.equal(options.method, "POST");
    assert.equal(options.body.get("total_amount"), "200.00");
    assert.equal(options.body.get("ipn_url"), "https://checkout.example.invalid/payments/ipn");
    assert.equal(options.body.get("cus_phone"), "01700000000");
    return Response.json({
      status: "SUCCESS", GatewayPageURL: "https://sandbox.sslcommerz.com/gwprocess/test",
      sessionkey: "sandbox-session",
    });
  });
  assert.equal((await adapter.initiate({ transactionId: "SM-test-1", amountPoisha: 20000, customer })).sessionKey, "sandbox-session");
});

test("sandbox checkout redirect cannot point outside the payment sandbox", async () => {
  const adapter = payment(async () => Response.json({
    status: "SUCCESS", GatewayPageURL: "https://other.example.invalid/payment", sessionkey: "bad",
  }));
  await assert.rejects(adapter.initiate({ transactionId: "SM-test-1", amountPoisha: 20000, customer }), /INVALID_PAYMENT_REDIRECT/);
});

test("server validation accepts matched payments and rejects reference, amount, currency and risk mismatches", async () => {
  const valid = {
    status: "VALIDATED", tran_id: "SM-test-1", amount: "200.00",
    currency: "BDT", risk_level: "0", bank_tran_id: "test-bank-ref",
  };
  const input = { validationId: "test-val-id", transactionId: "SM-test-1", amountPoisha: 20000 };
  assert.equal((await payment(async () => Response.json(valid)).verify(input)).bankReference, "test-bank-ref");
  for (const mismatch of [
    { status: "FAILED" }, { tran_id: "SM-other" }, { amount: "199.99" },
    { currency: "USD" }, { risk_level: "1" },
  ]) {
    await assert.rejects(payment(async () => Response.json({ ...valid, ...mismatch })).verify(input), /PAYMENT_VERIFICATION_FAILED/);
  }
});

test("courier submits outstanding COD, keeps the same invoice and reads parcel status", async () => {
  const adapter = courier(async (url, options) => {
    assert.equal(options.headers["Api-Key"], "mock-key");
    if (options.method === "GET") {
      assert.equal(url, "https://portal.packzy.com/api/v1/status_by_invoice/SM-test-2");
      return Response.json({ status: 200, delivery_status: "pending" });
    }
    assert.equal(url, "https://portal.packzy.com/api/v1/create_order");
    assert.equal(JSON.parse(options.body).cod_amount, 340);
    return Response.json({ status: 200, consignment: { invoice: "SM-test-2", consignment_id: 123 } });
  });
  assert.equal((await adapter.createConsignment({ invoice: "SM-test-2", recipient: customer, duePoisha: 34000 })).consignmentId, 123);
  assert.equal((await adapter.statusByInvoice("SM-test-2")).status, "pending");
});

test("courier does not retry an unknown booking and does not expose transport errors", async () => {
  let requests = 0;
  const adapter = courier(async () => {
    requests += 1;
    throw Error("secret provider request context");
  });
  await assert.rejects(adapter.createConsignment({ invoice: "SM-test-2", recipient: customer, duePoisha: 34000 }),
    { message: "PROVIDER_RESPONSE_UNAVAILABLE" });
  assert.equal(requests, 1);
  await assert.rejects(adapter.createConsignment({ invoice: "SM-test-2", recipient: customer, duePoisha: 34001 }),
    { message: "INVALID_COURIER_COD_AMOUNT" });
  assert.equal(requests, 1);
});
