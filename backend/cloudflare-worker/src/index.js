const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const required = (env, key) => {
  const value = env[key];
  if (!value) throw new Error(`Missing server secret: ${key}`);
  return value;
};

async function verifyUser(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  const response = await fetch(`${required(env, "SUPABASE_URL")}/auth/v1/user`, {
    headers: { apikey: required(env, "SUPABASE_ANON_KEY"), authorization: `Bearer ${token}` }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}

function safeText(value, max = 2000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function createLead(request, env) {
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json({ error: "json_required" }, 415);
  }
  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > 12000) return json({ error: "request_too_large" }, 413);
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "invalid_json" }, 400); }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (!env.LEAD_RATE_LIMIT) return json({ error: "rate_limit_not_configured" }, 503);
  const bucket = `lead:${ip}`;
  const count = Number(await env.LEAD_RATE_LIMIT.get(bucket) || "0");
  if (count >= 5) return json({ error: "rate_limited" }, 429);
  const captchaToken = safeText(body.turnstileToken, 2048);
  if (!captchaToken) return json({ error: "captcha_required" }, 400);
  const captchaForm = new FormData();
  captchaForm.set("secret", required(env, "TURNSTILE_SECRET_KEY"));
  captchaForm.set("response", captchaToken);
  captchaForm.set("remoteip", ip);
  const captchaResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body: captchaForm
  });
  const captcha = await captchaResponse.json();
  if (!captcha.success) return json({ error: "captcha_failed" }, 400);
  const expectedHosts = (env.ALLOWED_ORIGIN || "").split(",").map(value => {
    try { return new URL(value.trim()).hostname; } catch { return ""; }
  }).filter(Boolean);
  if (!captcha.hostname || !expectedHosts.includes(captcha.hostname)) {
    return json({ error: "captcha_hostname_mismatch" }, 400);
  }
  await env.LEAD_RATE_LIMIT.put(bucket, String(count + 1), { expirationTtl: 3600 });
  const contact = safeText(body.contact, 240);
  const name = safeText(body.name, 120);
  const details = safeText(body.details, 3000);
  const market = safeText(body.market, 160);
  const output = safeText(body.output, 80);
  if (!contact || !details) return json({ error: "contact_and_details_required" }, 400);

  const response = await fetch(`${required(env, "SUPABASE_URL")}/rest/v1/leads`, {
    method: "POST",
    headers: {
      apikey: required(env, "SUPABASE_SERVICE_ROLE_KEY"),
      authorization: `Bearer ${required(env, "SUPABASE_SERVICE_ROLE_KEY")}`,
      "content-type": "application/json",
      prefer: "return=minimal"
    },
    body: JSON.stringify({ name, contact, details, market, output, status: "new" })
  });
  if (!response.ok) return json({ error: "lead_save_failed" }, 502);
  return json({ accepted: true, message: "درخواست اولیه ثبت شد؛ هنوز سفارش یا پرداخت قطعی نیست." }, 201);
}

async function listMyOrders(request, env) {
  const user = await verifyUser(request, env);
  if (!user) return json({ error: "authentication_required" }, 401);
  const response = await fetch(
    `${required(env, "SUPABASE_URL")}/rest/v1/orders?select=id,status,service_type,market,total_amount,currency,created_at,updated_at&customer_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc`,
    { headers: { apikey: required(env, "SUPABASE_ANON_KEY"), authorization: request.headers.get("authorization") } }
  );
  if (!response.ok) return json({ error: "orders_unavailable" }, 502);
  return json({ orders: await response.json() });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) return json({ error: "origin_not_allowed" }, 403);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "authorization,content-type",
        "vary": "Origin"
      }});
    }
    try {
      const url = new URL(request.url);
      let result;
      if (request.method === "GET" && url.pathname === "/health") result = json({ ok: true, service: "yara-api", mode: "integration-scaffold" });
      else if (request.method === "POST" && url.pathname === "/v1/leads") result = await createLead(request, env);
      else if (request.method === "GET" && url.pathname === "/v1/orders") result = await listMyOrders(request, env);
      else result = json({ error: "not_found" }, 404);
      const headers = new Headers(result.headers);
      if (origin && allowed.includes(origin)) {
        headers.set("access-control-allow-origin", origin);
        headers.set("vary", "Origin");
      }
      return new Response(result.body, { status: result.status, headers });
    } catch (error) {
      return json({ error: "server_configuration_error", message: "Backend secrets are not configured." }, 500);
    }
  }
};