
const STORAGE_KEY_PATTERN = /^[a-z0-9-]+\/[0-9]+-[a-z0-9]+\.[a-z]+$/i;

export function isDeletableStorageKey(s) {
  return typeof s === "string" && STORAGE_KEY_PATTERN.test(s);
}

export function getOrphanStorageKeysFromArray(currentList, initialList) {
  const initial = new Set(
    (Array.isArray(initialList) ? initialList : []).filter(isDeletableStorageKey)
  );
  return (Array.isArray(currentList) ? currentList : []).filter(
    key => isDeletableStorageKey(key) && !initial.has(key)
  );
}

export function getOrphanStorageKeysFromSingle(currentVal, initialVal) {
  if (!isDeletableStorageKey(currentVal)) return [];
  if (currentVal === initialVal) return [];
  return [currentVal];
}

export function deleteStorageKeysClient(keys) {
  for (const storageKey of keys) {
    if (!isDeletableStorageKey(storageKey)) continue;
    fetch("/api/upload/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storageKey }),
    }).catch(() => {});
  }
}

export function addSessionStorageKeys(setRef, keys) {
  if (!Array.isArray(keys)) return;
  for (const k of keys) {
    if (isDeletableStorageKey(k)) setRef.current.add(k);
  }
}

export function removeSessionStorageKeys(setRef, keys) {
  if (!Array.isArray(keys)) return;
  for (const k of keys) {
    setRef.current.delete(k);
  }
}

export function clearSessionStorageKeys(setRef) {
  setRef.current.clear();
}

export function drainSessionStorageKeysForCancel(setRef) {
  const keys = [...setRef.current].filter(isDeletableStorageKey);
  setRef.current.clear();
  return keys;
}
