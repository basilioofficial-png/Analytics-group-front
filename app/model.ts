export type Touch = [string, string, string];
export type Deal = {
  stage?: string;
  observed?: string[];
  cohort?: string | null;
  cohort_status?: string;
  path?: Touch[];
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
export type VisitGroup = { touch: Touch; count: number; date?: string };
export type Dataset = {
  stageNames?: Record<string, string>;
  paidStages?: string[];
  traffic?: VisitGroup[];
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
  const buyers: Deal[] = [];
  for (const [i, d] of deals.entries()) {
    d.stage = d.paid
      ? i % 4
        ? "won"
        : "ready"
      : ["new", "qual", "lost", "invoice", "lost"][i % 5];
    d.observed = unique([
      "new",
      ...(d.stage !== "new" ? ["work"] : []),
      ...((d.paid || d.stage === "invoice" || i % 7 === 0) && i % 12 !== 0
        ? ["qual"]
        : []),
      ...(d.paid || d.stage === "invoice" ? ["need", "offer"] : []),
      ...(d.paid ? ["invoice", "ready"] : []),
      d.stage,
    ]);
    if (!d.paid) continue;
    const prior =
      d.reason === "original_customer"
        ? buyers.filter(
            (b) =>
              source(b.credit) === source(d.credit) &&
              b.created_day < d.created_day,
          )
        : [];
    const parent = prior.length ? prior[(i * 31) % prior.length] : null;
    d.cohort = parent?.deal ?? d.deal;
    if (!parent) {
      buyers.push(d);
      if (d.reason === "original_customer") {
        d.current = d.credit;
        d.reason = "first_touch";
      }
    }
    d.path = d.linked ? [d.current] : [];
    if (d.linked && !parent && i % 3 !== 0)
      d.path.push(
        i % 2 ? ["telegram", "social", "Пост"] : ["vk", "social", "Сообщество"],
      );
    if (d.linked && !parent && i % 5 === 1)
      d.path.push(["email", "newsletter", "Рассылка"]);
    if (parent && d.linked) {
      d.current = ["email", "newsletter", "Напоминание"];
      d.path = [d.current];
    }
  }
  return {
    deals,
    costs,
    start: costs[0].date,
    end: costs.at(-1)!.date,
    demo: true,
    stageNames: {
      new: "Новая заявка",
      work: "Взято в работу",
      need: "Потребность выявлена",
      offer: "КП направлено",
      qual: "Квалификация пройдена",
      invoice: "Выставлен счёт",
      ready: "Готов к выдаче",
      won: "Сделка успешна",
      lost: "Отказ",
    },
    paidStages: ["ready", "won"],
    traffic: deals
      .filter((d) => d.credit[0] !== "offline")
      .map((d, i) => ({
        touch: d.credit,
        count: 6 + (i % 23),
        date: d.created_day,
      })),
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
  const strings = (a: unknown) =>
    Array.isArray(a) && a.every((s) => typeof s === "string");
  if (
    (r.stage_names !== undefined &&
      (!r.stage_names ||
        typeof r.stage_names !== "object" ||
        !strings(Object.values(r.stage_names)))) ||
    (r.paid_stages !== undefined && !strings(r.paid_stages)) ||
    (r.visit_groups !== undefined &&
      (!Array.isArray(r.visit_groups) ||
        !r.visit_groups.every(
          (v: VisitGroup) =>
            touch(v.touch) && Number.isSafeInteger(v.count) && v.count >= 0,
        )))
  )
    throw Error();
  const ids = new Set();
  for (const d of r.deals) {
    if (
      (d.cohort != null && typeof d.cohort !== "string") ||
      (d.path !== undefined &&
        (!Array.isArray(d.path) || !d.path.every(touch))) ||
      (d.stage !== undefined && typeof d.stage !== "string") ||
      (d.observed !== undefined && !strings(d.observed)) ||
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
    stageNames: r.stage_names,
    paidStages: r.paid_stages,
    traffic: r.visit_groups,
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

export function route(d: Deal) {
  const a = (d.path || []).map(source);
  return a.filter((v, i) => !i || a[i - 1] !== v);
}
export function channelPath(d: Deal) {
  return route(d).filter((s) => s !== unknown);
}
export function periodIndex(s: string, weekly: boolean) {
  const t = new Date(s);
  return weekly
    ? Math.floor((t.getTime() / day + 3) / 7)
    : t.getUTCFullYear() * 12 + t.getUTCMonth();
}
export function cohortData(
  deals: Deal[],
  end: string,
  weekly: boolean,
  role: string,
  filter: string,
  multi: boolean,
) {
  const paid = deals.filter((d) => d.paid);
  const roots = new Map(
    paid.filter((d) => d.cohort === d.deal).map((d) => [d.deal, d]),
  );
  const included = new Set<string>();
  const options = new Set<string>();
  const paths = new Map<string, { customers: number; revenue: number }>();
  const groups = new Map<
    number,
    {
      start: string;
      size: number;
      cells: Map<
        number,
        { deals: Deal[]; people: Set<string>; amount: number }
      >;
    }
  >();
  const pathKey = (d: Deal) => route(d).join(" → ") || "Нет цепочки";
  for (const d of roots.values()) {
    const channels = channelPath(d);
    if (multi && new Set(channels).size < 2) continue;
    const candidates =
      role === "any"
        ? channels
        : role === "assist"
          ? channels.slice(1, -1)
          : role === "last"
            ? channels.slice(-1)
            : channels.slice(0, 1);
    if (!channels.length && role !== "assist") candidates.push(unknown);
    candidates.forEach((v) => options.add(v));
    if (
      (filter && !candidates.includes(filter)) ||
      (role === "assist" && !candidates.length)
    )
      continue;
    included.add(d.deal);
    const key = pathKey(d);
    const path = paths.get(key) || { customers: 0, revenue: 0 };
    path.customers++;
    paths.set(key, path);
    const n = periodIndex(d.created_day, weekly);
    if (!groups.has(n))
      groups.set(n, {
        start: weekly ? date((n * 7 - 3) * day) : d.created_day.slice(0, 7),
        size: 0,
        cells: new Map(),
      });
    groups.get(n)!.size++;
  }
  let excluded = 0,
    amount = 0;
  const repeated = new Set<string>();
  for (const d of paid) {
    const root = d.cohort ? roots.get(d.cohort) : null;
    if (!root || root.created_day > d.created_day) {
      excluded++;
      continue;
    }
    if (!included.has(root.deal)) continue;
    if (root !== d) repeated.add(root.deal);
    const n = periodIndex(root.created_day, weekly);
    const offset = periodIndex(d.created_day, weekly) - n;
    const cells = groups.get(n)!.cells;
    const cell = cells.get(offset) || {
      deals: [],
      people: new Set<string>(),
      amount: 0,
    };
    cell.deals.push(d);
    cell.people.add(root.deal);
    cell.amount += d.amount;
    amount += d.amount;
    paths.get(pathKey(root))!.revenue += d.amount;
    cells.set(offset, cell);
  }
  const rows = [...groups]
    .sort(([a], [b]) => a - b)
    .map(([n, g]) => ({ ...g, age: periodIndex(end, weekly) - n }));
  return {
    rows,
    options: [...options].sort(),
    customers: included.size,
    paths: [...paths].sort((a, b) => b[1].customers - a[1].customers),
    excluded,
    repeated: repeated.size,
    amount,
  };
}

export type Mapping = string[][];
export function funnelStats(
  ds: Deal[],
  spend: number | null,
  visits: number,
  groups: Mapping,
  current: boolean,
  strict = false,
) {
  const matches = groups.map((ids, i): Deal[] | null =>
    !ids.length || (strict && groups.slice(0, i).some((g) => !g.length))
      ? null
      : [],
  );
  for (const d of ds) {
    const history = d.observed?.length ? d.observed : d.stage ? [d.stage] : [];
    let cursor = 0;
    for (const [i, ids] of groups.entries()) {
      const bucket = matches[i];
      if (!bucket) {
        if (strict) break;
        continue;
      }
      let hit = ids.includes("*");
      if (!hit) {
        const list = current && !strict ? (d.stage ? [d.stage] : []) : history;
        const ix = list.findIndex(
          (v, j) =>
            j >= cursor &&
            (ids.includes(v) ||
              (ids.includes("$paid") && d.paid && j === list.length - 1)),
        );
        hit =
          ix >= 0 ||
          (ids.includes("$paid") &&
            d.paid &&
            list.length === 0 &&
            cursor === 0);
        if (hit && strict) cursor = ix >= 0 ? ix + 1 : 1;
      }
      if (hit) bucket.push(d);
      else if (strict) break;
    }
  }
  return matches.map((items, i) => {
    const base = i ? matches[i - 1]?.length : visits;
    return {
      items,
      count: items?.length ?? null,
      cr: items && base ? (100 * items.length) / base : null,
      cpa: items?.length && spend !== null ? spend / items.length : null,
    };
  });
}
