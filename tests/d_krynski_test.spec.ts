import { test } from '@playwright/test';
import { credentials, expectLoginRejected, login } from './support/auth';

// Never use the shared account for negative login checks: five wrong passwords lock it for every candidate.
test('logowanie nieistniejacego uzytkownika jest odrzucone i nie wpuszcza dalej', async ({ page }) => {
  await login(page, `nieistniejacy.qa+${Date.now()}@example.com`, 'Zle-Haslo-123');
  await expectLoginRejected(page);
});

test.describe('konto wspolne', () => {
  test.skip(!credentials(), 'brak TELEMEDI_LOGIN / TELEMEDI_PASSWORD w .env');
  // Sciezka umowienia konsultacji z recepta: dopisywana po przejsciu jej recznie na koncie wspolnym.
});
