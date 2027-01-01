/* Campus shadows (2026-12-29): a shadow-only sun + a transparent shadow catcher around the hostel
   plot, so the SALTED RASGULLA letters (and the hostel building) cast crisp raking shadows on the
   grass, paths and road without changing a single campus colour.
   - The sun is a DirectionalLight with intensity 0: it adds no light (every campus colour is tuned
     against App's lights + ACES; a real extra sun would wash them out), it only drives a 2048²
     shadow map. Low (24°) from the east-south-east, close to App's main light's direction, so
     shading and shadows agree. (App's light shines from almost exactly the follow camera's
     direction, so its own shadows would hide behind everything.) Shadows fall west-north-west,
     long enough to show past the letters from the starting camera.
   - The catcher is a ShadowMaterial disc (draws nothing but shadow) just above the road markings,
     fading out towards its rim, with a hole over the hostel's footprint: the whole room is inside
     the building's shadow, and its floor mustn't darken while you glide out through the door.
   - Casters = meshes with castShadow inside the sun's box: the letters, the hostel shell, the curbs.
     The room's furniture also has castShadow (for nothing so far: no room light casts), and it
     sits inside the box — but its shadows can never show (the shell's shadow covers them), so
     while you're outside its castShadow is switched off (~45 draws a frame saved) and restored
     on the way back in. castShadow never recompiles a shader.
   - Inside the exterior group (GardenWorld): hidden while you're in the room, so the room never
     renders or samples the shadow map. */

import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Y } from '../data/campusLayout'
import { useWorldStore } from '../store/useWorldStore'

// Middle of the shadowed area: between the hostel and the letters (the letters' old centre; they moved
// 2.4 m south 2027-01-01, and following them would fade out the building's own shadow)
const CENTRE = { x: -3, z: 7 }
const SUN = {
  azimuth: THREE.MathUtils.degToRad(20), // from due east, turned toward the south (+Z)
  elevation: THREE.MathUtils.degToRad(24),
  distance: 40,
  // Shadow box: ±halfWidth across the light, ±halfHeight up its (tilted) view — on the ground that's
  // ±halfHeight / sin(elevation) ≈ ±25 m along the light
  halfWidth: 20,
  halfHeight: 10,
}
const CATCHER = { radius: 20, fadeFrom: 13, opacity: 0.4, y: Y.line + 0.006 }
const glsl = (n) => n.toFixed(4)

export default function CampusShadows({ hole }) {
  const { sun, catcherGeo, catcherMat } = useMemo(() => {
    const sun = new THREE.DirectionalLight('#ffffff', 0)
    const { azimuth: az, elevation: el } = SUN
    const toSun = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
    sun.target.position.set(CENTRE.x, 0, CENTRE.z)
    sun.position.copy(sun.target.position).addScaledVector(toSun, SUN.distance)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    const cam = sun.shadow.camera
    cam.left = -SUN.halfWidth
    cam.right = SUN.halfWidth
    cam.top = SUN.halfHeight
    cam.bottom = -SUN.halfHeight
    cam.near = 1
    cam.far = SUN.distance * 2
    cam.updateProjectionMatrix()

    const catcherGeo = new THREE.CircleGeometry(CATCHER.radius, 72)
    const catcherMat = new THREE.ShadowMaterial({ opacity: CATCHER.opacity, transparent: true, depthWrite: false })
    catcherMat.customProgramCacheKey = () => 'campus-shadow-catcher'
    catcherMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vCatchXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCatchXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vCatchXZ;')
        .replace(
          'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
          `if ( vCatchXZ.x > ${glsl(hole.x0)} && vCatchXZ.x < ${glsl(hole.x1)} && vCatchXZ.y > ${glsl(hole.z0)} && vCatchXZ.y < ${glsl(hole.z1)} ) discard;
          float catchFade = 1.0 - smoothstep( ${glsl(CATCHER.fadeFrom)}, ${glsl(CATCHER.radius)}, distance( vCatchXZ, vec2( ${glsl(CENTRE.x)}, ${glsl(CENTRE.z)} ) ) );
          gl_FragColor = vec4( color, opacity * catchFade * ( 1.0 - getShadowMask() ) );`
        )
    }
    return { sun, catcherGeo, catcherMat }
  }, [hole])

  // Outside: mute the room furniture's castShadow (everything that isn't in the exterior group)
  const scene = useThree((s) => s.scene)
  const worldMode = useWorldStore((s) => s.worldMode)
  useEffect(() => {
    if (worldMode === 'IN_ROOM') return
    const exterior = scene.getObjectByName('exteriorWorld')
    const muted = []
    scene.children.forEach((child) => {
      if (child === exterior) return
      child.traverse((o) => {
        if (o.isMesh && o.castShadow) {
          o.castShadow = false
          muted.push(o)
        }
      })
    })
    return () => muted.forEach((o) => (o.castShadow = true))
  }, [worldMode, scene])

  useEffect(
    () => () => {
      sun.dispose()
      catcherGeo.dispose()
      catcherMat.dispose()
    },
    [sun, catcherGeo, catcherMat]
  )

  return (
    <>
      <primitive object={sun} />
      <primitive object={sun.target} />
      <mesh
        name="campusShadowCatcher"
        geometry={catcherGeo}
        material={catcherMat}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[CENTRE.x, CATCHER.y, CENTRE.z]}
        receiveShadow
      />
    </>
  )
}
