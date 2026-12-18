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
