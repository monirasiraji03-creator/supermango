import { createSslcommerzSandbox } from "../../../commerce-foundation/provider-adapters.mjs";
import {
  createSandboxPaymentCallback,
  createSupabaseSandboxAttempts,
} from "../../../commerce-foundation/sslcommerz-sandbox-callback.mjs";

const project = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const stagingOrigin = Deno.env.get("SM_SSL_SANDBOX_RETURN_ORIGIN");
const endpoint = "/functions/v1/sm-sslcommerz-sandbox";
const stagingStorefront = "https://super-mango-website-staging.minhazsiraji.workers.dev/";

async function rpc(name: string, args: Record<string, unknown>) {
  const response = await fetch(project + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!response.ok) return { data: null, error: true };
  return { data: await response.json().catch(() => null), error: false };
}

async function admin(bearer: string | null) {
  if (!bearer?.startsWith("Bearer ")) return false;
  const userResponse = await fetch(project + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: bearer },
  });
  if (!userResponse.ok) return false;
  const { id } = await userResponse.json();
  const query = new URLSearchParams({ select: "role", user_id: "eq." + id, active: "eq.true" });
  const memberResponse = await fetch(project + "/rest/v1/sm_members?" + query, {
    headers: { apikey: anonKey, Authorization: bearer },
  });
  if (!memberResponse.ok) throw new Error("SANDBOX_MEMBERSHIP_UNAVAILABLE");
  return (await memberResponse.json()).some((row: { role: string }) => row.role === "admin");
}

Deno.serve(async (request) => {
  const path = new URL(request.url).pathname;
  const origin = request.headers.get("origin");
  const cors = origin && origin === stagingOrigin
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" }
    : {};
  const response = (status: number, body: Record<string, unknown>) =>
    Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });
  try {
    const start = path.endsWith("/start");
    const ipn = path.endsWith("/ipn");
    // The browser return never settles payment. Only validated IPN can do that.
    if (path.endsWith("/success")) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: stagingStorefront,
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      });
    }
    if (path.endsWith("/fail") || path.endsWith("/cancel")) {
      return new Response("Super Mango sandbox checkout returned. The server verifies payment independently.", {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    if (!start && !ipn) return response(404, { error: "NOT_FOUND" });
    if (start && request.method === "OPTIONS" && origin === stagingOrigin) {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") return response(405, { error: "METHOD_NOT_ALLOWED" });
    if (start && !await admin(request.headers.get("authorization"))) {
      return response(401, { error: "ADMIN_REQUIRED" });
    }

    const storeId = Deno.env.get("SM_SSL_SANDBOX_STORE_ID");
    const storePassword = Deno.env.get("SM_SSL_SANDBOX_STORE_PASSWORD");
    if (!storeId || !storePassword || !stagingOrigin) {
      return response(503, { error: "SANDBOX_NOT_CONFIGURED" });
    }
    const provider = createSslcommerzSandbox({
      storeId,
      storePassword,
      returnOrigin: project,
      returnPath: endpoint,
      notificationUrl: project + endpoint + "/ipn",
      fetcher: fetch,
    });
    if (ipn) return await createSandboxPaymentCallback({ provider, attempts: createSupabaseSandboxAttempts({ rpc }) })(request);

    const transactionId = "SMUAT-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20);
    const amountPoisha = 20000; // Fixed amount for this anonymous sandbox fixture.
    const { error } = await rpc("sm_register_sslcommerz_sandbox", {
      p_transaction_id: transactionId,
      p_test_order_id: crypto.randomUUID(),
      p_amount_poisha: amountPoisha,
    });
    if (error) return response(503, { error: "SANDBOX_LEDGER_UNAVAILABLE" });
    const { gatewayUrl } = await provider.initiate({
      transactionId,
      amountPoisha,
      customer: {
        name: "Super Mango Sandbox", email: "super-mango-uat@example.invalid",
        phone: "01700000000", address: "Sandbox address", city: "Dhaka", postcode: "1000",
      },
    });
    return response(201, { transactionId, gatewayUrl });
  } catch {
    return response(503, { error: "SANDBOX_REQUEST_UNAVAILABLE" });
  }
});
