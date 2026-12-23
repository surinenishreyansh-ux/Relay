import Redeem from "./redeem";
export const metadata = {
  title: "Your Relay invitation",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function Invite({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <Redeem token={(await params).token} />;
}
