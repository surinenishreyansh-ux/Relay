"use client";
import { useState } from "react";
import choices from "../choices.json";
const { statuses } = choices;
import "./admin.css";
type Row = Record<string, string>;
type Stats = {
  total: number;
  today: number;
  week: number;
  referrals: number;
  groups: { kind: string; label: string; total: number }[];
  matched: number;
  rows: Row[];
};
export default function Admin() {
  const [data, set] = useState<Stats>(),
    [row, see] = useState<Row>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [page, go] = useState(0),
    [filter, change] = useState({ term: "", stage: "" });
  async function run(fn: () => Promise<void>) {
    warn("");
    wait(true);
    try {
      await fn();
    } catch (e: any) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  async function post(path: string, body = {}) {
    const r = await fetch("/api/admin/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      if ([401, 403].includes(r.status)) {
        set(undefined);
        see(undefined);
      }
      throw Error((await r.json()).error);
    }
    return r;
  }
  async function report(p = 0, f = filter) {
    const result = await (await post("report", { ...f, page: p })).json();
    set(result);
    change(f);
    go(p);
    see(undefined);
  }
  return (
    <main className="wrap blockspace admin">
      <a href="/">← Relay</a>
      <h1>Waitlist administration</h1>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {!data ? (
          <form
            className="narrow panel"
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await post("login", body);
                await report();
              });
            }}
          >
            <label>
              Administrator email
              <input
                type="email"
                autoComplete="username"
                name="email"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                required
                type="password"
                autoComplete="current-password"
              />
            </label>
            <button className="btn">{busy ? "Checking…" : "Sign in"}</button>
          </form>
        ) : (
          <>
            <div className="row">
              <small>Activity in UTC · Week starts Monday</small>
              <button
                className="btn outline"
                onClick={() =>
                  run(async () => {
                    set(undefined);
                    see(undefined);
                    change({ term: "", stage: "" });
                    await post("logout");
                  })
                }
              >
                Sign out
              </button>
            </div>
            <div className="metrics">
              {[
                "Total registrations",
                "Today",
                "This week",
                "Valid referrals",
              ].map((x, i) => (
                <div className="panel" key={x}>
                  {x}
                  <h2>
                    {[data.total, data.today, data.week, data.referrals][i]}
                  </h2>
                </div>
              ))}
            </div>
            <div className="metrics">
              {[
                "Automations",
                "Businesses",
                "Daily registrations",
                "Cities",
              ].map((k) => (
                <div className="panel stat" key={k}>
                  <b>{k}</b>
                  {data.groups
                    .filter((g) => g.kind === k)
                    .sort((a, b) =>
                      k === "Daily registrations"
                        ? b.label.localeCompare(a.label)
                        : b.total - a.total,
                    )
                    .map((g) => (
                      <div className="row" key={g.label}>
                        {g.label}
                        <b>{g.total}</b>
                      </div>
                    ))}
                </div>
              ))}
            </div>
            <form
              className="row panel"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(() =>
                  report(0, {
                    term: String(f.get("term")),
                    stage: String(f.get("stage")),
                  }),
                );
              }}
            >
              <input
                name="term"
                maxLength={100}
                aria-label="Search records"
                placeholder="Name, email, phone, category or city"
              />
              <select name="stage" aria-label="Filter status">
                <option value="">All statuses</option>
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button className="btn">Search</button>
              <button
                className="btn outline"
                type="button"
                onClick={() =>
                  run(async () => {
                    if (
                      !confirm(
                        "Download matching registrations with private contact details?",
                      )
                    )
                      return;
                    const blob = await (await post("export", filter)).blob();
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "relay-waitlist.csv";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                  })
                }
              >
                Export CSV
              </button>
            </form>
            {row && (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    await post("update", { ...values, id: row.id });
                    await report(page);
                  });
                }}
                key={row.id}
              >
                <div className="row">
                  <h3>{row.business_name}</h3>
                  <button type="button" onClick={() => see(undefined)}>
                    Close ×
                  </button>
                </div>
                {Object.entries(row)
                  .filter(([k]) => !["status", "internal_notes"].includes(k))
                  .map(([k, v]) => (
                    <div key={k} className="row entry">
                      <b>{k.replaceAll("_", " ")}</b>
                      {String(v ?? "—")}
                    </div>
                  ))}
                <label>
                  Status
                  <select name="status" defaultValue={row.status}>
                    {statuses.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Internal notes
                  <textarea
                    name="notes"
                    maxLength={3000}
                    defaultValue={row.internal_notes}
                  />
                </label>
                <button className="btn">Save changes</button>
              </form>
            )}
            <h3>{data.matched} matching registrations</h3>
            {data.rows.map((r) => (
              <button
                key={r.id}
                className="row entry w-full"
                onClick={() => {
                  see(r);
                  window.scrollTo(0, 0);
                }}
              >
                <b>
                  #{r.queue_number} · {r.business_name}
                </b>
                {r.full_name}
                <span>{r.referrals} referrals</span>
                {r.status} →
              </button>
            ))}
            <div className="actions">
              <button
                disabled={!page}
                className="btn outline"
                onClick={() => run(() => report(page - 1))}
              >
                Previous
              </button>
              Page {page + 1}
              <button
                className="btn outline"
                disabled={(page + 1) * 20 >= data.matched}
                onClick={() => run(() => report(page + 1))}
              >
                Next
              </button>
            </div>
          </>
        )}
      </fieldset>
    </main>
  );
}
