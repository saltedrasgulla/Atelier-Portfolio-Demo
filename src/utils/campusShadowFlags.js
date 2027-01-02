import * as THREE from 'three'

/* Who casts and who receives the campus sun's shadows, decided in one place instead of mesh by mesh:
   solid things cast and receive, flat ground only receives, water / curtains / glows / paint do neither.
   userData.noCast keeps something standing out (the park's terrain), userData.cast keeps something flat in
   (the leaves: they lie down, but they also fly). Each mesh is looked at once, so a
   component may change its own castShadow afterwards (BadmintonHall). */

const FLAT = 0.04 // m: anything flatter lies on the ground and casts nothing
const seen = new WeakSet()
const box = new THREE.Box3()
const size = new THREE.Vector3()

function isFlat(o) {
  if (o.isInstancedMesh) {
    o.computeBoundingBox()
    box.copy(o.boundingBox)
  } else {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
    box.copy(o.geometry.boundingBox)
  }
  return box.applyMatrix4(o.matrixWorld).getSize(size).y < FLAT
}

export function setShadowFlags(root) {
  root.traverse((o) => {
    if (!o.isMesh || seen.has(o)) return
    seen.add(o)
    const m = Array.isArray(o.material) ? o.material[0] : o.material
    if (!m.isMeshStandardMaterial) return
    o.receiveShadow = true
    const solid = !(m.transparent && !m.depthWrite) && !m.alphaMap
    o.castShadow = solid && !o.userData.noCast && (o.userData.cast || !isFlat(o))
  })
}
