"use client";
import { useState } from "react";
import { track } from "../../analytics";
export default function Redeem({ token }: { token: string }) {
  const [busy, set] = useState(false),
    [error, warn] = useState("");
  async function accept() {
    if (busy) return;
    set(true);
    warn("");
    try {
      const r = await fetch("/api/invite/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) {
        warn(data.error || "Unable to verify invitation.");
        return;
      }
      track("invite_redeemed");
      location.replace("/onboarding");
    } catch {
      warn("Unable to verify your invitation. Try again shortly.");
    } finally {
      set(false);
    }
  }
  return (
    <main className="wrap narrow blockspace">
      <h1>Your Relay invitation</h1>
      <p>
        Accept this single-use invitation to start exploring your first
        workflow.
      </p>
      <button className="btn" disabled={busy} onClick={accept}>
        {busy ? "Checking…" : "Accept invitation"}
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
