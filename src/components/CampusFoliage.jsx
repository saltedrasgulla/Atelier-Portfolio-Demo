import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { BADMINTON, BASKETBALL, COS, CURB_W, LAWNS, PARKING_PAD_POS, RED_STRIP, ROADS, SKYWALK, Y } from '../data/campusLayout'
import { useWorldStore } from '../store/useWorldStore'

/* Low-poly campus foliage & streetlamps (Phase 3):
   - One InstancedMesh (1800 grass tufts = 1 draw call) scattered only on the green LAWNS,
     excluding roads, COS plaza, Skywalk, and the hostel pad; GPU vertex wind sway pauses
     while IN_ROOM.
   - 12 stylized low-poly campus canopy trees (outer lawn edges, round the OAT stage + the courts), each with a
     thin fixed Rapier trunk collider. (No coconut palms: the 5 lining the Red Road were removed
     2026-12-28, the last one behind COS Market 2026-12-29.)
   - 5 minimal streetlamps along the main crossroads & COS plaza edge (warm emissive bulbs). */

const GRASS_COUNT = 3200 // 1800 until the ground grew east to x 145, 2800 until it grew north to z -98 (2026-12-29): same density
const GRASS_COLORS = ['#22b855', '#29c95f', '#1fa34c', '#35d167']

// Deterministic PRNG (mulberry32) so grass placement never changes between renders
function makeRng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Skywalk footprint: west arm + its landing, the plaza, the north-east arm + east ramp + landing
const SKYWALK_AREAS = [
  { ...SKYWALK.westArm, x0: SKYWALK.westArm.x0 - SKYWALK.landingL },
  SKYWALK.plaza,
  { ...SKYWALK.eastArm, x1: SKYWALK.eastArm.x1 + SKYWALK.rampL + SKYWALK.landingL },
]

// Sports courts: basketball fence + gate apron, badminton hall + canopy + its path south
const COURT_AREAS = [
  { x0: ROADS.mainNS.x1, x1: BASKETBALL.x1, z0: BASKETBALL.z0, z1: BASKETBALL.z1 },
  { x0: BADMINTON.x0, x1: BADMINTON.x1, z0: BADMINTON.z0, z1: BADMINTON.z1 + 2.5 },
  { x0: BADMINTON.door.x - BADMINTON.path.w / 2, x1: BADMINTON.door.x + BADMINTON.path.w / 2, z0: BADMINTON.z1, z1: BADMINTON.path.z1 },
]

function isExcluded(x, z) {
  const pad = CURB_W + 0.35
  for (const r of Object.values(ROADS)) {
    if (x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad) return true
  }
  if (x >= RED_STRIP.x0 - 0.5 && x <= RED_STRIP.redRoad.x1 && z >= RED_STRIP.walkway.z0 - 0.5 && z <= RED_STRIP.redRoad.z1 + 0.5) {
    return true
  }
  if (Math.hypot(x - COS.centre.x, z - COS.centre.z) <= COS.plazaR + 1.0) return true
  if (COURT_AREAS.some((r) => x >= r.x0 - 0.6 && x <= r.x1 + 0.6 && z >= r.z0 - 0.6 && z <= r.z1 + 0.6)) return true
  if (SKYWALK_AREAS.some((r) => x >= r.x0 - 0.5 && x <= r.x1 + 0.5 && z >= r.z0 - 0.5 && z <= r.z1 + 0.5)) return true
  if (Math.abs(x - PARKING_PAD_POS.x) <= PARKING_PAD_POS.size && Math.abs(z - PARKING_PAD_POS.z) <= PARKING_PAD_POS.size) {
    return true
  }
  return false
}

// Single low-poly 3-blade grass tuft geometry (3 double-sided triangles)
function makeGrassTuftGeo() {
  const positions = []
  const blades = [
    { angle: 0, h: 0.24, w: 0.045, lean: 0.05 },
    { angle: (Math.PI * 2) / 3, h: 0.2, w: 0.04, lean: 0.06 },
    { angle: (Math.PI * 4) / 3, h: 0.27, w: 0.045, lean: 0.04 },
  ]
  for (const b of blades) {
    const c = Math.cos(b.angle)
    const s = Math.sin(b.angle)
    const lx = -b.w * c
    const lz = -b.w * s
    const rx = b.w * c
    const rz = b.w * s
    const tx = -b.lean * s
    const tz = b.lean * c
    positions.push(lx, 0, lz, rx, 0, rz, tx, b.h, tz)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

// 12 campus trees: [x, z, scale, yaw]
const TREES = [
  // Around the Open Air Theatre's stage (moved from right behind COS Market, where the OAT's
  // seats are now, 2026-12-29)
  [-33.0, -69.5, 1.05, 0.4],
  [-37.0, -61.0, 1.15, 2.1],
  [1.0, -69.5, 1.0, 4.0],
  // Outer lawn edges (SW, SE, NE)
  [-16.5, 2.0, 1.05, 0.8],
  [-17.5, 16.0, 1.15, 2.5],
  [-32.0, -5.0, 0.95, 1.4],
  [17.5, 12.0, 1.1, 3.7],
  [17.5, 26.0, 1.0, 5.1],
  [22.0, -42.5, 1.05, 1.9],
  // Round the sports courts (2026-12-29)
  [33.5, -88.0, 1.15, 0.7],
  [54.0, -75.5, 1.05, 2.4],
  [24.0, -61.0, 1.0, 1.2],
]

// 5 minimal streetlamps along the main crossroads & COS edge: [x, z, yaw (arm points toward road)]
const STREETLAMPS = [
  [14.5, -16.2, -Math.PI * 0.75],
  [5.5, -7.8, Math.PI * 0.25],
  [-6.6, -7.8, Math.PI * 0.75],
  [-2.6, -16.2, -Math.PI * 0.25],
  [-1.5, -22.2, Math.PI],
]

export default function CampusFoliage() {
  const grassRef = useRef(null)
  const windShaderRef = useRef(null)

  const assets = useMemo(() => {
    const grassGeo = makeGrassTuftGeo()
    const grassMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      side: THREE.DoubleSide,
    })
    grassMat.customProgramCacheKey = () => 'campus-grass-wind'
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = { value: 0 }
      windShaderRef.current = shader
      shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float h = max(0.0, position.y);
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          instPos = instanceMatrix[3].xyz;
        #endif
        float phase = instPos.x * 0.22 + instPos.z * 0.19;
        float sway = sin(uWindTime * 1.9 + phase) * 0.12 + sin(uWindTime * 3.3 + phase * 1.7) * 0.04;
        transformed.x += sway * h * 2.1;
        transformed.z += sway * 0.55 * h * 2.1;`
      )
    }

    // Shared tree & streetlamp geometries / materials
    const shared = {
      campusTrunkGeo: new THREE.CylinderGeometry(0.17, 0.27, 2.5, 7),
      canopyGeo: new THREE.IcosahedronGeometry(1.15, 0),
      poleGeo: new THREE.CylinderGeometry(0.065, 0.095, 4.3, 8),
      armGeo: new THREE.BoxGeometry(0.75, 0.07, 0.07),
      housingGeo: new THREE.BoxGeometry(0.34, 0.08, 0.22),
      bulbGeo: new THREE.BoxGeometry(0.26, 0.05, 0.16),

      trunkMat: new THREE.MeshStandardMaterial({ color: '#7a5438', roughness: 0.95, flatShading: true }),
      canopyDarkMat: new THREE.MeshStandardMaterial({ color: '#2b8a44', roughness: 0.9, flatShading: true }),
      canopyMidMat: new THREE.MeshStandardMaterial({ color: '#39a453', roughness: 0.9, flatShading: true }),
      canopyLightMat: new THREE.MeshStandardMaterial({ color: '#4cb85f', roughness: 0.9, flatShading: true }),
      poleMat: new THREE.MeshStandardMaterial({ color: '#2a2d34', roughness: 0.65, flatShading: true }),
      bulbMat: new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffda75',
        emissiveIntensity: 1.5,
        roughness: 0.3,
      }),
    }

    return { grassGeo, grassMat, shared }
  }, [])

  // Populate grass tuft transforms + subtle shade variations once
  useEffect(() => {
    const mesh = grassRef.current
    if (!mesh) return
    const rng = makeRng(20261215)
    const areas = LAWNS.map((l) => Math.max(1, (l.x1 - l.x0) * (l.z1 - l.z0)))
    const totalArea = areas.reduce((a, b) => a + b, 0)
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    let placed = 0
    let attempts = 0
    while (placed < GRASS_COUNT && attempts < GRASS_COUNT * 8) {
      attempts++
      let pick = rng() * totalArea
      let lawn = LAWNS[0]
      for (let i = 0; i < LAWNS.length; i++) {
        if (pick <= areas[i]) {
          lawn = LAWNS[i]
          break
        }
        pick -= areas[i]
      }
      const x = lawn.x0 + 0.6 + rng() * Math.max(0.1, lawn.x1 - lawn.x0 - 1.2)
      const z = lawn.z0 + 0.6 + rng() * Math.max(0.1, lawn.z1 - lawn.z0 - 1.2)
      if (isExcluded(x, z)) continue

      dummy.position.set(x, Y.lawn, z)
      dummy.rotation.set(0, rng() * Math.PI * 2, 0)
      const s = 0.8 + rng() * 0.65
      dummy.scale.set(s, s * (0.85 + rng() * 0.45), s)
      dummy.updateMatrix()
      mesh.setMatrixAt(placed, dummy.matrix)

      color.set(GRASS_COLORS[Math.floor(rng() * GRASS_COLORS.length)])
      mesh.setColorAt(placed, color)
      placed++
    }
    mesh.count = placed
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  useEffect(
    () => () => {
      assets.grassGeo.dispose()
      assets.grassMat.dispose()
      Object.values(assets.shared).forEach((item) => item.dispose())
    },
    [assets]
  )

  useFrame((_, dt) => {
    if (useWorldStore.getState().worldMode === 'IN_ROOM') return
    const u = windShaderRef.current?.uniforms?.uWindTime
    if (u) u.value += Math.min(dt, 0.05)
  })

  const { shared } = assets

  return (
    <group>
      {/* ---- 1-draw-call instanced grass tufts with GPU wind sway ---- */}
      <instancedMesh
        ref={grassRef}
        args={[assets.grassGeo, assets.grassMat, GRASS_COUNT]}
        frustumCulled={false}
      />

      {/* ---- Stylized low-poly campus trees ---- */}
      {TREES.map(([x, z, scale, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]} scale={scale}>
          <mesh geometry={shared.campusTrunkGeo} material={shared.trunkMat} position={[0, 1.25, 0]} />
          {/* (mapCanopy: the campus-map capture hides canopies that cover a road / path) */}
          <group userData={{ mapCanopy: true }}>
            <mesh geometry={shared.canopyGeo} material={shared.canopyDarkMat} position={[0, 2.85, 0]} scale={[1.25, 0.95, 1.2]} />
            <mesh geometry={shared.canopyGeo} material={shared.canopyMidMat} position={[0.42, 3.25, 0.28]} scale={[0.9, 0.85, 0.9]} />
            <mesh geometry={shared.canopyGeo} material={shared.canopyLightMat} position={[-0.36, 3.35, -0.25]} scale={[0.85, 0.8, 0.85]} />
          </group>
        </group>
      ))}

      {/* ---- Minimal campus streetlamps ---- */}
      {STREETLAMPS.map(([x, z, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]}>
          <mesh geometry={shared.poleGeo} material={shared.poleMat} position={[0, 2.15, 0]} />
          <mesh geometry={shared.armGeo} material={shared.poleMat} position={[0.36, 4.26, 0]} />
          <mesh geometry={shared.housingGeo} material={shared.poleMat} position={[0.72, 4.22, 0]} />
          <mesh geometry={shared.bulbGeo} material={shared.bulbMat} position={[0.72, 4.17, 0]} />
        </group>
      ))}

      {/* ---- Fixed Rapier colliders for tree trunks & lamp posts ---- */}
      <RigidBody type="fixed" colliders={false}>
        {TREES.map(([x, z, scale], idx) => (
          <CylinderCollider key={`t-${idx}`} args={[1.3, 0.25 * scale]} position={[x, Y.ground + 1.3, z]} />
        ))}
        {STREETLAMPS.map(([x, z], idx) => (
          <CylinderCollider key={`l-${idx}`} args={[2.1, 0.1]} position={[x, Y.ground + 2.1, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
