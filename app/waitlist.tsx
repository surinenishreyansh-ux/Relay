import { useState, useRef } from "react";
import choices from "./choices.json";
const { names, categories } = choices;
import { ArrowRight, Check, Copy, Share2 } from "lucide-react";
import {
  parsePhoneNumberFromString,
  getCountries,
  getCountryCallingCode,
} from "libphonenumber-js/max";
const countries = getCountries().sort();
type Receipt = { number: number; code: string; interests: number[] };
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
  async function register(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    if (!selected.length) return warn("Choose at least one automation.");
    const raw = data.phone.replace(/[\s()-]/g, "");
    const phone =
      /^\+?\d+$/.test(raw) &&
      parsePhoneNumberFromString(raw, data.country as any);
    if (
      !phone ||
      !phone.isValid() ||
      phone.countryCallingCode !== getCountryCallingCode(data.country as any) ||
      (phone.countryCallingCode === "91" &&
        !/^\+91[6-9]\d{9}$/.test(phone.number))
    )
      return warn("Enter a valid WhatsApp number for your calling code.");
    if (
      !data.full_name.trim() ||
      !data.business_name.trim() ||
      !/^\S+@[^@\s]+\.\S+$/.test(data.email.trim())
    )
      return warn("Check your name, business and email.");
    wait(true);
    const timer = window.setTimeout(() => setSlow(true), 4000);
    warn("");
    try {
      if (!nonce.current) {
        nonce.current = crypto.randomUUID();
        try {
          const saved = sessionStorage.getItem("relay-retry");
          if (saved && /^[a-f0-9-]{36}$/.test(saved)) nonce.current = saved;
          sessionStorage.setItem("relay-retry", nonce.current);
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
          phone_number: phone.number,
          interested_automations: selected.map((i) => names[i]),
          consent_accepted: data.consent === "on",
          marketing_consent: data.marketing === "on",
          ref: new URLSearchParams(location.search).get("ref"),
        }),
      });
      if (!r.headers.get("content-type")?.includes("application/json"))
        throw Error();
      const x = await r.json();
      if (!r.ok)
        return warn(x.error || "Unable to confirm your request. Try again.");
      if (x.review)
        return warn(
          "We couldn’t issue a new number. Check your details. If you’ve already joined, keep your original confirmation.",
        );
      if (!Number.isSafeInteger(x.number) || x.number < 1 || !x.code)
        throw Error();
      done({ ...x, interests: selected });
      if (!x.recovered) {
        track("registration");
        if (x.referred) track("referral");
      }
      requestAnimationFrame(() =>
        document.getElementById("waitlist")?.scrollIntoView(),
      );
    } catch {
      warn(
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
        {receipt.interests.map((i) => (
          <div key={i} className="line">
            <Check size={17} />
            {names[i]}
          </div>
        ))}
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
    <div className="split">
      <div>
        <div className="eyebrow">Early access</div>
        <h2>Join the waitlist</h2>
        <p>
          Tell us what you’d like to automate. Your registration number will
          appear here once your details are saved.
        </p>
        <div className="line">
          <Check size={17} />
          No account or payment required
        </div>
      </div>
      <form
        onSubmit={register}
        onFocus={() => {
          if (!started.current) {
            track("form_start");
            started.current = true;
          }
        }}
      >
        <fieldset disabled={busy}>
          <div className="pair">
            <label>
              Full name
              <input
                autoComplete="name"
                required
                name="full_name"
                maxLength={100}
              />
            </label>
            <label>
              Business name
              <input
                required
                autoComplete="organization"
                name="business_name"
                maxLength={150}
              />
            </label>
          </div>
          <label>
            Email address
            <input
              autoComplete="email"
              type="email"
              maxLength={254}
              name="email"
              required
            />
          </label>
          <div className="phone">
            <label>
              Country
              <select name="country" defaultValue="IN">
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c} +{getCountryCallingCode(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              WhatsApp number
              <input
                type="tel"
                autoComplete="tel-national"
                name="phone"
                required
                maxLength={25}
              />
            </label>
          </div>
          <label>
            Business category
            <select name="business_category" required defaultValue="">
              <option value="" disabled>
                Select a category
              </option>
              {categories.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Interested automations · Choose one or more</legend>
            <div className="interests">
              {names.map((x, i) => (
                <label key={x} className="tick">
                  <input
                    type="checkbox"
                    checked={selected.includes(i)}
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...selected, i]
                          : selected.filter((j) => j !== i),
                      )
                    }
                  />
                  {x.replace(" Automation", "")}
                </label>
              ))}
            </div>
          </fieldset>
          <details>
            <summary>Additional details (optional)</summary>
            {[
              ["city", "City"],
              ["preferred_language", "Preferred language"],
              ["business_challenge", "Biggest business challenge"],
              ["current_tools", "Current automation tools"],
              ["additional_requirements", "Additional requirements"],
            ].map(([k, x], i) => (
              <label key={k}>
                {x}
                <input name={k} maxLength={i < 2 ? 100 : 700} />
              </label>
            ))}
          </details>
          <input
            className="trap"
            name="website"
            autoComplete="off"
            tabIndex={-1}
            aria-hidden="true"
          />
          <label className="tick">
            <input required name="consent" type="checkbox" />I agree to Relay
            storing my registration details and contacting me about early access
            by email or WhatsApp.
          </label>
          <label className="tick">
            <input type="checkbox" name="marketing" />
            Send me promotional updates (optional).
          </label>
          {error && <p role="alert">{error}</p>}
          {slow && (
            <p role="status">
              Relay may be waking up. Keep this page open while we confirm your
              registration.
            </p>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Joining…" : "Join the waitlist"} <ArrowRight size={18} />
          </button>
        </fieldset>
      </form>
    </div>
  );
}
