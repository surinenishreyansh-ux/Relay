module.exports = {
  devIndicators: false,
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  poweredByHeader: false,
  cacheMaxMemorySize: 8 * 1024 * 1024,
};
