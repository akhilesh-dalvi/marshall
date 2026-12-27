import { CALM, REACH, type Action, type Marshall, type Snapshot } from "./cat";

/**
 * Every move Marshall has, for the sheet at /catwalk. These are filmed from
 * the same code that runs him on the calendar, so the sheet can't be out of date.
 */
export type Clip = {
  name: string;
  /** What sets it off on the calendar. */
  when: string;
  seconds: number;
  frames: number;
  /** What happens, in order. A single step without `from` goes round and round. */
  steps: { at: number; action?: Action; paw?: "L" | "R"; touch?: Marshall["touch"] }[];
  /** What he is doing beforehand. */
  from?: Action;
  /** Cat units a second. */
  speed?: number;
  /** Turns a second. */
  rolling?: number;
  /** Something he needs in the picture for it to make sense. */
  prop?: "emoji" | "button";
};

const once = (action: Action, paw?: "L" | "R") => [{ at: 0, action, paw }];
const BUTTON = { ahead: 0.45, below: 0.3 };

export const CLIPS: Clip[] = [
  { name: "Stand", when: "He has caught up with your cursor. He turns to face you.", seconds: CALM, frames: 32, steps: once("stand") },
  { name: "Walk", when: "Your cursor is close, or moving slowly.", seconds: 1 / 2.2, frames: 16, steps: once("walk"), speed: 1.2 },
  { name: "Run", when: "Your cursor gets away from him.", seconds: 1 / 2.6, frames: 12, steps: once("run"), speed: 3.6 },
  { name: "Sprint", when: "Your cursor is far away, like the other end of the screen.", seconds: 1 / 3, frames: 12, steps: once("run"), speed: 13.2 },
  { name: "Sit", when: "Your cursor has been still for a second or so.", seconds: CALM, frames: 32, steps: once("sit") },
  { name: "Zoomies", when: "Your cursor has been still for a while. He crouches, wiggles and tears around the screen.", seconds: 1.9, frames: 36, from: "sit", steps: [{ at: 0.1, action: "crouch" }, { at: 0.85, action: "run" }], speed: 13.2 },
  { name: "Meow", when: "You click on him, or your cursor has been still for 3 seconds. He asks once more after 10.", seconds: 1.4, frames: 24, from: "sit", steps: once("meow") },
  { name: "Lie down", when: "Your cursor has been still for 15 seconds. He sits longer in between than shown here.", seconds: 2.4, frames: 32, from: "stand", steps: [{ at: 0.15, action: "sit" }, { at: 1.1, action: "loaf" }] },
  { name: "Sleep", when: "Your cursor stays still.", seconds: CALM, frames: 32, steps: once("loaf") },
  { name: "Wake up", when: "You nudge the cursor while he sleeps. Move it further and he runs straight off.", seconds: 2.1, frames: 36, from: "loaf", steps: [{ at: 0.1, action: "wake" }] },
  { name: "Left paw", when: "You click, or click a special date.", seconds: 0.56, frames: 16, from: "stand", steps: once("pat", "L") },
  { name: "Right paw", when: "You right-click.", seconds: 0.56, frames: 16, from: "stand", steps: once("pat", "R") },
  { name: "Both paws", when: "You double-click, or click the middle button.", seconds: 0.7, frames: 20, from: "stand", steps: once("both") },
  { name: "Press a button", when: "You point at the toolbar, then click.", seconds: 1.7, frames: 28, from: "stand", prop: "button", steps: [{ at: 0.1, touch: BUTTON }, { at: 0.9, action: "pat" }] },
  { name: "Drag", when: "You drag an emoji, or click one so he fetches it.", seconds: (Math.PI * 2) / 9, frames: 16, steps: once("haul"), speed: 9 / (Math.PI * 2), prop: "emoji" },
  { name: "Spin and fall", when: "You shake the cursor hard.", seconds: 3.6, frames: 48, from: "stand", steps: once("fall") },
  { name: "Purr", when: "You rub the cursor gently from side to side.", seconds: 2.2, frames: 32, from: "stand", steps: once("purr") },
  { name: "Roll", when: "You scroll. Faster scrolling, faster rolling.", seconds: 0.64, frames: 24, steps: once("roll"), rolling: 1 / 0.64 },
  { name: "Glare", when: "You have left the emojis lying about for 10 seconds.", seconds: 1.1, frames: 16, from: "stand", steps: once("glare") },
  { name: "Swat", when: "Tidying up, after the glare.", seconds: 1.05, frames: 24, from: "stand", steps: once("swat") },
];

/** Something to hear at a frame: he starts a move, his paw lands, or he takes a stride. */
export type Heard = { what: "action" | "hit" | "stride"; action: Action };
export type Frame = Snapshot & { heard: Heard[] };

/** Plays a clip through without drawing it, keeping him as he was sixty times a second. */
export function film(cat: Marshall, clip: Clip, heading: number): Frame[] {
  const count = Math.round(clip.seconds * 60);
  const dt = clip.seconds / count;
  const steps = [...clip.steps];
  cat.reset(heading, clip.seconds === CALM ? CALM / 2 - 0.14 : Infinity);
  cat.rolling = clip.rolling ?? 0;
  if (clip.prop === "emoji") cat.touch = { ahead: REACH, below: 0 };
  // Something endless is filmed once it's well under way, so the ends meet.
  const lead = clip.from ? 90 : count * Math.ceil(3 / clip.seconds);
  cat.play(clip.from ?? steps.shift()!.action!);
  for (let i = 0; i < lead; i++) cat.advance(dt, clip.speed);

  let heard: Heard[] = [];
  let doing: Action | null = null;
  cat.onHit = () => heard.push({ what: "hit", action: cat.current });
  cat.onStride = () => heard.push({ what: "stride", action: cat.current });
  const frames = Array.from({ length: count }, (_, i) => {
    while (steps.length && steps[0].at <= i * dt + 0.0001) {
      const { action, paw, touch } = steps.shift()!;
      if (touch) cat.touch = touch;
      if (action) cat.play(action, paw);
    }
    if (cat.current !== doing) {
      doing = cat.current;
      heard.push({ what: "action", action: doing });
    }
    const now = { ...cat.snapshot(), heard };
    heard = [];
    cat.advance(dt, clip.speed);
    return now;
  });
  // What happens on the way round belongs to the first frame.
  frames[0].heard.push(...heard);
  cat.onHit = cat.onStride = null;
  return frames;
}

/** Where a clip's numbered frame is among the snapshots. */
export const frameAt = (clip: Clip, frame: number) => Math.round((frame * clip.seconds * 60) / clip.frames);
