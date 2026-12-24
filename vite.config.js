import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Buffer } from 'node:buffer'
import seoPages from './seo/seoPages.js'

// Path separator in module ids (/ or \ on Windows)
const SEP = String.raw`[/\\]`
const vendor = (pattern) => new RegExp(`node_modules${SEP}${pattern}${SEP}`)

// Campus-map capture (src/components/MapCapture.jsx): the browser POSTs the rendered WebP + its
// world bounds here and they're written to public/map/. `apply: 'serve'` → only exists on the dev
// server, never in `vite build` / production.
function campusMapSaver() {
  return {
    name: 'campus-map-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__campus-map', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end('POST only')
        }
        let body = ''
        req.on('data', (chunk) => (body += chunk))
        req.on('end', () => {
          try {
            const { image, bounds } = JSON.parse(body)
            const dir = resolve(server.config.root, 'public/map')
            mkdirSync(dir, { recursive: true })
            writeFileSync(resolve(dir, 'campus-map.webp'), Buffer.from(image, 'base64'))
            writeFileSync(resolve(dir, 'campus-map.json'), JSON.stringify(bounds, null, 2) + '\n')
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true }))
          } catch (err) {
            res.statusCode = 500
            res.end(String(err))
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // seoPages: /about/ text page, structured data, live-only Google tag (seo/seoPages.js)
  plugins: [react(), campusMapSaver(), seoPages()],
  build: {
    // The two big vendor chunks are single libraries that can't be split further:
    // @dimforge/rapier3d-compat ships its WASM inlined as base64 (~2.2 MB) and three.js is ~1 MB.
    // Everything of ours stays in the small index chunk.
    chunkSizeWarningLimit: 2300,
    rolldownOptions: {
      output: {
        // Vendor chunks: cached separately from our own code (which changes every deploy)
        codeSplitting: {
          groups: [
            { name: 'rapier', test: vendor('@dimforge') },
            { name: 'three', test: vendor('three') },
            { name: 'r3f', test: vendor('(@react-three|three-stdlib|troika-[^/\\\\]+)') },
            { name: 'react', test: vendor('(react|react-dom|scheduler)') },
          ],
        },
      },
    },
  },
})
