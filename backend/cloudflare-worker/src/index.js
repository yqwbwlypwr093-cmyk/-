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

async function db(env, path, options = {}) {
  const key = required(env, "SUPABASE_SERVICE_ROLE_KEY");
  return fetch(`${required(env, "SUPABASE_URL")}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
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

  const response = await db(env, "leads", {
    method: "POST",
    headers: { prefer: "return=minimal" },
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

const plans = {
  poster: { label: "پوستر و عکس تبلیغاتی", priceKey: "PRICE_POSTER_TOMAN" },
  video: { label: "ویدئوی تبلیغاتی", priceKey: "PRICE_VIDEO_TOMAN" },
  bundle: { label: "بسته عکس و ویدئو", priceKey: "PRICE_BUNDLE_TOMAN" }
};

async function createPayment(request, env) {
  if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "json_required" }, 415);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (!env.LEAD_RATE_LIMIT) return json({ error: "rate_limit_not_configured" }, 503);
  const bucket = `pay:${ip}`;
  const count = Number(await env.LEAD_RATE_LIMIT.get(bucket) || "0");
  if (count >= 3) return json({ error: "rate_limited" }, 429);
  const authHeader = request.headers.get("authorization") || "";\n  const customer = authHeader.startsWith("Bearer ") ? await verifyUser(request, env) : null;\n  if (authHeader && !customer) return json({ error: "authentication_invalid" }, 401);\n  const plan = plans[safeText(body.plan, 30)];
  if (!plan) return json({ error: "invalid_plan" }, 400);
  const amount = Number(env[plan.priceKey]);
  if (!Number.isSafeInteger(amount) || amount < 10000 || amount > 500000) {
    return json({ error: "plan_not_configured", message: "قیمت این بسته هنوز در پنل مدیریت تنظیم نشده است." }, 503);
  }
  const name = safeText(body.name, 120);
  const contact = safeText(body.contact, 240);
  const details = safeText(body.details, 3000);
  const email = safeText(body.email, 160);
  const mobile = /^09\\d{9}$/.test(contact) ? contact : safeText(body.mobile, 20);
  if (!name || !contact || details.length < 5) return json({ error: "name_contact_details_required" }, 400);

  const orderResponse = await db(env, "orders", {
    method: "POST",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({
      customer_id: customer?.id || null,
      service_type: plan.label,
      market: "IR",
      scope: `مشتری: ${name}؛ راه تماس: ${contact}؛ توضیحات: ${details}`,
      total_amount: amount,
      currency: "IRT",
      status: "awaiting_payment"
    })
  });
  if (!orderResponse.ok) return json({ error: "order_create_failed" }, 502);
  const [order] = await orderResponse.json();
  if (!order?.id) return json({ error: "order_create_failed" }, 502);

  const callback = required(env, "PAYMENT_CALLBACK_URL");
  const zarin = await fetch("https://payment.zarinpal.com/pg/v4/payment/request.json", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      merchant_id: required(env, "ZARINPAL_MERCHANT_ID"),
      amount,
      currency: "IRT",
      description: `پرداخت سفارش یارا AI - ${plan.label}`,
      callback_url: callback,
      metadata: {
        mobile: mobile || undefined,
        email: email || undefined,
        order_id: order.id
      }
    })
  });
  const zarinData = await zarin.json();
  const authority = zarinData?.data?.authority;
  if (zarinData?.data?.code !== 100 || !authority) {
    await db(env, `orders?id=eq.${order.id}`, {
      method: "PATCH", body: JSON.stringify({ status: "cancelled" })
    });
    return json({ error: "payment_request_failed", code: zarinData?.data?.code || null }, 502);
  }

  const eventResponse = await db(env, "payment_events", {
    method: "POST",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({
      order_id: order.id,
      provider: "zarinpal",
      provider_reference: authority,
      amount,
      currency: "IRT",
      status: "pending"
    })
  });
  if (!eventResponse.ok) return json({ error: "payment_record_failed" }, 502);
  await env.LEAD_RATE_LIMIT.put(bucket, String(count + 1), { expirationTtl: 3600 });
  return json({
    order_id: order.id,
    redirect_url: `https://payment.zarinpal.com/pg/StartPay/${authority}`
  }, 201);
}

async function paymentCallback(request, env) {
  const url = new URL(request.url);
  const authority = safeText(url.searchParams.get("Authority"), 80);
  const status = safeText(url.searchParams.get("Status"), 10);
  const site = (env.ALLOWED_ORIGIN || "https://yqwbwlypwr093-cmyk.github.io").split(",")[0].trim();
  const redirect = (result, orderId = "") =>
    Response.redirect(`${site}/?payment=${result}${orderId ? `&order=${encodeURIComponent(orderId)}` : ""}#order`, 303);
  if (!authority || authority.length > 80) return redirect("invalid");
  const lookup = await db(env, `payment_events?select=id,order_id,amount,currency,status&provider=eq.zarinpal&provider_reference=eq.${encodeURIComponent(authority)}&limit=1`);
  if (!lookup.ok) return redirect("error");
  const [event] = await lookup.json();
  if (!event) return redirect("notfound");
  if (event.status === "paid") return redirect("success", event.order_id);
  if (status !== "OK") {
    await db(env, `payment_events?id=eq.${event.id}`, { method: "PATCH", body: JSON.stringify({ status: "failed" }) });
    await db(env, `orders?id=eq.${event.order_id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
    return redirect("failed", event.order_id);
  }
  const amountInRial = Math.round(Number(event.amount) * 10);
  const verified = await fetch("https://payment.zarinpal.com/pg/v4/payment/verify.json", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      merchant_id: required(env, "ZARINPAL_MERCHANT_ID"),
      amount: amountInRial,
      authority
    })
  });
  const result = await verified.json();
  const code = result?.data?.code;
  if (code !== 100 && code !== 101) {
    await db(env, `payment_events?id=eq.${event.id}`, { method: "PATCH", body: JSON.stringify({ status: "failed" }) });
    await db(env, `orders?id=eq.${event.order_id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
    return redirect("failed", event.order_id);
  }
  const refId = String(result.data.ref_id || "");
  const paid = await db(env, `payment_events?id=eq.${event.id}&status=eq.pending`, {
    method: "PATCH",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({ status: "paid", verified_at: new Date().toISOString(), provider_transaction_id: refId || null })
  });
  if (!paid.ok) return redirect("error", event.order_id);
  await db(env, `orders?id=eq.${event.order_id}`, {
    method: "PATCH", body: JSON.stringify({ status: "paid" })
  });
  return redirect("success", event.order_id);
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
      if (request.method === "GET" && url.pathname === "/health") result = json({ ok: true, service: "yara-api", mode: "payment-integration-awaiting-merchant-credentials" });
      else if (request.method === "POST" && url.pathname === "/v1/leads") result = await createLead(request, env);
      else if (request.method === "GET" && url.pathname === "/v1/orders") result = await listMyOrders(request, env);
      else if (request.method === "POST" && url.pathname === "/v1/payments/create") result = await createPayment(request, env);
      else if (request.method === "GET" && url.pathname === "/v1/payments/callback") result = await paymentCallback(request, env);
      else result = json({ error: "not_found" }, 404);
      const headers = new Headers(result.headers);
      if (origin && allowed.includes(origin)) {
        headers.set("access-control-allow-origin", origin);
        headers.set("vary", "Origin");
      }
      return new Response(result.body, { status: result.status, headers });
    } catch (error) {
      return json({ error: "server_configuration_error", message: "Backend secrets or payment settings are not configured." }, 500);
    }
  }
};
