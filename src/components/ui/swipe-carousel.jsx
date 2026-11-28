"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { motion, useMotionValue } from "motion/react";
import { cn } from "@/lib/utils";
import { UnavailableImageText } from "@/components/UnavailableImageText";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ONE_SECOND = 1000;
const AUTO_DELAY = ONE_SECOND * 10;
const DRAG_BUFFER = 36;

// Resize ImageKit URLs for carousel display to avoid mobile decode limits on very large originals.
function optimizeForCarousel(src) {
  if (!src || typeof src !== "string") return src;
  if (src.startsWith("data:")) return src;
  if (!src.includes("ik.imagekit.io")) return src;
  try {
    const url = new URL(src);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return src;
    const id = parts[0];
    const hasTransform = parts[1]?.startsWith("tr:");
    const filePath = hasTransform ? parts.slice(2).join("/") : parts.slice(1).join("/");
    url.pathname = `/${id}/tr:w-800,q-80,f-auto/${filePath}`;
    return url.toString();
  } catch {
    return src;
  }
}

/**
 * Swipeable image carousel for single or multiple images.
 */
export function SwipeCarousel({
  images = [],
  autoPlay = true,
  autoPlayDelay = AUTO_DELAY,
  showDots = true,
  showGradientEdges = true,
  className,
  aspectRatio = "aspect-video",
  unavailableLabel = "Photo",
  onImageClick,
  onSlideChange,
  activeIndex,
}) {
  const [imgIndex, setImgIndex] = useState(0);
  const dragX = useMotionValue(0);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef(null);

  useEffect(() => {
    if (activeIndex !== undefined && activeIndex >= 0 && activeIndex !== imgIndex) {
      setImgIndex(activeIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const normalizedImages = useMemo(
    () =>
      images.map(img => {
        const raw = typeof img === "string" ? { src: img } : img;
        return { ...raw, src: optimizeForCarousel(raw.src) };
      }),
    [images]
  );

  const [failedByIndex, setFailedByIndex] = useState({});

  useEffect(() => {
    setFailedByIndex({});
  }, [images]);

  useEffect(
    () => () => {
      if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
    },
    []
  );

  const count = normalizedImages.length;
  const isSingle = count <= 1;
  const allFailed =
    count > 0 && normalizedImages.every((_, idx) => failedByIndex[idx]);

  useEffect(() => {
    if (isSingle || !autoPlay) return;

    const intervalRef = setInterval(() => {
      if (dragX.get() === 0) {
        setImgIndex(pv => (pv === count - 1 ? 0 : pv + 1));
      }
    }, autoPlayDelay);

    return () => clearInterval(intervalRef);
  }, [isSingle, autoPlay, autoPlayDelay, count, dragX]);

  useEffect(() => {
    if (imgIndex >= count && count > 0) {
      setImgIndex(0);
    }
  }, [images.length, count, imgIndex]);

  useEffect(() => {
    onSlideChange?.(imgIndex);
  }, [imgIndex, onSlideChange]);

  const onDragEnd = () => {
    const x = dragX.get();
    if (x <= -DRAG_BUFFER && imgIndex < count - 1) {
      setImgIndex(pv => pv + 1);
    } else if (x >= DRAG_BUFFER && imgIndex > 0) {
      setImgIndex(pv => pv - 1);
    }
    if (Math.abs(x) > 8) {
      suppressClickRef.current = true;
      if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = setTimeout(() => {
        suppressClickRef.current = false;
      }, 350);
    }
    dragX.set(0);
  };

  const goTo = index => setImgIndex(Math.max(0, Math.min(count - 1, index)));

  if (count === 0) return null;

  if (allFailed) {
    return (
      <UnavailableImageText
        label={unavailableLabel}
        allCount={count}
        className={className}
        hint="re-attach when editing"
      />
    );
  }

  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-muted", className)}>
      <motion.div
        drag={isSingle ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.65}
        dragMomentum={false}
        style={{ x: dragX }}
        animate={{ translateX: `-${imgIndex * 100}%` }}
        transition={{ type: "spring", mass: 0.8, stiffness: 280, damping: 32 }}
        onDragEnd={onDragEnd}
        onDragStart={() => {
          suppressClickRef.current = true;
        }}
        className={cn("flex w-full items-center touch-pan-y", !isSingle && "cursor-grab active:cursor-grabbing")}
      >
        {normalizedImages.map((img, idx) => (
          <motion.div
            key={img.src + idx}
            className="w-full flex-none"
            onClickCapture={event => {
              if (suppressClickRef.current) {
                event.preventDefault();
                event.stopPropagation();
                suppressClickRef.current = false;
                if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
                return;
              }
              if (!failedByIndex[idx]) onImageClick?.(img, idx);
            }}
          >
            {failedByIndex[idx] ? (
              <UnavailableImageText
                label={unavailableLabel}
                index={idx}
                total={count}
                className="px-2 py-1 text-center"
                hint="re-attach when editing"
              />
            ) : (
              <div
                className={cn(
                  "relative w-full overflow-hidden rounded-2xl bg-muted",
                  aspectRatio
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.src}
                  alt={img.alt || `Image ${idx + 1}`}
                  className="absolute inset-0 h-full w-full select-none object-contain"
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  onError={() => setFailedByIndex(prev => ({ ...prev, [idx]: true }))}
                />
              </div>
            )}
          </motion.div>
        ))}
      </motion.div>

      {!isSingle && !allFailed && (
        <>
          <button
            type="button"
            onClick={() => goTo(imgIndex - 1)}
            disabled={imgIndex === 0}
            aria-label={`Previous ${unavailableLabel.toLowerCase()}`}
            className="absolute left-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/30 bg-black/55 text-white shadow-lg backdrop-blur transition enabled:hover:bg-black/75 disabled:pointer-events-none disabled:opacity-0"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo(imgIndex + 1)}
            disabled={imgIndex === count - 1}
            aria-label={`Next ${unavailableLabel.toLowerCase()}`}
            className="absolute right-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/30 bg-black/55 text-white shadow-lg backdrop-blur transition enabled:hover:bg-black/75 disabled:pointer-events-none disabled:opacity-0"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur">
            {imgIndex + 1} / {count}
          </span>
        </>
      )}

      {showDots && !isSingle && !allFailed && (
        <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5 backdrop-blur">
          {normalizedImages.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => goTo(idx)}
              aria-current={idx === imgIndex ? "true" : undefined}
              className={cn(
                "h-2 w-2 rounded-full transition-[width,background-color] duration-200",
                failedByIndex[idx]
                  ? "bg-red-300/70"
                  : idx === imgIndex
                    ? "w-5 bg-white"
                    : "bg-white/55 hover:bg-white/80"
              )}
              aria-label={
                failedByIndex[idx]
                  ? `${unavailableLabel} ${idx + 1} unavailable`
                  : `Go to ${unavailableLabel} ${idx + 1}`
              }
            />
          ))}
        </div>
      )}

      {showGradientEdges && !isSingle && !allFailed && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/20 to-transparent" />
      )}
    </div>
  );
}

export default SwipeCarousel;
