"use client";

export function useHaptics() {
  const lightImpact = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate(10);
    }

    try {
      if ("AudioContext" in window || "webkitAudioContext" in window) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext();
        const oscillator = ctx.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = 0;
        oscillator.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.001);
      }
    } catch (e) {
    }
  };

  const mediumImpact = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate(20);
    }
  };

  const heavyImpact = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate([30, 50, 30]);
    }
  };

  const success = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate([10, 30, 10]);
    }
  };

  const error = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate([50, 30, 50, 30, 50]);
    }
  };

  const selection = () => {
    if (typeof window === "undefined") return;

    if ("vibrate" in navigator) {
      navigator.vibrate(5);
    }
  };

  return {
    lightImpact,
    mediumImpact,
    heavyImpact,
    success,
    error,
    selection,
  };
}

export const haptics = {
  light: () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
  },
  medium: () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }
  },
  heavy: () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([30, 50, 30]);
    }
  },
  success: () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([10, 30, 10]);
    }
  },
  error: () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([50, 30, 50, 30, 50]);
    }
  },
};

export default useHaptics;
