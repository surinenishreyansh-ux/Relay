// Disposable loopback PostgreSQL cluster. Never uses the configured Supabase project.
const { execFileSync, execFile } = require("node:child_process"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "relay-pg-")),
  data = path.join(root, "data"),
  file = path.join(root, "password");
const port = "56397";
const env = {
  ...process.env,
  PGPASSWORD: require("node:crypto").randomBytes(24).toString("hex"),
  PGHOST: "127.0.0.1",
  PGPORT: port,
  PGUSER: "relaytest",
  PGDATABASE: "postgres",
};
const run = (cmd, args, input) =>
  execFileSync(cmd, args, {
    env,
    input,
    stdio: cmd === "pg_ctl" ? "ignore" : "pipe",
    windowsHide: true,
    encoding: "utf8",
    timeout: 40000,
  });
const query = ["-AtqX", "-v", "ON_ERROR_STOP=1"];
(async () => {
  fs.writeFileSync(file, env.PGPASSWORD);
  run("initdb", [
    "-U",
    "relaytest",
    "-D",
    data,
    "-A",
    "scram-sha-256",
    "--pwfile=" + file,
    "--encoding=UTF8",
    "--locale=C",
  ]);
  fs.unlinkSync(file);
  run("pg_ctl", [
    "-D",
    data,
    "-l",
    path.join(root, "server.log"),
    "-o",
    "-p " + port + " -h 127.0.0.1",
    "-w",
    "start",
  ]);
  try {
    run(
      "psql",
      query,
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);" +
        fs.readFileSync("migrations/002_waitlist.sql", "utf8") +
        fs.readFileSync("migrations/003_waitlist_retry.sql", "utf8") +
        fs.readFileSync("migrations/004_batch_onboarding.sql", "utf8"),
    );
    const insert = async (i) => {
      const details = {
        full_name: "QA",
        business_name: "Example",
        email: i + "@example.invalid",
        phone_number: "+1415555267" + i,
        business_category: "Retail",
        interested_automations: ["Email Automation"],
        consent_accepted: true,
      };
      const { stdout } = await require("node:util").promisify(execFile)(
        "psql",
        [
          ...query,
          "-c",
          "set role service_role;select public.relay_join('" +
            JSON.stringify(details) +
            "');",
        ],
        { env, windowsHide: true },
      );
      return JSON.parse(stdout).number;
    };
    const result = await Promise.all(
      [0, 0, 1, 2, 2, 3, 4, 4, 5, 6].map(insert),
    );
    assert.deepEqual(result.filter(Boolean).sort(), [1, 2, 3, 4, 5, 6, 7]);
    const { normalize } = require("./backend/waitlist");
    const b = {
      full_name: "QA",
      business_name: "Example",
      email: "retry@example.invalid",
      phone_number: "+14155552678",
      business_category: "Retail",
      interested_automations: ["Email Automation"],
      consent_accepted: true,
      nonce: crypto.randomUUID(),
    };
    const attempt = async (body) =>
      JSON.parse(
        (
          await require("node:util").promisify(execFile)(
            "psql",
            [
              ...query,
              "-c",
              "set role service_role;select public.relay_join('" +
                JSON.stringify(normalize(body)) +
                "');",
            ],
            { env, windowsHide: true },
          )
        ).stdout,
      );
    const receipts = await Promise.all([attempt(b), attempt(b), attempt(b)]);
    assert.equal(receipts.filter((x) => x.recovered).length, 2);
    assert.equal(new Set(receipts.map((x) => x.code)).size, 1);
    assert.ok(receipts.every((x) => x.number === 8));
    assert.deepEqual(await attempt({ ...b, nonce: crypto.randomUUID() }), {});
    assert.deepEqual(await attempt({ ...b, business_name: "Changed" }), {});
    const db = (sql) =>
      run("psql", query, "set role service_role;" + sql).trim();
    const a = {
      email: "Owner@example.invalid",
      nonce: crypto.randomUUID(),
      utm_source: "demo",
      use_case: "Email Automation",
    };
    const first = await attempt(a);
    assert.match(first.code, /^[a-zA-Z0-9_-]{22}$/);
    await attempt({ email: "child@example.invalid", ref: first.code });
    const retry = await attempt({
      ...a,
      email: "owner@example.invalid",
      use_case: null,
      utm_source: "changed",
    });
    assert.equal(retry.code, first.code);
    assert.equal(retry.referrals, 1);
    assert.deepEqual(await attempt({ ...a, nonce: crypto.randomUUID() }), {});
    const report = JSON.parse(
      db("select relay_report('','','0',20,'pending','Email Automation',1)"),
    );
    assert.equal(report.matched, 1);
    const row = report.rows[0];
    assert.equal(row.utm_source, "demo");
    assert.ok(!("receipt_hash" in row || "invite_token" in row));
    const digest = "a".repeat(64);
    const issue =
      "select email from relay_invite('" +
      JSON.stringify([{ id: row.id, digest }]) +
      "',false)";
    assert.equal(db(issue), "owner@example.invalid");
    assert.equal(db(issue), "");
    const redeem = "select relay_redeem('" + digest + "')";
    assert.equal(db(redeem), "t");
    assert.equal(db(redeem), "f");
    assert.equal(
      db(
        "select status from waitlist where invite_token is null and activated_at is not null",
      ),
      "activated",
    );
    console.log(
      "Attribution, signup recovery, filters, batch issue and single use passed",
    );
    console.log(
      "Concurrent retries share a receipt. Different tab or changed details receive none.",
    );
    console.log(
      "10 concurrent submissions, 7 distinct numbers, 3 duplicate conflicts passed",
    );
  } finally {
    run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
