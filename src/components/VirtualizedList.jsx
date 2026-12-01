"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "@/lib/utils";

export function VirtualizedList({
  items = [],
  renderItem,
  estimateSize = 100,
  className = "",
  onEndReached,
  endReachedThreshold = 5,
  loading = false,
  overscan = 5,
}) {
  const parentRef = useRef(null);
  const endReachedCalledRef = useRef(false);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize,
    overscan,
  });

  const virtualItems = virtualizer.getVirtualItems();

  const handleScroll = useCallback(() => {
    if (!onEndReached || loading || endReachedCalledRef.current) return;

    const lastItem = virtualItems[virtualItems.length - 1];
    if (!lastItem) return;

    if (lastItem.index >= items.length - endReachedThreshold) {
      endReachedCalledRef.current = true;
      onEndReached();
      setTimeout(() => {
        endReachedCalledRef.current = false;
      }, 1000);
    }
  }, [virtualItems, items.length, endReachedThreshold, onEndReached, loading]);

  if (virtualItems.length > 0) {
    handleScroll();
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <div
      ref={parentRef}
      className={cn("h-[min(70dvh,24rem)] min-h-0 overflow-auto", className)}
      style={{ contain: "strict" }}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualItems.map(virtualItem => (
          <div
            key={virtualItem.key}
            data-index={virtualItem.index}
            ref={virtualizer.measureElement}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            {renderItem(items[virtualItem.index], virtualItem.index)}
          </div>
        ))}
      </div>

      {loading && (
        <div className="py-4 text-center text-sm text-muted-foreground">Loading more...</div>
      )}
    </div>
  );
}

export function SimpleVirtualList({ items = [], renderItem, batchSize = 20, className = "" }) {
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const loadMoreRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && visibleCount < items.length) {
          setVisibleCount(prev => Math.min(prev + batchSize, items.length));
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [visibleCount, items.length, batchSize]);

  useEffect(() => {
    if (items.length <= batchSize) {
      setVisibleCount(items.length);
    }
  }, [items.length, batchSize]);

  const visibleItems = items.slice(0, visibleCount);

  return (
    <div className={className}>
      {visibleItems.map((item, index) => renderItem(item, index))}

      {visibleCount < items.length && (
        <div ref={loadMoreRef} className="py-4 text-center text-sm text-muted-foreground">
          Scroll for more ({items.length - visibleCount} remaining)
        </div>
      )}
    </div>
  );
}

export default VirtualizedList;
