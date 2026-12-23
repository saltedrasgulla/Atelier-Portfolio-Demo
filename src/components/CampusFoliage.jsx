import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { COS, CURB_W, LAWNS, PARKING_PAD_POS, RED_STRIP, ROADS, SKYWALK, Y } from '../data/campusLayout'
import { useWorldStore } from '../store/useWorldStore'

/* Low-poly campus foliage & streetlamps (Phase 3):
   - One InstancedMesh (1800 grass tufts = 1 draw call) scattered only on the green LAWNS,
     excluding roads, COS plaza, Skywalk, and the hostel pad; GPU vertex wind sway pauses
     while IN_ROOM.
   - 15 stylized low-poly campus canopy & palm trees (outer lawn edges, behind COS Market,
     and lining the Red Road corridor), each with a thin fixed Rapier trunk collider.
   - 5 minimal streetlamps along the main crossroads & COS plaza edge (warm emissive bulbs). */

const GRASS_COUNT = 1800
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

function isExcluded(x, z) {
  const pad = CURB_W + 0.35
  for (const r of Object.values(ROADS)) {
    if (x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad) return true
  }
  if (x >= RED_STRIP.x0 - 0.5 && x <= RED_STRIP.redRoad.x1 && z >= RED_STRIP.walkway.z0 - 0.5 && z <= RED_STRIP.redRoad.z1 + 0.5) {
    return true
  }
  if (Math.hypot(x - COS.centre.x, z - COS.centre.z) <= COS.plazaR + 1.0) return true
  const skyX0 = SKYWALK.x0 - 0.5
  const skyX1 = SKYWALK.x0 + SKYWALK.rampL * 2 + SKYWALK.deckL + 0.5
  if (x >= skyX0 && x <= skyX1 && Math.abs(z - SKYWALK.zc) <= SKYWALK.topW / 2 + 0.5) return true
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

// 15 trees: [x, z, type ('campus' | 'palm'), scale, yaw]
const TREES = [
  // Lining the Red Road corridor (north edge of walkway + south lawn edge)
  [20, -16.1, 'palm', 1.05, 0.3],
  [28, -16.1, 'palm', 0.95, 1.8],
  [36, -16.1, 'palm', 1.1, 3.1],
  [22, -5.8, 'palm', 1.0, 2.2],
  [34, -5.8, 'palm', 1.08, 0.9],
  // Behind & flanking COS Market
  [-24, -37.0, 'campus', 1.05, 0.4],
  [-16, -36.5, 'campus', 1.15, 2.1],
  [-8, -37.0, 'campus', 1.0, 4.0],
  [2.5, -21.5, 'palm', 1.0, 1.2],
  // Outer lawn edges (SW, SE, NE)
  [-16.5, 2.0, 'campus', 1.05, 0.8],
  [-17.5, 16.0, 'campus', 1.15, 2.5],
  [-32.0, -5.0, 'campus', 0.95, 1.4],
  [17.5, 12.0, 'campus', 1.1, 3.7],
  [17.5, 26.0, 'campus', 1.0, 5.1],
  [22.0, -42.5, 'campus', 1.05, 1.9],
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
      palmSegGeo: new THREE.CylinderGeometry(0.11, 0.15, 1.45, 7),
      frondGeo: new THREE.BoxGeometry(0.32, 0.04, 1.85),
      coconutGeo: new THREE.DodecahedronGeometry(0.13, 0),
      poleGeo: new THREE.CylinderGeometry(0.065, 0.095, 4.3, 8),
      armGeo: new THREE.BoxGeometry(0.75, 0.07, 0.07),
      housingGeo: new THREE.BoxGeometry(0.34, 0.08, 0.22),
      bulbGeo: new THREE.BoxGeometry(0.26, 0.05, 0.16),

      trunkMat: new THREE.MeshStandardMaterial({ color: '#7a5438', roughness: 0.95, flatShading: true }),
      palmTrunkMat: new THREE.MeshStandardMaterial({ color: '#8d6e53', roughness: 0.95, flatShading: true }),
      canopyDarkMat: new THREE.MeshStandardMaterial({ color: '#2b8a44', roughness: 0.9, flatShading: true }),
      canopyMidMat: new THREE.MeshStandardMaterial({ color: '#39a453', roughness: 0.9, flatShading: true }),
      canopyLightMat: new THREE.MeshStandardMaterial({ color: '#4cb85f', roughness: 0.9, flatShading: true }),
      frondMat: new THREE.MeshStandardMaterial({ color: '#3ca34c', roughness: 0.88, flatShading: true }),
      coconutMat: new THREE.MeshStandardMaterial({ color: '#5b3a22', roughness: 0.9, flatShading: true }),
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
  const palmAngles = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3)

  return (
    <group>
      {/* ---- 1-draw-call instanced grass tufts with GPU wind sway ---- */}
      <instancedMesh
        ref={grassRef}
        args={[assets.grassGeo, assets.grassMat, GRASS_COUNT]}
        frustumCulled={false}
      />

      {/* ---- Stylized low-poly campus & palm trees ---- */}
      {TREES.map(([x, z, type, scale, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]} scale={scale}>
          {type === 'campus' ? (
            <>
              <mesh geometry={shared.campusTrunkGeo} material={shared.trunkMat} position={[0, 1.25, 0]} />
              {/* (mapCanopy: the campus-map capture hides canopies that cover a road / path) */}
              <group userData={{ mapCanopy: true }}>
                <mesh geometry={shared.canopyGeo} material={shared.canopyDarkMat} position={[0, 2.85, 0]} scale={[1.25, 0.95, 1.2]} />
                <mesh geometry={shared.canopyGeo} material={shared.canopyMidMat} position={[0.42, 3.25, 0.28]} scale={[0.9, 0.85, 0.9]} />
                <mesh geometry={shared.canopyGeo} material={shared.canopyLightMat} position={[-0.36, 3.35, -0.25]} scale={[0.85, 0.8, 0.85]} />
              </group>
            </>
          ) : (
            <>
              {/* Gently curved 3-segment palm trunk */}
              <mesh geometry={shared.palmSegGeo} material={shared.palmTrunkMat} position={[0, 0.72, 0]} rotation={[0.04, 0, 0]} />
              <mesh geometry={shared.palmSegGeo} material={shared.palmTrunkMat} position={[0, 2.1, 0.08]} rotation={[0.08, 0, 0]} />
              <mesh geometry={shared.palmSegGeo} material={shared.palmTrunkMat} position={[0, 3.45, 0.22]} rotation={[0.1, 0, 0]} />
              {/* Crown + fronds */}
              <group position={[0, 4.18, 0.3]} userData={{ mapCanopy: true }}>
                <mesh geometry={shared.coconutGeo} material={shared.coconutMat} position={[0.14, -0.14, 0.1]} />
                <mesh geometry={shared.coconutGeo} material={shared.coconutMat} position={[-0.14, -0.16, -0.08]} />
                {palmAngles.map((a, fi) => (
                  <group key={fi} rotation={[0, a, 0]}>
                    <mesh
                      geometry={shared.frondGeo}
                      material={shared.frondMat}
                      position={[0, -0.04, 0.88]}
                      rotation={[0.32, 0, 0]}
                    />
                  </group>
                ))}
              </group>
            </>
          )}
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
        {TREES.map(([x, z, type, scale], idx) => (
          <CylinderCollider
            key={`t-${idx}`}
            args={[1.3, (type === 'palm' ? 0.18 : 0.25) * scale]}
            position={[x, Y.ground + 1.3, z]}
          />
        ))}
        {STREETLAMPS.map(([x, z], idx) => (
          <CylinderCollider key={`l-${idx}`} args={[2.1, 0.1]} position={[x, Y.ground + 2.1, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
