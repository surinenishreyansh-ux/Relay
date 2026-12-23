import {
  Phone,
  Users,
  Headset,
  CalendarDays,
  Mail,
  Magnet,
  MessageCircle,
  Send,
  Share2,
  Blocks,
} from "lucide-react";
export const mark =
  "M1 26 12 6Q13 4 16 4H23L10 28H2Q0 28 1 26ZM15 28 26 8Q27 6 29 6H35L24 26Q23 28 21 28Z";
export function Logo() {
  return (
    <a className="logo" href="#home">
      <svg width="39" height="36" viewBox="0 0 36 32">
        <path fill="currentColor" d={mark} />
        <circle cx="31" cy="24" r="4" fill="#ff702e" />
      </svg>
      Relay
    </a>
  );
}
function WA() {
  return (
    <svg viewBox="0 0 48 48" width="1em" height="1em">
      <path fill="currentColor" d="M3 46l3-11A21 21 0 1 1 14 43Z" />
      <path
        fill="white"
        d="M15 12c-9 6 6 25 16 23 3-1 5-5 4-6l-6-3c-2 0-2 4-4 3-3-1-6-4-7-6-1-2 3-3 2-5l-2-5q-1-2-3-1"
      />
    </svg>
  );
}
const icons = [
  WA,
  Phone,
  Mail,
  Magnet,
  Headset,
  CalendarDays,
  Send,
  Share2,
  Blocks,
];
export function Icon({ i }: { i: number }) {
  const I = icons[i - 4];
  return (
    <span className={"icon c" + i}>
      <I size="1em" strokeWidth={2} />
    </span>
  );
}
function Gmail() {
  return (
    <g strokeWidth="9" fill="none" strokeLinejoin="round">
      <path stroke="#4285f4" d="M-19 16V-12" />
      <path stroke="#34a853" d="M19 16V-12" />
      <path stroke="#ea4335" d="M-21-13 0 2 21-13" />
      <path stroke="#fbbc04" d="M19-5V-14" />
    </g>
  );
}
function Calendar() {
  return (
    <g>
      <rect
        x="-19"
        y="-20"
        width="38"
        height="40"
        rx="5"
        fill="#fff"
        stroke="#4285f4"
        strokeWidth="5"
      />
      <path fill="#4285f4" d="M-19-21H19V-11H-19Z" />
      <path stroke="#34a853" strokeWidth="5" d="M-18 20H12" />
      <path stroke="#fbbc04" strokeWidth="5" d="M19-11V14" />
      <path fill="#ea4335" d="M10 23V11H22Z" />
      <text x="-13" y="12" fontSize="22" fontWeight="700" fill="#4285f4">
        31
      </text>
    </g>
  );
}
export function Network({ select }: { select: (i: number) => void }) {
  const tiles: [number, number, number, string][] = [
    [139, 105, 4, "WhatsApp"],
    [463, 91, 6, "Email"],
    [557, 246, 5, "Voice"],
    [460, 403, 9, "Bookings"],
    [134, 389, 7, "Leads"],
    [51, 237, 8, "Support"],
  ];
  return (
    <div className="network">
      <svg viewBox="0 0 610 500" aria-label="Interactive automation examples">
        <defs>
          <filter id="shadow" x="-60%" y="-60%" width="220%" height="260%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="10"
              floodColor="#154937"
              floodOpacity=".17"
            />
          </filter>
          <linearGradient id="white" x2=".3" y2="1">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#f8faf9" />
          </linearGradient>
          <linearGradient id="edge">
            <stop stopColor="#e0e7e3" />
            <stop offset=".48" stopColor="#fbfdfc" />
            <stop offset=".55" stopColor="#d6dfda" />
            <stop offset="1" stopColor="#edf1ee" />
          </linearGradient>
          <linearGradient id="green" x2=".7" y2="1">
            <stop stopColor="#218165" />
            <stop offset=".55" stopColor="#09543e" />
            <stop offset="1" stopColor="#003728" />
          </linearGradient>
          <path
            id="tile"
            d="M-96-14 -24-57Q0-71 24-57L96-14Q119 0 96 14L24 57Q0 71-24 57L-96 14Q-119 0-96-14Z"
          />
        </defs>
        <g stroke="#88ae9e" strokeWidth="1.6" fill="none" strokeDasharray="5 5">
          <path d="M139 118V154Q139 166 151 173L460 364V400M463 109V155Q463 166 451 174L146 357Q134 364 134 377V389M51 249L129 295Q140 301 151 295L275 222M557 255L485 297Q474 303 463 297L340 223" />
        </g>
        {[
          [184, 193],
          [407, 200],
          [172, 283],
          [426, 275],
          [213, 317],
          [398, 326],
        ].map(([x, y], j) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="6"
            stroke="white"
            strokeWidth="2"
            fill={j % 3 === 1 ? "#13825f" : "#ff7633"}
          />
        ))}
        <g transform="translate(305 226) scale(1.16)" filter="url(#shadow)">
          {[55, 33].map((y) => (
            <g key={y}>
              <use href="#tile" y={y + 6} fill="#a2c6b2" opacity=".62" />
              <use
                href="#tile"
                y={y}
                fill="#d9efe2"
                fillOpacity=".85"
                stroke="white"
                strokeWidth="2"
              />
            </g>
          ))}
          {[16, 12, 8, 4].map((y) => (
            <use key={y} href="#tile" y={y} fill="#013b2c" />
          ))}
          <use
            href="#tile"
            fill="url(#green)"
            stroke="#38866b"
            strokeWidth="1.4"
          />
          <g transform="matrix(2.1 1.19 -2.1 1.19 -4 -41)">
            <path d={mark} fill="white" />
            <circle cx="31" cy="24" r="4" fill="#ff7733" />
          </g>
        </g>
        {tiles.map(([x, y, i, label]) => (
          <g key={i} transform={"translate(" + x + " " + y + ")"}>
            <g
              className="tile"
              role="button"
              tabIndex={0}
              aria-label={"Preview " + label}
              onKeyDown={(e) => {
                if (e.key === "Enter") select(i);
              }}
              onClick={() => select(i)}
            >
              <g filter="url(#shadow)" transform="scale(.61 .66)">
                {[17, 12, 8, 4].map((n) => (
                  <use key={n} href="#tile" y={n} fill="url(#edge)" />
                ))}
                <use
                  href="#tile"
                  fill="url(#white)"
                  stroke="#fff"
                  strokeWidth="2"
                />
              </g>
              <g transform="translate(0 -2) scale(1 .82) rotate(-18)">
                {i === 4 ? (
                  <g transform="translate(-29 -29) scale(1.2)" color="#19c762">
                    <WAHero />
                  </g>
                ) : i === 6 ? (
                  <Gmail />
                ) : i === 9 ? (
                  <Calendar />
                ) : i === 7 ? (
                  <Users
                    x="-24"
                    y="-24"
                    size="48"
                    color="#8964ed"
                    fill="#8964ed"
                  />
                ) : i === 8 ? (
                  <Headset
                    x="-23"
                    y="-23"
                    size="46"
                    strokeWidth="3.5"
                    color="#ff7936"
                  />
                ) : (
                  <Phone
                    x="-22"
                    y="-22"
                    size="44"
                    color="#4285ef"
                    fill="#4285ef"
                  />
                )}
              </g>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
function WAHero() {
  return (
    <g style={{ fontSize: 48 }}>
      <WA />
    </g>
  );
}
