// Processes only registered sandbox attempts. Browser and IPN payloads are
// notifications. Only the provider validation response can settle an attempt.
export function createSandboxPaymentCallback({ provider, attempts }) {
  return async function paymentCallback(request) {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }

    if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
      return new Response(null, { status: 415 });
    }

    const reader = request.body?.getReader();
    if (!reader) return new Response(null, { status: 400 });
    const decoder = new TextDecoder();
    let body = "";
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    const fields = new URLSearchParams(body + decoder.decode());
    const [transactionId] = fields.getAll("tran_id");
    const [validationId] = fields.getAll("val_id");
    if (fields.getAll("tran_id").length !== 1 || fields.getAll("val_id").length !== 1 ||
        !/^SMUAT-[0-9a-f]{20}$/.test(transactionId) ||
        !/^[A-Za-z0-9_-]{1,100}$/.test(validationId)) {
      return new Response(null, { status: 400 });
    }

    try {
      const attempt = await attempts.find(transactionId);
      if (!attempt) return new Response(null, { status: 404 });
      if (attempt.settled) return new Response(null, { status: 204 });
      const verified = await provider.verify({
        validationId,
        transactionId,
        amountPoisha: attempt.amountPoisha,
      });
      await attempts.settle(verified);
      return new Response(null, { status: 204 });
    } catch (error) {
      if (error.message === "PAYMENT_VERIFICATION_FAILED") {
        return new Response(null, { status: 422 });
      }
      // The provider or ledger may be temporarily unavailable. No data is echoed.
      return new Response(null, { status: 503 });
    }
  };
}

export function createSupabaseSandboxAttempts(client) {
  return {
    async find(transactionId) {
      const { data, error } = await client.rpc("sm_find_sslcommerz_sandbox", {
        p_transaction_id: transactionId,
      });
      if (error) throw new Error("SANDBOX_LEDGER_UNAVAILABLE");
      return data[0];
    },
    async settle({ transactionId, amountPoisha, bankReference }) {
      const { error } = await client.rpc("sm_settle_sslcommerz_sandbox", {
        p_transaction_id: transactionId,
        p_amount_poisha: amountPoisha,
        p_bank_reference: bankReference,
      });
      if (error) throw new Error("SANDBOX_LEDGER_UNAVAILABLE");
    },
  };
}
