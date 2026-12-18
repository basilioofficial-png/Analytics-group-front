import { useState, useEffect } from "react";
import {
  Settings2,
  Download,
  ChevronRight,
  ChevronDown,
  Layers,
  X,
  GitBranch,
} from "lucide-react";
import {
  type Dataset,
  type Deal,
  type Cost,
  source,
  label,
  fmt,
  funnelStats,
  unique,
  pretty,
} from "./model";

import Groups, { defaults, type Config } from "./Groups";
const labels = ["Конверсия", "Стоимость", "Заявки"];
const configKey = "pnhd:studio:funnel:2";
type Params = {
  db: Dataset;
  deals: Deal[];
  costs: Cost[];
  start: string;
  end: string;
  filter: string;
  save: (a: string[][]) => void;
  open: (d: Deal) => void;
};
export default function Funnel({
  db,
  deals,
  costs,
  start,
  end,
  filter,
  save,
  open,
}: Params) {
  const [config, set] = useState(defaults(db.demo)),
    [mode, group] = useState("source"),
    [panel, show] = useState(""),
    [columns, cols] = useState([true, true, true]),
    [current, now] = useState(false),
    [expanded, expand] = useState<string[]>([]),
    [detail, view] = useState<{ title: string; items: Deal[] } | null>(null);
  const { mapping, steps, strict } = config;
  const storage = configKey + (db.demo ? ":demo" : "");
  useEffect(() => {
    try {
      const m = JSON.parse(localStorage.getItem(storage) || "null");
      if (
        Array.isArray(m?.steps) &&
        m.steps.length > 0 &&
        m.steps.every((s: unknown) => typeof s === "string") &&
        typeof m.strict === "boolean" &&
        Array.isArray(m.mapping) &&
        m.mapping.length === m.steps.length &&
        m.mapping.every(
          (a: unknown) =>
            Array.isArray(a) && a.every((s) => typeof s === "string"),
        )
      )
        set(m);
    } catch {}
  }, [storage]);
  useEffect(() => view(null), [deals, mapping, current, mode]);
  const names = db.stageNames ?? {};
  const stages = unique(
    [
      ...Object.keys(names),
      ...db.deals.flatMap((d) => d.observed || [d.stage || ""]),
      ...mapping.flat(),
    ].filter((s) => s && s !== "*" && s !== "$paid"),
  );
  const stage = (s: string) =>
    s === "*"
      ? "Все сделки"
      : s === "$paid"
        ? "Оплата по CRM" +
          (db.paidStages?.length
            ? " (" +
              db.paidStages
                .map((id) => (Object.hasOwn(names, id) ? names[id] : id))
                .join(", ") +
              ")"
            : "")
        : Object.hasOwn(names, s)
          ? names[s]
          : s;
  const visits = (db.traffic || []).filter(
    (v) =>
      (!v.date || (v.date >= start && v.date <= end)) &&
      (!filter || source(v.touch) === filter),
  );
  const keys =
    mode === "channel"
      ? unique(deals.map((d) => label(d.channel)))
      : unique([
          ...deals.map((d) => source(d.credit)),
          ...costs.map((c) => c.source),
          ...visits.map((v) => source(v.touch)),
        ]);
  function row(
    name: string,
    ds: Deal[],
    cs: Cost[],
    traffic: number,
    child = false,
  ) {
    const spend =
      cs.length &&
      cs.every((c) => c.cost !== null) &&
      ds.every((d) =>
        cs.some(
          (c) => c.source === source(d.credit) && c.campaign === d.credit[2],
        ),
      )
        ? cs.reduce((n, c) => n + c.cost!, 0) / 100
        : null;
    const stepsData = funnelStats(ds, spend, traffic, mapping, current, strict);
    return { name, child, spend, traffic, stepsData, n: ds.length };
  }
  const total = row(
    "Итого",
    deals,
    costs,
    visits.reduce((n, v) => n + v.count, 0),
  );
  const groups = keys
    .map((k) => {
      const ds = deals.filter(
        (d) => (mode === "channel" ? label(d.channel) : source(d.credit)) === k,
      );
      const cs = mode === "channel" ? [] : costs.filter((c) => c.source === k);
      const vs =
        mode === "channel" ? [] : visits.filter((v) => source(v.touch) === k);
      const children =
        mode === "channel"
          ? []
          : unique([
              ...ds.map((d) => d.credit[2]),
              ...cs.map((c) => c.campaign),
              ...vs.map((v) => v.touch[2]),
            ]).map((c) =>
              row(
                c || "Без кампании",
                ds.filter((d) => d.credit[2] === c),
                cs.filter((x) => x.campaign === c),
                vs
                  .filter((v) => v.touch[2] === c)
                  .reduce((n, v) => n + v.count, 0),
                true,
              ),
            );
      return {
        ...row(
          k,
          ds,
          cs,
          vs.reduce((n, v) => n + v.count, 0),
        ),
        children,
      };
    })
    .sort((a, b) => b.n - a.n);
  const rows = [
    total,
    ...groups.flatMap((g) =>
      expanded.includes(g.name) ? [g, ...g.children] : [g],
    ),
  ];
  const visible = labels.map((_, i) => i).filter((i) => columns[i]);
  const values = (r: typeof total) =>
    r.stepsData.flatMap(({ count, cr, cpa, items }, i) =>
      visible.map((j) => ({
        i,
        j,
        items,
        text: [
          fmt(cr, "conversion"),
          fmt(cpa, "cost"),
          count === null ? "—" : String(count),
        ][j],
      })),
    );
  function change(next: Config) {
    show("");
    now(false);
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  function toggle(p: string) {
    show(panel === p ? "" : p);
  }
  function download() {
    const data = (r: typeof total, parent = "") => [
      parent || r.name,
      parent ? r.name : "",
      fmt(r.spend, "cost"),
      ...values(r).map((v) => v.text),
    ];
    save([
      [
        "Группа",
        "Кампания",
        "Расходы",
        ...steps.flatMap((s) => visible.map((i) => s + " · " + labels[i])),
      ],
      data(total),
      ...groups.flatMap((g) => [
        data(g),
        ...g.children.map((c) => data(c, g.name)),
      ]),
    ]);
  }
  return (
    <div className="funnel">
      <section className="card">
        <div className="line tools">
          <label className="btn pick">
            <Layers />
            <select
              aria-label="Группировка данных"
              value={mode}
              onChange={(e) => {
                group(e.target.value);
                expand([]);
              }}
            >
              <option value="source">По источникам</option>
              <option value="channel">По типу обращения</option>
            </select>
          </label>
          <button className="btn" onClick={() => toggle("metrics")}>
            <Settings2 />
            Показатели
          </button>
          <button className="btn" onClick={() => toggle("groups")}>
            <GitBranch />
            Группы статусов
          </button>
          <div className="switch">
            <button className={!current ? "on" : ""} onClick={() => now(false)}>
              {strict ? "Строгая воронка" : "Проходили этап"}
            </button>
            <button
              className={current ? "on" : ""}
              disabled={strict}
              onClick={() => now(true)}
            >
              Текущий статус
            </button>
          </div>
          <button className="btn blue" onClick={download}>
            <Download />
            Скачать отчёт
          </button>
        </div>
        {panel === "metrics" && (
          <div className="line tools">
            {labels.map((l, i) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={columns[i]}
                  disabled={columns[i] && visible.length === 1}
                  onChange={() =>
                    cols(columns.map((c, j) => (i === j ? !c : c)))
                  }
                />
                {l}
              </label>
            ))}
          </div>
        )}
        {panel === "groups" && (
          <Groups
            value={config}
            stages={stages}
            stage={stage}
            apply={change}
            cancel={() => show("")}
            reset={defaults(db.demo)}
          />
        )}
        {mapping.some((a) => !a.length) && (
          <p>
            Выберите стадии в «Группах статусов». До настройки пустые этапы
            показаны прочерком.
          </p>
        )}
        <div className="scroll">
          <table className="funnelTable">
            <thead>
              <tr>
                <th rowSpan={2}>
                  {mode === "channel" ? "Тип обращения" : "Название"}
                </th>
                <th rowSpan={2}>Расходы</th>
                {steps.map((s) => (
                  <th key={s} colSpan={visible.length}>
                    {s}
                  </th>
                ))}
              </tr>
              <tr>
                {steps.flatMap((s) =>
                  visible.map((j) => <th key={s + j}>{labels[j]}</th>),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, n) => (
                <tr className={!n ? "total" : r.child ? "sub" : ""} key={n}>
                  <td>
                    {r !== total && !r.child && mode === "source" ? (
                      <button
                        className="link"
                        onClick={() =>
                          expand(
                            expanded.includes(r.name)
                              ? expanded.filter((x) => x !== r.name)
                              : [...expanded, r.name],
                          )
                        }
                      >
                        {expanded.includes(r.name) ? (
                          <ChevronDown />
                        ) : (
                          <ChevronRight />
                        )}
                        {r.name}
                      </button>
                    ) : (
                      r.name
                    )}
                  </td>
                  <td>{fmt(r.spend, "cost")}</td>
                  {values(r).map(({ i, j, items, text }) => (
                    <td
                      key={i + "-" + j}
                      className={j === visible[0] ? "boundary" : ""}
                    >
                      {j === 2 && items?.length ? (
                        <button
                          className="link"
                          onClick={() =>
                            view({ title: r.name + " · " + steps[i], items })
                          }
                        >
                          {text}
                        </button>
                      ) : (
                        text
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {detail && (
        <section className="card">
          <div className="line tools">
            <strong>
              {detail.title} · {detail.items.length}
            </strong>
            <button className="icon" onClick={() => view(null)}>
              <X />
            </button>
          </div>
          <div className="scroll drill">
            {detail.items.map((d) => (
              <button key={d.deal} onClick={() => open(d)}>
                № {d.deal} · {pretty(d.created_day)}
                <span>
                  {source(d.credit)} · {stage(d.stage || "—")}
                </span>
                <b>{fmt(d.amount / 100, "revenue")}</b>
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="card notes">
        <strong>Как читать отчёт</strong>
        <p>
          Первая конверсия — заявки к визитам сайта. Дальше — число сделок в
          группе к предыдущей группе.
          {strict
            ? "Учитывается порядок зарегистрированных переходов."
            : "Этапы считаются независимо, поэтому результат может превышать 100%."}
          Стоимость — расходы строки на одну сделку группы.
        </p>
        <p>
          {current
            ? "Учитывается только текущая стадия."
            : "Учитываются все зафиксированные стадии, включая текущую. Между синхронизациями возможны пропуски."}{" "}
          Фильтр «Оплата по CRM» проверяет текущую стадию. Изменения групп не
          влияют на выручку основного отчёта. Прочерк означает отсутствие данных
          или нулевой знаменатель.{" "}
          {mode === "channel"
            ? "Визиты и расходы по типам обращений не распределяются."
            : "Нажмите источник для раскрытия кампаний, число заявок — для просмотра сделок."}
        </p>
      </section>
    </div>
  );
}
