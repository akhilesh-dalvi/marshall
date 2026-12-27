type Point = { x: number; y: number };

/** Tells a gentle rub of the pointer from a wild shake. */
export class Gestures {
  private last: (Point & { at: number }) | null = null;
  /** The way the pointer is going, and how far it has gone that way. */
  private way: Point = { x: 0, y: 0 };
  private run = 0;
  private turns: { at: number; length: number }[] = [];
  /** How much it has moved lately, in pixels. Fades within a second or so. */
  private energy = 0;

  /** Feed it every move. `size` is the screen's width. A finger strokes wider and slower than a cursor. */
  move(point: Point, at: number, size: number, finger = false): "shake" | "rub" | null {
    const { last } = this;
    this.last = { ...point, at };
    if (!last) return null;
    const seconds = Math.max(0.001, (at - last.at) / 1000);
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    const distance = Math.hypot(dx, dy);
    this.energy = this.energy * Math.exp(-seconds / 0.8) + distance;
    if (distance < 1) return null;

    if (dx * this.way.x + dy * this.way.y < 0) {
      // A hand slows down as it turns, so forget the old direction at once, or
      // one turn would count as several.
      if (this.run > 8) this.turns.push({ at, length: this.run });
      this.run = 0;
      this.way = { x: 0, y: 0 };
    }
    this.run += distance;
    this.way = { x: this.way.x * 0.5 + dx, y: this.way.y * 0.5 + dy };
    this.turns = this.turns.filter((turn) => at - turn.at < (finger ? 2400 : 1500));

    const across = Math.min(1440, Math.max(500, size));
    const wide = this.turns.filter((turn) => at - turn.at < 1100 && turn.length > (finger ? 0.18 : 0.1) * across);
    if (this.energy > across * 2.6 || (wide.length >= 4 && this.energy > across * 0.9)) return this.found("shake");

    // Only the latest strokes: getting to him in the first place is one long one.
    const strokes = this.turns.slice(-5);
    if (strokes.length === 5 && strokes.every(({ length }) => length < (finger ? 0.17 : 0.08) * across)) return this.found("rub");
    return null;
  }

  private found(gesture: "shake" | "rub") {
    this.turns = [];
    this.run = 0;
    this.energy = 0;
    return gesture;
  }
}
