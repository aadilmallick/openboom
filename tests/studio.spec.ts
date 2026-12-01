import { expect, test } from '@playwright/test'
import {
  canvasStats,
  openStudio,
  openTab,
  selectLayout,
  waitForFrames,
} from './helpers'

test.describe('OpenBoom studio', () => {
  test('boots into the green room with a live 1080p compositor', async ({ page }) => {
    const logs = await openStudio(page)

    const dims = await page.evaluate(() => {
      const canvas = document.querySelector('[data-testid="stage-canvas"]') as HTMLCanvasElement
      return { width: canvas.width, height: canvas.height }
    })
    expect(dims).toEqual({ width: 1920, height: 1080 })

    await expect(page.getByTestId('stage')).toHaveAttribute('data-layout', 'camera-only')
    await expect(page.getByTestId('inspector')).toBeVisible()

    await waitForFrames(page)
    const stats = await canvasStats(page)
    expect(stats.avg).toBeGreaterThan(6)
    expect(stats.variance).toBeGreaterThan(20)

    expect(logs.errors).toEqual([])
  })

  test('switches all six animated layouts from the dock and the keyboard', async ({ page }) => {
    await openStudio(page)
    const stage = page.getByTestId('stage')
    const hashes = new Set<number>()

    for (const id of ['pip', 'side-by-side', 'presenter-overlay', 'screen-only', 'mobile-frame', 'camera-only']) {
      await selectLayout(page, id)
      await page.waitForTimeout(460)
      const stats = await canvasStats(page)
      expect(stats.variance, `layout ${id} should render content`).toBeGreaterThan(10)
      hashes.add(stats.hash)
    }

    expect(hashes.size).toBeGreaterThanOrEqual(4)

    await page.keyboard.press('3')
    await expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    await page.keyboard.press('6')
    await expect(stage).toHaveAttribute('data-layout', 'mobile-frame')
    await page.keyboard.press('1')
    await expect(stage).toHaveAttribute('data-layout', 'camera-only')

    await openTab(page, 'present')
    await page.getByTestId('present-layout-pip').click()
    await expect(stage).toHaveAttribute('data-layout', 'pip')
    await page.getByTestId('pip-corner-tl').click()
    await expect(page.getByTestId('pip-corner-tl')).toHaveAttribute('aria-pressed', 'true')
    await expect(stage).toHaveAttribute('data-layout', 'pip')
  })

  test('cinematic zoom arms, focuses on a click and eases out with Escape', async ({ page }) => {
    await openStudio(page)
    const stage = page.getByTestId('stage')

    await page.getByTestId('dock-zoom').click()
    await expect(stage).toHaveAttribute('data-magnify', 'true')
    const before = await stage.getAttribute('data-focal')

    const box = await stage.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.3)
    await expect(stage).not.toHaveAttribute('data-focal', before ?? '')

    const focal = await stage.getAttribute('data-focal')
    const [fx, fy] = (focal ?? '0,0').split(',').map(Number)
    expect(fx).toBeGreaterThan(0.6)
    expect(fy).toBeGreaterThan(0.2)

    await page.keyboard.press('Escape')
    await expect(stage).toHaveAttribute('data-magnify', 'false')

    await page.keyboard.press('z')
    await expect(stage).toHaveAttribute('data-magnify', 'true')
  })

  test('cam-off poster, mic mute and control shortcuts stay in sync', async ({ page }) => {
    await openStudio(page)
    const stage = page.getByTestId('stage')

    await page.getByTestId('dock-camoff').click()
    await expect(stage).toHaveAttribute('data-camoff', 'true')
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(5)

    await page.getByTestId('dock-mute').click()
    await expect(page.getByTestId('dock-mute')).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('dock-mute').click()
    await expect(page.getByTestId('dock-mute')).toHaveAttribute('aria-pressed', 'false')

    await page.keyboard.press('o')
    await expect(stage).toHaveAttribute('data-camoff', 'false')
    await page.keyboard.press('o')
    await expect(stage).toHaveAttribute('data-camoff', 'true')
  })

  test('theme edits render on canvas and survive a reload', async ({ page }) => {
    await openStudio(page)
    await openTab(page, 'themes')

    await page.getByTestId('theme-name').fill('Jordan Blake')
    await page.getByTestId('theme-title').fill('Staff Engineer')
    await page.getByTestId('theme-location').fill('Montréal, Canada')
    await page.getByTestId('theme-preset-broadcast').click()
    await page.getByTestId('accent-34D399').click()
    await page.getByTestId('toggle-clock').click()
    await waitForFrames(page)

    await page.reload()
    await expect(page.getByTestId('stage-canvas')).toBeVisible()
    await expect(page.getByText('Camera live', { exact: true })).toBeVisible({ timeout: 20_000 })
    await openTab(page, 'themes')

    await expect(page.getByTestId('theme-name')).toHaveValue('Jordan Blake')
    await expect(page.getByTestId('theme-title')).toHaveValue('Staff Engineer')
    await expect(page.getByTestId('theme-preset-broadcast')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('accent-34D399')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('toggle-clock')).toHaveAttribute('aria-checked', 'false')
  })

  test('timer counts down, extends and resets on the canvas readout', async ({ page }) => {
    await openStudio(page)
    await openTab(page, 'timer')
    const readout = page.getByTestId('timer-readout')
    await expect(readout).toHaveText('5:00')

    await page.getByTestId('timer-toggle').click()
    await expect(page.getByTestId('timer-toggle')).toHaveAttribute('aria-label', 'Pause timer')
    const first = await readout.innerText()
    await page.waitForTimeout(1400)
    const second = await readout.innerText()
    expect(second).not.toBe(first)

    await page.getByTestId('timer-extend').click()
    const parse = (value: string) => {
      const parts = value.split(':').map(Number)
      return parts.length === 2 ? parts[0] * 60 + parts[1] : 0
    }
    const extended = parse(await readout.innerText())
    expect(extended).toBeGreaterThanOrEqual(350)

    await page.getByTestId('timer-reset').click()
    await expect(readout).toHaveText('5:00')
    await page.getByTestId('timer-preset-60').click()
    await expect(readout).toHaveText('1:00')
  })

  test('reactions, effects and stickers fire without breaking the render loop', async ({ page }) => {
    await openStudio(page)
    await openTab(page, 'react')

    for (const id of ['fire', 'clap', 'party']) {
      await page.getByTestId(`reaction-${id}`).click()
    }
    await page.getByTestId('effect-confetti').click()
    await page.getByTestId('effect-flash').click()
    await page.getByTestId('effect-spotlight').click()
    await waitForFrames(page)

    const stats = await canvasStats(page)
    expect(stats.variance).toBeGreaterThan(10)
    await expect(page.getByTestId('stage')).toHaveAttribute('data-recording', 'idle')
  })

  test('floating remote drives layouts when document PiP is unavailable', async ({ page }) => {
    await openStudio(page, '?nopip')
    await page.getByTestId('remote-button').click()
    await expect(page.getByTestId('floating-remote')).toBeVisible()

    await page.getByTestId('remote-layout-pip').click()
    await expect(page.getByTestId('stage')).toHaveAttribute('data-layout', 'pip')

    await page.getByTestId('remote-reaction-fire').click()
    await page.getByRole('button', { name: 'Close remote' }).click()
    await expect(page.getByTestId('floating-remote')).toBeHidden()
  })

  test('stage window opens a chromeless live output', async ({ page }) => {
    await openStudio(page)
    const popupPromise = page.waitForEvent('popup')
    await page.getByTestId('stage-button').click()
    const popup = await popupPromise
    await popup.waitForLoadState('domcontentloaded')

    await expect.poll(async () => {
      return popup.evaluate(() => {
        const video = document.querySelector('video') as HTMLVideoElement | null
        return { hasStream: !!video?.srcObject, width: video?.videoWidth ?? 0 }
      })
    }).toMatchObject({ hasStream: true })

    await expect.poll(async () => {
      return popup.evaluate(() => (document.querySelector('video') as HTMLVideoElement | null)?.videoWidth ?? 0)
    }).toBeGreaterThan(0)

    await popup.close()
    await expect(page.getByTestId('stage-button')).not.toHaveAttribute('aria-pressed', 'true')
  })

  test('go live guide and shortcuts sheet open and close', async ({ page }) => {
    await openStudio(page)
    await page.getByTestId('golive-button').click()
    await expect(page.getByTestId('golive-modal')).toBeVisible()
    await expect(page.getByText('Instant window share')).toBeVisible()
    await page.getByRole('button', { name: 'Close go live guide' }).click()
    await expect(page.getByTestId('golive-modal')).toBeHidden()

    await page.getByTestId('shortcuts-button').click()
    await expect(page.getByTestId('shortcuts-modal')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('shortcuts-modal')).toBeHidden()
  })
})
