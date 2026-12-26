"use client";

import { useState } from "react";
import type { PlotPoint } from "@/lib/landplot-web/geometry";

const ink = "#1F4E5F";

type Props = {
  onClose: () => void;
  onUse: (points: PlotPoint[]) => void;
};

export default function PasteCoordinatesPanel({ onClose, onUse }: Props) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [points, setPoints] = useState<PlotPoint[]>([]);

  const read = async () => {
    const { parseCoordinateText } = await import("@/lib/landplot-web/io");
    const parsed = parseCoordinateText(text);
    if (parsed.errors.length && !parsed.points.length) {
      setPoints([]);
      setStatus(parsed.errors[0]);
      return;
    }
    const next = parsed.records[0]?.points ?? parsed.points;
    setPoints(next);
    setStatus(
      next.length
        ? `Read ${next.length} point${next.length === 1 ? "" : "s"}. Check the table, then use them.`
        : "No coordinates were found.",
    );
  };

  return (
    <div className="fixed inset-0 z-[10030] bg-black/45 flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl overflow-hidden max-h-[88dvh] flex flex-col">
        <div className="px-4 py-3 border-b border-[#E2DDD4] flex items-center justify-between">
          <h3 className="font-bold text-[16px]">Paste coordinates</h3>
          <button type="button" onClick={onClose} className="text-[13px] opacity-70">
            Close
          </button>
        </div>
        <div className="p-4 space-y-3 overflow-y-auto">
          <p className="text-[13px] opacity-75">
            Paste a table copied from Excel, an email, or a document. Check the
            points before they are used.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder="P1  500000  995000"
            className="w-full px-3 py-2 rounded-xl border border-[#E2DDD4] text-[13px]"
          />
          <button
            type="button"
            onClick={() => void read()}
            className="h-11 px-4 rounded-xl text-white text-[13px] font-semibold"
            style={{ background: ink }}
          >
            Read pasted text
          </button>
          {status ? <p className="text-[13px]">{status}</p> : null}
          {points.length ? (
            <div className="rounded-xl border border-[#E2DDD4] overflow-hidden">
              <table className="w-full text-[12px]">
                <thead style={{ background: `${ink}12` }}>
                  <tr>
                    <th className="p-2 text-left">Point</th>
                    <th className="p-2 text-left">X</th>
                    <th className="p-2 text-left">Y</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr key={point.id} className="border-t border-[#E2DDD4]">
                      <td className="p-2">{point.name}</td>
                      <td className="p-2">{point.x}</td>
                      <td className="p-2">{point.y}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
        <div className="p-4 border-t border-[#E2DDD4] flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl border text-[13px]"
            style={{ borderColor: ink, color: ink }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!points.length}
            onClick={() => onUse(points)}
            className="h-11 flex-[1.3] rounded-xl text-white text-[13px] font-semibold disabled:opacity-50"
            style={{ background: ink }}
          >
            Use these points
          </button>
        </div>
      </div>
    </div>
  );
}
