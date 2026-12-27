type Point = { x: number; y: number };

/** The page he tears about on, in cat units as seen from above: y is towards you. */
export type Field = { left: number; right: number; top: number; bottom: number };

/** The fastest he can turn, in radians a second. */
const STEER = 5.2;
/** How long it takes him to come round at a full turn, in seconds: room he must leave. */
const REACTION = 0.3;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * A mad dash around the page. He steers like something with weight: he can only
 * turn so fast, slows down as a turn tightens, and swings round in wide loops.
 */
export class Zoomies {
  /** How fast he is going, in cat units a second. */
  pace = 0;
  private turning = 0;
  /** The way round he has picked for a big turn: 1 is clockwise. */
  private bend: 1 | -1 | 0 = 0;
  private route: Point[];
  private leg = 0;
  private readonly tall: boolean;
  private readonly top: number;
  /** How far he runs on while he starts to turn. */
  private readonly swing: number;

  /**
   * Thinks up a few routes, runs through each in his head, and takes the first
   * that uses the page well without ever going over the edge.
   */
  static plan(at: Point, angle: number, field: Field, fastest: number, home: Point) {
    let best: { route: Point[]; score: number } | null = null;
    for (let tries = 0; tries < 60; tries++) {
      const rehearsal = new Zoomies({ ...at }, angle, field, fastest);
      const route = [...rehearsal.route];
      const { over, seconds, used } = rehearsal.rehearse(home);
      const score = over * 20 + Math.max(0, seconds - 9) + Math.max(0, 5 - seconds) + Math.max(0, 0.7 - used) * 5;
      if (!best || score < best.score) best = { route, score };
      if (!score) break;
    }
    return new Zoomies({ ...at }, angle, field, fastest, best!.route);
  }

  private rehearse(home: Point) {
    const { at, field } = this;
    const seen = { left: at.x, right: at.x, top: at.y, bottom: at.y };
    let over = 0;
    let steps = 0;
    while (!this.step(1 / 60, home) && ++steps < 1200) {
      over = Math.max(over, this.outside(at.x, at.y));
      seen.left = Math.min(seen.left, at.x);
      seen.right = Math.max(seen.right, at.x);
      seen.top = Math.min(seen.top, at.y);
      seen.bottom = Math.max(seen.bottom, at.y);
    }
    const used = this.tall
      ? (seen.bottom - seen.top) / (field.bottom - field.top)
      : (seen.right - seen.left) / (field.right - field.left);
    return { over, seconds: steps / 60, used };
  }

  private constructor(readonly at: Point, public angle: number, private field: Field, fastest: number, route?: Point[]) {
    const width = field.right - field.left;
    const depth = field.bottom - field.top;
    // Seen from above a page is deeper than it looks. Only a phone counts as tall.
    this.tall = depth > width * 2.6;
    // He has to be able to come round within the narrower side.
    this.top = Math.min(fastest, width * (this.tall ? 1.5 : 1.2));
    this.swing = this.top * REACTION;

    const middle = { x: (field.left + field.right) / 2, y: (field.top + field.bottom) / 2 };
    const legs = 5 + Math.floor(Math.random() * 3);
    const far = () => 0.65 + Math.random() * 0.35;
    let last = at;
    let way = (this.tall ? at.y > middle.y : at.x > middle.x) ? -1 : 1;
    this.route = route ?? Array.from({ length: legs }, () => {
      const across = this.tall ? (Math.random() - 0.5) * width * 0.3 : (way * far() * width) / 2;
      const x = middle.x + across;
      const y = this.tall
        ? middle.y + (way * far() * depth) / 2
        : // Across more than up or down, so there's an open bend at each end.
          last.y + (Math.random() * 2 - 1) * Math.abs(x - last.x) * 0.9;
      way = -way;
      last = { x, y: Math.min(field.bottom - this.swing, Math.max(field.top + this.swing, y)) };
      return last;
    });
  }


  /** On his last leg, back to where he came from. */
  get returning() {
    return !this.route.length;
  }

  /** Moves him on. `home` is where he should end up. Returns true once he is there. */
  step(dt: number, home: Point) {
    const { at, returning } = this;
    const target = returning ? home : this.route[0];
    this.leg += dt;
    const dx = target.x - at.x;
    const dy = target.y - at.y;
    const left = Math.hypot(dx, dy);

    let turn = wrap(Math.atan2(dy, dx) - this.angle);
    if (Math.abs(turn) < 0.9) this.bend = 0;
    else if (!this.bend) this.bend = this.wayRound(turn);
    if (this.bend && Math.sign(turn) !== this.bend) turn += this.bend * Math.PI * 2;

    const wanted = Math.max(-STEER, Math.min(STEER, turn * 4.5));
    this.turning += (wanted - this.turning) * (1 - Math.exp(-9 * dt));
    this.angle += this.turning * dt;
    const bent = Math.min(1, Math.abs(this.turning) / STEER);
    const pace = Math.min(this.top * (1 - 0.45 * bent), returning ? Math.max(1.2, left * 3.2) : Infinity);
    this.pace += (pace - this.pace) * (1 - Math.exp(-7 * dt));
    at.x += Math.cos(this.angle) * this.pace * dt;
    at.y += Math.sin(this.angle) * this.pace * dt;

    if (returning) return left < 0.3 || this.leg > 5;
    // He starts to turn before he gets there, or before he runs out of page.
    if (left < this.swing || this.leg > 3 || (Math.abs(turn) < 0.6 && this.ahead())) {
      this.route.shift();
      this.leg = 0;
      this.bend = 0;
    }
    return false;
  }

  /** Turning left or right, whichever keeps him on the page, or else the shorter. */
  private wayRound(turn: number): 1 | -1 {
    const { angle, at } = this;
    const radius = (this.top * 0.62) / STEER;
    const lag = Math.min(this.pace, this.top) * 0.12;
    const cost = (side: 1 | -1) => {
      const round = Math.sign(turn) === side ? Math.abs(turn) : Math.PI * 2 - Math.abs(turn);
      let out = 0;
      for (let bent = 0; bent <= round; bent += 0.3) {
        // A point on the circle he would run, starting a little way ahead.
        const x = at.x + Math.cos(angle) * lag + side * radius * (Math.sin(angle + side * bent) - Math.sin(angle));
        const y = at.y + Math.sin(angle) * lag - side * radius * (Math.cos(angle + side * bent) - Math.cos(angle));
        out = Math.max(out, this.outside(x, y));
      }
      return out * 6 + round;
    };
    return cost(1) < cost(-1) ? 1 : -1;
  }

  /** How far a point is off the page. */
  private outside(x: number, y: number) {
    const { field } = this;
    return Math.max(field.left - x, x - field.right, field.top - y, y - field.bottom, 0);
  }

  /** Whether the edge is too close ahead to run on. */
  private ahead() {
    const { at, angle, swing } = this;
    return this.outside(at.x + Math.cos(angle) * swing, at.y + Math.sin(angle) * swing) > 0;
  }
}
