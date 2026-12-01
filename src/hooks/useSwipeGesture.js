"use client";

import { useRef, useCallback } from "react";

export function useSwipeGesture(onSwipeDown, options = {}) {
  const {
    threshold = 100, 
    velocityThreshold = 0.3, 
  } = options;

  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);
  const touchCurrentY = useRef(0);

  const handleTouchStart = useCallback(e => {
    touchStartY.current = e.touches[0].clientY;
    touchCurrentY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
  }, []);

  const handleTouchMove = useCallback(e => {
    touchCurrentY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback(() => {
    const deltaY = touchCurrentY.current - touchStartY.current;
    const deltaTime = Date.now() - touchStartTime.current;
    const velocity = deltaY / deltaTime;

    if (deltaY > threshold || (deltaY > 50 && velocity > velocityThreshold)) {
      onSwipeDown?.();
    }
  }, [onSwipeDown, threshold, velocityThreshold]);

  return {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
  };
}

export default useSwipeGesture;
