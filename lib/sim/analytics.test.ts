import { test } from "node:test";
import assert from "node:assert/strict";
import { CITIES, cityName } from "../analytics/cities";
import { buildAnalytics } from "./analytics";
import { hourBlock, lengths, personas, type Persona } from "./personas";

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const near = (value: number, target: number) => assert.ok(Math.abs(value - target) <= target * .15,
  value + " should be within 15% of " + target);

for (const p of Object.values<Persona>(personas)) {
  test(p.code + " reproducible analytics and audience", () => {
    const data = buildAnalytics(p, p.code, "2026-03-24");
    const { clips, samples, results } = data;
    assert.deepEqual(buildAnalytics(p, p.code, "2026-03-24"), data);
    const ids = new Set(clips.map(({ submission }) => submission.id));
    assert.equal(ids.size, 40);
    assert.equal(samples.length, 150);
    assert.ok(samples.every((sample) => ["positive", "neutral", "negative"].includes(sample.sentiment)));
    assert.ok(samples.every((sample) => ids.has(sample.submission_id)));
    assert.equal(new Set(results.map((row) => row.day)).size, 24);
    const baseline = results.filter((r) => r.is_baseline);
    assert.equal(baseline.length, 14);
    near(mean(results.slice(14).map((r) => r.value)) / mean(baseline.map((r) => r.value)) - 1, p.lift);
    for (const { submission: s, metric: m, audience: a } of clips) {
      assert.equal(s.id, m.submission_id);
      assert.equal(s.id, a.submission_id);
      assert.ok(Math.abs(m.avg_watch_s / s.length_s - m.completion_rate) < .00001);
      // Only the retention series uses percentage points. Other rates are fractions.
      const fractions = [m.completion_rate, m.skip_rate, ...Object.values(a.age), ...Object.values(a.gender),
        ...Object.values(a.traffic), ...a.cities.map((city) => city.share)];
      assert.ok(fractions.every((value) => Number.isFinite(value) && value >= 0 && value <= 1));
      assert.equal(a.retention.length, s.length_s + 1);
      assert.equal(a.retention[0], 100);
      assert.equal(a.retention[3], Math.round(100 - m.skip_rate * 100));
      assert.ok(a.retention.every((v, i) => !i || (v >= 0 && v <= a.retention[i - 1])));
      for (const split of [a.gender, a.age, a.traffic]) {
        assert.ok(Math.abs(Object.values(split).reduce((x, y) => x + y, 0) - 1) < 1e-8);
      }
      assert.equal(a.cities.length, 8);
      assert.equal(Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", timeZone: "Europe/Bucharest" })
        .format(new Date(s.posted_at))), s.posted_hour);
    }
    type Clip = typeof clips[number];
    function rank(by: (s: Clip["submission"]) => string | number, value: (m: Clip["metric"]) => number) {
      const groups = new Map<string | number, number[]>();
      for (const { submission, metric } of clips) {
        const key = by(submission);
        groups.set(key, [...(groups.get(key) ?? []), value(metric)]);
      }
      return [...groups].sort((a, b) => mean(b[1]) - mean(a[1]));
    }
    const moments = rank((s) => s.moment_type, (m) => m.completion_rate);
    const hooks = rank((s) => s.hook_type, (m) => m.skip_rate);
    const buckets = rank((s) => lengths.findIndex(([lo, hi]) => s.length_s >= lo && s.length_s <= hi),
      (m) => m.completion_rate);
    const engagement = (m: Clip["metric"]) => (m.likes + m.shares + m.saves + m.comments) / m.views;
    const platforms = rank((s) => s.platform, engagement);
    const hours = rank((s) => hourBlock(s.posted_hour), engagement);
    assert.deepEqual([moments, hooks, buckets, platforms, hours].map((g) => g.length), [6, 5, 4, 3, 4]);
    assert.equal([...moments, ...hooks, ...buckets, ...hours, ...platforms].filter(([, g]) => g.length < 5).length, 1);
    assert.deepEqual(moments.slice(0, 2).map(([m]) => m), p.best);
    assert.equal(moments[5][0], p.worst);
    assert.equal(hooks[4][0], p.hook);
    assert.equal(buckets[0][0], p.length);
    assert.equal(platforms[0][0], p.platforms[0]);
    assert.equal(hours[0][0], p.hour);
    near(mean(moments[0][1]), p.completion[0]);
    near(mean(moments[5][1]), p.completion[1]);
    near(mean(hooks[4][1]), p.skip[0]);
    near(mean(hooks[0][1]), p.skip[1]);
    for (const field of ["sends", "shares", "follows"] as const) {
      near(mean(clips.map(({ metric }) => metric[field] / metric.views)), p[field]);
    }
  });
}

test("v1.4 every audience city has a unique position on the artist map", () => {
  for (const p of Object.values<Persona>(personas)) {
    const positions = new Set<string>();
    for (const [name] of p.cities) {
      const city = CITIES.find((entry) => entry.name === cityName(name));
      if (!city) throw new Error("Missing map coordinates for " + name);
      assert.ok(Number.isFinite(city.lat) && Number.isFinite(city.lng));
      positions.add(city.lat + "," + city.lng);
    }
    assert.equal(positions.size, 8);
  }
});

test("v1.4 city shares stay fractional, retain the unlisted balance and rank by views", () => {
  const targets = {
    NOVA1: [31, 15, 12, 8, 7, 6, 4, 3],
    RADU1: [34, 13, 11, 8, 7, 5, 4, 3],
    ILIN1: [27, 13, 11, 10, 7, 6, 5, 4],
  };
  const names = {
    NOVA1: ["București", "Cluj-Napoca", "Iași", "Timișoara", "Brașov", "Constanța", "Sibiu", "Oradea"],
    RADU1: ["București", "Constanța", "Craiova", "Ploiești", "Galați", "Pitești", "Bacău", "Buzău"],
    ILIN1: ["București", "Timișoara", "Brașov", "Cluj-Napoca", "Sibiu", "Iași", "Târgu Mureș", "Arad"],
  };
  for (const p of Object.values<Persona>(personas)) {
    const code = p.code as keyof typeof targets;
    const { clips } = buildAnalytics(p, code, "2026-03-24");
    const views = clips.reduce((n, clip) => n + clip.metric.views, 0);
    const weighted = new Map<string, number>();
    for (const { audience, metric } of clips) {
      assert.deepEqual(audience.cities.map((city) => city.name), names[code]);
      assert.ok(audience.cities.reduce((sum, city) => sum + city.share, 0) < 1);
      audience.cities.forEach(({ name, share }, i) => {
        near(share, targets[code][i] / 100);
        weighted.set(name, (weighted.get(name) ?? 0) + metric.views * share / views);
      });
    }
    const ranking = [...weighted].sort((a, b) => b[1] - a[1]);
    assert.deepEqual(ranking.slice(0, 3).map(([name]) => name), names[code].slice(0, 3));
    p.cities.forEach(([name, base], i) => {
      assert.equal(base, targets[code][i] / 100);
      assert.ok(Math.abs(weighted.get(name)! - base) < .015);
      assert.ok(new Set(clips.map((clip) => clip.audience.cities[i].share)).size > 30);
    });
  }
});

test("v1.4 each artist has 60 distinct fans, ten repeat writers and no split platform identities", () => {
  const all = new Set<string>();
  for (const p of Object.values<Persona>(personas)) {
    const { samples, clips } = buildAnalytics(p, p.code, "2026-03-24");
    const fans = new Map<string, typeof samples>();
    for (const comment of samples) {
      assert.ok(/^demo_[a-z_]+$/.test(comment.author_handle));
      assert.ok(Number.isInteger(comment.comment_likes) && comment.comment_likes >= 0);
      assert.equal(comment.platform, clips.find((c) => c.submission.id === comment.submission_id)?.submission.platform);
      const key = comment.platform + ":" + comment.author_handle;
      const posts = fans.get(key) ?? [];
      posts.push(comment);
      fans.set(key, posts);
      all.add(comment.author_handle);
    }
    assert.equal(fans.size, 60);
    assert.equal(new Set(samples.map((s) => s.author_handle)).size, 60);
    assert.ok(new Set(samples.map((s) => s.comment_likes)).size > 20);
    const groups = [...fans.values()];
    for (const group of groups) assert.equal(new Set(group.map((m) => m.submission_id)).size, group.length);
    const regulars = groups.filter((group) => group.length >= 3);
    const frequent = regulars.flat();
    const others = groups.filter((group) => group.length < 3).flat();
    assert.equal(regulars.length, 10);
    assert.equal(frequent.length, 50);
    const positive = (group: typeof samples) => group.filter((c) => c.sentiment === "positive").length / group.length;
    const quotes = (group: typeof samples) => group.filter((c) => c.quotes_lyrics).length / group.length;
    assert.ok(regulars.every((group) => positive(group) > .5));
    assert.ok(positive(frequent) > positive(others));
    assert.ok(quotes(frequent) > quotes(others));
  }
  assert.equal(all.size, 180);
});
