import * as THREE from 'three'
import { GROUND } from '../data/campusLayout'
import { ENABLE_CAMPUS_ATMOSPHERE } from '../data/dayCycleConfig'
import { setShadowFlags } from './campusShadowFlags'

/* Gets the outside world ready while the loading screen is up (SceneReadyProbe), so the first step out of
   the room doesn't freeze: its lights + fog mean different shaders for everything, and none of its
   textures or geometry had been on the graphics card yet.
   1. Compile every shader as it'll be needed outside (in the background where the browser can).
   2. Draw the whole campus once from above, behind the black boot screen: uploads the rest.
   Each step puts the scene back in the same go, so no room frame ever sees it. */

const MAX_WAIT_MS = 15000 // a very slow PC starts anyway; the rest then happens on the way out, as before

export const campusWarmUp = { running: false } // BootOverlay's safety net holds off while this is true

function asOutside(scene, exterior, draw) {
  const { fog } = scene
  const { visible } = exterior
  exterior.visible = true
  if (ENABLE_CAMPUS_ATMOSPHERE) scene.fog = new THREE.Fog('#ffffff', 1, 100) // (any fog: same shaders)
  try {
    return draw()
  } finally {
    exterior.visible = visible
    scene.fog = fog
  }
}

export async function warmUpCampus(gl, scene) {
  const exterior = scene.getObjectByName('exteriorWorld')
  if (!exterior) return
  campusWarmUp.running = true
  try {
    const { x0, x1, z0, z1 } = GROUND
    const half = { x: (x1 - x0) / 2 + 5, z: (z1 - z0) / 2 + 5 }
    const camera = new THREE.OrthographicCamera(-half.x, half.x, half.z, -half.z, 1, 400)
    camera.position.set((x0 + x1) / 2, 200, (z0 + z1) / 2)
    camera.up.set(0, 0, -1)
    camera.lookAt(camera.position.x, 0, camera.position.z)
    camera.updateMatrixWorld()

    exterior.updateMatrixWorld(true)
    if (ENABLE_CAMPUS_ATMOSPHERE) setShadowFlags(exterior)
    const compiled = asOutside(scene, exterior, () => gl.compileAsync(scene, camera))
    await Promise.race([compiled, new Promise((r) => setTimeout(r, MAX_WAIT_MS))])
    asOutside(scene, exterior, () => gl.render(scene, camera))
  } finally {
    campusWarmUp.running = false
  }
}
