import { useMemo, useState } from "react";
import { Download, GitBranch } from "lucide-react";
import {
  cohortData,
  fmt,
  pretty,
  route,
  type Deal,
  type Dataset,
} from "./model";
const modes = ["Возврат, %", "Покупатели", "Выручка", "LTV накопительно"];
const roles = [
  ["first", "Первый канал"],
  ["last", "Последний канал"],
  ["assist", "Промежуточный"],
  ["any", "Любое касание"],
];
const money = (n: number) => fmt(n / 100, "revenue");
export default function Cohorts({
  db,
  save,
  open,
}: {
  db: Dataset;
  save: (rows: string[][]) => void;
  open: (d: Deal) => void;
}) {
  const [weekly, setWeek] = useState(db.demo);
  const [filter, pick] = useState(""),
    [role, setRole] = useState("first"),
    [multi, setMulti] = useState(false),
    [metric, mode] = useState(0),
    [selected, show] = useState<[number, number] | null>(null);
  const paid = db.deals.filter((d) => d.paid);
  const end =
    db.end === "9999-12-31"
      ? db.deals.reduce(
          (a, d) => (a > d.created_day ? a : d.created_day),
          db.start,
        )
      : db.end;
  const result = useMemo(
    () => cohortData(db.deals, end, weekly, role, filter, multi),
    [db, end, weekly, role, filter, multi],
  );
  const { rows, customers, amount, repeated, paths, options, excluded } =
    result;
  const prefix = weekly ? "Н" : "М";
  const columns = Array.from(
    { length: Math.min(weekly ? 53 : 37, (rows[0]?.age ?? 0) + 1) },
    (_, i) => prefix + i,
  );
  const matrix = rows.map((r) => {
    let sum = 0;
    return columns.map((_, j) => {
      if (j > r.age) return null;
      const cell = r.cells.get(j);
      sum += cell?.amount ?? 0;
      const n = cell?.people.size ?? 0;
      return [(100 * n) / r.size, n, cell?.amount ?? 0, sum / r.size][metric];
    });
  });
  const peak =
    metric === 0
      ? 100
      : matrix.reduce((m, r) => Math.max(m, ...r.map((v) => v ?? 0)), 1);
  const display = (v: number | null) =>
    v === null
      ? "—"
      : metric === 0
        ? fmt(v, "conversion")
        : metric === 1
          ? String(v)
          : money(v);
  const title = (i: number) =>
    weekly
      ? pretty(rows[i].start)
      : rows[i].start.split("-").reverse().join(".");
  const detail = selected && rows[selected[0]];
  const entries =
    detail && selected
      ? [...detail.cells]
          .filter(([i]) =>
            metric === 3 ? i <= selected[1] : i === selected[1],
          )
          .flatMap(([, a]) => a.deals)
      : [];
  if (paid.length && !paid.some((d) => "cohort" in d))
    return (
      <section className="card checks">
        <h2>В файле нет данных для когорт</h2>
        <p>
          Сформируйте новую выгрузку обновлённой командой data.py report. Для
          связи повторных покупок нужен идентификатор первой сделки.
        </p>
      </section>
    );
  return (
    <div className="cohorts" onChange={() => show(null)}>
      <section className="card">
        <div className="tools line">
          <div className="switch">
            {["Недели", "Месяцы"].map((s, i) => (
              <button
                key={i}
                className={weekly === !i ? "on" : ""}
                onClick={() => {
                  setWeek(!i);
                  show(null);
                }}
              >
                {s}
              </button>
            ))}
          </div>
          <select
            aria-label="Роль канала"
            className="btn"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              pick("");
            }}
          >
            {roles.map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
          <select
            className="btn"
            aria-label="Канал когорты"
            value={filter}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Все каналы</option>
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={multi}
              onChange={(e) => {
                setMulti(e.target.checked);
                pick("");
              }}
            />{" "}
            Только 2+ канала
          </label>
          <button
            className="btn"
            onClick={() =>
              save([
                [modes[metric], "Клиентов", ...columns],
                ...matrix.map((r, i) => [
                  title(i),
                  String(rows[i].size),
                  ...r.map(display),
                ]),
              ])
            }
          >
            <Download />
            CSV
          </button>
        </div>
        <div className="stats">
          {[
            ["Покупатели", customers],
            ["Купили повторно", repeated],
            ["Выручка", money(amount)],
            ["LTV за период", customers ? money(amount / customers) : "—"],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="line tools">
          <strong>Когорты по первой покупке</strong>
          <select
            className="btn"
            aria-label="Метрика когорты"
            value={metric}
            onChange={(e) => mode(+e.target.value)}
          >
            {modes.map((s, i) => (
              <option value={i} key={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        {customers ? (
          <div className="scroll">
            <table className="heat">
              <thead>
                <tr>
                  <th>{weekly ? "Неделя с" : "Месяц"}</th>
                  <th>Клиентов</th>
                  {columns.map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((r, i) => (
                  <tr key={i}>
                    <td>{title(i)}</td>
                    <td>{rows[i].size}</td>
                    {r.map((v, j) => (
                      <td
                        key={j}
                        className={j === rows[i].age ? "partial" : ""}
                      >
                        {v === null ? (
                          "—"
                        ) : (
                          <button
                            className={
                              selected?.[0] === i && selected[1] === j
                                ? "focus"
                                : ""
                            }
                            style={{
                              background:
                                "rgba(30,104,224," +
                                (0.045 + (0.89 * v) / peak) +
                                ")",
                              color: v / peak > 0.54 ? "white" : "#1c406b",
                            }}
                            onClick={() => show([i, j])}
                          >
                            {display(v)}
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Для выбранных условий нет покупателей.</p>
        )}
        <p>
          {prefix}0 — период первой покупки. Возврат — доля клиентов исходной
          группы, купивших в конкретном периоде. LTV — накопленная выручка на
          одного клиента когорты. Прочерк — нет наблюдения. Пунктиром отмечен
          последний период, он может быть неполным. Нажмите ячейку, чтобы
          увидеть сделки.
        </p>
      </section>
      {detail && selected && (
        <section className="card">
          <div className="line tools">
            <strong>
              {title(selected[0])} · {metric === 3 ? "по " : ""}
              {columns[selected[1]]} · {entries.length} сделок
            </strong>
            <button className="link" onClick={() => show(null)}>
              Закрыть
            </button>
          </div>
          <div className="scroll drill">
            {entries.map((d) => (
              <button key={d.deal} onClick={() => open(d)}>
                № {d.deal} · {pretty(d.created_day)}
                <span>{route(d).join(" → ") || "Нет цепочки"}</span>
                <b>{money(d.amount)}</b>
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="card">
        <div className="line tools">
          <GitBranch size={18} />
          <strong>Пути до первой покупки</strong>
        </div>
        <div className="scroll drill">
          <table>
            <thead>
              <tr>
                <th>Цепочка касаний</th>
                <th>Покупатели</th>
                <th>Выручка с повторами</th>
              </tr>
            </thead>
            <tbody>
              {paths.map(([k, a]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{a.customers}</td>
                  <td>{money(a.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Окно касаний — 30 дней. Соседние одинаковые каналы объединены. Фильтры
          учитывают известные каналы до первой покупки. Исключено оплаченных
          сделок до фильтрации — {excluded}. Причины — нет контакта, неполная
          история или первая покупка раньше выгрузки.
        </p>
      </section>
    </div>
  );
}
