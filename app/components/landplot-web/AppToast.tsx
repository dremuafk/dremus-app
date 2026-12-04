"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

export type ToastTone = "success" | "info" | "warn" | "error";

export type ToastAction = {
  label: string;
  kind?: "primary" | "danger" | "ghost";
  onClick: () => void;
};

export type ToastInput = {
  defaultValue?: string;
  placeholder?: string;
  submitLabel?: string;
  onSubmit: (value: string) => void;
  onCancel?: () => void;
};

export type ToastState = {
  id: number;
  text: string;
  tone: ToastTone;
  /** Auto-hide after ms. null = stay until dismissed / action. */
  durationMs?: number | null;
  actions?: ToastAction[];
  input?: ToastInput;
} | null;

type Props = {
  toast: ToastState;
  onDismiss: () => void;
  /** Auto-hide after ms when toast has no actions/input (default 2800). */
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

/** Bottom colorful toast — auto-dismisses; use instead of alerts/confirms. */
export default function AppToast({
  toast,
  onDismiss,
  durationMs = 2800,
}: Props) {
  const [inputValue, setInputValue] = useState("");

  useEffect(() => {
    if (!toast) return;
    setInputValue(toast.input?.defaultValue ?? "");
  }, [toast]);

  useEffect(() => {
    if (!toast) return;
    if (toast.actions?.length || toast.input) return;
    const ms = toast.durationMs === null ? null : (toast.durationMs ?? durationMs);
    if (ms == null) return;
    const t = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(t);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;
  const tone = TONE[toast.tone];
  const interactive = !!(toast.actions?.length || toast.input);

  return (
    <div
      className="fixed left-1/2 z-[12000] w-[min(92vw,26rem)] -translate-x-1/2 pointer-events-auto"
      style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom, 0px))" }}
      role="status"
      aria-live="polite"
    >
      <div
        className="rounded-2xl px-4 py-3 shadow-lg border flex flex-col gap-3"
        style={{
          background: tone.bg,
          color: tone.fg,
          borderColor: tone.border,
        }}
      >
        <div className="flex items-start gap-3">
          <Icon icon={tone.icon} className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="flex-1 text-[13px] font-semibold leading-snug">
            {toast.text}
          </p>
          {!interactive ? (
            <button
              type="button"
              onClick={onDismiss}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Dismiss"
            >
              <Icon icon="mdi:close" className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {toast.input ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              toast.input?.onSubmit(inputValue);
            }}
          >
            <input
              autoFocus
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={toast.input.placeholder}
              className="w-full h-10 px-3 rounded-xl border border-black/10 bg-white text-[14px] text-[#1F4E5F]"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  toast.input?.onCancel?.();
                  onDismiss();
                }}
                className="h-9 px-3 rounded-xl text-[12px] font-semibold opacity-80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-3 rounded-xl text-[12px] font-semibold text-white"
                style={{ background: "#1F4E5F" }}
              >
                {toast.input.submitLabel || "Save"}
              </button>
            </div>
          </form>
        ) : null}

        {toast.actions?.length ? (
          <div className="flex gap-2 justify-end flex-wrap">
            {toast.actions.map((action) => {
              const kind = action.kind || "ghost";
              const style =
                kind === "primary"
                  ? { background: "#1F4E5F", color: "#fff" }
                  : kind === "danger"
                    ? { background: "#8B2E2E", color: "#fff" }
                    : {
                        background: "transparent",
                        color: tone.fg,
                        border: `1px solid ${tone.border}`,
                      };
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={action.onClick}
                  className="h-9 px-3 rounded-xl text-[12px] font-semibold"
                  style={style}
                >
                  {action.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
