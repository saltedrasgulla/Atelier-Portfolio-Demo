/* "Skeletons in the closet?" — Vibhu's Blender-posed skeleton sitting on the almirah's drawer
   (2026-12-30; replaced the procedural one the same day). `public/models/skeleton_shaded.glb`:
   Draco, 9,845 triangles, its own material `SkeletonShadedMat` with a baked 1024 px colour texture
   (WebP: crevice shading, dark eye sockets — never override it), no skins / animations, 0.58 m tall
   seated, feet + pelvis on y = 0, midline on x = 0, facing +Z. Same nodes, joint origins and size as
   the plain `skeleton.glb` it replaced (still in public/models/). Node tree: SkeletonRoot → Body,
   Head (Cranium, Jaw), RightUpperArm → RightForearm → RightHand. Every rest rotation is identity, but the moving nodes'
   rest transforms are snapshot on mount anyway, so nothing drifts.

   Sits side-on against a side board (Almirah turns + mirrors it). Seen once one door opens, but it
   sits still, looking at the side wall, until BOTH doors are fully open — then, after a beat (time
   to take it in), the head turns to the camera and follows it with a curious tilt, the right arm
   comes up and waves hello, and the jaw gasps, then its rami stretch like rubber and the lower jaw shoots way down
   (springy), still hinged to the skull by two long bones, hangs, and snaps back up (bone clacks); the
   butterfly on the skull flutters off and lands. Click it to replay + a line from Leo / Mr. Koal.
   Hidden while both doors are shut. */

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { playBoneClack } from '../utils/sfx'

const MODEL = '/models/skeleton_shaded.glb'
const DRACO = '/draco/' // three's own decoder, self-hosted (drei would fetch it from Google's CDN)

const SKELETON_ANIM = {
  // Pre-verified collision-free Blender rotations (radians, XYZ order). Applied as three.js Euler
  // 'XYZ' on the nodes (on top of the rest pose) — read as Blender Z-up angles instead, the
  // waving forearm would point ~40° backwards.
  headTiltZ: -0.17,
  armRaisedEuler: [-1.32, -0.83, -0.88],
  forearmWaveA: [-0.54, 0.11, -0.2],
  forearmWaveB: [0.24, -0.32, -0.12],
  handFlickAmp: 0.14,

  waveSpeed: 6.5, // rad/s
  jawNormalOpenX: 0.38, // the gasp (positive X opens the mouth)

  // It sits side-on (Almirah turns + mirrors it, 2026-12-30): until it notices you the head looks
  // along its body at the side wall, then turns to the camera
  headIdleYaw: 0.5, // rad, model frame: + = away from the room
  headYawMax: 1.15, // rad, how far it may turn to follow the camera (the close-up needs ~0.9)
  // Side-on, the Blender wave points straight at the camera with the hand over the face; on top of
  // it (all at the shoulder, model frame):
  waveLift: 0.85, // rad, raised higher (about the forward axis): the hand comes up beside the skull
  waveYaw: 0.45, // rad, swung forward round the vertical
  waveTwist: 0.35, // rad, upper arm rolled about its own length, so the forearm swings across the view
  waveSwing: [0.85, 1.45], // the forearm swings along the A → B arc between these (1 = B, past it
  // carries on), clear of the skull and of the side board
  waveMidLift: 0, // the arm goes up via this lift (hand out to the side at chest height) — straight
  // up from the knee, the hand would sweep across the face

  // Timeline, in seconds after BOTH doors are fully open (Vibhu: wave ~1 s after, so you see it first)
  headAt: 0.5, // the head lifts, tilts and starts following the camera
  wave: [1.0, 1.5, 3.4, 3.9], // arm starts up / fully up / starts down / back at rest
  jawGasp: [1.5, 1.7], // mouth opens to jawNormalOpenX
  jawStretchAt: 1.9, // the rami stretch and the lower jaw shoots down
  jawHang: 1.6, // hangs there (incl. the springy overshoot)…
  jawSnap: 0.14, // …then snaps back up
  flutter: [1.9, 3.4], // the butterfly takes off, startled by the jaw
  replayLead: 0.7, // a click starts the timeline this far in (the wave begins 0.3 s after the click)

  // Stretchy jaw (Vibhu's picture: hugely long, still hanging off the upper jaw by a bone each side)
  jawStretch: 0.02, // m the lower jaw drops (0.11 → 0.07 → 0.04 → 0.02, Vibhu)
  jawStretchOpenX: 0.3, // mouth angle while stretched
  jawBoing: [6, 14], // spring damping (1/s) + frequency (rad/s): ~26 % overshoot, settles in ~0.8 s
}

const X_AXIS = new THREE.Vector3(1, 0, 0)
const Y_AXIS = new THREE.Vector3(0, 1, 0)
const Z_AXIS = new THREE.Vector3(0, 0, 1)
const eulerQuat = ([x, y, z]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'))
const Q_FOREARM_A = eulerQuat(SKELETON_ANIM.forearmWaveA).slerp(eulerQuat(SKELETON_ANIM.forearmWaveB), SKELETON_ANIM.waveSwing[0])
const Q_FOREARM_B = eulerQuat(SKELETON_ANIM.forearmWaveA).slerp(eulerQuat(SKELETON_ANIM.forearmWaveB), SKELETON_ANIM.waveSwing[1])
// The raised arm: lift + swing round the shoulder, then the Blender raise, then the roll about the
// upper arm's own length (shoulder → elbow, known once the model is in)
const armRaised = (upperAxis, lift) => {
  const A = SKELETON_ANIM
  return new THREE.Quaternion()
    .setFromAxisAngle(Y_AXIS, A.waveYaw)
    .multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -lift))
    .multiply(eulerQuat(A.armRaisedEuler))
    .multiply(new THREE.Quaternion().setFromAxisAngle(upperAxis, A.waveTwist))
}
// Jaw vertices below this (jaw-local, m) move: the jaw body, teeth and lower rami. The condyles +
// upper rami stay on the hinge, so the triangles across the cut stretch into the two long bones.
const JAW_CUT_Y = -0.012
// The stretch hangs in skeleton coords (down, and forward enough to clear the ribcage) whatever
// the head and the hinge are doing
const JAW_STRETCH_DIR = new THREE.Vector3(0, -0.92, 0.4).normalize()
const BUTTERFLY_SCALE = 0.72 // the butterfly was sized for the old 0.72-scaled skeleton

const smooth = (e0, e1, x) => {
  const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

const boing = (t) => {
  const [k, w] = SKELETON_ANIM.jawBoing
  return 1 - Math.exp(-k * t) * Math.cos(w * t)
}

function makeWingTexture() {
  const W = 128
  const H = 112
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const wing = new Path2D()
  // forewing (top) + hindwing (bottom), body edge on the left
  wing.moveTo(2, 50)
  wing.bezierCurveTo(30, 6, 96, -4, 124, 18)
  wing.bezierCurveTo(118, 40, 92, 52, 60, 58)
  wing.bezierCurveTo(96, 66, 104, 96, 74, 108)
  wing.bezierCurveTo(44, 112, 18, 90, 2, 62)
  wing.closePath()
  ctx.fillStyle = '#1c1612'
  ctx.fill(wing)
  ctx.save()
  ctx.clip(wing)
  ctx.fillStyle = '#f0a33a'
  ctx.scale(0.86, 0.86)
  ctx.translate(6, 8)
  ctx.fill(wing)
  ctx.restore()
  // veins
  ctx.save()
  ctx.clip(wing)
  ctx.strokeStyle = 'rgba(28,22,18,0.85)'
  ctx.lineWidth = 2
  for (const [x, y] of [[110, 20], [96, 40], [70, 50], [80, 96], [50, 100]]) {
    ctx.beginPath()
    ctx.moveTo(4, 56)
    ctx.quadraticCurveTo((x + 4) / 2, (y + 56) / 2 - 6, x, y)
    ctx.stroke()
  }
  // white dots along the dark border
  ctx.fillStyle = '#fff6e6'
  for (const [x, y] of [[116, 22], [108, 32], [100, 40], [84, 102], [70, 106], [58, 104]]) {
    ctx.beginPath()
    ctx.arc(x, y, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Per-frame scratch (module level: reused, never React state)
const tmp = {
  v: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  q2: new THREE.Quaternion(),
  e: new THREE.Euler(),
}

function SkeletonModel({ doorsOpen, doorAnglesRef, fullOpenAngle, position, rotation, scale }) {
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)
  const { scene: source } = useGLTF(MODEL, DRACO)

  const rootRef = useRef()
  const rigRef = useRef(null) // moving nodes + their rest transforms, set once the model is in
  const flyRef = useRef()
  const wingRefs = useRef([])
  const state = useRef({ noticeAt: 0, started: false, closedAt: -Infinity, wasOpen: false, wasBoth: false, replay: false, peaked: true, snapped: true, stretched: false, yaw: SKELETON_ANIM.headIdleYaw, pitch: 0 })

  // Our own copy of the cached glTF scene (its transforms stay the pristine rest pose), with
  // shadows on every mesh. The GLB's own baked material is left exactly as exported.
  const model = useMemo(() => {
    const scene = source.clone(true)
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    scene.updateMatrixWorld(true)
    const head = scene.getObjectByName('Head')
    const cranium = scene.getObjectByName('Cranium')
    const jaw = scene.getObjectByName('Jaw')

    // Butterfly perch: the top of the cranium, in Head coords
    const pos = cranium.geometry.attributes.position
    const perch = new THREE.Vector3(0, -Infinity, 0)
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > perch.y) perch.fromBufferAttribute(pos, i)
    perch.applyMatrix4(cranium.matrix).add(new THREE.Vector3(0, 0.002, 0))

    // Our own copy of the jaw's geometry (the glTF cache keeps the original), with the vertices that
    // move when it stretches. Bounds grown to cover the full stretch (culling, shadows, clicks).
    const jawGeo = jaw.geometry.clone()
    jaw.geometry = jawGeo
    const jp = jawGeo.attributes.position
    const moving = []
    for (let i = 0; i < jp.count; i++) if (jp.getY(i) < JAW_CUT_Y) moving.push(i)
    jawGeo.computeBoundingSphere()
    jawGeo.boundingSphere.radius += SKELETON_ANIM.jawStretch * 1.3
    jawGeo.boundingBox = null
    const jawStretch = { pos: jp, rest: Float32Array.from(jp.array), moving }

    return { scene, head, perch, jawGeo, jawStretch, headPivot: head.getWorldPosition(new THREE.Vector3()) }
  }, [source])

  const fly = useMemo(() => {
    const wingTex = makeWingTexture()
    return {
      wingTex,
      body: new THREE.CylinderGeometry(0.003, 0.002, 0.026, 6).rotateX(Math.PI / 2),
      wing: new THREE.PlaneGeometry(0.04, 0.035).translate(0.02, 0, 0).rotateX(-Math.PI / 2),
      bodyMat: new THREE.MeshStandardMaterial({ color: '#151418', roughness: 0.9 }),
      wingMat: new THREE.MeshStandardMaterial({ map: wingTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ffffff', emissiveMap: wingTex, emissiveIntensity: 0.15 }),
    }
  }, [])

  // Snapshot the moving nodes and their exact rest transforms
  useEffect(() => {
    const { scene } = model
    const node = (name) => scene.getObjectByName(name)
    const rig = {
      head: node('Head'),
      jaw: node('Jaw'),
      upper: node('RightUpperArm'),
      fore: node('RightForearm'),
      hand: node('RightHand'),
    }
    rig.rest = {
      head: rig.head.quaternion.clone(),
      jaw: rig.jaw.quaternion.clone(),
      upper: rig.upper.quaternion.clone(),
      fore: rig.fore.quaternion.clone(),
      hand: rig.hand.quaternion.clone(),
    }
    rig.headPivot = model.headPivot
    rig.jawStretch = model.jawStretch
    const upperAxis = rig.fore.position.clone().normalize()
    rig.armRaised = armRaised(upperAxis, SKELETON_ANIM.waveLift)
    rig.armMid = armRaised(upperAxis, SKELETON_ANIM.waveMidLift)
    rigRef.current = rig
    return () => {
      // put the rest pose back
      rig.head.quaternion.copy(rig.rest.head)
      rig.jaw.quaternion.copy(rig.rest.jaw)
      rig.upper.quaternion.copy(rig.rest.upper)
      rig.fore.quaternion.copy(rig.rest.fore)
      rig.hand.quaternion.copy(rig.rest.hand)
      rigRef.current = null
    }
  }, [model])

  useEffect(() => () => model.jawGeo.dispose(), [model])
  useEffect(() => () => [fly.wingTex, fly.body, fly.wing, fly.bodyMat, fly.wingMat].forEach((x) => x.dispose()), [fly])

  useFrame(({ camera, clock }, rawDelta) => {
    const root = rootRef.current
    const rig = rigRef.current
    if (!root || !rig) return
    const delta = Math.min(rawDelta, 0.05)
    const now = clock.elapsedTime
    const st = state.current
    const A = SKELETON_ANIM
    // The show starts once BOTH doors are fully open (or on a click); until then it sits still
    const angles = doorAnglesRef.current
    const both = doorsOpen && Math.min(angles[-1], angles[1]) > fullOpenAngle - 0.03
    if ((both && !st.wasBoth) || (st.replay && doorsOpen)) {
      st.noticeAt = st.replay ? now - A.replayLead : now
      st.started = true
      st.peaked = false
      st.snapped = false
    }
    st.replay = false
    st.wasBoth = both
    if (!doorsOpen && st.wasOpen) st.closedAt = now
    st.wasOpen = doorsOpen
    root.visible = doorsOpen || now - st.closedAt < 1.4
    if (!root.visible) {
      st.started = false
      return
    }
    const t = st.started ? now - st.noticeAt : -1

    // Head: looks at the side wall, then turns to follow the camera (clamped) with a curious tilt
    let yaw = A.headIdleYaw
    let pitch = 0
    if (doorsOpen && t > A.headAt) {
      tmp.v.copy(camera.position)
      root.worldToLocal(tmp.v).sub(rig.headPivot)
      yaw = THREE.MathUtils.clamp(Math.atan2(tmp.v.x, tmp.v.z), -A.headYawMax, A.headYawMax)
      pitch = THREE.MathUtils.clamp(-Math.atan2(tmp.v.y, Math.hypot(tmp.v.x, tmp.v.z)), -0.4, 0.3)
    }
    st.yaw = THREE.MathUtils.damp(st.yaw, yaw, 5, delta)
    st.pitch = THREE.MathUtils.damp(st.pitch, pitch, 5, delta)
    const tilt = A.headTiltZ * smooth(A.headAt, A.headAt + 0.3, t) * (1 - 0.5 * smooth(A.wave[3], A.wave[3] + 0.6, t))
    rig.head.quaternion.copy(rig.rest.head).multiply(tmp.q.setFromEuler(tmp.e.set(st.pitch, st.yaw, tilt, 'YXZ')))

    // Jaw: a gasp, then the lower jaw shoots down on stretching rami (springy), hangs, snaps back up
    // and the mouth closes
    const tj = t - A.jawStretchAt
    let open = A.jawNormalOpenX * smooth(A.jawGasp[0], A.jawGasp[1], t)
    let stretch = 0
    if (tj > 0) {
      if (tj < A.jawHang) {
        open = THREE.MathUtils.lerp(A.jawNormalOpenX, A.jawStretchOpenX, smooth(0, 0.15, tj))
        stretch = boing(tj)
      } else if (tj < A.jawHang + A.jawSnap) {
        const k = (tj - A.jawHang) / A.jawSnap
        open = THREE.MathUtils.lerp(A.jawStretchOpenX, A.jawNormalOpenX, k)
        stretch = boing(A.jawHang) * (1 - k * k)
      } else {
        open = A.jawNormalOpenX * (1 - smooth(A.jawHang + A.jawSnap, A.jawHang + A.jawSnap + 0.5, tj))
      }
    }
    if (!st.peaked && tj >= Math.PI / A.jawBoing[1]) {
      st.peaked = true // full stretch
      playBoneClack()
    }
    if (!st.snapped && tj >= A.jawHang + A.jawSnap) {
      st.snapped = true
      playBoneClack()
    }
    rig.jaw.quaternion.copy(rig.rest.jaw).multiply(tmp.q.setFromAxisAngle(X_AXIS, open))
    if (stretch !== 0 || st.stretched) {
      // the stretch, from skeleton coords into the jaw's own (through the head + hinge rotations)
      const js = rig.jawStretch
      tmp.q2.copy(rig.head.quaternion).multiply(rig.jaw.quaternion).invert()
      tmp.v.copy(JAW_STRETCH_DIR).multiplyScalar(A.jawStretch * stretch).applyQuaternion(tmp.q2)
      const arr = js.pos.array
      for (const i of js.moving) {
        arr[i * 3] = js.rest[i * 3] + tmp.v.x
        arr[i * 3 + 1] = js.rest[i * 3 + 1] + tmp.v.y
        arr[i * 3 + 2] = js.rest[i * 3 + 2] + tmp.v.z
      }
      js.pos.needsUpdate = true
      st.stretched = stretch !== 0
    }

    // Right arm: out to the side, then up beside the skull into the wave (and back down the same
    // way), the forearm bending up first and swinging between A and B, a little wrist flick
    const w = smooth(A.wave[0], A.wave[1], t) * (1 - smooth(A.wave[2], A.wave[3], t))
    const ph = (t - A.wave[1]) * A.waveSpeed
    if (w < 0.5) tmp.q.identity().slerp(rig.armMid, smooth(0, 0.5, w))
    else tmp.q.copy(rig.armMid).slerp(rig.armRaised, smooth(0.5, 1, w))
    rig.upper.quaternion.copy(rig.rest.upper).multiply(tmp.q)
    tmp.q2.copy(Q_FOREARM_A).slerp(Q_FOREARM_B, 0.5 + 0.5 * Math.sin(ph))
    rig.fore.quaternion.copy(rig.rest.fore).multiply(tmp.q.identity().slerp(tmp.q2, smooth(0, 0.5, w)))
    tmp.q2.setFromAxisAngle(Z_AXIS, A.handFlickAmp * Math.sin(ph - 0.8))
    rig.hand.quaternion.copy(rig.rest.hand).multiply(tmp.q.identity().slerp(tmp.q2, w))

    // Butterfly: slow wing breathing when perched; a looping flutter after the notice
    const b = flyRef.current
    if (b) {
      const ft = smooth(A.flutter[0], A.flutter[1], t)
      const flying = ft > 0 && ft < 1
      const s = BUTTERFLY_SCALE
      b.position.set(
        model.perch.x + (flying ? 0.13 * s * Math.sin(Math.PI * 2 * ft) : 0),
        model.perch.y + (flying ? 0.09 * s * Math.sin(Math.PI * ft) : 0),
        model.perch.z + (flying ? 0.07 * s * (1 - Math.cos(Math.PI * 2 * ft)) : 0)
      )
      const flap = flying ? 0.8 + 0.6 * Math.sin(now * 34) : 1.2 + 0.3 * Math.sin(now * 2.2)
      const [lw, rw] = wingRefs.current
      if (lw) lw.rotation.z = flap
      if (rw) rw.rotation.z = -flap
    }
  })

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <group
        ref={rootRef}
        visible={false}
        onClick={(e) => {
          e.stopPropagation()
          state.current.replay = true
          triggerDialogue('skeleton')
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          setHoverHint(HOVER_HINTS.skeleton)
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
          clearHoverHint(HOVER_HINTS.skeleton)
        }}
      >
        <primitive object={model.scene} />
      </group>
      {/* the butterfly rides on the Head node */}
      {createPortal(
        <group ref={flyRef} position={model.perch} rotation={[0, Math.PI / 2, 0]} scale={BUTTERFLY_SCALE}>
          <mesh geometry={fly.body} material={fly.bodyMat} />
          <mesh ref={(m) => (wingRefs.current[0] = m)} geometry={fly.wing} material={fly.wingMat} />
          <mesh ref={(m) => (wingRefs.current[1] = m)} geometry={fly.wing} material={fly.wingMat} scale={[-1, 1, 1]} />
        </group>,
        model.head
      )}
    </group>
  )
}

export default function AlmirahSkeleton(props) {
  return (
    <Suspense fallback={null}>
      <SkeletonModel {...props} />
    </Suspense>
  )
}

useGLTF.preload(MODEL, DRACO)
