/** What happens to a date when his paw lands on it. */

/**
 * The number: flat under his paw, then it springs up big with a wobble as he
 * lifts it, lands, and hops once more. It leaps away from him (`side` is 1 when
 * he stands on its left), or he would hide it.
 */
const bounce = (side: 1 | -1): Keyframe[] => [
  { transform: "none", easing: "ease-out" },
  { transform: "scale(1.35, 0.4)", offset: 0.06 },
  { transform: "scale(1.35, 0.4)", offset: 0.17, easing: "cubic-bezier(0.15, 0.8, 0.4, 1)" },
  { transform: `translate(${side * 62}%, -42%) rotate(${side * 16}deg) scale(1.45, 1.7)`, offset: 0.34, easing: "ease-in-out" },
  { transform: `translate(${side * 58}%, -38%) rotate(${side * -10}deg) scale(1.6)`, offset: 0.47, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
  { transform: `translate(${side * 8}%, 0) scale(1.4, 0.65)`, offset: 0.61, easing: "ease-out" },
  { transform: `translateY(-26%) rotate(${side * 5}deg) scale(1.02, 1.18)`, offset: 0.75, easing: "ease-in" },
  { transform: "scale(1.12, 0.88)", offset: 0.87, easing: "ease-out" },
  { transform: "scale(0.98, 1.04)", offset: 0.94 },
  { transform: "none" },
];

/** Its emoji is tossed up out of the way. `rotate` adds to its usual tilt. */
const JUMP: Keyframe[] = [
  { scale: 1, translate: "0 0", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
  { scale: 1.35, translate: "0.9em -2.1em", rotate: "200deg", offset: 0.42, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
  { scale: 0.85, translate: "0 0", rotate: "374deg", offset: 0.8, easing: "ease-out" },
  { scale: 1, translate: "0 0", rotate: "374deg" },
];

/** The date at a point, or right beside it. */
function dateAt(x: number, y: number) {
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
    for (const element of document.elementsFromPoint(x + dx, y + dy)) {
      const date = element.closest<HTMLElement>(".strip .panel td");
      if (date?.textContent) return date;
    }
  }
  return null;
}

/** Makes the number there bounce, if there is one, and its emoji jump. Returns whether it did. */
export function press(x: number, y: number, side: 1 | -1) {
  const date = dateAt(x, y);
  date?.firstElementChild?.animate(bounce(side), { duration: 1100 });
  date?.querySelector(".emoji")?.animate(JUMP, { duration: 950, delay: 130 });
  return !!date;
}

/** Makes a word hop when he taps it. */
export function hop(word: HTMLElement) {
  word.animate(
    [
      { transform: "none", easing: "ease-out" },
      { transform: "scale(1.12, 0.6)", offset: 0.08 },
      { transform: "scale(1.12, 0.6)", offset: 0.2, easing: "cubic-bezier(0.15, 0.8, 0.4, 1)" },
      { transform: "translateY(-45%) rotate(-5deg) scale(1.18, 1.3)", offset: 0.4, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
      { transform: "scale(1.1, 0.8)", offset: 0.62, easing: "ease-out" },
      { transform: "translateY(-14%) rotate(2deg) scale(0.99, 1.08)", offset: 0.78, easing: "ease-in" },
      { transform: "none" },
    ],
    { duration: 950 },
  );
}
