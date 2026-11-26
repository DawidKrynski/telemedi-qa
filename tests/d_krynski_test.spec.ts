import { expect, test } from '@playwright/test';
import { credentials, expectLoginRejected, login, ownCredentials } from './support/auth';
import {
  bookPaid,
  cancelConsultation,
  captureApiAuth,
  chooseDrug,
  openPrescriptionBooking,
  openRemoteVisit,
  watchFreeSlots,
} from './support/booking';

// Never use the shared account for negative login checks: five wrong passwords lock it for every candidate.
test('logowanie nieistniejacego uzytkownika jest odrzucone i nie wpuszcza dalej', async ({ page }) => {
  await login(page, `nieistniejacy.qa+${Date.now()}@example.com`, 'Zle-Haslo-123');
  await expectLoginRejected(page);
});

test.describe('konto wspolne', () => {
  test.skip(!credentials(), 'brak TELEMEDI_LOGIN / TELEMEDI_PASSWORD w .env');

  test('umowienie konsultacji z recepta do przekazania platnosci', async ({ page }) => {
    const { login: user, password } = credentials()!;
    const auth = captureApiAuth(page);
    // Stop at the hand-off: the payment operator's page is external, so record the redirect and do not load it.
    const operatorRequests: string[] = [];
    await page.route(/^https:\/\/([a-z0-9-]+\.)*tpay\.com\//, (route) => {
      operatorRequests.push(route.request().url());
      return route.abort();
    });

    await login(page, user, password);
    await expect(page).not.toHaveURL(/\/login/);
    await openPrescriptionBooking(page);
    const freeSlots = watchFreeSlots(page);
    await chooseDrug(page, 'Alergia', 'Aerius');
    // Without a free slot the widget still lets you click "Umow" and sends date "Invalid date" (400).
    expect(await freeSlots, 'srodowisko nie ma wolnych terminow (GET /api/v2/terms zwraca 0)').toBeGreaterThan(0);
    await expect(page.getByText('Do zapłaty (konsultacja receptowa): 59.00 PLN')).toBeVisible();
    // The summary shows the doctor of the first free slot once the slot is loaded; booking before that sends "Invalid date".
    await expect(page.getByText('Ten lekarz zostanie przypisany do Twojej wizyty', { exact: false })).toBeVisible();

    const booking = await bookPaid(page);
    expect(booking.status(), await booking.text()).toBe(201);
    const consultation = (await booking.json()) as { id: string; status: string; type: string };
    try {
      expect(consultation.status).toBe('consultation.status.reserved');
      expect(consultation.type).toBe('consultation.type.prescription');
      // The app hands the payment over to the external operator (Tpay) with the booked amount.
      await expect.poll(() => operatorRequests.length, { message: 'brak przekierowania do operatora platnosci' }).toBeGreaterThan(0);
      expect(new URL(operatorRequests[0]).hostname).toMatch(/(^|\.)tpay\.com$/);
    } finally {
      // Shared account: always cancel our own booking, and only ours (by id).
      await cancelConsultation(page, auth, consultation.id);
    }
  });
});

test.describe('konto wspolne, zgody', () => {
  test.skip(!credentials(), 'brak TELEMEDI_LOGIN / TELEMEDI_PASSWORD w .env');

  // Booking is blocked without all required consents, so "Zaznacz wszystkie" must really tick every one of them.
  test('"Zaznacz wszystkie" zaznacza kazda zgode przed umowieniem', async ({ page }) => {
    const { login: user, password } = credentials()!;
    await login(page, user, password);
    await expect(page).not.toHaveURL(/\/login/);
    await openPrescriptionBooking(page);
    await chooseDrug(page, 'Alergia', 'Aerius');

    // The real inputs are visually hidden behind custom boxes; click the label like a user does.
    const checkAll = page.getByText('Zaznacz wszystkie', { exact: true });
    await checkAll.click();
    await expect(page.locator('#checkAll')).toBeChecked();
    for (const id of ['#additionalAgreement1', '#additionalAgreement2', '#additionalAgreement3']) {
      await expect(page.locator(id)).toBeChecked();
    }
    await checkAll.click();
    await expect(page.locator('#checkAll')).not.toBeChecked();
    for (const id of ['#additionalAgreement1', '#additionalAgreement2', '#additionalAgreement3']) {
      await expect(page.locator(id)).not.toBeChecked();
    }
  });
});

test.describe('wizyta zdalna, konto wlasne', () => {
  test.skip(!ownCredentials(), 'brak TELEMEDI_OWN_LOGIN / TELEMEDI_OWN_PASSWORD w .env');

  // @known-bug: for a logged-in patient the Chat and Video channels say "Wymagane zalogowanie na konto pacjenta".
  // Red today on purpose, green after the fix. Not wrapped in test.fail(): that would also turn any unrelated
  // failure (e.g. the page not loading) into a pass and hide it.
  for (const channel of ['Czat', 'Wideo']) {
    test(`@known-bug kanal ${channel} nie prosi zalogowanego pacjenta o zalogowanie`, async ({ page }) => {
      const { login: user, password } = ownCredentials()!;
      await login(page, user, password);
      await expect(page).not.toHaveURL(/\/login/);
      await openRemoteVisit(page);
      await page.getByText(channel, { exact: true }).click();
      // The description changes asynchronously (seen: nothing, then "Dokładną godzinę konsultacji poznasz...",
      // then the login prompt after 1-1.6 s). A plain "not visible" check passes too early, so give the bug
      // 5 s to show up and fail only if it does.
      // Two descriptions use this class when slots exist (channel, then slot list); the channel one comes first.
      const description = page.locator('p.select-wrapper__description--cb').first();
      // Make sure the click switched the channel (the phone description goes away) before judging the new text.
      await expect(description).not.toHaveText('Lekarz zadzwoni na twój telefon.');
      const loginPrompt = description.filter({ hasText: 'Wymagane zalogowanie na konto pacjenta' });
      const promptShown = await loginPrompt.waitFor({ timeout: 5_000 }).then(() => true, () => false);
      expect(promptShown, `kanal ${channel}: zalogowany pacjent widzi "Wymagane zalogowanie na konto pacjenta"`).toBe(false);
      await expect(description).toBeVisible();
    });
  }

  test('kanal Telefon pokazuje opis polaczenia', async ({ page }) => {
    const { login: user, password } = ownCredentials()!;
    await login(page, user, password);
    await expect(page).not.toHaveURL(/\/login/);
    await openRemoteVisit(page);
    await page.getByText('Telefon', { exact: true }).click();
    await expect(page.locator('p.select-wrapper__description--cb').first()).toHaveText('Lekarz zadzwoni na twój telefon.');
  });
});
