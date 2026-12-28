import { ALL, FINDS, addFind, foundSoFar, type Find } from "@/lib/finds";
import { GROUND, Marshall, REACH, VIEW, onScreen, type Action } from "./cat";
import { Emojis, type Piece } from "./emojis";
import { NEWS, NEWS_TIME, SMACK, SMACK_TIME } from "./extras";
import { Gestures } from "./gestures";
import { hop, press } from "./press";
import { FALL, dropFish, floatHearts, listen, type Secret } from "./secrets";
import { Toy } from "./toy";
import { Voice } from "./voice";
import { Zoomies } from "./zoomies";

const RUN = 4.2; // cat units a second
/** His sprint, in pixels a second for each pixel of his size: a wide screen in about a second. */
const SPRINT = 13.5;
/** Most seconds he spends running to something you tapped. */
const TAP_RUN = 0.5;
/** Seconds after the pointer stops before he turns round to look at you. */
const TURN_AFTER = 0.3;

/** Seconds without moving the pointer before he sits, then meows, then falls asleep. */
const SIT_AFTER = 1.4;
/** He asks for attention, and once more if that didn't work. */
const MEOW_AFTER = [3, 10];
const SLEEP_AFTER = 15;
/** Seconds between any two meows, so they never pile up. */
const MEOW_GAP = 4;
/** Seconds of stillness, at least and at most, before the zoomies strike, then between them. */
const FIRST_ZOOMIES = [12, 28];
const NEXT_ZOOMIES = [25, 60];
/** Then he has worn himself out, until the pointer moves again. */
const MOST_ZOOMIES = 4;
/** Milliseconds a button waits for his paw. After that it works without him. */
const PATIENCE = 1000;
/** Seconds the emojis are left alone before he can't stand the mess. */
const TIDY_AFTER = 10;
/** How far he is turned from side-on when he stands still, in radians. */
const POSE = 0.85;
/** Milliseconds a finger has to rest on him, and how close together taps have to be. */
const HOLD = 650;
const TRIPLE = 1500;
/** Seconds before he points out a clue, then between times, and how often he bothers. */
const FIRST_CLUE = 2.5;
const NEXT_CLUE = 12;
const MOST_CLUES = 4;
/** How far in front of him his mouth is when he eats, in cat units. */
const MOUTH = 0.6;
/** How often he bats his toy once you let go of it, and the seconds until he puts it back. */
const BATS = 3;
const PUT_BACK = 3;
/** Seconds from finding something until he tells you, so he can do his thing first. */
const NEWS_AFTER = 0.9;

type Point = { x: number; y: number };
type Paw = "L" | "R" | "both";

const between = ([least, most]: number[]) => least + Math.random() * (most - least);

const isPat = (action: Action) => action === "pat" || action === "both";

export type Effects = { mood: HTMLElement; smack: SVGElement; props: HTMLElement; news: HTMLElement };

/**
 * Marshall on the page: he runs after the pointer, pats what you click, drags
 * emojis about, falls over if you shake him, naps when you stop, and clears
 * the emojis away once you are done with them.
 */
export class Stage {
  readonly emojis: Emojis;

  private unit = 120;
  private width = 0;
  private floor = 0;
  /** The spot he stands on, in pixels. */
  private at: Point = { x: 0, y: 0 };
  private speed = 0;
  /** His speed across the ground, in cat units a second: x right, z towards you. */
  private velocity = { x: 0, z: 0 };
  /** Running after the pointer, rather than standing beside it. */
  private chasing = false;
  /** He has reached the pointer, and it hasn't moved since. */
  private caught = false;
  /** Pointing at something that has its own use for a click. */
  private busy = false;
  /**
   * Where he last stood as he means to, beside the pointer. Only there can it be
   * pointing at him; when he runs up to it, it is just in the way.
   */
  private post: Point | null = null;
  /** Where the pointer was when he last ran to it. */
  private ranTo: Point = { x: -1000, y: -1000 };
  /** The click under way was on him, so nothing behind him should get it. */
  private petted = false;
  /** How fast the pointer is going, in pixels a second, to run just ahead of it. */
  private drift: Point = { x: 0, y: 0 };
  private moved = 0;
  /** The side he faces: 1 is right. */
  private side: 1 | -1 = 1;
  private goal: (Point & { speed: number; done: () => void }) | null = null;
  private pointer: Point | null = null;
  /** Seconds since the pointer last moved. */
  private still = 0;
  private gestures = new Gestures();
  private voice = new Voice();
  /** The last thing he did that his voice was told about. */
  private heard: Action = "stand";
  /** Seconds until he can fall over, or purr, again. */
  private rest = 0;
  /** Seconds until he can meow again. */
  private quiet = 0;
  /** How often he has asked since the pointer last moved. */
  private asked = 0;
  /** Zoomies: seconds until the next ones, how many he has had, and where he is off to. */
  private itch = between(FIRST_ZOOMIES);
  private zoomies = 0;
  private wild: Zoomies | null = null;
  /** Where he ends up, beside the pointer. */
  private den: Point = { x: 0, y: 0 };
  private denSide: 1 | -1 = 1;
  /** A click he is still running to, and which paw it wants. */
  private pounce: Paw | null = null;
  private lastPress = -Infinity;
  private pressedAt = -Infinity;
  /** His top speed on the way to a click. */
  private rush = Infinity;
  /** The toolbar's top edge, while the pointer is over it. */
  private perch: number | null = null;
  /** Where to go back to after pressing a button for a finger. */
  private home: Point | null = null;
  /** Emojis waiting for his paw to land on their date. */
  private waiting: string[] = [];
  private lastPat = -Infinity;
  /** What you clicked, waiting for his paw to press it. */
  private pressing: { element: HTMLElement; timer: number } | null = null;
  /** An emoji he has been sent to get. */
  private fetching: Piece | null = null;
  private lastScroll = 0;
  private cleaning = false;
  /** In the middle of something you asked for in secret. */
  private secret = false;
  /** Only giving you a clue, so if you get it he drops that at once. */
  private hinting = false;
  private stopListening = () => {};
  private holding: { x: number; y: number; timer: number } | null = null;
  private taps = { count: 0, at: -Infinity };
  /** A word on the page that he wants you to notice, and the seconds until he taps it. */
  private clue: { word: HTMLElement; wait: number; left: number } | null = null;
  /** What he is tapping, if it isn't where the pointer is. */
  private mark: { word: HTMLElement; at: Point } | null = null;
  /** His rainbow toy, on screens where there is no cursor to follow. */
  private toy: Toy | null = null;
  /** The toy is what he is after, rather than the last place you tapped. */
  private playing = false;
  /** How many times he will still bat it, and the seconds until he does. */
  private bats = 0;
  private batIn = 0;
  /** The paw on its way is meant for the toy. */
  private batting = false;
  /** On his way to put the toy back, and carrying it. */
  private returning = false;
  private towing = false;
  /** Seconds until the toy wriggles, to be noticed, and how often it still will. */
  private wriggle = { wait: 4, left: 5 };
  /** What you have found but not been told yet, and the seconds until he can tell you. */
  private news: Find[] = [];
  private newsIn = 0;
  /** You have moved since, so you are there to see it. */
  private around = false;
  /** Where the count floats: over his head, but a little behind, like a balloon. */
  private balloon: Point | null = null;
  /** Up on the Year view, where there are no emojis or toolbar. */
  private above = false;
  private sweeping = false;
  private frame = 0;
  private last = 0;
  private timers = new Set<{ left: number; done: () => void }>();
  /** Changes whenever he is told to do something else, which ends the old job. */
  private job = 0;

  static async create(canvas: HTMLCanvasElement, layer: HTMLElement, effects: Effects) {
    return new Stage(await Marshall.create(canvas), canvas, layer, effects);
  }

  private constructor(private cat: Marshall, private canvas: HTMLCanvasElement, layer: HTMLElement, private effects: Effects) {
    this.emojis = new Emojis(layer);
    let putDown: Piece | null = null;
    this.emojis.onGrab = () => {
      // You want to play, so tidying can wait.
      if (this.cleaning) this.stopCleaning();
      if (this.pointer) this.voice.noises?.pluck(this.pan(this.pointer.x));
      putDown = this.emojis.carried?.piece ?? null;
      this.letGo();
    };
    this.emojis.onTap = (piece) => {
      // Clicking the one he was dragging takes it off him.
      if (piece !== putDown) this.fetching = piece;
    };
    this.emojis.onNoise = ({ what, x, force, size }) => {
      const { noises } = this.voice;
      if (what === "land") noises?.land(this.pan(x), force, size);
      else if (what === "knock") noises?.knock(this.pan(x));
      else if (what === "gone") noises?.gone(this.pan(x));
      else noises?.swish(this.pan(x), force);
    };
    this.cat.onStride = () => {
      if (this.cat.current === "haul") this.voice.noises?.scuff(this.pan(this.at.x), Math.min(1, this.speed / this.unit / 7));
      else if (this.cat.current === "roll") this.voice.noises?.tumble(this.pan(this.at.x));
      // His feet, only when he is really going for it. All day long would be too much.
      else if (this.wild || this.sweeping || this.secret) this.voice.noises?.patter(this.pan(this.at.x));
    };
    this.cat.onHit = () => {
      if (this.cat.current === "swat") {
        this.voice.noises?.swish(this.pan(this.at.x));
        this.emojis.hit(this.at.x + this.side * REACH * this.unit, this.at.y - 0.12 * this.unit, this.unit * 0.42, this.side, 21);
      } else if (this.mark) {
        const { word, at } = this.mark;
        this.smack(at);
        hop(word);
        this.voice.noises?.pat(this.pan(at.x), false);
        this.voice.noises?.boing(this.pan(at.x));
      } else if (this.batting && this.toy) {
        this.batting = false;
        this.lastPat = performance.now();
        this.smack(this.toy.spot);
        const both = this.cat.current === "both";
        this.voice.noises?.pat(this.pan(this.toy.spot.x), both);
        this.toy.bat(this.side, both);
      } else if (this.pointer) {
        this.smack(this.pointer);
        const pan = this.pan(this.pointer.x);
        this.voice.noises?.pat(pan, this.cat.current === "both");
        if (!this.above && press(this.pointer.x, this.pointer.y, this.side)) this.voice.noises?.boing(pan);
        this.lastPat = performance.now();
        this.spill();
        this.release();
      }
    };
    window.addEventListener("pointermove", this.point);
    window.addEventListener("pointerdown", this.press);
    window.addEventListener("pointercancel", this.cancel);
    window.addEventListener("pointerup", this.lift);
    // Nothing to hover with means no cursor.
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
      this.toy = new Toy(effects.props, {
        onGrab: () => this.takeToy(),
        onMove: (finger, at) => this.gesture(finger, at, true),
        onDrop: () => {
          this.bats = BATS;
          this.batIn = 0.1;
        },
      });
    }
    if (foundSoFar().length === ALL.length) this.cat.crown(false);
    this.stopListening = listen((secret) => void this.reveal(secret));
    window.addEventListener("contextmenu", this.noMenu);
    window.addEventListener("click", this.click, true);
    window.addEventListener("wheel", this.scroll, { passive: true });
    this.frame = requestAnimationFrame(this.tick);
  }

  resize(width: number, height: number, floor: number) {
    // He starts out at the foot of the picture.
    const upright = height > width;
    const across = this.width ? this.at.x / this.width : upright ? 0.75 : 0.3;
    const down = this.width ? this.at.y / this.floor : upright ? 0.5 : 0.97;
    this.unit = Math.round(Math.min(112, Math.max(92, Math.min(width, height) * 0.13)));
    this.width = width;
    this.floor = floor;
    this.at = { x: across * width, y: down * floor };
    this.cat.resize(this.unit);
    this.emojis.resize(width, floor);
    this.toy?.resize(width, floor, this.basket);
  }

  /** The calendar has turned a page, or the picture has flipped over. */
  turned(way: 1 | -1, light: boolean) {
    this.voice.noises?.page(way, light);
  }

  setAbove(above: boolean) {
    this.above = above;
    // The button he was reaching for, or the mess he was clearing, is out of sight now.
    this.perch = null;
    if (this.home) this.pointer = this.home;
    this.home = null;
    if (above && this.cleaning) this.stopCleaning();
    if (above) this.letGo();
    // His toy stays behind on the calendar.
    if (above) this.dropToy();
    this.emojis.untouched = 0;
  }

  /** Emojis that fall by themselves, when the calendar opens on their day. */
  shower(emojis: string[]) {
    this.emojis.drop(emojis);
  }

  /** You clicked an important date at `date`: he taps it, and that sets its emojis off. */
  tapDate(emojis: string[], date: Point) {
    this.waiting.push(...emojis);
    this.found("shower");
    const now = performance.now();
    this.taps = { count: now - this.taps.at < TRIPLE ? this.taps.count + 1 : 1, at: now };
    if (this.taps.count >= 3 && emojis[0] === "💖") {
      this.taps.count = 0;
      this.spill();
      void this.reveal("love");
    }
    if (this.secret) return this.spill();
    // Your press has usually sent his paw down already.
    if (performance.now() - this.lastPat < 400) return this.spill();
    if (this.cleaning) this.stopCleaning();
    if (isPat(this.cat.current) || this.pounce) return;
    // It came from the keyboard, or after a long press.
    this.pointer = date;
    this.perch = null;
    this.still = 0;
    this.pounce = "L";
  }

  private spill() {
    if (this.waiting.length) this.emojis.drop(this.waiting);
    this.waiting = [];
  }

  // ---------- What you do ----------

  private point = (event: PointerEvent) => {
    const target = event.target as Element;
    if (target.closest?.("dialog:not(.year), .toy")) return;
    this.dropToy();
    const { clientX: x, clientY: y } = event;
    const toolbar = target.closest?.("nav");
    if (event.pointerType === "touch") {
      // A finger on the toolbar only borrows him for a moment.
      if (toolbar) this.home ??= this.pointer ?? { ...this.at };
      else this.home = null;
    }
    this.busy = !!target.closest?.("nav, .close, .event, .emojis");
    this.perch = toolbar?.getBoundingClientRect().top ?? null;
    const seconds = Math.min(0.1, Math.max(0.004, (event.timeStamp - this.moved) / 1000));
    if (this.pointer && event.type === "pointermove") {
      this.drift.x += ((x - this.pointer.x) / seconds - this.drift.x) * 0.35;
      this.drift.y += ((y - this.pointer.y) / seconds - this.drift.y) * 0.35;
    }
    this.moved = event.timeStamp;
    if (this.holding && Math.hypot(x - this.holding.x, y - this.holding.y) > 14) this.lift();
    this.calm();
    if (!this.pointer || Math.hypot(x - this.pointer.x, y - this.pointer.y) > 1) this.caught = false;
    this.pointer = { x, y };
    this.still = 0;
    if (this.emojis.carried) this.emojis.untouched = 0;

    if (event.type === "pointermove" && event.pointerType !== "touch") this.gesture(this.pointer, event.timeStamp);
  };

  /** Shaken about, or stroked? */
  private gesture(at: Point, when: number, finger = false) {
    if (this.occupied) return;
    const gesture = this.gestures.move(at, when, this.width, finger);
    if (!gesture || this.rest > 0) return;
    if (gesture === "shake") {
      this.letGo();
      this.cat.heading = this.side > 0 ? -0.35 : -(Math.PI - 0.35);
      this.cat.play("fall");
      this.found("dizzy");
      this.voice.noises?.thud(this.pan(this.at.x), 1.12);
      this.rest = 5;
    } else if (!this.emojis.isHeld && !this.emojis.carried) {
      this.cat.play("purr");
      this.found("purr");
      this.rest = 4;
    }
  }

  private press = (event: PointerEvent) => {
    if ((event.target as Element).closest?.(".toy")) return;
    this.point(event);
    this.petted = false;
    if (this.hinting && this.covers(event.clientX, event.clientY)) this.stopHint();
    if (this.occupied || (event.target as Element).closest?.("dialog:not(.year), .emojis")) return;
    // Your next click puts down whatever he is dragging.
    if (this.emojis.carried || this.fetching) this.letGo();
    else if (this.pointedAt) {
      this.petted = true;
      this.pet();
      this.lift();
      this.holding = { x: event.clientX, y: event.clientY, timer: window.setTimeout(() => void this.reveal("treat"), HOLD) };
      return;
    }
    // Two quick clicks, or the middle button, get both paws.
    // On a Mac, Control and a click is a right-click.
    const right = event.button === 2 || (event.button === 0 && event.ctrlKey);
    const twice = event.button === 0 && !right && event.timeStamp - this.lastPress < 350;
    this.lastPress = twice ? -Infinity : event.timeStamp;
    this.pressedAt = performance.now();
    // A cursor has brought him along with it. A finger comes down out of nowhere,
    // so he has to run there, and be seen running.
    const spot = this.inside(this.beside({ x: event.clientX, y: event.clientY }));
    const distance = Math.hypot(spot.x - this.at.x, spot.y - this.at.y) / this.unit;
    this.rush = event.pointerType === "touch" ? Math.max(11, distance / TAP_RUN) : Infinity;
    this.pounce = twice || event.button === 1 ? "both" : right ? "R" : "L";
  };

  /** You're back, so no more zoomies for now. */
  private calm() {
    this.wild = null;
    this.zoomies = 0;
    this.itch = between(FIRST_ZOOMIES);
    if (this.cat.current === "crouch" && !this.secret) this.cat.play("stand");
  }

  /** Picks a mad dash from side to side, all over the page. */
  private goWild() {
    const { current } = this.cat;
    const resting = current === "stand" || current === "sit" || current === "loaf";
    if (this.zoomies >= MOST_ZOOMIES) {
      this.itch = Infinity;
      return;
    }
    if (!resting || this.occupied || this.emojis.count || document.querySelector("dialog[open]:not(.year)")) {
      this.itch = 3;
      return;
    }
    this.zoomies++;
    this.found("zoomies");
    this.itch = between(NEXT_ZOOMIES);
    // A finger leaves no pointer to come back to, so he comes back here.
    this.pointer ??= { ...this.at };
    // Back beside the pointer afterwards, on the side he is on now.
    this.denSide = this.side;
    this.den = this.ground(this.inside(this.beside(this.pointer)));
    const { unit, width, floor } = this;
    const { x: right, y: bottom } = this.ground({ x: width - 0.45 * unit, y: floor });
    const { x: left, y: top } = this.ground({ x: 0.45 * unit, y: 1.4 * unit });
    const at = this.ground(this.at);
    // Facing you as far as there is room to run that way.
    const lean = POSE * Math.min(1, (bottom - at.y) / 4);
    const angle = at.x < (left + right) / 2 ? lean : Math.PI - lean;
    this.wild = Zoomies.plan(at, angle, { left, right, top, bottom }, SPRINT, this.den);
    this.cat.heading = -angle;
    this.cat.play("crouch");
  }

  /** A point on the screen as a spot on the ground, in cat units seen from above. */
  private ground({ x, y }: Point): Point {
    return { x: x / this.unit, y: y / this.unit / GROUND };
  }

  /** Flat out all over the page in wide loops, then home to the pointer. */
  private zoom(wild: Zoomies, dt: number) {
    const { cat, unit } = this;
    if (cat.current === "crouch" && cat.since < 0.72) return;
    const done = wild.step(dt, this.den);
    this.at = this.inside({ x: wild.at.x * unit, y: wild.at.y * unit * GROUND });
    this.velocity = { x: Math.cos(wild.angle) * wild.pace, z: Math.sin(wild.angle) * wild.pace };
    this.speed = wild.pace * unit;
    if (Math.abs(this.velocity.x) > 0.4) this.side = this.velocity.x > 0 ? 1 : -1;
    cat.heading = -wild.angle;
    this.act(wild.pace > (cat.current === "run" ? 1.5 : 2.3) ? "run" : "walk");
    if (!done) return;
    // Worn out: a sit, and then a nap.
    this.wild = null;
    this.side = this.denSide;
    this.chasing = false;
    this.caught = true;
    this.still = 5;
  }

  /** The pointer is right on him. */
  private get pointedAt() {
    const { pointer, at, unit } = this;
    const strayed = this.post && Math.hypot(at.x - this.post.x, (at.y - this.post.y) / GROUND) > 0.4 * unit;
    // At the edge of the page there's no room beside the pointer, so he ends up
    // under it. That's him being in the way, not you pointing at him.
    if (pointer && Math.hypot(pointer.x - this.ranTo.x, pointer.y - this.ranTo.y) < 8) {
      const spot = this.beside(pointer);
      const room = this.inside(spot);
      if (Math.hypot(spot.x - room.x, spot.y - room.y) > 4) return false;
    }
    return !strayed && !!pointer && !this.busy && this.covers(pointer.x, pointer.y);
  }

  /** Whether a point on the page is on him. */
  private covers(x: number, y: number) {
    return this.cat.covers((x - this.at.x) / this.unit, (y - this.at.y) / this.unit);
  }

  /** Clicked, he meows back. */
  private pet() {
    const { current, since } = this.cat;
    if (current === "fall" || (current === "meow" && since < 0.95)) return;
    this.pounce = null;
    this.chasing = false;
    this.caught = true;
    this.quiet = MEOW_GAP;
    this.faceYou();
    this.cat.play("meow");
    this.found("meow");
    this.heard = "meow";
    this.voice.react("meow");
  }

  private click = (event: MouseEvent) => {
    // Only real clicks: not the keyboard's, nor the ones he passes on below.
    if (!event.detail || !event.isTrusted) return;
    if (this.petted) {
      this.petted = false;
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    const element = (event.target as Element).closest?.<HTMLElement>("button, a");
    if (!element || element.closest(".event, dialog:not(.year)")) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    // Another click already? Then the last one has waited long enough.
    this.release();
    const coming = this.pounce !== null || (isPat(this.cat.current) && this.lastPat < this.pressedAt);
    if (!coming || this.cat.current === "fall" || this.cat.current === "purr") return;
    event.stopPropagation();
    event.preventDefault();
    this.pressing = { element, timer: window.setTimeout(() => this.release(), PATIENCE) };
  };

  /** His paw is down on it, so now it does what it does. */
  private release() {
    if (!this.pressing) return;
    const { element, timer } = this.pressing;
    this.pressing = null;
    clearTimeout(timer);
    if (element.closest("nav")) element.animate([{ scale: 1 }, { scale: 0.88, offset: 0.35 }, { scale: 1 }], 260);
    element.click();
  }

  /** A right-click is for his right paw, not the browser's menu. */
  private noMenu = (event: Event) => event.preventDefault();

  /** A swipe to another month isn't a click. */
  private cancel = () => {
    this.pounce = null;
    this.lift();
  };

  /** No longer holding him. */
  private lift = () => {
    if (this.holding) clearTimeout(this.holding.timer);
    this.holding = null;
  };

  private scroll = (event: WheelEvent) => {
    if (this.occupied || this.cat.current === "fall" || (event.target as Element).closest?.("dialog")) return;
    const amount = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(amount) < 2) return;
    this.letGo();
    this.calm();
    this.lastScroll = performance.now();
    if (this.cat.current !== "roll") this.sideways(this.side);
    this.still = 0;
    this.cat.rolling = Math.sign(amount) * this.side * Math.min(2.6, 1.2 + Math.abs(amount) / 80);
    this.act("roll");
  };

  // ---------- What he does ----------

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    // Breathing in his sleep doesn't need sixty pictures a second.
    if (this.cat.current === "loaf" && this.still > 1 && !this.emojis.count && !this.toy?.moving && now - this.last < 45) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    // Some browsers give two frames the same time. Nothing has happened, then.
    if (dt <= 0) return;
    this.last = now;
    this.still += dt;
    this.rest -= dt;
    this.quiet -= dt;
    if (this.still < 1) this.asked = 0;
    this.itch -= dt;

    for (const timer of [...this.timers]) {
      timer.left -= dt;
      if (timer.left <= 0) {
        this.timers.delete(timer);
        timer.done();
      }
    }

    this.play(dt);
    if (this.itch <= 0) this.goWild();
    this.giveClue(dt);
    this.tell(dt);
    if (this.goal) this.travel(dt);
    else if (!this.occupied) this.follow(dt, now);
    if (!this.occupied && !this.above && this.emojis.count && this.emojis.untouched > TIDY_AFTER) {
      this.letGo();
      void this.clean();
    }

    this.cat.update(dt, this.speed / this.unit);
    if (this.cat.current !== this.heard) {
      this.heard = this.cat.current;
      this.voice.react(this.heard);
    }
    this.emojis.step(dt);
    this.show(dt);
  };

  private show(dt: number) {
    const { unit, at, cat } = this;
    this.canvas.style.transform = `translate(${at.x - (VIEW.width / 2) * unit}px, ${at.y - (VIEW.height - VIEW.ground) * unit}px)`;
    const { mood } = this.effects;
    const feeling = cat.mood;
    mood.dataset.mood = feeling?.name ?? "";
    if (feeling) mood.style.transform = `translate(${at.x + feeling.x * unit}px, ${at.y - feeling.y * unit}px)`;

    if (!this.balloon) return;
    const { news } = this.effects;
    const over = this.overHead;
    const pull = 1 - Math.exp(-9 * dt);
    this.balloon.x += (over.x - this.balloon.x) * pull;
    this.balloon.y += (over.y - this.balloon.y) * pull;
    news.style.transform = `translate(${this.balloon.x}px, ${this.balloon.y}px)`;
  }

  /** Room for the count above whatever else is over his head, without leaving the page. */
  private get overHead(): Point {
    const { width, unit, at } = this;
    return { x: Math.min(width - 100, Math.max(100, at.x)), y: Math.max(64, at.y - 1.5 * unit) };
  }

  /** You came across something he does. Only the first time is news. */
  found(find: Find) {
    if (foundSoFar().includes(find) || this.news.includes(find)) return;
    this.news.push(find);
    this.newsIn = Math.max(this.newsIn, NEWS_AFTER);
    this.around = false;
  }

  /** Pops up the count, once you are there to see it. */
  private tell(dt: number) {
    this.newsIn -= dt;
    if (!this.news.length) return;
    if (this.still < 1) this.around = true;
    if (!this.around || this.newsIn > 0) return;
    const find = this.news.shift()!;
    addFind(find);
    const count = foundSoFar().length;
    const { news } = this.effects;
    const bubble = news.firstElementChild as HTMLElement;
    bubble.querySelector("span")!.textContent = `${count}/${ALL.length}`;
    bubble.querySelector("small")!.textContent = FINDS[find].what;
    this.balloon = this.overHead;
    this.newsIn = NEWS_TIME + 0.3;
    bubble.animate(NEWS, { duration: NEWS_TIME * 1000, easing: "ease-out" });
    if (count === ALL.length) this.cat.crown(true);
  }

  /** Little lines where his paw lands. */
  private smack({ x, y }: Point) {
    const { smack } = this.effects;
    smack.style.translate = `${x}px ${y}px`;
    smack.style.rotate = `${onScreen(this.cat.heading)}rad`;
smack.animate(SMACK, SMACK_TIME);
  }

  /** Where something is heard, from -1 on the left to 1 on the right. */
  private pan(x: number) {
    return (x / this.width) * 2 - 1;
  }

  /** Where he should stand for a paw to be on this point. */
  private beside(point: Point): Point {
    const { unit, side } = this;
    if (this.perch !== null) return { x: point.x - side * 0.3 * unit, y: this.perch + 3 };
    const across = Math.cos(POSE) * REACH * unit;
    return { x: point.x - side * across, y: point.y - (Math.sin(POSE) * REACH * GROUND - 0.05) * unit };
  }

  private follow(dt: number, time: number) {
    const { cat, unit } = this;
    const { carried, isHeld } = this.emojis;
    const { current } = cat;
    this.speed = 0;
    if (current === "fall" || current === "purr") return;
    if (current === "roll") {
      if (time - this.lastScroll > 260) cat.play("stand");
      return;
    }
    if (this.wild) {
      this.zoom(this.wild, dt);
      return;
    }
    // Let a pat land before he runs off again.
    // For the next click he doesn't have to finish the last one.
    const landed = this.pounce !== null && this.lastPat > this.pressedAt - cat.since * 1000 && cat.impact !== null;
    if (isPat(current) && !landed && cat.since < (current === "both" ? 0.38 : 0.31)) return;

    const piece = this.fetching;
    if (!piece && !this.pointer) {
      this.settle();
      return;
    }
    // With the pointer on him he holds still, so you can stroke him or click him.
    if (!piece && !carried && !isHeld && !this.pounce && this.pointedAt) {
      this.velocity = { x: 0, z: 0 };
      this.chasing = false;
      this.caught = true;
      this.post = { ...this.at };
      if (cat.touch) cat.touch.below = 0;
      this.settle();
      return;
    }
    const target = piece ? { x: piece.body.position.x, y: piece.body.position.y } : { ...this.pointer! };
    const spot = this.inside(this.beside(target));

    // Off he goes once the pointer has left his paws, until it stops again.
    const paw = this.paw();
    const gone = Math.hypot(target.x - paw.x, (target.y - paw.y) / 0.7) / unit;
    const far = Math.hypot(target.x - this.at.x, (target.y - this.at.y) / GROUND) > 2 * unit;
    if (this.perch !== null && !piece) this.chasing = false;
    else if (piece || far || (gone > 0.42 && this.still < 0.1 && !this.caught)) this.chasing = true;

    let to = spot;
    if (this.chasing) {
      // Straight at it, stopping a paw's length short.
      const dx = target.x - this.at.x;
      const dz = (target.y - this.at.y) / GROUND;
      const distance = Math.hypot(dx, dz) || 1;
      const short = Math.max(0, distance - REACH * unit) / distance;
      to = this.inside({ x: this.at.x + dx * short, y: this.at.y + dz * short * GROUND });
    }

    const dx = (to.x - this.at.x) / unit;
    const dz = (to.y - this.at.y) / GROUND / unit;
    const left = Math.hypot(dx, dz);
    // Caught up is caught up, whichever way he happens to be facing.
    if (this.chasing && !piece && left < 0.12 && (this.pounce || this.still > TURN_AFTER)) {
      this.chasing = false;
      this.caught = true;
    }
    const resting = current === "loaf" || current === "sit" || current === "wake" || current === "meow";
    // A small wobble of the pointer isn't worth getting up for.
    const near = left <= (resting ? 0.3 : current === "stand" || isPat(current) ? 0.1 : 0.03);
    this.reachFor(target);
    const fromSpot = Math.hypot(spot.x - this.at.x, (spot.y - this.at.y) / GROUND) / unit;
    if (!this.chasing && fromSpot < 0.32) this.post = { ...this.at };
    this.post ??= { ...this.at };

    if (near) {
      this.velocity = { x: 0, z: 0 };
    } else {
      // Close the gap, and match the pointer's own speed so he can stay beside it.
      const along = this.chasing && !piece && this.still < 0.06 ? 0.85 : 0;
      // Only coming round to face you, there's no hurry, unless you clicked.
      const hurry = this.chasing || this.pounce || this.perch !== null ? Infinity : 3.4;
      const pull = Math.min(hurry, Math.max(0.9, left * (this.pounce ? 15 : 9)));
      let wx = (dx / left) * pull + (this.drift.x / unit) * along;
      let wz = (dz / left) * pull + (this.drift.y / unit / GROUND) * along;
      // From far away that would be a teleport, so he has a top speed: a flat-out run.
      const across = Math.hypot(wx, wz * GROUND);
      // When you have clicked something, he gets there as fast as it takes.
      const limit = Math.min(1, (this.pounce ? this.rush : SPRINT) / across);
      wx *= limit;
      wz *= limit;
      // Setting off takes a moment. Turning and slowing down are quicker.
      const now = Math.hypot(this.velocity.x, this.velocity.z);
      const ease = 1 - Math.exp(-(Math.hypot(wx, wz) > now * 1.15 && !this.pounce ? 11 : 24) * dt);
      this.velocity.x += (wx - this.velocity.x) * ease;
      this.velocity.z += (wz - this.velocity.z) * ease;
      const { x: vx, z: vz } = this.velocity;
      if (this.pointer) this.ranTo = { ...this.pointer };
      const speed = Math.hypot(vx, vz);
      const step = Math.min(1, left / Math.max(speed * dt, 0.0001));
      this.at.x += vx * dt * step * unit;
      this.at.y += vz * dt * step * unit * GROUND;
      this.speed = speed * unit;

      // Going somewhere, his whole body points that way. Shuffling into place, he faces you.
      const travelling = this.chasing || left > 0.3;
      if (travelling && left > 0.06) this.cat.heading = -Math.atan2(vz, vx);
      if (!travelling) this.faceYou();
      // This close, he has picked a side to stand on. Changing it now would send
      // him back and forth between the two.
      if (Math.abs(vx) > 0.4 && (this.chasing || left > 1)) this.side = vx > 0 ? 1 : -1;
      const running = speed > (current === "run" ? 1.5 : 2.3);
      this.act(carried || isHeld ? "haul" : running ? "run" : "walk");
    }
    if (carried) this.hug(carried);

    if (piece && left < 0.4) {
      // Got it. Now it goes wherever he goes.
      this.fetching = null;
      this.emojis.carried = { piece, x: target.x, y: target.y };
      this.voice.noises?.pluck(this.pan(target.x));
      this.emojis.untouched = 0;
      this.still = 0;
      return;
    }
    if (this.pounce && !this.chasing && left < 0.35) {
      this.faceYou();
      if (this.pounce === "both") cat.play("both");
      else cat.play("pat", this.pounce);
      this.pounce = null;
      this.goHome();
      return;
    }
    if (near) this.settle();
  }

  /** Where his front paws are on the screen, going by the way he faces. */
  private paw(): Point {
    const { heading } = this.cat;
    return {
      x: this.at.x + Math.cos(heading) * REACH * this.unit,
      y: this.at.y - Math.sin(heading) * REACH * GROUND * this.unit,
    };
  }

  /** Nothing left to chase. */
  private settle() {
    const { current } = this.cat;
    // Still on its heels, he waits a moment before turning round.
    if (!this.chasing) this.faceYou();
    if (isPat(current) || current === "wake" || current === "meow") return;
    if (this.emojis.carried || this.emojis.isHeld) this.act("haul");
    // A nudge wakes him. If the pointer goes further than that, he just runs.
    else if (current === "loaf" && this.still < 0.4) this.act("wake");
    else if (this.still > SLEEP_AFTER) {
      this.act("loaf");
      this.found("nap");
    }
    else if (current === "sit" && this.still > MEOW_AFTER[this.asked] && this.quiet <= 0) {
      this.asked++;
      this.quiet = MEOW_GAP;
      this.act("meow");
    } else if (this.still > SIT_AFTER && this.perch === null) this.act("sit");
    else if (current === "walk" || current === "run" || current === "haul") this.act("stand");
  }

  /** Tells his paw where the pointer is, compared with his feet. */
  private reachFor(target: Point) {
    const { unit, side } = this;
    const ahead = (side * (target.x - this.at.x)) / (Math.cos(POSE) * unit);
    const ground = this.at.y + Math.sin(POSE) * REACH * GROUND * unit;
    this.cat.touch = {
      ahead: Math.min(0.78, Math.max(0.3, ahead)),
      below: this.perch === null ? 0 : Math.min(0.42, Math.max(0, (target.y - ground) / (Math.sqrt(1 - GROUND * GROUND) * unit))),
    };
  }

  /** Keeps what he is dragging in his paws. */
  private hug(carried: { x: number; y: number }) {
    const paw = this.paw();
    carried.x = paw.x;
    carried.y = paw.y - 0.1 * this.unit;
  }

  private letGo() {
    this.fetching = null;
    this.emojis.carried = null;
  }

  /** After pressing a button for a finger, back to where he was. */
  private goHome() {
    const { home } = this;
    if (!home) return;
    this.home = null;
    void this.wait(0.7).then(() => {
      if (this.perch === null) return;
      this.perch = null;
      this.pointer = home;
      this.still = 0;
    });
  }

  private faceYou() {
    this.cat.heading = this.side > 0 ? -POSE : -(Math.PI - POSE);
  }

  /** Side on, but turned a little towards you. */
  private sideways(side: 1 | -1) {
    this.side = side;
    this.cat.heading = side > 0 ? -0.4 : -(Math.PI - 0.4);
  }

  /** Keeps all of him on the page. */
  private inside({ x, y }: Point): Point {
    const { unit } = this;
    return {
      x: Math.min(this.width - 0.4 * unit, Math.max(0.4 * unit, x)),
      y: Math.min(this.floor, Math.max(1.35 * unit, y)),
    };
  }

  private act(action: Action) {
    if (this.cat.current !== action) this.cat.play(action);
  }

  private travel(dt: number) {
    const { x, y, speed, done } = this.goal!;
    const mx = x - this.at.x;
    const my = y - this.at.y;
    const left = Math.hypot(mx, my);
    // Clearing up he runs right through. Otherwise he slows down as he arrives.
    this.speed = (this.cleaning ? speed : Math.min(speed, 1.4 + (left / this.unit) * 6)) * this.unit;
    const step = this.speed * dt;
    // No need to finish the run once there's nothing left to clear.
    const swept = this.cleaning && !this.emojis.count;
    if (left <= step || swept) {
      if (!swept) this.at = { x, y };
      this.speed = 0;
      this.goal = null;
      done();
      return;
    }
    this.at.x += (mx / left) * step;
    this.at.y += (my / left) * step;
    // Only once he is down on the floor with them.
    if (this.sweeping && this.at.y > this.floor - 0.4 * this.unit) this.emojis.push(this.at.x, this.floor, this.unit, this.side, this.speed);
  }

  /** Too busy to follow you about. */
  private get occupied() {
    return this.cleaning || this.secret;
  }

  /** You know how to ask, so he does it. */
  private async reveal(secret: Secret) {
    // Then you have no more need of a clue.
    if (secret === "treat") this.clue = null;
    await this.perform((job) => {
      this.found(secret);
      return secret === "treat" ? this.eat(job) : this.cuddle(job);
    });
  }

  // ---------- His toy ----------

  /** Where the toy lives: at the foot of the picture, clear of the dates. */
  private get basket(): Point {
    return this.floor > this.width ? { x: this.width * 0.54, y: this.floor * 0.53 } : { x: this.width * 0.42, y: this.floor * 0.9 };
  }

  /** It's in your fingers, so everything else can wait. */
  private takeToy() {
    if (this.cleaning) this.stopCleaning();
    if (this.returning) {
      this.job++;
      this.returning = false;
      this.towing = false;
      this.secret = false;
      this.goal = null;
    }
    this.letGo();
    this.lift();
    this.pounce = null;
    this.batting = false;
    this.playing = true;
    this.busy = false;
    this.bats = 0;
    this.batIn = 0.9;
    this.wriggle.left = 0;
    this.voice.noises?.pluck(this.pan(this.toy!.spot.x));
  }

  /** You're after something else, so he is too. */
  private dropToy() {
    this.toy?.release();
    this.playing = false;
    this.bats = 0;
    this.batting = false;
  }

  /** He goes wherever the toy goes, and can't keep his paws off it. */
  private play(dt: number) {
    const { toy } = this;
    if (!toy || this.above) return;
    if (this.towing) toy.carry(this.mouth, !this.cat.away);
    toy.step(dt);
    this.wriggle.wait -= dt;
    if (this.wriggle.left > 0 && this.wriggle.wait <= 0) {
      this.wriggle = { wait: 5, left: this.wriggle.left - 1 };
      toy.twitch();
    }

    if (this.playing && !this.towing) {
      const { spot } = toy;
      const { pointer } = this;
      if (toy.held) {
        this.emojis.untouched = 0;
        this.itch = Math.max(this.itch, 5);
      }
      const gone = pointer ? Math.hypot(spot.x - pointer.x, spot.y - pointer.y) : Infinity;
      if (gone > 0.6) {
        this.drift.x += ((spot.x - (pointer?.x ?? spot.x)) / dt - this.drift.x) * 0.3;
        this.drift.y += ((spot.y - (pointer?.y ?? spot.y)) / dt - this.drift.y) * 0.3;
        this.perch = null;
        this.pointer = spot;
        this.caught = false;
        this.still = 0;
        this.calm();
      }
      this.batIn -= dt;
      const { current } = this.cat;
      const beside = !this.occupied && !this.pounce && !this.chasing && (current === "stand" || current === "sit");
      if (this.batIn <= 0 && beside && this.still > 0.12 && (toy.held || this.bats > 0)) {
        if (!toy.held) this.bats--;
        this.batIn = toy.held ? 0.9 + Math.random() * 1.6 : 0.35 + Math.random() * 0.5;
        this.batting = true;
        this.pounce = Math.random() < 0.3 ? "both" : Math.random() < 0.5 ? "L" : "R";
      }
    }

    // Done with it, and it's lying on the dates or the button in the corner:
    // back where it belongs.
    if (toy.held || this.bats > 0 || toy.idle < PUT_BACK || this.still < 1.2 || !this.atEase) return;
    const { basket } = this;
    const { spot } = toy;
    const onDates = this.floor > this.width ? spot.y > basket.y + 26 : spot.x > this.width * 0.46;
    const inCorner = spot.x < 150 && spot.y > basket.y - 60;
    if (onDates || inCorner) void this.perform((job) => this.putBack(toy, job));
  }

  private get mouth(): Point {
    const { x, y } = this.cat.lips;
    return { x: this.at.x + x * this.unit, y: this.at.y + y * this.unit };
  }

  /** Off with it in his mouth. */
  private async putBack(toy: Toy, job: number) {
    this.returning = true;
    const { spot } = toy;
    this.side = spot.x > this.at.x ? 1 : -1;
    await this.dash(this.inside(this.beside(spot)), RUN);
    if (job !== this.job) return;
    this.towing = true;
    this.voice.noises?.pluck(this.pan(spot.x));
    const { basket } = this;
    await this.dash(this.inside({ x: basket.x - this.side * 0.3 * this.unit, y: basket.y - 0.02 * this.unit }), RUN * 0.8);
    if (job !== this.job) return;
    this.returning = false;
    this.towing = false;
    toy.carry(null);
    if (this.playing) this.pointer = toy.spot;
  }

  /** Free to start something of his own. */
  private get atEase() {
    const { current } = this.cat;
    const free = !this.occupied && !this.wild && !this.pounce && !this.holding && !this.emojis.count;
    return free && (current === "stand" || current === "sit" || current === "loaf");
  }

  /** Has him point out a word from time to time. */
  hint(word: HTMLElement | null) {
    this.clue = word && { word, wait: FIRST_CLUE, left: MOST_CLUES };
  }

  private giveClue(dt: number) {
    const { clue } = this;
    if (!clue) return;
    clue.wait -= dt;
    // Not while you're moving about, or he has something to say.
    if (clue.wait > 0 || this.still < 0.8 || !this.atEase) return;
    clue.wait = NEXT_CLUE;
    if (--clue.left <= 0) this.clue = null;
    void this.perform((job) => {
      this.hinting = true;
      return this.pointOut(clue.word, job);
    });
  }

  /** You have hold of him, which matters more. */
  private stopHint() {
    this.job++;
    this.hinting = false;
    this.secret = false;
    this.goal = null;
    this.mark = null;
    this.post = { ...this.at };
  }

  /** Over to the word, and a tap on it. */
  private async pointOut(word: HTMLElement, job: number) {
    const box = word.getBoundingClientRect();
    // From after the word if there's room, so he doesn't stand on what it says.
    const side = box.right + 0.95 * this.unit < this.width ? -1 : 1;
    const at = { x: side < 0 ? box.right - 4 : box.left + 4, y: box.y + box.height * 0.6 };
    this.side = side;
    await this.dash(this.inside(this.beside(at)));
    if (job !== this.job) return;
    this.side = side;
    this.faceYou();
    this.cat.play("stand");
    await this.wait(0.22);
    if (job !== this.job) return;
    this.mark = { word, at };
    this.cat.play("pat", side > 0 ? "R" : "L");
    // A look at you, to see if you got it.
    await this.wait(1.15);
    if (job !== this.job) return;
    this.mark = null;
  }

  /** Does something from start to finish, then comes back to you. */
  private async perform(act: (job: number) => Promise<void>) {
    if ((this.secret && !this.hinting) || document.querySelector("dialog[open]:not(.year)")) return;
    if (this.cleaning) this.stopCleaning();
    const job = ++this.job;
    const before = { ...this.at };
    this.secret = true;
    this.hinting = false;
    this.goal = null;
    this.mark = null;
    this.letGo();
    this.calm();
    this.pounce = null;
    this.chasing = false;
    this.perch = null;
    this.speed = 0;
    this.velocity = { x: 0, z: 0 };
    this.cat.touch = null;
    await act(job);
    if (job !== this.job) return;
    // Then back to you. A finger leaves no pointer, so back to his spot.
    this.pointer ??= {
      x: before.x + this.side * Math.cos(POSE) * REACH * this.unit,
      y: before.y + (Math.sin(POSE) * REACH * GROUND - 0.05) * this.unit,
    };
    this.still = 0;
    this.secret = false;
    this.hinting = false;
  }

  /** A fish! */
  private async eat(job: number) {
    const { unit, width, floor } = this;
    // Over on the side with more room, so there's a run to it.
    const side = this.at.x < width / 2 ? 1 : -1;
    const x = width / 2 + side * width * (0.14 + Math.random() * 0.2);
    const y = Math.min(floor - 0.1 * unit, Math.max(1.8 * unit, floor * (0.55 + Math.random() * 0.35)));
    const fish = dropFish(this.effects.props, x, y, 0.55 * unit, side);
    this.side = side;
    this.faceYou();
    this.cat.play("crouch");
    await this.wait(FALL);
    this.voice.noises?.land(this.pan(x), 0.8, 45);
    await this.wait(0.72 - FALL);
    if (job !== this.job) return fish.remove();

    const across = Math.cos(POSE) * MOUTH * unit;
    const down = Math.sin(POSE) * MOUTH * GROUND * unit;
    await this.dash(this.inside({ x: x - side * across, y: y - down }));
    if (job !== this.job) return fish.remove();
    this.side = side;
    this.faceYou();
    this.cat.play("eat");
    let since = 0;
    for (const [at, share] of [[0.36, 0.36], [0.76, 0.68], [1.16, 1]]) {
      await this.wait(at - since);
      since = at;
      if (job !== this.job) return fish.remove();
      fish.bite(share);
      this.voice.noises?.crunch(this.pan(x));
    }
    fish.remove();
    await this.wait(0.62);
    if (job !== this.job) return;
    this.cat.play("purr");
    await this.wait(1.9);
  }

  /** Right in the middle, purring at you, with hearts all round. */
  private async cuddle(job: number) {
    const { unit, width, floor } = this;
    await this.dash(this.inside({ x: width / 2, y: Math.max(1.9 * unit, floor * 0.6) }));
    if (job !== this.job) return;
    this.cat.heading = -Math.PI / 2;
    this.cat.play("cuddle");
    floatHearts(this.effects.props, width, window.innerHeight, 8);
    this.voice.noises?.chime();
    await this.wait(8);
  }

  /** Flat out to a spot anywhere on the page. */
  private dash(to: Point, speed = SPRINT * 0.85) {
    const dx = to.x - this.at.x;
    const dz = (to.y - this.at.y) / GROUND;
    if (Math.hypot(dx, dz) < 0.1 * this.unit) return Promise.resolve();
    if (Math.abs(dx) > 4) this.side = dx > 0 ? 1 : -1;
    this.cat.heading = -Math.atan2(dz, dx);
    this.cat.play("run");
    return new Promise<void>((done) => {
      this.goal = { ...to, speed, done };
    });
  }

  /** Glare at the mess, swat it off piece by piece, then lose patience. */
  private async clean() {
    const job = ++this.job;
    const stopped = () => job !== this.job;
    const before = { ...this.at };
    this.cleaning = true;
    this.speed = 0;
    this.cat.touch = null;

    this.faceYou();
    this.cat.play("glare");
    await this.wait(1.1);
    if (stopped()) return;
    this.emojis.setOpen(true);

    for (let swats = 0; swats < 4 && this.emojis.pieces.length; swats++) {
      const next = this.nearest();
      if (!next) break;
      const target = next.body.position.x;
      const side = target >= this.at.x ? 1 : -1;
      const edge = 0.35 * this.unit;
      const spot = Math.min(this.width - edge, Math.max(edge, target - side * REACH * this.unit));
      if (Math.abs(spot - this.at.x) > 0.12 * this.unit || this.at.y < this.floor - 2) await this.go(spot, RUN * 0.75);
      if (stopped()) return;
      this.sideways(side);
      this.cat.play("stand");
      await this.wait(0.16);
      if (stopped()) return;
      this.cat.play("swat");
      await this.wait(0.8);
      if (stopped()) return;
    }

    if (this.emojis.count) {
      this.cat.heading = -Math.PI / 2;
      this.cat.play("glare");
      await this.wait(0.9);
      if (stopped()) return;
      // Out to one side and back across to the other, pushing everything along.
      // Any that tumble over him he goes back for, until the page is clear.
      const out = 1.2 * this.unit;
      const pace = Math.max(RUN * 1.3, this.width / this.unit / 2.1);
      let side: 1 | -1 = this.at.x < this.width / 2 ? -1 : 1;
      this.sweeping = true;
      while (this.emojis.count) {
        await this.go(side < 0 ? -out : this.width + out, pace);
        if (stopped()) return;
        side = side < 0 ? 1 : -1;
      }
      this.sweeping = false;
    }

    this.found("tidy");
    // Job done, so back to your pointer. A finger leaves none, so back to his spot.
    this.pointer ??= before;
    this.still = 0;
    this.finish();
  }

  private stopCleaning() {
    this.job++;
    this.finish();
  }

  private finish() {
    this.goal = null;
    this.sweeping = false;
    this.cleaning = false;
    this.pounce = null;
    this.emojis.setOpen(false);
    this.emojis.untouched = 0;
    this.velocity = { x: 0, z: 0 };
  }

  private nearest(): Piece | undefined {
    const low = this.emojis.pieces.filter(({ body }) => body.position.y > this.floor - this.unit && body.position.x > 0 && body.position.x < this.width);
    return low.sort((a, b) => Math.abs(a.body.position.x - this.at.x) - Math.abs(b.body.position.x - this.at.x))[0];
  }

  /** Off to somewhere along the floor. */
  private go(x: number, speed: number) {
    this.sideways(x >= this.at.x ? 1 : -1);
    this.cat.play("run");
    return new Promise<void>((done) => {
      this.goal = { x, y: this.floor, speed, done };
    });
  }

  private wait(seconds: number) {
    return new Promise<void>((done) => this.timers.add({ left: seconds, done }));
  }

  dispose() {
    this.job++;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("pointermove", this.point);
    window.removeEventListener("pointerdown", this.press);
    window.removeEventListener("pointercancel", this.cancel);
    window.removeEventListener("pointerup", this.lift);
    this.stopListening();
    this.lift();
    window.removeEventListener("contextmenu", this.noMenu);
    window.removeEventListener("click", this.click, true);
    window.removeEventListener("wheel", this.scroll);
    this.release();
    this.toy?.dispose();
    this.voice.dispose();
    this.emojis.dispose();
    this.cat.dispose();
  }
}
