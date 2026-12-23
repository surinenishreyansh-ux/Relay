import "@fontsource-variable/inter";
import "./styles.css";
export const metadata = {
  title: "Relay · Business automation",
  description: "Choose an automation and connect your business.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/192.png", apple: "/192.png" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#084b38",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
