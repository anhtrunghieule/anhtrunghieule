import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDragon } from "./dragon.mjs";
import { build, getStars, getStats } from "./graph.mjs";

const stats = (...counts) =>
  getStats(counts.map((count, i) => ({ count, date: `2026-12-${String(i + 1).padStart(2, "0")}` })))
    .map((s) => `${s.value} ${s.unit}, ${s.when}`);

test("busiest day, longest streak and current streak", () => {
  assert.deepEqual(stats(1, 9, 2, 0, 1, 1), ["9 contributions, Dec 2", "3 days, Dec 1 – Dec 3", "2 days, Dec 5 – Dec 6"]);
});
test("an empty today keeps the streak, an empty yesterday ends it", () => {
  assert.equal(stats(0, 1, 1, 0)[2], "2 days, Dec 2 – Dec 3");
  assert.equal(stats(0, 1)[2], "1 day, Dec 2");
  assert.equal(stats(1, 1, 0, 0)[2], "0 days, No streak yet");
});
test("a year without contributions", () => {
  assert.deepEqual(stats(0, 0), ["0 contributions, –", "0 days, No streak yet", "0 days, No streak yet"]);
});
test("one star per day, with the longest streak linked in order", () => {
  const days = [1, 0, 2, 3, 1].map((count, i) => ({ count, level: 1, date: `2026-12-0${i + 1}` }));
  assert.deepEqual(getStars(days).map((s) => s.link), [null, null, 0, 0.5, 1]);
  assert.ok(getStars(days.map((d) => ({ ...d, count: 0 }))).every((s) => s.link === null));
  const year = Array.from({ length: 365 }, (_, i) => ({ count: 1, level: 1, date: new Date(i * 864e5).toISOString().slice(0, 10) }));
  assert.ok(getStars(year).filter((s) => s.link !== null).length <= 24);
});
test("the README image works on the first of a month, in any month and with no activity", () => {
  for (const [end, count] of [["2027-01-01", 3], ["2027-03-31", 0], ["2027-02-28", 1200]]) {
    const days = Array.from({ length: 366 }, (_, i) => {
      const date = new Date(Date.parse(end) - (365 - i) * 864e5);
      return { date: date.toISOString().slice(0, 10), weekday: date.getUTCDay(), contributionCount: i % 3 ? count : 0, contributionLevel: i % 3 && count ? "FOURTH_QUARTILE" : "NONE" };
    });
    const weeks = [{ contributionDays: days.slice(0, 3) }];
    for (let i = 3; i < days.length; i += 7) weeks.push({ contributionDays: days.slice(i, i + 7) });
    assert.doesNotMatch(build({ totalContributions: 1, weeks }, "").readme, /NaN|undefined|Infinity/);
  }
});
test("the dragon hunts the busiest day, wherever it is, and stays away from an empty year", () => {
  const iso = (w, d, z = 0) => [98 + w * 13.4 - d * 7.2, 202 + w * 1.7 + d * 6.3 - z];
  const place = { shore: 364, moonX: 690, moonY: 88, iso, tall: 91, mirror: 0.32 };
  const year = (busiest) => Array.from({ length: 369 }, (_, i) => ({ week: Math.floor(i / 7), weekday: i % 7, count: i === busiest ? 9 : i % 5 ? 0 : 1, level: 1 }));
  for (const busiest of [0, 60, 110, 180, 260, 368]) {
    const layers = Object.values(buildDragon(year(busiest), place)).join("");
    assert.doesNotMatch(layers, /NaN|undefined|Infinity/);
    // Browsers drop an animation whose key times are not sorted from 0 to 1.
    for (const [tag, times] of layers.matchAll(/<animate[^>]*keyTimes="([^"]+)"[^>]*>/g)) {
      const t = times.split(";").map(Number);
      assert.ok(t[0] === 0 && t.at(-1) <= 1 && t.every((v, i) => !i || v >= t[i - 1]), times);
      if (!tag.includes("discrete")) assert.equal(t.at(-1), 1);
    }
  }
  assert.equal(Object.values(buildDragon(year().map((d) => ({ ...d, count: 0 })), place)).join(""), "");
});
