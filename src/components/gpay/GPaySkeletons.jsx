import { cn } from "@/lib/utils";

/** Shimmer block — matches `.skeleton-hero` wave used on home */
export function Sk({ className, ...props }) {
  return <div className={cn("skeleton-hero", className)} {...props} aria-hidden />;
}

export function PersonListRowSkeleton({ className }) {
  return (
    <div className={cn("flex items-center gap-3 px-3 py-2.5", className)}>
      <Sk className="h-12 w-12 shrink-0 rounded-full" />
      <Sk className="h-3.5 max-w-[9rem] flex-1 rounded-md" />
      <Sk className="h-4 w-16 shrink-0 rounded-md" />
    </div>
  );
}

export function PersonListCardSkeleton({ rows = 4, className }) {
  return (
    <div
      className={cn(
        "divide-y divide-border/40 overflow-hidden rounded-2xl border border-border/50 bg-card/50",
        className
      )}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <PersonListRowSkeleton key={i} />
      ))}
    </div>
  );
}

export function StatCardSkeleton({ className }) {
  return (
    <div className={cn("stat-card", className)}>
      <Sk className="mb-1.5 h-4 w-4 rounded-md" />
      <Sk className="mb-1.5 h-3 w-14 rounded-md" />
      <Sk className="my-0.5 h-7 w-24 rounded-md" />
      <Sk className="mt-1 h-2.5 w-[4.5rem] rounded-md" />
    </div>
  );
}

export function SectionHeaderSkeleton({ className, withCount = true }) {
  return (
    <div className={cn("mb-2 flex w-full items-center justify-between gap-2", className)}>
      <div className="flex min-w-0 items-center gap-2">
        <Sk className="h-7 w-7 shrink-0 rounded-lg" />
        <Sk className="h-3.5 w-[5.5rem] rounded-md" />
        {withCount && <Sk className="h-4 w-7 rounded-full" />}
      </div>
      <Sk className="h-4 w-4 shrink-0 rounded-md" />
    </div>
  );
}

export function HomePageSkeleton({ className }) {
  return (
    <div className={cn("min-h-dvh bg-background lg:mx-auto lg:max-w-6xl xl:max-w-7xl", className)}>
      <div className="header-glass sticky top-0 z-sticky border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Sk className="h-12 min-w-0 flex-1 rounded-xl" />
          <Sk className="h-12 w-12 shrink-0 rounded-xl" />
          <Sk className="h-12 w-12 shrink-0 rounded-xl" />
        </div>
      </div>

      <section className="px-4 pt-4 pb-1">
        <SectionHeaderSkeleton withCount={false} />
        <Sk className="mt-1 h-3 w-52 max-w-full rounded-md" />
      </section>

      <div className="px-4 pt-2 pb-2">
        <div className="grid grid-cols-2 gap-3">
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      </div>

      {[0, 1].map(section => (
        <section key={section} className={cn("px-4", section === 1 ? "mt-5 pb-24" : "mt-4")}>
          <SectionHeaderSkeleton />
          <PersonListCardSkeleton rows={4} />
        </section>
      ))}
    </div>
  );
}

function TransactionBubbleSkeleton({ withThumb = true, partial = false }) {
  return (
    <div className={cn("flex items-start", withThumb && "gap-3.5")}>
      {withThumb && <Sk className="h-[104px] w-[84px] shrink-0 rounded-xl" />}
      <div
        className={cn(
          "min-w-0 flex-1 rounded-2xl border border-border bg-card p-4 shadow-sm",
          withThumb && "min-h-[104px]"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Sk className="h-6 w-[5.5rem] rounded-md" />
            <Sk className="h-5 w-16 rounded-full" />
          </div>
          <Sk className="h-3 w-12 shrink-0 rounded-md" />
        </div>
        {partial && <Sk className="mt-1.5 h-3 w-36 rounded-md" />}
        <div className="mt-3 space-y-1.5">
          <Sk className="h-3 w-full max-w-[14rem] rounded-md" />
          <Sk className="h-3 w-24 rounded-md opacity-70" />
        </div>
      </div>
    </div>
  );
}

function DateGroupSkeleton({ rows }) {
  return (
    <div className="date-group-card">
      <div className="date-group-card__header">
        <Sk className="h-9 w-36 rounded-full" />
      </div>
      <div className="date-group-card__body">
        {rows.map((row, i) => (
          <TransactionBubbleSkeleton key={i} withThumb={row.withThumb} partial={row.partial} />
        ))}
      </div>
    </div>
  );
}

export function PersonProfileSkeleton({ className, isSupplier = true }) {
  return (
    <div
      className={cn("flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-background", className)}
      aria-busy="true"
      aria-label="Loading profile"
    >
      <header className="header-glass shrink-0 border-b border-border">
        {/* Top row: back · avatar/name · actions */}
        <div className="flex items-center gap-2 px-4 py-3">
          <Sk className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Sk className="h-12 w-12 shrink-0 rounded-full ring-2 ring-primary/15" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Sk className="h-5 w-[7.5rem] max-w-[55%] rounded-md" />
                <Sk className="h-5 w-16 rounded-md" />
              </div>
              <Sk className="h-3 w-28 rounded-md" />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Sk className="h-10 w-10 rounded-full" />
            <Sk className="h-10 w-10 rounded-full" />
            <Sk className="h-10 w-10 rounded-full" />
          </div>
        </div>

        {isSupplier && (
          <div className="px-4 pb-1.5">
            <div className="flex gap-0.5 rounded-lg bg-muted p-0.5">
              <Sk className="h-8 flex-1 rounded-md bg-card shadow-sm" />
              <Sk className="h-8 flex-1 rounded-md opacity-50" />
            </div>
          </div>
        )}

        {/* Thin pending summary */}
        <div className="px-4 pb-2.5 pt-0.5">
          <div className="space-y-1.5 rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <Sk className="h-5 w-[7.25rem] rounded-full" />
              <div className="flex items-baseline gap-1">
                <Sk className="h-5 w-20 rounded-md" />
                <Sk className="h-3 w-10 rounded-md opacity-60" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Sk className="h-3 w-16 shrink-0 rounded-md" />
              <Sk className="h-1.5 min-w-0 flex-1 rounded-full" />
              <Sk className="h-3 w-16 shrink-0 rounded-md" />
            </div>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-8 overflow-hidden px-4 py-4">
        <DateGroupSkeleton
          rows={[
            { withThumb: true, partial: false },
            { withThumb: false, partial: true },
          ]}
        />
        <DateGroupSkeleton rows={[{ withThumb: true, partial: false }]} />
        <DateGroupSkeleton
          rows={[
            { withThumb: false, partial: false },
            { withThumb: true, partial: true },
          ]}
        />
      </div>

      {/* Compose FAB */}
      <div className="pointer-events-none flex shrink-0 justify-end px-4 pb-[calc(1rem_+_env(safe-area-inset-bottom,0px))] pt-2">
        <Sk className="h-14 w-14 rounded-full" />
      </div>
    </div>
  );
}

export function SettingsPageSkeleton({ className }) {
  return (
    <div className={cn("min-h-dvh bg-background", className)}>
      <div className="header-glass sticky top-0 z-sticky border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <Sk className="h-10 w-10 shrink-0 rounded-full" />
          <Sk className="h-6 w-24 rounded-md" />
        </div>
      </div>

      <div className="space-y-6 px-4 py-4 pb-safe">
        {[3, 2, 2].map((count, section) => (
          <div key={section}>
            <Sk className="mb-3 ml-1 h-3 w-20 rounded-md" />
            <div className="space-y-2">
              {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="stat-card flex items-center gap-3 p-3.5">
                  <Sk className="h-11 w-11 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Sk className="h-3.5 w-28 rounded-md" />
                    <Sk className="h-3 w-40 max-w-full rounded-md" />
                  </div>
                  <Sk className="h-5 w-5 shrink-0 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
