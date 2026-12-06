const Dataset = "1820219725917949";
const fields = [
  "account_currency", "campaign_id", "campaign_name", "date_start", "date_stop",
  "spend", "impressions", "reach", "inline_link_clicks", "actions", "action_values"
];
const periods = new Set(["last_7d", "last_14d", "last_30d"]);

export async function handle(request, env, fetcher = fetch) {
  const origin = request.headers.get("origin");
  const allowedOrigin = env("SM_META_CRM_ORIGIN") ?? "https://super-mango-crm-staging.minhazsiraji.workers.dev";
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin"
  });
  const reply = (value, status = 200) => new Response(JSON.stringify(value), { status, headers });
  if (origin) {
    if (origin !== allowedOrigin) return reply({ error: "ORIGIN_DENIED" }, 403);
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "NOT_AUTHORIZED" }, 401);
  const base = env("SUPABASE_URL");
  const key = env("SUPABASE_ANON_KEY");
  if (!base || !key) return reply({ error: "SERVER_CONFIG_REQUIRED" }, 503);
  try {
    const auth = await fetcher(base + "/rest/v1/rpc/sm_live_inbox_admin_v22", {
      method: "POST",
      headers: { apikey: key, Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ p_op: "list", p: {} }),
      signal: AbortSignal.timeout(5000)
    });
    await auth.body?.cancel();
    if (!auth.ok) return reply({ error: auth.status >= 500 ? "AUTH_UNAVAILABLE" : "NOT_AUTHORIZED" }, auth.status >= 500 ? 503 : 403);
  } catch {
    return reply({ error: "AUTH_UNAVAILABLE" }, 503);
  }

  const url = new URL(request.url);
  const op = url.searchParams.get("op") ?? "status";
  const token = env("SM_META_ADS_READ_TOKEN");
  const account = env("SM_META_AD_ACCOUNT_ID");
  const version = env("SM_META_GRAPH_VERSION");
  const adsConfigured = Boolean(token && /^act_\d+$/.test(account ?? "") && /^v\d+\.0$/.test(version ?? ""));
  if (op === "status") {
    const channels = ["messenger", "whatsapp"].map(channel => {
      const prefix = "SM_LIVE_" + channel.toUpperCase() + "_";
      const keys = ["APP_SECRET", "VERIFY_TOKEN", "ACCOUNT_REF"];
      if (channel === "whatsapp") keys.push("WABA_REF");
      return {
        channel,
        present: Object.fromEntries(keys.map(key => [key, Boolean(env(prefix + key))])),
        ingestionEnabled: env(prefix + "ENABLED") === "true"
      };
    });
    return reply({
      channels,
      adsConfigured,
      datasetMatches: env("META_DATASET_ID") === Dataset,
      capiTokenPresent: Boolean(env("META_CAPI_ACCESS_TOKEN"))
    });
  }
  const period = url.searchParams.get("period") ?? "last_7d";
  const after = url.searchParams.get("after");
  if (op !== "insights" || !periods.has(period) || (after !== null && !/^[A-Za-z0-9_=-]{1,512}$/.test(after))) {
    return reply({ error: "INVALID_REPORT_REQUEST" }, 400);
  }
  if (!adsConfigured) return reply({ error: "ADS_CONFIGURATION_REQUIRED" }, 503);
  const endpoint = new URL("https://graph.facebook.com/" + version + "/" + account + "/insights");
  for (const [key, value] of Object.entries({
    fields: fields.join(","), level: "campaign", date_preset: period, limit: "100"
  })) endpoint.searchParams.set(key, value);
  if (after) endpoint.searchParams.set("after", after);

  try {
    const result = await fetcher(endpoint, {
      method: "GET",
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(9000)
    });
    if (!result.ok) {
      await result.body?.cancel();
      return reply({ error: "META_INSIGHTS_UNAVAILABLE" }, 502);
    }
    const data = await result.json();
    if (!Array.isArray(data.data) || data.data.length > 100) return reply({ error: "INVALID_PROVIDER_REPORT" }, 502);
    return reply({
      period,
      rows: data.data.map(row => Object.fromEntries(fields.filter(key => row[key] !== undefined).map(key => [key, row[key]]))),
      after: data.paging?.next ? data.paging.cursors?.after ?? null : null
    });
  } catch {
    return reply({ error: "META_INSIGHTS_UNAVAILABLE" }, 502);
  }
}
