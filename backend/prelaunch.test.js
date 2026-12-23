const test = require("node:test"),
  assert = require("node:assert/strict"),
  { waitlist, normalize, csvCell } = require("./waitlist"),
  http = require("node:http");
const b = {
  full_name: " Example ",
  business_name: "Shop",
  email: "  QA@example.invalid ",
  phone_number: "+91 98765 43210",
  business_category: "Retail",
  interested_automations: ["Email Automation"],
  consent_accepted: true,
};
test("normalization, validation, mandatory consent, honeypot and CSV safety", () => {
  const d = normalize(b);
  assert.equal(d.email, "qa@example.invalid");
  assert.equal(d.phone_number, "+919876543210");
  assert.equal(d.marketing_consent, false);
  for (const o of [
    { phone_number: "+911234567890" },
    { website: "bot" },
    { consent_accepted: false },
    { email: "a@b" },
    { interested_automations: [] },
    { business_category: "bad" },
    { interested_automations: ["fake"] },
  ])
    assert.throws(() => normalize({ ...b, ...o }));
  assert.equal(csvCell(" =2+2"), '"\' =2+2"');
});
test("receipt recovery binds the nonce to the normalized registration", () => {
  const original = { ...b, nonce: crypto.randomUUID() };
  const payload = normalize(original);
  assert.match(payload.retry_key, /^[0-9a-f]{64}$/);
  assert.equal(payload.nonce, undefined);
  assert.equal(
    normalize({ ...original, email: "qa@example.invalid" }).retry_key,
    payload.retry_key,
  );
  assert.notEqual(
    normalize({ ...original, nonce: crypto.randomUUID() }).retry_key,
    payload.retry_key,
  );
  assert.notEqual(
    normalize({ ...original, marketing_consent: true }).retry_key,
    payload.retry_key,
  );
  assert.equal(
    normalize({ ...b, retry_key: payload.retry_key }).retry_key,
    undefined,
  );
  assert.throws(() => normalize({ ...b, nonce: "bad" }));
});
async function client(t, config = {}, mock) {
  const app = http.createServer(waitlist(config, mock));
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(() => app.close());
  const origin = "http://127.0.0.1:" + app.address().port;
  return (path, body = {}, cookie = "", source = origin) =>
    fetch(origin + path, {
      method: "POST",
      headers: { cookie, origin: source, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
}
test("prelaunch default deny, missing database, CSRF and rate limit", async (t) => {
  const post = await client(t);
  for (const p of [
    "orders",
    "payments",
    "admin/report",
    "admin/export",
    "admin/update",
    "workspace",
    "activate",
    "connect",
    "test",
    "configure",
    "preview",
  ])
    assert.equal(
      (await post("/api/" + p)).status,
      p.startsWith("admin") ? 401 : 404,
    );
  assert.equal((await post("/webhook")).status, 404);
  assert.equal(
    (await post("/api/waitlist", b, "", "https://example.invalid")).status,
    403,
  );
  for (let i = 0; i < 7; i++)
    assert.equal((await post("/api/waitlist", b)).status, i === 6 ? 429 : 503);
});
test("provider errors never issue numbers, duplicate privacy and authorized admin lifecycle", async (t) => {
  const id = crypto.randomUUID();
  let n = 0,
    role = false;
  const post = await client(
    t,
    {
      SUPABASE_URL: "https://example.invalid",
      SUPABASE_PUBLISHABLE_KEY: "public",
      SUPABASE_SECRET_KEY: "private",
    },
    async (url, opt) => {
      const body = opt.body && JSON.parse(opt.body);
      if (url.includes("relay_join"))
        return [
          new Response("", { status: 500 }),
          Response.json({}),
          Response.json({ number: 7, code: id }),
        ][n++];
      if (url.includes("token?"))
        return Response.json({ access_token: "mock" });
      if (url.includes("/user"))
        return Response.json({ id, email_confirmed_at: "now" });
      if (url.includes("relay_admins"))
        return Response.json(role ? [{ user_id: id }] : []);
      if (url.includes("relay_report")) {
        assert.equal(body.term, "Shop");
        return Response.json({
          matched: 1,
          rows: [
            {
              full_name: "=bad",
              business_name: "Shop",
              internal_notes: "never-export",
            },
          ],
        });
      }
      if (opt.method === "PATCH") {
        assert.equal(body.crm_status, "Invited");
        return Response.json([{ id }]);
      }
      throw Error();
    },
  );
  assert.equal((await post("/api/waitlist", b)).status, 503);
  assert.deepEqual(await (await post("/api/waitlist", b)).json(), {
    review: true,
  });
  assert.equal((await (await post("/api/waitlist", b)).json()).number, 7);
  assert.equal((await post("/api/admin/login", b)).status, 403);
  role = true;
  const cookie = (await post("/api/admin/login", b)).headers
    .get("set-cookie")
    .split(";")[0];
  const run = (s, o) => post("/api/admin/" + s, o, cookie);
  assert.equal(
    (await (await run("report", { term: "Shop", page: 0 })).json()).matched,
    1,
  );
  const csv = await (await run("export", { term: "Shop" })).text();
  assert(csv.includes("'=bad") && !csv.includes("never-export"));
  assert.equal(
    (await run("update", { id, status: "Invited", notes: "ok" })).status,
    200,
  );
  role = false;
  assert.equal((await run("export", {})).status, 403);
  await run("logout", {});
  assert.equal((await run("report", {})).status, 401);
});

test("minimal signup validation and CSV formula escaping", () => {
  const email = "name@example.invalid";
  assert.equal(normalize({ email }).use_case, null);
  for (const input of [
    { website: "spam" },
    { use_case: "bad" },
    { utm_campaign: "x".repeat(101) },
    { email: "a@" },
  ])
    assert.throws(() => normalize({ email, ...input }));
  for (const prefix of ["=", "+", "-", "@"])
    assert.ok(
      csvCell("  " + prefix + "test").startsWith('"' + String.fromCharCode(39)),
    );
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});
test("guarded batch uses fresh token digests, filtered export and explicit redemption", async (t) => {
  const id = crypto.randomUUID(),
    ids = [id, crypto.randomUUID()];
  let batch, filter;
  const post = await client(
    t,
    {
      SUPABASE_URL: "https://example.invalid",
      SUPABASE_SECRET_KEY: "private",
      SUPABASE_PUBLISHABLE_KEY: "public",
    },
    async (url, opt) => {
      const body = opt.body && JSON.parse(opt.body);
      if (url.includes("token?"))
        return Response.json({ access_token: "mock" });
      if (url.includes("/user"))
        return Response.json({ id, email_confirmed_at: "now" });
      if (url.includes("relay_admins")) return Response.json([{ user_id: id }]);
      if (url.includes("relay_report")) {
        filter = body;
        return Response.json({ rows: [], matched: 0 });
      }
      if (url.includes("relay_invite")) {
        batch = body.batch;
        return Response.json(
          ids.map((id, i) => ({ id, email: i + "@example.invalid" })),
        );
      }
      if (url.includes("relay_redeem"))
        return Response.json(body.digest === batch[0].digest);
      throw Error();
    },
  );
  assert.equal((await post("/api/admin/invite", { ids })).status, 401);
  const cookie = (await post("/api/admin/login", b)).headers
    .get("set-cookie")
    .split(";")[0];
  assert.equal(
    (await post("/api/admin/invite", { ids: [id, id] }, cookie)).status,
    400,
  );
  const { links } = await (
    await post("/api/admin/invite", { ids }, cookie)
  ).json();
  assert.equal(links.length, 2);
  assert.notEqual(batch[0].digest, batch[1].digest);
  const token = links[0].url.split("/").pop();
  assert.equal(
    batch[0].digest,
    require("node:crypto").createHash("sha256").update(token).digest("hex"),
  );
  assert.equal((await post("/api/invite/redeem", { token })).status, 200);
  assert.equal(
    (await post("/api/invite/redeem", { token: "z".repeat(43) })).status,
    410,
  );
  await post(
    "/api/admin/export",
    { status: "invited", use_case: "Email Automation", referral_count: 3 },
    cookie,
  );
  assert.equal(filter.lifecycle, "invited");
  assert.equal(filter.purpose, "Email Automation");
  assert.equal(filter.min_refs, 3);
});
