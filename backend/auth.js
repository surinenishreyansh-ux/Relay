const crypto = require("node:crypto");
module.exports = function user(req, res, integration, env) {
  if (integration) {
    const expected = Buffer.from(
        "Basic " +
          Buffer.from("owner:" + env.ADMIN_PASSWORD).toString("base64"),
      ),
      given = Buffer.from(req.headers.authorization || "");
    if (
      given.length !== expected.length ||
      !crypto.timingSafeEqual(expected, given)
    ) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Relay"');
      return null;
    }
    return "integration-owner";
  }
  let token = req.headers.cookie?.match(
    /(?:^|; )relay=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (!token) {
    token = crypto.randomBytes(32).toString("hex");
    res.setHeader(
      "Set-Cookie",
      "relay=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000",
    );
  }
  return crypto.createHash("sha256").update(token).digest("hex");
};
