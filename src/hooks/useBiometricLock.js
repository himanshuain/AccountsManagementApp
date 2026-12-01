"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  RELOCK_TIMEOUT_MS,
  markUnlocked,
  clearUnlock,
  touchUnlockTimestamp,
  isUnlockValid,
  syncUnlockFromSessionOnMount,
  readBiometricSettingsFromStorage,
  writeBiometricSettingsToStorage,
} from "@/lib/biometricSession";

export function useBiometricLock() {
  const [settings, setSettings] = useState({
    enabled: false,
    protectIncome: false,
    protectReports: false,
  });
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const relockTimerRef = useRef(null);

  useEffect(() => {
    const checkBiometricAvailability = async () => {
      try {
        if (window.PublicKeyCredential) {
          const available =
            await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          setIsBiometricAvailable(available);
        } else {
          setIsBiometricAvailable(false);
        }
      } catch (error) {
        console.error("Error checking biometric availability:", error);
        setIsBiometricAvailable(false);
      }
      setIsChecking(false);
    };

    checkBiometricAvailability();
  }, []);

  useEffect(() => {
    const stored = readBiometricSettingsFromStorage();
    if (stored) {
      setSettings(prev => ({ ...prev, ...stored }));
    }
    setIsUnlocked(syncUnlockFromSessionOnMount());
  }, []);

  useEffect(() => {
    return () => {
      if (relockTimerRef.current) {
        clearTimeout(relockTimerRef.current);
      }
    };
  }, []);

  const updateSettings = useCallback(
    newSettings => {
      const updated = { ...settings, ...newSettings };
      setSettings(updated);
      writeBiometricSettingsToStorage(updated);
    },
    [settings]
  );

  const applyUnlock = useCallback(() => {
    setIsUnlocked(true);
    markUnlocked();
  }, []);

  const requestUnlock = useCallback(
    async (forceCheck = false) => {
      const stored = readBiometricSettingsFromStorage();
      const currentSettings = stored ? { ...settings, ...stored } : settings;

      if (!forceCheck && (!currentSettings.enabled || !isBiometricAvailable)) {
        applyUnlock();
        return { success: true };
      }

      if (!isBiometricAvailable) {
        return { success: false, error: "Biometric not available" };
      }

      try {
        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);

        const publicKeyCredentialRequestOptions = {
          challenge: challenge,
          timeout: 60000,
          userVerification: "required",
          rpId: window.location.hostname,
        };

        try {
          const credential = await navigator.credentials.get({
            publicKey: publicKeyCredentialRequestOptions,
            mediation: "required",
          });

          if (credential) {
            applyUnlock();
            return { success: true };
          }
        } catch (credError) {
          console.log("Credential get failed, trying alternative method");
        }

        const createOptions = {
          publicKey: {
            challenge: challenge,
            rp: {
              name: "Shop Manager",
              id: window.location.hostname,
            },
            user: {
              id: new Uint8Array([1]),
              name: "user@local",
              displayName: "Local User",
            },
            pubKeyCredParams: [
              { type: "public-key", alg: -7 }, 
              { type: "public-key", alg: -257 }, 
            ],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              userVerification: "required",
            },
            timeout: 60000,
          },
        };

        const newCredential = await navigator.credentials.create(createOptions);

        if (newCredential) {
          applyUnlock();
          return { success: true };
        }

        return { success: false, error: "Authentication failed" };
      } catch (error) {
        console.error("Biometric authentication error:", error);

        if (error.name === "NotAllowedError") {
          return { success: false, error: "Authentication cancelled" };
        }

        return { success: false, error: error.message || "Authentication failed" };
      }
    },
    [settings.enabled, isBiometricAvailable, applyUnlock]
  );

  const lock = useCallback(() => {
    if (relockTimerRef.current) {
      clearTimeout(relockTimerRef.current);
      relockTimerRef.current = null;
    }
    setIsUnlocked(false);
    clearUnlock();
  }, []);

  const startRelockTimer = useCallback(() => {
    if (relockTimerRef.current) {
      clearTimeout(relockTimerRef.current);
    }

    touchUnlockTimestamp();

    relockTimerRef.current = setTimeout(() => {
      setIsUnlocked(false);
      clearUnlock();
      relockTimerRef.current = null;
    }, RELOCK_TIMEOUT_MS);
  }, []);

  const cancelRelockTimer = useCallback(() => {
    if (relockTimerRef.current) {
      clearTimeout(relockTimerRef.current);
      relockTimerRef.current = null;
    }
  }, []);

  const isProtected = useCallback(
    section => {
      const stored = readBiometricSettingsFromStorage();
      const currentSettings = stored ? { ...settings, ...stored } : settings;

      if (!currentSettings.enabled) return false;

      switch (section) {
        case "income":
          return currentSettings.protectIncome;
        case "reports":
          return currentSettings.protectReports;
        case "biometric-settings":
          return true;
        default:
          return false;
      }
    },
    [settings]
  );

  const canAccess = useCallback(
    section => {
      if (!isProtected(section)) return true;

      if (isUnlockValid()) {
        return true;
      }

      return isUnlocked;
    },
    [isProtected, isUnlocked]
  );

  return {
    settings,
    updateSettings,
    isUnlocked,
    isBiometricAvailable,
    isChecking,
    requestUnlock,
    lock,
    isProtected,
    canAccess,
    startRelockTimer,
    cancelRelockTimer,
  };
}

export default useBiometricLock;