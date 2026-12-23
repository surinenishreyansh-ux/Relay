// Manual checks only. Never called by health checks, timers or public requests.
const { spawnSync } = require("node:child_process");
const result = spawnSync(
  process.execPath,
  ["--test", "backend/budget.test.js"],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(1);
const env = process.env;
async function check() {
  const missing = [];
  if ((env.RELAY_MODE || "prelaunch") !== "prelaunch")
    missing.push("RELAY_MODE=prelaunch");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL || ""))
    missing.push("SUPABASE_URL");
  if (!env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_"))
    missing.push("SUPABASE_SECRET_KEY");
  if (!env.SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_"))
    missing.push("SUPABASE_PUBLISHABLE_KEY");
  if (missing.length)
    throw Error("Missing or invalid configuration: " + missing.join(", "));
  for (const [table, column] of [
    ["waitlist", "receipt_hash"],
    ["relay_admins", "user_id"],
  ]) {
    const r = await fetch(
      env.SUPABASE_URL + "/rest/v1/" + table + "?select=" + column + "&limit=1",
      {
        method: "HEAD",
        headers: { apikey: env.SUPABASE_SECRET_KEY, Prefer: "count=exact" },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    ).catch(() => {
      throw Error(
        "Supabase unreachable. Check the connection and project status.",
      );
    });
    if (!r.ok)
      throw Error(
        "Unable to check " +
          table +
          ". Verify the server key, migrations and Data API permissions.",
      );
    const count = r.headers.get("content-range")?.split("/").pop();
    if (!count || !/^\d+$/.test(count))
      throw Error("Unable to confirm database row count.");
    if (table === "relay_admins" && count === "0")
      throw Error("No authorized administrator. Follow PRELAUNCH.md.");
    console.log(table + " rows: " + count);
  }
  console.log(
    "Database read checks passed. Verify sign-in and a consented submission separately. Review free quotas before publishing.",
  );
}
check().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
