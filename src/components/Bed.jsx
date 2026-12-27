/* Single bed along the wall opposite the desk, head in the Window-Wall corner, foot ~79 cm from the almirah doors (was against the almirah; Vibhu's sketch):
   two parts — the base (200 × 90 laminate box on a plinth 3 cm smaller on every side)
   and the mattress on top, dressed in a fitted slate-blue sheet (BedSheet.jsx, 2026-12-27). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { BED } from './furnitureConfig'
import { makeWoodTexture } from './woodTexture'
import BedSheet from './BedSheet'

const { plinthH, plinthInset, baseTop, mattressT, x0, x1, z0, z1 } = BED
const CX = (x0 + x1) / 2
const CZ = (z0 + z1) / 2
const W = x1 - x0
const L = z1 - z0

const MATTRESS_INSET = 0.01

export default function Bed() {
  const woodTex = useMemo(() => makeWoodTexture({ vertical: false, seed: 47 }), [])
  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTex, emissiveMap: woodTex, emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.65 }), [woodTex])
  useEffect(
    () => () => {
      woodTex.dispose()
      woodMat.dispose()
    },
    [woodTex, woodMat]
  )

  return (
    <group>
      {/* ---------- Base ---------- */}
      {/* Plinth: 3 cm in from every side */}
      <mesh position={[CX, plinthH / 2, CZ]} receiveShadow>
        <boxGeometry args={[W - 2 * plinthInset, plinthH, L - 2 * plinthInset]} />
        <meshStandardMaterial color="#8f7559" roughness={0.75} />
      </mesh>
      {/* Bed box */}
      <mesh position={[CX, (plinthH + baseTop) / 2, CZ]} material={woodMat} castShadow receiveShadow>
        <boxGeometry args={[W, baseTop - plinthH, L]} />
      </mesh>

      {/* ---------- Mattress, dressed in the fitted bedsheet (the sheet is its visible surface;
          was a plain dark-taupe rounded box) ---------- */}
      <BedSheet size={[W - 2 * MATTRESS_INSET, mattressT, L - 2 * MATTRESS_INSET]} position={[CX, baseTop + mattressT / 2, CZ]} />
    </group>
  )
}
