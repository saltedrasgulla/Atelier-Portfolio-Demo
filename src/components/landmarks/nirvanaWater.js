/* The lake's water: one flat see-through surface with a stylised shader (Bruno Simon style): colour by
   distance to the shore, white contour lines rolling in along it, a white collar round the cart and
   rings spreading behind it. Everything moving is a uniform, updated in NirvanaPark's useFrame. */

import * as THREE from 'three'
import { NIRVANA_PARK_CONFIG as C, PARK_RECT } from './nirvanaKit'
import { campusSkyUniform } from '../../utils/campusSkyShader'

export const RIPPLES = 24
export const RIPPLE_LIFE = 2.6 // s

const vertexShader = /* glsl */ `
  varying vec2 vPos;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCartPos; // x, z, yaw
  uniform float uCartInWater; // 0 dry … 1 wheels on the lake bed
  uniform float uCartSpeed;
  uniform vec4 uRipples[${RIPPLES}]; // x, z, born, strength
  uniform sampler2D uShore; // metres to the shore
  uniform vec4 uShoreUv;
  uniform vec2 uOrigin;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFoam;
  uniform float uOpacity;
  varying vec2 vPos;
  #include <fog_pars_fragment>

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // 1 inside |x| < w, with a one-pixel soft edge (px = how much x changes per pixel)
  float band(float x, float w, float px) {
    return 1.0 - smoothstep(w - px, w + px, abs(x));
  }

  void main() {
    float d = texture2D(uShore, (vPos - uOrigin) * uShoreUv.xy + uShoreUv.zw).r - 0.16; // 0.16: where the bank meets the surface
    if (d < -0.5) discard;

    float slow = noise(vPos * 0.12 + uTime * 0.03);
    float fine = noise(vPos * 0.9 - uTime * 0.12);

    float depth = smoothstep(0.2, 7.5, d + (slow - 0.5) * 2.5);
    vec3 color = mix(uShallow, uDeep, depth);
    float alpha = mix(0.66, uOpacity, smoothstep(0.0, 3.5, d));

    // Short drifting glints on the open water
    float glint = noise(vec2(vPos.x * 0.32 + uTime * 0.1, vPos.y * 1.7)) * noise(vPos * 0.21 + 7.0 - uTime * 0.05);
    color = mix(color, uShallow, 0.4 * smoothstep(0.56, 0.6, glint) * smoothstep(4.0, 7.0, d));

    // Shoreline: a solid edge, then contour lines rolling in, thinner and more broken further out
    float wob = d + (fine - 0.5) * 0.28 + (slow - 0.5) * 0.5;
    float px = fwidth(wob) + 1e-4;
    float foam = 1.0 - smoothstep(0.34, 0.34 + px, wob - 0.07 * sin(uTime * 0.9 + slow * 9.0));
    float gap = 1.45;
    float phase = wob / gap + uTime * 0.16;
    float row = (floor(phase) - uTime * 0.16 + 0.5) * gap; // this line's distance from the shore now
    float keep = smoothstep(0.3, 0.8, row) * (1.0 - smoothstep(2.2, 4.6, row));
    float broken = smoothstep(0.3, 0.42, noise(vPos * 0.35 + floor(phase) * 13.7) + 0.25 * keep - 0.05 * row);
    foam = max(foam, band((fract(phase) - 0.5) * gap, 0.075 * keep, px) * step(0.02, keep) * broken);

    // Cart: collar hugging its outline + rings
    vec2 rel = vPos - uCartPos.xy;
    if (dot(rel, rel) < 900.0) {
      float s = sin(uCartPos.z);
      float c = cos(uCartPos.z);
      vec2 local = vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
      vec2 b = abs(local) - vec2(0.42, 0.98);
      float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.26;
      float choppy = (noise(vPos * 2.6 + uTime * 1.3) - 0.5) * 0.24;
      float pw = 0.6 * max(fwidth(vPos.x), fwidth(vPos.y));
      // (only outside the body: the wheels and the floor stay visible through the water)
      float wide = (0.09 + 0.09 * uCartSpeed) * uCartInWater;
      foam = max(foam, step(0.02, uCartInWater) * band(box + choppy * (0.5 + 0.5 * uCartSpeed) - wide - 0.03, wide, pw));
      // a second thin line that breathes outward
      float out1 = fract(uTime * 0.55);
      foam = max(foam, step(0.05, uCartInWater) * band(box + choppy * 0.6 - 0.35 - out1 * 0.75, 0.05 * (1.0 - out1) * uCartInWater, pw));

      for (int i = 0; i < ${RIPPLES}; i++) {
        vec4 r = uRipples[i];
        float age = (uTime - r.z) / ${RIPPLE_LIFE.toFixed(1)};
        if (r.w <= 0.0 || age < 0.0 || age >= 1.0) continue;
        float far = length(vPos - r.xy);
        float radius = 0.75 + (1.5 + 2.1 * r.w) * (1.0 - (1.0 - age) * (1.0 - age));
        float torn = smoothstep(age * 0.75 - 0.12, age * 0.75, noise(vPos * 1.1 + r.z * 3.1));
        foam = max(foam, band(far - radius + choppy * 0.25, 0.085 * r.w * (1.0 - age), pw) * torn * step(0.0, box));
      }
    }

    foam = clamp(foam, 0.0, 1.0);
    color = mix(color, uFoam, foam);
    alpha = mix(alpha, 0.96, foam);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

// shore: the terrain's distance map + its uv transform (buildTerrain)
export function makeWaterMaterial({ map, mapTransform }) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    toneMapped: false, // the configured colours as they are
    fog: true, // the campus mood's tint + fog (utils/campusSkyShader.js)
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      campusSky: campusSkyUniform,
      uTime: { value: 0 },
      uCartPos: { value: new THREE.Vector3(0, -1000, 0) },
      uCartInWater: { value: 0 },
      uCartSpeed: { value: 0 },
      uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) },
      uShore: { value: map },
      uShoreUv: { value: mapTransform },
      uOrigin: { value: new THREE.Vector2(PARK_RECT.x0, PARK_RECT.z0) },
      uShallow: { value: new THREE.Color(C.waterShallowColor) },
      uDeep: { value: new THREE.Color(C.waterDeepColor) },
      uFoam: { value: new THREE.Color(C.waterFoamColor) },
      uOpacity: { value: C.waterOpacity },
    },
  })
}
