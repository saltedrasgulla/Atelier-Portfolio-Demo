import { Suspense } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

/* ------------------------------------------------------------------
   Frameless paper poster taped to a wall: matte print, faint soft shadow behind it and a
   strip of translucent tape across each corner. Height comes from the image's own aspect
   ratio, so the artwork never stretches.

   <WallPoster src="/posters/2.jpg" position={[x, y, z]} rotation={[0, Math.PI / 2, 0]} width={0.32} rotationZ={0.014} cropX={0.1} />
     position — poster centre, already the right distance off the wall (~3 mm)
     rotation — turns the poster's front (+Z) to face into the room
     rotationZ — small hand-taped tilt in the wall plane (rad)
     cropX — fraction of the image width trimmed off, half from each side (the height stays whole)
       (useTexture caches by URL: two posters of the same image share one crop)
   ------------------------------------------------------------------ */

const TAPE_L = 0.05
const TAPE_W = 0.015
const SHADOW_GROW = 0.006 // shadow sheet is this much bigger than the poster
const SHADOW_BACK = 0.0015 // shadow sits this far behind the poster (closer to the wall)
const TAPE_FRONT = 0.001 // tape sits this far in front of the poster

function PosterSheet({ src, width, rotationZ, cropX }) {
  const texture = useTexture(src, (t) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.repeat.x = 1 - cropX
    t.offset.x = cropX / 2
  })
  const img = texture.image
  const height = width * (img.naturalHeight || img.height) / ((img.naturalWidth || img.width) * (1 - cropX))
  const hw = width / 2
  const hh = height / 2
  // One strip per corner, laid diagonally across it (±45°)
  const corners = [
    [-hw, hh, -Math.PI / 4],
    [hw, hh, Math.PI / 4],
    [-hw, -hh, Math.PI / 4],
    [hw, -hh, -Math.PI / 4],
  ]

  return (
    <group rotation={[0, 0, rotationZ]}>
      {/* Faint soft shadow, nudged down-right, so the sheet doesn't look glued flat */}
      <mesh position={[0.002, -0.003, -SHADOW_BACK]}>
        <planeGeometry args={[width + SHADOW_GROW, height + SHADOW_GROW]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {/* Matte printed paper */}
      <mesh receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={texture} roughness={0.92} metalness={0} />
      </mesh>

      {/* Corner tape */}
      {corners.map(([x, y, a]) => (
        <mesh key={`${x}:${y}`} position={[x, y, TAPE_FRONT]} rotation={[0, 0, a]}>
          <planeGeometry args={[TAPE_L, TAPE_W]} />
          <meshStandardMaterial color="#e8e5dc" transparent opacity={0.42} roughness={0.75} metalness={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export default function WallPoster({ src, position, rotation = [0, 0, 0], width = 0.32, rotationZ = 0, cropX = 0 }) {
  return (
    <group position={position} rotation={rotation}>
      {/* Own boundary: the room never waits on (or blanks for) a poster image */}
      <Suspense fallback={null}>
        <PosterSheet src={src} width={width} rotationZ={rotationZ} cropX={cropX} />
      </Suspense>
    </group>
  )
}
