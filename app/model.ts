export type Touch = [string, string, string];
export type Deal = {
  deal: string;
  created_day: string;
  channel: string;
  current: Touch;
  credit: Touch;
  reason: string;
  paid: boolean;
  linked: boolean;
  amount: number;
};
export type Cost = {
  date: string;
  source: string;
  campaign: string;
  cost: number | null;
};
export type Dataset = {
  deals: Deal[];
  costs: Cost[];
  start: string;
  end: string;
  demo: boolean;
  sync: Record<string, string>;
  visits: number | null;
};
export const direct = "Яндекс Директ";
export const unknown = "Без источника";
export const names: Record<string, string> = {
  vk: "ВКонтакте",
  avito: "Авито",
  telegram: "Telegram",
  email: "Email",
  offline: "Офлайн",
  seo: "Поисковые системы",
  unknown,
  partner: "Партнёры",
  catalog: "Каталог",
  design: "Конструктор",
  lead: "Форма",
  mango: "Звонок",
  first_touch: "Первое касание",
  original_customer: "Первичное привлечение",
  no_link: "Нет связи с обращением",
  conflict: "Конфликт",
  no_touch: "Нет визита",
};
export const label = (s: string) =>
  Object.hasOwn(names, s) ? names[s] : s || "—";
export const source = ([s, m]: Touch) =>
  s === "yandex" && ["cpc", "paid", "ppc", "paid_social", "cpm"].includes(m)
    ? direct
    : label(s);
export const date = (n: number) => new Date(n).toISOString().slice(0, 10);
export const day = 86400000;
export function demoData(): Dataset {
  let seed = 217;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const deals: Deal[] = [],
    costs: Cost[] = [];
  const groups: [string, string, string[], number, number][] = [
    [
      "yandex",
      "cpc",
      [
        "Поиск · Печать на футболках",
        "РСЯ · Свой принт",
        "Поиск · Худи на заказ",
      ],
      17,
      730,
    ],
    ["seo", "organic", ["Яндекс", "Google"], 10, 0],
    ["vk", "paid_social", ["Ретаргетинг", "Зимняя коллекция"], 7, 440],
    ["avito", "classified", ["Футболки", "Печать на заказ"], 6, 310],
    ["telegram", "social", ["Канал Studio", "Посевы"], 4, 190],
    ["email", "newsletter", ["Рассылка Studio"], 3, 0],
    ["offline", "offline", ["Студия"], 2, 0],
    ["unknown", "", [""], 1, 0],
  ];
  for (let i = 0; i < 90; i++) {
    const d = date(Date.UTC(2026, 11, 18) - (89 - i) * day);
    const wave = 0.52 + 0.38 * rand() + 0.22 * Math.sin(i / 2.35) + i / 285;
    for (const [s, m, camps, weight, cpa] of groups) {
      for (const campaign of camps) {
        const n = Math.max(
          0,
          Math.round((weight / camps.length) * wave * (0.55 + rand())),
        );
        const credit: Touch = [s, m, campaign];
        costs.push({
          date: d,
          source: source(credit),
          campaign,
          cost:
            Math.round((weight / camps.length) * cpa * (0.65 + 0.65 * rand())) *
            100,
        });
        for (let j = 0; j < n; j++) {
          const repeat = s !== "unknown" && rand() < 0.13;
          const linked = s !== "unknown" && rand() > 0.05;
          deals.push({
            deal: String(42001 + deals.length),
            created_day: d,
            credit,
            current: repeat ? ["unknown", "", ""] : credit,
            reason: repeat
              ? "original_customer"
              : linked
                ? "first_touch"
                : "no_link",
            linked,
            channel: ["catalog", "design", "lead", "mango"][
              Math.floor(rand() * 4)
            ],
            amount: Math.round(18 + rand() * 67) * 10000,
            paid: rand() < 0.55,
          });
        }
      }
    }
  }
  return {
    deals,
    costs,
    start: costs[0].date,
    end: costs.at(-1)!.date,
    demo: true,
    sync: {},
    visits: null,
  };
}
const validDay = (v: unknown) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  date(Date.parse(v)) === v;
const touch = (v: unknown) =>
  Array.isArray(v) && v.length === 3 && v.every((s) => typeof s === "string");
export function parseReport(raw: string): Dataset {
  const r = JSON.parse(raw);
  if (
    r?.currency !== "RUB / kopecks" ||
    !Array.isArray(r.period) ||
    r.period.length !== 2 ||
    !r.period.every(validDay) ||
    r.period[0] > r.period[1] ||
    !Array.isArray(r.deals) ||
    r.total !== r.deals.length ||
    !r.direct ||
    typeof r.direct !== "object" ||
    Array.isArray(r.direct)
  )
    throw Error();
  const [start, end] = r.period;
  const ids = new Set();
  for (const d of r.deals) {
    if (
      !validDay(d.created_day) ||
      d.created_day < start ||
      d.created_day > end ||
      !touch(d.credit) ||
      !touch(d.current) ||
      !Number.isSafeInteger(d.amount) ||
      typeof d.linked !== "boolean" ||
      typeof d.paid !== "boolean" ||
      ![d.channel, d.reason, d.deal].every((s) => typeof s === "string") ||
      ids.has(d.deal)
    )
      throw Error();
    ids.add(d.deal);
  }
  const costs = Object.keys(r.direct).map((campaign) => {
    const cost = r.direct[campaign].cost;
    if (cost !== null && (!Number.isSafeInteger(cost) || cost < 0))
      throw Error();
    return { date: "", campaign, source: direct, cost };
  });
  return {
    start,
    end,
    deals: r.deals,
    costs,
    demo: false,
    sync: Object.fromEntries(
      Object.entries(r.last_sync || {}).filter(
        ([, v]) => typeof v === "string",
      ),
    ) as Record<string, string>,
    visits: Number.isSafeInteger(r.metrika_visits) ? r.metrika_visits : null,
  };
}
export const metrics = {
  revenue: "Выручка",
  cost: "Расходы",
  count: "Сделки",
  sales: "Продажи",
  conversion: "Конверсия",
  avg: "Средний чек",
  drr: "ДРР",
};
export type Key = keyof typeof metrics;
export const keys = Object.keys(metrics) as Key[];
export function stats(deals: Deal[], costs: Cost[]) {
  const sales = deals.filter((d) => d.paid);
  const revenue = sales.reduce((n, d) => n + d.amount, 0) / 100;
  const cost =
    costs.length && costs.every((c) => c.cost !== null)
      ? costs.reduce((n, c) => n + c.cost!, 0) / 100
      : null;
  return {
    revenue,
    cost,
    count: deals.length,
    sales: sales.length,
    conversion: deals.length ? (sales.length / deals.length) * 100 : null,
    avg: sales.length ? revenue / sales.length : null,
    drr: cost !== null && revenue ? (cost / revenue) * 100 : null,
  };
}
export const fmt = (n: number | null, k: Key) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: ["conversion", "drr"].includes(k) ? 1 : 0,
      }).format(n) +
      (["conversion", "drr"].includes(k)
        ? " %"
        : ["avg", "revenue", "cost"].includes(k)
          ? " ₽"
          : "");
export const pretty = (s: string) => s.split("-").reverse().join(".");
export const unique = (v: string[]) => Array.from(new Set(v));
export function csv(rows: string[][]) {
  return (
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map(
            (cell) =>
              '"' +
              (/^[=+@\-\s]/.test(cell) ? "'" : "") +
              cell.replaceAll('"', '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
