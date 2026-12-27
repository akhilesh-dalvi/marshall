import { useSyncExternalStore } from "react";

/** Whether Marshall may make a noise. Remembered for next time. */
const KEY = "muted";
const listeners = new Set<() => void>();
const blockListeners = new Set<() => void>();
let muted: boolean | null = null;
/** The browser is keeping him quiet until the first click. */
let blocked = false;

export function isMuted() {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) !== null;
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked; the choice then lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

export function onMuteChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setBlocked(next: boolean) {
  if (next === blocked) return;
  blocked = next;
  blockListeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  const stop = onMuteChange(listener);
  blockListeners.add(listener);
  return () => {
    stop();
    blockListeners.delete(listener);
  };
};

/** What the speaker button should show. */
export const useSound = () =>
  useSyncExternalStore(subscribe, () => (isMuted() ? "muted" : blocked ? "blocked" : "on"), () => "on" as const);
