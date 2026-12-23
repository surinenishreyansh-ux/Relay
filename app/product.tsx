"use client";
import { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";
import {
  House,
  Compass,
  Layers,
  Activity,
  Plug,
  CreditCard,
  Settings,
  LifeBuoy,
  Sun,
  Moon,
  Menu,
  X,
  Download,
  ArrowRight,
  User,
} from "lucide-react";
import { Logo, Icon } from "./art";
import { Market, Landing, CTA, Preview, Details } from "./ui";
import { Setup, Editor, History, Props, Workspace } from "./flows";
const links = [
  "dashboard",
  "explore",
  "mine",
  "activity",
  "integrations",
  "billing",
  "settings",
  "help",
];
const names = [
  "Overview",
  "Explore automations",
  "My automations",
  "Activity",
  "Integrations",
  "Billing",
  "Settings",
  "Help and support",
];
const icons = [
  House,
  Compass,
  Layers,
  Activity,
  Plug,
  CreditCard,
  Settings,
  LifeBuoy,
];
function Nav({ route, mobile = false }: { route: string; mobile?: boolean }) {
  return (
    <nav className={mobile ? "bottom" : "side"}>
      {links.map((x, j) => {
        if (mobile && j > 3 && j !== 6) return null;
        const I = mobile && j === 6 ? User : icons[j];
        return (
          <a key={x} href={"#" + x} className={route === x ? "selected" : ""}>
            <I size={20} />
            {mobile
              ? [
                  "Home",
                  "Explore",
                  "My automations",
                  "Activity",
                  "",
                  "",
                  "Profile",
                ][j]
              : names[j]}
          </a>
        );
      })}
    </nav>
  );
}
function Dashboard({
  route,
  w,
  call,
  warn,
  install,
}: { route: string; install: () => void } & Props) {
  const items = w.items,
    home = route === "dashboard",
    list = route === "mine",
    active = items.filter((a) => a.status === "Active").length;
  return (
    <>
      <div className="row">
        <h1>{names[links.indexOf(route)] || "Workspace"}</h1>
        {(home || list) && <CTA>Create automation</CTA>}
      </div>
      {home && (
        <div className="metrics">
          {[
            "Total automations",
            "Active",
            "Pending setup",
            "Failed executions",
          ].map((x, j) => (
            <div key={x} className="panel">
              {x}
              <h2>
                {
                  [
                    items.length,
                    active,
                    items.filter(
                      (a) => !["Active", "Paused"].includes(a.status),
                    ).length,
                    w.events.filter((e) => e.failed).length,
                  ][j]
                }
              </h2>
            </div>
          ))}
        </div>
      )}
      {(home || list || route === "integrations") && (
        <div className="panel">
          {home && <h3>My automations</h3>}
          {!items.length && (
            <p>No automations yet. Choose a template to get started.</p>
          )}
          {items.map((a) => (
            <a className="row entry" href={"#edit/" + a.id} key={a.id}>
              <div className="line">
                <Icon i={a.i} />
                <div>
                  {w.catalog[a.i - 4].name}
                  <small>{a.config.name || "+" + a.number}</small>
                </div>
              </div>
              <small>
                {route === "integrations"
                  ? w.catalog[a.i - 4].permission + " · "
                  : ""}
                {a.status}
              </small>
            </a>
          ))}
          {route === "integrations" && (
            <p>
              {w.mode === "demo"
                ? "Simulated connections only."
                : w.meta?.number
                  ? "WhatsApp connected to +" + w.meta.number
                  : "No connected accounts."}{" "}
              Open an automation to manage access.
            </p>
          )}
        </div>
      )}
      {(home || route === "activity") && (
        <div className="panel">
          <h3>Recent activity</h3>
          <History
            rows={w.events
              .slice(0, home ? 6 : 500)
              .map((e) => ({
                ...e,
                text: w.catalog[e.i - 4].name + " · " + e.text,
              }))}
          />
        </div>
      )}
      {route === "billing" && (
        <div className="panel">
          <p>
            {w.orders.length
              ? "Test orders only. No funds moved."
              : "No orders yet."}
          </p>
          {w.orders.map((o) => (
            <div className="row entry" key={o.id}>
              {w.catalog[o.i - 4].name} · ₹{o.amount / 100}
              <span>{o.status}</span>
              {!o.item && <a href={"#retry/" + o.id}>Retry →</a>}
            </div>
          ))}
        </div>
      )}
      {route === "settings" && (
        <div className="panel">
          <h3>{w.mode === "demo" ? "Local demo profile" : "Pilot owner"}</h3>
          <p>
            {w.mode === "demo"
              ? "Your workspace is tied to this browser cookie. Use sample data only."
              : "Owner access · Razorpay test payments"}
          </p>
          {w.mode === "demo" && (
            <button
              className="btn outline"
              onClick={async () => {
                try {
                  const rows = JSON.parse(localStorage.relayOrders || "[]");
                  if (!rows.length)
                    return warn("No prototype drafts found on this origin.");
                  if (await call("import", { rows })) location.hash = "mine";
                } catch {
                  warn("Unable to read saved drafts.");
                }
              }}
            >
              Import prototype drafts
            </button>
          )}
          <h3>Install Relay</h3>
          <p>
            Use Install app in your browser menu. On iPhone, open Safari and
            choose Share → Add to Home Screen.
          </p>
          <button className="btn" onClick={install}>
            Install app
          </button>
          {["integrations", "billing", "help"].map((x) => (
            <a className="row entry" href={"#" + x} key={x}>
              {names[links.indexOf(x)]}
              <ArrowRight size={16} />
            </a>
          ))}
        </div>
      )}
      {route === "help" && (
        <div className="panel">
          <h3>Need help?</h3>
          <p>
            Retry incomplete checkout from Billing. For setup, open My
            automations, save all details, authorize access and run the
            suggested test. Pause before handling conversations yourself.
          </p>
          <p>
            For pilot support, contact the owner of this installation with the
            automation ID. Keep customer details private.
          </p>
          <CTA href="#settings">Profile and installation</CTA>
        </div>
      )}
    </>
  );
}
export default function Page() {
  const [w, set] = useState<Workspace>(),
    [hash, go] = useState("home"),
    [dark, theme] = useState(false),
    [menu, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const installEvent = useRef<any>(null),
    lock = useRef(false);
  async function call(path: string, data?: any) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      const r = await fetch(
        "/api/" + path,
        data
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            }
          : { cache: "no-store" },
      );
      const json = await r.json();
      if (!r.ok) throw Error(json.error);
      set(json);
      return json;
    } catch (e: any) {
      warn(e.message || "Unable to connect. Retry.");
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    const navigate = () => {
      go(location.hash.slice(1) || "home");
      toggle(false);
      warn("");
      window.scrollTo(0, 0);
    };
    const install = (e: Event) => {
      e.preventDefault();
      installEvent.current = e;
    };
    navigate();
    theme(localStorage.relayTheme === "dark");
    call("workspace");
    addEventListener("hashchange", navigate);
    addEventListener("beforeinstallprompt", install);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => warn("Offline support unavailable."));
    return () => {
      removeEventListener("hashchange", navigate);
      removeEventListener("beforeinstallprompt", install);
    };
  }, []);
  useEffect(() => {
    if (w && ["how", "pricing"].includes(hash))
      document.getElementById(hash)?.scrollIntoView();
  }, [hash, !!w]);
  const [route, id] = hash.split("/"),
    home = ["home", "how", "pricing"].includes(route),
    dash = links.includes(route) || route === "edit";
  const open = (i: number) => (location.hash = "preview/" + i);
  const t = w?.catalog.find((x) => x.i === +id) || w?.catalog[0],
    a = w?.items.find((x) => x.id === id);
  if (!w || !t)
    return (
      <main className="wrap blockspace">
        <Logo />
        <p>{error || "Opening workspace…"}</p>
        {error && (
          <button className="btn" onClick={() => call("workspace")}>
            Retry
          </button>
        )}
      </main>
    );
  const props = { w, call, warn };
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="wrap row">
          <Logo />
          {home && (
            <nav
              className={menu ? "top show" : "top"}
              onClick={() => toggle(false)}
            >
              <a href="#explore">Automations</a>
              <a href="#how">How it works</a>
              <a href="#pricing">Pricing</a>
              <a href="#signin">Sign in</a>
            </nav>
          )}
          <div className="tools">
            <span className="mode">
              {w.mode === "demo" ? "Demo mode" : "Integration mode"}
            </span>
            <button
              aria-label="Toggle theme"
              className="square"
              onClick={() => {
                theme(!dark);
                localStorage.relayTheme = dark ? "light" : "dark";
              }}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {home ? (
              <>
                <a className="signin" href="#signin">
                  Sign in
                </a>
                <CTA />
                <button
                  className="hamb"
                  aria-label="Menu"
                  onClick={() => toggle(!menu)}
                >
                  {menu ? <X /> : <Menu />}
                </button>
              </>
            ) : (
              <a href="#dashboard">Dashboard</a>
            )}
          </div>
        </div>
      </header>
      {busy && <div className="loading" />}
      {error && (
        <button role="alert" className="toast" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      <motion.main
        key={hash}
        initial={{ opacity: 0.65, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={home ? "" : dash ? "wrap layout" : "wrap blockspace"}
      >
        {dash && <Nav route={route} />}
        <div className={dash ? "workspace" : ""}>
          {home ? (
            <Landing list={w.catalog} open={open} />
          ) : route === "explore" ? (
            <Market list={w.catalog} open={open} />
          ) : route === "preview" ? (
            <div className="narrow">
              <a href="#explore">← All automations</a>
              <div className="panel">
                <h1>{t.name}</h1>
                <Details t={t} />
                <Preview t={t} call={call} />
                <CTA href={"#start/" + t.i}>Select automation</CTA>
              </div>
            </div>
          ) : route === "start" || route === "retry" ? (
            <Setup
              {...props}
              initial={t.i}
              order={w.orders.find((o) => o.id === id)}
            />
          ) : route === "edit" && a ? (
            <Editor {...props} a={a} />
          ) : route === "signin" ? (
            <div className="narrow panel">
              <h1>Sign in</h1>
              <p>
                {w.mode === "demo"
                  ? "Demo mode uses a private workspace in this browser. No password or email required."
                  : "Signed in with owner credentials."}
              </p>
              <CTA href="#dashboard">Open dashboard</CTA>
            </div>
          ) : ["terms", "privacy"].includes(route) ? (
            <div className="panel narrow">
              <h1>
                {route === "terms" ? "Terms" : "Privacy"} · Draft for review
              </h1>
              <p>
                Pilot only. Use fictional data. Relay stores business details,
                test orders and activity on this server. Authorized integrations
                can transmit messages to Meta. Contact the installation owner to
                remove data.
              </p>
            </div>
          ) : (
            <Dashboard
              {...props}
              route={route}
              install={() => {
                if (installEvent.current) {
                  installEvent.current.prompt();
                  installEvent.current = null;
                } else warn("Use your browser menu to install if supported.");
              }}
            />
          )}
        </div>
      </motion.main>
      {dash && <Nav route={route} mobile />}
    </div>
  );
}
