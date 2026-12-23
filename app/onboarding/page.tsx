import choices from "../choices.json";
export const metadata = {
  title: "Get started · Relay",
  robots: { index: false, follow: false },
};
export default function Onboarding() {
  return (
    <main className="wrap narrow blockspace">
      <a href="/">← Relay</a>
      <h1>Choose your first workflow</h1>
      <p>
        Try a guided simulation. No accounts are connected and no messages will
        be sent.
      </p>
      {choices.names.map((name) => (
        <p key={name}>
          <a
            className="line"
            href={"/?preview=" + encodeURIComponent(name) + "#demo"}
          >
            {name} →
          </a>
        </p>
      ))}
    </main>
  );
}
