/* Thapar COS Market (campus map + Vibhu's reference photos): a single-storey red-brick shop
   arcade on a sweeping curve, its face looking South / South-East over a tiled plaza.
   - Brick piers between recessed shop bays (warm interior glow), a brick band over each
     opening, low concrete benches, round glowing signboards sticking out from three piers.
   - The signature pale-concrete ribs: one per pier, rising up its face and sweeping forward
     to hold the overhanging canopy (ExtrudeGeometry of a curved 2D shape).
   - Roof: pink-terracotta deck over the shops, grey concrete canopy rim with skylight cutouts.
   Fixed colliders on the shop fronts / piers / benches; the plaza is drivable
   (reached by the asphalt spur off the main E–W road). Layout: src/data/campusLayout.js. */

import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { COS, Y } from '../../data/campusLayout'
import { useWorldStore } from '../../store/useWorldStore'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'

const { centre: C, r: R, a0: A0, a1: A1 } = COS
const BAYS = 8
const STEP = (A1 - A0) / BAYS
const R_IN = R - 6 // back of the building
const SHOP_D = 3.2 // shop recess depth
const H = 4.2 // brick height
const OPEN_H = 3.0 // shop opening height
const PIER = { w: 1.1, out: 0.6 } // tangential width, projection in front of the shop line
const CANOPY = { r1: R + 3.5, y0: 4.25, t: 0.32 }
const DECK = { y0: 4.2, t: 0.3 }
const SIGN_PIERS = [2, 4, 6]
const BENCH_BAYS = [1, 3, 5, 7]
const KIOSK_R = R + 3.8
const KIOSK_PAD = { depth: 1.9, width: 2.5, line: 0.08 }
const KIOSKS = [
  { bay: 5, id: 'CONTACT' },
  { bay: 4, id: 'SPOTIFY' },
  { bay: 3, id: 'DIARY' },
  { bay: 2, id: 'SHOW LOVE' },
]

const polar = (r, a, y = 0) => [C.x + r * Math.cos(a), y, C.z + r * Math.sin(a)]
const chord = (r, half) => 2 * r * Math.sin(half)

/* Flat annulus sector (r0 → r1, angles a0 → a1) extruded up from y0 by t, with optional
   polar-rectangle holes [{ r0, r1, a0, a1 }]. Shape space (x, -z) → rotateX(-π/2) → world. */
function ringSlab(r0, r1, a0, a1, y0, t, holes = []) {
  const pt = (r, a) => new THREE.Vector2(C.x + r * Math.cos(a), -(C.z + r * Math.sin(a)))
  const seg = 48
  const shape = new THREE.Shape()
  for (let i = 0; i <= seg; i++) {
    const p = pt(r1, a0 + ((a1 - a0) * i) / seg)
    if (i === 0) shape.moveTo(p.x, p.y)
    else shape.lineTo(p.x, p.y)
  }
  for (let i = seg; i >= 0; i--) {
    const p = pt(r0, a0 + ((a1 - a0) * i) / seg)
    shape.lineTo(p.x, p.y)
  }
  holes.forEach((h) => {
    const path = new THREE.Path()
    const c = [pt(h.r0, h.a0), pt(h.r1, h.a0), pt(h.r1, h.a1), pt(h.r0, h.a1)]
    path.moveTo(c[0].x, c[0].y)
    c.slice(1).forEach((p) => path.lineTo(p.x, p.y))
    path.lineTo(c[0].x, c[0].y)
    shape.holes.push(path)
  })
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, y0, 0)
  return g
}

// The curved concrete rib, in (radial out, up), extruded 0.32 m along the facade
function ribGeometry() {
  const reach = CANOPY.r1 - (R + PIER.out) - 0.15
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0.38, 0)
  s.lineTo(0.38, 2.2)
  s.quadraticCurveTo(0.5, CANOPY.y0 - 0.3, reach, CANOPY.y0 - 0.3)
  s.lineTo(reach, CANOPY.y0 + 0.01)
  s.quadraticCurveTo(0.12, CANOPY.y0 - 0.05, 0, 2.3)
  s.lineTo(0, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false, curveSegments: 12 })
  g.translate(0, 0, -0.16)
  return g
}

// Plaza tiles: terracotta-pink with cream discs (photo)
function tileTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#d49b8b'
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = '#f1dcc6'
  for (const [x, y] of [[32, 32], [96, 96], [96, 32], [32, 96]]) {
    ctx.beginPath()
    ctx.arc(x, y, 13, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = 'rgba(120, 60, 50, 0.25)'
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(COS.plazaR * 2 / 2.4, COS.plazaR * 2 / 2.4) // ≈ 2.4 m tiles
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// A box oriented to the ring: radial span r0 → r1, tangential width w, heights y0 → y1
function RBox({ r0, r1, a, w, y0, y1, material }) {
  return (
    <mesh position={polar((r0 + r1) / 2, a, (y0 + y1) / 2)} rotation={[0, -a, 0]} material={material}>
      <boxGeometry args={[r1 - r0, y1 - y0, w]} />
    </mesh>
  )
}
function RCollider({ r0, r1, a, w, y0, y1 }) {
  return <CuboidCollider args={[(r1 - r0) / 2, (y1 - y0) / 2, w / 2]} position={polar((r0 + r1) / 2, a, (y0 + y1) / 2)} rotation={[0, -a, 0]} />
}

export default function COSMarket() {
  const activeZone = useWorldStore((s) => s.activeCampusZone)
  const setActiveCampusZone = useWorldStore((s) => s.setActiveCampusZone)
  const clearActiveCampusZone = useWorldStore((s) => s.clearActiveCampusZone)
  const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart'
  const geo = useMemo(() => {
    const holes = Array.from({ length: BAYS }, (_, i) => {
      const am = A0 + STEP * (i + 0.5)
      const half = 0.55 / (R + 2)
      return { r0: R + 1.4, r1: R + 2.4, a0: am - half, a1: am + half }
    })
    return {
      deck: ringSlab(R_IN, R - 0.2, A0 - 0.03, A1 + 0.03, DECK.y0, DECK.t),
      canopy: ringSlab(R - 0.2, CANOPY.r1, A0 - 0.03, A1 + 0.03, CANOPY.y0, CANOPY.t, holes),
      rib: ribGeometry(),
      plaza: new THREE.RingGeometry(R - SHOP_D, COS.plazaR, 64, 1, -A1 - 0.06, A1 - A0 + 0.12),
    }
  }, [])
  const mats = useMemo(
    () => ({
      brick: new THREE.MeshStandardMaterial({ color: '#a5452f', roughness: 0.95, flatShading: true }),
      brickDark: new THREE.MeshStandardMaterial({ color: '#8f3a28', roughness: 0.95, flatShading: true }),
      concrete: new THREE.MeshStandardMaterial({ color: '#dcdcd6', roughness: 0.85, flatShading: true }),
      canopy: new THREE.MeshStandardMaterial({ color: '#c9c9c4', roughness: 0.85, flatShading: true }),
      deck: new THREE.MeshStandardMaterial({ color: '#d98a84', roughness: 0.95, flatShading: true }),
      shop: new THREE.MeshStandardMaterial({ color: '#4a3326', emissive: '#ffb562', emissiveIntensity: 0.35, roughness: 0.9 }),
      ceiling: new THREE.MeshStandardMaterial({ color: '#3a2c25', roughness: 0.9 }),
      signRim: new THREE.MeshStandardMaterial({ color: '#7d1f1a', roughness: 0.6 }),
      signFace: new THREE.MeshStandardMaterial({ color: '#fff4d8', emissive: '#ffe3a8', emissiveIntensity: 0.9, roughness: 0.4 }),
      plaza: new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.95 }),
      wall: new THREE.MeshStandardMaterial({ color: '#d3d3cd', roughness: 0.9, flatShading: true }),
      kioskPad: new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.92 }),
      kioskBorderIdle: new THREE.MeshStandardMaterial({
        color: '#f4efe4',
        emissive: '#ffe7a8',
        emissiveIntensity: 0.18,
        roughness: 0.85,
      }),
      kioskBorderActive: new THREE.MeshStandardMaterial({
        color: '#fff6d6',
        emissive: '#ffe7a8',
        emissiveIntensity: 0.95,
        roughness: 0.6,
      }),
    }),
    []
  )
  useEffect(
    () => () => {
      ;['deck', 'canopy', 'rib', 'plaza'].forEach((k) => geo[k].dispose())
      mats.plaza.map.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    },
    [geo, mats]
  )

  const piers = Array.from({ length: BAYS + 1 }, (_, i) => A0 + STEP * i)
  const bays = Array.from({ length: BAYS }, (_, i) => A0 + STEP * (i + 0.5))
  const half = STEP / 2

  return (
    <group>
      {/* ---- Plaza tiles (also the shop floors) ---- */}
      <mesh geometry={geo.plaza} material={mats.plaza} rotation={[-Math.PI / 2, 0, 0]} position={[C.x, Y.paving, C.z]} />

      {/* ---- Shop bays ---- */}
      {bays.map((a, i) => (
        <group key={i}>
          {/* building mass behind the shops */}
          <RBox r0={R_IN} r1={R - SHOP_D} a={a} w={chord(R - SHOP_D, half) + 0.2} y0={0} y1={H} material={mats.brick} />
          {/* glowing back wall of the recessed shop */}
          <RBox r0={R - SHOP_D} r1={R - SHOP_D + 0.06} a={a} w={chord(R - SHOP_D, half)} y0={0} y1={OPEN_H} material={mats.shop} />
          {/* shop ceiling + brick band over the opening */}
          <RBox r0={R - SHOP_D} r1={R} a={a} w={chord(R, half)} y0={OPEN_H} y1={OPEN_H + 0.08} material={mats.ceiling} />
          <RBox r0={R - 0.45} r1={R} a={a} w={chord(R, half)} y0={OPEN_H} y1={H} material={mats.brickDark} />
          {/* pale lintel edge */}
          <RBox r0={R - 0.02} r1={R + 0.06} a={a} w={chord(R, half) - PIER.w} y0={OPEN_H - 0.02} y1={OPEN_H + 0.12} material={mats.concrete} />
          {/* low concrete bench in front of every other bay */}
          {BENCH_BAYS.includes(i) && (
            <>
              <RBox r0={R + 0.55} r1={R + 1.1} a={a} w={2.0} y0={0.36} y1={0.46} material={mats.concrete} />
              <RBox r0={R + 0.65} r1={R + 1.0} a={a} w={1.4} y0={0} y1={0.36} material={mats.wall} />
            </>
          )}
        </group>
      ))}

      {/* ---- Piers, ribs, signboards ---- */}
      {piers.map((a, i) => (
        <group key={i}>
          <RBox r0={R - SHOP_D} r1={R + PIER.out} a={a} w={PIER.w} y0={0} y1={H} material={mats.brick} />
          <mesh geometry={geo.rib} material={mats.concrete} position={polar(R + PIER.out, a)} rotation={[0, -a, 0]} />
          {SIGN_PIERS.includes(i) && (
            <group position={polar(R + PIER.out + 0.75, a, 3.25)} rotation={[0, -a, 0]}>
              {/* beside the rib (tangential offset), face perpendicular to the shop fronts */}
              <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]} material={mats.signRim}>
                <cylinderGeometry args={[0.5, 0.5, 0.08, 24]} />
              </mesh>
              <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]} material={mats.signFace}>
                <cylinderGeometry args={[0.42, 0.42, 0.1, 24]} />
              </mesh>
              <mesh position={[-0.55, 0, 0.42]} material={mats.signRim}>
                <boxGeometry args={[0.5, 0.05, 0.05]} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* ---- Roof: terracotta deck + grey canopy rim with skylights ---- */}
      <mesh geometry={geo.deck} material={mats.deck} />
      <mesh geometry={geo.canopy} material={mats.canopy} />

      {/* ---- Drive-up COS Market kiosk pads ---- */}
      {KIOSKS.map(({ bay, id }) => {
        const a = bays[bay]
        const active = activeZone === id
        const borderMat = active ? mats.kioskBorderActive : mats.kioskBorderIdle
        const { depth, width, line } = KIOSK_PAD
        return (
          <group key={id} position={polar(KIOSK_R, a, Y.paving + 0.004)} rotation={[0, -a, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.kioskPad}>
              <planeGeometry args={[depth, width]} />
            </mesh>
            {[
              [depth / 2 - line / 2, 0, line, width],
              [-depth / 2 + line / 2, 0, line, width],
              [0, width / 2 - line / 2, depth, line],
              [0, -width / 2 + line / 2, depth, line],
            ].map(([lx, lz, sx, sz], bi) => (
              <mesh key={bi} rotation={[-Math.PI / 2, 0, 0]} position={[lx, 0.002, lz]} material={borderMat}>
                <planeGeometry args={[sx, sz]} />
              </mesh>
            ))}
            <Suspense fallback={null}>
              <Text
                font={FONT}
                fontSize={0.44}
                letterSpacing={0.08}
                color={active ? '#ffe7a8' : '#ffffff'}
                anchorX="center"
                anchorY="middle"
                rotation={[-Math.PI / 2, 0, Math.PI / 2]}
                position={[0, 0.004, 0]}
              >
                {id}
              </Text>
            </Suspense>
          </group>
        )
      })}

      {/* ---- Fixed colliders: shop fronts, piers (+ rib feet), benches, kiosk sensors ---- */}
      <RigidBody type="fixed" colliders={false}>
        {bays.map((a, i) => (
          <RCollider key={i} r0={R_IN} r1={R} a={a} w={chord(R, half)} y0={0} y1={H} />
        ))}
        {piers.map((a, i) => (
          <RCollider key={i} r0={R - SHOP_D} r1={R + PIER.out + 0.4} a={a} w={PIER.w} y0={0} y1={H} />
        ))}
        {BENCH_BAYS.map((i) => (
          <RCollider key={i} r0={R + 0.55} r1={R + 1.1} a={bays[i]} w={2.0} y0={0} y1={0.46} />
        ))}
        {KIOSKS.map(({ bay, id }) => {
          const a = bays[bay]
          return (
            <CuboidCollider
              key={id}
              sensor
              args={[KIOSK_PAD.depth / 2, 0.6, KIOSK_PAD.width / 2]}
              position={polar(KIOSK_R, a, 0.6)}
              rotation={[0, -a, 0]}
              onIntersectionEnter={(e) => isCart(e) && setActiveCampusZone(id)}
              onIntersectionExit={(e) => isCart(e) && clearActiveCampusZone(id)}
            />
          )
        })}
      </RigidBody>
    </group>
  )
}
