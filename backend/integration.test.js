const test = require("node:test"),
  assert = require("node:assert/strict"),
  api = require("./api"),
  http = require("node:http"),
  crypto = require("node:crypto");
test("pilot owner, verified checkout, consent, test gate, signed event and pause", async (t) => {
  const env = {
    RELAY_MODE: "integration",
    ADMIN_PASSWORD: "1234567890123456",
    ORIGIN: "https://example.test",
    APP_ID: "1",
    CONFIG_ID: "2",
    APP_SECRET: "secret",
    VERIFY_TOKEN: "verify",
    RAZORPAY_KEY_ID: "rzp_test_demo",
    RAZORPAY_KEY_SECRET: "test",
  };
  let sends = 0;
  const number = "919876543210";
  const mock = async (url) => {
    if (url.endsWith("/orders")) return Response.json({ id: "order_123" });
    if (url.endsWith("/payments/pay_123"))
      return Response.json({
        id: "pay_123",
        order_id: "order_123",
        currency: "INR",
        amount: 79900,
        amount_refunded: 0,
        status: "captured",
      });
    if (url.endsWith("/messages")) sends++;
    return Response.json(
      url.includes("oauth/")
        ? { access_token: "private" }
        : url.includes("phone_numbers")
          ? {
              data: [
                {
                  id: "11",
                  display_phone_number: number,
                  is_on_biz_app: true,
                  platform_type: "CLOUD_API",
                },
              ],
            }
          : { success: true },
    );
  };
  const server = http.createServer(api(env, ":memory:", mock));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  assert.equal((await fetch(origin + "/api/workspace")).status, 401);
  async function post(path, b, status = 200) {
    const r = await fetch(origin + "/api/" + path, {
      method: "POST",
      body: JSON.stringify(b),
      headers: {
        "content-type": "application/json",
        origin: env.ORIGIN,
        authorization:
          "Basic " +
          Buffer.from("owner:" + env.ADMIN_PASSWORD).toString("base64"),
      },
    });
    const data = await r.json();
    assert.equal(r.status, status, path + JSON.stringify(data.error));
    return data;
  }
  const { order, catalog } = await post("orders", {
    number,
    i: 4,
    key: crypto.randomUUID(),
  });
  await post("payments", { id: order.id, outcome: "Simulate" }, 400);
  const callback = {
    razorpay_order_id: order.id,
    razorpay_payment_id: "pay_123",
    razorpay_signature: crypto
      .createHmac("sha256", "test")
      .update("order_123|pay_123")
      .digest("hex"),
  };
  const { id } = await post("payments", { id: order.id, callback });
  await post("configure", {
    id,
    config: { ...catalog[0].sample, name: "Example" },
  });
  await post("activate", { id }, 409);
  await post("connect", {
    id,
    code: "abc",
    waba_id: "22",
    phone_number_id: "11",
  });
  await post("activate", { id }, 409);
  await post("test", { id, message: "hours" });
  await post("activate", { id });
  async function hook(key) {
    const body = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "22",
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: "11" },
                messages: [
                  {
                    id: key,
                    timestamp: Date.now() / 1000,
                    from: "919888888888",
                    type: "text",
                    text: { body: "hours" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    assert.equal(
      (
        await fetch(origin + "/webhook", {
          method: "POST",
          body,
          headers: {
            "x-hub-signature-256":
              "sha256=" +
              crypto
                .createHmac("sha256", env.APP_SECRET)
                .update(body)
                .digest("hex"),
          },
        })
      ).status,
      200,
    );
  }
  await hook("a");
  await hook("a");
  await post("pause", { id });
  await hook("b");
  assert.equal(sends, 1);
});
