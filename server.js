const http = require("node:http"),
  crypto = require("node:crypto"),
  fs = require("node:fs");
const reply = require("./public/rules");
function build(env = process.env, request = fetch) {
  const {
    APP_ID,
    APP_SECRET,
    CONFIG_ID,
    VERIFY_TOKEN,
    ADMIN_PASSWORD,
    ORIGIN,
    VERSION = "v24.0",
  } = env;
  const ready = !!(
    env.RAZORPAY_KEY_ID &&
    APP_ID &&
    APP_SECRET &&
    CONFIG_ID &&
    VERIFY_TOKEN &&
    ADMIN_PASSWORD?.length >= 16 &&
    ORIGIN?.startsWith("https://")
  );
  const payments = require("./payment")(env, request);
  const secured = !!(
    ADMIN_PASSWORD?.length >= 16 && ORIGIN?.startsWith("https://")
  );
  if (payments && !secured) throw Error("Set HTTPS ORIGIN and ADMIN_PASSWORD");
  let busy = false;
  const meta = require("./backend/meta")(env, request);
  const { link, receive, same } = meta;
  return http.createServer(async (req, res) => {
    const send = (status, data = "", type = "text/plain") => {
      res.writeHead(status, {
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
      });
      res.end(data);
    };
    const json = (data) => send(200, JSON.stringify(data), "application/json");
    try {
      const { pathname: path, searchParams: q } = new URL(
        req.url,
        "http://localhost",
      );
      const get = req.method === "GET";
      if (!get && req.method !== "POST") return send(405);
      let raw = "",
        size = 0;
      req.setEncoding("utf8");
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1000000) return send(413);
        raw += chunk;
      }
      if (path === "/webhook") {
        if (!ready) return send(503);
        if (get)
          return q.get("hub.mode") === "subscribe" &&
            same(q.get("hub.verify_token"), VERIFY_TOKEN)
            ? send(200, q.get("hub.challenge"))
            : send(403);
        if (
          !same(
            req.headers["x-hub-signature-256"],
            "sha256=" +
              crypto.createHmac("sha256", APP_SECRET).update(raw).digest("hex"),
          )
        )
          return send(403);
        await receive(JSON.parse(raw));
        return send(200, "OK");
      }
      if (
        secured &&
        !same(
          req.headers.authorization,
          "Basic " + Buffer.from("owner:" + ADMIN_PASSWORD).toString("base64"),
        )
      ) {
        res.setHeader("WWW-Authenticate", 'Basic realm="Relay"');
        return send(401);
      }
      if (
        get &&
        ["/", "/app.js", "/rules.js", "/style.css", "/gateway.js"].includes(
          path,
        )
      )
        return send(
          200,
          fs.readFileSync(
            __dirname +
              (path === "/rules.js" ? "/public" : "/legacy") +
              (path === "/" ? "/index.html" : path),
          ),
          path === "/"
            ? "text/html"
            : path === "/style.css"
              ? "text/css"
              : "text/javascript",
        );
      if (get && path === "/config")
        return json({
          gateway: !!payments,
          ...(ready
            ? {
                appId: APP_ID,
                config: CONFIG_ID,
                version: VERSION,
                number: meta.account?.number,
                active: !!meta.profile,
              }
            : {}),
        });
      if (
        !secured ||
        get ||
        req.headers.origin !== ORIGIN ||
        req.headers["content-type"] !== "application/json"
      )
        return send(403);
      const data = JSON.parse(raw);
      if (payments && path === "/order")
        return json(await payments.create(data));
      if (payments && path === "/verify")
        return json(await payments.verify(data));
      if (!ready) return send(403);
      if (path === "/link" && !meta.account && !busy) {
        busy = true;
        try {
          await link(data);
        } finally {
          busy = false;
        }
        return json({ ok: true });
      }
      if (
        path === "/activate" &&
        meta.account &&
        data.number === meta.account.number
      ) {
        const p = data.profile;
        if (
          !["name", "hours", "services"].every(
            (k) =>
              typeof p[k] === "string" && p[k].trim() && p[k].length <= 600,
          ) ||
          p.name === "Olive Salon"
        )
          return send(400);
        meta.profile = payments.provision(data.order, meta.account.number, p);
        return json({ ok: true });
      }
      if (path === "/pause") {
        meta.profile = null;
        return json({ ok: true });
      }
      return send(409);
    } catch {
      return send(400, "Check your details and Meta permissions.");
    }
  });
}
if (require.main === module) require("./start");
module.exports = build;
