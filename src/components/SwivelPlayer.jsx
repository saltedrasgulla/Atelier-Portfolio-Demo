import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { SCREEN4_SWIVEL_CONFIG, buildSwivelPath, registerSwivelCamera, useSwivelStore } from './swivelConfig'

// Screen 4 swivel: plays the recorded camera path (swivelConfig.js) right after START, and lets the
// dev recorder HUD read / set the camera. Only in the room's plain orbit view: CameraRig leaves the
// camera alone there. While playing, App turns the OrbitControls off and hides the room HUD; any
// focus glide (a click on the monitor, mirror, almirah…) or leaving the room stops it.
const round = (v) => Math.round(v * 1000) / 1000
const roomViewFree = () =>
  useWorldStore.getState().worldMode === 'IN_ROOM' &&
  useElectricalStore.getState().cameraMode === 'ROOM' &&
  !useElectricalStore.getState().isTransitioningBack

export default function SwivelPlayer() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const run = useRef({ seq: 0, elapsed: 0, path: null })
  const pos = useRef(new THREE.Vector3())
  const tgt = useRef(new THREE.Vector3())

  useEffect(() => {
    if (!controls) return undefined
    return registerSwivelCamera({
      read: () => {
        if (!roomViewFree()) return null
        return {
          position: camera.position.toArray().map(round),
          target: controls.target.toArray().map(round),
        }
      },
      jump: (w) => {
        if (!roomViewFree()) return
        camera.position.fromArray(w.position)
        controls.target.fromArray(w.target)
        camera.lookAt(controls.target)
        controls.update()
      },
    })
  }, [camera, controls])

  // Screen 4 starts the moment the visitor presses START (or skips the boot): the camera jumps to the
  // first point under the boot screen's fade-out and glides from there
  useEffect(() => {
    if (!SCREEN4_SWIVEL_CONFIG.playOnStart) return undefined
    return useWorldStore.subscribe((s, prev) => {
      if (s.bootStage === 'STARTED' && prev.bootStage !== 'STARTED') useSwivelStore.getState().play()
    })
  }, [])

  useFrame((_, delta) => {
    const { playing, playSeq, waypoints, duration, reverse, stop } = useSwivelStore.getState()
    if (!playing || !controls) return
    const r = run.current
    if (!roomViewFree()) {
      stop()
      return
    }
    if (r.seq !== playSeq) {
      r.seq = playSeq
      r.elapsed = 0
      r.path = buildSwivelPath(waypoints, reverse)
    }
    r.elapsed += Math.min(delta, 0.1) // a long frame (tab switch) doesn't skip the glide
    const progress = r.elapsed / Math.max(duration, 0.1)
    r.path(progress, pos.current, tgt.current)
    camera.position.copy(pos.current)
    controls.target.copy(tgt.current)
    camera.lookAt(controls.target)
    if (progress >= 1) {
      controls.update() // hand the final pose back to the orbit controls
      stop()
    }
  })

  return null
}
