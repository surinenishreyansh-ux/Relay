const test = require("node:test"),
  assert = require("node:assert/strict"),
  api = require("./api"),
  http = require("node:http"),
  { catalog, valid } = require("./catalog");
test("validate numbers and reject unknown modes", () => {
  for (const s of [
    "",
    "911234567890",
    "91987654321",
    "+919876543210",
    "911111111111",
  ])
    assert(!valid(s));
  assert(valid("919876543210"));
  assert(valid("14155552671"));
  assert.throws(() => api({ RELAY_MODE: "live" }, ":memory:"));
});
test("isolated checkout, idempotency, configuration, authorization, management and migration", async (t) => {
  const app = http.createServer(api({}, ":memory:"));
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(() => app.close());
  const origin = "http://127.0.0.1:" + app.address().port;
  const cookie = (await fetch(origin + "/api/workspace")).headers
    .get("set-cookie")
    .split(";")[0];
  async function call(path, b, expected = 200, c = cookie) {
    const r = await fetch(origin + "/api/" + path, {
      method: b ? "POST" : "GET",
      headers: { cookie: c, origin, "content-type": "application/json" },
      body: JSON.stringify(b),
    });
    const result = await r.json();
    assert.equal(r.status, expected, path + " " + result.error);
    return result;
  }
  const number = "919876543210";
  await call("orders", { i: 3, number }, 400);
  await call("orders", { i: 4, number: "919999" }, 400);
  for (const t of catalog) {
    const data = { i: t.i, number, key: crypto.randomUUID(), amount: 1 };
    const { order } = await call("orders", data);
    assert.equal(order.amount, t.price * 100);
    assert.equal((await call("orders", data)).order.id, order.id);
    const id = order.id;
    for (const outcome of ["Cancelled", "Failed", "Payment pending"])
      assert.equal((await call("payments", { id, outcome })).id, undefined);
    await call("payments", { id, outcome: "Simulate" }, 404, "");
    const pay = () => call("payments", { id, outcome: "Simulate" });
    const [x, y] = await Promise.all([pay(), pay()]);
    assert.equal(x.id, y.id);
    const a = { id: x.id };
    await call("activate", a, 409);
    await call("configure", { ...a, config: {} }, 400);
    await call("configure", { ...a, config: t.sample });
    assert.deepEqual((await call("workspace")).items[0].config, t.sample);
    await call("connect", a);
    await call("activate", a, 409);
    assert((await call("test", { ...a, message: t.example })).answer);
    await call("activate", a);
    await call("pause", a);
    await call("activate", a);
    await call("delete", a, 400);
    assert.equal(
      (await call("delete", { ...a, confirm: true })).items.length,
      0,
    );
  }
  const rows = [{ id: "old", i: 1, p: { name: "Legacy" }, last: "1234" }];
  await call("import", { rows });
  const w = await call("import", { rows });
  assert.equal(w.items.length, 1);
  assert.equal(w.items[0].config.name, "Legacy");
});
