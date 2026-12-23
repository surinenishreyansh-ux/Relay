"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Moon,
  Sun,
  Plus,
  Play,
  Check,
  RotateCcw,
  Clock3,
  MessagesSquare,
  UserRoundCheck,
} from "lucide-react";
import { Logo, Network, Icon } from "./art";
import choices from "./choices.json";
const { names } = choices;
import dynamic from "next/dynamic";
import "./launch.css";
const Waitlist = dynamic(() => import("./waitlist"), {
  loading: () => <p>Loading form…</p>,
});
const examples = [
  [
    "Answer everyday questions while you’re busy.",
    "Salon clients ask about opening hours while the team is with customers.",
    "Share hours and offer a booking request.",
    "Salon and spa",
  ],
  [
    "Turn missed calls into callback requests.",
    "A busy clinic can’t always pick up.",
    "Collect a convenient time for a return call.",
    "Dental clinic",
  ],
  [
    "Draft a useful first reply to new enquiries.",
    "Course questions pile up in a shared inbox.",
    "Prepare an email with the next batch details.",
    "Coaching institute",
  ],
  [
    "Collect the details your sales team needs.",
    "Agents spend time chasing incomplete enquiries.",
    "Ask homebuyers for a budget and viewing time.",
    "Real estate",
  ],
  [
    "Route issues to the right person.",
    "Customers repeat their order details to different staff.",
    "Gather the order reference and prepare a handover.",
    "Retail store",
  ],
  [
    "Collect appointment requests around the clock.",
    "Patients ask for slots after the clinic closes.",
    "Check preferences and ask reception to confirm.",
    "Dental clinic",
  ],
  [
    "Keep track of customers waiting for a follow-up.",
    "Trial visitors leave without choosing a membership.",
    "Prepare a friendly check-in after the trial.",
    "Gym",
  ],
  [
    "Prepare posts for your weekly schedule.",
    "Daily specials change faster than the menu online.",
    "Draft a lunch special for approval.",
    "Restaurant",
  ],
  [
    "Describe a repetitive task in your own words.",
    "Teams copy the same stock requests into a spreadsheet.",
    "Turn a restock request into a task for the team.",
    "Retail store",
  ],
];
const businesses = [
  "Dental clinic",
  "Salon and spa",
  "Restaurant",
  "Real estate",
  "Coaching institute",
  "Retail store",
  "Gym",
];
const services = [
  "a dental check-up",
  "a haircut",
  "a table for two",
  "a property viewing",
  "a course consultation",
  "a product fitting",
  "a trial session",
];
const inputs = [
  "What time do you open?",
  "Incoming call · Could someone call me back?",
  "New email · Can you send more details?",
  "I’m interested. Can you help me choose?",
  "I need help with my order.",
  "Can I book an appointment tomorrow?",
  "Trial completed · Follow-up due",
  "Weekly post · Prepare a draft",
  "Restock request · Two items left",
];
export function track(event: string, category?: number) {
  // Local event hook only. No analytics provider or persistent identifier.
  window.dispatchEvent(
    new CustomEvent("relay:analytics", { detail: { event, category } }),
  );
}
function Demo({
  index,
  choose,
  join,
}: {
  index: number;
  choose: (n: number) => void;
  join?: (n: number) => void;
}) {
  const [biz, setBiz] = useState(examples[index][3]),
    [step, next] = useState(0);
  const service = services[businesses.indexOf(biz)],
    specific = biz === examples[index][3];
  const reply = [
    "We open at 10 am. Would you like to book " + service + "?",
    "Of course. When would you like us to call about " + service + "?",
    specific
      ? "Our next batch starts on Monday. Would you like the timetable?"
      : "Thanks for asking about " +
        service +
        ". Would you like our availability?",
    specific
      ? "What’s your budget and preferred neighbourhood?"
      : "What’s your budget for " + service + "?",
    "Could you share your reference so the team can check?",
    "Of course! For " + service + ", would you prefer morning or afternoon?",
    "How did your visit go? Would you like to see the membership options?",
    specific
      ? "Today’s lunch special is here! Reserve a table for two."
      : "This week, make time for " + service + ". Contact us for details.",
    "Draft task for " +
      biz.toLowerCase() +
      ": check stock and prepare a reorder.",
  ][index];
  const options = [
    ["Yes, please", "Just checking"],
    ["After 2 pm", "At 5 pm"],
    ["Yes, please", "Call me instead"],
    ["₹60 lakh, North End", "Let’s talk first"],
    ["Order 104", "Ask a person"],
    ["Morning", "Afternoon"],
    ["Show options", "Maybe later"],
    ["Approve draft", "Request edits"],
    ["Add to task list", "Review first"],
  ][index];
  const [answer, respond] = useState("");
  useEffect(() => {
    next(0);
    setBiz(examples[index][3]);
  }, [index]);
  return (
    <section className="wrap stage">
      <div>
        <div className="eyebrow">Interactive preview</div>
        <h2>See Relay in action</h2>
        <p>
          Pick a business and try a sample workflow. Nothing is sent or booked.
        </p>
        <label>
          Business type
          <select
            value={biz}
            onChange={(e) => {
              setBiz(e.target.value);
              next(0);
              track("demo", index);
            }}
          >
            {businesses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Automation
          <select value={index} onChange={(e) => choose(+e.target.value)}>
            {names.map((x, i) => (
              <option key={i} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        {join && (
          <button className="btn" onClick={() => join(index)}>
            Join the waitlist <ArrowRight size={17} />
          </button>
        )}
      </div>
      <div className="screen">
        <div className="row">
          <div className="line">
            <Icon i={index + 4} />
            <b>{biz}</b>
          </div>
          <button
            className="square"
            aria-label="Restart preview"
            onClick={() => next(0)}
          >
            <RotateCcw size={18} />
          </button>
        </div>
        <div className="chat" key={index + biz}>
          <small>Product preview · Simulation</small>
          <div>{inputs[index]}</div>
          <div className="out">{reply}</div>
          {step ? (
            <>
              <div>{answer}</div>
              <div className="out" role="status">
                {index === 5
                  ? "I’ll ask reception to confirm a " +
                    answer.toLowerCase() +
                    " slot tomorrow. Please wait for their confirmation."
                  : answer +
                    " — " +
                    (index >= 7
                      ? "The draft is ready for your team to review."
                      : "Thanks! I’ll pass that along to the team.")}
              </div>
            </>
          ) : (
            <div className="choices">
              {options.map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    respond(x);
                    next(1);
                    track("demo", index);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export default function Launch({
  email,
  previewOnly,
}: {
  email: string;
  previewOnly: boolean;
}) {
  const [dark, theme] = useState(false),
    [showForm, loadForm] = useState(false),
    [menu, toggle] = useState(false),
    [index, select] = useState(5),
    [revision, restart] = useState(0),
    [selected, set] = useState<number[]>([]),
    [legal, show] = useState(""),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    theme(localStorage.relayTheme === "dark");
    track("visit");
    // Keep international phone metadata off the initial landing page.
    const form = document.getElementById("waitlist")!;
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                loadForm(true);
                observer?.disconnect();
              }
            },
            { rootMargin: "700px" },
          );
    if (observer) observer.observe(form);
    else loadForm(true);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const redirect = () => {
      if (location.hash === "#waitlist") loadForm(true);
      if (
        /^#(start|dashboard|signin|edit|mine|retry|billing|checkout|payment)/.test(
          location.hash,
        )
      )
        location.replace("#waitlist");
    };
    redirect();
    addEventListener("hashchange", redirect);
    return () => {
      observer?.disconnect();
      removeEventListener("hashchange", redirect);
    };
  }, []);
  function choose(i: number) {
    select(i);
    track("selection", i);
  }
  function preview(i: number) {
    restart((v) => v + 1);
    choose(i);
    location.hash = "demo";
    document.getElementById("demo")?.scrollIntoView();
  }
  function join(i: number) {
    set((old) => (old.includes(i) ? old : [...old, i]));
    location.hash = "waitlist";
    document.getElementById("waitlist")?.scrollIntoView();
  }
  const contact = email ? (
    <a className="underline" href={"mailto:" + email}>
      {email}
    </a>
  ) : null;
  return (
    <div id="home" className={"app launch" + (dark ? " dark" : "")}>
      <header>
        <div className="wrap row">
          <Logo />
          <nav
            className={"top " + (menu ? "show" : "")}
            onClick={() => toggle(false)}
          >
            <a href="#automations">Automations</a>
            <a href="#how">How it works</a>
            <a href="#industries">Use cases</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="tools">
            <button
              className="square"
              aria-label="Toggle theme"
              onClick={() => {
                theme(!dark);
                localStorage.relayTheme = dark ? "light" : "dark";
              }}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <a
              className="btn"
              href={previewOnly ? "#demo" : "#waitlist"}
              onClick={() => toggle(false)}
            >
              {previewOnly ? "Try the demo" : "Join the waitlist"}{" "}
              <ArrowRight size={17} />
            </a>
            <button
              className="hamb"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="wrap hero">
          <div className="copy">
            <a href="#waitlist" className="tag">
              <i />
              Early access coming soon
            </a>
            <h1>
              Automate your
              <br />
              business<span>.</span>
              <br />
              Without hiring
              <br />
              <em>
                a developer<span>.</span>
              </em>
            </h1>
            <p>
              Choose what you want to automate, connect your business and let
              Relay handle the repetitive work.
            </p>
            <div className="actions">
              <a href={previewOnly ? "#demo" : "#waitlist"} className="btn">
                {previewOnly ? "Try the demo" : "Join the waitlist"}{" "}
                <ArrowRight size={17} />
              </a>
              <a className="btn outline" href="#automations">
                Explore automations
              </a>
            </div>
          </div>
          <div className="illustration">
            <Network select={(i) => preview(i - 4)} />
            <a href="#demo" className="watch">
              <Play size={14} fill="currentColor" />
              Try the interactive preview
            </a>
          </div>
        </section>
        <div className="band" id="demo">
          <Demo
            key={revision}
            index={index}
            choose={choose}
            join={previewOnly ? undefined : join}
          />
        </div>
        <section id="automations" className="wrap blockspace">
          <div className="eyebrow">Automation library</div>
          <h2>What takes up your day?</h2>
          <p>Explore the nine planned automations. Pricing to be announced.</p>
          <div className="cards">
            {names.map((x, i) => (
              <article className="card" key={x}>
                <div className="row">
                  <Icon i={i + 4} />
                  <small className="mode">Early access</small>
                </div>
                <h3>{x}</h3>
                <p>{examples[i][0]}</p>
                <details>
                  <summary>Example · {examples[i][3]}</summary>
                  <p>
                    {examples[i][1]} {examples[i][2]}
                  </p>
                </details>
                <div className="row">
                  <button onClick={() => preview(i)} className="line">
                    <Play size={14} />
                    Preview
                  </button>
                  {!previewOnly && (
                    <button onClick={() => join(i)} className="line">
                      Join the waitlist <ArrowUpRight size={16} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="forest" id="how">
          <div className="wrap blockspace">
            <div className="eyebrow">How Relay works</div>
            <h2>From a repeated task to a routine.</h2>
            <div className="cards">
              {[
                "Choose a task",
                "Connect your business",
                "Review and approve",
              ].map((x, i) => (
                <div key={x}>
                  <strong>0{i + 1}</strong>
                  <h3>{x}</h3>
                  <p>
                    {
                      [
                        "Start with a question you answer every day or a follow-up you keep missing.",
                        "Add your business details and choose which tools Relay can access.",
                        "Try a sample interaction and decide when Relay should ask your team for help.",
                      ][i]
                    }
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap blockspace split" id="industries">
          <div>
            <div className="eyebrow">Why Relay</div>
            <h2>Keep the personal touch.</h2>
            {[Clock3, MessagesSquare, UserRoundCheck].map((I, i) => (
              <div className="reason" key={i}>
                <I />
                <div>
                  <h3>
                    {
                      [
                        "After-hours enquiries",
                        "The same questions, again",
                        "Conversations that need you",
                      ][i]
                    }
                  </h3>
                  <p>
                    {
                      [
                        "Collect preferences even when reception is closed.",
                        "Use your own hours, services and prices to prepare answers.",
                        "Leave sensitive requests and final decisions to a person.",
                      ][i]
                    }
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div>
            <div className="eyebrow">Use cases</div>
            <h2>Find your business</h2>
            {businesses.map((x, i) => (
              <button
                className="row industry"
                key={x}
                onClick={() => {
                  const n = [5, 0, 7, 3, 2, 4, 6][i];
                  preview(n);
                }}
              >
                {x}
                <ArrowUpRight size={18} />
              </button>
            ))}
          </div>
        </section>
        <div className="band">
          <section id="faq" className="wrap blockspace split">
            <h2>Questions, answered.</h2>
            <div>
              {[
                [
                  "Can I use Relay today?",
                  "Relay is in pre-launch. The interactive examples are simulations. Early access will open in stages.",
                ],
                [
                  "How much will it cost?",
                  "Pricing to be announced. Joining is free and requires no payment details.",
                ],
                [
                  "When will I get access?",
                  "There is no confirmed release date. Save the number shown on screen after you join. It confirms registration, not a launch date.",
                ],
                [
                  "Does sharing move me up the list?",
                  "No. Your number stays the same. We count successful referrals separately.",
                ],
                [
                  "What happens to my information?",
                  "We store your details for early access. Promotional updates are optional.",
                ],
              ].map(([q, a]) => (
                <details key={q}>
                  <summary className="row">
                    {q}
                    <Plus size={17} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
        <section className="wrap blockspace" id="waitlist">
          {previewOnly ? (
            <div className="panel">
              <h2>Early access opens soon</h2>
              <p>
                Registration is currently closed. You can still try all nine
                previews without sharing any details.
              </p>
              <a className="line" href="#automations">
                Explore automations →
              </a>
            </div>
          ) : showForm ? (
            <Waitlist selected={selected} set={set} track={track} />
          ) : (
            <button className="btn" onClick={() => loadForm(true)}>
              Join the waitlist
            </button>
          )}
        </section>
      </main>
      <footer className="wrap row">
        <Logo />
        {contact}
        {["Privacy policy", "Terms of use"].map((x) => (
          <button
            key={x}
            onClick={() => {
              show(x);
              dialog.current?.showModal();
            }}
          >
            {x}
          </button>
        ))}
        <a href="#home">Back to top ↑</a>
      </footer>
      <dialog ref={dialog} className="narrow">
        <button
          className="float-right"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>{legal}</h2>
        {legal === "Privacy policy" ? (
          <>
            <p>
              Relay uses your name, contact details, business information and
              automation interests to manage early access, respond to requests
              and understand demand. Optional details help tailor the pilot.
              Marketing requires separate permission.
            </p>
            <p>
              Registrations and referral links are processed on our hosting
              infrastructure and stored in Supabase. Referral codes link
              registrations without sharing contact details. We keep the
              information while managing early access or until deletion is
              requested, subject to legal obligations. Theme preferences are
              stored locally. We do not use third-party tracking.
            </p>
            {email && (
              <p>
                For access, correction, deletion or withdrawal of consent,
                contact us below.
              </p>
            )}
          </>
        ) : (
          <p>
            Relay is a pre-launch concept. Previews are illustrative and perform
            no real actions. Joining is free and does not guarantee admission,
            pricing or a release date. Submit only accurate business information
            you are authorized to share. Do not include private customer or
            health data. Do not misuse the list or referral links.
          </p>
        )}
        {contact}
      </dialog>
    </div>
  );
}
