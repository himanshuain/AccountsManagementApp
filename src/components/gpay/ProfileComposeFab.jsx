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
            <div className="pointer-events-auto absolute bottom-full right-0 mb-3 flex flex-col items-end gap-3">
              <AnimatePresence initial={false}>
                {open && (
                  <motion.button
                    key="pay-lumpsum"
                    type="button"
                    disabled={!isOnline || pendingTotal <= 0}
                    initial={{ opacity: 0, y: 20, scale: 0.85 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.9 }}
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 28,
                      mass: 0.7,
                      delay: 0.04,
                    }}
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
                      "flex shrink-0 origin-bottom-right items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-lg active:scale-95 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100",
                      pendingTotal > 0
                        ? isSupplier
                          ? "bg-rose-600 hover:bg-rose-700"
                          : "bg-amber-600 hover:bg-amber-700"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    <Wallet className="h-4 w-4" strokeWidth={1.75} />
                    Pay lumpsum
                  </motion.button>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.button
                    key="add-txn"
                    type="button"
                    disabled={!isOnline}
                    initial={{ opacity: 0, y: 16, scale: 0.85 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 28,
                      mass: 0.7,
                    }}
                    onClick={() => {
                      if (!isOnline) {
                        toast.error("Cannot add while offline");
                        return;
                      }
                      close();
                      onAdd?.();
                    }}
                    className="flex shrink-0 origin-bottom-right items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-card-foreground shadow-lg hover:bg-muted active:scale-95 disabled:opacity-100 disabled:brightness-95"
                  >
                    <Receipt className="h-4 w-4" strokeWidth={1.75} />
                    {isSupplier ? "Add transaction" : "Add udhar"}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              onClick={() => setOpen(v => !v)}
              disabled={!isOnline}
              aria-label={open ? "Close" : "Open actions"}
              aria-expanded={open}
              animate={{
                backgroundColor: open ? "hsl(var(--muted))" : "hsl(var(--primary))",
                color: open
                  ? "hsl(var(--foreground))"
                  : "hsl(var(--primary-foreground))",
              }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "pointer-events-auto relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-lg",
                "active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                !open &&
                  "dark:shadow-[0_0_12px_hsl(var(--primary)/0.25),0_4px_16px_rgba(0,0,0,0.4)]"
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                {open ? (
                  <motion.span
                    key="compose-close"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <X className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="compose-add"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, rotate: 90, scale: 0.6 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: -90, scale: 0.6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Plus className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </div>
    </>
  );
}
