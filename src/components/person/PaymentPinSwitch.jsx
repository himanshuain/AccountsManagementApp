"use client";

import { Pin } from "lucide-react";
import { cn } from "@/lib/utils";

export function PaymentPinSwitch({ label, checked, disabled = false, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${checked ? "Unpin" : "Pin"} ${label}`}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "flex min-h-10 w-full items-center justify-between gap-3 rounded-xl border px-3 text-left transition-colors",
        checked
          ? "border-orange-500/30 bg-orange-500/10"
          : "border-border bg-muted/35 hover:bg-muted/60",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Pin
          className={cn(
            "h-4 w-4 shrink-0",
            checked ? "text-orange-500" : "text-muted-foreground"
          )}
        />
        <span className="truncate text-xs font-medium text-foreground">Pin {label}</span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          checked ? "bg-orange-500" : "bg-muted-foreground/30"
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
            checked && "translate-x-5"
          )}
        />
      </span>
    </button>
  );
}
