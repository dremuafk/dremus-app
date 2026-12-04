"use client";

import { useEffect } from "react";
import { Icon } from "@iconify/react";

export type ToastTone = "success" | "info" | "warn" | "error";

export type ToastState = {
  id: number;
  text: string;
  tone: ToastTone;
} | null;

type Props = {
  toast: ToastState;
  onDismiss: () => void;
  /** Auto-hide after ms (default 2800). */
  durationMs?: number;
};

const TONE: Record<
  ToastTone,
  { bg: string; fg: string; icon: string; border: string }
> = {
  success: {
    bg: "#E8F6EE",
    fg: "#1B5E3B",
    icon: "mdi:check-circle",
    border: "#7BC99A",
  },
  info: {
    bg: "#E7F1F7",
    fg: "#1F4E5F",
    icon: "mdi:information",
    border: "#7AAFC4",
  },
  warn: {
    bg: "#FFF6E5",
    fg: "#8C6A3D",
    icon: "mdi:alert",
    border: "#E0C089",
  },
  error: {
    bg: "#FDECEC",
    fg: "#8B2E2E",
    icon: "mdi:close-circle",
    border: "#E0A0A0",
  },
};

/** Bottom colorful toast — auto-dismisses; use instead of top banners/alerts. */
export default function AppToast({
  toast,
  onDismiss,
  durationMs = 2800,
}: Props) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(t);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;
  const tone = TONE[toast.tone];

  return (
    <div
      className="fixed left-1/2 z-[12000] w-[min(92vw,26rem)] -translate-x-1/2 pointer-events-auto"
      style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom, 0px))" }}
      role="status"
      aria-live="polite"
    >
      <div
        className="rounded-2xl px-4 py-3 shadow-lg border flex items-start gap-3"
        style={{
          background: tone.bg,
          color: tone.fg,
          borderColor: tone.border,
        }}
      >
        <Icon icon={tone.icon} className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="flex-1 text-[13px] font-semibold leading-snug">
          {toast.text}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className="opacity-70 hover:opacity-100 shrink-0"
          aria-label="Dismiss"
        >
          <Icon icon="mdi:close" className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
