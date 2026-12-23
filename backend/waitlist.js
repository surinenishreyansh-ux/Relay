const {
  names,
  categories,
  statuses,
  lifecycle,
} = require("../app/choices.json");
const { parsePhoneNumberFromString } = require("libphonenumber-js/max");
const { randomBytes, createHash } = require("node:crypto");
const uuid =
  /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
function check(
  ok,
  message = "Check your details and try again.",
  status = 400,
) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function field(value, max, required = false) {
  check(
    typeof value === "string" &&
      value.length <= max &&
      !/\p{Cc}/u.test(value.replace(/[\t\r\n]/g, "")) &&
      (!required || value.trim()),
  );
  return value.trim();
}
const digest = (value) => createHash("sha256").update(value).digest("hex");
const validCode = (x) =>
  typeof x === "string" && (uuid.test(x) || /^[A-Za-z0-9_-]{22}$/.test(x));
function normalize(b) {
  const email = field(b.email, 254, true).toLowerCase();
  check(
    /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email),
    "Enter a valid email address.",
  );

  if (
    ![
      "full_name",
      "business_name",
      "phone_number",
      "business_category",
      "interested_automations",
    ].some((k) => k in b)
  ) {
    check(
      !b.website &&
        (b.consent_accepted === undefined || b.consent_accepted === true),
    );
    const use_case = b.use_case ?? "";
    check(use_case === "" || names.includes(use_case));
    const details = {
      email,
      use_case: use_case || null,
      interested_automations: use_case ? [use_case] : [],
      consent_accepted: true,
      marketing_consent: false,
      ref: validCode(b.ref) ? b.ref : null,
    };
    for (const k of ["utm_source", "utm_medium", "utm_campaign"])
      details[k] = field(b[k] ?? "", 100) || null;
    if (b.nonce !== undefined) {
      check(typeof b.nonce === "string" && uuid.test(b.nonce));
      details.retry_key = digest(JSON.stringify([b.nonce, email]));
    }
    return details;
  }
  check(
    !b.website &&
      b.consent_accepted === true &&
      categories.includes(b.business_category),
  );
  const raw = field(b.phone_number, 32, true).replace(/[\s()-]/g, "");
  check(/^\+\d{8,15}$/.test(raw));
  const phone = parsePhoneNumberFromString(raw);
  check(
    phone?.isValid() &&
      (!raw.startsWith("+91") || /^\+91[6-9]\d{9}$/.test(raw)),
    "Enter a valid WhatsApp number.",
  );
  const list = b.interested_automations;
  check(
    Array.isArray(list) &&
      list.length &&
      list.length <= 9 &&
      list.every((x) => names.includes(x)),
  );
  const details = {
    full_name: field(b.full_name, 100, true),
    business_name: field(b.business_name, 150, true),
    email,
    phone_number: phone.number,
    business_category: b.business_category,
    interested_automations: [...new Set(list)],
    ref: typeof b.ref === "string" && uuid.test(b.ref) ? b.ref : null,
    consent_accepted: true,
    marketing_consent: b.marketing_consent === true,
  };
  for (const k of [
    "city",
    "preferred_language",
    "business_challenge",
    "current_tools",
    "additional_requirements",
  ])
    details[k] = field(
      b[k] ?? "",
      k === "city" || k === "preferred_language" ? 100 : 700,
    );
  // Only an identical retry from the same browser tab can recover a receipt.
  // Ignore client-provided hashes. Never persist the original nonce.
  if (b.nonce !== undefined) {
    check(typeof b.nonce === "string" && uuid.test(b.nonce));
    details.retry_key = createHash("sha256")
      .update(JSON.stringify([b.nonce, details]))
      .digest("hex");
  }
  return details;
}
const csvCell = (x) => {
  let s = String(x ?? "").replace(/[\r\n\t]/g, " ");
  if (/^[\s\p{Cc}]*[=+@-]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
};
// No transactional sender configured. Return links only to the authorized operator.
async function manualInvite({ email, url }) {
  if (process.env.NODE_ENV === "development")
    console.info("Relay invite ready for manual delivery");
  return { email, url };
}
function waitlist(env, request = fetch, deliverInvite = manualInvite) {
  const base = env.SUPABASE_URL,
    key = env.SUPABASE_SECRET_KEY,
    pub = env.SUPABASE_PUBLISHABLE_KEY;
  const sessions = new Map(),
    rates = new Map();
  async function remote(path, body, auth, method = body ? "POST" : "GET") {
    check(
      base && key,
      "Registration is temporarily unavailable. Please try again later.",
      503,
    );
    const r = await request(base + path, {
      method,
      headers: {
        apikey: auth ? pub : key,
        "content-type": "application/json",
        ...(auth?.token ? { Authorization: "Bearer " + auth.token } : {}),
        ...(method === "PATCH" ? { Prefer: "return=representation" } : {}),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) {
      if (auth) check(false, "Sign in with an authorized account.", 401);
      throw Error();
    }
    return r.json();
  }
  const rest = (path, body, method) =>
    remote("/rest/v1/" + path, body, null, method);
  async function admin(token) {
    const u = await remote("/auth/v1/user", null, { token });
    check(
      uuid.test(u.id) && u.email_confirmed_at,
      "Administrator access required.",
      403,
    );
    const roles = await rest("relay_admins?select=user_id&user_id=eq." + u.id);
    check(roles[0]?.user_id === u.id, "Administrator access required.", 403);
  }
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (v) => res.end(JSON.stringify(v));
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      const join = path === "/api/waitlist";
      check(
        join ||
          [
            "/api/invite/redeem",
            "/api/admin/invite",
            "/api/admin/login",
            "/api/admin/logout",
            "/api/admin/report",
            "/api/admin/update",
            "/api/admin/export",
          ].includes(path),
        "Unavailable",
        404,
      );
      check(req.method === "POST", "Unavailable", 405);
      const origin = env.SITE_URL || "http://" + req.headers.host;
      check(
        req.headers.origin === origin &&
          req.headers["content-type"]?.split(";")[0] === "application/json" &&
          (env.SITE_URL ||
            /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)),
        "Request not allowed.",
        403,
      );
      const ip = env.RENDER
        ? req.headers["x-forwarded-for"]?.split(",").at(-1).trim() ||
          req.socket.remoteAddress
        : req.socket.remoteAddress;
      const now = Date.now(),
        bucket = ip + path;
      for (const [id, x] of rates) if (now > x.until) rates.delete(id);
      for (const [id, x] of sessions) if (now > x.until) sessions.delete(id);
      if (!rates.has(bucket)) {
        check(rates.size < 20000, "Busy. Try again shortly.", 429);
        rates.set(bucket, { until: now + 60000, count: 0 });
      }
      check(
        ++rates.get(bucket).count <=
          (join ? 6 : path.endsWith("login") ? 5 : 60),
        "Please wait a minute before retrying.",
        429,
      );
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        check(raw.length <= 12000);
      }
      let b;
      try {
        b = JSON.parse(raw);
      } catch {
        check(false);
      }
      check(b && typeof b === "object");
      if (path === "/api/invite/redeem") {
        check(
          typeof b.token === "string" && /^[a-zA-Z0-9_-]{43}$/.test(b.token),
          "Invalid invitation.",
        );
        check(
          (await rest("rpc/relay_redeem", { digest: digest(b.token) })) ===
            true,
          "This invitation is invalid, expired or already used.",
          410,
        );
        return send({ ok: true });
      }
      if (join) {
        const details = normalize(b);
        const r = await rest("rpc/relay_join", { details });
        if (r && Object.keys(r).length === 0) return send({ review: true });
        check(
          Number.isSafeInteger(r?.number) && r.number > 0 && validCode(r.code),
          "Unable to confirm registration. Try again later.",
          503,
        );
        return send({
          number: r.number,
          code: r.code,
          referrals: r.referrals ?? 0,
          use_case: r.use_case ?? null,
          referred: r.referred === true,
          recovered: r.recovered === true,
        });
      }
      const sid = req.headers.cookie?.match(
        /(?:^|; )relay_admin=([a-f0-9]{64})/,
      )?.[1];
      const cookie = (id, ttl) =>
        res.setHeader(
          "Set-Cookie",
          "relay_admin=" +
            id +
            "; Max-Age=" +
            ttl +
            "; Path=/api/admin; HttpOnly; SameSite=Strict" +
            (origin.startsWith("https:") ? "; Secure" : ""),
        );
      if (path.endsWith("/logout")) {
        sessions.delete(sid);
        cookie("", 0);
        return send({});
      }
      if (path.endsWith("/login")) {
        check(pub && key, "Administrator login is not configured.", 503);
        const auth = await remote(
          "/auth/v1/token?grant_type=password",
          { email: field(b.email, 254, true), password: b.password },
          {},
        );
        await admin(auth.access_token);
        const id = randomBytes(32).toString("hex");
        sessions.delete(sid);
        sessions.set(id, { token: auth.access_token, until: now + 1800000 });
        cookie(id, 1800);
        return send({ ok: true });
      }
      const session = sessions.get(sid);
      check(session, "Sign in required.", 401);
      await admin(session.token);
      if (path.endsWith("/invite")) {
        check(
          Array.isArray(b.ids) &&
            b.ids.length > 0 &&
            b.ids.length <= 20 &&
            b.ids.every((id) => typeof id === "string" && uuid.test(id)) &&
            new Set(b.ids).size === b.ids.length,
        );
        const tokens = new Map(
          b.ids.map((id) => [id, randomBytes(32).toString("base64url")]),
        );
        const batch = Array.from(tokens, ([id, token]) => ({
          id,
          digest: digest(token),
        }));
        const rows = await rest("rpc/relay_invite", {
          batch,
          reissue: b.reissue === true,
        });
        const links = await Promise.all(
          rows.map(({ id, email }) =>
            deliverInvite({ email, url: origin + "/invite/" + tokens.get(id) }),
          ),
        );
        return send({ links });
      }
      if (path.endsWith("/update")) {
        check(uuid.test(b.id) && statuses.includes(b.status));
        const rows = await rest(
          "waitlist?id=eq." + b.id + "&select=id",
          {
            crm_status: b.status,
            internal_notes: field(b.notes, 3000),
            updated_at: new Date().toISOString(),
          },
          "PATCH",
        );
        check(rows.length === 1, "Record not found.", 404);
        return send({ ok: true });
      }
      const term = field(b.term || "", 100),
        stage = field(b.stage || "", 30);
      check(!stage || statuses.includes(stage));
      const { status = "", use_case = "", referral_count = 0 } = b;
      check(
        (status === "" || lifecycle.includes(status)) &&
          (use_case === "" || names.includes(use_case)) &&
          Number.isSafeInteger(referral_count) &&
          referral_count >= 0 &&
          referral_count <= 2147483647,
      );
      const report = (offset_rows, page_size) =>
        rest("rpc/relay_report", {
          term,
          stage,
          offset_rows,
          page_size,
          lifecycle: status,
          purpose: use_case,
          min_refs: referral_count,
        });
      if (path.endsWith("/export")) {
        const keys = [
          "queue_number",
          "use_case",
          "utm_source",
          "utm_medium",
          "utm_campaign",
          "crm_status",
          "invited_at",
          "confirmed_at",
          "activated_at",
          "full_name",
          "business_name",
          "email",
          "phone_number",
          "business_category",
          "interested_automations",
          "city",
          "preferred_language",
          "business_challenge",
          "current_tools",
          "additional_requirements",
          "marketing_consent",
          "consent_timestamp",
          "registration_source",
          "referrals",
          "status",
          "created_at",
        ];
        // Emit bounded batches without retaining the whole export in Node.
        let offset = 0;
        while (true) {
          const { rows, matched } = await report(offset, 500);
          if (res.destroyed) return;
          if (!offset) {
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader(
              "Content-Disposition",
              'attachment; filename="relay-waitlist.csv"',
            );
            res.write("\ufeff" + keys.join(","));
          }
          for (const row of rows) {
            if (
              !res.write("\r\n" + keys.map((k) => csvCell(row[k])).join(","))
            ) {
              const signal = new AbortController();
              const resume = () => signal.abort();
              res.once("close", resume);
              try {
                await require("node:events").once(res, "drain", {
                  signal: signal.signal,
                });
              } finally {
                res.off("close", resume);
              }
            }
          }
          offset += rows.length;
          if (!rows.length || offset >= matched) break;
        }
        return res.end();
      }
      check(Number.isInteger(b.page) && b.page >= 0 && b.page <= 100000);
      const result = await report(b.page * 20, 20);
      for (const row of result.rows) {
        delete row.receipt_hash;
        delete row.invite_token;
      }
      send(result);
    } catch (e) {
      if (res.headersSent) return res.destroy();
      res.statusCode = e.status || 503;
      send({
        error: e.status
          ? e.message
          : "Unable to confirm the request. Try again shortly.",
      });
    }
  };
}
module.exports = { waitlist, normalize, csvCell };
