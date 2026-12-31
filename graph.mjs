import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { buildDragon } from "./dragon.mjs";

// "Moonlight": black, silver and one vermilion accent.
const LEVEL_COLORS = ["#1a1c21", "#3b3f48", "#737a86", "#c9ced6", "#ff3d1f"];
const TEXT = "#d3d8e0",
  MUTED = "#9aa1ad",
  ACCENT = "#ff3d1f",
  GLOW = "#1b1f27";
const BACKGROUND = "#0d1117"; // GitHub dark
const STAR_COLORS = ["#9aa1ad", "#c9ced6", "#c9ced6", "#d3d8e0", "#ff3d1f"]; // by level
const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
const STEP = 14,
  CELL = 11,
  LEFT = 32,
  TOP = 20;

const formatDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

function longestStreak(days) {
  let run = [],
    longest = [];
  for (const day of days) {
    run = day.count ? [...run, day] : [];
    if (run.length > longest.length) longest = run;
  }
  return longest;
}

export function getStats(days) {
  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a));
  const longest = longestStreak(days);
  // Today may still be empty: that does not break the streak until the day is over.
  const past = days.at(-1).count ? days : days.slice(0, -1);
  const current = past.slice(past.findLastIndex((d) => !d.count) + 1);
  const range = (r) =>
    [...new Set([r[0], r.at(-1)].filter(Boolean).map((d) => formatDate(d.date)))].join(" – ") || "No streak yet";
  return [
    {
      label: "Busiest day",
      value: busiest.count,
      unit: plural(busiest.count, "contribution").split(" ")[1],
      when: busiest.count ? formatDate(busiest.date) : "–",
    },
    { label: "Longest streak", value: longest.length, unit: plural(longest.length, "day").split(" ")[1], when: range(longest) },
    { label: "Current streak", value: current.length, unit: plural(current.length, "day").split(" ")[1], when: range(current) },
  ];
}

// Same number for the same day, so the sky does not reshuffle at every update.
const random = (seed) => {
  const v = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

// Every day is a star: faint when empty, brighter with more contributions. The longest streak is a constellation of at most 24 stars:
// `link` is the position along it from 0 to 1, or null for a loose star.
export function getStars(days) {
  const longest = longestStreak(days);
  const chain = longest.filter((_, i) => i % Math.ceil(longest.length / 24) === 0);
  return days.map((d) => {
    const seed = (Date.parse(d.date) / 864e5) % 1000,
      k = chain.indexOf(d);
    const link = k < 0 ? null : k / Math.max(1, chain.length - 1);
    const y = random(seed + 0.5);
    return {
      x: random(seed),
      level: d.level,
      color: STAR_COLORS[d.level],
      link,
      y: link === null ? y : 0.5 + 0.35 * Math.sin(link * 5) + (y - 0.5) * 0.3, // a gentle curve, not a zigzag
    };
  });
}

function getMonths(weeks) {
  const starts = weeks
    .map((w, week) => ({ week, date: w.contributionDays[0].date }))
    .filter(({ week, date }, i, all) => !i || date.slice(0, 7) !== all[i - 1].date.slice(0, 7))
    .map(({ week, date }) => ({ week, name: formatDate(date).split(" ")[0] }));
  // Drop a label that would run into the next one.
  return starts.filter((m, i) => !starts[i + 1] || starts[i + 1].week - m.week > 2);
}

// A small moon: 0 new, 1 crescent, 2 half, 3 gibbous, 4 blood moon.
function moonPhase(phase, x, y, r) {
  if (phase === 4)
    return `<circle class="glow" cx="${x}" cy="${y}" r="${r * 1.8}" fill="${ACCENT}" fill-opacity=".28"/><circle cx="${x}" cy="${y}" r="${r}" fill="${ACCENT}"/>`;
  const disc = `<circle cx="${x}" cy="${y}" r="${r}" fill="#0f1217" stroke="#4a505b"/>`;
  if (!phase) return disc;
  const terminator = phase === 2 ? 0.01 : r * 0.55;
  return `${disc}<path d="M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}A${terminator} ${r} 0 0 ${phase === 3 ? 1 : 0} ${x} ${y - r}" fill="${TEXT}"/>`;
}

// README image: the year as a 3D calendar over a lake, with the last 12 months as moons on the water.
function buildReadme({ days, stats, stars, title, monthLabels }) {
  const W = 846,
    H = 534,
    shore = 364,
    moonRow = shore + 102,
    mirror = 0.32,
    moonX = 690,
    moonY = 88;

  const totals = new Map();
  for (const d of days) totals.set(d.date.slice(0, 7), (totals.get(d.date.slice(0, 7)) ?? 0) + d.count);
  const recent = [...totals].slice(-12),
    best = Math.max(1, ...recent.map(([, total]) => total));
  const moons = recent.map(([month, total], i) => ({
    name: formatDate(`${month}-01`).split(" ")[0],
    total,
    x: 52 + Math.round((i * (W - 104)) / 11),
    phase: !total ? 0 : total === best ? 4 : Math.min(3, Math.ceil((total / best) * 3)),
  }));

  // Isometric calendar: one step per week, one per weekday, and height for contributions.
  const O = [98, 202],
    A = [13.4, 1.7],
    Bv = [-7.2, 6.3],
    TALL = 88,
    most = Math.max(1, ...days.map((d) => d.count));
  const iso = (w, d, z = 0) => [O[0] + w * A[0] + d * Bv[0], O[1] + w * A[1] + d * Bv[1] - z];
  const poly = (...p) => `M${p.map((v) => v.map((n) => n.toFixed(1)).join(" ")).join("L")}Z`;
  const tint = (hex, k) =>
    `#${[1, 3, 5]
      .map((i) =>
        Math.round(parseInt(hex.slice(i, i + 2), 16) * k)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  const weeks = days.at(-1).week + 1,
    e = 0.09;
  const slab = `<path d="${poly(iso(0, 7), iso(weeks, 7), iso(weeks, 7, -7), iso(0, 7, -7))}" fill="#0f1115"/><path d="${poly(iso(weeks, 0), iso(weeks, 7), iso(weeks, 7, -7), iso(weeks, 0, -7))}" fill="#0b0c0f"/><path d="${poly(iso(0, 0), iso(weeks, 0), iso(weeks, 7), iso(0, 7))}" fill="#121419" stroke="#3b3f48" stroke-opacity=".5" stroke-width=".7"/><path d="${days.map((d) => poly(iso(d.week + e, d.weekday + e), iso(d.week + 1 - e, d.weekday + e), iso(d.week + 1 - e, d.weekday + 1 - e), iso(d.week + e, d.weekday + 1 - e))).join("")}" fill="#1f2228"/>`;
  const towers = days
    .filter((d) => d.count)
    .map((d) => {
      const w = d.week,
        y = d.weekday,
        z = 3 + (d.count / most) * TALL,
        c = LEVEL_COLORS[d.level];
      return `<path d="${poly(iso(w + e, y + 1 - e), iso(w + 1 - e, y + 1 - e), iso(w + 1 - e, y + 1 - e, z), iso(w + e, y + 1 - e, z))}" fill="${tint(c, 0.62)}"/><path d="${poly(iso(w + 1 - e, y + e), iso(w + 1 - e, y + 1 - e), iso(w + 1 - e, y + 1 - e, z), iso(w + 1 - e, y + e, z))}" fill="${tint(c, 0.8)}"/><path d="${poly(iso(w + e, y + e, z), iso(w + 1 - e, y + e, z), iso(w + 1 - e, y + 1 - e, z), iso(w + e, y + 1 - e, z))}" fill="${c}"><title>${d.count} on ${formatDate(d.date)}</title></path>`;
    })
    .join("\n");
  const names =
    monthLabels
      .map((m) => {
        const [x, y] = iso(m.week, 7);
        return `<text x="${x.toFixed(1)}" y="${(y + 21).toFixed(1)}" fill="${MUTED}" font-size="10.5">${m.name}</text>`;
      })
      .join("") +
    ["Mon", "Wed", "Fri"]
      .map((n, i) => {
        const [x, y] = iso(0, i * 2 + 1.5);
        return `<text x="${(x - 9).toFixed(1)}" y="${(y + 3).toFixed(1)}" fill="${MUTED}" font-size="10" text-anchor="end">${n}</text>`;
      })
      .join("");
  const dragon = buildDragon(days, { shore, moonX, moonY, iso, tall: TALL + 3, mirror });

  const sky = stars
    .map((s) => ({ ...s, x: s.x * W, y: s.y * shore }))
    .filter(
      ({ x, y }) =>
        y < shore - 6 &&
        Math.hypot(x - moonX, y - moonY) > 54 &&
        !(x < 570 && y > 18 && y < 146) &&
        !(y > 190 && y < 330) &&
        !(x < 190 && y > 300),
    );
  const glint = (x, y, length, opacity) =>
    `<path d="M${(x - length / 2).toFixed(1)} ${y.toFixed(1)}h${length.toFixed(1)}" stroke-opacity="${opacity.toFixed(2)}"/>`;
  const water = [
    // Ripples over the lake, longer and brighter toward the viewer. They stop above the month names.
    ...Array.from({ length: 70 }, (_, i) => {
      const near = random(i) ** 1.4;
      return glint(random(i + 100) * W, shore + 5 + near * 112, 14 + near * 60 * random(i + 200), 0.1 + near * 0.16);
    }),
    // The moon's path on the water.
    ...Array.from({ length: 34 }, (_, i) => {
      const near = i / 33;
      return glint(
        moonX + (random(i + 300) - 0.5) * (24 + near * 90),
        shore + 4 + near * 70,
        8 + random(i + 400) * (18 + near * 34),
        0.75 - near * 0.4,
      );
    }),
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" fill="${TEXT}" font-size="11" role="img" aria-label="${title}. ${stats.map((s) => `${s.label}: ${s.value} ${s.unit}, ${s.when}`).join(". ")}. Per month: ${moons.map((m) => `${m.name} ${m.total}`).join(", ")}">
<style>
.s0,.s1,.s2{animation:twinkle 3s ease-in-out infinite alternate}.s1{animation-duration:4.3s}.s2{animation-duration:5.9s}
@keyframes twinkle{to{opacity:.3}}
.glow{animation:glow 2.6s ease-in-out infinite alternate}@keyframes glow{to{fill-opacity:.06}}
.glint{animation:glint 2.6s ease-in-out infinite alternate}@keyframes glint{to{opacity:.15}}
.meteor{opacity:0;animation:meteor 13s linear 2s infinite}
@keyframes meteor{0%{opacity:0;transform:translate(0,0)}1.5%{opacity:1}6%{opacity:0;transform:translate(-300px,120px)}100%{opacity:0;transform:translate(-300px,120px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.fx{display:none}}
</style>
<defs>
${dragon.defs}
<radialGradient id="sky" cx=".8" cy=".15" r=".8"><stop stop-color="${GLOW}"/><stop offset="1" stop-color="${BACKGROUND}"/></radialGradient>
<radialGradient id="halo"><stop offset=".45" stop-color="${TEXT}" stop-opacity=".22"/><stop offset="1" stop-color="${TEXT}" stop-opacity="0"/></radialGradient>
<linearGradient id="rim" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#737a86"/><stop offset="1" stop-color="#1a1c21"/></linearGradient>
<linearGradient id="trail" x1="0" y1="1" x2="1" y2="0"><stop stop-color="${TEXT}"/><stop offset="1" stop-color="${TEXT}" stop-opacity="0"/></linearGradient>
<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1c222b"/><stop offset=".55" stop-color="#11151b"/><stop offset="1" stop-color="#0b0e13"/></linearGradient>
<clipPath id="mirrored"><rect y="${shore}" width="${W}" height="${moonRow - 16 - shore}"/></clipPath>
<clipPath id="below"><rect y="${shore}" width="${W}" height="${H - shore}"/></clipPath>
<filter id="ripple" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="${shore}" width="${W}" height="${H - shore}"><feTurbulence type="fractalNoise" baseFrequency=".01 .11" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="A"/></filter>
</defs>
<rect width="100%" height="100%" rx="8" fill="url(#sky)"/>
${[0, 1, 2]
  .map(
    (k) =>
      `<g class="s${k}">${sky
        .filter((_, i) => i % 3 === k)
        .map(
          (s, i) =>
            `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${(0.5 + (i % 5) * 0.14 + s.level * 0.15).toFixed(1)}" fill="${s.color}"/>`,
        )
        .join("")}</g>`,
  )
  .join("")}
<g class="meteor"><path d="M${W - 40} 24l70-28" stroke="url(#trail)" stroke-width="1.6" stroke-linecap="round"/></g>
${dragon.moon}<circle cx="${moonX}" cy="${moonY}" r="92" fill="url(#halo)"/><circle cx="${moonX}" cy="${moonY}" r="46" fill="url(#rim)"/><circle cx="${moonX - 3}" cy="${moonY + 2}" r="45" fill="#0f1217"/>
<text x="36" y="38" font-size="15">${title}</text>
${stats.map((s, i) => `<g transform="translate(${36 + i * 175} 70)"><text font-size="12" fill="${MUTED}">${s.label}</text><text y="32" font-size="30" font-weight="700">${s.value} <tspan font-size="14" font-weight="400">${s.unit}</tspan></text><text y="52" font-size="12" fill="${MUTED}">${s.when}</text></g>`).join("\n")}
<path d="M0 ${shore}H${W}V${H - 8}a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8Z" fill="url(#lake)"/>
<ellipse cx="${moonX}" cy="${shore}" rx="190" ry="90" fill="url(#halo)" clip-path="url(#below)"/>
<g stroke="${TEXT}" stroke-width="1.2" stroke-linecap="round">${[0, 1, 2, 3, 4].map((k) => `<g class="glint" style="animation-delay:-${k * 1.04}s">${water.filter((_, i) => i % 5 === k).join("")}</g>`).join("")}</g>
<path d="M0 ${shore}H${W}" stroke="${TEXT}" stroke-opacity=".35"/>
<g id="slab">${slab}</g>${names}${dragon.shadow}
${dragon.back}
<g id="towers">${towers}</g>
${dragon.pearl}
<g transform="translate(232 ${shore - 26})" fill="${MUTED}" font-size="10"><text x="-6" y="9" text-anchor="end">Less</text>${LEVEL_COLORS.map((c, i) => `<rect x="${i * 14}" width="11" height="11" rx="2" fill="${c}"/>`).join("")}<text x="74" y="9">More</text></g>
${dragon.sky}
${dragon.lake}
<g filter="url(#ripple)">
<g clip-path="url(#mirrored)"><g opacity=".65" transform="matrix(1 0 0 ${-mirror} 0 ${shore * (1 + mirror)})"><use href="#slab"/><use href="#towers"/></g></g>
${moons.map((m) => `<g opacity="${m.phase ? 0.5 : 0.35}" transform="matrix(1 0 0 -.8 0 ${(moonRow + 10) * 1.8})">${moonPhase(m.phase, m.x, moonRow, 9)}</g>`).join("")}
</g>
${moons.map((m) => `${moonPhase(m.phase, m.x, moonRow, 9)}<text x="${m.x}" y="${moonRow + 41}" font-size="12" text-anchor="middle" fill="${m.total ? TEXT : MUTED}">${m.name}</text>${m.total ? `<text x="${m.x}" y="${moonRow + 55}" text-anchor="middle" fill="${MUTED}">${m.total}</text>` : ""}`).join("\n")}
</svg>
`;
}

export function build({ totalContributions, weeks }, template) {
  const days = weeks.flatMap((w, week) =>
    w.contributionDays.map((d) => ({
      week,
      weekday: d.weekday,
      date: d.date,
      count: d.contributionCount,
      level: LEVELS.indexOf(d.contributionLevel),
    })),
  );
  const stats = getStats(days),
    stars = getStars(days),
    months = getMonths(weeks);
  const title = `${plural(totalContributions, "contribution")} in the last year`;
  const width = LEFT + weeks.length * STEP,
    height = TOP + 7 * STEP;

  const grid = [
    ...months.map((m) => `<text x="${LEFT + m.week * STEP}" y="12">${m.name}</text>`),
    ...["Mon", "Wed", "Fri"].map((name, i) => `<text x="0" y="${TOP + (i * 2 + 1) * STEP + 9}">${name}</text>`),
    ...days.map(
      (d) =>
        `<rect x="${LEFT + d.week * STEP}" y="${TOP + d.weekday * STEP}" width="${CELL}" height="${CELL}" rx="2" fill="${LEVEL_COLORS[d.level]}"><title>${plural(d.count, "contribution")} on ${formatDate(d.date)}</title></rect>`,
    ),
  ].join("\n");

  const readme = buildReadme({ days, stats, stars, title, monthLabels: months });
  const page = template
    .replace("{{TITLE}}", title)
    .replace("{{GRID}}", `<svg viewBox="0 0 ${width} ${height}" font-size="10" role="img" aria-label="${title}">${grid}</svg>`)
    .replace(
      "{{STATS}}",
      stats
        .map(
          (s) =>
            `<div class="stat"><span>${s.label}</span><p><strong>${s.value}</strong> ${s.unit}</p><span>${s.when}</span></div>`,
        )
        .join("\n"),
    )
    .replace("{{DATA}}", JSON.stringify({ days, stars, months, weeks: weeks.length, colors: LEVEL_COLORS }));
  return { readme, page };
}

async function fetchCalendar(login, token) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      query: `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{
        totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`,
      variables: { login },
    }),
  });
  const body = await res.json();
  if (!body.data?.user) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(body)}`);
  return body.data.user.contributionsCollection.contributionCalendar;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY_OWNER, GITHUB_TOKEN } = process.env;
  const calendar = await fetchCalendar(GITHUB_REPOSITORY_OWNER, GITHUB_TOKEN);
  const { readme, page } = build(calendar, readFileSync("template.html", "utf8"));
  writeFileSync("graph.svg", readme);
  mkdirSync("site", { recursive: true });
  writeFileSync("site/index.html", page);
}
