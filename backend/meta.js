const reply = require("../public/rules"),
  crypto = require("node:crypto");
module.exports = function meta(
  { APP_ID, APP_SECRET, VERSION = "v24.0" },
  request = fetch,
  record = () => {},
) {
  let account = null,
    profile = null,
    busy = false;
  const seen = new Set();
  const same = (x, y) => {
    const a = Buffer.from(x || ""),
      b = Buffer.from(y || "");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  async function graph(path, token, body) {
    const r = await request(
      "https://graph.facebook.com/" + VERSION + "/" + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      },
    );
    const data = await r.json();
    if (!r.ok || data.error) throw Error("Meta request failed");
    return data;
  }
  async function link({ code, waba_id, phone_number_id, number }) {
    if (
      !/^\d+$/.test(waba_id) ||
      !/^\d+$/.test(phone_number_id) ||
      !code ||
      !/^\d{8,15}$/.test(number)
    )
      throw Error();
    const { access_token } = await graph(
      "oauth/access_token?" +
        new URLSearchParams({
          client_id: APP_ID,
          client_secret: APP_SECRET,
          code,
        }),
    );
    if (!access_token) throw Error();
    const { data } = await graph(
      waba_id +
        "/phone_numbers?fields=id,display_phone_number,is_on_biz_app,platform_type",
      access_token,
    );
    const match = data.find(
      (n) =>
        n.id === phone_number_id &&
        n.is_on_biz_app === true &&
        n.platform_type === "CLOUD_API" &&
        n.display_phone_number.replace(/\D/g, "") === number,
    );
    if (!match) throw Error();
    const sub = await graph(waba_id + "/subscribed_apps", access_token, {});
    if (!sub.success) throw Error();
    account = {
      token: access_token,
      id: phone_number_id,
      waba: waba_id,
      number,
    };
  }
  async function receive(payload) {
    if (!account || payload.object !== "whatsapp_business_account") return;
    for (const entry of payload.entry || [])
      for (const { field, value } of entry.changes || []) {
        if (
          field !== "messages" ||
          entry.id !== account.waba ||
          value.metadata?.phone_number_id !== account.id
        )
          continue;
        for (const m of value.messages || []) {
          const age = Date.now() / 1000 - Number(m.timestamp);
          if (!m.id || seen.has(m.id) || !(age >= -60 && age < 300)) continue;
          seen.add(m.id);
          if (seen.size > 50000) seen.delete(seen.values().next().value);
          if (
            !profile ||
            m.type !== "text" ||
            !/^\d+$/.test(m.from) ||
            m.from === account.number
          )
            continue;
          const body = reply(profile, m.text.body);
          if (body)
            try {
              await graph(account.id + "/messages", account.token, {
                messaging_product: "whatsapp",
                to: m.from,
                type: "text",
                text: { body },
              });
              record(true);
            } catch {
              record(false);
              console.error(
                "Reply failed. Check Meta delivery and reply manually.",
              );
            }
        }
      }
  }

  return {
    link,
    receive,
    same,
    get account() {
      return account;
    },
    set profile(p) {
      profile = p;
    },
  };
};
