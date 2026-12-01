#!/usr/bin/env node
/** Renders the SVG app mark into the PNG sizes Chrome needs for PWA install. */
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const svg = await readFile(join(root, 'public', 'icons', 'icon.svg'), 'utf8')

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 512, height: 512 } })
await page.setContent(
  `<html><body style="margin:0;background:transparent"><style>svg{display:block;width:100vw;height:100vh}</style>${svg}</body></html>`,
)

for (const size of [512, 192]) {
  await page.setViewportSize({ width: size, height: size })
  await page.screenshot({
    path: join(root, 'public', 'icons', `icon-${size}.png`),
    omitBackground: true,
  })
  console.log(`✓ public/icons/icon-${size}.png`)
}

await browser.close()
