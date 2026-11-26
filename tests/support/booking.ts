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

/**
 * Remembers the API base URL and Authorization header the app uses, so the test can clean up its own booking
 * through the same API the "Anuluj" button calls (DELETE /api/v2/consultations/{id}).
 */
export function captureApiAuth(page: Page) {
  const auth: { base?: string; headers?: Record<string, string> } = {};
  page.on('request', (r) => {
    const m = r.url().match(/^(https:\/\/[^/]+)\/api\/v2\//);
    // The app sends its token as "x-authorization", not the standard header.
    const header = r.headers()['x-authorization'];
    if (m && header) {
      auth.base = m[1];
      auth.headers = { 'x-authorization': header };
    }
  });
  return auth;
}

export async function cancelConsultation(page: Page, auth: ReturnType<typeof captureApiAuth>, id: string) {
  expect(auth.base, 'brak naglowka x-authorization do sprzatania').toBeTruthy();
  const r = await page.request.delete(`${auth.base}/api/v2/consultations/${id}`, { headers: auth.headers });
  expect(r.status(), `anulowanie konsultacji ${id}: ${await r.text()}`).toBe(200);
}

// Opening /pl/make-consultation by URL in a fresh session hangs on a spinner, so go through the menu like a patient.
export async function openRemoteVisit(page: Page) {
  // Right after login the app refreshes the session and re-renders the layout, which can close the menu mid-click.
  // Retry the two clicks until the remote-visit form is on screen.
  await expect(page.getByText('Sesja odświeżona')).toBeVisible();
  await expect(async () => {
    await page.getByText('Umów się', { exact: true }).click({ timeout: 5_000 });
    await page.getByText('Konsultacja z lekarzem online', { exact: true }).click({ timeout: 5_000 });
    await expect(page.getByText('2. Określ kanał komunikacji')).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/make-consultation/);
  // The widget initialises with the phone channel and resets the choice until then; a channel clicked earlier is lost.
  await expect(page.locator('p.select-wrapper__description--cb').first()).toHaveText('Lekarz zadzwoni na twój telefon.');
}
