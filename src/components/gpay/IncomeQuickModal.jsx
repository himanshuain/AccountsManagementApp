"use client";

import { useState, useEffect, useMemo } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { getLocalDate, getMonthOptions } from "@/lib/date-utils";
import { BulkIncomeForm } from "@/components/settings";
import { cn } from "@/lib/utils";
import { Zap, CalendarRange, TrendingUp } from "lucide-react";
import { DragCloseDrawer } from "@/components/ui/drag-close-drawer";
import {
  FormDrawerHeader,
  FormSection,
  NO_SPIN_INPUT,
} from "@/components/form/FormDrawerUI";

/**
 * Quick Income Modal — single-day / monthly add or month-wise bulk entry
 */
export function IncomeQuickModal({
  open,
  onClose,
  onSubmit,
  incomeList = [],
  updateIncome,
}) {
  const today = getLocalDate();
  const [mode, setMode] = useState("quick");
  const [cashAmount, setCashAmount] = useState("");
  const [onlineAmount, setOnlineAmount] = useState("");
  const [date, setDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [isMonthly, setIsMonthly] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const monthOptions = useMemo(() => getMonthOptions(), []);

  const pastMonthlyEntries = useMemo(() => {
    return incomeList
      .filter(item => item.type === "monthly")
      .slice()
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }, [incomeList]);

  useEffect(() => {
    if (!open) {
      setMode("quick");
      setCashAmount("");
      setOnlineAmount("");
      setDate(today);
      setSelectedMonth(format(new Date(), "yyyy-MM"));
      setIsMonthly(false);
    }
  }, [open, today]);

  const handleSubmit = async e => {
    e?.preventDefault();
    const cash = Number(cashAmount) || 0;
    const online = Number(onlineAmount) || 0;
    const total = cash + online;

    if (total <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setSubmitting(true);
    const incomeDate = isMonthly ? `${selectedMonth}-01` : date;
    const result = await onSubmit({
      amount: total,
      cashAmount: cash,
      onlineAmount: online,
      date: incomeDate,
      type: isMonthly ? "monthly" : "daily",
    });

    if (result.success) {
      toast.success("Income added");
      setCashAmount("");
      setOnlineAmount("");
      setDate(today);
      setSelectedMonth(format(new Date(), "yyyy-MM"));
      setIsMonthly(false);
      onClose();
    } else {
      toast.error(result.error || "Failed to add");
    }
    setSubmitting(false);
  };

  const totalPreview = (Number(cashAmount) || 0) + (Number(onlineAmount) || 0);
  const needsFillHeight = mode === "bulk";

  return (
    <DragCloseDrawer
      open={open}
      onOpenChange={v => {
        if (!v && !submitting) onClose();
      }}
      height={needsFillHeight ? "h-[88dvh]" : isMonthly ? "h-[88dvh]" : "h-auto"}
      contentClassName={cn(needsFillHeight && "flex flex-col overflow-hidden pb-0")}
    >
      <div className={cn(needsFillHeight && "shrink-0")}>
        <FormDrawerHeader
          title="Add Income"
          icon={TrendingUp}
          subtitle={mode === "bulk" ? "Month grid" : isMonthly ? "Monthly" : null}
          onClose={onClose}
          onSubmit={mode === "quick" ? handleSubmit : undefined}
          isSubmitting={submitting}
          canSubmit={mode === "quick" && totalPreview > 0}
          actionLabel="Add income"
        />
      </div>

      <div
        className={cn(
          "px-4 py-4",
          needsFillHeight ? "flex min-h-0 flex-1 flex-col overflow-hidden pb-safe" : "pb-8"
        )}
      >
        <div className="mb-4 flex shrink-0 gap-1 rounded-2xl bg-muted/80 p-1">
          <button
            type="button"
            onClick={() => setMode("quick")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-medium transition-[background-color,color,box-shadow]",
              mode === "quick"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-medium transition-[background-color,color,box-shadow]",
              mode === "bulk"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            Bulk
          </button>
        </div>

        {mode === "quick" ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-muted p-3">
              <span className="text-sm font-medium">Monthly Income</span>
              <button
                type="button"
                onClick={() => setIsMonthly(!isMonthly)}
                className={cn(
                  "relative h-6 w-12 rounded-full transition-colors",
                  isMonthly ? "bg-primary" : "bg-muted-foreground/30"
                )}
                aria-pressed={isMonthly}
                aria-label="Toggle monthly income"
              >
                <div
                  className={cn(
                    "absolute top-1 h-4 w-4 rounded-full bg-white transition-transform",
                    isMonthly ? "translate-x-7" : "translate-x-1"
                  )}
                />
              </button>
            </div>

            <FormSection title="Amounts">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Cash
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={cashAmount}
                    onChange={e => setCashAmount(e.target.value)}
                    className={cn("input-hero h-12 font-mono text-lg", NO_SPIN_INPUT)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Online
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={onlineAmount}
                    onChange={e => setOnlineAmount(e.target.value)}
                    className={cn("input-hero h-12 font-mono text-lg", NO_SPIN_INPUT)}
                  />
                </div>
              </div>
            </FormSection>

            <FormSection title={isMonthly ? "Month" : "Date"}>
              {isMonthly ? (
                <select
                  value={selectedMonth}
                  onChange={e => setSelectedMonth(e.target.value)}
                  className="input-hero h-12"
                >
                  {monthOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="date"
                  value={date}
                  onChange={e => {
                    const selectedDate = e.target.value;
                    setDate(selectedDate > today ? today : selectedDate);
                  }}
                  max={today}
                  className="input-hero h-12"
                />
              )}
            </FormSection>

            {totalPreview > 0 && (
              <div className="overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-4 text-center shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Total
                </p>
                <p className="amount-positive mt-1 font-mono text-3xl font-bold tabular-nums">
                  ₹{totalPreview.toLocaleString("en-IN")}
                </p>
              </div>
            )}

            {isMonthly && (
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-medium">Past monthly entries</h3>
                  {pastMonthlyEntries.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {pastMonthlyEntries.length}
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {pastMonthlyEntries.length === 0 ? (
                    <p className="rounded-xl bg-muted/50 py-6 text-center text-sm text-muted-foreground">
                      No monthly income yet
                    </p>
                  ) : (
                    pastMonthlyEntries.map(item => {
                      const cash = Number(item.cashAmount) || 0;
                      const online = Number(item.onlineAmount) || 0;
                      const total = Number(item.amount) || cash + online;
                      const monthKey = String(item.date || "").slice(0, 7);
                      const isSelectedMonth = monthKey === selectedMonth;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedMonth(monthKey || selectedMonth)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors",
                            isSelectedMonth
                              ? "border-primary/40 bg-primary/10"
                              : "border-border/50 bg-muted/60 hover:bg-muted"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {format(new Date(item.date), "MMMM yyyy")}
                            </p>
                            {(cash > 0 || online > 0) && (
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {cash > 0 && `₹${cash.toLocaleString("en-IN")} cash`}
                                {cash > 0 && online > 0 && " · "}
                                {online > 0 && `₹${online.toLocaleString("en-IN")} online`}
                              </p>
                            )}
                          </div>
                          <p className="amount-positive shrink-0 font-mono text-sm font-semibold tabular-nums">
                            ₹{total.toLocaleString("en-IN")}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </form>
        ) : (
          <BulkIncomeForm
            embedded
            stickyFooter
            incomeList={incomeList}
            addIncome={onSubmit}
            updateIncome={updateIncome}
          />
        )}
      </div>
    </DragCloseDrawer>
  );
}

export default IncomeQuickModal;
