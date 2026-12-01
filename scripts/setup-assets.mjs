#!/usr/bin/env node
/**
 * Bundles the MediaPipe WASM runtime and the selfie segmentation model into
 * public/ so the studio runs fully offline with zero CDN dependencies.
 */
import { access, cp, mkdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const wasmSource = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const wasmTarget = join(root, 'public', 'wasm')
const modelTarget = join(root, 'public', 'models', 'selfie_segmenter_landscape.tflite')
const modelUrl =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite'

async function exists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function copyWasm() {
  if (!(await exists(wasmSource))) {
    console.warn('⚠︎  @mediapipe/tasks-vision is not installed — run npm install first.')
    return false
  }
  await mkdir(wasmTarget, { recursive: true })
  await cp(wasmSource, wasmTarget, { recursive: true })
  console.log('✓ Copied MediaPipe WASM runtime to public/wasm')
  return true
}

async function downloadModel() {
  if (await exists(modelTarget)) {
    const info = await stat(modelTarget)
    if (info.size > 100_000) {
      console.log(`✓ Segmentation model already bundled (${Math.round(info.size / 1024)} KB)`)
      return true
    }
  }
  await mkdir(dirname(modelTarget), { recursive: true })
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 45_000)
    const response = await fetch(modelUrl, { signal: controller.signal })
    clearTimeout(timeout)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.byteLength < 100_000) throw new Error('The downloaded model looks truncated')
    await writeFile(modelTarget, buffer)
    console.log(`✓ Downloaded segmentation model (${Math.round(buffer.byteLength / 1024)} KB)`)
    return true
  } catch (error) {
    console.warn(`⚠︎  Could not download the segmentation model: ${error.message}`)
    console.warn('   AI backgrounds will fall back to the built-in soft mask until it is available.')
    return false
  }
}

const ok = await copyWasm()
await downloadModel()
if (!ok) {
  console.warn('   The studio still runs — WebGL2 background effects fall back gracefully.')
}
console.log('\nOffline assets ready. Start the studio with: npm run dev')
