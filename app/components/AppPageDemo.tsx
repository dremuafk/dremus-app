"use client";

import { useMemo, useState, type PointerEvent } from "react";

const W = 600;
const H = 400;
const CELL = 40;
const M_PER_CELL = 10;
const M_PER_PX = M_PER_CELL / CELL;

function shoelace(points: Array<[number, number]>): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

function perimeter(points: Array<[number, number]>, closed: boolean): number {
  let sum = 0;
  const n = points.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return sum;
}

export default function AppPageDemo({ hint }: { hint: string }) {
  const [points, setPoints] = useState<Array<[number, number]>>([]);

  const stats = useMemo(() => {
    const m2 = points.length >= 3 ? shoelace(points) * M_PER_PX * M_PER_PX : 0;
    const per = points.length >= 2 ? perimeter(points, points.length >= 3) * M_PER_PX : 0;
    return { m2, per };
  }, [points]);

  function addPoint(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) * W) / rect.width;
    const py = ((event.clientY - rect.top) * H) / rect.height;
    const snap = CELL / 4;
    setPoints((prev) => [...prev, [Math.round(px / snap) * snap, Math.round(py / snap) * snap]]);
  }

  const grid = [];
  for (let x = 0; x <= W; x += CELL) {
    grid.push(<line key={`v-${x}`} x1={x} y1={0} x2={x} y2={H} />);
  }
  for (let y = 0; y <= H; y += CELL) {
    grid.push(<line key={`h-${y}`} x1={0} y1={y} x2={W} y2={y} />);
  }

  return (
    <div className="mt-8 grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="application"
        aria-label="Drawing grid. Click to add plot corners."
        tabIndex={0}
        className="w-full h-auto bg-[#f0f4f8] border border-[#d5deea] rounded-2xl cursor-crosshair touch-none"
        onPointerDown={addPoint}
        onKeyDown={(event) => {
          if (event.key === "Backspace" || event.key === "Delete") {
            event.preventDefault();
            setPoints((prev) => prev.slice(0, -1));
          }
        }}
      >
        <g stroke="#152238" strokeOpacity="0.15">
          {grid}
        </g>
        <rect x="16" y={H - 30} width={CELL * 2} height="6" fill="#3d7ea6" />
        <text x="16" y={H - 38} fontSize="13" fill="#152238">
          20 m
        </text>
        <polygon
          points={points.map((point) => point.join(",")).join(" ")}
          fill="#3d7ea6"
          fillOpacity="0.25"
          stroke="#3d7ea6"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {points.map((point, index) => (
          <circle
            key={`${point[0]}-${point[1]}-${index}`}
            cx={point[0]}
            cy={point[1]}
            r="6"
            fill="#fff"
            stroke="#3d7ea6"
            strokeWidth="3"
          />
        ))}
        {points.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="18" fill="#5b6b80">
            Click to add corners
          </text>
        )}
      </svg>
      <div className="rounded-2xl border border-[#d5deea] bg-white p-5 shadow-sm" aria-live="polite">
        <div className="flex justify-between py-3 border-b border-[#d5deea]">
          <span>Corners</span>
          <b className="tabular-nums text-[#3d7ea6]">{points.length}</b>
        </div>
        <div className="flex justify-between py-3 border-b border-[#d5deea]">
          <span>Area</span>
          <b className="tabular-nums text-[#3d7ea6]">{Math.round(stats.m2).toLocaleString("en-US")} m²</b>
        </div>
        <div className="flex justify-between py-3 border-b border-[#d5deea]">
          <span>Hectares</span>
          <b className="tabular-nums text-[#3d7ea6]">{(stats.m2 / 10000).toFixed(4)} ha</b>
        </div>
        <div className="flex justify-between py-3 border-b border-[#d5deea]">
          <span>Perimeter</span>
          <b className="tabular-nums text-[#3d7ea6]">{stats.per.toFixed(1)} m</b>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="h-11 px-5 rounded-[60px] border border-[#152238]/20 text-[12px] tracking-[0.15em] uppercase"
            onClick={() => setPoints((prev) => prev.slice(0, -1))}
          >
            Undo
          </button>
          <button
            type="button"
            className="h-11 px-5 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
            onClick={() => setPoints([])}
          >
            Reset
          </button>
        </div>
        {hint ? <p className="mt-4 text-sm text-[#152238]/70">{hint}</p> : null}
      </div>
    </div>
  );
}
