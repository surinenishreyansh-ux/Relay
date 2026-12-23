const sharp = require("sharp");
sharp(
  Buffer.from(
    `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="#073f30"/><g font-family="Arial" fill="#fcfcf8"><g transform="translate(78 62) scale(2)"><path fill="#fff" d="M1 26 12 6Q13 4 16 4H23L10 28H2Q0 28 1 26ZM15 28 26 8Q27 6 29 6H35L24 26Q23 28 21 28Z"/><circle cx="31" cy="24" r="4" fill="#ff702e"/></g><text x="168" y="113" font-weight="bold" font-size="62">Relay</text><text x="78" y="287" font-weight="bold" font-size="91" letter-spacing="-4">Automate your business.</text><text x="78" y="395" font-family="Georgia" font-size="86" font-style="italic">Without hiring a developer.</text><circle cx="95" cy="531" r="11" fill="#ff702e"/><text x="130" y="543" font-size="36">Join the early-access waitlist</text></g></svg>`,
  ),
)
  .png()
  .toFile("public/share.png");
