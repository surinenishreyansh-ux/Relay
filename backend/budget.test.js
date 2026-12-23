const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { waitlist } = require("./waitlist");
const { createServer } = require("node:http");

test("Render matches the reviewed single free web service", () => {
  // Pin the complete schema-validated blueprint so extra resources also require review.
  const yaml = readFileSync("render.yaml", "utf8").replaceAll("\r", "").trim();
  assert.match(yaml, /^    plan: free$/m);
  assert.match(yaml, /^    autoDeployTrigger: "off"$/m);
  assert.equal(
    require("node:crypto").createHash("sha256").update(yaml).digest("hex"),
    "b3a95651d83fd4ba813984b42729437b2c581f0d021f30eb5a5e92809e75ade4",
    "Recheck plan, build, bandwidth, previews, storage and service count before accepting a new Blueprint.",
  );
});

test("One registration makes a single database call and sends no notification", async (t) => {
  const urls = [];
  const api = waitlist(
    { SUPABASE_URL: "https://example.invalid", SUPABASE_SECRET_KEY: "test" },
    async (url) => {
      urls.push(url);
      return Response.json({ number: 42, code: crypto.randomUUID() });
    },
  );
  const server = createServer(api);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const result = await fetch(origin + "/api/waitlist", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: "QA",
      business_name: "QA",
      business_category: "Retail",
      email: "test@example.invalid",
      phone_number: "+14155552671",
      interested_automations: ["Email Automation"],
      consent_accepted: true,
      marketing_consent: true,
    }),
  });
  assert.equal((await result.json()).number, 42);
  assert.deepEqual(urls, ["https://example.invalid/rest/v1/rpc/relay_join"]);
});
