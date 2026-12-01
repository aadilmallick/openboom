import { expect, test } from '@playwright/test'
import { openStudio, openTab, selectLayout, waitForFrames } from './helpers'

test.describe('studio follow-ups', () => {
  test('undo/redo restores looks and Space advances the cue sheet', async ({ page }) => {
    const logs = await openStudio(page)
    const stage = page.getByTestId('stage')
    const initial = await stage.getAttribute('data-layout')

    await selectLayout(page, 'pip')
    await page.getByTestId('undo-button').click()
    await expect(stage).toHaveAttribute('data-layout', initial ?? '')
    await page.getByTestId('redo-button').click()
    await expect(stage).toHaveAttribute('data-layout', 'pip')

    await openTab(page, 'cues')
    await expect(page.getByText('No cues yet')).toBeVisible()

    // Cue 1 = PiP, cue 2 = split.
    await page.getByTestId('cue-add').click()
    await expect(page.getByTestId('cue-0')).toBeVisible()
    await page.getByTestId('cue-label-0').fill('Opening')
    await page.getByTestId('cue-notes-0').fill('Say hello, then flip to the split scene.')

    await selectLayout(page, 'side-by-side')
    await page.getByTestId('cue-add').click()
    await expect(page.getByTestId('cue-1')).toBeVisible()

    await page.getByTestId('cue-run').click()
    await expect(stage).toHaveAttribute('data-layout', 'pip')
    await expect(page.getByTestId('cue-run')).toHaveText(/End/)
    await expect(page.getByTestId('cue-0')).toHaveAttribute('data-active', 'true')

    // Space is the run-of-show key once a focused control is released.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    await expect(page.getByTestId('cue-1')).toHaveAttribute('data-active', 'true')

    await page.keyboard.press('Space')
    await expect(page.getByTestId('cue-run')).toHaveText(/Start/)

    expect(logs.errors).toEqual([])
  })

  test('presenter notes open in their own window', async ({ page }) => {
    const logs = await openStudio(page)
    await openTab(page, 'cues')
    await page.getByTestId('cue-add').click()
    await page.getByTestId('cue-notes-0').fill('Welcome back to the stream — three quick demos today.')
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

    const popupPromise = page.waitForEvent('popup')
    await page.keyboard.press('n')
    const notes = await popupPromise

    await expect(notes.getByTestId('notes-body')).toBeVisible()
    await expect(notes.getByTestId('notes-body')).toContainText('three quick demos')
    await expect(notes.getByTestId('notes-timer')).toBeVisible()
    // The Stage stays clean: nothing notes-shaped is rendered in the studio itself.
    await expect(page.getByTestId('notes-drawer')).toHaveCount(0)

    await page.keyboard.press('n')
    await expect.poll(() => notes.isClosed()).toBe(true)

    expect(logs.errors).toEqual([])
  })

  test('the generated camera track is a real MediaStream', async ({ page }) => {
    const logs = await openStudio(page)
    await page.keyboard.press('g')
    await expect(page.getByTestId('camera-track-toggle')).toBeVisible()
    await expect(page.getByTestId('camera-track-toggle')).toBeEnabled()

    await page.getByTestId('camera-track-toggle').click()
    await expect(page.getByTestId('camera-track-toggle')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('OpenBoom Camera is live — 1080p track ready')).toBeVisible()

    const popupPromise = page.waitForEvent('popup')
    await page.getByTestId('camera-track-preview').click()
    const preview = await popupPromise
    await expect(preview.getByTestId('camera-preview-video')).toBeAttached()

    const state = await preview.evaluate(async () => {
      const video = document.querySelector('[data-testid="camera-preview-video"]') as HTMLVideoElement
      await new Promise((resolve) => window.setTimeout(resolve, 600))
      const track = (video.srcObject as MediaStream | null)?.getVideoTracks()[0]
      return { kind: track?.kind ?? null, live: track?.readyState ?? null, width: video.videoWidth }
    })
    expect(state.kind).toBe('video')
    expect(state.live).toBe('live')
    expect(state.width).toBeGreaterThan(0)

    await preview.close()
    await page.getByTestId('camera-track-toggle').click()
    await expect(page.getByTestId('camera-track-toggle')).toHaveAttribute('aria-pressed', 'false')

    expect(logs.errors).toEqual([])
  })

  test('off-thread compositing takes over without breaking the stage', async ({ page }) => {
    const logs = await openStudio(page)
    await openTab(page, 'present')
    const toggle = page.getByTestId('offthread-toggle')
    await expect(toggle).toBeVisible()

    await toggle.click()
    await expect(toggle).toHaveAttribute('data-on', 'true')
    await waitForFrames(page)
    await waitForFrames(page)

    // A worker that dies flips the switch back; staying on means frames are flowing.
    await expect(toggle).toHaveAttribute('data-on', 'true')
    await selectLayout(page, 'side-by-side')
    await expect(page.getByTestId('stage')).toHaveAttribute('data-layout', 'side-by-side')

    await toggle.click()
    await expect(toggle).toHaveAttribute('data-on', 'false')

    expect(logs.errors).toEqual([])
  })

  test('brand kit round-trips through a JSON file', async ({ page }) => {
    const logs = await openStudio(page)
    await openTab(page, 'themes')

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('brand-export').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/brand-kit\.json$/i)
    const path = await download.path()
    expect(path).toBeTruthy()
    if (!path) return

    const { readFile } = await import('node:fs/promises')
    const kit = JSON.parse(await readFile(path, 'utf8'))
    expect(kit.app).toBe('openboom')
    expect(kit.settings.theme.name).toBeTruthy()
    expect(kit.settings.layout).toBeTruthy()

    await page.getByTestId('brand-import').setInputFiles(path)
    await expect(page.getByText('Brand kit applied')).toBeVisible()

    expect(logs.errors).toEqual([])
  })

  test('exports a single clip, a 9:16 reframe and recovers a crashed take', async ({ page }) => {
    test.setTimeout(180_000)
    const logs = await openStudio(page)

    await page.getByTestId('record-button').click()
    await expect(page.getByTestId('recording-banner')).toHaveAttribute('data-state', 'recording')
    await page.waitForTimeout(1500)
    await page.getByTestId('pause-button').click()
    await page.waitForTimeout(500)
    await page.getByTestId('resume-button').click()
    await page.waitForTimeout(900)
    await page.getByTestId('stop-button').click()
    await expect(page.getByTestId('trim-modal')).toBeVisible({ timeout: 45_000 })
    await expect(page.getByTestId('clip-list')).toBeVisible()
    await expect(page.getByTestId('trim-aspect-wide')).toHaveAttribute('aria-pressed', 'true')

    const clipDownload = page.waitForEvent('download', { timeout: 90_000 })
    await page.getByTestId('export-clip-0').click()
    const clip = await clipDownload
    expect(clip.suggestedFilename()).toMatch(/clip.*\.(mp4|webm)$/i)
    const clipPath = await clip.path()
    expect(clipPath).toBeTruthy()
    if (clipPath) {
      const { stat } = await import('node:fs/promises')
      expect((await stat(clipPath)).size).toBeGreaterThan(1000)
    }

    // Vertical reframe re-encodes through the same trimmer.
    await page.getByTestId('trim-aspect-vertical').click()
    await expect(page.getByTestId('trim-aspect-vertical')).toHaveAttribute('aria-pressed', 'true')
    const verticalDownload = page.waitForEvent('download', { timeout: 120_000 })
    await page.getByTestId('export-trim').click()
    const vertical = await verticalDownload
    expect(vertical.suggestedFilename()).toMatch(/\.(mp4|webm)$/i)
    const verticalPath = await vertical.path()
    if (verticalPath) {
      const { stat } = await import('node:fs/promises')
      expect((await stat(verticalPath)).size).toBeGreaterThan(1000)
    }

    await page.getByRole('button', { name: 'Close trim' }).click()
    await expect(page.getByTestId('trim-modal')).toBeHidden()

    // Simulate the tab dying mid-take: leave a session row pointing at real bytes.
    const seeded = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('openboom', 2)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const metas = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
        const request = db.transaction('recordings').objectStore('recordings').getAll()
        request.onsuccess = () => resolve(request.result as Array<Record<string, unknown>>)
        request.onerror = () => reject(request.error)
      })
      const meta = metas[0]
      if (!meta) return false
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('sessions', 'readwrite')
        tx.objectStore('sessions').put({
          id: 'crash-test',
          fileName: meta.fileName,
          startedAt: Date.now(),
          elapsed: meta.durationSec,
          fps: 30,
          extension: meta.extension,
          mimeType: meta.mimeType,
          clips: meta.clips ?? [],
        })
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
      return true
    })
    expect(seeded).toBe(true)

    await page.reload()
    await expect(page.getByText(/Recovered a take/)).toBeVisible({ timeout: 40_000 })
    await page.getByTestId('library-button').click()
    await expect(page.getByTestId('recordings-modal')).toBeVisible()
    await expect.poll(async () => page.getByTestId(/^recording-/).count()).toBeGreaterThan(1)

    const leftover = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('openboom', 2)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      return new Promise<number>((resolve, reject) => {
        const request = db.transaction('sessions').objectStore('sessions').count()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    })
    expect(leftover).toBe(0)

    expect(logs.errors).toEqual([])
  })
})
