# Testy E2E platformy pacjenta Telemedi

Playwright + TypeScript, środowisko `testyautomatyczne.telemedi.com`.

## Uruchomienie
```
npm ci          # zależności i przeglądarka Chromium
cp .env.example .env   # wpisz login i hasło konta wspólnego
npm test
```
Dane kont i adres środowiska są tylko w `.env`: konto wspólne (`TELEMEDI_LOGIN`, `TELEMEDI_PASSWORD`), własne konto pacjenta do „Wizyty zdalnej” (`TELEMEDI_OWN_LOGIN`, `TELEMEDI_OWN_PASSWORD`), `BASE_URL`. Brak danych danego konta = jego testy są pomijane. Raport HTML po przebiegu: `npm run report`.

## Testy (`tests/d_krynski_test.spec.ts`)
- **Umówienie konsultacji z receptą** od logowania do przekazania płatności operatorowi (Tpay); stronę operatora test tylko odnotowuje i nie ładuje. Na końcu zawsze anuluje swoją, i tylko swoją, konsultację (po id). Bez wolnego terminu pada z jasnym komunikatem.
- **„Zaznacz wszystkie”** zaznacza i odznacza każdą wymaganą zgodę.
- **Wizyta zdalna, kanał Telefon** pokazuje opis połączenia.
- **`@known-bug` Wizyta zdalna, kanały Czat i Wideo:** zalogowany pacjent widzi „Wymagane zalogowanie na konto pacjenta”. Te dwa testy **mają prawo failować**, dopóki błąd nie zostanie poprawiony; po poprawce zrobią się zielone. Bez nich: `npx playwright test --grep-invert @known-bug`.
- **Logowanie nieistniejącego użytkownika** jest odrzucane. Celowo nie na koncie wspólnym: 5 błędnych haseł blokuje je wszystkim na 5 minut.

Testy idą po kolei (1 worker), bo konto wspólne jest jedno; na CI jedna powtórka.
