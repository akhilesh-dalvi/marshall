"use client";

import { setMuted, useSound } from "@/lib/sound";

/** Turns Marshall's sound on and off. A dot shows while the browser won't let him be heard. */
export function SoundButton() {
  const sound = useSound();
  const label = { on: "Mute Marshall", muted: "Unmute Marshall", blocked: "Let Marshall make a sound" }[sound];
  return (
    <button
      className="sound"
      data-blocked={sound === "blocked" || undefined}
      onClick={() => setMuted(sound === "on")}
      aria-label={label}
      title={label}
    >
      <Speaker muted={sound !== "on"} />
    </button>
  );
}

function Speaker({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 7.7v4.6h2.7L9 15.7V4.3L5.2 7.7Z" fill="currentColor" />
      <path d={muted ? "m12.5 7.8 4.6 4.6m0-4.6-4.6 4.6" : "M12 7.6a3.5 3.5 0 0 1 0 4.8M14.4 5.2a6.9 6.9 0 0 1 0 9.6"} />
    </svg>
  );
}
