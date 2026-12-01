import { expect, test } from '@playwright/test'
import { canvasStats, openStudio, openTab, waitForFrames } from './helpers'

test.describe('background pipeline', () => {
  test('blur, virtual and chroma modes keep the compositor live', async ({ page }) => {
    test.setTimeout(120_000)
    await openStudio(page)
    await openTab(page, 'video')

    await page.getByTestId('bg-mode-blur').click()
    await expect(page.getByTestId('blur-slider')).toBeVisible()
    // Either the on-device model loads or the studio falls back to a soft mask.
    await expect(
      page.getByText(/On-device segmentation running|AI model unavailable/i).first(),
    ).toBeVisible({ timeout: 45_000 })
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(10)

    await page.getByTestId('bg-mode-virtual').click()
    await page.getByTestId('virtual-bg-studio-aurora').click()
    await expect(page.getByTestId('virtual-bg-studio-aurora')).toHaveAttribute('aria-pressed', 'true')
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(10)

    await page.getByTestId('bg-mode-chroma').click()
    await page.getByTestId('chroma-color').fill('#1fbf6b')
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(8)

    await page.getByTestId('bg-mode-none').click()
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(10)
  })

  test('presenter overlay switches to a cut-out when chroma is active', async ({ page }) => {
    await openStudio(page)
    await openTab(page, 'video')
    await page.getByTestId('bg-mode-chroma').click()
    await page.getByTestId('tab-present').click()
    await page.getByTestId('present-layout-presenter-overlay').click()
    await expect(page.getByTestId('stage')).toHaveAttribute('data-layout', 'presenter-overlay')
    await waitForFrames(page)
    expect((await canvasStats(page)).variance).toBeGreaterThan(10)
  })
})
