import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useWorldStore } from '../store/useWorldStore'

/* Outside: the room furniture stops casting shadows (everything that isn't in the exterior group; the
   building's shell casts for it, ~45 draws a frame saved), and gets its castShadow back on the way in.
   castShadow never recompiles a shader. */
export function useMuteRoomShadows() {
  const scene = useThree((s) => s.scene)
  const worldMode = useWorldStore((s) => s.worldMode)
  useEffect(() => {
    if (worldMode === 'IN_ROOM') return
    const exterior = scene.getObjectByName('exteriorWorld')
    const muted = []
    scene.children.forEach((child) => {
      if (child === exterior) return
      child.traverse((o) => {
        if (o.isMesh && o.castShadow) {
          o.castShadow = false
          muted.push(o)
        }
      })
    })
    return () => muted.forEach((o) => (o.castShadow = true))
  }, [worldMode, scene])
}
