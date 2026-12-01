import { expect, test, type Page } from '@playwright/test'
import { canvasStats, openStudio, selectLayout, waitForFrames } from './helpers'

/** Chrome runs with --auto-select-desktop-capture-source, so the picker is skipped. */
async function screenSource(page: Page): Promise<{ width: number; hasStream: boolean }> {
  return page.evaluate(() => {
    const video = document.getElementById('openboom-screen-source') as HTMLVideoElement | null
    return { width: video?.videoWidth ?? 0, hasStream: !!video?.srcObject }
  })
}

test.describe('screen capture and stage output', () => {
  test('shares a display and feeds every screen layout', async ({ page }) => {
    test.setTimeout(120_000)
    const logs = await openStudio(page)

    await expect(page.getByTestId('dock-share')).toHaveAttribute('data-active', 'false')
    await page.getByTestId('dock-share').click()

    await expect(page.getByText('Screen shared', { exact: true })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('dock-share')).toHaveAttribute('data-active', 'true')
    // The picker either handed back system audio or the app nudged for it.
    await expect(page.getByRole('status').filter({ hasText: /Screen shared/ })).toBeVisible()

    // The hidden video that feeds the compositor received a real display track.
    await expect.poll(async () => (await screenSource(page)).width, { timeout: 20_000 }).toBeGreaterThan(320)

    for (const id of ['pip', 'side-by-side', 'presenter-overlay', 'screen-only', 'mobile-frame']) {
      await selectLayout(page, id)
      await waitForFrames(page)
      expect((await canvasStats(page)).variance, `layout ${id} should render the shared screen`).toBeGreaterThan(10)
    }

    await page.getByTestId('dock-share').click()
    await expect(page.getByText('Screen shared', { exact: true })).toBeHidden()
    await expect(page.getByTestId('dock-share')).toHaveAttribute('data-active', 'false')
    await expect.poll(async () => (await screenSource(page)).hasStream).toBe(false)

    expect(logs.errors).toEqual([])
  })

  test('stage window mirrors the live composite and closes cleanly', async ({ page }) => {
    test.setTimeout(120_000)
    const logs = await openStudio(page)

    const popupPromise = page.waitForEvent('popup')
    await page.getByTestId('stage-button').click()
    const stage = await popupPromise
    await stage.waitForLoadState('domcontentloaded')

    await expect(stage).toHaveTitle('OpenBoom Stage')
    await expect(page.getByTestId('stage-button')).toHaveAttribute('aria-pressed', 'true')
    // Presenting switches the renderer to the fixed-rate worker clock.
    await expect(page.getByText('Worker clock')).toBeVisible()

    const stageFrame = () =>
      stage.evaluate(() => {
        const video = document.querySelector('video') as HTMLVideoElement | null
        // Cross-realm objects fail `instanceof` in the popup, so duck-type the stream.
        const stream = video?.srcObject as MediaStream | null
        if (!video || !video.videoWidth || !stream || typeof stream.getVideoTracks !== 'function') return 0
        const canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 36
        const ctx = canvas.getContext('2d')
        if (!ctx) return 0
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        let hash = 0
        for (let i = 0; i < data.length; i += 4) {
          hash = (hash * 31 + data[i] + data[i + 1] * 3 + data[i + 2] * 7) % 1_000_003
        }
        return hash
      })

    await expect.poll(stageFrame, { timeout: 20_000 }).toBeGreaterThan(0)
    const before = await stageFrame()

    await selectLayout(page, 'pip')
    await waitForFrames(page)
    expect(await stageFrame(), 'a layout change should repaint the stage window').not.toBe(before)

    await stage.close()
    await expect(page.getByTestId('stage-button')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('Green room', { exact: true })).toBeVisible()

    expect(logs.errors).toEqual([])
  })
})
