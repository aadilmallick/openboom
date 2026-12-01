import { expect, test } from '@playwright/test'
import { openStudio, waitForFrames } from './helpers'

test.describe('recording pipeline', () => {
  test('records with clip markers, saves to OPFS and trims to a downloadable file', async ({ page }) => {
    test.setTimeout(150_000)
    const logs = await openStudio(page)

    await page.getByTestId('record-button').click()
    await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'recording')
    await page.waitForTimeout(1600)

    await page.getByTestId('pause-button').click()
    await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'paused')
    await page.waitForTimeout(600)

    await page.getByTestId('resume-button').click()
    await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'recording')
    await page.waitForTimeout(900)

    await page.getByTestId('stop-button').click()
    await expect(page.getByTestId('trim-modal')).toBeVisible({ timeout: 45_000 })
    await expect(page.getByTestId('trim-video')).toBeVisible()

    await expect.poll(async () => {
      return page.evaluate(() => {
        const video = document.querySelector('[data-testid="trim-video"]') as HTMLVideoElement | null
        return Number.isFinite(video?.duration) ? (video?.duration ?? 0) : 0
      })
    }, { timeout: 30_000 }).toBeGreaterThan(1.8)

    const duration = await page.evaluate(() => {
      const video = document.querySelector('[data-testid="trim-video"]') as HTMLVideoElement
      return video.duration
    })
    expect(duration).toBeLessThan(6)

    // The paused stretch is a real clip break baked into the metadata.
    await expect(page.getByText(/Clip breaks from pause\/resume/)).toBeVisible()

    // Pick a 0.9s window and export it.
    const setRange = async (testId: string, value: number) => {
      await page.getByTestId(testId).evaluate((element, next) => {
        const input = element as HTMLInputElement
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
        setter?.call(input, String(next))
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    }
    await setRange('trim-end', Math.min(1.2, duration - 0.2))
    await waitForFrames(page)

    const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
    await page.getByTestId('export-trim').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/trimmed\.(mp4|webm)$/)
    const path = await download.path()
    expect(path).toBeTruthy()
    if (path) {
      const { stat } = await import('node:fs/promises')
      const info = await stat(path)
      expect(info.size).toBeGreaterThan(1000)
    }

    await page.getByRole('button', { name: 'Close trim' }).click()
    await expect(page.getByTestId('trim-modal')).toBeHidden()

    await page.getByTestId('library-button').click()
    await expect(page.getByTestId('recordings-modal')).toBeVisible()
    await expect.poll(async () => page.getByTestId(/^recording-/).count()).toBeGreaterThan(0)
    await expect(page.getByText('1 clip breaks')).toBeVisible()
    await expect(page.getByText(/MP4|WebM/i).first()).toBeVisible()
    await page.getByRole('button', { name: 'Close recordings library' }).click()

    await page.reload()
    await expect(page.getByText('Camera live', { exact: true })).toBeVisible({ timeout: 20_000 })
    await page.getByTestId('library-button').click()
    await expect(page.getByTestId('recordings-modal')).toBeVisible()
    await expect.poll(async () => page.getByTestId(/^recording-/).count()).toBeGreaterThan(0)

    expect(logs.errors).toEqual([])
  })

  test('recording can start and stop from the floating remote', async ({ page }) => {
    test.setTimeout(120_000)
    await openStudio(page, '?nopip')
    await page.getByTestId('remote-button').click()
    await expect(page.getByTestId('floating-remote')).toBeVisible()

    await page.getByTestId('remote-record').click()
    await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'recording')
    await page.waitForTimeout(800)

    await page.getByRole('button', { name: 'Stop take' }).click()
    await expect(page.getByTestId('trim-modal')).toBeVisible({ timeout: 45_000 })
    await page.getByRole('button', { name: 'Close trim' }).click()
  })
})
