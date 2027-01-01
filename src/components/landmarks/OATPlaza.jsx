/* Light-grey paver plaza, concrete deck edge with its red railing, underpass fittings and the curved
   staircase between the walkway and the library. Everything about it (colours, layout, geometry) is in
   oatPlazaKit.js. `mats` come from Skywalk, which fades the deck parts while they hide the cart; no
   per-frame work here. */

import { useEffect, useMemo } from 'react'
import { RigidBody, ConvexHullCollider } from '@react-three/rapier'
import { makeOatGeometry, OAT_HULLS } from './oatPlazaKit'

const MAP_SOLID = { mapSolid: true } // the campus map capture draws the fading parts fully opaque

export default function OATPlaza({ mats, underPoly, pillars, pillarW }) {
  const geo = useMemo(() => makeOatGeometry({ underPoly, pillars, pillarW }), [underPoly, pillars, pillarW])
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])
  const { solid, fade } = mats
  return (
    <group name="oatPlaza">
      <mesh geometry={geo.pavers} material={solid.pavers} />
      <mesh geometry={geo.grass} material={solid.grass} />
      <mesh geometry={geo.edging} material={solid.edging} />
      <mesh geometry={geo.pillars} material={solid.pillar} />
      <group userData={MAP_SOLID}>
        <mesh geometry={geo.fascia} material={fade.concrete} />
        <mesh geometry={geo.railing} material={fade.railing} />
        <mesh geometry={geo.stair} material={fade.stair} />
        <mesh geometry={geo.treads} material={fade.tread} />
        <mesh geometry={geo.risers} material={fade.riser} />
        <mesh geometry={geo.pipes} material={fade.pipe} />
        <mesh geometry={geo.tubes} material={solid.light} renderOrder={2} />
      </group>
      <RigidBody type="fixed" colliders={false}>
        {OAT_HULLS.map((pts, i) => (
          <ConvexHullCollider key={i} args={[pts]} />
        ))}
      </RigidBody>
    </group>
  )
}
