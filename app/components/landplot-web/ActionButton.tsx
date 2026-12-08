"use client";

import {
  forwardRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Icon } from "@iconify/react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  /** Shown while an async onClick is in flight. */
  busyLabel?: string;
  children: ReactNode;
  onClick?: (
    e: MouseEvent<HTMLButtonElement>,
  ) => void | Promise<void>;
};

/**
 * Clear hover affordance + spinner until async work finishes.
 */
const ActionButton = forwardRef<HTMLButtonElement, Props>(function ActionButton(
  { busyLabel, children, className = "", disabled, onClick, title, ...rest },
  ref,
) {
  const [busy, setBusy] = useState(false);
  const isDisabled = Boolean(disabled || busy);

  return (
    <button
      ref={ref}
      type="button"
      title={title}
      disabled={isDisabled}
      aria-busy={busy || undefined}
      className={`cursor-pointer transition duration-150 ease-out hover:brightness-95 hover:scale-[1.02] hover:shadow-sm active:scale-[0.98] disabled:cursor-wait disabled:opacity-55 disabled:hover:scale-100 disabled:hover:shadow-none ${className}`}
      onClick={(e) => {
        if (!onClick || isDisabled) return;
        const result = onClick(e);
        if (result != null && typeof (result as PromiseLike<void>).then === "function") {
          setBusy(true);
          void Promise.resolve(result).finally(() => setBusy(false));
        }
      }}
      {...rest}
    >
      {busy ? (
        <span className="inline-flex items-center justify-center gap-2">
          <Icon
            icon="mdi:loading"
            className="w-4 h-4 animate-spin shrink-0"
            aria-hidden
          />
          {busyLabel ? <span>{busyLabel}</span> : children}
        </span>
      ) : (
        children
      )}
    </button>
  );
});

export default ActionButton;
