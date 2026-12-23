"use client";
import { useState } from "react";
import choices from "../choices.json";
const { statuses, names, lifecycle } = choices;
const empty = {
  term: "",
  stage: "",
  status: "",
  use_case: "",
  referral_count: 0,
};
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
  const [ids, choose] = useState<string[]>([]),
    [links, show] = useState<{ url: string; email: string }[]>([]);
  async function invite(selected: string[], reissue = false) {
    if (
      !confirm(
        reissue
          ? "Replace the old link? It will stop working."
          : "Create " +
              selected.length +
              " invitation links for manual delivery?",
      )
    )
      return;
    const result = await (
      await post("invite", { ids: selected, reissue })
    ).json();
    show(result.links);
    await report(page);
    if (result.links.length !== selected.length)
      warn("Some registrations were no longer eligible. Check their status.");
  }
  const [data, set] = useState<Stats>(),
    [row, see] = useState<Row>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [page, go] = useState(0),
    [filter, change] = useState(empty);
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
        show([]);
        choose([]);
        set(undefined);
        see(undefined);
      }
      throw Error((await r.json()).error);
    }
    return r;
  }
  async function report(p = 0, f = filter) {
    const result = await (await post("report", { ...f, page: p })).json();
    choose([]);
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
            method="post"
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
                    show([]);
                    choose([]);
                    set(undefined);
                    see(undefined);
                    change(empty);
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
              method="post"
              className="row panel"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(() =>
                  report(0, {
                    term: String(f.get("term")),
                    stage: String(f.get("stage")),
                    status: String(f.get("status")),
                    use_case: String(f.get("use_case")),
                    referral_count: Number(f.get("referral_count")),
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
                <option value="">All CRM stages</option>
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select name="status" aria-label="Access status">
                <option value="">All access statuses</option>
                {lifecycle.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select name="use_case" aria-label="Use case">
                <option value="">All use cases</option>
                {names.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <label>
                Minimum referrals
                <input
                  type="number"
                  name="referral_count"
                  min="0"
                  max="2147483647"
                  defaultValue="0"
                />
              </label>
              <button className="btn">Apply filters</button>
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
                Export applied results (CSV)
              </button>
            </form>
            {row && (
              <form
                method="post"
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
                  <h3>{row.business_name || row.email}</h3>
                  <button type="button" onClick={() => see(undefined)}>
                    Close ×
                  </button>
                </div>
                {Object.entries(row)
                  .filter(
                    ([k]) => !["crm_status", "internal_notes"].includes(k),
                  )
                  .map(([k, v]) => (
                    <div key={k} className="row entry">
                      <b>{k.replaceAll("_", " ")}</b>
                      {String(v ?? "—")}
                    </div>
                  ))}
                <label>
                  CRM stage
                  <select name="status" defaultValue={row.crm_status}>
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
            <button
              className="btn"
              disabled={!ids.length || links.length > 0}
              onClick={() => run(() => invite(ids))}
            >
              Invite selected ({ids.length})
            </button>
            {links.length > 0 && (
              <div className="panel" role="status">
                <h3>Private invitations</h3>
                <p>
                  No emails sent. Share each link privately with the named
                  recipient within seven days. These links are shown once.
                </p>
                {links.map((link) => (
                  <label key={link.email}>
                    {link.email}
                    <input
                      readOnly
                      value={link.url}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                ))}
                <button className="btn outline" onClick={() => show([])}>
                  Dismiss links
                </button>
              </div>
            )}
            {data.rows.map((r) => (
              <div key={r.id} className="batch-row">
                {r.crm_status !== "Archived" &&
                  (["pending", "confirmed"].includes(r.status) ? (
                    <input
                      aria-label={"Invite " + r.email}
                      type="checkbox"
                      checked={ids.includes(r.id)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...ids, r.id]
                            : ids.filter((x) => x !== r.id),
                        )
                      }
                    />
                  ) : (
                    r.status === "invited" && (
                      <button
                        disabled={links.length > 0}
                        className="line"
                        onClick={() => run(() => invite([r.id], true))}
                      >
                        Reissue
                      </button>
                    )
                  ))}
                <button
                  key={r.id}
                  className="row entry w-full"
                  onClick={() => {
                    see(r);
                    window.scrollTo(0, 0);
                  }}
                >
                  <b>
                    #{r.queue_number} · {r.business_name || r.email}
                  </b>
                  {r.use_case || r.full_name}
                  <span>{r.referrals} referrals</span>
                  {r.crm_status} · {r.status} →
                </button>
              </div>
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
