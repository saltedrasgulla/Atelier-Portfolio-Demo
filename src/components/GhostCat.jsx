/*
  Ghost cat easter egg — the wallpaper cat, popped out of the monitor (right-click the cat
  on the desktop → Pop). Mounted in App.jsx while isCatPopped.

  - Waits for the camera to glide back to the room, then emerges from the screen
    (0.4 m forward over 0.6 s with a scale "pop").
  - Flies: arrow keys = horizontal (relative to the camera), W / S = up / down.
    Floaty damped velocity, sways in the direction it's flying, bobs, glows.
  - Ghost: passes through furniture; clamped inside the room with ~0.2 m padding.
  - Moods (eye gestures): blinks; bored after 12 s idle; angry when it bumps a wall;
    heart eyes when clicked; puffs up scared (3rd picture pose) when a door opens or a
    switch is flipped.
  - Size: fits a 6 x 6 x 8 inch box (see ghostCatArt.js).
  Paused while zoomed into the monitor, during the camera glide, or while a modal is open.
*/

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import { BallCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { MONITOR_SCREEN_ANCHOR } from './monitorConfig'
import { CAT_CANVAS_PX, CAT_PLANE_M, drawGhostCat, drawGhostHalo } from './ghostCatArt'

// Room interior (CLAUDE.md) minus padding — limits for the cat's centre
const BOUNDS = {
  min: new THREE.Vector3(0.2, 0.25, 0.2),
  max: new THREE.Vector3(2.67 - 0.2, 2.9 - 0.3, 3.4 - 0.2),
}

const EMERGE_DIST = 0.4
const EMERGE_S = 0.6
const SPEED_H = 0.9 // m/s
const SPEED_V = 0.7
const DAMPING = 3.5 // higher = snappier, lower = floatier
const BORED_AFTER_S = 12
const SCARED_S = 1.6
const ANGRY_S = 1.4
const LOVE_S = 2.5

const KEY_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS'])
const UP = new THREE.Vector3(0, 1, 0)
// Per-frame scratch vectors (module-level: only one ghost cat ever exists)
const fwd = new THREE.Vector3()
const right = new THREE.Vector3()
const target = new THREE.Vector3()

const nowS = () => performance.now() / 1000
const easeOutCubic = (t) => 1 - (1 - t) ** 3
const easeOutBack = (t) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
}

const isTypingTarget = (el) =>
  el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

export default function GhostCat({ paused = false }) {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const rootRef = useRef()
  const bodyRef = useRef() // tilt + scale
  const flipRef = useRef() // mirrors the art to face its direction of travel
  const haloRef = useRef()
  const lightRef = useRef()
  const physRef = useRef() // kinematic ball that knocks the shelf letters (PhysicsLetters.jsx)

  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  // All per-frame state lives in one ref (no React re-renders while flying)
  const sim = useRef({
    phase: 'waiting', // waiting → emerging → flying
    t: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    keys: new Set(),
    lastInput: nowS(),
    mood: null, // { eyes, until }
    scaredUntil: 0,
    startle: false,
    blinkUntil: 0,
    nextBlink: nowS() + 3,
    bumpCooldown: 0,
    facing: 1,
    drawn: '',
  })

  // Canvas textures: the cat (redrawn when its pose/eyes change) and a static halo
  const { catCanvas, catTex, haloTex } = useMemo(() => {
    const catCanvas = document.createElement('canvas')
    catCanvas.width = catCanvas.height = CAT_CANVAS_PX
    const catTex = new THREE.CanvasTexture(catCanvas)
    catTex.colorSpace = THREE.SRGBColorSpace
    catTex.anisotropy = 4

    const haloCanvas = document.createElement('canvas')
    haloCanvas.width = haloCanvas.height = 128
    drawGhostHalo(haloCanvas)
    const haloTex = new THREE.CanvasTexture(haloCanvas)
    haloTex.colorSpace = THREE.SRGBColorSpace
    return { catCanvas, catTex, haloTex }
  }, [])
  useEffect(
    () => () => {
      catTex.dispose()
      haloTex.dispose()
    },
    [catTex, haloTex]
  )

  // Keyboard: arrows + W/S while the cat is out (never while typing or paused)
  useEffect(() => {
    const s = sim.current
    const blocked = () => {
      const st = useElectricalStore.getState()
      return pausedRef.current || st.cameraMode === 'MONITOR_FOCUS' || st.isBookOpen || st.isDiaryOpen || s.phase !== 'flying'
    }
    const onDown = (e) => {
      if (!KEY_CODES.has(e.code) || isTypingTarget(e.target) || blocked()) return
      if (e.code.startsWith('Arrow')) e.preventDefault() // no page scrolling
      s.keys.add(e.code)
      s.lastInput = nowS()
    }
    const onUp = (e) => s.keys.delete(e.code)
    const clear = () => s.keys.clear()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
    }
  }, [])

  // Frights: light / fan switches flipped, or a door opening (startleCat)
  useEffect(
    () =>
      useElectricalStore.subscribe((st, prev) => {
        if (
          st.taskLightOn !== prev.taskLightOn ||
          st.isFairyLightsOn !== prev.isFairyLightsOn ||
          st.catStartleSeq !== prev.catStartleSeq
        ) {
          sim.current.startle = true
        }
      }),
    []
  )

  // Leave no stale cursor / hint behind when the cat goes back into the screen
  useEffect(
    () => () => {
      document.body.style.cursor = 'auto'
      clearHoverHint(HOVER_HINTS.cat)
    },
    [clearHoverHint]
  )

  // useFrame touches the texture through a ref (hook values must not be mutated directly)
  const catTexRef = useRef(null)
  useEffect(() => {
    catTexRef.current = catTex
  }, [catTex])

  useFrame((state, rawDelta) => {
    const s = sim.current
    const root = rootRef.current
    const body = bodyRef.current
    if (!root || !body) return
    const dt = Math.min(rawDelta, 0.1) // cap big frame gaps (tab switches) without slowing low-fps devices much
    const now = nowS()
    const st = useElectricalStore.getState()
    const inRoom = st.cameraMode !== 'MONITOR_FOCUS' && !st.isTransitioningBack

    // ---- Phase: wait for the camera to be back in the room, then emerge ----
    if (s.phase === 'waiting') {
      if (!inRoom) return
      const anchor = scene.getObjectByName(MONITOR_SCREEN_ANCHOR)
      if (anchor) {
        anchor.getWorldPosition(s.from)
        anchor.getWorldDirection(fwd) // the screen faces its local +Z
      } else {
        s.from.set(0.3, 1.1, 0.89)
        fwd.set(1, 0, 0)
      }
      s.to.copy(s.from).addScaledVector(fwd, EMERGE_DIST).clamp(BOUNDS.min, BOUNDS.max)
      s.pos.copy(s.from)
      s.phase = 'emerging'
      s.t = 0
      root.visible = true
    }

    if (s.phase === 'emerging') {
      s.t = Math.min(1, s.t + dt / EMERGE_S)
      s.pos.lerpVectors(s.from, s.to, easeOutCubic(s.t))
      body.scale.setScalar(Math.max(0.001, easeOutBack(s.t)))
      if (s.t >= 1) {
        s.phase = 'flying'
        s.lastInput = now
      }
    }

    // ---- Flying ----
    camera.getWorldDirection(fwd)
    fwd.y = 0
    if (fwd.lengthSq() < 1e-6) fwd.set(-1, 0, 0)
    fwd.normalize()
    right.crossVectors(fwd, UP).normalize()

    if (s.phase === 'flying') {
      const blocked = pausedRef.current || !inRoom || st.isBookOpen || st.isDiaryOpen
      if (blocked) s.keys.clear()
      const k = s.keys
      const ix = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0)
      const iz = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0)
      const iy = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0)
      if (ix || iz || iy) s.lastInput = now

      target.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix)
      if (target.lengthSq() > 1) target.normalize()
      target.multiplyScalar(SPEED_H)
      target.y = iy * SPEED_V

      // Fright: a little hop
      if (s.startle) {
        s.startle = false
        s.scaredUntil = now + SCARED_S
        s.vel.y += 0.8
      }

      s.vel.x = THREE.MathUtils.damp(s.vel.x, target.x, DAMPING, dt)
      s.vel.y = THREE.MathUtils.damp(s.vel.y, target.y, DAMPING, dt)
      s.vel.z = THREE.MathUtils.damp(s.vel.z, target.z, DAMPING, dt)
      s.pos.addScaledVector(s.vel, dt)

      // Stay inside the room; bounce softly off walls (and get annoyed about it)
      let bumped = false
      for (const axis of ['x', 'y', 'z']) {
        const lo = BOUNDS.min[axis]
        const hi = BOUNDS.max[axis]
        if (s.pos[axis] < lo || s.pos[axis] > hi) {
          if (Math.abs(s.vel[axis]) > 0.35) bumped = true
          s.pos[axis] = THREE.MathUtils.clamp(s.pos[axis], lo, hi)
          s.vel[axis] *= -0.3
        }
      }
      if (bumped && now > s.bumpCooldown) {
        s.mood = { eyes: 'angry', until: now + ANGRY_S }
        s.bumpCooldown = now + ANGRY_S + 0.3
      }
    } else {
      s.startle = false
    }

    // ---- Expression: scared > mood (angry / love) > bored > blink > normal ----
    if (now > s.nextBlink) {
      s.blinkUntil = now + 0.13
      s.nextBlink = now + 2.5 + Math.random() * 3
    }
    const scared = now < s.scaredUntil
    let eyes = 'normal'
    if (s.mood && now < s.mood.until) eyes = s.mood.eyes
    else if (s.phase === 'flying' && now - s.lastInput > BORED_AFTER_S) eyes = 'bored'
    else if (now < s.blinkUntil) eyes = 'blink'
    const pose = scared ? 'scared' : 'sit'
    const key = `${pose}:${eyes}`
    if (key !== s.drawn && catTexRef.current) {
      drawGhostCat(catCanvas, { pose, eyes })
      catTexRef.current.needsUpdate = true
      s.drawn = key
    }

    // ---- Visuals: bob, shake when scared, sway + face the way it's flying ----
    const t = state.clock.elapsedTime
    const bob = Math.sin(t * 2.2) * 0.012
    root.position.copy(s.pos)
    root.position.y += bob
    if (scared) {
      root.position.x += (Math.random() - 0.5) * 0.006
      root.position.y += (Math.random() - 0.5) * 0.006
    }
    // Physics body follows the cat (parked out of the way until it has left the screen)
    if (s.phase === 'flying') physRef.current?.setNextKinematicTranslation(root.position)

    const lateral = s.vel.dot(right)
    const tilt = THREE.MathUtils.clamp(-lateral * 0.35, -0.35, 0.35)
    body.rotation.z = THREE.MathUtils.damp(body.rotation.z, tilt, 6, dt)
    if (s.phase === 'flying') {
      const puff = scared ? 1.08 : 1
      body.scale.setScalar(THREE.MathUtils.damp(body.scale.x, puff, 10, dt))
    }
    if (lateral > 0.1) s.facing = -1 // art faces left by default; mirror when flying right
    else if (lateral < -0.1) s.facing = 1
    if (flipRef.current) flipRef.current.scale.x = s.facing

    // Breathing aura + glow
    const breathe = 0.5 + 0.5 * Math.sin(t * 1.6)
    if (haloRef.current) haloRef.current.material.opacity = 0.22 + 0.12 * breathe
    if (lightRef.current) lightRef.current.intensity = 0.12 + 0.06 * breathe
  })

  return (
    <>
    {/* Kinematic collider for the physics letters (Rapier); ~ the 6 x 6 x 8 in cat body */}
    <RigidBody ref={physRef} type="kinematicPosition" colliders={false} position={[0, -5, 0]}>
      <BallCollider args={[0.08]} />
    </RigidBody>
    <group ref={rootRef} name="ghost-cat" visible={false}>
      <Billboard>
        <group ref={bodyRef} scale={0.001}>
          <group ref={flipRef}>
            {/* Aura */}
            <mesh ref={haloRef} renderOrder={1} position={[0, 0, -0.004]}>
              <planeGeometry args={[CAT_PLANE_M * 1.7, CAT_PLANE_M * 1.7]} />
              <meshBasicMaterial
                map={haloTex}
                transparent
                opacity={0.3}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
            {/* The cat */}
            <mesh
              renderOrder={2}
              onClick={(e) => {
                e.stopPropagation()
                sim.current.mood = { eyes: 'love', until: nowS() + LOVE_S }
                triggerDialogue('catPet')
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                setHoverHint(HOVER_HINTS.cat)
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto'
                clearHoverHint(HOVER_HINTS.cat)
              }}
            >
              <planeGeometry args={[CAT_PLANE_M, CAT_PLANE_M]} />
              <meshBasicMaterial
                map={catTex}
                transparent
                opacity={0.88}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
      </Billboard>
      {/* Faint glow on nearby walls / furniture */}
      <pointLight ref={lightRef} color="#cfe0ff" intensity={0.15} distance={1.2} decay={2} />
    </group>
    </>
  )
}
