"use client";
import { useState, useRef, useMemo, useEffect } from "react";
import {
  ChartNoAxesCombined,
  Layers,
  ArrowDown,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Filter,
  Download,
  FileUp,
  Settings2,
  X,
  Search,
  Plug,
  ShieldCheck,
  PanelLeft,
  HelpCircle,
  ShoppingBag,
  RefreshCw,
  EyeOff,
  ChartSpline,
  Info,
  Check,
  ArrowUp,
} from "lucide-react";
import Funnel from "./Funnel";
import { ListFilter } from "lucide-react";
import Cohorts from "./Cohorts";
import { Grid2X2 } from "lucide-react";
import Chart from "./Chart";
import {
  route,
  demoData,
  parseReport,
  fmt,
  source,
  label,
  unique,
  pretty,
  csv,
  day,
  date,
  unknown,
  metrics,
  keys,
  stats,
  type Deal,
  type Key,
} from "./model";
const pages = [
  "Аналитика",
  "Сделки",
  "Качество данных",
  "Интеграции",
  "Когорты",
  "Воронка статусов",
];
const icons = [
  ChartNoAxesCombined,
  ShoppingBag,
  ShieldCheck,
  Plug,
  Grid2X2,
  ListFilter,
];
const fields: Key[] = [
  "cost",
  "count",
  "sales",
  "conversion",
  "revenue",
  "avg",
  "drr",
];
const local = demoData();
const marks: Record<string, [string, string]> = {
  "Яндекс Директ": ["Я", "#fc493c"],
  ВКонтакте: ["VK", "#1283fa"],
  Авито: ["A", "#8757ec"],
  Telegram: ["➤", "#22a6e2"],
  "Поисковые системы": ["S", "#13ab87"],
  Email: ["@", "#ed9b26"],
  Офлайн: ["О", "#64748b"],
};
function Mark({ name }: { name: string }) {
  const [letter, bg] = Object.hasOwn(marks, name)
    ? marks[name]
    : [name === unknown ? "?" : name[0], "#8994ac"];
  return (
    <span className="mark" style={{ background: bg }}>
      {letter}
    </span>
  );
}
function save(rows: string[][]) {
  const url = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "pnhd-report.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export default function App() {
  const [db, load] = useState(local),
    [page, go] = useState(0),
    [popup, show] = useState(""),
    [start, from] = useState("2026-11-19"),
    [end, to] = useState(local.end);
  const [filter, pick] = useState(""),
    [camp, choose] = useState<string | null>(null),
    [search, query] = useState(""),
    [issue, flag] = useState(""),
    [order, sort] = useState<Key>("revenue"),
    [asc, flip] = useState(false),
    [columns, cols] = useState(fields),
    [expanded, expand] = useState<string[]>([]),
    [detail, inspect] = useState<Deal | null>(null),
    [limit, more] = useState(50),
    [graph, toggle] = useState(true),
    [wide, widen] = useState(false);
  useEffect(() => {
    if (location.hash === "#statuses") go(5);
    if (location.hash === "#cohorts") go(4);
  }, []);
  const file = useRef<HTMLInputElement>(null);
  const options = useMemo(
    () =>
      unique([
        ...db.deals.map((d) => source(d.credit)),
        ...db.costs.map((c) => c.source),
      ]),
    [db],
  );
  const deals = useMemo(
    () =>
      db.deals.filter(
        (d) =>
          d.created_day >= start &&
          d.created_day <= end &&
          (!filter || source(d.credit) === filter) &&
          (camp === null || d.credit[2] === camp),
      ),
    [db, start, end, filter, camp],
  );
  const costs = useMemo(
    () =>
      db.costs.filter(
        (c) =>
          (!c.date || (c.date >= start && c.date <= end)) &&
          (!filter || c.source === filter) &&
          (camp === null || c.campaign === camp),
      ),
    [db, start, end, filter, camp],
  );
  function nav(n: number) {
    go(n);
    flag("");
    query("");
    more(50);
    show("");
    inspect(null);
    choose(null);
  }
  function reset(next: typeof db) {
    load(next);
    nav(page === 5 ? 5 : 0);
    pick("");
    from(next.demo ? "2026-11-19" : next.start);
    to(next.end);
    expand([]);
    toggle(true);
  }
  function drill(s: string, c: string | null = null) {
    nav(1);
    pick(s);
    choose(c);
  }
  function display(s: string) {
    show(s);
    inspect(null);
  }
  function close() {
    show("");
    inspect(null);
  }
  const total = stats(deals, costs);
  const rows = unique([
    ...deals.map((d) => source(d.credit)),
    ...costs.map((c) => c.source),
  ])
    .map((s) => {
      const ds = deals.filter((d) => source(d.credit) === s),
        cs = costs.filter((c) => c.source === s);
      const children = unique([
        ...ds.map((d) => d.credit[2]),
        ...cs.map((c) => c.campaign),
      ]).map((c) => ({
        name: c,
        metrics: stats(
          ds.filter((d) => d.credit[2] === c),
          cs.filter((t) => t.campaign === c),
        ),
      }));
      return { name: s, metrics: stats(ds, cs), children };
    })
    .sort((a, b) => {
      const x = a.metrics[order],
        y = b.metrics[order];
      return x === null
        ? y === null
          ? 0
          : 1
        : y === null
          ? -1
          : asc
            ? x - y
            : y - x;
    });
  const visible = rows.filter((r) =>
    [r.name, ...r.children.map((c) => c.name)]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const list = deals
    .filter(
      (d) =>
        (!issue ||
          (issue === "unknown"
            ? source(d.credit) === unknown
            : issue === "unlinked"
              ? !d.linked
              : issue === "paid"
                ? d.paid
                : d.reason === issue)) &&
        [d.deal, d.channel, label(d.channel), source(d.credit), d.credit[2]]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort(
      (a, b) =>
        b.created_day.localeCompare(a.created_day) ||
        b.deal.localeCompare(a.deal),
    );
  function exportRows() {
    if (page === 1)
      save([
        [
          "Сделка",
          "Дата",
          "Канал",
          "Источник",
          "Кампания",
          "Сумма ₽",
          "Оплата",
          "Основание",
        ],
        ...list.map((d) => [
          d.deal,
          d.created_day,
          label(d.channel),
          source(d.credit),
          d.credit[2],
          String(d.amount / 100),
          d.paid ? "Да" : "Нет",
          label(d.reason),
        ]),
      ]);
    else
      save([
        ["Источник", "Кампания", ...columns.map((k) => metrics[k])],
        ...visible.flatMap((r) =>
          r.children.map((c) => [
            r.name,
            c.name,
            ...columns.map((k) => fmt(c.metrics[k], k)),
          ]),
        ),
      ]);
  }
  const title = [
    "Отчёт по каналам",
    "Сделки",
    "Качество данных",
    "Интеграции",
    "Когорты",
    "Воронка статусов",
  ][page];
  const cells = (a: typeof total) =>
    columns.map((k) => (
      <td key={k} className={k === "revenue" ? "sum" : ""}>
        {fmt(a[k], k)}
      </td>
    ));
  const quality: [string, string, number][] = [
    [
      "Без источника",
      "unknown",
      deals.filter((d) => source(d.credit) === unknown).length,
    ],
    [
      "Без связи с обращением",
      "unlinked",
      deals.filter((d) => !d.linked).length,
    ],
    [
      "Конфликт данных",
      "conflict",
      deals.filter((d) => d.reason === "conflict").length,
    ],
  ];
  return (
    <div
      className={wide ? "app wide" : "app"}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <aside>
        <div className="logo">
          <span>P</span>
          <strong>PNHD</strong>
        </div>
        {pages.map((p, i) => {
          const Icon = icons[i];
          return (
            <button
              title={p}
              aria-label={p}
              key={p}
              onClick={() => nav(i)}
              className={page === i ? "current" : ""}
            >
              <Icon />
              <span>{p}</span>
            </button>
          );
        })}
        <button
          title="Справка"
          className="bottom"
          onClick={() => display("Справка")}
        >
          <HelpCircle />
          <span>Справка</span>
        </button>
        <button title="Меню" onClick={() => widen(!wide)}>
          <PanelLeft />
          <span>Свернуть</span>
        </button>
      </aside>
      <main>
        <header>
          <div className="identity">
            <b>PNHD</b>
            <em>/</em> Studio
          </div>
          <div className="right">
            <span className="status">
              {db.demo ? "Демо-данные" : "Файл загружен"}
            </span>
            <button
              className="btn upload"
              aria-label="Загрузить отчёт"
              onClick={() => file.current?.click()}
            >
              <FileUp /> <span>Загрузить отчёт</span>
            </button>
            <button
              className="avatar"
              title="О проекте"
              onClick={() => display("Проект Studio")}
            >
              ST
            </button>
          </div>
        </header>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 20e6) throw Error();
              reset(parseReport(await f.text()));
            } catch {
              display("Ошибка импорта");
            }
          }}
        />
        <nav>
          {[0, 5, 4, 1, 2, 3].map((i) => (
            <button
              key={pages[i]}
              className={page === i ? "selected" : ""}
              onClick={() => nav(i)}
            >
              {i === 0 ? "Отчёты" : pages[i]}
            </button>
          ))}
        </nav>
        <article>
          <div className="line heading">
            <h1>{title}</h1>
            {(page < 3 || page === 5) && (
              <>
                <button className="btn" onClick={() => display("Период")}>
                  <CalendarDays />
                  {pretty(start)} – {pretty(end)}
                  <ChevronDown />
                </button>
                <button
                  className={"btn " + (filter ? "blue" : "")}
                  onClick={() => display("Фильтры")}
                >
                  <Filter />
                  {filter || "Фильтры"}
                </button>
                {page < 2 && (
                  <button
                    className="btn"
                    title="Скачать CSV"
                    onClick={exportRows}
                  >
                    <Download />
                    <span className="export">Экспорт</span>
                  </button>
                )}
              </>
            )}
          </div>
          {(filter || camp !== null) && (page < 3 || page === 5) && (
            <button
              className="tag"
              onClick={() => {
                pick("");
                choose(null);
              }}
            >
              {filter} {camp || ""} <X size={14} />
            </button>
          )}
          {!db.demo && page === 0 && (
            <div className="notice">
              <Info />
              Расходы и ДРР доступны по Директу за полный период файла. Прочерк
              означает отсутствие данных.
            </div>
          )}
          {page === 0 && (
            <>
              {graph && (
                <Chart
                  key={String(db.demo)}
                  deals={deals}
                  costs={costs}
                  start={start}
                  end={end}
                />
              )}
            </>
          )}
          {page < 2 && (
            <section className="card report">
              <div className="line tools">
                {page === 0 ? (
                  <>
                    <button
                      className="btn"
                      onClick={() =>
                        expand(
                          expanded.length ? [] : visible.map((r) => r.name),
                        )
                      }
                    >
                      <Layers />
                      {expanded.length ? "Свернуть всё" : "Раскрыть всё"}
                    </button>
                    <button
                      className="icon"
                      title={graph ? "Скрыть график" : "Показать график"}
                      onClick={() => toggle(!graph)}
                    >
                      {graph ? <EyeOff /> : <ChartSpline />}
                    </button>
                  </>
                ) : (
                  <>
                    <strong>{list.length} записей</strong>
                    <select
                      aria-label="Статус"
                      className="btn"
                      value={issue}
                      onChange={(e) => flag(e.target.value)}
                    >
                      <option value="">Все сделки</option>
                      <option value="paid">Оплачены</option>
                      {quality.map(([s, k]) => (
                        <option key={k} value={k}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <label className="find">
                  <Search />
                  <input
                    placeholder={
                      page ? "Номер или источник" : "Найти канал или кампанию"
                    }
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                </label>
                {!page && (
                  <button className="btn" onClick={() => display("Показатели")}>
                    <Settings2 />
                    Показатели
                  </button>
                )}
              </div>
              <div className="scroll">
                {page === 0 ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Источник трафика</th>
                        {columns.map((k) => (
                          <th key={k}>
                            <button
                              onClick={() => {
                                flip(k === order ? !asc : false);
                                sort(k);
                              }}
                            >
                              {metrics[k]}
                              {k === order &&
                                (asc ? <ArrowUp /> : <ArrowDown />)}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="total">
                        <td>Итого по фильтрам</td>
                        {cells(
                          !db.demo && !filter
                            ? { ...total, cost: null, drr: null }
                            : total,
                        )}
                      </tr>
                      {visible.flatMap((r) => {
                        const open = expanded.includes(r.name) || !!search;
                        return [
                          <tr key={r.name}>
                            <td>
                              <div className="source">
                                <button
                                  className="arrow"
                                  aria-label={"Раскрыть " + r.name}
                                  onClick={() => {
                                    query("");
                                    expand(
                                      open
                                        ? expanded.filter((n) => n !== r.name)
                                        : [...expanded, r.name],
                                    );
                                  }}
                                >
                                  {open ? <ChevronDown /> : <ChevronRight />}
                                </button>
                                <Mark name={r.name} />
                                <button
                                  className="link"
                                  onClick={() => drill(r.name)}
                                >
                                  {r.name}
                                </button>
                              </div>
                            </td>
                            {cells(r.metrics)}
                          </tr>,
                          ...(open
                            ? r.children.map((c) => (
                                <tr
                                  className="sub"
                                  key={JSON.stringify([r.name, c.name])}
                                >
                                  <td>
                                    <button
                                      className="link"
                                      onClick={() => drill(r.name, c.name)}
                                    >
                                      {c.name || "Без кампании"}
                                    </button>
                                  </td>
                                  {cells(c.metrics)}
                                </tr>
                              ))
                            : []),
                        ];
                      })}
                    </tbody>
                  </table>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Сделка",
                          "Дата",
                          "Обращение",
                          "Источник",
                          "Кампания",
                          "Сумма",
                          "Статус",
                        ].map((s) => (
                          <th key={s}>{s}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list.slice(0, limit).map((d) => (
                        <tr key={d.deal} onClick={() => inspect(d)}>
                          <td>
                            <button className="link">№ {d.deal}</button>
                          </td>
                          <td>{pretty(d.created_day)}</td>
                          <td>{label(d.channel)}</td>
                          <td>{source(d.credit)}</td>
                          <td>{d.credit[2] || "—"}</td>
                          <td>{fmt(d.amount / 100, "revenue")}</td>
                          <td>
                            <span className={d.paid ? "paid" : "pending"}>
                              {d.paid ? "Оплачено" : "Нет оплаты"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {!(page ? list : visible).length && (
                <p>Ничего не найдено. Измените период или фильтр.</p>
              )}
              {page === 1 && limit < list.length && (
                <button className="btn more" onClick={() => more(limit + 50)}>
                  Показать ещё
                </button>
              )}
            </section>
          )}
          {page === 4 && (
            <>
              <div className="notice">
                <Info />
                Весь отчёт ·{" "}
                {db.start === "0001-01-01"
                  ? "Вся история"
                  : pretty(db.start) + " — " + pretty(db.end)}{" "}
                · По дате создания оплаченной сделки
              </div>
              <Cohorts db={db} open={inspect} save={save} />
            </>
          )}
          {page === 5 && (
            <Funnel
              key={String(db.demo)}
              {...{ db, deals, costs, start, end, filter, save, open: inspect }}
            />
          )}
          {page === 2 && (
            <section className="card checks">
              <h2>Проверено сделок · {deals.length}</h2>
              {quality.map(([s, k, n]) => (
                <button
                  key={k}
                  onClick={() => {
                    go(1);
                    flag(k);
                  }}
                >
                  {s}
                  <b>{n}</b>
                  <ChevronRight />
                </button>
              ))}
              <p>
                Одна сделка может попасть в несколько групп. У повторного заказа
                источник привлечения может быть известен даже без нового визита.
              </p>
            </section>
          )}
          {page === 3 && (
            <section className="card checks">
              <h2>Последняя синхронизация по файлу · UTC</h2>
              {Object.entries({
                bitrix: "Битрикс24",
                events: "Сайт Studio",
                direct: "Яндекс Директ",
                metrika: "Яндекс Метрика",
              }).map(([k, s]) => (
                <div key={k}>
                  {s}
                  <b>{db.sync[k] || "Нет данных"}</b>
                </div>
              ))}
              <p>
                Здесь показано время из выгрузки. Прямого подключения к
                кабинетам нет.{" "}
                {db.visits !== null
                  ? "Всего визитов в таблице Метрики за все даты — " + db.visits
                  : ""}
              </p>
              <button
                className="btn blue"
                onClick={() => file.current?.click()}
              >
                Загрузить report.json
              </button>
            </section>
          )}
          <footer>
            Studio · Первое касание за 30 дней · По дате создания сделки{" "}
            {db.demo ? "· Тестовый набор" : ""}
          </footer>
        </article>
      </main>
      {(popup || detail) && (
        <div className="veil" onClick={close}>
          <section
            role="dialog"
            aria-modal="true"
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="line">
              <h2>{detail ? "Сделка № " + detail.deal : popup}</h2>
              <button
                autoFocus
                className="icon"
                onClick={close}
                aria-label="Закрыть"
              >
                <X />
              </button>
            </div>
            {popup === "Период" &&
              (db.demo ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const a = String(f.get("a")),
                      b = String(f.get("b"));
                    if (a > b) {
                      alert("Проверьте даты");
                      return;
                    }
                    from(a);
                    to(b);
                    close();
                  }}
                >
                  <div className="line">
                    {[7, 14, 30, 90].map((n) => (
                      <button
                        type="button"
                        className="btn"
                        key={n}
                        onClick={() => {
                          from(date(Date.parse(db.end) - (n - 1) * day));
                          to(db.end);
                          close();
                        }}
                      >
                        {n} дней
                      </button>
                    ))}
                  </div>
                  <div className="line dates">
                    <input
                      name="a"
                      required
                      type="date"
                      min={db.start}
                      max={db.end}
                      defaultValue={start}
                    />
                    <input
                      name="b"
                      type="date"
                      required
                      min={db.start}
                      max={db.end}
                      defaultValue={end}
                    />
                  </div>
                  <button className="btn blue">Применить</button>
                </form>
              ) : (
                <p>
                  В файле расходы суммированы за весь период. Чтобы изменить
                  даты, загрузите отчёт за нужный интервал.
                </p>
              ))}
            {popup === "Фильтры" &&
              ["", ...options].map((s) => (
                <button
                  className="item"
                  key={s}
                  onClick={() => {
                    pick(s);
                    choose(null);
                    close();
                  }}
                >
                  {s || "Все источники"}
                  {filter === s && <Check />}
                </button>
              ))}
            {popup === "Показатели" &&
              fields.map((k) => (
                <label className="item" key={k}>
                  {metrics[k]}
                  <input
                    type="checkbox"
                    checked={columns.includes(k)}
                    onChange={() =>
                      cols(
                        columns.includes(k)
                          ? columns.filter((x) => x !== k)
                          : fields.filter(
                              (x) => columns.includes(x) || k === x,
                            ),
                      )
                    }
                  />
                </label>
              ))}
            {popup === "Ошибка импорта" && (
              <p>
                Проверьте формат report.json из Analytics-group. Размер файла до
                20 МБ. Прежний отчёт сохранён.
              </p>
            )}
            {popup === "Справка" && (
              <p>
                Стрелка раскрывает кампании. Название открывает сделки. Выручка
                учитывает только оплаченные сделки. ДРР — доля расходов в
                выручке. Конверсия — доля оплаченных сделок. В демо доступны 90
                дней до 18 декабря 2026 года. Ваш файл обрабатывается в памяти
                браузера.
              </p>
            )}
            {popup === "Проект Studio" && (
              <>
                <p>studio.pnhd.ru · RUB · Москва</p>
                <button className="btn" onClick={() => reset(local)}>
                  <RefreshCw />
                  Вернуться к демо
                </button>
              </>
            )}
            {detail &&
              [
                ["Дата", pretty(detail.created_day)],
                ["Сумма", fmt(detail.amount / 100, "revenue")],
                ["Оплата", detail.paid ? "Да" : "Нет"],
                [
                  "Стадия CRM",
                  detail.stage
                    ? db.stageNames?.[detail.stage] || detail.stage
                    : "—",
                ],
                ["Канал обращения", label(detail.channel)],
                ["Текущий источник", source(detail.current)],
                ["Источник зачёта", source(detail.credit)],
                ["Кампания", detail.credit[2] || "—"],
                ["Касания", route(detail).join(" → ") || "Нет цепочки"],
                ["Первая покупка", detail.cohort ? "№ " + detail.cohort : "—"],
                ["Основание", label(detail.reason)],
                ["Связь с обращением", detail.linked ? "Есть" : "Нет"],
              ].map(([k, v]) => (
                <div className="item" key={k}>
                  {k}
                  <b>{v}</b>
                </div>
              ))}
          </section>
        </div>
      )}
    </div>
  );
}
