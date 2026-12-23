import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ShieldCheck,
  Zap,
  Send,
  Plus,
  Play,
} from "lucide-react";
import { Icon, Logo, Network } from "./art";
export type Template = {
  name: string;
  i: number;
  price: number;
  description: string;
  example: string;
  permission: string;
  group: string;
  benefits: string[];
  keys: string[];
  sample: Record<string, string>;
  channel: string;
  response: string;
};
export type Call = (path: string, data: any) => Promise<any>;
export function CTA({
  href = "#start",
  children = "Get started",
  secondary = false,
}: {
  href?: string;
  children?: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <a className={secondary ? "btn outline" : "btn"} href={href}>
      {children}
      {!secondary && <ArrowRight size={18} />}
    </a>
  );
}
export function Preview({
  t,
  call,
  id,
  trigger,
}: {
  t: Template;
  call: Call;
  id?: string;
  trigger?: string;
}) {
  const [message, set] = useState(trigger || t.example),
    [result, show] = useState<string>();
  return (
    <form
      className="preview"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await call(id ? "test" : "preview", { i: t.i, id, message });
        if (r) show(r.answer || "No automated reply · Staff can respond.");
      }}
    >
      <div className="flex items-center gap-3">
        <Icon i={t.i} />
        <b>{t.channel}</b>
      </div>
      <label>
        Example input
        <input
          required
          maxLength={500}
          value={message}
          onChange={(e) => {
            show(undefined);
            set(e.target.value);
          }}
        />
      </label>
      <button className="btn outline">
        <Play size={16} />
        {id ? "Run test" : "Run preview"}
      </button>
      {result && (
        <div className="answer" role="status">
          {result}
        </div>
      )}
      <small>Rule-based simulation · Nothing is sent</small>
    </form>
  );
}
export function Details({ t }: { t: Template }) {
  return (
    <>
      <p>{t.description}</p>
      {t.benefits.map((x) => (
        <div className="line" key={x}>
          <Check size={17} />
          {x}
        </div>
      ))}
      <p>
        <b>Access needed</b>
        <br />
        {t.permission}
      </p>
      <b>₹{t.price} · One-time test price</b>
    </>
  );
}
export function Cards({
  list,
  open,
}: {
  list: Template[];
  open: (i: number) => void;
}) {
  return (
    <div className="cards">
      {list.map((t) => (
        <button className="card" key={t.i} onClick={() => open(t.i)}>
          <div className="row">
            <Icon i={t.i} />
            <ArrowUpRight size={20} />
          </div>
          <h3>{t.name}</h3>
          <p>{t.description}</p>
          <b>₹{t.price}</b>
        </button>
      ))}
    </div>
  );
}
export function Market({
  list,
  open,
}: {
  list: Template[];
  open: (i: number) => void;
}) {
  const [q, search] = useState(""),
    [g, filter] = useState("All categories");
  const rows = list.filter(
    (t) =>
      (g === "All categories" || g === t.group) &&
      (t.name + " " + t.description).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <h1>Explore automations</h1>
      <div className="filters">
        <input
          aria-label="Search"
          placeholder="Search automations"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Category" onChange={(e) => filter(e.target.value)}>
          {["All categories", ...new Set(list.map((t) => t.group))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {rows.length ? (
        <Cards list={rows} open={open} />
      ) : (
        <p>No matches. Try another category or search.</p>
      )}
    </>
  );
}
export function Landing({
  list,
  open,
}: {
  list: Template[];
  open: (i: number) => void;
}) {
  return (
    <>
      <section className="hero wrap">
        <div className="copy">
          <div className="tag">
            <Zap fill="currentColor" size={15} /> AI-powered automation
          </div>
          <h1>
            Business
            <br />
            automation
            <br />
            made <em>simple</em>
            <span>.</span>
          </h1>
          <p>
            Choose what you want to automate, connect your business number and
            let Relay handle the rest.
          </p>
          <div className="actions">
            <CTA />
            <CTA href="#explore" secondary>
              Explore automations
            </CTA>
          </div>
        </div>
        <Network select={open} />
      </section>
      <section className="band">
        <div className="wrap blockspace">
          <div className="row">
            <h2>Popular automations</h2>
            <a className="line" href="#explore">
              View all <ArrowRight size={17} />
            </a>
          </div>
          <Cards list={list.slice(0, 3)} open={open} />
        </div>
      </section>
      <section className="wrap blockspace" id="how">
        <h2>How it works</h2>
        <div className="cards">
          {["Choose a task", "Connect your business", "Test and activate"].map(
            (x, j) => (
              <div key={x}>
                <b className="number">0{j + 1}</b>
                <h3>{x}</h3>
                <p>
                  {
                    [
                      "Try a sample message or event to see how Relay responds.",
                      "Enter your WhatsApp number, complete test checkout and fill in your business details.",
                      "Review access, authorize the connection and check a sample reply before switching on.",
                    ][j]
                  }
                </p>
              </div>
            ),
          )}
        </div>
        <div className="actions">
          {["Salon bookings", "Retail support", "Agency follow-ups"].map(
            (x, j) => (
              <button
                className="btn outline"
                key={x}
                onClick={() => open([9, 8, 10][j])}
              >
                <Play size={15} />
                {x}
              </button>
            ),
          )}
        </div>
      </section>
      <section className="band">
        <div className="wrap blockspace split" id="pricing">
          <div>
            <h2>One-time setup</h2>
            <p>
              From ₹{Math.min(...list.map((t) => t.price))} per automation. All
              prices are provisional. Checkout uses simulated or test payments
              only.
            </p>
            <CTA href="#explore">Compare prices</CTA>
          </div>
          <div>
            <h2>Common questions</h2>
            {[
              [
                "Will I be charged?",
                "No. Use sample details only. Live payments are disabled.",
              ],
              [
                "Can Relay send real replies?",
                "Only the integration pilot supports real WhatsApp replies after Meta authorization, a test and explicit activation. Other workflows are simulations.",
              ],
              [
                "How do I install Relay?",
                "In your browser menu choose Install app, or on iPhone use Safari → Share → Add to Home Screen.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary className="row">
                  {q}
                  <Plus size={18} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <div className="wrap blockspace row">
        <h2>Start with one task.</h2>
        <CTA />
      </div>
      <footer className="wrap row">
        <Logo />
        <a href="#privacy">Privacy · Draft</a>
        <a href="#terms">Terms · Draft</a>
        <a href="#help">Help</a>
      </footer>
    </>
  );
}
