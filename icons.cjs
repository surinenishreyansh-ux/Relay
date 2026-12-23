const sharp = require("sharp");
for (const [name, size] of [
  ["192", 192],
  ["512", 512],
  ["mask", 512],
])
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-10 -12 56 56"><rect x="-10" y="-12" width="56" height="56" rx="${name === "mask" ? 0 : 12}" fill="#084b38"/><path fill="white" d="${
        require("fs")
          .readFileSync("app/art.tsx", "utf8")
          .match(/mark\s*=\s*"([^"]+)/)[1]
      }"/><circle cx="31" cy="24" r="4" fill="#ff702e"/></svg>`,
    ),
  )
    .png()
    .toFile("public/" + name + ".png");
