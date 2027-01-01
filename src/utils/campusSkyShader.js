/* The campus sky inside three's own shaders: fog that is the background's gradient, and the mood's hold on
   the surfaces' self-glow. Everything added sits behind USE_FOG, which three only defines while the scene
   has fog, so only outside: in the room every shader compiles to what it was. No material of ours is rewritten.

   The screen-space gradient used for both background and fog is adapted from brunosimon/folio-2025 — MIT
   License, Copyright (c) 2025 Bruno Simon (sources/Game/Fog.js). Full notice: CREDITS.md. */

import * as THREE from 'three'
import { ENABLE_CAMPUS_ATMOSPHERE } from '../data/dayCycleConfig'

// One struct uniform shared by every fogged material (colours already in display space, like three's fogColor)
export const campusSky = {
  top: new THREE.Color(),
  horizon: new THREE.Color(),
  sunGlow: new THREE.Color(),
  sun: new THREE.Vector3(0.5, 1, 0), // where on the screen the light comes from (0 → 1), strength
  size: new THREE.Vector2(1, 1), // drawing buffer, px
  unlit: new THREE.Color(1, 1, 1),
  glow: 1,
  lamp: 1,
}
export const campusSkyUniform = { value: campusSky }

export const SKY_GLSL = /* glsl */ `
  struct CampusSky { vec3 top; vec3 horizon; vec3 sunGlow; vec3 sun; vec2 size; vec3 unlit; float glow; float lamp; };
  uniform CampusSky campusSky;
  vec3 campusSkyColor() {
    vec2 uv = gl_FragCoord.xy / campusSky.size;
    vec3 sky = mix( campusSky.top, campusSky.horizon, smoothstep( 0.0, 1.0, length( vec2( uv.x, 1.0 - uv.y ) ) ) );
    vec2 off = ( uv - campusSky.sun.xy ) * vec2( 1.5, 2.2 );
    sky = mix( sky, campusSky.sunGlow, campusSky.sun.z * exp( - dot( off, off ) * 1.6 ) );
    // A hair of noise, so the dark gradients don't show bands
    return sky + ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
  }
`

// Lamps and lit signs: their glow follows lampGlow (up at night) instead of selfGlow (down at night)
export const LAMP_DEFINES = { STANDARD: '', CAMPUS_LAMP: '' } // for a <meshStandardMaterial defines={…}>
export function asLamp(material) {
  material.defines = { ...material.defines, CAMPUS_LAMP: '' }
  return material
}

const chunk = THREE.ShaderChunk
if (ENABLE_CAMPUS_ATMOSPHERE && !chunk.fog_pars_fragment.includes('CampusSky')) {
  chunk.fog_pars_fragment += `\n#ifdef USE_FOG\n${SKY_GLSL}\n#endif\n`
  chunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #if ! defined( STANDARD ) && ! defined( CAMPUS_LAMP )
    gl_FragColor.rgb *= campusSky.unlit;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, campusSkyColor(), smoothstep( fogNear, fogFar, vFogDepth ) );
#endif
`
  chunk.lights_fragment_end += /* glsl */ `
#ifdef USE_FOG
  #ifdef CAMPUS_LAMP
    totalEmissiveRadiance *= campusSky.lamp;
  #else
    totalEmissiveRadiance *= campusSky.glow;
  #endif
#endif
`
  // (a plain object value is passed on by reference when three copies a material's uniforms)
  Object.values(THREE.ShaderLib).forEach(({ uniforms }) => {
    if (uniforms.fogColor) uniforms.campusSky = campusSkyUniform
  })
}
