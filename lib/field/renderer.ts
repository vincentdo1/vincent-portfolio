import { airportPoints, arcPoint } from "../airports/globe.ts";
import { activity, globeView, type Spot } from "./globe-view.ts";
import { SHAPE_ORDER, type ShapeKey } from "./order.ts";
import { measure, places, setWaker, type Place } from "./registry.ts";
import { buildShape, GLOBE_RADIUS, pointSeeds, STRIDE } from "./shapes.ts";

/**
 * Draws the particle field with WebGL2 and nothing else.
 *
 * Each shape is one vertex buffer. A morph is one draw call that reads two of
 * them and mixes the positions in the vertex shader, so scrolling costs a few
 * uniforms per frame however many points there are.
 *
 * The loop runs while something moves and for a while after the last input,
 * then eases to a stop, so a page left open doesn't use the GPU.
 */

/** How a shape is posed and lit. Angles are in radians. */
type Style = {
  /** Half the width and height the shape takes up as posed. */
  fit: [width: number, height: number];
  pitch: number;
  yaw: number;
  roll: number;
  /** Turns per minute, for shapes that look right from every side. */
  spin: number;
  /** How far the others swing either way from their best angle. */
  sway: number;
  light: number;
  /** How much darker the far side is, 0 to 1. */
  depth: number;
  /** Pulses per second along paths. */
  flow: number;
  /** Point size against the default. */
  size: number;
};

const STYLES: Record<ShapeKey, Style> = {
  scatter: {
    fit: [3.5, 2.7],
    pitch: 0.92,
    yaw: 0.4,
    roll: -0.34,
    spin: 0.55,
    sway: 0,
    light: 0.95,
    depth: 0.25,
    flow: 0,
    size: 1.3,
  },
  brain: {
    fit: [1.86, 1.6],
    pitch: 0.14,
    yaw: 1.25,
    roll: 0,
    spin: 0,
    sway: 0.26,
    light: 0.72,
    depth: 0.55,
    flow: 0.5,
    size: 1,
  },
  globe: {
    fit: [2.38, 2.38],
    pitch: 0.55,
    yaw: 1.2,
    roll: 0,
    spin: 0,
    sway: 0,
    light: 0.95,
    depth: 0.93,
    flow: 0.22,
    size: 0.95,
  },
  chip: {
    fit: [2.95, 2.1],
    pitch: 0.72,
    yaw: 0.72,
    roll: 0,
    spin: 0,
    sway: 0.16,
    light: 0.9,
    depth: 0.35,
    flow: 0.6,
    size: 0.95,
  },
  rocket: {
    fit: [1.75, 3.3],
    pitch: -0.12,
    yaw: 0.35,
    roll: -0.32,
    spin: 2.2,
    sway: 0,
    light: 0.85,
    depth: 0.6,
    flow: 1.5,
    size: 1,
  },
  handset: {
    fit: [1.35, 2.3],
    pitch: 0.12,
    yaw: -0.52,
    roll: 0.07,
    spin: 0,
    sway: 0.2,
    light: 0.9,
    depth: 0.3,
    flow: 0.55,
    size: 0.95,
  },
  dna: {
    fit: [1.35, 2.6],
    pitch: 0.1,
    yaw: 0,
    roll: -0.3,
    spin: 2.6,
    sway: 0,
    light: 0.85,
    depth: 0.7,
    flow: 0.35,
    size: 1,
  },
  knight: {
    fit: [1.35, 1.85],
    pitch: 0.08,
    yaw: -0.42,
    roll: 0,
    spin: 0,
    sway: 0.34,
    light: 0.85,
    depth: 0.62,
    flow: 0,
    size: 1,
  },
};

const GLOBE = SHAPE_ORDER.indexOf("globe");
const BRAIN = SHAPE_ORDER.indexOf("brain");
const LAST = SHAPE_ORDER.length - 1;

/** The camera sits this far from the plane the shapes stand on. */
const CAMERA = 8;
const TAN = Math.tan(Math.PI / 8); // half of a 45° field of view

const POINTS = { full: 22000, light: 8000 };
/** After this long without input the field eases to a stop. */
const IDLE_MS = 20_000;

const FIELD_VERTEX = /* glsl */ `#version 300 es
  uniform mat4 uCamera;
  uniform mat4 uFrom;
  uniform mat4 uTo;
  // light, far-side darkening, pulse speed, half the shape's depth
  uniform vec4 uFromStyle;
  uniform vec4 uToStyle;
  uniform float uMorph;
  uniform float uTime;
  uniform float uFire;
  uniform float uSize;
  uniform float uStars;
  // the pointer, how hard it pushes, and the canvas's width over its height
  uniform vec4 uTouch;

  in vec4 aFrom;
  in vec4 aTo;
  in vec2 aSeed; // a random number, and rank from top to bottom

  out float vGlow;

  float light(vec4 point, float z, vec4 style) {
    float w = point.w;
    float steady = -w;
    if (w >= 0.0) {
      // a pulse with a tail behind it
      float tail = fract(w - uTime * style.z);
      steady = 0.5 + 1.6 * smoothstep(0.8, 1.0, tail);
    }
    float front = smoothstep(-0.75, 0.75, z / style.w);
    return steady * style.x * mix(1.0 - style.y, 1.0, front);
  }

  void main() {
    // the top of a shape leaves first, so a morph pours instead of jumping
    float wait = 0.42 * (aSeed.y * 0.62 + aSeed.x * 0.38);
    float p = clamp((uMorph - wait) / 0.58, 0.0, 1.0);
    p = p * p * (3.0 - 2.0 * p);

    vec4 a = uFrom * vec4(aFrom.xyz, 1.0);
    vec4 b = uTo * vec4(aTo.xyz, 1.0);
    vec3 pos = mix(a.xyz, b.xyz, p);

    // points swirl while they're between shapes
    float flight = sin(p * 3.14159265);
    float t = uTime * 0.5 + aSeed.x * 6.2831853;
    pos += flight * (0.12 + 0.34 * aSeed.x) *
      vec3(sin(pos.y * 1.9 + t), sin(pos.x * 1.6 - t), sin(pos.x + pos.y + t));

    gl_Position = uCamera * vec4(pos, 1.0);

    // points make way for a moving pointer, and close behind it
    vec2 square = vec2(uTouch.w, 1.0);
    vec2 away = (gl_Position.xy / gl_Position.w - uTouch.xy) * square;
    float gap = max(length(away), 0.001);
    float push = uTouch.z * pow(max(0.0, 1.0 - gap / 0.32), 2.0);
    gl_Position.xy += away / gap / square * push * 0.15 * gl_Position.w;

    float glow = mix(
      light(aFrom, a.z - uFrom[3].z, uFromStyle),
      light(aTo, b.z - uTo[3].z, uToStyle),
      p
    );
    glow += flight * 0.25 + push * 0.6;

    // stars: a few are much brighter than the rest, and they twinkle
    float rare = pow(aSeed.x, 14.0);
    glow *= 1.0 + uStars * (rare * 0.9 - 0.25 +
      0.22 * sin(uTime * (0.6 + aSeed.y * 1.7) + aSeed.x * 90.0));

    // the brain: a wave sweeping back to front, and single cells spiking
    if (uFire > 0.001) {
      float wave = sin(uTime * 1.9 - a.x * 1.7 - b.x * 1.7 + pos.y * 0.9);
      float spike = sin(uTime * 5.5 + aSeed.x * 62.83);
      glow += uFire * (smoothstep(0.7, 1.0, wave) * 0.4 +
        smoothstep(0.95, 1.0, spike) * 1.1);
    }

    vGlow = glow;
    float near = ${CAMERA.toFixed(1)} / max(0.4, gl_Position.w);
    gl_PointSize = clamp(
      uSize * (0.62 + aSeed.x * 0.62 + uStars * rare * 1.7) * near *
        (0.86 + 0.24 * min(glow, 1.8)),
      1.0,
      uSize * 3.2
    );
  }
`;

const FIELD_FRAGMENT = /* glsl */ `#version 300 es
  precision mediump float;
  uniform vec3 uColor;
  uniform vec3 uHot;
  uniform float uAlpha;
  uniform float uCover; // how opaque a point is: 0.6 adds light, 1 paints over
  in float vGlow;
  out vec4 color;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = dot(uv, uv) * 4.0;
    if (d > 1.0) discard;
    float a = (1.0 - d) * (1.0 - d * 0.35);
    vec3 c = mix(uColor, uHot, smoothstep(0.45, 1.25, vGlow));
    c = mix(c, vec3(0.94, 1.0, 0.93), smoothstep(1.3, 2.4, vGlow) * 0.75);
    // additive, and brighter points can't darken what's behind them
    a *= min(vGlow, 1.25) * uAlpha;
    color = vec4(c * a, a * uCover);
  }
`;

/** Lit points that appear as a head passes: reached airports, and the route. */
const TRAIL_VERTEX = /* glsl */ `#version 300 es
  uniform mat4 uCamera;
  uniform mat4 uModel;
  uniform float uHead;
  uniform float uFade; // how fast the flash behind the head dies
  uniform float uRest; // what brightness it settles at
  uniform float uPulse;
  uniform float uSize;
  uniform float uDepth;

  in vec4 aFrom; // x, y, z, and when the head arrives

  out float vGlow;

  void main() {
    vec4 pos = uModel * vec4(aFrom.xyz, 1.0);
    gl_Position = uCamera * pos;
    float age = uHead - aFrom.w;
    float glow = age < 0.0 ? 0.0 : uRest + (1.6 - uRest) * exp(-age * uFade);
    if (uPulse >= 0.0) glow += 1.3 * smoothstep(0.9, 1.0, fract(aFrom.w - uPulse));
    glow *= mix(0.12, 1.0, smoothstep(-0.35, 0.3, (pos.z - uModel[3].z) / uDepth));
    vGlow = age < 0.0 ? 0.0 : glow;
    gl_PointSize = uSize * (${CAMERA.toFixed(1)} / gl_Position.w) *
      (0.8 + 0.35 * min(glow, 2.0)) * step(0.0, age);
  }
`;

type Matrix = Float32Array;

/** Places, turns and scales a shape: move × pitch × yaw × roll × scale. */
function pose(
  out: Matrix,
  x: number,
  y: number,
  scale: number,
  pitch: number,
  yaw: number,
  roll: number,
) {
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  const x0 = cy;
  const x1 = sp * sy;
  const x2 = -cp * sy;
  // the shape rolls first, around its own depth axis as seen by the camera
  out[0] = (cr * x0 - sr * x1) * scale;
  out[1] = (sr * x0 + cr * x1) * scale;
  out[2] = x2 * scale;
  out[4] = -sr * cp * scale;
  out[5] = cr * cp * scale;
  out[6] = sp * scale;
  out[8] = (cr * sy + sr * sp * cy) * scale;
  out[9] = (sr * sy - cr * sp * cy) * scale;
  out[10] = cp * cy * scale;
  out[12] = x;
  out[13] = y;
  out[15] = 1;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function hexColor(name: string): [number, number, number] {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const n = parseInt(value.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  // the same slots in both programs, so buffers can be shared
  gl.bindAttribLocation(program, 0, "aFrom");
  gl.bindAttribLocation(program, 1, "aTo");
  gl.bindAttribLocation(program, 2, "aSeed");
  gl.linkProgram(program);
  const found = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    at(name: string) {
      if (!found.has(name))
        found.set(name, gl.getUniformLocation(program, name));
      return found.get(name)!;
    },
  };
}

export type FieldOptions = {
  /** Start on the small point budget. */
  light: boolean;
  /** Hold ambient motion still. Scrolling still morphs the field. */
  still: () => boolean;
  /** The GPU went away, or can't run the shaders. The page has to do without. */
  onFail: () => void;
};

/** Starts the field on its canvas, and returns a way to stop it. */
export function startField(
  gl: WebGL2RenderingContext,
  options: FieldOptions,
): () => void {
  const canvas = gl.canvas as HTMLCanvasElement;
  const points = options.light ? POINTS.light : POINTS.full;
  const shown = { points, ratio: options.light ? 2 : 1.75 };

  const field = compile(gl, FIELD_VERTEX, FIELD_FRAGMENT);
  const trail = compile(gl, TRAIL_VERTEX, FIELD_FRAGMENT);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let ready = false;
  const cool = hexColor("--field");
  const hot = hexColor("--field-hot");
  const signal = hexColor("--field-signal");

  // ── Buffers ─────────────────────────────────────────────────────────────
  const seeds = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
  gl.bufferData(gl.ARRAY_BUFFER, pointSeeds(points), gl.STATIC_DRAW);

  const shapes: (WebGLBuffer | null)[] = SHAPE_ORDER.map(() => null);
  function shape(index: number): WebGLBuffer {
    const built = shapes[index];
    if (built) return built;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      buildShape(SHAPE_ORDER[index], points),
      gl.STATIC_DRAW,
    );
    return (shapes[index] = buffer);
  }

  const pairs = new Map<string, WebGLVertexArrayObject>();
  /** The buffers for one morph. At rest both ends are the same shape. */
  function pair(a: number, b: number): WebGLVertexArrayObject {
    const known = pairs.get(`${a}-${b}`);
    if (known) return known;
    const from = shape(a);
    const to = shape(b);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const [slot, buffer, size] of [
      [0, from, STRIDE],
      [1, to, STRIDE],
      [2, seeds, 2],
    ] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    pairs.set(`${a}-${b}`, vao);
    return vao;
  }

  function trailBuffer() {
    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, STRIDE, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return {
      vao,
      count: 0,
      fill(data: number[]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
        this.count = data.length / STRIDE;
      },
    };
  }
  const reached = trailBuffer();
  const flown = trailBuffer();

  function loadRoute() {
    const { route } = globeView;
    const lights: number[] = [];
    const legs: number[] = [];
    if (route) {
      const total = Math.max(1, route.reached.length - 1);
      route.reached.forEach((airport, i) => {
        const [x, y, z] = airportPoints[airport];
        const r = GLOBE_RADIUS * 1.012;
        lights.push(x * r, y * r, z * r, i / total);
      });
      const hops = route.path.length - 1;
      for (let leg = 0; leg < hops; leg++) {
        const a = airportPoints[route.path[leg]];
        const b = airportPoints[route.path[leg + 1]];
        const steps = 260;
        for (let k = 0; k <= steps; k++) {
          const [x, y, z] = arcPoint(a, b, k / steps);
          const r = GLOBE_RADIUS * 1.012;
          legs.push(x * r, y * r, z * r, (leg + k / steps) / hops);
        }
      }
    }
    reached.fill(lights);
    flown.fill(legs);
  }

  // ── State ───────────────────────────────────────────────────────────────
  const camera: Matrix = new Float32Array(16);
  const from: Matrix = new Float32Array(16);
  const to: Matrix = new Float32Array(16);
  const globeMatrix: Matrix = new Float32Array(16);

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let drawn = 0;
  let lastInput = performance.now();
  let time = 0;
  let energy = 1;
  let born = 0;
  let progress = -1;
  let speed = 0;
  let thinking = 0;
  let version = -1;
  let routeAge = 0;
  const pointer = { x: 0, y: 0, easedX: 0, easedY: 0 };
  /** The gap that opens around the pointer. It trails the pointer a little. */
  const touch = { x: 0, y: 0, push: 0 };
  const globe = { pitch: globeView.pitch, yaw: globeView.yaw };

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, shown.ratio);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // perspective × a camera pulled back along z
    const near = 0.1;
    const far = 40;
    const depth = (near + far) / (near - far);
    camera.fill(0);
    camera[0] = height / (TAN * width);
    camera[5] = 1 / TAN;
    camera[10] = depth;
    camera[11] = -1;
    camera[14] = (2 * near * far) / (near - far) - CAMERA * depth;
    camera[15] = CAMERA;
  }

  /** Slow machines get fewer points, then a still field. */
  const watch = { warm: 0, time: 0, frames: 0, slow: 0, bad: 0, level: 0 };
  function govern(seconds: number) {
    if (seconds > 0.5 || watch.level > 1) return; // a tab switch, not a frame
    if ((watch.warm += seconds) < 2) return; // let the first paints settle
    watch.time += seconds;
    watch.frames++;
    if (seconds > 1 / 28) watch.slow++;
    if (watch.time < 1.5) return;
    watch.bad = watch.slow / watch.frames > 0.4 ? watch.bad + 1 : 0;
    watch.time = watch.frames = watch.slow = 0;
    if (watch.bad < 2) return;
    watch.bad = 0;
    watch.level++;
    if (watch.level === 1) {
      shown.points = Math.min(shown.points, Math.round(points * 0.4));
      shown.ratio = 1;
      resize();
    }
  }
  const isStill = () => watch.level > 1 || options.still();

  /** Fills in a shape's matrix and returns its style for the shader. */
  function place(out: Matrix, index: number): [number, number, number, number] {
    const key = SHAPE_ORDER[index];
    const style = STYLES[key];
    const spot: Place = places[index];
    const unit = (2 * TAN * CAMERA) / height; // world units per CSS pixel
    const [w, h] = style.fit;
    const scale =
      Math.min(spot.width / (2 * w), spot.height / (2 * h)) * unit || 0.001;
    // off-screen sections pull their shape only a little past the edge
    const y = Math.min(height * 1.3, Math.max(height * -0.3, spot.y));

    let pitch = style.pitch - pointer.easedY * 0.07;
    let yaw =
      style.yaw +
      time * ((style.spin * 2 * Math.PI) / 60) +
      Math.sin(time * 0.4 + index) * style.sway +
      pointer.easedX * 0.13;
    if (index === 0) yaw -= (1 - smooth(born)) * 1.1;
    if (index === GLOBE) {
      pitch = globe.pitch + Math.sin(time * 0.23) * 0.03;
      yaw = globe.yaw + Math.sin(time * 0.31) * 0.09;
    }
    pose(
      out,
      (spot.x - width / 2) * unit,
      (height / 2 - y) * unit,
      scale,
      pitch,
      yaw,
      style.roll,
    );
    const dim = spot.clear ? 1 : 0.42;
    return [
      style.light * dim * smooth(born),
      style.depth,
      style.flow,
      Math.max(w, 0.5) * scale,
    ];
  }

  function tick(now: number) {
    frame = 0;
    if (!ready) {
      // Compiling can take a while on some drivers. Asking whether it's done
      // doesn't hold up the page. Using the result early would.
      const programs = [field.program, trail.program];
      const has = (what: number) =>
        programs.every((program) => gl.getProgramParameter(program, what));
      if (parallel && !has(parallel.COMPLETION_STATUS_KHR)) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (!has(gl.LINK_STATUS)) return options.onFail();
      ready = true;
    }
    const seconds = Math.min(0.1, (now - last) / 1000);
    govern((now - last) / 1000);
    last = now;

    const target = measure(width, height);
    if (progress < 0) progress = target;

    // a spring without overshoot: eases in as well as out
    const omega = 2 / 0.52;
    const step = omega * seconds;
    const decay = 1 / (1 + step + 0.48 * step * step + 0.235 * step ** 3);
    const gap = progress - target;
    const pull = (speed + omega * gap) * seconds;
    speed = (speed - omega * pull) * decay;
    progress = Math.min(LAST, Math.max(0, target + (gap + pull) * decay));
    const settled =
      Math.abs(progress - target) < 0.001 && Math.abs(speed) < 0.01;
    if (settled) progress = target;

    const awake = !isStill() && now - lastInput < IDLE_MS;
    energy += ((awake ? 1 : 0) - energy) * Math.min(1, seconds * 1.4);
    if (energy < 0.004) energy = 0;
    time += seconds * energy;
    if (born < 1) born = Math.min(1, born + seconds / 1.3);

    const ease = Math.min(1, seconds * 4);
    pointer.easedX += (pointer.x - pointer.easedX) * ease;
    pointer.easedY += (pointer.y - pointer.easedY) * ease;
    const follow = Math.min(1, seconds * 12);
    touch.x += (pointer.x - touch.x) * follow;
    touch.y += (pointer.y - touch.y) * follow;
    touch.push *= isStill() ? 0 : Math.exp(-seconds / 0.5);
    thinking += (activity.thinking - thinking) * ease;

    if (version !== globeView.version) {
      version = globeView.version;
      loadRoute();
      routeAge = 0;
    }
    const globeShown = smooth(1.15 - Math.abs(progress - GLOBE) * 1.6);
    if (globeShown > 0.6) routeAge += seconds;
    const turn = Math.min(1, seconds * (globeView.held ? 16 : 2.6));
    const over = globeView.pitch - globe.pitch;
    globe.pitch += over * turn;
    // the short way round
    let around = globeView.yaw - globe.yaw;
    around -= 2 * Math.PI * Math.round(around / (2 * Math.PI));
    globe.yaw += around * turn;

    // once only ambient motion is left, half the frame rate is plenty
    const quiet = settled && born === 1 && now - lastInput > 600;
    if (!quiet || now - drawn > 30) {
      drawn = now;
      draw(globeShown);
    }

    const moving =
      !settled ||
      born < 1 ||
      energy > 0 ||
      Math.abs(around) > 0.002 ||
      Math.abs(over) > 0.002;
    if (moving && !document.hidden) frame = requestAnimationFrame(tick);
    else if (!moving) globeView.onFrame?.(globeShown > 0.5 ? spotOf : null);
  }

  function spotOf(airport: number): Spot {
    const [x, y, z] = airportPoints[airport];
    const m = globeMatrix;
    const r = GLOBE_RADIUS * 1.012;
    const wx = (m[0] * x + m[4] * y + m[8] * z) * r;
    const wy = (m[1] * x + m[5] * y + m[9] * z) * r;
    const wz = (m[2] * x + m[6] * y + m[10] * z) * r;
    // the same perspective the points get, measured from the globe's centre
    const pixels = height / (2 * TAN);
    const near = CAMERA - wz;
    return {
      x: ((m[12] + wx) / near - m[12] / CAMERA) * pixels,
      y: -((m[13] + wy) / near - m[13] / CAMERA) * pixels,
      front: wz > 0,
    };
  }

  function draw(globeShown: number) {
    const index = Math.floor(progress);
    const morph = progress - index;
    const next = morph === 0 ? index : index + 1;
    const vao = pair(index, next); // may build a shape, so before any uniforms
    const a = place(from, index);
    const b = place(to, next);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const ratio = canvas.height / height;
    // points keep their size against the shape, within reason
    const room = places[Math.round(progress)];
    const fit = Math.min(
      1.25,
      Math.max(0.72, Math.min(room.width, room.height) / 560),
    );
    const size =
      2.5 *
      ratio *
      fit *
      (STYLES[SHAPE_ORDER[index]].size * (1 - morph) +
        STYLES[SHAPE_ORDER[next]].size * morph) *
      Math.sqrt(Math.min(2.2, POINTS.full / shown.points) * 0.55 + 0.45);

    gl.useProgram(field.program);
    gl.uniformMatrix4fv(field.at("uCamera"), false, camera);
    gl.uniformMatrix4fv(field.at("uFrom"), false, from);
    gl.uniformMatrix4fv(field.at("uTo"), false, to);
    gl.uniform4f(field.at("uFromStyle"), ...a);
    gl.uniform4f(field.at("uToStyle"), ...b);
    gl.uniform1f(field.at("uMorph"), morph);
    gl.uniform1f(field.at("uTime"), time);
    gl.uniform1f(field.at("uSize"), size);
    gl.uniform1f(field.at("uStars"), Math.max(0, 1 - progress * 1.6));
    // not on the globe, where it would move airports away from the click
    const push = touch.push * smooth(1 - globeShown * 2);
    gl.uniform4f(field.at("uTouch"), touch.x, -touch.y, push, width / height);
    const brain = Math.max(0, 1 - Math.abs(progress - BRAIN) * 1.4);
    gl.uniform1f(field.at("uFire"), brain * (0.75 + thinking * 1.1));
    gl.uniform3f(field.at("uColor"), ...cool);
    gl.uniform3f(field.at("uHot"), ...hot);
    gl.uniform1f(field.at("uAlpha"), 0.8);
    gl.uniform1f(field.at("uCover"), 0.6);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.POINTS, 0, shown.points);

    if (globeShown > 0.01 && flown.count + reached.count > 0) {
      const [, , , reach] = place(globeMatrix, GLOBE);
      gl.useProgram(trail.program);
      gl.uniformMatrix4fv(trail.at("uCamera"), false, camera);
      gl.uniformMatrix4fv(trail.at("uModel"), false, globeMatrix);
      gl.uniform1f(trail.at("uDepth"), reach);
      const still = isStill();

      // the search spreading over the airports it reached
      gl.uniform1f(trail.at("uHead"), still ? 9 : routeAge / 0.9);
      gl.uniform1f(trail.at("uFade"), 5);
      gl.uniform1f(trail.at("uRest"), 0.5);
      gl.uniform1f(trail.at("uPulse"), -1);
      gl.uniform1f(trail.at("uSize"), 4.2 * ratio * fit);
      gl.uniform3f(trail.at("uColor"), ...hot);
      gl.uniform3f(trail.at("uHot"), ...hot);
      gl.uniform1f(trail.at("uAlpha"), 0.75 * globeShown);
      gl.uniform1f(trail.at("uCover"), 0.6);
      gl.bindVertexArray(reached.vao);
      gl.drawArrays(gl.POINTS, 0, reached.count);

      // Then the route it found. Its points overlap, so it covers what's
      // behind instead of adding up to white.
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const head = still ? 9 : (routeAge - 0.7) / 0.8;
      gl.uniform1f(trail.at("uHead"), head);
      gl.uniform1f(trail.at("uFade"), 3);
      gl.uniform1f(trail.at("uRest"), 0.85);
      gl.uniform1f(trail.at("uPulse"), still || head < 1.4 ? -1 : time * 0.42);
      gl.uniform1f(trail.at("uSize"), 4 * ratio * fit);
      gl.uniform3f(trail.at("uColor"), ...signal);
      gl.uniform3f(trail.at("uHot"), ...signal);
      gl.uniform1f(trail.at("uAlpha"), globeShown);
      gl.uniform1f(trail.at("uCover"), 1);
      gl.bindVertexArray(flown.vao);
      gl.drawArrays(gl.POINTS, 0, flown.count);
    }
    globeView.onFrame?.(globeShown > 0.5 ? spotOf : null);
  }

  // ── Input ───────────────────────────────────────────────────────────────
  function wake() {
    lastInput = performance.now();
    if (frame || document.hidden) return;
    last = lastInput - 16;
    frame = requestAnimationFrame(tick);
  }
  function onPointer(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    pointer.x = (event.clientX / width) * 2 - 1;
    pointer.y = (event.clientY / height) * 2 - 1;
    const moved = Math.hypot(event.movementX, event.movementY);
    touch.push = Math.min(1, touch.push + moved / 260);
    wake();
  }
  function onResize() {
    resize();
    wake();
  }
  function onLost(event: Event) {
    event.preventDefault();
    options.onFail();
  }

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", onLost);
  setWaker(wake);
  resize();
  wake();

  // Build the remaining shapes in idle moments, nearest first, so no scroll
  // has to wait for one.
  const idle: (fn: () => void) => number =
    window.requestIdleCallback?.bind(window) ??
    ((fn) => window.setTimeout(fn, 60));
  let stopped = false;
  function buildNext() {
    if (stopped) return;
    const here = Math.round(Math.max(0, progress));
    const missing = SHAPE_ORDER.map((_, i) => i)
      .filter((i) => !shapes[i])
      .sort((a, b) => Math.abs(a - here) - Math.abs(b - here))[0];
    if (missing === undefined) return;
    shape(missing);
    idle(buildNext);
  }
  idle(buildNext);

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("scroll", wake);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", wake);
    canvas.removeEventListener("webglcontextlost", onLost);
    setWaker(null);
    globeView.onFrame?.(null);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
