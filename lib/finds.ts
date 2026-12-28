import { useSyncExternalStore } from "react";

/** What there is to find. Easiest first. Each works with a finger as well as a cursor. */
export const FINDS = {
  meow: { emoji: "👋", what: "Said hello" },
  shower: { emoji: "🎉", what: "Started a party" },
  tidy: { emoji: "🧹", what: "Let him tidy up" },
  nap: { emoji: "😴", what: "Caught him napping" },
  dizzy: { emoji: "💫", what: "Made him dizzy" },
  purr: { emoji: "😻", what: "Made him purr" },
  zoomies: { emoji: "⚡", what: "Saw the zoomies" },
  lost: { emoji: "🚪", what: "Walked in on him" },
  treat: { emoji: "🐟", what: "Gave him a treat" },
  love: { emoji: "💖", what: "Got a cuddle" },
};
export type Find = keyof typeof FINDS;

export const ALL = Object.keys(FINDS) as Find[];

/** Remembered in this browser. */
const KEY = "found";
const NONE: Find[] = [];
const listeners = new Set<() => void>();
let found: Find[] | null = null;

export function foundSoFar(): Find[] {
  if (!found) {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      found = Array.isArray(saved) ? ALL.filter((find) => saved.includes(find)) : NONE;
    } catch {
      found = NONE;
    }
  }
  return found;
}

export function addFind(find: Find) {
  // Another tab may have found something in the meantime.
  const before = foundSoFar();
  found = null;
  const now = new Set([...before, ...foundSoFar(), find]);
  found = ALL.filter((each) => now.has(each));
  try {
    localStorage.setItem(KEY, JSON.stringify(found));
  } catch {
    // Storage can be blocked; the count then lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useFinds = () => useSyncExternalStore(subscribe, foundSoFar, () => NONE);
