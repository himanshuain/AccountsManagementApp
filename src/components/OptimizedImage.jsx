"use client";

import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { getImageUrls, isCdnConfigured, isDataUrl } from "@/lib/image-url";

export function OptimizedImage({
  src,
  alt = "",
  className,
  containerClassName,
  width,
  height,
  quality = 80,
  priority = false,
  fill = false,
  onLoad,
  onClick,
  ...props
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isInView, setIsInView] = useState(priority);
  const [currentSrc, setCurrentSrc] = useState("");
  const [lqipSrc, setLqipSrc] = useState("");
  const imgRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!src) return;

    if (!isDataUrl(src)) {
      const urls = getImageUrls(src, { width, height, quality });
      setLqipSrc(urls.lqip);
      setCurrentSrc(urls.src);
    } else {
      setLqipSrc(src);
      setCurrentSrc(src);
    }
  }, [src, width, height, quality]);

  useEffect(() => {
    if (priority || !containerRef.current) {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setIsInView(true);
            observer.disconnect();
          }
        });
      },
      {
        rootMargin: "50px 0px", 
        threshold: 0.01,
      }
    );

    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, [priority]);

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  if (!src) return null;

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-hidden", containerClassName)}
      style={fill ? { position: "relative" } : { width, height }}
    >
      {}
      {lqipSrc && !isLoaded && (
        <img
          src={lqipSrc}
          alt=""
          aria-hidden="true"
          className={cn(
            "absolute inset-0 h-full w-full scale-110 object-cover blur-lg transition-opacity duration-300",
            isLoaded ? "opacity-0" : "opacity-100"
          )}
          style={fill ? { objectFit: "cover" } : undefined}
        />
      )}

      {}
      {isInView && currentSrc && (
        <img
          ref={imgRef}
          src={currentSrc}
          alt={alt}
          className={cn(
            "transition-opacity duration-300",
            isLoaded ? "opacity-100" : "opacity-0",
            className
          )}
          style={
            fill
              ? {
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }
              : { width, height }
          }
          onLoad={handleLoad}
          onClick={onClick}
          loading="eager"
          decoding="async"
          {...props}
        />
      )}

      {}
      {!isInView && <div className={cn("absolute inset-0 animate-pulse bg-muted", className)} />}
    </div>
  );
}

export function ThumbnailImage({ src, alt = "", className, size = 150, ...props }) {
  const [thumbSrc, setThumbSrc] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!src) return;

    if (!isDataUrl(src)) {
      const urls = getImageUrls(src, {
        width: size,
        height: size,
        quality: 50,
      });
      setThumbSrc(urls.thumbnail || urls.src);
    } else {
      setThumbSrc(src);
    }
  }, [src, size]);

  if (!src) return null;

  return (
    <div
      className={cn("relative overflow-hidden", className)}
      style={{ width: size, height: size }}
    >
      {}
      {!isLoaded && <div className="absolute inset-0 animate-pulse bg-muted" />}

      {}
      {thumbSrc && (
        <img
          src={thumbSrc}
          alt={alt}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-200",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
          onLoad={() => setIsLoaded(true)}
          loading="eager"
          decoding="async"
          {...props}
        />
      )}
    </div>
  );
}

export default OptimizedImage;
