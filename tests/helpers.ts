import { expect, type Page } from '@playwright/test'

export type ConsoleCollector = { errors: string[] }

const BENIGN = [
  /favicon/i,
  /Autoplay is not allowed/i,
  /The play\(\) request was interrupted/i,
  /MediaStreamTrackProcessor/i,
  /net::ERR_ABORTED.*selfie_segmenter/i,
]

export function collectConsole(page: Page): ConsoleCollector {
  const collector: ConsoleCollector = { errors: [] }
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (BENIGN.some((pattern) => pattern.test(text))) return
    collector.errors.push(text)
  })
  page.on('pageerror', (error) => {
    collector.errors.push(`pageerror: ${error.message}`)
  })
  return collector
}

export async function openStudio(page: Page, query = ''): Promise<ConsoleCollector> {
  const collector = collectConsole(page)
  await page.goto(`/${query}`)
  await expect(page.getByTestId('stage-canvas')).toBeVisible()
  await expect(page.getByText('OpenBoom', { exact: true }).first()).toBeVisible()
  await waitForCamera(page)
  return collector
}

export async function waitForCamera(page: Page): Promise<void> {
  await expect(page.getByText('Camera live', { exact: true })).toBeVisible({ timeout: 20_000 })
}

export async function canvasStats(page: Page): Promise<{ avg: number; variance: number; hash: number }> {
  return page.evaluate(() => {
    const source = document.querySelector('[data-testid="stage-canvas"]') as HTMLCanvasElement | null
    if (!source) throw new Error('Stage canvas not found')
    const off = document.createElement('canvas')
    off.width = 96
    off.height = 54
    const ctx = off.getContext('2d')
    if (!ctx) throw new Error('2D context unavailable')
    ctx.drawImage(source, 0, 0, off.width, off.height)
    const data = ctx.getImageData(0, 0, off.width, off.height).data
    let sum = 0
    let sumSq = 0
    let hash = 0
    const count = data.length / 4
    for (let i = 0; i < data.length; i += 4) {
      const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
      sum += luma
      sumSq += luma * luma
      hash = (hash * 31 + data[i] + data[i + 1] * 3 + data[i + 2] * 7) % 1_000_003
    }
    const avg = sum / count
    const variance = sumSq / count - avg * avg
    return { avg, variance, hash }
  })
}

export async function waitForFrames(page: Page): Promise<void> {
  await page.waitForTimeout(700)
}

export async function selectLayout(page: Page, id: string): Promise<void> {
  await page.getByTestId(`layout-${id}`).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-layout', id)
}

export async function openTab(page: Page, tab: 'video' | 'themes' | 'present' | 'react' | 'timer' | 'cues'): Promise<void> {
  await page.getByTestId(`tab-${tab}`).click()
  await expect(page.locator(`[data-panel="${tab}"]`)).toBeVisible()
}

export async function startRecording(page: Page): Promise<void> {
  await page.getByTestId('record-button').click()
  await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'recording')
}
