import * as THREE from 'three'

/* The library's LIBRARY sign as a texture: white letters with a hairline black border on a see-through
   background. The letters are Artifakt Element Regular (Vibhu's pick, 2027-01-01; Bold first), kept here as outlines of
   this one word: it's Autodesk's font (all rights reserved), so its file must not go on the public site.
   Another word needs new outlines. 1000 units = 1 em, y down, baseline at 0. */
const LETTERS =
  'M198-64L501-64L501 0L123 0L123-700L198-700L198-64Z' +
  'M839-639L755-639L755-61L839-61L839 0L597 0L597-61L680-61L680-639L597-639L597-700L839-700L839-639Z' +
  'M1351-360Q1406-354 1449-318Q1491-282 1491-215L1491-215L1491-172Q1491-93 1422-47Q1352 0 1231 0L1231 0L1045 0L1045-700L1238-700Q1344-700 1407-657Q1469-613 1469-533L1469-533L1469-489Q1469-435 1435-401Q1400-367 1350-360L1350-360L1351-360Z' +
  'M1240-641L1121-641L1121-383L1269-383Q1326-383 1360-412Q1394-440 1394-490L1394-490L1394-529Q1394-584 1353-613Q1311-641 1240-641L1240-641Z' +
  'M1416-175L1416-215Q1416-266 1377-295Q1337-324 1273-324L1273-324L1121-324L1121-59L1233-59Q1322-59 1369-89Q1416-118 1416-175L1416-175Z' +
  'M2161 0L2078 0L1918-297Q1912-296 1898-296L1898-296L1765-296L1765 0L1690 0L1690-700L1896-700Q2005-700 2070-652Q2134-603 2134-520L2134-520L2134-474Q2134-414 2097-371Q2059-328 1993-310L1993-310L2161 0Z' +
  'M1897-357Q1973-357 2016-388Q2058-419 2058-476L2058-476L2058-518Q2058-575 2014-607Q1970-639 1895-639L1895-639L1765-639L1765-357L1897-357Z' +
  'M2746 0L2674-216L2401-216L2333 0L2256 0L2485-700L2588-700L2824 0L2746 0Z' +
  'M2536-645L2420-278L2654-278L2536-645Z' +
  'M3450 0L3367 0L3207-297Q3201-296 3187-296L3187-296L3054-296L3054 0L2979 0L2979-700L3185-700Q3294-700 3359-652Q3423-603 3423-520L3423-520L3423-474Q3423-414 3386-371Q3348-328 3282-310L3282-310L3450 0Z' +
  'M3186-357Q3262-357 3305-388Q3347-419 3347-476L3347-476L3347-518Q3347-575 3303-607Q3259-639 3184-639L3184-639L3054-639L3054-357L3186-357Z' +
  'M4051-700L3823-294L3823 0L3748 0L3748-292L3519-700L3599-700L3787-355L3974-700L4051-700Z'
const BOX = { x0: 123, x1: 4051, y0: -700, y1: 0 } // the word's own box: its height = the cap height
const PAD = 60 // room for the border + clean mipmap edges
const PX = 0.3 // texture pixels per unit

// capHeight + border in metres → { map, width, height } for a plane that centres the word
export function makeLibrarySign({ capHeight, border, fill, borderColor }) {
  const unit = capHeight / (BOX.y1 - BOX.y0) // metres per unit
  const w = BOX.x1 - BOX.x0 + 2 * PAD
  const h = BOX.y1 - BOX.y0 + 2 * PAD
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * PX)
  canvas.height = Math.round(h * PX)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  ctx.translate(PAD - BOX.x0, PAD - BOX.y0)
  const path = new Path2D(LETTERS)
  // Border first, twice as wide: the fill covers its inner half, so the letters keep their weight
  ctx.lineWidth = (2 * border) / unit
  ctx.lineJoin = 'round'
  ctx.strokeStyle = borderColor
  ctx.stroke(path)
  ctx.fillStyle = fill
  ctx.fill(path)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map, width: w * unit, height: h * unit }
}
