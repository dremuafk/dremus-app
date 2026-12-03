"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";

/** Same labels/order as PC/Android `showPlotImportMenu`. */
export type ImportMenuChoice =
  | "photo"
  | "gallery"
  | "files"
  | "excel"
  | "csv"
  | "kmz"
  | "kml"
  | "package";

const ITEMS: { id: ImportMenuChoice; label: string; accept?: string }[] = [
  { id: "photo", label: "Take picture", accept: "image/*" },
  { id: "gallery", label: "Import from gallery", accept: "image/*" },
  {
    id: "files",
    label: "Import files",
    accept: ".csv,.txt,.tsv,.kml,.kmz,.xlsx,.xls,image/*",
  },
  { id: "excel", label: "Import Excel", accept: ".xlsx,.xls,.csv" },
  { id: "csv", label: "Import CSV", accept: ".csv,.txt,.tsv" },
  { id: "kmz", label: "Import KMZ", accept: ".kmz,.kml" },
  { id: "kml", label: "Import KML", accept: ".kml,.xml" },
  { id: "package", label: "Import saved plots", accept: ".json,.zip,.csv" },
];

type Props = {
  onChoice: (choice: ImportMenuChoice, file: File | null) => void;
  className?: string;
};

const ink = "#1F4E5F";

export default function ImportMenu({ onChoice, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const pendingChoice = useRef<ImportMenuChoice | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const pick = (choice: ImportMenuChoice) => {
    const item = ITEMS.find((i) => i.id === choice);
    pendingChoice.current = choice;
    setOpen(false);
    if (!item?.accept) {
      onChoice(choice, null);
      return;
    }
    if (fileRef.current) {
      fileRef.current.accept = item.accept;
      fileRef.current.value = "";
      fileRef.current.click();
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-11 rounded-xl border text-[13px] flex items-center justify-center gap-2"
        style={{ borderColor: ink, color: ink }}
      >
        <Icon icon="mdi:file-download-outline" className="w-5 h-5" />
        Import
        <Icon icon="mdi:menu-down" className="w-5 h-5" />
      </button>
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          const choice = pendingChoice.current;
          pendingChoice.current = null;
          if (choice) onChoice(choice, file);
        }}
      />
      {open ? (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-[60] rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => pick(item.id)}
                className="w-full text-left px-4 py-2.5 text-[14px] hover:bg-black/5"
                style={{ color: ink }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
