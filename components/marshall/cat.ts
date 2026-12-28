import * as THREE from "three";

import { BONES, EYE, EYE_RADIUS, EYE_TURN, LEGS, NOSE, REST, TAIL_TIP, buildBody, type Leg } from "./body";
import { NOSE_COLOUR, coatMaterial, crownMesh, eyeMaterial, outlineMaterial, plainMaterial, shadowMaterial } from "./looks";

export type Action =
  | "stand" | "walk" | "run" | "sit" | "meow" | "loaf" | "wake" | "crouch" // getting about
  | "pat" | "both" | "haul" | "roll" | "purr" | "fall" // answering the pointer
  | "eat" | "cuddle" // if you know how to ask
  | "glare" | "swat"; // tidying up

/** Everything that can move, as plain numbers so poses can blend. */
const STAND = {
  hipsX: REST.hips.x, hipsY: REST.hips.y, hipsPitch: 0,
  chestX: REST.chest.x, chestY: REST.chest.y, chestPitch: 0,
  headX: 0, headY: 0, yaw: -0.35, pitch: 0, roll: 0,
  /** Ears folded out and back, or drawn in and swivelled: when he is cross, and a bit when he runs. */
  ears: 0, cross: 0, twitch: 0, closed: 0, anger: 0, happy: 0, dizzy: 0, mouth: 0,
  /** Tipped over sideways, and raised off the ground. */
  tumble: 0, lift: 0,
  /** How far the floor lets go of his tail, for rolling over on it. */
  loose: 0,
  tail: 2.75, tailCurl: -0.48, tailSide: 0,
  frontLX: 0, frontLY: 0, frontLZ: 0, frontLPitch: 0,
  frontRX: 0, frontRY: 0, frontRZ: 0, frontRPitch: 0,
  hindLX: 0, hindLY: 0, hindLZ: 0, hindLPitch: 0,
  hindRX: 0, hindRY: 0, hindRZ: 0, hindRPitch: 0,
};
type Pose = typeof STAND;
type Key = keyof Pose;
const KEYS = Object.keys(STAND) as Key[];

const SIT: Partial<Pose> = {
  hipsX: -0.12, hipsY: 0.19, hipsPitch: 0.6,
  chestX: 0.07, chestY: 0.33, chestPitch: 0.3,
  headX: 0.07, headY: 0.01,
  frontLX: 0.02, frontRX: 0.02,
  hindLX: 0.2, hindLZ: -0.05, hindRX: 0.2, hindRZ: 0.05,
  tail: 3.2, tailCurl: -0.02, tailSide: 0.6,
};

const LOAF: Partial<Pose> = {
  hipsX: -0.2, hipsY: 0.2, chestX: 0.06, chestY: 0.19,
  // Chin down on his paws.
  headX: 0.05, headY: -0.14, pitch: -0.16,
  frontLX: 0.02, frontLZ: 0.03, frontRX: 0.02, frontRZ: -0.03,
  hindLX: 0.08, hindRX: 0.08,
  tail: 3.2, tailCurl: 0, tailSide: 0.62,
};

/** Curled up, for rolling along. */
const BALL: Partial<Pose> = {
  hipsX: -0.1, hipsY: 0.3, hipsPitch: 0.75,
  chestX: 0.06, chestY: 0.36, chestPitch: -0.95,
  headX: -0.27, headY: -0.12, pitch: -1.25, yaw: 0, roll: 0, ears: 2.3,
  frontLX: -0.02, frontLY: 0.12, frontLZ: 0.05, frontRX: -0.02, frontRY: 0.12, frontRZ: -0.05,
  hindLX: 0.22, hindLY: 0.05, hindLZ: 0.05, hindRX: 0.22, hindRY: 0.05, hindRZ: -0.05,
  tail: 4.95, tailCurl: 0.6, tailSide: 0, loose: 1,
};

/** Moves that end by themselves, and how long they take in seconds. */
const LENGTH: Partial<Record<Action, number>> = { pat: 0.48, both: 0.58, swat: 0.85, purr: 1.9, fall: 3.2, wake: 1.8, meow: 1.15, crouch: 0.9, eat: 1.75, cuddle: 8 };
/** What he goes back to afterwards, if not standing. */
const AFTER: Partial<Record<Action, Action>> = { meow: "sit" };
/** When the paw comes down. */
const HIT: Partial<Record<Action, number>> = { pat: 0.17, both: 0.22, swat: 0.4 };

/** How long his breathing and tail take to come round again, in seconds. */
export const CALM = 9;

/** Faster means longer steps and leaps, not just quicker legs: about this many a second. */
const STEPS = 2.2;
const WALK_STRIDE = { shortest: 0.5, longest: 0.95 };
const LEAPS = 2.6;
const RUN_STRIDE = { shortest: 1, longest: 4.4 };

/**
 * Two ways of moving. Poses he holds are springs: he eases into them and
 * settles, with a little give. Moves with their own timing are followed
 * exactly, easing out of whatever he was doing before at this rate.
 */
const FOLLOWED: Partial<Record<Action, number>> = { walk: 20, run: 24, haul: 20, pat: 42, both: 42, swat: 22, fall: 13, wake: 10, crouch: 15, eat: 12 };

/** How springy each part is in a held pose: speed, and damping (1 = no bounce). */
function springOf(key: Key, action: Action): [number, number] {
  const quick = action === "roll" ? 1.9 : 1;
  // Slower than this, half a blink looks like a scowl.
  if (key === "closed" || key === "mouth" || key === "twitch") return [85, 1];
  if (key === "anger" || key === "ears" || key === "cross") return [20 * quick, 0.8];
  if (/^(front|hind)/.test(key)) return [22 * quick, 1];
  if (/^tail/.test(key)) return [10 * quick, 0.75];
  if (/^(head|yaw|pitch|roll)/.test(key)) return [17 * quick, 0.72];
  return [16 * quick, 0.72];
}
/** Parts of his face that are always springs. */
const FACE = new Set<Key>(["closed", "mouth", "twitch", "anger", "ears", "cross"]);

/** Moves `x` towards zero like a spring. Returns the new place and speed. */
function settle(x: number, v: number, speed: number, damping: number, dt: number): [number, number] {
  const count = Math.ceil(dt * 240);
  const h = dt / count;
  for (let i = 0; i < count; i++) {
    v += (-speed * speed * x - 2 * damping * speed * v) * h;
    x += v * h;
  }
  return [x, v];
}

/** How far in front of him a paw lands, in cat units: just clear of his big head. */
export const REACH = 0.62;

/** The part of the world his canvas shows, in cat units. */
export const VIEW = { width: 2.7, height: 2.2, ground: 0.65 };

/** How far down we look at him, in radians. */
const TILT = 0.4;
/** How much shorter the ground looks from up there, going up the screen. */
export const GROUND = Math.sin(TILT);

/** The way a heading points on the screen, in radians, clockwise from right. */
export const onScreen = (heading: number) => Math.atan2(-Math.sin(heading) * GROUND, Math.cos(heading));

const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const rel = (a: string, b: string) => REST[a].clone().sub(REST[b]);
const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 0 before `from`, 1 after `to`, and smooth in between. */
const ease = (t: number, from: number, to: number) => smooth((t - from) / (to - from));
const clamp = (x: number, most: number) => Math.max(-most, Math.min(most, x));
const zeros = () => Object.fromEntries(KEYS.map((key) => [key, 0])) as Pose;
/** Each joint of his tail follows the one before a moment later. */
const TAIL_LAG = [40, 24, 17, 13, 10];
const restingTail = () => TAIL_LAG.map((_, i) => ({ up: STAND.tail + STAND.tailCurl * i, out: 0 }));

/** Everything needed to draw him exactly as he was at one moment. */
export type Snapshot = {
  pose: Pose; heading: number; face: number; spin: number; action: Action;
  since: number; time: number; touch: Marshall["touch"]; tail: { up: number; out: number }[];
};

export class Marshall {
  /** Direction he faces: 0 is right, -π/2 is towards you, ±π is left. */
  heading = -0.6;
  /** What a front paw is reaching for: how far ahead, and how far below his feet. */
  touch: { ahead: number; below: number } | null = null;
  /** How fast he rolls, in turns a second. */
  rolling = 0;
  /** Called when a swat lands. */
  onHit: (() => void) | null = null;
  /** Called each time a pair of paws comes down in a run, or he bumps round in a roll. */
  onStride: (() => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private cat = new THREE.Group();
  /** Everything but his shadow, so he can tip over. */
  private figure = new THREE.Group();
  private bones: Record<string, THREE.Bone> = {};
  private eyes = [eyeMaterial(-1), eyeMaterial(1)];
  private shadow: THREE.Mesh;
  /** Only there when it is open. */
  private mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), plainMaterial("#B4434A"));
  /** Once he has earned it, and the seconds since it dropped onto his head. */
  private crowned: { mesh: THREE.Object3D; age: number } | null = null;
  private pose: Pose = { ...STAND };
  private velocity = zeros();
  /** What is left of the last pose while he eases into a followed move. */
  private left = zeros();
  private leftVelocity = zeros();
  private begun = false;
  private tail = restingTail();
  private face = this.heading;
  /** How fast he is turning, in radians a second. */
  private turning = 0;
  private action: Action = "stand";
  private time = 0;
  private actionTime = 0;
  private phase = 0;
  private hit = false;
  private paw: "L" | "R" = "R";
  private spin = 0;
  /** How fast he is running, in cat units a second. */
  private pace = 0;
  private nextBlink = 2;
  private blinkGap: () => number = () => 2 + Math.random() * 3.5;

  /** Takes a moment: his body is worked out from scratch. */
  static async create(canvas: HTMLCanvasElement) {
    return new Marshall(canvas, await buildBody());
  }

  private constructor(canvas: HTMLCanvasElement, skin: THREE.BufferGeometry) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0, 0);
    const { width, height, ground } = VIEW;
    this.camera = new THREE.OrthographicCamera(-width / 2, width / 2, height - ground, -ground, 0.1, 20);
    this.camera.position.set(0, Math.sin(TILT) * 8, Math.cos(TILT) * 8);
    this.camera.lookAt(0, 0, 0);

    this.scene.add(this.cat);
    this.cat.add(this.figure);
    for (const name of BONES) {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.copy(REST[name]);
      this.bones[name] = bone;
      this.figure.add(bone);
    }
    this.cat.updateMatrixWorld(true);

    const body = new THREE.SkinnedMesh(skin, coatMaterial());
    body.frustumCulled = false;
    this.figure.add(body);
    const skeleton = new THREE.Skeleton(BONES.map((name) => this.bones[name]));
    body.bind(skeleton, new THREE.Matrix4());

    const outline = new THREE.SkinnedMesh(skin, outlineMaterial());
    outline.frustumCulled = false;
    outline.renderOrder = -1;
    this.figure.add(outline);
    outline.bind(skeleton, new THREE.Matrix4());
    this.addFace();

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.05), shadowMaterial());
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(-0.04, 0.002, 0);
    this.shadow.renderOrder = -2;
    this.cat.add(this.shadow);
  }

  private addFace() {
    const { head } = this.bones;
    const local = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).sub(REST.head);

    [-1, 1].forEach((side, i) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.eyes[i]);
      // Almost flat, so they sit in his face instead of sticking out.
      eye.scale.set(EYE_RADIUS * 0.42, EYE_RADIUS * 1.06, EYE_RADIUS);
      eye.position.copy(local(EYE.x, EYE.y, EYE.z * side));
      eye.rotation.y = -EYE_TURN * side;
      head.add(eye);
    });

    // A little pink heart of a nose.
    const pink = plainMaterial(NOSE_COLOUR);
    const button = (y: number, z: number, height: number, width: number) => {
      const part = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), pink);
      part.scale.set(0.016, height, width);
      part.position.copy(local(NOSE.x + 0.006, NOSE.y + y, z));
      head.add(part);
    };
    button(0.006, 0.012, 0.014, 0.019);
    button(0.006, -0.012, 0.014, 0.019);
    button(-0.004, 0, 0.015, 0.015);

    // A tiny mouth, only just turned down at the corners. He is still Marshall.
    const line = plainMaterial("#8A4A32");
    const stroke = (points: THREE.Vector3[], radius: number, material: THREE.Material) =>
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 18, radius, 5), material));
    const { x, y } = NOSE;
    stroke([local(x + 0.004, y - 0.01, 0), local(x + 0.005, y - 0.024, 0), local(x + 0.003, y - 0.035, 0)], 0.0045, line);
    this.mouth.position.copy(local(x - 0.016, y - 0.062, 0));
    this.mouth.scale.set(0.026, 0.001, 0.027);
    head.add(this.mouth);
    for (const s of [-1, 1]) {
      stroke([local(x + 0.003, y - 0.035, 0), local(x + 0.001, y - 0.043, s * 0.017), local(x - 0.006, y - 0.044, s * 0.034), local(x - 0.018, y - 0.05, s * 0.05)], 0.0045, line);
    }
  }

  /** A crown between his ears. `falling` drops it on, otherwise he has it already. */
  crown(falling: boolean) {
    if (this.crowned) return;
    const mesh = crownMesh();
    this.bones.head.add(mesh);
    this.crowned = { mesh, age: falling ? 0 : 1 };
  }

  /** It falls, bounces once, and stays. */
  private settleCrown(dt: number) {
    if (!this.crowned) return;
    const { mesh } = this.crowned;
    const age = (this.crowned.age += dt);
    const above = age < 0.45 ? 0.6 * (1 - (age / 0.45) ** 2) : age < 0.7 ? 0.07 * Math.sin(((age - 0.45) / 0.25) * Math.PI) : 0;
    mesh.position.set(0.02, 0.215 + above, 0);
    mesh.scale.setScalar(Math.min(1, age / 0.15) * 1.2);
  }

  /** `unit` is how many pixels one cat unit takes up. */
  resize(unit: number) {
    // Always double resolution. The canvas is small, and his edges stay crisp.
    this.renderer.setPixelRatio(2);
    this.renderer.setSize(Math.round(VIEW.width * unit), Math.round(VIEW.height * unit));
  }

  play(action: Action, paw: "L" | "R" = this.facingRight ? "R" : "L") {
    this.action = action;
    this.paw = paw;
    this.actionTime = 0;
    this.hit = false;
    this.begun = false;
  }

  get current() {
    return this.action;
  }

  /** Seconds into whatever he is doing. */
  get since() {
    return this.actionTime;
  }

  /** What shows over his head, and where, in cat units from the spot he stands on. */
  get mood(): { name: "asleep" | "meow" | "happy" | "dizzy"; x: number; y: number; age: number } | null {
    const { action, actionTime: t } = this;
    const side = this.facingRight ? 1 : -1;
    if (action === "loaf") return { name: "asleep", x: side * 0.42, y: 0.84, age: t };
    if (action === "meow") return t < 0.15 || t > 1 ? null : { name: "meow", x: side * 0.16, y: 1.12, age: t - 0.15 };
    if (action === "cuddle") return t < 0.4 ? null : { name: "happy", x: 0, y: 1.1, age: t - 0.4 };
    if (action === "purr") return { name: "happy", x: side * 0.16, y: 1.08, age: t };
    if (action !== "fall" || t < 0.3 || t > 2.9) return null;
    const lying = t > 1.02 && t < 2.6;
    return { name: "dizzy", x: side * (lying ? 0.3 : 0.16), y: lying ? 0.72 : 1.08, age: t - 0.3 };
  }

  /** Seconds since his paw came down on something you clicked. */
  get impact() {
    if (this.action !== "pat" && this.action !== "both") return null;
    const age = this.actionTime - HIT[this.action]!;
    return age >= 0 ? age : null;
  }

  /** Back to standing still, with a blink every `blink` seconds, for filming him. */
  reset(heading: number, blink: number) {
    this.heading = this.face = heading;
    this.pose = { ...STAND };
    this.velocity = zeros();
    this.tail = restingTail();
    this.turning = 0;
    this.time = this.phase = this.spin = this.rolling = 0;
    this.touch = null;
    this.nextBlink = Math.min(2, blink) === 2 && blink < Infinity ? 2 : Infinity;
    this.blinkGap = () => blink;
    this.play("stand");
  }

  snapshot(): Snapshot {
    const { pose, heading, face, spin, action, actionTime: since, time, touch, tail } = this;
    return { pose: { ...pose }, heading, face, spin, action, since, time, touch, tail: tail.map((joint) => ({ ...joint })) };
  }

  /** Draws a snapshot. */
  show({ since, pose, ...rest }: Snapshot) {
    Object.assign(this, rest, { pose: { ...pose }, actionTime: since });
    this.draw();
  }

  /** His skeleton as last drawn: lines of joints, in cat units from the spot he stands on. */
  skeleton() {
    const at = (name: string) => this.bones[name].position;
    const tip = TAIL_TIP.clone().sub(REST.tail4).applyQuaternion(this.bones.tail4.quaternion).add(at("tail4"));
    const lines = [
      ["head", "neck", "chest", "hips", "tail0", "tail1", "tail2", "tail3", "tail4"].map(at).concat(tip),
      ["earL", "head", "earR"].map(at),
      ...LEGS.map((leg) => [leg.startsWith("front") ? "chest" : "hips", `${leg}Upper`, `${leg}Lower`, `${leg}Paw`].map(at)),
    ];
    return lines.map((line) =>
      line.map((joint) => {
        const p = joint.clone().applyMatrix4(this.figure.matrixWorld).project(this.camera);
        return { x: (p.x * VIEW.width) / 2, y: ((1 - p.y) * VIEW.height) / 2 - (VIEW.height - VIEW.ground) };
      }),
    );
  }

  /** Whether we see his back rather than his face. */
  get away() {
    return Math.sin(this.face) > 0.2;
  }

  /** Where his mouth is, in cat units from the spot he stands on. */
  get lips() {
    const [[head]] = this.skeleton();
    return { x: head.x + Math.cos(this.face) * 0.27, y: head.y - Math.sin(this.face) * 0.27 * GROUND + 0.1 };
  }

  /** Whether a point is on his head or body, in cat units from the spot he stands on. */
  covers(x: number, y: number) {
    const [[head, , chest, hips]] = this.skeleton();
    return ([[head, 0.33], [chest, 0.2], [hips, 0.2]] as const).some(([at, radius]) => Math.hypot(x - at.x, y - at.y) < radius);
  }

  /** Moves him on by `dt` seconds and draws him. `speed` is how fast he travels, in cat units. */
  update(dt: number, speed = 0) {
    this.advance(dt, speed);
    this.draw();
  }

  private draw() {
    this.applyPose();
    this.renderer.render(this.scene, this.camera);
  }

  /** Moves him on without drawing. */
  advance(dt: number, speed = 0) {
    // Speeds are worked out by dividing by it, and one bad number would never leave him.
    if (!(dt > 0)) return;
    this.time += dt;
    this.actionTime += dt;
    this.settleCrown(dt);
    const hit = HIT[this.action];
    if (hit && !this.hit && this.actionTime >= hit) {
      this.hit = true;
      this.onHit?.();
    }
    if (this.actionTime >= (LENGTH[this.action] ?? Infinity)) this.play(AFTER[this.action] ?? "stand");
    if (this.action === "walk" || this.action === "run" || this.action === "haul") {
      this.pace = speed;
      const before = Math.floor(this.phase * 2);
      this.phase += Math.min(speed / this.stride, 3.2) * dt;
      if (this.action !== "walk" && Math.floor(this.phase * 2) !== before) this.onStride?.();
    }
    // Rolling, he always finishes the turn he is on.
    if (this.action === "roll") {
      const before = Math.floor(this.spin / Math.PI);
      this.spin += this.rolling * dt * Math.PI * 2;
      if (Math.floor(this.spin / Math.PI) !== before) this.onStride?.();
    }
    else this.spin += (Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2 - this.spin) * (1 - Math.exp(-14 * dt));

    // Turning, he builds up to it and slows down again.
    const swift = this.action === "run" || this.action === "haul" ? 40 : 19;
    const [off, turning] = settle(turn(this.face - this.heading), this.turning, swift, 1, dt);
    this.turning = turning;
    this.face = turn(this.heading + off);

    const target = this.target();
    const follow = FOLLOWED[this.action];
    if (follow && !this.begun) {
      for (const key of KEYS) {
        this.left[key] = this.pose[key] - target[key];
        this.leftVelocity[key] = this.velocity[key];
      }
    }
    this.begun = true;
    for (const key of KEYS) {
      const before = this.pose[key];
      if (key === "happy" || key === "dizzy") {
        this.pose[key] = target[key];
      } else if (follow && !FACE.has(key)) {
        [this.left[key], this.leftVelocity[key]] = settle(this.left[key], this.leftVelocity[key], follow, 1, dt);
        this.pose[key] = target[key] + this.left[key];
        this.velocity[key] = (this.pose[key] - before) / dt;
      } else {
        const [offset, velocity] = settle(before - target[key], this.velocity[key], ...springOf(key, this.action), dt);
        this.pose[key] = target[key] + offset;
        this.velocity[key] = velocity;
      }
    }

    this.tail.forEach((joint, i) => {
      const catchUp = 1 - Math.exp(-TAIL_LAG[i] * dt);
      joint.up += (this.pose.tail + this.pose.tailCurl * i - joint.up) * catchUp;
      joint.out += (this.pose.tailSide * (i + 0.9) - joint.out) * catchUp;
    });
  }

  private target(): Pose {
    const t = this.time;
    const pose: Pose = { ...STAND };
    // At rest, everything repeats together every nine seconds.
    const calm = (t * Math.PI * 2) / CALM;
    const breath = Math.sin(calm * 3) * 0.011;
    pose.chestY += breath;
    pose.headY += breath * 0.5;
    pose.tailSide = Math.sin(calm * 2) * 0.16;
    pose.roll = Math.sin(calm) * 0.06;

    if (t > this.nextBlink) {
      pose.closed = 1;
      if (t > this.nextBlink + 0.13) this.nextBlink = t + this.blinkGap();
    }

    // Every so often, one ear flicks.
    const flick = (t % CALM) - 3.4;
    if (flick > 0 && flick < 0.3 && !FOLLOWED[this.action]) pose.twitch = Math.sin((flick / 0.3) * Math.PI * 2) > 0 ? 1 : 0.2;

    switch (this.action) {
      case "walk":
      case "run":
        this.stepInto(pose, this.action);
        break;
      case "sit":
        Object.assign(pose, SIT);
        pose.chestY += breath;
        pose.headY += breath * 0.5;
        // The end of his tail taps the floor.
        pose.tailSide = SIT.tailSide! + Math.sin(calm * 4) * 0.09;
        pose.roll = Math.sin(calm) * 0.09;
        break;
      case "meow": {
        const cry = ease(this.actionTime, 0.08, 0.2) * (1 - ease(this.actionTime, 0.75, 0.95));
        Object.assign(pose, SIT);
        pose.chestY += 0.02 * cry;
        pose.headY += 0.03 * cry;
        pose.pitch = 0.12 * cry;
        pose.mouth = cry;
        pose.happy = cry > 0.5 ? 1 : 0;
        pose.ears = 0.35 * cry;
        break;
      }
      case "loaf":
        Object.assign(pose, LOAF);
        // Slow, deep breaths.
        pose.chestY += breath * 1.5;
        pose.hipsY += breath * 1.3;
        pose.headY += breath;
        pose.tailSide = LOAF.tailSide! + Math.sin(calm) * 0.05;
        // Content, and nearly asleep.
        pose.closed = Math.max(pose.closed, 0.94 + 0.06 * Math.sin(calm));
        break;
      case "glare": {
        const lean = smooth(this.actionTime / 0.4);
        pose.chestY -= 0.02 * lean;
        pose.headX = 0.06 * lean;
        pose.headY = -0.06 * lean;
        pose.pitch = -0.06;
        pose.cross = 1;
        pose.anger = 1;
        pose.closed = Math.max(pose.closed, 0.05);
        pose.tailSide = Math.sin(t * 7) * 0.3;
        break;
      }
      case "swat":
        this.swing(pose);
        break;
      case "pat":
        this.patDown(pose);
        break;
      case "both":
        this.pounce(pose);
        break;
      case "crouch":
        this.windUp(pose);
        break;
      case "wake":
        this.getUp(pose);
        break;
      case "haul":
        this.pull(pose);
        break;
      case "roll":
        return Object.assign(pose, BALL);
      case "eat":
        return this.munch(pose);
      case "cuddle":
        // Sitting right in front of you, as happy as can be.
        Object.assign(pose, SIT);
        pose.happy = this.actionTime > 0.35 ? 1 : 0;
        pose.chestY += Math.sin(t * 18) * 0.005;
        pose.headY += breath + 0.01;
        pose.roll = Math.sin(t * 2.6) * 0.16;
        pose.tailSide = SIT.tailSide! + Math.sin(t * 2.6) * 0.12;
        break;
      case "purr":
        pose.happy = 1;
        pose.roll = Math.sin(t * 9) * 0.16;
        pose.chestY += Math.sin(t * 18) * 0.008;
        pose.headY = 0.015;
        pose.tailSide = Math.sin(t * 5) * 0.25;
        break;
      case "fall":
        return this.keelOver(pose);
    }

    // Turning on the spot takes little steps.
    const shuffle = Math.min(1, Math.abs(this.turning) / 5);
    if (this.action === "stand" && shuffle > 0.05) {
      LEGS.forEach((leg, i) => {
        pose[`${leg}Y`] = Math.max(0, Math.sin(t * 24 + (i === 0 || i === 3 ? 0 : Math.PI))) * 0.055 * shuffle;
      });
    }

    // A paw resting on whatever the pointer is over.
    if (this.touch && this.touch.below > 0.02 && (this.action === "stand" || this.action === "sit")) {
      this.stretch(pose, this.facingRight ? "R" : "L", 0.05);
      pose.chestY -= 0.02;
    }

    // Running, he looks where he's going, with half an eye on you. Otherwise he
    // looks straight at you. The camera is above him, so that means chin up too.
    const toYou = turn(-Math.PI / 2 - this.face);
    const moving = this.action === "walk" || this.action === "run" || this.action === "haul";
    const away = Math.abs(toYou) > 2;
    const most = moving ? (away ? 0 : 0.4) : 1.1;
    pose.yaw = clamp(toYou, most);
    // He leans into a corner, more so at speed.
    if (moving) pose.tumble = clamp(-this.turning * Math.min(this.pace, 9) * 0.009, 0.32);
    pose.pitch += moving ? 0.14 * Math.max(0, Math.cos(toYou)) : 0.26;
    return pose;
  }

  private get facingRight() {
    return Math.cos(this.heading) >= 0;
  }

  /** How far one full cycle of his legs takes him. */
  private get stride() {
    const [{ shortest, longest }, rate] = this.action === "walk" ? [WALK_STRIDE, STEPS] : [RUN_STRIDE, LEAPS];
    return Math.min(longest, Math.max(shortest, this.pace / rate));
  }

  private stepInto(pose: Pose, gait: "walk" | "run") {
    const run = gait === "run";
    const cycle = this.phase * Math.PI * 2;
    // Which moment of the cycle each paw lands.
    const offsets: Record<Leg, number> = run
      ? { hindL: 0, hindR: 0.08, frontL: 0.46, frontR: 0.54 }
      : { hindL: 0, frontL: 0.25, hindR: 0.5, frontR: 0.75 };
    const sprint = run ? smooth((this.pace - 3) / 8) : 0;
    // Back legs kick and he stretches out in the air, then lands and bunches
    // up into a ball: 1 is longest, -1 is roundest.
    const stretch = Math.sin(cycle - 1.4);
    const long = run ? stretch * (0.5 + 0.5 * sprint) : 0;
    const half = run ? 0.2 + 0.15 * sprint : this.stride * 0.31;
    // A paw on the ground stays where it is, so it's down for exactly as long
    // as he takes to pass over it.
    const grounded = (half * 2) / this.stride;
    for (const leg of LEGS) {
      const p = (((this.phase + offsets[leg]) % 1) + 1) % 1;
      if (p < grounded) {
        pose[`${leg}X`] = half * (1 - (2 * p) / grounded);
      } else {
        const s = (p - grounded) / (1 - grounded);
        const air = Math.sin(s * Math.PI);
        // It leaves and meets the ground already moving with it, so nothing jerks.
        const drag = -Math.min((2 * half * (1 - grounded)) / grounded, half * 1.8);
        const swing = half * (2 * smooth(s) - 1) + drag * (s * (1 - s) * (1 - s) - s * s * (1 - s));
        pose[`${leg}X`] = swing + (leg.startsWith("front") ? 1 : -1) * long * 0.1 * air;
        pose[`${leg}Y`] = Math.pow(air, 1.4) * (run ? 0.11 : 0.075);
        pose[`${leg}Pitch`] = -air * 0.7;
      }
    }
    if (run) {
      const gallop = Math.sin(cycle);
      const bound = 1 + sprint * 0.5;
      const curled = (1 - stretch) * 0.5 * (0.5 + 0.5 * sprint);
      pose.hipsY += 0.01 + gallop * 0.03 * bound;
      pose.chestY += 0.01 - gallop * 0.03 * bound;
      pose.hipsPitch = -gallop * 0.12 * bound + curled * 0.3;
      pose.chestPitch = -gallop * 0.12 * bound - curled * 0.2;
      pose.hipsX -= long * 0.09;
      pose.chestX += long * 0.085;
      pose.headX = 0.03 * sprint + long * 0.03;
      pose.headY = -0.02 - 0.03 * sprint + Math.sin(cycle - 0.5) * 0.02;
      pose.pitch = Math.sin(cycle - 0.9) * 0.05;
      // Off the ground only between his back paws leaving it and his front ones landing.
      const leaping = clamp(((((this.phase % 1) + 1) % 1) - 0.17) / 0.37 - 0.5, 0.5) + 0.5;
      pose.lift = Math.sin(leaping * Math.PI) ** 2 * 0.1 * (0.25 + 0.75 * sprint);
      // His tail streams out behind, and each bound sends a wave down it.
      pose.tail = 2.95 - stretch * 0.24;
      pose.tailCurl = -0.1 - stretch * 0.09;
      pose.tailSide = Math.sin(cycle) * 0.05;
      pose.roll = 0;
      // Ears drawn in against the wind, fluttering a little with each bound.
      pose.cross = 0.6 + stretch * 0.2;
      pose.anger = 0.2;
    } else {
      pose.hipsY += Math.sin(cycle * 2) * 0.013;
      pose.chestY += Math.sin(cycle * 2 + 1.6) * 0.013;
      pose.headY = Math.sin(cycle * 2 + 2.4) * 0.011;
      pose.headX = Math.sin(cycle * 2 + 1.2) * 0.008;
      pose.roll = Math.sin(cycle) * 0.06;
      pose.tailSide = Math.sin(cycle - 0.6) * 0.17;
    }
  }

  /** Puts one front paw on the thing he is reaching for, `above` it or on it. */
  private stretch(pose: Pose, paw: "L" | "R", above: number) {
    const { ahead, below } = this.touch ?? { ahead: REACH, below: 0 };
    const rest = REST[`front${paw}Paw`];
    pose[`front${paw}X`] = ahead - rest.x - 0.05;
    pose[`front${paw}Y`] = above - below;
    pose[`front${paw}Z`] = -rest.z * 0.6;
    pose[`front${paw}Pitch`] = -Math.min(0.7, below * 1.6);
  }

  /**
   * One front paw through a hit: flung up and out to the side, a beat at the
   * top, then whipped down on the target, held there, and brought back.
   */
  private strike(pose: Pose, paw: "L" | "R", t: number, [top, drop, hit, leave, end]: number[]) {
    const out = paw === "R" ? 1 : -1;
    // The arm nearest you goes further back, or it would be lost against his chest.
    const near = (paw === "R") === this.facingRight;
    const raised = { X: near ? -0.16 : 0.06, Y: near ? 0.68 : 0.54, Z: out * 0.31, Pitch: 0.6 };
    this.stretch(pose, paw, 0);
    const resting = this.touch && this.touch.below > 0.02;
    const fall = Math.min(1, Math.max(0, (t - drop) / (hit - drop)));
    const back = ease(t, leave, end);
    for (const axis of ["X", "Y", "Z", "Pitch"] as const) {
      const key = `front${paw}${axis}` as const;
      const target = pose[key];
      // On a button already, it starts and ends there.
      const home = resting ? target + (axis === "Y" ? 0.05 : 0) : 0;
      const up = home + (raised[axis] - home) * ease(t, 0, top);
      // Forward first and down last, so it comes over in an arc.
      const swing = axis === "Y" ? fall ** 2.2 : 1 - (1 - fall) ** 2;
      const now = up + (target - up) * swing;
      pose[key] = now + (home - now) * back;
    }
  }

  /** How far he has wound up, and how much weight is on the hit, with a small jolt as it lands. */
  private effort(t: number, [top, drop, hit, leave, end]: number[]) {
    const fall = Math.min(1, Math.max(0, (t - drop) / (hit - drop))) ** 1.6;
    const jolt = t > hit ? 1 + 0.28 * Math.sin((t - hit) * 45) * Math.exp((hit - t) * 22) : 1;
    return { wind: ease(t, 0, top) * (1 - fall), weight: fall * jolt * (1 - ease(t, leave, end)) };
  }

  /** A click: he rocks back with a paw by his face, then throws his weight into the tap. */
  private patDown(pose: Pose) {
    const beats = [0.085, 0.115, HIT.pat!, 0.29, 0.46];
    const { wind, weight } = this.effort(this.actionTime, beats);
    const lean = this.paw === "R" ? 1 : -1;
    this.strike(pose, this.paw, this.actionTime, beats);
    pose.chestX += -0.1 * wind + 0.07 * weight;
    pose.chestY += 0.07 * wind - 0.1 * weight;
    pose.chestPitch = 0.5 * wind - 0.14 * weight;
    pose.hipsX += -0.03 * wind + 0.05 * weight;
    pose.hipsY += -0.06 * wind + 0.045 * weight;
    pose.hipsPitch = 0.28 * wind - 0.16 * weight;
    pose.headX = -0.05 * weight;
    pose.headY = 0.02 * wind - 0.09 * weight;
    pose.roll = lean * (-0.16 * wind + 0.16 * weight);
    pose.ears = 0.3 * weight;
    // His tail swings the other way: down as he rears, up as he lands.
    pose.tail += 0.3 * wind - 0.5 * weight;
    pose.tailCurl += 0.3 * weight;
    pose.tailSide = -lean * 0.12 * weight;
  }

  /** Up on his back legs, then down with both paws. */
  private pounce(pose: Pose) {
    const beats = [0.12, 0.165, HIT.both!, 0.36, 0.56];
    const { wind, weight } = this.effort(this.actionTime, beats);
    for (const paw of ["L", "R"] as const) this.strike(pose, paw, this.actionTime, beats);
    pose.chestX += -0.14 * wind + 0.09 * weight;
    pose.chestY += 0.2 * wind - 0.12 * weight;
    pose.chestPitch = 0.95 * wind - 0.16 * weight;
    pose.hipsY += -0.04 * wind + 0.06 * weight;
    pose.hipsPitch = 0.5 * wind - 0.2 * weight;
    pose.headX = -0.05 * weight;
    pose.headY = 0.02 * wind - 0.09 * weight;
    pose.ears = 0.4 * weight;
    pose.tail += 0.35 * wind - 0.55 * weight;
    pose.tailCurl += 0.3 * weight;
  }

  /** Head down over something tasty. */
  private munch(pose: Pose): Pose {
    const t = this.actionTime;
    const down = ease(t, 0, 0.22) * (1 - ease(t, 1.45, 1.75));
    const chew = Math.sin(t * 21) * down;
    pose.chestX += 0.05 * down;
    pose.chestY -= 0.11 * down;
    pose.chestPitch = -0.28 * down;
    pose.hipsY += 0.03 * down;
    pose.headX = 0.13 * down;
    pose.headY = -0.13 * down + chew * 0.012;
    pose.pitch = -0.34 * down + chew * 0.05 + 0.26 * (1 - down);
    pose.yaw = turn(-Math.PI / 2 - this.face) * (1 - 0.65 * down);
    pose.mouth = Math.max(0, chew) * 0.7;
    // Eyes shut with delight.
    pose.happy = t > 0.45 && t < 1.55 ? 1 : 0;
    pose.tailSide = Math.sin(t * 6) * 0.24;
    return pose;
  }

  /** Chest down, bottom up and wiggling: about to go. */
  private windUp(pose: Pose) {
    const t = this.actionTime;
    const low = ease(t, 0, 0.22);
    const wiggle = Math.sin(t * 25) * ease(t, 0.15, 0.3);
    pose.chestX += 0.03 * low;
    pose.chestY -= 0.12 * low;
    pose.chestPitch = -0.2 * low;
    pose.hipsY += 0.03 * low;
    pose.headX = 0.03 * low;
    pose.headY = -0.05 * low;
    pose.frontLX = pose.frontRX = 0.09 * low;
    pose.tumble = wiggle * 0.09;
    pose.hindLY = Math.max(0, wiggle) * 0.035;
    pose.hindRY = Math.max(0, -wiggle) * 0.035;
    pose.tailSide = wiggle * 0.3;
    pose.cross = 0.5 * low;
  }

  /** Out of a nap: a long stretch with his bottom in the air, then a shake of the head. */
  private getUp(pose: Pose) {
    const t = this.actionTime;
    const bow = ease(t, 0.25, 0.65) * (1 - ease(t, 1, 1.35));
    pose.closed = Math.max(pose.closed, t < 0.25 ? 0.7 : bow);
    pose.chestX += 0.06 * bow;
    pose.chestY -= 0.13 * bow;
    pose.chestPitch = -0.3 * bow;
    pose.hipsY += 0.05 * bow;
    pose.headX = 0.05 * bow;
    pose.headY = -0.05 * bow;
    pose.pitch = -0.2 * bow;
    pose.ears = 0.4 * bow;
    pose.frontLX = pose.frontRX = 0.2 * bow;
    pose.tail -= 0.25 * bow;
    pose.roll = Math.sin((t - 1.3) * 32) * 0.2 * ease(t, 1.3, 1.4) * (1 - ease(t, 1.5, 1.8));
  }

  /** Both paws on something, bottom in the air, pulling. */
  private pull(pose: Pose) {
    this.stepInto(pose, "run");
    for (const paw of ["L", "R"] as const) this.stretch(pose, paw, 0.05);
    pose.chestX += 0.05;
    pose.chestY = STAND.chestY - 0.07;
    pose.chestPitch = -0.2;
    pose.hipsY = STAND.hipsY + 0.05 + Math.sin(this.time * 14) * 0.008;
    pose.headY = -0.04;
    pose.anger = 0;
    pose.tail = STAND.tail;
    pose.tailCurl = STAND.tailCurl;
    pose.tailSide = Math.sin(this.time * 9) * 0.25;
  }

  /** Too much spinning about: he wobbles, tips over, and sees stars. */
  private keelOver(pose: Pose): Pose {
    const t = this.actionTime;
    const away = this.facingRight ? -1 : 1;
    const wobble = ease(t, 0, 0.2) * (1 - ease(t, 0.75, 1));
    // Slowly at first, then all at once, with a small bounce as he lands.
    const falling = Math.min(1, Math.max(0, (t - 0.84) / 0.3)) ** 2.2;
    const bounce = t > 1.14 ? Math.sin((t - 1.14) * 17) * Math.exp((1.14 - t) * 8) : 0;
    const up = ease(t, 2.4, 2.8);
    const down = falling * (1 - up);
    pose.dizzy = t < 2.85 ? 1 : 0;
    pose.tumble = Math.sin(t * 14) * 0.28 * wobble + away * (1.5 * down - 0.16 * bounce);
    pose.roll = Math.sin(t * 13) * 0.35 * wobble;
    pose.yaw = away * 0.9 * (1 - down) + Math.sin((t - 2.7) * 28) * 0.28 * ease(t, 2.7, 2.8) * (1 - ease(t, 2.9, 3.2));
    pose.pitch = 0.2 - 1.05 * down;
    // On his side with his belly to you, paws paddling at nothing.
    pose.lift = -0.05 * down + 0.05 * Math.abs(bounce);
    pose.tail += (3.1 - pose.tail) * down;
    pose.tailCurl += (0.05 - pose.tailCurl) * down;
    LEGS.forEach((leg, i) => {
      pose[`${leg}X`] = ((leg.startsWith("front") ? 0.09 : -0.04) + Math.sin(t * 9 + i * 1.7) * 0.035) * down;
      pose[`${leg}Y`] = 0.05 * down;
    });
    return pose;
  }

  private swing(pose: Pose) {
    const t = this.actionTime;
    // Swat with the paw nearest you, so you can see it.
    const leg: Leg = this.facingRight ? "frontR" : "frontL";
    const side = this.facingRight ? 1 : -1;
    const up = smooth(t / 0.26) * (1 - smooth((t - 0.3) / 0.1));
    const out = smooth((t - 0.3) / 0.1) * (1 - smooth((t - 0.56) / 0.26));
    pose[`${leg}X`] = -0.02 * up + 0.44 * out;
    pose[`${leg}Y`] = 0.27 * up + 0.12 * out;
    pose[`${leg}Z`] = side * (0.1 * up + 0.02 * out);
    pose[`${leg}Pitch`] = 0.9 * up + 0.35 * out;
    pose.chestX += -0.03 * up + 0.08 * out;
    pose.chestY += 0.05 * up - 0.02 * out;
    pose.chestPitch = 0.14 * up - 0.08 * out;
    pose.headX = 0.03 * out;
    pose.headY = -0.03 - 0.05 * out;
    pose.pitch = -0.12;
    pose.cross = 1;
    pose.anger = 0.6;
    pose.tailSide = Math.sin(t * 11) * 0.3;
  }

  private applyPose() {
    const p = this.pose;
    const { bones, figure } = this;
    // Once right round, drunkenly, before he falls.
    const twirl = this.action === "fall" ? smooth(this.actionTime / 0.85) * Math.PI * 2 : 0;
    this.cat.rotation.y = this.face + twirl;
    // Tip and roll about his middle, not his feet.
    const middle = new THREE.Vector3(0, this.spin ? 0.34 : 0.3, 0);
    figure.rotation.set(p.tumble, 0, -this.spin);
    figure.position.copy(middle).sub(middle.clone().applyEuler(figure.rotation));
    figure.position.y += p.lift;

    const hipsQ = new THREE.Quaternion().setFromAxisAngle(Z, p.hipsPitch);
    const chestQ = new THREE.Quaternion().setFromAxisAngle(Z, p.chestPitch);
    bones.hips.position.set(p.hipsX, p.hipsY, 0);
    bones.hips.quaternion.copy(hipsQ);
    bones.chest.position.set(p.chestX, p.chestY, 0);
    bones.chest.quaternion.copy(chestQ);

    const chest = bones.chest.position;
    const neck = rel("neck", "chest").applyQuaternion(chestQ).add(chest);
    const head = rel("head", "chest").applyQuaternion(chestQ).add(chest);
    head.x += p.headX;
    head.y += p.headY;
    neck.x += p.headX * 0.5;
    neck.y += p.headY * 0.5;
    bones.head.position.copy(head);
    bones.head.quaternion
      .setFromAxisAngle(Y, p.yaw)
      .multiply(new THREE.Quaternion().setFromAxisAngle(Z, p.pitch))
      .multiply(new THREE.Quaternion().setFromAxisAngle(X, p.roll));
    this.aim("neck", neck, rel("head", "neck"), head.clone().sub(neck));

    for (const [name, side] of [["earL", -1], ["earR", 1]] as const) {
      const base = rel(name, "head");
      // They stay wide apart even when the tips lean in.
      base.z += side * p.cross * 0.026;
      base.y -= p.cross * 0.015;
      bones[name].position.copy(base.applyQuaternion(bones.head.quaternion).add(head));
      // Cross, the tips lean in and the insides turn out to the sides, as in the
      // photo of him biting a foot.
      bones[name].quaternion
        .copy(bones.head.quaternion)
        .multiply(new THREE.Quaternion().setFromAxisAngle(X, side * (p.ears * 0.62 - p.cross * 0.33)))
        .multiply(new THREE.Quaternion().setFromAxisAngle(Y, -side * p.cross * 0.6))
        .multiply(new THREE.Quaternion().setFromAxisAngle(Z, p.ears * 0.35 + (side > 0 ? p.twitch * 0.5 : 0)));
    }

    for (const leg of LEGS) {
      const front = leg.startsWith("front");
      const root = front ? "chest" : "hips";
      const joint = rel(`${leg}Upper`, root).applyQuaternion(front ? chestQ : hipsQ).add(bones[root].position);
      const paw = REST[`${leg}Paw`].clone().add(new THREE.Vector3(p[`${leg}X`], p[`${leg}Y`], p[`${leg}Z`]));
      this.bend(leg, joint, paw, front ? -1 : 1, p[`${leg}Pitch`]);
    }

    let from = rel("tail0", "hips").applyQuaternion(hipsQ).add(bones.hips.position);
    for (let i = 0; i < 5; i++) {
      const next = i < 4 ? REST[`tail${i + 1}`] : TAIL_TIP;
      const rest = next.clone().sub(REST[`tail${i}`]);
      const length = rest.length();
      const { up, out } = this.tail[i];
      const direction = new THREE.Vector3(Math.cos(up) * Math.cos(out), Math.sin(up) * Math.cos(out), Math.sin(out));
      // The tail rests on the floor, never in it.
      const floor = 0.1 - 0.8 * p.loose;
      if (from.y + direction.y * length < floor) direction.y = (floor - from.y) / length;
      this.aim(`tail${i}`, from, rest, direction);
      from = from.clone().addScaledVector(direction.normalize(), length);
    }

    this.mouth.scale.y = 0.001 + 0.034 * Math.max(0, p.mouth);
    this.mouth.visible = p.mouth > 0.04;
    for (const { uniforms } of this.eyes) {
      uniforms.closed.value = p.closed;
      uniforms.anger.value = p.anger;
      uniforms.happy.value = p.happy;
      uniforms.dizzy.value = p.dizzy;
      uniforms.time.value = this.time;
      uniforms.pupil.value = 0.7 - p.anger * 0.2;
    }
  }

  /** Puts a bone at `at` and swings it from its resting direction to a new one. */
  private aim(name: string, at: THREE.Vector3, rest: THREE.Vector3, now: THREE.Vector3) {
    this.bones[name].position.copy(at);
    this.bones[name].quaternion.setFromUnitVectors(rest.clone().normalize(), now.clone().normalize());
  }

  /** Bends a leg so its paw lands where it should. */
  private bend(leg: Leg, joint: THREE.Vector3, paw: THREE.Vector3, knee: number, pitch: number) {
    const upper = rel(`${leg}Lower`, `${leg}Upper`);
    const lower = rel(`${leg}Paw`, `${leg}Lower`);
    const a = upper.length();
    const b = lower.length();
    const reach = paw.clone().sub(joint);
    // His legs are so short that they stretch a bit, like a cartoon's.
    const d = Math.min(Math.max(reach.length(), Math.abs(a - b) + 0.01), (a + b) * 2.8);
    reach.normalize();
    const along = d < a + b ? (a * a - b * b + d * d) / (2 * d) : (d * a) / (a + b);
    const out = Math.sqrt(Math.max(a * a - along * along, 0));
    const pole = new THREE.Vector3(knee, 0, 0);
    pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    const middle = joint.clone().addScaledVector(reach, along).addScaledVector(pole, out);
    const end = joint.clone().addScaledVector(reach, d);
    this.aim(`${leg}Upper`, joint, upper, middle.clone().sub(joint));
    this.aim(`${leg}Lower`, middle, lower, end.clone().sub(middle));
    this.bones[`${leg}Paw`].position.copy(end);
    this.bones[`${leg}Paw`].quaternion.setFromAxisAngle(Z, pitch);
  }

  dispose() {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
  }
}
