import Matter from "matter-js";

const { Bodies, Body, Composite, Engine, Events } = Matter;

/** Something to hear: what happened, where across the page, and how hard. */
export type Noise = { what: "land" | "knock" | "gone" | "throw"; x: number; force: number; size: number };

const MAX = 40;
const WALL = 200;

export type Piece = {
  body: Matter.Body;
  element: HTMLSpanElement;
  size: number;
  /** Falling out through the floor, to make room for more. */
  sinking: boolean;
};

/** Emojis that fall, pile up, and can be grabbed, thrown and tapped. */
export class Emojis {
  pieces: Piece[] = [];
  /** Called when one is picked up, and when one is only clicked. */
  onGrab: (() => void) | null = null;
  onNoise: ((noise: Noise) => void) | null = null;
  onTap: ((piece: Piece) => void) | null = null;
  /** The one Marshall is dragging, and where his paws are. */
  carried: { piece: Piece; x: number; y: number } | null = null;

  /** Seconds since anyone played with them. */
  untouched = 0;

  private engine = Engine.create({ enableSleeping: true });
  private walls: Matter.Body[] = [];
  private width = 0;
  private floor = 0;
  private held: { piece: Piece; x: number; y: number; id: number; startX: number; startY: number; at: number } | null = null;
  private left = 0;
  private waiting: { emoji: string; at: number }[] = [];
  private time = 0;

  constructor(private layer: HTMLElement) {
    layer.addEventListener("pointerdown", this.grab);
    Events.on(this.engine, "collisionStart", ({ pairs }) => {
      for (const { bodyA, bodyB, collision } of pairs) {
        const { x, y } = collision.normal;
        const force = Math.abs((bodyA.velocity.x - bodyB.velocity.x) * x + (bodyA.velocity.y - bodyB.velocity.y) * y);
        // Settling and rolling about are silent.
        if (force < 1.6) continue;
        const body = bodyA.isStatic ? bodyB : bodyA;
        this.onNoise?.({ what: "land", x: body.position.x, force: Math.min(1, force / 14), size: (body.circleRadius ?? 20) / 0.46 });
      }
    });
    window.addEventListener("pointermove", this.move);
    window.addEventListener("pointerup", this.release);
    window.addEventListener("pointercancel", this.release);
  }

  resize(width: number, floor: number) {
    this.width = width;
    this.floor = floor;
    Composite.remove(this.engine.world, this.walls);
    const still = { isStatic: true, friction: 0.8, restitution: 0.2 };
    this.walls = [
      Bodies.rectangle(width / 2, floor + WALL / 2, width * 5, WALL, still),
      Bodies.rectangle(-WALL / 2, 0, WALL, floor * 6, still),
      Bodies.rectangle(width + WALL / 2, 0, WALL, floor * 6, still),
    ];
    Composite.add(this.engine.world, this.walls);
    for (const { body, size } of this.pieces) {
      const r = size / 2;
      Body.setPosition(body, { x: Math.min(width - r, Math.max(r, body.position.x)), y: Math.min(floor - r, body.position.y) });
      wake(body);
    }
  }

  /** While he cleans, the sides are open so things can fly out. */
  setOpen(open: boolean) {
    for (const wall of this.walls.slice(1)) wall.collisionFilter.mask = open ? 0 : 0xffffffff;
    // Turning walls back on would trap anything halfway out, so let it go.
    if (!open) for (const piece of [...this.pieces]) if (this.isOut(piece)) this.remove(piece);
  }

  drop(emojis: string[]) {
    this.untouched = 0;
    emojis.forEach((emoji, i) => this.waiting.push({ emoji, at: this.time + i * 0.07 }));
  }

  get count() {
    return this.pieces.length + this.waiting.length;
  }

  private add(emoji: string) {
    const resting = this.pieces.filter((piece) => !piece.sinking && piece !== this.held?.piece && piece !== this.carried?.piece);
    if (resting.length >= MAX) {
      // The oldest makes room by dropping out of the bottom of the window.
      resting[0].sinking = true;
      resting[0].body.collisionFilter.mask = 0;
      wake(resting[0].body);
    }
    const size = Math.min(56, Math.max(38, this.width * 0.045)) * (0.85 + Math.random() * 0.35);
    const x = size + Math.random() * (this.width - size * 2);
    const body = Bodies.circle(x, -size - Math.random() * 60, size * 0.46, {
      restitution: 0.45, friction: 0.35, frictionAir: 0.006, density: 0.002, sleepThreshold: 45,
    });
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.25);
    const element = document.createElement("span");
    element.textContent = emoji;
    element.style.fontSize = `${size}px`;
    const piece = { body, element, size, sinking: false };
    this.pieces.push(piece);
    this.layer.append(element);
    Composite.add(this.engine.world, body);
  }

  private remove(piece: Piece) {
    Composite.remove(this.engine.world, piece.body);
    piece.element.remove();
    this.pieces = this.pieces.filter((p) => p !== piece);
    if (this.held?.piece === piece) this.held = null;
    if (this.carried?.piece === piece) this.carried = null;
  }

  private isOut({ body, size }: Piece) {
    return body.position.x < -size || body.position.x > this.width + size;
  }

  /** Knocks everything near a point away. */
  hit(x: number, y: number, radius: number, direction: 1 | -1, power: number) {
    for (const piece of this.pieces) {
      const { body } = piece;
      const distance = Math.hypot(body.position.x - x, body.position.y - y);
      if (distance > radius + piece.size / 2 || piece === this.held?.piece || piece === this.carried?.piece) continue;
      wake(body);
      Body.setVelocity(body, { x: direction * power * (0.8 + Math.random() * 0.5), y: -power * (0.3 + Math.random() * 0.4) });
      Body.setAngularVelocity(body, direction * (0.15 + Math.random() * 0.3));
      this.onNoise?.({ what: "knock", x: body.position.x, force: 1, size: piece.size });
    }
  }

  /**
   * Marshall ploughing through at `speed` pixels a second. Whatever is right in
   * front of him rolls off ahead a bit faster than he runs; what is higher up
   * than he is, he misses.
   */
  push(x: number, ground: number, unit: number, direction: 1 | -1, speed: number) {
    for (const piece of this.pieces) {
      const { body, size } = piece;
      if (piece === this.held?.piece || piece.sinking) continue;
      const ahead = direction * (body.position.x - x);
      const above = ground - body.position.y - size / 2;
      if (ahead < -0.3 * unit || ahead > 0.5 * unit + size / 2 || above > 0.95 * unit) continue;
      const wanted = (speed / 60) * (1.1 + Math.random() * 0.35);
      if (direction * body.velocity.x >= (speed / 60) * 1.05) continue;
      wake(body);
      // A little lift, so they tumble and hop along rather than slide.
      const lift = above < 6 ? 1.5 + Math.random() * 4.5 : 0;
      Body.setVelocity(body, { x: direction * wanted, y: Math.min(body.velocity.y, 0) - lift });
      Body.setAngularVelocity(body, (direction * wanted) / (size * 0.46));
      this.onNoise?.({ what: "knock", x: body.position.x, force: 1, size });
    }
  }

  step(dt: number) {
    this.time += dt;
    this.untouched = this.held ? 0 : this.untouched + dt;
    while (this.waiting.length && this.waiting[0].at <= this.time) this.add(this.waiting.shift()!.emoji);

    for (const pulled of [this.held, this.carried]) {
      if (!pulled) continue;
      const { piece: { body }, x, y } = pulled;
      wake(body);
      const limit = (v: number) => Math.max(-45, Math.min(45, v));
      Body.setVelocity(body, { x: limit((x - body.position.x) * 0.35), y: limit((y - body.position.y) * 0.35) });
    }
    // Small fixed steps, so nothing falls through anything.
    this.left = Math.min(this.left + dt * 1000, 50);
    while (this.left >= 1000 / 120) {
      Engine.update(this.engine, 1000 / 120);
      this.left -= 1000 / 120;
    }
    for (const piece of [...this.pieces]) {
      if (this.isOut(piece) || piece.body.position.y > this.floor + 400) {
        this.onNoise?.({ what: "gone", x: piece.body.position.x, force: 1, size: piece.size });
        this.remove(piece);
        continue;
      }
      const { position, angle } = piece.body;
      piece.element.style.transform = `translate(${position.x}px, ${position.y}px) translate(-50%, -50%) rotate(${angle}rad)`;
    }
  }

  private grab = (event: PointerEvent) => {
    const piece = this.pieces.find((p) => p.element === event.target);
    if (!piece || this.held) return;
    event.preventDefault();
    // Caught on its way out, it can stay.
    piece.sinking = false;
    piece.body.collisionFilter.mask = 0xffffffff;
    this.held = { piece, x: event.clientX, y: event.clientY, id: event.pointerId, startX: event.clientX, startY: event.clientY, at: event.timeStamp };
    piece.element.dataset.held = "";
    this.onGrab?.();
  };

  private move = (event: PointerEvent) => {
    if (this.held?.id !== event.pointerId) return;
    this.held.x = Math.min(this.width - 10, Math.max(10, event.clientX));
    this.held.y = Math.min(this.floor - 10, event.clientY);
  };

  private release = (event: PointerEvent) => {
    if (this.held?.id !== event.pointerId) return;
    const { piece, startX, startY, at } = this.held;
    this.held = null;
    delete piece.element.dataset.held;
    const tapped = Math.hypot(event.clientX - startX, event.clientY - startY) < 8 && event.timeStamp - at < 300;
    if (tapped) this.onTap?.(piece);
    const { x, y } = piece.body.velocity;
    const speed = Math.hypot(x, y);
    if (!tapped && speed > 7) this.onNoise?.({ what: "throw", x: piece.body.position.x, force: Math.min(1, speed / 30), size: piece.size });
  };

  get isHeld() {
    return !!this.held;
  }

  dispose() {
    this.layer.removeEventListener("pointerdown", this.grab);
    window.removeEventListener("pointermove", this.move);
    window.removeEventListener("pointerup", this.release);
    window.removeEventListener("pointercancel", this.release);
    for (const { element } of this.pieces) element.remove();
    this.pieces = [];
    Events.off(this.engine, "collisionStart");
    Engine.clear(this.engine);
  }
}

const wake = (body: Matter.Body) => Matter.Sleeping.set(body, false);
