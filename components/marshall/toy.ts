type Point = { x: number; y: number };
type Bead = Point & { px: number; py: number };

/** The colours of his real one. */
const COLOURS = ["#ee5d62", "#f7c948", "#5fb760", "#4f9fe0", "#ee5d62", "#f7c948", "#5fb760", "#4f9fe0", "#ee5d62"];
/** Pixels between pompoms, and how big they are. */
const GAP = 8.5;
const RADIUS = 7.5;
/** The string between your finger and the toy. */
const STRING = 40;
const STEP = 1 / 120;

/** A fluffy ball: a circle with a bumpy edge. */
const POMPOM = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2;
  const r = RADIUS * (i % 2 ? 0.86 : 1.1);
  return `${(Math.cos(angle) * r).toFixed(1)},${(Math.sin(angle) * r).toFixed(1)}`;
}).join(" ");

export type Hands = { onGrab: () => void; onMove: (finger: Point, at: number) => void; onDrop: () => void };

/**
 * Marshall's rainbow toy, for screens without a cursor: a string of pompoms
 * that you drag about with a finger, for him to chase.
 */
export class Toy {
  /** Seconds since anyone, you or him, last had hold of it. */
  idle = 0;

  private beads: Bead[] = [];
  private element = document.createElement("div");
  private balls: SVGPolygonElement[] = [];
  private thread: SVGPathElement;
  private handle: HTMLElement;
  /** What it hangs from: your finger, or his mouth. */
  private anchor: (Point & { by: "finger" | "mouth"; id: number }) | null = null;
  private width = 0;
  private floor = 0;
  private left = 0;
  private resting = false;

  constructor(layer: HTMLElement, private hands: Hands) {
    this.element.className = "toy";
    // All the white edges go underneath, so they make one outline.
    const edges = COLOURS.map(() => `<polygon class="edge" points="${POMPOM}"/>`).join("");
    const balls = COLOURS.map((fill) => `<polygon fill="${fill}" points="${POMPOM}"/>`).join("");
    this.element.innerHTML = `<svg><path/>${edges}${balls}</svg><div></div>`;
    this.balls = [...this.element.querySelectorAll("polygon")];
    this.thread = this.element.querySelector("path")!;
    this.handle = this.element.lastElementChild as HTMLElement;
    this.handle.addEventListener("pointerdown", this.grab);
    this.handle.addEventListener("pointermove", this.move);
    this.handle.addEventListener("pointerup", this.drop);
    this.handle.addEventListener("pointercancel", this.drop);
    layer.append(this.element);
  }

  get held() {
    return this.anchor?.by === "finger";
  }

  get moving() {
    return !this.resting;
  }

  /** The part of it he goes for: past the middle, where it wriggles most. */
  get spot(): Point {
    const { x, y } = this.beads[5];
    return { x, y };
  }

  resize(width: number, floor: number, start: Point) {
    if (!this.beads.length) {
      this.beads = COLOURS.map((_, i) => {
        const x = start.x + (i - 4) * GAP;
        const y = start.y + Math.sin(i * 0.8) * 5;
        return { x, y, px: x, py: y };
      });
    } else {
      const dx = (width / this.width - 1) * this.spot.x;
      const dy = (floor / this.floor - 1) * this.spot.y;
      for (const bead of this.beads) {
        bead.x += dx;
        bead.px += dx;
        bead.y += dy;
        bead.py += dy;
      }
    }
    this.width = width;
    this.floor = floor;
    this.resting = false;
  }

  /** A smack from him sends it sliding. */
  bat(side: 1 | -1, hard: boolean) {
    const power = (hard ? 560 : 400) * (0.8 + Math.random() * 0.4) * STEP;
    const angle = (Math.random() - 0.62) * 1.7;
    this.beads.forEach((bead, i) => {
      const share = 0.55 + 0.45 * Math.sin((i / 8) * Math.PI);
      bead.px = bead.x - side * Math.cos(angle) * power * share;
      bead.py = bead.y - Math.sin(angle) * power * share;
    });
    this.wake();
  }

  /** A wriggle, to catch your eye. */
  twitch() {
    this.beads.forEach((bead, i) => {
      bead.py = bead.y + Math.sin(i * 1.3) * 1.7;
    });
    this.wake();
  }

  /** Marshall takes it in his mouth, or lets go of it. `front` is whether his face is on our side. */
  carry(mouth: Point | null, front = false) {
    if (this.held) return;
    this.anchor = mouth && { ...mouth, by: "mouth", id: -1 };
    this.element.classList.toggle("carried", front);
    // It drops from there to the ground.
    if (!mouth) {
      for (const bead of this.beads) {
        bead.px = bead.x - (bead.x - bead.px) * 0.15;
        bead.py = bead.y - 1.5;
      }
    }
    this.wake();
  }

  step(dt: number) {
    this.idle = this.held ? 0 : this.idle + dt;
    if (this.resting && !this.anchor) return;
    this.left = Math.min(this.left + dt, 0.05);
    let moved = 0;
    while (this.left >= STEP) {
      this.left -= STEP;
      moved = this.simulate();
    }
    if (!this.anchor && moved < 0.012) this.resting = true;
    this.draw();
  }

  private simulate() {
    const { anchor, beads } = this;
    // Your hand comes from below, so it floats up out from under your finger.
    const lift = anchor?.by === "finger" ? -1500 : anchor ? 900 : 0;
    const drag = anchor ? 0.93 : 0.955;
    let moved = 0;
    for (const bead of beads) {
      const vx = (bead.x - bead.px) * drag;
      const vy = (bead.y - bead.py) * drag;
      bead.px = bead.x;
      bead.py = bead.y;
      bead.x += vx;
      bead.y += vy + lift * STEP * STEP;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
    }
    for (let pass = 0; pass < 8; pass++) {
      if (anchor) {
        const reach = anchor.by === "finger" ? STRING : 1;
        const [first] = beads;
        const d = Math.hypot(first.x - anchor.x, first.y - anchor.y);
        if (d > reach) {
          first.x = anchor.x + ((first.x - anchor.x) / d) * reach;
          first.y = anchor.y + ((first.y - anchor.y) / d) * reach;
        }
      }
      for (let i = 1; i < beads.length; i++) {
        apart(beads[i - 1], beads[i], GAP, GAP, anchor && i === 1 ? 1 : 0.5);
        // Too stuffed to fold in half.
        if (i > 1) apart(beads[i - 2], beads[i], GAP * 1.65, Infinity, 0.5);
      }
    }
    for (const bead of beads) {
      bead.x = Math.min(this.width - 12, Math.max(12, bead.x));
      bead.y = Math.min(this.floor - 10, Math.max(12, bead.y));
    }
    return moved;
  }

  private draw() {
    const { beads, balls, anchor, thread, handle } = this;
    beads.forEach(({ x, y }, i) => {
      const next = beads[Math.min(i + 1, beads.length - 1)];
      const last = beads[Math.max(i - 1, 0)];
      const angle = (Math.atan2(next.y - last.y, next.x - last.x) * 180) / Math.PI;
      const at = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(0)})`;
      balls[i].setAttribute("transform", at);
      balls[i + beads.length].setAttribute("transform", at);
    });
    const [{ x, y }] = beads;
    thread.setAttribute("d", anchor?.by === "finger" ? `M${anchor.x} ${anchor.y}L${x} ${y}` : "");
    const middle = beads[4];
    handle.style.transform = `translate(${middle.x}px, ${middle.y}px) translate(-50%, -50%)`;
  }

  private wake() {
    this.resting = false;
    this.idle = 0;
  }

  private grab = (event: PointerEvent) => {
    if (this.held) return;
    this.handle.setPointerCapture(event.pointerId);
    this.anchor = { x: event.clientX, y: event.clientY, by: "finger", id: event.pointerId };
    this.element.classList.remove("carried");
    this.wake();
    this.hands.onGrab();
  };

  private move = (event: PointerEvent) => {
    if (!this.anchor || this.anchor.id !== event.pointerId) return;
    this.anchor.x = event.clientX;
    this.anchor.y = event.clientY;
    this.hands.onMove({ x: event.clientX, y: event.clientY }, event.timeStamp);
  };

  private drop = (event: PointerEvent) => {
    if (this.anchor?.id !== event.pointerId) return;
    this.anchor = null;
    this.wake();
    this.hands.onDrop();
  };

  /** Takes it out of your fingers. */
  release() {
    if (!this.held) return;
    this.anchor = null;
    this.wake();
  }

  dispose() {
    this.element.remove();
  }
}

/** Moves two beads until they are between `least` and `most` apart. `share` is how much of that the second one does. */
function apart(a: Point, b: Point, least: number, most: number, share: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.01;
  const off = d < least ? d - least : d > most ? d - most : 0;
  if (!off) return;
  a.x += (dx / d) * off * (1 - share);
  a.y += (dy / d) * off * (1 - share);
  b.x -= (dx / d) * off * share;
  b.y -= (dy / d) * off * share;
}
