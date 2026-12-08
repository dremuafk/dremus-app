"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { hasCamera } from "@/lib/landplot-web/picture-text";
import ActionButton from "./ActionButton";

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
  onToast?: (text: string, tone?: "success" | "info" | "warn" | "error") => void;
};

const ink = "#1F4E5F";

export default function ImportMenu({
  onChoice,
  className = "",
  onToast,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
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

  const pick = async (choice: ImportMenuChoice) => {
    const item = ITEMS.find((i) => i.id === choice);
    pendingChoice.current = choice;
    setOpen(false);
    if (!item?.accept) {
      onChoice(choice, null);
      return;
    }

    if (choice === "photo") {
      const cam = await hasCamera();
      if (!cam) {
        onToast?.(
          "No camera was found. Connect a camera, or use Import from gallery / Import files instead.",
          "warn",
        );
        pendingChoice.current = null;
        return;
      }
      if (cameraRef.current) {
        cameraRef.current.value = "";
        cameraRef.current.click();
      }
      return;
    }

    if (fileRef.current) {
      fileRef.current.accept = item.accept;
      fileRef.current.value = "";
      fileRef.current.click();
    }
  };

  const onFilePicked = (file: File | null) => {
    const choice = pendingChoice.current;
    pendingChoice.current = null;
    if (choice) onChoice(choice, file);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <ActionButton
        onClick={() => setOpen((v) => !v)}
        className="w-full h-11 rounded-xl border text-[13px] flex items-center justify-center gap-2"
        style={{ borderColor: ink, color: ink }}
        title="Import a file or picture"
      >
        <Icon icon="mdi:file-download-outline" className="w-5 h-5" />
        Import
        <Icon icon="mdi:menu-down" className="w-5 h-5" />
      </ActionButton>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => onFilePicked(e.target.files?.[0] ?? null)}
      />
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => onFilePicked(e.target.files?.[0] ?? null)}
      />
      {open ? (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-[60] rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <ActionButton
                onClick={() => pick(item.id)}
                className="w-full text-left px-4 py-2.5 text-[14px] hover:bg-black/5 rounded-none hover:scale-100"
                style={{ color: ink }}
                title={item.label}
                busyLabel="Opening…"
              >
                {item.label}
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
