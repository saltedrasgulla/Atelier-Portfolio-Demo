/* EE 305 door handle set (2026-12-30, from Vibhu's sketch): compact rounded backplate, short
   sculpted lever (rose collar → spindle neck → rounded bar) in the upper third, classic keyhole
   with a thin rim in the lower third, two countersunk screws, and a tight painted contact shadow
   on the door behind it. One instance per door face; `side` = +1 room face, -1 corridor face
   (the group is mirrored in z so everything projects away from that face). The lever points to
   the hinge side (-x in the door leaf's hinge coordinates).
   The lever (neck, elbow, bar + its own shadow) sits in a pivot group centred on the spindle axis;
   the parent passes `leverRef` and rotates it about +z: a positive angle drops the free tip towards
   the floor on both faces (the z mirror doesn't touch x / y). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Finish: tweak here
const HANDLE_STYLE = {
  metal: { color: '#dde1e6', metalness: 0.36, roughness: 0.24 }, // bright satin brushed steel: plate + lever
  accent: { color: '#969ca4', metalness: 0.42, roughness: 0.32 }, // deeper satin: collar + screws
  keyhole: { color: '#101113', roughness: 0.95 },
}

// Dimensions (metres)
const PLATE_W = 0.04
const PLATE_H = 0.145
const PLATE_T = 0.005
const PLATE_FILLET = 0.006
const PLATE_BEVEL = 0.002
const PLATE_CY = 1.0 // plate centre height off the floor
const LEVER_Y = PLATE_CY + PLATE_H / 2 - PLATE_H / 6 - 0.002 // upper third
const KEY_Y = PLATE_CY - PLATE_H / 2 + PLATE_H / 3 - 0.0105 // bore centre, lower third
const COLLAR_R = 0.011
const COLLAR_L = 0.006
const NECK_R = 0.0075
const NECK_OUT = 0.036 // spindle projects this far off the plate
const LEVER_L = 0.105
const LEVER_H = 0.013
const LEVER_D = 0.008
const SCREW_R = 0.00125
const SCREW_INSET = 0.0075 // screw centres from the plate's top / bottom edge
const KEY_R = 0.0055
const KEY_SLOT_HW = 0.002
const KEY_SLOT_BOTTOM = -0.016 // slot end below the bore centre
const KEY_RIM = 0.0009

// Static contact-shadow decal round the plate (metres, relative to the plate centre)
const SH_X0 = -0.035
const SH_X1 = 0.035
const SH_Y0 = -0.095
const SH_Y1 = 0.095
const SH_PX_PER_M = 1600
// Lever shadow: its own small decal inside the pivot group, so it tilts with the lever
const LSH_HW = 0.068
const LSH_HH = 0.02
const LSH_DROP = 0.018 // below the lever (light from above)

function roundedRect(w, h, r) {
  const s = new THREE.Shape()
  const x0 = -w / 2
  const y0 = -h / 2
  s.moveTo(x0 + r, y0)
  s.lineTo(x0 + w - r, y0)
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r)
  s.lineTo(x0 + w, y0 + h - r)
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h)
  s.lineTo(x0 + r, y0 + h)
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r)
  s.lineTo(x0, y0 + r)
  s.quadraticCurveTo(x0, y0, x0 + r, y0)
  return s
}

// Keyhole silhouette (round bore + slot below), centred on the bore; `grow` offsets it outward
function keyholePath(path, grow) {
  const r = KEY_R + grow
  const hw = KEY_SLOT_HW + grow
  const yj = -Math.sqrt(r * r - hw * hw) // where the slot meets the bore
  const a = Math.atan2(yj, hw)
  path.moveTo(-hw, KEY_SLOT_BOTTOM - grow)
  path.lineTo(hw, KEY_SLOT_BOTTOM - grow)
  path.lineTo(hw, yj)
  path.absarc(0, 0, r, a, Math.PI - a, false) // up and over the top
  path.lineTo(-hw, KEY_SLOT_BOTTOM - grow)
  return path
}

function makeShadowTexture() {
  const w = Math.round((SH_X1 - SH_X0) * SH_PX_PER_M)
  const h = Math.round((SH_Y1 - SH_Y0) * SH_PX_PER_M)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const X = (x) => (x - SH_X0) * SH_PX_PER_M
  const Y = (y) => (SH_Y1 - y) * SH_PX_PER_M
  const m = (v) => v * SH_PX_PER_M

  // Tight feathered shadow hugging the plate, 2 mm down (light from above), ~8 mm falloff
  ctx.save()
  ctx.shadowColor = 'rgba(12,16,6,0.34)'
  ctx.shadowBlur = m(0.008)
  ctx.shadowOffsetX = 10000
  ctx.shadowOffsetY = m(0.002)
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.roundRect(X(-PLATE_W / 2) - 10000, Y(PLATE_H / 2), m(PLATE_W), m(PLATE_H), m(PLATE_FILLET))
  ctx.fill()
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Softer elongated shadow on the paint under the lever arm (centred on the canvas)
function makeLeverShadowTexture() {
  const m = (v) => v * SH_PX_PER_M
  const c = document.createElement('canvas')
  c.width = Math.round(m(LSH_HW * 2))
  c.height = Math.round(m(LSH_HH * 2))
  const ctx = c.getContext('2d')
  ctx.save()
  ctx.translate(c.width / 2, c.height / 2)
  ctx.scale(1, 0.22)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, m(LEVER_L * 0.62))
  g.addColorStop(0, 'rgba(12,16,6,0.20)')
  g.addColorStop(1, 'rgba(12,16,6,0)')
  ctx.fillStyle = g
  ctx.fillRect(-m(LEVER_L), -m(LEVER_L), m(LEVER_L * 2), m(LEVER_L * 2))
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function DoorHandle({ x, faceZ, side, leverRef }) {
  const res = useMemo(() => {
    const b = PLATE_BEVEL
    const plateRaw = new THREE.ExtrudeGeometry(roundedRect(PLATE_W - b * 2, PLATE_H - b * 2, PLATE_FILLET - b), {
      depth: PLATE_T - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 4,
      curveSegments: 6,
    })
    const plate = toCreasedNormals(plateRaw, Math.PI / 4)
    plateRaw.dispose()

    const rimShape = keyholePath(new THREE.Shape(), KEY_RIM)
    rimShape.holes.push(keyholePath(new THREE.Path(), 0))
    const geo = {
      plate,
      keyRim: new THREE.ExtrudeGeometry(rimShape, { depth: 0.001, bevelEnabled: false, curveSegments: 16 }),
      keyFill: new THREE.ShapeGeometry(keyholePath(new THREE.Shape(), 0), 16),
      collar: new THREE.CylinderGeometry(COLLAR_R, COLLAR_R, COLLAR_L, 28).rotateX(Math.PI / 2),
      neck: new THREE.CylinderGeometry(NECK_R, NECK_R, NECK_OUT - COLLAR_L, 20).rotateX(Math.PI / 2),
      elbow: new THREE.SphereGeometry(NECK_R, 20, 12),
      screw: new THREE.CylinderGeometry(SCREW_R, SCREW_R * 0.8, 0.0006, 14).rotateX(Math.PI / 2),
      screwSlot: new THREE.BoxGeometry(SCREW_R * 1.7, 0.0004, 0.0003),
      shadow: new THREE.PlaneGeometry(SH_X1 - SH_X0, SH_Y1 - SH_Y0),
      leverShadow: new THREE.PlaneGeometry(LSH_HW * 2, LSH_HH * 2),
    }
    const shadowTex = makeShadowTexture()
    const leverShadowTex = makeLeverShadowTexture()
    const decal = {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }
    const mat = {
      metal: new THREE.MeshStandardMaterial(HANDLE_STYLE.metal),
      accent: new THREE.MeshStandardMaterial(HANDLE_STYLE.accent),
      keyhole: new THREE.MeshStandardMaterial(HANDLE_STYLE.keyhole),
      shadow: new THREE.MeshBasicMaterial({ map: shadowTex, ...decal }),
      leverShadow: new THREE.MeshBasicMaterial({ map: leverShadowTex, ...decal }),
    }
    return { geo, mat, textures: [shadowTex, leverShadowTex] }
  }, [])

  useEffect(
    () => () => {
      Object.values(res.geo).forEach((g) => g.dispose())
      Object.values(res.mat).forEach((m) => m.dispose())
      res.textures.forEach((t) => t.dispose())
    },
    [res]
  )

  const { geo, mat } = res
  const plateFront = PLATE_T
  const leverZ = plateFront + NECK_OUT - LEVER_D / 2
  const screwYs = [PLATE_H / 2 - SCREW_INSET, -PLATE_H / 2 + SCREW_INSET]

  return (
    // Local: origin = plate centre on the door face, +z = away from the face
    <group position={[x, PLATE_CY, faceZ]} scale={[1, 1, side]}>
      {/* Contact shadow on the paint, 0.6 mm off the leaf */}
      <mesh geometry={geo.shadow} material={mat.shadow} position={[(SH_X0 + SH_X1) / 2, (SH_Y0 + SH_Y1) / 2, 0.0006]} />

      {/* Backplate: rounded corners + rounded rim */}
      <mesh geometry={geo.plate} material={mat.metal} position={[0, 0, PLATE_BEVEL]} castShadow receiveShadow />

      {/* Countersunk screws, top and bottom */}
      {screwYs.map((y) => (
        <group key={y} position={[0, y, plateFront + 0.0002]}>
          <mesh geometry={geo.screw} material={mat.accent} castShadow receiveShadow />
          <mesh geometry={geo.screwSlot} material={mat.keyhole} position={[0, 0, 0.0004]} />
        </group>
      ))}

      {/* Static rose collar round the spindle */}
      <mesh geometry={geo.collar} material={mat.accent} position={[0, LEVER_Y - PLATE_CY, plateFront + COLLAR_L / 2]} castShadow receiveShadow />

      {/* Lever pivot: origin on the spindle axis; spindle neck → rounded elbow → rounded bar towards the hinge */}
      <group ref={leverRef} position={[0, LEVER_Y - PLATE_CY, 0]}>
        <mesh geometry={geo.leverShadow} material={mat.leverShadow} position={[-LEVER_L / 2 + NECK_R, -LSH_DROP, 0.0006]} />
        <mesh
          geometry={geo.neck}
          material={mat.metal}
          position={[0, 0, plateFront + COLLAR_L + (NECK_OUT - COLLAR_L) / 2 - LEVER_D / 2]}
          castShadow
          receiveShadow
        />
        <mesh geometry={geo.elbow} material={mat.metal} position={[0, 0, leverZ]} castShadow receiveShadow />
        <RoundedBox
          args={[LEVER_L, LEVER_H, LEVER_D]}
          radius={0.0038}
          smoothness={4}
          position={[-LEVER_L / 2 + NECK_R, 0, leverZ]}
          material={mat.metal}
          castShadow
          receiveShadow
        />
      </group>

      {/* Keyhole: thin metal rim 1 mm proud, deep black silhouette inside it */}
      <group position={[0, KEY_Y - PLATE_CY, plateFront]}>
        <mesh geometry={geo.keyRim} material={mat.metal} castShadow receiveShadow />
        <mesh geometry={geo.keyFill} material={mat.keyhole} position={[0, 0, 0.0005]} />
      </group>
    </group>
  )
}
