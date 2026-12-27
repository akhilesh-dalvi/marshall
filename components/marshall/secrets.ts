import { HEART } from "./extras";

/** Things he does if you know how to ask. No peeking. */
export type Secret = "treat" | "love";

/** The words, scrambled. */
const WORDS: Record<number, Secret> = { 588970055: "treat", 1186537477: "love" };
const LETTERS = 5;

function scramble(word: string) {
  let sum = 2166136261;
  for (const letter of word) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619);
  return sum >>> 0;
}

/** Listens for a secret word, typed anywhere on the page. Returns how to stop. */
export function listen(found: (secret: Secret) => void) {
  let typed = "";
  const onKey = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (!/^[a-z]$/i.test(event.key)) return;
    typed = (typed + event.key.toLowerCase()).slice(-LETTERS);
    const secret = WORDS[scramble(typed)];
    if (!secret) return;
    typed = "";
    found(secret);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}

/** Seconds from letting go of a fish until it lands. */
export const FALL = 0.55;

/** A fish, dropped so that it lands on a spot. `size` is in pixels. */
export function dropFish(layer: HTMLElement, x: number, y: number, size: number, side: 1 | -1) {
  const fish = document.createElement("span");
  fish.className = "fish";
  fish.textContent = "🐟";
  fish.style.fontSize = `${size}px`;
  // Nose towards him, so he starts at the right end.
  fish.style.transform = `scaleX(${side})`;
  layer.append(fish);
  fish.style.left = `${x - fish.offsetWidth / 2}px`;
  fish.style.top = `${y - fish.offsetHeight * 0.62}px`;
  fish.animate(
    [
      { translate: `0 ${-y - size}px`, rotate: "-50deg", easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
      { translate: "0 0", rotate: "8deg", offset: 0.55, easing: "ease-out" },
      { translate: `0 ${-size * 0.7}px`, rotate: "-10deg", offset: 0.72, easing: "ease-in" },
      { translate: "0 0", rotate: "0deg", offset: 0.88, easing: "ease-out" },
      { translate: `0 ${-size * 0.12}px`, offset: 0.94, easing: "ease-in" },
      { translate: "0 0" },
    ],
    { duration: (FALL / 0.55) * 1000 },
  );
  return {
    /** Eats it up to `share`, from the nose. */
    bite(share: number) {
      fish.style.clipPath = `inset(-20% -20% -20% ${share * 100}%)`;
      fish.animate([{ rotate: "0deg" }, { rotate: "-9deg" }, { rotate: "6deg" }, { rotate: "0deg" }], 220);
    },
    remove: () => fish.remove(),
  };
}

/** Hearts drifting up the whole page, for about this many seconds. */
export function floatHearts(layer: HTMLElement, width: number, height: number, seconds: number) {
  const count = Math.round(Math.min(46, Math.max(24, width / 26)));
  for (let i = 0; i < count; i++) {
    const size = 22 + Math.random() ** 1.6 * 50;
    // Spread evenly across, but not in a pattern.
    const x = ((i * 0.618) % 1) * width;
    const sway = (12 + Math.random() * 26) * (i % 2 ? 1 : -1);
    layer.insertAdjacentHTML("beforeend", `<svg class="heart" viewBox="0 0 20 20" width="${size}"><path d="${HEART}"/></svg>`);
    const heart = layer.lastElementChild as SVGElement;
    const rise = (share: number) => height + size - share * (height + size * 3);
    const at = (share: number, side: number) => `translate(${x + sway * side}px, ${rise(share)}px) rotate(${side * 14}deg)`;
    heart.animate(
      [
        { transform: at(0, 0), opacity: 0, easing: "ease-in-out" },
        { transform: at(0.25, 1), opacity: 1, offset: 0.25, easing: "ease-in-out" },
        { transform: at(0.5, -1), opacity: 1, offset: 0.5, easing: "ease-in-out" },
        { transform: at(0.75, 1), opacity: 1, offset: 0.75, easing: "ease-in-out" },
        { transform: at(1, 0), opacity: 0 },
      ],
      { duration: 3200 + Math.random() * 1600, delay: (i / count) * (seconds - 3.5) * 1000, fill: "both" },
    ).onfinish = () => heart.remove();
  }
}
