import { useState } from "react";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { Template, Call, Preview, Details, CTA } from "./ui";
import { Icon } from "./art";
import { checkout, loadScript } from "./provider";
import { authorize } from "./meta";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
export type Workspace = {
  mode: string;
  items: Item[];
  orders: any[];
  events: any[];
  meta: any;
  catalog: Template[];
};
export type Item = {
  id: string;
  i: number;
  number: string;
  status: string;
  config: Record<string, string>;
  tested: boolean;
};
export type Props = { w: Workspace; call: Call; warn: (x: string) => void };
export function Setup({
  w,
  call,
  warn,
  initial,
  order,
}: { initial: number; order?: any } & Props) {
  const [step, next] = useState(order ? 2 : 0),
    [i, choose] = useState(order?.i || initial),
    [country, code] = useState("91"),
    [phone, set] = useState(""),
    [number, save] = useState(order?.number || ""),
    [key, change] = useState(order?.key || ""),
    [status, update] = useState(order?.status || ""),
    [processing, wait] = useState(false);
  const demo = w.mode === "demo",
    t = w.catalog[i - 4];
  async function pay(outcome: string) {
    wait(true);
    try {
      const r = await call("orders", { key, i, number });
      if (!r) return;
      const o = r.order;
      if (o.item) {
        location.hash = "edit/" + o.item;
        return;
      }
      update("Payment pending");
      const data = demo ? { outcome } : await checkout(o);
      const result = await call("payments", { id: o.id, ...data });
      if (result?.id) location.hash = "edit/" + result.id;
      else if (result) update(data.outcome);
    } catch {
      warn("Unable to open checkout. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <small>STEP {step + 1} OF 5</small>
      <div className="progress">
        <div style={{ width: 20 * (step + 1) + "%" }} />
      </div>
      {step > 0 && (
        <button
          className="line"
          onClick={() => {
            next(step - 1);
            update("");
            warn("");
          }}
        >
          <ArrowLeft size={17} />
          Back
        </button>
      )}
      {step === 0 ? (
        <div className="split">
          <div>
            <h1>Choose an automation</h1>
            <label>
              Automation type
              <select value={i} onChange={(e) => choose(+e.target.value)}>
                {w.catalog.map((x) => (
                  <option value={x.i} key={x.i}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <Details t={t} />
            <div className="actions">
              <button className="btn" onClick={() => next(1)}>
                Continue to number →
              </button>
            </div>
          </div>
          <Preview key={i} t={t} call={call} />
        </div>
      ) : step === 1 ? (
        <form
          className="panel narrow"
          onSubmit={(e) => {
            e.preventDefault();
            let n = phone.replace(/[\s()-]/g, "");
            if (n.startsWith("+" + country)) n = n.slice(country.length + 1);
            if (
              !/^\d+$/.test(n) ||
              (country === "91" && !/^[6-9]\d{9}$/.test(n)) ||
              !parsePhoneNumberFromString("+" + country + n)?.isValid()
            )
              return warn("Enter a valid mobile number for this country.");
            save(country + n);
            change(crypto.randomUUID());
            warn("");
            next(2);
          }}
        >
          <h1>Business number</h1>
          <p>
            Enter your WhatsApp Business number. You’ll approve permissions
            separately after checkout.
          </p>
          <label>WhatsApp number</label>
          <div className="phone">
            <select
              aria-label="Calling code"
              value={country}
              onChange={(e) => code(e.target.value)}
            >
              {["91", "1", "44", "61", "971", "65", "49", "33", "27"].map(
                (c) => (
                  <option key={c} value={c}>
                    +{c}
                  </option>
                ),
              )}
            </select>
            <input
              required
              type="tel"
              aria-label="Business number"
              placeholder="Mobile number"
              maxLength={22}
              value={phone}
              onChange={(e) => set(e.target.value)}
            />
          </div>
          {demo && (
            <button
              className="line"
              type="button"
              onClick={() => {
                code("91");
                set("9876543210");
              }}
            >
              Use sample number
            </button>
          )}
          <div className="actions">
            <button className="btn">Review order →</button>
          </div>
        </form>
      ) : (
        <div className="panel narrow">
          <h1>Review & pay</h1>
          <h3>{t.name}</h3>
          <div className="row">
            <p>+{number}</p>
            <button
              onClick={() => {
                next(1);
                update("");
              }}
            >
              Edit number
            </button>
          </div>
          <hr />
          <div className="row">
            <b>One-time total</b>
            <h3>₹{t.price}</h3>
          </div>
          <p className="line">
            <ShieldCheck size={18} />
            {demo ? "Simulated checkout" : "Razorpay test checkout"} · No real
            charges
          </p>
          {status && <strong role="status">{status}</strong>}
          <fieldset disabled={processing} className="actions">
            <button className="btn" onClick={() => pay("Simulate")}>
              {processing
                ? "Checking…"
                : status
                  ? "Retry payment"
                  : demo
                    ? "Simulate payment"
                    : "Pay with Razorpay"}{" "}
              · ₹{t.price}
            </button>
          </fieldset>
          {demo && (
            <fieldset disabled={processing} className="actions">
              {["Failed", "Cancelled", "Payment pending"].map((s) => (
                <button key={s} onClick={() => pay(s)}>
                  Simulate {s.toLowerCase()}
                </button>
              ))}
            </fieldset>
          )}
        </div>
      )}
    </>
  );
}
export function History({ rows }: { rows: any[] }) {
  return rows.length ? (
    <div>
      {rows.map((e, j) => (
        <div className="entry row" key={j}>
          <span>{e.text}</span>
          <small>{new Date(e.time).toLocaleString()}</small>
        </div>
      ))}
    </div>
  ) : (
    <p>No activity yet.</p>
  );
}
export function Editor({ w, call, warn, a }: Props & { a: Item }) {
  const t = w.catalog[a.i - 4],
    demo = w.mode === "demo";
  const [edit, set] = useState(a.status === "Setup required"),
    [c, config] = useState(a.config),
    [busy, waiting] = useState(false);
  const draft = a.status === "Draft",
    ready = a.status === "Ready to test",
    active = a.status === "Active",
    paused = a.status === "Paused";
  const act = (action: string, extra = {}) =>
    call(action, { id: a.id, ...extra });
  async function connect() {
    if (demo) return act("connect");
    waiting(true);
    try {
      await loadScript("https://connect.facebook.net/en_US/sdk.js", "FB");
      await act("connect", await authorize(w.meta));
    } catch (e: any) {
      warn(e.message);
    } finally {
      waiting(false);
    }
  }
  return (
    <>
      <a className="line" href="#mine">
        <ArrowLeft size={16} />
        My automations
      </a>
      <div className="split">
        <div>
          {draft && !edit ? (
            <>
              <small>
                STEP 4 OF 5 ·{" "}
                {demo ? "SIMULATED PAYMENT" : "TEST PAYMENT VERIFIED"}
              </small>
              <h1>Draft created</h1>
              <h3>{t.name}</h3>
              <p>
                +{a.number} · {a.status}
              </p>
              <small>ID {a.id}</small>
              <p>
                Next, add your business details and authorize access to{" "}
                {t.permission}.
              </p>
              <button className="btn" onClick={() => set(true)}>
                Configure business →
              </button>
            </>
          ) : edit ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act("configure", { config: c })) {
                  set(false);
                  window.scrollTo(0, 0);
                }
              }}
            >
              <small>STEP 5 OF 5</small>
              <h1>Business details</h1>
              <p>{t.name}</p>
              {demo && (
                <button
                  className="btn outline"
                  type="button"
                  onClick={() => config(t.sample)}
                >
                  Use sample details
                </button>
              )}
              {t.keys.map((k) => (
                <label key={k}>
                  {(
                    {
                      name: "Business name",
                      services: "Services",
                      hours: "Opening hours",
                      trigger: "Trigger phrase or event",
                      response: t.response,
                    } as Record<string, string>
                  )[k] || k}
                  <textarea
                    required
                    rows={k === "response" ? 4 : 2}
                    maxLength={500}
                    value={c[k] || ""}
                    onChange={(e) => config({ ...c, [k]: e.target.value })}
                  />
                </label>
              ))}
              <p>
                Saving stops active replies and requires a new test. Only the
                preview rules run. Additional preferences are stored for setup.
              </p>
              <button className="btn">Save details</button>
            </form>
          ) : (
            <>
              <span className="tag">
                {a.status}
                {demo ? " · Demo" : ""}
              </span>
              <h1>{a.config.name}</h1>
              <h3>{t.name}</h3>
              <p>
                +{a.number} · {t.permission}
              </p>
              {ready ? (
                <p>
                  {a.tested
                    ? "Test passed. Review your details before activation."
                    : "Run a matching test to unlock activation."}
                </p>
              ) : (
                !active &&
                !paused &&
                (demo || (w.meta && [4, 9].includes(a.i) && !w.meta.number) ? (
                  <button className="btn" disabled={busy} onClick={connect}>
                    {demo
                      ? "Simulate authorization"
                      : busy
                        ? "Waiting for Meta…"
                        : "Authorize with Meta"}
                  </button>
                ) : (
                  <p>
                    Connection unavailable for this number or provider. You can
                    still test the draft.
                  </p>
                ))
              )}
              <div className="actions">
                {(ready || paused) && (
                  <button
                    className="btn"
                    disabled={!a.tested}
                    onClick={() => {
                      if (
                        demo ||
                        confirm(
                          "Allow real WhatsApp replies with your saved business details?",
                        )
                      )
                        act("activate");
                    }}
                  >
                    {paused ? "Resume" : "Activate"}
                    {demo ? " in demo" : ""}
                  </button>
                )}
                {active && (
                  <button className="btn" onClick={() => act("pause")}>
                    Pause
                  </button>
                )}
                <button className="btn outline" onClick={() => set(true)}>
                  Edit
                </button>
              </div>
              <h3>Execution history</h3>
              <History
                rows={w.events.filter((e) => e.id === a.id && e.execution)}
              />
            </>
          )}
          <button
            className="danger"
            onClick={async () => {
              if (
                confirm("Delete this automation and its configuration?") &&
                (await act("delete", { confirm: true }))
              )
                location.hash = "mine";
            }}
          >
            Delete automation
          </button>
        </div>
        <Preview
          t={t}
          call={call}
          id={draft || edit ? undefined : a.id}
          trigger={edit ? undefined : a.config.trigger}
          key={String(edit) + a.status}
        />
      </div>
    </>
  );
}
