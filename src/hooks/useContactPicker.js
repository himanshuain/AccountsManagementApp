"use client";

import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

export function useContactPicker() {
  const [isSupported, setIsSupported] = useState(false);
  const [isPicking, setIsPicking] = useState(false);

  useEffect(() => {
    const supported = "contacts" in navigator && "ContactsManager" in window;
    setIsSupported(supported);
  }, []);

  const pickContact = useCallback(async () => {
    if (!isSupported) {
      toast.error("Contact picker is not supported on this device");
      return null;
    }

    setIsPicking(true);
    try {
      const props = ["tel", "name"];
      const opts = { multiple: false };

      const contacts = await navigator.contacts.select(props, opts);

      if (contacts && contacts.length > 0) {
        const contact = contacts[0];
        const phone = contact.tel && contact.tel.length > 0 ? contact.tel[0] : null;
        const name = contact.name && contact.name.length > 0 ? contact.name[0] : null;

        let cleanedPhone = phone;
        if (phone) {
          cleanedPhone = phone.replace(/[\s\-\(\)]/g, "");
          if (cleanedPhone.startsWith("+91")) {
            cleanedPhone = cleanedPhone.substring(3);
          } else if (cleanedPhone.startsWith("91") && cleanedPhone.length > 10) {
            cleanedPhone = cleanedPhone.substring(2);
          }
          if (cleanedPhone.length > 10) {
            cleanedPhone = cleanedPhone.slice(-10);
          }
        }

        return {
          name,
          phone: cleanedPhone,
          rawPhone: phone,
        };
      }

      return null;
    } catch (error) {
      if (error.name !== "InvalidStateError" && error.name !== "AbortError") {
        console.error("Contact picker error:", error);
        toast.error("Failed to access contacts");
      }
      return null;
    } finally {
      setIsPicking(false);
    }
  }, [isSupported]);

  const checkSupport = useCallback(() => {
    if (typeof window !== "undefined") {
      const supported = "contacts" in navigator && "ContactsManager" in window;
      setIsSupported(supported);
      return supported;
    }
    return false;
  }, []);

  return {
    isSupported,
    isPicking,
    pickContact,
    checkSupport,
  };
}

export default useContactPicker;
