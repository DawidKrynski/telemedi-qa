import { expect, Page, Response } from '@playwright/test';

// The booking widget lives in an open shadow root (#telemedico-widget); Playwright locators pierce it.

export async function openPrescriptionBooking(page: Page) {
  await page.getByText('Umów się', { exact: true }).click();
  await page.getByText('Recepta', { exact: true }).click();
  await expect(page).toHaveURL(/\/make-prescription-consultation/);
  await expect(page.getByText('Wybierz przypadłość')).toBeVisible();
}

/** Starts waiting for the slot lookup the widget makes before the summary; resolves with the number of free slots. */
export function watchFreeSlots(page: Page): Promise<number> {
  return page
    .waitForResponse((r) => r.request().method() === 'GET' && /\/api\/v2\/terms\//.test(r.url()))
    .then(async (r) => ((await r.json()) as { total?: number }).total ?? 0);
}

export async function chooseDrug(page: Page, condition: string, drug: string) {
  await page.getByText(condition, { exact: true }).click();
  await expect(page.getByText('Wybierz jakiego leku potrzebujesz', { exact: false })).toBeVisible();
  await page.getByText(drug, { exact: true }).first().click();

  // Variant step appears for drugs with several package sizes (not always: seen both ways on 25.11).
  const variantHeading = page.getByText('Wybierz wariant leku');
  const summaryHeading = page.getByText('Twoja konsultacja z e-receptą');
  await expect(variantHeading.or(summaryHeading)).toBeVisible();
  if (await variantHeading.isVisible()) {
    await page.getByText('Wybierz wielkość opakowania').click();
    await page.getByRole('option').first().click();
    const accept = page.locator('#prescription');
    if (!(await accept.isChecked())) await accept.check();
    await page.getByRole('button', { name: 'Wybierz', exact: true }).click();
  }
  await expect(summaryHeading).toBeVisible();
}

/** Ticks consents and books the paid variant; returns the API response of the booking call. */
export async function bookPaid(page: Page): Promise<Response> {
  await page.getByText('Zaznacz wszystkie', { exact: true }).click();
  await expect(page.locator('#checkAll')).toBeChecked();
  for (const id of ['#additionalAgreement1', '#additionalAgreement2', '#additionalAgreement3']) {
    await expect(page.locator(id)).toBeChecked();
  }
  const book = page.getByRole('button', { name: /^Umów za \d+[.,]\d{2} PLN$/ });
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /\/api\/v2\/consultations$/.test(r.url())),
    book.click(),
  ]);
  return response;
}
