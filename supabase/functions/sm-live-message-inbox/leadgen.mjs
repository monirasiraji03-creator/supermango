[Reading 102 lines from start (total: 102 lines, 0 remaining)]

const graphOrigin = "https://graph.facebook.com";
const graphId = value => typeof value === "string" && /^\d{1,30}$/.test(value);

export function readLeadChanges(entries, page) {
  const changes = entries.flatMap(entry => entry?.id === page && Array.isArray(entry.changes)
    ? entry.changes.filter(change => change?.field === "leadgen").map(change => change.value)
    : []);
  if (changes.length > 20 || changes.some(change => !graphId(change?.leadgen_id) ||
    !graphId(change.form_id) || change.page_id !== page)) {
    throw Error("INVALID_LEADGEN_EVENT");
  }
  return changes;
}

function leadConfig(env) {
  const token = env("SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN");
  const version = env("SM_LIVE_LEADGEN_GRAPH_VERSION");
  const form = env("SM_LIVE_LEADGEN_FORM_ID");
  const base = env("SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !/^v\d+\.\d+$/.test(version || "") || !graphId(form) || !base || !key) {
    throw Error("LEADGEN_CONFIG_REQUIRED");
  }
  return { token, version, form, base, key };
}

function fields(data) {
  if (!Array.isArray(data) || data.length > 32) throw Error("LEADGEN_FIELD_LIMIT");
  const canon = s => s.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\p{S}\s]+/gu,"");
  const mapped = new Map(), raw_fields = [];
  const contact = new Set(["fullname","firstname","lastname","phonenumber","phone","email"]);
  for (const field of data) {
    if (typeof field?.name !== "string" || !field.name.trim() || field.name.length>254 || !Array.isArray(field.values) || field.values.length>4 || field.values.some(v=>typeof v!=="string"||v.length>512)) throw Error("LEADGEN_FIELD_INVALID");
    const key=canon(field.name), vals=field.values.map(v=>v.trim()).filter(Boolean);
    mapped.set(key,[...(mapped.get(key)||[]),...vals]);
    if(!contact.has(key))raw_fields.push({name:field.name,values:field.values});
  }
  const one=(...keys)=>{const values=[...new Set(keys.flatMap(k=>mapped.get(canon(k))||[]))];return values.length===1?values[0]:""};
  const name=(one("full_name")||[one("first_name"),one("last_name")].filter(Boolean).join(" ")).slice(0,150);
  const phone=one("phone_number","phone").slice(0,45),email=one("email").slice(0,254);
  const answers={
    advance_news:one("আপনি কি আগাম আমের খবর পেতে চাচ্ছেন ?"),
    raw_sour_sweet:one("আপনি কি কাচ, টক+মিষ্টি আম পচ্ছন্দ করেন?"),
    ripe_sweet:one("আপনি কি পাকা ও মিষ্টি আম পচ্ছন্দ করেন?")
  };
  const provider_profile={source:"meta_graph_field_data",field_mapping_status:"review_required",segment:"clarification_required",address_reported:one("street_address"),gender_reported:one("gender"),answers,raw_fields};
  if(JSON.stringify(provider_profile).length>22000)throw Error("LEADGEN_FIELD_LIMIT");
  return {name,phone,email,provider_profile};
}

export async function backfillLeadAds(ids, env, fetcher) {
  const { form } = leadConfig(env);
  const page = env("SM_LIVE_MESSENGER_ACCOUNT_REF");
  if (!graphId(page) || !Array.isArray(ids) || ids.length < 1 || ids.length > 20 || !ids.every(graphId)) {
    throw Error("INVALID_BACKFILL_IDS");
  }
  return importLeadAds(ids.map(leadgen_id => ({ form_id: form, leadgen_id })), page, env, fetcher);
}

export async function importLeadAds(changes, page, env, fetcher) {
  if (env("SM_LIVE_LEADGEN_ENABLED") !== "true") throw Error("LEADGEN_DISABLED");
  const config = leadConfig(env);
  const ids = [...new Set(changes.filter(change => change.form_id === config.form).map(change => change.leadgen_id))];
  let skipped = changes.length - ids.length;
  const rows = [];
  for (let start = 0; start < ids.length; start += 5) {
    const batch = await Promise.all(ids.slice(start, start + 5).map(async id => {
      const url = new URL(graphOrigin + "/" + config.version + "/" + id);
      url.searchParams.set("fields", "id,form_id,ad_id,is_organic,created_time,field_data");
      const response = await fetcher(url, {
        headers: { Authorization: "Bearer " + config.token },
        signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) throw Error("LEADGEN_GRAPH_UNAVAILABLE");
      const lead = await response.json();
      if (lead.id !== id || lead.form_id !== config.form) throw Error("LEADGEN_IDENTITY_UNVERIFIED");
      // Meta's testing tool produces organic leads with no associated ad.
      // This integration imports paid-form leads only.
      if (lead.is_organic === true || !graphId(lead.ad_id)) return null;
      if (!Array.isArray(lead.field_data) || !Number.isFinite(Date.parse(lead.created_time))) {
        throw Error("LEADGEN_RECORD_INVALID");
      }
      return { id, page_id: page, form_id: config.form, ad_id: lead.ad_id, submitted_at: lead.created_time, ...fields(lead.field_data) };
    }));
    rows.push(...batch.filter(Boolean));
    skipped += batch.filter(item => item === null).length;
  }
  if (!rows.length) return { accepted: 0, duplicates: 0, skipped };
  const response = await fetcher(config.base + "/rest/v1/rpc/sm_meta_leads_ingest_v1", {
    method: "POST",
    headers: { apikey: config.key, Authorization: "Bearer " + config.key, "Content-Type": "application/json" },
    body: JSON.stringify({ p_rows: rows }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error("LEADGEN_PERSISTENCE_UNAVAILABLE");
  const result = await response.json();
  if (!Number.isSafeInteger(result.accepted) || !Number.isSafeInteger(result.duplicates) ||
    result.accepted < 0 || result.duplicates < 0 || result.accepted + result.duplicates !== rows.length) {
    throw Error("LEADGEN_PERSISTENCE_UNVERIFIED");
  }
  return { accepted: result.accepted, duplicates: result.duplicates, skipped };
}

[executed on device: TL-MRCMinhaz-LP (433f35e7-920d-4b17-8ccc-bfb152c8c09a)]