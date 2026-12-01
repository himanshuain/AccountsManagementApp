"use client";

import { useEffect, useState } from "react";
import { Plus, Receipt, Wallet, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Profile FAB + speed-dial. Owns open state so the profile list does not
 * re-render on toggle. Actions are absolutely positioned so footer height
 * (and list padding via ResizeObserver) stays stable.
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

  useEffect(() => {
    if (!open) return;
    const el = scrollRef?.current;
    if (!el) return;
    const onScroll = () => setOpen(false);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [open, scrollRef]);

  const close = () => setOpen(false);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button
            key="compose-scrim"
            type="button"
            aria-label="Dismiss menu"
            className="fixed inset-x-0 bottom-0 z-sticky h-[min(42dvh,22rem)] bg-gradient-to-t from-background via-background/70 to-transparent dark:from-background dark:via-background/75 dark:to-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={close}
          />
        )}
      </AnimatePresence>

      <div
        ref={footerRef}
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-chrome"
      >
        <div className="flex justify-end px-4 pb-[calc(1.25rem_+_env(safe-area-inset-bottom,0px))] pt-2">
          <div className="relative">
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  key="compose-actions"
                  className="pointer-events-auto absolute bottom-full right-0 mb-3 flex flex-col items-end gap-3"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  <button
                    type="button"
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
                      "flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium shadow-lg transition-colors active:scale-95 disabled:opacity-50",
                      pendingTotal > 0
                        ? isSupplier
                          ? "bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:text-rose-400"
                          : "bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-400"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    <Wallet className="h-4 w-4" strokeWidth={1.5} />
                    Pay lumpsum
                  </button>

                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => {
                      if (!isOnline) {
                        toast.error("Cannot add while offline");
                        return;
                      }
                      close();
                      onAdd?.();
                    }}
                    className="flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-lg ring-1 ring-border/50 transition-colors hover:bg-accent active:scale-95 disabled:opacity-50"
                  >
                    <Receipt className="h-4 w-4" strokeWidth={1.5} />
                    {isSupplier ? "Add transaction" : "Add udhar"}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setOpen(v => !v)}
              disabled={!isOnline}
              aria-label={open ? "Close" : "Open actions"}
              aria-expanded={open}
              className={cn(
                "pointer-events-auto relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-lg",
                "transition-[transform,background-color,box-shadow,color] duration-200",
                "active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                open
                  ? "bg-muted text-foreground hover:bg-accent"
                  : "bg-primary text-primary-foreground hover:scale-110 dark:shadow-[0_0_12px_hsl(var(--primary)/0.25),0_4px_16px_rgba(0,0,0,0.4)]"
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                {open ? (
                  <motion.span
                    key="compose-close"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, filter: "blur(4px)", rotate: -45, scale: 0.85 }}
                    animate={{ opacity: 1, filter: "blur(0px)", rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, filter: "blur(4px)", rotate: 45, scale: 0.85 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <X className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="compose-add"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, filter: "blur(4px)", rotate: 45, scale: 0.85 }}
                    animate={{ opacity: 1, filter: "blur(0px)", rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, filter: "blur(4px)", rotate: -45, scale: 0.85 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <Plus className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
