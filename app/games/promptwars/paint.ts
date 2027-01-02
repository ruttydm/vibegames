import type * as THREE from 'three'
import { FINISH } from './scenery'

/**
 * How everything on the field is lit and coloured. The land has no picture: its fields, furrows, grass, ruts and water are worked out for every point, so it stays sharp
 * however close the camera comes. Only where roads, woods, streets and the river run is in a picture, `uMask`.
 */
export interface Shared {
  /** For every unit: where it is and what it does; its coat and when it fired; its facings and how fast it goes; its trousers */
  uUnits: { value: THREE.DataTexture }
  uHeight: { value: THREE.DataTexture }
  uFog: { value: THREE.DataTexture }
  /** Road, street, wood and river, each from 0 at its edge to 1 in the middle */
  uMask: { value: THREE.DataTexture }
  /** Width and height of the land, and how many cells it has */
  uLand: { value: THREE.Vector4 }
  uTime: { value: number }
  uCalm?: { value: boolean }
  /** What the camera looks at, and how wide it sees */
  uLook: { value: THREE.Vector3 }
}
/** What a unit is doing, as the shader reads it */
export const MOVING = 1, FIGHTS = 2, FLEES = 4, READY = 8, ON_LIMBER = 16

const COMMON = /* glsl */`
  uniform sampler2D uHeight; uniform vec4 uLand; uniform float uTime; uniform vec3 uLook; uniform bool uCalm;
  float landHigh(vec2 p) { return textureLod(uHeight, (clamp(p / uLand.xy, 0.0, 1.0) * uLand.zw + 0.5) / (uLand.zw + 1.0), 0.0).r; }
  vec2 landAt(vec2 p) { return p / uLand.xy; }
`
const NOISE = /* glsl */`
  float chance(vec2 p) { uvec2 q = uvec2(ivec2(floor(p)) + 32768) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; return float(n & 0xffffffu) / 16777215.0; }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float cloudy(vec2 p) { return noise(p) * 0.53 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.13 + noise(p * 8.3 + 1.9) * 0.07; }
  vec3 ink(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
`
/** The patchwork of fields: what grows somewhere, which way the furrows run and how far the hedge is */
const FIELDS = /* glsl */`
  const float MEADOW = 0.0, CLOVER = 1.0, WHEAT = 2.0, BARLEY = 3.0, EARTH = 4.0, STUBBLE = 5.0;
  vec4 field(vec2 p) {
    vec2 bend = vec2(noise(p * 0.021 + 3.0), noise(p * 0.019 + 40.0)) * 16.0;
    float u = p.x + p.y * 0.18 + bend.x, v = p.y - p.x * 0.12 + bend.y, a = floor(u / 48.0), shift = v + chance(vec2(a, 5.0)) * 34.0, b = floor(shift / 36.0), luck = chance(vec2(a, b) + 90.0);
    float fu = u - a * 48.0, fv = shift - b * 36.0, edge = min(min(fu, 48.0 - fu), min(fv, 36.0 - fv));
    float kind = luck < 0.34 ? MEADOW : luck < 0.47 ? CLOVER : luck < 0.64 ? WHEAT : luck < 0.75 ? BARLEY : luck < 0.86 ? EARTH : STUBBLE;
    return vec4(kind, chance(vec2(b, a) + 31.0) < 0.5 ? 0.18 : 1.72, edge, chance(vec2(a, b) + 7.0));
  }
  /** Grass is never green everywhere. */
  vec3 dried(vec3 c, float patchy) { return mix(c, c * vec3(1.32, 1.1, 0.78), smoothstep(0.42, 0.74, patchy) * 0.75); }
  vec3 crop(float kind, float luck) {
    vec3 c = kind == MEADOW ? ink(116.0, 124.0, 74.0) : kind == CLOVER ? ink(98.0, 113.0, 66.0) : kind == WHEAT ? ink(184.0, 155.0, 97.0) : kind == BARLEY ? ink(168.0, 158.0, 108.0) : kind == EARTH ? ink(118.0, 94.0, 70.0) : ink(165.0, 144.0, 101.0);
    return mix(c, ink(140.0, 134.0, 84.0), 0.28) * (0.9 + luck * 0.2);
  }
`
const FIGURE = /* glsl */`
  uniform sampler2D uUnits; uniform sampler2D uMask;
  attribute vec4 aSpot; attribute vec4 aFrom; attribute float aSlot; attribute vec3 aPart; attribute vec3 aSwing;
  varying float vMetal;
  const float NONE = -900.0;
  bool on(float state, float bit) { return mod(floor(state / bit), 2.0) > 0.5; }
  vec2 spun(vec2 p, float d) { float c = cos(d), s = sin(d); return vec2(-p.x * c + p.y * s, -p.x * s - p.y * c); }
  vec4 told(float row) { return texelFetch(uUnits, ivec2(int(mod(aSlot, 1000.0) + 0.5), int(row)), 0); }
  /** Somebody who takes another place in the ranks is on the way this long */
  float shifted() { return clamp((uTime - aFrom.w - aSpot.z * 1.2) / 3.2, 0.0, 1.0); }
  float turned() { return aSpot.w + aFrom.z * (1.0 - smoothstep(0.0, 0.5, shifted())); }
  vec3 figure(vec3 p) {
  #ifdef SHADE
    if (aSlot < 0.0) return vec3(0.0, NONE, 0.0);
  #else
    if (aSlot < 0.0 || aSlot > 999.0) return vec3(0.0, NONE, 0.0);
  #endif
    vec4 u = told(0.0);
    float seed = aSpot.z, fired = uTime - told(1.0).w, pace = told(2.0).w, when = aPart.y;
    bool ready = on(u.w, 8.0), fights = on(u.w, 2.0), flees = on(u.w, 4.0);
    // Some aim while others load; who just fired still has the musket up, and hand to hand it is the bayonet.
    bool aims = fights || fired < 0.6 + seed || fract(uTime * 0.06 + seed * 5.3) < 0.42;
    if (when > 0.5) {
      bool shows = when < 1.5 ? !ready : when < 2.5 ? ready && aims : when < 3.5 ? ready && !aims : when < 4.5 ? ready : on(u.w, 16.0);
      if (!shows) return vec3(0.0, NONE, 0.0);
    }
    float way = shifted(), moving = on(u.w, 1.0) || flees ? 1.0 : way > 0.02 && way < 0.98 ? 0.8 : 0.0;
    float beat = uTime * (flees ? 10.5 : 4.6 + pace * 0.32) + (flees ? seed * 40.0 : seed * 0.7), wide = moving * (flees ? 0.85 : 0.34 + min(0.5, pace * 0.03));
    if (aSwing.x > 8.0) {
      float out_ = max(0.0, -p.z);
      p.x += sin(uTime * 4.3 - out_ * 1.9 + seed * 9.0 + p.y * 0.5) * 0.11 * out_;
      p.y -= out_ * out_ * 0.035 * (1.3 + sin(uTime * 1.7 + seed * 6.0));
    } else if (aSwing.x != 0.0 && wide > 0.0) {
      float a = sin(beat) * wide * sign(aSwing.x) * min(1.0, abs(aSwing.x)), dy = p.y - aSwing.y, dz = p.z - aSwing.z, c = cos(a), s = sin(a), low = -dy - aSwing.y * 0.48;
      p.y = aSwing.y + dy * c + dz * s;
      p.z = aSwing.z + dz * c - dy * s;
      // The knee gives when the leg comes forward.
      if (low > 0.0 && abs(aSwing.x) > 0.9) { float bend = max(0.0, cos(beat) * sign(aSwing.x)) * wide * 1.5; p.z -= low * sin(bend); p.y += low * (1.0 - cos(bend)); }
    }
    vec2 local = mix(aFrom.xy, aSpot.xy, smoothstep(0.0, 1.0, way));
    float turn = turned() + (seed - 0.5) * 0.14;
    if (flees) local = local * (1.5 + seed) + vec2(sin(seed * 91.0) * 7.0, cos(seed * 57.0) * 9.0);
    else if (fights) { local += vec2(sin(seed * 47.0) * 0.3, sin(uTime * 4.2 + seed * 60.0) * 0.45 + cos(seed * 77.0) * 0.4); turn += sin(seed * 30.0) * 0.35; }
    else if (ready && aSwing.x < 8.0 && fired > seed * 0.7 && fired < seed * 0.7 + 0.25) p.z -= 0.14;
    p.y += abs(sin(beat)) * 0.07 * moving * (1.0 + pace * 0.06);
    vec2 ground = u.xy + vec2(local.x * cos(u.z) + local.y * sin(u.z), local.x * sin(u.z) - local.y * cos(u.z));
    vec2 q = spun(p.xz * (0.94 + seed * 0.12), u.z + turn);
    vLand = landAt(ground);
    // Who goes through the river gets wet.
    if (aSwing.x < 8.0) p.y -= 1.05 * smoothstep(0.3, 0.6, textureLod(uMask, vLand, 0.0).a);
    return vec3(ground.x + q.x, landHigh(ground) + p.y * (0.94 + fract(seed * 13.0) * 0.12), ground.y + q.y);
  }
  vec3 wears(vec3 own, float y) {
    vec3 c = own;
    if (aPart.x > 0.5 && aPart.x < 3.5) c = told(aPart.x).rgb;
    else if (aPart.x > 3.5) { float h = fract(aSpot.z * 17.3); c = h < 0.42 ? vec3(0.115, 0.045, 0.018) : h < 0.68 ? vec3(0.21, 0.09, 0.035) : h < 0.84 ? vec3(0.022, 0.018, 0.016) : h < 0.94 ? vec3(0.33, 0.31, 0.28) : vec3(0.3, 0.17, 0.075); }
    return c * (0.86 + fract(aSpot.z * 31.7) * 0.22) * mix(0.62, 1.0, smoothstep(0.0, 1.5, y));
  }
`
const PUFF = /* glsl */`
  attribute vec4 aBorn; attribute vec4 aPuff; varying vec4 vPuff; varying float vUp;
  vec3 puff(vec3 p) {
    float age = (uTime - aBorn.w) / aPuff.x;
    if (age < 0.0 || age > 1.0) return vec3(0.0, -900.0, 0.0);
    // The short-lived flash stays at the muzzle. Dust hangs lower than powder smoke.
    float seed = fract(aBorn.x * 7.31 + aBorn.z * 3.77 + aBorn.w * 1.73);
    float smoke = smoothstep(2.0, 4.0, aPuff.x), cloud = smoothstep(0.2, 0.8, aPuff.x);
    float drift = uCalm ? 0.0 : age * cloud, burst = uCalm ? 0.0 : 1.0 - exp(-age * 6.0);
    float size = aPuff.y * (0.65 + cloud * (0.5 * burst + drift * 1.85));
    float angle = seed * 6.283 + drift * (seed - 0.5) * 1.6;
    vec3 at = vec3(aBorn.x, landHigh(aBorn.xz) + aBorn.y, aBorn.z);
    at.xz += aPuff.zw * burst + drift * mix(0.26, 1.0, smoke) * vec2(3.9 + seed * 2.2, 1.6 + sin(seed * 23.0));
    at.y += drift * mix(0.45, 2.1 + 2.3 * seed, smoke) + size * 0.34 * cloud;
    vLand = landAt(at.xz);
    // Keep sunlight at the top even as the billow rolls.
    vPuff = vec4(age, seed, cloud, smoke); vUp = p.y;
    vPlace = vec3(mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * p.xy, drift);
    vec2 q = p.xy * size * vec2(1.1 + drift * 0.2, mix(1.0, 0.68, cloud - smoke));
    return at + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * q.y;
  }
`
const GROUND = /* glsl */`
  float gRough, gHigh;
  vec3 land(vec2 p) {
    vec2 wobble = (vec2(noise(p * 0.35), noise(p * 0.35 + 19.0)) - 0.5) * 2.2;
    vec4 mask = texture2D(uMask, (p + wobble) / uLand.xy);
    vec4 f = field(p);
    float kind = f.x, patchy = cloudy(p * 0.055), fine = cloudy(p * 1.3), px = fwidth(p.x) + fwidth(p.y), near = 1.0 - smoothstep(0.25, 0.9, px), grain = mix(0.5, noise(p * 9.0) * 0.6 + noise(p * 21.0) * 0.4, near);
    vec3 c = crop(kind, f.w);
    gHigh = (fine - 0.5) * 0.13 + (grain - 0.5) * 0.035 * near;
    // Furrows and rows
    float across = p.x * cos(f.y) + p.y * sin(f.y) + (noise(p * 0.08) - 0.5) * 1.6, step_ = kind == EARTH ? 2.6 : kind == MEADOW ? 0.0 : 3.9, seen = 1.0 - smoothstep(0.5, 1.5, fwidth(across) * step_), row = sin(across * step_) * seen * smoothstep(0.3, 1.7, f.z);
    if (kind == EARTH) {
      float ridge = row * (0.78 + (patchy - 0.5) * 0.55 + (fine - 0.5) * 0.75);
      c *= 0.96 + ridge * 0.19 + (fine - 0.5) * 0.5 + (grain - 0.5) * 0.32;
      gHigh += ridge * 0.13;
    }
    else if (kind == WHEAT || kind == BARLEY) { c *= 0.95 + row * 0.07 + (fine - 0.5) * 0.3 + (grain - 0.5) * 0.35; c = mix(c, c * vec3(0.82, 0.93, 0.72), smoothstep(0.5, 0.75, patchy) * 0.7); }
    else if (kind == STUBBLE) { c *= 0.97 + row * 0.12 + (grain - 0.5) * 0.3; c = mix(c, ink(126.0, 134.0, 74.0), smoothstep(0.5, 0.8, fine) * 0.4); gHigh += row * 0.06; }
    else { c *= 0.9 + (fine - 0.5) * 0.45 + (grain - 0.5) * 0.42; c = dried(c, patchy); c = mix(c, ink(150.0, 132.0, 84.0), smoothstep(0.66, 0.84, cloudy(p * 0.21 + 50.0)) * 0.5); }
    c *= 0.83 + patchy * 0.34;
    // A rough strip, sometimes a hedge, around every field
    float hedge = mix(1.0, 0.45 + 0.55 * smoothstep(0.22, 0.57, noise(p / 32.0 + 3.0)), smoothstep(0.0, 0.75, f.z));
    c = mix(c, ink(82.0, 103.0, 52.0) * (0.66 + fine * 0.56 + (grain - 0.5) * 0.38), (1.0 - smoothstep(0.5, 2.2, f.z + (fine - 0.5) * 2.4)) * hedge);
    c = mix(c, ink(70.0, 84.0, 44.0) * (0.55 + fine * 0.55 + (grain - 0.5) * 0.3), smoothstep(0.3, 0.7, mask.b + (fine - 0.5) * 0.5));
    float yard = smoothstep(0.16, 0.85, mask.g + (fine - 0.5) * 0.82 + (patchy - 0.5) * 0.45);
    float road = smoothstep(0.13, 0.51, mask.r + (fine - 0.5) * 0.36), bare = max(yard, road);
    if (bare > 0.0) {
      // The cart follows the road, not every tuft along its edge.
      float lane = textureLod(uMask, landAt(p + wobble * 0.18), 0.0).r;
      float wear = noise(p * 0.31 + wobble * 0.11) * 0.55 + patchy * 0.45;
      float track = abs(lane - 0.66 + (wear - 0.5) * 0.09 + (fine - 0.5) * 0.035);
      float rut = (1.0 - smoothstep(0.012, 0.105, track)) * road * (0.44 + wear) * near;
      float lip = (1.0 - smoothstep(0.0, 0.058, abs(track - 0.115))) * road * near;
      float grit = (grain - 0.5) * near, gravel = smoothstep(0.16, 0.34, grit + (fine - 0.5) * 0.25) * near;
      vec3 soil = mix(ink(133.0, 110.0, 83.0), ink(168.0, 144.0, 108.0), smoothstep(0.14, 0.81, wear + road * 0.12));
      soil *= 0.99 + (fine - 0.5) * 0.53 + grit * 0.32 + gravel * 0.25 - rut * 0.32 + lip * 0.07;
      float grass = (1.0 - smoothstep(0.24, 0.87, mask.g)) * smoothstep(0.82, 0.99, lane);
      soil = mix(soil, ink(107.0, 115.0, 66.0), grass * smoothstep(0.32, 0.77, fine + patchy - 0.5) * 0.63);
      c = mix(c, soil, bare);
      gHigh = mix(gHigh, (fine - 0.5) * 0.095 + grit * 0.025 + gravel * 0.013 - rut * 0.08 + lip * 0.023, bare);
    }
    gRough = 0.96;
    float shore = mask.a + (fine - 0.5) * 0.07;
    if (shore > 0.1) {
      float time = uCalm ? 0.0 : uTime;
      vec3 bank = mix(ink(158.0, 141.0, 102.0), ink(106.0, 98.0, 72.0), smoothstep(0.19, 0.31, shore));
      c = mix(c, bank * (0.73 + fine * 0.5 + (grain - 0.5) * 0.48), smoothstep(0.1, 0.24, shore));
      float wet = smoothstep(0.27, 0.32, shore), deep = smoothstep(0.3, 0.75, shore);
      float current = noise(p * vec2(0.35, 0.1) + vec2(0.0, time * 0.08));
      float wave = noise(p * vec2(1.5, 0.85) + vec2(time * 0.25, time * 0.9)) + noise(p * vec2(3.1, 2.3) + vec2(-time * 0.5, time * 1.3)) * 0.5;
      vec3 water = mix(ink(106.0, 119.0, 91.0), ink(48.0, 75.0, 79.0), deep) * (0.84 + current * 0.36);
      float foam = (1.0 - smoothstep(0.0, 0.038, abs(shore - 0.32 - (wave - 0.75) * 0.042))) * (0.08 + current * 0.25);
      water = mix(water, vec3(0.49, 0.56, 0.59), foam + smoothstep(1.18, 1.46, wave) * near * 0.19);
      c = mix(c, water, wet);
      gRough = mix(gRough, 0.2, wet);
      gHigh = mix(gHigh, (wave - 0.75) * 0.13 * near, wet);
    }
    return c;
  }
  vec3 bumped(vec3 at, vec3 n, float h) {
    vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx);
    float d = dot(sx, r1);
    // Where one field meets the next there is no cliff.
    float most = 0.4 * max(length(sx), length(sy));
    return normalize(abs(d) * n - sign(d) * (clamp(dFdx(h), -most, most) * r1 + clamp(dFdy(h), -most, most) * r2));
  }
`
/** Measure across each facade or roof in its own direction, so the courses turn with the house. */
const SOLID = /* glsl */`
  varying vec4 vFinish;
  vec3 weathered(vec3 c, vec3 p) {
    float finish = round(vFinish.x);
    if (finish >= 0.0) return c;
    vec2 wall = vFinish.yz;
    float stain = noise(wall * vec2(1.7, 0.44) + p.xz * 0.3);
    float fleck = noise(wall * 5.3 + p.xz * 2.7);
    float foot = 1.0 - smoothstep(0.0, 1.15, vFinish.w + (stain - 0.5) * 0.48);
    c *= 0.85 + stain * 0.18 + fleck * 0.12;
    if (finish == ${FINISH.glass}.0) {
      vec2 edge = min(abs(wall), vec2(0.36, 0.475) - abs(wall));
      float bars = 1.0 - smoothstep(0.013, 0.04, min(edge.x, edge.y));
      float close_ = 1.0 - smoothstep(0.09, 0.23, fwidth(wall.x));
      return mix(c * (0.8 + smoothstep(-0.2, 0.4, wall.y) * 1.6), ink(139.0, 121.0, 93.0), bars * close_);
    } else if (finish == ${FINISH.tile}.0 || finish == ${FINISH.stone}.0) {
      // Broken joints between courses. Fade joints and individual blocks before they shimmer.
      bool tiles = finish == ${FINISH.tile}.0;
      vec2 unit = wall * (tiles ? vec2(3.0, 3.6) : vec2(0.9, 2.2));
      vec2 scale = fwidth(unit);
      unit.x += mod(floor(unit.y), 2.0) * 0.5 + (tiles ? 0.0 : chance(vec2(floor(unit.y), 3.0)) * 0.34);
      vec2 gap = min(fract(unit), 1.0 - fract(unit));
      vec2 joint = (1.0 - smoothstep(vec2(0.0), vec2(0.09, 0.16) + scale * 0.25, gap)) * (1.0 - smoothstep(vec2(0.26), vec2(0.83), scale));
      float relief = tiles ? 0.1 * sin(unit.x * 6.283) - joint.y * 0.29 : -max(joint.x, joint.y) * 0.27;
      c *= 1.0 + relief * (1.0 - smoothstep(0.4, 0.95, scale.x)) + (chance(unit) - 0.5) * 0.24 * (1.0 - smoothstep(0.65, 1.4, max(scale.x, scale.y)));
    } else if (finish == ${FINISH.timber}.0 || finish == ${FINISH.thatch}.0) {
      float fibres = noise(wall * vec2(9.0, 0.86));
      float boards = 1.0 - smoothstep(0.0, 0.18, fract(wall.x * 2.5));
      if (finish == ${FINISH.thatch}.0) boards *= 0.22;
      c *= 1.0 + (fibres - 0.5) * 0.46 - boards * 0.32 * (1.0 - smoothstep(0.08, 0.24, fwidth(wall.x)));
    } else if (finish == ${FINISH.deck}.0) {
      float edge = abs(wall.x);
      float rut = 1.0 - smoothstep(0.04, 0.39, abs(edge - 1.38 + (stain - 0.5) * 0.16));
      return c * (0.94 + (noise(p.xz * 11.0) - 0.5) * 0.42 - rut * 0.26 - smoothstep(2.7, 3.85, edge) * 0.4);
    } else {
      c *= 0.96 + (fleck - 0.5) * 0.19 + stain * 0.08;
    }
    return c * mix(vec3(1.0), vec3(0.58, 0.54, 0.47), foot);
  }
`
/** A card with a bunch of leaves on it: what lies between them is cut away. */
const LEAVES = /* glsl */`
  varying vec3 vLeaf;
  bool leafy(vec3 q) {
    if (q.z < 0.0) return true;
    float r = length(q.xy);
    if (r > 1.0) return false;
    if (fwidth(q.x) > 0.22) return r < 0.57 + 0.33 * chance(q.xy * 5.0 + q.z * 17.0);
    vec2 g = q.xy * 2.6 + q.z * 17.0, cell = floor(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = cell + vec2(x, y);
      float a = chance(o + 11.0) * 6.28;
      vec2 d = g - o - 0.5 - (vec2(chance(o), chance(o + 5.0)) - 0.5) * 0.7;
      d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
      if (length(d * vec2(1.0, 2.1)) < 0.66 - r * 0.22) return true;
    }
    return false;
  }
`
/** Blades around the camera: meadow grass, and the crops as high as they grow */
const BLADES = /* glsl */`
  uniform sampler2D uMask; attribute vec4 aTuft;
  varying vec3 vInk;
  vec3 blade(vec3 p) {
    vec2 at = aTuft.xy * 190.0 + 190.0 * floor((uLook.xy - aTuft.xy * 190.0) / 190.0 + 0.5);
    vec4 mask = textureLod(uMask, at / uLand.xy, 0.0), f = field(at);
    float kind = f.x, tall = kind == WHEAT ? 1.0 : kind == BARLEY ? 0.85 : kind == CLOVER ? 0.3 : kind == MEADOW ? 0.24 + 0.4 * noise(at * 0.12) : kind == STUBBLE ? 0.2 : 0.0;
    if (f.z < 1.6) tall = 0.7;
    if (mask.b > 0.3) tall = 0.45;
    if (tall == 0.0 || mask.r > 0.16 || mask.g > 0.2 || mask.a > 0.13 || uLook.z > 190.0 || at.x < 0.0 || at.y < 0.0 || at.x > uLand.x || at.y > uLand.y) return vec3(0.0, -900.0, 0.0);
    tall *= (0.65 + aTuft.z * 0.7) * (1.0 - smoothstep(130.0, 190.0, uLook.z));
    float turn = aTuft.w * 6.283, wind = uCalm ? 0.0 : (sin(uTime * 1.6 + at.x * 0.11 + at.y * 0.07) + sin(uTime * 2.7 + at.x * 0.3) * 0.4) * 0.16 * p.y * p.y;
    vLand = landAt(at);
    vInk = (f.z < 1.6 || mask.b > 0.3 ? ink(88.0, 104.0, 58.0) : kind < 1.5 ? dried(crop(kind, f.w), cloudy(at * 0.055)) : crop(kind, f.w)) * (0.66 + 0.5 * p.y) * (0.8 + aTuft.z * 0.4);
    return vec3(at.x + p.x * cos(turn) - p.z * sin(turn) + wind, landHigh(at) + p.y * tall, at.y + p.x * sin(turn) + p.z * cos(turn) + wind * 0.5);
  }
`

const DEAD = /* glsl */`
  attribute vec3 aPart; attribute vec4 aFall;
  vec3 fallen(vec3 p) {
    float age = (uTime - aFall.x) * aFall.w;
    if (age < 0.0) return vec3(0.0, -900.0, 0.0);
    if (age >= 1.0) return p;
    // Accelerate into the impact, with a short, damped recoil. A horse settles more heavily.
    float impact = 0.72 + aFall.y * 0.04, t = min(age / impact, 1.0);
    float settle = max(0.0, (age - impact) / (1.0 - impact));
    float bounce = settle * (1.0 - settle) * (1.0 - settle) * (abs(aFall.z) > 1.5 ? 0.115 : 0.22);
    float drop = t * (0.13 + 0.87 * t) - bounce;
    float ang = (1.0 - drop) * 1.42;
    if (abs(aFall.z) > 1.5) {
      // Horse tips onto its side from standing.
      float dy = p.y - 0.24, dx = p.x - 1.1, c = cos(-ang), s = sin(-ang);
      p.x = 1.1 + dx * c - dy * s;
      p.y = 0.24 + dx * s + dy * c;
    } else {
      // Soldier staggers back or pitches forward from standing, with a slight twist.
      float side = aFall.z < 0.0 ? -1.0 : 1.0, pz = side > 0.0 ? -0.52 : 0.48, dy = p.y - 0.12, dz = p.z - pz, c = cos(ang), s = sin(ang);
      p.y = 0.12 + dy * c + side * dz * s;
      p.z = pz + dz * c - side * dy * s;
      float tw = (1.0 - drop) * (aFall.y - 0.5) * 0.45, ct = cos(tw), st = sin(tw);
      float qx = p.x * ct - p.z * st, qz = p.x * st + p.z * ct;
      p.x = qx; p.z = qz;
    }
    return p;
  }
`

export type Look = 'figure' | 'ground' | 'solid' | 'leaves' | 'puff' | 'dead' | 'blade'
/** Teach one of three.js' materials what it is part of. */
export function patch<T extends THREE.Material>(material: T, shared: Shared, kind: Look, shade = false): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    shader.uniforms.uCalm ??= { value: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches }
    const words = { figure: FIGURE, puff: PUFF, blade: NOISE + FIELDS + BLADES, ground: '', solid: 'attribute vec3 aPart; attribute vec3 aSwing; varying vec4 vFinish;', leaves: 'attribute vec3 aLeaf; varying vec3 vLeaf;', dead: DEAD }[kind]
    let v = shader.vertexShader.replace('#include <common>', `#include <common>\n${shade ? '#define SHADE\n' : ''}varying vec2 vLand; varying vec3 vPlace;\n${COMMON}${words}`), f = shader.fragmentShader
    if (kind === 'figure') {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; objectNormal.xz = spun(normal.xz, aSlot < 0.0 ? 0.0 : told(0.0).z + turned());')
        .replace('#include <begin_vertex>', 'vec3 transformed = figure(position); vMetal = aPart.z;').replace('#include <color_vertex>', 'vColor = vec4(aSlot < 0.0 ? color : wears(color, position.y), 1.0);')
      f = f.replace('#include <common>', '#include <common>\nvarying float vMetal;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.88, 0.32, vMetal);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMetal * 0.85;')
    } else if (kind === 'puff') {
      v = v.replace('#include <begin_vertex>', 'vec3 transformed = puff(position);')
      f = f.replace('#include <common>', `#include <common>\nvarying vec4 vPuff; varying float vUp; varying vec3 vPlace;\n${NOISE}`).replace('#include <color_fragment>', `
        vec2 q = vPlace.xy;
        float age = vPuff.x, seed = vPuff.y, cloud = vPuff.z, smoke = vPuff.w;
        float r = length(q);
        if (r >= 1.0) discard;
        float lump = cloudy(q * 2.2 + seed * 50.0 + vPlace.z * vec2(0.54, -0.83));
        float soft = (1.0 - smoothstep(0.15, 1.03, r + (0.5 - lump) * 0.94)) * (1.0 - smoothstep(0.79, 1.0, r));
        // Light from the sky reaches the upper lobes. Powder takes a cool shadow, dust keeps its ochre.
        float lit = smoothstep(-0.54, 0.55, vUp * 0.78 + (lump - 0.5) * 1.65);
        vec3 shadow = mix(vec3(0.65, 0.59, 0.54), vec3(0.43, 0.55, 0.72), smoke);
        diffuseColor.rgb *= mix(vec3(1.0), mix(shadow, vec3(1.29, 1.19, 1.04), lit), cloud);
        diffuseColor.a *= soft * (0.58 + lump * 0.76) * (1.0 - smoothstep(0.13, 1.0, age));`)
    } else if (kind === 'blade') {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', 'vec3 transformed = blade(position);')
      f = f.replace('#include <common>', '#include <common>\nvarying vec3 vInk;').replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;')
    } else {
      if (kind === 'dead') {
        v = v.replace('#include <color_vertex>', 'vColor = vec4(color, 1.0);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = aPart.x > 0.5 ? instanceColor.rgb : color;\n#endif')
          .replace('#include <begin_vertex>', 'vec3 transformed = fallen(position);')
      }
      const sway = kind === 'leaves' ? `
        vLeaf = aLeaf;
        // A trunk stays put, even high on a hill. Bend the crown in world space in both passes.
        if (!uCalm && aLeaf.z > -1.5) {
          float wind = sin(uTime * 1.15 + vPlace.x * 0.23 + vPlace.z * 0.13) * 0.00086 * position.y * position.y;
          mvPosition.xyz += mat3(viewMatrix) * vec3(wind, 0.0, wind * 0.44);
        }` : ''
      v = v.replace('#include <project_vertex>', `{ vec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nspot = modelMatrix * spot; vPlace = spot.xyz; vLand = landAt(spot.xz); }\n#include <project_vertex>\n${sway}gl_Position = projectionMatrix * mvPosition;`)
      if (kind === 'ground') {
        f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPlace; uniform sampler2D uMask;\n${COMMON}${NOISE}${FIELDS}${GROUND}`).replace('#include <map_fragment>', 'diffuseColor.rgb = land(vPlace.xz);')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, gHigh);')
      } else if (kind === 'solid') {
        v = v.replace('#include <project_vertex>', `#include <project_vertex>
          #ifdef USE_INSTANCING
            vFinish = vec4(0.0);
          #else
            vec2 along = vec2(normal.z, -normal.x);
            vec3 local = aPart.x == ${FINISH.glass}.0 ? position - aSwing : position;
            vec2 wall = length(along) < 0.1 || aPart.x == ${FINISH.deck}.0 ? local.zx : vec2(dot(local.xz, normalize(along)), local.y);
            vFinish = vec4(aPart.x, wall, vPlace.y - landHigh(vPlace.xz));
          #endif
        `)
        f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${NOISE}${SOLID}`)
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = weathered(diffuseColor.rgb, vPlace);')
      } else if (kind === 'leaves') {
        v = v.replace('#include <color_vertex>', `#include <color_vertex>
          #ifdef USE_INSTANCING
            float season = fract(dot(instanceMatrix[3].xz, vec2(0.73, 1.31)));
            if (aLeaf.z > -1.5) vColor.rgb *= mix(vec3(0.82, 1.0, 1.28), vec3(1.24, 0.97, 0.77), season);
          #endif
        `)
        f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${NOISE}${LEAVES}`)
          .replace('#include <map_fragment>', '#include <map_fragment>\nif (!leafy(vLeaf)) discard;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            if (vLeaf.z < -1.5) {
              float bark = noise(vLeaf.xy * 23.0 + vPlace.y * 0.64);
              diffuseColor.rgb *= 0.65 + bark * 0.76;
            } else {
              diffuseColor.rgb *= 0.72 + noise(vPlace.xz * 1.15 + vPlace.y * 0.9) * 0.37 + noise(vPlace.xz * 3.7 + vPlace.y * 3.1) * 0.25;
              totalEmissiveRadiance += diffuseColor.rgb * vec3(0.055, 0.076, 0.065);
            }`)
      }
    }
    // Leaves and blades are lit the same on both sides.
    if (kind === 'leaves' || kind === 'blade') f = f.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
    shader.vertexShader = v
    // What nobody of ours sees lies in the shade, and so does the land beyond the map.
    shader.fragmentShader = f.replace('#include <common>', '#include <common>\nuniform sampler2D uFog; varying vec2 vLand;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float dim = max(texture2D(uFog, clamp(vLand, 0.0, 1.0)).r * 0.66, smoothstep(0.0, 0.012, max(max(-vLand.x, vLand.x - 1.0), max(-vLand.y, vLand.y - 1.0))) * 0.9), grey = dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(grey) * vec3(0.3, 0.36, 0.5), dim); }`)
  }
  material.customProgramCacheKey = () => `promptwars-${kind}${shade ? '-shade' : ''}`
  return material
}
