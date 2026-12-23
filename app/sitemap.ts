export const dynamic = "force-dynamic";
export default function sitemap() {
  return [
    {
      url:
        process.env.SITE_URL ||
        "http://localhost:" + (process.env.PORT || 3000),
    },
  ];
}
