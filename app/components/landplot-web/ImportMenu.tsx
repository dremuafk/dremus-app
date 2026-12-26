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

const ITEMS: {
  id: ImportMenuChoice;
  label: string;
  accept?: string;
  /** Allow selecting more than one file at once. */
  multiple?: boolean;
}[] = [
  { id: "photo", label: "Take picture", accept: "image/*" },
  {
    id: "gallery",
    label: "Import from gallery",
    accept: "image/*",
    multiple: true,
  },
  {
    id: "files",
    label: "Import files",
    accept: ".csv,.txt,.tsv,.kml,.kmz,.xlsx,.xls,.zip,.lpkg,.json,image/*",
    multiple: true,
  },
  {
    id: "excel",
    label: "Import Excel",
    accept: ".xlsx,.xls,.csv",
    multiple: true,
  },
  {
    id: "csv",
    label: "Import CSV",
    accept: ".csv,.txt,.tsv",
    multiple: true,
  },
  {
    id: "kmz",
    label: "Import KMZ",
    accept: ".kmz,.kml",
    multiple: true,
  },
  {
    id: "kml",
    label: "Import KML",
    accept: ".kml,.xml",
    multiple: true,
  },
  {
    id: "package",
    label: "Import saved plots",
    accept: ".json,.zip,.csv,.lpkg",
    multiple: true,
  },
];

type Props = {
  onChoice: (choice: ImportMenuChoice, files: File[]) => void;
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
      onChoice(choice, []);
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
      fileRef.current.multiple = Boolean(item.multiple);
      fileRef.current.value = "";
      fileRef.current.click();
    }
  };

  const onFilesPicked = (list: FileList | null) => {
    const choice = pendingChoice.current;
    pendingChoice.current = null;
    if (!choice) return;
    const files = list ? Array.from(list) : [];
    onChoice(choice, files);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <ActionButton
        onClick={() => setOpen((v) => !v)}
        className="w-full h-11 rounded-xl border text-[13px] flex items-center justify-center gap-2"
        style={{ borderColor: ink, color: ink }}
        title="Import one or more files"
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
        onChange={(e) => onFilesPicked(e.target.files)}
      />
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => onFilesPicked(e.target.files)}
      />
      {open ? (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-[60] rounded-xl bg-white shadow-lg border border-black/10 overflow-hidden py-1">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <ActionButton
                onClick={() => pick(item.id)}
                className="w-full text-left px-4 py-2.5 text-[14px] hover:bg-black/5 rounded-none hover:scale-100"
                style={{ color: ink }}
                title={
                  item.multiple
                    ? `${item.label} (select multiple)`
                    : item.label
                }
                busyLabel="Opening…"
              >
                {item.label}
                {item.multiple ? (
                  <span className="ml-2 text-[11px] opacity-55">multi</span>
                ) : null}
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
