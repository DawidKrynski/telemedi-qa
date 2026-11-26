# Testy E2E platformy pacjenta Telemedi

Playwright + TypeScript, środowisko `testyautomatyczne.telemedi.com`.

## Uruchomienie
```
npm ci          # zależności i przeglądarka Chromium
cp .env.example .env   # wpisz login i hasło konta wspólnego
npm test
```
Dane konta i adres środowiska są tylko w `.env` (`TELEMEDI_LOGIN`, `TELEMEDI_PASSWORD`, `BASE_URL`). Bez nich testy na koncie wspólnym są pomijane. Raport HTML po przebiegu: `npm run report`.

## Testy (`tests/d_krynski_test.spec.ts`)
- **Umówienie konsultacji z receptą** od logowania do przekazania płatności operatorowi. Najpierw sprawdza, czy środowisko ma wolny termin; jeśli nie, pada z jasnym komunikatem zamiast ogólnego błędu strony.
- **„Zaznacz wszystkie”** zaznacza i odznacza każdą wymaganą zgodę.
- **Logowanie nieistniejącego użytkownika** jest odrzucane. Celowo nie na koncie wspólnym: 5 błędnych haseł blokuje je wszystkim na 5 minut.

Testy idą po kolei (1 worker), bo konto wspólne jest jedno; na CI jedna powtórka.
