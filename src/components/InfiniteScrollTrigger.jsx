"use client";

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

export function InfiniteScrollTrigger({
  onLoadMore,
  hasMore,
  isLoading,
  loadedCount,
  totalCount,
  className = "",
}) {
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!hasMore || isLoading) return;

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !isLoading) {
          onLoadMore();
        }
      },
      {
        rootMargin: "200px", 
        threshold: 0.1,
      }
    );

    const currentRef = triggerRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [hasMore, isLoading, onLoadMore]);

  if (!hasMore && !isLoading) {
    return null;
  }

  const remaining = totalCount - loadedCount;

  return (
    <div ref={triggerRef} className={`flex items-center justify-center py-4 ${className}`}>
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading more...</span>
        </div>
      ) : hasMore ? (
        <button
          onClick={onLoadMore}
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Load more ({remaining > 0 ? `${remaining} remaining` : "..."})
        </button>
      ) : null}
    </div>
  );
}

export default InfiniteScrollTrigger;
