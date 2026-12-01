"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Receipt, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Profile FAB + speed-dial. Owns open state so the profile list does not
 * re-render on toggle. Actions are absolutely positioned so footer height
 * stays stable. Uses CSS transforms (not remounting motion springs) to avoid
 * iOS compositing flicker.
 */
export function ProfileComposeFab({
  footerRef,
  scrollRef,
  isOnline = true,
  isSupplier = true,
  pendingTotal = 0,
  onPayLumpsum,
  onAdd,
}) {
  const [open, setOpen] = useState(false);
  const openScrollTopRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef?.current;
    if (!el) return;
    openScrollTopRef.current = el.scrollTop;
    const onScroll = () => {
      // Ignore iOS rubber-band / chrome micro-scroll that fires on overlay paint.
      if (Math.abs(el.scrollTop - openScrollTopRef.current) < 12) return;
      setOpen(false);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [open, scrollRef]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label="Dismiss menu"
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        className={cn(
          "fixed inset-0 z-sticky bg-transparent transition-opacity duration-200 ease-out",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={close}
      />

      <div
        ref={footerRef}
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-chrome [transform:translateZ(0)]"
      >
        <div className="flex justify-end px-4 pb-[calc(1.25rem_+_env(safe-area-inset-bottom,0px))] pt-2">
          <div className="relative">
            <div
              className={cn(
                "absolute bottom-full right-0 mb-3 flex flex-col items-end gap-3 transition-[opacity,transform] duration-200 ease-out",
                open
                  ? "pointer-events-auto translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-2 opacity-0"
              )}
              aria-hidden={!open}
            >
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                disabled={!isOnline || pendingTotal <= 0}
                onClick={() => {
                  if (!isOnline) {
                    toast.error("Cannot pay while offline");
                    return;
                  }
                  if (pendingTotal <= 0) {
                    toast.info("No pending amount");
                    return;
                  }
                  close();
                  onPayLumpsum?.();
                }}
                className={cn(
                  "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform duration-200 ease-out active:scale-95 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100",
                  open ? "translate-y-0 delay-75" : "translate-y-2 delay-0",
                  pendingTotal > 0
                    ? isSupplier
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-amber-600 hover:bg-amber-700"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <Wallet className="h-4 w-4" strokeWidth={1.75} />
                Pay lumpsum
              </button>

              <button
                type="button"
                tabIndex={open ? 0 : -1}
                disabled={!isOnline}
                onClick={() => {
                  if (!isOnline) {
                    toast.error("Cannot add while offline");
                    return;
                  }
                  close();
                  onAdd?.();
                }}
                className={cn(
                  "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-card-foreground shadow-lg transition-transform duration-200 ease-out hover:bg-muted active:scale-95 disabled:opacity-100 disabled:brightness-95",
                  open ? "translate-y-0" : "translate-y-1"
                )}
              >
                <Receipt className="h-4 w-4" strokeWidth={1.75} />
                {isSupplier ? "Add transaction" : "Add udhar"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOpen(v => !v)}
              disabled={!isOnline}
              aria-label={open ? "Close" : "Open actions"}
              aria-expanded={open}
              className={cn(
                "pointer-events-auto relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-lg",
                "transition-[background-color,color,transform] duration-200 ease-out",
                "active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                open
                  ? "bg-muted text-foreground"
                  : "bg-primary text-primary-foreground dark:shadow-[0_0_12px_hsl(var(--primary)/0.25),0_4px_16px_rgba(0,0,0,0.4)]"
              )}
            >
              <span
                className={cn(
                  "absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out",
                  open
                    ? "rotate-0 scale-100 opacity-100"
                    : "rotate-90 scale-75 opacity-0"
                )}
              >
                <X className="h-6 w-6" strokeWidth={1.5} />
              </span>
              <span
                className={cn(
                  "absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out",
                  open
                    ? "-rotate-90 scale-75 opacity-0"
                    : "rotate-0 scale-100 opacity-100"
                )}
              >
                <Plus className="h-6 w-6" strokeWidth={1.5} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
