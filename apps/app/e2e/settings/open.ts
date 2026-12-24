import type { Page } from '@playwright/test'
import { expect } from '../signed-in'

export const pageList = (page: Page) => page.getByRole('navigation', { name: 'Settings pages' })
export const pageLink = (page: Page, label: string) =>
  pageList(page).getByRole('link', { name: new RegExp(`^${label}`) })

/** Waits for the screen itself. On a new device, "Getting your things" comes first. */
export const screenIsHere = (page: Page) =>
  page.getByRole('heading', { level: 1 }).filter({ hasNotText: 'Getting your things' }).waitFor()

/** From anywhere inside Settings to one of its pages, by tapping, so nothing is reloaded. */
export async function openPage(page: Page, label: string) {
  await screenIsHere(page)
  const link = pageLink(page, label)
  // On a phone the list is one step back.
  if (!(await link.isVisible())) {
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
  }
  await link.click()
  await expect(page.getByRole('region', { name: label, exact: true })).toBeVisible()
}
