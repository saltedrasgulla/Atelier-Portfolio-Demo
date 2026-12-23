/* World ↔ campus-map image coordinates — the ONE helper every map marker uses.
   bounds = public/map/campus-map.json ({ minX, maxX, minZ, maxZ }), written by the capture
   tool (MapCapture.jsx). The image is a straight-down orthographic render with +X right and
   +Z down, so:
     u = (x - minX) / (maxX - minX)   fraction of the image's width
     v = (z - minZ) / (maxZ - minZ)   fraction of the image's height
   Place markers with left: u·100 %, top: v·100 % inside a box that has the image's exact
   aspect ratio, and they stay correct at any window size. */

export function worldToMap(x, z, bounds) {
  return {
    u: (x - bounds.minX) / (bounds.maxX - bounds.minX),
    v: (z - bounds.minZ) / (bounds.maxZ - bounds.minZ),
  }
}
