"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import {
  getLocalInterestChoice,
  registerAppInterest,
  type InterestChoice,
} from "@/lib/waitlist";

type Props = {
  appId: string;
  appName: string;
  className?: string;
};

const OPTIONS: { choice: InterestChoice; label: string; icon: string }[] = [
  {
    choice: "waiting",
    label: "I'm waiting for it",
    icon: "mdi:hand-wave-outline",
  },
  {
    choice: "interested",
    label: "Looks interesting",
    icon: "mdi:thumb-up-outline",
  },
  {
    choice: "not_now",
    label: "Not for me",
    icon: "mdi:close-circle-outline",
  },
];

/**
 * Optional interest tap for in-progress apps.
 * Never shows public wait counts — those are admin-only.
 */
export default function AppInterestPrompt({
  appId,
  appName,
  className = "",
}: Props) {
  const [choice, setChoice] = useState<InterestChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setChoice(getLocalInterestChoice(appId));
  }, [appId]);

  async function onPick(next: InterestChoice) {
    if (busy || choice) return;
    setBusy(true);
    setError("");
    try {
      await registerAppInterest(appId, next);
      setChoice(next);
    } catch {
      setError("Couldn’t save that — try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  if (choice) {
    const thanks =
      choice === "waiting"
        ? "Thanks — we’ll keep you in mind for the plugin release."
        : choice === "interested"
          ? "Thanks for the signal. We’ll keep building."
          : "Thanks for the honest feedback.";
    return (
      <div
        className={`rounded-2xl border border-[#152238]/12 bg-[#f7f5f2] px-4 py-3 text-[13px] text-[#152238]/80 ${className}`}
        role="status"
      >
        <span className="inline-flex items-center gap-2">
          <Icon icon="mdi:check-circle" className="w-4 h-4 text-[#3d7ea6]" />
          {thanks}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-[#152238]/12 bg-[#f7f5f2] px-4 py-4 ${className}`}
    >
      <p className="text-[12px] tracking-[0.14em] uppercase text-[#152238]/55">
        Optional
      </p>
      <p className="mt-1 text-[14px] font-medium text-[#152238]">
        Want to tell us you’re waiting for {appName}?
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-[#152238]/65">
        Tap a choice if you like — we only use this privately. We won’t show
        wait numbers on the site.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {OPTIONS.map((opt) => (
          <button
            key={opt.choice}
            type="button"
            disabled={busy}
            onClick={() => void onPick(opt.choice)}
            className="inline-flex items-center gap-2 rounded-full border border-[#152238]/15 bg-white px-3.5 py-2 text-[12px] text-[#152238] hover:border-[#C56A2D]/50 hover:text-[#C56A2D] disabled:opacity-60"
          >
            <Icon icon={opt.icon} className="w-4 h-4" />
            {opt.label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="mt-2 text-[12px] text-[#b42318]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
