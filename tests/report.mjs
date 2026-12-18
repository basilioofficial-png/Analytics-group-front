import test from "node:test";
import assert from "node:assert/strict";
import {
  parseReport,
  demoData,
  stats,
  source,
  direct,
  csv,
} from "../app/model.ts";
const deal = {
  deal: "9",
  paid: true,
  amount: 250050,
  credit: ["yandex", "cpc", "99"],
  current: ["unknown", "", ""],
  reason: "original_customer",
  channel: "email",
  linked: false,
  created_day: "2026-01-03",
};
const report = {
  currency: "RUB / kopecks",
  period: ["2026-01-01", "2026-01-31"],
  deals: [deal],
  total: 1,
  direct: { 99: { cost: 25005 } },
};
test("Копейки, повторные продажи и ДРР", () => {
  const db = parseReport(JSON.stringify(report));
  assert.equal(source(db.deals[0].credit), direct);
  const s = stats(db.deals, db.costs);
  assert.equal(s.revenue, 2500.5);
  assert.equal(s.drr, 10);
  assert.equal(stats(db.deals, []).drr, null);
  assert.equal(stats([], db.costs).conversion, null);
});
test("Отклоняет неверный период, дубли и валюту", () => {
  for (const bad of [
    { period: ["bad", "bad"] },
    { deals: [deal, deal], total: 2 },
    { currency: "USD" },
  ])
    assert.throws(() => parseReport(JSON.stringify({ ...report, ...bad })));
});
test("Демо за 90 дней с уникальными сделками", () => {
  const d = demoData();
  assert.equal(new Set(d.costs.map((c) => c.date)).size, 90);
  assert.equal(new Set(d.deals.map((d) => d.deal)).size, d.deals.length);
});
test("Безопасный экспорт в CSV", () =>
  assert.ok(csv([["=12"]]).includes("'=12")));
import { cohortData } from "../app/model.ts";
test("Когорта, повтор, дубль канала, исключения и календарная граница", () => {
  const first = {
    ...deal,
    cohort: "9",
    path: [
      deal.credit,
      deal.credit,
      ["vk", "social", ""],
      ["telegram", "social", ""],
    ],
  };
  const repeat = { ...first, deal: "10", created_day: "2026-02-20" };
  const all = [
    first,
    repeat,
    { ...repeat, deal: "11" },
    { ...deal, cohort: null, deal: "12" },
  ];
  const a = cohortData(all, "2026-03-01", false, "assist", "ВКонтакте", true);
  assert.equal(a.customers, 1);
  assert.equal(a.amount, 750150);
  assert.equal(a.repeated, 1);
  assert.equal(a.excluded, 1);
  assert.equal(a.rows[0].cells.get(1).people.size, 1);
  assert.equal(a.rows[0].age, 2);
  assert.equal(a.rows[0].cells.has(2), false);
  assert.equal(
    cohortData(all, "2026-03-01", false, "first", "Telegram", false).customers,
    0,
  );
  assert.equal(
    cohortData(all, "2026-03-01", false, "last", "Telegram", false).customers,
    1,
  );
});
import { funnelStats } from "../app/model.ts";
test("Воронка считает сделку один раз, допускает пропуск и проверяет порядок", () => {
  const rows = [
    ["a", "b", "b", "c"],
    ["a", "c"],
    ["b", "a", "c"],
  ].map((observed) => ({ ...deal, stage: "c", observed }));
  const groups = [["a"], ["b"], ["c"]];
  const any = funnelStats(rows, 300, 30, groups, false);
  assert.deepEqual(
    any.map((s) => s.count),
    [3, 2, 3],
  );
  assert.equal(any[2].cr, 150);
  assert.equal(any[1].cpa, 150);
  assert.deepEqual(
    funnelStats(rows, 300, 30, groups, false, true).map((s) => s.count),
    [3, 1, 1],
  );
  assert.deepEqual(
    funnelStats(rows, null, 0, groups, true).map((s) => s.count),
    [0, 0, 3],
  );
  assert.equal(funnelStats(rows, null, 0, [[], ["$paid"]], false)[1].cr, null);
});
