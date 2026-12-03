import { readFileSync, writeFileSync } from 'node:fs'
import { geoMercator, geoPath } from 'd3-geo'

const source = new URL('../public/geo/newvn.json', import.meta.url)
const output = new URL('../public/geo/operations-map.json', import.meta.url)
const width = 800
const height = 850
const projectionConfig = { center: [107, 16], scale: 3000 }
const projection = geoMercator()
  .translate([width / 2, height / 2])
  .center(projectionConfig.center)
  .scale(projectionConfig.scale)
const { features } = JSON.parse(readFileSync(source, 'utf8'))

// Round to half a viewBox unit so shared borders use the same grid.
// Drop repeated and straight-line vertices after rounding.
let ring = []
let commands = []
function addPoint(x, y) {
  const point = [Math.round(x * 2) / 2, Math.round(y * 2) / 2]
  const last = ring.at(-1)
  if (last && point[0] === last[0] && point[1] === last[1]) return
  const previous = ring.at(-2)
  if (previous) {
    const dx = last[0] - previous[0]
    const dy = last[1] - previous[1]
    const nextX = point[0] - last[0]
    const nextY = point[1] - last[1]
    if (dx * nextY === dy * nextX && dx * nextX + dy * nextY > 0) ring.pop()
  }
  ring.push(point)
}
const path = geoPath(projection, {
  moveTo: addPoint,
  lineTo: addPoint,
  closePath() {
    const first = ring[0]
    const last = ring.at(-1)
    if (first && last && first[0] === last[0] && first[1] === last[1]) ring.pop()
    if (ring.length >= 3) commands.push('M' + ring.map((point) => point.join(',')).join(' ') + 'Z')
    ring = []
  },
})

const paths = features.map((feature) => {
  if (!['Polygon', 'MultiPolygon'].includes(feature.geometry.type)) {
    throw new Error('The operations map only supports polygon features')
  }
  commands = []
  path(feature)
  return [feature.properties.ma_tinh, commands.join('')]
})

writeFileSync(output, JSON.stringify({ width, height, projectionConfig, paths }) + '\n')
