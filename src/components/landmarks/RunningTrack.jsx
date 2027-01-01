/* Thapar athletics track + centre football field on the bottom-left lawn (Vibhu's brief, map sketch and
   stadium picture, 2027-01-01). Phase 1: only the ground, lane lines, field and two goals; the racing
   (laps, checkpoints, leaderboard) comes later and reads RUNNING_TRACK_CONFIG.
   - Stadium oval, long axis north–south: two straights along Z + two half circles. Every edge is the
     same shape at another radius `r`: x = ±r on the straights, r from the bend centres on the bends.
     From the inside out: mown field · thin white line · lanes · pale apron
     (no apron inside: Vibhu's stadium picture).
   - Flat on the campus height layers (Y), no lips: the ground collider carries the cart. The only
     colliders are the goals (posts, sides, back net); you can drive into a goal from the front.
   - Surfaces glow faintly in their own colour (GLOW), or the dim campus light turns them muddy. */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { LAWNS, Y } from '../../data/campusLayout'
import { seeded } from './stoneCladding'
import { makeTrackSurface, PAINT_METRES } from './trackSurface'

// Rubber-crumb (EPDM) surface + the sprayed, slightly worn lane lines; drawn in trackSurface.js
const TRACK_SURFACE_CONFIG = {
  baseColor: '#C7686B', // the track's average shade, whatever the crumbs below are
  epdmGranuleShades: [
    '#B85A5E', // slightly deeper crumb
    '#C7686B', // core terracotta-pink crumb
    '#D47679', // sun-bleached lighter crumb
    '#BC6563', // warm dusty-clay crumb
    '#D98B86', // pale dust fleck (sparse)
  ],
  dustTintColor: '#D6B7A8', // faint warm veil in scattered patches
  epdmTileWorldMeters: 2.2, // one 512 px grain tile
  trackBumpScale: 0.3, // 0.014 (the brief) can't be seen: three.js measures this on screen, not in metres
  trackRoughness: 0.93,

  linePaintColor: '#F1EFE9', // chalky off-white
  lineBaseOpacity: 0.9,
  lineWornMinOpacity: 0.48, // scuffed stretches
  lineEdgeGranuleSpeckle: 0.25, // crumbs showing through along the edges
}

const PLOT = LAWNS[0] // bottom-left lawn: west of the west road, south of the main E–W road
const SCALE = 1.3 // everything below × this, goals and lines too (Vibhu, 2027-01-01)
const WIDTH = 58.8 * SCALE // whole oval across, apron included (55 in Vibhu's sketch + lanes 7 and 8 on the outside)
const STRAIGHT = 33.6 * SCALE // along Z (21.95 looked too round, Vibhu); the whole oval is STRAIGHT + WIDTH long, centred on the lawn
const LANES = { count: 8, width: 0.95 * SCALE } // 8 like the stadium picture (the brief said 6)
const APRON = 0.45 * SCALE // pale band, round the outside only (0.8 was too wide)
const TRACK_INNER = WIDTH / 2 - APRON - LANES.count * LANES.width

// One object for the track, the campus map's marker and the coming race (world metres)
// eslint-disable-next-line react-refresh/only-export-components
export const RUNNING_TRACK_CONFIG = {
  center: [(PLOT.x0 + PLOT.x1) / 2, (PLOT.z0 + PLOT.z1) / 2], // [x, z]
  straightLength: STRAIGHT, // along Z
  infieldHalfWidth: TRACK_INNER, // radius of lane 1's inner line; lane i's middle = this + (i - 0.5) × laneWidth
  laneCount: LANES.count,
  laneWidth: LANES.width,
  trackOuterRadius: TRACK_INNER + LANES.count * LANES.width,
  apronWidth: APRON,

  curbColor: '#E4E3DD',
  infieldGrassLight: '#76AC64',
  infieldGrassDark: '#6B9F5A',
  goalPostColor: '#F4F5F2',
  goalNetColor: '#E8ECEA',
}
const T = RUNNING_TRACK_CONFIG
const [CX, CZ] = T.center
const HALF_S = T.straightLength / 2
const GLOW = 0.4
const LINE_W = 0.09 * SCALE
const TRACK_TILE = TRACK_SURFACE_CONFIG.epdmTileWorldMeters
const MOW = 4.5 * SCALE // width of one mown band
const GOAL = { w: 5.5 * SCALE, h: 2.2 * SCALE, depth: 1.7 * SCALE, topDepth: 0.7 * SCALE, post: 0.065 * SCALE, inset: 8 * SCALE } // inset = goal line, in from the field's end

/* ---------------- Geometry ---------------- */

// The oval at radius r, counter-clockwise from the east straight's south end: [x, z] points
const BEND_SEGS = 56
function oval(r) {
  const pts = []
  for (const [cz, a0] of [[CZ - HALF_S, 0], [CZ + HALF_S, Math.PI]]) {
    for (let i = 0; i <= BEND_SEGS; i++) {
      const a = a0 - (Math.PI * i) / BEND_SEGS // north bend east → west, then south bend west → east
      pts.push([CX + r * Math.cos(a), cz + r * Math.sin(a)])
    }
  }
  return pts
}

function flatGeometry(positions, index, tileX, tileZ) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions.flat(), 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(positions.flatMap(() => [0, 1, 0]), 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(positions.flatMap(([x, , z]) => [(x - CX) / tileX, (z - CZ) / tileZ]), 2))
  geo.setIndex(index)
  return geo
}

// Closed flat band between two radii, facing up
function ring(r0, r1, y) {
  const a = oval(r0)
  const b = oval(r1)
  const n = a.length
  const pos = [...a, ...b].map(([x, z]) => [x, y, z])
  const idx = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    idx.push(i, n + i, j, j, n + i, n + j)
  }
  return flatGeometry(pos, idx, TRACK_TILE, TRACK_TILE)
}

// One lane line: a ring whose UVs run along it (whole stretches of paint, so it closes without a seam;
// `shift` = where on the paint it starts), plus the track's own UVs as the second set
function paintedRing(r0, r1, y, shift) {
  const a = oval(r0)
  const b = oval(r1)
  const n = a.length
  const at = [0]
  for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(a[i % n][0] - a[i - 1][0], a[i % n][1] - a[i - 1][1]))
  const repeats = Math.round(at[n] / PAINT_METRES)
  const pos = []
  const along = []
  const idx = []
  for (let i = 0; i <= n; i++) {
    for (const [v, pts] of [[0, a], [1, b]]) {
      pos.push([pts[i % n][0], y, pts[i % n][1]])
      along.push((at[i] / at[n]) * repeats + shift, v)
    }
    if (i < n) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3)
  }
  const geo = flatGeometry(pos, idx, TRACK_TILE, TRACK_TILE)
  geo.setAttribute('uv1', geo.attributes.uv)
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(along, 2))
  return geo
}

// The filled oval (convex: a fan from the centre)
function field(r, y) {
  const pts = oval(r)
  const idx = pts.flatMap((_, i) => [0, i + 1, ((i + 1) % pts.length) + 1])
  return flatGeometry([[CX, y, CZ], ...pts.map(([x, z]) => [x, y, z])], idx, 2 * MOW, 2 * MOW)
}

function merge(parts) {
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

// A goal in its own space: goal line on z = 0, mouth facing +z, net behind it (-z)
function goalGeometry() {
  const { w, h, depth, topDepth, post } = GOAL
  const x = w / 2
  const bar = (a, b, r = post) => {
    const from = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(from)
    const g = new THREE.CylinderGeometry(r, r, dir.length(), 10)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()))
    return g.translate(...from.addScaledVector(dir, 0.5).toArray())
  }
  const thin = 0.035
  const frame = [bar([-x - post, h, 0], [x + post, h, 0]), bar([-x, 0.06, -depth], [x, 0.06, -depth], thin), bar([-x, h, -topDepth], [x, h, -topDepth], thin)]
  for (const s of [-x, x]) {
    frame.push(bar([s, 0, 0], [s, h, 0]), bar([s, 0.06, 0], [s, 0.06, -depth], thin), bar([s, h, 0], [s, h, -topDepth], thin), bar([s, h, -topDepth], [s, 0.06, -depth], thin))
  }
  // Net panels as quads, UVs in metres (one texture tile = 1 m)
  const panel = (pts, uvs) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.computeVertexNormals()
    return g
  }
  const slope = Math.hypot(h, depth - topDepth)
  const net = [
    panel([[-x, 0, -depth], [x, 0, -depth], [x, h, -topDepth], [-x, h, -topDepth]], [[0, 0], [w, 0], [w, slope], [0, slope]]),
    panel([[-x, h, -topDepth], [x, h, -topDepth], [x, h, 0], [-x, h, 0]], [[0, 0], [w, 0], [w, topDepth], [0, topDepth]]),
    ...[-x, x].map((s) => panel([[s, 0, 0], [s, 0, -depth], [s, h, -topDepth], [s, h, 0]], [[0, 0], [depth, 0], [topDepth, h], [0, h]])),
  ]
  return { frame: merge(frame), net: merge(net) }
}

/* ---------------- Textures ---------------- */

function canvasTexture(size, draw) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 16
  return t
}

// Two mown bands (across the field, along X), short blades
function makeFieldTexture() {
  const rand = seeded(90)
  return canvasTexture(1024, (g, S) => {
    g.fillStyle = T.infieldGrassLight
    g.fillRect(0, 0, S, S / 2)
    g.fillStyle = T.infieldGrassDark
    g.fillRect(0, S / 2, S, S / 2)
    for (let i = 0; i < 22000; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(45, 90, 35, 0.12)' : 'rgba(190, 225, 160, 0.12)'
      g.fillRect(rand() * S, rand() * S, 1.5, 2 + rand() * 5)
    }
  })
}

// 1 m of net: 12.5 cm mesh, see-through between the cords
function makeNetTexture() {
  return canvasTexture(256, (g, S) => {
    g.strokeStyle = T.goalNetColor
    g.lineWidth = 5
    for (let i = 0; i <= 8; i++) {
      const p = (i * S) / 8
      g.beginPath()
      g.moveTo(p, 0)
      g.lineTo(p, S)
      g.moveTo(0, p)
      g.lineTo(S, p)
      g.stroke()
    }
  })
}

/* ---------------- Goals: places + colliders ---------------- */

const FIELD_R = T.infieldHalfWidth // the grass runs right up to lane 1's line
const GOAL_Z = HALF_S + FIELD_R - GOAL.inset // goal lines, from the centre
const GOALS = [
  { position: [CX, Y.paving, CZ - GOAL_Z], yaw: 0 }, // north goal, facing south
  { position: [CX, Y.paving, CZ + GOAL_Z], yaw: Math.PI },
]
const GOAL_BOXES = [
  { args: [GOAL.w / 2, GOAL.h / 2, 0.1], position: [0, GOAL.h / 2, -GOAL.depth + 0.1] }, // back net
  ...[-1, 1].map((s) => ({ args: [0.07, GOAL.h / 2, GOAL.depth / 2], position: [(s * GOAL.w) / 2, GOAL.h / 2, -GOAL.depth / 2] })), // post + side net
]

export default function RunningTrack() {
  const p = useMemo(() => {
    const inner = T.infieldHalfWidth
    const outer = T.trackOuterRadius
    const surface = makeTrackSurface(TRACK_SURFACE_CONFIG, GLOW)
    const tex = { ...surface.tex, field: makeFieldTexture(), net: makeNetTexture() }
    const mapped = (map) => ({ color: '#ffffff', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: GLOW })
    const plain = (hex) => ({ color: hex, emissive: hex, emissiveIntensity: GLOW })
    const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...props })
    const goal = goalGeometry()
    return {
      tex,
      geo: {
        field: field(FIELD_R, Y.paving),
        apron: ring(outer, outer + APRON, Y.paving),
        track: ring(inner, outer, Y.paving),
        // lines on both edges + between the lanes
        lines: merge(
          Array.from({ length: T.laneCount + 1 }, (_, i) => {
            const r = inner + i * T.laneWidth
            // (the two edge lines lap 3 cm over the grass / apron: no sliver of track beside them)
            const from = i === 0 ? r - 0.03 : i === T.laneCount ? r + 0.03 - LINE_W : r - LINE_W / 2
            return paintedRing(from, from + LINE_W, Y.road, i * 0.37)
          })
        ),
        frame: goal.frame,
        net: goal.net,
      },
      mat: {
        field: std(mapped(tex.field)),
        apron: std(plain(T.curbColor)),
        ...surface.mat,
        post: std({ ...plain(T.goalPostColor), roughness: 0.5 }),
        net: std({ ...mapped(tex.net), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
      },
    }
  }, [])
  useEffect(() => () => [p.geo, p.mat, p.tex].flatMap((o) => Object.values(o)).forEach((x) => x.dispose()), [p])

  return (
    <group name="runningTrack">
      <mesh geometry={p.geo.field} material={p.mat.field} />
      <mesh geometry={p.geo.apron} material={p.mat.apron} />
      <mesh geometry={p.geo.track} material={p.mat.track} />
      {/* before the other see-through things (checkpoint curtains, drawn shadows), which stand over it */}
      <mesh geometry={p.geo.lines} material={p.mat.line} renderOrder={-1} />
      {GOALS.map(({ position, yaw }) => (
        <RigidBody key={yaw} type="fixed" colliders={false} position={position} rotation={[0, yaw, 0]}>
          <mesh geometry={p.geo.frame} material={p.mat.post} />
          <mesh geometry={p.geo.net} material={p.mat.net} />
          {GOAL_BOXES.map((b, i) => (
            <CuboidCollider key={i} {...b} />
          ))}
        </RigidBody>
      ))}
    </group>
  )
}
