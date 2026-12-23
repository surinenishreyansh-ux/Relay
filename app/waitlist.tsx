import { useState, useRef, useEffect } from "react";
import choices from "./choices.json";
const { names } = choices;
import { ArrowRight, Check, Copy, Share2 } from "lucide-react";
type Receipt = {
  number: number;
  code: string;
  referrals: number;
  use_case?: string;
};
const params = ["ref", "utm_source", "utm_medium", "utm_campaign"];
function attribution() {
  const q = new URLSearchParams(location.search);
  const data: Record<string, string> = {};
  for (const k of params) {
    const value = q
      .get(k)
      ?.replace(/\p{Cc}/gu, "")
      .slice(0, 100);
    try {
      if (value) sessionStorage.setItem("relay-" + k, value);
      data[k] = value || sessionStorage.getItem("relay-" + k) || "";
    } catch {
      data[k] = value || "";
    }
  }
  return data;
}
export default function Waitlist({
  selected,
  set,
  track,
}: {
  selected: number[];
  set: (a: number[]) => void;
  track: (s: string) => void;
}) {
  const [busy, wait] = useState(false),
    [slow, setSlow] = useState(false),
    [error, warn] = useState(""),
    [receipt, done] = useState<Receipt>(),
    [note, say] = useState(""),
    nonce = useRef(""),
    started = useRef(false);
  const source = useRef<Record<string, string>>({});
  const [review, setReview] = useState(false);
  useEffect(() => {
    source.current = attribution();
    track("waitlist_view");
  }, [track]);
  function fail(message: string) {
    track("waitlist_submit_error");
    warn(message);
  }
  async function register(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    setReview(false);
    if (
      !e.currentTarget.checkValidity() ||
      !/^\S+@[^@\s]+\.\S+$/.test(data.email.trim())
    )
      return fail("Enter a valid email address.");
    wait(true);
    const timer = window.setTimeout(() => setSlow(true), 4000);
    warn("");
    try {
      if (!nonce.current) {
        nonce.current = crypto.randomUUID();
        try {
          const saved = localStorage.getItem("relay-retry");
          if (saved && /^[a-f0-9-]{36}$/.test(saved)) nonce.current = saved;
          localStorage.setItem("relay-retry", nonce.current);
        } catch {
          // Private browsing may restrict storage. Retain the in-memory nonce.
        }
      }
      const r = await fetch("/api/waitlist", {
        signal: AbortSignal.timeout?.(90000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          nonce: nonce.current,
          ...source.current,
          consent_accepted: true,
        }),
      });
      if (!r.headers.get("content-type")?.includes("application/json"))
        throw Error();
      const x = await r.json();
      if (!r.ok)
        return fail(x.error || "Unable to confirm your request. Try again.");
      if (x.review) {
        setReview(true);
        return;
      }
      if (!Number.isSafeInteger(x.number) || x.number < 1 || !x.code)
        throw Error();
      done(x);
      track("waitlist_submit_success");
      try {
        const u = new URL(location.href);
        for (const key of params) {
          sessionStorage.removeItem("relay-" + key);
          u.searchParams.delete(key);
        }
        history.replaceState(history.state, "", u);
      } catch {
        /* storage unavailable */
      }
      if (!x.recovered) {
        track("registration");
        if (x.referred) track("referral");
      }
      requestAnimationFrame(() =>
        document.getElementById("waitlist")?.scrollIntoView(),
      );
    } catch {
      fail(
        "We couldn’t confirm registration. Check your connection and retry in this tab with the same details to recover your number.",
      );
    } finally {
      window.clearTimeout(timer);
      setSlow(false);
      wait(false);
    }
  }
  if (receipt) {
    const link = location.origin + "/?ref=" + receipt.code;
    return (
      <div className="narrow panel" role="status">
        <div className="eyebrow">Early access confirmed</div>
        <h2>You're on the list!</h2>
        <p>Thank you for joining Relay's early access program.</p>
        <h3>Your queue number is #{receipt.number}</h3>
        <p>
          Save this number for your records. This screen is your confirmation.
        </p>
        {receipt.use_case && (
          <div className="line">
            <Check size={17} />
            {receipt.use_case}
          </div>
        )}
        <b>{receipt.referrals ?? 0} successful referrals</b>
        <p>
          Invite another business owner. Sharing won’t change your queue number.
        </p>
        <input
          aria-label="Referral link"
          value={link}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <div className="actions">
          <button
            className="btn"
            onClick={async () => {
              try {
                if (navigator.share)
                  await navigator.share({ title: "Relay", url: link });
                else {
                  await navigator.clipboard.writeText(link);
                  track("referral_link_copied");
                  say("Link copied.");
                }
              } catch {
                say("Select the link above to share it.");
              }
            }}
          >
            <Share2 size={18} />
            Share Relay
          </button>
          <button
            className="line"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                track("referral_link_copied");
                say("Link copied.");
              } catch {
                say("Select the link above to copy it.");
              }
            }}
          >
            <Copy size={17} />
            Copy link
          </button>
          <a
            href={
              "https://wa.me/?text=" +
              encodeURIComponent("Join Relay early access " + link)
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Share on WhatsApp
          </a>
        </div>
        <p>{note}</p>
        <a className="line" href="#home">
          Return to homepage ↑
        </a>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="panel"
      noValidate
      onSubmit={register}
      onFocus={() => {
        if (!started.current) {
          started.current = true;
          track("form_start");
        }
      }}
    >
      <fieldset disabled={busy}>
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-describedby="join-message"
            onChange={() => {
              warn("");
              setReview(false);
            }}
          />
        </label>
        <label>
          What would you automate first? (optional)
          <select
            name="use_case"
            value={names[selected[0]] ?? ""}
            onChange={(e) =>
              set(e.target.value ? [names.indexOf(e.target.value)] : [])
            }
          >
            <option value="">Still deciding</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="trap" aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
        <button className="btn w-full" type="submit">
          {busy ? "Joining…" : "Join the waitlist"}
          <ArrowRight size={18} />
        </button>
        <div id="join-message" aria-live="polite">
          {error && <p role="alert">{error}</p>}
          {review && (
            <p>
              Thanks for your request. If you’ve joined before, your place is
              safe. Use your original browser to see your referral link.
            </p>
          )}
          {slow && <p>Relay may be waking up. Please keep this tab open.</p>}
        </div>
        <small>
          By joining, you agree to receive early access invitations and setup
          emails only.{" "}
          <a className="underline" href="/privacy">
            Privacy policy
          </a>
        </small>
      </fieldset>
    </form>
  );
}
