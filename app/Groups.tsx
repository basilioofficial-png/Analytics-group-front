import { useState, useRef, useEffect } from "react";
import {
  X,
  Trash2,
  GripHorizontal,
  Plus,
  GitBranch,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
export type Config = { steps: string[]; mapping: string[][]; strict: boolean };
export function defaults(demo: boolean): Config {
  return {
    steps: ["Лид", "Квал. лид", "Сделки", "Оплаченные"],
    mapping: demo
      ? [
          ["new", "work", "lost"],
          ["qual"],
          ["need", "offer", "invoice"],
          ["$paid"],
        ]
      : [["*"], [], [], ["$paid"]],
    strict: false,
  };
}
export default function Groups({
  value,
  stages,
  stage,
  apply,
  cancel,
  reset,
}: {
  value: Config;
  stages: string[];
  stage: (s: string) => string;
  apply: (v: Config) => void;
  cancel: () => void;
  reset: Config;
}) {
  const [rows, set] = useState(
    value.steps.map((name, i) => ({ name, ids: value.mapping[i] })),
  );
  const [strict, toggle] = useState(value.strict),
    [active, pick] = useState(-1),
    [search, query] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function move(i: number, j: number) {
    if (
      i < 0 ||
      j < 0 ||
      j >= rows.length ||
      i >= rows.length ||
      !Number.isInteger(i)
    )
      return;
    const next = rows.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    set(next);
    pick(-1);
  }
  function change(i: number, id: string) {
    set(
      rows.map((r, j) =>
        i !== j
          ? r
          : {
              ...r,
              ids: r.ids.includes(id)
                ? r.ids.filter((s) => s !== id)
                : id === "*"
                  ? ["*"]
                  : [...r.ids.filter((s) => s !== "*"), id],
            },
      ),
    );
  }
  const titles = rows.map((r) => r.name.trim());
  const invalid = titles.includes("") || new Set(titles).size !== titles.length;
  return (
    <dialog className="editor" ref={modal} onCancel={cancel}>
      <div className="line editHead">
        <GitBranch size={19} color="#327fe7" />
        <h2>Редактирование групп статусов</h2>
        <button aria-label="Закрыть" onClick={cancel}>
          <X />
        </button>
      </div>
      <div className="intro">
        <p>
          Задайте название и выберите один или несколько статусов для каждой
          группы. Перетащите группу, чтобы изменить порядок.
        </p>
        <label>
          <input
            type="checkbox"
            role="switch"
            checked={strict}
            onChange={() => toggle(!strict)}
          />
          Показывать на каждом этапе только сделки, прошедшие все предыдущие
          группы по порядку
        </label>
      </div>
      <div className="groupBody">
        <div className="editRow legendRow">
          <span>№</span>
          <span>Название группы</span>
          <span>Статусы</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div
            className="editRow"
            key={i}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(parseInt(e.dataTransfer.getData("text/plain")), i);
            }}
          >
            <div className="grip">
              {i + 1}
              <span
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("text/plain", String(i))
                }
              >
                <GripHorizontal size={17} />
              </span>
            </div>
            <div className="editName">
              <input
                aria-label={"Название группы " + (i + 1)}
                value={r.name}
                maxLength={45}
                onChange={(e) =>
                  set(
                    rows.map((row, j) =>
                      i === j ? { ...row, name: e.target.value } : row,
                    ),
                  )
                }
              />
              <div className="moves">
                <button
                  disabled={!i}
                  aria-label="Вверх"
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  disabled={i === rows.length - 1}
                  aria-label="Вниз"
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </button>
              </div>
            </div>
            <div className="chips">
              {r.ids.map((id) => (
                <button
                  key={id}
                  title={"Убрать " + stage(id)}
                  onClick={() => change(i, id)}
                >
                  {stage(id)}
                  <X />
                </button>
              ))}
              <button
                className="choose"
                onClick={() => {
                  pick(active === i ? -1 : i);
                  query("");
                }}
              >
                Выберите статусы
                <ChevronDown />
              </button>
              {active === i && (
                <div className="choices">
                  <input
                    autoFocus
                    placeholder="Поиск статуса"
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                  {["*", "$paid", ...stages]
                    .filter((s) =>
                      (stage(s) + " " + s)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((s) => (
                      <label key={s}>
                        <input
                          type="checkbox"
                          checked={r.ids.includes(s)}
                          onChange={() => change(i, s)}
                        />
                        {stage(s)}
                      </label>
                    ))}
                </div>
              )}
            </div>
            <button
              aria-label={"Удалить группу " + (i + 1)}
              className="trash"
              disabled={rows.length === 1}
              onClick={() => {
                set(rows.filter((_, j) => i !== j));
                pick(-1);
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          className="link add"
          onClick={() => {
            set([
              ...rows,
              { name: "Новая группа " + (rows.length + 1), ids: [] },
            ]);
            pick(-1);
          }}
        >
          <Plus />
          Добавить группу
        </button>
      </div>
      <div className="line editFoot">
        <button
          className="btn blue"
          disabled={invalid}
          onClick={() =>
            apply({ steps: titles, mapping: rows.map((r) => r.ids), strict })
          }
        >
          Сохранить
        </button>
        <button className="btn" onClick={cancel}>
          Отменить
        </button>
        {invalid && <span>Введите разные названия групп</span>}
        <button
          className="link"
          onClick={() => {
            set(
              reset.steps.map((name, i) => ({ name, ids: reset.mapping[i] })),
            );
            toggle(false);
            pick(-1);
          }}
        >
          Сбросить
        </button>
      </div>
    </dialog>
  );
}
