import * as THREE from "three";

/**
 * Marshall's shape. He is described as a handful of rounded bones that melt
 * into each other, and turned into one seamless skin when the page loads.
 *
 * Cat space: x is forward, y is up, z is towards his right. He is about
 * 1.2 units tall, ears included, with the ground at y = 0.
 */

export type Leg = "frontL" | "frontR" | "hindL" | "hindR";
export const LEGS: Leg[] = ["frontL", "frontR", "hindL", "hindR"];

const TAIL_POINTS: [number, number, number][] = [
  [-0.36, 0.34, 0], [-0.49, 0.41, 0], [-0.58, 0.53, 0], [-0.61, 0.68, 0], [-0.59, 0.83, 0], [-0.52, 0.95, 0],
];

/** Where each bone starts in the resting pose. */
export const REST: Record<string, THREE.Vector3> = {
  hips: new THREE.Vector3(-0.24, 0.3, 0),
  chest: new THREE.Vector3(0.1, 0.31, 0),
  neck: new THREE.Vector3(0.16, 0.44, 0),
  head: new THREE.Vector3(0.2, 0.68, 0),
  earL: new THREE.Vector3(0.17, 0.85, -0.16),
  earR: new THREE.Vector3(0.17, 0.85, 0.16),
};
for (const side of ["L", "R"] as const) {
  const z = side === "L" ? -1 : 1;
  REST[`front${side}Upper`] = new THREE.Vector3(0.12, 0.27, z * 0.115);
  REST[`front${side}Lower`] = new THREE.Vector3(0.1, 0.17, z * 0.12);
  REST[`front${side}Paw`] = new THREE.Vector3(0.12, 0.085, z * 0.12);
  REST[`hind${side}Upper`] = new THREE.Vector3(-0.24, 0.27, z * 0.115);
  REST[`hind${side}Lower`] = new THREE.Vector3(-0.2, 0.17, z * 0.13);
  REST[`hind${side}Paw`] = new THREE.Vector3(-0.25, 0.09, z * 0.13);
}
for (let i = 0; i < 5; i++) REST[`tail${i}`] = new THREE.Vector3(...TAIL_POINTS[i]);
export const TAIL_TIP = new THREE.Vector3(...TAIL_POINTS[5]);
export const BONES = Object.keys(REST);

/** Where the eyes and nose sit on his face. */
export const EYE = new THREE.Vector3(0.412, 0.66, 0.132);
export const EYE_RADIUS = 0.074;
/** Which way each eye points, away from straight ahead. */
export const EYE_TURN = 0.4;
export const NOSE = new THREE.Vector3(0.482, 0.6, 0);

type Coat = { cream: number; stripe: number };
type Part = Coat & {
  a: THREE.Vector3;
  b: THREE.Vector3;
  ra: number;
  rb: number;
  /** Stretch across x, y, z, for parts that aren't round. */
  scale?: THREE.Vector3;
  boneA: string;
  boneB: string;
  /** How softly this part melts into the others. */
  blend: number;
  /** What the stripes are counted along: length, tail, or up the leg. */
  along: "body" | "head" | "leg" | "tail";
};

const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

function buildParts(): Part[] {
  const parts: Part[] = [];
  const add = (
    a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, boneA: string, boneB: string,
    coat: Coat, along: Part["along"], blend = 0.12, scale?: THREE.Vector3,
  ) => parts.push({ a, b, ra, rb, boneA, boneB, blend, along, scale, ...coat });

  // Body: a little bean with a cream bib.
  add(v(-0.22, 0.31), v(0.06, 0.33), 0.155, 0.15, "hips", "chest", { cream: 0, stripe: 1 }, "body");
  add(v(0.14, 0.33), v(0.17, 0.44), 0.115, 0.12, "chest", "neck", { cream: 1, stripe: 0 }, "body");
  add(v(0.08, 0.4), v(0.15, 0.54), 0.14, 0.14, "neck", "head", { cream: 0, stripe: 0 }, "body");
  // Head: big and round, with full cheeks.
  add(v(0.2, 0.69), v(0.2, 0.69), 1, 1, "head", "head", { cream: 0, stripe: 1 }, "head", 0.05, v(0.24, 0.24, 0.262));
  for (const z of [-1, 1]) {
    add(v(0.24, 0.6, z * 0.12), v(0.19, 0.6, z * 0.155), 0.115, 0.105, "head", "head", { cream: 0, stripe: 0 }, "head", 0.1);
    add(v(0.436, 0.572, z * 0.028), v(0.415, 0.565, z * 0.05), 0.047, 0.047, "head", "head", { cream: 1, stripe: 0 }, "head", 0.05);
    const ear = z < 0 ? "earL" : "earR";
    add(v(0.17, 0.83, z * 0.145), v(0.15, 1.06, z * 0.2), 0.105, 0.034, ear, ear, { cream: 0, stripe: 0 }, "head", 0.05, v(0.8, 1, 1));
  }
  add(v(0.4, 0.535), v(0.37, 0.53), 0.04, 0.05, "head", "head", { cream: 1, stripe: 0 }, "head", 0.05);
  // Legs: stubby, ending in cream socks.
  for (const z of [-1, 1]) {
    const s = z < 0 ? "L" : "R";
    const f = `front${s}`;
    const h = `hind${s}`;
    add(REST[`${f}Upper`], REST[`${f}Lower`], 0.085, 0.07, `${f}Upper`, `${f}Upper`, { cream: 0, stripe: 0.9 }, "leg", 0.07);
    add(REST[`${f}Lower`], REST[`${f}Paw`], 0.07, 0.066, `${f}Lower`, `${f}Lower`, { cream: 0.35, stripe: 0.9 }, "leg", 0.03);
    add(v(0.125, 0.074, z * 0.12), v(0.16, 0.07, z * 0.12), 0.072, 0.068, `${f}Paw`, `${f}Paw`, { cream: 1, stripe: 0 }, "leg", 0.03);
    add(v(-0.24, 0.26, z * 0.09), v(-0.19, 0.2, z * 0.12), 0.13, 0.1, `${h}Upper`, `${h}Upper`, { cream: 0, stripe: 0.9 }, "leg", 0.08);
    add(REST[`${h}Lower`], REST[`${h}Paw`], 0.08, 0.066, `${h}Lower`, `${h}Lower`, { cream: 0.35, stripe: 0 }, "leg", 0.03);
    add(v(-0.23, 0.074, z * 0.13), v(-0.18, 0.07, z * 0.13), 0.072, 0.068, `${h}Paw`, `${h}Paw`, { cream: 1, stripe: 0 }, "leg", 0.03);
  }
  // Tail: thick and soft, with a cream tip.
  const radii = [0.058, 0.052, 0.049, 0.047, 0.046, 0.043];
  for (let i = 0; i < 5; i++) {
    add(v(...TAIL_POINTS[i]), v(...TAIL_POINTS[i + 1]), radii[i], radii[i + 1], `tail${i}`, `tail${i}`, { cream: i === 4 ? 1 : 0, stripe: 1 }, "tail", 0.03);
  }
  return parts;
}

/** Distance from a point to one part, and how far along it that is. */
function distanceTo(part: Part, x: number, y: number, z: number, out: { t: number }) {
  if (part.scale && part.a.equals(part.b)) {
    const { scale: s, a } = part;
    const qx = (x - a.x) / s.x, qy = (y - a.y) / s.y, qz = (z - a.z) / s.z;
    const k0 = Math.hypot(qx, qy, qz);
    const k1 = Math.hypot(qx / s.x, qy / s.y, qz / s.z);
    out.t = 0;
    return k1 < 1e-6 ? -Math.min(s.x, s.y, s.z) : (k0 * (k0 - 1)) / k1;
  }
  const { a, b } = part;
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z;
  const px = x - a.x, py = y - a.y, pz = z - a.z;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
  out.t = t;
  // A flattened part (an ear) counts distance along x double.
  const sx = part.scale ? 1 / part.scale.x : 1;
  return Math.hypot((px - bx * t) * sx, py - by * t, pz - bz * t) - (part.ra + (part.rb - part.ra) * t);
}

const scratch = { t: 0 };

function shape(parts: Part[], x: number, y: number, z: number) {
  let d = 1e3;
  for (const part of parts) {
    const e = distanceTo(part, x, y, z, scratch);
    const k = part.blend;
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
}

/** Lets the page get on with other things every few milliseconds. */
function breather() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 7) return;
    await new Promise((next) => setTimeout(next));
    since = performance.now();
  };
}

/** Turns the shape into triangles ("surface nets": one vertex per crossed cell). */
async function polygonise(parts: Part[], breathe: () => Promise<void>) {
  const cell = 0.022;
  const min = [-0.76, -0.05, -0.38];
  const size = [1.3, 1.2, 0.76].map((s) => Math.ceil(s / cell) + 1);
  const [nx, ny, nz] = size;
  const values = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++)
        values[at(i, j, k)] = shape(parts, min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      if (j % 8 === 0) await breathe();
    }
  }

  const positions: number[] = [];
  const index: number[] = [];
  const cellVertex = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let count = 0, sx = 0, sy = 0, sz = 0;
        for (let axis = 0; axis < 3; axis++)
          for (let u = 0; u < 2; u++)
            for (let w = 0; w < 2; w++) {
              const from = axis === 0 ? [0, u, w] : axis === 1 ? [u, 0, w] : [u, w, 0];
              const to = [...from];
              to[axis] = 1;
              const f = values[at(i + from[0], j + from[1], k + from[2])];
              const g = values[at(i + to[0], j + to[1], k + to[2])];
              if (f < 0 === g < 0) continue;
              const t = f / (f - g);
              sx += from[0] + (to[0] - from[0]) * t;
              sy += from[1] + (to[1] - from[1]) * t;
              sz += from[2] + (to[2] - from[2]) * t;
              count++;
            }
        if (!count) continue;
        cellVertex[at(i, j, k)] = positions.length / 3;
        positions.push(min[0] + (i + sx / count) * cell, min[1] + (j + sy / count) * cell, min[2] + (k + sz / count) * cell);
      }

  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = values[at(i, j, k)] < 0;
        const c = (di: number, dj: number, dk: number) => cellVertex[at(i - di, j - dj, k - dk)];
        if (inside !== values[at(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), !inside);
        if (inside !== values[at(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), !inside);
        if (inside !== values[at(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), !inside);
      }
  return { positions: new Float32Array(positions), index };
}

const smoothstep = THREE.MathUtils.smoothstep;

/** His skin, with the markings and bones for each point of it. */
export async function buildBody() {
  const parts = buildParts();
  const breathe = breather();
  const { positions, index } = await polygonise(parts, breathe);
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3);
  const coat = new Float32Array(count * 4); // cream, stripe strength, stripe position, shadow
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const headPart = parts.find((part) => part.boneA === "head")!;
  const e = 0.004;

  for (let n = 0; n < count; n++) {
    if (n % 40 === 0) await breathe();
    let x = positions[n * 3], y = positions[n * 3 + 1], z = positions[n * 3 + 2];
    let gx = 0, gy = 0, gz = 0;
    // Slide each vertex onto the exact surface.
    for (let pass = 0; pass < 2; pass++) {
      gx = shape(parts, x + e, y, z) - shape(parts, x - e, y, z);
      gy = shape(parts, x, y + e, z) - shape(parts, x, y - e, z);
      gz = shape(parts, x, y, z + e) - shape(parts, x, y, z - e);
      const length = Math.hypot(gx, gy, gz) || 1;
      gx /= length; gy /= length; gz /= length;
      if (pass) break;
      const d = shape(parts, x, y, z) * 0.8;
      x -= gx * d; y -= gy * d; z -= gz * d;
    }
    positions.set([x, y, z], n * 3);
    normals.set([gx, gy, gz], n * 3);

    // Mix the bones and markings of whatever parts are close by.
    const bones = new Map<string, number>();
    let total = 0, cream = 0, stripe = 0, nearest = Infinity, along: Part["along"] = "body", down = 0;
    const closest = { body: 1, head: 1, leg: 1, tail: 1 };
    for (const part of parts) {
      const d = distanceTo(part, x, y, z, scratch);
      const t = scratch.t;
      const weight = 1 / Math.pow(Math.max(d, 0) + 0.018, 4);
      bones.set(part.boneA, (bones.get(part.boneA) ?? 0) + weight * (1 - t));
      bones.set(part.boneB, (bones.get(part.boneB) ?? 0) + weight * t);
      total += weight;
      cream += part.cream * weight;
      stripe += part.stripe * weight;
      closest[part.along] = Math.min(closest[part.along], d);
      if (d < nearest) {
        nearest = d;
        along = part.along;
        if (part.along === "tail") down = Number(part.boneA.slice(4)) + t;
      }
    }
    cream /= total;
    stripe /= total;
    // Stripes stop short of a join, where two sets would run into each other.
    for (const other of ["body", "head", "leg", "tail"] as const)
      if (other !== along) stripe *= smoothstep(closest[other] - nearest, 0.004, 0.03);

    let phase = 0;
    if (along === "body") {
      // Bars over his back that fade out before his cream belly.
      phase = x / 0.115;
      stripe *= smoothstep(y, 0.3, 0.38);
      cream = Math.max(cream, 1 - smoothstep(y, 0.17, 0.25));
    } else if (along === "head") {
      // Three lines on his forehead.
      phase = z / 0.075;
      stripe *= smoothstep(y, 0.76, 0.82) * (1 - smoothstep(Math.abs(z), 0.09, 0.115)) * smoothstep(x, 0.1, 0.16);
    } else if (along === "leg") {
      phase = y / 0.085;
    } else {
      phase = down * 1.15 + 0.3;
      cream = smoothstep(down, 4, 4.3);
    }
    // A soft shadow on his neck and chest, just under his chin.
    const shadow = along === "head" ? 0 : 1 - smoothstep(distanceTo(headPart, x, y, z, scratch), 0, 0.11);
    coat.set([cream, stripe, phase, shadow], n * 4);

    const top = [...bones].sort((p, q) => q[1] - p[1]).slice(0, 4);
    const sum = top.reduce((s, [, w]) => s + w, 0);
    top.forEach(([bone, w], i) => {
      skinIndex[n * 4 + i] = BONES.indexOf(bone);
      skinWeight[n * 4 + i] = w / sum;
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("coat", new THREE.BufferAttribute(coat, 4));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  return geometry;
}
