import { normalizeBangladeshMobile } from "./integration-contract.mjs";

const sslSandbox = "https://sandbox.sslcommerz.com";
const steadfastApi = "https://portal.packzy.com/api/v1";

function reference(value) {
  if (typeof value !== "string" || !/^[a-z0-9_-]{1,30}$/i.test(value)) {
    throw new Error("INVALID_REFERENCE");
  }
  return value;
}

function field(value, limit) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
    throw new Error("INVALID_PROVIDER_FIELD");
  }
  return value.trim();
}

function credentials(...values) {
  if (values.some((value) => typeof value !== "string" || !value.trim())) {
    throw new Error("PROVIDER_CREDENTIALS_REQUIRED");
  }
}

async function requestJson(fetcher, url, options) {
  try {
    const response = await fetcher(url, {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    return await response.json();
  } catch {
    // Redirects and timeouts can leave a booking or session outcome unknown.
    // Callers must reconcile it by reference before issuing another write.
    throw new Error("PROVIDER_RESPONSE_UNAVAILABLE");
  }
}

function paymentAmount(poisha) {
  if (!Number.isSafeInteger(poisha) || poisha < 1000 || poisha > 50000000) {
    throw new Error("INVALID_PAYMENT_AMOUNT");
  }
  return (poisha / 100).toFixed(2);
}

export function createSslcommerzSandbox({ storeId, storePassword, returnOrigin, notificationUrl, returnPath = "/payments", fetcher }) {
  credentials(storeId, storePassword);
  const callback = new URL(returnOrigin);
  if (callback.protocol !== "https:" || callback.href !== callback.origin + "/") {
    throw new Error("INVALID_CALLBACK_ORIGIN");
  }

  return {
    async initiate({ transactionId, amountPoisha, customer }) {
      const params = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePassword,
        tran_id: reference(transactionId),
        total_amount: paymentAmount(amountPoisha),
        currency: "BDT",
        success_url: callback.origin + returnPath + "/success",
        fail_url: callback.origin + returnPath + "/fail",
        cancel_url: callback.origin + returnPath + "/cancel",
        ipn_url: notificationUrl ?? callback.origin + "/payments/ipn",
        cus_name: field(customer.name, 50),
        cus_email: field(customer.email, 80),
        cus_add1: field(customer.address, 50),
        cus_city: field(customer.city, 50),
        cus_postcode: field(customer.postcode, 30),
        cus_country: "Bangladesh",
        cus_phone: normalizeBangladeshMobile(customer.phone).slice(3),
        shipping_method: "NO",
        product_name: "Super Mango test order",
        product_category: "Fruit",
        product_profile: "general",
      });
      const result = await requestJson(fetcher, sslSandbox + "/gwprocess/v4/api.php", {
        method: "POST",
        body: params,
      });
      if (result?.status !== "SUCCESS") throw new Error("PAYMENT_SESSION_REJECTED");

      let gateway;
      try {
        gateway = new URL(result.GatewayPageURL);
      } catch {
        throw new Error("INVALID_PAYMENT_REDIRECT");
      }
      if (gateway.origin !== sslSandbox || gateway.username || gateway.password) {
        throw new Error("INVALID_PAYMENT_REDIRECT");
      }
      return { gatewayUrl: gateway.href, sessionKey: field(result.sessionkey, 100) };
    },

    async verify({ validationId, transactionId, amountPoisha }) {
      const expectedId = reference(transactionId);
      const expectedAmount = paymentAmount(amountPoisha);
      const params = new URLSearchParams({
        val_id: field(validationId, 100),
        store_id: storeId,
        store_passwd: storePassword,
        v: "1",
        format: "json",
      });
      const result = await requestJson(
        fetcher,
        sslSandbox + "/validator/api/validationserverAPI.php?" + params,
        { method: "GET" },
      );
      // A repeated VALIDATED result still identifies the same payment.
      // Persisting it requires a transaction/receipt uniqueness guard in the caller.
      if (!["VALID", "VALIDATED"].includes(result?.status) ||
          result.tran_id !== expectedId || result.currency !== "BDT" ||
          String(result.amount) !== expectedAmount || String(result.risk_level) !== "0") {
        throw new Error("PAYMENT_VERIFICATION_FAILED");
      }
      return { transactionId: expectedId, amountPoisha, bankReference: field(result.bank_tran_id, 100) };
    },
  };
}

export function createSteadfastAdapter({ apiKey, secretKey, fetcher }) {
  credentials(apiKey, secretKey);
  const headers = {
    "Api-Key": apiKey,
    "Secret-Key": secretKey,
    "Content-Type": "application/json",
  };

  return {
    async createConsignment({ invoice, recipient, duePoisha }) {
      const orderReference = reference(invoice);
      if (!Number.isSafeInteger(duePoisha) || duePoisha < 0 || duePoisha % 100 !== 0) {
        throw new Error("INVALID_COURIER_COD_AMOUNT");
      }
      const result = await requestJson(fetcher, steadfastApi + "/create_order", {
        method: "POST",
        headers,
        body: JSON.stringify({
          invoice: orderReference,
          recipient_name: field(recipient.name, 100),
          recipient_phone: normalizeBangladeshMobile(recipient.phone).slice(3),
          recipient_address: field(recipient.address, 250),
          cod_amount: duePoisha / 100,
        }),
      });

      const consignment = result?.consignment;
      if (result?.status !== 200 || consignment?.invoice !== orderReference ||
          !Number.isSafeInteger(consignment.consignment_id) || consignment.consignment_id <= 0) {
        throw new Error("COURIER_BOOKING_UNCONFIRMED");
      }
      return { invoice: orderReference, consignmentId: consignment.consignment_id };
    },

    async statusByInvoice(invoice) {
      const orderReference = reference(invoice);
      const result = await requestJson(fetcher, steadfastApi + "/status_by_invoice/" + orderReference, {
        method: "GET",
        headers,
      });
      if (result?.status !== 200) throw new Error("COURIER_STATUS_UNAVAILABLE");
      return { invoice: orderReference, status: field(result.delivery_status, 50) };
    },
  };
}
