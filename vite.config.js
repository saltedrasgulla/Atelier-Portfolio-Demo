import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Path separator in module ids (/ or \ on Windows)
const SEP = String.raw`[/\\]`
const vendor = (pattern) => new RegExp(`node_modules${SEP}${pattern}${SEP}`)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
