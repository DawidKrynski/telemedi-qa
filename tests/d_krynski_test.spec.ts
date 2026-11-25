import { expect, test } from '@playwright/test';
import { credentials, expectLoginRejected, login } from './support/auth';
import { bookPaid, chooseDrug, openPrescriptionBooking } from './support/booking';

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
    await chooseDrug(page, 'Alergia', 'Aerius');
    const booking = await bookPaid(page);
    expect(booking.status(), await booking.text()).toBeLessThan(300);
    // TODO (po przywroceniu terminow na srodowisku): asercja przekazania do operatora platnosci i anulowanie konsultacji.
  });
});
