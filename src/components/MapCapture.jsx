import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import * as THREE from 'three'
import { GROUND, RED_STRIP, ROADS } from '../data/campusLayout'
import { ENABLE_CAMPUS_ATMOSPHERE } from '../data/dayCycleConfig'

/* DEV ONLY (App.jsx lazy-loads it only under `npm run dev`): renders the real campus straight
   down into public/map/campus-map.webp + campus-map.json for the campus map (CampusMap.jsx).

   Run again whenever the campus changes:
     1. npm run dev, open the site and step OUTSIDE (from the room the map comes out darker when the
        main light is off, and the hostel at its indoor size); cart out of the lake
     2. in the browser console:  await captureCampusMap()
        (captureCampusMap({ force: true }) saves even if the bounds look wrong)
   The dev server's save step (vite.config.js, serve only) writes both files into public/map/.

   What it does: shows the hidden outside world, waits for every model / texture to finish
   loading, measures the campus bounds from its visible meshes (cart, dust and anything tagged
   userData.mapHide left out), pads them 5 %, and renders one orthographic frame looking
   straight down (camera.up = (0, 0, -1) → +X right, +Z down) at the same metres-per-pixel on
   both axes, in soft even light. Tree canopies (userData.mapCanopy) that cover a road or path
   are hidden for the shot; the rest stay. Map-only looks: a mesh with userData.mapVeil
   ({ color, opacity }, e.g. the Skywalk ramps) gets a see-through layer of that colour on top;
   everything under a userData.mapSolid group (the library, which fades see-through
   while it hides the cart) is drawn fully opaque. Everything is put back afterwards. */

const OUT_PX = 2048 // long side of the image
const PAD = 0.05 // padding, fraction of the larger side, on every edge
const MAX_BYTES = 500 * 1024
const BG = '#141a24' // beyond the campus edge
const EXPECTED = { minX: GROUND.x0, maxX: GROUND.x1, minZ: GROUND.z0, maxZ: GROUND.z1 }
const TOLERANCE = 3 // metres: measured bounds further than this from the ground's edge → investigate

// Roads + paths a canopy must not hide (XZ rectangles)
const CLEAR_AREAS = [
  ...Object.values(ROADS),
  { x0: RED_STRIP.x0, x1: RED_STRIP.redRoad.x1, z0: RED_STRIP.redRoad.z0, z1: RED_STRIP.redRoad.z1 },
  { x0: RED_STRIP.x0, x1: RED_STRIP.walkway.x1, z0: RED_STRIP.walkway.z0, z1: RED_STRIP.verge.z1 },
]
const overlapsClearArea = (box) =>
  CLEAR_AREAS.some((r) => box.max.x > r.x0 && box.min.x < r.x1 && box.max.z > r.z0 && box.min.z < r.z1)

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()))

async function waitForAssets() {
  // drei's loader progress covers every THREE.LoadingManager load (textures, fonts, models)
  for (let i = 0; i < 600; i++) {
    const p = useProgress.getState()
    if (!p.active && p.loaded >= p.total) break
    await new Promise((r) => setTimeout(r, 50))
  }
  for (let i = 0; i < 4; i++) await nextFrame()
}

// World-space box of every visible mesh under root, skipping hidden branches
function measure(root, culprits) {
  const box = new THREE.Box3()
  const tmp = new THREE.Box3()
  root.traverseVisible((o) => {
    if (!o.isMesh || o.userData.mapHide) return
    if (o.isInstancedMesh) {
      o.computeBoundingBox()
      tmp.copy(o.boundingBox).applyMatrix4(o.matrixWorld)
    } else {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
    }
    if (tmp.isEmpty()) return
    box.union(tmp)
    const far =
      tmp.min.x < EXPECTED.minX - TOLERANCE ||
      tmp.max.x > EXPECTED.maxX + TOLERANCE ||
      tmp.min.z < EXPECTED.minZ - TOLERANCE ||
      tmp.max.z > EXPECTED.maxZ + TOLERANCE
    if (far) culprits.push({ name: o.name || o.parent?.name || o.type, box: tmp.clone() })
  })
  return box
}

export default function MapCapture() {
  const { gl, scene, set } = useThree()

  useEffect(() => {
    window.captureCampusMap = async ({ force = false } = {}) => {
      const world = scene.getObjectByName('exteriorWorld')
      if (!world) throw new Error('exteriorWorld group not found')
      const restore = []
      const hide = (o) => {
        if (!o || !o.visible) return
        restore.push([o, true])
        o.visible = false
      }
      set({ frameloop: 'never' }) // nothing else renders while we stage the shot
      const prevWorldVis = world.visible
      const prevBg = scene.background
      const prevFog = scene.fog
      const prevDpr = gl.getPixelRatio()
      const prevSize = gl.getSize(new THREE.Vector2())
      const lights = []
      const undo = [] // map-only material changes, reverted in `finally`
      try {
        world.visible = true
        world.updateMatrixWorld(true)
        await waitForAssets()

        // Leave out the cart, its dust and anything tagged mapHide; canopies over roads / paths
        hide(scene.getObjectByName('golfCart'))
        hide(scene.getObjectByName('cartDust'))
        const hiddenCanopies = []
        scene.traverse((o) => {
          if (o.userData.mapHide) hide(o)
          if (o.userData.mapCanopy && o.visible && overlapsClearArea(new THREE.Box3().setFromObject(o))) {
            hide(o)
            hiddenCanopies.push(o.parent?.position.toArray().map((n) => +n.toFixed(1)))
          }
        })
        // Map-only looks: coloured layers (mapVeil), fade-able buildings fully opaque (mapSolid)
        const veiled = []
        scene.traverse((o) => {
          if (o.isMesh && o.userData.mapVeil) veiled.push(o)
          if (o.userData.mapSolid) {
            o.traverse((m) => {
              if (!m.isMesh) return
              const { opacity, depthWrite } = m.material
              m.material.opacity = 1
              m.material.depthWrite = true
              undo.push(() => Object.assign(m.material, { opacity, depthWrite }))
            })
          }
        })
        veiled.forEach((o) => {
          const veil = new THREE.Mesh(
            o.geometry,
            new THREE.MeshBasicMaterial({ ...o.userData.mapVeil, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
          )
          o.add(veil)
          undo.push(() => {
            o.remove(veil)
            veil.material.dispose()
          })
        })
        world.updateMatrixWorld(true)

        // Bounds from the campus itself
        const culprits = []
        const raw = measure(world, culprits)
        const off = {
          minX: raw.min.x - EXPECTED.minX,
          maxX: raw.max.x - EXPECTED.maxX,
          minZ: raw.min.z - EXPECTED.minZ,
          maxZ: raw.max.z - EXPECTED.maxZ,
        }
        const tooFar = Object.values(off).some((d) => Math.abs(d) > TOLERANCE)
        console.log('[map] measured', raw.min.toArray(), raw.max.toArray(), 'vs ground edge, off by', off)
        if (tooFar) {
          console.warn('[map] bounds differ from the ground edge by more than', TOLERANCE, 'm. Objects outside:', culprits)
          if (!force) throw new Error('bounds look wrong (see culprits above); fix them or pass { force: true }')
        }

        // 5 % padding, then the same metres-per-pixel on both axes
        const w0 = raw.max.x - raw.min.x
        const d0 = raw.max.z - raw.min.z
        const pad = Math.max(w0, d0) * PAD
        const w = w0 + 2 * pad
        const d = d0 + 2 * pad
        const pxW = w >= d ? OUT_PX : Math.round((OUT_PX * w) / d)
        const pxH = w >= d ? Math.round((OUT_PX * d) / w) : OUT_PX
        const mPerPx = w >= d ? w / OUT_PX : d / OUT_PX
        const cx = (raw.min.x + raw.max.x) / 2
        const cz = (raw.min.z + raw.max.z) / 2
        const halfW = (pxW * mPerPx) / 2
        const halfD = (pxH * mPerPx) / 2
        const bounds = {
          minX: +(cx - halfW).toFixed(4),
          maxX: +(cx + halfW).toFixed(4),
          minZ: +(cz - halfD).toFixed(4),
          maxZ: +(cz + halfD).toFixed(4),
          width: pxW,
          height: pxH,
          metresPerPixel: +mPerPx.toFixed(5),
          capturedAt: new Date().toISOString(),
        }

        // Straight-down orthographic camera: +X right, +Z down
        const cam = new THREE.OrthographicCamera(-halfW, halfW, halfD, -halfD, 1, 400)
        cam.position.set(cx, 200, cz)
        cam.up.set(0, 0, -1)
        cam.lookAt(cx, 0, cz)
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()

        // Soft, even light for the shot, whatever the time of day is out there: the campus's sky and sun
        // are hidden (CampusAtmosphere is mapHide) and its fog off, the old flat campus light stands in
        scene.fog = null
        lights.push(new THREE.HemisphereLight('#ffffff', '#c9d4b8', 0.9))
        if (ENABLE_CAMPUS_ATMOSPHERE) {
          const fill = new THREE.DirectionalLight('#ffffff', 1.2)
          fill.position.set(6, 8, 5)
          lights.push(new THREE.AmbientLight('#ffffff', 0.35), fill)
        }
        scene.add(...lights)
        scene.background = new THREE.Color(BG)

        gl.setPixelRatio(1)
        gl.setSize(pxW, pxH, false)
        gl.compile(scene, cam)
        let quality = 0.86
        let dataUrl
        for (;;) {
          gl.render(scene, cam)
          dataUrl = gl.domElement.toDataURL('image/webp', quality) // read straight after render
          const bytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4)
          if (bytes <= MAX_BYTES || quality <= 0.5) {
            console.log('[map] webp', pxW, '×', pxH, 'quality', quality.toFixed(2), Math.round(bytes / 1024), 'KB')
            break
          }
          quality -= 0.06
        }

        const res = await fetch('/__campus-map', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: dataUrl.split(',')[1], bounds }),
        })
        if (!res.ok) throw new Error(`save failed: ${res.status} ${await res.text()}`)
        console.log('[map] saved public/map/campus-map.webp + campus-map.json', bounds, 'canopies hidden at', hiddenCanopies)
        return { bounds, hiddenCanopies, measured: { min: raw.min.toArray(), max: raw.max.toArray() } }
      } finally {
        lights.forEach((l) => scene.remove(l))
        undo.forEach((fn) => fn())
        restore.forEach(([o, v]) => (o.visible = v))
        world.visible = prevWorldVis
        scene.background = prevBg
        scene.fog = prevFog
        gl.setPixelRatio(prevDpr)
        gl.setSize(prevSize.x, prevSize.y, false)
        set({ frameloop: 'always' })
      }
    }
    return () => {
      delete window.captureCampusMap
    }
  }, [gl, scene, set])

  return null
}
