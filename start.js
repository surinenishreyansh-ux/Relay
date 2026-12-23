const dev = process.argv.includes("dev");
process.env.NODE_ENV = dev ? "development" : "production";
require("@next/env").loadEnvConfig(process.cwd(), dev);
const env = process.env,
  port = Number(env.PORT || 3000),
  mode = env.RELAY_MODE || "prelaunch";
const hosted = !!env.RENDER || env.HOST === "0.0.0.0";
const previewOnly = hosted && !env.SUPABASE_SECRET_KEY;
env.RELAY_PREVIEW_ONLY = previewOnly ? "1" : "0";
env.SITE_URL =
  env.NEXT_PUBLIC_SITE_URL ||
  env.RENDER_EXTERNAL_URL ||
  (hosted ? "" : "http://localhost:" + port);
env.CONTACT_EMAIL = env.NEXT_PUBLIC_CONTACT_EMAIL || "";
if (
  !["prelaunch", "integration", "demo"].includes(mode) ||
  (hosted && mode !== "prelaunch")
)
  throw Error("Invalid or unsafe RELAY_MODE");
if (
  hosted &&
  (!env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_URL || !env.SITE_URL)
)
  throw Error("Missing hosted prelaunch configuration");
for (const v of [env.SITE_URL, env.SUPABASE_URL])
  if (
    v &&
    !(v === env.SITE_URL && !hosted && v === "http://localhost:" + port) &&
    (!v.startsWith("https://") || new URL(v).origin !== v)
  )
    throw Error("Use HTTPS origins without trailing slash");
if (env.CONTACT_EMAIL && !/^[\w.+-]+@[\w.-]+\.\w+$/.test(env.CONTACT_EMAIL))
  throw Error("Invalid contact email");
if (
  hosted &&
  ((!previewOnly && !env.SUPABASE_SECRET_KEY.startsWith("sb_secret_")) ||
    !env.SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_"))
)
  throw Error("Expected server secret and publishable keys");
const hostname = hosted ? "0.0.0.0" : "127.0.0.1";
const api =
  mode === "prelaunch"
    ? require("./backend/waitlist").waitlist({
        ...env,
        SITE_URL: hosted ? env.SITE_URL : undefined,
      })
    : require("./backend/api")(env);
const app = require("next")({ dev, hostname, port, webpack: true });
app.prepare().then(() => {
  const handle = app.getRequestHandler();
  require("node:http")
    .createServer(async (req, res) => {
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      try {
        const path = new URL(req.url, "http://localhost").pathname;
        if (path === "/health") {
          res.setHeader("Content-Type", "application/json");
          return res.end('{"ok":true}');
        }
        if (path.startsWith("/api/") || path === "/webhook")
          return await api(req, res);
        if (
          mode === "prelaunch" &&
          /^\/(dashboard|checkout|start|login|billing|payment|activate)(\/|$)/.test(
            path,
          )
        ) {
          res.writeHead(302, { Location: "/#waitlist" });
          return res.end();
        }
        await handle(req, res);
      } catch {
        if (!res.headersSent) res.writeHead(500);
        res.end("Request unavailable");
      }
    })
    .listen(port, hostname, () =>
      console.log("Relay " + mode + " http://" + hostname + ":" + port),
    );
});
