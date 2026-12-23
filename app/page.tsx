import dynamic from "next/dynamic";
import Launch from "./launch";
import { connection } from "next/server";
const Product = dynamic(() => import("./product"));

export async function generateMetadata() {
  await connection();
  const url =
    process.env.SITE_URL || "http://localhost:" + (process.env.PORT || 3000);
  const title = "Relay · Business automation without a developer",
    description =
      "Explore nine interactive previews of business automation for messages, bookings and follow-ups with Relay.";
  return {
    title,
    description,
    metadataBase: new URL(url),
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images: ["/share.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/share.png"],
    },
  };
}
export default async function Home() {
  await connection();
  if ((process.env.RELAY_MODE || "prelaunch") !== "prelaunch")
    return <Product />;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Relay",
            url: process.env.SITE_URL,
            description: "Early access for business automation tools",
          }),
        }}
      />
      <Launch
        previewOnly={process.env.RELAY_PREVIEW_ONLY === "1"}
        email={process.env.CONTACT_EMAIL || ""}
      />
    </>
  );
}
