import type * as THREE from 'three'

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
  /** What the camera looks at, and how wide it sees */
  uLook: { value: THREE.Vector3 }
}
/** What a unit is doing, as the shader reads it */
export const MOVING = 1, FIGHTS = 2, FLEES = 4, READY = 8, ON_LIMBER = 16

const COMMON = /* glsl */`
  uniform sampler2D uHeight; uniform vec4 uLand; uniform float uTime; uniform vec3 uLook;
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
  attribute vec4 aBorn; attribute vec4 aPuff; varying vec3 vPuff;
  vec3 puff(vec3 p) {
    float age = (uTime - aBorn.w) / aPuff.x;
    if (age < 0.0 || age > 1.0) return vec3(0.0, -900.0, 0.0);
    float seed = fract(aBorn.x * 7.31 + aBorn.z * 3.77), size = aPuff.y * (0.5 + 0.5 * min(1.0, age * 9.0) + age * 1.9), c = cos(seed * 6.3 + age * 0.5), s = sin(seed * 6.3 + age * 0.5);
    vec3 at = vec3(aBorn.x + aPuff.z * (1.0 - exp(-age * 5.0)) + age * 5.0, landHigh(aBorn.xz) + aBorn.y + age * 3.2 + size * 0.4, aBorn.z + aPuff.w * (1.0 - exp(-age * 5.0)) + age * 1.6);
    vLand = landAt(at.xz);
    vPuff = vec3(age, seed, 0.0);
    vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * size;
    return at + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * q.y;
  }
`
const GROUND = /* glsl */`
  float gRough, gHigh;
  vec3 land(vec2 p) {
    vec2 uv = landAt(p), wobble = (vec2(noise(p * 0.35), noise(p * 0.35 + 19.0)) - 0.5) * 2.2;
    vec4 mask = texture2D(uMask, (p + wobble) / uLand.xy);
    vec4 f = field(p);
    float kind = f.x, patchy = cloudy(p * 0.055), fine = cloudy(p * 1.3), px = fwidth(p.x) + fwidth(p.y), near = 1.0 - smoothstep(0.25, 0.9, px), grain = mix(0.5, noise(p * 9.0) * 0.6 + noise(p * 21.0) * 0.4, near);
    vec3 c = crop(kind, f.w);
    gHigh = (fine - 0.5) * 0.13 + (grain - 0.5) * 0.035 * near;
    // Furrows and rows
    float across = p.x * cos(f.y) + p.y * sin(f.y) + (noise(p * 0.08) - 0.5) * 1.6, step_ = kind == EARTH ? 2.6 : kind == MEADOW ? 0.0 : 3.9, seen = 1.0 - smoothstep(0.5, 1.5, fwidth(across) * step_), row = sin(across * step_) * seen * smoothstep(0.3, 1.7, f.z);
    if (kind == EARTH) { c *= 1.0 + row * 0.2 + (fine - 0.5) * 0.35; gHigh += row * 0.16; }
    else if (kind == WHEAT || kind == BARLEY) { c *= 0.95 + row * 0.07 + (fine - 0.5) * 0.3 + (grain - 0.5) * 0.35; c = mix(c, c * vec3(0.82, 0.93, 0.72), smoothstep(0.5, 0.75, patchy) * 0.7); }
    else if (kind == STUBBLE) { c *= 0.97 + row * 0.12 + (grain - 0.5) * 0.3; c = mix(c, ink(126.0, 134.0, 74.0), smoothstep(0.5, 0.8, fine) * 0.4); gHigh += row * 0.06; }
    else { c *= 0.9 + (fine - 0.5) * 0.45 + (grain - 0.5) * 0.42; c = dried(c, patchy); c = mix(c, ink(150.0, 132.0, 84.0), smoothstep(0.66, 0.84, cloudy(p * 0.21 + 50.0)) * 0.5); }
    c *= 0.9 + patchy * 0.2;
    // A rough strip, sometimes a hedge, around every field
    float hedge = chance(floor(p / 60.0) + 3.0) < 0.62 ? 1.0 : 0.45;
    c = mix(c, ink(82.0, 103.0, 52.0) * (0.72 + fine * 0.5), (1.0 - smoothstep(0.7, 1.9, f.z + (fine - 0.5) * 2.4)) * hedge);
    c = mix(c, ink(70.0, 84.0, 44.0) * (0.55 + fine * 0.55 + (grain - 0.5) * 0.3), smoothstep(0.3, 0.7, mask.b + (fine - 0.5) * 0.5));
    vec3 mud = ink(165.0, 141.0, 104.0) * (0.84 + fine * 0.3 + (grain - 0.5) * 0.16);
    c = mix(c, mud, smoothstep(0.25, 0.75, mask.g + (fine - 0.5) * 0.7) * 0.94);
    float road = smoothstep(0.2, 0.42, mask.r + (fine - 0.5) * 0.26);
    if (road > 0.0) {
      // Two ruts with grass in between
      float rut = (1.0 - smoothstep(0.0, 0.16, abs(mask.r - 0.64))) * near;
      c = mix(c, mud * (1.0 - rut * 0.26), road);
      c = mix(c, ink(126.0, 134.0, 78.0), smoothstep(0.88, 0.99, mask.r) * 0.45 * near * (1.0 - smoothstep(0.1, 0.5, mask.g)));
      gHigh -= rut * 0.12;
    }
    gHigh *= 1.0 - 0.8 * max(smoothstep(0.25, 0.75, mask.g), road);
    gRough = 0.96;
    float shore = mask.a + (fine - 0.5) * 0.07;
    if (shore > 0.1) {
      c = mix(c, ink(173.0, 155.0, 115.0) * (0.8 + fine * 0.35), smoothstep(0.1, 0.24, shore));
      float wet = smoothstep(0.27, 0.32, shore), deep = smoothstep(0.3, 0.75, shore);
      vec3 water = mix(ink(116.0, 124.0, 98.0), ink(54.0, 78.0, 78.0), deep) * (0.9 + cloudy(p * 0.13 + uTime * 0.02) * 0.25);
      water = mix(water, vec3(0.5, 0.52, 0.48), (1.0 - smoothstep(0.0, 0.035, abs(shore - 0.32 - sin(uTime * 0.7 + p.y * 0.3) * 0.01))) * 0.35);
      c = mix(c, water, wet);
      gRough = mix(gRough, 0.2, wet);
      gHigh = mix(gHigh, (noise(p * vec2(1.5, 0.85) + vec2(uTime * 0.25, uTime * 0.9)) + noise(p * vec2(3.1, 2.3) + vec2(-uTime * 0.5, uTime * 1.3)) * 0.5) * 0.13 * near, wet);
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
/** A card with a bunch of leaves on it: what lies between them is cut away. */
const LEAVES = /* glsl */`
  varying vec3 vLeaf;
  bool leafy(vec3 q) {
    if (q.z < 0.0) return true;
    float r = length(q.xy);
    if (r > 1.0) return false;
    if (fwidth(q.x) > 0.22) return r < 0.72;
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
    float turn = aTuft.w * 6.283, wind = (sin(uTime * 1.6 + at.x * 0.11 + at.y * 0.07) + sin(uTime * 2.7 + at.x * 0.3) * 0.4) * 0.16 * p.y * p.y;
    vLand = landAt(at);
    vInk = (f.z < 1.6 || mask.b > 0.3 ? ink(88.0, 104.0, 58.0) : kind < 1.5 ? dried(crop(kind, f.w), cloudy(at * 0.055)) : crop(kind, f.w)) * (0.66 + 0.5 * p.y) * (0.8 + aTuft.z * 0.4);
    return vec3(at.x + p.x * cos(turn) - p.z * sin(turn) + wind, landHigh(at) + p.y * tall, at.y + p.x * sin(turn) + p.z * cos(turn) + wind * 0.5);
  }
`

export type Look = 'figure' | 'ground' | 'solid' | 'leaves' | 'puff' | 'dead' | 'blade'
/** Teach one of three.js' materials what it is part of. */
export function patch<T extends THREE.Material>(material: T, shared: Shared, kind: Look, shade = false): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    const words = { figure: FIGURE, puff: PUFF, blade: NOISE + FIELDS + BLADES, ground: '', solid: '', leaves: 'attribute vec3 aLeaf; varying vec3 vLeaf;', dead: 'attribute vec3 aPart;' }[kind]
    let v = shader.vertexShader.replace('#include <common>', `#include <common>\n${shade ? '#define SHADE\n' : ''}varying vec2 vLand; varying vec3 vPlace;\n${COMMON}${words}`), f = shader.fragmentShader
    if (kind === 'figure') {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; objectNormal.xz = spun(normal.xz, aSlot < 0.0 ? 0.0 : told(0.0).z + turned());')
        .replace('#include <begin_vertex>', 'vec3 transformed = figure(position); vMetal = aPart.z;').replace('#include <color_vertex>', 'vColor = vec4(aSlot < 0.0 ? color : wears(color, position.y), 1.0);')
      f = f.replace('#include <common>', '#include <common>\nvarying float vMetal;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.88, 0.32, vMetal);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMetal * 0.85;')
    } else if (kind === 'puff') {
      v = v.replace('#include <begin_vertex>', 'vec3 transformed = puff(position);').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPlace = position;')
      f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPuff; varying vec3 vPlace;\n${NOISE}`).replace('#include <color_fragment>', `
        float r = length(vPlace.xy), lump = cloudy(vPlace.xy * 1.9 + vPuff.y * 50.0 + vPuff.x * 0.8);
        float soft = 1.0 - smoothstep(0.25, 1.0, r + (lump - 0.5) * 0.9);
        diffuseColor.rgb *= 0.74 + lump * 0.42;
        diffuseColor.a *= soft * (1.0 - smoothstep(0.25, 1.0, vPuff.x));`)
    } else if (kind === 'blade') {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', 'vec3 transformed = blade(position);')
      f = f.replace('#include <common>', '#include <common>\nvarying vec3 vInk;').replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;')
    } else {
      if (kind === 'dead') v = v.replace('#include <color_vertex>', 'vColor = vec4(color, 1.0);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = aPart.x > 0.5 ? instanceColor.rgb : color;\n#endif')
      const sway = kind === 'leaves' ? 'vLeaf = aLeaf; mvPosition.x += sin(uTime * 1.3 + vPlace.x * 0.2 + vPlace.y * 0.9) * 0.05 * vPlace.y * 0.2;' : ''
      v = v.replace('#include <project_vertex>', `{ vec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nspot = modelMatrix * spot; vPlace = spot.xyz; vLand = landAt(spot.xz); }\n#include <project_vertex>\n${sway}gl_Position = projectionMatrix * mvPosition;`)
      if (kind === 'ground') {
        f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPlace; uniform sampler2D uMask;\n${COMMON}${NOISE}${FIELDS}${GROUND}`).replace('#include <map_fragment>', 'diffuseColor.rgb = land(vPlace.xz);')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, gHigh);')
      } else {
        // Plaster, planks and leaves are never one even colour.
        const grain = kind === 'leaves' ? 'diffuseColor.rgb *= 0.62 + cloudy(vPlace.xz * 1.15 + vPlace.y * 0.9) * 0.5 + noise(vPlace.xz * 3.7 + vPlace.y * 3.1) * 0.34;' : 'float course = fract(vPlace.y * 1.9), close_ = 1.0 - smoothstep(0.12, 0.4, fwidth(vPlace.y * 1.9)); diffuseColor.rgb *= (0.8 + cloudy(vPlace.xz * 0.9 + vPlace.y * 1.3) * 0.4) * (1.0 - 0.16 * close_ * (1.0 - smoothstep(0.0, 0.2, course)));'
        f = f.replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${NOISE}${kind === 'leaves' ? LEAVES : ''}`).replace(shade ? '#include <map_fragment>' : '#include <color_fragment>', `${shade ? '#include <map_fragment>' : '#include <color_fragment>'}\n${kind === 'leaves' ? 'if (!leafy(vLeaf)) discard;' : ''}${shade ? '' : grain}`)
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
