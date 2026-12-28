import * as THREE from "three";

/** Colours are picked from the drawings of Marshall. */
const COLOURS = {
  peach: "#FAC788",
  ginger: "#DE8A40",
  cream: "#FFF3DF",
  blush: "#F59A86",
  nose: "#E07C6C",
  ear: "#F7B3A0",
  iris: "#D9822F",
  irisEdge: "#8A4516",
};

/** The shaders work directly in screen colours, so skip Three's conversion. */
const colour = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

const LIGHT = /* glsl */ `
  const vec3 KEY = vec3(-0.42, 0.72, 0.55);
  float lit(vec3 n) {
    float key = dot(n, normalize(KEY)) * 0.5 + 0.5;
    float sky = n.y * 0.5 + 0.5;
    return 0.8 + 0.18 * key * key + 0.1 * sky;
  }
`;

/** His coat: flat cartoon colours with crisp markings. */
export function coatMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      peach: { value: colour(COLOURS.peach) },
      ginger: { value: colour(COLOURS.ginger) },
      cream: { value: colour(COLOURS.cream) },
      blush: { value: colour(COLOURS.blush) },
      earPink: { value: colour(COLOURS.ear) },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec4 coat;
      varying vec3 vRest, vRestNormal, vNormalW;
      varying vec4 vCoat;
      void main() {
        vec3 objectNormal = normal;
        vec3 transformed = position;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vRest = position;
        vRestNormal = normal;
        vNormalW = mat3(modelMatrix) * objectNormal;
        vCoat = coat;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      uniform vec3 peach, ginger, cream, blush, earPink;
      varying vec3 vRest, vRestNormal, vNormalW;
      varying vec4 vCoat;

      /** A clean edge at any size. */
      float edge(float at, float value) {
        float w = max(fwidth(value), 0.0001);
        return smoothstep(at - w, at + w, value);
      }

      void main() {
        vec3 side = vec3(vRest.xy, abs(vRest.z));
        // Stronger markings are thicker, so stripes taper off to a point.
        float bars = edge(1.0 - 0.42 * vCoat.y, cos(vCoat.z * 6.28318) * 0.5 + 0.5) * step(0.05, vCoat.y);
        vec3 c = mix(peach, ginger, bars);
        c = mix(c, cream, edge(0.5, vCoat.x));
        c = mix(c, blush, 0.4 * (1.0 - smoothstep(0.015, 0.06, distance(side, vec3(0.39, 0.575, 0.165)))));

        float up = (vRest.y - 0.83) / 0.22;
        float inside = 0.062 * (1.0 - up) - abs(side.z - 0.168 - up * 0.062);
        c = mix(c, earPink, edge(0.0, inside) * edge(0.35, vRestNormal.x) * edge(0.24, up) * step(0.14, vRest.x));

        // Two tones, lit from the top left, with a warm shade side.
        vec3 n = normalize(vNormalW);
        c *= mix(vec3(0.93, 0.85, 0.8), vec3(1.0), smoothstep(-0.28, 0.12, dot(n, normalize(KEY))));
        c *= mix(vec3(1.0), vec3(0.9, 0.8, 0.74), vCoat.w * 0.8);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}

/** A pale edge all the way round him, like a sticker. Drawn before the rest. */
export function outlineMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { tint: { value: colour("#FFFAF1") } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      void main() {
        vec3 objectNormal = normal;
        vec3 transformed = position;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        transformed += normalize(objectNormal) * 0.042;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      void main() {
        gl_FragColor = vec4(tint, 1.0);
      }
    `,
  });
}

/** A cartoon eye: mostly pupil, with a copper ring, big sparkles, and lids. */
export function eyeMaterial(side: 1 | -1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      side: { value: side },
      gaze: { value: new THREE.Vector2() },
      closed: { value: 0 },
      anger: { value: 0 },
      happy: { value: 0 },
      dizzy: { value: 0 },
      time: { value: 0 },
      pupil: { value: 0.7 },
      iris: { value: colour(COLOURS.iris) },
      irisEdge: { value: colour(COLOURS.irisEdge) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() {
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float side, closed, anger, happy, dizzy, time, pupil;
      uniform vec2 gaze;
      uniform vec3 iris, irisEdge;
      varying vec3 vP;
      void main() {
        // The eye face on, as a circle: x to its left, y up, 1 at the rim.
        vec2 p = vec2(vP.z, vP.y) / length(vP);
        float r = length(p);
        float fromPupil = length(p - gaze);
        vec3 c = mix(irisEdge, iris * 1.12, smoothstep(0.75, -0.75, p.y));
        c = mix(vec3(0.09, 0.045, 0.03), c, smoothstep(pupil - 0.03, pupil + 0.03, fromPupil));
        // One sparkle. Anything more is lost at his size.
        c = mix(c, vec3(1.0), smoothstep(0.23, 0.19, distance(p, gaze * 0.6 + vec2(0.22, 0.34))));
        // A dark rim, thicker along the top like an eyelash.
        c = mix(c, vec3(0.2, 0.09, 0.05), smoothstep(0.86 - 0.1 * smoothstep(0.0, 0.8, p.y), 0.93, r));

        // Lids. Anger drops the inner end of the top one.
        float outer = p.x * side;
        // Shut, it's a soft downward curve, so he looks sleepy and not cross.
        float upper = mix(1.1, -0.62, closed) + p.x * p.x * 0.5 * closed - anger * (0.55 - outer * 0.55);
        float lower = -1.1 + anger * 0.3;
        float open = min(upper - p.y, p.y - lower);
        // Past the lash line, let the face show through instead of a painted lid.
        if (open < -0.13) discard;
        c = mix(vec3(0.24, 0.11, 0.06), c, smoothstep(-0.02, 0.02, open));

        if (dizzy > 0.5) {
          float swirl = sin(atan(p.y, p.x) * side - r * 12.0 + time * 8.0);
          c = mix(vec3(1.0, 0.95, 0.86), vec3(0.4, 0.19, 0.08), smoothstep(-0.2, 0.2, swirl));
          c = mix(c, vec3(0.2, 0.09, 0.05), smoothstep(0.84, 0.92, r));
        }
        if (happy > 0.5) {
          // Squeezed shut with joy: just an upward curve.
          if (abs(p.y - 0.3 + p.x * p.x * 0.9) > 0.13 || abs(p.x) > 0.82) discard;
          c = vec3(0.24, 0.11, 0.06);
        }
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}

/** Nose, mouth and whiskers. */
export function plainMaterial(hex: string) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: colour(hex) } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      uniform vec3 tint;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        gl_FragColor = vec4(tint * lit(n) + 0.25 * smoothstep(0.93, 1.0, dot(n, normalize(vec3(-0.2, 0.6, 0.75)))), 1.0);
      }
    `,
  });
}

/** A little gold crown, standing on y = 0, with the same pale edge as the rest of him. */
export function crownMesh() {
  const crown = new THREE.Group();
  const gold = plainMaterial("#FFC02E");
  const edge = outlineMaterial();
  const add = (shape: THREE.BufferGeometry, x: number, y: number, z: number) => {
    for (const material of [edge, gold]) {
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(x, y, z);
      if (material === edge) mesh.renderOrder = -1;
      crown.add(mesh);
    }
  };
  add(new THREE.CylinderGeometry(0.1, 0.088, 0.06, 24), 0, 0.03, 0);
  const point = new THREE.ConeGeometry(0.036, 0.085, 10);
  const ball = new THREE.SphereGeometry(0.017, 10, 8);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * 0.076, Math.sin(angle) * 0.076];
    add(point, x, 0.092, z);
    add(ball, x * 1.05, 0.138, z * 1.05);
  }
  return crown;
}

/** A soft shadow for him to stand on. */
export function shadowMaterial() {
  return new THREE.ShaderMaterial({
    // Drawn first, before his white edge, so it can't dirty it.
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    depthWrite: false,
    uniforms: { strength: { value: 0.34 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float strength;
      varying vec2 vUv;
      void main() {
        float a = strength * pow(max(1.0 - length(vUv), 0.0), 1.3);
        gl_FragColor = vec4(vec3(0.05, 0.02, 0.0), a);
      }
    `,
  });
}

export const NOSE_COLOUR = COLOURS.nose;
