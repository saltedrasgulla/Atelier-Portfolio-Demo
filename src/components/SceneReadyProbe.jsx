import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { useWorldStore, BOOT_PARTS } from '../store/useWorldStore'
import { warmUpCampus } from '../utils/warmUpCampus'

/* Boot readiness (BootOverlay waits on `isSceneReady`):
   - <BootMark id> sits inside a <Suspense> tree and reports once that tree has mounted
     (e.g. each Rapier world — its WASM loads behind Suspense, invisible to useProgress).
   - <SceneReadyProbe> (inside <Canvas>) flips `isSceneReady` once drei's useProgress says every
     loader is done AND every BOOT_PARTS tree mounted AND the campus is warmed up (warmUpCampus: its
     shaders + uploads, or the first step outside freezes for seconds) AND 5 more frames rendered
     after that (the room's own shaders / GPU uploads done before the visitor sees it). */

const SETTLE_FRAMES = 5

export function BootMark({ id }) {
  useEffect(() => {
    useWorldStore.getState().markBootPart(id)
  }, [id])
  return null
}

export default function SceneReadyProbe() {
  const frames = useRef(0)
  const warmUp = useRef('todo') // 'todo' | 'running' | 'done'
  useFrame(({ gl, scene }) => {
    const w = useWorldStore.getState()
    if (w.isSceneReady) return
    const p = useProgress.getState()
    const assetsDone = !p.active && p.loaded >= p.total
    const partsDone = BOOT_PARTS.every((id) => w.bootParts[id])
    if (!assetsDone || !partsDone) {
      frames.current = 0
      return
    }
    frames.current += 1
    if (frames.current < SETTLE_FRAMES || warmUp.current === 'running') return
    if (warmUp.current === 'done') return w.setSceneReady()
    warmUp.current = 'running'
    warmUpCampus(gl, scene)
      .catch((e) => console.warn('campus warm-up failed', e)) // (then it loads on the way out)
      .finally(() => {
        warmUp.current = 'done'
        frames.current = 0
      })
  })
  return null
}
