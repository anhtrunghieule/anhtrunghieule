// The dragon of the README graph. It leaps out of the lake, glides over the calendar, winds around the
// tallest column (behind it, then in front), snatches the pearl on top, races around the moon and dives.
// Its first scales are the latest active days. Everything is SVG animation, because GitHub does not run
// scripts in a README. Returns the layers for buildReadme to place, empty when there is nothing to hunt.
export function buildDragon(days, { shore, moonX: mx, moonY: my, iso, tall, mirror: flip }) {
  if (!days.some((d) => d.count)) return { defs: "", cells: "", moon: "", lake: "", sky: "", back: "", shadow: "", pearl: "" };
  const T = "#d3d8e0",
    A = "#ff3d1f",
    C = ["#1a1c21", "#3b3f48", "#737a86", "#c9ced6", "#ff3d1f"],
    f = (n) => +n.toFixed(2);
  const cx = (d) => 36 + 32 + d.week * 14 + 5.5,
    cy = (d) => 152 + 20 + d.weekday * 14 + 5.5;
  const active = days.filter((d) => d.count),
    best = active.reduce((a, d) => (d.count > a.count ? d : a));
  const scales = active
      .filter((d) => d !== best)
      .reverse()
      .slice(0, 60)
      .map((d) => C[Math.max(2, d.level)]),
    n = Math.max(34, scales.length),
    gap = 7.5,
    B = 14 + n * gap + 24;

  // --- route: wide, even curves only
  const [px, pz] = iso(best.week + 0.5, best.weekday + 0.5),
    bx = px,
    by = pz - tall - 9,
    pts = [],
    add = (x, y) => pts.push([x, y]);
  // come in from the far side of the pearl, wind once around its tower (behind first, then in front), rise and bite
  const dir = px > 330 ? 1 : -1,
    x0 = dir > 0 ? 84 : 772,
    rx = 40,
    ry = 13,
    lo = 0.22 * tall;
  for (let y = shore + B + 60; y > shore; y -= 30) add(x0, y);
  const [startX] = iso(dir > 0 ? 6 : 47, 3.5),
    endX = px - dir * (rx + 62),
    k = Math.max(2, Math.round(Math.abs(endX - startX) / 88));
  add(x0 + dir * 3, shore - 50);
  const air = [];
  for (let i = 0; i <= k; i++) {
    const w = (startX + ((endX - startX) * i) / k - iso(0, 3.5)[0]) / 13.4,
      d = 3.5 + (i % 2 ? 2.3 : -2.3),
      z = i === k ? lo + 8 : 56 + (i % 2 ? -13 : 13);
    add(...iso(w, d, z));
    air.push(iso(w, d));
  }
  const turn = (q) => {
    const a = Math.PI * (1 + 2 * q);
    return [px + dir * Math.cos(a) * rx, pz - lo - (tall * 0.86 - lo) * q + Math.sin(a) * ry];
  };
  const T0 = pts.length;
  for (let i = 0; i <= 12; i++) add(...turn(i / 12));
  add(px - dir * 31, by + 1);
  add(bx, by);
  const direct = dir > 0 && px > 560;
  if (direct) {
    add(Math.min(822, bx + 34), by - 14);
    add(Math.min(822, bx + 38), by - 52);
    add(790, 136);
  } else if (dir > 0) {
    add(bx + 36, by - 10);
    add((bx + 606) / 2, 172);
    add(604, 150);
  } else {
    add(bx - 34, by - 12);
    add(bx - 26, by - 40);
    add(bx + 30, 164);
    add((bx + 620) / 2 + 20, 163);
    add(606, 148);
  }
  const a0 = direct ? 0.35 : 2.6,
    a1 = direct ? -3.05 : 6.2;
  for (let i = 1; i <= 8; i++) {
    const a = a0 + ((a1 - a0) * i) / 8;
    add(mx + Math.cos(a) * 80, my + Math.sin(a) * 70);
  }
  const dive = direct ? 606 : 774;
  for (let y = 130; y < shore + B + 90; y += 34) add(dive, y);
  const resample = (Q, step) => {
    const c = [0];
    for (let i = 1; i < Q.length; i++) c.push(c[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
    const m = Math.round(c.at(-1) / step),
      o = [];
    let i = 1;
    for (let k = 0; k <= m; k++) {
      const d = (c.at(-1) * k) / m;
      while (i < Q.length - 1 && c[i] < d) i++;
      const u = (d - c[i - 1]) / (c[i] - c[i - 1] || 1);
      o.push([Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * u, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * u]);
    }
    return o;
  };
  let P = [];
  pts.forEach((p, i) => {
    const q = pts[i + 1];
    if (!q) return P.push(p);
    const o = pts[i - 1] ?? p,
      z = pts[i + 2] ?? q;
    for (let k = 0; k < 20; k++) {
      const t = k / 20,
        h = (e) =>
          0.5 *
          (2 * p[e] +
            (q[e] - o[e]) * t +
            (2 * o[e] - 5 * p[e] + 4 * q[e] - z[e]) * t * t +
            (3 * p[e] - o[e] - 3 * q[e] + z[e]) * t ** 3);
      P.push([h(0), h(1)]);
    }
  });
  P = resample(P, 3);
  for (let k = 0; k < 50; k++)
    P = P.map((p, i) =>
      i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4] : p,
    );
  P = resample(P, 2);
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = S.at(-1);
  const nearestS = (x, y) => {
    let b = 0,
      m = 1e9;
    P.forEach((p, i) => {
      const q = Math.hypot(p[0] - x, p[1] - y);
      if (q < m) {
        m = q;
        b = i;
      }
    });
    return S[b];
  };
  // real curves, so the heading turns continuously
  const knots = P.filter((_, i) => i % 7 === 0 || i === P.length - 1),
    route =
      `M${knots[0].map(f).join(" ")}` +
      knots
        .slice(1)
        .map((q, i) => {
          const p = knots[i],
            o = knots[i - 1] ?? p,
            z = knots[i + 2] ?? q;
          return `C${f(p[0] + (q[0] - o[0]) / 6)} ${f(p[1] + (q[1] - o[1]) / 6)} ${f(q[0] - (z[0] - p[0]) / 6)} ${f(q[1] - (z[1] - p[1]) / 6)} ${f(q[0])} ${f(q[1])}`;
        })
        .join("");

  // --- timing: a speed curve without steps, integrated into distance
  const mouth = 19,
    sBite = nearestS(bx, by) - mouth,
    gone = 5,
    ss = (u) => {
      u = Math.min(1, Math.max(0, u));
      return u * u * u * (u * (6 * u - 15) + 10);
    },
    cruise = 215,
    tStop = 0.3,
    tBite = 0.4,
    vMax = 1650,
    tAcc = 0.6;
  const s0 = B - 10,
    c1 = (sBite - s0 - (cruise * tStop) / 2) / cruise,
    c2 = c1 + tStop,
    c3 = c2 + tBite;
  // one even speed up to the bite, a short snap, then full throttle
  const speed = (t) => (t < c1 ? cruise : t < c2 ? cruise * (1 - ss((t - c1) / tStop)) : t < c3 ? 0 : vMax * ss((t - c3) / tAcc));
  const dt_ = 0.0025,
    track = [s0];
  while (track.at(-1) < L - 4 && track.length < 4e4) track.push(track.at(-1) + speed((track.length - 0.5) * dt_) * dt_);
  const tEnd = (track.length - 1) * dt_,
    D = tEnd + gone,
    cut = [0, 0, c2, c3],
    dist = (t) => (t >= tEnd ? L - 2 : track[Math.round(t / dt_)]);
  const times = [];
  const span = (a, b, k) => {
    for (let i = 0; i < k; i++) times.push(a + ((b - a) * i) / k);
  };
  span(0, c1, 1);
  span(c1, c2, 8);
  span(c2, c3, 1);
  span(c3, c3 + tAcc, 20);
  if (tEnd > c3 + tAcc) span(c3 + tAcc, tEnd, 2);
  times.push(tEnd, D);
  const KT = times.map((t) => +(t / D).toFixed(5)).join(";");
  const when = (s) => {
    const i = track.findIndex((q) => q >= s);
    return (i < 0 ? track.length - 1 : i) * dt_;
  };
  const move = (o) =>
    `<animateMotion dur="${f(D)}s" repeatCount="indefinite" rotate="auto" calcMode="linear" keyTimes="${KT}" keyPoints="${times.map((t) => +(Math.max(0, dist(t) - o) / L).toFixed(5)).join(";")}"><mpath href="#route"/></animateMotion>`;
  // attribute animation: [time, value] pairs over one cycle
  const anim = (attr, pairs) => {
    const p = [[0, pairs[0][1]], ...pairs, [D, pairs.at(-1)[1]]];
    return `<animate attributeName="${attr}" dur="${f(D)}s" repeatCount="indefinite" keyTimes="${p.map(([t]) => +(Math.min(D, Math.max(0, t)) / D).toFixed(4)).join(";")}" values="${p.map((q) => q[1]).join(";")}"/>`;
  };

  // While a scale is on the far side of the tower it is drawn by the back layer, otherwise by the front one.
  const far = [nearestS(...turn(0.02)), nearestS(...turn(0.5))];
  const layer = (o, front) => {
    const a = when(far[0] + o) / D,
      b = when(far[1] + o) / D;
    return `<animate attributeName="opacity" calcMode="discrete" dur="${f(D)}s" repeatCount="indefinite" keyTimes="0;${a.toFixed(4)};${b.toFixed(4)}" values="${front ? "1;0;1" : "0;1;0"}"/>`;
  };
  // --- the dragon
  const body = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1),
      w = i < 4 ? 8 + i : 12 * (1 - u) ** 0.7 + 1.6,
      c = scales[i] ?? (i % 2 ? "#5b616c" : "#737a86");
    const fin =
      i % 2 === 0 && i > 1 && u < 0.92
        ? `<path d="M3 ${f(-w / 2 + 0.5)}L-5 ${f(-w / 2 - 5.5 * (1 - u * 0.6))}L-3 ${f(-w / 2 + 0.5)}Z" fill="${T}" fill-opacity=".85"/>`
        : "";
    const leg =
      i === 8 || i === 20
        ? `<path d="M0 ${f(w / 2 - 1)}q3 6-3 9m0 0l-4-1m4 1l-1 4m1-4l4 2" fill="none" stroke="${T}" stroke-width="1.5" stroke-linecap="round"/>`
        : "";
    return `<g data-o="${14 + i * gap}">${move(14 + i * gap)}${leg}${fin}<rect x="-5.2" y="${f(-w / 2)}" width="10.4" height="${f(w)}" rx="${f(Math.min(3, w / 3))}" fill="${c}" stroke="#0d1117" stroke-width=".7"/></g>`;
  }).reverse();
  const tail = `<g data-o="${14 + n * gap}">${move(14 + n * gap)}<path d="M4 0C-4-8-10-8-16-10C-11-4-12-2-18 0C-12 2-11 4-16 10C-10 8-4 8 4 0Z" fill="${T}" fill-opacity=".85"/></g>`;
  const tb = cut[2],
    open = [
      [tb - 0.5, 0],
      [tb - 0.35, 1],
      [tb + 0.08, 1],
      [tb + 0.13, 0],
    ],
    shut = open.map(([t, v]) => [t, 1 - v]);
  const horns = `<g fill="none" stroke="${T}" stroke-linecap="round"><path d="M-7-5C-14-10-19-10-25-15M-15-10.500C-17-14-17-16-16-19M-5-5C-11-13-15-15-19-22" stroke-width="1.7"/><path d="M13 1.500C20 7 20 12 27 13M12 3C15 10 13 13 19 18" stroke-width="1"/></g>`;
  const skull = `M-12 0C-17-5-15-4-20-5C-15 0-17 3-21 6C-14 6-12 6-9 6C-4 8 0 7 3 5`,
    eye = `<circle cx="2" cy="-2.500" r="1.700" fill="${A}"/>`;
  const head = `<g data-o="0">${move(0)}${horns}
<g>${anim("opacity", shut)}<path d="${skull}L15 4.500C17 3 17 0 15-1.500L7-3.500C3-8-6-9-12 0Z" fill="#f0f2f5"/><path d="M15 3.200L4 3.600" stroke="#0d1117"/></g>
<g opacity="0">${anim("opacity", open)}<path d="${skull}L13 11C15 11 15 9 14 8L6 1L17-4C18-6 16-8 14-7.500L7-5.500C3-9-6-9-12 0Z" fill="#f0f2f5"/></g>${eye}
<g opacity="0">${anim("opacity", [
    [tb + 0.07, 0],
    [tb + 0.08, 1],
    [D - gone + 0.1, 1],
    [D - gone + 0.2, 0],
  ])}<circle cx="${mouth}" r="13" fill="${A}" fill-opacity=".25"/><circle cx="${mouth}" cy="1" r="5.500" fill="${A}"/><circle cx="${mouth - 1.5}" cy="-1" r="1.500" fill="#fff" fill-opacity=".8"/></g></g>`;

  // --- the scene reacts
  const cross = (from, to) => {
    for (let i = 1; i < P.length; i++)
      if (S[i] >= from && S[i] <= to && (P[i][1] - shore) * (P[i - 1][1] - shore) <= 0) return [P[i][0], when(S[i])];
  };
  const ring = (x, t, k, big) =>
    `<ellipse class="fx" cx="${f(x)}" cy="${shore + 3}" rx="0" ry="0" fill="none" stroke="${T}" opacity="0">${anim("rx", [
      [t + k, 2],
      [t + k + 1.6, big * (1 - k * 0.4)],
    ])}${anim("ry", [
      [t + k, 0.5],
      [t + k + 1.6, big * 0.17],
    ])}${anim("opacity", [
      [t + k - 0.02, 0],
      [t + k, 0.95],
      [t + k + 1.6, 0],
    ])}</ellipse>`;
  // water thrown up: ballistic drops, a crown of jets and a shock running along the surface
  const rand = (i) => {
    const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const drops = (x, t, m, power) =>
    Array.from({ length: m }, (_, i) => {
      const side = (rand(i + x) - 0.5) * 2,
        h = (24 + rand(i + 50) ** 1.6 * 120) * power,
        T_ = 0.55 + Math.sqrt(h) / 14,
        t0 = t + rand(i + 90) * 0.08,
        k = (v) => ((t0 + T_ * v) / D).toFixed(4),
        w = side * (20 + rand(i + 20) * 95) * power;
      return `<circle class="fx" r="${f(0.9 + rand(i + 70) ** 2 * 2.6)}" fill="${i % 4 ? T : "#fff"}" opacity="0"><animateMotion dur="${f(D)}s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0;.375;.5;.625;1;1" keyTimes="0;${k(0)};${k(0.25)};${k(0.5)};${k(0.75)};${k(1)};1" path="M${f(x + side * 8)} ${shore}Q${f(x + w / 2)} ${f(shore - h * 2)} ${f(x + w)} ${shore}"/>${anim(
        "opacity",
        [
          [t0 - 0.01, 0],
          [t0, 1],
          [t0 + T_ * 0.8, 0.9],
          [t0 + T_, 0],
        ],
      )}</circle>`;
    }).join("");
  const grow = (t, peak, end) =>
    `<animateTransform attributeName="transform" type="scale" dur="${f(D)}s" repeatCount="indefinite" keyTimes="0;${(t / D).toFixed(4)};${((t + 0.07) / D).toFixed(4)};${((t + 0.2) / D).toFixed(4)};${((t + end) / D).toFixed(4)};1" values=".3 0;.3 0;.8 ${f(peak * 0.75)};1 ${peak};1.5 0;1.5 0"/>`;
  const crown = (x, t, size, end) =>
    `<g class="fx" transform="translate(${f(x)} ${shore})"><g opacity="0">${anim("opacity", [
      [t - 0.01, 0],
      [t, 0.95],
      [t + end * 0.6, 0.7],
      [t + end, 0],
    ])}<g>${grow(t, size, end)}<ellipse rx="30" ry="9" fill="#fff" fill-opacity=".5"/><path d="M-9 0C-6-30-7-58-3-84C-2-94 3-94 4-84C7-58 6-30 9 0Z" fill="url(#jet)"/>${[
      -1, 1,
    ]
      .map((q) =>
        [
          [7, 20, 88, 3.6],
          [11, 36, 74, 4.2],
          [15, 54, 58, 3.6],
          [19, 74, 42, 3],
          [23, 92, 26, 2.2],
        ]
          .map(
            ([a, e, h, sw], i) =>
              `<path d="M${q * a * 0.6} 0Q${q * (a + (e - a) * 0.35)} ${-h * 1.45} ${q * (e + (q > 0 ? 4 : 0))} ${f(-h * (q > 0 ? 0.62 : 0.7))}" fill="none" stroke="url(#jet)" stroke-width="${sw}" stroke-linecap="round"/><circle cx="${q * (e + 5)}" cy="${f(-h * 0.56)}" r="${f(1 + (i % 3) * 0.6)}" fill="#fff" fill-opacity=".7"/>`,
          )
          .join(""),
      )
      .join("")}</g></g></g>`;
  const shock = (x, t, w) =>
    `<rect class="fx" y="${shore - 1.5}" height="3" rx="1.500" fill="#fff" opacity="0">${anim("x", [
      [t, f(x)],
      [t + 0.5, f(x - w)],
    ])}${anim("width", [
      [t, 1],
      [t + 0.5, 2 * w],
    ])}${anim("opacity", [
      [t - 0.01, 0],
      [t, 1],
      [t + 0.5, 0],
    ])}</rect>`;
  const [ux, ut] = cross(0, sBite),
    [dx, dt] = cross(sBite, L);
  const splash =
    [0, 0.16, 0.36, 0.6].map((k) => ring(ux, ut, k, 96)).join("") +
    shock(ux, ut, 110) +
    crown(ux, ut, 1, 0.75) +
    drops(ux, ut, 15, 0.9) +
    [0, 0.1, 0.24, 0.42, 0.66].map((k) => ring(dx, dt, k, 170)).join("") +
    shock(dx, dt, 230) +
    crown(dx, dt, 1.55, 0.95) +
    drops(dx, dt, 26, 1.35);
  const tm = when(S[P.findIndex((p, i) => S[i] > sBite + mouth && Math.hypot(p[0] - mx, p[1] - my) < 85)]);
  const glow = `<circle class="fx" cx="${mx}" cy="${my}" r="92" fill="url(#redhalo)" opacity="0">${anim("opacity", [
    [tm - 0.1, 0],
    [tm + 0.1, 1],
    [dt, 0.7],
    [dt + 1.2, 0],
  ])}</circle>`;
  const sink = `<ellipse class="fx" cx="${f(dx)}" cy="${shore + 16}" rx="95" ry="34" fill="url(#redhalo)" opacity="0">${anim(
    "opacity",
    [
      [dt - 0.02, 0],
      [dt + 0.1, 1],
      [dt + 2.2, 0],
    ],
  )}</ellipse>`;
  const bite = `<circle class="fx" cx="${f(bx)}" cy="${f(by)}" fill="none" stroke="${A}" stroke-width="1.5" r="4" opacity="0">${anim(
    "r",
    [
      [tb + 0.08, 4],
      [tb + 0.6, 30],
    ],
  )}${anim("opacity", [
    [tb + 0.07, 0],
    [tb + 0.08, 1],
    [tb + 0.6, 0],
  ])}</circle>`;

  const dragon = tail + body.join("") + head,
    mirror =
      body
        .filter((_, i) => i % 2)
        .join("")
        .replace(/<path [^>]*\/>/g, "")
        .replaceAll('x="-5.2"', 'x="-9"')
        .replaceAll('width="10.4"', 'width="17"') + head;
  const show = (front) => dragon.replace(/<g data-o="([\d.]+)">/g, (_, o) => `<g>${layer(+o, front)}`);
  // shadow on the calendar, growing and shrinking with the part of the body above it
  const w0 = nearestS(...pts[T0 - air.length]),
    w1 = nearestS(...pts[T0 - 1]),
    len = 100,
    shT = [...Array.from({ length: 33 }, (_, i) => ((c3 + 0.5) * i) / 32), D],
    sh = shT.map((t) => {
      const h = Math.min(1, Math.max(0, (dist(t) - w0) / (w1 - w0))),
        l = Math.min(1, Math.max(0, (dist(t) - B + 30 - w0) / (w1 - w0)));
      return `0 ${f(l * len)} ${f((h - l) * len)} ${len * 2}`;
    });
  let G = air.map((p) => p);
  const sm = [];
  G.forEach((p, i) => {
    const q = G[i + 1];
    if (!q) return sm.push(p);
    const o = G[i - 1] ?? p,
      z = G[i + 2] ?? q;
    for (let k = 0; k < 12; k++) {
      const t = k / 12,
        h = (e) =>
          0.5 *
          (2 * p[e] +
            (q[e] - o[e]) * t +
            (2 * o[e] - 5 * p[e] + 4 * q[e] - z[e]) * t * t +
            (3 * p[e] - o[e] - 3 * q[e] + z[e]) * t ** 3);
      sm.push([h(0), h(1)]);
    }
  });
  return {
    defs: `<clipPath id="above"><rect width="846" height="${shore}"/></clipPath><linearGradient id="jet" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-96"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".55" stop-color="${T}" stop-opacity=".5"/><stop offset="1" stop-color="${T}" stop-opacity=".12"/></linearGradient><radialGradient id="redhalo"><stop offset=".3" stop-color="${A}" stop-opacity=".5"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient><path id="route" d="${route}"/>`,
    cells: "",
    moon: glow,
    shadow: `<path class="fx" d="M${sm.map((p) => p.map(f).join(" ")).join("L")}" pathLength="${len}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="7" stroke-linecap="butt" stroke-dasharray="0 400"><animate attributeName="stroke-dasharray" dur="${f(D)}s" repeatCount="indefinite" keyTimes="${shT.map((t) => +(t / D).toFixed(4)).join(";")}" values="${sh.join(";")}"/></path>`,
    back: `<g class="fx">${show(false)}</g>`,
    pearl: `<g transform="translate(${f(bx)} ${f(by)})"><g>${anim("opacity", [
      [tb + 0.07, 1],
      [tb + 0.08, 0],
      [D - 1.6, 0],
      [D - 0.6, 1],
    ])}<circle class="glow" r="13" fill="${A}" fill-opacity=".28"/><circle r="5.500" fill="${A}"/><circle cx="-1.500" cy="-2" r="1.600" fill="#fff" fill-opacity=".8"/></g></g>`,
    lake: `<g clip-path="url(#below)">${sink}<g clip-path="url(#mirrored)"><g class="fx" opacity=".32" transform="matrix(1 0 0 ${-flip} 0 ${f(shore * (1 + flip))})">${mirror}</g></g></g>`,
    sky: `${bite}<g clip-path="url(#above)"><g class="fx">${show(true)}</g></g>${splash}`,
  };
}
