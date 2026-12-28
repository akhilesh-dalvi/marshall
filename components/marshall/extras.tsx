import type { Ref } from "react";

import { Paw } from "@/components/paw";

/** The little lines where his paw lands, and how they come and go. */
export const SMACK: Keyframe[] = [
  { opacity: 1, scale: 0.7 },
  { opacity: 1, scale: 1, offset: 0.35 },
  { opacity: 1, scale: 1.05, offset: 0.65 },
  { opacity: 0, scale: 1.2 },
];
export const SMACK_TIME = { duration: 300, easing: "ease-out" };

const BURST = [-58, -29, 0, 29, 58]
  .map((degrees, i) => {
    const [x, y] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const end = i % 2 ? 24 : 27;
    return `M${(x * 17).toFixed(1)} ${(y * 17).toFixed(1)}L${(x * end).toFixed(1)} ${(y * end).toFixed(1)}`;
  })
  .join("");

export function Smack({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className="smack" viewBox="-30 -30 60 60">
      {/* They burst out ahead of the paw, never on top of it. */}
      {["edge", "line"].map((layer) => (
        <path key={layer} className={layer} d={BURST} />
      ))}
    </svg>
  );
}

export const HEART = "M10 17 3.6 10.6a4 4 0 0 1 6.4-4.7 4 4 0 0 1 6.4 4.7Z";

/** Signs over his head. `data-mood` picks which: asleep, meow, happy or dizzy. */
export function Mood({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="mood">
      <span className="asleep">z</span>
      <span className="asleep">z</span>
      <span className="asleep">z</span>
      <b className="meow">Meow!</b>
      {[0, 1, 2].map((i) => (
        <svg key={i} className="happy" viewBox="0 0 20 20">
          <path d={HEART} />
        </svg>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} className="dizzy" viewBox="0 0 20 20">
          <path d="m10 2 2.4 5.2 5.6.7-4.1 3.9 1 5.6L10 14.7l-4.9 2.7 1-5.6L2 7.9l5.6-.7Z" />
        </svg>
      ))}
    </div>
  );
}

/** How the count pops up over him when you find something, and how long it stays. */
export const NEWS: Keyframe[] = [
  { opacity: 0, scale: 0.4 },
  { opacity: 1, scale: 1.12, offset: 0.05 },
  { opacity: 1, scale: 1, offset: 0.09 },
  { opacity: 1, scale: 1, offset: 0.92 },
  { opacity: 0, scale: 0.9 },
];
export const NEWS_TIME = 3;

export function News({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="news">
      <div>
        <b>
          <Paw /> <span />
        </b>
        <small />
      </div>
    </div>
  );
}
