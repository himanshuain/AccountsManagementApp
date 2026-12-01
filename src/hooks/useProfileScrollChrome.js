"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Profile list padding synced to fixed header + footer heights.
 * Pending summary stays visible (no scroll-hide).
 */
export function useProfileScrollChrome(scrollRef, { enabled = true, layoutKey = "default" } = {}) {
  const [, setScrollEl] = useState(null);
  const headerRef = useRef(null);
  const footerRef = useRef(null);
  const summaryChromeRef = useRef(null);

  const headerH = useRef(0);
  const footerH = useRef(88);

  const bindScrollRef = useCallback(
    node => {
      scrollRef.current = node;
      setScrollEl(node);
    },
    [scrollRef]
  );

  const paintPadding = useCallback(() => {
    const listEl = scrollRef.current;
    if (!listEl) return;

    const summaryEl = summaryChromeRef.current;
    if (summaryEl) {
      summaryEl.style.opacity = "";
      summaryEl.style.maxHeight = "";
      summaryEl.style.pointerEvents = "";
    }

    const minPad = 12;
    listEl.style.paddingTop = `${Math.max(minPad, headerH.current)}px`;
    listEl.style.paddingBottom = `${Math.max(minPad, footerH.current)}px`;
  }, [scrollRef]);

  const measureHeights = useCallback(() => {
    const header = headerRef.current;
    const footer = footerRef.current;
    if (header) headerH.current = header.offsetHeight;
    if (footer) footerH.current = footer.offsetHeight;
    paintPadding();
  }, [paintPadding]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      measureHeights();
    });
    return () => cancelAnimationFrame(id);
  }, [layoutKey, measureHeights]);

  useEffect(() => {
    if (!enabled) {
      paintPadding();
      return;
    }
    measureHeights();
    let resizeRaf = null;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        measureHeights();
      });
    });
    const header = headerRef.current;
    const footer = footerRef.current;
    if (header) ro.observe(header);
    if (footer) ro.observe(footer);
    return () => ro.disconnect();
  }, [enabled, layoutKey, measureHeights, paintPadding]);

  const showChrome = useCallback(() => {
    measureHeights();
  }, [measureHeights]);

  return {
    headerRef,
    footerRef,
    summaryChromeRef,
    scrollRef: bindScrollRef,
    showChrome,
  };
}
