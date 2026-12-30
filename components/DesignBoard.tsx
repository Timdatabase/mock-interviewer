"use client";
import { useRef, useState, type PointerEvent } from "react";
import {
  MousePointer2,
  Square,
  Database,
  Circle,
  Diamond,
  MoveUpRight,
  Type,
  Pencil,
  Hand,
  Undo2,
  Redo2,
  Trash2,
  Download,
  Minus,
  Plus,
  Scan,
  PenLine,
} from "lucide-react";
import {
  anchor,
  bounds,
  center,
  ends,
  isBlock,
  without,
  type Point,
  type Shape,
} from "@/lib/interview/diagram";
import css from "./DesignBoard.module.css";

const tools = [
  ["select", "Select", MousePointer2],
  ["service", "Rectangle", Square],
  ["database", "Database", Database],
  ["ellipse", "Ellipse", Circle],
  ["diamond", "Decision", Diamond],
  ["arrow", "Arrow", MoveUpRight],
  ["text", "Text", Type],
  ["pen", "Draw", Pencil],
  ["pan", "Pan", Hand],
] as const;
type Tool = (typeof tools)[number][0];
const colors = {
  service: "#79caff",
  database: "#c2a3ff",
  diamond: "#ffc57e",
  ellipse: "#63ebad",
  text: "#f0f4f7",
};
const shift = (p: Point, dx: number, dy: number) => ({
  x: p.x + dx,
  y: p.y + dy,
});
function middle(items: Shape[], s: Shape) {
  if (isBlock(s)) return center(s);
  if (s.kind === "pen") return s.points[0];
  const [a, b] = ends(items, s);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function Drawing({ items, selected }: { items: Shape[]; selected?: string }) {
  return (
    <>
      {items.map((s) => {
        const active = s.id === selected;
        const stroke = active ? "#52ef99" : "#bec9d6";
        if (s.kind === "pen")
          return (
            <g
              key={s.id}
              data-shape={s.id}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline
                points={s.points.map((p) => p.x + "," + p.y).join(" ")}
                stroke={stroke}
                strokeWidth={3}
              />
              <polyline
                points={s.points.map((p) => p.x + "," + p.y).join(" ")}
                stroke="transparent"
                strokeWidth={14}
              />
            </g>
          );
        const { x, y } = middle(items, s);
        const lines = s.label.match(/.{1,24}(?:\s|$)|.{1,24}/g) ?? [];
        const label = (
          <text
            x={x}
            y={y}
            fontSize={14}
            fontFamily="system-ui,sans-serif"
            textAnchor="middle"
            fill="#f3f7fd"
            dominantBaseline="central"
          >
            {lines.map((line, i) => (
              <tspan
                key={i}
                x={x}
                y={y + (i - (lines.length - 1) / 2) * 17}
                textLength={
                  isBlock(s) && line.length * 8 > s.w - 10
                    ? Math.max(20, s.w - 12)
                    : undefined
                }
                lengthAdjust="spacingAndGlyphs"
              >
                {line}
              </tspan>
            ))}
          </text>
        );
        if (s.kind === "arrow") {
          const [a, b] = ends(items, s);
          return (
            <g key={s.id} data-shape={s.id}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="transparent"
                strokeWidth={16}
              />
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={stroke}
                strokeWidth={2}
              />
              <path
                d="M-11 -5 L0 0 L-11 5"
                transform={`translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`}
                stroke={stroke}
                strokeWidth={2}
                fill="none"
              />
              {s.label && (
                <g stroke="#101416" strokeWidth={5} paintOrder="stroke">
                  {label}
                </g>
              )}
              {active &&
                [a, b].map((p, i) => (
                  <circle
                    key={i}
                    data-handle={i ? "end" : "start"}
                    cx={p.x}
                    cy={p.y}
                    r={7}
                    fill="#52ef99"
                  />
                ))}
            </g>
          );
        }
        const r = Math.min(12, s.h / 5);
        return (
          <g key={s.id} data-shape={s.id}>
            <g
              stroke={active ? "#52ef99" : colors[s.kind]}
              fill={colors[s.kind]}
              fillOpacity={0.12}
              strokeWidth={active ? 2.6 : 1.6}
            >
              {s.kind === "ellipse" ? (
                <ellipse cx={x} cy={y} rx={s.w / 2} ry={s.h / 2} />
              ) : s.kind === "diamond" ? (
                <polygon
                  points={`${x},${s.y} ${s.x + s.w},${y} ${x},${s.y + s.h} ${s.x},${y}`}
                />
              ) : s.kind === "database" ? (
                <>
                  <path
                    d={`M${s.x} ${s.y + r} v${s.h - 2 * r} a${s.w / 2} ${r} 0 0 0 ${s.w} 0 v${2 * r - s.h} a${s.w / 2} ${r} 0 0 0 -${s.w} 0Z`}
                  />
                  <ellipse cx={x} cy={s.y + r} rx={s.w / 2} ry={r} />
                </>
              ) : (
                <rect
                  x={s.x}
                  y={s.y}
                  width={s.w}
                  height={s.h}
                  rx={10}
                  fillOpacity={s.kind === "text" ? 0 : 0.12}
                  strokeOpacity={s.kind === "text" && !active ? 0 : 1}
                />
              )}
            </g>
            {label}
            {active && (
              <rect
                data-handle="resize"
                x={s.x + s.w - 6}
                y={s.y + s.h - 6}
                width={13}
                height={13}
                rx={3}
                fill="#52ef99"
                style={{ cursor: "nwse-resize" }}
              />
            )}
          </g>
        );
      })}
    </>
  );
}
export function DiagramPreview({ items }: { items: Shape[] }) {
  const b = bounds(items);
  return (
    <svg
      role="img"
      aria-label="Architecture diagram"
      viewBox={[b.x, b.y, b.w, b.h].join(" ")}
      style={{ background: "#101416", width: "100%", maxHeight: 400 }}
    >
      <Drawing items={items} />
    </svg>
  );
}
type View = Point & { scale: number };
type Drag = {
  mode: Tool | "resize" | "start" | "end";
  start: Point;
  shape?: Shape;
  view: View;
  pointer: number;
};
export default function DesignBoard({
  items,
  onChange,
}: {
  items: Shape[];
  onChange: (items: Shape[]) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [selected, select] = useState("");
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 });
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Shape[]>();
  const [editing, edit] = useState<Shape>();
  const [past, setPast] = useState<Shape[][]>([]),
    [future, setFuture] = useState<Shape[][]>([]);
  const drawn = preview ?? items;
  const current = drawn.find((s) => s.id === selected);
  function commit(next: Shape[]) {
    setPast([...past.slice(-59), items]);
    setFuture([]);
    onChange(next);
  }
  function history(redo = false) {
    const next = (redo ? future : past).at(-1);
    if (!next) return;
    setPast(redo ? [...past, items] : past.slice(0, -1));
    setFuture(redo ? future.slice(0, -1) : [...future, items]);
    select("");
    onChange(next);
  }
  function remove() {
    if (selected) {
      commit(without(items, selected));
      select("");
    }
  }
  function position(e: PointerEvent<SVGSVGElement>, v = view) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - v.x) / v.scale,
      y: (e.clientY - rect.top - v.y) / v.scale,
    };
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (drag.current || editing || e.button === 2) return;
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const target = e.target as SVGElement;
    const hit = items.find(
      (s) =>
        s.id === target.closest("[data-shape]")?.getAttribute("data-shape"),
    );
    const start = position(e);
    let mode: Drag["mode"] = e.button === 1 ? "pan" : tool;
    let shape = hit;
    if (mode === "select") {
      if (!hit) mode = "pan";
      else if (target.dataset.handle)
        mode = target.dataset.handle as Drag["mode"];
    } else if (mode !== "pan") {
      const id = crypto.randomUUID();
      shape =
        mode === "pen"
          ? { kind: mode, id, points: [start] }
          : mode === "arrow"
            ? {
                kind: mode,
                id,
                start: anchor(items, start),
                end: start,
                label: "",
              }
            : {
                kind: mode,
                id,
                ...start,
                w: 140,
                h: mode === "text" ? 40 : 80,
                label: "",
              };
    }
    select(mode === "pan" ? "" : (shape?.id ?? ""));
    drag.current = { mode, start, shape, view, pointer: e.pointerId };
  }
  function update(e: PointerEvent<SVGSVGElement>, finish = false) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const { mode, start, shape: s, view: v } = d;
    const p = position(e, v),
      dx = p.x - start.x,
      dy = p.y - start.y;
    const moved = Math.hypot(dx, dy) * v.scale > 4;
    if (mode === "pan") {
      setView({ ...v, x: v.x + dx * v.scale, y: v.y + dy * v.scale });
      return;
    }
    if (!s) return;
    const fresh =
      mode !== "select" &&
      mode !== "resize" &&
      mode !== "start" &&
      mode !== "end";
    let next: Shape = s;
    if (!fresh) {
      if (!moved) {
        setPreview(undefined);
        return;
      }
      if (isBlock(s))
        next =
          mode === "resize"
            ? { ...s, w: Math.max(48, s.w + dx), h: Math.max(32, s.h + dy) }
            : { ...s, x: s.x + dx, y: s.y + dy };
      else if (s.kind === "pen")
        next = { ...s, points: s.points.map((pt) => shift(pt, dx, dy)) };
      else
        next =
          mode === "start" || mode === "end"
            ? { ...s, [mode]: anchor(items, p) }
            : {
                ...s,
                start: shift(ends(items, s)[0], dx, dy),
                end: shift(ends(items, s)[1], dx, dy),
              };
    } else if (s.kind === "arrow") {
      const end = anchor(items, p);
      if (finish && (!moved || (s.start.node && s.start.node === end.node))) {
        select("");
        return;
      }
      next = { ...s, end };
    } else if (s.kind === "pen") {
      s.points.push(p);
      next = { ...s };
    } else
      next = moved
        ? {
            ...s,
            x: Math.min(start.x, p.x),
            y: Math.min(start.y, p.y),
            w: Math.max(48, Math.abs(dx)),
            h: Math.max(32, Math.abs(dy)),
          }
        : { ...s, x: start.x - s.w / 2, y: start.y - s.h / 2 };
    const result = fresh
      ? [...items, next]
      : items.map((item) => (item.id === s.id ? next : item));
    if (!finish) {
      setPreview(result);
      return;
    }
    commit(result);
    if (fresh && mode !== "pen") {
      setTool("select");
      if (s.kind === "text") edit(next);
    }
  }
  function zoom(
    factor: number,
    px = svg.current!.clientWidth / 2,
    py = svg.current!.clientHeight / 2,
  ) {
    const scale = Math.max(0.25, Math.min(3, view.scale * factor));
    setView({
      scale,
      x: px - ((px - view.x) * scale) / view.scale,
      y: py - ((py - view.y) * scale) / view.scale,
    });
  }
  function fit() {
    const canvas = svg.current!;
    if (!items.length) {
      setView({ x: 0, y: 0, scale: 1 });
      return;
    }
    const b = bounds(items),
      scale = Math.min(
        1.5,
        canvas.clientWidth / b.w,
        canvas.clientHeight / b.h,
      );
    setView({
      scale,
      x: (canvas.clientWidth - b.w * scale) / 2 - b.x * scale,
      y: (canvas.clientHeight - b.h * scale) / 2 - b.y * scale,
    });
  }
  function download() {
    const b = bounds(items);
    const copy = svg.current!.cloneNode(true) as SVGSVGElement;
    copy.removeAttribute("class");
    copy.removeAttribute("style");
    copy.setAttribute("viewBox", [b.x, b.y, b.w, b.h].join(" "));
    copy.setAttribute("width", String(b.w));
    copy.setAttribute("height", String(b.h));
    copy.firstElementChild!.removeAttribute("transform");
    copy.querySelectorAll("[data-handle]").forEach((e) => e.remove());
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({
      x: b.x,
      y: b.y,
      width: b.w,
      height: b.h,
      fill: "#101416",
    }))
      bg.setAttribute(k, String(v));
    copy.prepend(bg);
    const link = document.createElement("a");
    link.download = "signal-design.svg";
    link.href = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], {
        type: "image/svg+xml",
      }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const point = editing && middle(items, editing);
  return (
    <section
      className={"coding-panel " + css.board}
      aria-label="System design whiteboard"
    >
      <div className={css.top}>
        <strong>Whiteboard</strong>
        <button
          title="Undo"
          aria-label="Undo"
          disabled={!past.length}
          onClick={() => history()}
        >
          <Undo2 />
        </button>
        <button
          title="Redo"
          aria-label="Redo"
          disabled={!future.length}
          onClick={() => history(true)}
        >
          <Redo2 />
        </button>
        <button
          title="Download diagram as SVG"
          disabled={!items.length}
          onClick={download}
        >
          <Download /> Export
        </button>
      </div>
      <div className={css.surface}>
        <svg
          ref={svg}
          aria-label="Drawing canvas"
          tabIndex={0}
          className={css.canvas}
          style={{
            backgroundSize: 20 * view.scale + "px " + 20 * view.scale + "px",
            backgroundPosition: view.x + "px " + view.y + "px",
            cursor:
              tool === "select"
                ? "default"
                : tool === "pan"
                  ? "grab"
                  : "crosshair",
          }}
          onPointerDown={down}
          onPointerMove={(e) => update(e)}
          onPointerUp={(e) => {
            if (drag.current?.pointer !== e.pointerId) return;
            update(e, true);
            drag.current = null;
            setPreview(undefined);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
            setPreview(undefined);
          }}
          onDoubleClick={(e) => {
            const id = document
              .elementFromPoint(e.clientX, e.clientY)
              ?.closest("[data-shape]")
              ?.getAttribute("data-shape");
            const s = items.find((item) => item.id === id);
            if (s && s.kind !== "pen") edit(s);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              drag.current = null;
              setPreview(undefined);
              select("");
              setTool("select");
              return;
            }
            if (drag.current) return;
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
              e.preventDefault();
              history(e.shiftKey);
            } else if (e.key === "Delete" || e.key === "Backspace") {
              e.preventDefault();
              remove();
            } else if (e.key === "Enter" && current && current.kind !== "pen")
              edit(current);
          }}
        >
          <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
            <Drawing items={drawn} selected={selected} />
          </g>
        </svg>
        <div className={css.tools} role="group" aria-label="Drawing tools">
          {tools.map(([key, label, Icon]) => (
            <button
              key={key}
              title={label}
              aria-label={label}
              aria-pressed={tool === key}
              onClick={() => {
                setTool(key);
                select("");
                svg.current?.focus();
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
        {!drawn.length && (
          <div className={css.empty}>
            <strong>Sketch your architecture</strong>
            <span>Pick a shape and drag to draw.</span>
            <span>Double-click to label it.</span>
          </div>
        )}
        {editing && editing.kind !== "pen" && point && (
          <input
            className={css.input}
            style={{
              left: view.x + point.x * view.scale,
              top: view.y + point.y * view.scale,
            }}
            autoFocus
            onFocus={(e) => e.target.select()}
            aria-label="Diagram label"
            placeholder="Add a label"
            maxLength={64}
            defaultValue={editing.label}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                e.currentTarget.value = editing.label;
                e.currentTarget.blur();
              }
            }}
            onBlur={(e) => {
              const label = e.target.value.trim();
              if (label !== editing.label)
                commit(
                  items.map((s) => (s.id === editing.id ? { ...s, label } : s)),
                );
              edit(undefined);
              svg.current?.focus();
            }}
          />
        )}
        <div className={css.bottom}>
          <button
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => zoom(0.8)}
          >
            <Minus />
          </button>
          <button title="Fit diagram" aria-label="Fit diagram" onClick={fit}>
            <Scan />
            {Math.round(view.scale * 100)}%
          </button>
          <button
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => zoom(1.25)}
          >
            <Plus />
          </button>
          {current ? (
            <>
              {current.kind !== "pen" && (
                <button onClick={() => edit(current)}>
                  <PenLine /> Label
                </button>
              )}
              <button
                title="Delete selected"
                aria-label="Delete selected"
                onClick={remove}
              >
                <Trash2 />
              </button>
            </>
          ) : (
            <span>
              {tool === "arrow"
                ? "Drag between shapes to connect"
                : tools.find((t) => t[0] === tool)?.[1]}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
