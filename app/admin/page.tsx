import Admin from "./view";
import { connection } from "next/server";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Relay · Administration",
  robots: { index: false, follow: false },
};
export default async function Page() {
  await connection();
  if ((process.env.RELAY_MODE || "prelaunch") !== "prelaunch") notFound();
  return <Admin />;
}
