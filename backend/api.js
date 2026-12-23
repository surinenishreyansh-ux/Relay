const crypto = require("node:crypto"),
  { catalog, valid, profile } = require("./catalog"),
  reply = require("../public/rules");
const uuid = crypto.randomUUID;
const { check, log, clean } = require("./business");
module.exports = function api(env, file = "relay.sqlite", request = fetch) {
  const mode = env.RELAY_MODE || "demo",
    real = mode === "integration";
  check(real || mode === "demo", "Unknown RELAY_MODE");
  const store = require("./store")(file),
    orders = new Map();
  const pay = real && require("../payment")(env, request, orders);
  if (real)
    check(
      pay &&
        env.ADMIN_PASSWORD?.length >= 16 &&
        /^https:\/\/[^/]+$/.test(env.ORIGIN),
      "Integration requires test credentials, owner password and HTTPS origin",
    );
  const enabled =
    real &&
    !!(env.APP_ID && env.APP_SECRET && env.CONFIG_ID && env.VERIFY_TOKEN);
  let running = null,
    queue = Promise.resolve();
  const meta = require("./meta")(env, request, (ok) => {
    const w = store.read("integration-owner"),
      a = w.items.find((x) => x.id === running);
    if (a) {
      log(w, a, ok ? "Reply submitted" : "Send failed", true, !ok);
      if (!ok) {
        a.status = "Error";
        running = null;
        meta.profile = null;
      }
      store.save("integration-owner", w);
    }
  });
  const rates = new Map();
  async function operate(req, res, path, b, raw, q) {
    if (path === "/webhook") {
      check(enabled, "Unavailable", 503);
      if (req.method === "GET") {
        check(
          q.get("hub.mode") === "subscribe" &&
            meta.same(q.get("hub.verify_token"), env.VERIFY_TOKEN),
          "Forbidden",
          403,
        );
        res.setHeader("Content-Type", "text/plain");
        return res.end(q.get("hub.challenge"));
      }
      check(
        meta.same(
          req.headers["x-hub-signature-256"],
          "sha256=" +
            crypto
              .createHmac("sha256", env.APP_SECRET)
              .update(raw)
              .digest("hex"),
        ),
        "Forbidden",
        403,
      );
      await meta.receive(JSON.parse(raw));
      return res.end("OK");
    }
    const user = store.user(req, res, real, env);
    check(user, "Sign in as owner", 401);
    const w = store.read(user);
    const eligible = (a) =>
      !!(
        meta.account &&
        [4, 9].includes(a.i) &&
        a.number === meta.account.number
      );
    if (real)
      for (const a of w.items)
        if (
          !eligible(a) &&
          ["Active", "Paused", "Ready to test"].includes(a.status)
        ) {
          a.status = "Awaiting authorization";
          a.tested = false;
        }
    const action = path.slice(5),
      t = catalog.find((x) => x.i === b.i);
    let result = {};
    if (action === "workspace" && req.method === "GET") {
    } else if (action === "orders") {
      check(
        t && valid(b.number),
        "Enter a valid mobile number with country code.",
      );
      check(typeof b.key === "string" && /^[a-f0-9-]{36}$/.test(b.key));
      let o = w.orders.find((x) => x.key === b.key);
      if (o) check(o.i === b.i && o.number === b.number, "Order mismatch");
      else {
        const gateway = real
          ? await pay.create({ i: t.i, international: b.number })
          : { id: uuid(), amount: t.price * 100 };
        o = {
          ...gateway,
          key: b.key,
          gatewayKey: gateway.key,
          i: t.i,
          number: b.number,
          status: "Payment pending",
        };
        w.orders.unshift(o);
        log(w, o, o.status);
      }
      result = { order: o };
    } else if (action === "payments") {
      const o = w.orders.find((x) => x.id === b.id);
      check(o, "Order not found", 404);
      if (!o.item) {
        if (["Failed", "Cancelled", "Payment pending"].includes(b.outcome)) {
          o.status = b.outcome;
          log(w, o, o.status);
        } else {
          if (real) {
            check(b.callback?.razorpay_order_id === o.id);
            orders.set(o.id, { amount: o.amount, i: o.i, number: o.number });
            await pay.verify(b.callback);
          } else check(b.outcome === "Simulate");
          const a = {
            id: uuid(),
            i: o.i,
            number: o.number,
            config: {},
            status: "Draft",
            order: o.id,
          };
          o.item = a.id;
          o.status = "Paid";
          w.items.unshift(a);
          log(
            w,
            a,
            real
              ? "Test payment verified · Draft created"
              : "Simulated payment · Draft created",
          );
        }
      }
      result = { id: o.item };
    } else if (action === "import") {
      check(!real && Array.isArray(b.rows) && b.rows.length <= 100);
      for (const row of b.rows) {
        if (
          !row ||
          typeof row.id !== "string" ||
          row.id.length > 100 ||
          w.imports.includes(row.id) ||
          !Number.isInteger(row.i) ||
          !reply.types[row.i]
        )
          continue;
        const i = row.i < 4 ? (row.i === 0 ? 9 : 4) : row.i;
        const a = {
          id: uuid(),
          i,
          number: "••••" + String(row.last).replace(/\D/g, "").slice(-4),
          config: clean(catalog[i - 4], row.p, true),
          status: "Setup required",
        };
        w.imports.push(row.id);
        w.items.unshift(a);
        log(w, a, "Imported browser draft");
      }
    } else if (action === "preview") {
      check(t && typeof b.message === "string" && b.message.length <= 500);
      result = { answer: reply(profile(t.i, t.sample), b.message) };
    } else {
      const a = w.items.find((x) => x.id === b.id);
      check(a, "Draft not found", 404);
      const template = catalog[a.i - 4];
      const stop = () => {
        if (running === a.id) {
          running = null;
          meta.profile = null;
        }
      };
      switch (action) {
        case "configure":
          a.config = clean(template, b.config);
          stop();
          a.tested = false;
          a.status = eligible(a) ? "Ready to test" : "Awaiting authorization";
          break;
        case "connect":
          check(a.order || !real);
          clean(template, a.config);
          check(
            a.status === "Awaiting authorization" || a.status === "Error",
            "Save details before connecting",
          );
          if (real) {
            check(
              enabled && [4, 9].includes(a.i) && !meta.account,
              "Meta signup unavailable",
            );
            await meta.link({
              code: b.code,
              waba_id: b.waba_id,
              phone_number_id: b.phone_number_id,
              number: a.number,
            });
          }
          a.status = "Ready to test";
          a.tested = false;
          break;
        case "test":
          check(
            typeof b.message === "string" &&
              b.message.trim() &&
              b.message.length <= 500,
          );
          clean(template, a.config);
          result.answer = reply(profile(a.i, a.config), b.message);
          if (result.answer && a.status === "Ready to test") a.tested = true;
          log(w, a, result.answer ? "Test matched" : "Test · No reply", true);
          break;
        case "activate":
          check(
            a.tested && ["Ready to test", "Paused"].includes(a.status),
            "Authorize and test before activation",
            409,
          );
          if (real) {
            check(
              eligible(a) &&
                !running &&
                a.config.name !== "Olive Salon" &&
                w.orders.some((o) => o.item === a.id && o.status === "Paid"),
              "Check authorization, business name and other active replies",
              409,
            );
            running = a.id;
            meta.profile = profile(a.i, a.config);
          }
          a.status = "Active";
          break;
        case "pause":
          check(a.status === "Active");
          stop();
          a.status = "Paused";
          break;
        case "delete":
          check(b.confirm === true);
          stop();
          w.items = w.items.filter((x) => x !== a);
          break;
        default:
          check(false, "Unknown action", 404);
      }
      if (action !== "test")
        log(w, a, action === "delete" ? "Deleted" : a.status);
    }
    store.save(user, w);
    res.end(
      JSON.stringify({
        ...result,
        mode,
        items: w.items,
        events: w.events,
        orders: w.orders,
        catalog,
        meta: enabled
          ? {
              appId: env.APP_ID,
              config: env.CONFIG_ID,
              version: env.VERSION || "v24.0",
              number: meta.account?.number,
            }
          : null,
      }),
    );
  }
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    try {
      const { pathname, searchParams } = new URL(req.url, "http://localhost");
      const key = req.socket.remoteAddress + Math.floor(Date.now() / 60000);
      if (rates.size > 2000) rates.clear();
      rates.set(key, (rates.get(key) || 0) + 1);
      check(rates.get(key) <= 240, "Try again in a minute", 429);
      check(["GET", "POST"].includes(req.method));
      if (pathname !== "/webhook") {
        check((req.method === "GET") === (pathname === "/api/workspace"));
        if (!real)
          check(
            /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host),
            "Local access only",
            403,
          );
        if (req.method === "POST")
          check(
            req.headers.origin ===
              (real ? env.ORIGIN : "http://" + req.headers.host) &&
              req.headers["content-type"] === "application/json",
            "Origin rejected",
            403,
          );
      }
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        check(raw.length <= 1000000, "Request too large", 413);
      }
      const b = pathname === "/webhook" ? {} : JSON.parse(raw || "{}");
      const job = queue.then(() =>
        operate(req, res, pathname, b, raw, searchParams),
      );
      queue = job.catch(() => {});
      await job;
    } catch (e) {
      res.statusCode = e.status || 400;
      res.end(
        JSON.stringify({
          error: e.status
            ? e.message
            : "Verification failed. Check details and retry.",
        }),
      );
    }
  };
};
