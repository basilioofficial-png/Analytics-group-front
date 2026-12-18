import { useState, useMemo } from "react";
import {
  type Deal,
  type Cost,
  Key,
  keys,
  metrics,
  fmt,
  pretty,
  date,
  day,
  stats,
} from "./model";
import { ChevronDown } from "lucide-react";
const palette = ["#3173ef", "#10ae94"];
export default function Chart({
  deals,
  costs,
  start,
  end,
}: {
  deals: Deal[];
  costs: Cost[];
  start: string;
  end: string;
}) {
  const [chosen, set] = useState<Key[]>(["revenue", "sales"]);
  const [step, group] = useState(1);
  const [hover, select] = useState<number | null>(null);
  const span = Math.round((Date.parse(end) - Date.parse(start)) / day) + 1;
  const period = Math.max(Math.ceil(span / 100), step);
  const points = useMemo(() => {
    const bins = Array.from({ length: Math.ceil(span / period) }, (_, i) => ({
      date: date(Date.parse(start) + i * period * day),
      deals: [] as Deal[],
      costs: [] as Cost[],
    }));
    function bin(s: string) {
      return bins[
        Math.floor((Date.parse(s) - Date.parse(start)) / day / period)
      ];
    }
    deals.forEach((d) => bin(d.created_day)?.deals.push(d));
    costs.forEach((c) => {
      if (c.date) bin(c.date)?.costs.push(c);
    });
    return bins.map((b) => ({ ...stats(b.deals, b.costs), date: b.date }));
  }, [deals, costs, start, span, period]);
  const max = chosen.map((k) => {
    const n = Math.max(1, ...points.map((p) => p[k] ?? 0));
    const scale = 10 ** Math.floor(Math.log10(n / 4));
    return Math.ceil(n / 4 / scale) * scale * 4;
  });
  const x = (i: number) =>
    points.length < 2 ? 500 : (i / (points.length - 1)) * 1000;
  const y = (i: number, j: number) =>
    178 - (168 * (points[i][chosen[j]] ?? 0)) / max[j];
  const at = hover !== null && points[hover] ? hover : null;
  const compact = (n: number) =>
    n >= 1000000
      ? +(n / 1e6).toFixed(1) + " млн"
      : n >= 1000
        ? +(n / 1000).toFixed(1) + " тыс."
        : +n.toFixed(1);
  return (
    <section className="card chart">
      <div className="line">
        <strong>Динамика показателей</strong>
        <div className="legends">
          {chosen.map((k, j) => (
            <label className="legend" key={j}>
              <i style={{ background: palette[j] }} />
              {metrics[k]}
              <ChevronDown size={14} />
              <select
                aria-label={"Линия " + (j + 1)}
                value={k}
                onChange={(e) =>
                  set(
                    chosen.map((v, i) =>
                      i === j ? (e.target.value as Key) : v,
                    ),
                  )
                }
              >
                {keys
                  .filter(
                    (a) =>
                      a !== chosen[1 - j] &&
                      a !== "drr" &&
                      (a !== "cost" || costs.some((c) => c.date)),
                  )
                  .map((a) => (
                    <option key={a} value={a}>
                      {metrics[a]}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
        <div className="switch">
          {[
            [1, "Дни"],
            [7, "Недели"],
            [30, "30 дней"],
          ].map(([n, s]) => (
            <button
              key={n}
              className={n === step ? "on" : ""}
              onClick={() => group(Number(n))}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div
        className="plot"
        onPointerLeave={() => select(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          select(
            Math.round(
              Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) *
                (points.length - 1),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4].map((t) => (
          <div
            key={t}
            className="gridline"
            style={{ top: (10 + 42 * t) / 1.8 + "%" }}
          >
            <span>{compact((max[0] * (4 - t)) / 4)}</span>
            <span>{compact((max[1] * (4 - t)) / 4)}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 1000 180"
          preserveAspectRatio="none"
          width="100%"
          height="100%"
          role="img"
          aria-label="Динамика выбранных показателей"
        >
          {chosen.map((k, j) => {
            const path = points
              .map((p, i) =>
                p[k] === null
                  ? ""
                  : (!i || points[i - 1][k] === null ? "M" : "L") +
                    x(i) +
                    "," +
                    y(i, j),
              )
              .join(" ");
            return (
              <g key={j}>
                <defs>
                  <linearGradient id={"g" + j} x2="0" y2="1">
                    <stop stopColor={palette[j]} stopOpacity=".16" />
                    <stop offset="1" stopColor={palette[j]} stopOpacity=".01" />
                  </linearGradient>
                </defs>
                {points.every((p) => p[k] !== null) && (
                  <path
                    d={path + " L1000,178 L0,178 Z"}
                    fill={"url(#g" + j + ")"}
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  stroke={palette[j]}
                  strokeWidth="2.4"
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
        </svg>
        {points.map((p, i) => (
          <div key={i} style={{ left: x(i) / 10 + "%" }} className="tick">
            {i % Math.ceil(points.length / 10) === 0 && (
              <small>{pretty(p.date).slice(0, 5)}</small>
            )}
            {chosen.map(
              (k, j) =>
                p[k] !== null &&
                (points.length <= 35 || at === i) && (
                  <b
                    key={j}
                    className={at === i ? "active" : ""}
                    style={{
                      top: y(i, j) / 1.8 + "%",
                      borderColor: palette[j],
                    }}
                  />
                ),
            )}
          </div>
        ))}
        {at !== null && (
          <div className="tipline" style={{ left: x(at) / 10 + "%" }}>
            <div
              className="tooltip"
              style={at >= points.length / 2 ? { right: 7 } : { left: 7 }}
            >
              {pretty(points[at].date)}
              {chosen.map((k, j) => (
                <div key={k}>
                  <i style={{ background: palette[j] }} />
                  {metrics[k]} <b>{fmt(points[at][k], k)}</b>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
