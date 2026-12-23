export const dynamic = "force-dynamic";
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap:
      (process.env.SITE_URL ||
        "http://localhost:" + (process.env.PORT || 3000)) + "/sitemap.xml",
  };
}
