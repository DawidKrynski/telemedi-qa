import { expect, test } from '@playwright/test';
import { credentials, expectLoginRejected, login } from './support/auth';
import { bookPaid, chooseDrug, openPrescriptionBooking, watchFreeSlots } from './support/booking';

// Never use the shared account for negative login checks: five wrong passwords lock it for every candidate.
test('logowanie nieistniejacego uzytkownika jest odrzucone i nie wpuszcza dalej', async ({ page }) => {
  await login(page, `nieistniejacy.qa+${Date.now()}@example.com`, 'Zle-Haslo-123');
  await expectLoginRejected(page);
});

test.describe('konto wspolne', () => {
  test.skip(!credentials(), 'brak TELEMEDI_LOGIN / TELEMEDI_PASSWORD w .env');

  test('umowienie konsultacji z recepta do przekazania platnosci', async ({ page }) => {
    const { login: user, password } = credentials()!;
    await login(page, user, password);
    await expect(page).not.toHaveURL(/\/login/);

    await openPrescriptionBooking(page);
    const freeSlots = watchFreeSlots(page);
    await chooseDrug(page, 'Alergia', 'Aerius');
    // Without a free slot the widget still lets you click "Umow" and sends date "Invalid date" (400).
    // Fail here with a clear reason instead of a generic error page.
    expect(await freeSlots, 'srodowisko nie ma wolnych terminow (GET /api/v2/terms zwraca 0)').toBeGreaterThan(0);
    const booking = await bookPaid(page);
    expect(booking.status(), await booking.text()).toBeLessThan(300);
    // TODO (po przywroceniu terminow na srodowisku): asercja przekazania do operatora platnosci i anulowanie konsultacji.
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
