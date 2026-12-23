const crypto = require("node:crypto");
const { types, profile } = require("./public/rules");
module.exports = function payments(env, request, orders = new Map()) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret } = env;
  if (!key && !secret) return null;
  if (!key?.startsWith("rzp_test_") || !secret)
    throw Error("Only complete Razorpay TEST credentials accepted");

  async function api(path, body) {
    const r = await request("https://api.razorpay.com/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization:
          "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error("Payment service unavailable");
    return r.json();
  }
  return {
    async create({ i, phone, international }) {
      if (
        !Number.isInteger(i) ||
        !types[i] ||
        (!(
          international && require("./backend/catalog").valid(international)
        ) &&
          !/^([6-9]\d{9})$/.test(phone))
      )
        throw Error();
      const amount = types[i][1] * 100;
      const { id } = await api("orders", {
        amount,
        currency: "INR",
        receipt: crypto.randomUUID(),
      });
      if (!/^order_[a-zA-Z0-9]+$/.test(id)) throw Error();
      orders.set(id, { amount, i, number: international || "91" + phone });
      return { id, key, amount, currency: "INR", description: types[i][0] };
    },
    async verify({
      razorpay_order_id: id,
      razorpay_payment_id: pid,
      razorpay_signature: sig,
    }) {
      const order = orders.get(id);
      if (
        !order ||
        !/^pay_[a-zA-Z0-9]+$/.test(pid) ||
        !/^[a-f0-9]{64}$/.test(sig)
      )
        throw Error();
      const mac = crypto
        .createHmac("sha256", secret)
        .update(id + "|" + pid)
        .digest();
      if (!crypto.timingSafeEqual(mac, Buffer.from(sig, "hex"))) throw Error();
      const p = await api("payments/" + pid);
      if (
        p.id !== pid ||
        p.order_id !== id ||
        p.amount !== order.amount ||
        p.currency !== "INR" ||
        p.status !== "captured" ||
        p.amount_refunded !== 0
      )
        throw Error();
      order.paid = true;
      return { id, i: order.i, last: order.number.slice(-4) };
    },
    provision(id, number, p) {
      const o = orders.get(id);
      if (!o?.paid || number !== o.number || types[o.i][7]) throw Error();
      return profile(o.i, p.name, p.hours, p.services);
    },
  };
};
